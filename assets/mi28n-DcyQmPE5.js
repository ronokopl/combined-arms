var e=`// Mi-28N. Written in the two frames of its definition, x right, y up, s metres aft: the drawing with the body level ( drawn(), L() ), and the aircraft as it stands,
// 4.3 degrees nose up under a level rotor ( stood(), H() ), for rotors, fin, wheels and turrets. T() turns a point of the first into the second.
// Fuselage, engines, wings and tail lie on the armour plates of src/sim/vehicles/defs/mi28n.js; what is bolted on follows photographs and docs/reference/aircraft.md 2.1 to 2.3.
import { applyScheme } from './plates.js';
import { octagon, ringAt, rib, ribsOf, ribBetween, foilPoint, add, sub, mul, mad, mix, dot, len, cross, unit, clamp, areaNormal } from './geometry.js';
import { TEX } from './kit.js';
import { tubular } from './parts.js';
import { ragged, wires, feet } from './scraps.js';
import DEF, { STANCE } from '../../sim/vehicles/defs/mi28n.js';

const S0 = 5.27, Y0 = 1.65, COS = Math.cos( STANCE.pitch ), SIN = Math.sin( STANCE.pitch ), [ [ FY, FS ], [ TY, TS ] ] = [ STANCE.from, STANCE.to ];
const H = ( x, y, s ) => [ x, y - Y0, s - S0 ], T = ( x, y, s ) => [ x, TY + ( y - FY ) * COS - ( s - FS ) * SIN, TS + ( s - FS ) * COS + ( y - FY ) * SIN ], L = ( ...p ) => H( ...T( ...p ) );
export const drawn = ( kit, fn ) => kit.at( L( 0, 0, 0 ), { pitch: STANCE.pitch }, fn ), stood = ( kit, fn ) => kit.at( H( 0, 0, 0 ), fn );
/** The plates of the definition turned back into the drawing. */
const PLAN = { ...DEF, armor: DEF.armor.map( p => ( { ...p, verts: p.verts.map( ( [ x, y, z ] ) => { const a = y + Y0 - TY, b = z + S0 - TS; return H( x, FY + a * COS + b * SIN, FS + b * COS - a * SIN ); } ) } ) ) };
const UP = [ 0, 1, 0 ], OUT = [ 1, 0, 0 ], TAU = Math.PI * 2;

/**
 * Plates the model leaves on purpose, checked by test/vehicle-view.test.js: the pods on the wing tips are eggs 0.42 m thick around boxes of 0.4 x 0.34 m; the engines end in a hood that
 * slopes down to its edge and is open below; roots of wing and tail, the inner side and the ends of the equipment bay and the rear of the radome are inside the body.
 */
export const OFF_PLATES = /^(tip0_|tip_front|tip_rear|nac_rear|nac2_|bay0_2|bay_front|bay_rear|stub_root|fin_root|stab_root|thimble_rear)/;

/** Sections of the definition, nose to tail: s, half width, top, bottom. */
const ROWS = [ [ 0.62, 0.3, 1.97, 1.58 ], [ 1.62, 0.5, 2.02, 1.38 ], [ 1.76, 0.52, 2.06, 0.86 ], [ 2.03, 0.54, 2.08, 0.83 ], [ 2.9, 0.58, 2.13, 0.79 ], [ 3.41, 0.6, 2.17, 0.78 ], [ 4.19, 0.62, 2.22, 0.78 ], [ 6.0, 0.64, 2.3, 0.8 ], [ 8.1, 0.56, 2.28, 0.88 ], [ 9.1, 0.42, 2.22, 1.04 ], [ 15.2, 0.17, 2.14, 1.42 ] ];
const CUT = [ [ 0.3, 0.42 ], [ 0.2, 0.42 ], ...Array( 7 ).fill( [ 0.15, 0.42 ] ), [ 0.3, 0.42 ], [ 0.45, 0.45 ] ], C = ROWS.map( ( [ s, w, top, low ], i ) => octagon( s, w, top, low, ...CUT[ i ] ) );
const NOSE = octagon( 0.62, 0.272, 1.942, 1.608, ...CUT[ 0 ] ), SKIN = [ NOSE, { z: 0.655, pts: C[ 0 ].pts }, ...C.slice( 1 ) ], BOOM = 10;          // bay of SKIN that is the tail boom
/** Where the boom comes off: the last frame of the fuselage. The skin in front of it belongs to the hull, all behind it to the piece 'tail'. */
const BREAK = C[ 9 ].z, RIM = C[ 9 ].pts.map( p => [ ...p, BREAK ] );
/** Canopy and gearbox deck: s, height of the sill and its half width, height of the roof and its half width. */
export const ROOF = [ 2.06, 2.35, 2.52, 2.95, 3.08, 3.2, 2.98, 2.22 ].map( ( top, i ) => { const [ x, sill ] = C[ i + 2 ].pts[ 0 ]; return { s: C[ i + 2 ].z, x, sill, top, xt: x - 0.1 * ( top - sill ) }; } );
const STUB = [ rib( [ 0.5, 2.27, 5.3, 1.2 ], 0.14 ), rib( [ 2.36, 1.8, 5.4, 1.1 ], 0.14 ) ], STAB = ribsOf( PLAN, 'stab', Y0, S0 );
// as they stand: fin of the definition, carried on down through the end of the boom; hub of the tail rotor
const FIN = ribsOf( DEF, 'fin', Y0, S0 ); FIN.unshift( { ...ribBetween( ...FIN, ( 0.8 - FIN[ 0 ].at[ 1 ] ) / ( FIN[ 1 ].at[ 1 ] - FIN[ 0 ].at[ 1 ] ) ), thick: 0.12 } );
const HUB = DEF.modules.filter( m => m.id === 'tail_rotor' ).map( m => [ m.c[ 0 ], m.c[ 1 ] + Y0, S0 + DEF.air.tailArm ] )[ 0 ];
/** Values of a list of rows at station s, straight between its rows; \`slope\` of the first value. */
const along = ( rows, s ) => { let i = 0; while ( i < rows.length - 2 && rows[ i + 1 ][ 0 ] < s ) i ++; const a = rows[ i ], b = rows[ i + 1 ], t = ( s - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), v = a.map( ( p, k ) => p + ( b[ k ] - p ) * t ); v.slope = ( b[ 1 ] - a[ 1 ] ) / ( b[ 0 ] - a[ 0 ] ); return v; };
/** Equipment bay that swells out of either side under the cockpits and engines: s, how far it stands proud of the fuselage. */
const BAY = [ [ 3.0, - 0.02 ], [ 3.25, 0.07 ], [ 3.6, 0.2 ], [ 3.9, 0.275 ], [ 4.3, 0.28 ], [ 6.0, 0.265 ], [ 7.1, 0.285 ], [ 7.6, 0.2 ], [ 8.1, 0.09 ], [ 8.5, - 0.02 ] ], BAY_LOW = 1.14, BAY_TOP = 1.58;
/** Stands on the side of the fuselage, or on the bay where it covers it, at s, y; x = 1 the right side, - 1 the left. */
const flank = ( kit, s, y, fn, x = 1 ) => { const a = along( ROWS, s ), b = along( BAY, s ), on = b[ 1 ] > 0 && s > 3 && s < 8.5 && y > BAY_LOW && y < BAY_TOP; kit.stand( [ x * ( a[ 1 ] + ( on ? b[ 1 ] : 0 ) ), y, s ], [ x, 0, - a.slope - ( on ? b.slope : 0 ) ], fn, UP ); };
/** The stub wing snaps just inside the inner pylon: what is left sticks out below the engine. SNAP: the rib there; wingRim( v ): outline at the share v of its length. */
const BROKEN = 0.4, SNAP = { ...STUB[ 0 ], ...Object.fromEntries( [ 'chord', 'thick' ].map( k => [ k, STUB[ 0 ][ k ] + ( STUB[ 1 ][ k ] - STUB[ 0 ][ k ] ) * BROKEN ] ) ), at: mix( STUB[ 0 ].at, STUB[ 1 ].at, BROKEN ) };
const wingRim = v => { const X = [ 0.02, 0.1, 0.22, 0.4, 0.62, 0.82, 0.98 ], p = face => X.map( x => foilPoint( STUB[ 0 ], STUB[ 1 ], v, x, face, { lens: true } ) ); return [ ...p( 1 ), ...p( - 1 ).reverse() ]; };
const circle = ( c, r, n = 14 ) => Array.from( { length: n }, ( _, i ) => [ c[ 0 ] + Math.cos( i / n * TAU ) * r, c[ 1 ] + Math.sin( i / n * TAU ) * r, c[ 2 ] ] );
/**
 * What gives way when a piece is bent, 0..1, each in the frame it is drawn in. The boom is held at the break and where the fin sits, its middle bows; the tip of the fin leans; the wing gives at its rear edge between the
 * pylons, which are pieces of their own; sheets round the engine curl at the edge that is not held.
 */
const GIVE = {
	tail: p => 0.95 * Math.min( ( p[ 2 ] - 9.25 ) / 1.4, ( 13.4 - p[ 2 ] ) / 1.2, 1 ), fin: p => ( p[ 1 ] - 2.35 ) / 0.8, stab: p => ( - 0.15 - p[ 0 ] ) / 1.5,
	wing: p => 0.95 * ( p[ 2 ] - 5.85 ) / 0.6 * Math.min( 1, ( p[ 0 ] - 1.25 ) / 0.1, Math.min( Math.abs( p[ 0 ] - 1.42 ), Math.abs( p[ 0 ] - 2.0 ) ) / 0.14 ), tip: p => Math.max( ( p[ 2 ] - 5.75 ) / 0.7, ( 5.3 - p[ 2 ] ) / 0.25 ), pylon: p => ( 1.8 - p[ 1 ] ) / 0.6,
	nose: p => ( 0.56 - p[ 2 ] ) / 0.5, drum: p => 0.9 * ( p[ 1 ] - 0.2 ) / 0.4, intake: p => ( 5.0 - p[ 2 ] ) / 0.25, cowl: p => Math.min( 1, ( p[ 1 ] - 2.15 ) / 0.35 ) * Math.max( 0.35, ( Math.abs( p[ 2 ] - 5.95 ) - 0.25 ) / 0.5 ), hood: p => 0.45 * ( p[ 2 ] - 7.3 ) / 1.5,
	door_gunner: p => ( p[ 2 ] - 2.05 ) / 0.9, door_pilot: p => ( p[ 2 ] - 3.2 ) / 0.95
};
/** Something that can come off, with the way it bends. */
const part = ( kit, id, fn, give = GIVE[ id.replace( /_[lr]$/, '' ) ] ?? 0 ) => kit.piece( id, () => kit.with( { flex: give }, fn ) );
/** The facets keep( bay, facet ) of a kit.tubular(): its corners stay round and its shading smooth as if the rest was there, so that a skin made of two pieces looks like one. */
const share = ( kit, sections, o, keep ) => {

	let on = false; const sink = { v: ( ...a ) => ( { a, i: - 1 } ), t: ( ...t ) => { if ( on ) kit.sink.t( ...t.map( p => p.i < 0 ? p.i = kit.sink.v( ...p.a ) : p.i ) ); } };
	tubular( { levels: ( ...a ) => kit.levels( ...a ), _mat: m => kit._mat( m ), sink, get st() { return kit.st; }, set st( v ) { kit.st = v; } }, sections, { ...o, matOf: ( b, f ) => { on = keep( b, f ); return o.matOf ? o.matOf( b, f ) : undefined; } } );

};
/** Skin of the fuselage and of the boom behind it. */
const skin = ( kit, keep ) => share( kit, SKIN, { round: i => i % 4 === 0 || i % 4 === 3 ? 0.06 : 0.14, step: 0.32, matOf: ( bay, f ) => f === 7 && bay > 2 && bay < BOOM ? null : bay > 1 && f > 1 && f < 5 ? 'belly' : undefined }, keep );
/** Stands on the side of canopy or gearbox housing. */
const HOUSING = ROOF.map( r => [ r.s, r.xt, r.top ] ), wall = ( kit, s, y, fn, x = 1 ) => { const [ , w, top ] = along( HOUSING, s ); kit.stand( [ x * ( w + 0.1 * ( top - y ) ), y, s ], [ x, 0.1, 0 ], fn, UP ); };

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'plain', { from: 'paint', tex: TEX.PAINT, tile: 0.5, bump: 0.13, dirt: 0.9 } );                                          // hatches and round parts: the same paint without rivets
	kit.surface( 'belly', { from: 'paint', camo: null, color: [ 112, 126, 136 ] } ); kit.surface( 'radome', { from: 'plain', camo: null, color: [ 52, 54, 43 ], rough: 0.6 } );
	kit.surface( 'gungrey', { from: 'plain', camo: null, color: [ 112, 121, 126 ], rough: 0.65 } ); kit.surface( 'store', { from: 'gungrey', color: [ 134, 136, 132 ] } ); kit.surface( 'drum', { from: 'radome', color: [ 132, 116, 86 ] } ); kit.surface( 'tube', { from: 'radome', color: [ 104, 97, 56 ], rough: 0.5 } ); kit.surface( 'cap', { from: 'radome', color: [ 158, 154, 122 ] } );
	kit.surface( 'blade', { from: 'black', color: [ 63, 63, 60 ], rough: 0.95, dirt: 0.06, grain: 0.5 } ); kit.surface( 'cockpit', { from: 'black', color: [ 30, 31, 32 ], dirt: 0.1 } ); kit.surface( 'hubgrey', { from: 'black', color: [ 52, 52, 48 ], rough: 0.7, dirt: 0.4 } );
	kit.surface( 'crewsuit', { from: 'canvas', color: [ 96, 92, 72 ], dirt: 0.1 } ); kit.surface( 'helmet', { from: 'black', color: [ 84, 82, 70 ], rough: 0.55, dirt: 0.05 } ); kit.surface( 'day', { from: 'glass', color: [ 36, 16, 52 ] } ); kit.surface( 'night', { from: 'glass', color: [ 44, 28, 18 ] } );
	kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'signred', { from: 'white', color: [ 112, 30, 26 ] } ); kit.surface( 'letter', { from: 'white', color: [ 168, 168, 160 ] } );
	const at = fn => kit.on( 'hull', () => drawn( kit, fn ) );
	at( () => { fuselage( kit ); canopy( kit ); engines( kit ); deck( kit ); part( kit, 'tail', () => tail( kit ) ); wings( kit ); markings( kit ); } );
	kit.on( 'hull', () => stood( kit, () => { mast( kit ); part( kit, 'tail', () => fin( kit ), GIVE.fin ); undercarriage( kit ); } ) );
	rotors( def, kit ); sight( kit ); gun( kit );
	// what moves by itself comes off as it is, without a bone more
	kit.piece( 'tail_rotor', { bones: [ 'tail_hub', /^tail_blade_/ ] } ); kit.piece( 'sight', { frames: [ 'sight', 'sight_gun' ] } ); kit.piece( 'gun', { frames: [ 'gun', 'gun_gun' ] } ); at( () => stumps( kit ) );
	at( () => {

		for ( const s of [ - 1, 1 ] ) { kit.hot( 'exhaust', [ s * 1.08, 2.32, 8.3 ], 0.4, 0.55, 0.28, ( [ x, y ] ) => Math.abs( x ) > 0.66 && y > 1.98 ? 1 : 0 ); kit.hot( 'engine', [ s * 1.04, 2.52, 6.5 ], 0.5, 1.0, 0.32, ( [ x, y ] ) => Math.abs( x ) > 0.66 && y > 2.16 ? 1 : 0 ); }
		kit.hot( 'engine', [ 0, 3.15, 5.4 ], 0.35, 0.6, 0.4 ); kit.hot( 'exhaust', [ 0, 2.6, 8.85 ], 0.12, 0.35, 0.12 );

	} );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => { const a = L( x, y0, s ), b = L( x, y1, s ); kit.shade( [ x, a[ 2 ] ], [ hw, hl ], a[ 1 ], b[ 1 ], piece ); }; flat( 0, 5.2, 0.66, 3.7, 0.85, 2.4 ); flat( 0, 5.95, 2.2, 0.65, 1.3, 2.2 ); flat( 0, 12.2, 0.3, 3.2, 1.2, 2.2, 'tail' );

}

/** Hatch cover in smooth paint. */
const door = ( kit, w, l, o ) => kit.cover( w, l, { mat: 'plain', ...o } );
/** Row of rivets between two points of a side. */
const rivets = ( kit, a, b, n, normal ) => kit.with( { mat: 'plain' }, () => kit.boltRow( a, b, n, normal, 0.0038 ) );
/** Joint of two sheets. */
const joint = ( kit, pts, o ) => kit.tube( pts, 0.0035, { seg: 4, mat: 'seam', lod: 0, ...o } );

const bladeAntenna = ( kit, q, low ) => kit.prism( 'x', [ [ q, low + 0.03 ], [ q + 0.32, low + 0.03 ], [ q + 0.27, low - 0.2 ], [ q + 0.14, low - 0.2 ] ], - 0.013, 0.013, { mat: 'dark', bevel: 0.005, lod: 2 } );

function fuselage( kit ) {

	skin( kit, bay => bay < BOOM ); kit.polys( [ { v: NOSE.pts.map( p => [ ...p, 0.62 ] ) } ], { bevel: 0, lod: 3 } );
	// radome like a thimble and the round neck that widens into the nose: it runs level from the windscreen to the tip
	part( kit, 'nose', () => kit.at( [ 0, 1.76, 0 ], () => { kit.lathe( [ [ 0.7, 0.2 ], [ 0.23, 0.2 ], [ 0.13, 0.184 ], [ 0.055, 0.135 ], [ 0.012, 0.066 ], [ 0, 0 ] ], { crease: 60, mat: 'radome', lod: 3 } ); kit.lathe( [ [ 0.505, 0.2015 ], [ 0.495, 0.2015 ] ], { mat: 'seam', lod: 0, cell: 0 } ); } ) );
	kit.tubular( [ ringAt( 0.51, 0, 1.76, 0.198, 0.198, 0.586 ), ringAt( 0.54, 0, 1.76, 0.208, 0.208, 0.586 ), ringAt( 1.0, 0, 1.775, 0.31, 0.236, 0.5 ), ringAt( 1.9, 0, 1.77, 0.44, 0.302, 0.3 ) ], { round: 0.14, step: 0.3 } );
	// bearing of the sight drum: the nose rises ahead of it
	kit.at( [ 0, 0, 1.2 ], () => kit.lathe( [ [ 1.36, 0.3 ], [ 1.62, 0.3 ] ], { axis: 'y', mat: 'radome', seg: 28, lod: 2, cell: 0 } ) );
	// ball of the pilot's sight in its hood under the radome: both come off together
	part( kit, 'nose', () => { kit.prism( 'x', [ [ 0.62, 1.66 ], [ 0.68, 1.5 ], [ 0.74, 1.4 ], [ 0.86, 1.4 ], [ 1.0, 1.62 ], [ 0.8, 1.7 ] ], - 0.2, 0.2, { mat: 'radome', bevel: 0.03, cell: 0, lod: 2 } );
	kit.at( [ 0, 1.445, 0.68 ], () => { kit.lathe( Array.from( { length: 9 }, ( _, i ) => { const a = i / 8 * Math.PI; return [ - Math.cos( a ) * 0.15, Math.sin( a ) * 0.15 ]; } ), { axis: 'x', crease: 60, mat: 'radome', cell: 0, lod: 2 } ); for ( const [ x, y, r ] of [ [ - 0.045, 0.01, 0.036 ], [ 0.05, 0.02, 0.026 ], [ 0.045, - 0.045, 0.02 ] ] ) kit.at( [ x, y, - 0.132 ], () => { kit.lathe( [ [ 0.02, r + 0.008 ], [ - 0.014, r + 0.008 ], [ - 0.014, r ] ], { mat: 'dark', seg: 14, lod: 0, cell: 0 } ); kit.lathe( [ [ - 0.01, r ], [ - 0.01, 0 ] ], { mat: 'night', face: - 1, seg: 14, lod: 1, cell: 0 } ); } ); } ); } );
	kit.both( s => {

		// landing light, probes on their masts, warning sensor on the shoulder of the nose
		kit.stand( [ 0.407, 1.77, 1.15 ], [ 1, 0, - 0.2 ], () => { kit.lathe( [ [ - 0.02, 0.1 ], [ 0.025, 0.095 ], [ 0.03, 0.08 ] ], { axis: 'y', mat: 'plain', seg: 20, lod: 1 } ); kit.lathe( [ [ 0.024, 0.08 ], [ 0.03, 0 ] ], { axis: 'y', mat: 'lamp', face: 1, seg: 20, lod: 1 } ); }, UP );
		kit.tube( [ [ 0.24, 2.0, 1.62 ], [ 0.27, 2.17, 1.6 ] ], 0.014, { mat: 'dark', seg: 6, lod: 1 } ); kit.tube( [ [ 0.27, 2.175, 1.72 ], [ 0.27, 2.175, 1.36 ] ], t => 0.012 - 0.005 * t, { mat: 'dark', seg: 6, lod: 1 } );
		kit.stand( [ 0.33, 1.74, 0.78 ], [ 0.95, 0.1, - 0.2 ], () => kit.lathe( [ [ - 0.03, 0.06 ], [ 0.02, 0.056 ], [ 0.045, 0.03 ], [ 0.048, 0 ] ], { axis: 'y', mat: 'dark', seg: 14, lod: 1 } ), UP );
		// joints and hatches of the nose
		for ( const q of [ 0.95, 1.56, 1.9 ] ) { const [ , w, top, low ] = along( ROWS, q ); joint( kit, [ [ w + 0.001, low + 0.42 * w + 0.03, q ], [ w + 0.001, top - 0.2 * w - 0.02, q ] ] ); }
		flank( kit, 3.1, 1.36, () => door( kit, 0.26, 0.3, { latch: true } ) );
		// doors of the crew, front left and rear right: each carries a box with a blunt rear below its window, the joints run down to the foot of the door
		{ const [ z0, z1, y0 ] = s < 0 ? [ 1.98, 2.96, 1.48 ] : [ 3.58, 4.56, 1.77 ], door = s < 0 ? 'door_gunner' : 'door_pilot'; part( kit, door, () => { kit.tubular( [ [ 0, 0.01, 0.04, 0.24 ], [ 0.1, 0.12, 0, 0.27 ], [ 0.78, 0.15, 0.08, 0.38 ], [ 0.9, 0.135, 0.1, 0.38 ], [ 0.94, 0.09, 0.14, 0.36 ] ].map( ( [ q, out, a, b ] ) => { const [ , w ] = along( ROWS, z0 + q ), d = Math.min( 0.05, out ); return { z: z0 + q, pts: [ [ w - 0.02, y0 + b ], [ w + out, y0 + b - d ], [ w + out, y0 + a + d ], [ w - 0.02, y0 + a ] ] }; } ), { round: 0.03, step: 0.34, arcs: [ 3, 1, 0, 0 ], mat: 'plain', matOf: ( b, f ) => f === 3 ? null : undefined, lod: 2 } );
			const w = along( ROWS, z0 + 0.94 )[ 1 ]; kit.polys( [ { v: [ [ w - 0.02, y0 + 0.36 ], [ w - 0.02, y0 + 0.14 ], [ w + 0.09, y0 + 0.19 ], [ w + 0.09, y0 + 0.31 ] ].map( p => [ ...p, z0 + 0.94 ] ) } ], { mat: 'plain', bevel: 0, cell: 0, lod: 2 } ); } );
			const x = q => along( ROWS, q )[ 1 ] + 0.001, top = y0 + ( s < 0 ? 0.48 : 0.36 ); joint( kit, [ [ x( z0 - 0.04 ), top, z0 - 0.04 ], [ x( z0 - 0.04 ), y0 - 0.02, z0 - 0.04 ], [ x( z1 ), y0 - 0.02, z1 ], [ x( z1 ), top, z1 ] ], { round: 0.05 } );
			// the sheet of the door itself, a hair proud of the skin behind it, its inside, and the hole it leaves: dark, with a rim, the pins of its two hinges and what held it at the back
			const q = d => [ [ x( z1 ) + d, y0 - 0.02, z1 ], [ x( z0 - 0.04 ) + d, y0 - 0.02, z0 - 0.04 ], [ x( z0 - 0.04 ) + d, top, z0 - 0.04 ], [ x( z1 ) + d, top, z1 ] ];
			part( kit, door, () => kit.polys( [ { v: q( 0.0008 ) }, { v: q( - 0.014 ).reverse(), mat: 'cockpit' } ], { bevel: 0, cell: 0, lod: 2 } ) );
			kit.stump( door, () => { kit.polys( [ { v: q( 0.005 ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); kit.tube( [ ...q( 0.006 ), q( 0.006 )[ 0 ] ], 0.012, { mat: 'primer', seg: 4, lod: 1 } ); for ( const y of [ 0.1, 0.36 ] ) kit.block( [ x( z0 ) + 0.012, y0 + y, z0 - 0.02 ], [ 0.03, 0.09, 0.05 ], { mat: 'steel', bevel: 0.005, cell: 0, lod: 1 } ); ragged( kit, q( 0.006 )[ 1 ], q( 0.006 )[ 2 ], [ 0.6, 0, - 1 ], OUT, { deep: 0.05, n: 7, seed: 4 + s, mat: 'plain' } ); }, 2 ); }
		// equipment bay: its skin, joints, rivets along its edges. Its lower edge ends inside the belly, which slopes in at 45 degrees and rises towards the tail
		kit.tubular( BAY.map( ( [ z, out ] ) => { const [ , w, , low ] = along( ROWS, z ), k = clamp( out / 0.265, 0, 1 ), y = ( q, d ) => q + d * ( 1 - k ), foot = Math.max( BAY_LOW - 0.17 * k, low + 0.1 ); return { z, pts: [ [ w - 0.03, BAY_TOP + 0.16 * k ], [ w + out, y( BAY_TOP, - 0.05 ) ], [ w + out, Math.max( y( BAY_LOW, 0.05 ), foot + 0.05 ) ], [ w - Math.max( 0, low + 0.42 * w - foot ) - 0.05, foot ] ] }; } ), { round: i => i === 1 ? 0.07 : 0.12, step: 0.34, arcs: [ 4, 2, 1, 0 ], matOf: ( b, f ) => f === 3 ? null : f === 2 ? 'belly' : undefined, lod: 3 } );
		for ( const q of [ 3.75, 4.75, 5.7, 6.5, 7.1 ] ) { const x = along( ROWS, q )[ 1 ] + along( BAY, q )[ 1 ] + 0.001; joint( kit, [ [ x, BAY_LOW + 0.06, q ], [ x, BAY_TOP - 0.05, q ] ] ); }
		for ( const y of [ BAY_LOW + 0.05, BAY_TOP - 0.04 ] ) for ( const [ q0, q1 ] of [ [ 4.15, 4.95 ], [ 5.05, 6.55 ] ] ) { const p = q => [ along( ROWS, q )[ 1 ] + along( BAY, q )[ 1 ], y, q ]; rivets( kit, p( q0 ), p( q1 ), Math.round( ( q1 - q0 ) * 13 ), OUT ); }
		for ( const [ q, y ] of s < 0 ? [ [ 2.5, 1.28 ], [ 2.62, 1.05 ] ] : [ [ 3.5, 1.52 ], [ 3.42, 1.25 ] ] ) flank( kit, q, y, () => { kit.box( [ - 0.09, - 0.01, - 0.05 ], [ 0.09, 0.003, 0.05 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ - 0.1, - 0.005, 0.045 ], [ 0.1, 0.02, 0.06 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 1 } ); } );
		// hatches of the equipment bay and the tank, air slots, grille
		for ( const [ q, y, w, l ] of [ [ 5.22, 1.36, 0.5, 0.34 ], [ 6.1, 1.36, 0.62, 0.34 ], [ 6.82, 1.36, 0.4, 0.3 ], [ 7.45, 1.98, 0.5, 0.34 ] ] ) flank( kit, q, y, () => door( kit, w, l, { latch: true } ) );
		for ( const [ q, y ] of [ [ 5.0, 1.96 ], [ 5.75, 1.97 ], [ 6.6, 1.98 ], [ 8.35, 1.9 ] ] ) flank( kit, q, y, () => kit.panel( 0.52, 0.34 ) );
		for ( let i = 0; i < 4; i ++ ) flank( kit, 8.12 + i * 0.07, 1.62, () => kit.box( [ - 0.012, - 0.01, - 0.1 ], [ 0.012, 0.003, 0.1 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ) );
		for ( const [ q0, q1, y ] of [ [ 2.0, 3.0, 1.34 ], [ 4.7, 7.7, 1.78 ] ] ) { const a = along( ROWS, q0 )[ 1 ], b = along( ROWS, q1 )[ 1 ]; rivets( kit, [ a, y, q0 ], [ b, y, q1 ], Math.round( ( q1 - q0 ) * 13 ), OUT ); }

	} );
	// belly: flat window of the Doppler radar, blade antennas, light
	kit.stand( [ 0, 0.95, 8.54 ], [ 0, - 1, 0.16 ], () => kit.box( [ - 0.26, - 0.01, - 0.36 ], [ 0.26, 0.012, 0.36 ], { mat: 'radome', bevel: 0.006, cell: 0, lod: 1 } ) );
	bladeAntenna( kit, 5.9, 0.8 );
	kit.at( [ 0, 0.79, 4.9 ], () => kit.lathe( [ [ 0.01, 0.05 ], [ - 0.03, 0.04 ], [ - 0.045, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );

}

/** Corners of a flat polygon moved inwards by one width per edge, edge i from corner i to i + 1. */
const inset = ( pts, width ) => { const n = pts.length, N = unit( areaNormal( pts ) ), into = i => cross( N, unit( sub( pts[ ( i + 1 ) % n ], pts[ i ] ) ) ); return pts.map( ( p, i ) => { const j = ( i + n - 1 ) % n, a = into( j ), b = into( i ), k = dot( a, b ), d = 1 - k * k; return add( p, add( mul( a, ( width[ j ] - width[ i ] * k ) / d ), mul( b, ( width[ i ] - width[ j ] * k ) / d ) ) ); } ); };
/** Tub, crew and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/mi28n.js draws the inside. */
const pit = ( kit, fn ) => kit.breakable( 'pit', 0, fn );
/** Window in a broad painted frame, edges as in kit.sash(). The glass ends at the round opening: a pane less than 3 mm behind paint shows through it. */
const windowIn = ( kit, pts, width, r, glass = pit ) => {

	const q = inset( pts, width ), n = q.length, open = q.flatMap( ( p, i ) => { const a = sub( q[ ( i + n - 1 ) % n ], p ), b = sub( q[ ( i + 1 ) % n ], p ), k = Math.min( r, len( a ) * 0.45, len( b ) * 0.45 ), f = mad( p, unit( a ), k ), g = mad( p, unit( b ), k ); return Array.from( { length: 5 }, ( _, j ) => mix( mix( f, p, j / 4 ), mix( p, g, j / 4 ), j / 4 ) ); } );
	kit.sash( pts, width, { r } ); glass( kit, () => kit.with( { mat: 'pane', burns: true }, () => kit.polys( [ { v: open } ], { bevel: 0, cell: 0, lod: 2 } ) ) );

};

/** A door of the cockpit: its frame is the piece, its glass lies on a bone of the same piece whose name begins with "pit", so that it folds away like the rest while the player sits in here and still flies off with the door. */
const doorIn = ( kit, id, fn ) => { const name = 'pit_' + id; if ( ! kit.boneId.has( name ) ) { kit.bone( name, { kind: 'part' } ); kit.piece( id, { bones: [ name ] } ); } part( kit, id, () => fn( ( kit, draw ) => { const old = kit.st.bone; kit.st.bone = kit.boneId.get( name ); draw(); kit.st.bone = old; } ) ); };
/** Point on the slanted side of canopy or gearbox housing. */
export const pane = ( s, y ) => { const [ , w, top ] = along( HOUSING, s ); return [ w + 0.1 * ( top - y ), y, s ]; };

function canopy( kit ) {

	const R = ROOF, corner = ( i, side, up ) => up ? [ side * R[ i ].xt, R[ i ].top, R[ i ].s ] : [ side * R[ i ].x, R[ i ].sill, R[ i ].s ], lo = i => corner( i, 1, false ), hi = i => corner( i, 1, true );
	// inside: floor, walls and what the crew sits in
	pit( kit, () => kit.with( { mat: 'cockpit' }, () => {

		const walls = [], wide = 0.45; for ( let i = 0; i < 4; i ++ ) for ( const s of [ - 1, 1 ] ) { const a = R[ i ], b = R[ i + 1 ], v = [ [ s * a.x, a.sill, a.s ], [ s * a.x, 1.3, a.s ], [ s * b.x, 1.3, b.s ], [ s * b.x, b.sill, b.s ] ]; walls.push( { v: s > 0 ? v : v.reverse() } ); }
		walls.push( { v: [ [ - R[ 0 ].x, 1.3, 1.77 ], [ R[ 0 ].x, 1.3, 1.77 ], [ R[ 0 ].x, 2.05, 1.77 ], [ - R[ 0 ].x, 2.05, 1.77 ] ] } ); walls.push( { v: [ corner( 3, - 1, true ), hi( 3 ), hi( 4 ), corner( 4, - 1, true ) ].map( ( [ x, y, s ] ) => [ x, y - 0.015, s ] ) } ); kit.polys( walls, { bevel: 0, cell: 0.3, lod: 1 } );
		kit.box( [ - wide, 1.24, 1.77 ], [ wide, 1.3, 4.15 ], { bevel: 0, lod: 1 } ); kit.box( [ - wide, 1.3, 3.0 ], [ wide, 1.75, 4.15 ], { bevel: 0.01, lod: 1 } );
		{ const { x, xt, sill, top } = R[ 4 ]; kit.polys( [ { v: [ [ - x, 1.7, 4.16 ], [ x, 1.7, 4.16 ], [ x, sill, 4.16 ], [ xt, top - 0.02, 4.16 ], [ - xt, top - 0.02, 4.16 ], [ - x, sill, 4.16 ] ].reverse() } ], { bevel: 0, lod: 1 } ); }
		// instrument panels with their screens, consoles, wall between the two cockpits
		kit.prism( 'x', [ [ 1.86, 1.62 ], [ 1.86, 2.04 ], [ 2.0, 2.11 ], [ 2.12, 2.07 ], [ 2.06, 1.6 ] ], - 0.34, 0.34, { bevel: 0.015, lod: 1 } ); kit.prism( 'x', [ [ 3.04, 2.06 ], [ 3.04, 2.46 ], [ 3.18, 2.54 ], [ 3.3, 2.48 ], [ 3.24, 2.06 ] ], - 0.36, 0.36, { bevel: 0.015, lod: 1 } );
		for ( const [ y, s ] of [ [ 1.86, 2.095 ], [ 2.29, 3.275 ] ] ) for ( const x of [ - 0.16, 0.16 ] ) kit.box( [ x - 0.09, y - 0.09, s ], [ x + 0.09, y + 0.09, s + 0.012 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.3, 1.3, 2.14 ], [ s * 0.47, 1.8, 2.84 ], { bevel: 0.01, lod: 1 } ); kit.box( [ s * 0.32, 1.75, 3.36 ], [ s * 0.5, 2.14, 4.1 ], { bevel: 0.01, lod: 1 } ); }
		kit.box( [ - 0.44, 1.3, 2.92 ], [ 0.44, 2.49, 2.97 ], { bevel: 0.005, lod: 1 } );

	} ) );
	const crew = { suit: 'crewsuit', helmet: 'helmet', mask: false, lean: 0.12, seat: 'cockpit' }; pit( kit, () => { kit.at( [ 0, 1.44, 2.44 ], () => kit.pilot( crew ) ); kit.at( [ 0, 2.0, 3.73 ], () => kit.pilot( crew ) ); } );

	// flat armoured glass: a windscreen for each man, one window on each side of him. The roofs behind the windscreens are metal, the front one with a small pane
	kit.polys( [ { v: [ corner( 3, - 1, true ), hi( 3 ), hi( 4 ), corner( 4, - 1, true ) ].reverse() } ], { bevel: 0, mat: 'plain', lod: 3 } );
	const top = ( i, w ) => windowIn( kit, [ corner( i + 1, - 1, true ), hi( i + 1 ), hi( i ), corner( i, - 1, true ) ], w, 0.035 ); top( 0, [ 0.05, 0.075, 0.055, 0.075 ] ); top( 1, [ 0.26, 0.2, 0.12, 0.2 ] ); top( 2, [ 0.06, 0.08, 0.06, 0.08 ] );
	kit.both( s => {

		// front window over the whole side; the rear one is cut off obliquely below, metal under it down to the sill
		const front = glass => windowIn( kit, [ lo( 2 ), lo( 1 ), lo( 0 ), hi( 1 ), hi( 2 ) ], [ 0.035, 0.035, 0.06, 0.055, 0.13 ], 0.06, glass ); if ( s < 0 ) doorIn( kit, 'door_gunner', front ); else front();
		const p = [ pane( 4.19, 2.58 ), pane( 3.32, 2.2 ), pane( 3.13, 2.52 + 0.23 * 0.43 / 0.51 ) ], rear = glass => windowIn( kit, [ p[ 0 ], p[ 1 ], p[ 2 ], hi( 3 ), hi( 4 ) ], [ 0.045, 0.06, 0.07, 0.065, 0.08 ], 0.06, glass ); if ( s > 0 ) doorIn( kit, 'door_pilot', rear ); else rear();
		kit.polys( [ [ lo( 4 ), lo( 3 ), p[ 1 ], p[ 0 ] ], [ lo( 3 ), lo( 2 ), p[ 1 ] ], [ p[ 1 ], lo( 2 ), hi( 2 ), p[ 2 ] ] ].flatMap( v => [ { v }, { v: v.map( q => [ q[ 0 ] - 0.012, q[ 1 ], q[ 2 ] ] ).reverse(), mat: 'cockpit' } ] ), { mat: 'plain', bevel: 0, lod: 2 } );
		kit.tube( p, 0.014, { round: 0.03, mat: 'plain', seg: 6, lod: 2 } ); kit.tube( [ lo( 2 ), lo( 1 ), lo( 0 ) ], 0.014, { mat: 'plain', seg: 6, lod: 2 } );
		// edges where the plates meet, bolts of the glass, handle, hinges and lower edge of the door on this side
		for ( let i = 0; i < 4; i ++ ) kit.tube( [ hi( i ), hi( i + 1 ) ], 0.017, { mat: 'plain', seg: 6, lod: 2 } );
		for ( const i of [ 0, 2 ] ) for ( let k = 1; k < 9; k ++ ) { const a = hi( i ), b = hi( i + 1 ), t = k / 9, n = i ? [ 0, 0.79, - 0.61 ] : [ 0, 0.68, - 0.73 ]; kit.bolt( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t - 0.04, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + n[ 1 ] * 0.012, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t + n[ 2 ] * 0.012 ], n, 0.0055, { mat: 'plain' } ); }
		part( kit, s < 0 ? 'door_gunner' : 'door_pilot', () => { wall( kit, s < 0 ? 2.86 : 4.26, s < 0 ? 2.28 : 2.6, () => { kit.handle( [ 0, 0.01, - 0.07 ], [ 0, 0.01, 0.07 ], [ 0, 0.035, 0 ], 0.008, { mat: 'dark' } ); } );
		for ( const h of [ 0, 0.24 ] ) wall( kit, s < 0 ? 1.95 + h * 0.4 : 3.05, ( s < 0 ? 2.12 : 2.28 ) + h * 0.6, () => kit.block( [ 0, 0.016, 0 ], [ 0.1, 0.02, 0.05 ], { mat: 'plain', bevel: 0.005, cell: 0, lod: 0 } ) ); } );

	} );
	for ( let i = 1; i < 5; i ++ ) kit.tube( [ corner( i, - 1, true ), hi( i ) ], 0.014, { mat: 'plain', seg: 6, lod: 2 } );
	// far away: painted shell with four dark windows
	const far = ( v, mat ) => kit.polys( [ { v } ], { mat, bevel: 0, cell: 0, from: 3, lod: 3 } ), across = ( a, b, x, t0, t1, mat ) => { const p = ( side, t ) => [ side * x, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + ( mat === 'farpane' ? 0.012 : 0 ), a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ]; far( [ p( - 1, t1 ), p( 1, t1 ), p( 1, t0 ), p( - 1, t0 ) ], mat ); };
	for ( const i of [ 0, 1, 2 ] ) across( hi( i ), hi( i + 1 ), hi( i )[ 0 ], 0, 1, 'plain' ); for ( const i of [ 0, 2 ] ) across( hi( i ), hi( i + 1 ), 0.4, 0.1, 0.9, 'farpane' );
	kit.both( s => { far( [ lo( 2 ), lo( 0 ), hi( 1 ), hi( 2 ) ], 'plain' ); far( [ lo( 4 ), lo( 2 ), hi( 2 ), hi( 3 ), hi( 4 ) ], 'plain' ); for ( const [ v, id ] of [ [ [ [ 2.09, 2.3 ], [ 2.75, 2.43 ], [ 2.75, 2.13 ], [ 1.93, 2.1 ] ], s < 0 && 'door_gunner' ], [ [ [ 3.21, 2.7 ], [ 3.45, 2.89 ], [ 4.11, 3.0 ], [ 4.11, 2.62 ], [ 3.36, 2.28 ] ], s > 0 && 'door_pilot' ] ] ) { const draw = () => far( v.map( ( [ q, y ] ) => { const [ x, , z ] = pane( q, y ); return [ x + 0.014, y, z ]; } ), 'farpane' ); if ( id ) part( kit, id, draw ); else draw(); } } );
	// wipers ( the cockpit draws the pilot's own one parked at the side ), sensor on the front roof
	kit.tube( [ [ 0.02, 2.11, 1.785 ], [ - 0.06, 2.225, 1.895 ], [ 0.05, 2.32, 1.98 ] ], 0.007, { mat: 'black', seg: 4, lod: 1 } ); pit( kit, () => kit.tube( [ [ 0.02, 2.565, 2.92 ], [ - 0.05, 2.736, 3.12 ], [ 0.05, 2.896, 3.31 ] ], 0.007, { mat: 'black', seg: 4, lod: 1 } ) );
	kit.at( [ 0.32, 2.5, 2.7 ], () => kit.lathe( [ [ - 0.05, 0.035 ], [ 0.03, 0.03 ], [ 0.045, 0 ] ], { axis: 'y', mat: 'dark', seg: 12, lod: 1 } ) );

}

/**
 * Skin of the exhaust hood of the right engine: u from front to rear, v from its inner lower edge over the top to the outer one; k = metres inwards.
 * A box one step wider than the cowling, level at first, then down to a sharp edge behind the root of the boom; it spreads outwards and is open below.
 */
const HOOD = [ 6.76, 9.02 ], hood = ( u, v, k = 0 ) => {

	const s = HOOD[ 0 ] + ( HOOD[ 1 ] - HOOD[ 0 ] ) * u, foot = 2.09 - 0.12 * u, h = ( 2.965 - foot ) * ( 1 - Math.max( 0, ( s - 7.75 ) / ( HOOD[ 1 ] - 7.75 ) ) ** 1.5 ), a = ( 1 - v ) * Math.PI, c = Math.cos( a ), w = 0.402 - k + ( c > 0 ? 0.09 : - 0.04 ) * u;
	return [ 1.04 + Math.sign( c ) * Math.abs( c ) ** 0.6 * w, foot + Math.sin( a ) ** 0.6 * Math.max( 0, h - k ), s ];

};
function engines( kit ) {

	// the doors on the outside of the cowling reach from the third to the fifth section and are pieces of their own; behind them one looks into the engine bay, see stumps()
	const X = 1.04, Y = 2.52, end = ringAt( 7.22, X, Y, 0.378, 0.418, 0.5 ), mid = ringAt( 5.7, X, Y, 0.37, 0.396, 0.5 ), last = { z: 6.74, pts: mid.pts.map( ( p, i ) => p.map( ( v, j ) => v + ( end.pts[ i ][ j ] - v ) * ( 6.74 - 5.7 ) / 1.52 ) ) }, nacelle = [ ringAt( 5.005, X, Y, 0.3, 0.32, 0.586 ), ringAt( 5.035, X, Y, 0.335, 0.355, 0.56 ), ringAt( 5.155, X, Y, 0.36, 0.38, 0.51 ), mid, last, end ], open = ( b, f ) => ( b === 2 || b === 3 ) && f < 3;
	kit.both( side => {

		const k = side > 0 ? 'r' : 'l', cowl = fn => part( kit, 'cowl_' + k, fn ), look = { round: 0.16, step: 0.3, arcs: [ 4, 2, 1, 0 ] }; share( kit, nacelle, look, ( b, f ) => ! open( b, f ) );
		cowl( () => { share( kit, nacelle, look, open ); share( kit, [ last, mid, nacelle[ 2 ] ].map( r => ( { z: r.z, pts: r.pts.map( ( [ x, y ] ) => [ X + ( x - X ) * 0.965, Y + ( y - Y ) * 0.965 ] ) } ) ), { mat: 'primer', round: 0.16, step: 0.6, arcs: [ 1, 0, 0, 0 ], lod: 2 }, ( b, f ) => f < 3 ); } );
		// dust protector: a ball in front of a round collar, the air goes in through the gap between them; three pipes from the collar back under the cowling
		kit.at( [ X, Y, - 0.045 ], () => kit.polys( [ { v: ringAt( 5.09, 0, 0, 0.31, 0.33, 0.56 ).pts.map( p => [ ...p, 5.09 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } ) );
		part( kit, 'intake_' + k, () => kit.at( [ X, Y, - 0.045 ], () => {

			kit.lathe( [ [ 4.98, 0.262 ], [ 5.1, 0.25 ] ], { mat: 'inside', inside: true, cell: 0, lod: 1 } );
			kit.lathe( [ [ 5.1, 0.16 ], [ 4.98, 0.2 ], [ 4.92, 0.232 ], [ 4.87, 0.24 ], [ 4.82, 0.231 ], [ 4.77, 0.198 ], [ 4.738, 0.15 ], [ 4.722, 0.09 ], [ 4.716, 0 ] ], { crease: 50, mat: 'drum', lod: 3 } );
			kit.lathe( [ [ 5.08, 0.352 ], [ 5.02, 0.36 ], [ 4.975, 0.345 ], [ 4.952, 0.315 ], [ 4.953, 0.285 ], [ 4.98, 0.262 ] ], { crease: 50, mat: 'drum', lod: 3 } );
			for ( let i = 0; i < 8; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 8 * TAU }, () => kit.box( [ - 0.012, 0.19, 4.965 ], [ 0.012, 0.28, 5.02 ], { mat: 'drum', bevel: 0, cell: 0, lod: 1 } ) );
			for ( const x of [ - 0.11, 0, 0.11 ] ) kit.tube( [ [ x, - 0.27, 4.97 ], [ x, - 0.35, 4.93 ], [ x, - 0.42, 5.08 ], [ x, - 0.385, 5.3 ] ], 0.024, { round: 0.06, mat: 'plain', seg: 8, lod: 1 } );

		} ) );
		// cowling: doors with their latches, joints, upright slats of the cooling air, light on the flank
		cowl( () => { for ( const [ s, l ] of [ [ 5.52, 0.5 ], [ 6.14, 0.56 ] ] ) kit.stand( [ X + 0.372, Y, s ], OUT, () => door( kit, l, 0.42, { latch: true } ), UP ); } );
		for ( const s of [ 5.24, 5.82, 6.46 ] ) { cowl( () => joint( kit, [ [ X + 0.373, 2.3, s ], [ X + 0.373, 2.74, s ] ] ) ); joint( kit, [ [ X - 0.18, 2.929, s ], [ X + 0.18, 2.929, s ] ] ); }
		cowl( () => kit.stand( [ X + 0.375, Y + 0.02, 6.62 ], OUT, () => kit.grille( 0.22, 0.42, 5, { h: 0.024, mat: 'plain' } ) ) );
		for ( const s of [ 6.14 ] ) kit.stand( [ X, 2.93, s ], UP, () => door( kit, 0.32, 0.5 ) );
		cowl( () => kit.stand( [ X + 0.363, 2.7, 5.28 ], OUT, () => { kit.lathe( [ [ 0, 0.045 ], [ 0.02, 0.045 ], [ 0.03, 0.032 ] ], { axis: 'y', mat: 'dark', seg: 12, lod: 1 } ); kit.lathe( [ [ 0.028, 0.032 ], [ 0.05, 0.02 ], [ 0.054, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ); } ) );
		// hood that turns the exhaust down and outwards, sooty within, with the pipe under it; plates close its front corners below the bevelled edges of the cowling
		part( kit, 'hood_' + k, () => {

		kit.skin( ( u, v ) => hood( u, v ), [ 14, 18 ], 2.2, { mat: 'plain', lod: 3 } ); kit.skin( ( u, v ) => hood( 0, v, 0.06 * ( 1 - u ) ), [ 1, 18 ], 0.9, { mat: 'plain', lod: 2 } );
		for ( const x of [ - 1, 1 ] ) { const v = [ [ 0.401, 2.36 ], [ 0.401, 2.09 ], [ 0.14, 2.09 ], [ 0.14, 2.12 ] ].map( ( [ a, y ] ) => [ X + x * a, y, 6.762 ] ), w = x > 0 ? v : v.slice().reverse(); kit.polys( [ { v: w }, { v: w.map( p => [ p[ 0 ], p[ 1 ], 6.766 ] ).reverse(), mat: 'soot' } ], { mat: 'plain', bevel: 0, cell: 0, lod: 2 } ); }
		kit.with( { mat: 'soot', heat: { exhaust: 0.75 } }, () => { kit.skin( ( u, v ) => hood( u, 1 - v, 0.035 ), [ 12, 18 ], 1.7, { lod: 3 } ); } );
		for ( const v of [ 0, 1 ] ) kit.tube( Array.from( { length: 7 }, ( _, i ) => { const p = hood( i / 6, v, 0.01 ); return p; } ), 0.016, { mat: 'plain', seg: 6, lod: 1 } );
		for ( let i = 0; i < 16; i ++ ) { const p = hood( 0.03, 0.06 + i * 0.0587, - 0.001 ), a = Math.PI * ( 1 - ( 0.06 + i * 0.0587 ) ); kit.bolt( p, [ Math.cos( a ), Math.sin( a ), 0 ], 0.006, { mat: 'plain' } ); }

		} );
		kit.with( { mat: 'soot', heat: { exhaust: 0.75 } }, () => { kit.polys( [ { v: end.pts.map( ( [ x, y ] ) => { const k = y > Y ? 0.95 : 1; return [ X + ( x - X ) * k, Y + ( y - Y ) * k, 7.22 ]; } ).reverse() } ], { bevel: 0, cell: 0, lod: 3 } ); } );
		kit.at( [ X + 0.02, 2.46, 7.27 ], { pitch: 0.6, yaw: 0.4 }, () => kit.with( { heat: { exhaust: 1 } }, () => { kit.lathe( [ [ - 0.12, 0.26 ], [ 0.42, 0.235 ], [ 0.42, 0.227 ] ], { mat: 'heatsteel', lod: 2 } ); kit.lathe( [ [ 0.0, 0.23 ], [ 0.42, 0.228 ] ], { mat: 'soot', inside: true, lod: 2 } ); kit.lathe( [ [ 0.02, 0.23 ], [ 0.02, 0 ] ], { mat: 'inside', face: 1, lod: 2 } ); } ) );
		// sloping deck between engine and gearbox housing with its louvres, the box that cools the oil on top
		const deckAt = ( z, k, x = 0.76 ) => ( { z, pts: [ [ 0.38, 2.98 - k * 0.6 ], [ x, 2.76 - k * 0.5 ], [ x, 2.16 ], [ 0.38, 2.16 ] ] } ); kit.tubular( [ deckAt( 5.26, 0.25 ), deckAt( 5.5, 0 ), deckAt( 7.5, 0.02 ), deckAt( 8.1, 0.3, 0.66 ), { z: 9.25, pts: [ [ 0.2, 2.24 ], [ 0.27, 2.2 ], [ 0.27, 2.1 ], [ 0.2, 2.1 ] ] } ], { round: 0.05, step: 0.4, arcs: [ 2, 1, 0, 0 ], matOf: ( b, f ) => f === 3 ? null : 'plain', lod: 3 } ); kit.polys( [ { v: deckAt( 5.26, 0.25 ).pts.map( p => [ ...p, 5.26 ] ) } ], { mat: 'plain', bevel: 0, cell: 0, lod: 3 } );
		for ( let i = 0; i < 7; i ++ ) kit.stand( [ 0.575, 2.868, 6.2 + i * 0.13 ], [ 0.5, 0.866, 0 ], () => { kit.box( [ - 0.13, - 0.01, - 0.03 ], [ 0.13, 0.002, 0.03 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.prism( 'x', [ [ - 0.045, 0 ], [ - 0.03, 0.026 ], [ 0.012, 0.03 ], [ - 0.03, 0.006 ] ], - 0.14, 0.14, { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ); } );
		kit.prism( 'x', [ [ 5.38, 2.72 ], [ 5.38, 3.02 ], [ 5.46, 3.08 ], [ 5.98, 3.02 ], [ 6.14, 2.84 ], [ 6.14, 2.72 ] ], 0.56, 0.84, { mat: 'plain', bevel: 0.02, lod: 2 } ); kit.box( [ 0.59, 2.84, 5.372 ], [ 0.81, 3.01, 5.385 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); for ( const x of [ 0.645, 0.7, 0.755 ] ) kit.box( [ x - 0.005, 2.84, 5.355 ], [ x + 0.005, 3.01, 5.385 ], { mat: 'plain', bevel: 0, cell: 0, lod: 0 } );

	} );

}

function deck( kit ) {

	kit.tube( [ [ 0, SHAFT( 8.95 ), 8.95 ], [ 0, SHAFT( BREAK ), BREAK ] ], 0.095, { mat: 'plain', seg: 14, lod: 2 } );          // foot of the cover over the tail shaft, the rest of it is on the boom
	kit.tubular( ROOF.slice( 4 ).map( r => ( { z: r.s, pts: [ [ r.xt, r.top ], [ r.x, r.sill ], [ - r.x, r.sill ], [ - r.xt, r.top ] ] } ) ), { round: i => i % 3 === 0 ? 0.14 : 0, step: 0.3, arcs: [ 4, 2, 1, 0 ], matOf: ( b, f ) => f === 1 ? null : undefined } );
	const ridge = s => along( HOUSING, s )[ 2 ];
	kit.both( () => {

		// flat side behind the pilot: grille, hatches, steps to the rotor head
		wall( kit, 4.98, 2.86, () => kit.grille( 0.22, 0.24, 5, { h: 0.02, mat: 'plain' } ) ); wall( kit, 4.88, 2.46, () => door( kit, 0.5, 0.3, { bolts: 0.1 } ) ); wall( kit, 4.52, 2.66, () => kit.lathe( [ [ - 0.01, 0.062 ], [ 0.006, 0.06 ], [ 0.006, 0.048 ], [ 0.001, 0 ] ], { axis: 'y', mat: 'dark', seg: 18, lod: 1 } ) );
		for ( const s of [ 5.2, 5.95 ] ) { kit.at( [ ROOF[ 5 ].xt - 0.03, ridge( s ) - 0.01, s ], () => kit.handle( [ 0, 0, - 0.08 ], [ 0, 0, 0.08 ], [ 0.02, 0.05, 0 ], 0.009, { mat: 'dark' } ) ); }
		rivets( kit, [ 0.4, ridge( 6.05 ) + 0.001, 6.05 ], [ 0.37, ridge( 7.95 ) + 0.001, 7.95 ], 24, UP );

	} );
	for ( const [ s, w, l ] of [ [ 5.98, 0.5, 0.4 ], [ 6.55, 0.6, 0.54 ], [ 7.25, 0.6, 0.6 ] ] ) kit.stand( [ 0, ridge( s ), s ], [ 0, 1, s < 6 ? - 0.069 : 0.105 ], () => door( kit, w, l, { bolts: 0.11 } ) );
	kit.stand( [ 0, ridge( 8.33 ), 8.33 ], [ 0, 0.796, 0.605 ], () => kit.grille( 0.42, 0.3, 6, { h: 0.024, mat: 'plain' } ) );
	// outlet of the auxiliary power unit: a short round pipe that looks aft over the root of the boom
	kit.at( [ 0, 2.6, 0 ], () => { kit.lathe( [ [ 8.4, 0.1 ], [ 8.6, 0.155 ], [ 8.98, 0.15 ], [ 8.985, 0.138 ] ], { mat: 'plain', lod: 2 } ); kit.with( { heat: { exhaust: 0.2 } }, () => { kit.lathe( [ [ 8.7, 0.13 ], [ 8.985, 0.138 ] ], { mat: 'soot', inside: true, lod: 2 } ); kit.lathe( [ [ 8.72, 0.135 ], [ 8.72, 0 ] ], { mat: 'inside', face: 1, lod: 2 } ); } ); } );
	kit.at( [ 0.2, ridge( 7.72 ), 7.72 ], () => kit.lathe( [ [ - 0.03, 0.05 ], [ 0.04, 0.045 ], [ 0.07, 0.028 ], [ 0.075, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );

}

/** Mast: fairing, swash plate that stands still with its three jacks; square to the rotor. */
function mast( kit ) {

	kit.at( [ 0, 0, S0 ], () => {

		kit.lathe( [ [ 3.1, 0.46 ], [ 3.27, 0.42 ], [ 3.31, 0.3 ], [ 3.35, 0.25 ], [ 3.35, 0.16 ], [ 3.56, 0.13 ] ], { axis: 'y', mat: 'plain', lod: 3 } ); kit.lathe( [ [ 3.42, 0.15 ], [ 3.42, 0.33 ], [ 3.435, 0.35 ], [ 3.475, 0.35 ], [ 3.49, 0.33 ], [ 3.49, 0.15 ] ], { axis: 'y', mat: 'alu', lod: 2 } );
		for ( let i = 0; i < 3; i ++ ) { const a = i / 3 * TAU + 0.5; kit.rod( [ Math.cos( a ) * 0.36, 3.12, Math.sin( a ) * 0.36 ], [ Math.cos( a ) * 0.31, 3.44, Math.sin( a ) * 0.31 ], 0.03, { mat: 'steel', lod: 1 } ); }

	} );

}

/** Height of the cover over the drive shaft along the boom. */
const SHAFT = s => s < 9.4 ? 2.27 - ( s - 8.95 ) * 0.035 / 0.45 : 2.235 - ( s - 9.4 ) * 0.07 / 4.9;

/** Everything behind the break: it is one piece, with stabiliser, tail wheel and tail rotor sitting on it as pieces of their own. */
function tail( kit ) {

	skin( kit, bay => bay === BOOM ); kit.polys( [ { v: C[ 10 ].pts.map( p => [ ...p, 15.2 ] ).reverse() } ], { bevel: 0, lod: 2 } );
	kit.tubular( [ C[ 10 ], octagon( 15.32, 0.1, 2.12, 1.43 ), octagon( 15.44, 0.025, 2.08, 1.46 ) ], { round: 0.08, step: 0.4, lod: 2 } ); kit.polys( [ { v: octagon( 15.44, 0.025, 2.08, 1.46 ).pts.map( p => [ ...p, 15.44 ] ).reverse() } ], { bevel: 0, cell: 0, lod: 2 } );                      // the boom runs out into the foot of the fin
	kit.both( () => {

		// frames under the skin, hatches, step
		for ( let i = 0; i < 6; i ++ ) { const q = 9.3 + i * 0.98, [ , w, top, low ] = along( ROWS, q ), a = [ w, low + 0.44 * w, q ], b = [ w, top - 0.36 * w, q ]; rivets( kit, a, b, 9, OUT ); joint( kit, [ [ w + 0.001, a[ 1 ], q + 0.02 ], [ w + 0.001, b[ 1 ], q + 0.02 ] ] ); }
		flank( kit, 10.2, 1.62, () => door( kit, 0.42, 0.26 ) ); flank( kit, 13.0, 1.72, () => kit.panel( 0.4, 0.24 ) );
		// wire antenna along the lower edge of the boom on short posts
		const w0 = along( ROWS, 11.4 ), w1 = along( ROWS, 13.4 ); kit.tube( [ [ w0[ 1 ] * 0.8, w0[ 3 ] - 0.03, 11.4 ], [ w1[ 1 ] * 0.8, w1[ 3 ] - 0.03, 13.4 ] ], 0.007, { mat: 'dark', seg: 5, lod: 1 } ); for ( const q of [ 11.4, 12.4, 13.4 ] ) { const [ , w, , low ] = along( ROWS, q ); kit.rod( [ w * 0.8, low - 0.035, q ], [ w * 0.72, low + 0.08, q ], 0.009, { mat: 'dark', seg: 5, lod: 0 } ); }

	} );
	bladeAntenna( kit, 9.7, 1.08 );
	// cover of the drive shaft along the boom, in steps so that it bends with it; its clips, antennas, step in front of the fin
	kit.tube( [ BREAK, 9.4, 10.2, 11, 11.8, 12.6, 13.4, 14.3 ].map( s => [ 0, SHAFT( s ), s ] ), 0.095, { mat: 'plain', seg: 14, lod: 1 } ); kit.with( { cap: 2 }, () => kit.tube( [ BREAK, 9.4, 14.3 ].map( s => [ 0, SHAFT( s ), s ] ), 0.095, { mat: 'plain', seg: 14, from: 2, lod: 2 } ) ); for ( let i = 0; i < 7; i ++ ) { const s = 9.5 + i * 0.7; kit.block( [ 0, 2.329 - ( s - 9.4 ) * 0.0143, s ], [ 0.12, 0.012, 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 0 } ); }
	kit.prism( 'x', [ [ 10.44, 2.22 ], [ 10.68, 2.22 ], [ 10.65, 2.7 ], [ 10.5, 2.7 ] ], - 0.03, 0.03, { mat: 'radome', bevel: 0.012, lod: 2 } ); kit.at( [ 0, 2.28, 11.75 ], () => kit.lathe( [ [ 0, 0.06 ], [ 0.05, 0.05 ], [ 0.09, 0.03 ], [ 0.1, 0 ] ], { axis: 'y', mat: 'red', seg: 14, lod: 1 } ) );
	kit.prism( 'x', [ [ 14.17, 2.08 ], [ 14.2, 2.31 ], [ 14.55, 2.31 ], [ 14.85, 2.08 ] ], - 0.12, 0.12, { mat: 'plain', bevel: 0.03, lod: 2 } );
	// stabiliser on the left only, opposite the rotor, with its strut
	part( kit, 'stab', () => {

		kit.foil( STAB, { lens: true } ); kit.tube( [ [ - 0.06, STAB[ 0 ].at[ 1 ] - 0.58, STAB[ 0 ].at[ 2 ] + 0.25 ], [ - 0.95, STAB[ 0 ].at[ 1 ] - 0.04, STAB[ 0 ].at[ 2 ] + 0.47 ] ], 0.026, { mat: 'plain', seg: 8, lod: 2 } ); for ( const t of [ 0.25, 0.6, 0.92 ] ) { const p = x => foilPoint( STAB[ 0 ], STAB[ 1 ], t, x, 1, { lens: true } ); rivets( kit, p( 0.15 ), p( 0.92 ), 9, UP ); }
		joint( kit, [ foilPoint( STAB[ 0 ], STAB[ 1 ], 0.08, 0.68, 1, { lens: true } ), foilPoint( STAB[ 0 ], STAB[ 1 ], 1, 0.68, 1, { lens: true } ) ] );

	} );

}

/** Fin with the gearboxes of the tail rotor. */
function fin( kit ) {

	const foil = { up: OUT, lens: true }; kit.foil( FIN, { ...foil, root: true } );
	kit.both( () => { for ( const t of [ 0.1, 0.3, 0.52, 0.76 ] ) { const p = x => foilPoint( FIN[ 1 ], FIN[ 2 ], t, x, 1, foil ); rivets( kit, p( 0.16 ), p( 0.94 ), 12, OUT ); } const q = v => foilPoint( FIN[ 1 ], FIN[ 2 ], v, 0.7, 1, foil ); joint( kit, [ q( 0 ), q( 0.8 ) ] ); } );
	// gearboxes of the tail rotor: bulb across the leading edge, neck towards the hub on the right, light and discharge wicks at the tip
	kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ - 0.69, 0 ], [ - 0.66, 0.06 ], [ - 0.53, 0.14 ], [ - 0.28, 0.19 ], [ 0.12, 0.2 ], [ 0.5, 0.15 ], [ 0.84, 0.02 ] ], { crease: 60, mat: 'plain', lod: 3 } ); } );
	kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ 0.05, 0.19 ], [ 0.3, 0.17 ], [ 0.42, 0.13 ], [ 0.66, 0.115 ], [ 0.67, 0 ] ], { axis: 'x', mat: 'plain', lod: 2 } ); kit.boltRing( [ 0.665, 0, 0 ], OUT, 0.095, 10, 0.009 ); kit.lathe( [ [ - 0.24, 0 ], [ - 0.23, 0.07 ], [ - 0.12, 0.1 ] ], { axis: 'x', mat: 'plain', lod: 1 } ); } );
	const top = FIN[ 2 ].at, rear = foilPoint( FIN[ 1 ], FIN[ 2 ], 0.905, 1, 1, foil ); kit.at( [ 0, rear[ 1 ], rear[ 2 ] - 0.005 ], () => kit.lathe( [ [ - 0.05, 0.03 ], [ 0.03, 0.028 ], [ 0.05, 0 ] ], { mat: 'lamp', seg: 12, lod: 1 } ) ); kit.tube( [ [ 0, top[ 1 ] - 0.02, top[ 2 ] + 0.05 ], [ 0, top[ 1 ] + 0.1, top[ 2 ] + 0.01 ] ], 0.01, { seg: 5, mat: 'dark', lod: 1 } );
	for ( const x of [ - 1, 1 ] ) { const p = foilPoint( FIN[ 1 ], FIN[ 2 ], 0.38, 0.45, 1, foil ); kit.stand( [ x * ( p[ 0 ] + 0.001 ), p[ 1 ], p[ 2 ] ], [ x, 0.05, 0 ], () => kit.number( 2, 0.26, { mat: 'yellow' } ), UP ); }
	// what is left of the tail rotor: the end of its shaft, twisted off, and the rods that set its blades
	kit.stump( 'tail_rotor', () => kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ 0.65, 0.06 ], [ 0.71, 0.055 ], [ 0.75, 0.035 ], [ 0.752, 0 ] ], { axis: 'x', mat: 'steel', seg: 12, cell: 0, lod: 2 } ); for ( let i = 0; i < 5; i ++ ) kit.at( [ 0.74, 0, 0 ], { pitch: i * 1.26 }, () => kit.box( [ - 0.02, 0.02, - 0.012 ], [ 0.03 + i * 0.008, 0.032, 0.012 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) ); kit.rod( [ 0.66, 0.075, 0.03 ], [ 0.83, 0.11, 0.05 ], 0.011, { mat: 'steel', seg: 6, lod: 1 } ); kit.rod( [ 0.66, - 0.07, - 0.03 ], [ 0.74, - 0.13, - 0.02 ], 0.011, { mat: 'steel', seg: 6, lod: 1 } ); } ) );

}

function undercarriage( kit ) {

	// upper ends in the drawing, where they meet the body, lower ends at the wheels
	const far = ( a, b ) => kit.box( a, b, { bevel: 0, cell: 0, from: 3, lod: 3 } );          // far away: upright strut and fork as plain boxes
	kit.with( { mat: 'gungrey' }, () => {

		kit.both( s => {

			// leg from the lower edge of the equipment bay outwards, down and aft; upright shock strut behind it. It breaks off below its hinge and pulls the rod out of the strut
			kit.rod( T( 0.46, 1.0, 3.62 ), T( 0.84, 1.0, 3.62 ), 0.085, { lod: 2 } ); kit.rod( T( 0.7, 1.2, 4.38 ), [ 0.82, 0.9, 4.22 ], 0.058, { lod: 2 } ); kit.prism( 'x', [ [ 3.24, 1.3 ], [ 3.44, 1.08 ], [ 3.58, 1.08 ], [ 3.75, 1.28 ] ], 0.7, 0.72, { mat: 'gungrey', bevel: 0.005, cell: 0, lod: 1 } );
			const id = 'wheel_' + ( s > 0 ? 'r' : 'l' ); kit.stump( id, () => { kit.tube( [ T( 0.74, 1.0, 3.62 ), [ 0.79, 0.94, 3.67 ], [ 0.835, 0.79, 3.76 ] ], 0.066, { seg: 9, lod: 2 } ); ragged( kit, [ 0.9, 0.79, 3.72 ], [ 0.78, 0.8, 3.8 ], [ 0.2, - 1, 0.3 ], OUT, { deep: 0.07, n: 4, seed: 3, mat: 'steel' } ); wires( kit, [ 0.76, 1.0, 3.6 ], [ 0.4, - 1, 0 ], { n: 2, long: 0.3, seed: 6 + s, r: 0.011 } ); kit.rod( [ 0.82, 0.9, 4.22 ], [ 0.825, 0.86, 4.22 ], 0.045, { mat: 'dark', lod: 1 } ); wires( kit, [ 0.82, 0.88, 4.22 ], [ 0.3, - 1, 0.2 ], { n: 1, long: 0.34, seed: 9 + s, r: 0.011 } ); } );
			kit.piece( id, () => { far( [ 0.74, 0.4, 4.15 ], [ 0.84, 1.3, 4.24 ] ); kit.tube( [ T( 0.74, 1.0, 3.62 ), [ 0.82, 0.88, 3.74 ], [ 0.97, 0.37, 4.14 ] ], t => 0.075 - 0.018 * t, { round: 0.2, seg: 12, lod: 3 } );
			kit.rod( [ 0.81, 0.92, 4.22 ], [ 0.92, 0.42, 4.18 ], 0.036, { mat: 'steel', lod: 2 } ); kit.rod( [ 0.88, 0.36, 4.17 ], [ 1.09, 0.36, 4.17 ], 0.052, { mat: 'steel', lod: 1 } );
			kit.tube( [ [ 0.76, 1.04, 3.58 ], [ 0.86, 0.72, 3.81 ], [ 0.95, 0.42, 4.06 ] ], 0.011, { mat: 'black', round: 0.1, seg: 5, lod: 0 } );
			kit.at( [ 1.145, 0.36, 4.17 ], () => kit.tyre( 0.36, 0.32, { rim: 'gungrey' } ) ); kit.at( [ 0.97, 0.36, 4.17 ], () => kit.lathe( [ [ 0.03, 0.17 ], [ - 0.03, 0.15 ], [ - 0.03, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) ); } );

		} );
		// tail wheel in its fork under the foot of the fin
		kit.piece( 'tail', () => kit.stump( 'tail_wheel', () => { kit.tube( [ [ 0, 1.0, 14.98 ], [ 0, 0.82, 15.08 ] ], 0.058, { seg: 9, lod: 2 } ); ragged( kit, [ - 0.06, 0.82, 15.05 ], [ 0.06, 0.82, 15.1 ], [ 0, - 1, 0.3 ], [ 0, 0, 1 ], { deep: 0.07, n: 4, seed: 2, mat: 'steel' } ); wires( kit, [ 0.03, 0.86, 15.12 ], [ 0.2, - 1, 0.6 ], { n: 2, long: 0.2, seed: 5 } ); } ) );
		kit.piece( 'tail_wheel', () => { far( [ - 0.04, 0.3, 15.21 ], [ 0.04, 0.9, 15.31 ] );
		kit.tube( [ [ 0, 1.0, 14.98 ], [ 0, 0.64, 15.17 ] ], 0.062, { seg: 12, lod: 3 } ); kit.rod( [ 0, 0.66, 15.16 ], [ 0, 0.56, 15.22 ], 0.04, { mat: 'steel', lod: 2 } ); kit.tube( [ [ 0, 0.95, 15.26 ], [ 0, 0.62, 15.22 ] ], 0.028, { seg: 8, lod: 1 } );
		kit.box( [ - 0.14, 0.5, 15.155 ], [ 0.14, 0.6, 15.315 ], { bevel: 0.02, cell: 0, lod: 2 } ); for ( const x of [ - 0.125, 0.125 ] ) kit.tube( [ [ x, 0.56, 15.235 ], [ x, 0.24, 15.305 ] ], 0.026, { seg: 8, lod: 2 } ); kit.at( [ 0, 0.24, 15.305 ], () => kit.tyre( 0.24, 0.19, { rim: 'gungrey', grooves: 1 } ) ); } );

	} );

}

/** Rocket pod with 20 tubes, middle at the origin, front towards -z. */
function pod( kit, plain = false ) {

	const r = 0.255, L = 0.85; kit.lathe( [ [ L + 0.1, 0 ], [ L + 0.1, r * 0.6 ], [ L - 0.12, r ], [ - L + 0.14, r ], [ - L + 0.09, r * 0.95 ], [ - L + 0.09, 0 ] ], { lod: 3, crease: 40, mat: 'store', cell: plain ? 0 : undefined } ); for ( const z of plain ? [ 0.24 ] : [ - 0.62, - 0.2, 0.24, 0.62 ] ) kit.lathe( [ [ z + 0.02, r ], [ z + 0.015, r + 0.006 ], [ z - 0.015, r + 0.006 ], [ z - 0.02, r ] ], { mat: 'store', lod: 1 } );
	const holes = [ [ 0, 0 ] ]; for ( let i = 0; i < 6; i ++ ) holes.push( [ Math.cos( i / 6 * TAU ) * 0.1, Math.sin( i / 6 * TAU ) * 0.1 ] ); for ( let i = 0; i < 13; i ++ ) holes.push( [ Math.cos( ( i + 0.5 ) / 13 * TAU ) * 0.193, Math.sin( ( i + 0.5 ) / 13 * TAU ) * 0.193 ] );
	if ( plain ) for ( const [ x, y ] of holes ) kit.at( [ x, y, 0 ], () => kit.stamp( 'rocket tube 80, plain', () => { kit.lathe( [ [ - L + 0.09, 0.044 ], [ - L - 0.03, 0.044 ] ], { mat: 'store', seg: 10, lod: 1, cell: 0 } ); kit.lathe( [ [ - L - 0.028, 0.044 ], [ - L - 0.028, 0 ] ], { mat: 'inside', face: - 1, seg: 10, lod: 1, cell: 0 } ); } ) );
	else for ( const [ x, y ] of holes ) kit.at( [ x, y, 0 ], () => kit.stamp( 'rocket tube 80', () => { kit.lathe( [ [ - L + 0.1, 0.044 ], [ - L - 0.03, 0.044 ], [ - L - 0.03, 0.039 ] ], { mat: 'store', seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ - L - 0.03, 0.039 ], [ - L + 0.05, 0.039 ] ], { mat: 'inside', inside: true, seg: 12, lod: 0, cell: 0 } ); kit.lathe( [ [ - L + 0.05, 0.04 ], [ - L + 0.05, 0 ] ], { mat: 'inside', face: - 1, seg: 12, lod: 0, cell: 0 } ); kit.lathe( [ [ - L - 0.029, 0.04 ], [ - L - 0.029, 0 ] ], { mat: 'inside', face: - 1, seg: 12, from: 1, lod: 1, cell: 0 } ); } ) );
	if ( ! plain ) kit.lathe( [ [ - L + 0.1, 0.232 ], [ - L - 0.02, 0.232 ] ], { mat: 'store', lod: 2, from: 2, cell: 0 } ); kit.lathe( [ [ - L - 0.02, 0.232 ], [ - L - 0.02, 0 ] ], { mat: 'dark', face: - 1, lod: 3, from: 2, cell: 0 } );

}
/** Heavy pod with five 122 mm rockets: 3.5 m long, middle at the origin. nth: which of the two pods; each nose goes with its rocket and leaves the dark tube behind. */
function heavyPod( kit, nth ) {

	const r = 0.205, L = 1.75; kit.lathe( [ [ L, 0 ], [ L, 0.09 ], [ L - 0.42, r ], [ - L + 0.24, r ], [ - L + 0.05, r * 0.93 ], [ - L + 0.05, 0 ] ], { lod: 2, crease: 40, mat: 'store', cell: 0 } ); for ( const z of [ - 1.45, 0.28 ] ) kit.lathe( [ [ z + 0.025, r ], [ z + 0.02, r + 0.007 ], [ z - 0.02, r + 0.007 ], [ z - 0.025, r ] ], { mat: 'store', lod: 1 } );
	for ( let i = 0; i < 5; i ++ ) kit.at( [ Math.sin( i / 5 * TAU ) * 0.115, Math.cos( i / 5 * TAU ) * 0.115, 0 ], () => {

		kit.stamp( 'rocket tube 122', () => { kit.lathe( [ [ - L + 0.05, 0.068 ], [ - L - 0.03, 0.068 ], [ - L - 0.03, 0.062 ] ], { mat: 'store', seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ - L + 0.012, 0.0665 ], [ - L + 0.012, 0 ] ], { mat: 'inside', face: - 1, seg: 11, lod: 1, cell: 0 } ); } );
		kit.store( 's8', i * 2 + nth, () => kit.stamp( 'rocket nose 122', () => kit.lathe( [ [ - L + 0.02, 0.062 ], [ - L - 0.06, 0.045 ], [ - L - 0.1, 0.02 ], [ - L - 0.105, 0 ] ], { mat: 'gungrey', seg: 12, lod: 1, cell: 0 } ) ) );

	} );

}
/** Launch tube of a missile, 1.85 m long, front at the origin: it stays on its rack, the lid flies off with the missile. */
function launchTube( kit ) {

	const r = 0.068; kit.lathe( [ [ 1.85, 0 ], [ 1.85, r * 0.9 ], [ 1.82, r ], [ 0, r ] ], { mat: 'tube', crease: 50, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.012, r ], [ 0.012, 0 ] ], { mat: 'inside', face: - 1, seg: 8, lod: 1, cell: 0 } );
	 for ( const z of [ 0.08, 0.62, 1.2, 1.74 ] ) kit.lathe( [ [ z + 0.03, r ], [ z + 0.026, r + 0.006 ], [ z - 0.026, r + 0.006 ], [ z - 0.03, r ] ], { mat: 'dark', lod: 1, cell: 0 } ); kit.lathe( [ [ 0.4, r + 0.0008 ], [ 0.36, r + 0.0008 ] ], { mat: 'yellow', lod: 0, cell: 0 } );

}

/** What can hang on the two pylons of a wing, src/sim/loadouts.js: the first of each is what the aircraft usually carries, the others do without the coarsest level. */
function station( kit, slot, side ) {

	const rare = fn => kit.with( { cap: 2 }, fn );
	if ( slot === 'inner' ) { kit.fit( slot, 's8', () => kit.at( [ 1.42, 1.54, 5.78 ], () => pod( kit ) ) ); kit.fit( slot, 's13', () => rare( () => kit.at( [ 1.42, 1.585, 6.3 ], () => heavyPod( kit, side > 0 ? 1 : 0 ) ) ) ); return; }
	kit.fit( slot, 'ataka', () => {

		// rack with eight tubes. The simulation has twelve missiles for the sixteen tubes of both wings: the lids of the inner row go with those of the outer one
		kit.box( [ 1.86, 1.615, 5.3 ], [ 2.18, 1.675, 6.63 ], { mat: 'dark', bevel: 0.012, cell: 0, lod: 2 } ); for ( const s of [ 5.4, 5.98, 6.54 ] ) { kit.box( [ 1.715, 1.43, s - 0.03 ], [ 2.315, 1.49, s + 0.03 ], { mat: 'dark', bevel: 0.008, cell: 0, lod: 1 } ); kit.box( [ 1.99, 1.3, s - 0.03 ], [ 2.04, 1.63, s + 0.03 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); }
		const lid = x => kit.at( [ x, 0, 0 ], () => kit.stamp( 'launch lid', () => kit.lathe( [ [ 0, 0.068 ], [ 0, 0.0612 ], [ - 0.012, 0.0374 ], [ - 0.016, 0 ] ], { mat: 'cap', crease: 50, lod: 2, cell: 0 } ) ) );
		for ( const [ j, y ] of [ 1.55, 1.37 ].entries() ) kit.at( [ 0, y, 5.03 ], () => { for ( const x of [ 1.79, 1.94, 2.09, 2.24 ] ) kit.at( [ x, 0, 0 ], () => kit.stamp( 'launch tube', () => launchTube( kit ) ) ); for ( const [ i, row ] of [ [ 1.94 ], [ 2.09 ], [ 2.24, 1.79 ] ].entries() ) kit.store( 'ataka', i * 4 + j * 2 + ( side > 0 ? 1 : 0 ), () => row.forEach( lid ) ); } );
		kit.box( [ 1.725, 1.305, 5.04 ], [ 2.305, 1.615, 6.86 ], { mat: 'tube', bevel: 0, cell: 0, from: 3, lod: 3 } );

	} );
	kit.fit( slot, 's8', () => rare( () => kit.at( [ 2.0, 1.4, 5.78 ], () => pod( kit, true ) ) ) );

}

function wings( kit ) {

	const row = t => rivets( kit, foilPoint( STUB[ 0 ], STUB[ 1 ], t, 0.14, 1, { lens: true } ), foilPoint( STUB[ 0 ], STUB[ 1 ], t, 0.92, 1, { lens: true } ), 11, UP ), seam = ( a, b ) => joint( kit, [ a, b ].map( v => foilPoint( STUB[ 0 ], STUB[ 1 ], v, 0.72, 1, { lens: true } ) ) );
	kit.both( () => { kit.foil( [ STUB[ 0 ], SNAP ], { lens: true, under: 'belly', cells: [ 8, 3 ], tip: false } ); row( 0.12 ); row( 0.38 ); seam( 0.1, BROKEN ); } );
	kit.both( side => part( kit, side > 0 ? 'wing_r' : 'wing_l', () => {

		const k = side > 0 ? 'r' : 'l'; kit.foil( [ SNAP, STUB[ 1 ] ], { lens: true, under: 'belly', cells: [ 8, 5 ] } );
		row( 0.62 ); row( 0.84 ); seam( BROKEN, 0.92 );
		// egg on the wing tip: sensors in front, lamp, flare dispensers at its rear
		part( kit, 'tip_' + k, () => {

		kit.at( [ 2.23, 1.84, 0 ], () => { kit.lathe( [ [ 6.5, 0 ], [ 6.485, 0.045 ], [ 6.36, 0.12 ], [ 6.15, 0.178 ], [ 5.92, 0.205 ], [ 5.7, 0.21 ], [ 5.3, 0.21 ] ], { crease: 40, mat: 'plain', lod: 3 } ); kit.lathe( [ [ 5.31, 0.209 ], [ 5.3, 0.215 ], [ 5.2, 0.211 ], [ 5.12, 0.186 ], [ 5.07, 0.145 ], [ 5.04, 0.085 ], [ 5.03, 0 ] ], { crease: 40, mat: 'tube', lod: 3 } ); for ( const z of [ 5.33, 5.7 ] ) kit.lathe( [ [ z + 0.004, 0.2108 ], [ z - 0.004, 0.2108 ] ], { mat: 'seam', lod: 0, cell: 0 } ); } );
		kit.stand( [ 2.438, 1.84, 5.43 ], OUT, () => { kit.lathe( [ [ - 0.01, 0.06 ], [ 0.014, 0.055 ], [ 0.024, 0.036 ], [ 0.026, 0 ] ], { axis: 'y', mat: 'dark', seg: 14, lod: 1 } ); }, UP );
		kit.stand( [ 2.43, 1.84, 5.86 ], OUT, () => { kit.box( [ - 0.17, - 0.02, - 0.085 ], [ 0.17, 0.02, 0.085 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); for ( let i = 0; i < 8; i ++ ) for ( let k = 0; k < 4; k ++ ) kit.block( [ - 0.147 + i * 0.042, 0.021, - 0.063 + k * 0.042 ], [ 0.032, 0.004, 0.032 ], { mat: 'tube', bevel: 0, cell: 0, lod: 0 } ); }, UP );
		kit.at( [ 2.355, 1.87, 5.125 ], { yaw: - 0.75 }, () => { kit.lathe( [ [ 0.05, 0.046 ], [ - 0.012, 0.043 ], [ - 0.014, 0.03 ] ], { mat: 'dark', seg: 12, lod: 1 } ); kit.lathe( [ [ - 0.01, 0.031 ], [ - 0.022, 0 ] ], { mat: 'lamp', seg: 12, lod: 1 } ); } );

		} );
		// pylons, rocket pod inside, eight launch tubes on their rack outside
		for ( const [ slot, x, y0 ] of [ [ 'inner', 1.42, 1.78 ], [ 'outer', 2.0, 1.65 ] ] ) part( kit, slot + '_' + k, () => { const y1 = 2.27 - ( x - 0.5 ) * 0.2527; kit.prism( 'y', [ [ x, 5.3 ], [ x + 0.06, 5.53 ], [ x + 0.06, 6.18 ], [ x, 6.44 ], [ x - 0.06, 6.18 ], [ x - 0.06, 5.53 ] ], y0, y1, { mat: 'store', bevel: 0.01, smooth: 40, lod: 2 } ); for ( const s of [ 5.64, 6.08 ] ) kit.block( [ x, y0 + 0.01, s ], [ 0.17, 0.05, 0.07 ], { mat: 'dark', cell: 0, lod: 1 } ); station( kit, slot, side ); }, GIVE.pylon );

	} ) );

}

/** What shows when something is gone: on the vehicle, and on a piece the end that belongs to it. In the drawing. */
function stumps( kit ) {

	const down = [ 0, - 1, 0 ], boom = { ribs: [ 0.06, 0.4 ], down };
	// boom: frame, stringers, control cables, the shaft that drove the tail rotor under its cover
	const shaft = d => { kit.rod( [ 0, SHAFT( BREAK ), BREAK - d * 0.3 ], [ 0.02, SHAFT( BREAK ) - 0.01, BREAK + d * 0.17 ], 0.028, { mat: 'alu', seg: 10, lod: 1 } ); kit.with( { ao: 0.3 }, () => kit.at( [ 0, SHAFT( BREAK ), BREAK + d * 0.004 ], () => kit.lathe( [ [ 0, 0.09 ], [ 0, 0 ] ], { mat: 'inside', face: d, seg: 14, lod: 1 } ) ) ); };
	kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, 1 ], { ...boom, long: 0.42, width: 0.2, deep: 0.8, stringers: 6, cables: 5, seed: 3 } ); shaft( 1 ); } );
	kit.piece( 'tail', () => kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, - 1 ], { ...boom, long: 0.32, width: 0.28, deep: 0.5, stringers: 4, cables: 2, lod: 1, seed: 8 } ); kit.polys( [ { v: RIM.map( p => [ p[ 0 ] * 0.95, p[ 1 ], p[ 2 ] + 0.06 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } ); shaft( - 1 ); } ) );
	// wings: the box between the spars, on both ends
	kit.both( s => {

		const id = 'wing_' + ( s > 0 ? 'r' : 'l' ), hole = ( v, d ) => { const q = wingRim( v ); kit.polys( [ { v: d > 0 ? q : q.reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); };
		kit.stump( id, () => { kit.torn( wingRim( BROKEN ), OUT, { long: 0.22, width: 0.25, deep: 0.2, ribs: [], stringers: 3, cables: 2, down, lod: 1, seed: 5 + s } ); hole( BROKEN - 0.02, 1 ); } );
		kit.piece( id, () => kit.stump( id, () => { const q = wingRim( BROKEN ); hole( BROKEN + 0.02, - 1 ); ragged( kit, q[ 0 ], q[ 5 ], [ - 1, 0, 0 ], UP, { deep: 0.14, n: 9, seed: 9 + s, mat: 'plain' } ); ragged( kit, q[ 8 ], q[ 13 ], [ - 1, 0, 0 ], down, { deep: 0.14, n: 9, seed: 12 + s, mat: 'belly' } ); for ( const i of [ 2, 4 ] ) kit.box( [ q[ i ][ 0 ] - 0.1, q[ 13 - i ][ 1 ] + 0.005, q[ i ][ 2 ] ], [ q[ i ][ 0 ] + 0.02, q[ i ][ 1 ] - 0.005, q[ i ][ 2 ] + 0.02 ], { mat: 'primer', bevel: 0, cell: 0, lod: 1 } ); } ) );

	} );
	kit.both( s => {

		const k = s > 0 ? 'r' : 'l';
		// under the wing two lugs and the plug of the pylon; at the tip the plate that carried the pod
		kit.piece( 'wing_' + k, () => {

			for ( const [ slot, x ] of [ [ 'inner', 1.42 ], [ 'outer', 2.0 ] ] ) { const y = 2.27 - ( x - 0.5 ) * 0.2527 - 0.075; kit.stump( slot + '_' + k, () => { feet( kit, [ [ x, y, 5.64 ], [ x, y, 6.08 ] ], down, { w: 0.085, h: 0.05 } ); ragged( kit, [ x - 0.05, y - 0.002, 5.75 ], [ x - 0.05, y - 0.002, 6.0 ], [ - 0.3, - 1, 0 ], [ - 1, 0, 0 ], { deep: 0.06, n: 5, seed: x * 9, mat: 'store' } ); wires( kit, [ x, y, 5.86 ], down, { n: 2, long: 0.24, spread: 0.04, seed: x * 5 } ); } ); }
			kit.stump( 'tip_' + k, () => { kit.box( [ 2.3, 1.75, 5.45 ], [ 2.375, 1.88, 6.2 ], { mat: 'primer', bevel: 0, cell: 0, lod: 1 } ); ragged( kit, [ 2.37, 1.87, 5.45 ], [ 2.37, 1.87, 6.2 ], [ 1, 0.4, 0 ], UP, { deep: 0.07, n: 9, seed: 3, mat: 'plain' } ); wires( kit, [ 2.375, 1.81, 5.75 ], OUT, { n: 4, long: 0.24, seed: 7, spread: 0.032 } ); } );

		} );
		// engine: behind the lost doors the casing with its flanges, rows of pipes, the box of the accessories, the far wall of the bay; the frame the doors lay on
		kit.stump( 'cowl_' + k, () => kit.at( [ 1.04, 2.52, 0 ], () => {

			kit.with( { ao: 0.35 }, () => { kit.lathe( [ [ 6.735, 0.352 ], [ 5.16, 0.342 ] ], { mat: 'primer', inside: true, seg: 16, cell: 0, lod: 2 } ); kit.lathe( [ [ 6.735, 0.36 ], [ 6.735, 0.1 ] ], { mat: 'inside', face: - 1, seg: 16, cell: 0, lod: 1 } ); kit.lathe( [ [ 5.165, 0.35 ], [ 5.165, 0.1 ] ], { mat: 'inside', face: 1, seg: 16, cell: 0, lod: 1 } ); } );
			kit.with( { ao: 0.62 }, () => {

				kit.lathe( [ [ 5.16, 0.17 ], [ 5.32, 0.2 ], [ 5.32, 0.175 ], [ 5.72, 0.165 ], [ 5.72, 0.21 ], [ 5.98, 0.235 ], [ 6.2, 0.21 ], [ 6.2, 0.235 ], [ 6.225, 0.235 ], [ 6.225, 0.2 ], [ 6.735, 0.222 ] ], { mat: 'alu', crease: 30, seg: 16, cell: 0, lod: 2 } );
				for ( const [ r, a, mat ] of [ [ 0.012, 0.15, 'steel' ], [ 0.016, - 0.25, 'dark' ], [ 0.01, - 0.6, 'steel' ], [ 0.02, 0.55, 'black' ] ] ) kit.tube( [ [ 5.2, 0.205 ], [ 5.75, 0.25 ], [ 6.15, 0.262 ], [ 6.6, 0.235 ] ].map( ( [ z, q ], i ) => [ Math.cos( a + i * 0.06 ) * q, Math.sin( a + i * 0.06 ) * q, z ] ), r, { mat, seg: 4, lod: 1 } );
				kit.box( [ 0.02, 0.17, 5.36 ], [ 0.22, 0.31, 5.72 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); kit.at( [ 0.12, - 0.24, 0 ], () => kit.lathe( [ [ 5.38, 0 ], [ 5.38, 0.055 ], [ 5.62, 0.055 ], [ 5.62, 0 ] ], { mat: 'dark', seg: 12, cell: 0, lod: 1 } ) );

			} );
			for ( const [ z, w, h ] of [ [ 5.165, 0.352, 0.373 ], [ 6.725, 0.367, 0.402 ] ] ) kit.tube( [ [ 0.02, h ], [ w * 0.62, h * 0.95 ], [ w, h * 0.5 ], [ w, - h * 0.5 ], [ w * 0.62, - h * 0.95 ], [ 0.02, - h ] ].map( p => [ ...p, z ] ), 0.011, { mat: 'primer', seg: 4, lod: 1 } );
			wires( kit, [ 0.2, - 0.33, 5.5 ], [ 1, - 0.5, 0 ], { n: 2, long: 0.26, seed: 4 + s } ); for ( const z of [ 5.45, 5.95, 6.45 ] ) kit.block( [ 0.22, - 0.375, z ], [ 0.05, 0.03, 0.08 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } );

		} ), 2 );
		// bare inlet: guide vanes round the nose of the compressor, studs, stubs of the three pipes
		kit.stump( 'intake_' + k, () => kit.at( [ 1.04, 2.52, 0 ], () => {

			kit.lathe( [ [ 5.03, 0.3 ], [ 4.985, 0.285 ], [ 5.04, 0.25 ] ], { mat: 'alu', seg: 18, cell: 0, lod: 1 } ); kit.lathe( [ [ 5.044, 0.11 ], [ 5.0, 0.1 ], [ 4.95, 0.06 ], [ 4.93, 0 ] ], { mat: 'alu', crease: 60, seg: 14, cell: 0, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.at( [ 0, 0, 0 ], { roll: i / 9 * TAU }, () => kit.box( [ - 0.006, 0.1, 5.005 ], [ 0.006, 0.26, 5.044 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) );
			kit.boltRing( [ 0, 0, 4.985 ], [ 0, 0, - 1 ], 0.284, 5, 0.01, { mat: 'steel' } ); for ( const x of [ - 0.11, 0, 0.11 ] ) kit.tube( [ [ x, - 0.385, 5.3 ], [ x + 0.01, - 0.42, 5.1 + x * 0.3 ] ], 0.023, { mat: 'plain', seg: 7, lod: 1 } );

		} ) );
		// where the hood sat: its frame, rags of it
		kit.stump( 'hood_' + k, () => kit.at( [ 1.04, 2.52, 6.79 ], () => { const ring = Array.from( { length: 9 }, ( _, i ) => { const a = - 0.35 + i / 8 * ( Math.PI + 0.7 ); return [ Math.cos( a ) * 0.385, Math.sin( a ) * 0.425, 0 ]; } ); for ( let i = 0; i < 8; i ++ ) ragged( kit, ring[ i ], ring[ i + 1 ], [ 0, 0, 1 ], unit( ring[ i ] ), { deep: 0.1, n: 3, gaps: 0.4, seed: 4 + i * 3 + s, mat: i % 2 ? 'plain' : 'soot' } ); } ) );

	} );
	// sockets: radome with the aerial that guides the missiles, the ball below it, the sight drum, the gun
	kit.stump( 'nose', () => {

		const rim = circle( [ 0, 1.76, 0.515 ], 0.196, 9 ); rim.forEach( ( p, i ) => ragged( kit, rim[ ( i + 1 ) % 9 ], p, [ 0, 0, - 1 ], sub( p, [ 0, 1.76, 0.515 ] ), { deep: 0.12, n: 3, gaps: 0.35, seed: 11 + i, mat: i % 3 ? 'plain' : 'radome' } ) );
		kit.at( [ 0, 1.76, 0 ], () => kit.with( { ao: 0.3 }, () => { kit.lathe( [ [ 0.75, 0.185 ], [ 0.52, 0.194 ] ], { mat: 'primer', inside: true, seg: 14, cell: 0, lod: 1 } ); kit.lathe( [ [ 0.74, 0.19 ], [ 0.74, 0 ] ], { mat: 'inside', face: - 1, seg: 14, cell: 0, lod: 2 } ); } ) ); wires( kit, [ 0, 1.7, 0.55 ], [ 0.1, - 0.1, - 1 ], { n: 3, long: 0.26, spread: 0.06, seed: 2 } );
		kit.at( [ 0.02, 1.77, 0.4 ], { pitch: - 0.35, yaw: 0.2 }, () => { kit.lathe( [ [ 0.03, 0.1 ], [ - 0.02, 0.125 ], [ - 0.03, 0.12 ], [ 0.01, 0.05 ], [ 0.012, 0 ] ], { mat: 'alu', seg: 16, cell: 0, lod: 1 } ); kit.rod( [ 0, 0, 0.02 ], [ 0, - 0.02, 0.24 ], 0.022, { mat: 'dark', seg: 7, lod: 1 } ); } );
		kit.stand( [ 0, along( ROWS, 0.8 )[ 3 ] - 0.004, 0.8 ], [ 0, - 1, - 0.2 ], () => { kit.lathe( [ [ 0, 0.13 ], [ 0, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 12, cell: 0, lod: 1 } ); kit.lathe( [ [ - 0.01, 0.15 ], [ 0.015, 0.14 ] ], { axis: 'y', mat: 'dark', seg: 14, cell: 0, lod: 1 } ); wires( kit, [ 0, 0, 0 ], UP, { n: 3, long: 0.16, spread: 0.03, seed: 5 } ); } );

	} );
	const socket = ( id, at, r, seed ) => kit.stump( id, () => kit.stand( at, down, () => { kit.lathe( [ [ 0, r ], [ 0, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 18, cell: 0, lod: 2 } ); kit.lathe( [ [ - 0.02, r + 0.03 ], [ 0.02, r + 0.02 ], [ 0.02, r - 0.03 ] ], { axis: 'y', mat: 'steel', seg: 18, cell: 0, lod: 1 } ); kit.boltRing( [ 0, 0.02, 0 ], UP, r - 0.005, 5, 0.011, { mat: 'dark' } ); kit.at( [ 0.03, 0, 0.02 ], () => kit.lathe( [ [ 0, 0.07 ], [ 0.07, 0.06 ], [ 0.075, 0 ] ], { axis: 'y', mat: 'dark', seg: 12, cell: 0, lod: 1 } ) ); for ( const x of [ - 0.12, 0.13 ] ) wires( kit, [ x, 0, 0.05 ], UP, { n: 2, long: 0.26, spread: 0.04, seed: seed + x * 10 } ); } ) );
	socket( 'sight', [ 0, 1.358, 1.2 ], 0.27, 3 ); socket( 'gun', [ 0, 0.812, 2.36 ], 0.27, 8 );
	kit.stump( 'gun', () => { kit.box( [ 0.2, 0.74, 2.3 ], [ 0.34, 0.83, 2.6 ], { mat: 'inside', bevel: 0.01, cell: 0, lod: 1 } ); ragged( kit, [ 0.2, 0.745, 2.32 ], [ 0.2, 0.745, 2.6 ], [ - 0.2, - 1, 0 ], OUT, { deep: 0.08, n: 5, seed: 6, mat: 'gungrey' } ); } );          // end of the belt feed
	// on the boom and on its fin
	kit.piece( 'tail', () => {

		kit.stump( 'stab', () => { const a = STAB[ 0 ].at, p = ( x, f ) => foilPoint( STAB[ 0 ], STAB[ 1 ], 0.035, x, f, { lens: true } ), left = [ - 1, 0, 0 ]; kit.polys( [ { v: [ p( 0.03, 1 ), p( 0.3, 1 ), p( 0.97, 1 ), p( 0.97, - 1 ), p( 0.3, - 1 ), p( 0.03, - 1 ) ].reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); ragged( kit, p( 0.05, 1 ), p( 0.95, 1 ), left, UP, { deep: 0.13, n: 8, seed: 4, mat: 'plain' } ); ragged( kit, p( 0.05, - 1 ), p( 0.95, - 1 ), left, down, { deep: 0.13, n: 8, seed: 7, mat: 'plain' } ); kit.rod( p( 0.35, 0 ), add( p( 0.35, 0 ), [ - 0.12, 0.01, 0.02 ] ), 0.022, { mat: 'alu', seg: 7, lod: 1 } ); kit.rod( [ - 0.05, a[ 1 ] - 0.585, a[ 2 ] + 0.245 ], [ - 0.17, a[ 1 ] - 0.5, a[ 2 ] + 0.275 ], 0.026, { mat: 'plain', seg: 7, lod: 1 } ); wires( kit, p( 0.55, 0 ), left, { n: 2, long: 0.2, seed: 3 } ); } );

	} );

}

/** Star of the air force, number of the machine, name on the boom. */
function markings( kit ) {

	const star = r => { const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ]; for ( const [ k, mat, lift ] of [ [ 1.3, 'letter', 0.002 ], [ 1, 'signred', 0.0045 ] ] ) for ( let i = 0; i < 5; i ++ ) kit.mark( [ [ 0, 0 ], p( i * 2 - 1, r * k * 0.4 ), p( i * 2, r * k ), p( i * 2 + 1, r * k * 0.4 ) ], { mat, lift, lod: 2 } ); };
	/** Yellow warning plate with a line or two of small print. */
	const label = ( w, h, lines = 2 ) => { kit.mark( [ [ - w / 2, - h / 2 ], [ w / 2, - h / 2 ], [ w / 2, h / 2 ], [ - w / 2, h / 2 ] ], { mat: 'yellow', lift: 0.002, lod: 1 } ); for ( let i = 0; i < lines; i ++ ) { const z = ( ( i + 0.5 ) / lines - 0.5 ) * h, q = w * ( i ? 0.3 : 0.4 ); kit.mark( [ [ - q, z - h * 0.09 ], [ q, z - h * 0.09 ], [ q, z + h * 0.09 ], [ - q, z + h * 0.09 ] ], { mat: 'black', lift: 0.003, lod: 0 } ); } };
	/** Laser warning: yellow triangle with a dark rim. */
	const warning = a => { for ( const [ k, mat, lift ] of [ [ 1, 'black', 0.002 ], [ 0.78, 'yellow', 0.003 ], [ 0.2, 'black', 0.004 ] ] ) kit.mark( [ [ 0, - a * 0.58 * k ], [ a / 2 * k, a * 0.29 * k ], [ - a / 2 * k, a * 0.29 * k ] ], { mat, lift, lod: 0 } ); };
	for ( const x of [ - 1, 1 ] ) {

		part( kit, 'tail', () => {

		flank( kit, 9.5, 1.68, () => star( 0.25 ), x ); flank( kit, 11.6, 1.74, () => kit.digits( 'BBC POCCИИ', 0.2, { mat: 'letter', lod: 0, steps: 1 } ), x );
		flank( kit, 13.6, 1.76, () => { kit.at( [ - 0.23, 0, 0 ], () => kit.digits( 'RF-957', 0.13, { mat: 'letter', lod: 0, steps: 1 } ) ); kit.at( [ 0.16, 0, 0 ], () => kit.number( 2, 0.13, { mat: 'letter', lod: 0, steps: 1 } ) ); }, x );

		} );
		// board number: orange yellow with a thin dark edge
		flank( kit, 4.35, 1.36, () => { kit.number( 2, 0.37, { mat: 'black', lift: 0.002, rim: 0.012, lod: 0 } ); kit.number( 2, 0.37, { mat: 'yellow', lod: 2 } ); }, x );
		flank( kit, 0.86, 1.72, () => label( 0.16, 0.06 ), x ); flank( kit, 0.98, 1.84, () => warning( 0.11 ), x ); flank( kit, 2.1, 1.2, () => label( 0.17, 0.06, 1 ), x ); flank( kit, 8.9, 1.96, () => warning( 0.13 ), x ); flank( kit, 4.7, 2.05, () => label( 0.18, 0.06, 1 ), x );

	}

}

/**
 * Main rotor that turns clockwise seen from above. kit.blades() draws blades for the other direction, their leading edge would be behind; so these are drawn here, mirrored, on the same kind of bones:
 * broad, with a cuff that widens towards the full chord and a tip that is swept back.
 */
function mainBlades( kit, name, { at, count, radius, chord, root, hinge, cone, droop, thick, grip } ) {

	const foil = x => thick * chord * 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 ), smooth = t => { const q = Math.min( 1, Math.max( 0, t ) ); return q * q * ( 3 - 2 * q ); };
	for ( let i = 0; i < count; i ++ ) {

		const a = i / count * TAU, d = [ - Math.sin( a ), 0, - Math.cos( a ) ], bone = \`\${ name }_\${ i }\`, k0 = [ 0.46, 0.68, 0.34, 0.57, 0.62 ][ i % 5 ], cut = ( k0 * radius - root ) / ( radius - root );
		const spec = { kind: 'blade', at, axis: UP, channel: 'rotorAngle', hinge: d.map( v => v * hinge ), flap: [ - d[ 2 ], 0, d[ 0 ] ], cone, droop }; kit.bone( bone, spec ); kit.bone( bone + '_tip', { ...spec, snaps: [ bone, 0.9 ] } );
		for ( const [ on, u0, u1 ] of [ [ bone, 0, cut ], [ bone + '_tip', cut, 1 ] ] ) kit.on( on, () => kit.stand( at, UP, () => kit.mirrored( - 1, () => {

			if ( ! u0 ) kit.with( { spins: true, ao: 0.85 }, () => grip( root ) );
			kit.with( { spins: true, ao: 1, blade: true, mat: 'blade', flex: p => Math.max( 0, - p[ 2 ] / radius ) }, () => kit.stamp( \`\${ name } \${ k0 } \${ u0 }\`, () => kit.skin( ( q0, v ) => {

				const u = u0 + ( u1 - u0 ) * q0, r = root + ( radius - root ) * u, k = r / radius, t = ( 1 - v ) * TAU, x = 0.5 - 0.5 * Math.cos( t ), c = chord * ( 0.42 + 0.58 * smooth( ( r - root ) / 1.5 ) ) * ( 1 - 0.3 * smooth( ( k - 0.95 ) / 0.05 ) ), back = 0.3 * chord * Math.max( 0, k - 0.945 ) / 0.055, w = - 0.14 * ( k - 0.75 );
				const X = ( x - 0.25 ) * c + back, Y = foil( x ) * Math.sign( Math.sin( t ) ) * Math.min( 1, ( 1 - u ) * 40 + 0.12 ); return [ X * Math.cos( w ) + Y * Math.sin( w ), Y * Math.cos( w ) - X * Math.sin( w ), - r ];

			}, [ Math.max( 3, Math.round( 22 * ( u1 - u0 ) ) ), 12 ], radius * ( u1 - u0 ), { wrapV: true, lod: 3 } ) ) );

		} ), d ) );

	}
	kit.fans.push( { frame: 'hull', at, axis: UP, dir: [ 0, 0, - 1 ], channel: 'rotorAngle', per: count, pair: 0, radius, root, chord, thick, cone, hinge, tone: 0.05 } );

}

function rotors( def, kit ) {

	const { radius, chord, blades, tailRadius } = def.air, hub = H( 0, 3.65, S0 ), end = H( ...HUB );
	// head: titanium body with five arms, pitch links down to the swash plate; on top the drum of the hydraulics and the current collector
	kit.bone( 'hub', { kind: 'spin', axis: UP, channel: 'rotorAngle', at: hub } );
	kit.on( 'hub', () => kit.at( hub, () => kit.with( { spins: true, ao: 0.85, mat: 'hubgrey' }, () => {

		kit.lathe( [ [ - 0.17, 0.13 ], [ - 0.14, 0.3 ], [ - 0.12, 0.34 ], [ - 0.1, 0.34 ], [ - 0.08, 0.2 ], [ 0.08, 0.2 ], [ 0.09, 0.33 ], [ 0.12, 0.33 ], [ 0.14, 0.28 ], [ 0.16, 0.15 ], [ 0.17, 0 ] ], { axis: 'y', lod: 3 } );
		for ( let i = 0; i < blades; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / blades * TAU }, () => { for ( const y of [ - 0.1, 0.1 ] ) kit.prism( 'y', [ [ - 0.17, - 0.1 ], [ 0.17, - 0.1 ], [ 0.13, - 0.5 ], [ 0.07, - 0.56 ], [ - 0.07, - 0.56 ], [ - 0.13, - 0.5 ] ], y - 0.018, y + 0.018, { bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ 0, - 0.13, - 0.46 ], [ 0, 0.13, - 0.46 ], 0.045, { mat: 'steel', lod: 1 } ); kit.rod( [ 0.33, - 0.19, - 0.08 ], [ 0.31, - 0.02, - 0.62 ], 0.02, { mat: 'steel', lod: 1 } ); } );
		for ( const s of [ - 1, 1 ] ) kit.tube( [ [ s * 0.31, - 0.18, 0.12 * s ], [ s * 0.42, - 0.13, 0.06 * s ], [ s * 0.27, - 0.08, 0 ] ], 0.024, { mat: 'alu', seg: 6, lod: 1 } );

	} ) ) );
	// torn off it leaves the ends of its pipes and the cable of the blade heating
	kit.on( 'hull', () => kit.at( hub, () => kit.stump( 'drum', () => { kit.lathe( [ [ 0.17, 0.13 ], [ 0.185, 0.12 ], [ 0.185, 0 ] ], { axis: 'y', mat: 'dark', seg: 14, cell: 0, lod: 2 } ); for ( const [ x, z, h ] of [ [ 0.06, 0.03, 0.07 ], [ - 0.05, 0.05, 0.045 ], [ 0.0, - 0.07, 0.09 ] ] ) kit.rod( [ x, 0.18, z ], [ x * 1.3, 0.185 + h, z * 1.2 ], 0.014, { mat: 'alu', seg: 7, lod: 1 } ); wires( kit, [ 0, 0.185, 0 ], [ 0.6, 1, 0.3 ], { n: 3, long: 0.2, seed: 4 } ); } ) ) );
	kit.on( 'hull', () => kit.at( hub, () => part( kit, 'drum', () => { kit.lathe( [ [ 0.14, 0.12 ], [ 0.19, 0.12 ], [ 0.195, 0.2 ], [ 0.215, 0.215 ], [ 0.4, 0.215 ], [ 0.42, 0.2 ], [ 0.425, 0.1 ], [ 0.45, 0.095 ], [ 0.58, 0.09 ], [ 0.6, 0.075 ], [ 0.605, 0 ] ], { axis: 'y', mat: 'gungrey', lod: 2 } ); for ( const [ r, y0, y1 ] of [ [ 0.19, 0.14, 0.42 ], [ 0.08, 0.42, 0.6 ] ] ) kit.box( [ - r, y0, - r ], [ r, y1, r ], { mat: 'gungrey', bevel: 0, cell: 0, from: 3, lod: 3 } ); kit.boltRing( [ 0, 0.424, 0 ], UP, 0.16, 12, 0.009 ); for ( const y of [ 0.27, 0.34 ] ) kit.lathe( [ [ y - 0.006, 0.2155 ], [ y - 0.004, 0.22 ], [ y + 0.004, 0.22 ], [ y + 0.006, 0.2155 ] ], { axis: 'y', mat: 'dark', lod: 0, cell: 0 } ); } ) ) );
	// arm of one blade: housing with its horn, damper beside it, flat fork that holds the root
	const grip = r => {

		const ring = ( z, w, h ) => ringAt( z, 0, 0, w, h, 0.7 ); kit.tubular( [ ring( - r - 0.1, 0.15, 0.036 ), ring( - 1.05, 0.13, 0.066 ), ring( - 0.78, 0.095, 0.08 ), ring( - 0.62, 0.125, 0.088 ), ring( - 0.44, 0.125, 0.088 ), ring( - 0.36, 0.09, 0.07 ) ], { round: 0.05, step: 0.3, arcs: [ 3, 1, 0, 0 ], mat: 'hubgrey', lod: 2 } ); kit.box( [ - 0.12, - 0.05, - r - 0.1 ], [ 0.12, 0.05, - 0.36 ], { mat: 'hubgrey', bevel: 0, cell: 0, from: 3, lod: 3 } );
		kit.polys( [ { v: ring( - r - 0.1, 0.15, 0.036 ).pts.map( p => [ ...p, - r - 0.1 ] ) } ], { mat: 'hubgrey', bevel: 0, cell: 0, lod: 1 } );
		kit.box( [ - 0.36, - 0.05, - 0.68 ], [ - 0.1, 0.01, - 0.55 ], { mat: 'hubgrey', bevel: 0.02, cell: 0, lod: 1 } ); kit.tube( [ [ 0.19, 0.03, - 0.2 ], [ 0.225, 0.03, - 0.56 ] ], 0.05, { mat: 'gungrey', seg: 12, lod: 1 } ); kit.rod( [ 0.225, 0.03, - 0.56 ], [ 0.13, 0.02, - 0.86 ], 0.02, { mat: 'steel', lod: 1 } );
		for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.07, 0, - r + 0.05 ], () => kit.lathe( [ [ - 0.075, 0 ], [ - 0.075, 0.03 ], [ 0.06, 0.03 ], [ 0.07, 0.022 ], [ 0.07, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ) );

	};
	mainBlades( kit, 'blade', { at: hub, count: blades, radius, chord, root: 1.25, hinge: 0.46, cone: 0.045, droop: 0.42, thick: 0.1, grip } );
	// tail rotor like a narrow X on the right of the fin. The simulation turns it 4.5 times as fast as the main rotor
	kit.bone( 'tail_hub', { kind: 'spin', axis: OUT, channel: 'tailAngle', at: end } );
	kit.on( 'tail_hub', () => kit.at( end, () => kit.with( { spins: true, ao: 0.9 }, () => { kit.lathe( [ [ - 0.14, 0.07 ], [ - 0.06, 0.1 ], [ 0.05, 0.1 ], [ 0.07, 0.07 ], [ 0.17, 0.05 ], [ 0.18, 0 ] ], { axis: 'x', mat: 'dark', lod: 2 } ); for ( const a of [ 0.3, 0.3 + Math.PI ] ) kit.rod( [ - 0.1, Math.cos( a ) * 0.09, Math.sin( a ) * 0.09 ], [ 0.13, Math.cos( a ) * 0.2, Math.sin( a ) * 0.2 ], 0.013, { mat: 'steel', lod: 1 } ); } ) ) );
	kit.blades( 'tail_blade', { at: end, axis: OUT, dir: UP, channel: 'tailAngle', count: 4, pair: 35 * Math.PI / 180, radius: tailRadius, chord: 0.24, root: 0.34, hinge: 0.05, cone: 0.015, droop: 0, thick: 0.12, mat: 'store', tone: 0.24, tip: 0.84, tipMat: 'signred', gear: 4.5, grip: r => kit.box( [ - 0.05, - 0.024, - r - 0.05 ], [ 0.05, 0.024, 0 ], { mat: 'steel', bevel: 0.008, cell: 0, lod: 3 } ) } );

}

/** Sight under the nose: a flat-sided drum that turns as a whole, its windows in a frame in front. */
function sight( kit ) {

	kit.on( 'sight', () => {

		kit.lathe( [ [ - 0.27, 0 ], [ - 0.27, 0.4 ], [ - 0.255, 0.42 ], [ 0.125, 0.42 ], [ 0.14, 0.4 ], [ 0.14, 0 ] ], { axis: 'y', mat: 'drum', seg: 40, lod: 3 } ); kit.boltRing( [ 0, - 0.27, 0 ], [ 0, - 1, 0 ], 0.3, 14, 0.008, { mat: 'drum' } );
		for ( let i = 0; i < 14; i ++ ) { const a = 0.5 + i / 13 * ( TAU - 1 ); if ( i % 3 === 0 ) kit.tube( [ [ - Math.sin( a ) * 0.4205, - 0.2, - Math.cos( a ) * 0.4205 ], [ - Math.sin( a ) * 0.4205, 0.09, - Math.cos( a ) * 0.4205 ] ], 0.0035, { mat: 'seam', seg: 4, lod: 0 } ); }
		// windows: thermal sight on the right, day television and laser on the left
		kit.box( [ - 0.27, - 0.215, - 0.43 ], [ 0.27, 0.1, - 0.2 ], { mat: 'drum', bevel: 0.02, cell: 0, lod: 2 } );
		for ( const [ x0, x1, y0, y1, mat ] of [ [ 0.02, 0.24, - 0.175, 0.06, 'night' ], [ - 0.24, - 0.02, - 0.05, 0.06, 'day' ], [ - 0.24, - 0.02, - 0.175, - 0.075, 'glass' ] ] ) { kit.box( [ x0 - 0.012, y0 - 0.012, - 0.44 ], [ x1 + 0.012, y1 + 0.012, - 0.42 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 1 } ); kit.box( [ x0, y0, - 0.4425 ], [ x1, y1, - 0.43 ], { mat, bevel: 0, cell: 0, lod: 2 } ); }

	} );

}

/** Cannon under the cockpit: round mount, a square box of ammunition on each side that turns with it, the gun between them in a fork. */
function gun( kit ) {

	kit.on( 'gun', () => kit.with( { mat: 'gungrey' }, () => {

		kit.lathe( [ [ 0.02, 0 ], [ 0.02, 0.27 ], [ - 0.14, 0.27 ], [ - 0.145, 0.2 ], [ - 0.145, 0 ] ], { axis: 'y', lod: 2 } ); kit.lathe( [ [ 0.13, 0.4 ], [ - 0.008, 0.4 ], [ - 0.014, 0.39 ], [ - 0.014, 0.27 ] ], { axis: 'y', lod: 1 } ); kit.box( [ - 0.11, - 0.016, 0.14 ], [ 0.11, - 0.01, 0.385 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.armour( p => p.id.startsWith( 'box' ), { bevel: 0.022, cell: 0.3, lod: 3 } );
		kit.both( () => {

			// recess with its lid, catches, stiffening edges, arm to the mount
			kit.stand( [ 0.49, - 0.18, 0.14 ], OUT, () => { kit.lathe( [ [ - 0.004, 0.115 ], [ 0.008, 0.11 ], [ 0.008, 0.09 ], [ - 0.002, 0.086 ] ], { axis: 'y', seg: 22, lod: 1 } ); kit.lathe( [ [ 0.001, 0.088 ], [ 0.001, 0 ] ], { axis: 'y', mat: 'dark', face: 1, seg: 22, lod: 1 } ); }, UP ); for ( const z of [ - 0.16, 0.38 ] ) kit.box( [ 0.484, - 0.32, z - 0.012 ], [ 0.497, - 0.04, z + 0.012 ], { bevel: 0.003, cell: 0, lod: 1 } );
			kit.box( [ 0.27, - 0.012, - 0.24 ], [ 0.45, 0.012, 0.3 ], { bevel: 0.006, cell: 0, lod: 1 } ); for ( const z of [ - 0.18, 0.22 ] ) kit.block( [ 0.36, 0.015, z ], [ 0.08, 0.02, 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 0 } );
			kit.prism( 'x', [ [ - 0.2, - 0.1 ], [ 0.2, - 0.1 ], [ 0.12, - 0.3 ], [ - 0.1, - 0.3 ] ], 0.14, 0.2, { bevel: 0.01, cell: 0, lod: 1 } );

		} );
		// chute that throws cases and links clear, below the breech
		kit.skin( ( u, v ) => { const a = - 0.2 - u * 1.1; return [ ( v - 0.5 ) * 0.26, - 0.3 + Math.sin( a ) * 0.2, 0.55 - Math.cos( a ) * 0.24 ]; }, [ 6, 2 ], 0.3, { double: true, lod: 1 } );

	} ) );
	kit.on( 'gun_gun', () => kit.with( { mat: 'dark' }, () => {

		kit.prism( 'x', [ [ - 0.12, - 0.1 ], [ - 0.12, 0.1 ], [ 0.32, 0.1 ], [ 0.5, 0.02 ], [ 0.5, - 0.1 ] ], - 0.09, 0.09, { bevel: 0.014, lod: 2 } ); kit.box( [ - 0.12, - 0.07, 0.05 ], [ 0.12, 0.06, 0.32 ], { bevel: 0.012, lod: 1 } ); kit.rod( [ - 0.2, 0, 0 ], [ 0.2, 0, 0 ], 0.05, { mat: 'steel', lod: 1 } );
		kit.box( [ - 0.07, - 0.075, - 0.42 ], [ 0.07, 0.075, - 0.1 ], { mat: 'gungrey', bevel: 0.015, cell: 0, lod: 1 } );

	} ) );
	kit.bone( '2a42_barrel', { frame: 'gun_gun', kind: 'recoil', weapon: '2a42', stroke: 0.03, rise: 0.015, home: 0.09 } );
	kit.on( '2a42_barrel', () => kit.with( { mat: 'dark', heat: { barrel: p => 1.02 + p[ 2 ] * 0.18 } }, () => kit.barrel( [ [ - 0.3, 0.05 ], [ - 0.72, 0.046 ], [ - 0.74, 0.034 ], [ - 1.6, 0.03 ], [ - 2.26, 0.026 ], [ - 2.27, 0.04 ], [ - 2.38, 0.043 ], [ - 2.39, 0.034 ], [ - 2.43, 0.034 ], [ - 2.44, 0.043 ], [ - 2.55, 0.043 ] ], 0.015 ) ) );

}
`;export{e as default};