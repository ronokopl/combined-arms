var e=`// Mi-24V. Written in the drawing of its definition: x right, y above the ground, s metres aft of the nose. H() turns such a point into the hull frame, drawn() a whole drawing.
// The straight skins lie on the armour plates of src/sim/vehicles/defs/mi24v.js; what is round or bolted on follows photographs, measured with the four cameras named there: docs/reference/mi24v.md.
import { applyScheme } from './plates.js';
import { ringAt, rib, ribsOf, ribBetween, foilPoint, add, sub, mul, mad, mix, dot, len, cross, unit, clamp } from './geometry.js';
import { TEX } from './kit.js';
import { tubular } from './parts.js';
import { ragged, wires, feet } from './scraps.js';
import DEF from '../../sim/vehicles/defs/mi24v.js';

const S0 = 5.68, Y0 = 1.85, H = ( x, y, s ) => [ x, y - Y0, s - S0 ];
export const drawn = ( kit, fn ) => kit.at( H( 0, 0, 0 ), fn );
const UP = [ 0, 1, 0 ], DOWN = [ 0, - 1, 0 ], OUT = [ 1, 0, 0 ], LEFT = [ - 1, 0, 0 ], TAU = Math.PI * 2;

/**
 * Plates the model leaves on purpose, checked by test/vehicle-view.test.js: the bubbles of the cockpits are round where the definition has flat facets ( only the armoured windscreens are flat, and lie on theirs ), the gun
 * turret is a ball, the nose above it is round, the exhaust pipes are oval, the intakes domes in a rounded lip; the boom ends in the foot of the fin, whose tip slopes; the roots of wing and tail, the ends of engines and fairing and its underside are inside the body.
 */
export const OFF_PLATES = /^(top\\d_|ball|body_front|body_rear|nac[01]_|nac_|pipe|fair_|fair\\d_bottom|optic|aerial|wing_root|wing_tip|fin_root|fin_tip|stab_root)/;

// ---------------------------------------------------------------- shapes that more than one function needs

/** Sections of the definition, nose to tail: s, half width, top, bottom, height where the green ends and the blue begins; and the cut corners, above and below. */
export const ROWS = [ [ 0.12, 0.4, 1.31, 0.98, 1.235 ], [ 0.44, 0.51, 1.36, 0.908, 1.22 ], [ 1.41, 0.672, 1.779, 0.594, 1.157 ], [ 1.9, 0.732, 1.885, 0.567, 1.09 ], [ 2.5, 0.8, 2.035, 0.55, 1.04 ], [ 3, 0.85, 2.2, 0.536, 0.995 ], [ 4.4, 0.9, 2.57, 0.45, 0.93 ], [ 7.4, 0.87, 2.57, 0.51, 0.84 ], [ 8.9, 0.68, 2.69, 0.85, 1.17 ], [ 10.1, 0.53, 2.65, 1.1, 1.35 ], [ 16, 0.19, 2.3, 1.8, 1.89 ] ];
const CUT = [ [ 0.1, 0.4 ], [ 0.14, 0.4 ], [ 0.223, 0.4 ], [ 0.29, 0.394 ], [ 0.35, 0.36 ], [ 0.195, 0.32 ], [ 0.12, 0.32 ], [ 0.14, 0.34 ], [ 0.3, 0.45 ], [ 0.45, 0.45 ], [ 0.45, 0.45 ] ];
/** Octagon with one more corner on each side, where the colours meet. Facets: 0 upper right corner, 1 and 2 right side, 3 lower corner, 4 bottom, 5 to 8 the same on the left, 9 top. */
const section = ( [ s, w, top, low, line ], [ kt, kb ] ) => { const h = ( top - low ) * 0.48, t = Math.min( kt * w, h ), b = Math.min( kb * w, h ), half = [ [ w - t, top ], [ w, top - t ], [ w, clamp( line, low + b + 0.004, top - t - 0.004 ) ], [ w, low + b ], [ w - b, low ] ]; return { z: s, pts: [ ...half, ...half.map( p => [ - p[ 0 ], p[ 1 ] ] ).reverse() ] }; };
const C = ROWS.map( ( r, i ) => section( r, CUT[ i ] ) );
/** Skin: the round nose over the gun, then the sections. BOOM: the bay of it that is the tail boom. */
const NOSE = [ [ [ 0, 0.16, 1.245, 1.05, 1.2 ], [ 0.3, 0.4 ] ], [ [ 0.022, 0.255, 1.27, 1.015, 1.212 ], [ 0.25, 0.4 ] ], [ [ 0.065, 0.345, 1.293, 0.993, 1.224 ], [ 0.18, 0.4 ] ] ].map( a => section( ...a ) ), FOOT = [ [ [ 15.2, 0.236, 2.347, 1.705, 1.815 ], [ 0.45, 0.45 ] ], [ [ 15.7, 0.135, 2.3, 1.775, 1.875 ], [ 0.6, 0.6 ] ], [ [ 16.1, 0.03, 2.22, 1.875, 1.95 ], [ 0.6, 0.6 ] ] ].map( a => section( ...a ) ), SKIN = [ ...NOSE, ...C.slice( 0, 10 ), ...FOOT ], BOOM = 12;
/** Where the boom comes off: the frame behind the fuselage. The skin in front of it belongs to the hull, all behind it to the piece 'tail'. */
const BREAK = 10.1, RIM = C[ 9 ].pts.map( p => [ ...p, BREAK ] );
/** Values of a list of rows at station s, straight between its rows; \`slope\` of the first value. */
const along = ( rows, s ) => { let i = 0; while ( i < rows.length - 2 && rows[ i + 1 ][ 0 ] < s ) i ++; const a = rows[ i ], b = rows[ i + 1 ], t = ( s - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), v = a.map( ( p, k ) => p + ( b[ k ] - p ) * t ); v.slope = ( b[ 1 ] - a[ 1 ] ) / ( b[ 0 ] - a[ 0 ] ); return v; };
/** Outline of the fuselage at s: the corners of its right half from the top down. */
const cut = s => { let i = 0; while ( i < C.length - 2 && C[ i + 1 ].z < s ) i ++; const t = ( s - C[ i ].z ) / ( C[ i + 1 ].z - C[ i ].z ); return [ 0, 1, 2, 3, 4 ].map( k => mix( [ ...C[ i ].pts[ k ], 0 ], [ ...C[ i + 1 ].pts[ k ], 0 ], t ) ); };
/** Point on the right side of the fuselage at s and height y. */
export const side = ( s, y ) => { const q = cut( s ); let i = 0; while ( i < 3 && q[ i + 1 ][ 1 ] > y ) i ++; const t = clamp( ( y - q[ i ][ 1 ] ) / Math.min( - 1e-6, q[ i + 1 ][ 1 ] - q[ i ][ 1 ] ), 0, 1 ); return [ q[ i ][ 0 ] + ( q[ i + 1 ][ 0 ] - q[ i ][ 0 ] ) * t, y, s ]; };
/** Stands on it; x = 1 the right side, - 1 the left. */
const flank = ( kit, s, y, fn, x = 1 ) => { const p = side( s, y ), a = sub( side( s, y + 0.02 ), side( s, y - 0.02 ) ), b = sub( side( s + 0.02, y ), side( s - 0.02, y ) ), n = unit( cross( a, b ) ); kit.stand( [ x * p[ 0 ], y, s ], [ x * n[ 0 ], n[ 1 ], n[ 2 ] ], fn, UP ); };

// ---- wings: drawn level, then sheared about their leading edge like the plates: the front edge stands 19 degrees up
const LEAN = Math.tan( 0.332 ), shear = ( [ x, y, s ] ) => [ x, y - LEAN * ( s - S0 - 0.455 - 0.1008 * ( Math.abs( x ) - 0.64 ) ), s ];
const WING = [ rib( [ 0.64, 2.235, 6.135, 1.61 ], 0.13 ), rib( [ 3.27, 1.5, 6.4, 0.66 ], 0.13 ) ]; const BLUNT = x => { const sharp = Math.min( ( x / 0.4 ) ** 0.72, ( ( 1 - x ) / 0.6 ) ** 0.9 ) + 0.008; return x < 0.4 ? Math.max( 1, 7.5 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 ) / sharp ) : 1; };
/** Point on the wing: the pointed section of the plates with a round nose. */
const wingAt = ( v, x, face ) => { const o = { lens: true }, m = foilPoint( WING[ 0 ], WING[ 1 ], v, x, 0, o ); return shear( face ? mad( m, sub( foilPoint( WING[ 0 ], WING[ 1 ], v, x, face, o ), m ), BLUNT( x ) ) : m ); };
/** The wing snaps outside its root rib, before the inner pylon. */
const BROKEN = 0.27, wingRim = v => { const X = [ 0.02, 0.1, 0.22, 0.4, 0.62, 0.82, 0.98 ], p = face => X.map( x => wingAt( v, x, face ) ); return [ ...p( 1 ), ...p( - 1 ).reverse() ]; };
/** Share of the wing at x, height of its underside at x, s. */
const spanAt = x => ( x - 0.64 ) / 2.63, underWing = ( x, s ) => { const r = ribBetween( WING[ 0 ], WING[ 1 ], spanAt( x ) ); return wingAt( spanAt( x ), clamp( ( s - r.at[ 2 ] ) / r.chord, 0.01, 0.99 ), - 1 )[ 1 ]; };
const STAB = ribsOf( DEF, 'stab', Y0, S0 ), FIN = ribsOf( DEF, 'fin', Y0, S0 ), finFoil = { up: OUT, lens: true };
/** Point on the fin; towards the top its rear corner is drawn down and aft. */
const finAt = ( v, x, face = 1 ) => { const p = foilPoint( FIN[ 0 ], FIN[ 1 ], v, x, face, finFoil ), k = smooth( ( v - 0.7 ) / 0.3 ); return [ p[ 0 ], p[ 1 ] - 0.2 * k * x ** 1.3, p[ 2 ] + 0.07 * k * x ]; };
const HUB = [ - 0.74, 3.67, 16.43 ];          // of the tail rotor, on the left of the fin

// ---- cockpits: two blown bubbles that swell out behind their flat windscreens, measured on photographs from the left ( '60 white' ), the right ( AN1417506 ) and from ahead
const smooth = t => { const q = clamp( t, 0, 1 ); return q * q * ( 3 - 2 * q ); };
/** Smooth line through [ s, value ] .. ( Catmull-Rom ). */
const curve = ( P, s ) => { let i = 0; while ( i < P.length - 2 && P[ i + 1 ][ 0 ] < s ) i ++; const [ a, b ] = [ P[ i ], P[ i + 1 ] ], h = b[ 0 ] - a[ 0 ], t = clamp( ( s - a[ 0 ] ) / h, 0, 1 ), m = j => { const p = P[ Math.max( 0, j - 1 ) ], q = P[ Math.min( P.length - 1, j + 1 ) ]; return ( q[ 1 ] - p[ 1 ] ) / ( q[ 0 ] - p[ 0 ] ) * h; }, t2 = t * t, t3 = t2 * t; return a[ 1 ] * ( 2 * t3 - 3 * t2 + 1 ) + b[ 1 ] * ( 3 * t2 - 2 * t3 ) + m( i ) * ( t3 - 2 * t2 + t ) + m( i + 1 ) * ( t3 - t2 ); };
const SILL = C.slice( 0, 6 ).map( c => [ c.z, ...c.pts[ 0 ] ] ), K = 0.6;          // K: metres round a bubble per rad, rough, so that s and angle can be drawn on like a sheet
/** low: its foot on the fuselage, wide: greatest half width, top: height, each along s; swell: [ share of the height at which it is widest, roundness above, how much it draws in below ]; screen: [ y, s ] of the lower and the upper edge of the windscreen. */
const bubble = ( { low, wide, top, swell: [ tc, p, k ], screen: [ [ y0, z0 ], [ y1, z1 ] ], to } ) => {

	const W = t => t > tc ? Math.max( 0, 1 - ( ( t - tc ) / ( 1 - tc ) ) ** p ) ** ( 1 / p ) : 1 - k * ( ( tc - t ) / tc ) ** 2;
	const at = ( s, a ) => { const y = curve( low, s ), t = Math.min( 1, Math.max( 0, Math.sin( a ) ) ** 0.8 ); return [ Math.sign( Math.cos( a ) ) * curve( wide, s ) * W( t ), y + ( curve( top, s ) - y ) * t, s ]; };
	const over = ( s, a ) => at( s, a )[ 1 ] - y0 - ( s - z0 ) * ( y1 - y0 ) / ( z1 - z0 );
	/** Where the bubble begins at angle a. */
	const rim = a => { if ( over( z0, a ) <= 0 ) return z0; let lo = z0, hi = z1 + 0.25; for ( let i = 0; i < 24; i ++ ) { const m = ( lo + hi ) / 2; if ( over( m, a ) > 0 ) lo = m; else hi = m; } return hi; };
	/** Angle of the height y at s on the right side; the left one is PI minus that. */
	const deg = ( s, y ) => { const q = curve( low, s ); return Math.asin( clamp( ( y - q ) / ( curve( top, s ) - q ), 0, 1 ) ** 1.25 ); };
	const normal = ( s, a ) => { const e = 0.004, b = clamp( a, 0.01, Math.PI - 0.01 ); return unit( cross( sub( at( s, b + e ), at( s, b - e ) ), sub( at( s + e, b ), at( s - e, b ) ) ) ); };
	return { at, rim, deg, normal, to, up: unit( [ 0, z1 - z0, y0 - y1 ] ), mid: [ 0, ( y0 + y1 ) / 2, ( z0 + z1 ) / 2 ], slope: unit( [ 0, y1 - y0, z1 - z0 ] ) };

};
export const FRONT = bubble( { low: [ [ 0.1, 1.285 ], [ 0.185, 1.3 ], [ 0.6, 1.395 ], [ 1.22, 1.7 ], [ 1.36, 1.755 ] ], wide: [ [ 0.1, 0.23 ], [ 0.18, 0.29 ], [ 0.35, 0.435 ], [ 0.6, 0.485 ], [ 0.95, 0.5 ], [ 1.36, 0.5 ] ], top: [ [ 0.1, 1.5 ], [ 0.18, 1.642 ], [ 0.3, 1.829 ], [ 0.44, 1.91 ], [ 0.959, 2.045 ], [ 1.25, 2.076 ], [ 1.36, 2.08 ] ], swell: [ 0.05, 1.886, - 0.02 ], screen: [ [ 1.3, 0.185 ], [ 1.91, 0.44 ] ], to: 1.34 } );
/** The rear one runs out to a point behind, between two shoulders of the fuselage. */
export const REAR = bubble( { low: [ [ 1.4, 1.79 ], [ 1.59, 1.825 ], [ 2.18, 1.94 ], [ 2.81, 2.11 ], [ 3.12, 2.22 ] ], wide: [ [ 1.4, 0.35 ], [ 1.48, 0.38 ], [ 1.7, 0.418 ], [ 1.95, 0.474 ], [ 2.3, 0.51 ], [ 2.8, 0.41 ], [ 3.12, 0.24 ] ], top: [ [ 1.4, 2.41 ], [ 1.48, 2.437 ], [ 1.7, 2.482 ], [ 1.9, 2.565 ], [ 2.15, 2.612 ], [ 2.556, 2.572 ], [ 2.937, 2.485 ], [ 3.12, 2.42 ] ], swell: [ 0.24, 2.04, 0.137 ], screen: [ [ 2.055, 1.48 ], [ 2.565, 1.9 ] ], to: 3.1 } );

/**
 * What gives way when a piece is bent, 0..1, in the drawing. The boom is held at the break and where the fin sits, its middle bows; the tip of the fin leans; a wing gives at its rear edge between the pylons, which are
 * pieces of their own; sheets round the engine curl at the edge that is not held.
 */
const GIVE = {
	tail: p => 0.95 * Math.min( ( p[ 2 ] - 10.25 ) / 1.5, ( 14.0 - p[ 2 ] ) / 1.2, 1 ), fin: p => ( p[ 1 ] - 2.45 ) / 1, stab: p => ( Math.abs( p[ 0 ] ) - 0.25 ) / 1.3, skid: p => ( 1.6 - p[ 1 ] ) / 0.8,
	wing: p => 0.9 * ( p[ 2 ] - 6.75 ) / 0.6 * Math.min( 1, ( Math.abs( p[ 0 ] ) - 1.35 ) / 0.15, Math.min( Math.abs( Math.abs( p[ 0 ] ) - 1.78 ), Math.abs( Math.abs( p[ 0 ] ) - 2.4 ) ) / 0.16 ), tip: p => ( 1.3 - p[ 1 ] ) / 0.6, outer: p => ( 1.6 - p[ 1 ] ) / 0.6, inner: p => ( 1.7 - p[ 1 ] ) / 0.6,
	optic: p => ( 0.9 - p[ 1 ] ) / 0.6, aerial: p => ( 0.95 - p[ 2 ] ) / 0.4, intake: p => ( 2.75 - p[ 2 ] ) / 0.3, cowl: p => Math.min( 1, ( p[ 1 ] - 2.45 ) / 0.35 ) * Math.max( 0.35, ( Math.abs( p[ 2 ] - 3.95 ) - 0.3 ) / 0.6 ), exhaust: p => ( Math.abs( p[ 0 ] ) - 0.78 ) / 0.2,
	hatch: p => ( 2.1 - p[ 1 ] ) / 0.6, step: p => ( p[ 1 ] - 1.0 ) / 0.5, door_gunner: p => ( 0.3 - p[ 0 ] ) / 0.7, door_pilot: p => ( p[ 2 ] - 1.9 ) / 0.8
};
/** Something that can come off, with the way it bends. */
const part = ( kit, id, fn, give = GIVE[ id ] ?? GIVE[ id.replace( /_[lr]$/, '' ) ] ?? 0 ) => kit.piece( id, () => kit.with( { flex: give }, fn ) );
/** The facets keep( bay, facet ) of a kit.tubular(): its corners stay round and its shading smooth as if the rest was there, so that a skin made of two pieces looks like one. */
const share = ( kit, sections, o, keep ) => {

	let on = false; const sink = { v: ( ...a ) => ( { a, i: - 1 } ), t: ( ...t ) => { if ( on ) kit.sink.t( ...t.map( p => p.i < 0 ? p.i = kit.sink.v( ...p.a ) : p.i ) ); } };
	tubular( { levels: ( ...a ) => kit.levels( ...a ), _mat: m => kit._mat( m ), sink, get st() { return kit.st; }, set st( v ) { kit.st = v; } }, sections, { ...o, matOf: ( b, f ) => { on = keep( b, f ); return o.matOf ? o.matOf( b, f ) : undefined; } } );

};
// ---- cutting: what a drawing sends to the mesh can be cut along straight lines first, seen from the side of the aircraft
/** Lines round a convex outline [ s, y ] ..; inside is where all are above 0. */
const linesOf = P => { const next = i => P[ ( i + 1 ) % P.length ], way = Math.sign( P.reduce( ( a, p, i ) => a + p[ 0 ] * next( i )[ 1 ] - next( i )[ 0 ] * p[ 1 ], 0 ) ); return P.map( ( p, i ) => { const x = next( i )[ 0 ] - p[ 0 ], y = next( i )[ 1 ] - p[ 1 ], l = Math.hypot( x, y ) * way; return [ - y / l, x / l, ( p[ 0 ] * y - p[ 1 ] * x ) / l ]; } ); };
const gap = ( [ a, b, c ], v ) => a * v[ 0 ][ 2 ] + b * v[ 0 ][ 1 ] + c;
/** A polygon of corners [ point, normal, wear, grime ] in two: what lies inside of a line and what outside, null where nothing is left. */
const halves = ( v, line ) => { const g = v.map( q => gap( line, q ) ), out = [ [], [] ], e = 1e-6; v.forEach( ( q, i ) => { const j = ( i + 1 ) % v.length, w = v[ j ]; if ( g[ i ] >= - e ) out[ 0 ].push( q ); if ( g[ i ] <= e ) out[ 1 ].push( q ); if ( g[ i ] > e && g[ j ] < - e || g[ i ] < - e && g[ j ] > e ) { const t = g[ i ] / ( g[ i ] - g[ j ] ), m = [ mix( q[ 0 ], w[ 0 ], t ), mix( q[ 1 ], w[ 1 ], t ), q[ 2 ] + ( w[ 2 ] - q[ 2 ] ) * t, q[ 3 ] + ( w[ 3 ] - q[ 3 ] ) * t ]; out[ 0 ].push( m ); out[ 1 ].push( m ); } } ); return out.map( p => p.length > 2 ? p : null ); };
const inside = ( v, lines ) => lines.reduce( ( p, l ) => p && halves( p, l )[ 0 ], v );
/** Every triangle fn draws goes through change( its three corners ): null = as it is, or the polygons that are drawn instead, each with a surface of its own if it has a .mat. */
const through = ( kit, change, fn ) => {

	const old = kit.sink, ids = new Map(), put = ( q, mat ) => { const key = mat === undefined ? '' : mat; let m = ids.get( key ); if ( ! m ) ids.set( key, m = new Map() ); let i = m.get( q ); if ( i === undefined ) { const st = kit.st; if ( mat !== undefined ) kit.st = { ...st, mat: kit._mat( mat ) }; m.set( q, i = old.v( ...q ) ); kit.st = st; } return i; };
	kit.sink = { v: ( ...q ) => q, t: ( ...t ) => { for ( const p of change( t ) || [ t ] ) for ( let i = 1; i + 1 < p.length; i ++ ) old.t( put( p[ 0 ], p.mat ), put( p[ i ], p.mat ), put( p[ i + 1 ], p.mat ) ); } }; fn(); kit.sink = old;

};
/** Point p turned about an axis through \`at\`. */
const about = ( p, at, axis, a ) => { const u = unit( axis ), q = sub( p, at ); return add( at, add( add( mul( q, Math.cos( a ) ), mul( cross( u, q ), Math.sin( a ) ) ), mul( u, dot( u, q ) * ( 1 - Math.cos( a ) ) ) ) ); };
/** The part of the right side of the fuselage inside a convex outline [ s, y ] .. as a sheet that lies on it, \`lift\` proud. thick: it gets a back and, close by, an edge of that width. */
const sheetIn = ( kit, outline, { lift = 0.003, mat, thick = 0, from = 0, lod = 2 } = {} ) => {

	const L = linesOf( outline ), up = new Map(), off = ( q, h ) => { const m = up.get( h ) || up.set( h, new Map() ).get( h ); if ( ! m.has( q ) ) m.set( q, [ mad( q[ 0 ], unit( q[ 1 ] ), h ), h < lift ? mul( q[ 1 ], - 1 ) : q[ 1 ], 0.1, 0 ] ); return m.get( q ); }, as = ( p, m ) => { if ( m ) p.mat = m; return p; };
	through( kit, t => {

		if ( kit.level < from || kit.level > lod ) return []; const p = inside( t, L ); if ( ! p ) return []; const out = [ as( p.map( q => off( q, lift ) ), mat ) ]; if ( ! thick || kit.level > 1 ) return out;
		out.push( as( p.map( q => off( q, lift - thick ) ).reverse(), 'belly' ) ); if ( kit.level < 1 ) p.forEach( ( q, i ) => { const w = p[ ( i + 1 ) % p.length ], l = L.find( l => Math.abs( gap( l, q ) ) + Math.abs( gap( l, w ) ) < 1e-4 ); if ( l ) { const n = [ 0, - l[ 1 ], - l[ 0 ] ], r = ( a, h ) => [ off( a, h )[ 0 ], n, 0.5, 0 ]; out.push( as( [ r( w, lift ), r( q, lift ), r( q, lift - thick ), r( w, lift - thick ) ], 'belly' ) ); } } ); return out;

	}, () => skin( kit, ( b, f ) => b > 4 && b < BOOM && f > 0 && f < 4 ) );

};
/** Dark lines on it: the joints round a door that is shut. */
const seams = ( kit, pts, w = 0.007 ) => { for ( let i = 1; i < pts.length; i ++ ) { const [ a, b ] = [ pts[ i - 1 ], pts[ i ] ], d = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ], l = Math.hypot( ...d ), n = [ - d[ 1 ] / l * w / 2, d[ 0 ] / l * w / 2 ]; sheetIn( kit, [ [ a[ 0 ] + n[ 0 ], a[ 1 ] + n[ 1 ] ], [ b[ 0 ] + n[ 0 ], b[ 1 ] + n[ 1 ] ], [ b[ 0 ] - n[ 0 ], b[ 1 ] - n[ 1 ] ], [ a[ 0 ] - n[ 0 ], a[ 1 ] - n[ 1 ] ] ], { mat: 'seam', lift: 0.0015, lod: 0 } ); } };
/** Skin of the fuselage and of the boom behind it. */
const skin = ( kit, keep ) => share( kit, SKIN, { round: i => { const k = i < 5 ? i : 9 - i; return k === 2 ? 0 : k < 2 ? 0.12 : 0.24; }, step: 0.3, arcs: [ 4, 2, 0, 0 ], matOf: ( bay, f ) => f === 9 && bay > 2 && bay < 8 ? null : f > 1 && f < 7 ? 'belly' : undefined }, keep );
/** The same grid in both fine levels, along u with half the steps in the second: for skins whose edges have to meet others. */
const fine = ( kit, f, [ a, b ], size, o = {} ) => { const top = o.lod ?? 1; kit.skin( f, [ a, b ], size, { ...o, lod: 0 } ); if ( top > 0 ) kit.skin( f, [ a / 1.1, b / 0.55 ], size, { ...o, from: 1, lod: 1 } ); };

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'plain', { from: 'paint', tex: TEX.PAINT, tile: 0.5, bump: 0.13, dirt: 0.9 } );                                          // hatches and round parts: the same paint without rivets
	kit.surface( 'belly', { from: 'paint', camo: null, color: [ 86, 127, 154 ] } ); kit.surface( 'cockpit', { from: 'black', color: [ 52, 84, 84 ], dirt: 0.1 } ); kit.surface( 'rim', { from: 'black', color: [ 52, 96, 78 ], rough: 0.6, dirt: 0.6 } );
	// the rest are the rows the Mi-28N uses: the table of all surfaces is short
	kit.surface( 'radome', { from: 'plain', camo: null, color: [ 52, 54, 43 ], rough: 0.6 } ); kit.surface( 'gungrey', { from: 'plain', camo: null, color: [ 112, 121, 126 ], rough: 0.65 } ); kit.surface( 'store', { from: 'gungrey', color: [ 134, 136, 132 ] } ); kit.surface( 'tube', { from: 'radome', color: [ 104, 97, 56 ], rough: 0.5 } );
	kit.surface( 'blade', { from: 'black', color: [ 63, 63, 60 ], rough: 0.95, dirt: 0.06, grain: 0.5 } ); kit.surface( 'hubgrey', { from: 'black', color: [ 52, 52, 48 ], rough: 0.7, dirt: 0.4 } );
	kit.surface( 'crewsuit', { from: 'canvas', color: [ 96, 92, 72 ], dirt: 0.1 } ); kit.surface( 'helmet', { from: 'black', color: [ 84, 82, 70 ], rough: 0.55, dirt: 0.05 } );
	kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'signred', { from: 'white', color: [ 112, 30, 26 ] } ); kit.surface( 'letter', { from: 'white', color: [ 168, 168, 160 ] } );
	const at = fn => kit.on( 'hull', () => drawn( kit, fn ) );
	at( () => { fuselage( kit ); cabin( kit ); canopy( kit ); engines( kit ); deck( kit ); mast( kit ); part( kit, 'tail', () => tail( kit ) ); part( kit, 'tail', () => fin( kit ), GIVE.fin ); wings( kit ); underNose( kit ); markings( kit ); } );
	undercarriage( kit ); rotors( def, kit ); gun( kit );
	// what moves by itself comes off as it is, without a bone more
	kit.piece( 'tail_rotor', { bones: [ 'tail_hub', /^tail_blade_/ ] } ); kit.piece( 'gun', { frames: [ 'gun', 'gun_gun' ] } ); at( () => stumps( kit ) );
	at( () => {

		for ( const s of [ - 1, 1 ] ) { kit.hot( 'exhaust', [ s * 0.92, 2.68, 5.05 ], 0.3, 0.6, 0.45, ( [ x, y ] ) => Math.abs( x ) > 0.6 ? clamp( ( y - 2.395 ) / 0.15, 0, 1 ) : 0 ); kit.hot( 'engine', [ s * 0.5, 2.8, 4.0 ], 0.45, 0.9, 0.3, ( [ , y ] ) => y > 2.4 ? 1 : 0 ); }
		kit.hot( 'engine', [ 0, 3.3, 5.7 ], 0.4, 0.7, 0.4 ); kit.hot( 'exhaust', [ - 0.62, 2.97, 7.57 ], 0.12, 0.35, 0.15 );

	} );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => { const p = H( x, y0, s ); kit.shade( [ x, p[ 2 ] ], [ hw, hl ], p[ 1 ], y1 - Y0, piece ); }; flat( 0, 4.9, 0.8, 4.4, 0.6, 2.6 ); flat( - 2.1, 6.9, 1.2, 0.6, 1.3, 2.0, 'wing_l' ); flat( 2.1, 6.9, 1.2, 0.6, 1.3, 2.0, 'wing_r' ); flat( 0, 13, 0.35, 2.9, 1.4, 2.5, 'tail' );

}

/** Hatch cover in smooth paint. */
const door = ( kit, w, l, o ) => kit.cover( w, l, { mat: 'plain', ...o } );
/** Row of rivets between two points of a side: heads as flat pyramids of four triangles, there are almost two thousand of them. */
const rivets = ( kit, a, b, n, normal ) => { for ( let i = 0; i < n; i ++ ) kit.stand( mix( a, b, i / Math.max( 1, n - 1 ) ), normal, () => kit.stamp( 'rivet', () => kit.levels( 1, { mat: 'plain', lod: 0 }, () => { const q = [ [ 0, 1 ], [ 1, 0 ], [ 0, - 1 ], [ - 1, 0 ] ], top = kit.sink.v( [ 0, 0.0032, 0 ], UP, 1, 0 ), rim = q.map( ( [ x, z ] ) => kit.sink.v( [ x * 0.0072, 0, z * 0.0072 ], [ x, 0.7, z ], 0.2, 0.7 ) ); q.forEach( ( _, j ) => kit.sink.t( top, rim[ j ], rim[ ( j + 1 ) % 4 ] ) ); } ) ) ); };
/** Joint of two sheets. */
const joint = ( kit, pts, o ) => kit.tube( pts, 0.0035, { seg: 4, mat: 'seam', lod: 0, ...o } );
/** Overlap of two sheets round the side of the fuselage at s between two heights: two rows of rivets, the joint itself lies under the paint. */
const frameLine = ( kit, s, y0, y1, n = 10 ) => { const p = ( q, d ) => { const a = side( q, y0 + ( y1 - y0 ) * d ); return [ a[ 0 ] + 0.001, a[ 1 ], a[ 2 ] ]; }; for ( const q of [ - 0.025, 0.025 ] ) rivets( kit, p( s + q, 0.02 ), p( s + q, 0.98 ), n, OUT ); };
/** Flat sheet laid on the straight side of the fuselage between two stations and two heights, \`lift\` proud of it. */
const sheetOn = ( kit, s0, s1, y0, y1, lift, o ) => { const cuts = [ s0, ...ROWS.map( r => r[ 0 ] ).filter( s => s > s0 + 0.01 && s < s1 - 0.01 ), s1 ], P = ( s, y ) => { const p = side( s, y ); return [ p[ 0 ] + lift, y, s ]; }; kit.polys( cuts.slice( 1 ).map( ( b, i ) => ( { v: [ P( b, y0 ), P( cuts[ i ], y0 ), P( cuts[ i ], y1 ), P( b, y1 ) ] } ) ), { bevel: 0, cell: 0.4, lod: 2, ...o } ); };
/** Rounded rectangle, standing: [ x, z ] .. counter-clockwise seen from above. */
const pill = ( w, l, r, n = 4 ) => { const out = []; for ( const [ sx, sz, a0 ] of [ [ 1, - 1, 0 ], [ - 1, - 1, 1 ], [ - 1, 1, 2 ], [ 1, 1, 3 ] ] ) for ( let i = 0; i <= n; i ++ ) { const a = ( a0 + i / n ) * Math.PI / 2; out.push( [ sx * ( w / 2 - r ) + Math.cos( a ) * r, sz * ( l / 2 - r ) - Math.sin( a ) * r ] ); } return out; };
/** Flat face and rim of such an outline. */
const plaque = ( kit, w, l, r, y, mat, lod = 1, from = 0 ) => kit.polys( [ { v: pill( w, l, r, from ? 1 : 4 ).map( ( [ x, z ] ) => [ x, y, z ] ) } ], { mat, bevel: 0, cell: 0, from, lod } );
const hoop = ( kit, w, l, r, y, t, mat, lod = 1 ) => kit.tube( pill( w, l, r ).map( ( [ x, z ] ) => [ x, y, z ] ), t, { mat, seg: t > 0.005 ? 5 : 3, closed: true, lod } );
const bladeAntenna = ( kit, q, low, h = 0.2 ) => kit.prism( 'x', [ [ q, low + 0.03 ], [ q + 0.26, low + 0.03 ], [ q + 0.23, low - h ], [ q + 0.13, low - h ] ], - 0.012, 0.012, { mat: 'dark', bevel: 0.005, lod: 1 } );
/** Superellipsoid: half axes, middle, squareness. */
const egg = ( kit, c, [ a, b, l ], n, o ) => { const e = 2 / n, p = ( t, q ) => Math.sign( t ) * Math.abs( t ) ** q; kit.skin( ( u, v ) => { const f = u * TAU, g = ( 0.0015 + 0.997 * v ) * Math.PI, r = Math.sin( g ) ** e; return [ c[ 0 ] + a * p( Math.cos( f ), e ) * r, c[ 1 ] + b * p( Math.sin( f ), e ) * r, c[ 2 ] - l * p( Math.cos( g ), e ) ]; }, [ 18, 10 ], Math.max( a, b, l ) * 2, { wrapU: true, lod: 3, ...o } ); };

function fuselage( kit ) {

	// close by the openings of the cabin doors are holes in it, a finger narrower than the doors that cover them; cabin() draws the room behind
	{ const { s0, s1, y0, y1 } = DOOR, e = 0.012, hole = linesOf( [ [ s0 + e, y0 + e ], [ s1 - e, y0 + e ], [ s1 - e, y1 - e ], [ s0 + e, y1 - e ] ] ); through( kit, t => { if ( kit.level > 1 || t.some( q => Math.abs( q[ 0 ][ 0 ] ) < 0.5 ) ) return null; const out = []; let p = t; for ( const l of hole ) { const [ a, b ] = halves( p, l ); if ( b ) out.push( b ); if ( ! ( p = a ) ) return null; } return out; }, () => skin( kit, bay => bay < BOOM ) ); } { const p = NOSE[ 0 ].pts.map( q => [ ...q, 0 ] ); kit.polys( [ { v: [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 7 ], p[ 8 ], p[ 9 ] ], mat: 'plain' }, { v: p.slice( 2, 8 ), mat: 'belly' } ], { bevel: 0, lod: 3 } ); }
	kit.both( s => {

		// joints and rivets of the sheets
		for ( const [ q, y0, y1 ] of [ [ 0.62, 1.0, 1.38 ], [ 1.35, 0.9, 1.7 ], [ 1.95, 0.85, 1.78 ], [ 2.62, 0.85, 1.85 ], [ 3.2, 0.82, 2.24 ], [ 5.72, 0.78, 2.42 ], [ 6.4, 0.78, 2.42 ], [ 7.4, 0.85, 2.42 ], [ 8.1, 1.05, 2.4 ], [ 8.9, 1.2, 2.45 ], [ 9.55, 1.32, 2.4 ] ] ) frameLine( kit, q, y0, y1, Math.round( ( y1 - y0 ) * 12 ) );
		for ( const [ s0, s1, y ] of [ [ 0.7, 3.1, 1.2 ], [ 3.25, 3.72, 1.55 ], [ 5.2, 7.3, 1.32 ], [ 7.5, 9.5, 1.75 ], [ 3.3, 7.3, 2.38 ] ] ) { const a = side( s0, y ), b = side( s1, y ); rivets( kit, a, b, Math.round( ( s1 - s0 ) * 11 ), OUT ); }
		// lower side: recesses and louvres of the equipment bays, small hatches, foot steps
		for ( const [ q, y, w, l ] of [ [ 0.85, 1.06, 0.13, 0.12 ], [ 1.28, 1.02, 0.14, 0.11 ] ] ) flank( kit, q, y, () => { kit.with( { ao: 0.42 }, () => plaque( kit, w, l, 0.015, 0.002, 'belly' ) ); hoop( kit, w + 0.012, l + 0.012, 0.02, 0.002, 0.007, 'belly' ); } );
		for ( const q of s < 0 ? [ 2.24, 3.33 ] : [ 3.5 ] ) for ( let i = 0; i < 5; i ++ ) flank( kit, q + i * 0.045, 0.94, () => kit.box( [ - 0.011, - 0.01, - 0.075 ], [ 0.011, 0.002, 0.075 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ) );
		for ( const [ q, y, w, l ] of [ [ 2.95, 1.42, 0.36, 0.42 ], [ 2.3, 1.36, 0.42, 0.3 ], [ 6.85, 1.21, 0.5, 0.26 ], [ 8.35, 1.55, 0.5, 0.36 ], [ 8.4, 2.15, 0.44, 0.3 ] ] ) flank( kit, q, y, () => kit.panel( w, l ) );
		for ( const q of [ 4.1, 4.75, 5.2, 5.5 ] ) flank( kit, q, 0.7, () => kit.lathe( [ [ - 0.005, 0.062 ], [ 0.004, 0.06 ], [ 0.004, 0 ] ], { axis: 'y', mat: 'belly', face: 1, seg: 14, lod: 0 } ) );
		flank( kit, 9.17, 1.65, () => { door( kit, 0.16, 0.16, { bolts: 0.07 } ); } ); flank( kit, 8.55, 2.42, () => kit.lathe( [ [ - 0.03, 0.09 ], [ 0.02, 0.075 ], [ 0.055, 0.04 ], [ 0.06, 0 ] ], { axis: 'y', mat: 'plain', seg: 14, lod: 1 } ) );
		flank( kit, 7.9, 1.12, () => kit.handle( [ - 0.2, 0, 0 ], [ 0.2, 0, 0 ], [ 0, 0.04, 0 ], 0.011, { mat: 'belly' } ) );
		// three boxes of flares on the rear of the fuselage, 32 cartridges each
		for ( let j = 0; j < 3; j ++ ) flank( kit, 8.02 + j * 0.3, 1.44 + j * 0.03, () => { kit.box( [ - 0.125, - 0.01, - 0.115 ], [ 0.125, 0.07, 0.115 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 2 } ); kit.stamp( 'flare box', () => { for ( let a = 0; a < 8; a ++ ) for ( let b = 0; b < 4; b ++ ) kit.mark( [ [ - 0.116, - 0.019 ], [ - 0.094, - 0.019 ], [ - 0.094, 0.019 ], [ - 0.116, 0.019 ] ].map( ( [ x, z ] ) => [ x + a * 0.03, z - 0.075 + b * 0.05 ] ), { mat: 'dark', lift: 0.073, lod: 0 } ); kit.box( [ - 0.117, 0.06, - 0.1 ], [ 0.117, 0.0715, 0.1 ], { mat: 'tube', bevel: 0, cell: 0, lod: 1 } ); } ); } );
		// narrow foot step below the pane of the front bubble, black on top
		{ const p = q => side( q, 1.285 )[ 0 ] - 0.01, q = [ 0.2, 0.25, 0.44, 0.52 ], w = [ 0.02, 0.07, 0.08, 0.03 ], y = 1.285, top = q.map( ( z, i ) => [ [ p( z ), y, z ], [ p( z ) + w[ i ], y - 0.004, z ] ] ), low = q.map( ( z, i ) => [ p( z ), y - [ 0.012, 0.03, 0.055, 0.02 ][ i ], z ] ), f = []; for ( let i = 0; i < 3; i ++ ) f.push( { mat: 'dark', v: [ top[ i ][ 0 ], top[ i + 1 ][ 0 ], top[ i + 1 ][ 1 ], top[ i ][ 1 ] ] }, { v: [ low[ i ], top[ i ][ 1 ], top[ i + 1 ][ 1 ], low[ i + 1 ] ] } ); f.push( { v: [ low[ 0 ], top[ 0 ][ 0 ], top[ 0 ][ 1 ] ] }, { v: [ low[ 3 ], top[ 3 ][ 1 ], top[ 3 ][ 0 ] ] } ); kit.polys( f, { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ); }

	} );
	// belly: flat dome of the Doppler radar behind the wheels, blade antennas, light, landing lamp behind the gun
	kit.at( [ 0, 0, 8.02 ], () => kit.lathe( [ [ 0.68, 0.27 ], [ 0.56, 0.26 ], [ 0.49, 0.2 ], [ 0.465, 0.1 ], [ 0.46, 0 ] ], { axis: 'y', mat: 'belly', crease: 60, lod: 2 } ) );
	bladeAntenna( kit, 3.35, 0.53, 0.13 ); bladeAntenna( kit, 5.6, 0.47, 0.16 ); kit.at( [ 0, 0.47, 4.7 ], () => kit.lathe( [ [ 0.01, 0.05 ], [ - 0.03, 0.04 ], [ - 0.045, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );
	kit.at( [ - 0.02, 0.56, 1.72 ], { pitch: 0.12 }, () => kit.lamp( 0.085, { depth: 0.07, mat: 'belly' } ) );
	kit.tube( [ [ - 0.44, side( 9.2, 1.3 )[ 1 ], 9.3 ], [ - 0.4, 1.12, 9.35 ] ], 0.008, { mat: 'dark', seg: 5, lod: 0 } );
	// lamp in a streamlined tube on the left of the nose
	kit.at( [ - 0.745, 0.87, 1.86 ], () => { kit.lathe( [ [ - 0.13, 0.086 ], [ - 0.1, 0.09 ], [ 0.02, 0.09 ], [ 0.16, 0.05 ], [ 0.25, 0 ] ], { mat: 'belly', crease: 50, seg: 18, lod: 2 } ); kit.lathe( [ [ - 0.13, 0.086 ], [ - 0.128, 0.07 ], [ - 0.11, 0.066 ] ], { mat: 'alu', inside: true, seg: 16, lod: 1 } ); kit.lathe( [ [ - 0.112, 0.07 ], [ - 0.122, 0 ] ], { mat: 'lamp', seg: 16, lod: 2 } ); } );
	// air data boom from the frame of the front bubble, its vanes at the tip, the small fin of an aerial beside it
	kit.block( [ 0.3, 1.8, 0.5 ], [ 0.07, 0.07, 0.12 ], { mat: 'plain', bevel: 0.015, cell: 0, lod: 1 } ); kit.at( [ 0.295, 1.806, 0.4 ], () => kit.lathe( [ [ 0.06, 0.03 ], [ 0.05, 0.046 ], [ - 0.02, 0.046 ], [ - 0.03, 0.03 ] ], { mat: 'plain', seg: 12, lod: 1 } ) );
	kit.tube( [ [ 0.3, 1.802, 0.52 ], [ 0.29, 1.815, 0.1 ], [ 0.27, 1.85, - 1.08 ] ], t => 0.034 - 0.018 * t, { mat: 'plain', seg: 10, lod: 2 } ); kit.tube( [ [ 0.27, 1.85, - 1.08 ], [ 0.27, 1.853, - 1.2 ] ], 0.007, { mat: 'steel', seg: 6, lod: 1 } );
	for ( const [ x, y ] of [ [ 0, 1 ], [ 1, 0 ] ] ) kit.box( [ 0.27 - 0.004 - y * 0, 1.849 - 0.004, - 1.04 ], [ 0.27 + 0.004 + x * 0.07, 1.849 + 0.004 + y * 0.07, - 0.94 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } );
	{ const p = FRONT.at( 0.52, 1.08 ), q = FRONT.at( 0.74, 1.08 ), a = [ p[ 0 ], q[ 0 ] ]; kit.polys( [ - 1, 1 ].map( d => { const v = [ [ a[ 0 ] + d * 0.006, p[ 1 ] - 0.01, 0.52 ], [ a[ 1 ] + d * 0.006, q[ 1 ] - 0.01, 0.74 ], [ a[ 1 ] + d * 0.003, q[ 1 ] + 0.15, 0.69 ] ]; return { v: d > 0 ? v.reverse() : v }; } ), { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ); }

}

/** Windows and doors of the troop cabin. */
const PORTS = [ 4.13, 4.72, 5.42, 6.02 ], PORT_Y = 1.67, DOOR = { s0: 3.78, s1: 5.1, y0: 0.985, y1: 2.17, split: 1.48 };
/** Point on the side of the fuselage, h proud of it. */
const onSide = ( [ s, y ], h ) => { const p = side( s, y ); return [ p[ 0 ] + h, y, s ]; };
/** Sheets of a door at one level, all looking outwards. The joint round it lies on its own rim: seamOf( rim, [ s0, s1, y0, y1 ] ). */
const doorSheet = ( kit, l, list ) => kit.polys( list.map( ( { v, mat = 'paint', back } ) => { const out = v.reduce( ( t, p, i ) => t + cross( sub( p, v[ 0 ] ), sub( v[ ( i + 1 ) % v.length ], v[ 0 ] ) )[ 0 ], 0 ) > 0; return { v: out === ! back ? v : v.slice().reverse(), mat }; } ), { bevel: 0, cell: 0, smooth: 45, from: l, lod: l } );
const seamOf = ( rim, [ s0, s1, y0, y1 ] ) => { const out = [], off = ( [ s, y ] ) => [ s === s0 ? s - 0.006 : s === s1 ? s + 0.006 : s, y === y0 ? y - 0.006 : y === y1 ? y + 0.006 : y ]; rim.forEach( ( p, i ) => { const q = rim[ ( i + 1 ) % rim.length ]; if ( p[ 0 ] === q[ 0 ] && ( p[ 0 ] === s0 || p[ 0 ] === s1 ) || p[ 1 ] === q[ 1 ] && ( p[ 1 ] === y0 || p[ 1 ] === y1 ) ) out.push( { v: [ onSide( p, 0.003 ), onSide( q, 0.003 ), onSide( off( q ), 0.003 ), onSide( off( p ), 0.003 ) ], mat: 'seam' } ); } ); return out; };
/** Upper half of the door: its sheet, the frames and panes of its two windows and the joints are one net with common corners, so they bend as one. */
const hatchNet = ( kit, l ) => {

	const { s0, s1, y1, split } = DOOR, low = split + 0.004, n = l ? 2 : 4, out = [], M = 4.4;
	for ( const [ a, b, m ] of [ [ s0, M, PORTS[ 0 ] ], [ M, s1, PORTS[ 1 ] ] ] ) {

		const ring = ( w, h, r, least ) => pill( w, h, r, n ).map( ( [ x, z ] ) => [ m - x, Math.max( low + least, PORT_Y - z ) ] ), strip = ( A, h, B, k, mat ) => A.forEach( ( p, i ) => { const j = ( i + 1 ) % A.length; out.push( { v: [ onSide( p, h ), onSide( A[ j ], h ), onSide( B[ j ], k ), onSide( B[ i ], k ) ], mat } ); } );
		const pane = ring( 0.27, 0.32, 0.045, 0 ), foot = ring( 0.31, 0.356, 0.062, 0.006 ); out.push( { v: pane.map( p => onSide( p, 0.004 ) ), mat: 'farpane' } ); let last = foot;
		if ( l ) strip( pane, 0.004, foot, 0.0025, 'plain' ); else { const top = ring( 0.289, 0.339, 0.052, 0 ), g = ring( 0.346, 0.396, 0.06, 0.004 ); last = ring( 0.353, 0.403, 0.063, 0.002 ); strip( pane, 0.004, top, 0.015, 'plain' ); strip( top, 0.015, foot, 0.0025, 'plain' ); strip( foot, 0.0025, g, 0.0025 ); strip( g, 0.0025, last, 0.0025, 'seam' ); }
		// the points of its corners go to the rim: up to the middle one along one edge, then along the other
		const rim = last.map( ( p, i ) => { const c = Math.floor( i / ( n + 1 ) ), u = c % 2 ? 1 - i % ( n + 1 ) / n : i % ( n + 1 ) / n, S = c === 0 || c === 3 ? a : b, Y = c < 2 ? y1 : low, e = c * ( n + 1 ), [ e0, e1 ] = c % 2 ? [ last[ e + n ], last[ e ] ] : [ last[ e ], last[ e + n ] ]; return [ u <= 0.5 ? S : S + ( e1[ 0 ] - S ) * ( u * 2 - 1 ), u >= 0.5 ? Y : Y + ( e0[ 1 ] - Y ) * ( 1 - u * 2 ) ]; } );
		strip( last, 0.0025, rim, 0.0025 ); out.push( { v: rim.map( p => onSide( p, - 0.012 ) ), mat: 'cockpit', back: true } ); if ( ! l ) out.push( ...seamOf( rim, [ s0, s1, low, y1 ] ) );

	}
	doorSheet( kit, l, out );

};
/** Lower half: a net too, its lines run round the handle. */
const stepNet = ( kit, l ) => {

	const { s0, s1, y0, split } = DOOR, top = split - 0.004, S = l ? [ s0, 4.4, s1 ] : [ s0, 4.02, 4.2, 4.42, 4.58, 4.76, 4.93, s1 ], Y = l ? [ y0, 1.24, top ] : [ y0, 1.05, 1.19, 1.335, 1.385, top ], out = [], rim = [ ...S.map( s => [ s, y0 ] ), ...Y.slice( 1 ).map( y => [ s1, y ] ), ...S.slice( 0, - 1 ).reverse().map( s => [ s, top ] ), ...Y.slice( 1, - 1 ).reverse().map( y => [ s0, y ] ) ];
	for ( let i = 1; i < S.length; i ++ ) for ( let j = 1; j < Y.length; j ++ ) out.push( { v: [ [ S[ i - 1 ], Y[ j - 1 ] ], [ S[ i ], Y[ j - 1 ] ], [ S[ i ], Y[ j ] ], [ S[ i - 1 ], Y[ j ] ] ].map( p => onSide( p, 0.0025 ) ) } );
	out.push( { v: rim.map( p => onSide( p, - 0.012 ) ), mat: 'cockpit', back: true } ); if ( ! l ) out.push( ...seamOf( rim, [ s0, s1, y0, top ] ) ); doorSheet( kit, l, out );

};
/** The room behind an open or broken door: from the skin to the bench in the middle, on which the men sit back to back. */
const room = kit => {

	const { s0, s1, y0, y1 } = DOOR, a = s0 - 0.08, b = s1 + 0.1, l = 0.95, h = 2.24, x = 0.1, X = 0.862, box = [ [ [ x, l, b ], [ x, l, a ], [ x, h, a ], [ x, h, b ] ], [ [ x, l, a ], [ X, l, a ], [ X, h, a ], [ x, h, a ] ], [ [ X, l, b ], [ x, l, b ], [ x, h, b ], [ X, h, b ] ] ];
	kit.polys( [ ...box.map( v => ( { v, mat: 'cockpit' } ) ), { v: [ [ x, h, a ], [ X, h, a ], [ X, h, b ], [ x, h, b ] ], mat: 'cockpit' }, { v: [ [ x, l, b ], [ X, l, b ], [ X, l, a ], [ x, l, a ] ], mat: 'dark' } ], { bevel: 0, cell: 0.7, lod: 1 } );
	const e = 0.013, P = [ [ s0 + e, y0 + e ], [ s1 - e, y0 + e ], [ s1 - e, y1 - e ], [ s0 + e, y1 - e ] ]; kit.polys( P.map( ( p, i ) => { const q = P[ ( i + 1 ) % 4 ]; return { v: [ onSide( p, 0 ), onSide( q, 0 ), onSide( q, - 0.05 ), onSide( p, - 0.05 ) ] }; } ), { mat: 'primer', bevel: 0, cell: 0, lod: 1 } );
	kit.box( [ 0.3, 1.36, 3.86 ], [ 0.64, 1.4, 5.04 ], { mat: 'canvas', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ 0.2, 1.48, 3.86 ], [ 0.23, 1.86, 5.04 ], { mat: 'canvas', bevel: 0, cell: 0, lod: 1 } ); for ( const s of [ 3.9, 4.45, 5.0 ] ) kit.box( [ 0.6, l, s - 0.012 ], [ 0.625, 1.36, s + 0.012 ], { mat: 'alu', bevel: 0, cell: 0, lod: 1, open: [] } );

};
function cabin( kit ) {

	const port = () => kit.stamp( 'cabin window', () => { plaque( kit, 0.27, 0.32, 0.045, 0.004, 'farpane', 0 ); plaque( kit, 0.27, 0.32, 0.03, 0.005, 'farpane', 2, 1 ); hoop( kit, 0.285, 0.335, 0.05, 0.004, 0.011, 'plain', 0 ); plaque( kit, 0.305, 0.355, 0.04, 0.003, 'plain', 1, 1 ); hoop( kit, 0.35, 0.4, 0.06, 0.001, 0.0035, 'seam', 0 ); } );
	kit.both( side0 => {

		const k = side0 > 0 ? 'r' : 'l', { s0, s1, y0, y1, split } = DOOR;
		for ( const s of PORTS.slice( 2 ) ) flank( kit, s, PORT_Y, port );
		const near = give => p => kit.level > 1 ? 0 : give( p );          // far away there is no hole behind the doors: only what has come loose moves there
		room( kit );
		part( kit, 'hatch_' + k, () => { hatchNet( kit, 0 ); hatchNet( kit, 1 ); sheetOn( kit, s0, s1, split + 0.004, y1, 0.0025, { from: 2 } ); for ( const s of PORTS.slice( 0, 2 ) ) kit.at( [ 0.0025, 0, 0 ], () => flank( kit, s, PORT_Y, () => plaque( kit, 0.27, 0.32, 0.03, 0.005, 'farpane', 2, 2 ) ) ); for ( const s of [ 3.95, 4.9 ] ) flank( kit, s, 1.55, () => kit.block( [ 0, 0.012, 0 ], [ 0.05, 0.02, 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 0 } ) ); }, near( GIVE.hatch ) );
		part( kit, 'step_' + k, () => { stepNet( kit, 0 ); stepNet( kit, 1 ); sheetOn( kit, s0, s1, y0, split - 0.004, 0.0025, { from: 2 } ); flank( kit, 4.5, 1.36, () => { plaque( kit, 0.16, 0.05, 0.02, 0.003, 'dark' ); kit.rod( [ - 0.06, 0.018, 0 ], [ 0.05, 0.018, 0 ], 0.009, { mat: 'plain', seg: 8, lod: 1 } ); } ); for ( const s of [ 4.0, 4.95 ] ) flank( kit, s, 1.02, () => kit.block( [ 0, 0.012, 0 ], [ 0.09, 0.02, 0.035 ], { mat: 'plain', bevel: 0.005, cell: 0, lod: 1 } ) ); }, near( GIVE.step ) );
		// hinges and catches the upper half hangs on
		for ( const [ s, l ] of [ [ 3.86, 0.07 ], [ 4.72, 0.1 ], [ 5.05, 0.18 ], [ 5.4, 0.1 ] ] ) flank( kit, s, 2.235, () => { kit.prism( 'x', [ [ - l / 2, - 0.01 ], [ - l / 2, 0.025 ], [ - l * 0.2, 0.05 ], [ l * 0.2, 0.05 ], [ l / 2, 0.025 ], [ l / 2, - 0.01 ] ], - 0.028, 0.028, { mat: 'plain', bevel: 0.006, cell: 0, lod: 1 } ); for ( const z of [ - l * 0.3, l * 0.3 ] ) kit.rod( [ 0.02, 0.03, z ], [ 0.1, 0.022, z ], 0.012, { mat: 'plain', seg: 7, lod: 0 } ); kit.rod( [ - 0.045, 0.05, 0 ], [ 0.045, 0.05, 0 ], 0.013, { mat: 'dark', seg: 6, lod: 0 } ); } );
		// step below the door
		flank( kit, 4.45, 0.9, () => kit.box( [ - 0.14, - 0.01, - 0.01 ], [ 0.14, 0.05, 0.01 ], { mat: 'belly', bevel: 0.004, cell: 0, lod: 1 } ) );

	} );

}

/** Tub, crew and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/mi24v.js draws the inside. */
const pit = ( kit, fn ) => kit.breakable( 'pit', 0, fn );
/** A door of the cockpit: its frame is the piece, its glass lies on a bone of the same piece whose name begins with "pit", so that it folds away like the rest while the player sits in here and still flies off with the door. */
const doorIn = ( kit, id, fn ) => { const name = 'pit_' + id; if ( ! kit.boneId.has( name ) ) { kit.bone( name, { kind: 'part' } ); kit.piece( id, { bones: [ name ] } ); } part( kit, id, () => fn( ( kit, draw ) => { const old = kit.st.bone; kit.st.bone = kit.boneId.get( name ); draw(); kit.st.bone = old; } ) ); };

/** Closed line on a bubble: corners [ s, angle, radius ], points about 9 cm apart, counter-clockwise seen from outside; a corner without a radius is one point of a bent edge. */
export const loopOn = ( B, corners ) => {

	const n = corners.length, P = corners.map( ( [ s, a ] ) => [ s, a * K, 0 ] ), R = corners.map( c => c[ 2 ] ?? 0 ), out = [];
	P.forEach( ( p, i ) => {

		const q = P[ ( i + 1 ) % n ], a = sub( P[ ( i + n - 1 ) % n ], p ), b = sub( q, p ), cap = ( r, l ) => Math.min( r, l * 0.45 ), k = cap( R[ i ], Math.min( len( a ), len( b ) ) ), g = mad( p, unit( b ), k ), h = mad( q, unit( b ), - cap( R[ ( i + 1 ) % n ], len( b ) ) ), m = Math.round( len( sub( h, g ) ) / 0.09 );
		if ( k ) { const f = mad( p, unit( a ), k ); for ( let j = 0; j <= 3; j ++ ) out.push( mix( mix( f, p, j / 3 ), mix( p, g, j / 3 ), j / 3 ) ); } else out.push( p );
		for ( let j = 1; j < m; j ++ ) out.push( mix( g, h, j / m ) );

	} );
	let area = 0; out.forEach( ( p, i ) => { const q = out[ ( i + 1 ) % out.length ]; area += p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; } );
	const L = ( area > 0 ? out.reverse() : out ).map( p => [ p[ 0 ], p[ 1 ] / K ] ), mid = mul( L.reduce( ( a, p ) => [ a[ 0 ] + p[ 0 ], a[ 1 ] + p[ 1 ], 0 ], [ 0, 0, 0 ] ), 1 / L.length );
	return { B, L, mid, at: u => { const t = u * L.length, i = Math.floor( t ) % L.length, q = L[ ( i + 1 ) % L.length ], f = t - Math.floor( t ); return [ L[ i ][ 0 ] + ( q[ 0 ] - L[ i ][ 0 ] ) * f, L[ i ][ 1 ] + ( q[ 1 ] - L[ i ][ 1 ] ) * f ]; } };

};
/** Curved pane inside such a line. */
const glassIn = ( kit, { B, L, mid, at }, { lift = 0, mat = 'pane', cells = 4, ...o } = {} ) => kit.skin( ( u, v ) => { const p = at( u ), k = 1 - v * 0.996, s = mid[ 0 ] + ( p[ 0 ] - mid[ 0 ] ) * k, a = mid[ 1 ] + ( p[ 1 ] - mid[ 1 ] ) * k; return lift ? mad( B.at( s, a ), B.normal( s, a ), lift ) : B.at( s, a ); }, [ L.length, cells ], 1, { wrapU: true, mat, lod: 2, ...o } );
/** Frame round it: a flat strip \`width\` metres wide outside of the line, \`lift\` proud of the bubble, with its two edges and a row of rivets; black on its inside. */
const frameRound = ( kit, { B, L, at }, width, { lift = 0.006, mat = 'plain', studs = 0.085 } = {} ) => {

	const edge = ( u, w, h ) => { const e = 0.3 / L.length, p = B.at( ...at( u ) ), n = B.normal( ...at( u ) ), t = sub( B.at( ...at( ( u + e ) % 1 ) ), B.at( ...at( ( u - e + 1 ) % 1 ) ) ), o = unit( cross( t, n ) ); return mad( mad( p, o, w ), n, h ); }, ring = ( a, b, mat, lod ) => fine( kit, ( u, v ) => edge( u, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * v, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * v ), [ L.length, 1 ], 1, { wrapU: true, mat, lod } );
	ring( [ width, lift ], [ 0, lift ], mat, 1 ); ring( [ width + 0.002, - 0.004 ], [ width, lift ], mat, 0 ); ring( [ 0, lift ], [ 0.001, - 0.01 ], mat, 0 ); ring( [ 0, - 0.011 ], [ Math.min( width, 0.014 ), - 0.011 ], 'black', 1 );                // narrow: a wide one would run under the foot of the bubble into the room
	if ( studs ) { const p = L.map( ( _, i ) => edge( i / L.length, width / 2, lift ) ), q = [ ...p, p[ 0 ] ]; let left = 0; for ( let i = 0; i < p.length; i ++ ) { const l = len( sub( q[ i + 1 ], q[ i ] ) ); for ( ; left < l; left += studs ) { const t = left / l, c = mix( q[ i ], q[ i + 1 ], t ); rivets( kit, c, c, 1, B.normal( ...at( ( i + t ) / L.length ) ) ); } left -= l; } }

};
/** Seen from the middle of the line: how far the point [ s, angle ] is from it, below 1 when it lies inside; and the point of the line in that direction. */
const reachOf = ( { L, mid }, s, a ) => { const dx = s - mid[ 0 ], dy = ( a - mid[ 1 ] ) * K; let far = Infinity; for ( let i = 0, j = L.length - 1; i < L.length; j = i ++ ) { const x0 = L[ j ][ 0 ] - mid[ 0 ], y0 = ( L[ j ][ 1 ] - mid[ 1 ] ) * K, ex = L[ i ][ 0 ] - mid[ 0 ] - x0, ey = ( L[ i ][ 1 ] - mid[ 1 ] ) * K - y0, d = dx * ey - dy * ex; if ( Math.abs( d ) < 1e-12 ) continue; const k = ( x0 * ey - y0 * ex ) / d, q = ( x0 * dy - y0 * dx ) / d; if ( k > 0 && q >= 0 && q <= 1 ) far = Math.min( far, k ); } return { in: far > 1, at: [ mid[ 0 ] + dx * far, mid[ 1 ] + dy * far / K ] }; };
/** The painted part of a bubble: its skin with the panes cut out, painted outside, \`inside\` dark within. Corners of the net that lie in a pane move to its edge, cells that lie in it are left out. */
export const shellOf = ( kit, B, holes, [ nu, nv ], layers = [ [ 0, 'plain', false ], [ - 0.012, 'cockpit', true ] ] ) => {

	const old = kit.sink;
	// kit.skin() asks for all points first and gives them to the sink in the same order: their place on the sheet is kept in a queue
	const draw = ( lift, mat, turned ) => {

		const place = [], f = ( u, v ) => { const a = Math.PI * ( turned ? 1 - u : u ), s = B.rim( a ) + ( B.to - B.rim( a ) ) * v; let q = [ s, a ], cut = false; for ( const h of holes ) { const g = reachOf( h, s, a ); if ( g.in ) { q = Number.isFinite( g.at[ 0 ] ) ? g.at : q; cut = true; break; } } place.push( { q, cut } ); return lift ? mad( B.at( ...q ), B.normal( ...q ), lift ) : B.at( ...q ); };
		kit.sink = { v: ( p, n, wear, grime ) => { const g = place.shift(); return { ...g, i: - 1, make: () => old.v( p, mul( B.normal( ...g.q ), turned ? - 1 : 1 ), wear, grime ) }; }, t: ( ...t ) => { if ( t.every( p => p.cut ) ) return; const m = [ 0, 1 ].map( i => ( t[ 0 ].q[ i ] + t[ 1 ].q[ i ] + t[ 2 ].q[ i ] ) / 3 ), [ a, b, c ] = t.map( p => p.q ), area = Math.abs( ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( c[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ) ); if ( area < 2e-6 || t.some( p => p.cut ) && holes.some( h => reachOf( h, ...m ).in ) ) return; old.t( ...t.map( p => p.i < 0 ? p.i = p.make() : p.i ) ); } };
		kit.skin( f, [ nu, nv ], 1, { mat, lod: turned ? 0 : 1 } ); kit.sink = old;

	};
	for ( const l of layers ) if ( B === REAR && layers.length > 1 && l[ 2 ] ) pit( kit, () => draw( ...l ) ); else draw( ...l );                // the cockpit has a lining of its own
	if ( layers.length < 2 ) return;
	// far away: one closed bubble, its fields dark where glass is
	for ( const [ lod, n, m ] of [ [ 2, 13, 7 ], [ 3, 6, 4 ] ] ) {

		const on = ( i, j ) => { const a = Math.PI * i / n, s = B.rim( a ); return [ s + ( B.to - s ) * j / m, a ]; }, f = { pane: [], plain: [] };
		for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) { const c = on( i + 0.5, j + 0.5 ), v = [ [ i, j ], [ i + 1, j ], [ i + 1, j + 1 ], [ i, j + 1 ] ].map( q => B.at( ...on( ...q ) ) ); f[ holes.some( h => reachOf( h, ...c ).in ) ? 'pane' : 'plain' ].push( { v: v.slice( 0, 3 ) }, { v: [ v[ 0 ], v[ 2 ], v[ 3 ] ] } ); }
		for ( const mat in f ) kit.with( { burns: mat === 'pane' }, () => kit.polys( f[ mat ], { mat, bevel: 0, cell: 0, smooth: 50, from: lod, lod } ) );

	}

};
/** Flat windscreen: the pane, an oval in a broad painted ring, on the plane the bubble is cut off at. */
export const ovalOf = ( B, [ w, h, off ] ) => { const c = mad( B.mid, B.slope, off ), at = ( t, k = 1 ) => { const e = Math.sin( t ) < 0 ? 0.48 : 0.82, p = q => Math.sign( q ) * Math.abs( q ) ** e; return add( mad( c, OUT, w * k * p( Math.cos( t ) ) ), mul( B.slope, h * k * p( Math.sin( t ) ) ) ); }; return { c, at }; };
const screenOf = ( kit, B, size, base ) => {

	const X = OUT, Y = B.slope, N = B.up, n = 40, { c, at: oval } = ovalOf( B, size );
	// outline of the cut, as distances from the middle of the pane by direction
	const line = []; for ( let i = 0; i <= 90; i ++ ) { const a = i / 90 * Math.PI, s = B.rim( a ); if ( s > base || i === 0 || i === 90 ) line.push( B.at( s, a ) ); } const flat = line.map( p => { const d = sub( p, c ); return [ dot( d, X ), dot( d, Y ) ]; } ); flat.unshift( [ flat[ 0 ][ 0 ], flat[ 0 ][ 1 ] ] );
	const reach = t => { const dx = Math.cos( t ), dy = Math.sin( t ); let far = 1; for ( let i = 0; i < flat.length; i ++ ) { const a = flat[ i ], b = flat[ ( i + 1 ) % flat.length ], ex = b[ 0 ] - a[ 0 ], ey = b[ 1 ] - a[ 1 ], d = dx * ey - dy * ex; if ( Math.abs( d ) < 1e-9 ) continue; const k = ( a[ 0 ] * ey - a[ 1 ] * ex ) / d, q = ( a[ 0 ] * dy - a[ 1 ] * dx ) / d; if ( k > 0 && q >= - 1e-6 && q <= 1 + 1e-6 ) far = Math.min( far, k ); } return add( mad( c, X, dx * far ), mul( Y, dy * far ) ); };
	const T = i => i / n * TAU, ring = ( f, g, lift, mat, o, k = 1 ) => kit.polys( Array.from( { length: n / k }, ( _, i ) => { const v = [ f( T( i * k ) ), f( T( i * k + k ) ), g( T( i * k + k ) ), g( T( i * k ) ) ].map( p => mad( p, N, lift ) ); return { v: lift > 0 ? v.reverse() : v }; } ), { mat, bevel: 0, cell: 0, smooth: 30, lod: 2, ...o } );
	const outer = t => reach( Math.atan2( dot( sub( oval( t ), c ), Y ), dot( sub( oval( t ), c ), X ) ) );
	ring( outer, t => oval( t ), 0.004, 'plain', { lod: 1 } ); ring( outer, t => oval( t ), 0.004, 'plain', { from: 2 }, 2.5 ); ring( outer, t => oval( t ), - 0.012, 'black', { lod: 1 } ); kit.tube( Array.from( { length: n }, ( _, i ) => mad( oval( T( i ), 1.03 ), N, 0.003 ) ), 0.007, { mat: 'plain', seg: 5, closed: true, lod: 0 } );
	kit.tube( Array.from( { length: n }, ( _, i ) => mad( outer( T( i ) ), N, - 0.004 ) ), 0.009, { mat: 'plain', seg: 5, closed: true, lod: 1 } );
	fine( kit, ( u, v ) => { const a = Math.PI * ( 0.03 + 0.94 * u ), s = B.rim( a ) + 0.032 * v; return mad( B.at( s, a ), B.normal( s, a ), 0.006 ); }, [ 26, 1 ], 1, { mat: 'plain' } );
	pit( kit, () => kit.with( { mat: 'pane', burns: true }, () => kit.polys( [ { v: Array.from( { length: n }, ( _, i ) => oval( T( n - i ) ) ) } ], { bevel: 0, cell: 0, lod: 2 } ) ) ); kit.with( { mat: 'pane', burns: true }, () => kit.polys( [ { v: Array.from( { length: 10 }, ( _, i ) => outer( T( n - i * 4 ) ) ) } ], { bevel: 0, cell: 0, from: 3 } ) );
	for ( let i = 0; i < 20; i ++ ) { const t = ( i + 0.5 ) / 20 * TAU; const p = mad( mix( oval( t ), outer( t ), 0.5 ), N, 0.004 ); rivets( kit, p, p, 1, N ); }
	return { oval, N, X, Y, c };

};
/** Panes: corners [ s, angle, radius ]. The front man has a big hatch over his head and left side, a triangle in front of it and one long pane on the right; the pilot one long pane over his left side and head, on the right a cut-off triangle and his door. */
const LFT = ( B, s, y, r ) => [ s, Math.PI - B.deg( s, y ), r ], RGT = ( B, s, y, r ) => [ s, B.deg( s, y ), r ], ahead = ( B, d, ...a ) => a.map( q => [ B.rim( q ) + d, q ] );
/** Half width and half height of the flat windscreens, and how far their middle is off that of the cut. */
export const SCREENS = { front: [ 0.262, 0.272, - 0.012 ], rear: [ 0.262, 0.262, 0.015 ] };
/** Parked wiper on the pane, from its middle to the right and up: arms [ x, y of the pivot, y at the blade ], blade. */
export const WIPER = { arms: [ [ 0.0, - 0.285, - 0.05 ], [ 0.035, - 0.285, 0.0 ] ], x: 0.212, low: - 0.195, high: 0.155 };
export const PANES = {
	hatch: loopOn( FRONT, [ [ 0.475, 1.19, 0.03 ], [ 0.47, 1.57 ], [ 0.482, 1.9 ], LFT( FRONT, 0.52, 1.775 ), LFT( FRONT, 0.573, 1.69 ), LFT( FRONT, 0.673, 1.532, 0.03 ), LFT( FRONT, 0.78, 1.556 ), LFT( FRONT, 0.84, 1.633 ), LFT( FRONT, 1.215, 1.742, 0.06 ), LFT( FRONT, 1.25, 1.86 ), [ 1.236, 2.1 ], [ 1.23, 1.19, 0.05 ] ] ),
	quarter: loopOn( FRONT, [ ...ahead( FRONT, 0.024, 2.36, 2.62, 2.86 ), LFT( FRONT, 0.222, 1.342, 0.02 ), LFT( FRONT, 0.592, 1.43, 0.03 ), LFT( FRONT, 0.5, 1.615 ), LFT( FRONT, 0.408, 1.795, 0.02 ) ] ),
	right: loopOn( FRONT, [ RGT( FRONT, 0.226, 1.342, 0.02 ), ...ahead( FRONT, 0.024, 0.3, 0.55, 0.8 ), [ 0.475, 0.97 ], [ 0.9, 0.93 ], [ 1.31, 0.9, 0.04 ], RGT( FRONT, 1.312, 1.752, 0.04 ), RGT( FRONT, 0.8, 1.495 ) ] ),
	left: loopOn( REAR, [ ...ahead( REAR, 0.022, 1.1, 1.57, 1.9, 2.2, 2.5 ), LFT( REAR, 1.512, 2.05, 0.02 ), LFT( REAR, 1.61, 1.862, 0.02 ), LFT( REAR, 2.2, 1.977 ), LFT( REAR, 2.8, 2.142, 0.05 ), LFT( REAR, 2.755, 2.28 ), LFT( REAR, 2.69, 2.352 ), LFT( REAR, 2.58, 2.45 ), [ 2.48, 2.0 ], [ 2.44, 1.57 ], [ 2.42, 1.1, 0.04 ] ] ),
	corner: loopOn( REAR, [ RGT( REAR, 1.606, 1.862, 0.02 ), RGT( REAR, 1.51, 2.05, 0.02 ), ...ahead( REAR, 0.022, 0.62, 0.8 ), RGT( REAR, 1.885, 2.5, 0.02 ), RGT( REAR, 2.0, 2.492, 0.03 ), RGT( REAR, 1.952, 1.925, 0.03 ) ] ),
	door: loopOn( REAR, [ RGT( REAR, 2.06, 1.95, 0.04 ), RGT( REAR, 2.14, 2.445, 0.06 ), RGT( REAR, 2.33, 2.42 ), RGT( REAR, 2.5, 2.345 ), RGT( REAR, 2.65, 2.18, 0.07 ), RGT( REAR, 2.645, 2.1, 0.04 ) ] )
};

function canopy( kit ) {

	// inside: floors, side walls, panels, seats and the crew
	pit( kit, () => kit.with( { mat: 'cockpit' }, () => {

		const walls = []; for ( let i = 0; i < 5; i ++ ) for ( const s of [ - 1, 1 ] ) { const [ z0, x0, y0 ] = SILL[ i ], [ z1, x1, y1 ] = SILL[ i + 1 ], in0 = Math.min( x0, side( z0, y0 - 0.5 )[ 0 ] - 0.03 ), in1 = Math.min( x1, side( z1, y1 - 0.5 )[ 0 ] - 0.03 ), v = [ [ s * x0, y0, z0 ], [ s * in0, y0 - 0.5, z0 ], [ s * in1, y1 - 0.5, z1 ], [ s * x1, y1, z1 ] ]; walls.push( { v: s > 0 ? v : v.reverse() } ); } kit.polys( walls, { bevel: 0, cell: 0.3, lod: 1 } );
		kit.prism( 'y', [ [ - 0.24, 0.3 ], [ 0.24, 0.3 ], [ 0.42, 0.82 ], [ 0.46, 1.42 ], [ - 0.46, 1.42 ], [ - 0.42, 0.82 ] ], 0.94, 1.0, { bevel: 0, lod: 1 } ); kit.box( [ - 0.5, 1.36, 1.38 ], [ 0.5, 1.42, 2.7 ], { bevel: 0, lod: 1 } ); { const top = Array.from( { length: 13 }, ( _, i ) => FRONT.at( 1.33, Math.PI * i / 12 ) ).map( ( [ x, y ] ) => [ x * 0.93, y - 0.045 ] ); kit.polys( [ - 1, 1 ].map( d => { const v = [ [ 0.46, 1.0 ], ...top, [ - 0.46, 1.0 ] ].map( ( [ x, y ] ) => [ x, y, 1.365 + d * 0.015 ] ); return { v: d > 0 ? v : v.reverse() }; } ), { bevel: 0, lod: 1 } ); }
		kit.polys( [ { v: [ [ - 0.52, 1.4, 2.62 ], [ 0.52, 1.4, 2.62 ], ...Array.from( { length: 11 }, ( _, i ) => REAR.at( 2.62, Math.PI * i / 10 ) ).map( ( [ x, y, z ] ) => [ x * 0.96, y - 0.012, z ] ) ].reverse() } ], { bevel: 0, lod: 1 } );
		// front: panel and the eyepiece of the missile sight on the right; rear: panel under a black shield with the box of the gunsight
		kit.prism( 'x', [ [ 0.34, 1.1 ], [ 0.34, 1.42 ], [ 0.5, 1.5 ], [ 0.58, 1.44 ], [ 0.52, 1.1 ] ], - 0.36, 0.2, { bevel: 0.015, lod: 1 } ); kit.box( [ 0.1, 1.2, 0.56 ], [ 0.34, 1.52, 0.8 ], { mat: 'dark', bevel: 0.02, cell: 0, lod: 1 } ); kit.rod( [ 0.2, 1.5, 0.74 ], [ 0.16, 1.62, 0.84 ], 0.04, { mat: 'black', seg: 10, lod: 1 } );
		kit.prism( 'x', [ [ 1.5, 1.6 ], [ 1.5, 1.98 ], [ 1.6, 2.04 ], [ 1.72, 1.98 ], [ 1.66, 1.6 ] ], - 0.29, 0.29, { bevel: 0.015, lod: 1 } ); kit.box( [ - 0.09, 2.03, 1.62 ], [ 0.09, 2.2, 1.78 ], { mat: 'dark', bevel: 0.015, cell: 0, lod: 1 } ); kit.prism( 'x', [ [ 1.51, 2.01 ], [ 1.53, 2.05 ], [ 1.76, 2.05 ], [ 1.76, 2.02 ] ], - 0.25, 0.25, { mat: 'black', bevel: 0, cell: 0, lod: 1 } );
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.3, 1.0, 0.7 ], [ s * 0.45, 1.36, 1.3 ], { bevel: 0.01, lod: 1 } ); kit.box( [ s * 0.31, 1.42, 1.72 ], [ s * 0.5, 1.82, 2.6 ], { bevel: 0.01, lod: 1 } ); }

	} ) );
	const crew = { suit: 'crewsuit', helmet: 'helmet', mask: false, lean: 0.12, seat: 'black' }; pit( kit, () => { kit.at( [ 0, 1.05, 1.08 ], () => kit.pilot( crew ) ); kit.at( [ 0, 1.59, 2.1 ], () => kit.pilot( crew ) ); } );

	// foot of the bubbles: a strip that closes the joint to the fuselage; between them a riveted sheet from the rear edge of the front one to the lower edge of the second windscreen
	const JOIN = { from: 1.34, to: 1.61 }, hem = ( B, q, s ) => { const [ x, y ] = B.at( q, s > 0 ? 0 : Math.PI ); return [ x, y - 0.004, q ]; };
	const foot = ( b, s ) => { const c = cut( b[ 2 ] ), x = Math.abs( b[ 0 ] ); if ( x < c[ 0 ][ 0 ] - 0.004 ) return [ s * c[ 0 ][ 0 ], c[ 0 ][ 1 ] + 0.001, b[ 2 ] ]; const t = clamp( ( x + 0.012 - c[ 0 ][ 0 ] ) / ( c[ 1 ][ 0 ] - c[ 0 ][ 0 ] ), 0, 1 ); return [ s * ( x + 0.012 ), c[ 0 ][ 1 ] + ( c[ 1 ][ 1 ] - c[ 0 ][ 1 ] ) * t - 0.006, b[ 2 ] ]; };
	kit.both( () => { const f0 = hem( FRONT, JOIN.from, 1 ), r0 = hem( REAR, JOIN.to, 1 ), base = q => q <= JOIN.from ? hem( FRONT, q, 1 ) : q < JOIN.to ? mix( f0, r0, ( q - JOIN.from ) / ( JOIN.to - JOIN.from ) ) : hem( REAR, q, 1 ); kit.skin( ( u, v ) => { const q = 3.1 - 2.96 * u, b = base( q ); return mix( foot( b, 1 ), b, v ); }, [ 26, 1 ], 3, { mat: 'plain', lod: 2 } );
		// in the coarse levels the joint gapes: a dark apron hangs down behind it
		for ( const [ lod, n ] of [ [ 2, 7 ], [ 3, 3 ] ] ) kit.polys( Array.from( { length: n }, ( _, i ) => { const [ a, b ] = [ i, i + 1 ].map( k => base( 0.2 + 2.88 * k / n ) ); return { v: [ a, b, [ b[ 0 ], b[ 1 ] - 0.3, b[ 2 ] ], [ a[ 0 ], a[ 1 ] - 0.3, a[ 2 ] ] ] }; } ), { mat: 'pane', bevel: 0, cell: 0, from: lod, lod } ); } );
	kit.box( [ - 0.36, 1.28, 0.12 ], [ 0.36, 1.312, 0.215 ], { mat: 'plain', bevel: 0, cell: 0, lod: 2 } );
	{ const rear = u => { const m = u > 0.5 ? 1 - u : u, s = u > 0.5 ? - 1 : 1; if ( m < 0.25 ) { const q = m / 0.25, p = REAR.at( JOIN.to + ( 1.484 - JOIN.to ) * q, REAR.deg( JOIN.to + ( 1.484 - JOIN.to ) * q, 1.83 + 0.22 * q ) ); return [ s * Math.abs( p[ 0 ] ), p[ 1 ], p[ 2 ] ]; } const c = REAR.at( 1.484, REAR.deg( 1.484, 2.05 ) ); return [ s * Math.abs( c[ 0 ] ) * ( 1 - ( m - 0.25 ) / 0.25 ), 2.05 - 0.004, 1.478 ]; };
		kit.skin( ( u, v ) => { const a = FRONT.at( JOIN.from, Math.PI * u ), b = rear( u ), m = mix( a, b, v ); return [ m[ 0 ], m[ 1 ] + 0.02 * Math.sin( Math.PI * v ) * Math.sin( Math.PI * u ), m[ 2 ] ]; }, [ 20, 4 ], 1.2, { mat: 'plain', lod: 3 } ); for ( const v of [ 0.12, 0.3 ] ) for ( let i = 1; i < 26; i ++ ) { const u = i / 26, a = FRONT.at( JOIN.from, Math.PI * u ), b = rear( u ), p = mix( a, b, v ); rivets( kit, [ p[ 0 ], p[ 1 ] + 0.02 * Math.sin( Math.PI * v ) * Math.sin( Math.PI * u ), p[ 2 ] ], p, 1, FRONT.normal( JOIN.from, Math.PI * u ) ); } }
	shellOf( kit, FRONT, [ PANES.hatch, PANES.quarter, PANES.right ], [ 36, 20 ] ); shellOf( kit, REAR, [ PANES.left, PANES.corner, PANES.door ], [ 38, 24 ] );
	const pane = ( kit, L, holder = pit ) => holder( kit, () => kit.with( { burns: true }, () => { glassIn( kit, L, { lod: 1 } ); if ( holder !== pit ) kit.polys( [ { v: [ 0.05, 0.3, 0.55, 0.8 ].map( u => { const q = L.at( u ); return mad( L.B.at( ...q ), L.B.normal( ...q ), 0.02 ); } ) } ], { mat: 'pane', bevel: 0, cell: 0, from: 2, lod: 3 } ); } ) );
	for ( const [ n, w ] of [ [ 'quarter', 0.024 ], [ 'right', 0.026 ], [ 'left', 0.026 ], [ 'corner', 0.024 ] ] ) { frameRound( kit, PANES[ n ], w ); pane( kit, PANES[ n ] ); }
	doorIn( kit, 'door_gunner', holder => { frameRound( kit, PANES.hatch, 0.042, { lift: 0.012 } ); pane( kit, PANES.hatch, holder ); for ( const s of [ 0.72, 1.2 ] ) { const p = FRONT.at( s, 1.05 ); kit.block( [ p[ 0 ], p[ 1 ] + 0.018, s ], [ 0.07, 0.022, 0.045 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 1 } ); } } );
	doorIn( kit, 'door_pilot', holder => { frameRound( kit, PANES.door, 0.05, { lift: 0.012 } ); pane( kit, PANES.door, holder ); } );
	// handle bar along the lower edge of the hatch on the left
	{ const a = FRONT.at( ...LFT( FRONT, 0.86, 1.6 ) ), b = FRONT.at( ...LFT( FRONT, 1.02, 1.66 ) ); part( kit, 'door_gunner', () => { kit.handle( add( a, [ - 0.012, 0, 0 ] ), add( b, [ - 0.012, 0, 0 ] ), [ - 0.03, 0, 0 ], 0.009, { mat: 'plain' } ); } ); }
	// lower part of the pilot's door: from the glass over the slanted shoulder down onto the side, a sheet a hair proud of the skin, round below, hinges behind, handle in front
	part( kit, 'door_pilot', () => {

		const LOW = [ [ 1.965, 1.66 ], [ 1.985, 1.52 ], [ 2.06, 1.425 ], [ 2.25, 1.365 ], [ 2.44, 1.337 ], [ 2.56, 1.372 ], [ 2.65, 1.46 ], [ 2.7, 1.6 ], [ 2.715, 1.7 ] ], P = ( s, y, lift = 0.006 ) => { const a = side( s, y - 0.02 ), b = side( s, y + 0.02 ), n = unit( [ b[ 1 ] - a[ 1 ], a[ 0 ] - b[ 0 ], 0 ] ), p = side( s, y ); return mad( [ p[ 0 ], y, s ], n, lift ); };
		kit.skin( ( u, v ) => { const s = 1.965 + 0.75 * u, top = cut( s )[ 0 ][ 1 ] - 0.004, y = top + ( along( LOW, s )[ 1 ] - top ) * v; return P( s, y ); }, [ 16, 8 ], 1.2, { mat: 'plain', lod: 2 } ); joint( kit, [ [ 1.965, 1.84 ], ...LOW, [ 2.715, 2.12 ] ].map( ( [ s, y ] ) => P( s, y, 0.004 ) ) );
		rivets( kit, P( 2.02, 1.9 - 0.07 ), P( 2.02, 1.52 ), 5, OUT ); rivets( kit, P( 2.66, 2.1 ), P( 2.66, 1.62 ), 6, OUT );
		for ( const y of [ 1.95, 1.52 ] ) kit.block( P( 2.71, y, 0.015 ), [ 0.05, 0.05, 0.1 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 1 } ); const a = P( 2.03, 1.65 ), b = P( 2.185, 1.665 ); kit.handle( a, b, [ 0.02, 0.012, 0 ], 0.008, { mat: 'dark' } );

	} );
	// windscreens with their wipers ( hung at the middle of the lower edge, two thin arms, the blade parked upright along the edge on the machine's right: photographs of 7356 and 117 from ahead ); the step between the bubbles is closed by a painted sill
	const a = screenOf( kit, FRONT, SCREENS.front, 0.19 ), b = screenOf( kit, REAR, SCREENS.rear, 1.485 );
	for ( const [ q, hide ] of [ [ a, false ], [ b, true ] ] ) { const p = ( x, y ) => mad( mad( mad( q.c, OUT, x ), q.Y, y ), q.N, 0.014 ), wiper = () => { for ( const [ x0, y0, y1 ] of WIPER.arms ) kit.tube( [ p( x0, y0 ), p( WIPER.x, y1 ) ], 0.0045, { mat: 'black', seg: 4, lod: 1 } ); kit.tube( [ p( WIPER.x, WIPER.low ), p( WIPER.x, WIPER.high ) ], 0.0075, { mat: 'black', seg: 4, lod: 1 } ); }; if ( hide ) pit( kit, wiper ); else wiper(); }
	// washer of the second windscreen
	kit.at( [ 0.0, 2.083, 1.42 ], () => kit.box( [ - 0.12, - 0.012, - 0.035 ], [ 0.12, 0.014, 0.05 ], { mat: 'plain', bevel: 0.008, cell: 0, lod: 1 } ) );

}

/** Engines side by side over the cabin: domes that keep the dust out, one broad deck over both, big doors on the outside, oval pipes that let the exhaust out to the sides. */
/** The wall that runs from the engines and the fairing down to the side of the fuselage, without a step: rows of s, x and y of its upper edge, y of its lower edge. */
const WALL = [ [ 2.78, 0.634, 2.75, 2.11 ], [ 2.9, 0.694, 2.75, 2.15 ], [ 3.06, 0.765, 2.76, 2.21 ], [ 3.5, 0.766, 2.77, 2.33 ], [ 4.1, 0.768, 2.79, 2.41 ], [ 4.25, 0.783, 2.81, 2.43 ], [ 6.4, 0.783, 2.82, 2.42 ], [ 7.4, 0.713, 2.76, 2.42 ], [ 8.9, 0.602, 2.7, 2.45 ], [ 9.3, 0.46, 2.68, 2.47 ] ];
/** Point on it. */
const wall = ( s, y ) => { const [ , x, top, low ] = along( WALL, s ), b = side( s, low )[ 0 ] - 0.006, t = clamp( ( top - y ) / ( top - low ), 0, 1 ) ** 1.35; return [ x + ( b - x ) * t, y, s ]; };
const onWall = ( kit, s, y, fn, ahead = UP ) => { const a = sub( wall( s, y - 0.02 ), wall( s, y + 0.02 ) ), n = unit( cross( sub( wall( s + 0.03, y ), wall( s - 0.03, y ) ), a ) ); kit.stand( wall( s, y ), n, fn, ahead ); };
function engines( kit ) {

	const RING = [ [ 2.6, 0.3, 2.8, 0.255, 0.255, 0.5 ], [ 2.86, 0.345, 2.765, 0.325, 0.335, 0.45 ], [ 3.05, 0.4, 2.72, 0.36, 0.38, 0.5 ], [ 5.05, 0.4, 2.72, 0.36, 0.38, 0.5 ] ].map( ( [ s, x, y, w, h, k ] ) => ringAt( s, x, y, w, h, k ) ), open = ( b, f ) => b === 2 && f < 3;
	kit.both( side0 => {

		const k = side0 > 0 ? 'r' : 'l', look = { round: 0.15, step: 0.3, arcs: [ 4, 2, 1, 0 ] }, cowl = fn => part( kit, 'cowl_' + k, fn );
		share( kit, RING.slice( 1 ), look, ( b, f ) => ! open( b + 1, f ) ); cowl( () => { share( kit, RING.slice( 1 ), look, ( b, f ) => open( b + 1, f ) ); share( kit, [ RING[ 3 ], RING[ 2 ] ].map( r => ( { z: r.z, pts: r.pts.map( ( [ x, y ] ) => [ 0.4 + ( x - 0.4 ) * 0.965, 2.72 + ( y - 2.72 ) * 0.965 ] ) } ) ), { mat: 'primer', round: 0.15, step: 0.6, arcs: [ 1, 0, 0, 0 ], lod: 2 }, ( b, f ) => f < 3 ); } );
		// mouth of the engine: a thick rounded lip that opens from a circle round the dome into the section of the cowling, dark behind the dome
		{ const [ , x0, y0, w, h, k ] = [ 2.86, 0.345, 2.765, 0.325, 0.335, 0.45 ], cut = 2 * Math.min( w, h ), LIP = [ [ 2.86, 0, 0.243 ], [ 2.75, 0, 0.247 ], [ 2.705, 0, 0.262 ], [ 2.7, 0.05, 0.282 ], [ 2.73, 0.25, 0.3 ], [ 2.79, 0.7, 0.312 ], [ 2.88, 1, 0.3 ] ];
		kit.skin( ( u, v ) => { const a = u * TAU, c = Math.cos( a ), d = Math.sin( a ), far = Math.min( w / Math.max( 1e-6, Math.abs( c ) ), h / Math.max( 1e-6, Math.abs( d ) ), ( w + h - k * cut / 2 ) / ( Math.abs( c ) + Math.abs( d ) ) ), q = Math.min( 5, Math.floor( v * 6 + 1e-6 ) ), t = v * 6 - q, [ z, m, R ] = mix( LIP[ q ], LIP[ q + 1 ], t ), g = R + ( far - R ) * m; return [ 0.3 + ( x0 - 0.3 ) * m + c * g, 2.78 + ( y0 - 2.78 ) * m + d * g, z ]; }, [ 32, 6 ], 1, { wrapU: true, mat: 'plain', lod: 3 } );
		kit.at( [ 0.3, 2.78, 0 ], () => kit.lathe( [ [ 2.85, 0.25 ], [ 2.85, 0 ] ], { mat: 'inside', face: - 1, lod: 2 } ) ); }
		part( kit, 'intake_' + k, () => {

			kit.at( [ 0.3, 2.78, 0 ], () => { kit.lathe( [ [ 2.84, 0.19 ], [ 2.74, 0.212 ], [ 2.68, 0.229 ], [ 2.61, 0.236 ], [ 2.55, 0.228 ], [ 2.495, 0.2 ], [ 2.455, 0.153 ], [ 2.425, 0.088 ], [ 2.415, 0 ] ], { mat: 'plain', crease: 60, lod: 3 } ); kit.lathe( [ [ 2.705, 0.2215 ], [ 2.695, 0.2245 ] ], { mat: 'seam', lod: 0, cell: 0 } ); for ( let i = 0; i < 6; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 6 * TAU }, () => kit.box( [ - 0.012, 0.19, 2.735 ], [ 0.012, 0.252, 2.79 ], { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ) ); } );
			// pipe that carries the dust away, from the dome back into the cowling
			kit.tube( [ [ 0.44, 2.605, 2.7 ], [ 0.54, 2.5, 2.74 ], [ 0.66, 2.44, 3.02 ] ], 0.027, { mat: 'plain', round: 0.06, seg: 9, lod: 1 } );

		} );
		// wall down to the fuselage
		{ const strip = ( z0, z1, n, o ) => kit.skin( ( u, v ) => { const z = z0 + ( z1 - z0 ) * u, [ , , top, low ] = along( WALL, z ); return wall( z, top + ( low - top ) * v ); }, [ n, 4 ], z1 - z0, { lod: 3, ...o } );
		strip( 2.78, 3.06, 4 ); cowl( () => { strip( 3.06, 4.1, 5 ); kit.skin( ( u, v ) => { const z = 4.1 - 1.04 * u, [ , , top, low ] = along( WALL, z ), q = wall( z, top + ( low - top ) * v ); return [ q[ 0 ] - 0.025, q[ 1 ], z ]; }, [ 5, 4 ], 1.04, { mat: 'primer', lod: 1 } ); } ); strip( 4.1, 9.3, 18 );     // the lining of the door looks inwards
		// and from the lip forward to the deck behind the canopy
		const [ far, low ] = side( 2.78, 2.11 ), roof = ( x, z ) => { const [ a, b ] = cut( z ); return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * clamp( ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), 0, 1 ) - 0.02; };
		kit.skin( ( h, v ) => { const u = 1 - h, t = Math.min( 1, u / 0.34 ) * Math.PI / 2, k = smooth( u / 0.22 ), a = - 0.06 - 2.6 * u, x = u < 0.34 ? far - 0.006 - 0.17 * ( 1 - Math.cos( t ) ) : ( far - 0.176 ) * ( 1 - u ) / 0.66, z = 2.782 - 0.17 * Math.sin( t ), p = mix( [ 0.634, 2.75, 2.782 ], [ 0.3 + Math.cos( a ) * 0.302, 2.777 + Math.sin( a ) * 0.302, 2.77 ], k ), q = [ x, low + ( roof( x, z ) - low ) * smooth( u / 0.1 ), z ], w = v * ( 1 - v ) * 0.12 * k; return add( mix( p, q, v ), [ 0, 0, w ] ); }, [ 18, 3 ], 0.7, { mat: 'plain', lod: 2 } ); }
		// joints, latches and hinges of the big door, straps round the front of the cowling
		const X = 0.762; cowl( () => { for ( const s of [ 3.16, 3.8, 4.45 ] ) joint( kit, [ [ X, 2.8, s ], [ X, 2.88, s ], [ 0.6, 3.04, s ] ] ); for ( const s of [ 3.3, 3.62, 3.95, 4.3 ] ) onWall( kit, s, along( WALL, s )[ 3 ] + 0.075, () => { kit.block( [ 0, 0.008, 0 ], [ 0.03, 0.016, 0.06 ], { mat: 'plain', bevel: 0.003, cell: 0, lod: 0 } ); } ); onWall( kit, 3.5, 2.6, () => kit.panel( 0.3, 0.2 ) ); } );
		for ( const s of [ 3.0, 3.1 ] ) joint( kit, [ [ 0.735, 2.62, s ], [ 0.735, 2.84, s ], [ 0.57, 3.02, s ], [ 0.3, 3.085, s ] ] );
		for ( const [ a, b, n ] of [ [ 3.1, 4.0, 11 ], [ 4.35, 6.35, 22 ], [ 6.45, 8.7, 24 ] ] ) { const p = q => wall( q, along( WALL, q )[ 3 ] + 0.02 ); rivets( kit, p( a ), p( b ), n, OUT ); } joint( kit, [ 3.0, 3.5, 4.0, 4.32, 5.2, 6.4, 7.4, 8.8 ].map( q => { const p = wall( q, along( WALL, q )[ 3 ] + 0.045 ); return [ p[ 0 ] + 0.001, p[ 1 ], q ]; } ) );
		// vent ahead of the exhaust: small oval hole with a rim
		onWall( kit, 4.42, 2.6, () => { kit.lathe( [ [ 0.007, 0.065 ], [ 0.007, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 16, lod: 2 } ); kit.lathe( [ [ - 0.01, 0.078 ], [ 0.012, 0.074 ], [ 0.012, 0.064 ] ], { axis: 'y', mat: 'plain', face: 1, seg: 16, lod: 1 } ); } );
		// exhaust: hole in the skin, dark round the pipe; the pipe is an upright oval that looks out and a little aft
		const E = [ 0.785, 2.67, 5.04 ], round = ( a, b, x, dz = 0, n = 26 ) => Array.from( { length: n }, ( _, i ) => { const t = i / n * TAU, y = E[ 1 ] + Math.sin( t ) * b, z = E[ 2 ] + dz - Math.cos( t ) * a; return x === null ? [ wall( z, Math.min( y, along( WALL, z )[ 2 ] ) )[ 0 ], y, z ] : [ x, y, z ]; } ), off = ( list, d ) => list.map( p => [ p[ 0 ] + d, p[ 1 ], p[ 2 ] ] ), pipe = ( x0, x1, a0, a1, mat ) => kit.skin( ( u, v ) => { const t = u * TAU, q = a0 + ( a1 - a0 ) * v, x = x0 + ( x1 - x0 ) * v; return [ x, E[ 1 ] - 0.01 + Math.sin( t ) * ( q + 0.075 ), E[ 2 ] + ( x - 0.8 ) * 0.15 - Math.cos( t ) * q ]; }, [ 26, 2 ], 0.6, { wrapU: true, mat, lod: 3 } ), M = [ 0.835, E[ 1 ], E[ 2 ] + 0.02 ];
		{ const h = off( round( 0.305, 0.36, null, 0.02 ), 0.004 ); kit.polys( h.map( ( p, i ) => ( { v: [ p, h[ ( i + 1 ) % 26 ], M ] } ) ), { mat: 'inside', bevel: 0, cell: 0, smooth: 30, lod: 3 } ); kit.tube( off( round( 0.312, 0.367, null, 0.02 ), - 0.002 ), 0.011, { mat: 'plain', closed: true, seg: 5, lod: 1 } ); }
		part( kit, 'exhaust_' + k, () => kit.with( { heat: { exhaust: 1 } }, () => { pipe( 0.74, 0.955, 0.226, 0.236, 'heatsteel' ); pipe( 0.955, 0.8, 0.226, 0.216, 'soot' ); /* from the rim inwards: this one is seen from inside */ kit.tube( round( 0.23, 0.305, 0.955, 0.023 ).map( p => [ p[ 0 ], p[ 1 ] - 0.01, p[ 2 ] ] ), 0.008, { mat: 'heatsteel', closed: true, seg: 6, lod: 1 } ); } ) );
		kit.with( { heat: { exhaust: 0.9 }, ao: 0.12 }, () => kit.polys( [ { v: off( round( 0.224, 0.299, null, 0.005 ), 0.016 ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ) );

	} );
	// roof between and over the two engines
	const roof = ( z, w, y, low ) => ( { z, pts: [ [ w * 0.55, y ], [ w, y - 0.12 ], [ w, low ], [ - w, low ], [ - w, y - 0.12 ], [ - w * 0.55, y ] ] } ); kit.tubular( [ roof( 2.92, 0.26, 2.9, 2.6 ), roof( 3.06, 0.4, 3.09, 2.6 ), roof( 4.3, 0.45, 3.12, 2.6 ) ], { round: 0.1, step: 0.35, arcs: [ 3, 1, 0, 0 ], matOf: ( b, f ) => f === 2 ? null : 'plain', lod: 3 } ); kit.polys( [ { v: roof( 2.92, 0.26, 2.9, 2.6 ).pts.map( p => [ ...p, 2.92 ] ) } ], { mat: 'plain', bevel: 0, cell: 0, lod: 2 } );
	kit.stand( [ 0, 3.1, 3.55 ], [ 0, 1, - 0.03 ], () => door( kit, 0.4, 0.62, { bolts: 0.12 } ) );

}

/** Fairing over the gearbox: section at s, width and top as in the definition. */
const TOP = [ [ 4.14, 0.78, 3.46, 0.515 ], [ 6.4, 0.78, 3.53, 0.515 ], [ 8.9, 0.6, 3.06, 0.3 ] ], fair = ( s, w, top, c, low = 2.4 ) => ( { z: s, pts: [ [ w - c, top ], [ w, top - c ], [ w, low ], [ - w, low ], [ - w, top - c ], [ c - w, top ] ] } );
/** Point on its slanted shoulder, 0 at the top edge, 1 at the side. */
const shoulder = ( s, t, x = 1 ) => { const [ , w, top, c ] = along( TOP, s ); return [ x * ( w - c + c * t ), top - c * t, s ]; }, onShoulder = ( kit, s, t, fn, x = 1 ) => kit.stand( shoulder( s, t, x ), [ x, 1, s > 6.4 ? 0.13 : 0 ], fn );
const ridge = s => along( TOP, s )[ 2 ];
function deck( kit ) {

	kit.tubular( [ ...TOP.slice( 0, 2 ).map( r => fair( ...r ) ), fair( 7.6, 0.7, 3.328, 0.42 ), fair( ...TOP[ 2 ] ), fair( 9.2, 0.5, 2.94, 0.25 ), fair( 9.55, 0.34, 2.78, 0.17 ), fair( 9.85, 0.16, 2.62, 0.08 ) ], { round: 0.28, step: 0.3, arcs: [ 5, 2, 1, 0 ], matOf: ( b, f ) => f === 2 ? null : undefined } );
	// it grows out of the roof between the engines, and its front rolls over a thick lip into the mouth of the fan that cools the oil: one skin from the throat to the outline of the fairing
	kit.tubular( [ [ 3.4, 0.71, 3.07, 0.22, 2.8 ], [ 3.75, 0.725, 3.1, 0.22, 2.8 ], [ 4.14, 0.78, 3.46, 0.515, 2.78 ] ].map( r => fair( ...r ) ), { round: 0.2, step: 0.3, arcs: [ 4, 2, 1, 0 ], mat: 'plain', matOf: ( b, f ) => f === 2 || b && f !== 1 && f !== 3 ? null : undefined, lod: 3 } );
	{ const [ a, b, c, d ] = [ [ 0.265, 3.46, 4.14 ], [ 0.78, 2.945, 4.14 ], [ 0.725, 2.88, 3.75 ], [ 0.505, 3.1, 3.75 ] ], cut = 0.2385, e = mad( a, [ - 1, 0, 0 ], cut ), f = mad( a, unit( sub( b, a ) ), cut ), turn = [ 0, 0.2, 0.4, 0.6, 0.8, 1 ].map( t => mix( mix( f, a, t ), mix( a, e, t ), t ) ), half = [ d, c, b, ...turn ], line = [ ...half, ...half.map( p => [ - p[ 0 ], p[ 1 ], p[ 2 ] ] ).reverse() ], Y = 3.215;
	const reach = ( x, y ) => { for ( let i = 0; i < line.length; i ++ ) { const p = line[ i ], q = line[ ( i + 1 ) % line.length ], ex = q[ 0 ] - p[ 0 ], ey = q[ 1 ] - p[ 1 ], k = x * ey - y * ex, g = ( p[ 0 ] * ey - ( p[ 1 ] - Y ) * ex ) / k, h = ( p[ 0 ] * y - ( p[ 1 ] - Y ) * x ) / k; if ( g > 0 && h >= - 1e-6 && h <= 1 + 1e-6 ) return mix( p, q, h ); } return line[ 0 ]; };
	const LIP = [ [ 0.8, 4.03 ], [ 0.82, 3.95 ], [ 0.89, 3.898 ], [ 1.0, 3.88 ], [ 1.1, 3.893 ] ]; kit.skin( ( u, v ) => { const t = u * TAU, x = Math.cos( t ) * 0.235, y = Math.sin( t ) * 0.205, w = v * 8, i = Math.min( 3, Math.floor( w + 1e-6 ) ); if ( w <= 4 ) { const [ k, z ] = mix( [ ...LIP[ i ], 0 ], [ ...LIP[ i + 1 ], 0 ], w - i ); return [ x * k, Y + y * k, z ]; } const m = ( w - 4 ) / 4, o = reach( x, y ); return [ x * 1.1 + ( o[ 0 ] * 0.988 - x * 1.1 ) * m, Y + y * 1.1 + ( o[ 1 ] - 0.008 - Y - y * 1.1 ) * m, 3.893 + ( o[ 2 ] + 0.015 - 3.893 ) * m ** ( o[ 2 ] > 3.893 ? 1.7 : 0.8 ) ]; }, [ 40, 8 ], 1.2, { wrapU: true, mat: 'plain', lod: 3 } );
	const ring = Array.from( { length: 20 }, ( _, i ) => [ Math.sin( i / 20 * TAU ) * 0.2, Y + Math.cos( i / 20 * TAU ) * 0.175, 4.0 ] ); kit.polys( [ { v: ring } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
	kit.at( [ 0, Y, 3.985 ], () => kit.with( { ao: 0.45 }, () => { kit.lathe( [ [ 0.02, 0.055 ], [ - 0.02, 0.05 ], [ - 0.04, 0.03 ], [ - 0.045, 0 ] ], { mat: 'alu', seg: 12, lod: 1 } ); for ( let i = 0; i < 12; i ++ ) kit.at( [ 0, 0, 0 ], { roll: i / 12 * TAU }, () => kit.box( [ - 0.012, 0.045, - 0.003 ], [ 0.012, 0.158, 0.003 ], { mat: 'gungrey', bevel: 0, cell: 0, lod: 0 } ) ); } ) ); }
	kit.both( side0 => {

		// joints: the big doors that open to platforms, slanting at the rear, hinges along the top edge, latches below
		const down = ( s0, t0, s1, y1 ) => { const q = [ 0, 0.5, 1 ].map( t => { const s = s0 + ( s1 - s0 ) * 0.45 * t, p = shoulder( s, t0 + ( 1 - t0 ) * t ); return [ p[ 0 ] + 0.001, p[ 1 ] + 0.001, s ]; } ); for ( const t of [ 0.25, 0.5, 0.75, 1 ] ) { const s = s0 + ( s1 - s0 ) * ( 0.45 + 0.55 * t ), p = wall( s, 2.93 + ( y1 - 2.93 ) * t ); q.push( [ p[ 0 ] + 0.0015, p[ 1 ], s ] ); } joint( kit, q ); }; down( 4.62, 0.05, 4.58, 2.72 ); down( 5.6, 0.62, 5.36, 2.44 ); down( 6.52, 0.6, 6.24, 2.44 ); down( 7.24, 0.1, 7.22, 2.74 ); down( 8.2, 0.1, 8.16, 2.6 );
		joint( kit, [ 5.6, 6.0, 6.52, 7.24 ].map( s => { const p = shoulder( s, 0.62 ); return [ p[ 0 ] + 0.001, p[ 1 ] + 0.001, s ]; } ) ); joint( kit, [ 6.42, 6.9, 7.24, 8.16 ].map( s => { const p = wall( s, 2.74 ); return [ p[ 0 ] + 0.0015, 2.74, s ]; } ) );
		joint( kit, [ 4.6, 5.4, 6.4 ].map( s => { const p = shoulder( s, 0.02 ); return [ p[ 0 ], p[ 1 ] + 0.001, s ]; } ) ); rivets( kit, shoulder( 6.5, 0.04 ), shoulder( 8.7, 0.04 ), 26, [ 0.7, 0.7, 0 ] );
		for ( const s of [ 4.8, 5.3, 5.9, 6.7, 7.1 ] ) onShoulder( kit, s, 0.12, () => kit.box( [ - 0.012, 0, - 0.06 ], [ 0.012, 0.02, 0.06 ], { mat: 'plain', bevel: 0.004, cell: 0, lod: 1 } ) );
		onWall( kit, 5.65, 2.6, () => kit.panel( 0.34, 0.24 ) ); onWall( kit, 7.1, 2.58, () => kit.panel( 0.5, 0.22 ) );
		// slots in the shoulder behind the rotor
		for ( const i of [ 0, 1, 2 ] ) onShoulder( kit, 7.03 + i * 0.085, 0.2 + i * 0.05, () => { kit.at( [ 0, 0, 0 ], { yaw: 0.35 }, () => kit.box( [ - 0.07, - 0.01, - 0.014 ], [ 0.07, 0.003, 0.014 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ) ); } );

	} );
	// left: pipe of the auxiliary power unit and the drain behind it; right: its air intake under a bulge
	const T = shoulder( 7.55, 0.62, - 1 ); kit.at( T, { yaw: Math.PI / 2 - 0.35 }, () => { kit.lathe( [ [ 0.2, 0.115 ], [ - 0.1, 0.112 ], [ - 0.11, 0.1 ] ], { mat: 'plain', lod: 3 } ); kit.with( { heat: { exhaust: 0.35 } }, () => { kit.lathe( [ [ 0.1, 0.1 ], [ - 0.11, 0.1 ] ], { mat: 'soot', inside: true, lod: 1 } ); kit.lathe( [ [ 0.02, 0.104 ], [ 0.02, 0 ] ], { mat: 'inside', face: - 1, lod: 2 } ); } ); } );
	onShoulder( kit, 8.25, 0.55, () => { kit.lathe( [ [ - 0.01, 0.07 ], [ 0.02, 0.066 ], [ 0.02, 0.056 ] ], { axis: 'y', mat: 'plain', seg: 16, lod: 1 } ); kit.lathe( [ [ 0.006, 0.06 ], [ 0.006, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 16, lod: 1 } ); }, - 1 );
	{ const p = shoulder( 7.52, 0.5 ); egg( kit, [ p[ 0 ] - 0.02, p[ 1 ] - 0.02, 7.52 ], [ 0.16, 0.15, 0.3 ], 2.2, { mat: 'plain', lod: 2 } ); }
	// oil cooler outlet at the end: a box with louvres in its sides, open to the rear
	kit.prism( 'x', [ [ 8.12, 3.12 ], [ 8.42, 3.2 ], [ 8.86, 3.17 ], [ 8.98, 2.9 ], [ 8.9, 2.62 ], [ 8.2, 2.7 ] ], - 0.2, 0.2, { mat: 'plain', bevel: 0.04, lod: 2 } ); kit.polys( [ { v: [ [ - 0.16, 2.94, 8.976 ], [ - 0.16, 3.13, 8.892 ], [ 0.16, 3.13, 8.892 ], [ 0.16, 2.94, 8.976 ] ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
	for ( const x of [ - 1, 1 ] ) kit.stand( [ x * 0.2, 3.02, 8.55 ], [ x, 0, 0 ], () => kit.grille( 0.26, 0.15, 5, { h: 0.012, rim: 0.012, mat: 'plain' } ), UP );
	// rows of vents on the roof ahead of the rotor, steps, rail
	for ( const x of [ - 0.13, 0.13 ] ) for ( let i = 0; i < 3; i ++ ) kit.stand( [ x, ridge( 4.75 ) - 0.002, 4.6 + i * 0.1 ], UP, () => { kit.box( [ - 0.06, - 0.01, - 0.02 ], [ 0.06, 0.004, 0.02 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.prism( 'x', [ [ - 0.03, 0 ], [ - 0.02, 0.018 ], [ 0.02, 0.012 ], [ - 0.02, 0.004 ] ], - 0.065, 0.065, { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ); } );

}

/** Mast: a crater in the roof the shaft comes out of, long and narrow, higher in front and behind; swash plate that stands still with its jacks. It leans two degrees to the right. */
const MAST = [ 0, 3.97, 5.68 ], LEANS = { roll: - 0.035 };
function mast( kit ) {

	kit.skin( ( u, v ) => { const a = u * TAU, c = Math.cos( a ), lip = 0.1 * c * c - 0.035, P = [ [ 0.62, 3.44 ], [ 0.52, 3.5 ], [ 0.43, 3.565 + lip ], [ 0.385, 3.6 + lip ], [ 0.35, 3.585 + lip ], [ 0.33, 3.5 ] ], t = v * 5, i = Math.min( 4, Math.floor( t + 1e-6 ) ), f = t - i, r = P[ i ][ 0 ] + ( P[ i + 1 ][ 0 ] - P[ i ][ 0 ] ) * f, y = P[ i ][ 1 ] + ( P[ i + 1 ][ 1 ] - P[ i ][ 1 ] ) * f; const x = Math.sin( a ) * r * 0.62, z = 5.72 + c * r * ( c < 0 ? 0.95 : 1.35 ), roof = ridge( z ) - Math.max( 0, Math.abs( x ) - 0.265 ) - 0.02; return [ x, i > 1 ? y : Math.min( y, roof + ( y - roof ) * smooth( t / 2 ) ), z ]; }, [ 28, 5 ], 1.2, { wrapU: true, mat: 'plain', lod: 3 } );
	kit.polys( [ { v: Array.from( { length: 18 }, ( _, i ) => { const a = i / 18 * TAU; return [ Math.sin( a ) * 0.21, 3.545, 5.72 + Math.cos( a ) * ( Math.cos( a ) < 0 ? 0.32 : 0.45 ) ]; } ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
	kit.at( MAST, LEANS, () => kit.with( { mat: 'hubgrey' }, () => {

		kit.lathe( [ [ - 0.45, 0.17 ], [ - 0.36, 0.16 ], [ - 0.35, 0.13 ], [ - 0.12, 0.12 ] ], { axis: 'y', lod: 3 } ); kit.lathe( [ [ - 0.32, 0.14 ], [ - 0.32, 0.26 ], [ - 0.31, 0.275 ], [ - 0.27, 0.275 ], [ - 0.26, 0.26 ], [ - 0.26, 0.14 ] ], { axis: 'y', mat: 'gungrey', lod: 2 } );
		for ( const a of [ 1.1, 2.0, 4.7 ] ) kit.rod( [ Math.cos( a ) * 0.3, - 0.52, Math.sin( a ) * 0.3 ], [ Math.cos( a ) * 0.25, - 0.29, Math.sin( a ) * 0.25 ], 0.03, { mat: 'steel', lod: 1 } );

	} ) );

}

/** Everything behind the break: it is one piece, with stabilisers, skid and tail rotor sitting on it as pieces of their own. */
function tail( kit ) {

	skin( kit, bay => bay >= BOOM );
	kit.both( s => {

		// frames under the skin, lines of rivets along it, hatches
		for ( let i = 0; i < 6; i ++ ) { const q = 10.2 + i * 0.82, [ , w, top, low ] = along( ROWS, q ); frameLine( kit, q, low + 0.48 * w, top - 0.48 * w, 7 ); }
		for ( const k of [ - 0.16, 0.05, 0.22 ] ) { const y = q => { const [ , , top, low ] = along( ROWS, q ); return ( top + low ) / 2 + k * ( top - low ); }; rivets( kit, side( 10.25, y( 10.25 ) ), side( 14.2, y( 14.2 ) ), 28, OUT ); }
		flank( kit, 12.8, 1.98, () => kit.panel( 0.36, 0.2 ) );
		// four signal cartridges in a red frame
		flank( kit, 11.16, 1.84, () => { kit.box( [ - 0.1, - 0.01, - 0.1 ], [ 0.1, 0.03, 0.1 ], { mat: 'signred', bevel: 0.012, cell: 0, lod: 2 } ); for ( const x of [ - 0.045, 0.045 ] ) for ( const z of [ - 0.045, 0.045 ] ) kit.at( [ x, 0, z ], () => kit.lathe( [ [ 0.032, 0.028 ], [ 0.032, 0 ] ], { axis: 'y', mat: 'dark', face: 1, seg: 10, lod: 0 } ) ); } );

	} );
	const top = s => along( ROWS, s )[ 2 ], low = s => along( ROWS, s )[ 3 ];
	// cover of the tail shaft along the top, aerials, beacon
	kit.tube( [ BREAK, 11, 12, 13, 14.2 ].map( s => [ 0, top( s ) - 0.055, s ] ), 0.085, { mat: 'plain', seg: 14, lod: 2 } ); for ( let i = 0; i < 5; i ++ ) kit.block( [ 0, top( 10.6 + i * 0.8 ) + 0.029, 10.6 + i * 0.8 ], [ 0.11, 0.01, 0.03 ], { mat: 'dark', bevel: 0.003, cell: 0, lod: 0 } );
	kit.at( [ 0, top( 11.55 ), 11.55 ], { pitch: 0.55 }, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.05, 0.035 ] ], { axis: 'y', mat: 'dark', seg: 10, lod: 1 } ); kit.prism( 'x', [ [ - 0.028, 0 ], [ 0.028, 0 ], [ 0.018, 0.62 ], [ - 0.018, 0.62 ] ], - 0.012, 0.012, { mat: 'plain', bevel: 0.004, cell: 0, lod: 2 } ); } );
	kit.prism( 'x', [ [ 10.42, top( 10.42 ) - 0.03 ], [ 10.56, top( 10.5 ) - 0.03 ], [ 10.72, top( 10.7 ) + 0.2 ], [ 10.62, top( 10.6 ) + 0.2 ] ], - 0.02, 0.02, { mat: 'plain', bevel: 0.006, cell: 0, lod: 2 } );
	kit.at( [ 0, top( 12.02 ) + 0.02, 12.02 ], () => { kit.lathe( [ [ - 0.03, 0.055 ], [ 0.03, 0.055 ] ], { axis: 'y', mat: 'plain', seg: 14, lod: 1 } ); kit.lathe( [ [ 0.03, 0.05 ], [ 0.08, 0.046 ], [ 0.1, 0.03 ], [ 0.105, 0 ] ], { axis: 'y', mat: 'red', seg: 14, lod: 1 } ); } );
	// below: long fairing of the Doppler aerials, hoop to lift the tail by, small blisters
	kit.skin( ( u, v ) => { const s = 9.98 + 0.86 * u, w = 0.2 * Math.sin( Math.PI * clamp( u, 0.03, 0.97 ) ) ** 0.35, a = ( 1 - v ) * Math.PI; return [ - Math.cos( a ) * w, low( Math.max( s, 10.1 ) ) + 0.02 - Math.sin( a ) * 0.075 * Math.sin( Math.PI * clamp( u, 0.02, 0.98 ) ) ** 0.5, s ]; }, [ 12, 8 ], 0.7, { mat: 'belly', lod: 2 } );
	kit.tube( [ [ 0, low( 11.3 ) + 0.03, 11.3 ], [ 0, low( 11.3 ) - 0.13, 11.28 ], [ 0, low( 11.82 ) - 0.14, 11.84 ], [ 0, low( 11.82 ) + 0.03, 11.82 ] ], 0.017, { mat: 'belly', round: 0.05, seg: 8, lod: 2 } ); for ( const s of [ 12.6, 13.4 ] ) kit.stand( [ 0, low( s ), s ], DOWN, () => kit.lathe( [ [ - 0.01, 0.06 ], [ 0.03, 0.05 ], [ 0.045, 0 ] ], { axis: 'y', mat: 'belly', seg: 12, lod: 1 } ) );
	// stabilisers with their joints; wires of the long range radio from their tips to the fuselage end in a stay on the boom
	kit.both( s => {

		const k = s > 0 ? 'r' : 'l', o = { lens: true }, q = ( v, x, f = 1 ) => foilPoint( STAB[ 0 ], STAB[ 1 ], v, x, f, o ); part( kit, 'stab_' + k, () => { kit.foil( STAB, { ...o, under: 'belly', cells: [ 8, 5 ] } ); for ( const t of [ 0.2, 0.5, 0.8 ] ) rivets( kit, q( t, 0.12 ), q( t, 0.92 ), 8, UP ); joint( kit, [ q( 0.12, 0.3 ), q( 1, 0.3 ) ] ); const e = q( 0.99, 0.5 ); kit.tube( [ [ e[ 0 ], e[ 1 ], e[ 2 ] - 0.2 ], [ e[ 0 ], e[ 1 ], e[ 2 ] + 0.2 ] ], 0.024, { mat: 'plain', seg: 8, lod: 1 } ); } );
		const e = q( 0.98, 0.1 ); kit.tube( [ [ e[ 0 ] * 0.99, e[ 1 ], e[ 2 ] ], side( 10.3, 2.3 ) ], 0.003, { mat: 'dark', seg: 3, lod: 1 } );

	} );
	// tail skid: two struts in front, one behind, a shoe
	kit.with( { flex: GIVE.skid }, () => { const J = [ 0, 0.93, 15.37 ], leg = ( a, b, r ) => { kit.tube( [ a, mix( a, b, 0.15 ), mix( a, b, 0.8 ), b ], t => t < 0.1 || t > 0.9 ? r * 0.6 : r, { mat: 'belly', seg: 9, lod: 2 } ); }; for ( const x of [ - 1, 1 ] ) leg( [ x * 0.17, 1.76, 14.8 ], J, 0.03 ); leg( [ 0, 1.82, 15.32 ], J, 0.036 ); kit.rod( J, [ 0, 0.86, 15.44 ], 0.02, { mat: 'steel', lod: 1 } ); kit.box( [ - 0.035, 0.835, 15.36 ], [ 0.035, 0.86, 15.56 ], { mat: 'steel', bevel: 0.008, cell: 0, lod: 2 } ); } );
	kit.polys( [ { v: [ [ - 0.09, 1.795, 15.22 ], [ 0.09, 1.795, 15.22 ], [ 0.09, 1.812, 15.46 ], [ - 0.09, 1.812, 15.46 ] ].map( ( [ x, y, s ] ) => [ x, low( s ) - 0.003, s ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } );

}

/** Fin, swept far back, with the gearboxes of the tail rotor: its hub stands on the left. */
function fin( kit ) {

	const q = finAt, X = u => u < 0.5 ? 0.4 * ( 2 * u ) ** 1.5 : 0.4 + 0.6 * ( 2 * u - 1 ); for ( const f of [ 1, - 1 ] ) kit.skin( ( u, v ) => q( v, X( f > 0 ? 1 - u : u ), f ), [ 10, 8 ], 2.4, { lod: 3 } );
	kit.polys( [ { v: [ 0.03, 0.4, 0.97, 0.97, 0.4, 0.03 ].map( ( x, i ) => q( 0.002, x, i < 3 ? 1 : - 1 ) ) } ], { bevel: 0, lod: 2 } );
	// rounded cap: the leading edge bends over into the tip
	kit.skin( ( u, v ) => { const x = 0.985 - 0.97 * u, a = v * Math.PI, p = q( 1, x ), h = 0.075 * Math.sin( Math.PI * Math.min( 1, x * 1.05 ) ) ** 0.7; return [ Math.cos( a ) * p[ 0 ], p[ 1 ] + Math.sin( a ) * h, p[ 2 ] ]; }, [ 12, 6 ], 0.6, { mat: 'plain', lod: 2 } );
	kit.both( s => { for ( const t of [ 0.22, 0.4, 0.56, 0.72, 0.88 ] ) rivets( kit, q( t, 0.12 ), q( t, 0.94 ), 13, OUT ); joint( kit, [ q( 0.16, 0.3 ), q( 0.95, 0.3 ) ] ); joint( kit, [ q( 0.2, 0.86 ), q( 0.97, 0.8 ) ] ); } );
	// intermediate gearbox: bulge at the foot, its louvres and slots on the right side
	{ const p = q( 0.72, 0.28 ); kit.stand( [ p[ 0 ], p[ 1 ], p[ 2 ] ], OUT, () => kit.grille( 0.2, 0.32, 9, { h: 0.012, rim: 0.014, mat: 'plain' } ), [ 0, 0.8, 0.6 ] ); for ( let i = 0; i < 3; i ++ ) { const r = q( 0.86 + i * 0.035, 0.16 + i * 0.01 ); kit.stand( r, OUT, () => { plaque( kit, 0.045, 0.06, 0.015, 0.003, 'inside' ); }, UP ); } }
	// gearbox of the tail rotor: bulb across the leading edge, tube to the hub on the left, cap on the right
	kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], { pitch: 0.4 }, () => kit.lathe( [ [ - 0.24, 0 ], [ - 0.22, 0.07 ], [ - 0.12, 0.15 ], [ 0.05, 0.19 ], [ 0.3, 0.16 ], [ 0.62, 0.02 ] ], { crease: 60, mat: 'plain', lod: 3 } ) );
	kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ - 0.58, 0 ], [ - 0.58, 0.11 ], [ - 0.42, 0.125 ], [ - 0.3, 0.16 ], [ - 0.05, 0.2 ] ], { axis: 'x', mat: 'plain', lod: 2 } ); kit.boltRing( [ - 0.575, 0, 0 ], LEFT, 0.09, 10, 0.009 ); kit.lathe( [ [ 0.1, 0.13 ], [ 0.17, 0.115 ], [ 0.2, 0.06 ], [ 0.21, 0 ] ], { axis: 'x', mat: 'plain', seg: 16, lod: 1 } ); } );
	const rear = q( 1, 1 ); kit.at( [ 0, rear[ 1 ], rear[ 2 ] - 0.005 ], () => kit.lathe( [ [ - 0.05, 0.03 ], [ 0.03, 0.028 ], [ 0.05, 0 ] ], { mat: 'lamp', seg: 12, lod: 1 } ) ); kit.tube( [ [ 0, rear[ 1 ] + 0.02, rear[ 2 ] - 0.04 ], [ 0, rear[ 1 ] + 0.02, rear[ 2 ] + 0.14 ] ], 0.004, { seg: 4, mat: 'dark', lod: 1 } );
	// what is left of the tail rotor: the end of its shaft, twisted off, and the rods that set its blades
	kit.stump( 'tail_rotor', () => kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ - 0.57, 0.06 ], [ - 0.63, 0.055 ], [ - 0.67, 0.035 ], [ - 0.672, 0 ] ], { axis: 'x', mat: 'steel', seg: 12, cell: 0, lod: 2 } ); for ( let i = 0; i < 5; i ++ ) kit.at( [ - 0.66, 0, 0 ], { pitch: i * 1.26 }, () => kit.box( [ - 0.03 - i * 0.008, 0.02, - 0.012 ], [ 0.02, 0.032, 0.012 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) ); kit.rod( [ - 0.58, 0.075, 0.03 ], [ - 0.75, 0.11, 0.05 ], 0.011, { mat: 'steel', seg: 6, lod: 1 } ); kit.rod( [ - 0.58, - 0.07, - 0.03 ], [ - 0.66, - 0.13, - 0.02 ], 0.011, { mat: 'steel', seg: 6, lod: 1 } ); } ) );

}

/**
 * Doors of the main wheels, shut, as [ s, y ] on the side of the fuselage; measured on 'Macedonian Air Force Mil Mi-24V Lofting-2.jpg' ( wheels up ). The front one goes with the strut, the rear one hangs open by its upper edge
 * while the wheels are down and lies on the skin again when they are up, with the round bulge for the wheel in it. AJAR: how far it opens.
 */
const LID = [ [ 6.98, 0.93 ], [ 7.7, 1.17 ], [ 7.97, 0.7 ], [ 7.06, 0.565 ] ], FORE = [ [ 6.41, 0.88 ], [ 6.9, 1.04 ], [ 7.06, 0.555 ], [ 6.27, 0.54 ] ], AJAR = 0.74;
function undercarriage( kit ) {

	const at = ( bone, fn ) => kit.on( bone, () => drawn( kit, fn ) ), far = ( a, b ) => kit.box( a, b, { mat: 'belly', bevel: 0, cell: 0, from: 3, lod: 3 } );          // far: upright strut as a plain box in the coarsest level
	for ( const s of [ - 1, 1 ] ) {

		const k = s > 0 ? 'r' : 'l', leg = \`main_leg_\${ k }\`, lid = \`main_door_\${ k }\`, bay = \`main_bay_\${ k }\`, half = fn => kit.mirrored( s, fn ), A = side( ...LID[ 0 ] ), B = side( ...LID[ 1 ] ), d = unit( sub( B, A ) );
		kit.bone( leg, { kind: 'fold', at: H( s * 0.6, 0.78, 6.95 ), axis: [ 0, 0, 1 ], angle: s * 1.25, by: [ 0, 0.25, 0.5 ], from: 0, to: 0.85, hide: true } ); kit.bone( lid, { kind: 'fold', at: H( s * A[ 0 ], A[ 1 ], A[ 2 ] ), axis: [ d[ 0 ], s * d[ 1 ], s * d[ 2 ] ], angle: - AJAR, from: 0.7, to: 1, shut: true } ); kit.bone( bay, { kind: 'fold', axis: OUT, from: 0.7, to: 1, hide: true } );          // bay: the dark opening, covered by the skin again when all is shut
		kit.piece( \`wheel_\${ k }\`, { bones: [ leg, lid ] } );
		at( leg, () => half( () => kit.with( { mat: 'belly' }, () => {

			// long arm from the belly outwards and aft, thick shock strut from the side of the fuselage, a thin rod behind them; they meet at the axle
			const J = [ 1.33, 0.4, 6.77 ]; far( [ 1.18, 0.4, 6.7 ], [ 1.32, 0.95, 6.84 ] );
			kit.tube( [ [ 0.6, 0.62, 6.16 ], [ 1.0, 0.5, 6.46 ], J ], 0.05, { seg: 12, lod: 2 } ); kit.rod( [ 0.78, 1.02, 7.0 ], mix( [ 0.78, 1.02, 7.0 ], J, 0.55 ), 0.062, { seg: 12, lod: 2 } ); kit.rod( mix( [ 0.78, 1.02, 7.0 ], J, 0.5 ), J, 0.04, { mat: 'steel', seg: 10, lod: 2 } ); kit.rod( [ 0.58, 0.6, 7.24 ], J, 0.026, { seg: 8, lod: 1 } );
			kit.rod( [ 1.26, 0.37, 6.77 ], [ 1.46, 0.36, 6.77 ], 0.052, { mat: 'steel', lod: 1 } ); kit.at( [ 1.42, 0.36, 6.77 ], () => kit.lathe( [ [ 0.03, 0.17 ], [ - 0.03, 0.15 ], [ - 0.03, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) ); kit.tube( [ [ 0.8, 0.9, 6.95 ], [ 1.04, 0.62, 6.93 ], [ 1.3, 0.43, 6.82 ] ], 0.011, { mat: 'black', round: 0.1, seg: 5, lod: 0 } );
			kit.at( [ 1.55, 0.36, 6.77 ], () => kit.tyre( 0.36, 0.27, { rim: 'rim', grooves: 1 } ) );
			// curved cover that goes with the strut, in front of it
			kit.skin( ( u, v ) => { const w = Math.min( 1, u / 0.42 ), l = Math.max( 0, ( u - 0.42 ) / 0.58 ), b = Math.max( 0, 1 - Math.abs( u - 0.42 ) / 0.16 ) ** 2 * 0.035, top = 1.0 - 0.1 * w - 0.13 * l, low = 0.62 - 0.1 * w + 0.05 * l; return [ 0.86 + 0.36 * w + 0.07 * l - b, top + ( low - top ) * v, 6.27 + 0.03 * w + 0.52 * l + b ]; }, [ 10, 3 ], 0.8, { double: true, lod: 2 } );

		} ) ) );
		at( lid, () => half( () => {

			// rear door, drawn shut: a piece of the skin itself, half an egg on its slanting part for the wheel, a thin rod that pulls it to
			const q = side( 7.66, 0.71 ), up = unit( sub( side( 7.66, 0.76 ), side( 7.66, 0.66 ) ) ), n = unit( cross( up, [ 0, 0, 1 ] ) );
			sheetIn( kit, LID, { lift: 0.007, thick: 0.014 } ); const y = p => along( ROWS, p[ 2 ] )[ 4 ];
			through( kit, t => { if ( len( cross( sub( t[ 1 ][ 0 ], t[ 0 ][ 0 ] ), sub( t[ 2 ][ 0 ], t[ 0 ][ 0 ] ) ) ) < 1e-5 ) return []; if ( kit.level > 1 ) return null; const m = mul( add( add( t[ 0 ][ 0 ], t[ 1 ][ 0 ] ), t[ 2 ][ 0 ] ), 1 / 3 ), h = y( m ); return halves( t, [ 0, 1, - h ] ).map( ( p, i ) => { if ( p && ! i ) p.mat = 'paint'; return p; } ).filter( p => p ); }, () => kit.skin( ( u, v ) => { const a = u * TAU, g = v * 1.72, r = Math.sin( Math.max( g, 0.002 ) ); return mad( mad( mad( q, [ 0, 0, 1 ], Math.cos( a ) * r * 0.3 ), up, Math.sin( a ) * r * 0.26 ), n, Math.cos( g ) * 0.22 ); }, [ 20, 7 ], 0.6, { wrapU: true, mat: 'belly', lod: 2 } ) );
			const far = LID.map( p => mad( side( ...p ), n, - 0.01 ) ); for ( const l of [ 2, 3 ] ) kit.polys( [ { v: far }, { v: far.slice().reverse() } ].slice( l === 2 ? 1 : 0 ), { mat: 'belly', bevel: 0, cell: 0, from: l, lod: l } );
			kit.rod( side( 7.2, 0.75 ), about( [ 0.55, 0.75, 7.2 ], A, d, - AJAR ), 0.014, { mat: 'steel', seg: 6, lod: 1 } );

		} ) );
		kit.on( 'hull', () => drawn( kit, () => half( () => {

			// joints round both doors
			seams( kit, [ ...LID, LID[ 0 ] ] ); seams( kit, [ FORE[ 2 ], FORE[ 3 ], FORE[ 0 ], FORE[ 1 ], LID[ 0 ] ] );

		} ) ) );
		kit.on( bay, () => drawn( kit, () => half( () => {

			// opening of the wheel bay in the lower corner of the fuselage; its shade is fixed, nothing of it may stay on the skin
			kit.maybe( 1, () => kit.with( { ao: 0.3 }, () => { for ( const p of [ LID, FORE ] ) sheetIn( kit, p, { mat: 'inside', lod: 1 } ); sheetIn( kit, [ FORE[ 0 ], LID[ 1 ], LID[ 2 ], FORE[ 3 ] ], { mat: 'inside', from: 2 } ); } ) );
			kit.stump( \`wheel_\${ k }\`, () => { kit.tube( [ [ 0.6, 0.62, 6.16 ], [ 0.82, 0.56, 6.32 ] ], 0.05, { mat: 'belly', seg: 9, lod: 2 } ); ragged( kit, [ 0.82, 0.6, 6.3 ], [ 0.84, 0.51, 6.35 ], [ 1, - 0.2, 0.6 ], UP, { deep: 0.07, n: 4, seed: 3, mat: 'steel' } ); kit.rod( [ 0.78, 1.02, 7.0 ], [ 0.9, 0.89, 6.96 ], 0.06, { mat: 'belly', lod: 1 } ); wires( kit, [ 0.88, 0.92, 6.95 ], [ 0.6, - 1, 0 ], { n: 2, long: 0.34, seed: 6 + s, r: 0.011 } ); } );

		} ) ) );

	}
	// nose wheels: a pair on one leg, two stays behind it, a door with a saw edge in front. They fold aft and stay half outside, the door trails in front of them ( same photograph )
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0, 0.62, 2.52 ), axis: OUT, angle: - 1.72, by: [ 0, 0, 0.08 ], from: 0, to: 0.9 } ); kit.bone( 'nose_door', { kind: 'fold', at: H( 0, 0.56, 2.15 ), axis: OUT, angle: - 1.35, by: [ 0, 0, 0.1 ], from: 0.5, to: 1 } ); kit.piece( 'wheel_n', { bones: [ 'nose_leg', 'nose_door' ] } );
	at( 'nose_leg', () => kit.with( { mat: 'belly' }, () => {

		far( [ - 0.04, 0.24, 2.36 ], [ 0.04, 0.62, 2.46 ] ); kit.rod( [ 0, 0.68, 2.5 ], [ 0, 0.4, 2.44 ], 0.048, { seg: 12, lod: 2 } ); kit.rod( [ 0, 0.44, 2.45 ], [ 0, 0.24, 2.4 ], 0.034, { mat: 'steel', seg: 10, lod: 2 } ); for ( const x of [ - 1, 1 ] ) kit.rod( [ 0, 0.44, 2.45 ], [ x * 0.13, 0.6, 2.95 ], 0.018, { seg: 8, lod: 1 } );
		kit.tube( [ [ 0, 0.46, 2.4 ], [ 0, 0.4, 2.28 ], [ 0, 0.27, 2.36 ] ], 0.014, { seg: 6, lod: 1 } ); kit.rod( [ - 0.1, 0.24, 2.38 ], [ 0.1, 0.24, 2.38 ], 0.032, { mat: 'steel', lod: 1 } ); for ( const x of [ - 0.135, 0.135 ] ) kit.at( [ x, 0.24, 2.38 ], () => kit.tyre( 0.24, 0.15, { rim: 'rim', grooves: 0 } ) );

	} ) );
	at( 'nose_door', () => { for ( const l of [ 0, 2 ] ) kit.polys( [ 1, - 1 ].map( s => { const v = [ [ 2.13, 0.555 ], [ 2.36, 0.56 ], [ 2.33, 0.46 ], [ 2.25, 0.47 ], [ 2.2, 0.42 ], [ 2.12, 0.42 ], [ 2.04, 0.37 ], [ 1.98, 0.42 ] ].filter( ( _, i ) => ! l || [ 0, 1, 4, 6, 7 ].includes( i ) ).map( ( [ q, y ] ) => [ s * 0.17 - ( 0.56 - y ) * s * - 0.2, y, q ] ); return [ { v }, { v: v.slice().reverse() } ]; } ).flat(), { mat: 'belly', bevel: 0, cell: 0, from: l, lod: l || 1 } ); } );
	kit.on( 'hull', () => drawn( kit, () => {

		const y = s => along( ROWS, s )[ 3 ] - 0.003; kit.polys( [ { v: [ [ - 0.23, y( 2.2 ), 2.2 ], [ 0.23, y( 2.2 ), 2.2 ], [ 0.23, y( 3.4 ), 3.4 ], [ - 0.23, y( 3.4 ), 3.4 ] ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		kit.stump( 'wheel_n', () => { kit.tube( [ [ 0, 0.68, 2.5 ], [ 0.01, 0.47, 2.47 ] ], 0.048, { mat: 'belly', seg: 9, lod: 2 } ); ragged( kit, [ - 0.04, 0.47, 2.46 ], [ 0.05, 0.47, 2.48 ], DOWN, OUT, { deep: 0.07, n: 4, seed: 2, mat: 'steel' } ); wires( kit, [ 0.03, 0.52, 2.5 ], [ 0.3, - 1, 0.3 ], { n: 2, long: 0.25, seed: 5 } ); } );

	} ) );

}

/** Rocket pod B-8V20, 1.7 m long, middle at the origin, front towards -z: an ogive that cuts fifteen tubes obliquely, in two rings that alternate; the other five stand out of it round a small cone. */
const OGIVE = [ [ 0.13, - 0.72 ], [ 0.165, - 0.655 ], [ 0.2, - 0.57 ], [ 0.23, - 0.46 ], [ 0.25, - 0.34 ], [ 0.26, - 0.2 ] ];
function pod( kit ) {

	const at = q => along( OGIVE, clamp( q, 0.13, 0.26 ) )[ 1 ]; kit.lathe( [ [ 0.85, 0 ], [ 0.85, 0.15 ], [ 0.8, 0.2 ], [ 0.62, 0.26 ], ...OGIVE.map( ( [ q, z ] ) => [ z, q ] ).reverse(), [ - 0.72, 0 ] ], { lod: 1, crease: 35, seg: 24, cell: 0.8, mat: 'gungrey' } ); kit.lathe( [ [ 0.85, 0 ], [ 0.7, 0.24 ], [ - 0.3, 0.255 ], [ - 0.72, 0.13 ], [ - 0.72, 0 ] ], { from: 2, lod: 3, seg: 25, cell: 0, crease: 50, mat: 'gungrey' } );
	for ( const z of [ - 0.17, 0.2, 0.6 ] ) kit.lathe( [ [ z + 0.01, 0.2625 ], [ z - 0.01, 0.2625 ] ], { mat: 'gungrey', seg: 24, lod: 0, cell: 0 } ); kit.lathe( [ [ - 0.7, 0.12 ], [ - 0.84, 0.12 ], [ - 0.84, 0 ] ], { from: 2, lod: 2, seg: 20, cell: 0, mat: 'dark' } );
	/** Mouth of a tube whose middle lies at q from the axis, on the ogive. */
	const hole = ( q, n ) => { const point = ( x, y ) => { const d = Math.hypot( x, y ), e = 0.01, k = ( at( d + e ) - at( d - e ) ) / ( 2 * e ), N = unit( [ x / d * k, y / d * k, - 1 ] ); return mad( [ x, y, at( d ) ], N, 0.004 ); }, rim = Array.from( { length: n }, ( _, i ) => { const a = i / n * TAU; return point( Math.sin( a ) * 0.037, q + Math.cos( a ) * 0.037 ); } ), c = point( 0, q ); return rim.map( ( p, i ) => ( { v: [ c, p, rim[ ( i + 1 ) % n ] ] } ) ); };
	for ( let i = 0; i < 15; i ++ ) { const q = i % 2 ? 0.17 : 0.218; kit.at( [ 0, 0, 0 ], { roll: i / 15 * TAU + 0.1 }, () => kit.stamp( 'oblique tube 80 ' + q, () => { kit.polys( hole( q, 12 ), { mat: 'inside', bevel: 0, cell: 0, lod: 0 } ); kit.polys( hole( q, 5 ), { mat: 'inside', bevel: 0, cell: 0, from: 1, lod: 1 } ); } ) ); }
	for ( let i = 0; i < 5; i ++ ) kit.at( [ Math.sin( i / 5 * TAU ) * 0.08, Math.cos( i / 5 * TAU ) * 0.08, 0 ], () => kit.stamp( 'rocket tube 80', () => { kit.lathe( [ [ - 0.7, 0.0435 ], [ - 0.88, 0.0435 ], [ - 0.88, 0.0395 ] ], { mat: 'gungrey', seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ - 0.88, 0.0395 ], [ - 0.76, 0.0395 ] ], { mat: 'inside', inside: true, seg: 12, lod: 0, cell: 0 } ); kit.lathe( [ [ - 0.76, 0.04 ], [ - 0.76, 0 ] ], { mat: 'inside', face: - 1, seg: 12, lod: 0, cell: 0 } ); kit.lathe( [ [ - 0.879, 0.04 ], [ - 0.879, 0 ] ], { mat: 'inside', face: - 1, seg: 12, from: 1, lod: 1, cell: 0 } ); } ) );
	kit.lathe( [ [ - 0.7, 0.045 ], [ - 0.84, 0.03 ], [ - 0.9, 0 ] ], { mat: 'gungrey', seg: 10, lod: 0, cell: 0 } );

}
/** Heavy pod with five 122 mm rockets: 3.5 m long, middle at the origin. nth: which of the two pods; each nose goes with its rocket and leaves the dark tube behind. */
function heavyPod( kit, nth ) {

	const r = 0.205, L = 1.75; kit.lathe( [ [ L, 0 ], [ L, 0.09 ], [ L - 0.42, r ], [ - L + 0.24, r ], [ - L + 0.05, r * 0.93 ], [ - L + 0.05, 0 ] ], { lod: 2, crease: 40, mat: 'store', cell: 0 } ); for ( const z of [ - 1.45, 0.28 ] ) kit.lathe( [ [ z + 0.025, r ], [ z + 0.02, r + 0.007 ], [ z - 0.02, r + 0.007 ], [ z - 0.025, r ] ], { mat: 'store', lod: 1 } );
	for ( let i = 0; i < 5; i ++ ) kit.at( [ Math.sin( i / 5 * TAU ) * 0.115, Math.cos( i / 5 * TAU ) * 0.115, 0 ], () => {

		kit.stamp( 'rocket tube 122', () => { kit.lathe( [ [ - L + 0.05, 0.068 ], [ - L - 0.03, 0.068 ], [ - L - 0.03, 0.062 ] ], { mat: 'store', seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ - L - 0.03, 0.062 ], [ - L + 0.045, 0.062 ] ], { mat: 'inside', inside: true, seg: 14, lod: 0, cell: 0 } ); kit.lathe( [ [ - L + 0.045, 0.063 ], [ - L + 0.045, 0 ] ], { mat: 'inside', face: - 1, seg: 14, lod: 0, cell: 0 } ); kit.lathe( [ [ - L - 0.029, 0.063 ], [ - L - 0.029, 0 ] ], { mat: 'inside', face: - 1, seg: 14, from: 1, lod: 1, cell: 0 } ); } );
		kit.store( 's8', i * 2 + nth, () => kit.stamp( 'rocket nose 122', () => kit.lathe( [ [ - L + 0.02, 0.062 ], [ - L - 0.06, 0.045 ], [ - L - 0.1, 0.02 ], [ - L - 0.105, 0 ] ], { mat: 'gungrey', seg: 12, lod: 1, cell: 0 } ) ) );

	} );

}
/** Bomb of 250 kg with high drag nose ring and box of fins ( FAB-250 M-62 ), middle at the origin. */
function bomb( kit ) {

	kit.lathe( [ [ 1.0, 0 ], [ 0.98, 0.04 ], [ 0.55, 0.112 ], [ 0.15, 0.1625 ], [ - 0.62, 0.1625 ], [ - 0.82, 0.135 ], [ - 0.98, 0.075 ], [ - 1.03, 0.045 ], [ - 1.05, 0 ] ], { mat: 'gungrey', crease: 30, seg: 20, lod: 1, cell: 0 } ); kit.lathe( [ [ 1.0, 0 ], [ 0.15, 0.1625 ], [ - 0.62, 0.1625 ], [ - 1.04, 0 ] ], { mat: 'gungrey', crease: 60, seg: 19, from: 2, lod: 2, cell: 0 } ); kit.lathe( [ [ - 0.86, 0.13 ], [ - 0.88, 0.15 ], [ - 0.9, 0.12 ] ], { mat: 'gungrey', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) * Math.PI / 2 }, () => kit.prism( 'x', [ [ 0.52, 0.1 ], [ 0.72, 0.2 ], [ 1.02, 0.2 ], [ 1.0, 0.03 ] ], - 0.004, 0.004, { mat: 'gungrey', bevel: 0, cell: 0, lod: 2 } ) ); kit.lathe( [ [ 1.02, 0.2 ], [ 0.86, 0.2 ] ], { mat: 'gungrey', seg: 16, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.861, 0.198 ], [ 1.019, 0.198 ] ], { mat: 'dark', inside: true, seg: 16, lod: 1, cell: 0 } );
	for ( const z of [ - 0.125, 0.125 ] ) kit.block( [ 0, 0.17, z ], [ 0.03, 0.05, 0.05 ], { mat: 'steel', bevel: 0.006, cell: 0, lod: 1 } );

}
/** Launch tube of a missile, 1.83 m long, front at the origin: it stays on its rail, the lid flies off with the missile. */
function launchTube( kit, newer ) {

	const r = 0.066; kit.lathe( [ [ 1.83, 0 ], [ 1.83, r * 0.9 ], [ 1.8, r ], [ 0, r ] ], { mat: newer ? 'store' : 'tube', crease: 50, seg: 18, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.012, r ], [ 0.012, 0 ] ], { mat: 'inside', face: - 1, seg: 8, lod: 1, cell: 0 } );
	for ( const [ z, w, t ] of [ [ 0.05, 0.05, 0.012 ], [ 1.74, 0.06, 0.012 ] ] ) kit.lathe( [ [ z + w, r ], [ z + w - 0.004, r + t ], [ z - w + 0.004, r + t ], [ z - w, r ] ], { mat: newer ? 'store' : 'tube', seg: 13, lod: 0, cell: 0 } ); for ( const z of [ 0.3, 0.86, 1.42 ] ) kit.lathe( [ [ z + 0.02, r + 0.002 ], [ z - 0.02, r + 0.002 ] ], { mat: 'dark', seg: 16, lod: 0, cell: 0 } ); for ( const z of newer ? [ 0.44, 0.5 ] : [ 0.44 ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: newer ? 'black' : 'yellow', seg: 16, lod: 0, cell: 0 } );
	kit.tube( [ [ 0, r + 0.012, 0.12 ], [ 0, r + 0.014, 1.68 ] ], 0.01, { mat: 'dark', seg: 5, lod: 0 } );

}

/** What can hang on the two pylons of a wing and on its tip, src/sim/loadouts.js: the first of each is what the aircraft usually carries, the others do without the coarsest level. */
const HANG = { inner: [ 1.78, 1.14, 5.5, 1.05 ], outer: [ 2.4, 1.01, 5.46, 0.93 ] }, TILT = { pylon: 0.062, tube: 0.099 };          // x, middle and front of the rocket pod, middle of the bomb; everything under the wings looks up a little
/** Underside of a pylon at s. */
const belowPylon = ( slot, s ) => ( slot === 'inner' ? 1.345 : 1.21 ) - 0.062 * ( s - 6.08 );
function station( kit, slot, side0 ) {

	const rare = fn => kit.with( { cap: 2 }, fn ), n = side0 > 0 ? 1 : 0;
	if ( slot === 'rails' ) { for ( const [ option, newer ] of [ [ 'shturm', false ], [ 'ataka', true ] ] ) kit.fit( slot, option, () => { const draw = () => [ 3.06, 3.42 ].forEach( ( x, j ) => kit.at( [ x, 0.862, 5.82 ], { pitch: TILT.tube }, () => { kit.stamp( 'launch tube ' + option, () => launchTube( kit, newer ) ); kit.store( 'shturm', j * 2 + n, () => kit.stamp( 'launch lid ' + option, () => kit.lathe( [ [ 0, 0.066 ], [ - 0.03, 0.064 ], [ - 0.045, 0.05 ], [ - 0.05, 0 ] ], { mat: newer ? 'dark' : 'radome', crease: 40, seg: 14, lod: 2, cell: 0 } ) ) ); } ) ); if ( newer ) rare( draw ); else { draw(); for ( const x of [ 3.06, 3.42 ] ) kit.box( [ x - 0.06, 0.71, 5.85 ], [ x + 0.06, 0.83, 7.66 ], { mat: 'tube', bevel: 0, cell: 0, from: 3, lod: 3 } ); } } ); return; }
	const [ x, y, z, yb ] = HANG[ slot ], lug = ( h, ...at ) => at.forEach( q => kit.box( [ x - 0.03, h, q - 0.04 ], [ x + 0.03, belowPylon( slot, q ) + 0.01, q + 0.04 ], { mat: 'steel', bevel: 0.006, cell: 0, lod: 1 } ) ); kit.fit( slot, 's8', () => { kit.at( [ x, y, z ], { pitch: TILT.pylon }, () => kit.at( [ 0, 0, 0.88 ], () => pod( kit ) ) ); lug( y + 0.15, 6.45, 6.85 ); } ); kit.fit( slot, 'fab250', () => rare( () => kit.store( 'fab250', n, () => kit.at( [ x, yb, 6.7 ], () => kit.stamp( 'bomb 250', () => { bomb( kit ); kit.box( [ - 0.03, 0.14, - 0.17 ], [ 0.03, 0.235, 0.17 ], { mat: 'steel', bevel: 0.006, cell: 0, lod: 1 } ); } ) ) ) ) );
	if ( slot === 'inner' ) kit.fit( slot, 's13', () => rare( () => { kit.at( [ x, 1.055, 6.9 ], { pitch: TILT.pylon }, () => heavyPod( kit, n ) ); lug( 1.2, 6.6, 7.0 ); } ) );

}

function wings( kit ) {

	const sheet = ( v0, v1, [ nu, nv ] ) => {

		// the colour of the upper side goes round the thick nose onto the first four per cent of the underside
		kit.skin( ( u, v ) => { const q = v0 + ( v1 - v0 ) * v; return u < 0.2 ? wingAt( q, 0.045 * ( 1 - u / 0.2 ) ** 1.6, - 1 ) : u < 0.6 ? wingAt( q, 0.4 * ( ( u - 0.2 ) / 0.4 ) ** 1.6, 1 ) : wingAt( q, 0.4 + 0.6 * ( u - 0.6 ) / 0.4, 1 ); }, [ nu, nv ], 1.6, { lod: 3 } );
		kit.skin( ( u, v ) => wingAt( v1 + ( v0 - v1 ) * v, u < 0.5 ? 0.045 + 0.355 * ( 2 * u ) ** 1.3 : 0.4 + 0.6 * ( 2 * u - 1 ), - 1 ), [ nu * 0.7, nv ], 1.6, { mat: 'belly', lod: 3 } );

	}, top = unit( [ 0.25, 1, LEAN ] );
	const row = ( t, f = 1 ) => rivets( kit, wingAt( t, 0.12, f ), wingAt( t, 0.93, f ), 13, f > 0 ? top : mul( top, - 1 ) ), line = ( a, b, x ) => joint( kit, [ wingAt( a, x, 1 ), wingAt( b, x, 1 ) ] );
	kit.both( () => { sheet( 0, BROKEN, [ 10, 3 ] ); row( 0.2 ); joint( kit, [ 0.03, 0.12, 0.3, 0.6, 0.97 ].map( x => wingAt( 0.262 - 0.03 * x, x, 1 ) ) );
		// collar that leads the wing into the side of the fuselage
		const rim = u => u < 0.5 ? [ 1 - 2 * u, 1 ] : [ 2 * u - 1, - 1 ], on = ( u, v ) => { const [ q, f ] = rim( u ), x = 0.01 + 0.98 * q ** 1.6; return wingAt( v, x, f ); };
		kit.skin( ( w, v ) => { const u = 1 - w, p = on( u, 0.14 ), q = on( u, 0.1 ), [ x, f ] = rim( u ), out = 0.075 * Math.min( 1, x * 2.2 + 0.55 ), y = q[ 1 ] + f * out * Math.min( 1, x * 4 ), z = q[ 2 ] - 0.05 * Math.max( 0, 1 - x * 3 ), r = [ side( z, y )[ 0 ] - 0.012, y, z ], k = v * v; return mix( mix( r, [ q[ 0 ], q[ 1 ] + f * out * 0.25, q[ 2 ] - 0.012 * Math.max( 0, 1 - x * 3 ) ], v ), mix( q, p, v ), k ); }, [ 18, 4 ], 1.2, { mat: 'plain', lod: 1 } ); } );
	kit.both( side0 => part( kit, side0 > 0 ? 'wing_r' : 'wing_l', () => {

		const k = side0 > 0 ? 'r' : 'l'; sheet( BROKEN, 1, [ 10, 7 ] ); { const q = wingRim( 1 ); kit.polys( [ { v: q.slice().reverse() } ], { mat: 'plain', bevel: 0, cell: 0, lod: 2 } ); }
		for ( const t of [ 0.4, 0.56, 0.72, 0.9 ] ) { row( t ); } row( 0.56, - 1 ); line( BROKEN, 0.98, 0.1 );
		part( kit, 'tip_' + k, () => {

			// plate that hangs down from the tip, one skin with the wing; at its foot two cross arms and on them a tube on either side
			kit.stand( [ 3.268, 1.34, 6.5 ], OUT, () => kit.lathe( [ [ - 0.01, 0.04 ], [ 0.012, 0.036 ], [ 0.035, 0.022 ], [ 0.042, 0 ] ], { axis: 'y', mat: side0 < 0 ? 'red' : 'rim', seg: 12, lod: 1 } ) );
			const edge = x => wingAt( 1, clamp( x, 0.02, 0.98 ), 0 ), leaf = ( x, v, f ) => { const e = edge( x ), h = 0.028 * Math.min( 1, ( x / 0.18 ) ** 0.6, ( ( 1 - x ) / 0.45 ) ** 0.8 ) + 0.002, b = [ 3.24, 0.72, 6.3 + 0.76 * x ]; return [ 3.24 + f * h, e[ 1 ] + ( b[ 1 ] - e[ 1 ] ) * v, e[ 2 ] - 0.03 + 0.05 * x + ( b[ 2 ] - e[ 2 ] + 0.03 - 0.05 * x ) * Math.min( 1, v * 1.6 ) ]; };
			for ( const f of [ 1, - 1 ] ) kit.skin( ( u, v ) => leaf( ( f > 0 ? u : 1 - u ) ** 1.3, v, f ), [ 8, 4 ], 0.9, { lod: 3 } ); kit.tube( [ 0.02, 0.25, 0.6, 0.97 ].map( x => { const e = edge( x ); return [ 3.25, e[ 1 ] - 0.004, e[ 2 ] ]; } ), t => 0.036 - 0.024 * t, { mat: 'plain', seg: 9, lod: 1 } );
			kit.at( [ 0, 0.72, 6.65 ], { pitch: TILT.tube }, () => { for ( const z of [ - 0.3, 0.32 ] ) { kit.box( [ 2.99, - 0.02, z - 0.03 ], [ 3.49, 0.02, z + 0.03 ], { mat: 'plain', bevel: 0.01, cell: 0, lod: 2 } ); for ( const x of [ 3.06, 3.42 ] ) kit.box( [ x - 0.045, 0.012, z - 0.05 ], [ x + 0.045, 0.034, z + 0.05 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); } kit.box( [ 3.2, - 0.035, - 0.55 ], [ 3.28, 0.005, 0.47 ], { mat: 'plain', bevel: 0.01, cell: 0, lod: 1 } ); } );
			if ( side0 < 0 ) kit.at( [ 3.24, 1.49, 6.2 ], { pitch: - 0.12 }, () => { kit.lathe( [ [ 0.45, 0 ], [ 0.3, 0.05 ], [ 0.1, 0.078 ], [ - 0.28, 0.078 ], [ - 0.32, 0.07 ], [ - 0.32, 0.045 ] ], { mat: 'plain', crease: 40, seg: 16, lod: 2 } ); kit.lathe( [ [ - 0.315, 0.05 ], [ - 0.315, 0 ] ], { mat: 'glass', face: - 1, seg: 14, lod: 1 } ); kit.at( [ 0.07, - 0.01, - 0.1 ], () => kit.lathe( [ [ - 0.09, 0 ], [ - 0.07, 0.03 ], [ 0.05, 0.03 ], [ 0.1, 0 ] ], { mat: 'plain', seg: 10, lod: 1 } ) ); } );
			station( kit, 'rails', side0 );

		} );
		// pylons: a flat beam that looks up a little, over it a hood: in front it runs up to a point under the leading edge, behind it grows out of the upper side of the wing
		for ( const slot of [ 'inner', 'outer' ] ) part( kit, \`\${ slot }_\${ k }\`, () => {

			const [ x ] = HANG[ slot ], F = slot === 'inner' ? 6.12 : 6.05, v = spanAt( x ), rib0 = ribBetween( WING[ 0 ], WING[ 1 ], v ), lead = rib0.at[ 2 ], end = lead + rib0.chord, low = s => belowPylon( slot, s ), mid = s => low( s ) + 0.185;
			kit.tubular( [ [ F, 0.08 ], [ F + 0.04, 0.09 ], [ 7.05, 0.09 ], [ 7.5, 0.05 ], [ 7.56, 0.03 ] ].map( ( [ s, w ] ) => ( { z: s, pts: [ [ w, mid( s ) ], [ w, low( s ) ], [ - w, low( s ) ], [ - w, mid( s ) ] ].map( ( [ a, b ] ) => [ x + a, b ] ) } ) ), { round: 0.012, step: 0.6, arcs: [ 1, 0, 0, 0 ], mat: 'gungrey', lod: 3 } ); kit.polys( [ [ F, 0.08, 1 ], [ 7.56, 0.03, - 1 ] ].map( ( [ s, w, d ] ) => { const q = [ [ x - w, low( s ), s ], [ x - w, mid( s ), s ], [ x + w, mid( s ), s ], [ x + w, low( s ), s ] ]; return { v: d > 0 ? q : q.reverse() }; } ), { mat: 'gungrey', bevel: 0, cell: 0, lod: 2 } );
			const over = s => wingAt( v, clamp( ( s - lead ) / rib0.chord, 0.01, 0.99 ), 1 )[ 1 ], under = s => wingAt( v, clamp( ( s - lead ) / rib0.chord, 0.01, 0.99 ), - 1 )[ 1 ], hood = ( rows, mat ) => kit.tubular( rows.map( ( [ s, w, top, a ] ) => ( { z: s, pts: [ [ x + a, top ], [ x + w, mid( s ) ], [ x - w, mid( s ) ], [ x - a, top ] ] } ) ), { round: 0.03, step: 0.5, arcs: [ 2, 0, 0, 0 ], mat, matOf: ( b, f ) => f === 1 ? null : undefined, lod: 2 } );
			hood( [ [ F, 0.08, mid( F ) + 0.012, 0.075 ], [ lead + 0.02, 0.09, under( lead + 0.02 ) + 0.03, 0.02 ], [ lead + 0.22, 0.09, under( lead + 0.22 ) + 0.02, 0.05 ], [ end - 0.2, 0.09, under( end - 0.2 ) + 0.02, 0.07 ], [ end - 0.02, 0.085, under( end - 0.02 ) + 0.02, 0.07 ] ], 'belly' );
			hood( [ [ end - 0.42, 0.09, over( end - 0.42 ) - 0.02, 0.05 ], [ end - 0.26, 0.09, over( end - 0.26 ) + 0.022, 0.055 ], [ end - 0.08, 0.085, over( end - 0.08 ) + 0.028, 0.045 ], [ 7.4, 0.055, mid( 7.4 ) + 0.075, 0.03 ], [ 7.57, 0.032, mid( 7.57 ) + 0.045, 0.02 ] ], 'plain' ); kit.polys( [ { v: [ [ x + 0.032, mid( 7.57 ), 7.57 ], [ x + 0.02, mid( 7.57 ) + 0.045, 7.57 ], [ x - 0.02, mid( 7.57 ) + 0.045, 7.57 ], [ x - 0.032, mid( 7.57 ), 7.57 ] ] } ], { mat: 'plain', bevel: 0, cell: 0, lod: 1 } );
			for ( const s of [ 6.4, 7.02 ] ) kit.box( [ x - 0.13, low( s ) - 0.025, s - 0.03 ], [ x + 0.13, low( s ) + 0.02, s + 0.03 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } );
			for ( const d of [ - 1, 1 ] ) { for ( const s of [ F + 0.55, F + 0.8 ] ) kit.stand( [ x + d * 0.0905, low( s ) + 0.09, s ], [ d, 0, 0 ], () => { kit.lathe( [ [ 0.001, 0.014 ], [ 0.001, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 8, lod: 0, cell: 0 } ); } ); kit.stand( [ x + d * 0.0905, low( F + 0.25 ) + 0.095, F + 0.25 ], [ d, 0, 0 ], () => hoop( kit, 0.16, 0.12, 0.055, 0.0005, 0.003, 'seam', 0 ) ); }
			station( kit, slot, side0 );

		} );

	} ) );

}

/** Under the nose: rounded cheeks behind the gun, on the right the housing of the missile sight, on the left the pod of the aerial that steers the missiles. */
function underNose( kit ) {

	for ( const x of [ - 1, 1 ] ) kit.mirrored( x, () => { const q = [ [ 0.665, 0.34, 0.79, 0.2, 0.2 ], [ 0.7, 0.345, 0.79, 0.24, 0.228 ], [ 1.2, 0.35, 0.8, 0.258, 0.238 ], [ 1.6, 0.36, 0.83, 0.225, 0.2 ], [ 1.95, 0.37, 0.86, 0.15, 0.13 ], [ 2.2, 0.38, 0.88, 0.05, 0.04 ] ].map( ( [ s, ...a ] ) => ringAt( s, ...a, 0.75 ) ); kit.tubular( q, { round: 0.13, step: 0.35, mat: 'belly', lod: 1 } ); kit.box( [ 0.14, 0.58, 0.68 ], [ 0.58, 1.0, 1.8 ], { mat: 'belly', bevel: 0, cell: 0, from: 2, lod: 3 } ); kit.polys( [ { v: q[ 0 ].pts.map( p => [ ...p, 0.665 ] ) } ], { mat: 'belly', bevel: 0, cell: 0, lod: 1 } ); } );
	part( kit, 'optic', () => {

		// a bulge that runs out to the rear, a box with a flat front below it; its shutters stand open beside the window
		kit.tubular( [ ringAt( 0.84, 0.43, 0.6, 0.19, 0.17, 0.5 ), ringAt( 0.92, 0.43, 0.6, 0.215, 0.215, 0.5 ), ringAt( 1.5, 0.43, 0.6, 0.215, 0.22, 0.5 ), ringAt( 1.8, 0.41, 0.68, 0.17, 0.16, 0.5 ), ringAt( 2.08, 0.38, 0.76, 0.08, 0.06, 0.5 ) ], { round: 0.12, step: 0.25, mat: 'belly', lod: 2 } ); kit.polys( [ { v: ringAt( 0.84, 0.43, 0.6, 0.19, 0.17, 0.5 ).pts.map( p => [ ...p, 0.84 ] ) } ], { mat: 'belly', bevel: 0, cell: 0, lod: 2 } );
		kit.prism( 'x', [ [ 0.82, 0.23 ], [ 0.82, 0.56 ], [ 1.62, 0.56 ], [ 1.62, 0.32 ], [ 1.5, 0.23 ] ], 0.26, 0.6, { mat: 'belly', bevel: 0.02, cell: 0.3, lod: 3 } );
		kit.box( [ 0.29, 0.29, 0.808 ], [ 0.57, 0.5, 0.83 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 2 } ); kit.box( [ 0.305, 0.305, 0.803 ], [ 0.555, 0.485, 0.812 ], { mat: 'glass', bevel: 0, cell: 0, lod: 2 } ); for ( const x of [ 0.245, 0.615 ] ) kit.box( [ x - 0.006, 0.27, 0.7 ], [ x + 0.006, 0.52, 0.82 ], { mat: 'belly', bevel: 0, cell: 0, lod: 1 } );
		kit.box( [ 0.595, 0.45, 0.86 ], [ 0.62, 0.475, 1.56 ], { mat: 'belly', bevel: 0.006, cell: 0, lod: 1 } ); kit.stand( [ 0.601, 0.36, 1.2 ], OUT, () => door( kit, 0.5, 0.15, { mat: 'belly', bolts: 0.08 } ), UP ); kit.boltRow( [ 0.602, 0.27, 0.9 ], [ 0.602, 0.27, 1.45 ], 9, OUT, 0.006, { mat: 'belly' } );

	} );
	part( kit, 'aerial', () => {

		kit.at( [ - 0.4, 0.42, 0 ], () => { kit.lathe( [ [ 1.22, 0 ], [ 1.16, 0.06 ], [ 1.0, 0.118 ], [ 0.84, 0.135 ], [ 0.72, 0.132 ] ], { mat: 'belly', crease: 60, lod: 3 } ); kit.lathe( [ [ 0.72, 0.13 ], [ 0.62, 0.126 ], [ 0.55, 0.098 ], [ 0.51, 0.055 ], [ 0.497, 0 ] ], { mat: 'black', crease: 60, lod: 3 } ); } );
		kit.prism( 'x', [ [ 0.8, 0.5 ], [ 0.74, 0.66 ], [ 1.1, 0.66 ], [ 1.05, 0.5 ] ], - 0.44, - 0.36, { mat: 'belly', bevel: 0.02, cell: 0, lod: 2 } ); kit.tube( [ [ - 0.42, 0.54, 0.86 ], [ - 0.52, 0.72, 0.68 ], [ - 0.56, 0.9, 0.66 ] ], 0.009, { mat: 'belly', round: 0.05, seg: 6, lod: 1 } );

	} );
	egg( kit, [ - 0.555, 0.88, 0.56 ], [ 0.07, 0.06, 0.12 ], 2, { mat: 'belly', lod: 1 } );

}

/** What shows when something is gone: on the vehicle, and on a piece the end that belongs to it. */
function stumps( kit ) {

	const hole = ( pts, d, mat = 'inside' ) => kit.polys( [ { v: d > 0 ? pts : pts.slice().reverse() } ], { mat, bevel: 0, cell: 0, lod: 2 } ), boom = { ribs: [ 0.06, 0.4 ], down: DOWN };
	// boom: frame, stringers, control cables, the shaft that drove the tail rotor under its cover
	const shaft = d => { kit.rod( [ 0, 2.57, BREAK - d * 0.3 ], [ 0.02, 2.56, BREAK + d * 0.17 ], 0.028, { mat: 'alu', seg: 10, lod: 1 } ); };
	kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, 1 ], { ...boom, long: 0.46, width: 0.24, deep: 0.8, stringers: 6, cables: 4, lod: 1, seed: 3 } ); shaft( 1 ); } );
	kit.piece( 'tail', () => kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, - 1 ], { ...boom, long: 0.32, width: 0.34, deep: 0.5, stringers: 4, cables: 2, lod: 1, seed: 8 } ); hole( RIM.map( p => [ p[ 0 ] * 0.95, p[ 1 ], p[ 2 ] + 0.06 ] ), 1 ); shaft( - 1 ); } ) );
	kit.both( s => {

		const k = s > 0 ? 'r' : 'l', wing = 'wing_' + k, end = ( v, d ) => hole( wingRim( v ), - d );
		// wings: the box between the spars, on both ends
		kit.stump( wing, () => { kit.torn( wingRim( BROKEN ), OUT, { long: 0.26, width: 0.3, deep: 0.2, ribs: [], stringers: 3, cables: 3, down: DOWN, lod: 1, seed: 5 + s } ); end( BROKEN - 0.02, 1 ); } );
		kit.piece( wing, () => {

			kit.stump( wing, () => { const q = wingRim( BROKEN ); end( BROKEN + 0.015, - 1 ); ragged( kit, q[ 0 ], q[ 5 ], LEFT, UP, { deep: 0.15, n: 10, seed: 9 + s, mat: 'plain' } ); ragged( kit, q[ 8 ], q[ 13 ], LEFT, DOWN, { deep: 0.15, n: 10, seed: 12 + s, mat: 'belly' } ); for ( const i of [ 2, 4 ] ) kit.box( [ q[ i ][ 0 ] - 0.1, q[ 13 - i ][ 1 ] + 0.005, q[ i ][ 2 ] ], [ q[ i ][ 0 ] + 0.02, q[ i ][ 1 ] - 0.005, q[ i ][ 2 ] + 0.02 ], { mat: 'primer', bevel: 0, cell: 0, lod: 1 } ); } );
			for ( const slot of [ 'inner', 'outer' ] ) { const x = HANG[ slot ][ 0 ], y = q => underWing( x, q ); kit.stump( \`\${ slot }_\${ k }\`, () => { feet( kit, [ [ x, y( 6.5 ), 6.5 ], [ x, y( 7.0 ), 7.0 ] ], DOWN, { w: 0.085, h: 0.05 } ); ragged( kit, [ x - 0.05, y( 6.6 ) - 0.002, 6.6 ], [ x - 0.05, y( 6.9 ) - 0.002, 6.9 ], [ - 0.3, - 1, 0 ], LEFT, { deep: 0.06, n: 5, seed: x * 9, mat: 'belly' } ); wires( kit, [ x, y( 6.75 ), 6.75 ], DOWN, { n: 2, long: 0.24, spread: 0.04, seed: x * 5 } ); } ); }
			kit.stump( 'tip_' + k, () => { const a = wingAt( 1, 0.08, 0 ), b = wingAt( 1, 0.94, 0 ); ragged( kit, [ 3.27, a[ 1 ], a[ 2 ] ], [ 3.27, b[ 1 ], b[ 2 ] ], [ 0.5, - 1, 0 ], OUT, { deep: 0.1, n: 9, seed: 3, mat: 'plain' } ); wires( kit, mix( a, b, 0.5 ), [ 0.6, - 1, 0 ], { n: 4, long: 0.26, seed: 7, spread: 0.035 } ); } );

		} );
		// engine: behind the lost door the casing with its flanges, rows of pipes, the box of the accessories; the frame the door lay on
		kit.stump( 'cowl_' + k, () => kit.at( [ 0.4, 2.72, 0 ], () => {

			kit.with( { ao: 0.35 }, () => { kit.lathe( [ [ 5.04, 0.35 ], [ 3.06, 0.34 ] ], { mat: 'primer', inside: true, seg: 16, cell: 0, lod: 2 } ); kit.lathe( [ [ 5.04, 0.355 ], [ 5.04, 0 ] ], { mat: 'inside', face: - 1, seg: 16, cell: 0, lod: 1 } ); kit.lathe( [ [ 3.065, 0.345 ], [ 3.065, 0 ] ], { mat: 'inside', face: 1, seg: 16, cell: 0, lod: 1 } ); } );
			kit.with( { ao: 0.62 }, () => {

				kit.lathe( [ [ 3.07, 0.17 ], [ 3.3, 0.2 ], [ 3.3, 0.175 ], [ 3.85, 0.165 ], [ 3.85, 0.21 ], [ 4.15, 0.235 ], [ 4.4, 0.21 ], [ 4.4, 0.235 ], [ 4.43, 0.235 ], [ 4.43, 0.2 ], [ 5.03, 0.222 ] ], { mat: 'alu', crease: 30, seg: 16, cell: 0, lod: 2 } );
				for ( const [ r, a, mat ] of [ [ 0.012, 0.15, 'steel' ], [ 0.016, - 0.25, 'dark' ], [ 0.01, - 0.6, 'steel' ], [ 0.02, 0.55, 'black' ] ] ) kit.tube( [ [ 3.12, 0.205 ], [ 3.9, 0.25 ], [ 4.35, 0.262 ], [ 4.95, 0.235 ] ].map( ( [ z, q ], i ) => [ Math.cos( a + i * 0.06 ) * q, Math.sin( a + i * 0.06 ) * q, z ] ), r, { mat, seg: 4, lod: 1 } );
				kit.box( [ 0.02, 0.17, 3.36 ], [ 0.22, 0.31, 3.78 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); kit.at( [ 0.12, - 0.24, 0 ], () => kit.lathe( [ [ 3.4, 0 ], [ 3.4, 0.055 ], [ 3.7, 0.055 ], [ 3.7, 0 ] ], { mat: 'dark', seg: 12, cell: 0, lod: 1 } ) );

			} );
			for ( const z of [ 3.06, 5.04 ] ) kit.tube( [ [ 0.02, 0.37 ], [ 0.2, 0.36 ], [ 0.35, 0.19 ], [ 0.35, - 0.19 ], [ 0.2, - 0.36 ], [ 0.02, - 0.37 ] ].map( p => [ ...p, z ] ), 0.012, { mat: 'primer', seg: 4, lod: 1 } );
			wires( kit, [ 0.3, - 0.2, 3.7 ], [ 1, - 0.5, 0 ], { n: 2, long: 0.26, seed: 4 + s } );

		} ), 2 );
		// bare inlet: guide vanes round the nose of the compressor, studs, the stub of the pipe
		kit.stump( 'intake_' + k, () => kit.at( [ 0.32, 2.785, 0 ], () => {

			kit.lathe( [ [ 2.87, 0.11 ], [ 2.82, 0.1 ], [ 2.77, 0.06 ], [ 2.75, 0 ] ], { mat: 'alu', crease: 60, seg: 14, cell: 0, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.at( [ 0, 0, 0 ], { roll: i / 9 * TAU }, () => kit.box( [ - 0.006, 0.1, 2.825 ], [ 0.006, 0.28, 2.87 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) );
			kit.boltRing( [ 0, 0, 2.775 ], [ 0, 0, - 1 ], 0.305, 5, 0.01, { mat: 'steel' } ); kit.tube( [ [ 0.31, - 0.315, 3.02 ], [ 0.27, - 0.3, 2.86 ] ], 0.025, { mat: 'plain', seg: 7, lod: 1 } );

		} ) );
		// exhaust: rags of the pipe round the dark hole
		kit.stump( 'exhaust_' + k, () => { const p = i => { const t = i / 8 * TAU; return [ 0.79, 2.66 + Math.sin( t ) * 0.3, 5.04 - Math.cos( t ) * 0.22 ]; }; for ( let i = 0; i < 8; i ++ ) ragged( kit, p( i ), p( i + 1 ), OUT, unit( sub( p( i ), [ 0.79, 2.66, 5.04 ] ) ), { deep: 0.12, n: 3, gaps: 0.4, seed: 4 + i * 3 + s, mat: i % 2 ? 'heatsteel' : 'soot' } ); } );
		// cabin: one looks into the dark behind the lost half of the door, past a frame, a seat and the ceiling light
		const { s0, s1, y0, y1, split } = DOOR; for ( const [ id, a, b, seed ] of [ [ 'hatch_' + k, split, y1, 4 ], [ 'step_' + k, y0, split, 7 ] ] ) kit.stump( id, () => {

			sheetOn( kit, s0 + 0.02, s1 - 0.02, a + 0.01, b - 0.01, 0.005, { mat: 'inside', cell: 0, from: 2 } ); const P = ( q, y, d = 0.008 ) => { const p = side( q, y ); return [ p[ 0 ] + d, y, q ]; }; kit.tube( [ P( s0, a ), P( s1, a ), P( s1, b ), P( s0, b ) ], 0.013, { mat: 'primer', closed: true, seg: 4, lod: 1 } );
			ragged( kit, P( s0 + 0.1, id[ 0 ] === 'h' ? b : a ), P( s1 - 0.1, id[ 0 ] === 'h' ? b : a ), [ 0.4, id[ 0 ] === 'h' ? - 1 : 1, 0 ], OUT, { deep: 0.06, n: 9, seed: seed + s, mat: 'plain' } ); if ( id[ 0 ] === 's' ) for ( const q of [ 4.1, 4.6 ] ) kit.tube( [ P( q, a + 0.02 ), P( q, b - 0.1 ), P( q + 0.3, b - 0.1 ), P( q + 0.3, a + 0.02 ) ], 0.011, { mat: 'alu', round: 0.05, seg: 5, lod: 1 } );

		}, 2 );

	} );
	// boom: where the stabilisers and the skid sat
	kit.piece( 'tail', () => {

		kit.both( s => kit.stump( 'stab_' + ( s > 0 ? 'r' : 'l' ), () => { const p = ( x, f ) => foilPoint( STAB[ 0 ], STAB[ 1 ], 0.14, x, f, { lens: true } ); hole( [ p( 0.03, 1 ), p( 0.3, 1 ), p( 0.97, 1 ), p( 0.97, - 1 ), p( 0.3, - 1 ), p( 0.03, - 1 ) ], - 1 ); ragged( kit, p( 0.05, 1 ), p( 0.95, 1 ), OUT, UP, { deep: 0.13, n: 8, seed: 4 + s, mat: 'plain' } ); ragged( kit, p( 0.05, - 1 ), p( 0.95, - 1 ), OUT, DOWN, { deep: 0.13, n: 8, seed: 7 + s, mat: 'belly' } ); kit.rod( p( 0.35, 0 ), add( p( 0.35, 0 ), [ 0.16, 0.01, 0.02 ] ), 0.03, { mat: 'alu', seg: 7, lod: 1 } ); wires( kit, p( 0.55, 0 ), OUT, { n: 2, long: 0.2, seed: 3 } ); } ) );

	} );
	// under the nose: sockets of the gun, the sight and the aerial
	kit.stump( 'gun', () => { const y = 0.935; kit.at( [ 0, y, 0.36 ], () => { kit.lathe( [ [ 0, 0.37 ], [ 0, 0 ] ], { axis: 'y', mat: 'inside', face: - 1, seg: 18, cell: 0, lod: 2 } ); kit.lathe( [ [ 0.02, 0.4 ], [ - 0.03, 0.385 ], [ - 0.03, 0.35 ] ], { axis: 'y', mat: 'steel', seg: 18, cell: 0, lod: 1 } ); kit.at( [ 0.03, 0, 0.02 ], () => kit.lathe( [ [ 0, 0.08 ], [ - 0.08, 0.065 ], [ - 0.085, 0 ] ], { axis: 'y', mat: 'dark', seg: 12, cell: 0, lod: 1 } ) ); } ); for ( const x of [ - 0.14, 0.15 ] ) wires( kit, [ x, y, 0.4 ], DOWN, { n: 2, long: 0.28, spread: 0.04, seed: 8 + x * 10 } ); kit.box( [ 0.12, 0.84, 0.44 ], [ 0.27, 0.95, 0.66 ], { mat: 'inside', bevel: 0.01, cell: 0, lod: 1 } ); } );
	kit.stump( 'optic', () => { kit.box( [ 0.27, 0.58, 0.95 ], [ 0.55, 0.62, 1.55 ], { mat: 'primer', bevel: 0, cell: 0, lod: 2 } ); kit.box( [ 0.31, 0.572, 1.0 ], [ 0.51, 0.585, 1.5 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); ragged( kit, [ 0.56, 0.62, 0.9 ], [ 0.56, 0.62, 1.7 ], [ 0.3, - 1, 0 ], OUT, { deep: 0.1, n: 9, seed: 5, mat: 'belly' } ); wires( kit, [ 0.42, 0.58, 1.2 ], DOWN, { n: 4, long: 0.28, spread: 0.05, seed: 2 } ); } );
	kit.stump( 'aerial', () => { ragged( kit, [ - 0.4, 0.62, 0.78 ], [ - 0.4, 0.62, 1.06 ], [ - 0.2, - 1, 0 ], LEFT, { deep: 0.07, n: 4, seed: 3, mat: 'belly' } ); wires( kit, [ - 0.4, 0.62, 0.92 ], DOWN, { n: 2, long: 0.2, seed: 9 } ); } );
	// cockpit doors: rim, hinges, a torn corner
	for ( const [ id, L, seed ] of [ [ 'door_gunner', PANES.hatch, 4 ], [ 'door_pilot', PANES.door, 9 ] ] ) kit.stump( id, () => { const P = L.L.filter( ( _, i ) => i % 2 === 0 ).map( ( [ s, a ] ) => { const c = L.mid, k = 1.1; return L.B.at( c[ 0 ] + ( s - c[ 0 ] ) * k, clamp( c[ 1 ] + ( a - c[ 1 ] ) * k, 0, Math.PI ) ); } ); kit.tube( P, 0.013, { mat: 'primer', closed: true, seg: 4, lod: 1 } ); const n = P.length, i = Math.round( n * 0.3 ); ragged( kit, P[ i ], P[ ( i + 4 ) % n ], [ 0.2, 0.2, 1 ], UP, { deep: 0.06, n: 6, seed, mat: 'plain' } ); }, 2 );
	kit.stump( 'door_pilot', () => { const P = ( s, t ) => { const q = cut( s ), a = q[ 0 ], b = q[ 1 ], n = unit( [ a[ 1 ] - b[ 1 ], b[ 0 ] - a[ 0 ], 0 ] ), p = mix( a, b, t ); return [ p[ 0 ] + n[ 0 ] * 0.008, p[ 1 ] + n[ 1 ] * 0.008, s ]; }; kit.polys( [ { v: [ P( 1.88, 0 ), P( 1.9, 0.85 ), P( 2.5, 0.88 ), P( 2.78, 0 ) ].reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); }, 2 );

}

/** Star of the air force, number of the machine, warnings. */
function markings( kit ) {

	const star = r => { const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ]; for ( const [ k, mat, lift ] of [ [ 1.29, 'signred', 0.001 ], [ 1.22, 'letter', 0.0025 ], [ 1, 'signred', 0.0045 ] ] ) for ( let i = 0; i < 5; i ++ ) kit.mark( [ [ 0, 0 ], p( i * 2 - 1, r * k * 0.4 ), p( i * 2, r * k ), p( i * 2 + 1, r * k * 0.4 ) ], { mat, lift, lod: 2 } ); };
	/** Warning plate with a line or two of small print. */
	const label = ( w, h, lines = 2, mat = 'yellow' ) => { kit.mark( [ [ - w / 2, - h / 2 ], [ w / 2, - h / 2 ], [ w / 2, h / 2 ], [ - w / 2, h / 2 ] ], { mat, lift: 0.002, lod: 1 } ); for ( let i = 0; i < lines; i ++ ) { const z = ( ( i + 0.5 ) / lines - 0.5 ) * h, q = w * ( i ? 0.3 : 0.4 ); kit.mark( [ [ - q, z - h * 0.09 ], [ q, z - h * 0.09 ], [ q, z + h * 0.09 ], [ - q, z + h * 0.09 ] ], { mat: 'black', lift: 0.003, lod: 0 } ); } };
	for ( const x of [ - 1, 1 ] ) {

		flank( kit, 8.72, 2.03, () => star( 0.36 ), x );
		part( kit, 'tail', () => {

			flank( kit, 11.95, 1.98, () => { kit.number( 2, 0.46, { mat: 'yellow', lod: 2 } ); }, x );

		} );
		flank( kit, 3.5, 1.3, () => label( 0.14, 0.05 ), x ); flank( kit, 5.3, 1.38, () => label( 0.12, 0.05, 1, 'letter' ), x ); flank( kit, 6.75, 1.5, () => label( 0.16, 0.06 ), x ); flank( kit, 2.75, 1.7, () => label( 0.12, 0.05, 1 ), x );

	}

}

/** Arm of a blade for the coarsest level: three sides from the middle of the head to the root. */
const farArm = ( kit, r, w ) => { const e = [ [ 0, w * 0.6 ], [ - w, - w * 0.5 ], [ w, - w * 0.5 ] ]; kit.polys( e.map( ( p, i ) => { const q = e[ ( i + 1 ) % 3 ]; return { v: [ [ ...p, 0 ], [ ...q, 0 ], [ ...q, - r ], [ ...p, - r ] ] }; } ), { mat: 'gungrey', bevel: 0, cell: 0, from: 3, lod: 3 } ); };
/**
 * Main rotor that turns clockwise seen from above. kit.blades() draws blades for the other direction, their leading edge would be behind; so these are drawn here, mirrored, on the same kind of bones: rectangular from the
 * cut-off root to a tip that is only a little narrower, with trim tabs along the rear edge.
 */
function mainBlades( kit, name, { at, count, radius, chord, root, hinge, cone, droop, thick, grip } ) {

	const foil = x => thick * chord * 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 );
	for ( let i = 0; i < count; i ++ ) {

		const a = i / count * TAU, d = [ - Math.sin( a ), 0, - Math.cos( a ) ], bone = \`\${ name }_\${ i }\`, k0 = [ 0.46, 0.68, 0.34, 0.57, 0.62 ][ i % 5 ], cut = ( k0 * radius - root ) / ( radius - root );
		const spec = { kind: 'blade', at, axis: UP, channel: 'rotorAngle', hinge: d.map( v => v * hinge ), flap: [ - d[ 2 ], 0, d[ 0 ] ], cone, droop }; kit.bone( bone, spec ); kit.bone( bone + '_tip', { ...spec, snaps: [ bone, 0.9 ] } );
		for ( const [ on, u0, u1 ] of [ [ bone, 0, cut ], [ bone + '_tip', cut, 1 ] ] ) kit.on( on, () => kit.stand( at, UP, () => kit.mirrored( - 1, () => {

			if ( ! u0 ) kit.with( { spins: true, ao: 0.85 }, () => { grip( root ); farArm( kit, root + 0.1, 0.12 ); } );
			kit.with( { spins: true, ao: 1, blade: true, mat: 'blade', flex: p => Math.max( 0, - p[ 2 ] / radius ) }, () => { kit.stamp( \`\${ name } \${ k0 } \${ u0 }\`, () => kit.skin( ( q0, v ) => {

				// the rear edge is cut off obliquely at the root, the leading edge runs through
				const u = u0 + ( u1 - u0 ) * q0, r = root + ( radius - root ) * u, k = r / radius, t = ( 1 - v ) * TAU, x = 0.5 - 0.5 * Math.cos( t ), c = chord * ( 0.46 + 0.54 * smooth( ( r - root ) / 0.42 ) ) * ( 1 - 0.12 * smooth( ( k - 0.985 ) / 0.015 ) ), w = - 0.12 * ( k - 0.75 );
				const X = x * c - 0.25 * chord, Y = foil( x ) * Math.sign( Math.sin( t ) ) * Math.min( 1, ( 1 - u ) * 60 + 0.15 ); return [ X * Math.cos( w ) + Y * Math.sin( w ), Y * Math.cos( w ) - X * Math.sin( w ), - r ];

			}, [ Math.max( 3, Math.round( 22 * ( u1 - u0 ) ) ), 12 ], radius * ( u1 - u0 ), { wrapV: true, lod: 3 } ) );
			// pockets of the blade: dark lines across it, a tab near the tip
			kit.with( { mat: 'dark' }, () => { for ( let j = 0; j < 18; j ++ ) { const r = 1.7 + j * 0.39, u = ( r - root ) / ( radius - root ); if ( u < u0 + 0.004 || u > u1 - 0.004 ) continue; const w = - 0.12 * ( r / radius - 0.75 ); for ( const f of [ 1, - 1 ] ) { const p = x => { const X = ( x - 0.25 ) * chord, Y = f * ( foil( x ) + 0.0012 ); return [ X * Math.cos( w ) + Y * Math.sin( w ), Y * Math.cos( w ) - X * Math.sin( w ) ]; }, a0 = p( 0.42 ), b0 = p( 0.98 ), v = [ [ ...a0, - r - 0.006 ], [ ...a0, - r + 0.006 ], [ ...b0, - r + 0.006 ], [ ...b0, - r - 0.006 ] ]; kit.polys( [ { v: f > 0 ? v : v.reverse() } ], { bevel: 0, cell: 0, lod: 0 } ); } } } ); } );

		} ), d ) );

	}
	kit.fans.push( { name, frame: 'hull', at, axis: UP, dir: [ 0, 0, - 1 ], channel: 'rotorAngle', per: count, pair: 0, radius, root, chord, thick, cone, hinge, tone: 0.05 } );

}

function rotors( def, kit ) {

	const { radius, chord, blades, tailRadius } = def.air, hub = H( ...MAST ), end = H( ...HUB );
	// head: steel body with five arms, a star on the swash plate with bent arms and the links that go up to the blades
	kit.bone( 'hub', { kind: 'spin', axis: UP, channel: 'rotorAngle', at: hub } );
	kit.on( 'hub', () => kit.at( hub, () => kit.with( { spins: true, ao: 0.85, mat: 'gungrey' }, () => {

		kit.lathe( [ [ - 0.24, 0.12 ], [ - 0.2, 0.17 ], [ - 0.13, 0.17 ], [ - 0.11, 0.22 ], [ - 0.08, 0.25 ], [ 0.08, 0.25 ], [ 0.1, 0.2 ], [ 0.17, 0.15 ], [ 0.17, 0 ] ], { axis: 'y', mat: 'hubgrey', lod: 3 } ); kit.lathe( [ [ - 0.3, 0.2 ], [ - 0.29, 0.255 ], [ - 0.255, 0.255 ], [ - 0.245, 0.2 ] ], { axis: 'y', mat: 'gungrey', lod: 2 } );
		for ( let i = 0; i < blades; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / blades * TAU }, () => {

			for ( const y of [ - 0.075, 0.075 ] ) kit.prism( 'y', [ [ - 0.14, - 0.12 ], [ 0.14, - 0.12 ], [ 0.1, - 0.42 ], [ 0.06, - 0.46 ], [ - 0.06, - 0.46 ], [ - 0.1, - 0.42 ] ], y - 0.022, y + 0.022, { bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ 0, - 0.12, - 0.38 ], [ 0, 0.12, - 0.38 ], 0.042, { mat: 'steel', lod: 1 } );
			// bent arm of the star, link up to the horn of the blade
			kit.tube( [ [ 0.02, - 0.27, - 0.2 ], [ 0.1, - 0.215, - 0.36 ], [ 0.22, - 0.27, - 0.48 ] ], 0.032, { mat: 'gungrey', round: 0.09, seg: 9, lod: 1 } ); kit.rod( [ 0.22, - 0.29, - 0.48 ], [ 0.23, - 0.02, - 0.56 ], 0.019, { mat: 'steel', lod: 1 } ); for ( const y of [ - 0.22, - 0.09 ] ) kit.rod( mix( [ 0.22, - 0.29, - 0.48 ], [ 0.23, - 0.02, - 0.56 ], ( y + 0.29 ) / 0.27 ), mix( [ 0.22, - 0.29, - 0.48 ], [ 0.23, - 0.02, - 0.56 ], ( y + 0.32 ) / 0.27 ), 0.028, { mat: 'dark', seg: 8, lod: 0 } );
			// hose of the damper and of the blade heating, from the drum out to the arm
			kit.tube( [ [ 0.05, 0.2, - 0.15 ], [ 0.07, 0.235, - 0.32 ], [ 0.1, 0.15, - 0.55 ] ], 0.017, { mat: 'black', round: 0.09, seg: 7, lod: 1 } );

		} );

	} ) ) );
	// drum with the reservoir of the dampers on top
	kit.on( 'hull', () => kit.at( hub, () => {

		 kit.lathe( [ [ 0.17, 0.11 ], [ 0.23, 0.11 ], [ 0.235, 0.17 ], [ 0.25, 0.18 ], [ 0.262, 0.19 ], [ 0.29, 0.19 ], [ 0.302, 0.18 ], [ 0.375, 0.178 ], [ 0.41, 0.16 ], [ 0.43, 0.1 ], [ 0.435, 0 ] ], { axis: 'y', mat: 'gungrey', crease: 50, lod: 2 } ); kit.box( [ - 0.16, 0.18, - 0.16 ], [ 0.16, 0.42, 0.16 ], { mat: 'gungrey', bevel: 0, cell: 0, from: 3, lod: 3 } ); kit.boltRing( [ 0, 0.29, 0 ], UP, 0.184, 14, 0.007 );

	} ) );
	// arm of one blade: round bearing housing with its ribbed boot, damper beside it, horn, flat fork that holds the root
	const grip = r => {

		kit.lathe( [ [ - 0.34, 0.06 ], [ - 0.4, 0.085 ], [ - 0.47, 0.09 ], [ - 0.48, 0.075 ], [ - 0.6, 0.078 ], [ - 0.61, 0.112 ], [ - 0.64, 0.118 ], [ - 0.82, 0.118 ], [ - 0.86, 0.1 ], [ - 0.9, 0.06 ] ], { mat: 'gungrey', crease: 40, seg: 16, cell: 0, lod: 2 } ); for ( const z of [ - 0.505, - 0.54, - 0.575 ] ) kit.lathe( [ [ z + 0.012, 0.078 ], [ z, 0.092 ], [ z - 0.012, 0.078 ] ], { mat: 'black', seg: 14, lod: 0, cell: 0 } );
		kit.box( [ - 0.1, - 0.055, - r - 0.12 ], [ 0.1, 0.055, - 0.36 ], { mat: 'gungrey', bevel: 0, cell: 0, from: 2, lod: 2 } ); kit.prism( 'y', [ [ - 0.09, - 0.84 ], [ 0.09, - 0.84 ], [ 0.13, - r - 0.02 ], [ 0.12, - r - 0.12 ], [ - 0.12, - r - 0.12 ], [ - 0.13, - r - 0.02 ] ], - 0.052, 0.052, { mat: 'gungrey', bevel: 0.012, cell: 0, lod: 1 } );
		for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.075, 0, - r - 0.04 ], () => kit.lathe( [ [ - 0.085, 0 ], [ - 0.085, 0.032 ], [ 0.07, 0.032 ], [ 0.08, 0.022 ], [ 0.08, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ) );
		kit.box( [ - 0.3, - 0.06, - 0.64 ], [ - 0.08, 0.0, - 0.52 ], { mat: 'gungrey', bevel: 0.02, cell: 0, lod: 1 } ); kit.tube( [ [ 0.17, 0.02, - 0.24 ], [ 0.2, 0.02, - 0.56 ] ], 0.046, { mat: 'gungrey', seg: 12, lod: 1 } ); kit.rod( [ 0.2, 0.02, - 0.56 ], [ 0.12, 0.02, - 0.8 ], 0.02, { mat: 'steel', lod: 1 } );

	};
	mainBlades( kit, 'blade', { at: hub, count: blades, radius, chord, root: 1.0, hinge: 0.38, cone: 0.045, droop: 0.42, thick: 0.11, grip } );
	// tail rotor: three broad blades on the left of the fin. The simulation gives its angle and its speed: rotor times tailRatio
	kit.bone( 'tail_hub', { kind: 'spin', axis: LEFT, channel: 'tailAngle', at: end } );
	kit.on( 'tail_hub', () => kit.at( end, () => kit.with( { spins: true, ao: 0.9 }, () => {

		kit.lathe( [ [ 0.16, 0.075 ], [ 0.1, 0.105 ], [ 0.05, 0.125 ], [ - 0.06, 0.12 ], [ - 0.09, 0.085 ], [ - 0.17, 0.07 ], [ - 0.2, 0.045 ], [ - 0.205, 0 ] ], { axis: 'x', mat: 'gungrey', lod: 2 } );
		for ( let i = 0; i < 3; i ++ ) kit.at( [ 0, 0, 0 ], { pitch: i / 3 * TAU }, () => { kit.rod( [ - 0.13, 0.03, 0.05 ], [ - 0.13, 0.17, 0.09 ], 0.018, { mat: 'steel', lod: 1 } ); kit.rod( [ - 0.13, 0.16, 0.09 ], [ - 0.01, 0.24, 0.08 ], 0.012, { mat: 'steel', lod: 1 } ); } );

	} ) ) );
	kit.blades( 'tail_blade', { at: end, axis: LEFT, dir: UP, channel: 'tailAngle', count: 3, radius: tailRadius, chord: 0.33, root: 0.5, hinge: 0.14, cone: 0.02, droop: 0, thick: 0.11, twist: 0.12, mat: 'store', tone: 0.24, tip: 0.9, tipMat: 'signred', gear: def.air.tailRatio, grip: r => { farArm( kit, r + 0.03, 0.08 ); kit.lathe( [ [ - 0.07, 0.07 ], [ - 0.12, 0.088 ], [ - 0.2, 0.088 ], [ - 0.23, 0.07 ], [ - 0.3, 0.05 ] ], { mat: 'gungrey', seg: 14, lod: 1 } ); kit.prism( 'y', [ [ - 0.05, - 0.24 ], [ 0.05, - 0.24 ], [ 0.075, - 0.42 ], [ 0.07, - r - 0.1 ], [ 0.0, - r - 0.22 ], [ - 0.06, - r - 0.1 ], [ - 0.07, - 0.42 ] ], - 0.022, 0.022, { mat: 'gungrey', bevel: 0.006, cell: 0, lod: 2 } ); for ( let j = 0; j < 4; j ++ ) for ( const s of [ - 1, 1 ] ) for ( const y of [ - 1, 1 ] ) kit.stand( [ s * 0.035, y * 0.0222, - 0.42 - j * 0.05 ], [ 0, y, 0 ], () => kit.stamp( 'big rivet', () => kit.lathe( [ [ 0.004, 0.008 ], [ 0.007, 0 ] ], { axis: 'y', seg: 6, lod: 0, cell: 0, mat: 'dark' } ) ) ); } } );

}

/** Four barrels in a ball under the nose: the ball turns, the gun nods in a slot; its barrels spin. */
function gun( kit ) {

	kit.on( 'gun', () => {

		// ball: flat above, round below, open in front where the gun comes out
		const R = 0.405, half = Math.PI * 0.077; kit.skin( ( u, v ) => { const a = - half - ( TAU - 2 * half ) * u, t = v * 1.52; return [ - Math.sin( a ) * Math.cos( t ) * R, 0.06 - Math.sin( t ) * R * 0.97, - Math.cos( a ) * Math.cos( t ) * R ]; }, [ 30, 9 ], 0.8, { mat: 'belly', lod: 3 } );
		kit.lathe( [ [ 0.1, 0 ], [ 0.1, 0.37 ], [ 0.085, 0.39 ], [ 0.06, 0.404 ] ].reverse(), { axis: 'y', mat: 'belly', lod: 2 } );
		// slot: cheeks and roof in the dark
		const cheek = s => { const v = []; for ( let i = 0; i <= 8; i ++ ) { const t = i / 8 * 1.5; v.push( [ s * Math.sin( half ) * Math.cos( t ) * R, 0.06 - Math.sin( t ) * R * 0.97, - Math.cos( half ) * Math.cos( t ) * R ] ); } v.push( [ s * 0.02, - 0.33, 0.1 ], [ s * 0.06, 0.06, 0.1 ] ); return { v: s > 0 ? v : v.reverse() }; }; kit.polys( [ cheek( 1 ), cheek( - 1 ) ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); kit.box( [ - 0.1, - 0.33, 0.06 ], [ 0.1, 0.07, 0.1 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		for ( const s of [ - 1, 1 ] ) { kit.tube( Array.from( { length: 9 }, ( _, i ) => { const t = i / 8 * 1.45; return [ s * Math.sin( half ) * Math.cos( t ) * R * 1.004, 0.06 - Math.sin( t ) * R * 0.975, - Math.cos( half ) * Math.cos( t ) * R * 1.004 ]; } ), 0.009, { mat: 'belly', seg: 6, lod: 1 } ); joint( kit, Array.from( { length: 8 }, ( _, i ) => { const t = i / 7 * 1.3, a = s * 1.35; return [ Math.sin( a ) * Math.cos( t ) * ( R + 0.001 ), 0.06 - Math.sin( t ) * R * 0.973, - Math.cos( a ) * Math.cos( t ) * ( R + 0.001 ) ]; } ) ); }

	} );
	kit.bone( 'barrels', { frame: 'gun_gun', kind: 'recoil', weapon: 'yakb', stroke: 0.008 } ); kit.piece( 'gun', { bones: [ 'barrels' ] } );
	kit.on( 'barrels', () => kit.with( { mat: 'dark', heat: { barrel: 1 } }, () => {

		kit.lathe( [ [ 0.2, 0 ], [ 0.2, 0.07 ], [ 0.05, 0.085 ], [ - 0.2, 0.085 ], [ - 0.24, 0.07 ] ], { crease: 40, seg: 16, lod: 2 } ); kit.box( [ - 0.1, - 0.03, - 0.06 ], [ 0.1, 0.05, 0.06 ], { bevel: 0.01, cell: 0, lod: 1 } );
		// four barrels in two clamps, the pipe that keeps the rain out round their roots
		const four = fn => { for ( const x of [ - 0.026, 0.026 ] ) for ( const y of [ - 0.026, 0.026 ] ) kit.at( [ x, y, 0 ], fn ); };
		four( () => kit.stamp( 'yakb barrel', () => { kit.lathe( [ [ - 0.2, 0.017 ], [ - 0.98, 0.0135 ], [ - 0.98, 0.018 ], [ - 1.05, 0.018 ], [ - 1.05, 0.0075 ] ], { mat: 'dark', seg: 8, lod: 2, cell: 0 } ); kit.lathe( [ [ - 1.049, 0.009 ], [ - 1.049, 0 ] ], { mat: 'inside', face: - 1, seg: 6, lod: 1, cell: 0 } ); } ) );
		for ( const z of [ - 0.5, - 0.9 ] ) kit.lathe( [ [ z + 0.02, 0 ], [ z + 0.02, 0.054 ], [ z - 0.02, 0.054 ], [ z - 0.02, 0 ] ], { mat: 'steel', seg: 12, lod: 1, cell: 0 } ); kit.box( [ - 0.03, - 0.03, - 1.04 ], [ 0.03, 0.03, - 0.2 ], { bevel: 0, cell: 0, from: 3, lod: 3 } );

	} ) );

}
`;export{e as default};