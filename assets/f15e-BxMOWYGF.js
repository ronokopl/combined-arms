var e=`// F-15E Strike Eagle of the 494th Fighter Squadron, Lakenheath. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the nose; at( .. ) moves the kit there.
// Body, ducts, wing and tail lie on the plates of src/sim/vehicles/defs/f15e.js; what is on them follows the photographs named in docs/reference/f15e.md, where the measured stations stand.
// What can come off is in src/sim/vehicles/pieces/f15e.js: part() puts brackets round it, stumps() draws what is left.
import { applyScheme } from './plates.js';
import { octagon, rib, ribBetween, foilPoint, mix, clamp, sub, dot, cross, unit, areaNormal } from './geometry.js';
import { TEX } from './kit.js';
import { rip, lugs, guidance, bigGuidance, plates, slick } from './breaks.js';

const S0 = 11.3, Y0 = 2.3, H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], TAU = Math.PI * 2, smooth = t => { t = clamp( t, 0, 1 ); return t * t * ( 3 - 2 * t ); }, LR = s => s > 0 ? 'r' : 'l';

/**
 * Plates the model leaves on purpose: ducts and conformal tanks are round where the definition is square ( the plates lie between the inner and the outer circle ), the nozzle moves and stands narrow at rest, the pod is round,
 * the fins end under the pods on their tips, ends and roots lie inside other bodies. Checked by test/vehicle-view.test.js.
 */
export const OFF_PLATES = /^(duct0_|duct_(front|rear)|nac|cft|boom_front|pod|wing_root|fin_(root|tip))/;

/** Smooth curve through points [ s, value ]. */
const curve = K => s => {

	let i = 0; while ( i < K.length - 2 && K[ i + 1 ][ 0 ] < s ) i ++;
	const rise = j => ( K[ j + 1 ][ 1 ] - K[ j ][ 1 ] ) / ( K[ j + 1 ][ 0 ] - K[ j ][ 0 ] ), slope = j => j < 1 ? rise( 0 ) : j > K.length - 2 ? rise( K.length - 2 ) : ( rise( j - 1 ) * ( K[ j + 1 ][ 0 ] - K[ j ][ 0 ] ) + rise( j ) * ( K[ j ][ 0 ] - K[ j - 1 ][ 0 ] ) ) / ( K[ j + 1 ][ 0 ] - K[ j - 1 ][ 0 ] );
	const [ [ a, A ], [ b, B ] ] = [ K[ i ], K[ i + 1 ] ], h = b - a, t = ( s - a ) / h; return A * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + slope( i ) * h * t * ( 1 - t ) ** 2 + B * t * t * ( 3 - 2 * t ) + slope( i + 1 ) * h * t * t * ( t - 1 );

};
/** Flat polygon turned so that it looks along n. */
const facing = ( n, ...v ) => dot( areaNormal( v ), n ) > 0 ? v : v.reverse();

// ---------------------------------------------------------------- shapes

// sections of the definition from the instruments to the point between the nozzles; ahead of them the ogive of the nose: upper line, lower line and half width as measured
const C = [ octagon( 3.3, 0.61, 2.95, 1.52, 0.6, 0.55 ), octagon( 4.3, 0.635, 2.95, 1.53, 0.21, 0.52 ), octagon( 5.2, 0.655, 3.05, 1.53, 0.23, 0.5 ), octagon( 6.2, 0.66, 3.15, 1.54, 0.24, 0.5 ), octagon( 7.65, 0.65, 3.42, 1.55, 0.6, 0.5 ), octagon( 8.45, 0.79, 3.15, 1.45, 0.4, 0 ), octagon( 12.6, 0.5, 2.85, 1.4, 0 ), octagon( 17, 0, 2.62, 1.95, 0 ) ];
const NOSE = [ [ [ 0, 1.868 ], [ 0.3, 2.014 ], [ 0.6, 2.156 ], [ 1.15, 2.355 ], [ 1.76, 2.545 ], [ 2.36, 2.705 ], [ 3.3, 2.95 ] ], [ [ 0, 1.866 ], [ 0.3, 1.763 ], [ 0.6, 1.688 ], [ 1.15, 1.618 ], [ 1.76, 1.558 ], [ 2.36, 1.53 ], [ 3.3, 1.52 ] ], [ [ 0, 0.001 ], [ 0.3, 0.168 ], [ 0.6, 0.29 ], [ 1.1, 0.418 ], [ 1.76, 0.52 ], [ 2.36, 0.567 ], [ 3.3, 0.61 ] ] ].map( curve );
/** Section of the body at station s, facets as in octagon(). */
export const section = s => { if ( s < 3.3 ) { const [ t, b, w ] = NOSE.map( f => f( s ) ), q = s / 3.3; return octagon( s, w, t, b, 0.5 + 0.1 * q, 0.5 + 0.05 * q ); } let i = 0; while ( i < C.length - 2 && C[ i + 1 ].z < s ) i ++; const a = C[ i ], b = C[ i + 1 ], t = ( s - a.z ) / ( b.z - a.z ); return { z: s, pts: a.pts.map( ( p, k ) => mix( [ ...p, 0 ], [ ...b.pts[ k ], 0 ], t ).slice( 0, 2 ) ) }; };
/** Point on facet f of the body, right side ( 0 shoulder, 1 side, 2 lower corner ), at share t down it, and the way it looks. */
const spot = ( s, f, t ) => { const q = z => { const p = section( z ).pts; return [ p[ f ][ 0 ] + ( p[ f + 1 ][ 0 ] - p[ f ][ 0 ] ) * t, p[ f ][ 1 ] + ( p[ f + 1 ][ 1 ] - p[ f ][ 1 ] ) * t, z ]; }, a = section( s ).pts; return [ q( s ), unit( cross( sub( q( s + 0.03 ), q( s - 0.03 ) ), [ a[ f + 1 ][ 0 ] - a[ f ][ 0 ], a[ f + 1 ][ 1 ] - a[ f ][ 1 ], 0 ] ) ) ]; };

// canopy: height of the crown ( TALL: as the room inside is built, whose arch still stands up to 9 cm higher ), and where the glass stands on the body: a U round the front of the windscreen, then the open top edge of the body
const FRONT = 3.05, SIDE = 4.3, TALL = curve( [ [ FRONT, 2.885 ], [ 3.28, 2.985 ], [ 3.8, 3.295 ], [ SIDE, 3.575 ], [ 5.2, 3.76 ], [ 5.8, 3.79 ], [ 6.4, 3.74 ], [ 7.43, 3.475 ], [ 7.65, 3.422 ] ] ), crown = curve( [ [ FRONT, 2.885 ], [ 3.28, 2.972 ], [ 3.8, 3.205 ], [ SIDE, 3.488 ], [ 4.75, 3.645 ], [ 5.2, 3.744 ], [ 5.8, 3.785 ], [ 6.4, 3.74 ], [ 7.43, 3.475 ], [ 7.65, 3.422 ] ] );
/** Half width and height of the foot of the glass. */
export const foot = s => { const p = section( s ).pts; if ( s >= SIDE ) return p[ 0 ]; const x = section( SIDE ).pts[ 0 ][ 0 ] * Math.sqrt( Math.max( 0, ( s - FRONT ) / ( SIDE - FRONT ) ) ), [ a, b ] = p; return [ x, x <= a[ 0 ] ? a[ 1 ] : a[ 1 ] + ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ) ]; };
/** Canopy at station s: v over the top from the left sill to the right, lift = metres off the glass. */
export const hood = ( s, v, lift = 0, top = crown ) => { const [ x, y ] = foot( s ), h = Math.max( 0.002, top( s ) - y ), a = ( 1 - v ) * Math.PI, c = Math.cos( a ), k = 2 / 2.15, p = [ Math.sign( c ) * Math.abs( c ) ** k * x, y + Math.sin( a ) ** k * h, s ], d = Math.hypot( p[ 0 ], p[ 1 ] - y + 0.22 ); return [ p[ 0 ] * ( 1 + lift / d ), p[ 1 ] + ( p[ 1 ] - y + 0.22 ) * lift / d, s ]; };
/** The glass as the pilot has it round him: see TALL. */
export const room = ( s, v, lift = 0 ) => hood( s, v, lift, TALL );
// its frames: the arch of the windscreen and the hoop between the two seats lean forward at the top, the rear end leans back
const lean = ( at, by ) => v => at + by * Math.sin( Math.PI * clamp( v, 0, 1 ) ) ** 0.9;
export const ARCH = lean( 4.47, - 0.22 ), HOOP = lean( 5.98, - 0.21 ), REAR = lean( 7.26, 0.17 );

/** Half of a duct at station s behind its front: middle x and y, half width and height, and how square it is ( 2 = round ). */
const DUCT = { x: curve( [ [ 8.6, 1.1 ], [ 12.5, 0.865 ], [ 16.6, 0.655 ] ] ), y: curve( [ [ 8.6, 2.11 ], [ 16.6, 2.2 ] ] ), w: curve( [ [ 8.6, 0.36 ], [ 12.5, 0.475 ], [ 15, 0.555 ], [ 16.6, 0.568 ] ] ), h: curve( [ [ 8.6, 0.74 ], [ 12.5, 0.66 ], [ 15, 0.585 ], [ 16.6, 0.568 ] ] ), n: curve( [ [ 8.6, 26 ], [ 10.5, 14 ], [ 12, 7 ], [ 13.5, 4 ], [ 15, 2.6 ], [ 16.6, 2 ] ] ) };
/** Point of the duct, a = angle from its outer side upwards; k = inwards, metres. */
const duct = ( s, a, k = 0 ) => { const c = Math.cos( a ), d = Math.sin( a ), e = 2 / DUCT.n( s ); return [ DUCT.x( s ) + Math.sign( c ) * Math.abs( c ) ** e * ( DUCT.w( s ) - k ), DUCT.y( s ) + Math.sign( d ) * Math.abs( d ) ** e * ( DUCT.h( s ) - k ), s ]; };
/** Front of the duct: inner and outer wall, lip above and below, and the joint behind which it stands still. The part ahead of it nods down with the flaps. */
const IN = 0.74, OUT = 1.46, LIP = [ [ 5.65, 2.78 ], [ 7.7, 1.57 ] ], NOD = [ [ 7.1, 2.8144 ], [ 7.62, 1.617 ] ], PIVOT = [ 7.7, 1.6 ], END = 8.6;

/** Radius the corners of the body are rounded with. */
const soft = ( i, z ) => z < 2.8 ? 0.6 : i % 7 === 0 ? ( z > 9 ? 0.3 : 0.16 ) : 0.34;
/** Outline with its corners rounded the way kit.tubular() does it: a list of points per corner. */
const rounded = ( pts, r, k = 4 ) => pts.map( ( p, i ) => { const n = pts.length, a = pts[ ( i + n - 1 ) % n ], b = pts[ ( i + 1 ) % n ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ), lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ), q = Math.min( r( i ), la * 0.45, lb * 0.45 ), at = ( o, l, t ) => [ 0, 1 ].map( d => p[ d ] + ( o[ d ] - p[ d ] ) * ( l > 1e-6 ? q / l : 0 ) * t ), f = t => [ 0, 1 ].map( d => at( a, la, 1 )[ d ] * ( 1 - t ) ** 2 + 2 * p[ d ] * t * ( 1 - t ) + at( b, lb, 1 )[ d ] * t * t ); return Array.from( { length: k + 1 }, ( _, j ) => f( j / k ) ); } );
/** Section of the body at station s as it is drawn, k: drawn in by that share. */
const outline = ( s, k = 1 ) => { const { pts } = section( s ), m = ( pts[ 0 ][ 1 ] + pts[ 3 ][ 1 ] ) / 2; return rounded( pts, i => soft( i, s ), 3 ).flat().map( ( [ x, y ] ) => [ x * k, m + ( y - m ) * k, s ] ); };
/** Outline of the conformal tank, right side, from the wing round the outside to the belly: v 0 .. 1 along it. */
const profile = ( P, r ) => { const c = rounded( [ ...P, [ 1.2, 2 ] ], i => i === 1 ? r : 0.3, 6 ), pts = [ P[ 0 ], ...c.slice( 1, 5 ).flat(), P[ 5 ] ], way = [ 0 ]; for ( let i = 1; i < pts.length; i ++ ) way.push( way[ i - 1 ] + Math.hypot( pts[ i ][ 0 ] - pts[ i - 1 ][ 0 ], pts[ i ][ 1 ] - pts[ i - 1 ][ 1 ] ) ); return v => { const d = clamp( v, 0, 1 ) * way[ way.length - 1 ]; let i = 1; while ( i < pts.length - 1 && way[ i ] < d ) i ++; return mix( [ ...pts[ i - 1 ], 0 ], [ ...pts[ i ], 0 ], ( d - way[ i - 1 ] ) / Math.max( 1e-9, way[ i ] - way[ i - 1 ] ) ); }; };
/** Under the wing its upper edge fills the corner, ahead of the wing it tucks in under the fairing. */
const TANK = profile( [ [ 1.36, 2.6 ], [ 2.0, 2.63 ], [ 2.115, 2.14 ], [ 1.96, 1.68 ], [ 1.62, 1.36 ], [ 1.26, 1.4 ] ], 0.12 ), BEAK = profile( [ [ 1.4, 2.56 ], [ 1.86, 2.52 ], [ 2.115, 2.08 ], [ 1.96, 1.68 ], [ 1.62, 1.36 ], [ 1.26, 1.4 ] ], 0.3 );
/** Its front grows out of the wall of the duct along a slanted line, high in front and low behind: station of that line at height y. */
const brow = y => 7.05 + ( 2.56 - clamp( y, 1.42, 2.56 ) ) * 0.72, FULL = 9.2;
const tank = ( s, v ) => { const [ x, y ] = mix( BEAK( v ), TANK( v ), smooth( ( s - 9.3 ) / 1.3 ) ); if ( s >= FULL ) { const f = s > 14.4 ? 1 - ( s - 14.4 ) / 2 : 1; return [ 1.75 + ( x - 1.75 ) * f, 2.4 + ( y - 2.4 ) * f, s ]; } const h = clamp( y, 1.42, 2.56 ), t = clamp( ( s - brow( y ) ) / ( FULL - brow( y ) ), 0, 1 ), f = ( 1 - ( 1 - t ) ** 2.3 ) ** 0.78; return [ 1.445 + ( x - 1.445 ) * f, h + ( y - h ) * f, s ]; };
/** Fairing of the wing root over the tank, right side; the cannon lies in the right one. g = 0 at its point beside the duct, 1 at the leading edge. */
const glove = s => { const t = ( s - 7.12 ) / 2.55, w = 0.62 * clamp( t, 0, 1.4 ) ** 0.62, h = clamp( t * 2.6, 0.02, 1 ) ** 0.55; return { z: s, pts: [ [ 1.42, 2.55 + 0.27 * h ], [ 1.45 + 0.55 * w, 2.55 + 0.2 * h ], [ 1.46 + w, 2.55 + 0.01 * h ], [ 1.45 + 0.7 * w, 2.55 - 0.14 * h ], [ 1.42, 2.55 - 0.18 * h ] ] }; };

const LENS = { lens: true }, SIDEWAYS = { lens: true, up: [ 1, 0, 0 ] };
const WING = [ rib( [ 1.45, 2.51, 8.95, 6.18 ], 0.05 ), rib( [ 4, 2.44, 11.5, 3.68 ], 0.05 ), rib( [ 5.81, 2.38, 13.31, 2.29 ], 0.05 ), rib( [ 6.5225, 2.36, 14.02, 0.39 ], 0.05 ) ];
/** Rib of the wing at x. */
const wingAt = x => { const i = x < 4 ? 0 : x < 5.81 ? 1 : 2, [ a, b ] = [ WING[ i ], WING[ i + 1 ] ]; return ribBetween( a, b, ( x - a.at[ 0 ] ) / ( b.at[ 0 ] - a.at[ 0 ] ) ); };
/** Upper ( face 1 ) or lower side of the wing at x, s. */
const wingSkin = ( x, s, face = 1 ) => { const r = wingAt( x ); return foilPoint( r, wingAt( x + 0.02 ), 0, clamp( ( s - r.at[ 2 ] ) / r.chord, 0, 1 ), face, LENS ); };
/** Where the wing breaks, where the outer wing begins, and the hinges of flap and aileron: from x to x, station at both ends. */
const BREAK = 2.13, SPLIT = 3.95, FLAP = { x: [ BREAK, 3.87 ], s: [ 14.24, 14.24 ] }, AILERON = { x: [ 4.02, 5.57 ], s: [ 14.33, 14.77 ] };
const FIN = [ rib( [ 1.7, 2.5, 15.13, 3.02 ], 0.05 ), rib( [ 1.7, 5.64, 17.38, 0.82 ], 0.05 ) ], finAt = y => ribBetween( FIN[ 0 ], FIN[ 1 ], ( y - 2.5 ) / 3.14 ), FINTOP = 5.56, RUDDER = { y: [ 2.8, 4.24 ], c: 0.673 };
const STAB = [ [ 1.85, 2.1, 16.1, 2.92 ], [ 2.72, 2.1, 17.0522, 2.1626 ], [ 2.72, 2.1, 16.63, 2.584 ], [ 3.85, 2.1, 18.08, 1.366 ], [ 4.305, 2.1, 18.66, 0.12 ] ].map( r => rib( r, 0.045 ) ), SHAFT = [ 1.85, 2.1, 17.72 ];
const NOZZLE = 17.1, RJ = 2.3, BRAKE = [ 9.34, 12.2 ];

/**
 * Piece of a wing between two ribs whose front and rear edge are given as chord shares at v = 0 .. 1 of the span: a flap with a straight hinge on a tapered wing.
 * meet: [ v = 0, v = 1 ] share at which the neighbour on that side ends in front of a flap. The corners along that rib then lie on his: with their own spacing the two bent skins gape by some millimetres.
 * far: rear edge for the coarsest level, a little further back, so that nothing shines through in front of a flap where the dark seal is no longer drawn.
 * For the same reason a sheet with "meet" reaches two centimetres over the end of the flap in that level: the slots there would glitter.
 */
function sheet( kit, a, b, from, to, { mat = 'paint', under = 'belly', cells = [ 8, 4 ], lod = 3, o = LENS, ends = [ 0, 0 ], meet = [], far = null, from: first = 0 } = {} ) {

	if ( far ) { sheet( kit, a, b, from, far, { mat, under, cells, o, meet, from: 3 } ); lod = 2; }
	else if ( ! first && ( meet[ 0 ] || meet[ 1 ] ) ) { const t = 0.02 / Math.hypot( ...sub( b.at, a.at ) ); sheet( kit, meet[ 0 ] ? ribBetween( a, b, - t ) : a, meet[ 1 ] ? ribBetween( a, b, 1 + t ) : b, from, to, { mat, under, cells, o, meet, from: 3 } ); lod = 2; }
	const X = ( u, v ) => { const p = from( v ), q = u < 1 && meet[ v ] || to( v ); return p > 0 ? p + ( q - p ) * u : u < 0.5 ? 0.4 * ( 2 * u ) ** 1.6 : 0.4 + ( q - 0.4 ) * ( 2 * u - 1 ); }, d = sub( b.at, a.at ), up = o.up || UP, turn = dot( cross( [ 0, 0, 1 ], d ), up ) > 0 ? 1 : - 1, P = ( u, v, f ) => foilPoint( a, b, v, X( u, v ), f, o );
	for ( const f of [ 1, - 1 ] ) kit.skin( ( u, v ) => P( u, turn * f > 0 ? v : 1 - v, f ), cells, Math.max( Math.hypot( ...d ), a.chord ), { mat: f > 0 ? mat : under, from: first, lod } );
	const face = ( n, m, ...v ) => kit.polys( [ { v: facing( n, ...v ) } ], { mat: m, bevel: 0, cell: 0, from: first, lod: 2 } );
	if ( from( 0 ) > 0 ) face( [ 0, 0, - 1 ], mat, P( 0, 0, 1 ), P( 0, 1, 1 ), P( 0, 1, - 1 ), P( 0, 0, - 1 ) ); if ( to( 0 ) < 1 ) face( [ 0, 0, 1 ], mat, P( 1, 0, 1 ), P( 1, 1, 1 ), P( 1, 1, - 1 ), P( 1, 0, - 1 ) );
	for ( const e of [ 0, 1 ] ) if ( ends[ e ] ) { const u = [ 0, 0.2, 0.4, 0.6, 0.8, 1 ]; face( e ? d : sub( a.at, b.at ), mat, ...u.map( q => P( q, e, 1 ) ), ...u.slice().reverse().map( q => P( q, e, - 1 ) ) ); }

}
/** The same edge as a chord share: hinge = { x, s } between two ribs, more = metres further back. */
const shareAt = ( a, b, hinge, more = 0 ) => v => { const r = ribBetween( a, b, v ), t = ( r.at[ 0 ] - hinge.x[ 0 ] ) / ( hinge.x[ 1 ] - hinge.x[ 0 ] ); return ( hinge.s[ 0 ] + ( hinge.s[ 1 ] - hinge.s[ 0 ] ) * t + more - r.at[ 2 ] ) / r.chord; };
const ZERO = () => 0, ONE = () => 1;
/** Dark seal in the gap in front of a flap: without it the ground shows through the wing. */
const gap = ( kit, a, b, c0, c1, o = LENS ) => { const m = ( u, c ) => mix( foilPoint( a, b, u, c, 1, o ), foilPoint( a, b, u, c, - 1, o ), 0.5 ), v = [ m( 0, c0( 0 ) ), m( 1, c0( 1 ) ), m( 1, c1( 1 ) ), m( 0, c1( 0 ) ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); };

// ---------------------------------------------------------------- what comes off

/** Front edge crumpled in waves: 1 at the edge, 0 half a metre behind it. */
const dent = p => 0.7 * clamp( 1 - ( p[ 2 ] - wingAt( clamp( Math.abs( p[ 0 ] ), 1.5, 6.5 ) ).at[ 2 ] ) / 0.5, 0, 1 ) * ( 0.6 + 0.4 * Math.sin( p[ 0 ] * 9 ) );
/** How far sheet metal follows a blow, 0 where it is held. */
const GIVE = {
	nose: p => ( RJ - 0.4 - p[ 2 ] ) / 1.2, wing: p => dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - BREAK ) * 4, 0, 1 ) * clamp( ( SPLIT - Math.abs( p[ 0 ] ) ) * 4, 0, 1 ), outer: p => Math.max( ( Math.abs( p[ 0 ] ) - 4.9 ) / 1.7, dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - SPLIT ) * 4, 0, 1 ) ),
	flap: p => ( p[ 2 ] - 14.4 ) / 0.8, aileron: p => ( p[ 2 ] - 14.8 ) / 0.8, stab: p => ( Math.abs( p[ 0 ] ) - 2.1 ) / 2.2, fin: p => ( p[ 1 ] - 3.4 ) / 2.4, intake: p => ( 7 - p[ 2 ] ) / 1.4, cft: p => 0.6 * ( 8.2 - p[ 2 ] ) / 0.9, pylon: p => ( 2.1 - p[ 1 ] ) / 0.7, pylon_c: p => ( 1.4 - p[ 1 ] ) / 0.6, pod: p => ( 1.1 - p[ 1 ] ) / 0.4, navpod: p => ( 1.1 - p[ 1 ] ) / 0.4
};
/** One piece of the list in src/sim/vehicles/pieces/f15e.js, with what it gives. */
const part = ( kit, id, fn ) => kit.piece( id, () => kit.with( { flex: GIVE[ id.replace( /_[lr]$/, '' ) ] || 0 }, fn ) );

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'belly', { from: 'paint', color: [ 80, 85, 89 ], dirt: 0.75, grain: 1.05 } ); kit.surface( 'radome', { from: 'paint', color: [ 80, 85, 90 ], rough: 0.78, chip: 0.1, tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );
	kit.surface( 'titan', { from: 'flap0', color: [ 116, 108, 98 ], rough: 0.46, metal: 0.6, tex: TEX.SKIN, tile: 1.92, bump: 0.8, grain: 1.5 } );
	kit.surface( 'marking', { from: 'radome', color: [ 34, 36, 39 ], rough: 0.7, chip: 0 } ); kit.surface( 'strip', { from: 'marking', color: [ 176, 166, 104 ] } ); kit.surface( 'band', { from: 'marking', color: [ 140, 24, 26 ] } );
	kit.surface( 'cockpit', { from: 'black', color: [ 40, 42, 44 ], dirt: 0.05 } );
	kit.surface( 'store', { from: 'radome', color: [ 128, 133, 136 ], rough: 0.6 } ); kit.surface( 'bomb', { from: 'black', color: [ 62, 66, 48 ], rough: 0.7, dirt: 0.3 } ); kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'mav', { from: 'black', color: [ 78, 80, 68 ], rough: 0.65, dirt: 0.2 } );
	// its nozzles fly without their outer covers and are darker than others
	kit.surface( 'flap0', { from: 'flap0', color: [ 82, 80, 80 ], rough: 0.5, metal: 0.65 } ); kit.surface( 'flap1', { from: 'flap1', color: [ 70, 58, 48 ], rough: 0.55, metal: 0.6 } ); kit.surface( 'flap2', { from: 'flap2', color: [ 46, 43, 43 ], rough: 0.6, metal: 0.55 } ); kit.surface( 'bleached', { from: 'paint', color: [ 112, 114, 108 ], dirt: 1.2, grain: 1.6 } );
	kit.surface( 'green', { from: 'red', color: [ 16, 92, 52 ] } ); kit.surface( 'farpane', { color: [ 34, 38, 42 ] } ); kit.surface( 'seam', { color: [ 54, 57, 60 ] } );
	const at = fn => kit.on( 'hull', () => kit.at( [ 0, - Y0, - S0 ], fn ) );
	at( () => { body( kit ); fittings( kit ); cockpit( kit ); intakes( kit ); tanks( kit ); wings( kit ); tail( kit ); stores( kit ); markings( kit ); } );
	surfaces( kit ); undercarriage( kit ); at( () => stumps( kit ) );
	for ( const s of [ 1, - 1 ] ) {

		const p = [ s * 0.655, 2.2, NOZZLE ], n = LR( s ); kit.with( { cap: 2 }, () => kit.nozzle( \`petal_\${ n }\`, { at: H( ...p ), r0: 0.5, r1: 0.335, length: 1, leaves: 16 } ) ); kit.piece( 'nozzle_' + n, { bones: [ new RegExp( \`^petal_\${ n }_\` ) ] } );
		// far away the leaves are one cone, carried by the first of them; behind it the pipe stays shut
		const far = ( prof, mat, o ) => kit.at( p, () => kit.lathe( prof, { mat, from: 3, lod: 3, seg: 32, ...o } ) ), wall = { face: 1 }; at( () => { far( [ [ - 0.21, 0.57 ], [ 0.01, 0.51 ] ], 'flap0' ); far( [ [ 0, 0.5 ], [ 0, 0 ] ], 'burner', wall ); } );
		kit.on( \`petal_\${ n }_0\`, () => kit.at( [ 0, - Y0, - S0 ], () => { far( [ [ 0.01, 0.51 ], [ 1, 0.35 ] ], 'flap2' ); far( [ [ 0.7, 0.39 ], [ 0.7, 0 ] ], 'inside', wall ); } ) );
		// skin round the engine is warm, the boom and the tank in the cold air beside it are not
		at( () => { const skin = ( [ x, y ] ) => 1 - smooth( ( Math.hypot( x - p[ 0 ], y - 2.2 ) - 0.6 ) / 0.12 ); kit.hot( 'exhaust', [ p[ 0 ], 2.2, 18 ], 0.5, 0.5, 1, skin ); kit.hot( 'engine', [ p[ 0 ], 2.2, 15.9 ], 0.7, 2.6, 0.38, skin ); } );

	}
	const flat = ( x, s, hw, hl, y0, y1, piece = null ) => kit.shade( [ x, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 0, 4.2, 0.6, 3.9, 1.55, 3.2 ); flat( 0, 12.2, 1.9, 5, 1.45, 2.75 ); flat( 0, 13.2, 2.1, 1.9, 2.4, 2.6 ); for ( const k of [ - 1, 1 ] ) { flat( k * 3.1, 12.9, 0.95, 2, 2.35, 2.55, 'wing_' + LR( k ) ); flat( k * 5, 14, 1, 1.2, 2.32, 2.45, 'outer_' + LR( k ) ); flat( k * 3, 17.9, 1.1, 1, 2.05, 2.15, 'stab_' + LR( k ) ); }

}

// ---------------------------------------------------------------- fuselage

/** Joint round the body at station s over the corners from .. to of the section ( 0 .. 7, right side first ), half way round the first and the last one. */
function ringJoint( kit, s, from, to ) { const c = rounded( section( s ).pts, i => soft( i, s ) ), pts = []; for ( let i = from; i <= to; i ++ ) pts.push( ...c[ ( i + 8 ) % 8 ].slice( i === from ? 2 : 0, i === to ? 3 : 5 ) ); kit.tube( pts.map( p => [ ...p, s ] ), 0.0024, { seg: 4, mat: 'seam', lod: 0 } ); }
/** Blade aerial: foot on y, h high ( down with a minus ), l long. */
const blade = ( kit, x, y, s, h, l, mat = 'paint' ) => kit.prism( 'x', [ [ s, y ], [ s + l * 0.4, y + h ], [ s + l * 0.85, y + h ], [ s + l, y ] ], x - 0.012, x + 0.012, { mat, bevel: 0.004, lod: 2 } );
function body( kit ) {

	const rings = [ 0.004, 0.07, 0.18, 0.35, 0.6, 0.9, 1.3, 1.75, 2.1, RJ, 2.7, FRONT, 3.3, 3.8, SIDE, 4.75, 5.2, 5.7, 6.2, 6.9, 7.65, 8.05, 8.45, 10.4, 12.6, 14.8, 16.95 ].map( section ), JOINT = 9;
	const tone = from => ( bay, f ) => { const s = ( rings[ bay + from ].z + rings[ bay + from + 1 ].z ) / 2; return s < RJ ? 'radome' : f === 7 && s > 3.3 && s < 7.65 ? null : f > 1 && f < 5 ? 'belly' : undefined; };
	const skin = ( from, to ) => kit.tubular( rings.slice( from, to ), { round: ( i, r ) => soft( i, r.z ), step: 0.4, arcs: [ 4, 2, 0, 0 ], lod: 2, matOf: tone( from ) } ); skin( JOINT );
	// from far away eight sides and few stations are enough
	const far = ( at, mat ) => kit.skin( ( u, v ) => { const i = Math.min( at.length - 2, Math.floor( u * ( at.length - 1 ) ) ), t = u * ( at.length - 1 ) - i, z = at[ i ] + ( at[ i + 1 ] - at[ i ] ) * t, { pts } = section( z ), k = v * 8, j = Math.floor( k ) % 8, [ x, y ] = mix( [ ...pts[ j ], 0 ], [ ...pts[ ( j + 1 ) % 8 ], 0 ], k - Math.floor( k ) ); return [ x, y, z ]; }, [ ( at.length - 1 ) * 5, 40 ], 3, { mat, from: 3, lod: 3, wrapV: true } ); far( [ RJ, 3.3, 5.2, 7.65, 9.2, 12.6, 16.95 ] );
	// bulkhead and antenna plate of the radar behind the radome: seen when it has been torn off
	kit.polys( [ { v: outline( RJ, 0.97 ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); kit.at( [ 0, 2.1, 0 ], () => kit.lathe( [ [ RJ - 0.02, 0.07 ], [ RJ - 0.32, 0.07 ], [ RJ - 0.34, 0.4 ], [ RJ - 0.38, 0.4 ], [ RJ - 0.38, 0 ] ], { mat: 'dark', lod: 1, cell: 0 } ) );
	part( kit, 'nose', () => { skin( 0, JOINT + 1 ); far( [ 0.004, 0.6, 1.4, RJ ], 'radome' ); kit.at( [ 0, 1.86, 0 ], () => kit.lathe( [ [ - 0.012, 0 ], [ - 0.004, 0.012 ], [ 0.03, 0.026 ] ].reverse(), { mat: 'radome', lod: 1 } ) ); } );
	// the hump of the spine runs out softly into the top of the ducts
	kit.both( () => kit.skin( ( u, v ) => { const s = 8.3 + 4.2 * u, [ a, b ] = section( s ).pts, top = DUCT.y( Math.max( s, END ) ) + DUCT.h( Math.max( s, END ) ), t = clamp( ( a[ 1 ] - top ) / Math.max( 0.02, a[ 1 ] - b[ 1 ] ), 0, 1 ), x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, k = 0.28 * smooth( u * 6 ) * smooth( ( 1 - u ) * 5 ) + 0.01, p = [ x - k * 0.7, top + Math.min( a[ 1 ] - top, k * 0.7 ) ], q = [ x + k * 1.5, top + 0.002 ], w = 1 - v; return [ p[ 0 ] * w * w + 2 * x * w * v + q[ 0 ] * v * v, p[ 1 ] * w * w + 2 * ( top + 0.002 ) * w * v + q[ 1 ] * v * v + 0.001, s ]; }, [ 16, 6 ], 1.5, { lod: 2 } ) );
	for ( const [ s, a, b ] of [ [ RJ, 0, 7 ], [ 2.98, 0, 7 ], [ 4.4, 0, 7 ], [ 5.5, 0, 7 ], [ 8.2, - 1, 2 ], [ 9.25, - 1, 0 ], [ 12.3, - 1, 0 ] ] ) ringJoint( kit, s, a, b );

}

/** Aerials, probes, doors and vents in the skin of the body. */
function fittings( kit ) {

	// blades under the nose and on the spine are pale plastic
	for ( const [ s, h ] of [ [ 3.24, 0.35 ], [ 4.38, 0.33 ], [ 5.38, 0.2 ] ] ) blade( kit, 0, section( s ).pts[ 3 ][ 1 ] + 0.01, s, - h, 0.15, 'store' ); blade( kit, 0, section( 8.62 ).pts[ 0 ][ 1 ] - 0.01, 8.62, 0.2, 0.17, 'store' );
	// lighter window of an aerial in front of the windscreen
	kit.skin( ( u, v ) => { const s = 2.52 + 0.3 * u, [ a ] = section( s ).pts, x = ( v - 0.5 ) * 0.34; return [ x, a[ 1 ] + 0.004 - 0.35 * Math.max( 0, Math.abs( x ) - 0.12 ) ** 2, s ]; }, [ 2, 4 ], 0.3, { mat: 'belly', lod: 1 } ); kit.stand( [ 0, section( 2.67 ).pts[ 0 ][ 1 ] + 0.005, 2.67 ], spot( 2.67, 0, 0 )[ 1 ].map( ( q, i ) => i ? q : 0 ), () => kit.panel( 0.34, 0.3 ) );
	kit.both( side => {

		const put = ( s, f, t, fn ) => { const [ p, n ] = spot( s, f, t ); kit.stand( p, n, fn, UP ); }, frame = ( w, h ) => () => kit.panel( w, h );
		// tubes for the air speed, vane for the angle of attack
		{ const [ [ x, y, z ] ] = spot( 3.52, 1, 0.28 ); kit.tube( [ [ x - 0.01, y, z ], [ x + 0.075, y, z - 0.04 ], [ x + 0.085, y, z - 0.12 ], [ x + 0.085, y, z - 0.3 ] ], t => 0.014 - 0.006 * t, { mat: 'steel', seg: 8, round: 0.03, lod: 1 } ); }
		{ const [ [ x, y, z ] ] = spot( 3.3, 1, 0.82 ); kit.rod( [ x - 0.01, y, z ], [ x + 0.05, y, z ], 0.022, { mat: 'steel', seg: 10, lod: 1 } ); kit.prism( 'y', [ [ x + 0.03, z - 0.02 ], [ x + 0.11, z + 0.03 ], [ x + 0.11, z + 0.07 ], [ x + 0.03, z + 0.05 ] ], y - 0.005, y + 0.005, { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); }
		// bays of the electronics, ladder door, small hatches
		put( 2.62, 1, 0.45, frame( 0.42, 0.5 ) ); put( 3.35, 1, 0.55, frame( 0.62, 0.62 ) ); put( 4.95, 1, 0.62, frame( 0.5, 0.42 ) ); put( 4.62, 1, 0.92, frame( 0.36, 0.2 ) ); put( 5.6, 1, 0.8, frame( 0.4, 0.24 ) ); put( 6.6, 1, 0.45, frame( 0.6, 0.5 ) );
		put( 2.92, 2, 0.3, () => kit.stroke( [ [ - 0.13, - 0.11 ], [ 0.13, - 0.11 ], [ 0.13, 0.11 ], [ - 0.13, 0.11 ], [ - 0.13, - 0.11 ] ], 0.018, { mat: 'marking', lift: 0.003, lod: 0 } ) );
		for ( const [ a, b, t, n ] of [ [ 3.06, 3.64, 0.32, 8 ], [ 3.06, 3.64, 0.78, 8 ], [ 4.72, 5.18, 0.42, 7 ] ] ) for ( let i = 0; i < n; i ++ ) put( a + ( b - a ) * i / ( n - 1 ), 1, t, () => kit.stamp( 'fastener', () => kit.lathe( [ [ 0.0012, 0.0055 ], [ 0.0012, 0 ] ], { axis: 'y', face: 1, seg: 6, mat: 'seam', lod: 0, cell: 0 } ) ) );
		// air outlet in the shoulder behind the canopy, round cap ahead of it
		{

			const on = ( d, z0, z1, t0, t1 ) => ( u, v ) => { const z = z0 + ( z1 - z0 ) * u, bow = 0.1 * ( 1 - ( 2 * v - 1 ) ** 2 ), q = z + ( 0.5 - u ) * 0 - bow, p = section( q ).pts, t = t0 + ( t1 - t0 ) * v; return [ p[ 0 ][ 0 ] + ( p[ 1 ][ 0 ] - p[ 0 ][ 0 ] ) * t + d * 0.6, p[ 0 ][ 1 ] + ( p[ 1 ][ 1 ] - p[ 0 ][ 1 ] ) * t + d * 0.8, q ]; };
			kit.skin( on( 0.012, 7.86, 8.18, 0.1, 0.94 ), [ 1, 6 ], 0.5, { mat: 'store', lod: 1 } ); kit.skin( on( 0.016, 7.9, 8.14, 0.16, 0.88 ), [ 1, 6 ], 0.5, { mat: 'inside', lod: 1 } );
			for ( let i = 1; i < 6; i ++ ) { const f = on( 0.019, 7.9, 8.14, 0.16, 0.88 ); kit.tube( [ f( 0, i / 6 ), f( 1, i / 6 ) ], 0.004, { mat: 'steel', seg: 4, lod: 0 } ); } for ( const u of [ 0.33, 0.66 ] ) { const f = on( 0.019, 7.9, 8.14, 0.16, 0.88 ); kit.tube( [ 0, 0.25, 0.5, 0.75, 1 ].map( v => f( u, v ) ), 0.004, { mat: 'steel', seg: 4, lod: 0 } ); }

		}
		put( 7.7, 0, 0.62, () => kit.lathe( [ [ 0, 0.035 ], [ 0.012, 0.03 ], [ 0.014, 0 ] ], { axis: 'y', mat: 'steel', lod: 0 } ) );
		// white lines on the fairing: outside of them nobody walks
		const top = ( x, s ) => { const [ a, b ] = glove( s ).pts, t = clamp( ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), 0, 1 ); return [ x, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + 0.004, s ]; };
		for ( const [ [ xa, sa ], [ xb, sb ] ] of [ [ [ 1.52, 8.1 ], [ 1.52, 8.75 ] ], [ [ 1.52, 8.75 ], [ 1.82, 8.75 ] ], [ [ 1.82, 8.75 ], [ 1.82, 9.4 ] ] ] ) { const w = 0.014, along = Math.abs( sb - sa ) > 0.01; kit.skin( ( u, v ) => along ? top( xa + ( v - 0.5 ) * 2 * w, sa + ( sb - sa ) * u ) : top( xa + ( xb - xa ) * v, sa + ( u - 0.5 ) * 2 * w ), [ 5, 2 ], 0.4, { mat: 'white', lod: 1 } ); }

	} );
	// door of the refuelling receptacle in the left shoulder of the wing
	kit.stand( [ - 1.24, DUCT.y( 9.35 ) + DUCT.h( 9.35 ) + 0.001, 9.35 ], UP, () => { kit.panel( 0.26, 0.62 ); kit.stroke( [ [ - 0.17, 0.36 ], [ - 0.17, - 0.36 ], [ 0.17, - 0.36 ], [ 0.17, 0.36 ] ], 0.012, { mat: 'white', lift: 0.003, lod: 0 } ); } );

}

function cockpit( kit ) {

	// tubs, crew and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/f15e.js draws the inside. The part that opens sits on "pit_glass" and goes with the canopy
	const pit = fn => kit.breakable( 'pit', 0, fn ); kit.bone( 'pit_glass', { kind: 'part' } ); kit.piece( 'canopy', { bones: [ 'pit_glass' ] } );
	const lid = fn => kit.on( 'pit_glass', () => kit.at( [ 0, - Y0, - S0 ], fn ) ), burn = fn => kit.with( { burns: true }, fn );
	const pane = ( from, to, n, bow = 1 ) => burn( () => kit.skin( ( u, v ) => { const a = from( v ), b = to( v ); return hood( a + ( b - a ) * u ** bow, v ); }, n, 2.2, { mat: 'pane', lod: 3 } ) );
	pit( () => pane( () => FRONT + 0.002, ARCH, [ 10, 20 ], 2 ) ); lid( () => { pane( ARCH, HOOP, [ 9, 18 ] ); pane( HOOP, REAR, [ 8, 18 ] ); } );
	/** Painted strip on the glass between two curves of stations, dark on the inside. */
	const strip = ( from, to, v0, v1, n, { mat = 'paint', lift = 0.009, lod = 2 } = {} ) => { const f = ( a, b, d ) => { const v = v0 + ( v1 - v0 ) * b, p = from( v ), q = to( v ); return hood( p + ( q - p ) * a, v, d ); }; kit.skin( ( a, b ) => f( a, b, lift ), n, 1.2, { mat, lod } ); kit.skin( ( a, b ) => f( a, 1 - b, - 0.012 ), n, 1.2, { mat: 'cockpit', lod: 1 } ); };
	const by = ( f, d ) => v => f( v ) + d;
	// the frames fold away with the glass: from the seat they would stand 9 cm under the arch of the room
	pit( () => strip( by( ARCH, - 0.07 ), by( ARCH, - 0.004 ), 0, 1, [ 1, 24 ], { mat: 'seam' } ) ); lid( () => { strip( by( ARCH, 0.004 ), by( ARCH, 0.065 ), 0, 1, [ 1, 24 ], { mat: 'seam' } ); strip( by( HOOP, - 0.035 ), by( HOOP, 0.035 ), 0, 1, [ 1, 24 ], { mat: 'seam' } ); strip( by( REAR, - 0.05 ), by( REAR, 0.03 ), 0, 1, [ 1, 24 ] ); for ( const [ a, b ] of [ [ 0, 0.055 ], [ 0.945, 1 ] ] ) strip( ARCH, REAR, a, b, [ 14, 2 ] ); } );
	// seal of the windscreen: along the U of its foot, half on the glass and half on the skin
	{

		const edge = t => { const s = FRONT + ( 4.44 - FRONT ) * t * t; return [ Math.sign( t ) * foot( s )[ 0 ], s ]; }, top = ( x, s ) => { const [ a, b ] = section( s ).pts, q = Math.abs( x ); return q <= a[ 0 ] ? a[ 1 ] : a[ 1 ] + ( q - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ); };
		const glass = ( x, s ) => { const [ w, y ] = foot( s ), h = crown( s ) - y, q = Math.min( 1, Math.abs( x ) / Math.max( w, 1e-3 ) ); return y + ( 1 - q ** 2.15 ) ** ( 1 / 2.15 ) * Math.max( 0, h ); };
		kit.skin( ( u, v ) => { const t = - 1 + 2 * v, [ x, s ] = edge( t ), [ x1, s1 ] = edge( t + 0.01 ), [ x0, s0 ] = edge( t - 0.01 ), l = Math.hypot( x1 - x0, s1 - s0 ), k = 0.045 - 0.075 * u, X = x + ( s1 - s0 ) / l * k, S = s - ( x1 - x0 ) / l * k; return [ X, Math.max( top( X, S ), S > FRONT ? glass( X, S ) : 0 ) + ( u < 0.1 ? 0.001 : 0.011 ), S ]; }, [ 4, 26 ], 1.2, { mat: 'seam', lod: 2 } );

	}
	// shoulders behind the glass: metal as far as the spine
	kit.skin( ( u, v ) => { const a = REAR( v ) + 0.03; return hood( a + ( 7.66 - a ) * u, v, 0.004 ); }, [ 3, 20 ], 1.2, { lod: 3 } );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		// tub: walls hang from the sills, floor, shelf behind the second seat
		const st = [ 3.35, 4.3, 5.2, 6.2, 7.3 ], walls = []; for ( let i = 0; i + 1 < st.length; i ++ ) for ( const s of [ - 1, 1 ] ) { const [ [ xa, ya ], [ xb, yb ] ] = [ foot( st[ i ] ), foot( st[ i + 1 ] ) ]; walls.push( { v: facing( [ - s, 0, 0 ], [ s * xa, ya, st[ i ] ], [ s * Math.max( xa, 0.42 ), 2.15, st[ i ] ], [ s * xb, 2.15, st[ i + 1 ] ], [ s * xb, yb, st[ i + 1 ] ] ) } ); }
		kit.polys( walls, { bevel: 0, cell: 0.4, lod: 1 } ); kit.box( [ - 0.48, 2.1, 3.4 ], [ 0.48, 2.16, 7.3 ], { bevel: 0, lod: 1 } ); kit.prism( 'x', [ [ 6.75, 2.16 ], [ 6.86, 3.2 ], [ 7.1, 3.3 ], [ 7.6, 3.34 ], [ 7.6, 2.16 ] ], - 0.3, 0.3, { bevel: 0.02, cell: 0.3, lod: 2 } );
		// glare shields and boards in front of both seats, consoles
		kit.skin( ( u, v ) => { const s = 3.2 + 1.03 * u, [ x, y ] = foot( s ), a = ( v - 0.5 ) * 2, X = a * Math.min( x * 0.95, 0.4 ), q = Math.abs( X ) / x; return [ X, Math.min( y + 0.02 + 0.27 * ( 1 - ( 1 - u ) ** 2.1 ) * ( 1 - Math.abs( a ) ** 3 * 0.55 ), y + ( 1 - q ** 2.15 ) ** 0.465 * ( crown( s ) - y ) - 0.02 ), s ]; }, [ 6, 8 ], 0.8, { lod: 2 } );
		kit.prism( 'x', [ [ 4.14, 3.19 ], [ 4.2, 3.17 ], [ 4.31, 2.87 ], [ 4.2, 2.2 ], [ 4.1, 2.2 ] ], - 0.4, 0.4, { bevel: 0.01, lod: 1 } ); for ( const [ x, y ] of [ [ - 0.209, 3.09 ], [ 0.209, 3.09 ], [ 0, 2.93 ] ] ) kit.at( [ x, y, 4.225 + ( 3.09 - y ) * 0.4 ], { pitch: - 0.38 }, () => kit.box( [ - 0.08, - 0.08, 0 ], [ 0.08, 0.08, 0.015 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } ) );
		kit.prism( 'x', [ [ 5.3, 3.12 ], [ 5.62, 3.12 ], [ 5.72, 3.06 ], [ 5.66, 2.25 ], [ 5.4, 2.25 ] ], - 0.44, 0.44, { bevel: 0.02, lod: 2 } ); for ( const x of [ - 0.31, - 0.105, 0.105, 0.31 ] ) kit.box( [ x - 0.075, 2.78, 5.7 ], [ x + 0.075, 2.95, 5.715 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		for ( const s of [ - 1, 1 ] ) for ( const [ a, b ] of [ [ 4.2, 5.25 ], [ 5.75, 6.7 ] ] ) kit.box( [ s * 0.28, 2.16, a ], [ s * 0.47, 2.62, b ], { bevel: 0.02, cell: 0, lod: 1 } );
		// head-up display: box, two posts
		kit.box( [ - 0.1, 3.0, 3.85 ], [ 0.1, 3.25, 4.26 ], { bevel: 0.015, lod: 1 } ); for ( const s of [ - 1, 1 ] ) kit.rod( [ s * 0.147, 3.27, 4.21 ], [ s * 0.14, 3.4, 4.235 ], 0.007, { seg: 5, lod: 1 } );

	} ) );
	pit( () => burn( () => kit.polys( [ { v: [ [ - 0.147, 3.27, 4.21 ], [ 0.147, 3.27, 4.21 ], [ 0.14, 3.4, 4.235 ], [ - 0.14, 3.4, 4.235 ] ] } ], { mat: 'pane', bevel: 0, cell: 0, lod: 1 } ) ) );
	for ( const [ y, s ] of [ [ 2.68, 4.72 ], [ 2.66, 6.3 ] ] ) pit( () => kit.at( [ 0, y, s ], () => { kit.pilot( { suit: 'gsuit', helmet: 'store', visor: 'visor', lean: 0.28, seat: 'cockpit' } ); kit.with( { mat: 'cockpit' }, () => { for ( const k of [ - 1, 1 ] ) kit.prism( 'x', [ [ 0.12, 0.7 ], [ 0.3, 0.98 ], [ 0.5, 0.96 ], [ 0.4, - 0.2 ], [ 0.12, - 0.2 ] ], k * 0.2 - 0.02, k * 0.2 + 0.02, { bevel: 0.01, cell: 0, lod: 1 } ); } ); } ) );

}

/** Side view polygon [ [ station, y ] .. ] standing at x, looking to that side. */
const upright = ( x, look, ...pts ) => ( { v: facing( [ look, 0, 0 ], ...pts.map( ( [ s, y ] ) => [ x, y, s ] ) ) } );
/** Strip across the duct between two points of the side view. */
const level = ( a, b, n, x0 = IN, x1 = OUT ) => ( { v: facing( [ 0, n[ 1 ], n[ 0 ] ], [ x0, a[ 1 ], a[ 0 ] ], [ x1, a[ 1 ], a[ 0 ] ], [ x1, b[ 1 ], b[ 0 ] ], [ x0, b[ 1 ], b[ 0 ] ] ) } );
/** Front of the right duct that nods down to swallow more air when the jet is slow or steep: roof and two cheeks, turning about the lower lip. */
function scoop( kit ) {

	const [ A, D ] = LIP, [ B, E ] = NOD, k = 0.028, a = [ A[ 0 ] + 0.05, A[ 1 ] - k ], b = [ B[ 0 ], B[ 1 ] - k - 0.01 ], e = [ E[ 0 ] - 0.012, E[ 1 ] + 0.012 ], x0 = IN + k, x1 = OUT - k, list = [], dark = [];
	for ( const [ o, i, n ] of [ [ OUT, x1, 1 ], [ IN, x0, - 1 ] ] ) { list.push( upright( o, n, A, B, E, D ) ); dark.push( upright( i, - n, a, b, e ) ); for ( const [ p, q, P, Q, m ] of [ [ A, E, a, e, [ 0, - 2, - 1.2 ] ], [ B, E, b, e, [ 0, 0.5, 1.2 ] ] ] ) list.push( { v: facing( m, [ o, p[ 1 ], p[ 0 ] ], [ o, q[ 1 ], q[ 0 ] ], [ i, Q[ 1 ], Q[ 0 ] ], [ i, P[ 1 ], P[ 0 ] ] ) } ); }
	dark.push( level( a, b, [ 0, - 1 ], x0, x1 ) ); list.push( level( A, B, [ 0, 1 ] ), { v: facing( [ 0, - 1, - 1 ], [ IN, A[ 1 ], A[ 0 ] ], [ OUT, A[ 1 ], A[ 0 ] ], [ x1, a[ 1 ], a[ 0 ] ], [ x0, a[ 1 ], a[ 0 ] ] ) }, { v: facing( [ 0, 0, 1 ], [ IN, B[ 1 ], B[ 0 ] ], [ OUT, B[ 1 ], B[ 0 ] ], [ x1, b[ 1 ], b[ 0 ] ], [ x0, b[ 1 ], b[ 0 ] ] ) } );
	kit.polys( list.map( p => ( { mat: undefined, ...p } ) ), { bevel: 0, cell: 0.5, lod: 3 } ); kit.with( { ao: 0.22 }, () => kit.polys( dark, { mat: 'seam', bevel: 0, cell: 0.4, lod: 3 } ) );
	// the roof is bare in broad bands where the airflow keeps it clean, joints across it
	for ( const [ s, o ] of [ [ 5.95, 0 ], [ 6.5, 0 ] ] ) kit.stand( [ 1.1, 2.7805 + ( s - 5.65 ) * 0.0237 + o, s ], [ 0, 1, - 0.024 ], () => kit.stroke( [ [ - 0.35, 0 ], [ 0.35, 0 ] ], 0.007, { mat: 'seam', lift: 0.002, lod: 0 } ) ); { const f = ( x, s ) => [ x, 2.7815 + ( s - 5.65 ) * 0.0237, s ]; kit.polys( [ { v: facing( UP, f( IN + 0.03, 5.67 ), f( OUT - 0.03, 5.67 ), f( OUT - 0.03, 6.5 ), f( IN + 0.03, 6.5 ) ) } ], { mat: 'bleached', bevel: 0, cell: 0.4, lod: 2 } ); kit.stand( f( 1.2, 6.8 ), [ 0, 1, - 0.024 ], () => kit.mark( [ [ - 0.08, - 0.08 ], [ 0.08, - 0.08 ], [ 0.08, 0.08 ], [ - 0.08, 0.08 ] ], { mat: 'inside', lod: 1 } ) ); } kit.flush( [ OUT + 0.0005, 2.72, 5.9 ], [ OUT + 0.0005, 2.75, 7.0 ], 16, [ 1, 0, 0 ] );

}
function intakes( kit ) {

	kit.both( side => {

		const [ , D ] = LIP, [ B, E ] = NOD, k = 0.045, x0 = IN + k, x1 = OUT - k, top = [ END, 2.85 ], low = [ END, 1.37 ], b = [ B[ 0 ], B[ 1 ] - k ], e = [ E[ 0 ] + 0.03, E[ 1 ] + k ], t = [ END, 2.85 - k ], l = [ END, 1.37 + k ], d = [ D[ 0 ] + 0.05, D[ 1 ] + 0.03 ], list = [], dark = [];
		for ( const [ o, i, n ] of [ [ OUT, x1, 1 ], [ IN, x0, - 1 ] ] ) dark.push( upright( i, - n, b, e, d, l, t ) ), list.push( upright( o, n, B, E, D, low, top ), { v: facing( [ 0, - 0.5, - 1.2 ], [ o, B[ 1 ], B[ 0 ] ], [ o, E[ 1 ], E[ 0 ] ], [ i, e[ 1 ], e[ 0 ] ], [ i, b[ 1 ], b[ 0 ] ] ) } );
		list.push( level( B, top, [ 0, 1 ] ), level( D, low, [ 0, - 1 ] ), { v: facing( [ 0, - 0.3, - 1 ], [ IN, D[ 1 ], D[ 0 ] ], [ OUT, D[ 1 ], D[ 0 ] ], [ x1, d[ 1 ], d[ 0 ] ], [ x0, d[ 1 ], d[ 0 ] ] ) } );
		kit.polys( list.map( p => ( { mat: undefined, ...p } ) ), { bevel: 0.01, cell: 0.5, lod: 3 } ); const deep = fn => kit.with( { ao: 0.22, mat: 'seam' }, fn ); deep( () => kit.polys( [ ...dark, level( b, t, [ 0, - 1 ], x0, x1 ), level( d, l, [ 0, 1 ], x0, x1 ) ], { bevel: 0, cell: 0.5, lod: 3 } ) );
		// what shows when the front nods down: the skin it slides over
		kit.polys( [ level( [ 6.76, 2.605 ], [ 7.14, B[ 1 ] - 0.003 ], [ 0, 1 ], IN + 0.012, OUT - 0.012 ), upright( OUT - 0.012, 1, [ 6.76, 2.605 ], [ 7.14, 2.81 ], [ 7.63, 1.63 ] ), upright( IN + 0.012, - 1, [ 6.76, 2.605 ], [ 7.14, 2.81 ], [ 7.63, 1.63 ] ) ], { bevel: 0, cell: 0, lod: 3 } );
		// ramps in the roof that slow the air, the second one behind a slot; then the pipe bends in and gets dark
		for ( const r of [ [ [ 7.16, 2.77 ], [ 8.02, 2.52 ], [ 8.12, 2.52 ], [ 8.12, 2.56 ], [ 7.3, 2.785 ] ], [ [ 8.2, 2.55 ], [ 8.26, 2.52 ], [ 9.3, 2.76 ], [ 9.3, 2.79 ] ] ] ) deep( () => kit.prism( 'x', r, x0, x1, { bevel: 0.006, cell: 0, lod: 1 } ) );
		const ring = ( s, k ) => ( { z: s, pts: [ [ x1, 2.85 - k ], [ x1, 1.37 + k ], [ x0, 1.37 + k ], [ x0, 2.85 - k ] ].map( ( [ x, y ] ) => [ x + ( DUCT.x( s ) - 1.1 ) , y ] ) } );
		kit.tubular( [ ring( 11, 0.2 ), ring( 9.8, 0.1 ), ring( END, k ) ], { round: ( i, r ) => ( r.z - END ) * 0.12 + 0.01, step: 0.5, arcs: [ 3, 1, 0, 0 ], matOf: () => 'inside', lod: 2 } ); kit.polys( [ { v: facing( [ 0, 0, - 1 ], ...ring( 10.9, 0.18 ).pts.map( p => [ ...p, 10.9 ] ) ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } );
		// from the square joint to the round engine bay; the belly of the bay is bare titanium
		const bay = ( s0, s1, a0, a1, n, mat ) => kit.skin( ( u, v ) => duct( s0 + ( s1 - s0 ) * u, a0 + ( a1 - a0 ) * ( 1 - v ) ), n, 4, { mat, lod: 3, wrapV: a1 - a0 > 6.2 } ); bay( END, 14.1, 0, TAU, [ 12, 40 ] ); bay( 14.1, 16.15, - 0.35, Math.PI + 0.35, [ 4, 22 ] ); bay( 16.15, NOZZLE - 0.2, - 0.35, Math.PI + 0.35, [ 2, 22 ], 'titan' ); bay( 14.1, NOZZLE - 0.2, Math.PI + 0.35, TAU - 0.35, [ 6, 16 ], 'titan' );
		// the outer edge of the duct runs softly into the top of the wing
		kit.skin( ( u, v ) => { const s = 9.75 + 5.2 * u, x = DUCT.x( s ) + DUCT.w( s ), k = 0.03 + 0.22 * smooth( u * 5 ) * smooth( ( 1 - u ) * 6 ), a = duct( s, Math.acos( clamp( 1 - 1.1 * k / DUCT.w( s ), - 1, 1 ) ** ( DUCT.n( s ) / 2 ) ) ), far = x + 0.05 + k * 1.7, low = q => wingSkin( Math.max( 1.46, q ), s )[ 1 ] + 0.002, w = 1 - v, y = low( x ); return [ a[ 0 ] * w * w + 2 * ( x + 0.02 ) * w * v + far * v * v, a[ 1 ] * w * w + 2 * ( y + 0.01 ) * w * v + low( far ) * v * v + 0.001, s ]; }, [ 16, 6 ], 1.5, { lod: 2 } );
		// dark ring in front of the nozzle, links that move its leaves
		kit.at( [ 0.655, 2.2, 0 ], () => { kit.lathe( [ [ NOZZLE - 0.19, 0.4 ], [ NOZZLE - 0.2, 0.572 ], [ NOZZLE - 0.42, 0.574 ] ], { mat: 'gapseal', lod: 2 } ); for ( let i = 0; i < 16; i ++ ) { const a = i / 16 * TAU, c = Math.cos( a ), d = Math.sin( a ); kit.rod( [ c * 0.565, d * 0.565, NOZZLE - 0.2 ], [ c * 0.515, d * 0.515, NOZZLE + 0.2 ], 0.011, { mat: 'steel', seg: 5, lod: 1 } ); } } );
		// louvres across the top of the duct and on the fairing of the wing root: dark slots, pale bars between them
		const topAt = s => s < END ? 2.78 + ( s - 5.65 ) * 0.0237 : DUCT.y( s ) + DUCT.h( s ), slots = ( w, l, n ) => { kit.mark( [ [ - w / 2, - l / 2 ], [ w / 2, - l / 2 ], [ w / 2, l / 2 ], [ - w / 2, l / 2 ] ], { mat: 'inside', lift: 0.003, lod: 1 } ); for ( let i = 1; i < n; i ++ ) { const x = ( i / n - 0.5 ) * w; kit.mark( [ [ x - 0.006, - l / 2 ], [ x + 0.006, - l / 2 ], [ x + 0.006, l / 2 ], [ x - 0.006, l / 2 ] ], { lift: 0.005, mat: 'paint', lod: 0 } ); } };
		for ( const [ x, s, w, l, n ] of [ [ 1.12, 8.4, 0.42, 0.1, 9 ], [ 1.3, 10.1, 0.12, 0.09, 3 ] ] ) kit.stand( [ x, topAt( s ), s ], [ 0, 1, - 0.01 ], () => slots( w, l, n ) );
		for ( const [ s, w, l, right ] of [ [ 8.75, 0.16, 0.13 ], [ 9.5, 0.2, 0.15, true ] ] ) if ( ! right || side > 0 ) { const p = q => { const [ a, b, c ] = glove( q ).pts; return [ ( b[ 0 ] + c[ 0 ] ) / 2, ( b[ 1 ] + c[ 1 ] ) / 2, q ]; }, [ , b, c ] = glove( s ).pts; kit.stand( mix( [ ...b, s ], [ ...c, s ], 0.25 ), unit( cross( sub( p( s + 0.05 ), p( s - 0.05 ) ), [ c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ], 0 ] ) ), () => kit.at( [ 0, 0.012, 0 ], () => slots( w, l, 4 ) ) ); }
		for ( const s of [ 8.9, 10.2, 12.4, 13.4, 15.3 ] ) { const at = a => duct( s, a, - 0.0015 ); kit.tube( Array.from( { length: 15 }, ( _, i ) => at( 0.35 + ( Math.PI - 0.5 ) * i / 14 ) ), 0.0024, { seg: 4, mat: 'seam', lod: 0 } ); if ( s > 9 ) kit.tube( Array.from( { length: 15 }, ( _, i ) => at( Math.PI + 0.35 + ( Math.PI - 0.7 ) * i / 14 ) ), 0.0024, { seg: 4, mat: 'seam', lod: 0 } ); }

	} );
	// hook on the centre line under the engines, its dark trough and the pad at its end
	kit.prism( 'x', [ [ 13.2, 1.42 ], [ 14.2, 1.36 ], [ 14.5, 1.36 ], [ 14.7, 1.62 ], [ 13.2, 1.6 ] ], - 0.07, 0.07, { mat: 'belly', bevel: 0.02, lod: 2 } ); kit.tube( [ [ 0, 1.42, 14.3 ], [ 0, 1.46, 16.2 ], [ 0, 1.42, 17.55 ] ], t => 0.045 - 0.012 * t, { mat: 'steel', seg: 8, lod: 2 } ); kit.prism( 'x', [ [ 17.45, 1.46 ], [ 17.84, 1.42 ], [ 17.8, 1.33 ], [ 17.62, 1.34 ] ], - 0.045, 0.045, { mat: 'dark', bevel: 0.01, lod: 1 } );

}

/** Fairing of the wing root, conformal tank. */
function tanks( kit ) {

	kit.both( side => {

		const k = LR( side ), g = [ 7.13, 7.2, 7.35, 7.6, 8, 8.5, 9.1, 9.7, 10.3 ].map( glove ); kit.tubular( g, { round: 0.2, step: 0.4, arcs: [ 3, 1, 0, 0 ], lod: 2, matOf: ( b, f ) => f === 4 ? null : f > 1 ? 'belly' : undefined } );
		for ( const f of [ 0, 2 ] ) kit.skin( ( u, v ) => { const r = g[ [ 0, 3, 5, 8 ][ Math.round( u * 3 ) ] ]; return [ ...r.pts[ f + Math.round( v * 2 ) ], r.z ]; }, [ 15, 10 ], 3, { mat: f ? 'belly' : undefined, from: 3, lod: 3 } );
		part( kit, 'cft_' + k, () => {

			// its front in stations that follow the slanted line, then straight, then drawn in under the boom
			const f = ( from, to, bow = 1 ) => ( u, v ) => { const a = from ?? brow( BEAK( v )[ 1 ] ); return tank( a + ( to - a ) * u ** bow, v ); }, N = 20; kit.skin( f( null, FULL, 1.8 ), [ 9, N ], 3, { lod: 3 } ); kit.skin( f( FULL, 14.4 ), [ 8, N ], 3, { lod: 3 } ); kit.skin( f( 14.4, 16.38 ), [ 3, N ], 3, { lod: 3 } );
			const at = ( s, v ) => { const p = tank( s, v ), n = unit( cross( sub( tank( s + 0.03, v ), tank( s - 0.03, v ) ), sub( tank( s, v + 0.02 ), tank( s, v - 0.02 ) ) ) ); return [ p, n ]; };
			for ( const s of [ 8.7, 9.9, 11.4, 13, 14.35 ] ) kit.seam( tank, [ [ s, 0.27 ], [ s, 0.98 ] ], { step: 0.08 } ); kit.seam( tank, [ [ 8.3, 0.62 ], [ 14.35, 0.62 ] ], { step: 0.25 } );
			for ( const [ s, w, l ] of [ [ 9.3, 0.18, 0.42 ], [ 10.6, 0.2, 0.5 ], [ 12.2, 0.2, 0.5 ], [ 13.7, 0.18, 0.4 ] ] ) { const [ p, n ] = at( s, 0.42 ); kit.stand( p, n, () => kit.panel( w, l ) ); } { const [ p, n ] = at( 9.75, 0.44 ); kit.stand( p, n, () => kit.at( [ 0, 0.003, 0 ], () => kit.lathe( [ [ 0.002, 0.055 ], [ 0.004, 0.045 ], [ 0.004, 0 ] ], { axis: 'y', mat: 'dark', face: 1, lod: 0 } ) ) ); }

		} );

	} );
	// port of the cannon in the front of the right fairing: a dark mouth in a steel collar, soot behind it
	{ const [ x, y, s ] = [ 1.655, 2.585, 7.66 ]; kit.at( [ x, y, s ], { yaw: - 0.33 }, () => { kit.lathe( [ [ 0.3, 0.075 ], [ 0.02, 0.072 ], [ 0, 0.062 ], [ 0.02, 0.054 ], [ 0.2, 0.05 ], [ 0.2, 0 ] ], { mat: 'soot', lod: 2 } ); kit.lathe( [ [ 0.205, 0.05 ], [ 0.2, 0 ] ], { mat: 'inside', face: - 1, lod: 1 } ); } ); }

}

function wings( kit ) {

	const joint = ( a, b, pts, f ) => kit.seam( ( u, v ) => foilPoint( a, b, u, v, f, LENS ), pts ), R = [ WING[ 0 ], wingAt( BREAK ), wingAt( FLAP.x[ 1 ] ), wingAt( SPLIT ), wingAt( AILERON.x[ 0 ] ), wingAt( AILERON.x[ 1 ] ), WING[ 2 ], WING[ 3 ] ];
	kit.both( side => {

		const k = LR( side ), inner = fn => part( kit, 'wing_' + k, fn ), outer = fn => part( kit, 'outer_' + k, fn ), flap = shareAt( R[ 1 ], R[ 2 ], FLAP ), ail = shareAt( R[ 4 ], R[ 5 ], AILERON );
		sheet( kit, { ...R[ 0 ], at: [ 0.95, 2.51, 8.95 ] }, R[ 0 ], ZERO, ONE, { cells: [ 8, 1 ] } ); sheet( kit, R[ 0 ], R[ 1 ], ZERO, ONE, { cells: [ 10, 2 ], meet: [ 0, flap( 0 ) ] } );
		inner( () => { sheet( kit, R[ 1 ], R[ 2 ], ZERO, flap, { cells: [ 10, 5 ], far: shareAt( R[ 1 ], R[ 2 ], FLAP, 0.03 ) } ); sheet( kit, R[ 2 ], R[ 3 ], ZERO, ONE, { cells: [ 10, 1 ], meet: [ flap( 1 ), 0 ] } ); gap( kit, R[ 1 ], R[ 2 ], shareAt( R[ 1 ], R[ 2 ], FLAP, - 0.03 ), shareAt( R[ 1 ], R[ 2 ], FLAP, 0.06 ) ); } );
		outer( () => { sheet( kit, R[ 3 ], R[ 4 ], ZERO, ONE, { cells: [ 10, 1 ], meet: [ 0, ail( 0 ) ] } ); sheet( kit, R[ 4 ], R[ 5 ], ZERO, ail, { cells: [ 10, 4 ], far: shareAt( R[ 4 ], R[ 5 ], AILERON, 0.03 ) } ); gap( kit, R[ 4 ], R[ 5 ], shareAt( R[ 4 ], R[ 5 ], AILERON, - 0.03 ), shareAt( R[ 4 ], R[ 5 ], AILERON, 0.06 ) ); sheet( kit, R[ 5 ], R[ 6 ], ZERO, ONE, { cells: [ 10, 1 ], meet: [ ail( 1 ), 0 ] } ); sheet( kit, R[ 6 ], R[ 7 ], ZERO, ONE, { cells: [ 10, 4 ], ends: [ 0, 1 ] } ); } );
		// closing faces at the ends of the cut-outs
		for ( const [ r, h, n, put ] of [ [ R[ 1 ], FLAP.s[ 0 ], 1, fn => fn() ], [ R[ 2 ], FLAP.s[ 1 ], - 1, inner ], [ R[ 4 ], AILERON.s[ 0 ], 1, outer ], [ R[ 5 ], AILERON.s[ 1 ], - 1, outer ] ] ) { const x = r.at[ 0 ], c = [ 0, 0.4, 1 ].map( t => h + ( r.at[ 2 ] + r.chord - h ) * t ); put( () => kit.polys( [ { v: facing( [ n, 0, 0 ], ...c.map( s => wingSkin( x, s, 1 ) ), ...c.slice().reverse().map( s => wingSkin( x, s, - 1 ) ) ) } ], { bevel: 0, cell: 0, lod: 1 } ) ); }
		// front and rear spar, ribs, rows of fasteners
		for ( const f of [ 1, - 1 ] ) for ( const [ a, b, put ] of [ [ R[ 1 ], R[ 3 ], inner ], [ R[ 3 ], R[ 6 ], outer ] ] ) put( () => { const n = Math.abs( a.at[ 0 ] - BREAK ) < 0.01; joint( a, b, n ? [ [ 0.01, 0.1 ], [ 0.99, 0.135 ] ] : [ [ 0.01, 0.135 ], [ 0.99, 0.19 ] ], f ); joint( a, b, n ? [ [ 0.01, 0.42 ], [ 0.99, 0.42 ] ] : [ [ 0.01, 0.42 ], [ 0.99, 0.44 ] ], f ); for ( const t of n ? [ 0.3, 0.66 ] : [ 0.03, 0.4, 0.75 ] ) joint( a, b, [ [ t, 0.12 + 0.04 * t ], [ t, n ? 0.74 : 0.68 ] ], f ); } );
		for ( const x of [ 2.35, 2.95, 3.6, 4.4, 5.2 ] ) ( x < SPLIT ? inner : outer )( () => { const r = wingAt( x ), p = q => wingSkin( x + 0.05, r.at[ 2 ] + r.chord * q ); kit.flush( p( 0.16 ), p( 0.38 ), 10, UP ); kit.flush( p( 0.46 ), p( 0.7 ), 12, [ 0, 1, 0.05 ] ); } );
		// raked tip: lights at its front corner, pale strip along its edge, wicks behind
		outer( () => {

			const a = WING[ 2 ], b = WING[ 3 ]; kit.at( [ 6.47, 2.362, 14.0 ], () => kit.lathe( [ [ 0.16, 0.012 ], [ 0.1, 0.028 ], [ 0.02, 0.026 ], [ - 0.02, 0 ] ], { mat: side > 0 ? 'green' : 'red', seg: 10, lod: 1 } ) );
			for ( const f of [ 1, - 1 ] ) kit.skin( ( u, v ) => { const q = f > 0 ? v : 1 - v, p = foilPoint( a, b, 0.35 + 0.45 * u, 0.975 - 0.12 * q, f, LENS ); return [ p[ 0 ], p[ 1 ] + f * 0.0025, p[ 2 ] ]; }, [ 3, 1 ], 0.3, { mat: 'strip', lod: 1 } );
			for ( const x of [ 5.75, 5.95, 6.15 ] ) { const r = wingAt( x ), s = r.at[ 2 ] + r.chord; kit.rod( [ x, r.at[ 1 ], s - 0.01 ], [ x, r.at[ 1 ], s + 0.13 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); }

		} );
		// lamp in the leading edge beside the fairing
		kit.at( [ 2.09, 2.49, 9.56 ], () => kit.lathe( [ [ 0.06, 0.028 ], [ 0, 0.024 ], [ - 0.03, 0 ] ], { mat: side > 0 ? 'green' : 'red', seg: 10, lod: 1 } ) );

	} );

}

function tail( kit ) {

	const [ F0, F1 ] = FIN, low = finAt( RUDDER.y[ 0 ] ), high = finAt( RUDDER.y[ 1 ] ), top = finAt( FINTOP ), c = () => RUDDER.c;
	kit.both( side => {

		// boom beside the engine: a flat shelf that carries fin and tailplane, a cone with aerials behind it
		const b = [ ringAt4( 14.3, 1.68, 2.3, 0.4, 0.33 ), ringAt4( 14.6, 1.68, 2.3, 0.4, 0.33 ), ringAt4( 17, 1.7, 2.29, 0.236, 0.199 ), ringAt4( 18.55, 1.716, 2.282, 0.131, 0.1145 ), ringAt4( 19, 1.72, 2.28, 0.1, 0.09 ) ]; kit.tubular( b, { round: 0.1, step: 0.5, arcs: [ 4, 2, 0, 0 ], matOf: ( i, f ) => i > 2 ? 'radome' : f === 1 ? 'belly' : undefined } );
		kit.prism( 'y', [ [ 0.95, 14.3 ], [ 1.6, 14.3 ], [ 1.6, 16.88 ], [ 0.95, 16.88 ] ], 2.06, 2.54, { bevel: 0.03, cell: 0, lod: 2 } ); kit.at( [ 1.72, 2.28, 19 ], () => kit.lathe( [ [ 0.05, 0 ], [ 0.045, 0.03 ], [ 0.02, 0.07 ], [ - 0.02, 0.088 ] ], { mat: 'radome', lod: 1 } ) ); kit.polys( [ { v: facing( [ 0, 0, 1 ], ...rounded( ringAt4( 19, 1.72, 2.28, 0.1, 0.09 ).pts, () => 0.1, 3 ).flat().map( p => [ ...p, 19 ] ) ) } ], { mat: 'radome', bevel: 0, cell: 0, lod: 3 } );
		for ( const s of [ 16, 18.55 ] ) kit.tube( ringAt4( s, 1.68 + ( s - 14.6 ) * 0.0091, 2.3 - ( s - 14.6 ) * 0.0045, 0.4 - ( s - 14.6 ) * 0.0682, 0.33 - ( s - 14.6 ) * 0.0545 ).pts.map( p => [ ...p, s ] ).concat( [ [ 1.68 + ( s - 14.6 ) * 0.0091 + 0.4 - ( s - 14.6 ) * 0.0682, 2.3 + 0.1, s ] ] ), 0.0035, { round: 0.12, seg: 4, mat: 'seam', lod: 0 } );
		// fin: rudder in the lower half of its rear edge, pods on the tip that are not the same left and right
		part( kit, 'fin_' + k3( side ), () => {

			const o = { o: SIDEWAYS, under: 'paint' }; sheet( kit, F0, low, ZERO, ONE, { ...o, cells: [ 8, 1 ], ends: [ 0, 1 ], meet: [ 0, RUDDER.c ] } ); sheet( kit, low, high, ZERO, c, { ...o, cells: [ 8, 3 ], far: () => RUDDER.c + 0.012 } ); sheet( kit, high, top, ZERO, ONE, { ...o, cells: [ 8, 3 ], ends: [ 1, 1 ], meet: [ RUDDER.c, 0 ] } ); gap( kit, low, high, () => RUDDER.c - 0.015, () => RUDDER.c + 0.03, SIDEWAYS );
			for ( const f of [ 1, - 1 ] ) { const g = ( u, v ) => foilPoint( F0, top, u, v, f, SIDEWAYS ); for ( const path of [ [ [ 0.02, 0.1 ], [ 0.98, 0.14 ] ], [ [ 0.02, 0.6 ], [ 0.57, 0.6 ] ], [ [ 0.57, 0.14 ], [ 0.57, 0.98 ] ], [ [ 0.3, 0.12 ], [ 0.3, 0.6 ] ], [ [ 0.9, 0.12 ], [ 0.9, 0.98 ] ] ] ) kit.seam( g, path, { step: 0.25 } ); for ( const u of [ 0.15, 0.43, 0.72 ] ) kit.flush( g( u, 0.16 ), g( u, 0.56 ), 9, [ f, 0, 0 ] ); }
			if ( side < 0 ) kit.at( [ 1.7, 5.605, 0 ], () => kit.lathe( [ [ 18.3, 0 ], [ 18.29, 0.05 ], [ 18.2, 0.088 ], [ 17.9, 0.094 ], [ 17.15, 0.094 ], [ 16.98, 0.078 ], [ 16.88, 0.045 ], [ 16.85, 0 ] ], { mat: 'radome', lod: 3 } ) ); else kit.at( [ 1.7, 5.6, 0 ], () => { kit.lathe( [ [ 18.2, 0 ], [ 18.15, 0.03 ], [ 17.6, 0.045 ], [ 17.1, 0.03 ], [ 16.87, 0 ] ], { mat: 'radome', lod: 3 } ); } );
			for ( const [ y, s, m ] of side < 0 ? [ [ 5.5, 18.23, 'lamp' ], [ 5.34, 18.17, 'dark' ] ] : [ [ 5.5, 18.2, 'lamp' ], [ 5.37, 18.17, 'red' ] ] ) kit.at( [ 1.7, y, s ], () => kit.lathe( [ [ 0.05, 0 ], [ 0.035, 0.03 ], [ 0, 0.04 ], [ - 0.04, 0.02 ] ], { mat: m, seg: 10, lod: 1 } ) );

		} );

	} );

}
/** Upright rectangle of a boom at a station. */
const ringAt4 = ( z, x, y, w, h ) => ( { z, pts: [ [ x + w, y + h ], [ x + w, y - h ], [ x - w, y - h ], [ x - w, y + h ] ] } ), k3 = LR;

function surfaces( kit ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn );
	for ( const s of [ 1, - 1 ] ) {

		// a positive angle about an axis towards + x is trailing edge down, on both sides
		const n = LR( s ), hinge = ( p, q ) => { const d = unit( [ q[ 0 ] - p[ 0 ], s * ( q[ 1 ] - p[ 1 ] ), s * ( q[ 2 ] - p[ 2 ] ) ] ); return { at: H( s * p[ 0 ], p[ 1 ], p[ 2 ] ), axis: d }; };
		const move = ( name, spec, fn, id = name ) => { kit.bone( name, { kind: 'surface', ...spec } ); if ( id ) kit.piece( id, { bones: [ name ] } ); kit.on( name, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE[ name.slice( 0, - 2 ) ] || 0 }, fn ) ) ) ); };
		const leaf = ( h, gapped = 0.005 ) => { const a = wingAt( h.x[ 0 ] + gapped ), b = wingAt( h.x[ 1 ] - gapped ), e = { x: [ a.at[ 0 ], b.at[ 0 ] ], s: [ 0, 1 ].map( i => h.s[ 0 ] + ( h.s[ 1 ] - h.s[ 0 ] ) * ( [ a, b ][ i ].at[ 0 ] - h.x[ 0 ] ) / ( h.x[ 1 ] - h.x[ 0 ] ) ) }; return { a, b, e, line: [ 0, 1 ].map( i => [ e.x[ i ], [ a, b ][ i ].at[ 1 ], e.s[ i ] + 0.02 ] ) }; };
		const F = leaf( FLAP ), A = leaf( AILERON ), plate = ( q, cells ) => { sheet( kit, q.a, q.b, shareAt( q.a, q.b, q.e, 0.012 ), ONE, { cells, ends: [ 1, 1 ] } ); for ( const f of [ 1, - 1 ] ) for ( const t of [ 0.33, 0.67 ] ) kit.seam( ( u, v ) => foilPoint( q.a, q.b, u, v, f, LENS ), [ [ t, 0.86 ], [ t, 0.985 ] ] ); };
		move( \`flap_\${ n }\`, { ...hinge( ...F.line ), channel: 'flaps', gain: 0.52 }, () => plate( F, [ 3, 4 ] ) ); move( \`aileron_\${ n }\`, { ...hinge( ...A.line ), channel: 'aileron', gain: s * 0.35 }, () => plate( A, [ 3, 3 ] ) );
		move( \`stab_\${ n }\`, { at: H( s * SHAFT[ 0 ], SHAFT[ 1 ], SHAFT[ 2 ] ), axis: [ 1, 0, 0 ], channel: 'elevator', gain: - 0.42, mix: { aileron: s * 0.12 } }, () => {

			for ( const [ i, j, e ] of [ [ 0, 1, [ 1, 0 ] ], [ 2, 3, [ 1, 0 ] ], [ 3, 4, [ 0, 1 ] ] ] ) sheet( kit, STAB[ i ], STAB[ j ], ZERO, ONE, { cells: [ 8, i ? 3 : 2 ], ends: e } );
			for ( const f of [ 1, - 1 ] ) { const g = ( u, v ) => foilPoint( STAB[ 2 ], STAB[ 3 ], u, v, f, LENS ); kit.seam( g, [ [ 0.02, 0.13 ], [ 0.98, 0.16 ] ] ); kit.seam( g, [ [ 0.02, 0.78 ], [ 0.98, 0.78 ] ] ); kit.seam( g, [ [ 0.5, 0.15 ], [ 0.5, 0.98 ] ] ); kit.seam( ( u, v ) => foilPoint( STAB[ 0 ], STAB[ 1 ], u, v, f, LENS ), [ [ 0.7, 0.1 ], [ 0.7, 0.98 ] ] ); }
			kit.rod( [ 1.72, SHAFT[ 1 ], SHAFT[ 2 ] ], [ 1.9, SHAFT[ 1 ], SHAFT[ 2 ] ], 0.055, { mat: 'steel', lod: 1 } );

		} );
		const r = finAt( RUDDER.y[ 0 ] + 0.005 ), t = finAt( RUDDER.y[ 1 ] - 0.005 ), at = q => [ q.at[ 0 ], q.at[ 1 ], q.at[ 2 ] + q.chord * ( RUDDER.c + 0.008 ) ], p = at( r ), q = at( t );
		move( \`rudder_\${ n }\`, { at: H( s * p[ 0 ], p[ 1 ], p[ 2 ] ), axis: unit( sub( q, p ) ), channel: 'rudder', gain: - 0.5 }, () => { sheet( kit, r, t, () => RUDDER.c + 0.005, ONE, { o: SIDEWAYS, under: 'paint', cells: [ 3, 3 ], ends: [ 1, 1 ] } ); }, 'fin_' + n );
		// front of the intake: it hangs 13 degrees lower on the ground and on the approach, and stands level when the wheels are up
		move( \`scoop_\${ n }\`, { at: H( s * 1.1, PIVOT[ 1 ], PIVOT[ 0 ] ), axis: [ 1, 0, 0 ], channel: 'gear', gain: - 0.235 }, () => kit.with( { flex: GIVE.intake }, () => scoop( kit ) ), 'intake_' + n );

	}
	// airbrake on the spine: hinged in front, opens to 45 degrees
	const top = s => section( s ).pts[ 0 ], [ a, b ] = BRAKE, wide = s => 0.3 + 0.13 * ( s - a ) / ( b - a ); kit.bone( 'airbrake', { kind: 'surface', at: H( 0, top( a )[ 1 ], a ), axis: [ 1, 0, 0 ], channel: 'airbrake', gain: - 0.78 } );
	// it lies on the round top of the spine, so floor, leaf and ribs follow that
	const lie = ( x, t, d ) => [ x, top( t )[ 1 ] - 0.212 * Math.max( 0, ( Math.abs( x ) - 0.18 ) / 0.6 ) ** 2 + d, t ], over = ( d, k, face, rim = 0 ) => ( u, v ) => { const t = a + rim + ( b - a - 2 * rim ) * u; return lie( ( wide( t ) - rim ) * ( 2 * v - 1 ) * face, t, d ); };
	kit.at( [ 0, - Y0, - S0 ], () => kit.with( { ao: 0.35 }, () => kit.skin( over( 0.004, 0, 1, 0.015 ), [ 6, 8 ], 1.6, { mat: 'belly', lod: 1 } ) ) );
	// one jack holds it: turns about its foot in the spine, sunk under the skin while the leaf is shut
	{ const P = [ 0, top( 11.45 )[ 1 ] - 0.12, 11.45 ], L = 1.645, to = l => [ 0, P[ 1 ] - l * Math.sin( 0.5 ), P[ 2 ] - l * Math.cos( 0.5 ) ]; kit.bone( 'airbrake_jack', { kind: 'surface', at: H( ...P ), axis: [ 1, 0, 0 ], channel: 'airbrake', gain: 1.174 } ); kit.on( 'airbrake_jack', () => draw( () => { kit.rod( to( 0 ), to( 0.95 ), 0.036, { mat: 'dark', seg: 8, lod: 1 } ); kit.rod( to( 0.95 ), to( L ), 0.02, { mat: 'steel', seg: 8, lod: 1 } ); } ) ); }
	kit.on( 'airbrake', () => draw( () => {

		kit.skin( over( 0.016, 0, 1 ), [ 6, 8 ], 1.6, { lod: 3 } ); kit.with( { ao: 0.65 }, () => { kit.skin( over( 0.007, 0, - 1 ), [ 6, 8 ], 1.6, { mat: 'belly', lod: 2 } );
		for ( const x of [ - 0.24, 0, 0.24 ] ) kit.prism( 'x', [ [ a + 0.05, 2.98 ], [ a + 0.05, top( a )[ 1 ] ], [ b - 0.06, top( b )[ 1 ] + 0.002 ], [ b - 0.06, top( b )[ 1 ] - 0.03 ] ], x - 0.012, x + 0.012, { mat: 'belly', bevel: 0, cell: 0, lod: 0 } ); } );
		const rim = Array.from( { length: 9 }, ( _, i ) => lie( wide( b ) * ( i / 4 - 1 ), b, 0.017 ) ); kit.tube( [ lie( - wide( a ), a, 0.014 ), ...rim, lie( wide( a ), a, 0.014 ) ], 0.005, { mat: 'seam', seg: 4, lod: 0 } );

	} ) );

}

function undercarriage( kit ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn ), X = [ 1, 0, 0 ];
	// dark wells: the doors cover them in flight. The big doors ahead of the legs are shut again when the wheels are down, as on the real one
	draw( () => { const well = ( x0, x1, s0, s1, y ) => kit.polys( [ { v: facing( [ 0, - 1, 0 ], [ x0, y, s0 ], [ x1, y, s0 ], [ x1, y, s1 ], [ x0, y, s1 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); well( - 0.21, 0.21, 6.3, 7.0, 1.536 ); kit.both( () => { well( 0.72, 1.15, 11.6, 12.5, 1.462 ); kit.stand( [ 0.86, 1.452, 10.75 ], [ 0, - 1, 0 ], () => kit.panel( 0.66, 1.5, 0.05 ) ); } ); kit.stand( [ 0, 1.529, 5.35 ], [ 0, - 1, 0 ], () => kit.panel( 0.46, 1.8, 0.05 ) ); } );
	// nose leg: fork on its left side only, two lamps in front, the rear door with the number of the jet fixed behind it; folds forward
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0, 1.62, 6.62 ), axis: X, angle: 1.55, from: 0.1, to: 0.85, hide: true } );
	kit.on( 'nose_leg', () => draw( () => {

		kit.rod( [ 0, 1.66, 6.62 ], [ 0, 0.74, 6.6 ], 0.06, { mat: 'gear', lod: 3 } ); kit.rod( [ 0, 0.76, 6.6 ], [ 0, 0.56, 6.59 ], 0.04, { mat: 'steel', lod: 2 } ); kit.tube( [ [ 0, 0.58, 6.59 ], [ - 0.12, 0.53, 6.58 ], [ - 0.13, 0.3, 6.555 ], [ - 0.03, 0.27, 6.55 ] ], 0.034, { mat: 'gear', round: 0.07, seg: 10, lod: 2 } );
		kit.rod( [ - 0.13, 0.27, 6.55 ], [ 0.09, 0.27, 6.55 ], 0.03, { mat: 'steel', lod: 1 } ); kit.at( [ 0, 0.27, 6.55 ], () => kit.tyre( 0.27, 0.17, { rim: 'gear', grooves: 3 } ) ); kit.tube( [ [ 0, 0.84, 6.66 ], [ 0, 0.68, 6.78 ], [ 0, 0.56, 6.64 ] ], 0.016, { mat: 'gear', seg: 6, lod: 0 } );
		for ( const [ y, r ] of [ [ 1.0, 0.062 ], [ 0.86, 0.082 ] ] ) kit.at( [ 0, y, 6.5 ], () => kit.lamp( r, { depth: 0.08, mat: 'gear' } ) );
		for ( const s of [ - 1, 1 ] ) kit.rod( [ s * 0.16, 1.56, 6.95 ], [ s * 0.03, 1.02, 6.64 ], 0.022, { mat: 'gear', seg: 8, lod: 1 } ); kit.tube( [ [ 0.05, 1.5, 6.66 ], [ 0.07, 1.1, 6.66 ], [ 0.06, 0.62, 6.62 ] ], 0.009, { mat: 'black', seg: 5, lod: 0 } );
		kit.box( [ - 0.13, 0.84, 6.70 ], [ 0.13, 1.52, 6.725 ], { mat: 'gear', bevel: 0.006, cell: 0, lod: 2 } ); kit.stand( [ 0.0, 1.13, 6.698 ], [ 0, 0, - 1 ], () => { for ( let i = 0; i < 4; i ++ ) kit.at( [ - 0.09, 0, ( i - 1.5 ) * 0.105 ], () => kit.digits( '3001'[ i ], 0.08, { mat: 'black', lift: 0.002, lod: 0 } ) ); }, UP );

	} ) );
	kit.bone( 'nose_door', { kind: 'fold', at: H( 0.23, 1.535, 6.65 ), axis: [ 0, 0, 1 ], angle: - 1.5, from: 0.7, to: 1 } ); kit.on( 'nose_door', () => draw( () => kit.at( [ 0.23, 1.535, 6.65 ], { roll: 0.06 }, () => { kit.box( [ - 0.01, - 0.44, - 0.36 ], [ 0.012, 0, 0.36 ], { mat: 'belly', bevel: 0.005, cell: 0, lod: 2 } ); kit.box( [ - 0.014, - 0.41, - 0.33 ], [ - 0.009, - 0.02, 0.33 ], { mat: 'white', bevel: 0, cell: 0, lod: 1 } ); } ) ) );
	kit.piece( 'gear_n', { bones: [ 'nose_leg', 'nose_door' ] } );
	for ( const s of [ 1, - 1 ] ) {

		// main leg: stands almost upright, wheel outside of it, folds forward into the belly under the duct
		const n = LR( s ); kit.bone( \`main_leg_\${ n }\`, { kind: 'fold', at: H( s * 1.0, 1.55, 12.2 ), axis: [ 0.96, 0, s * 0.28 ], angle: 1.6, from: 0.1, to: 0.85, hide: true } );
		kit.on( \`main_leg_\${ n }\`, () => draw( () => kit.mirrored( s, () => {

			kit.tube( [ [ 0.98, 1.55, 12.22 ], [ 1.1, 0.78, 12.05 ], [ 1.15, 0.44, 11.97 ] ], t => 0.078 - 0.014 * t, { mat: 'gear', round: 0.1, seg: 12, lod: 3 } ); kit.rod( [ 1.04, 1.1, 12.06 ], [ 1.1, 0.6, 11.94 ], 0.045, { mat: 'steel', lod: 1 } ); kit.rod( [ 0.6, 1.47, 12.1 ], [ 1.04, 0.95, 12.09 ], 0.034, { mat: 'gear', lod: 2 } ); kit.rod( [ 0.95, 1.48, 12.72 ], [ 1.07, 0.85, 12.08 ], 0.036, { mat: 'gear', lod: 2 } );
			kit.tube( [ [ 1.02, 0.86, 11.96 ], [ 1.02, 0.66, 11.84 ], [ 1.1, 0.5, 11.93 ] ], 0.018, { mat: 'gear', seg: 6, lod: 0 } ); kit.tube( [ [ 1.0, 1.45, 12.12 ], [ 1.02, 0.9, 12.13 ], [ 1.14, 0.5, 12.05 ] ], 0.01, { mat: 'black', round: 0.1, seg: 5, lod: 0 } ); kit.rod( [ 1.13, 0.44, 11.97 ], [ 1.38, 0.44, 11.97 ], 0.06, { mat: 'steel', lod: 1 } );
			kit.at( [ 1.375, 0.44, 11.97 ], () => { kit.tyre( 0.44, 0.27, { rim: 'gear', hub: 0.1 } ); for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * TAU; kit.stand( [ 0.1315, Math.cos( a ) * 0.19, Math.sin( a ) * 0.19 ], [ 1, 0, 0 ], () => kit.stamp( 'rim hole', () => kit.lathe( [ [ 0.002, 0.03 ], [ 0.002, 0 ] ], { axis: 'y', face: 1, seg: 10, mat: 'black', lod: 0, cell: 0 } ) ) ); } } ); kit.at( [ 1.22, 0.44, 11.97 ], () => kit.lathe( [ [ 0.05, 0.2 ], [ - 0.03, 0.19 ], [ - 0.03, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );

		} ) ) );
		kit.bone( \`main_door_\${ n }\`, { kind: 'fold', at: H( s * 1.17, 1.462, 12.05 ), axis: [ 0, 0, 1 ], angle: - s * 1.6, from: 0.7, to: 1 } );
		kit.on( \`main_door_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.at( [ 1.17, 1.462, 12.05 ], { roll: 0.06 }, () => { kit.box( [ - 0.008, - 0.45, - 0.47 ], [ 0.014, 0, 0.47 ], { mat: 'belly', bevel: 0.005, cell: 0, lod: 2 } ); kit.box( [ - 0.013, - 0.42, - 0.44 ], [ - 0.007, - 0.02, 0.44 ], { mat: 'white', bevel: 0, cell: 0, lod: 1 } ); } ) ) ) ); kit.piece( 'gear_' + n, { bones: [ 'main_leg_' + n, 'main_door_' + n ] } );

	}

}

// ---------------------------------------------------------------- what it carries

/** Heat seeking missile, 3.02 m, nose at the origin, pointing towards -z. */
function sidewinder( kit ) {

	const r = 0.0635, L = 3.02; kit.lathe( [ [ L, 0 ], [ L, r * 0.8 ], [ L - 0.04, r ], [ 0.17, r ], [ 0.08, r * 0.8 ], [ 0.045, r * 0.62 ] ], { mat: 'store', crease: 40, lod: 2, cell: 0 } ); kit.lathe( [ [ L, 0.03 ], [ 0.2, r ], [ 0, 0 ] ], { mat: 'store', seg: 4, from: 3, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.045, r * 0.62 ], [ 0.015, r * 0.42 ], [ 0, 0 ] ], { mat: 'glass', crease: 60, lod: 1, cell: 0 } );
	for ( const [ z, m ] of [ [ 0.66, 'yellow' ], [ 1.08, 'marking' ] ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: m, lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.3, r ], [ 0.52, r + 0.19 ], [ 0.54, r + 0.19 ], [ 0.52, r ] ], - 0.004, 0.004, { mat: 'steel', bevel: 0.001, cell: 0, lod: 0 } ); kit.prism( 'x', [ [ 2.4, r ], [ 2.74, r + 0.255 ], [ 2.99, r + 0.255 ], [ 3.0, r ] ], - 0.005, 0.005, { mat: 'store', bevel: 0.001, cell: 0, lod: 0 } ); } );
	plates( kit, 'store', true, 1, [ [ 0.3, r ], [ 0.52, r + 0.19 ], [ 0.54, r + 0.19 ], [ 0.52, r ] ], [ [ 2.4, r ], [ 2.74, r + 0.255 ], [ 2.99, r + 0.255 ], [ 3.0, r ] ] );

}
const MK82 = slick( 0.1365, 2.2, true ), BODY82 = slick( 0.1365, 2.2, false ), MK84 = slick( 0.229, 3.28, true ), BODY84 = slick( 0.229, 3.28, false ), LOAD = { mk82: [ [ 'mk82', MK82 ] ], gbu12: [ [ 'gbu12 body', BODY82 ], [ 'gbu12 kit', guidance ] ], mk84: [ [ 'mk84', MK84 ] ], gbu10: [ [ 'gbu10 body', BODY84 ], [ 'gbu10 kit', bigGuidance ] ], aim9: [ [ 'sidewinder', sidewinder ] ] };
/** Two pairs of arms that keep a bomb of radius r from swinging, standing on it at x, top y. */
const arms = ( kit, x, y, r, stations ) => { for ( const s of stations ) for ( const k of [ - 1, 1 ] ) kit.rod( [ x + k * 0.03, y + 0.05, s ], [ x + k * r * 0.72, y - r * 0.3, s ], 0.014, { mat: 'steel', seg: 6, lod: 0 } ); };

function stores( kit ) {

	// what hangs where is chosen in src/sim/loadouts.js, the usual load first. Everything leaves left, right, left, right in the order of the muzzles there: on the tanks the lower row from the front, then the outer one
	kit.both( side => {

		const k = LR( side ), turn = kit.flipped ? 0 : 1, one = ( slot, option, weapon, nth, at ) => kit.fit( slot, option, () => kit.store( weapon, nth, () => kit.at( at, () => { for ( const [ key, fn ] of LOAD[ option ] ) kit.stamp( key, () => fn( kit ) ); } ) ) );
		part( kit, 'cft_' + k, () => {

			// six stub pylons with their ejectors on each tank, always there; heavy bombs hang from two longer ones between the rows
			const inner = [ 8.78, 11.45, 14.36 ], outer = [ 9.68, 12.15, 14.72 ];
			for ( const s of inner ) { kit.prism( 'x', [ [ s + 0.36, 1.56 ], [ s + 0.52, 1.4 ], [ s + 1.5, 1.4 ], [ s + 1.7, 1.56 ] ], 1.74, 1.84, { mat: 'belly', bevel: 0.01, cell: 0, lod: 1 } ); kit.box( [ 1.755, 1.375, s + 0.55 ], [ 1.825, 1.41, s + 1.46 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); }
			for ( const s of outer ) { kit.prism( 'z', [ [ 1.92, 1.98 ], [ 2.08, 2.0 ], [ 2.15, 1.87 ], [ 2.12, 1.815 ], [ 2.04, 1.80 ], [ 1.92, 1.76 ] ], s + 0.42, s + 1.62, { mat: 'belly', bevel: 0.01, cell: 0, lod: 1 } ); kit.box( [ 2.06, 1.79, s + 0.55 ], [ 2.14, 1.825, s + 1.5 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); }
			for ( const [ i, s ] of inner.entries() ) { one( 'conformal', 'mk82', 'bombs', i * 2 + turn, [ 1.79, 1.24, s ] ); if ( i !== 1 ) one( 'conformal', 'gbu12', 'bombs', ( i ? 2 : 0 ) + turn, [ 1.79, 1.24, s ] ); arms( kit, 1.79, 1.377, 0.137, [ s + 0.6, s + 1.4 ] ); }
			for ( const [ i, s ] of outer.entries() ) { one( 'conformal', 'mk82', 'bombs', 6 + i * 2 + turn, [ 2.1, 1.66, s ] ); if ( i !== 1 ) one( 'conformal', 'gbu12', 'bombs', ( i ? 6 : 4 ) + turn, [ 2.1, 1.66, s ] ); arms( kit, 2.1, 1.797, 0.137, [ s + 0.6, s + 1.4 ] ); }
			kit.fit( 'conformal', [ 'mk84', 'gbu10' ], () => { for ( const s of [ 9.7, 14.1 ] ) { kit.prism( 'x', [ [ s + 0.6, 1.62 ], [ s + 0.72, 1.4 ], [ s + 2.1, 1.4 ], [ s + 2.3, 1.62 ] ], 1.8, 1.9, { mat: 'dark', bevel: 0.01, cell: 0, lod: 2 } ); arms( kit, 1.85, 1.39, 0.229, [ s + 0.9, s + 1.9 ] ); } } );
			for ( const o of [ 'mk84', 'gbu10' ] ) for ( const [ i, s ] of [ 9.7, 14.1 ].entries() ) one( 'conformal', o, 'bombs', i * 2 + turn, [ 1.85, 1.16, s ] );

		} );
		part( kit, 'pylon_' + k, () => {

			kit.prism( 'x', [ [ 9.78, 1.8 ], [ 9.98, 2.02 ], [ 10.62, 2.4 ], [ 13.5, 2.39 ], [ 13.4, 2.16 ], [ 12.75, 1.8 ] ], 2.935, 3.065, { mat: 'belly', bevel: 0.012, cell: 0, lod: 3 } ); kit.box( [ 2.96, 1.735, 10.55 ], [ 3.04, 1.81, 12.4 ], { mat: 'dark', bevel: 0.008, cell: 0, lod: 2 } ); arms( kit, 3, 1.735, 0.18, [ 11.2, 12.05 ] );
			for ( const o of [ 'gbu12', 'gbu10', 'mk84' ] ) one( 'wing', o, 'bombs', turn, [ 3, o === 'gbu12' ? 1.58 : 1.5, 10.9 ] );
			// a rail on each flank for a missile
			for ( const [ x, nth ] of [ [ 3.42, 0 ], [ 2.58, 2 ] ] ) { const q = Math.sign( x - 3 ); kit.box( [ 3 + q * 0.06, 1.98, 10.1 ], [ 3 + q * 0.28, 2.11, 11.7 ], { mat: 'belly', bevel: 0.015, cell: 0, lod: 2 } ); kit.box( [ 3 + q * 0.27, 2.02, 9.05 ], [ 3 + q * 0.352, 2.12, 11.75 ], { mat: 'store', bevel: 0.012, cell: 0, lod: 2 } ); one( 'rails', 'aim9', 'aim9', nth + turn, [ x, 2.07, 8.3 ] ); }

		} );

	} );
	part( kit, 'pylon_c', () => {

		kit.prism( 'x', [ [ 9.66, 1.46 ], [ 10.05, 1.26 ], [ 12.0, 1.26 ], [ 12.2, 1.45 ] ], - 0.075, 0.075, { mat: 'belly', bevel: 0.012, lod: 2 } ); kit.box( [ - 0.045, 1.235, 11.2 ], [ 0.045, 1.27, 12.0 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } );
		for ( const o of [ 'mk84', 'gbu10' ] ) kit.fit( 'centre', o, () => kit.store( 'bombs', 0, () => kit.at( [ 0, 1.0, 10.7 ], () => { for ( const [ key, fn ] of LOAD[ o ] ) kit.stamp( key, () => fn( kit ) ); } ) ) );

	} );
	// left: the Sniper pod, a wedge of glass that turns on a round body; right: the navigation pod, radar in its round nose, the infrared window in the box above it
	const shoe = ( x, a, b, y ) => kit.prism( 'x', [ [ a - 0.35, 1.47 ], [ a, y ], [ b, y ], [ b + 0.25, 1.47 ] ], x - 0.06, x + 0.06, { mat: 'belly', bevel: 0.012, cell: 0, lod: 2 } );
	part( kit, 'pod', () => { shoe( - 1.18, 8.3, 9.6, 1.05 ); kit.at( [ - 1.18, 0.93, 0 ], () => {

		kit.lathe( [ [ 10.05, 0 ], [ 10.04, 0.1 ], [ 9.96, 0.14 ], [ 9.7, 0.152 ], [ 8.06, 0.152 ], [ 8.02, 0.146 ] ], { mat: 'radome', lod: 3, crease: 40 } ); for ( const s of [ 8.35, 8.9, 9.5 ] ) kit.lathe( [ [ s + 0.008, 0.153 ], [ s, 0.153 ] ], { mat: 'seam', lod: 0 } );
		const w = 0.105, ring = octagon( 8.02, 0.146, 0.146, - 0.146, 0.5 ).pts, P = i => [ ...ring[ i ], 8.02 ], T = ( x, y ) => [ x, y, 7.67 ], up = [ T( w, 0.02 ), T( - w, 0.02 ) ], dn = [ T( w, - 0.03 ), T( - w, - 0.03 ) ];
		kit.polys( [ { v: facing( [ 0, 1, - 1 ], up[ 1 ], up[ 0 ], P( 0 ), P( 7 ) ), mat: 'glass' }, { v: facing( [ 0, - 1, - 1 ], dn[ 0 ], dn[ 1 ], P( 4 ), P( 3 ) ), mat: 'glass' }, { v: facing( [ 0, 0, - 1 ], up[ 0 ], up[ 1 ], dn[ 1 ], dn[ 0 ] ), mat: 'black' }, ...[ [ 1, up[ 0 ], dn[ 0 ], 0, 1, 2, 3 ], [ - 1, up[ 1 ], dn[ 1 ], 7, 6, 5, 4 ] ].flatMap( ( [ d, u, l, a, b, c, e ] ) => [ { v: facing( [ d, 0.8, - 0.4 ], u, P( a ), P( b ) ), mat: 'radome' }, { v: facing( [ d, 0, - 0.4 ], u, P( b ), P( c ) ), mat: 'radome' }, { v: facing( [ d, 0, - 0.4 ], u, P( c ), l ), mat: 'radome' }, { v: facing( [ d, - 0.8, - 0.4 ], l, P( c ), P( e ) ), mat: 'radome' } ] ) ], { bevel: 0, cell: 0, lod: 2 } );

	} ); } );
	part( kit, 'navpod', () => { shoe( 1.18, 8.45, 9.5, 1.06 ); kit.at( [ 1.18, 0.92, 0 ], () => { kit.lathe( [ [ 9.9, 0 ], [ 9.89, 0.12 ], [ 9.82, 0.155 ], [ 8.02, 0.165 ], [ 7.98, 0.168 ] ], { mat: 'belly', lod: 3, crease: 40 } ); kit.lathe( [ [ 7.98, 0.168 ], [ 7.85, 0.165 ], [ 7.72, 0.135 ], [ 7.65, 0.08 ], [ 7.62, 0 ] ], { mat: 'radome', lod: 3, crease: 60 } ); kit.box( [ - 0.1, 0.13, 8.0 ], [ 0.1, 0.34, 8.6 ], { mat: 'belly', bevel: 0.02, cell: 0, lod: 2 } ); kit.box( [ - 0.075, 0.175, 7.992 ], [ 0.075, 0.305, 8.01 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 1 } ); kit.box( [ 0.1, 0.0, 8.7 ], [ 0.175, 0.1, 9.4 ], { mat: 'belly', bevel: 0.02, cell: 0, lod: 1 } ); for ( const s of [ 8.6, 9.3 ] ) kit.lathe( [ [ s + 0.008, 0.1645 ], [ s, 0.1645 ] ], { mat: 'seam', lod: 0 } ); } ); } );

}

function markings( kit ) {

	const text = ( t, h, o ) => kit.digits( t, h, { mat: 'marking', lift: 0.002, lod: 0, ...o } );
	for ( const s of [ 1, - 1 ] ) {

		// home base, year and number on the outer side of the fin, squadron band under its pod; the last figure differs from jet to jet
		const f = ( y, st, lift = 0 ) => { const r = finAt( y ), q = foilPoint( r, finAt( y + 0.02 ), 0, ( st - r.at[ 2 ] ) / r.chord, 1, SIDEWAYS ); return [ s * ( q[ 0 ] + lift ), y, st ]; }, on = ( y, st, fn ) => kit.stand( f( y, st ), [ s, 0, 0 ], () => kit.at( [ 0, 0.005, 0 ], fn ), UP ), ink = { mat: 'marking', lod: 2 };
		part( kit, 'fin_' + LR( s ), () => {

			on( 3.95, 16.92, () => { const line = p => kit.stroke( p, 0.115, { ...ink, steps: 0 } ); line( [ [ - 0.4, - 0.3 ], [ - 0.4, 0.2425 ], [ - 0.06, 0.2425 ] ] ); line( [ [ 0.06, 0.3 ], [ 0.06, - 0.24 ], [ 0.38, 0.24 ], [ 0.38, - 0.3 ] ] ); } );
			// every figure lies on the skin by itself, the fin is not flat; on the right side the front is at the reader's right
			const put = ( x, y, h, t, o ) => on( y, 16.3 - s * x, () => { if ( Array.isArray( t ) ) kit.variant( t.length, i => kit.digits( t[ i ], h, o ), null, 'number' ); else kit.digits( t, h, o ); } ), small = { mat: 'marking', lod: 1 }, main = { mat: 'marking', lod: 1 };
			put( - 0.55, 3.1, 0.15, 'AF', small ); put( - 0.55, 2.89, 0.15, '00', small ); put( - 0.24, 3.0, 0.35, '3', main ); put( 0.02, 3.0, 0.35, '0', main ); put( 0.28, 3.0, 0.35, '0', main ); put( 0.54, 3.0, 0.35, [ '1', '2', '3', '4' ], main );
			// each stripe reaches from edge to edge of the fin, a red one with white seams
			for ( const [ a, b, m, d ] of [ [ 5.29, 5.51, 'white', 0.0025 ], [ 5.32, 5.48, 'band', 0.004 ] ] ) for ( const face of [ 1, - 1 ] ) kit.skin( ( u, v ) => { const y = a + ( b - a ) * v, r = finAt( y ), w = s * face > 0 ? 1 - u : u, c = 0.012 + 0.976 * ( w < 0.5 ? 0.8 * w : 1.2 * w - 0.2 ), q = foilPoint( r, finAt( y + 0.02 ), 0, c, face, SIDEWAYS ); return [ s * ( q[ 0 ] + face * d ), y, q[ 2 ] ]; }, [ 8, 1 ], 0.9, { mat: m, lod: m === 'band' ? 3 : 2 } );
			// shield of the command high on the fin, small print
			on( 5.0, 17.5, () => { kit.stroke( [ [ - 0.17, - 0.2 ], [ 0.17, - 0.2 ], [ 0.17, 0.04 ], [ 0, 0.22 ], [ - 0.17, 0.04 ], [ - 0.17, - 0.2 ] ], 0.02, { mat: 'marking', lod: 1 } ); kit.stroke( [ [ - 0.16, - 0.09 ], [ 0.16, - 0.09 ] ], 0.02, { mat: 'marking', lod: 0 } ); kit.mark( [ [ 0, - 0.06 ], [ 0.08, 0.02 ], [ 0, 0.14 ], [ - 0.08, 0.02 ] ], { mat: 'marking' } ); } );

		} );
		// pale strips that glow at night: beside the cockpit and on the boom
		const side = ( st, y, fn ) => { const x = section( st ).pts[ 1 ][ 0 ], d = section( st + 0.05 ).pts[ 1 ][ 0 ] - x; kit.stand( [ s * ( x + 0.001 ), y, st ], [ s, 0, - d / 0.05 ], fn, UP ); }, bar = ( l, w ) => kit.mark( [ [ - l / 2, - w / 2 ], [ l / 2, - w / 2 ], [ l / 2, w / 2 ], [ - l / 2, w / 2 ] ], { mat: 'strip', lift: 0.003, lod: 2 } );
		side( 4.35, 2.0, () => bar( 0.92, 0.1 ) ); kit.stand( [ s * ( 1.68 + 0.4 - 0.82 * 0.0591 + 0.001 ), 2.3, 15.42 ], [ s, 0, 0.0591 ], () => bar( 0.68, 0.09 ), UP );
		side( 5.95, 2.16, () => kit.starbar( 0.22, { mat: 'marking', lod: 2 } ) );
		// names of the crew in a dark frame, rescue arrow, warnings round the intake
		side( 4.43, 2.52, () => { kit.stroke( [ [ - 0.44, - 0.1 ], [ 0.44, - 0.1 ], [ 0.44, 0.1 ], [ - 0.44, 0.1 ], [ - 0.44, - 0.1 ] ], 0.012, { mat: 'marking', lod: 1 } ); kit.at( [ 0, 0, - 0.045 ], () => text( '494 FIGHTER SQ', 0.05 ) ); kit.at( [ 0, 0, 0.045 ], () => text( 'CREW CHIEF', 0.045 ) ); } );
		side( 5.35, 2.74, () => { text( 'RESCUE', 0.05 ); kit.mark( [ [ s * - 0.19, 0 ], [ s * - 0.27, - 0.04 ], [ s * - 0.27, 0.04 ] ], { mat: 'yellow', lift: 0.002, lod: 0 } ); } ); side( 3.0, 2.2, () => text( 'NO STEP', 0.03 ) );
		kit.stand( [ s * 1.4615, 2.3, 7.95 ], [ s, 0, 0 ], () => { text( 'DANGER', 0.04 ); kit.at( [ 0, 0, 0.06 ], () => text( 'JET INTAKE', 0.032 ) ); }, UP );
		for ( const [ x, st ] of [ [ 2.6, 10.7 ], [ 3.4, 13.9 ] ] ) part( kit, 'wing_' + LR( s ), () => { const q = wingSkin( x, st ); kit.stand( [ s * q[ 0 ], q[ 1 ], q[ 2 ] ], UP, () => text( 'NO STEP', 0.05 ) ); } );

	}
	// star on top of the left wing and under the right one
	for ( const [ s, face ] of [ [ - 1, 1 ], [ 1, - 1 ] ] ) part( kit, 'outer_' + LR( s ), () => { const p = ( x, t ) => { const q = wingSkin( x, t, face ); return [ s * q[ 0 ], q[ 1 ], q[ 2 ] ]; }, n = unit( cross( sub( p( 4.95, 14.1 ), p( 4.95, 13.6 ) ), sub( p( 5.3, 13.85 ), p( 4.6, 13.85 ) ) ) ); kit.stand( p( 4.95, 13.85 ), n[ 1 ] * face > 0 ? n : n.map( q => - q ), () => kit.at( [ 0, 0.004, 0 ], () => kit.starbar( 0.31, { mat: 'marking', lod: 2 } ) ) ); } );

}

// ---------------------------------------------------------------- what is left

/** Torn ends, broken brackets: shown when the simulation says a piece hangs or is gone. */
function stumps( kit ) {

	/** Outline of a section, from its rear edge below round the nose to its rear edge above, up to a share of its chord. */
	const ring = ( f, to, n = 8 ) => Array.from( { length: 2 * n + 1 }, ( _, j ) => { const w = j / n - 1; return f( 0.01 + ( to - 0.01 ) * w * w, w < 0 ? - 1 : 1 ); } ), X = [ 1, 0, 0 ], IN_ = [ - 1, 0, 0 ], Z = [ 0, 0, 1 ], AHEAD = [ 0, 0, - 1 ];
	// from afar one dark plate closes the open front of the body
	const front = outline( RJ ); kit.stump( 'nose', () => { rip( kit, front, AHEAD, { long: 0.22, width: 0.16, hollow: true, stringers: 4, cables: 4, seed: 3, rib: false } ); kit.polys( [ { v: facing( AHEAD, ...front.filter( ( _, i ) => i % 3 === 0 ) ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 3, lod: 3 } ); } ); part( kit, 'nose', () => kit.stump( 'nose', () => rip( kit, front, Z, { long: 0.18, width: 0.18, stringers: 0, cables: 0, rib: false, inside: 'inside', mat: 'radome', under: 'radome', seed: 4, edge: false } ) ) );
	// sills with their hooks, broken hinge behind the second seat; from afar the dark of the open cockpit
	kit.stump( 'canopy', () => {

		const sill = ( s, k, y = 0 ) => { const [ x, h ] = foot( s ); return [ k * x, h + y, s ]; };
		for ( const k of [ - 1, 1 ] ) { kit.tube( [ 4.5, 5.3, 6.2, 7.2 ].map( s => sill( s, k * 0.985, 0.008 ) ), 0.012, { mat: 'alu', seg: 4, lod: 1 } ); for ( const s of [ 4.8, 5.4, 6, 6.6 ] ) { const p = sill( s, k * 0.97 ); kit.box( [ p[ 0 ] - 0.012, p[ 1 ], s - 0.03 ], [ p[ 0 ] + 0.012, p[ 1 ] + 0.05, s + 0.03 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } ); } kit.box( [ k * 0.25 - 0.03, 3.3, 7.24 ], [ k * 0.25 + 0.03, 3.46, 7.36 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); }
		kit.polys( [ { v: facing( UP, ...[ 4.5, 7.2 ].map( s => sill( s, 1, - 0.08 ) ), ...[ 7.2, 4.5 ].map( s => sill( s, - 1, - 0.08 ) ) ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } );

	} );
	kit.both( side => {

		const k = LR( side ), n = side > 0 ? 0 : 20, cut = ( x, to ) => ring( ( c, f ) => wingSkin( x, wingAt( x ).at[ 2 ] + wingAt( x ).chord * c, f ), to ), a = cut( BREAK, 0.8 ), b = cut( SPLIT, 0.99 );
		kit.stump( 'wing_' + k, () => rip( kit, a, X, { long: 0.5, width: 0.46, stringers: 5, cables: 4, seed: 10 + n, spars: [ [ 0.1, 0.24 ], [ 0.3, 0.5 ], [ 0.5, 0.2 ], [ 0.68, 0.42 ], [ 0.88, 0.26 ] ] } ), 2 );
		part( kit, 'wing_' + k, () => { kit.stump( 'wing_' + k, () => rip( kit, a, IN_, { long: 0.3, width: 0.52, cables: 2, stringers: 4, seed: 11 + n, spars: [ [ 0.3, 0.08 ], [ 0.68, 0.34 ] ], edge: false } ), 2 ); kit.stump( 'outer_' + k, () => rip( kit, b, X, { long: 0.4, width: 0.36, stringers: 4, cables: 3, seed: 12 + n, spars: [ [ 0.15, 0.28 ], [ 0.4, 0.44 ], [ 0.62, 0.14 ], [ 0.84, 0.3 ] ] } ), 2 ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'outer_' + k, () => rip( kit, b, IN_, { long: 0.26, width: 0.42, cables: 2, stringers: 3, seed: 13 + n, spars: [ [ 0.15, 0.06 ], [ 0.62, 0.26 ] ], edge: false } ), 2 ) );
		// arms that held flap and aileron
		const holders = ( id, piece, h, xs ) => part( kit, id + k, () => kit.stump( piece + k, () => { for ( const t of xs ) { const x = h.x[ 0 ] + ( h.x[ 1 ] - h.x[ 0 ] ) * t, s = h.s[ 0 ] + ( h.s[ 1 ] - h.s[ 0 ] ) * t, y = wingAt( x ).at[ 1 ]; kit.box( [ x - 0.015, y - 0.03, s - 0.04 ], [ x + 0.015, y + 0.03, s + 0.12 ], { mat: 'alu', bevel: 0, cell: 0, lod: 0 } ); } } ) ); holders( 'wing_', 'flap_', FLAP, [ 0.15, 0.5, 0.85 ] ); holders( 'outer_', 'aileron_', AILERON, [ 0.2, 0.8 ] );
		// fin: torn above the boom; the tailplane turns on one shaft and snaps off with a rag of its root
		const base = ring( ( c, f ) => foilPoint( FIN[ 0 ], FIN[ 1 ], 0.055, c, f, SIDEWAYS ), 0.98 ); kit.stump( 'fin_' + k, () => rip( kit, base, UP, { down: [ 0.4, - 0.2, 1 ], width: 0.3, stringers: 3, long: 0.32, deep: 0.05, rib: false, cables: 3, seed: 8 + n, spars: [ [ 0.25, 0.3 ], [ 0.5, 0.14 ], [ 0.75, 0.24 ] ] } ), 2 ); part( kit, 'fin_' + k, () => kit.stump( 'fin_' + k, () => rip( kit, base, [ 0, - 1, 0 ], { down: [ 1, 0, 0.3 ], width: 0.34, long: 0.16, deep: 0.06, rib: false, cables: 2, stringers: 2, seed: 9 + n, edge: false } ), 2 ) );
		const [ , y, s ] = SHAFT; kit.stump( 'stab_' + k, () => { kit.rod( [ 1.75, y, s ], [ 2.02, y - 0.02, s + 0.01 ], 0.085, { mat: 'steel', seg: 12, lod: 2 } ); kit.rod( [ 2.01, y - 0.02, s + 0.01 ], [ 2.1, y - 0.035, s + 0.03 ], 0.055, { mat: 'alu', seg: 7, lod: 1 } ); for ( const [ t, l ] of [ [ s - 0.25, 0.24 ], [ s + 0.2, 0.32 ] ] ) kit.tube( [ [ 1.8, y, t ], [ 1.96, y - 0.03, t + 0.02 ], [ 2.0, y - 0.03 - l, t + 0.08 ] ], 0.01, { mat: 'black', seg: 4, lod: 1 } ); }, 2 );
		const root = ring( ( c, f ) => foilPoint( STAB[ 0 ], STAB[ 1 ], 0.01, c, f, LENS ), 0.98, 6 ); part( kit, 'stab_' + k, () => kit.stump( 'stab_' + k, () => rip( kit, root, IN_, { long: 0.14, width: 0.34, deep: 0.004, rib: false, stringers: 0, cables: 0, seed: 14 + n, edge: false } ), 2 ) );
		// front of the intake: ragged edge along the joint
		const lip = [ [ OUT, ...NOD[ 0 ] ], [ OUT, ...NOD[ 1 ] ], [ IN, ...NOD[ 1 ] ], [ IN, ...NOD[ 0 ] ] ].map( ( [ x, t, h ] ) => [ x, h, t ] ); kit.stump( 'intake_' + k, () => rip( kit, lip, [ 0, - 0.38, - 0.92 ], { long: 0.36, width: 0.26, hollow: true, rib: false, stringers: 7, cables: 4, under: 'paint', seed: 5 + n } ) );
		// the tank leaves the wall of the duct with its bolts, a torn hose and dirt where it sat
		kit.stump( 'cft_' + k, () => { for ( const [ t, h ] of [ [ 8.4, 2.35 ], [ 9.6, 1.6 ], [ 10.8, 2.3 ], [ 12.2, 1.75 ], [ 13.6, 2.2 ] ] ) { const x = duct( t, Math.atan2( h - DUCT.y( t ), DUCT.w( t ) ) )[ 0 ]; kit.box( [ x - 0.02, h - 0.05, t - 0.06 ], [ x + 0.05, h + 0.05, t + 0.06 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); } kit.tube( [ [ 1.4, 2.2, 10.1 ], [ 1.52, 2.18, 10.13 ], [ 1.56, 1.9, 10.2 ], [ 1.53, 1.68, 10.3 ] ], 0.03, { mat: 'black', seg: 7, lod: 1 } ); kit.tube( [ [ 1.38, 2.0, 12.9 ], [ 1.5, 1.97, 12.92 ], [ 1.5, 1.72, 13 ] ], 0.016, { mat: 'alu', seg: 5, lod: 1 } ); } );
		part( kit, 'wing_' + k, () => kit.stump( 'pylon_' + k, () => lugs( kit, [ 3, wingSkin( 3, 12, - 1 )[ 1 ], [ 11.3, 12.4 ] ] ) ) );
		// ring of the nozzle without its leaves: broken links all round, drives hanging out
		const c = Array.from( { length: 20 }, ( _, i ) => [ 0.655 + Math.cos( i / 20 * TAU ) * 0.5, 2.2 + Math.sin( i / 20 * TAU ) * 0.5, NOZZLE + 0.01 ] ); kit.stump( 'nozzle_' + k, () => rip( kit, c, Z, { long: 0.2, width: 0.11, hollow: true, rib: false, stringers: 10, cables: 3, mat: 'flap0', under: 'flap0', inside: 'burner', seed: 7 + n } ) );

	} );
	kit.stump( 'pylon_c', () => lugs( kit, [ 0, 1.435, [ 10.3, 11.6 ] ] ) ); kit.stump( 'pod', () => lugs( kit, [ - 1.18, 1.44, [ 8.5, 9.5 ] ] ) ); kit.stump( 'navpod', () => lugs( kit, [ 1.18, 1.44, [ 8.6, 9.4 ] ] ) );

}
`;export{e as default};