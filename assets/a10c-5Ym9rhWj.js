var e=`// A-10C Thunderbolt II. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the gun muzzle; at( .. ) moves the kit there.
// Body, wing, pods, engines and tail lie on the plates of src/sim/vehicles/defs/a10c.js; what is on them follows photographs and docs/reference/aircraft.md 2.1 to 2.3.
// What can come off is in src/sim/vehicles/pieces/a10c.js: part() puts brackets round it, stumps() draws what is left.
import { applyScheme } from './plates.js';
import { octagon, rib, ribBetween, foilPoint, mix, clamp, sub, cross, dot, unit, mad } from './geometry.js';
import { TEX } from './kit.js';
import { rip, lugs, guidance, plates } from './breaks.js';

const S0 = 7.9, Y0 = 2.4, H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], TAU = Math.PI * 2, smooth = t => t * t * ( 3 - 2 * t );

/** Plates the model leaves on purpose: nose and tail end round, not cut off flat; the lip of the engines is thick and round, their ends are open pipes; the wing tips droop; the targeting pod is round; ends of the wheel pods are round caps; roots are inside the body. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(body_front|body_rear|gear_|nac0_|nac_|pod|wing_root|wing_tip|pylon_|stab_root|fin_root|fin_tip)/;

/** Smooth curve through [ x, y, slope? ] that does not swing past its points. */
function curve( pts ) {

	const n = pts.length, d = []; for ( let i = 0; i + 1 < n; i ++ ) d.push( ( pts[ i + 1 ][ 1 ] - pts[ i ][ 1 ] ) / ( pts[ i + 1 ][ 0 ] - pts[ i ][ 0 ] ) );
	const m = pts.map( ( p, i ) => p[ 2 ] ?? ( i === 0 ? d[ 0 ] : i === n - 1 ? d[ n - 2 ] : d[ i - 1 ] * d[ i ] <= 0 ? 0 : 2 * d[ i - 1 ] * d[ i ] / ( d[ i - 1 ] + d[ i ] ) ) );
	return x => { let i = 0; while ( i < n - 2 && pts[ i + 1 ][ 0 ] < x ) i ++; const a = pts[ i ], b = pts[ i + 1 ], h = b[ 0 ] - a[ 0 ], t = clamp( ( x - a[ 0 ] ) / h, 0, 1 ); return a[ 1 ] * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + m[ i ] * h * t * ( 1 - t ) ** 2 + b[ 1 ] * t * t * ( 3 - 2 * t ) + m[ i + 1 ] * h * t * t * ( t - 1 ); };

}

// ---------------------------------------------------------------- body

// the sections of the definition as curves: half width, half width of the flat top, top ( the sill of the cockpit, behind it the spine ), bottom, lower corner cut
const WIDE = curve( [ [ 0.42, 0.34 ], [ 1, 0.55 ], [ 1.66, 0.645 ], [ 2.67, 0.68 ], [ 4.85, 0.68 ], [ 9.4, 0.68 ], [ 12.3, 0.57, - 0.05 ], [ 15.4, 0.385, - 0.09 ], [ 15.95, 0.21 ], [ 16.22, 0.09 ] ] ), FOOT = curve( [ [ 0.42, 0.12 ], [ 1, 0.24 ], [ 1.66, 0.3 ], [ 2.67, 0.45 ], [ 3.65, 0.46 ], [ 4.85, 0.35 ], [ 9.4, 0.42 ], [ 12.3, 0.36 ], [ 15.4, 0.23 ], [ 15.95, 0.125 ], [ 16.22, 0.05 ] ] );
const SILL = curve( [ [ 0.42, 2.47 ], [ 1, 2.73 ], [ 1.66, 2.96 ], [ 2.67, 3.02 ], [ 3.65, 3.165 ], [ 4.85, 3.43, 0.24 ] ] ), SPINE = curve( [ [ 4.85, 3.43, - 0.06 ], [ 9.4, 3.13 ], [ 12.3, 2.9 ], [ 15.4, 2.635, - 0.11 ], [ 15.95, 2.47 ], [ 16.22, 2.36 ] ] ), TOP = s => s < 4.85 ? SILL( s ) : SPINE( s );
const BOTTOM = curve( [ [ 0.42, 1.66 ], [ 1, 1.61 ], [ 1.66, 1.61 ], [ 2.67, 1.62 ], [ 4.85, 1.62 ], [ 9.4, 1.7 ], [ 12.3, 1.79 ], [ 15.4, 1.955, 0.1 ], [ 15.95, 2.09 ], [ 16.22, 2.17 ] ] ), CUT = curve( [ [ 0.42, 0.6 ], [ 1, 0.6 ], [ 1.66, 0.32 ], [ 4.85, 0.32 ], [ 9.4, 0.45 ], [ 12.3, 0.4 ], [ 16.22, 0.4 ] ] );
/** Height at which the side turns into the shoulder. */
const SHOULDER = s => TOP( s ) - WIDE( s ) + FOOT( s );
const NOSE = 0.17, GLASS = [ 1.66, 2.67, 4.85 ];
/** Section of the definition's body at station s. In front of the first one it closes to a blunt round nose, whose lower side rises over the fairing of the gun. */
const cutAt = s => { const a = Math.max( 0.42, s ), q = octagon( s, WIDE( a ), TOP( a ), BOTTOM( a ), 1 - FOOT( a ) / WIDE( a ), CUT( a ) ); if ( s >= 0.42 ) return q; const t = ( 0.42 - s ) / ( 0.42 - NOSE ), k = Math.max( 0.02, Math.sqrt( 1 - t * t ) ), d = k * ( 1 - 0.42 * smooth( Math.min( 1, t / 0.5 ) ) ); return { z: s, pts: q.pts.map( ( [ x, y ] ) => [ x * k, 2.12 + ( y - 2.12 ) * ( y > 2.12 ? k : d ) ] ) }; };
/** Radius of the corners; the sills of the cockpit stay sharp. */
const roundness = ( i, { z } ) => i === 0 || i === 7 ? ( z >= GLASS[ 0 ] && z <= GLASS[ 2 ] ? 0 : z < 1.6 ? 0.28 : 0.17 ) : z < 2 ? 0.28 : i === 1 || i === 6 ? 0.18 : 0.24;
/** Corners of a section rounded the way kit.tubular() does it, from the upper right one down, round the belly and up the left side, 5 points each. */
const rounded = q => q.pts.flatMap( ( p, i ) => { const a = q.pts[ ( i + 7 ) % 8 ], b = q.pts[ ( i + 1 ) % 8 ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ), lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ), r = Math.min( roundness( i, q ), la * 0.45, lb * 0.45 ), o = [ ...p, q.z ], f = mix( o, [ ...a, q.z ], r / la ), e = mix( o, [ ...b, q.z ], r / lb ); return [ 0, 0.25, 0.5, 0.75, 1 ].map( t => mix( mix( f, o, t ), mix( o, e, t ), t ) ); } );
const RINGS = [ 0.17, 0.177, 0.195, 0.23, 0.3, 0.42, 0.56, 0.75, 1.0, 1.33, 1.66, 2.67, 3.65, 4.85, 5.0, 6.4, 7.9, 9.4, 10.8, 12.3, 13.9, 15.4, 15.95, 16.22 ].map( cutAt ), ROUND = RINGS.map( rounded );
const between = s => { let i = 0; while ( i < RINGS.length - 2 && RINGS[ i + 1 ].z < s ) i ++; return [ i, clamp( ( s - RINGS[ i ].z ) / ( RINGS[ i + 1 ].z - RINGS[ i ].z ), 0, 1 ) ]; };
/** Corners and outline of the skin at station s, straight between the rings as it is drawn. */
export const section = s => { const [ i, t ] = between( s ); return { z: s, pts: RINGS[ i ].pts.map( ( p, k ) => p.map( ( v, c ) => v + ( RINGS[ i + 1 ].pts[ k ][ c ] - v ) * t ) ) }; };
const OUTLINES = new Map(), outline = s => { let o = OUTLINES.get( s ); if ( ! o ) { const [ i, t ] = between( s ); OUTLINES.set( s, o = ROUND[ i ].map( ( p, k ) => mix( p, ROUND[ i + 1 ][ k ], t ) ) ); } return o; };
/** Half width of the skin at station s and height y. */
const sideX = ( s, y ) => { const p = outline( s ); let x = 0; for ( let i = 0; i + 1 < 20; i ++ ) { const [ a, b ] = [ p[ i ], p[ i + 1 ] ]; if ( ( a[ 1 ] - y ) * ( b[ 1 ] - y ) <= 0 && a[ 1 ] !== b[ 1 ] ) x = Math.max( x, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( y - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ); } return x; };

/** Height of the skin over the ground plan. */
const topY = ( s, x ) => { const p = outline( s ), n = p.length; let y = - 1e9; for ( let i = 0; i < n; i ++ ) { const a = p[ i ], b = p[ ( i + 1 ) % n ]; if ( ( a[ 0 ] - x ) * ( b[ 0 ] - x ) <= 0 && a[ 0 ] !== b[ 0 ] ) y = Math.max( y, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) ); } return y; };
/** Point turned about an axis through \`at\`. */
const turned = ( p, at, axis, angle ) => { const v = sub( p, at ), c = Math.cos( angle ), n = Math.sin( angle ), w = cross( axis, v ), k = dot( axis, v ) * ( 1 - c ); return v.map( ( q, i ) => at[ i ] + q * c + w[ i ] * n + axis[ i ] * k ); };

// ---------------------------------------------------------------- canopy

const CROWN = curve( [ [ 2.67, 3.75, 0.14 ], [ 3.12, 3.8, 0.04 ], [ 3.65, 3.81, - 0.08 ], [ 4.25, 3.65, - 0.36 ], [ 4.85, 3.43, - 0.4 ] ] ), HALF = 14;
/** Right half of the crown at station s, from the middle down to the sill: the flat facets of the definition with round corners. */
const arch = s => {

	const [ x, sill ] = section( s ).pts[ 0 ], top = s < 2.67 ? 2.96 + 0.79 * ( s - 1.66 ) / 1.01 : CROWN( s ), h = Math.max( 0, top - sill ), a = [ x - 0.0825 * h, sill + 0.55 * h ], b = [ x - 0.42 * h, top ], o = [ 0, top ], e = [ x, sill ], m = ( p, q, t ) => [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ];
	const turn = ( p, q, r, u, w, n ) => { const f = m( q, p, u ), g = m( q, r, w ); return Array.from( { length: n }, ( _, i ) => { const t = i / ( n - 1 ); return m( m( f, q, t ), m( q, g, t ), t ); } ); };
	return [ o, ...turn( o, b, a, 0.7, 0.42, 6 ), ...turn( b, a, e, 0.49, 0.6, 6 ), e ];

};
/** Point of the crown: station s, v = - 1 the left sill, 0 the middle, 1 the right sill; lift = metres off the glass. */
export const crown = ( s, v, lift = 0 ) => { const p = arch( s ), q = Math.abs( v ) * ( HALF - 1 ), i = Math.min( HALF - 2, Math.floor( q ) ), x = p[ i ][ 0 ] + ( p[ i + 1 ][ 0 ] - p[ i ][ 0 ] ) * ( q - i ), y = p[ i ][ 1 ] + ( p[ i + 1 ][ 1 ] - p[ i ][ 1 ] ) * ( q - i ), c = p[ HALF - 1 ][ 1 ] - 0.25, d = Math.hypot( x, y - c ); return [ ( x + x / d * lift ) * ( v < 0 ? - 1 : 1 ), y + ( y - c ) / d * lift, s ]; };
/** v of the crown at a given half width, or at a given height on the side. */
export const seek = ( s, test ) => { let a = 0, b = 1; for ( let i = 0; i < 24; i ++ ) { const m = ( a + b ) / 2; if ( test( crown( s, m ) ) ) a = m; else b = m; } return a; }, vAtX = ( s, x ) => seek( s, p => p[ 0 ] < x ), vAtY = ( s, y ) => seek( s, p => p[ 1 ] > y );

// ---------------------------------------------------------------- wing

const RIBS = [ [ 0.5, 1.97, 6.88, 3.04 ], [ 2.9, 1.97, 6.88, 3.04 ], [ 8.765, 2.63, 7.55, 2.0 ] ], THICK = 0.15, DROOP = 8.15, END = 8.765;
/** Height of the profile in shares of its thickness, over the root of the chord share: right of 0 the upper side, left of it the lower one, so that the curve runs round the nose without a break. */
const PROFILE = curve( [ [ - 1, - 0.006 ], [ - 0.837, - 0.245 ], [ - 0.632, - 0.46 ], [ - 0.447, - 0.43 ], [ - 0.316, - 0.375 ], [ - 0.2, - 0.24 ], [ - 0.1, - 0.155 ], [ 0, - 0.07 ], [ 0.1, 0.02 ], [ 0.2, 0.16 ], [ 0.316, 0.365 ], [ 0.447, 0.47 ], [ 0.632, 0.57 ], [ 0.742, 0.47 ], [ 0.837, 0.325 ], [ 0.922, 0.165 ], [ 1, 0.006 ] ] );
const ribAt = x => { const i = x > 2.9 ? 1 : 0, a = RIBS[ i ], b = RIBS[ i + 1 ], t = ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ); return a.map( ( v, k ) => v + ( b[ k ] - v ) * t ); };
/** Point on the wing: x across, c share of the chord, face 1 above, - 1 below, 0 between them. The tip curves down to a sharp edge. */
const wing = ( x, c, face ) => {

	const [ , y, s, chord ] = ribAt( x ), r = Math.sqrt( c ), h = k => y + PROFILE( k * r ) * THICK * chord, q = clamp( ( x - DROOP ) / ( END - DROOP ), 0, 1 ), z = face ? h( face ) : ( h( 1 ) + h( - 1 ) ) / 2; if ( ! q ) return [ x, z, s + c * chord ];
	const edge = y - 0.27 * Math.sin( Math.PI * clamp( c, 0, 1 ) ) ** 0.55, k = face > 0 ? 1 - Math.sqrt( 1 - q * q ) : q * q * 0.9 + 0.1 * q; return [ x, z + ( edge - z ) * k, s + chord * ( c + ( 0.52 - c ) * 0.2 * q ** 3 ) ];

};
/** Height of the wing's upper or lower side over a point of the ground plan. */
const wingY = ( x, s, face = 1 ) => { const [ , , lead, chord ] = ribAt( x ); return wing( x, clamp( ( s - lead ) / chord, 0, 1 ), face )[ 1 ]; };

/**
 * Smooth sheet from rib to rib, wrapped once round the nose of a wing or a flap: f( x, w ), w = - 1 the rear edge below, 0 the nose, 1 the rear edge above. mat above, under below.
 * Both sides share the normals at the nose, so that no edge shows in the light.
 */
const facing = v => Math.hypot( ...v ) > 1e-12 ? unit( v ) : [ 0, 0, - 1 ];
function sheath( kit, f, xs, n, { mat = 'paint', under = 'belly', size = 3, lod = 3 } = {} ) {

	kit.levels( size, { lod }, l => {

		const m = 2 * Math.max( l > 2 ? 2 : 3, Math.round( n * [ 1, 0.6, 0.36, 0.2 ][ l ] ) ), X = l > 1 ? xs.filter( ( x, i ) => i === 0 || i === xs.length - 1 || l < 3 && i % 2 === 0 ) : xs, e = 2e-3, rows = X.map( x => Array.from( { length: m + 1 }, ( _, j ) => { const w = j / m * 2 - 1, a = f( Math.max( xs[ 0 ], x - e ), w ), b = f( Math.min( xs[ xs.length - 1 ], x + e ), w ), c = f( x, Math.max( - 1, w - e ) ), d = f( x, Math.min( 1, w + e ) ); return { p: f( x, w ), n: facing( cross( sub( d, c ), sub( b, a ) ) ) }; } ) );
		for ( const [ from, to, name ] of [ [ 0, m / 2, under ], [ m / 2, m, mat ] ] ) kit.with( { mat: name }, () => { const id = rows.map( r => r.map( ( q, j ) => j < from || j > to ? - 1 : kit.sink.v( q.p, q.n, 0.1, 0 ) ) ); for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let j = from; j < to; j ++ ) { kit.sink.t( id[ i ][ j ], id[ i ][ j + 1 ], id[ i + 1 ][ j + 1 ] ); kit.sink.t( id[ i ][ j ], id[ i + 1 ][ j + 1 ], id[ i + 1 ][ j ] ); } } );

	} );

}
/** Lid on the end of such a sheet. side 1 looks outwards, - 1 inwards. */
const lid = ( kit, f, x, side, mat = 'belly', lod = 2 ) => { for ( const [ n, from, to ] of [ [ 7, 0, 1 ], [ 3, 2, lod ] ] ) if ( from <= to ) { const v = Array.from( { length: 2 * n + 1 }, ( _, j ) => f( x, j / n - 1 ) ); kit.polys( [ { v: side > 0 ? v : v.reverse() } ], { mat, bevel: 0, cell: 0, from, lod: to } ); } };          // from level 2 on as coarse as the sheet it closes
/** Fixed wing from the nose to the chord share \`to\`; flap from \`from\` to the rear edge with a round nose of its own; one leaf of a split aileron. */
const fixed = to => ( x, w ) => wing( x, to * w * w, w < 0 ? - 1 : 1 ), nose = w => { const t = Math.min( 1, Math.abs( w ) / 0.22 ); return Math.sqrt( 1 - ( 1 - t ) ** 2 ); };
const flap = from => ( x, w ) => { const c = from + ( 1 - from ) * w * w, m = wing( x, c, 0 ), p = wing( x, c, w < 0 ? - 1 : 1 ); return mix( m, p, nose( w ) ); }, leaf = ( from, up ) => ( x, w ) => { const c = from + ( 1 - from ) * w * w, m = wing( x, c, 0 ), out = up ? w > 0 : w < 0; m[ 1 ] += up ? 0.002 : - 0.002; return out ? mix( m, wing( x, c, up ? 1 : - 1 ), nose( w ) ) : m; };
const FLAP = 0.72, AILERON = 0.7, BAYS = [ [ 0.74, 2.3 ], [ 2.96, 4.92 ] ], TIPS = [ 5.02, 8.08 ], steps = ( a, b, d = 0.55 ) => { const n = Math.max( 1, Math.round( ( b - a ) / d ) ); return Array.from( { length: n + 1 }, ( _, i ) => a + ( b - a ) * i / n ); };

// ---------------------------------------------------------------- pods, engines, tail

/** Straight lines through three points, the kink in the middle spread over 0.4 m. */
const bow = ( [ a, p ], [ b, q ], [ c, r ] ) => s => [ - 0.2, - 0.1, 0, 0.1, 0.2 ].reduce( ( sum, d ) => { const t = clamp( s + d, a, c ); return sum + ( t < b ? p + ( q - p ) * ( t - a ) / ( b - a ) : q + ( r - q ) * ( t - b ) / ( c - b ) ) / 5; }, 0 );
const POD = { x: 2.58, w: bow( [ 6.1, 0.13 ], [ 7.1, 0.325 ], [ 9.5, 0.12 ] ), h: bow( [ 6.1, 0.14 ], [ 7.1, 0.39 ], [ 9.5, 0.09 ] ), y: bow( [ 6.1, 1.57 ], [ 7.1, 1.71 ], [ 9.5, 1.78 ] ) }, POD_END = [ 5.87, 9.66 ];
/** Point on a wheel pod: station and angle; a rounded box in section, closed by round caps. */
const pod = ( s, a, lift = 0 ) => { const [ s0, s1 ] = POD_END, t = clamp( s, 6.1, 9.5 ), k = s < 6.35 ? Math.sqrt( Math.max( 0, 1 - ( ( 6.35 - s ) / ( 6.35 - s0 ) ) ** 2.2 ) ) : s > 9.5 ? Math.sqrt( Math.max( 0, 1 - ( ( s - 9.5 ) / ( s1 - 9.5 ) ) ** 2 ) ) : 1, q = s < 6.35 ? 0.05 * ( 6.35 - s ) : 0, c = Math.cos( a ), d = Math.sin( a ), e = 2 / 3.1; return [ POD.x + Math.sign( c ) * Math.abs( c ) ** e * ( ( POD.w( t ) * 1.045 + q ) * k + lift ), POD.y( t ) + Math.sign( d ) * Math.abs( d ) ** e * ( ( POD.h( t ) * 1.045 + q ) * k + lift ), s ]; };
// The engines hang nose up, so the axis falls aft; the intake itself sits high in the cowling, whose lower lip is the thicker one.
const NACELLE = { x: 1.42, y: curve( [ [ 9.63, 3.16 ], [ 9.95, 3.125 ], [ 10.4, 3.1 ], [ 11.2, 3.055 ], [ 12.4, 2.99 ], [ 13.02, 2.963 ] ] ), intake: 3.16, duct: [ [ 10.4, 0.622 ], [ 10.18, 0.622 ], [ 9.98, 0.635 ], [ 9.79, 0.66 ] ], lip: [ [ 9.79, 0.66 ], [ 9.7, 0.68 ], [ 9.645, 0.709 ], [ 9.63, 0.733 ] ], skin: [ [ 9.63, 0.733 ], [ 9.643, 0.747 ], [ 9.7, 0.756 ], [ 9.85, 0.762 ], [ 10.3, 0.763 ], [ 11.2, 0.761 ], [ 11.8, 0.753 ], [ 12.15, 0.74 ], [ 12.4, 0.72 ], [ 12.56, 0.668 ], [ 12.72, 0.611 ], [ 12.88, 0.545 ], [ 13.02, 0.484 ] ] };
/** Point on an engine pod: t along a path [ [ station, radius ] .. ], v once round it. */
const nacelle = ( path, t, v, lift = 0 ) => { const q = t * ( path.length - 1 ), i = Math.min( path.length - 2, Math.floor( q ) ), a = path[ i ], b = path[ i + 1 ], s = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( q - i ), r = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( q - i ) + lift, w = v * TAU; return [ NACELLE.x + Math.cos( w ) * r, ( path === NACELLE.skin ? NACELLE.y( s ) : NACELLE.intake ) - Math.sin( w ) * r, s ]; }, along = ( path, s ) => { let i = 0; while ( path[ i + 1 ][ 0 ] < s ) i ++; return ( i + ( s - path[ i ][ 0 ] ) / ( path[ i + 1 ][ 0 ] - path[ i ][ 0 ] ) ) / ( path.length - 1 ); };
const MOUNT = [ rib( [ 0.4, 2.7, 10.15, 2.4 ], 0.12 ), rib( [ 0.95, 2.92, 10.15, 2.4 ], 0.12 ) ], LENS = { lens: true }, SIDE = { lens: true, up: [ 1, 0, 0 ] }, STAB = [ rib( [ 0.06, 2.2, 14.08, 1.89 ], 0.11 ), rib( [ 2.87, 2.2, 14.08, 1.89 ], 0.11 ) ], ELEVATOR = 0.68, RUDDER = 0.7;
// fin from its slanted foot to its tip, narrower at the top than at the bottom, ribs between the sections of the definition
const FIN = [ [ 2.87, 1.505, 14.28, 0.14 ], [ 2.87, 1.53, 14.18, 0.35 ], [ 2.87, 1.62, 14.045, 0.87 ], [ 2.87, 1.74, 13.945, 1.49 ], [ 2.87, 1.88, 13.89, 2.16 ], [ 2.87, 4.26, 14.294, 1.287 ], [ 2.87, 4.4, 14.35, 1.19 ], [ 2.87, 4.47, 14.54, 0.96 ] ].map( r => rib( r, 0.1 ) );
/** Rib of the fin at height y, and a point on it: chord share c, face 1 outwards. */
const finRib = y => { let i = 0; while ( i < FIN.length - 2 && FIN[ i + 1 ].at[ 1 ] < y ) i ++; return ribBetween( FIN[ i ], FIN[ i + 1 ], ( y - FIN[ i ].at[ 1 ] ) / ( FIN[ i + 1 ].at[ 1 ] - FIN[ i ].at[ 1 ] ) ); }, onFin = ( y, c, face ) => { const r = finRib( y ); return foilPoint( r, { ...r, at: [ r.at[ 0 ], r.at[ 1 ] + 1, r.at[ 2 ] ] }, 0, c, face, SIDE ); };

// ---------------------------------------------------------------- what comes off

/** The tailplane breaks a hand's breadth outside the body, the wing outside the wheel pod and where the aileron begins. */
const STUB = 0.2, BREAK = BAYS[ 1 ][ 0 ], TOPS = { pylon_in: 1.95, pylon_mid: 2.05, pylon_out: 2.2, belly: 1.75, rail: 2.35, jammer: 2.35, pod: 1.85 };
/** Front edge crumpled in waves: 1 at the edge, 0 half a metre behind it. */
const crumple = ( x, s, lead ) => 0.7 * clamp( 1 - ( s - lead ) / 0.5, 0, 1 ) * ( 0.6 + 0.4 * Math.sin( x * 9 ) );
/** How far sheet metal follows a blow, 0 where it is held. The inner wing and the tailplane carry other pieces: they stay where those sit. */
const GIVE = {
	nose: p => ( 1 - p[ 2 ] ) / 0.9, wing: p => crumple( p[ 0 ], p[ 2 ], ribAt( Math.abs( p[ 0 ] ) )[ 2 ] ) * clamp( ( Math.abs( p[ 0 ] ) - BREAK ) * 4, 0, 1 ) * clamp( ( TIPS[ 0 ] - Math.abs( p[ 0 ] ) ) * 4, 0, 1 ),
	outer: p => Math.max( ( Math.abs( p[ 0 ] ) - 7.1 ) / 1.66, crumple( p[ 0 ], p[ 2 ], ribAt( Math.abs( p[ 0 ] ) )[ 2 ] ) * clamp( ( Math.abs( p[ 0 ] ) - TIPS[ 0 ] ) * 4, 0, 1 ) ),
	engine: p => Math.max( 0.6 * ( 10.1 - p[ 2 ] ) / 0.45, 0.5 * ( p[ 2 ] - 12.3 ) / 0.7 ), stab: p => { const u = clamp( ( Math.abs( p[ 0 ] ) - 0.62 ) / 2.25, 0, 1 ); return Math.max( 2 * u * ( 1 - u ), crumple( p[ 0 ], p[ 2 ], 14.08 ) * clamp( u * 8, 0, 1 ) * clamp( ( 1 - u ) * 8, 0, 1 ) ); },
	fin: p => ( Math.abs( p[ 1 ] - 2.2 ) - 0.15 ) / 2.1, flap: p => ( p[ 2 ] - 9.2 ) / 0.8
};
for ( const id in TOPS ) GIVE[ id ] = p => ( TOPS[ id ] - p[ 1 ] ) / 0.8;
/** One piece of the list in src/sim/vehicles/pieces/a10c.js, with what it gives. */
const part = ( kit, id, fn ) => kit.piece( id, () => kit.with( { flex: GIVE[ id.replace( /_[lr]$/, '' ) ] || 0 }, fn ) );

/** Colours of the squadrons on the tips of the fins. */
const BANDS = [ [ 'band0', [ 24, 25, 27 ] ], [ 'band1', [ 30, 56, 116 ] ], [ 'band2', [ 172, 140, 36 ] ], [ 'band3', [ 122, 26, 22 ] ] ];

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'upper', { from: 'paint', color: [ 112, 119, 126 ], camo: null } ); kit.surface( 'belly', { from: 'paint', color: [ 134, 139, 141 ], camo: null, dirt: 0.7, grain: 1 } );
	kit.surface( 'radome', { from: 'paint', color: [ 118, 123, 126 ], camo: null, rough: 0.6, tex: TEX.PAINT, tile: 0.5, bump: 0.13 } ); kit.surface( 'marking', { from: 'radome', color: [ 34, 36, 39 ], chip: 0 } ); for ( const [ name, color ] of BANDS ) kit.surface( name, { from: 'marking', color } );
	kit.surface( 'cockpit', { from: 'black', color: [ 40, 42, 44 ], dirt: 0.05 } ); kit.surface( 'gun', { from: 'dark', color: [ 50, 50, 50 ], rough: 0.5 } );
	kit.surface( 'store', { from: 'radome', color: [ 112, 116, 118 ] } ); kit.surface( 'bomb', { from: 'black', color: [ 62, 66, 48 ], rough: 0.7, dirt: 0.3 } ); kit.surface( 'mav', { from: 'black', color: [ 78, 80, 68 ], rough: 0.65, dirt: 0.2 } ); kit.surface( 'formation', { from: 'white', color: [ 186, 186, 138 ] } ); kit.surface( 'check', { from: 'marking', color: [ 188, 190, 188 ] } );
	kit.surface( 'farpane', { color: [ 34, 38, 42 ] } ); kit.surface( 'frame', { from: 'belly', color: [ 92, 98, 70 ], dirt: 1.2 } ); kit.surface( 'fan', { from: 'flap0', color: [ 58, 60, 62 ], rough: 0.55, metal: 0.35 } ); kit.surface( 'seam', { color: [ 84, 88, 91 ] } ); kit.surface( 'green', { from: 'red', color: [ 16, 92, 52 ] } );
	const at = fn => kit.on( 'hull', () => kit.at( [ 0, - Y0, - S0 ], fn ) );
	at( () => { body( kit ); cockpit( kit ); gun( kit ); wings( kit ); wheelPods( kit ); engines( kit ); tail( kit ); stores( kit ); markings( kit ); } );
	surfaces( kit ); undercarriage( kit ); at( () => stumps( kit ) );
	at( () => kit.both( () => { // the pods get warm from the middle on, the jet pipes hot; wing, body and tail beside them stay cold
		const near = ( [ x, y ] ) => 1 - smooth( clamp( ( Math.hypot( Math.abs( x ) - 1.42, y - 3.04 ) - 0.85 ) / 0.12, 0, 1 ) ); kit.hot( 'exhaust', [ 1.42, 2.965, 13.05 ], 0.34, 0.5, 1, near ); kit.hot( 'engine', [ 1.42, 3.02, 12.1 ], 0.7, 1.5, 0.3, near ); } ) );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => kit.shade( [ x, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 0, 8.0, 0.64, 7.2, 1.64, 3.1 ); flat( 0, 8.4, 2.9, 1.4, 1.78, 2.15 );
	for ( const [ x, k ] of [ [ - 1, 'l' ], [ 1, 'r' ] ] ) { flat( x * 4.01, 8.45, 1.01, 1.1, 2.1, 2.5, 'wing_' + k ); flat( x * 6.71, 8.45, 1.69, 1.1, 2.1, 2.5, 'outer_' + k ); flat( x * 1.42, 11.3, 0.7, 1.7, 2.3, 3.8, 'engine_' + k ); flat( x * 1.425, 15.05, 1.425, 0.9, 2.13, 2.27, 'stab_' + k ); }

}

/** Head of a rivet, a hair proud of the paint. */
const rivet = ( kit, at, normal ) => kit.stand( at, normal, () => kit.stamp( 'rivet', () => kit.lathe( [ [ 0, 0.0055 ], [ 0.0028, 0 ] ], { axis: 'y', face: 1, seg: 6, lod: 0, cell: 0, crease: 90 } ) ) );
/** Joint round the body at station s, points a to b of its outline ( 40 in all, 5 to a corner ). */
const ringJoint = ( kit, s, a, b ) => { const p = outline( s ), v = []; for ( let i = a; i <= b; i ++ ) { const q = p[ i % 40 ], o = v[ v.length - 1 ]; if ( ! o || Math.hypot( q[ 0 ] - o[ 0 ], q[ 1 ] - o[ 1 ] ) > 0.01 ) v.push( q ); } kit.tube( v, 0.0025, { seg: 4, mat: 'seam', lod: 0 } ); };
/** Stand on the side of the body at station s and height y; w = 1 right, - 1 left. */
const onSide = ( kit, s, y, fn, w = 1, up = UP ) => { const x = sideX( s, y ), n = unit( cross( [ sideX( s, y + 0.02 ) - x, 0.02, 0 ], [ sideX( s + 0.05, y ) - x, 0, 0.05 ] ) ); kit.stand( [ w * ( x + 0.001 ), y, s ], [ w * Math.abs( n[ 0 ] ), n[ 1 ] * Math.sign( n[ 0 ] || 1 ), n[ 2 ] * Math.sign( n[ 0 ] || 1 ) ], fn, up ); };
/** Point on the right side of the body, lifted off the skin by so many metres. */
const onSkin = ( s, y, lift ) => { const x = sideX( s, y ), d = sideX( s, y - 0.01 ) - x, l = Math.hypot( d, 0.01 ); return [ x + lift * 0.01 / l, y + lift * d / l, s ]; };
/** Paint on the right side of the body between two heights a( s ) below and b( s ) above. */
const sideBand = ( kit, a, b, s0, s1, lift, mat, n = [ 24, 8 ], lod = 2 ) => kit.skin( ( u, v ) => { const s = s0 + ( s1 - s0 ) * u, p = a( s ); return onSkin( s, p + ( b( s ) - p ) * ( 1 - v ), lift ); }, n, 1, { mat, lod } );
function body( kit ) {

	const CUTOFF = 8, rings = RINGS;
	const skin = ( from, to ) => kit.tubular( rings.slice( from, to ), { round: roundness, step: 0.4, arcs: [ 4, 2, 1, 0 ], matOf: ( bay, f ) => { const s = ( rings[ from + bay ].z + rings[ from + bay + 1 ].z ) / 2; return f === 7 ? ( s > GLASS[ 0 ] && s < GLASS[ 2 ] ? null : s < GLASS[ 0 ] ? 'upper' : undefined ) : f === 3 ? 'belly' : undefined; } } );
	const smoke = p => 0.5 * smooth( clamp( 1 - Math.hypot( p[ 0 ] + 0.1, ( p[ 1 ] - 1.78 ) * 0.9 ) / 0.42, 0, 1 ) ) * clamp( 1.5 - p[ 2 ] * 0.7, 0, 1 );
	// powder smoke darkens the chin; the front end tears off in a crash and leaves the gun standing out of a bulkhead
	kit.with( { soot: smoke }, () => { skin( CUTOFF ); part( kit, 'nose', () => { skin( 0, CUTOFF + 1 ); kit.polys( [ { v: rings[ 0 ].pts.map( ( [ x, y ] ) => [ x, y, NOSE ] ) } ], { bevel: 0, cell: 0, lod: 0 } ); } ); } );
	kit.polys( [ { v: ROUND[ CUTOFF ].filter( ( _, i ) => i % 5 !== 1 && i % 5 !== 3 ).map( ( [ x, y ] ) => [ x * 0.98, 2.1 + ( y - 2.1 ) * 0.98, 0.995 ] ) } ], { mat: 'frame', bevel: 0, cell: 0.2, lod: 2 } ); kit.box( [ 0.02, 2.02, 0.9 ], [ 0.3, 2.38, 1.0 ], { mat: 'cockpit', bevel: 0.01, cell: 0, lod: 1 } ); kit.box( [ - 0.33, 2.18, 0.93 ], [ - 0.08, 2.44, 1.0 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ - 0.3, 2.47, 0.96 ], [ 0.3, 2.51, 1.0 ], { mat: 'alu', bevel: 0.004, cell: 0, lod: 1 } ); for ( const [ x, y ] of [ [ 0.3, 2.4 ], [ - 0.32, 2.3 ], [ 0.34, 1.9 ], [ - 0.05, 2.5 ] ] ) kit.rod( [ x, y, 1 ], [ x * 0.9, y, 0.7 ], 0.018, { mat: 'alu', seg: 5, lod: 1 } );
	{ const [ e ] = rings.slice( - 1 ), end = ( s, k ) => ( { z: s, pts: e.pts.map( ( [ x, y ] ) => [ x * k, 2.265 + ( y - 2.265 ) * k ] ) } ); kit.tubular( [ e, end( 16.235, 0.7 ) ], { round: 0.05, mat: 'radome', lod: 3 } ); kit.polys( [ { v: end( 16.235, 0.7 ).pts.map( p => [ ...p, 16.235 ] ).reverse() } ], { mat: 'dark', bevel: 0, cell: 0, lod: 2 } ); kit.at( [ 0, 2.265, 16.225 ], () => kit.lathe( [ [ 0.05, 0 ], [ 0.045, 0.025 ], [ 0.02, 0.042 ], [ - 0.02, 0.045 ] ], { mat: 'lamp', lod: 1 } ) ); }
	// box behind the gun that lets its gas out
	kit.box( [ - 0.27, 1.575, 0.95 ], [ 0.2, 1.7, 1.5 ], { mat: 'belly', bevel: 0.02, lod: 1 } ); kit.polys( [ { v: [ [ - 0.24, 1.59, 0.945 ], [ - 0.24, 1.69, 0.945 ], [ 0.17, 1.69, 0.945 ], [ 0.17, 1.59, 0.945 ] ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } );
	// joints: round the body, and along its sides; rivets beside them
	for ( const s of [ 2.09, 3.31, 3.72, 4.2 ] ) ringJoint( kit, s, 6, 33 ); part( kit, 'nose', () => ringJoint( kit, 0.57, 0, 40 ) ); for ( const s of [ 1.45, 4.92, 5.64, 6.18, 7.2, 8.4, 9.5, 10.6, 11.9, 12.8, 13.7, 14.6 ] ) ringJoint( kit, s, 0, 40 );
	const holes = ( l, h ) => { kit.mark( [ [ - l / 2, - h / 2 ], [ l / 2, - h / 2 ], [ l / 2, h / 2 ], [ - l / 2, h / 2 ] ], { mat: 'inside', lift: 0.0015, lod: 1 } ); if ( l > 0.095 ) for ( let i = 0; i < 4; i ++ ) kit.box( [ - l / 2, 0, h * ( ( i + 0.5 ) / 4 - 0.5 ) - 0.006 ], [ l / 2, 0.006, h * ( ( i + 0.5 ) / 4 - 0.5 ) + 0.006 ], { mat: 'marking', bevel: 0, cell: 0, lod: 0 } ); };
	kit.both( side => {

		// the first seam grazes the sill of the cockpit and cuts through its wall there: it is on the bone that folds away when the player sits inside
		for ( const [ y0, y1, a, b, sill ] of [ [ 2.81, 3.36, 1.5, 4.8, true ], [ 2.57, 2.57, 2.09, 3.72 ], [ 2.75, 2.76, 3.72, 6.18 ], [ 1.84, 1.86, 1.4, 6.8 ], [ 2.36, 2.33, 6.18, 9.4 ], [ 2.36, 2.3, 9.5, 12.8 ] ] ) { const seam = () => kit.tube( steps( a, b, 0.6 ).map( s => { const y = y0 + ( y1 - y0 ) * ( s - a ) / ( b - a ); return [ sideX( s, y ), y, s ]; } ), 0.0022, { seg: 4, mat: 'seam', lod: 0 } ); if ( sill ) kit.breakable( 'pit', 0, seam ); else seam(); }
		const row = ( s0, s1, y0, y1, n ) => { for ( let i = 0; i < n; i ++ ) { const t = i / ( n - 1 ), s = s0 + ( s1 - s0 ) * t, y = y0 + ( y1 - y0 ) * t; rivet( kit, [ sideX( s, y ), y, s ], [ 1, 0, 0 ] ); } };
		for ( const s of [ 2.04, 3.26, 3.67, 4.15, 4.87, 5.59, 6.13, 9.56, 10.54, 11.96, 12.74, 13.76 ] ) row( s, s, BOTTOM( s ) + 0.28, SHOULDER( s ) - 0.03, 14 ); row( 2.15, 3.68, 2.61, 2.61, 24 ); row( 3.78, 6.12, 2.71, 2.72, 30 ); row( 1.9, 6.3, 1.89, 1.9, 45 ); row( 9.6, 12.6, 2.28, 2.24, 40 );
		// doors, vents, blisters and grilles, each side as its photographs show it
		for ( const [ s, y, l, h ] of [ ...side > 0 ? [ [ 3.95, 2.2, 0.45, 0.62 ], [ 3.51, 2.12, 0.36, 0.4 ], [ 5.34, 2.1, 0.48, 0.26 ], [ 5.86, 2.02, 0.25, 0.1 ], [ 3.83, 2.98, 0.13, 0.13 ] ] : [ [ 1.62, 2.28, 0.6, 0.42 ], [ 2.47, 2.07, 0.54, 0.46 ], [ 5.3, 2.08, 0.6, 0.34 ], [ 4.52, 2.44, 0.28, 0.18 ], [ 1.05, 2.42, 0.2, 0.14 ], [ 3.98, 2.72, 0.24, 0.3 ] ], [ 10.2, 2.05, 0.8, 0.28 ], [ 11.8, 2.1, 0.7, 0.28 ], [ 13.4, 2.3, 0.6, 0.26 ] ] ) onSide( kit, s, y, () => kit.panel( l, h ) );
		for ( const [ s, y, l, h ] of side > 0 ? [ [ 5.0, 2.87, 0.13, 0.11 ], [ 4.34, 2.84, 0.13, 0.09 ], [ 5.17, 2.45, 0.13, 0.11 ], [ 4.37, 2.1, 0.13, 0.1 ] ] : [ [ 2.84, 2.16, 0.1, 0.19 ], [ 3.46, 2.29, 0.09, 0.18 ], [ 3.64, 2.17, 0.13, 0.13 ], [ 2.34, 2.07, 0.06, 0.34 ], [ 4.08, 2.92, 0.13, 0.09 ], [ 5.08, 2.74, 0.1, 0.11 ], [ 6.02, 2.4, 0.13, 0.13 ] ] ) onSide( kit, s, y, () => holes( l, h ) );
		if ( side > 0 ) for ( const s of [ 2.73, 3.08 ] ) for ( const y of [ 1.98, 2.28 ] ) onSide( kit, s, y, () => kit.bolt( [ 0, 0, 0 ], UP, 0.022, { mat: 'steel' } ) ); else for ( const s of [ 2.25, 2.48, 2.58, 2.67 ] ) for ( const y of [ 1.95, 2.09, 2.21 ] ) onSide( kit, s, y, () => kit.mark( [ [ - 0.007, - 0.04 ], [ 0.007, - 0.04 ], [ 0.007, 0.04 ], [ - 0.007, 0.04 ] ], { lift: 0.002, lod: 0 } ) );
		for ( const [ s, y ] of [ ...side < 0 ? [ [ 2.05, 2.18 ] ] : [], [ 11.03, 2.12 ] ] ) onSide( kit, s, y, () => { const r = s > 9 ? 0.1 : 0.055; kit.lathe( [ [ 0.006, r + 0.02 ], [ 0.007, r ], [ - 0.03, r - 0.004 ] ], { axis: 'y', face: 1, mat: 'paint', lod: 0 } ); kit.lathe( [ [ 0.003, r ], [ 0.003, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 1 } ); } );
		for ( const [ s, y ] of side > 0 ? [ [ 6.11, 2.99 ], [ 5.98, 2.55 ] ] : [ [ 4.79, 2.98 ], [ 6.1, 2.85 ] ] ) blister( kit, [ sideX( s, y ), y, s - 0.13 ], 0.28, 0.05 );
		// formation light in its frame, round lamp low on the cheek of the nose
		onSide( kit, 3.93, 2.09, () => { for ( const [ l, h, mat, lift ] of [ [ 0.31, 0.13, 'frame', 0.0015 ], [ 0.24, 0.055, 'formation', 0.003 ] ] ) kit.mark( [ [ - l / 2, - h / 2 ], [ l / 2, - h / 2 ], [ l / 2, h / 2 ], [ - l / 2, h / 2 ] ], { mat, lift, lod: 1 } ); } );
		part( kit, 'nose', () => onSide( kit, 0.45, 2.17, () => { kit.lathe( [ [ 0.012, 0.03 ], [ 0.012, 0.045 ], [ - 0.02, 0.062 ] ].reverse(), { axis: 'y', mat: 'paint', lod: 1 } ); kit.lathe( [ [ 0.014, 0.031 ], [ 0.012, 0 ] ], { axis: 'y', face: 1, mat: 'farpane', lod: 1 } ); } ) );
		// plate that carries the root of the flap on to the body; strake that hangs from the corner of the body ahead of the wing
		kit.prism( 'y', [ [ 0.5, 9.83 ], [ 1.12, 9.83 ], [ 0.5, 10.95 ] ], 1.935, 1.97, { mat: 'belly', bevel: 0.006, lod: 2 } ); kit.prism( 'x', [ [ 5.5, 1.885 ], [ 6.95, 1.885 ], [ 6.95, 1.46 ], [ 6.28, 1.46 ] ], 0.67, 0.69, { mat: 'belly', bevel: 0.005, lod: 2 } );
		for ( let i = 0; i < 12; i ++ ) { rivet( kit, [ 0.69, 1.86, 5.7 + i * 0.1 ], [ 1, 0, 0 ] ); if ( i < 7 ) rivet( kit, [ 0.69, 1.485, 6.3 + i * 0.1 ], [ 1, 0, 0 ] ); }
		if ( side < 0 ) ladderDoor( kit );

	} );
	// refuelling slot ahead of the windscreen with the black marks that guide the boom, blade antennas, anti-collision light, dome
	const top = ( s0, s1, x0, x1, lift, mat, bend = 0, lod = 1 ) => kit.skin( ( u, v ) => { const a = x0 + ( x1 - x0 ) * u, s = s0 + ( s1 - s0 ) * ( 1 - v ) + bend * a * a, x = a * ( 1 + 0.18 * ( s - s0 ) / Math.max( 0.3, s1 - s0 ) ); return [ x, topY( s, x ) + lift, s ]; }, [ 10, 4 ], 1, { mat, lod } );
	top( 0.98, 1.4, - 0.17, 0.17, 0.002, 'seam' ); top( 0.99, 1.39, - 0.16, 0.16, 0.004, 'belly' ); top( 1.17, 1.19, - 0.16, 0.16, 0.0055, 'seam', 0, 0 ); part( kit, 'nose', () => { top( 0.52, 0.56, - 0.25, 0.25, 0.004, 'marking', 1.1 ); top( 0.8, 0.83, - 0.2, 0.2, 0.004, 'marking', 0.8 ); top( 0.56, 0.8, - 0.018, 0.018, 0.004, 'marking' ); } );
	const blade = ( x, y, s, h, l, up = 1, o = {} ) => kit.prism( 'x', [ [ s, y ], [ s + l * ( o.a ?? 0.45 ), y + up * h ], [ s + l * ( o.b ?? 0.8 ), y + up * h ], [ s + l, y ] ], x - 0.012, x + 0.012, { mat: 'paint', bevel: 0.004, lod: 2 } ); blade( 0, TOP( 6.3 ) - 0.01, 6.19, 0.27, 0.36, 1, { a: - 0.19, b: 0.8 } ); kit.prism( 'x', [ [ 6.09, TOP( 6.3 ) + 0.24 ], [ 6.08, TOP( 6.3 ) + 0.27 ], [ 6.5, TOP( 6.3 ) + 0.27 ], [ 6.5, TOP( 6.3 ) + 0.24 ] ], - 0.02, 0.02, { mat: 'paint', bevel: 0.004, lod: 1 } );
	const black = ( x, y, s, l, h, up ) => kit.prism( 'x', [ [ s, y ], [ s + l * 0.12, y + up * h ], [ s + l * 0.88, y + up * h ], [ s + l, y ] ], x - 0.01, x + 0.01, { mat: 'black', bevel: 0.003, lod: 1 } ); black( 0, TOP( 5.4 ) - 0.01, 5.37, 0.09, 0.08, 1 ); black( - 0.22, 1.64, 2.64, 0.14, 0.2, - 1 ); black( - 0.22, 1.64, 4.85, 0.17, 0.24, - 1 );
	blade( 0, BOTTOM( 12.5 ) + 0.02, 12.42, 0.3, 0.27, - 1, { a: 0.55, b: 1.2 } ); blade( 0, BOTTOM( 13.3 ) + 0.02, 13.2, 0.34, 0.22, - 1, { a: 0.5, b: 1.0 } ); 
	kit.at( [ 0, TOP( 7.07 ) - 0.01, 7.07 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.03, 0.045 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.lathe( [ [ 0.03, 0.04 ], [ 0.075, 0.034 ], [ 0.09, 0 ] ], { axis: 'y', mat: 'red', lod: 1 } ); } ); blister( kit, [ 0, TOP( 5.7 ) - 0.02, 5.52 ], 0.38, 0.06 ); blister( kit, [ 0, TOP( 8.1 ) - 0.02, 8.05 ], 0.2, 0.05 );

}
/** Streamlined blister lying along the body, front end at the given point. */
function blister( kit, at, length, r ) { kit.at( at, () => kit.lathe( [ [ length, 0 ], [ length * 0.7, r * 0.55 ], [ length * 0.35, r ], [ length * 0.12, r * 0.8 ], [ 0, 0 ] ], { crease: 80, lod: 1 } ) ); }

/** Door of the telescopic boarding ladder on the left side under the windscreen frame, with its placard, handle and hinge pins. */
function ladderDoor( kit ) {

	onSide( kit, 3.13, 2.14, () => { kit.panel( 0.37, 0.68 ); kit.at( [ 0, 0, - 0.06 ], () => kit.panel( 0.17, 0.12 ) ); kit.mark( [ [ - 0.05, 0.24 ], [ 0.05, 0.24 ], [ 0.05, 0.27 ], [ - 0.05, 0.27 ] ], { mat: 'inside', lift: 0.002, lod: 0 } ); for ( const x of [ - 0.1, 0.1 ] ) kit.mark( [ [ x - 0.018, - 0.315 ], [ x + 0.018, - 0.315 ], [ x + 0.018, - 0.295 ], [ x - 0.018, - 0.295 ] ], { lift: 0.002, lod: 0 } ); } );

}

function cockpit( kit ) {

	// tub, pilot and glass sit on bones of their own whose names begin with "pit": the view folds them away while the player sits in here and src/render/cockpit/a10c.js draws the inside. The bubble goes with the canopy
	const pit = fn => kit.breakable( 'pit', 0, fn ), hood = fn => part( kit, 'canopy', fn ); kit.bone( 'pit_glass', { kind: 'part' } ); kit.piece( 'canopy', { bones: [ 'pit_glass' ] } );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		// tub: walls from the sills down, floor, bulkhead and shelf behind the seat
		const S = [ 1.67, 2.67, 3.65, 4.84 ], walls = []; for ( let i = 0; i < 3; i ++ ) for ( const k of [ - 1, 1 ] ) { const [ xa, ya ] = section( S[ i ] ).pts[ 0 ], [ xb, yb ] = section( S[ i + 1 ] ).pts[ 0 ], v = [ [ k * xa, ya, S[ i ] ], [ k * xa * 0.97, 2.3, S[ i ] ], [ k * xb * 0.97, 2.3, S[ i + 1 ] ], [ k * xb, yb, S[ i + 1 ] ] ]; walls.push( { v: k > 0 ? v : v.reverse() } ); }
		kit.polys( walls, { bevel: 0, cell: 0.4, lod: 1 } ); kit.box( [ - 0.48, 2.26, 1.7 ], [ 0.48, 2.31, 4.8 ], { bevel: 0, lod: 1 } ); kit.prism( 'x', [ [ 4.02, 2.31 ], [ 4.16, 3.12 ], [ 4.8, 3.12 ], [ 4.8, 2.31 ] ], - 0.44, 0.44, { bevel: 0.02, cell: 0.3, lod: 2 } ); kit.box( [ - 0.27, 3.12, 4.2 ], [ 0.27, 3.32, 4.62 ], { bevel: 0.03, lod: 1 } );
		// wall that closes the cockpit under the end of the canopy
		{ const half = arch( 4.83 ).map( ( [ x, y ] ) => [ Math.max( 0, x - 0.012 ), y - 0.012 ] ), foot = half[ half.length - 1 ][ 0 ] * 0.97, right = [ ...half, [ foot, 3.0 ] ]; kit.polys( [ { v: [ ...right, ...right.slice( 1 ).reverse().map( ( [ x, y ] ) => [ - x, y ] ) ].map( p => [ ...p, 4.83 ] ) } ], { bevel: 0, cell: 0, lod: 1 } ); }
		// glare shield, instrument panel with two screens, consoles, stick, big square head-up display
		kit.skin( ( u, v ) => { const s = 1.73 + 1.15 * u, [ x, y ] = section( s ).pts[ 0 ], a = ( v - 0.5 ) * 2; return [ a * x * 0.97, y + 0.17 * smooth( Math.min( 1, u * 1.3 ) ) * ( 1 - a ** 4 ), s ]; }, [ 8, 10 ], 0.9, { lod: 2 } );
		kit.prism( 'x', [ [ 2.86, 3.19 ], [ 2.92, 3.15 ], [ 2.9, 2.35 ], [ 2.78, 2.35 ] ], - 0.42, 0.42, { bevel: 0.01, lod: 1 } ); for ( const x of [ - 0.27, 0.27 ] ) kit.box( [ x - 0.075, 2.88, 2.91 ], [ x + 0.075, 3.04, 2.93 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		for ( const k of [ - 1, 1 ] ) { kit.box( [ k * 0.28, 2.31, 2.95 ], [ k * 0.48, 2.78, 4.0 ], { bevel: 0.02, lod: 1 } ); kit.rod( [ k * 0.13, 3.2, 2.68 ], [ k * 0.13, 3.58, 2.78 ], 0.01, { seg: 5, lod: 1 } ); } kit.box( [ - 0.14, 3.11, 2.42 ], [ 0.14, 3.24, 2.84 ], { bevel: 0.02, lod: 1 } ); kit.rod( [ - 0.13, 3.58, 2.78 ], [ 0.13, 3.58, 2.78 ], 0.008, { seg: 4, lod: 0 } ); kit.rod( [ 0, 2.32, 3.13 ], [ 0, 2.86, 3.06 ], 0.018, { seg: 6, lod: 0 } );

	} ) );
	pit( () => kit.with( { burns: true }, () => kit.polys( [ { v: [ [ - 0.125, 3.3, 2.72 ], [ 0.125, 3.3, 2.72 ], [ 0.125, 3.57, 2.78 ], [ - 0.125, 3.57, 2.78 ] ] } ], { mat: 'pane', bevel: 0, cell: 0, lod: 1 } ) ) );
	pit( () => { kit.at( [ 0, 2.84, 3.42 ], () => kit.pilot( { suit: 'gsuit', helmet: 'store', visor: 'visor', lean: 0.34, seat: 'cockpit' } ) ); kit.box( [ - 0.17, 3.36, 3.8 ], [ 0.17, 3.71, 3.96 ], { mat: 'cockpit', bevel: 0.03, cell: 0, lod: 1 } ); } );
	// windscreen of flat glass with round cheeks, bubble in one piece behind it
	pit( () => kit.with( { burns: true }, () => kit.skin( ( u, v ) => crown( 1.67 + u, v * 2 - 1 ), [ 2, 26 ], 1.2, { mat: 'pane', lod: 3 } ) ) );
	kit.on( 'pit_glass', () => kit.at( [ 0, - Y0, - S0 ], () => kit.with( { burns: true }, () => kit.skin( ( u, v ) => crown( 2.67 + 2.18 * u, v * 2 - 1 ), [ 14, 26 ], 1.6, { mat: 'pane', lod: 3 } ) ) ) );
	// painted frames 6 mm proud of the glass, dark inside: f( a, b ) gives station and v
	const strip = ( f, n, mat = 'paint', lod = 2 ) => { kit.skin( ( a, b ) => crown( ...f( a, b ), 0.007 ), n, 1.2, { mat, lod } ); kit.skin( ( a, b ) => crown( ...f( a, 1 - b ), - 0.01 ), n, 1.2, { mat: 'cockpit', lod: lod > 2 ? 1 : 0 } ); };
	strip( ( a, b ) => [ 1.67 + 0.05 * a, b * 2 - 1 ], [ 1, 12 ] ); strip( ( a, b ) => [ 2.59 + 0.08 * a, b * 2 - 1 ], [ 1, 26 ] ); hood( () => { strip( ( a, b ) => [ 2.67 + 0.07 * a, b * 2 - 1 ], [ 1, 26 ] ); strip( ( a, b ) => [ 4.62 + 0.23 * a, b * 2 - 1 ], [ 2, 20 ], undefined, 3 ); } );
	for ( const k of [ - 1, 1 ] ) {

		strip( ( a, b ) => { const s = 1.69 + 0.92 * a, x = 0.215 - 0.035 * a; return [ s, k * vAtX( s, k > 0 ? x - 0.03 + 0.06 * b : x + 0.03 - 0.06 * b ) ]; }, [ 5, 1 ] );
		// rail along the sill; behind the seat the metal climbs up to the end of the glass
		const low = s => { const e = crown( s, 1 )[ 1 ]; return vAtY( s, e + 0.05 + 0.24 * clamp( ( s - 3.2 ) / 1.65, 0, 1 ) ** 1.6 ); }; const sill = ( from, to, n ) => strip( ( a, b ) => { const s = from + ( to - from ) * a, v = low( s ); return [ s, k > 0 ? v + ( 1 - v ) * b : - 1 + ( 1 - v ) * b ]; }, [ n, 2 ], undefined, 3 ); sill( 1.69, 2.67, 6 ); hood( () => sill( 2.67, 4.83, 12 ) );
		for ( let i = 0; i < 16; i ++ ) { const t = ( i + 0.5 ) / 16, s = 2.63, p = crown( s, k * t, 0.007 ), q = crown( s, k * t, 0.05 ); kit.bolt( p, sub( q, p ), 0.006, { mat: 'steel' } ); }

	}

}

function gun( kit ) {

	// seven barrels, their ends just out of a perforated sleeve; the one that fires is on the centre line of the aircraft, so the bundle sits left of it
	kit.at( [ - 0.1, 1.8, 0 ], () => kit.with( { mat: 'gun', heat: { barrel: 1 } }, () => {

		for ( let i = 0; i < 7; i ++ ) kit.at( [ Math.cos( i / 7 * TAU ) * 0.08, Math.sin( i / 7 * TAU ) * 0.08, 0 ], () => kit.stamp( 'gun barrel', () => { kit.lathe( [ [ 0.98, 0.027 ], [ 0.06, 0.027 ], [ 0.012, 0.025 ], [ 0, 0.022 ], [ 0, 0.0155 ] ], { seg: 12, lod: 2, cell: 0 } ); kit.lathe( [ [ 0, 0.0155 ], [ 0.2, 0.0155 ], [ 0.2, 0 ] ], { inside: true, seg: 10, mat: 'inside', lod: 1, cell: 0 } ); } ) );
		kit.lathe( [ [ 0.32, 0.117 ], [ 0.055, 0.117 ], [ 0.045, 0.108 ], [ 0.045, 0.03 ] ], { lod: 3, cell: 0 } ); for ( let i = 0; i < 7; i ++ ) { const a = ( i + 0.5 ) / 7 * TAU; kit.bolt( [ Math.cos( a ) * 0.1, Math.sin( a ) * 0.1, 0.045 ], [ 0, 0, - 1 ], 0.007 ); }
		for ( let r = 0; r < 3; r ++ ) for ( let i = 0; i < 10; i ++ ) { const a = ( i + r * 0.5 ) / 10 * TAU, n = [ Math.cos( a ), Math.sin( a ), 0 ]; kit.stand( [ n[ 0 ] * 0.1165, n[ 1 ] * 0.1165, 0.095 + r * 0.06 ], n, () => kit.lathe( [ [ 0.0015, 0.019 ], [ 0.0015, 0 ] ], { axis: 'y', face: 1, seg: 8, mat: 'inside', lod: 1, cell: 0 } ) ); }
		kit.lathe( [ [ 0.4, 0.035 ], [ 0.03, 0.035 ], [ 0.012, 0.022 ], [ 0.012, 0 ] ], { lod: 1, cell: 0 } );

	} ) );
	// fairing under the nose with a steel ring at its front end, and the small wedge between it and the nose
	part( kit, 'nose', () => { kit.at( [ - 0.1, 1.8, 0 ], () => { kit.with( { soot: p => 0.7 * clamp( ( 0.7 - p[ 2 ] ) / 0.45, 0, 1 ) }, () => kit.lathe( [ [ 1.0, 0.13 ], [ 0.6, 0.145 ], [ 0.27, 0.14 ] ], { mat: 'belly', lod: 2, cell: 0 } ) ); kit.lathe( [ [ 0.27, 0.142 ], [ 0.24, 0.139 ], [ 0.238, 0.118 ] ], { mat: 'gun', lod: 2, cell: 0 } ); } ); kit.prism( 'x', [ [ 0.24, 1.93 ], [ 0.22, 1.95 ], [ 0.4, 2.06 ], [ 0.4, 1.9 ] ], - 0.125, - 0.075, { mat: 'paint', bevel: 0.008, lod: 1 } ); } );

}

function wings( kit ) {

	const joint = ( pts, face = 1 ) => kit.seam( ( u, v ) => face > 0 ? wing( v, u, 1 ) : wing( u, v, - 1 ), face > 0 ? pts.map( ( [ x, c ] ) => [ c, x ] ) : pts );
	kit.both( side => {

		const k = side > 0 ? 'r' : 'l', inner = fn => part( kit, 'wing_' + k, fn ), outer = fn => part( kit, 'outer_' + k, fn ), sheet = ( to, a, b, d ) => sheath( kit, fixed( to ), steps( a, b, d ), 9 ), behind = from => ( x, w ) => wing( x, from + ( 1 - from ) * w * w, w < 0 ? - 1 : 1 );
		// the lids at the two breaks close only the part behind the spars: in front of it stumps() shows the torn end
		sheet( 1, 0.5, BAYS[ 0 ][ 0 ] ); sheet( FLAP, ...BAYS[ 0 ] ); sheet( 1, BAYS[ 0 ][ 1 ], BREAK, 0.4 ); lid( kit, fixed( 1 ), BAYS[ 0 ][ 0 ], 1 ); lid( kit, fixed( 1 ), BAYS[ 0 ][ 1 ], - 1 ); lid( kit, behind( FLAP ), BREAK, 1 );
		inner( () => { sheet( FLAP, ...BAYS[ 1 ] ); sheet( 1, BAYS[ 1 ][ 1 ], TIPS[ 0 ] ); lid( kit, fixed( 1 ), BAYS[ 1 ][ 1 ], - 1 ); lid( kit, behind( AILERON ), TIPS[ 0 ], 1, 'inside' ); } );
		outer( () => { sheet( AILERON, ...TIPS ); lid( kit, fixed( 1 ), TIPS[ 1 ], - 1 ); sheath( kit, fixed( 1 ), [ TIPS[ 1 ], DROOP, 8.35, 8.5, 8.6, 8.68, 8.73, 8.755, END ], 9, { size: 1.2 } ); } );
		// rear wall of the fixed wing and the dark seal in the gap in front of the flaps
		for ( const [ a, b, c, put ] of [ [ ...BAYS[ 0 ], FLAP, fn => fn() ], [ ...BAYS[ 1 ], FLAP, inner ], [ ...TIPS, AILERON, outer ] ] ) put( () => { kit.polys( [ { v: [ wing( a, c, 1 ), wing( a, c, - 1 ), wing( b, c, - 1 ), wing( b, c, 1 ) ] } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 2 } ); const v = [ wing( a, c - 0.01, 0 ), wing( b, c - 0.01, 0 ), wing( b, c + 0.05, 0 ), wing( a, c + 0.05, 0 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); } );
		// joints of slats, spars and sheets, rivets along them
		for ( const f of [ 1, - 1 ] ) { joint( [ [ 0.74, 0.13 ], [ 2.24, 0.13 ] ], f ); joint( [ [ 0.74, 0.42 ], [ BREAK, 0.42 ] ], f ); for ( const x of [ 0.74, 1.5 ] ) joint( [ [ x, 0.02 ], [ x, 0.7 ] ], f ); inner( () => { joint( [ [ 3.02, 0.13 ], [ 4.98, 0.14 ] ], f ); joint( [ [ BREAK, 0.42 ], [ 4.98, 0.42 ] ], f ); for ( const x of [ 3.7, 4.4 ] ) joint( [ [ x, 0.02 ], [ x, 0.7 ] ], f ); } ); outer( () => { joint( [ [ 5.06, 0.14 ], [ 8.1, 0.16 ] ], f ); joint( [ [ 5.06, 0.42 ], [ 8.1, 0.42 ] ], f ); for ( const x of [ 5.9, 6.6, 7.4, 8.12 ] ) joint( [ [ x, 0.02 ], [ x, 0.68 ] ], f ); } ); }
		const rivets = ( x, c0, c1, n ) => { for ( let i = 0; i < n; i ++ ) rivet( kit, wing( x, c0 + ( c1 - c0 ) * i / ( n - 1 ), 1 ), UP ); }; for ( const x of [ 0.8, 1.44, 1.56 ] ) rivets( x, 0.16, 0.69, 14 ); inner( () => { for ( const x of [ 3.64, 3.76, 4.34 ] ) rivets( x, 0.16, 0.69, 14 ); } ); outer( () => { for ( const x of [ 5.84, 5.96, 6.66, 7.34 ] ) rivets( x, 0.18, 0.66, 11 ); } );
		// tip: navigation light, formation strip, static wicks; pressure probe ahead of the right wing
		outer( () => {

			const p = wing( 8.62, 0.2, 1 ); kit.at( [ p[ 0 ] + 0.03, p[ 1 ] - 0.02, p[ 2 ] ], () => kit.lathe( [ [ 0.2, 0.012 ], [ 0.12, 0.036 ], [ 0.04, 0.034 ], [ 0, 0 ] ], { mat: side > 0 ? 'green' : 'red', crease: 70, lod: 1 } ) ); kit.skin( ( u, v ) => wing( 8.45 + 0.08 * v, 0.38 + 0.34 * u, 1 ).map( ( q, i ) => i === 1 ? q + 0.003 : q ), [ 6, 1 ], 0.4, { mat: 'formation', lod: 1 } );
			for ( const x of [ 6.3, 7.2, 7.9, 8.3 ] ) { const q = wing( x, 1, 1 ); kit.rod( q, [ q[ 0 ], q[ 1 ], q[ 2 ] + 0.13 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); }
			if ( side > 0 ) { const q = wing( 8.2, 0.004, 1 ); kit.tube( [ [ q[ 0 ], q[ 1 ], q[ 2 ] + 0.25 ], [ q[ 0 ], q[ 1 ] - 0.03, q[ 2 ] - 0.3 ], [ q[ 0 ], q[ 1 ] - 0.03, q[ 2 ] - 1.2 ] ], t => 0.022 - 0.01 * t, { round: 0.1, seg: 8, lod: 2 } ); }

		} );

	} );

}

function wheelPods( kit ) {

	kit.both( side => {

		const [ s0, s1 ] = POD_END, S = u => s0 + ( s1 - s0 ) * ( u < 0.3 ? 0.55 * u * u / 0.3 : 0.165 + ( u - 0.3 ) * 1.193 );
		// shell from its cap to the tail, the cap itself black
		kit.skin( ( u, v ) => pod( S( u ), - v * TAU ), [ 22, 24 ], 2.4, { wrapV: true, lod: 3 } ); kit.skin( ( u, v ) => pod( s0 + 0.42 * u * u, - v * TAU, 0.004 ), [ 6, 24 ], 0.7, { wrapV: true, mat: 'band0', lod: 2 } );
		// open well below: the wheel stands half out of it when it is up
		kit.skin( ( u, v ) => { const s = 6.36 + 0.86 * u, w = POD.w( s ) * 1.045, x = ( 0.5 - v ) * Math.min( 0.36, 1.5 * w ), y = POD.y( s ) - POD.h( s ) * 1.045 * ( 1 - ( Math.abs( x ) / w ) ** 3.1 ) ** ( 1 / 3.1 ); return [ POD.x + x, y - 0.004, s ]; }, [ 6, 4 ], 0.8, { mat: 'inside', lod: 2 } );
		for ( const s of [ 6.42, 8.4, 9.1 ] ) kit.seam( ( u, v ) => pod( s + u - 0.5, - v * TAU ), [ [ 0.5, 0 ], [ 0.5, 1 ] ], { step: 0.07 } ); kit.at( pod( 6.5, 0.2 ), () => kit.lathe( [ [ 0.1, 0.008 ], [ 0.05, 0.022 ], [ 0, 0 ] ], { mat: 'red', crease: 70, lod: 0 } ) );

	} );

}

function engines( kit ) {

	kit.both( side => part( kit, side > 0 ? 'engine_r' : 'engine_l', () => {

		const { duct, lip, skin } = NACELLE, at = ( path, lift ) => ( u, v ) => nacelle( path, u, v, lift ), ring = ( s, mat = 'seam' ) => kit.seam( at( skin ), [ [ along( skin, s ), 0 ], [ along( skin, s ), 1 ] ], { step: 0.16, mat } );
		kit.skin( at( duct ), [ 3, 32 ], 1.5, { wrapV: true, mat: 'throat', lod: 3 } ); kit.skin( at( lip ), [ 3, 32 ], 2.4, { wrapV: true, mat: 'paint', lod: 3 } ); kit.skin( at( skin ), [ skin.length - 1, 32 ], 2.4, { wrapV: true, mat: 'paint', lod: 3 } );
		for ( const s of [ 9.84, 10.16, 11.3, 12.17, 12.44, 12.88 ] ) ring( s ); for ( const v of [ 0.06, 0.32, 0.44, 0.94 ] ) kit.seam( at( skin ), [ [ along( skin, 9.84 ), v ], [ along( skin, 12.44 ), v ] ] );
		// fan with its spinner in front of the dark
		kit.at( [ 1.42, NACELLE.intake, 0.42 ], () => {

			kit.lathe( [ [ 9.97, 0.63 ], [ 9.97, 0 ] ], { mat: 'inside', face: - 1, lod: 3, cell: 0 } ); kit.lathe( [ [ 9.97, 0.617 ], [ 9.82, 0.617 ] ], { mat: 'inside', inside: true, lod: 1, cell: 0 } ); kit.lathe( [ [ 9.94, 0.275 ], [ 9.86, 0.272 ], [ 9.79, 0.245 ], [ 9.72, 0.185 ], [ 9.68, 0.1 ], [ 9.668, 0 ] ], { mat: 'store', crease: 60, lod: 2, cell: 0 } );
			kit.with( { mat: 'fan', ao: 0.45 }, () => { for ( let i = 0; i < 28; i ++ ) kit.at( [ 0, 0, 9.86 ], { roll: i / 28 * TAU }, () => kit.stamp( 'fan blade', () => kit.skin( ( u, v ) => { const r = 0.262 + 0.348 * u, a = 0.55 + 0.5 * u, w = ( v - 0.5 ) * ( 0.12 + 0.05 * u ); return [ w * Math.sin( a ), r, w * Math.cos( a ) + 0.02 ]; }, [ 4, 2 ], 0.3, { double: true, lod: 1 } ) ) ); } );

		} );
		// cold jet round the core, core pipe with its plug: no afterburner, no flame
		kit.at( [ 1.42, 2.963, 0 ], () => { kit.lathe( [ [ 13.02, 0.487 ], [ 13.02, 0.466 ], [ 12.7, 0.48 ] ], { mat: 'flap0', inside: true, lod: 2, cell: 0 } ); kit.lathe( [ [ 12.72, 0.48 ], [ 12.72, 0.2 ] ], { mat: 'inside', face: 1, lod: 3, cell: 0 } ); kit.lathe( [ [ 13.15, 0.236 ], [ 13.15, 0.25 ], [ 13.0, 0.275 ], [ 12.7, 0.33 ] ], { mat: 'flap2', lod: 3, cell: 0 } ); kit.lathe( [ [ 13.15, 0.236 ], [ 12.7, 0.245 ] ], { mat: 'burner', inside: true, lod: 2, cell: 0 } ); kit.lathe( [ [ 12.72, 0.245 ], [ 12.72, 0 ] ], { mat: 'inside', face: 1, lod: 3, cell: 0 } ); kit.lathe( [ [ 13.1, 0 ], [ 13.06, 0.03 ], [ 12.74, 0.12 ] ], { mat: 'flap2', crease: 60, lod: 1, cell: 0 } ); } );
		// latches of the cowling
		for ( const s of [ 10.5, 10.9, 11.6, 12.0 ] ) { const p = nacelle( skin, along( skin, s ), 0.2, 0.001 ), q = nacelle( skin, along( skin, s ), 0.2, 0.05 ); kit.stand( p, sub( q, p ), () => kit.box( [ - 0.03, 0, - 0.05 ], [ 0.03, 0.006, 0.05 ], { mat: 'seam', bevel: 0.002, cell: 0, lod: 0 } ) ); }

	} ) );
	// pylon out of the shoulder of the body, with its tail behind the engine; it stays when the engine is shot off
	kit.both( () => {

		kit.foil( MOUNT, { ...LENS, tip: false, cells: [ 8, 4 ] } ); for ( const [ a, b, c ] of [ [ 0.36, 0.44, 0.56 ], [ 0.82, 0.74, 0.62 ] ] ) kit.foil( [ rib( [ a, 2.7 + ( a - 0.4 ) * 0.4, 9.95, 2.8 ], 0.21 ), rib( [ b, 2.7 + ( b - 0.4 ) * 0.4, 10.1, 2.5 ], 0.145 ), rib( [ c, 2.7 + ( c - 0.4 ) * 0.4, 10.15, 2.4 ], 0.119 ) ].sort( ( p, q ) => p.at[ 0 ] - q.at[ 0 ] ), { ...LENS, tip: false, cells: [ 8, 1 ], lod: 1 } ); kit.foil( [ rib( [ 0.4, 2.7, 11.4, 1.6 ], 0.1 ), rib( [ 1.0, 2.9, 11.4, 1.42 ], 0.07 ) ], { ...LENS, cells: [ 6, 3 ] } );

	} );

}

function tail( kit ) {

	const cut = y => finRib( y ), ribs = ( a, b ) => [ cut( a ), ...FIN.filter( r => r.at[ 1 ] > a + 0.01 && r.at[ 1 ] < b - 0.01 ), cut( b ) ], K = 0.63, at = t => ribBetween( STAB[ 0 ], STAB[ 1 ], t );
	// tailplane, whole at the root and the tip, elevator cut out between them
	kit.both( side => {

		const k = side > 0 ? 'r' : 'l', stab = fn => part( kit, 'stab_' + k, fn ), fin = fn => part( kit, 'fin_' + k, fn ), seal = ( a, b ) => { const m = ( u, c ) => mix( foilPoint( ...STAB, u, c, 1, LENS ), foilPoint( ...STAB, u, c, - 1, LENS ), 0.5 ), v = [ m( a, ELEVATOR - 0.02 ), m( b, ELEVATOR - 0.02 ), m( b, ELEVATOR + 0.03 ), m( a, ELEVATOR + 0.03 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); };
		kit.foil( [ STAB[ 0 ], at( 0.09 ) ], { ...LENS, under: 'belly', cells: [ 8, 2 ] } ); kit.foil( [ at( 0.09 ), at( STUB ) ], { ...LENS, under: 'belly', to: ELEVATOR - 0.01, tip: false, cells: [ 8, 1 ] } ); seal( 0.09, STUB );
		stab( () => { kit.foil( [ at( STUB ), at( 0.95 ) ], { ...LENS, under: 'belly', to: ELEVATOR - 0.01, tip: false, cells: [ 8, 4 ] } ); kit.foil( [ at( 0.95 ), STAB[ 1 ] ], { ...LENS, under: 'belly', root: true, cells: [ 8, 1 ] } ); seal( STUB, 0.95 ); } );
		for ( const [ put, ...lines ] of [ [ fn => fn(), [ [ 0.1, 0.12 ], [ STUB, 0.12 ] ] ], [ stab, [ [ STUB, 0.12 ], [ 0.97, 0.12 ] ], [ [ 0.35, 0.03 ], [ 0.35, 0.62 ] ], [ [ 0.66, 0.03 ], [ 0.66, 0.62 ] ] ] ] ) for ( const f of [ 1, - 1 ] ) for ( const p of lines ) put( () => kit.seam( ( u, v ) => f > 0 ? foilPoint( ...STAB, v, u, 1, LENS ) : foilPoint( ...STAB, u, v, - 1, LENS ), f > 0 ? p.map( ( [ a, b ] ) => [ b, a ] ) : p ) );
		// fin on its end
		fin( () => {

			kit.foil( ribs( FIN[ 0 ].at[ 1 ], 1.9 ), { ...SIDE, root: true, cells: [ 10, 1 ] } ); kit.foil( ribs( 1.9, 4.3 ), { ...SIDE, to: RUDDER - 0.008, tip: false, cells: [ 8, 5 ] } ); kit.foil( ribs( 4.3, 4.47 ), { ...SIDE, root: true, cells: [ 10, 1 ] } );
			const seal = ( y, c ) => mix( onFin( y, c, 1 ), onFin( y, c, - 1 ), 0.5 ), v = [ seal( 1.9, RUDDER - 0.02 ), seal( 1.9, RUDDER + 0.03 ), seal( 4.3, RUDDER + 0.03 ), seal( 4.3, RUDDER - 0.02 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } );
			for ( const f of [ 1, - 1 ] ) for ( const p of [ [ [ 1.95, 0.13 ], [ 4.25, 0.13 ] ], [ [ 1.95, 0.02 ], [ 1.95, 0.68 ] ], [ [ 2.75, 0.13 ], [ 2.75, 0.68 ] ], [ [ 3.6, 0.13 ], [ 3.6, 0.68 ] ], [ [ 4.15, 0.02 ], [ 4.15, 0.68 ] ] ] ) kit.seam( ( u, v ) => f > 0 ? onFin( u, v, 1 ) : onFin( v, u, - 1 ), f > 0 ? p : p.map( ( [ a, b ] ) => [ b, a ] ) );
			// fairing of the rudder's actuator, warning receivers, lamp
			for ( const f of [ 1, - 1 ] ) { const p = onFin( 2.05, 0.37, f ); kit.at( p, { pitch: - 0.1 }, () => kit.lathe( [ [ 0.82, 0 ], [ 0.6, 0.03 ], [ 0.22, 0.045 ], [ 0.05, 0.032 ], [ 0, 0 ] ], { crease: 70, lod: 1 } ) ); }
			for ( const c of [ 0.22, 0.58 ] ) { const p = onFin( 1.79, c, 1 ); kit.stand( p, [ 1, 0, 0 ], () => kit.lathe( [ [ - 0.01, 0.085 ], [ 0.03, 0.07 ], [ 0.055, 0.035 ], [ 0.06, 0 ] ], { axis: 'y', mat: 'radome', crease: 70, lod: 1 } ), UP ); }
			kit.skin( ( u, v ) => { const q = onFin( 2.28 + 1.12 * u, 0.32 + 0.03 * v, 1 ); q[ 0 ] += 0.004; return q; }, [ 1, 1 ], 0.5, { mat: 'formation', lod: 2 } );
			for ( const y of [ 2.6, 3.3, 4.0 ] ) { const q = onFin( y, 1, 1 ); kit.rod( q, [ q[ 0 ], q[ 1 ], q[ 2 ] + 0.12 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); }

		} );
		stab( () => kit.polys( [ { v: Array.from( { length: 9 }, ( _, i ) => foilPoint( STAB[ 1 ], { ...STAB[ 1 ], at: [ 3.87, 2.2, 14.08 ] }, 0, 0.02 + 0.6 * ( i < 5 ? i / 4 : 0 ) + ( i > 4 ? 0.6 * ( 8 - i ) / 4 + 0.075 : 0 ), i < 5 ? - 1 : 1, LENS ) ).reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ) );

	} );

}

function surfaces( kit ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn );
	for ( const s of [ 1, - 1 ] ) {

		const n = s > 0 ? 'r' : 'l', side = p => H( s * p[ 0 ], p[ 1 ], p[ 2 ] ), own = ( id, ...bones ) => kit.piece( \`\${ id }_\${ n }\`, { bones: bones.map( b => \`\${ b }_\${ n }\` ) } ), along = ( p, q ) => { const d = [ q[ 0 ] - p[ 0 ], s * ( q[ 1 ] - p[ 1 ] ), s * ( q[ 2 ] - p[ 2 ] ) ], l = Math.hypot( ...d ); return d.map( v => v / l ); };   // axis towards +x on both sides: a positive angle is trailing edge down
		const panel = ( name, a, b, c, f, spec, mats, flex ) => { const p = wing( a, c + 0.02, spec.pivot ?? 0 ), q = wing( b, c + 0.02, spec.pivot ?? 0 ); kit.bone( \`\${ name }_\${ n }\`, { kind: 'surface', at: side( p ), axis: along( p, q ), ...spec } ); kit.on( \`\${ name }_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex }, () => { sheath( kit, f, steps( a, b, 0.8 ), 5, { ...mats, size: 1.4 } ); lid( kit, f, a, - 1 ); lid( kit, f, b, 1 ); } ) ) ) ); };
		BAYS.forEach( ( [ a, b ], i ) => panel( \`flap\${ i }\`, a + 0.012, b - 0.012, FLAP + 0.006, flap( FLAP + 0.006 ), { channel: 'flaps', gain: 0.52 }, {}, GIVE.flap ) ); own( 'flap_in', 'flap0' ); own( 'flap_out', 'flap1' );
		// ailerons are split: both halves turn together, and open like a mouth as airbrakes, light paint inside
		for ( const up of [ true, false ] ) panel( up ? 'aileron_up' : 'aileron_low', TIPS[ 0 ] + 0.012, TIPS[ 1 ] - 0.012, AILERON + 0.006, leaf( AILERON + 0.006, up ), { channel: 'aileron', gain: s * 0.36, mix: { airbrake: up ? - 0.95 : 0.95 } }, up ? { under: 'throat' } : { mat: 'throat' }, GIVE.outer ); own( 'outer', 'aileron_up', 'aileron_low' );
		const a = ribBetween( STAB[ 0 ], STAB[ 1 ], 0.096 ), b = ribBetween( STAB[ 0 ], STAB[ 1 ], 0.944 ), h = r => [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] + r.chord * ELEVATOR ]; kit.bone( \`elevator_\${ n }\`, { kind: 'surface', at: side( h( a ) ), axis: along( h( a ), h( b ) ), channel: 'elevator', gain: - 0.42 } ); own( 'stab', 'elevator' );
		kit.on( \`elevator_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE.stab }, () => kit.foil( [ a, b ], { ...LENS, under: 'belly', from: ELEVATOR, root: true, cells: [ 3, 4 ] } ) ) ) ) );
		const lo = finRib( 1.912 ), hi = finRib( 4.288 ), g = r => [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] + r.chord * RUDDER ], p = g( lo ), q = g( hi ), d = [ 0, q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...d ); kit.bone( \`rudder_\${ n }\`, { kind: 'surface', at: side( p ), axis: d.map( v => v / l ), channel: 'rudder', gain: - 0.44 } ); own( 'fin', 'rudder' );
		kit.on( \`rudder_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE.fin }, () => kit.foil( [ lo, finRib( 2.3 ), hi ], { ...SIDE, from: RUDDER, root: true, cells: [ 3, 3 ] } ) ) ) ) );

	}

}

/** Front door of the nose gear, closed: a piece of the lower right corner of the body. u = 0 front, 1 rear, v = 0 its hinge, half way up the corner in front and on the edge of the belly behind, 1 its inner edge; lift = metres off the skin. */
const noseDoor = ( u, v, lift ) => {

	const s = 1.13 + 1.37 * u, o = outline( s ), g = 11 + 4.5 * u, n = Math.floor( g ), path = [ mix( o[ n ], o[ n + 1 ], g - n ), ...o.slice( n + 1, 20 ), [ 0.2, o[ 19 ][ 1 ], s ] ], way = [ 0 ];
	for ( let i = 1; i < path.length; i ++ ) way.push( way[ i - 1 ] + Math.hypot( ...sub( path[ i ], path[ i - 1 ] ) ) );
	const w = v * way[ way.length - 1 ]; let i = 0; while ( i < path.length - 2 && way[ i + 1 ] < w ) i ++;
	const e = sub( path[ i + 1 ], path[ i ] ), l = Math.hypot( ...e ) || 1, p = mix( path[ i ], path[ i + 1 ], ( w - way[ i ] ) / l ); return [ p[ 0 ] - e[ 1 ] / l * lift, p[ 1 ] + e[ 0 ] / l * lift, s ];

};
function undercarriage( kit ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn ), X = [ 1, 0, 0 ];
	for ( const s of [ 1, - 1 ] ) {

		// main leg beside its wheel, folds forward into the pod; the wheel stays half outside, so it is never hidden
		const n = s > 0 ? 'r' : 'l'; kit.bone( \`main_leg_\${ n }\`, { kind: 'fold', at: H( s * 2.62, 1.7, 8.05 ), axis: X, angle: 1.74, from: 0, to: 1 } ); kit.piece( \`gear_\${ n }\`, { bones: [ \`main_leg_\${ n }\` ] } );
		kit.on( \`main_leg_\${ n }\`, () => draw( () => kit.mirrored( s, () => {

			kit.tube( [ [ 2.44, 1.62, 8.3 ], [ 2.44, 0.98, 8.42 ] ], 0.066, { mat: 'gear', seg: 14, lod: 3 } ); kit.rod( [ 2.44, 1.0, 8.42 ], [ 2.44, 0.46, 8.52 ], 0.046, { mat: 'steel', seg: 12, lod: 3 } ); kit.rod( [ 2.42, 0.457, 8.53 ], [ 2.6, 0.457, 8.53 ], 0.045, { mat: 'gear', lod: 2 } ); kit.at( [ 2.44, 0.457, 8.53 ], () => kit.lathe( [ [ 0.05, 0.03 ], [ 0.05, 0.075 ], [ - 0.06, 0.075 ], [ - 0.06, 0.03 ] ], { axis: 'x', mat: 'gear', lod: 1 } ) );
			kit.tube( [ [ 2.44, 1.0, 8.5 ], [ 2.44, 0.8, 8.7 ], [ 2.44, 0.52, 8.57 ] ], 0.016, { mat: 'gear', seg: 6, lod: 1 } ); kit.tube( [ [ 2.44, 1.12, 8.38 ], [ 2.44, 1.56, 7.9 ] ], 0.03, { mat: 'gear', seg: 8, lod: 2 } ); kit.tube( [ [ 2.5, 1.45, 8.38 ], [ 2.52, 1.05, 8.46 ], [ 2.5, 0.62, 8.54 ] ], 0.009, { mat: 'black', round: 0.08, seg: 5, lod: 0 } );
			kit.at( [ 2.62, 0.457, 8.53 ], () => kit.tyre( 0.457, 0.28, { rim: 'gear' } ) ); kit.at( [ 2.51, 0.457, 8.53 ], () => kit.lathe( [ [ 0.04, 0.22 ], [ - 0.02, 0.21 ], [ - 0.02, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );
			// cover behind the leg: becomes the skin of the pod under it
			kit.skin( ( u, v ) => { const a = ( v - 0.5 ) * 2; return [ 2.6 + a * 0.2, 1.5 - 0.5 * u, 8.62 + 0.1 * u - 0.05 * a * a ]; }, [ 3, 6 ], 0.4, { mat: 'belly', double: true, lod: 2 } );

		} ) ) );

	}
	// nose leg right of the centre line, folds forward into the belly under the cockpit; two lamps on it
	draw( () => { const well = ( p, w, l ) => kit.stand( p, [ 0, - 1, 0 ], () => kit.box( [ - w / 2, - 0.01, - l / 2 ], [ w / 2, 0.003, l / 2 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ) ); kit.skin( ( u, v ) => noseDoor( 0.02 + 0.96 * u, 0.12 + 0.84 * v, 0.003 ), [ 6, 9 ], 0.6, { mat: 'inside', lod: 2 } ); well( [ 0.36, 1.62, 3.08 ], 0.16, 1.1 ); } );
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0.36, 1.78, 3.33 ), axis: X, angle: 1.5, from: 0.1, to: 0.85, hide: true } );
	kit.on( 'nose_leg', () => draw( () => {

		kit.rod( [ 0.36, 1.78, 3.33 ], [ 0.36, 0.98, 3.21 ], 0.056, { mat: 'gear', seg: 14, lod: 3 } ); kit.rod( [ 0.36, 1.0, 3.21 ], [ 0.36, 0.62, 3.15 ], 0.038, { mat: 'steel', seg: 12, lod: 3 } ); kit.tube( [ [ 0.36, 0.64, 3.155 ], [ 0.47, 0.56, 3.14 ], [ 0.47, 0.305, 3.1 ], [ 0.36, 0.305, 3.1 ] ], 0.027, { mat: 'gear', round: 0.05, seg: 8, lod: 1 } ); kit.tube( [ [ 0.36, 1.2, 3.25 ], [ 0.36, 1.68, 3.56 ] ], 0.04, { mat: 'gear', seg: 8, lod: 1 } );
		kit.tube( [ [ 0.36, 1.02, 3.26 ], [ 0.36, 0.86, 3.4 ], [ 0.36, 0.66, 3.2 ] ], 0.013, { mat: 'gear', seg: 6, lod: 0 } ); kit.at( [ 0.36, 0.305, 3.1 ], () => kit.tyre( 0.305, 0.18, { rim: 'gear', grooves: 2 } ) ); for ( const [ x, y, s ] of [ [ 0.4, 1.5, 3.1 ], [ 0.53, 0.92, 3.06 ] ] ) kit.at( [ x, y, s ], () => kit.lamp( 0.08, { depth: 0.08, mat: 'dark' } ) );

	} ) );
	// doors, as the photographs show them: the front one is a piece of the lower right corner of the body and swings out about its edge, a narrow one hangs behind the leg
	const h0 = noseDoor( 0, 0, 0 ), axis = unit( sub( noseDoor( 1, 0, 0 ), h0 ) ), SWING = 1.5;
	kit.bone( 'nose_door_r', { kind: 'fold', at: H( ...h0 ), axis, angle: - SWING, from: 0.7, to: 1 } );
	kit.on( 'nose_door_r', () => draw( () => { for ( const [ lift, mat ] of [ [ 0.012, 'belly' ], [ 0.005, 'gear' ] ] ) kit.skin( ( u, v ) => turned( noseDoor( u, mat === 'gear' ? 1 - v : v, lift ), h0, axis, SWING ), [ 6, 9 ], 0.6, { mat, lod: 2 } ); } ) );
	kit.bone( 'nose_door_l', { kind: 'fold', at: H( 0.36, 1.615, 3.66 ), axis: X, angle: 1.39, from: 0.7, to: 1 } ); kit.on( 'nose_door_l', () => draw( () => kit.prism( 'x', [ [ 3.65, 1.62 ], [ 3.67, 1.62 ], [ 3.47, 0.52 ], [ 3.45, 0.52 ] ], 0.27, 0.45, { mat: 'belly', bevel: 0.004, cell: 0.4, lod: 2 } ) ) ); kit.piece( 'gear_n', { bones: [ 'nose_leg', 'nose_door_r', 'nose_door_l' ] } );

}

/** Heat-seeking missile, 2.87 m, nose at the origin, pointing towards -z. */
function sidewinder( kit ) {

	const r = 0.0635, L = 2.87; kit.lathe( [ [ L, 0 ], [ L, r * 0.8 ], [ L - 0.04, r ], [ 0.16, r ], [ 0.08, r * 0.8 ], [ 0.045, r * 0.62 ] ], { mat: 'store', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.045, r * 0.62 ], [ 0.015, r * 0.42 ], [ 0, 0 ] ], { mat: 'glass', crease: 60, lod: 2, cell: 0 } );
	for ( const [ z, m ] of [ [ 0.62, 'band2' ], [ 1.02, 'marking' ] ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: m, lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.28, r ], [ 0.5, r + 0.19 ], [ 0.52, r + 0.19 ], [ 0.5, r ] ], - 0.004, 0.004, { mat: 'steel', bevel: 0.001, cell: 0, lod: 2 } ); kit.prism( 'x', [ [ 2.27, r ], [ 2.6, r + 0.255 ], [ 2.84, r + 0.255 ], [ 2.85, r ] ], - 0.005, 0.005, { mat: 'store', bevel: 0.001, cell: 0, lod: 2 } ); } );

}
/** Television or infrared guided missile, 2.49 m, nose at the origin. */
function maverick( kit ) {

	const r = 0.1525; kit.lathe( [ [ 2.49, 0 ], [ 2.49, r * 0.7 ], [ 2.44, r * 0.96 ], [ 2.3, r ], [ 0.42, r ], [ 0.2, r * 0.86 ], [ 0.09, r * 0.66 ] ], { mat: 'mav', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.09, r * 0.66 ], [ 0.03, r * 0.45 ], [ 0, 0 ] ], { mat: 'glass', crease: 70, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.98, r + 0.001 ], [ 0.94, r + 0.001 ] ], { mat: 'band2', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.75, r ], [ 1.98, r + 0.21 ], [ 2.12, r + 0.21 ], [ 2.12, r ] ], - 0.006, 0.006, { mat: 'mav', bevel: 0.002, cell: 0, lod: 2 } ); kit.prism( 'x', [ [ 2.2, r ], [ 2.24, r + 0.2 ], [ 2.44, r + 0.2 ], [ 2.44, r ] ], - 0.006, 0.006, { mat: 'mav', bevel: 0.002, cell: 0, lod: 1 } ); } );

}
/** Low drag bomb, 2.2 m, nose at the origin: body, a little rounder in the first two levels, and the tail that a laser guided one does not have. */
function bomb( kit ) {

	const r = 0.1365; kit.lathe( [ [ 2.2, 0 ], [ 2.2, r * 0.3 ], [ 1.98, r * 0.42 ], [ 1.62, r * 0.72 ], [ 1.4, r * 0.88 ], [ 1.12, r ], [ 0.78, r ], [ 0.5, r * 0.9 ], [ 0.26, r * 0.66 ], [ 0.1, r * 0.4 ], [ 0.06, r * 0.32 ], [ 0.0, r * 0.2 ], [ 0, 0 ] ], { mat: 'bomb', crease: 30, lod: 1, cell: 0 } ); kit.lathe( [ [ 2.2, 0 ], [ 2.2, r * 0.3 ], [ 1.62, r * 0.72 ], [ 1.12, r ], [ 0.78, r ], [ 0.26, r * 0.66 ], [ 0, 0 ] ], { mat: 'bomb', crease: 30, from: 2, lod: 3, seg: 13, cell: 0 } ); kit.lathe( [ [ 0.3, r * 0.722 ], [ 0.26, r * 0.67 ] ], { mat: 'band2', lod: 1, cell: 0 } );

}
function bombTail( kit ) {

	const r = 0.1365;
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => kit.prism( 'x', [ [ 1.66, r * 0.68 ], [ 1.95, r * 1.35 ], [ 2.18, r * 1.35 ], [ 2.18, r * 0.35 ] ], - 0.004, 0.004, { mat: 'bomb', bevel: 0.001, cell: 0, lod: 0 } ) );
	plates( kit, 'bomb', true, 1, [ [ 1.66, r * 0.68 ], [ 1.95, r * 1.35 ], [ 2.18, r * 1.35 ], [ 2.18, r * 0.35 ] ] );   // from the second level on: flat

}
/** Pod of seven rocket tubes, 1.55 m, front face at the origin. nth: which of the pods. The noses that can be seen go one by one as the rockets leave. */
function rockets( kit, nth ) {

	const r = 0.13; kit.lathe( [ [ 1.55, r * 0.86 ], [ 1.52, r * 0.97 ], [ 1.46, r ], [ 0.05, r ], [ 0.01, r * 0.97 ], [ 0, r * 0.93 ] ], { mat: 'store', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0, r * 0.93 ], [ 0.004, 0 ] ], { mat: 'dark', face: - 1, lod: 2, cell: 0 } ); kit.lathe( [ [ 1.55, r * 0.86 ], [ 1.54, 0 ] ], { mat: 'dark', face: 1, lod: 2, cell: 0 } );
	for ( let i = 0; i < 7; i ++ ) { const a = i / 6 * TAU, k = i < 6 ? 0.079 : 0; for ( const [ z, f ] of [ [ - 0.002, - 1 ], [ 1.553, 1 ] ] ) kit.at( [ Math.cos( a ) * k, Math.sin( a ) * k, z ], () => kit.lathe( [ [ 0, 0.034 ], [ 0, 0 ] ], { mat: 'inside', face: f, seg: 12, lod: 1, cell: 0 } ) ); if ( i % 2 ) kit.store( 'hydra', i - 1 + nth, () => kit.at( [ Math.cos( a ) * k, Math.sin( a ) * k, - 0.03 ], () => kit.lathe( [ [ 0.05, 0.03 ], [ 0.02, 0.022 ], [ 0, 0.008 ], [ - 0.01, 0 ] ], { mat: 'bomb', crease: 60, seg: 10, lod: 0, cell: 0 } ) ) ); }

}

function stores( kit ) {

	// eleven stations: one under the middle of the body and five on each side
	const pylon = ( x, s0, s1, y0, y1 ) => { kit.prism( 'x', [ [ s0 + 0.28, y0 ], [ s0, y1 ], [ s1, y1 ], [ s1 - 0.1, y0 ] ], x - 0.055, x + 0.055, { bevel: 0.025, cell: 0.5, lod: 3, mat: 'belly' } ); kit.prism( 'y', [ [ x, s0 - 0.05 ], [ x + 0.055, s0 + 0.2 ], [ x - 0.055, s0 + 0.2 ] ], y1 - 0.12, y1, { bevel: 0.004, mat: 'belly', lod: 1 } ); }, rack = ( x, y, s ) => { for ( const d of [ - 0.35, 0.35 ] ) for ( const k of [ - 1, 1 ] ) kit.tube( [ [ x + k * 0.03, y, s + d ], [ x + k * 0.11, y - 0.02, s + d ], [ x + k * 0.115, y - 0.075, s + d ] ], 0.013, { mat: 'steel', seg: 5, lod: 0 } ); };
	pylon( 0, 7.13, 8.93, 1.48, 1.67 ); rack( 0, 1.51, 8.03 );
	kit.both( side => {

		// what hangs there is chosen in src/sim/loadouts.js; the usual load first. They leave left, right, left, right, the bombs under the wing before those under the body
		const k = side > 0 ? 'r' : 'l', turn = kit.flipped ? 0 : 1, put = ( slot, option, nth, at, ...what ) => kit.fit( slot, option, () => kit.store( 'mk82', nth, () => kit.at( at, () => { for ( const [ key, fn ] of what ) kit.stamp( key, () => fn( kit ) ); } ) ) );
		const bombs = ( nth, at ) => { put( 'bombs', [ 'mk82', 'gbu12' ], nth, at, [ 'bomb', bomb ] ); put( 'bombs', 'mk82', nth, at, [ 'bomb tail', bombTail ] ); put( 'bombs', 'gbu12', nth, at, [ 'guidance', guidance ] ); };
		part( kit, 'belly_' + k, () => { pylon( 0.45, 7.23, 9.03, 1.45, 1.76 ); rack( 0.45, 1.48, 8.08 ); bombs( 2 + turn, [ 0.45, 1.3, 7.13 ] ); } );
		part( kit, 'pylon_in_' + k, () => { pylon( 3.55, 7.22, 9.12, 1.63, wingY( 3.55, 8.17, - 1 ) + 0.06 ); rack( 3.55, 1.66, 8.12 ); bombs( turn, [ 3.55, 1.48, 7.17 ] ); } );
		part( kit, 'pylon_mid_' + k, () => { pylon( 4.45, 7.29, 9.14, 1.81, wingY( 4.45, 8.24, - 1 ) + 0.06 ); kit.fit( 'missiles', 'maverick', () => { kit.box( [ 4.39, 1.725, 6.64 ], [ 4.51, 1.83, 8.54 ], { mat: 'store', bevel: 0.015, lod: 2 } ); kit.store( 'maverick', turn, () => kit.at( [ 4.45, 1.57, 6.14 ], () => kit.stamp( 'maverick', () => maverick( kit ) ) ) ); } ); put( 'missiles', [ 'gbu12', 'mk82' ], turn, [ 4.45, 1.66, 7.2 ], [ 'bomb', bomb ] ); put( 'missiles', 'gbu12', turn, [ 4.45, 1.66, 7.2 ], [ 'guidance', guidance ] ); put( 'missiles', 'mk82', turn, [ 4.45, 1.66, 7.2 ], [ 'bomb tail', bombTail ] ); } );
		part( kit, 'pylon_out_' + k, () => { pylon( 5.6, 7.36, 9.06, 1.94, wingY( 5.6, 8.2, - 1 ) + 0.06 ); rack( 5.6, 1.97, 7.71 ); kit.fit( 'rockets', [ 'hydra', 'apkws' ], () => kit.at( [ 5.6, 1.81, 6.81 ], () => rockets( kit, turn ) ) ); } );
		part( kit, side > 0 ? 'jammer' : 'rail_l', () => pylon( 6.95, 7.51, 9.06, 2.11, wingY( 6.95, 8.3, - 1 ) + 0.06 ) );

	} );
	// left outermost station: two missiles side by side on one rail; right one: jammer pod
	part( kit, 'rail_l', () => { kit.box( [ - 7.1, 2.05, 7.61 ], [ - 6.8, 2.13, 8.71 ], { mat: 'store', bevel: 0.015, lod: 2 } ); [ - 6.75, - 7.15 ].forEach( ( x, i ) => { kit.box( [ x - 0.035, 1.965, 7.01 ], [ x + 0.035, 2.09, 9.06 ], { mat: 'store', bevel: 0.012, lod: 2 } ); kit.store( 'aim9', i, () => kit.at( [ x, 1.9, 6.41 ], () => kit.stamp( 'sidewinder', () => sidewinder( kit ) ) ) ); } ); } );
	part( kit, 'jammer', () => { kit.at( [ 6.95, 1.95, 0.71 ], () => { kit.box( [ - 0.13, - 0.14, 6.25 ], [ 0.13, 0.17, 8.85 ], { mat: 'store', bevel: 0.05, cell: 0.5, lod: 3 } ); for ( const [ s, k ] of [ [ 6.26, - 1 ], [ 8.84, 1 ] ] ) kit.at( [ 0, 0.01, s ], () => kit.lathe( [ [ 0, 0.115 ], [ k * 0.14, 0.1 ], [ k * 0.25, 0.05 ], [ k * 0.27, 0 ] ].sort( ( a, b ) => k * ( a[ 0 ] - b[ 0 ] ) * k ), { mat: 'radome', crease: 80, face: 0, inside: false, lod: 2 } ) ); for ( const s of [ 6.9, 7.6, 8.3 ] ) kit.box( [ - 0.134, - 0.144, s ], [ 0.134, 0.174, s + 0.008 ], { mat: 'seam', bevel: 0, cell: 0, lod: 0 } ); } ); } );
	// targeting pod under the right wing root: round body, head with glass, on a short adapter
	part( kit, 'pod', () => kit.at( [ 1.05, 1.47, 0.43 ], () => { kit.lathe( [ [ 8.6, 0 ], [ 8.59, 0.09 ], [ 8.45, 0.16 ], [ 6.88, 0.17 ], [ 6.84, 0.155 ] ], { mat: 'store', lod: 3, crease: 40 } ); kit.lathe( [ [ 6.84, 0.155 ], [ 6.8, 0.165 ], [ 6.52, 0.165 ], [ 6.42, 0.12 ], [ 6.38, 0.05 ], [ 6.375, 0 ] ], { mat: 'dark', lod: 2, crease: 50 } ); kit.box( [ - 0.09, - 0.115, 6.44 ], [ 0.09, 0.08, 6.6 ], { mat: 'glass', bevel: 0.03, cell: 0, lod: 1 } ); for ( const s of [ 7.3, 7.95 ] ) kit.lathe( [ [ s, 0.171 ], [ s + 0.008, 0.171 ] ], { mat: 'seam', lod: 0 } ); kit.prism( 'x', [ [ 7.05, 0.14 ], [ 6.95, 0.36 ], [ 8.3, 0.36 ], [ 8.2, 0.14 ] ], - 0.05, 0.05, { mat: 'belly', bevel: 0.015, lod: 2 } ); } ) );

}

function markings( kit ) {

	const text = ( t, h, o ) => kit.digits( t, h, { mat: 'marking', lift: 0.002, lod: 0, ...o } ), number = [ [], [], [] ]; let home = fn => fn();          // number: where the three digits of this jet stand; home: the piece a word is painted on
	for ( const s of [ 1, - 1 ] ) {

		const fin = s > 0 ? 'fin_r' : 'fin_l', on = ( y, c, fn ) => { const p = onFin( y, c, 1 ), n = unit( cross( sub( onFin( y + 0.05, c, 1 ), p ), sub( onFin( y, c + 0.02, 1 ), p ) ) ); kit.stand( [ s * ( p[ 0 ] + 0.003 ), y, p[ 2 ] ], [ s * n[ 0 ], n[ 1 ], n[ 2 ] ], fn, UP ); };
		// the skin is curved, so every letter stands on its own; # is a digit of the number of this jet
		const word = ( list, h, put, o ) => [ ...list ].forEach( ( c, i ) => { const x = ( i - ( list.length - 1 ) / 2 ) * h * 0.75, on = home; if ( c === '#' ) number[ i ].push( d => on( () => put( x, () => kit.digits( String( d ), h, o ) ) ) ); else put( x, () => kit.digits( c, h, o ) ); } ), onFinRow = ( y, c, list, h, o ) => word( list, h, ( d, fn ) => on( y, c - s * d / finRib( y ).chord, fn ), { mat: 'marking', lift: 0.003, ...o } );
		// base, year and serial on the outside of the fin; squadron colour on its tip. Serial, squadron and the shark's mouth differ from jet to jet
		home = fn => part( kit, fin, fn ); home( () => {

			kit.variant( 2, i => onFinRow( 3.41, 0.53, i ? 'OS' : 'FT', 0.34, { lod: 1 } ), UNITS, 'unit' );
			// badge of the command
			on( 3.86, 0.42, () => { const shield = k => [ [ - 0.085, 0.09 ], [ 0, 0.105 ], [ 0.085, 0.09 ], [ 0.08, - 0.03 ], [ 0, - 0.11 ], [ - 0.08, - 0.03 ] ].map( ( [ x, y ] ) => [ x * k, - y * k ] ); kit.mark( shield( 1 ), { mat: 'marking', lift: 0.003, lod: 1 } ); kit.mark( shield( 0.86 ), { mat: 'radome', lift: 0.0045, lod: 1 } ); kit.mark( [ [ - 0.05, - 0.05 ], [ 0, - 0.03 ], [ 0.05, - 0.05 ], [ 0.012, 0.01 ], [ 0, 0.07 ], [ - 0.012, 0.01 ] ], { mat: 'marking', lift: 0.006, lod: 0 } ); } ); onFinRow( 3.08, 0.53 + s * 0.13, 'AF', 0.085, { lod: 0 } ); onFinRow( 2.97, 0.53 + s * 0.13, '78', 0.085, { lod: 0 } ); onFinRow( 3.025, 0.53 - s * 0.05, '###', 0.17, { lod: 1 } );
			for ( const f of [ 1, - 1 ] ) kit.variant( BANDS.length, i => {

				const at = ( y, c, lift = 0.0025 ) => { const p = onFin( y, c, f ); return [ s * ( p[ 0 ] + f * lift ), p[ 1 ], p[ 2 ] ]; };
				for ( const [ y, h, lod ] of [ [ 4.262, 0.136, 3 ], [ 4.17, 0.09, 2 ] ] ) kit.skin( ( u, v ) => at( y + h * ( f * s > 0 ? 1 - v : v ), 0.02 + 0.96 * u ), [ 8, 1 ], 0.8, { mat: BANDS[ i ][ 0 ], lod } );   // the fin has a rib between the two
				// two of the squadrons wear a chequered band
				if ( i > 1 ) return; const checks = []; for ( let k = 0; k < 14; k ++ ) { const c = 0.03 + k * 0.067, y = k & 1 ? 4.17 : 4.262, h = 0.09, v = [ at( y, c, 0.004 ), at( y, c + 0.067, 0.004 ), at( y + h, c + 0.067, 0.004 ), at( y + h, c, 0.004 ) ]; checks.push( { v: f * s > 0 ? v.reverse() : v } ); } kit.polys( checks, { mat: 'check', bevel: 0, cell: 0, lod: 1 } );

			}, null, 'squadron' );

		} ); home = fn => fn();
		const side = ( a, y, fn, up ) => onSide( kit, a, y, fn, s, up );
		side( 5.4, 2.6, () => kit.starbar( 0.2, { mat: 'marking', disc: 'radome' } ) ); word( '###', 0.13, ( d, fn ) => side( 0.93 - s * d, 2.18, fn ), { mat: 'marking', lift: 0.0015, lod: 1 } );   // under the mouth on the jets that wear one
		side( 3.32, 2.81, () => { kit.mark( [ [ 0, 0.09 ], [ - 0.1, - 0.075 ], [ 0.1, - 0.075 ] ], { mat: 'marking', lift: 0.002, lod: 1 } ); kit.at( [ 0, 0, - 0.045 ], () => kit.digits( 'EJECTION', 0.018, { mat: 'white', lift: 0.0035, lod: 0 } ) ); kit.at( [ 0, 0, - 0.015 ], () => kit.digits( 'SEAT', 0.018, { mat: 'white', lift: 0.0035, lod: 0 } ) ); kit.at( [ 0, 0, - 0.1 ], () => text( 'DANGER', 0.022 ) ); } );
		side( 4.46, 1.94, () => { text( 'RESCUE', 0.05 ); for ( const z of [ - 0.045, 0.045 ] ) kit.mark( [ [ - 0.21, z - 0.004 ], [ 0.21, z - 0.004 ], [ 0.21, z + 0.004 ], [ - 0.21, z + 0.004 ] ], { mat: 'marking', lift: 0.002, lod: 0 } ); kit.mark( [ [ s * - 0.3, 0 ], [ s * - 0.21, - 0.06 ], [ s * - 0.21, 0.06 ] ], { mat: 'marking', lift: 0.002, lod: 0 } ); } );
		side( 3.6, 2.59, () => text( '2', 0.1 ) );
		// names under the windscreen, in a frame along the sill: the pilot left, the crew chiefs right
		{ const line = s => 2.62 + 0.166 * ( s - 1.5 ), at = ( s1, y, h, list ) => word( list, h, ( d, fn ) => side( s1 - s * d, line( s1 - s * d ) + y, fn, [ 0, 1, - 0.166 ] ), { mat: 'marking', lift: 0.0035, lod: 0 } ); kit.mirrored( s, () => { for ( const [ e, lift, mat ] of [ [ 0.072, 0.0015, 'marking' ], [ 0.065, 0.0025, 'paint' ] ] ) sideBand( kit, a => line( a ) - e, a => line( a ) + e, 1.5 + 0.072 - e, 2.96 - 0.072 + e, lift, mat, [ 10, 2 ], 1 ); } ); if ( s < 0 ) at( 2.23, 0, 0.075, 'PILOT CAPT R MERCER' ); else { at( 2.23, 0.031, 0.05, 'DCC SSGT D HARLAN' ); at( 2.23, - 0.031, 0.05, 'ADCC SRA L BRANDT' ); } }
		side( 7.6, 2.72, () => text( 'NO STEP', 0.035 ) ); side( 11.03, 2.3, () => text( 'HOT AIR', 0.028 ) );
		word( '###', 0.13, ( d, fn ) => { const a = 6.72 - s * d, p = pod( a, - 0.2, 0.003 ), n = unit( cross( sub( pod( a, - 0.2 - 0.1, 0.003 ), p ), sub( pod( a + 0.05, - 0.2, 0.003 ), p ) ) ), k = n[ 0 ] < 0 ? - 1 : 1; kit.stand( [ s * p[ 0 ], p[ 1 ], p[ 2 ] ], [ s * k * n[ 0 ], k * n[ 1 ], k * n[ 2 ] ], fn, UP ); }, { mat: 'marking', lift: 0.002, lod: 1 } );
		for ( const [ x, c ] of [ [ 1.1, 0.68 ], [ 4.7, 0.68 ], [ 1.9, 0.09 ] ] ) { const p = wing( x, c, 1 ), put = () => kit.stand( [ s * x, p[ 1 ] + 0.001, p[ 2 ] ], UP, () => text( 'NO STEP', 0.045 ) ); if ( x > BREAK ) part( kit, s > 0 ? 'wing_r' : 'wing_l', put ); else put(); }

	}
	number.forEach( ( places, i ) => kit.variant( 10, d => places.forEach( put => put( d ) ), null, \`digit_\${ i }\` ) );
	kit.both( side => part( kit, side > 0 ? 'engine_r' : 'engine_l', () => {

		for ( const [ a, b, v0, v1, mat ] of [ [ 9.92, 10.3, 0.95, 1.05, 'upper' ], [ 11.5, 12.1, 0.02, 0.09, 'upper' ] ] ) kit.skin( ( u, v ) => nacelle( NACELLE.skin, along( NACELLE.skin, a + ( b - a ) * u ), v0 + ( v1 - v0 ) * v, 0.0016 ), [ 3, 4 ], 0.8, { mat, lod: 1 } );

	} ) );
	part( kit, 'outer_l', () => { const p = wing( 6.9, 0.46, 1 ), q = wing( 6.9, 0.5, 1 ), r = wing( 7.0, 0.46, 1 ), n = unit( cross( sub( q, p ), sub( r, p ) ) ); kit.stand( [ - p[ 0 ], p[ 1 ] + 0.002, p[ 2 ] ], [ - n[ 0 ], n[ 1 ], n[ 2 ] ], () => kit.starbar( 0.42, { mat: 'marking', disc: 'radome' } ) ); } );
	shark( kit );

}
/** Shares of the two bases the jets come from: Moody ( FT ), all with the shark's mouth, and Osan ( OS ). */
const UNITS = [ 0.6, 0.4 ];
/** The mouth of the Flying Tigers round the gun, measured on a photograph from the paint shop: black lips and throat, white teeth, a narrow angry eye. */
function shark( kit ) {

	const upper = curve( [ [ 0.18, 2.115 ], [ 0.35, 2.134 ], [ 0.484, 2.171 ], [ 0.69, 2.235 ], [ 0.9, 2.295 ], [ 1.158, 2.235 ], [ 1.335, 2.166 ], [ 1.545, 2.082 ], [ 1.747, 1.994 ] ] ), under = curve( [ [ 0.18, 1.9 ], [ 0.42, 1.8 ], [ 0.6, 1.765 ], [ 0.74, 1.776 ], [ 1.14, 1.824 ], [ 1.335, 1.856 ], [ 1.545, 1.913 ], [ 1.747, 1.99 ] ] ), lower = s => Math.max( under( s ), outline( s )[ 17 ][ 1 ] + 0.004 );
	// what lies on the front end goes with it when it tears off
	const CUT = 1.0, front = fn => part( kit, 'nose', fn ), paint = ( a, b, s0, s1, lift, mat, n, lod ) => {

		const f = clamp( ( CUT - s0 ) / ( s1 - s0 ), 0, 1 ), part = ( u, v ) => sideBand( kit, a, b, s0 + ( s1 - s0 ) * u, s0 + ( s1 - s0 ) * v, lift, mat, [ Math.ceil( n[ 0 ] * ( v - u ) ), n[ 1 ] ], lod );
		if ( f > 0 ) front( () => part( 0, f ) );
		if ( f < 1 ) part( f, 1 );

	};
	/** White between a lip and the zigzag through these points [ station, height ]: every second one is the tip of a tooth. */
	const teeth = ( lip, zig, down ) => { for ( let i = 0; i + 1 < zig.length; i ++ ) { const [ [ a, ya ], [ b, yb ] ] = [ zig[ i ], zig[ i + 1 ] ], edge = s => ya + ( yb - ya ) * ( s - a ) / ( b - a ); paint( down ? edge : lip, down ? lip : edge, a, b, 0.0065, 'white', [ 3, 3 ], 2 ); } };
	kit.guests.add( kit.ids + 1 );   // paint throws no baked shade on the jets without it
	kit.variant( 2, i => {

		if ( i ) return;
		kit.both( () => {

			paint( lower, s => upper( s ) + 0.014, 0.22, 1.747, 0.004, 'band0', [ 30, 8 ] );
			teeth( s => upper( s ) - 0.008, [ [ 0.225, 2.05 ], [ 0.268, 1.985 ], [ 0.315, 2.066 ], [ 0.38, 1.974 ], [ 0.432, 2.08 ], [ 0.54, 1.96 ], [ 0.658, 2.17 ], [ 0.74, 2.03 ], [ 0.811, 2.21 ], [ 0.9, 2.04 ], [ 0.984, 2.203 ], [ 1.06, 2.01 ], [ 1.134, 2.16 ], [ 1.2, 2.015 ], [ 1.271, 2.127 ], [ 1.33, 1.995 ], [ 1.384, 2.085 ], [ 1.44, 1.99 ], [ 1.489, 2.05 ], [ 1.523, 1.985 ], [ 1.553, 2.034 ], [ 1.7, 1.998 ] ], true );
			teeth( s => lower( s ) + 0.02, [ [ 0.7, 1.82 ], [ 0.73, 1.89 ], [ 0.806, 1.985 ], [ 0.85, 1.908 ], [ 0.95, 1.95 ], [ 1.02, 1.918 ], [ 1.07, 1.955 ], [ 1.12, 1.925 ], [ 1.18, 1.958 ], [ 1.24, 1.93 ], [ 1.3, 1.965 ], [ 1.36, 1.94 ], [ 1.42, 1.972 ], [ 1.48, 1.955 ], [ 1.62, 1.975 ] ], false );
			const brow = curve( [ [ 0.779, 2.456 ], [ 0.916, 2.54 ], [ 1.06, 2.585 ], [ 1.255, 2.606 ] ] ), lid = curve( [ [ 0.779, 2.455 ], [ 0.9, 2.437 ], [ 1.03, 2.477 ], [ 1.094, 2.526 ], [ 1.255, 2.604 ] ] );
			paint( lid, brow, 0.779, 1.255, 0.004, 'band0', [ 16, 4 ] ); paint( s => lid( s ) + 0.012, s => Math.max( lid( s ) + 0.013, brow( s ) - 0.015 ), 0.805, 1.2, 0.006, 'white', [ 16, 4 ] ); paint( s => brow( s ) - 0.012 - 0.052 * Math.sqrt( Math.max( 0, 1 - ( ( s - 0.89 ) / 0.05 ) ** 2 ) ), s => brow( s ) - 0.012, 0.841, 0.939, 0.008, 'band0', [ 8, 2 ], 1 );

		} );
		// round the front: station of the skin at x and y, then the black below, the lip and the front teeth
		const face = ( x, y ) => { let a = NOSE, b = 0.42; for ( let k = 0; k < 16; k ++ ) { const m = ( a + b ) / 2; if ( sideX( m, y ) < Math.abs( x ) ) a = m; else b = m; } return b; }, at = ( x, y, lift ) => [ x * ( 1 + lift ), y, face( x, y ) - lift ];
		front( () => {

			kit.skin( ( u, v ) => { const s = NOSE + 0.001 + 0.36 * v ** 1.6, o = outline( s ), i = 29 - 19 * u, k = Math.min( 28, Math.floor( i ) ), q = mix( o[ k ], o[ k + 1 ], i - k ), l = Math.hypot( q[ 0 ], q[ 1 ] - 2.12 ) || 1; return [ q[ 0 ] * ( 1 + 0.0035 / l ), 2.12 + ( q[ 1 ] - 2.12 ) * ( 1 + 0.0035 / l ), s - 0.0035 * ( 1 - v ) ]; }, [ 19, 8 ], 1, { mat: 'band0', lod: 2 } );
			kit.skin( ( u, v ) => at( 0.205 * ( u * 2 - 1 ), 2.13 - 0.13 * v, 0.004 ), [ 16, 5 ], 1, { mat: 'band0', lod: 2 } );
			for ( let i = 0; i < 6; i ++ ) kit.skin( ( u, v ) => at( 0.069 * ( i - 3 + u ), 2.112 + ( 2.062 - 0.06 * ( 1 - Math.abs( u * 2 - 1 ) ) - 2.112 ) * v, 0.009 ), [ 4, 3 ], 1, { mat: 'white', lod: 1 } );
			kit.at( [ - 0.1, 1.8, 0 ], () => kit.lathe( [ [ 0.62, 0.1465 ], [ 0.27, 0.143 ] ], { mat: 'band0', lod: 2, cell: 0 } ) );

		} );

	}, UNITS, 'unit' );

}

// ---------------------------------------------------------------- what is left

/** What shows where something was torn off, on the jet and on the end that fell. As on the jets that came home from Baghdad: yellow-green ribs and spars, bright edges, the skin in long tongues, pipes along the spars. */
function stumps( kit ) {

	/** Outline of a section, from its rear edge below round the nose to its rear edge above; of a tailplane or pylon up to a share of its chord. */
	const ring = ( f, n = 10 ) => Array.from( { length: 2 * n + 1 }, ( _, j ) => f( j / n - 1 ) ), slab = ( a, b, u, to ) => ring( w => foilPoint( a, b, u, 0.01 + ( to - 0.01 ) * w * w, w < 0 ? - 1 : 1, LENS ), 7 );
	const front = outline( 1 ).filter( ( _, i ) => i % 2 === 0 ); kit.stump( 'nose', () => rip( kit, front, [ 0, 0, - 1 ], { long: 0.32, width: 0.16, deep: 0.004, rib: false, seed: 3 } ) ); part( kit, 'nose', () => kit.stump( 'nose', () => rip( kit, front, [ 0, 0, 1 ], { long: 0.22, width: 0.16, seed: 4, edge: false } ) ) );
	// rails and broken hinges of the canopy
	kit.stump( 'canopy', () => { kit.polys( [ { v: [ 2.68, 3.7, 4.82 ].map( s => crown( s, 1 ) ).map( p => [ p[ 0 ], p[ 1 ] - 0.12, p[ 2 ] ] ).concat( [ 4.82, 3.7, 2.68 ].map( s => crown( s, - 1 ) ).map( p => [ p[ 0 ], p[ 1 ] - 0.12, p[ 2 ] ] ) ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } ); for ( const k of [ - 1, 1 ] ) { kit.tube( steps( 2.7, 4.8, 0.7 ).map( s => { const p = crown( s, k, 0.004 ); return [ p[ 0 ], p[ 1 ] + 0.012, s ]; } ), 0.014, { mat: 'alu', seg: 4, lod: 1 } ); kit.box( [ k * 0.36 - 0.04, 3.4, 4.72 ], [ k * 0.36 + 0.04, 3.5, 4.86 ], { mat: 'steel', bevel: 0, lod: 1 } ); } } );
	kit.both( side => {

		// the inner wing breaks beside the wheel pod, the outer one where the aileron begins; both ends show as soon as it hangs
		const k = side > 0 ? 'r' : 'l', n = side > 0 ? 0 : 20, X = [ 1, 0, 0 ], IN = [ - 1, 0, 0 ], inner = ring( w => fixed( FLAP )( BREAK, w ) ), mid = ring( w => fixed( AILERON )( TIPS[ 0 ], w ) );
		kit.stump( 'wing_' + k, () => rip( kit, inner, X, { long: 0.5, width: 0.3, stringers: 6, cables: 4, seed: 5 + n, spars: [ [ 0.12, 0.3 ], [ 0.36, 0.55 ], [ 0.6, 0.18 ], [ 0.84, 0.4 ] ] } ), 2 );
		part( kit, 'wing_' + k, () => { kit.stump( 'wing_' + k, () => rip( kit, inner, IN, { long: 0.32, width: 0.3, seed: 6 + n, spars: [ [ 0.12, 0.08 ], [ 0.36, 0.05 ], [ 0.6, 0.4 ], [ 0.84, 0.1 ] ], edge: false } ), 2 ); kit.stump( 'outer_' + k, () => rip( kit, mid, X, { long: 0.45, width: 0.28, stringers: 6, cables: 4, seed: 7 + n, spars: [ [ 0.15, 0.36 ], [ 0.4, 0.5 ], [ 0.62, 0.14 ], [ 0.84, 0.3 ] ] } ), 2 ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'outer_' + k, () => rip( kit, mid, IN, { long: 0.3, width: 0.28, seed: 8 + n, spars: [ [ 0.15, 0.06 ], [ 0.62, 0.3 ] ], edge: false } ), 2 ) );
		// end of the pylon with cables, hoses and the bolts of the engine; a rag of its skin stays on the cowling
		const out = unit( [ 0.55, 0.22, 0 ] ); kit.stump( 'engine_' + k, () => { rip( kit, slab( ...MOUNT, 0.96, 0.97 ), out, { long: 0.2, width: 0.2, deep: 0.2, stringers: 2, cables: 7, seed: 9 + n } ); for ( const s of [ 10.7, 11.9 ] ) kit.rod( [ 0.86, 2.88, s ], [ 1.08, 2.97, s + 0.02 ], 0.035, { mat: 'steel', seg: 6, lod: 1 } ); }, 2 );
		part( kit, 'engine_' + k, () => kit.stump( 'engine_' + k, () => rip( kit, slab( ...MOUNT, 0.5, 0.97 ), out.map( v => - v ), { long: 0.22, width: 0.28, deep: 0.1, rib: false, stringers: 2, cables: 4, seed: 10 + n, edge: false, far: 1 } ), 2 ) );
		const tail = slab( ...STAB, STUB, ELEVATOR - 0.01 ), end = { width: 0.15, stringers: 3, cables: 2 }; kit.stump( 'stab_' + k, () => rip( kit, tail, X, { ...end, long: 0.32, seed: 11 + n, spars: [ [ 0.3, 0.25 ], [ 0.7, 0.12 ] ] } ), 2 );
		part( kit, 'stab_' + k, () => { kit.stump( 'stab_' + k, () => rip( kit, tail, IN, { ...end, long: 0.2, seed: 12 + n, edge: false } ), 2 ); kit.stump( 'fin_' + k, () => rip( kit, slab( ...STAB, 1, 0.8 ), X, { ...end, long: 0.22, deep: 0.1, seed: 13 + n } ), 2 ); } );
		part( kit, 'fin_' + k, () => kit.stump( 'fin_' + k, () => rip( kit, slab( ...STAB, 0.975, 0.8 ), IN, { ...end, long: 0.14, deep: 0.05, rib: false, seed: 14 + n, edge: false, far: 1 } ), 2 ) );
		// brackets of the flaps, lugs of the pylons
		const hinges = xs => { for ( const x of xs ) { const p = wing( x, FLAP - 0.01, - 1 ); kit.box( [ x - 0.018, p[ 1 ] - 0.03, p[ 2 ] - 0.02 ], [ x + 0.018, p[ 1 ] + 0.07, p[ 2 ] + 0.14 ], { mat: 'alu', bevel: 0, cell: 0, lod: 0 } ); } }, under = ( x, a, b ) => [ x, wingY( x, 8, - 1 ), [ a, b ] ];
		kit.stump( 'flap_in_' + k, () => hinges( [ 0.95, 1.52, 2.1 ] ) ); kit.stump( 'belly_' + k, () => lugs( kit, [ 0.45, BOTTOM( 8 ), [ 7.7, 8.6 ] ] ) );
		part( kit, 'wing_' + k, () => { kit.stump( 'flap_out_' + k, () => hinges( [ 3.2, 3.94, 4.7 ] ) ); kit.stump( 'pylon_in_' + k, () => lugs( kit, under( 3.55, 7.65, 8.5 ) ) ); kit.stump( 'pylon_mid_' + k, () => lugs( kit, under( 4.45, 7.65, 8.5 ) ) ); } );
		part( kit, 'outer_' + k, () => { kit.stump( 'pylon_out_' + k, () => lugs( kit, under( 5.6, 7.75, 8.6 ) ) ); kit.stump( side > 0 ? 'jammer' : 'rail_l', () => lugs( kit, under( 6.95, 7.9, 8.65 ) ) ); } );

	} );
	kit.stump( 'pod', () => lugs( kit, [ 1.05, 1.8, [ 7.6, 8.4 ] ] ) );

}
`;export{e as default};