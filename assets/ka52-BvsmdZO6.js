var e=`// Ka-52, in the drawing of its definition: x right, y above the ground, s metres aft of the tip of the radome; H() turns that into the hull frame.
// Fuselage, canopy, engines, wings and tail lie on the armour plates of src/sim/vehicles/defs/ka52.js; what is bolted on follows photographs, see docs/reference/ka52.md.
import { applyScheme } from './plates.js';
import { octagon, ringAt, ribsOf, ribBetween, foilPoint, add, sub, mad, mix, unit } from './geometry.js';
import { TEX } from './kit.js';
import { tubular } from './parts.js';
import { ragged, wires, feet } from './scraps.js';
import DEF, { ROWS, ROOF, NOSE } from '../../sim/vehicles/defs/ka52.js';

const S0 = 5.45, Y0 = 1.95, UP = [ 0, 1, 0 ], DOWN = [ 0, - 1, 0 ], OUT = [ 1, 0, 0 ], TAU = Math.PI * 2;
const H = ( x, y, s ) => [ x, y - Y0, s - S0 ];
export const drawn = ( kit, fn ) => kit.at( H( 0, 0, 0 ), fn );

/** Plates the model leaves on purpose, checked by test/vehicle-view.test.js: ends that lie inside the body, the drum round the sight ball ( the ball nods, its plates only turn ), the boxes round the pods on the wing tips, the balls in front of the engines. */
export const OFF_PLATES = /^(radome_rear|radome_front|sight|nac_rear|nac0_|nac_front|stub_root|stab_root|stab_tip|end_|fin_root|tip|mount_)/;

const C = ROWS.map( r => octagon( ...r ) ), TAIL = ROWS.length - 2, BREAK = ROWS[ TAIL ][ 0 ], RIM = C[ TAIL ].pts.map( p => [ ...p, BREAK ] );
/** Canopy and gearbox deck, right side: sill, bend and edge of the roof of every row; the same points as crown() of kit-air.js makes. */
export const FRAMES = ROOF.slice( 1, 6 ).map( ( [ top, k, f, k2 ], i ) => { const [ x, y ] = C[ i + 1 ].pts[ 0 ], h = top - y, s = C[ i + 1 ].z, m = x - k * f * h; return { s, lo: [ x, y, s ], mid: [ m, y + f * h, s ], hi: [ m - k2 * ( 1 - f ) * h, top, s ] }; } );
const [ F1, F2, F3, F4, F5 ] = FRAMES;
const STUB = ribsOf( DEF, 'stub', Y0, S0 ), STAB = ribsOf( DEF, 'stab', Y0, S0 ), END = ribsOf( DEF, 'end', Y0, S0 ), FIN = ribsOf( DEF, 'fin', Y0, S0 );
/** Values of a list of rows at station s, straight between them; \`slope\` of the first one. */
const along = ( rows, s ) => { let i = 0; while ( i < rows.length - 2 && rows[ i + 1 ][ 0 ] < s ) i ++; const a = rows[ i ], b = rows[ i + 1 ], t = ( s - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), v = a.map( ( p, k ) => p + ( b[ k ] - p ) * t ); v.slope = ( b[ 1 ] - a[ 1 ] ) / ( b[ 0 ] - a[ 0 ] ); return v; };
/** Stands on the side of the fuselage at s, y; x = 1 the right side, - 1 the left. */
const flank = ( kit, s, y, fn, x = 1 ) => { const a = along( ROWS, s ); kit.stand( [ x * a[ 1 ], y, s ], [ x, 0, - a.slope ], fn, UP ); };
/** Height of the gearbox deck; the slanted side of canopy and deck. */
const DECK = FRAMES.map( r => [ r.s, r.hi[ 1 ], r.hi[ 0 ], r.mid[ 0 ], r.mid[ 1 ], r.lo[ 0 ], r.lo[ 1 ] ] ), ridge = s => along( DECK, s )[ 1 ];
const wall = ( kit, s, y, fn, x = 1 ) => { const [ , , , m, my, w, sill ] = along( DECK, s ), t = ( y - sill ) / ( my - sill ); kit.stand( [ x * ( w + ( m - w ) * t ), y, s ], [ x, 0.12, 0 ], fn, UP ); };
/** The stub wing snaps outside the engine. */
const BROKEN = 0.2, SNAP = ribBetween( ...STUB, BROKEN ), wingRim = v => { const X = [ 0.02, 0.1, 0.22, 0.4, 0.62, 0.82, 0.98 ], p = face => X.map( x => foilPoint( STUB[ 0 ], STUB[ 1 ], v, x, face, { lens: true } ) ); return [ ...p( 1 ), ...p( - 1 ).reverse() ]; };
const under = x => 1.98 - ( x - 0.7 ) * 0.0543;          // middle of the wing at x
const circle = ( c, r, n = 14 ) => Array.from( { length: n }, ( _, i ) => [ c[ 0 ] + Math.cos( i / n * TAU ) * r, c[ 1 ] + Math.sin( i / n * TAU ) * r, c[ 2 ] ] );

/** What gives way when a piece is bent, 0..1, in the frame it is drawn in. */
const GIVE = {
	tail: p => 0.9 * Math.min( ( p[ 2 ] - 10 ) / 1.4, 1 ), stab: p => ( Math.abs( p[ 0 ] ) - 0.35 ) / 1.2, wing: p => 0.9 * ( p[ 2 ] - 6.05 ) / 0.7 * Math.min( 1, Math.min( Math.abs( p[ 0 ] - 1.75 ), Math.abs( p[ 0 ] - 2.55 ) ) / 0.16 ), tip: p => Math.max( ( p[ 2 ] - 6.2 ) / 0.6, ( 5.7 - p[ 2 ] ) / 0.3 ),
	inner: p => ( 1.85 - p[ 1 ] ) / 0.7, outer: p => ( 1.8 - p[ 1 ] ) / 0.7, nose: p => ( 1.2 - p[ 2 ] ) / 1.0, intake: p => ( 4.65 - p[ 2 ] ) / 0.3, cowl: p => Math.max( 0.3, ( Math.abs( p[ 2 ] - 5.5 ) - 0.3 ) / 0.6 ), hood: p => 0.5 * ( p[ 2 ] - 6.5 ) / 0.8, door: p => ( p[ 2 ] - 2.9 ) / 1.0
};
/** Something that can come off, with the way it bends. */
const part = ( kit, id, fn, give = GIVE[ id.replace( /_[a-z]+$/, '' ) ] ?? 0 ) => kit.piece( id, () => kit.with( { flex: give }, fn ) );
/** The facets keep( bay, facet ) of a tubular(): corners stay round and shading smooth as if the rest was there, so that a skin made of two pieces looks like one. */
const share = ( kit, sections, o, keep ) => {

	let on = false; const sink = { v: ( ...a ) => ( { a, i: - 1 } ), t: ( ...t ) => { if ( on ) kit.sink.t( ...t.map( p => p.i < 0 ? p.i = kit.sink.v( ...p.a ) : p.i ) ); } };
	tubular( { levels: ( ...a ) => kit.levels( ...a ), _mat: m => kit._mat( m ), sink, get st() { return kit.st; }, set st( v ) { kit.st = v; } }, sections, { ...o, matOf: ( b, f ) => { on = keep( b, f ); return o.matOf ? o.matOf( b, f ) : undefined; } } );

};
/** Skin of the fuselage and of the tail behind it: light blue below. */
const skin = ( kit, keep ) => share( kit, C, { round: ( i, s ) => s.z < 1.5 ? 0.26 : i % 4 === 0 || i % 4 === 3 ? s.z > 9 ? 0.12 : 0.03 : 0.2, step: 0.32, matOf: ( bay, f ) => f === 7 && bay < 6 ? null : f > 1 && f < 5 ? 'belly' : undefined }, keep );

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'plain', { from: 'paint', tex: TEX.PAINT, tile: 0.5, bump: 0.13, dirt: 0.9 } );                                          // hatches and round parts: the same paint without rivets
	kit.surface( 'belly', { from: 'paint', camo: null, color: [ 122, 146, 162 ] } ); kit.surface( 'radome', { from: 'plain', camo: null, color: [ 92, 118, 120 ], rough: 0.55 } );
	kit.surface( 'gungrey', { from: 'plain', camo: null, color: [ 112, 121, 126 ], rough: 0.65 } ); kit.surface( 'store', { from: 'gungrey', color: [ 128, 134, 134 ] } ); kit.surface( 'tube', { from: 'radome', color: [ 84, 88, 66 ], rough: 0.5 } ); kit.surface( 'cap', { from: 'radome', color: [ 150, 148, 122 ] } );
	kit.surface( 'blade', { from: 'black', color: [ 63, 63, 60 ], rough: 0.95, dirt: 0.06, grain: 0.5 } ); kit.surface( 'cockpit', { from: 'black', color: [ 30, 31, 32 ], dirt: 0.1 } ); kit.surface( 'hubgrey', { from: 'black', color: [ 58, 60, 58 ], rough: 0.7, dirt: 0.4 } );
	kit.surface( 'crewsuit', { from: 'canvas', color: [ 88, 88, 66 ], dirt: 0.1 } ); kit.surface( 'helmet', { from: 'black', color: [ 84, 82, 70 ], rough: 0.55, dirt: 0.05 } ); kit.surface( 'night', { from: 'glass', color: [ 58, 34, 20 ] } );
	kit.surface( 'yellow', { from: 'white', color: [ 176, 142, 40 ] } ); kit.surface( 'signred', { from: 'white', color: [ 116, 30, 26 ] } ); kit.surface( 'letter', { from: 'white', color: [ 168, 168, 160 ] } );
	const at = fn => kit.on( 'hull', () => drawn( kit, fn ) );
	at( () => { fuselage( kit ); canopy( kit ); engines( kit ); deck( kit ); part( kit, 'tail', () => tail( kit ) ); wings( kit ); markings( kit ); } );
	undercarriage( kit ); rotors( def, kit ); sight( kit ); gun( kit );
	kit.piece( 'sight', { frames: [ 'sight', 'sight_gun' ] } ); kit.piece( 'gun', { frames: [ 'gun', 'gun_gun' ] } ); at( () => stumps( kit ) );
	at( () => {

		for ( const s of [ - 1, 1 ] ) { kit.hot( 'exhaust', [ s * 1.14, 2.46, 7.1 ], 0.38, 0.5, 0.34, ( [ x, y ] ) => Math.abs( x ) > 0.66 && y > 2.0 ? 1 : 0 ); kit.hot( 'engine', [ s * 1.04, 2.5, 5.9 ], 0.5, 0.9, 0.32, ( [ x, y ] ) => Math.abs( x ) > 0.64 && y > 2.06 ? 1 : 0 ); }
		kit.hot( 'engine', [ 0, 2.95, 5.45 ], 0.4, 0.6, 0.4 );

	} );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => { const a = H( x, y0, s ); kit.shade( [ x, a[ 2 ] ], [ hw, hl ], a[ 1 ], y1 - Y0, piece ); }; flat( 0, 5.0, 0.8, 4.4, 0.6, 2.6 ); flat( 0, 6.1, 3.2, 0.6, 1.4, 2.2 ); flat( 0, 12, 0.35, 2.2, 1.2, 2.5, 'tail' );

}

/** Hatch cover in smooth paint. */
const door = ( kit, w, l, o ) => kit.cover( w, l, { mat: 'plain', ...o } );
/** Row of rivets between two points of a side. */
const rivets = ( kit, a, b, n, normal ) => kit.with( { mat: 'plain' }, () => kit.boltRow( a, b, n, normal, 0.0038 ) );
/** Joint of two sheets. */
const joint = ( kit, pts, o ) => kit.tube( pts, 0.0035, { seg: 4, mat: 'seam', lod: 0, ...o } );
/** Half round dome with a lens: warning sensors, lights. */
const dome = ( kit, r, mat = 'dark', eye = 'glass' ) => { kit.lathe( [ [ - 0.02, r ], [ 0.02, r * 0.95 ], [ 0.02 + r * 0.45, r * 0.6 ] ], { axis: 'y', mat, seg: 14, lod: 1 } ); kit.lathe( [ [ 0.02 + r * 0.44, r * 0.62 ], [ 0.02 + r * 0.6, r * 0.35 ], [ 0.02 + r * 0.64, 0 ] ], { axis: 'y', mat: eye, seg: 14, lod: 1 } ); };
const bladeAntenna = ( kit, q, low, x = 0 ) => kit.prism( 'x', [ [ q, low + 0.03 ], [ q + 0.32, low + 0.03 ], [ q + 0.27, low - 0.2 ], [ q + 0.14, low - 0.2 ] ], x - 0.013, x + 0.013, { mat: 'dark', bevel: 0.005, lod: 2 } );

function fuselage( kit ) {

	skin( kit, bay => bay < TAIL );
	// slope from the edge of the radome up to the foot of the windscreen
	{ const [ x, y ] = C[ 0 ].pts[ 0 ], a = [ x, y, C[ 0 ].z ], b = [ - x, y, a[ 2 ] ], m = ( [ p, q, r ] ) => [ - p, q, r ]; kit.polys( [ { v: [ a, F1.hi, F1.mid ] }, { v: [ a, F1.mid, F1.lo ] }, { v: [ b, m( F1.mid ), m( F1.hi ) ] }, { v: [ b, m( F1.lo ), m( F1.mid ) ] }, { v: [ a, b, m( F1.hi ), F1.hi ] } ], { bevel: 0, lod: 3 } ); }
	// big radome over the whole width, rounder than its plates; behind its edge a dark joint
	part( kit, 'nose', () => {

		const egg = s => { const a = 1 - ( 1 - s / 1.45 ) ** 2, k = Math.sqrt( Math.max( 0, a ) ); return { z: s, pts: octagon( s, 0.82 * k + 0.001, 1.5 + 0.45 * k + 0.001, 1.5 - 0.57 * k - 0.001, 0.5, 0.5 ).pts }; };
		kit.tubular( [ 0.0005, 0.012, 0.045, 0.11, 0.21, 0.35, 0.53, 0.76, 1.05, 1.449 ].map( egg ), { round: ( i, s ) => 0.29 * Math.sqrt( Math.min( 1, s.z / 0.9 ) ) + ( s.z > 1.3 ? - 0.03 : 0 ), step: 0.3, mat: 'radome' } );
		joint( kit, [ ...egg( 1.42 ).pts, egg( 1.42 ).pts[ 0 ] ].map( ( [ x, y ] ) => [ x * 1.002, y > 1.5 ? y + 0.002 : y - 0.002, 1.42 ] ), { round: 0.25, lod: 1 } );
		// probe of the air data on either side, lightning strips over the top
		for ( const x of [ - 1, 1 ] ) kit.tube( [ [ x * 0.6, 1.72, 0.62 ], [ x * 0.76, 1.78, 0.5 ], [ x * 0.77, 1.785, 0.2 ] ], t => 0.012 - 0.004 * t, { mat: 'dark', seg: 6, lod: 1 } );
		// window of the pilots' own night sight in the tip
		kit.at( [ 0, 1.5, 0 ], () => { kit.lathe( [ [ 0.03, 0.1 ], [ - 0.012, 0.1 ], [ - 0.02, 0.09 ], [ - 0.02, 0.07 ] ], { mat: 'dark', seg: 18, lod: 1, cell: 0 } ); kit.lathe( [ [ - 0.014, 0.072 ], [ - 0.02, 0 ] ], { mat: 'night', face: - 1, seg: 18, lod: 1, cell: 0 } ); } );

	} );
	// collar that carries the sight ball under the nose
	kit.at( [ 0, 0, 1.2 ], () => { kit.lathe( [ [ 0.985, 0.31 ], [ 1.0, 0.36 ], [ 1.06, 0.4 ], [ 1.14, 0.43 ] ], { axis: 'y', mat: 'plain', seg: 28, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.986, 0.32 ], [ 0.986, 0 ] ], { axis: 'y', mat: 'inside', face: - 1, seg: 20, lod: 2, cell: 0 } ); } );
	kit.both( s => {

		// joints and rivets of the armoured cockpit, hatches below the sill, step, the foot rail for the man who climbs in
		for ( const q of [ 1.66, 2.76, 3.97, 4.9, 5.05, 6.32, 7.0, 7.7, 8.2, 9.0 ] ) { const [ , w, top, low, , kb ] = along( ROWS, q ); joint( kit, [ [ w + 0.001, low + kb * w + 0.04, q ], [ w + 0.001, top - 0.1 - ( q > 8 ? 0.12 : 0 ), q ] ] ); }
		for ( const [ q, y, w, l ] of [ [ 2.2, 1.28, 0.36, 0.3 ], [ 3.1, 1.24, 0.5, 0.34 ], [ 4.45, 1.3, 0.62, 0.42 ], [ 4.45, 1.74, 0.5, 0.2 ], [ 7.35, 1.5, 0.52, 0.46 ], [ 8.6, 1.7, 0.6, 0.42 ] ] ) flank( kit, q, y, () => door( kit, w, l, { latch: true } ) );
		for ( const [ q, y, w, l ] of [ [ 5.6, 1.72, 0.7, 0.24 ], [ 6.7, 1.7, 0.44, 0.3 ], [ 7.35, 2.0, 0.6, 0.26 ], [ 8.55, 2.18, 0.6, 0.24 ], [ 9.4, 1.8, 0.44, 0.5 ] ] ) flank( kit, q, y, () => kit.panel( w, l ) );
		for ( const [ q0, q1, y ] of [ [ 1.75, 3.9, 1.62 ], [ 1.75, 3.9, 1.02 ], [ 4.0, 6.9, 1.88 ], [ 7.1, 9.7, 1.36 ] ] ) { const a = along( ROWS, q0 )[ 1 ], b = along( ROWS, q1 )[ 1 ]; rivets( kit, [ a, y, q0 ], [ b, y, q1 ], Math.round( ( q1 - q0 ) * 10 ), OUT ); }
		for ( const [ q, y ] of [ [ 2.98, 0.98 ], [ 3.5, 1.42 ] ] ) flank( kit, q, y, () => { kit.box( [ - 0.09, - 0.01, - 0.05 ], [ 0.09, 0.003, 0.05 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ - 0.1, - 0.005, 0.045 ], [ 0.1, 0.02, 0.06 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 1 } ); } );
		flank( kit, 4.15, 0.98, () => kit.handle( [ - 0.16, 0.0, 0 ], [ 0.16, 0.0, 0 ], [ 0, 0.07, 0 ], 0.011, { mat: 'dark' } ) );
		// landing light at the edge of the radome, warning sensors in their domes on the shoulder of the nose and behind the wing
		kit.stand( [ 0.7, 1.2, 1.55 ], [ 0.75, - 0.45, - 0.5 ], () => { kit.lathe( [ [ - 0.05, 0.095 ], [ 0.02, 0.09 ], [ 0.026, 0.076 ] ], { axis: 'y', mat: 'plain', seg: 18, lod: 1 } ); kit.lathe( [ [ 0.02, 0.078 ], [ 0.026, 0 ] ], { axis: 'y', mat: 'lamp', face: 1, seg: 18, lod: 1 } ); }, UP );
		kit.stand( [ 0.795, 1.42, 1.72 ], [ 1, 0.06, - 0.3 ], () => { kit.lathe( [ [ - 0.06, 0.12 ], [ 0.05, 0.11 ], [ 0.075, 0.09 ], [ 0.075, 0.07 ] ], { axis: 'y', mat: 'plain', seg: 20, lod: 1 } ); kit.lathe( [ [ 0.074, 0.072 ], [ 0.08, 0.066 ], [ 0.08, 0.044 ] ], { axis: 'y', mat: 'letter', seg: 20, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.079, 0.046 ], [ 0.095, 0.03 ], [ 0.1, 0 ] ], { axis: 'y', mat: 'glass', seg: 14, lod: 1, cell: 0 } ); }, UP ); flank( kit, 8.95, 2.02, () => dome( kit, 0.085 ) );
		// air scoop and slots of the equipment bay
		for ( let i = 0; i < 5; i ++ ) flank( kit, 7.85 + i * 0.07, 1.3, () => kit.box( [ - 0.012, - 0.01, - 0.13 ], [ 0.012, 0.003, 0.13 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ) );

	} );
	// belly: Doppler window, antennas, red beacon
	const low = s => along( ROWS, s )[ 3 ]; kit.box( [ - 0.24, low( 8.75 ) - 0.03, 8.4 ], [ 0.24, low( 8.75 ) + 0.02, 9.1 ], { mat: 'radome', bevel: 0.012, cell: 0, lod: 1 } );
	bladeAntenna( kit, 4.6, low( 4.7 ) ); bladeAntenna( kit, 7.2, low( 7.3 ), 0.22 ); kit.at( [ 0, low( 5.6 ), 5.6 ], () => kit.lathe( [ [ 0.01, 0.05 ], [ - 0.03, 0.04 ], [ - 0.045, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );
	// the open bay of the gun on the right flank: a dark recess with ribs, the roof over it, the chute of the belt
	{ const x = along( ROWS, 5.7 )[ 1 ] + 0.004; kit.box( [ x - 0.02, 0.98, 5.0 ], [ x, 1.4, 6.28 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); for ( const s of [ 5.0, 5.42, 5.86, 6.28 ] ) kit.box( [ x - 0.01, 0.96, s - 0.012 ], [ x + 0.035, 1.42, s + 0.012 ], { mat: 'primer', bevel: 0, cell: 0, lod: 1 } );
	kit.prism( 'z', [ [ x - 0.02, 1.5 ], [ x + 0.05, 1.49 ], [ x + 0.2, 1.425 ], [ x + 0.2, 1.405 ], [ x - 0.02, 1.405 ] ], 4.94, 6.36, { mat: 'plain', bevel: 0.006, lod: 2 } ); }

}

/** Tub, crew and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/ka52.js draws the inside. */
const pit = ( kit, fn ) => kit.breakable( 'pit', 0, fn );
/** Corners of a flat polygon moved inwards by one width per edge, edge i from corner i to i + 1. */
export const inset = ( pts, width ) => { const n = pts.length, c = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], d = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], N = unit( c( sub( pts[ 1 ], pts[ 0 ] ), sub( pts[ 2 ], pts[ 0 ] ) ) ), into = i => c( N, unit( sub( pts[ ( i + 1 ) % n ], pts[ i ] ) ) ); return pts.map( ( p, i ) => { const j = ( i + n - 1 ) % n, a = into( j ), b = into( i ), k = d( a, b ), q = Math.max( 1e-3, 1 - k * k ); return mad( mad( p, a, ( width[ j ] - width[ i ] * k ) / q ), b, ( width[ i ] - width[ j ] * k ) / q ); } ); };
/** The round opening of a window, corner by corner. */
export const opening = ( pts, width, r ) => { const q = inset( pts, width ), n = q.length, L = v => Math.hypot( ...v ); return q.flatMap( ( p, i ) => { const a = sub( q[ ( i + n - 1 ) % n ], p ), b = sub( q[ ( i + 1 ) % n ], p ), k = 1e-6 + Math.min( r[ i ] ?? r, L( a ) * 0.45, L( b ) * 0.45 ), f = mad( p, unit( a ), k ), g = mad( p, unit( b ), k ); return Array.from( { length: 5 }, ( _, j ) => mix( mix( f, p, j / 4 ), mix( p, g, j / 4 ), j / 4 ) ); } ); };
/** Windows of the right side with the width of their frames, edge by edge from the rear lower corner forwards; \`top\` those of windscreen and roof from the middle outwards. The cockpit draws the same ones from inside. */
export const WINDOWS = {
	front: [ [ F3.lo, F1.lo, F1.mid, F3.mid ], [ 0.05, 0.06, 0.003, 0.055 ], [ 0.07, 0.05, 0, 0 ] ], frontUp: [ [ F3.mid, F1.mid, F1.hi, F2.hi, F3.hi ], [ 0.003, 0.06, 0.05, 0.05, 0.055 ], [ 0, 0, 0.03, 0.05, 0.07 ] ],
	door: [ [ F4.lo, F3.lo, F3.mid, F4.mid ], [ 0.06, 0.055, 0.003, 0.08 ], [ 0.14, 0.12, 0, 0 ] ], doorUp: [ [ F4.mid, F3.mid, F3.hi, F4.hi ], [ 0.003, 0.055, 0.045, 0.08 ], [ 0, 0, 0.1, 0.16 ] ],
	screen: [ [ [ 0, F2.hi[ 1 ], F2.s ], F2.hi, F1.hi, [ 0, F1.hi[ 1 ], F1.s ] ], [ 0.025, 0.035, 0.05, 0.04 ], 0.04 ], brow: [ [ [ 0, F3.hi[ 1 ], F3.s ], F3.hi, F2.hi, [ 0, F2.hi[ 1 ], F2.s ] ], [ 0.045, 0.035, 0.025, 0.04 ], 0.04 ], roof: [ [ [ 0, F4.hi[ 1 ], F4.s ], F4.hi, F3.hi, [ 0, F3.hi[ 1 ], F3.s ] ], [ 0.16, 0.06, 0.06, 0.08 ], 0.08 ]
};
/** Painted frame round such an opening like kit.sash(), but every corner has a radius of its own and edges narrower than a centimetre, where the glass only bends, get none; lift, back: metres in front of and behind the glass. */
export const sashOf = ( pts, width, r, lift = 0.012, back = 0.012 ) => {

	const n = pts.length, q = opening( pts, width, r ), a = sub( pts[ 1 ], pts[ 0 ] ), b = sub( pts[ 2 ], pts[ 0 ] ), N = unit( [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ] ), P = [];
	const face = v => P.push( { v: v.map( p => mad( p, N, lift ) ) }, { v: v.map( p => mad( p, N, - back ) ).reverse(), inner: true } ), rim = ( a, b ) => { if ( Math.hypot( ...sub( a, b ) ) > 1e-5 ) P.push( { v: [ mad( a, N, lift ), mad( b, N, lift ), mad( b, N, - back ), mad( a, N, - back ) ] } ); };
	pts.forEach( ( p, i ) => { const j = ( i + 1 ) % n; for ( let k = 0; k < 4; k ++ ) { const u = q[ i * 5 + k ], v = q[ i * 5 + k + 1 ]; if ( Math.hypot( ...sub( u, v ) ) > 1e-5 ) { face( [ p, v, u ] ); rim( u, v ); } } if ( ( width[ i ] ?? width ) < 0.01 ) return; face( [ p, pts[ j ], q[ j * 5 ], q[ i * 5 + 4 ] ] ); rim( q[ i * 5 + 4 ], q[ j * 5 ] ); } ); return P;

};
const windowIn = ( kit, [ pts, width, r ], glass = pit ) => { kit.polys( sashOf( pts, width, r ).map( p => ( { v: p.v, mat: p.inner ? 'cockpit' : 'paint' } ) ), { bevel: 0, cell: 0, lod: 1 } ); glass( kit, () => kit.with( { mat: 'pane', burns: true }, () => kit.polys( [ { v: opening( pts, width, r ) } ], { bevel: 0, cell: 0, lod: 1 } ) ) ); };
/** A door of the cockpit: its frame is the piece, its glass lies on a bone of the same piece whose name begins with "pit", so that it folds away while the player sits in here and still flies off with the door. */
const doorIn = ( kit, id, fn ) => { const name = 'pit_' + id; if ( ! kit.boneId.has( name ) ) { kit.bone( name, { kind: 'part' } ); kit.piece( id, { bones: [ name ] } ); } part( kit, id, () => fn( ( kit, draw ) => { const old = kit.st.bone; kit.st.bone = kit.boneId.get( name ); draw(); kit.st.bone = old; } ), GIVE.door ); };
const doorOf = s => s < 0 ? 'door_pilot' : 'door_gunner';

function canopy( kit ) {

	// inside: floor, walls, panel with its hood, console between two ejection seats and the men in them
	pit( kit, () => kit.with( { mat: 'cockpit' }, () => {

		const walls = []; for ( const [ a, b ] of [ [ F1, F2 ], [ F2, F3 ], [ F3, F4 ] ] ) for ( const s of [ - 1, 1 ] ) { const v = [ [ s * ( a.lo[ 0 ] - 0.02 ), a.lo[ 1 ], a.s ], [ s * ( a.lo[ 0 ] - 0.02 ), 1.12, a.s ], [ s * ( b.lo[ 0 ] - 0.02 ), 1.12, b.s ], [ s * ( b.lo[ 0 ] - 0.02 ), b.lo[ 1 ], b.s ] ]; walls.push( { v: s > 0 ? v : v.reverse() } ); }
		walls.push( { v: [ [ - 0.8, 1.1, 1.7 ], [ 0.8, 1.1, 1.7 ], [ 0.8, 2.0, 1.7 ], [ - 0.8, 2.0, 1.7 ] ] } ); kit.polys( walls, { bevel: 0, cell: 0.4, lod: 1 } ); kit.box( [ - 0.8, 1.08, 1.7 ], [ 0.8, 1.12, 3.92 ], { bevel: 0, lod: 1 } );
		{ const f = [ F4.lo, F4.mid, F4.hi ].map( ( [ x, y ] ) => [ x - 0.015, y - 0.015, 3.93 ] ); kit.polys( [ { v: [ [ - f[ 0 ][ 0 ], 1.1, 3.93 ], ...f.map( ( [ x, y, z ] ) => [ - x, y, z ] ), ...f.slice().reverse(), [ f[ 0 ][ 0 ], 1.1, 3.93 ] ].reverse() } ], { bevel: 0, lod: 1 } ); }
		kit.prism( 'x', [ [ 1.95, 1.4 ], [ 1.95, 1.94 ], [ 2.08, 2.1 ], [ 2.36, 2.08 ], [ 2.3, 1.98 ], [ 2.24, 1.4 ] ], - 0.74, 0.74, { bevel: 0.015, lod: 1 } ); for ( const x of [ - 0.5, - 0.16, 0.16, 0.5 ] ) kit.box( [ x - 0.11, 1.62, 2.262 ], [ x + 0.11, 1.9, 2.276 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		kit.box( [ - 0.13, 1.12, 2.3 ], [ 0.13, 1.6, 3.5 ], { bevel: 0.02, lod: 1 } );

	} ) );
	pit( kit, () => { for ( const x of [ - 0.38, 0.38 ] ) kit.at( [ x, 1.68, 3.1 ], () => kit.pilot( { suit: 'crewsuit', helmet: 'helmet', mask: false, lean: 0.12, seat: 'cockpit' } ) ); } );
	kit.both( s => {

		const W = WINDOWS; for ( const id of [ 'front', 'frontUp', 'screen', 'brow', 'roof' ] ) windowIn( kit, W[ id ] );
		doorIn( kit, doorOf( s ), glass => { windowIn( kit, W.door, glass ); windowIn( kit, W.doorUp, glass ); wall( kit, 3.8, 1.98, () => kit.handle( [ 0, 0.012, - 0.08 ], [ 0, 0.012, 0.08 ], [ 0, 0.035, 0 ], 0.009, { mat: 'dark' } ) ); for ( const q of [ 2.95, 3.4, 3.8 ] ) kit.block( [ F3.hi[ 0 ] + 0.02, ridge( q ) - 0.01, q ], [ 0.05, 0.03, 0.12 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 1 } ); } );
		for ( const l of [ [ F1.hi, F2.hi, F3.hi, F4.hi ], [ F1.lo, F2.lo, F3.lo, F4.lo ] ] ) kit.tube( l, 0.014, { mat: 'plain', seg: 6, lod: 2 } );
		for ( const f of [ F1, F2, F3, F4 ] ) kit.tube( f === F2 ? [ f.hi, [ 0, f.hi[ 1 ], f.s ] ] : [ f.lo, f.mid, f.hi, [ 0, f.hi[ 1 ], f.s ] ], 0.013, { mat: 'plain', seg: 6, lod: 2 } );
		// far away: dark panes on a painted shell
		const far = ( pts, k ) => { const c = pts.reduce( ( a, p ) => add( a, p ), [ 0, 0, 0 ] ).map( v => v / pts.length ), n = unit( [ 1, k, 0 ] ); kit.polys( [ { v: pts } ], { mat: 'plain', bevel: 0, cell: 0, from: 2, lod: 3 } ); kit.polys( [ { v: pts.map( p => mad( mix( p, c, 0.12 ), n, 0.012 ) ) } ], { mat: 'farpane', bevel: 0, cell: 0, from: 2, lod: 3 } ); };
		far( W.front[ 0 ], 0.12 ); far( W.frontUp[ 0 ], 0.62 ); far( W.screen[ 0 ], 3 ); far( W.brow[ 0 ], 6 ); far( W.roof[ 0 ], 9 ); part( kit, doorOf( s ), () => { far( W.door[ 0 ], 0.12 ); far( W.doorUp[ 0 ], 0.62 ); } );
		// wiper of this half of the windscreen, parked beside the post
		pit( kit, () => kit.tube( [ [ 0.12, 2.045, 1.62 ], [ 0.07, 2.2, 1.79 ], [ 0.07, 2.42, 2.05 ] ], 0.008, { mat: 'black', seg: 4, lod: 1 } ) );

	} );
	// thick post in the middle of the windscreen, sensor and aerial on the roof
	kit.box( [ - 0.03, 2.03, 1.6 ], [ 0.03, 2.05, 1.66 ], { mat: 'plain', bevel: 0.005, cell: 0, lod: 1 } ); kit.at( [ 0, 2.78, 3.98 ], () => kit.lathe( [ [ - 0.02, 0.05 ], [ 0.13, 0.045 ], [ 0.14, 0.15 ], [ 0.155, 0.165 ], [ 0.185, 0.165 ], [ 0.2, 0.14 ], [ 0.21, 0 ] ], { axis: 'y', mat: 'dark', seg: 22, lod: 2 } ) );

}

/** Middle of the right engine. */
const X = 1.02, Y = 2.48;
function engines( kit ) {

	const nacelle = [ ringAt( 4.58, X, Y, 0.35, 0.37, 0.52 ), ringAt( 4.62, X, Y, 0.385, 0.405, 0.5 ), ringAt( 4.86, X, Y, 0.394, 0.414, 0.5 ), ringAt( 6.35, X, 2.47, 0.42, 0.44, 0.5 ), ringAt( 7.05, 1.05, 2.43, 0.33, 0.35, 0.5 ) ], look = { round: 0.16, step: 0.3, arcs: [ 4, 2, 1, 0 ] }, open = ( b, f ) => b === 2 && f < 3;
	kit.both( side => {

		const k = side > 0 ? 'r' : 'l', cowl = fn => part( kit, 'cowl_' + k, fn ), hood = fn => part( kit, 'hood_' + k, fn );
		share( kit, nacelle, look, ( b, f ) => b < 3 && ! open( b, f ) ); hood( () => share( kit, nacelle, look, b => b === 3 ) );
		cowl( () => { share( kit, nacelle, look, open ); share( kit, [ nacelle[ 3 ], nacelle[ 2 ] ].map( r => ( { z: r.z, pts: r.pts.map( ( [ x, y ] ) => [ X + ( x - X ) * 0.965, Y + ( y - Y ) * 0.965 ] ) } ) ), { mat: 'primer', round: 0.16, step: 0.6, arcs: [ 1, 0, 0, 0 ], lod: 2 }, ( b, f ) => f < 3 ); } );
		// dust protector: a ball in front of a round collar, the air goes in through the gap between them; the pipe that blows the dust overboard
		kit.at( [ X, Y, 0 ], () => kit.polys( [ { v: ringAt( 4.6, 0, 0, 0.35, 0.37, 0.52 ).pts.map( p => [ ...p, 4.6 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } ) );
		part( kit, 'intake_' + k, () => kit.at( [ X, Y, 0 ], () => {

			kit.lathe( [ [ 4.5, 0.3 ], [ 4.62, 0.28 ] ], { mat: 'inside', inside: true, cell: 0, lod: 1 } );
			kit.lathe( [ [ 4.62, 0.17 ], [ 4.54, 0.24 ], [ 4.47, 0.278 ], [ 4.4, 0.285 ], [ 4.33, 0.268 ], [ 4.27, 0.225 ], [ 4.225, 0.16 ], [ 4.205, 0.085 ], [ 4.2, 0 ] ], { crease: 50, mat: 'plain', lod: 3 } );
			kit.lathe( [ [ 4.62, 0.392 ], [ 4.54, 0.402 ], [ 4.49, 0.386 ], [ 4.466, 0.352 ], [ 4.468, 0.322 ], [ 4.5, 0.3 ] ], { crease: 50, mat: 'plain', lod: 3 } );
			for ( let i = 0; i < 8; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 8 * TAU }, () => kit.box( [ - 0.012, 0.23, 4.49 ], [ 0.012, 0.32, 4.55 ], { mat: 'plain', bevel: 0, cell: 0, lod: 1 } ) );
			kit.tube( [ [ 0.16, - 0.3, 4.52 ], [ 0.2, - 0.42, 4.56 ], [ 0.2, - 0.47, 4.8 ], [ 0.26, - 0.46, 5.0 ] ], 0.05, { round: 0.1, mat: 'plain', seg: 10, lod: 1 } );

		} ) );
		// cowling: doors with latches, joints, slats of the cooling air, light on the flank
		cowl( () => { for ( const [ s, l ] of [ [ 5.22, 0.6 ], [ 5.92, 0.66 ] ] ) kit.stand( [ X + 0.398 + ( s - 4.86 ) * 0.0174, 2.475, s ], [ 1, 0, - 0.0174 ], () => door( kit, l, 0.42, { latch: true } ), UP ); } );
		for ( const s of [ 4.88, 5.57, 6.33 ] ) { const w = 0.395 + ( s - 4.86 ) * 0.0174; cowl( () => joint( kit, [ [ X + w, 2.28, s ], [ X + w, 2.68, s ] ] ) ); joint( kit, [ [ X - 0.18, 2.896 + ( s - 4.86 ) * 0.011, s ], [ X + 0.18, 2.896 + ( s - 4.86 ) * 0.011, s ] ] ); }
		kit.stand( [ X, 2.9, 5.6 ], UP, () => door( kit, 0.36, 0.6 ) ); cowl( () => kit.stand( [ X + 0.41, 2.62, 4.98 ], OUT, () => { kit.lathe( [ [ - 0.01, 0.045 ], [ 0.02, 0.045 ], [ 0.03, 0.032 ] ], { axis: 'y', mat: 'dark', seg: 12, lod: 1 } ); kit.lathe( [ [ 0.028, 0.032 ], [ 0.05, 0.02 ], [ 0.054, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ); } ) );
		// exhaust: a short round pipe that leaves the rear of the cowling and turns outwards and up
		kit.polys( [ { v: ringAt( 6.36, X, 2.47, 0.4, 0.42, 0.5 ).pts.map( p => [ ...p, 6.36 ] ).reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		hood( () => {

			kit.with( { mat: 'soot', heat: { exhaust: 0.6 } }, () => kit.polys( [ { v: nacelle[ 4 ].pts.map( p => [ ...p, 7.05 ] ).reverse() } ], { bevel: 0, cell: 0, lod: 3 } ) );
			kit.at( [ 1.07, 2.44, 7.02 ], { yaw: - 0.62, pitch: - 0.16 }, () => kit.with( { heat: { exhaust: 1 } }, () => { kit.lathe( [ [ - 0.1, 0.27 ], [ 0.1, 0.262 ], [ 0.42, 0.268 ], [ 0.42, 0.256 ] ], { mat: 'heatsteel', lod: 3 } ); kit.lathe( [ [ 0.02, 0.25 ], [ 0.42, 0.256 ] ], { mat: 'soot', inside: true, lod: 2 } ); kit.lathe( [ [ 0.04, 0.252 ], [ 0.04, 0 ] ], { mat: 'inside', face: 1, lod: 2 } ); kit.lathe( [ [ 0.05, 0.1 ], [ 0.24, 0.07 ], [ 0.36, 0 ] ], { mat: 'soot', seg: 14, lod: 1 } ); for ( const z of [ 0.12, 0.4 ] ) kit.lathe( [ [ z + 0.02, 0.268 ], [ z + 0.016, 0.278 ], [ z - 0.016, 0.278 ], [ z - 0.02, 0.268 ] ], { mat: 'heatsteel', lod: 1 } ); } ) );
			for ( let i = 0; i < 10; i ++ ) { const a = - 0.6 + i * 0.36; kit.bolt( [ X + Math.cos( a ) * 0.405, 2.47 + Math.sin( a ) * 0.425, 6.42 ], [ Math.cos( a ), Math.sin( a ), 0 ], 0.006, { mat: 'plain' } ); }

		} );

	} );

}

function deck( kit ) {

	// gearbox housing between the engines, runs out into the back
	const end = ROWS[ 6 ], [ ex, ey ] = C[ 6 ].pts[ 0 ], six = ( z, a, b, c ) => ( { z, pts: [ a, b, c, [ - c[ 0 ], c[ 1 ] ], [ - b[ 0 ], b[ 1 ] ], [ - a[ 0 ], a[ 1 ] ] ] } );
	kit.tubular( [ six( F4.s, F4.hi, F4.mid, F4.lo ), six( F5.s, F5.hi, F5.mid, F5.lo ), six( end[ 0 ], [ ex - 0.012, ey + 0.004 ], [ ex - 0.006, ey + 0.002 ], [ ex, ey ] ) ], { round: ( i, s ) => s.z > 8 ? 0 : i === 0 || i === 5 ? 0.14 : i === 2 || i === 3 ? 0 : 0.1, step: 0.32, arcs: [ 4, 2, 1, 0 ], matOf: ( b, f ) => f === 2 ? null : undefined } );
	// mast: broad fairing, the still ring of the lower swash plate with its jacks
	kit.at( [ 0, 0, S0 ], () => {

		kit.lathe( [ [ 2.8, 0.52 ], [ 2.93, 0.46 ], [ 2.99, 0.34 ], [ 3.02, 0.26 ], [ 3.02, 0.15 ], [ 3.24, 0.13 ] ], { axis: 'y', mat: 'plain', lod: 3 } ); kit.lathe( [ [ 3.05, 0.14 ], [ 3.05, 0.3 ], [ 3.065, 0.32 ], [ 3.1, 0.32 ], [ 3.115, 0.3 ], [ 3.115, 0.14 ] ], { axis: 'y', mat: 'alu', lod: 2 } );
		for ( let i = 0; i < 3; i ++ ) { const a = i / 3 * TAU + 0.5; kit.rod( [ Math.cos( a ) * 0.38, 2.88, Math.sin( a ) * 0.38 ], [ Math.cos( a ) * 0.29, 3.07, Math.sin( a ) * 0.29 ], 0.028, { mat: 'steel', lod: 1 } ); }

	} );
	kit.both( () => {

		wall( kit, 4.28, 2.2, () => door( kit, 0.42, 0.24, { bolts: 0.1 } ) ); wall( kit, 7.2, 2.24, () => kit.grille( 0.42, 0.3, 6, { h: 0.02, mat: 'plain' } ) ); rivets( kit, [ 0.36, ridge( 4.1 ) + 0.002, 4.1 ], [ 0.36, ridge( 4.85 ) + 0.002, 4.85 ], 10, UP ); rivets( kit, [ 0.36, ridge( 6.1 ) + 0.002, 6.1 ], [ 0.36, ridge( 6.9 ) + 0.002, 6.9 ], 10, UP );
		kit.at( [ 0.42, ridge( 4.6 ), 4.6 ], () => kit.handle( [ 0, 0, - 0.09 ], [ 0, 0, 0.09 ], [ 0.02, 0.05, 0 ], 0.009, { mat: 'dark' } ) );
		// intake of the auxiliary power unit and the oil cooler beside the mast
		kit.prism( 'x', [ [ 6.02, 2.84 ], [ 6.02, 3.0 ], [ 6.1, 3.04 ], [ 6.6, 2.98 ], [ 6.78, 2.86 ] ], 0.16, 0.42, { mat: 'plain', bevel: 0.02, lod: 2 } ); kit.box( [ 0.19, 2.905, 6.012 ], [ 0.39, 2.99, 6.024 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } );

	} );
	for ( const [ s, w, l ] of [ [ 4.4, 0.56, 0.62 ], [ 6.4, 0.24, 0.5 ] ] ) kit.stand( [ 0, ridge( s ), s ], [ 0, 1, - 0.04 ], () => door( kit, w, l, { bolts: 0.11 } ) );
	kit.stand( [ 0, ridge( 7.45 ) - 0.09, 7.45 ], [ 0, 0.97, 0.226 ], () => kit.grille( 0.5, 0.4, 7, { h: 0.024, mat: 'plain' } ) ); kit.at( [ 0, 2.8, 7.12 ], () => kit.lathe( [ [ 0.03, 0.055 ], [ 0.1, 0.05 ], [ 0.13, 0.03 ], [ 0.135, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );
	// aerial like a shark's fin and the dish of the satellite receiver on the back
	kit.prism( 'x', [ [ 8.5, 2.58 ], [ 8.82, 2.58 ], [ 8.84, 2.9 ], [ 8.72, 2.9 ] ], - 0.018, 0.018, { mat: 'dark', bevel: 0.006, lod: 2 } ); kit.at( [ 0, 2.565, 9.25 ], () => kit.lathe( [ [ 0, 0.13 ], [ 0.03, 0.125 ], [ 0.06, 0.09 ], [ 0.07, 0 ] ], { axis: 'y', mat: 'radome', seg: 20, lod: 1 } ) );

}

/** Everything behind the break: one piece, with the two halves of the tailplane sitting on it as pieces of their own. */
function tail( kit ) {

	skin( kit, bay => bay === TAIL ); const e = C[ TAIL + 1 ]; kit.polys( [ { v: e.pts.map( p => [ ...p, e.z ] ).reverse() } ], { bevel: 0, lod: 2 } );
	kit.both( s => {

		for ( let i = 0; i < 5; i ++ ) { const q = 10.0 + i * 0.75, [ , w, top, low, kt, kb ] = along( ROWS, q ), a = [ w, low + kb * w + 0.03, q ], b = [ w, top - kt * w - 0.04, q ]; rivets( kit, a, b, 11, OUT ); joint( kit, [ [ w + 0.001, a[ 1 ], q + 0.02 ], [ w + 0.001, b[ 1 ], q + 0.02 ] ] ); }
		flank( kit, 10.3, 1.5, () => door( kit, 0.42, 0.3, { latch: true } ) ); flank( kit, 11.35, 2.1, () => kit.panel( 0.44, 0.3 ) ); flank( kit, 12.9, 1.96, () => kit.panel( 0.36, 0.24 ) );
		// tailplane with its plate, a strut from the boom below it
		part( kit, 'stab_' + ( s > 0 ? 'r' : 'l' ), () => {

			kit.foil( STAB, { lens: true, tip: false } ); for ( const t of [ 0.3, 0.62, 0.92 ] ) { const p = x => foilPoint( STAB[ 0 ], STAB[ 1 ], t, x, 1, { lens: true } ); rivets( kit, p( 0.14 ), p( 0.92 ), 9, UP ); } joint( kit, [ foilPoint( STAB[ 0 ], STAB[ 1 ], 0.2, 0.7, 1, { lens: true } ), foilPoint( STAB[ 0 ], STAB[ 1 ], 0.98, 0.7, 1, { lens: true } ) ] );
			kit.foil( END, { up: OUT, lens: true, root: true } ); kit.tube( [ [ along( ROWS, 10.75 )[ 1 ] - 0.02, 1.66, 10.75 ], [ 1.05, 2.1, 10.8 ] ], 0.024, { mat: 'plain', seg: 8, lod: 2 } ); for ( const t of [ 0.12, 0.88 ] ) { const p = x => foilPoint( END[ 0 ], END[ 1 ], t, x, 1, { up: OUT, lens: true } ); rivets( kit, p( 0.14 ), p( 0.9 ), 8, OUT ); }

		}, GIVE.stab );

	} );
	// fin with its rudder, a low ridge that leads into it, the spur below the end
	const foil = { up: OUT, lens: true }; kit.foil( FIN, { ...foil, root: true, cells: [ 10, 6 ] } ); kit.prism( 'x', [ [ 10.9, 2.44 ], [ 12.3, 2.62 ], [ 12.3, 2.38 ], [ 10.9, 2.4 ] ], - 0.045, 0.045, { mat: 'plain', bevel: 0.02, lod: 2 } );
	kit.prism( 'x', [ [ 13.0, 1.6 ], [ 13.9, 2.36 ], [ 14.14, 2.36 ], [ 14.12, 1.52 ], [ 13.9, 1.46 ] ], - 0.04, 0.04, { mat: 'plain', bevel: 0.015, lod: 2 } );
	kit.both( () => { for ( const t of [ 0.12, 0.32, 0.54, 0.78 ] ) { const p = x => foilPoint( FIN[ 0 ], FIN[ 1 ], t, x, 1, foil ); rivets( kit, p( 0.14 ), p( 0.94 ), 12, OUT ); } const q = ( v, x ) => foilPoint( FIN[ 0 ], FIN[ 1 ], v, x, 1, foil ); joint( kit, [ q( 0.06, 0.74 ), q( 0.94, 0.66 ) ], { lod: 1 } ); joint( kit, [ q( 0.06, 0.74 ), q( 0.06, 0.99 ) ] ); joint( kit, [ q( 0.94, 0.66 ), q( 0.94, 0.99 ) ] ); joint( kit, [ q( 0.3, 0.86 ), q( 0.62, 0.84 ) ] ); } );
	const tip = FIN[ 1 ].at; kit.at( [ 0, tip[ 1 ], tip[ 2 ] + 0.4 ], () => kit.lathe( [ [ - 0.44, 0 ], [ - 0.4, 0.035 ], [ - 0.2, 0.055 ], [ 0.25, 0.055 ], [ 0.38, 0.04 ] ], { mat: 'plain', seg: 14, lod: 2 } ) ); kit.at( [ 0, tip[ 1 ], tip[ 2 ] + 0.79 ], () => kit.lathe( [ [ - 0.02, 0.04 ], [ 0.03, 0.03 ], [ 0.045, 0 ] ], { mat: 'lamp', seg: 12, lod: 1 } ) );
	kit.stand( [ 0, 1.9, 14.12 ], [ 0, 0, 1 ], () => dome( kit, 0.07 ), UP );
	// wire along the back on short posts, blade below
	kit.tube( [ [ 0.14, 2.62, 10.05 ], [ 0.09, 2.6, 11.6 ] ], 0.006, { mat: 'dark', seg: 5, lod: 1 } ); for ( const [ x, q ] of [ [ 0.14, 10.05 ], [ 0.115, 10.8 ], [ 0.09, 11.6 ] ] ) kit.rod( [ x, 2.4, q ], [ x, 2.63, q ], 0.009, { mat: 'dark', seg: 5, lod: 0 } ); bladeAntenna( kit, 11.0, along( ROWS, 11.15 )[ 3 ] );

}

function undercarriage( kit ) {

	const at = ( bone, fn ) => kit.on( bone, () => drawn( kit, fn ) ), far = ( a, b ) => kit.box( a, b, { mat: 'gungrey', bevel: 0, cell: 0, from: 3, lod: 3 } );
	for ( const s of [ - 1, 1 ] ) {

		// main leg: folds aft into the lower corner of the fuselage, the wheel stays half outside
		const k = s > 0 ? 'r' : 'l', leg = 'main_leg_' + k, half = fn => kit.mirrored( s, fn );
		kit.bone( leg, { kind: 'fold', at: H( s * 0.72, 0.98, 6.36 ), axis: OUT, angle: - 1.02, by: [ - s * 0.42, 0.12, - 0.1 ], from: 0, to: 0.92 } ); kit.piece( 'wheel_' + k, { bones: [ leg ] } );
		at( leg, () => half( () => kit.with( { mat: 'gungrey' }, () => {

			const J = [ 1.16, 0.36, 6.74 ]; far( [ 1.04, 0.4, 6.6 ], [ 1.14, 1.0, 6.7 ] ); kit.rod( [ 0.74, 1.02, 6.36 ], [ 1.02, 0.64, 6.6 ], 0.07, { seg: 12, lod: 2 } ); kit.rod( [ 1.0, 0.67, 6.58 ], J, 0.046, { mat: 'steel', seg: 10, lod: 2 } ); kit.rod( [ 0.76, 0.86, 6.92 ], [ 1.06, 0.56, 6.68 ], 0.03, { seg: 8, lod: 1 } ); kit.tube( [ [ 1.0, 0.7, 6.52 ], [ 1.1, 0.6, 6.5 ], [ 1.14, 0.42, 6.68 ] ], 0.02, { seg: 6, lod: 1 } );
			kit.rod( [ 1.1, 0.34, 6.75 ], [ 1.3, 0.34, 6.75 ], 0.05, { mat: 'steel', lod: 1 } ); kit.at( [ 1.335, 0.34, 6.75 ], () => kit.tyre( 0.34, 0.24, { rim: 'gungrey', grooves: 2 } ) ); kit.at( [ 1.19, 0.34, 6.75 ], () => kit.lathe( [ [ 0.03, 0.16 ], [ - 0.03, 0.14 ], [ - 0.03, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );

		} ) ) );
		kit.on( 'hull', () => drawn( kit, () => half( () => {

			// opening of the wheel bay in the lower corner of the fuselage
			const p = ( q, t ) => { const [ , w, , low, , kb ] = along( ROWS, q ), b = kb * w; return t < 0.5 ? [ w - b + 2 * t * b + 0.003, low + 2 * t * b - 0.003, q ] : [ w + 0.004, low + b + ( t - 0.5 ) * 0.5, q ]; };
			for ( const [ a, b ] of [ [ 0.12, 0.5 ], [ 0.5, 0.98 ] ] ) kit.polys( [ { v: [ p( 6.3, b ), p( 6.3, a ), p( 7.5, a ), p( 7.5, b ) ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); joint( kit, [ p( 6.3, 0.12 ), p( 6.3, 0.5 ), p( 6.3, 0.98 ), p( 7.5, 0.98 ), p( 7.5, 0.5 ), p( 7.5, 0.12 ), p( 6.3, 0.12 ) ], { mat: 'primer', lod: 1 } );
			kit.stump( 'wheel_' + k, () => { kit.tube( [ [ 0.7, 1.02, 6.32 ], [ 0.86, 0.86, 6.46 ] ], 0.066, { mat: 'gungrey', seg: 9, lod: 2 } ); ragged( kit, [ 0.86, 0.92, 6.42 ], [ 0.88, 0.8, 6.48 ], [ 1, - 0.6, 0.5 ], UP, { deep: 0.08, n: 4, seed: 3, mat: 'steel' } ); wires( kit, [ 0.84, 0.9, 6.5 ], [ 0.5, - 1, 0 ], { n: 2, long: 0.3, seed: 6 + s, r: 0.011 } ); } );

		} ) ) );

	}
	// nose wheels: a pair on one leg, folds aft, the wheels stay half outside
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0, 0.86, 2.0 ), axis: OUT, angle: - 1.5, by: [ 0, 0.06, 0.05 ], from: 0, to: 0.9 } ); kit.piece( 'nose_wheel', { bones: [ 'nose_leg' ] } );
	at( 'nose_leg', () => kit.with( { mat: 'gungrey' }, () => { far( [ - 0.04, 0.22, 1.9 ], [ 0.04, 0.8, 2.0 ] ); kit.rod( [ 0, 0.86, 2.0 ], [ 0, 0.46, 1.97 ], 0.052, { seg: 12, lod: 2 } ); kit.rod( [ 0, 0.5, 1.97 ], [ 0, 0.22, 1.95 ], 0.034, { mat: 'steel', seg: 10, lod: 2 } ); kit.rod( [ 0, 0.52, 1.99 ], [ 0, 0.8, 2.5 ], 0.026, { seg: 8, lod: 1 } ); kit.tube( [ [ 0, 0.52, 1.92 ], [ 0, 0.42, 1.8 ], [ 0, 0.27, 1.92 ] ], 0.016, { seg: 6, lod: 1 } ); kit.rod( [ - 0.12, 0.22, 1.95 ], [ 0.12, 0.22, 1.95 ], 0.03, { mat: 'steel', lod: 1 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.at( [ x, 0.22, 1.95 ], () => kit.tyre( 0.22, 0.13, { rim: 'gungrey', grooves: 1 } ) ); } ) );
	kit.on( 'hull', () => drawn( kit, () => {

		const y = s => along( ROWS, s )[ 3 ] - 0.003; for ( const [ a, b ] of [ [ 1.86, 2.15 ], [ 2.15, 2.72 ] ] ) kit.polys( [ { v: [ [ - 0.24, y( a ), a ], [ 0.24, y( a ), a ], [ 0.24, y( b ), b ], [ - 0.24, y( b ), b ] ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		for ( const x of [ - 1, 1 ] ) kit.prism( 'x', [ [ 1.88, y( 1.88 ) + 0.02 ], [ 2.66, y( 2.66 ) + 0.02 ], [ 2.6, y( 2.66 ) - 0.2 ], [ 1.98, y( 1.9 ) - 0.22 ] ], x * 0.25 - 0.008, x * 0.25 + 0.008, { mat: 'belly', bevel: 0, cell: 0, lod: 1 } );
		kit.stump( 'nose_wheel', () => { kit.tube( [ [ 0, 0.86, 2.0 ], [ 0.01, 0.62, 1.985 ] ], 0.052, { mat: 'gungrey', seg: 9, lod: 2 } ); ragged( kit, [ - 0.04, 0.62, 1.98 ], [ 0.05, 0.62, 1.99 ], DOWN, OUT, { deep: 0.07, n: 4, seed: 2, mat: 'steel' } ); wires( kit, [ 0.03, 0.66, 2.02 ], [ 0.3, - 1, 0.3 ], { n: 2, long: 0.25, seed: 5 } ); } );

	} ) );

}

/** Rocket pod with 20 tubes, middle at the origin, front towards -z. */
function pod( kit, plain = false ) {

	const r = 0.255, L = 0.85; kit.lathe( [ [ L + 0.1, 0 ], [ L + 0.1, r * 0.6 ], [ L - 0.12, r ], [ - L + 0.14, r ], [ - L + 0.09, r * 0.95 ], [ - L + 0.09, 0 ] ], { lod: 3, crease: 40, mat: 'store', cell: plain ? 0 : undefined } ); for ( const z of plain ? [ 0.24 ] : [ - 0.62, - 0.2, 0.24, 0.62 ] ) kit.lathe( [ [ z + 0.02, r ], [ z + 0.015, r + 0.006 ], [ z - 0.015, r + 0.006 ], [ z - 0.02, r ] ], { mat: 'store', lod: 1 } );
	const holes = [ [ 0, 0 ] ]; for ( let i = 0; i < 6; i ++ ) holes.push( [ Math.cos( i / 6 * TAU ) * 0.1, Math.sin( i / 6 * TAU ) * 0.1 ] ); for ( let i = 0; i < 13; i ++ ) holes.push( [ Math.cos( ( i + 0.5 ) / 13 * TAU ) * 0.193, Math.sin( ( i + 0.5 ) / 13 * TAU ) * 0.193 ] );
	for ( const [ x, y ] of holes ) kit.at( [ x, y, 0 ], () => kit.stamp( 'rocket tube 80 ' + plain, () => { kit.lathe( plain ? [ [ - L + 0.09, 0.044 ], [ - L - 0.03, 0.044 ] ] : [ [ - L + 0.1, 0.044 ], [ - L - 0.03, 0.044 ], [ - L - 0.03, 0.039 ] ], { mat: 'store', seg: 10, lod: 1, cell: 0 } ); kit.lathe( [ [ - L - 0.028, 0.043 ], [ - L - 0.028, 0 ] ], { mat: 'inside', face: - 1, seg: 10, lod: 1, cell: 0 } ); } ) );
	kit.lathe( [ [ - L - 0.02, 0.232 ], [ - L - 0.02, 0 ] ], { mat: 'dark', face: - 1, lod: 3, from: 2, cell: 0 } );

}
/** Heavy pod with five 122 mm rockets, 3.5 m long, middle at the origin. nth: which of the two pods; each nose goes with its rocket and leaves the dark tube behind. */
function heavyPod( kit, nth ) {

	const r = 0.205, L = 1.75; kit.lathe( [ [ L, 0 ], [ L, 0.09 ], [ L - 0.42, r ], [ - L + 0.24, r ], [ - L + 0.05, r * 0.93 ], [ - L + 0.05, 0 ] ], { lod: 2, crease: 40, mat: 'store', cell: 0 } ); for ( const z of [ - 1.45, 0.28 ] ) kit.lathe( [ [ z + 0.025, r ], [ z + 0.02, r + 0.007 ], [ z - 0.02, r + 0.007 ], [ z - 0.025, r ] ], { mat: 'store', lod: 1 } );
	for ( let i = 0; i < 5; i ++ ) kit.at( [ Math.sin( i / 5 * TAU ) * 0.115, Math.cos( i / 5 * TAU ) * 0.115, 0 ], () => {

		kit.stamp( 'rocket tube 122', () => { kit.lathe( [ [ - L + 0.05, 0.068 ], [ - L - 0.03, 0.068 ], [ - L - 0.03, 0.062 ] ], { mat: 'store', seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ - L + 0.012, 0.0665 ], [ - L + 0.012, 0 ] ], { mat: 'inside', face: - 1, seg: 11, lod: 1, cell: 0 } ); } );
		kit.store( 's8', i * 2 + nth, () => kit.stamp( 'rocket nose 122', () => kit.lathe( [ [ - L + 0.02, 0.062 ], [ - L - 0.06, 0.045 ], [ - L - 0.1, 0.02 ], [ - L - 0.105, 0 ] ], { mat: 'gungrey', seg: 12, lod: 1, cell: 0 } ) ) );

	} );

}
/** Bomb of 250 kg, middle at the origin. */
function bomb( kit ) {

	kit.lathe( [ [ 1.14, 0 ], [ 1.14, 0.09 ], [ 0.72, 0.13 ], [ 0.42, 0.163 ], [ - 0.6, 0.163 ], [ - 0.84, 0.15 ], [ - 1.02, 0.105 ], [ - 1.12, 0.045 ], [ - 1.14, 0 ] ], { mat: 'store', crease: 30, lod: 2, cell: 0 } ); for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => kit.prism( 'x', [ [ 0.6, 0.12 ], [ 1.14, 0.08 ], [ 1.14, 0.2 ], [ 0.9, 0.2 ] ], - 0.006, 0.006, { mat: 'store', bevel: 0, cell: 0, lod: 1 } ) );
	kit.lathe( [ [ 1.14, 0.2 ], [ 0.98, 0.2 ] ], { mat: 'store', seg: 20, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.98, 0.194 ], [ 1.14, 0.194 ] ], { mat: 'dark', inside: true, seg: 20, lod: 1, cell: 0 } );

}

/** What can hang on the two pylons of a wing, src/sim/loadouts.js; what is not the usual load does without the coarsest level. */
function station( kit, slot, side ) {

	const rare = fn => kit.with( { cap: 2 }, fn ), n = side > 0 ? 1 : 0;
	if ( slot === 'inner' ) {

		kit.fit( slot, 's8', () => kit.at( [ 1.75, 1.3, 5.8 ], () => pod( kit ) ) ); kit.fit( slot, 's13', () => rare( () => kit.at( [ 1.75, 1.34, 6.25 ], () => heavyPod( kit, n ) ) ) );
		kit.fit( slot, 'fab250', () => rare( () => kit.store( 'fab250', n, () => kit.at( [ 1.75, 1.39, 5.95 ], () => kit.stamp( 'bomb 250', () => bomb( kit ) ) ) ) ) ); return;

	}
	// frame with six tubes, two rows of three; each lid flies off with its missile. long: the Vikhr, thicker and longer than the Ataka
	const six = ( length, r ) => {

		kit.box( [ 2.44, 1.49, 5.35 ], [ 2.66, 1.55, 6.9 ], { mat: 'dark', bevel: 0.012, cell: 0, lod: 2 } ); for ( const s of [ 5.4, 6.1, 6.8 ] ) if ( s < 4.95 + length ) { kit.box( [ 2.29, 1.245, s - 0.03 ], [ 2.81, 1.295, s + 0.03 ], { mat: 'dark', bevel: 0.008, cell: 0, lod: 1 } ); for ( const x of [ 2.465, 2.635 ] ) kit.box( [ x - 0.014, 1.12, s - 0.03 ], [ x + 0.014, 1.5, s + 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 1 } ); }
		for ( const [ i, x ] of [ 2.38, 2.55, 2.72 ].entries() ) for ( const [ j, y ] of [ 1.37, 1.17 ].entries() ) kit.at( [ x, y, 4.95 ], () => {

			kit.stamp( \`launch tube \${ length }\`, () => { kit.lathe( [ [ length, 0 ], [ length, r * 0.9 ], [ length - 0.03, r ], [ 0, r ] ], { mat: 'tube', crease: 50, seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.012, r ], [ 0.012, 0 ] ], { mat: 'inside', face: - 1, seg: 10, lod: 1, cell: 0 } ); for ( const z of [ 0.08, 0.42 * length, 0.7 * length, length - 0.12 ] ) kit.lathe( [ [ z + 0.03, r ], [ z + 0.026, r + 0.006 ], [ z - 0.026, r + 0.006 ], [ z - 0.03, r ] ], { mat: 'dark', seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.4, r + 0.0008 ], [ 0.36, r + 0.0008 ] ], { mat: 'yellow', lod: 0, cell: 0 } ); } );
			kit.store( 'vikhr', i * 4 + j * 2 + n, () => kit.stamp( \`launch lid \${ r }\`, () => kit.lathe( [ [ 0, r ], [ 0, r * 0.9 ], [ - 0.014, r * 0.55 ], [ - 0.02, 0 ] ], { mat: 'cap', crease: 50, seg: 14, lod: 1, cell: 0 } ) ) );

		} );

	};
	const far = length => { for ( const x of [ 2.38, 2.55, 2.72 ] ) kit.box( [ x - 0.068, 1.1, 4.96 ], [ x + 0.068, 1.44, 4.95 + length ], { mat: 'tube', bevel: 0, cell: 0, from: 2, lod: 2 } ); };
	kit.fit( slot, 'vikhr', () => { six( 2.75, 0.076 ); far( 2.75 ); kit.box( [ 2.3, 1.09, 4.96 ], [ 2.8, 1.45, 7.7 ], { mat: 'tube', bevel: 0, cell: 0, from: 3, lod: 3 } ); } ); kit.fit( slot, 'ataka', () => rare( () => { six( 1.86, 0.068 ); far( 1.86 ); } ) );
	kit.fit( slot, 's8', () => rare( () => kit.at( [ 2.55, 1.3, 5.8 ], () => pod( kit, true ) ) ) );

}

function wings( kit ) {

	const lens = { lens: true }, row = t => rivets( kit, foilPoint( STUB[ 0 ], STUB[ 1 ], t, 0.14, 1, lens ), foilPoint( STUB[ 0 ], STUB[ 1 ], t, 0.92, 1, lens ), 11, UP ), seam = ( a, b ) => joint( kit, [ a, b ].map( v => foilPoint( STUB[ 0 ], STUB[ 1 ], v, 0.72, 1, lens ) ) );
	kit.both( side => {

		const k = side > 0 ? 'r' : 'l'; kit.foil( [ STUB[ 0 ], SNAP ], { lens: true, under: 'belly', cells: [ 8, 2 ], tip: false } );
		part( kit, 'wing_' + k, () => {

			kit.foil( [ SNAP, STUB[ 1 ] ], { lens: true, under: 'belly', cells: [ 8, 6 ] } ); for ( const t of [ 0.28, 0.5, 0.74, 0.92 ] ) row( t ); seam( BROKEN, 0.96 );
			// long pod on the tip: warning and jamming aerials in its two noses, below its middle the dispensers of the decoys
			part( kit, 'tip_' + k, () => {

				kit.at( [ 3.45, 1.82, 0 ], () => { kit.lathe( [ [ 6.8, 0 ], [ 6.795, 0.06 ], [ 6.76, 0.12 ], [ 6.68, 0.18 ], [ 6.55, 0.212 ], [ 6.4, 0.218 ], [ 5.72, 0.218 ] ], { crease: 40, mat: 'plain', lod: 3 } ); kit.lathe( [ [ 5.73, 0.217 ], [ 5.72, 0.221 ], [ 5.6, 0.217 ], [ 5.48, 0.18 ], [ 5.41, 0.12 ], [ 5.375, 0.06 ], [ 5.37, 0 ] ], { crease: 40, mat: 'radome', lod: 3 } ); for ( const z of [ 6.0, 6.45 ] ) kit.lathe( [ [ z + 0.004, 0.2188 ], [ z - 0.004, 0.2188 ] ], { mat: 'seam', lod: 0, cell: 0 } ); } );
				kit.stand( [ 3.66, 1.83, 6.18 ], OUT, () => { kit.box( [ - 0.2, - 0.02, - 0.09 ], [ 0.2, 0.02, 0.09 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); for ( let i = 0; i < 8; i ++ ) for ( let j = 0; j < 4; j ++ ) kit.block( [ - 0.168 + i * 0.048, 0.021, - 0.063 + j * 0.042 ], [ 0.036, 0.004, 0.032 ], { mat: 'tube', bevel: 0, cell: 0, lod: 0 } ); }, UP );
				kit.stand( [ 3.6, 1.93, 5.85 ], [ 0.8, 0.6, 0 ], () => { kit.lathe( [ [ - 0.02, 0.04 ], [ 0.02, 0.036 ] ], { axis: 'y', mat: 'dark', seg: 12, lod: 1 } ); kit.lathe( [ [ 0.018, 0.034 ], [ 0.045, 0.02 ], [ 0.05, 0 ] ], { axis: 'y', mat: side > 0 ? 'lamp' : 'red', seg: 12, lod: 1 } ); }, UP );

			} );
			for ( const [ slot, x ] of [ [ 'inner', 1.75 ], [ 'outer', 2.55 ] ] ) part( kit, slot + '_' + k, () => { const y1 = under( x ) - 0.03, y0 = 1.55; kit.prism( 'y', [ [ x, 5.42 ], [ x + 0.06, 5.66 ], [ x + 0.06, 6.28 ], [ x, 6.56 ], [ x - 0.06, 6.28 ], [ x - 0.06, 5.66 ] ], y0, y1, { mat: 'store', bevel: 0.01, smooth: 40, lod: 2 } ); for ( const s of [ 5.74, 6.18 ] ) kit.block( [ x, y0 + 0.01, s ], [ 0.17, 0.06, 0.07 ], { mat: 'dark', cell: 0, lod: 1 } ); station( kit, slot, side ); } );

		} );

	} );

}

/** What shows when something is gone: on the vehicle, and on a piece the end that belongs to it. */
function stumps( kit ) {

	// tail: frame, stringers, cables. No shaft: nothing back there is driven
	const boom = { ribs: [ 0.06, 0.4 ], down: DOWN }; kit.stump( 'tail', () => kit.torn( RIM, [ 0, 0, 1 ], { ...boom, long: 0.42, width: 0.22, deep: 0.8, stringers: 7, cables: 5, seed: 3 } ) );
	kit.piece( 'tail', () => { kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, - 1 ], { ...boom, long: 0.32, width: 0.3, deep: 0.5, stringers: 4, cables: 2, lod: 1, seed: 8 } ); kit.polys( [ { v: RIM.map( p => [ p[ 0 ] * 0.95, p[ 1 ], p[ 2 ] + 0.06 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } ); } );
		for ( const s of [ - 1, 1 ] ) kit.stump( 'stab_' + ( s > 0 ? 'r' : 'l' ), () => kit.mirrored( s, () => { const w = along( ROWS, 10.7 )[ 1 ] + 0.012, p = ( x, f ) => { const q = foilPoint( STAB[ 0 ], STAB[ 1 ], 0.17, x, f, { lens: true } ); return [ w, q[ 1 ], q[ 2 ] ]; }; kit.polys( [ { v: [ p( 0.03, 1 ), p( 0.3, 1 ), p( 0.97, 1 ), p( 0.97, - 1 ), p( 0.3, - 1 ), p( 0.03, - 1 ) ] } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); ragged( kit, p( 0.05, 1 ), p( 0.95, 1 ), OUT, UP, { deep: 0.13, n: 8, seed: 4, mat: 'plain' } ); ragged( kit, p( 0.05, - 1 ), p( 0.95, - 1 ), OUT, DOWN, { deep: 0.13, n: 8, seed: 7, mat: 'plain' } ); kit.rod( p( 0.35, 0 ), add( p( 0.35, 0 ), [ 0.12, 0.01, 0.02 ] ), 0.022, { mat: 'alu', seg: 7, lod: 1 } ); } ) );

	} );
	kit.both( s => {

		const k = s > 0 ? 'r' : 'l', id = 'wing_' + k, hole = ( v, d ) => { const q = wingRim( v ); kit.polys( [ { v: d > 0 ? q : q.reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); };
		// wing: the box between the spars, on both ends; under it the lugs and the plug of each pylon, at the tip the plate that carried the pod
		kit.stump( id, () => { kit.torn( wingRim( BROKEN ), OUT, { long: 0.2, width: 0.25, deep: 0.2, ribs: [], stringers: 3, cables: 2, down: DOWN, lod: 1, seed: 5 + s } ); hole( BROKEN - 0.02, 1 ); } );
		kit.piece( id, () => {

			kit.stump( id, () => { const q = wingRim( BROKEN ); hole( BROKEN + 0.02, - 1 ); ragged( kit, q[ 0 ], q[ 5 ], [ - 1, 0, 0 ], UP, { deep: 0.14, n: 9, seed: 9 + s, mat: 'plain' } ); ragged( kit, q[ 8 ], q[ 13 ], [ - 1, 0, 0 ], DOWN, { deep: 0.14, n: 9, seed: 12 + s, mat: 'belly' } ); } );
			for ( const [ slot, x ] of [ [ 'inner', 1.75 ], [ 'outer', 2.55 ] ] ) { const y = under( x ) - 0.075; kit.stump( slot + '_' + k, () => { feet( kit, [ [ x, y, 5.74 ], [ x, y, 6.18 ] ], DOWN, { w: 0.085, h: 0.05 } ); ragged( kit, [ x - 0.05, y - 0.002, 5.82 ], [ x - 0.05, y - 0.002, 6.1 ], [ - 0.3, - 1, 0 ], [ - 1, 0, 0 ], { deep: 0.06, n: 5, seed: x * 9, mat: 'store' } ); wires( kit, [ x, y, 5.96 ], DOWN, { n: 2, long: 0.24, spread: 0.04, seed: x * 5 } ); } ); }
			kit.stump( 'tip_' + k, () => { kit.box( [ 3.23, 1.75, 5.65 ], [ 3.3, 1.92, 6.5 ], { mat: 'primer', bevel: 0, cell: 0, lod: 1 } ); ragged( kit, [ 3.3, 1.9, 5.65 ], [ 3.3, 1.9, 6.5 ], [ 1, 0.4, 0 ], UP, { deep: 0.07, n: 9, seed: 3, mat: 'plain' } ); wires( kit, [ 3.3, 1.82, 6.0 ], OUT, { n: 4, long: 0.24, seed: 7, spread: 0.032 } ); } );

		} );
		// engine: behind the lost door its casing, pipes and the accessories; bare inlet; the frame the exhaust sat on
		kit.stump( 'cowl_' + k, () => kit.at( [ X, 2.475, 0 ], () => {

			kit.with( { ao: 0.35 }, () => kit.lathe( [ [ 6.34, 0.392 ], [ 4.88, 0.38 ] ], { mat: 'primer', inside: true, seg: 16, cell: 0, lod: 2 } ) );
			kit.with( { ao: 0.62 }, () => { kit.lathe( [ [ 4.88, 0.18 ], [ 5.05, 0.21 ], [ 5.05, 0.185 ], [ 5.45, 0.175 ], [ 5.45, 0.22 ], [ 5.7, 0.245 ], [ 5.92, 0.22 ], [ 5.92, 0.245 ], [ 5.945, 0.245 ], [ 5.945, 0.21 ], [ 6.34, 0.235 ] ], { mat: 'alu', crease: 30, seg: 16, cell: 0, lod: 2 } ); for ( const [ r, a, mat ] of [ [ 0.012, 0.15, 'steel' ], [ 0.016, - 0.25, 'dark' ], [ 0.01, - 0.6, 'steel' ], [ 0.02, 0.55, 'black' ] ] ) kit.tube( [ [ 4.92, 0.215 ], [ 5.47, 0.26 ], [ 5.87, 0.272 ], [ 6.3, 0.245 ] ].map( ( [ z, q ], i ) => [ Math.cos( a + i * 0.06 ) * q, Math.sin( a + i * 0.06 ) * q, z ] ), r, { mat, seg: 4, lod: 1 } ); kit.box( [ 0.02, 0.18, 5.08 ], [ 0.23, 0.32, 5.44 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); } );
			for ( const [ z, w, h ] of [ [ 4.875, 0.386, 0.405 ], [ 6.33, 0.41, 0.43 ] ] ) kit.tube( [ [ 0.02, h ], [ w * 0.62, h * 0.95 ], [ w, h * 0.5 ], [ w, - h * 0.5 ], [ w * 0.62, - h * 0.95 ], [ 0.02, - h ] ].map( p => [ ...p, z ] ), 0.011, { mat: 'primer', seg: 4, lod: 1 } ); wires( kit, [ 0.2, - 0.35, 5.3 ], [ 1, - 0.5, 0 ], { n: 2, long: 0.26, seed: 4 + s } );

		} ), 2 );
		kit.stump( 'intake_' + k, () => kit.at( [ X, Y, 0 ], () => { kit.lathe( [ [ 4.6, 0.33 ], [ 4.55, 0.315 ], [ 4.6, 0.28 ] ], { mat: 'alu', seg: 18, cell: 0, lod: 1 } ); kit.lathe( [ [ 4.59, 0.12 ], [ 4.55, 0.11 ], [ 4.5, 0.065 ], [ 4.48, 0 ] ], { mat: 'alu', crease: 60, seg: 14, cell: 0, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.at( [ 0, 0, 0 ], { roll: i / 9 * TAU }, () => kit.box( [ - 0.006, 0.11, 4.555 ], [ 0.006, 0.29, 4.594 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) ); } ) );
		kit.stump( 'hood_' + k, () => kit.at( [ X, 2.47, 6.37 ], () => { const ring = Array.from( { length: 11 }, ( _, i ) => { const a = i / 10 * TAU; return [ Math.cos( a ) * 0.39, Math.sin( a ) * 0.41, 0 ]; } ); for ( let i = 0; i < 10; i ++ ) ragged( kit, ring[ i ], ring[ i + 1 ], [ 0, 0, 1 ], unit( ring[ i ] ), { deep: 0.12, n: 3, gaps: 0.4, seed: 4 + i * 3 + s, mat: i % 2 ? 'plain' : 'soot' } ); kit.with( { heat: { exhaust: 0.8 } }, () => { kit.lathe( [ [ - 0.02, 0.26 ], [ 0.12, 0.25 ] ], { mat: 'heatsteel', seg: 16, lod: 1 } ); kit.lathe( [ [ 0.11, 0.25 ], [ 0.11, 0 ] ], { mat: 'soot', face: 1, seg: 16, lod: 1 } ); } ); } ) );
		// door: the bare frame of the opening
		kit.stump( doorOf( s ), () => { const W = [ F4.lo, F3.lo, F3.mid, F3.hi, F4.hi, F4.mid ]; kit.tube( [ ...W, W[ 0 ] ].map( p => mad( p, OUT, - 0.012 ) ), 0.016, { mat: 'primer', seg: 4, lod: 1 } ); ragged( kit, F3.hi, F4.hi, [ 0.8, 0.5, 0 ], UP, { deep: 0.06, n: 9, seed: 4 + s, mat: 'plain' } ); } );

	} );
	// radome: the bulkhead with the dish of the radar, rags round its edge
	kit.stump( 'nose', () => {

		const face = NOSE[ NOSE.length - 1 ], rim = octagon( ...face, 0.5 ).pts.map( ( [ x, y ] ) => [ x * 0.99, 1.45 + ( y - 1.45 ) * 0.99, 1.44 ] ); kit.with( { ao: 0.5 }, () => kit.polys( [ { v: rim } ], { mat: 'primer', bevel: 0, cell: 0, lod: 2 } ) );
		rim.forEach( ( p, i ) => ragged( kit, rim[ ( i + 1 ) % 8 ], p, [ 0, 0, - 1 ], sub( p, [ 0, 1.45, 1.44 ] ), { deep: 0.14, n: 5, gaps: 0.4, seed: 11 + i, mat: i % 3 ? 'plain' : 'radome' } ) );
		kit.at( [ 0, 1.5, 1.05 ], { pitch: - 0.2, yaw: 0.25 }, () => { kit.lathe( [ [ 0.05, 0 ], [ 0.05, 0.36 ], [ 0, 0.38 ], [ - 0.02, 0.36 ], [ - 0.02, 0 ] ], { mat: 'alu', seg: 24, cell: 0, lod: 2 } ); kit.rod( [ 0, 0, 0.02 ], [ 0, - 0.04, 0.42 ], 0.07, { mat: 'dark', seg: 10, lod: 1 } ); } ); kit.box( [ - 0.3, 1.06, 1.2 ], [ 0.3, 1.3, 1.44 ], { mat: 'dark', bevel: 0.01, cell: 0, lod: 1 } ); wires( kit, [ 0.3, 1.6, 1.42 ], [ 0.1, - 0.3, - 1 ], { n: 4, long: 0.36, spread: 0.06, seed: 2 } );

	} );
	kit.stump( 'sight', () => kit.stand( [ 0, 0.984, 1.2 ], DOWN, () => { kit.lathe( [ [ - 0.02, 0.3 ], [ 0.02, 0.29 ], [ 0.02, 0.24 ] ], { axis: 'y', mat: 'steel', seg: 18, cell: 0, lod: 1 } ); kit.boltRing( [ 0, 0.02, 0 ], UP, 0.265, 7, 0.011, { mat: 'dark' } ); kit.at( [ 0.03, 0, 0.02 ], () => kit.lathe( [ [ 0, 0.07 ], [ 0.07, 0.06 ], [ 0.075, 0 ] ], { axis: 'y', mat: 'dark', seg: 12, cell: 0, lod: 1 } ) ); for ( const x of [ - 0.12, 0.13 ] ) wires( kit, [ x, 0, 0.05 ], UP, { n: 2, long: 0.26, spread: 0.04, seed: 3 + x * 10 } ); } ) );
	kit.stump( 'gun', () => { const x = along( ROWS, 5.7 )[ 1 ]; for ( const s of [ 5.3, 6.05 ] ) kit.box( [ x, 1.08, s - 0.05 ], [ x + 0.09, 1.24, s + 0.05 ], { mat: 'steel', bevel: 0.008, cell: 0, lod: 1 } ); kit.box( [ x - 0.02, 1.26, 5.5 ], [ x + 0.12, 1.37, 5.74 ], { mat: 'inside', bevel: 0.01, cell: 0, lod: 1 } ); ragged( kit, [ x + 0.12, 1.3, 5.5 ], [ x + 0.12, 1.3, 5.74 ], [ 1, - 0.4, 0 ], UP, { deep: 0.08, n: 5, seed: 6, mat: 'gungrey' } ); wires( kit, [ x + 0.05, 1.2, 5.8 ], [ 0.7, - 1, 0 ], { n: 3, long: 0.3, seed: 8 } ); } );

}

/** Star of the air force, number of the machine, name on the tail. */
function markings( kit ) {

	const star = r => { const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ]; for ( const [ k, mat, lift ] of [ [ 1.3, 'letter', 0.002 ], [ 1, 'signred', 0.0045 ] ] ) for ( let i = 0; i < 5; i ++ ) kit.mark( [ [ 0, 0 ], p( i * 2 - 1, r * k * 0.4 ), p( i * 2, r * k ), p( i * 2 + 1, r * k * 0.4 ) ], { mat, lift, lod: 2 } ); };
	/** Yellow plate with a line or two of small print; laser warning. */
	const label = ( w, h, lines = 2 ) => { kit.mark( [ [ - w / 2, - h / 2 ], [ w / 2, - h / 2 ], [ w / 2, h / 2 ], [ - w / 2, h / 2 ] ], { mat: 'yellow', lift: 0.002, lod: 1 } ); for ( let i = 0; i < lines; i ++ ) { const z = ( ( i + 0.5 ) / lines - 0.5 ) * h, q = w * ( i ? 0.3 : 0.4 ); kit.mark( [ [ - q, z - h * 0.09 ], [ q, z - h * 0.09 ], [ q, z + h * 0.09 ], [ - q, z + h * 0.09 ] ], { mat: 'black', lift: 0.003, lod: 0 } ); } };
	const warning = a => { for ( const [ k, mat, lift ] of [ [ 1, 'black', 0.002 ], [ 0.78, 'yellow', 0.003 ], [ 0.2, 'black', 0.004 ] ] ) kit.mark( [ [ 0, - a * 0.58 * k ], [ a / 2 * k, a * 0.29 * k ], [ - a / 2 * k, a * 0.29 * k ] ], { mat, lift, lod: 0 } ); };
	const finAt = ( x, v, c, fn ) => { const p = foilPoint( FIN[ 0 ], FIN[ 1 ], v, c, 1, { up: OUT, lens: true } ); kit.stand( [ x * ( p[ 0 ] + 0.001 ), p[ 1 ], p[ 2 ] ], [ x, 0.02, 0 ], fn, UP ); };
	for ( const x of [ - 1, 1 ] ) {

		part( kit, 'tail', () => { finAt( x, 0.42, 0.42, () => star( 0.24 ) ); flank( kit, 11.75, 1.98, () => kit.digits( 'BBC POCCИИ', 0.2, { mat: 'letter', lod: 0, steps: 1 } ), x ); flank( kit, 13.05, 1.98, () => { kit.at( [ - 0.17, 0, 0 ], () => kit.digits( 'RF-9', 0.1, { mat: 'letter', lod: 0, steps: 1 } ) ); kit.at( [ 0.13, 0, 0 ], () => kit.number( 3, 0.1, { mat: 'letter', lod: 0, steps: 1 } ) ); }, x ); } );
		// number of the machine below the cockpit, yellow with a dark edge
		flank( kit, 2.62, 1.4, () => { kit.number( 2, 0.32, { mat: 'black', lift: 0.002, rim: 0.012, lod: 0 } ); kit.number( 2, 0.32, { mat: 'yellow', lod: 2 } ); }, x );
		flank( kit, 2.2, 1.55, () => warning( 0.12 ), x ); flank( kit, 3.72, 1.5, () => label( 0.17, 0.06 ), x ); flank( kit, 4.1, 1.6, () => label( 0.18, 0.06, 1 ), x ); flank( kit, 6.95, 1.3, () => label( 0.15, 0.05, 1 ), x ); flank( kit, 8.2, 2.35, () => warning( 0.12 ), x );

	}

}

/** Blades of one rotor. way - 1: it turns clockwise seen from above like most Russian rotors, 1: the other way; the picture of a blade is mirrored accordingly. back - 1: runs against the angle of the simulation ( body.js ). */
function rotor( kit, name, { at, way, from = 0, count, radius, chord, root, hinge, cone, droop, thick, grip } ) {

	const foil = x => thick * chord * 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 ), smooth = t => { const q = Math.min( 1, Math.max( 0, t ) ); return q * q * ( 3 - 2 * q ); }, back = way < 0 ? 1 : - 1;
	for ( let i = 0; i < count; i ++ ) {

		const a = i / count * TAU + from, d = [ - Math.sin( a ), 0, - Math.cos( a ) ], bone = \`\${ name }_\${ i }\`, k0 = [ 0.52, 0.7, 0.38 ][ i % 3 ], cut = ( k0 * radius - root ) / ( radius - root );
		const spec = { kind: 'blade', at, axis: UP, channel: 'rotorAngle', back, hinge: d.map( v => v * hinge ), flap: [ - d[ 2 ], 0, d[ 0 ] ], cone, droop }; kit.bone( bone, spec ); kit.bone( bone + '_tip', { ...spec, snaps: [ bone, 0.9 ] } );
		for ( const [ on, u0, u1 ] of [ [ bone, 0, cut ], [ bone + '_tip', cut, 1 ] ] ) kit.on( on, () => kit.stand( at, UP, () => kit.mirrored( way, () => {

			if ( ! u0 ) kit.with( { spins: true, ao: 0.85 }, () => grip( root ) );
			kit.with( { spins: true, ao: 1, blade: true, mat: 'blade', flex: p => Math.max( 0, - p[ 2 ] / radius ) }, () => kit.stamp( \`rotor blade \${ way } \${ k0 } \${ u0 }\`, () => kit.skin( ( q0, v ) => {

				const u = u0 + ( u1 - u0 ) * q0, r = root + ( radius - root ) * u, k = r / radius, t = ( 1 - v ) * TAU, x = 0.5 - 0.5 * Math.cos( t ), c = chord * ( 0.4 + 0.6 * smooth( ( r - root ) / 1.1 ) ) * ( 1 - 0.38 * smooth( ( k - 0.94 ) / 0.06 ) ), aft = 0.5 * chord * Math.max( 0, k - 0.93 ) / 0.07, w = - 0.14 * ( k - 0.75 );
				const px = ( x - 0.25 ) * c + aft, py = foil( x ) * Math.sign( Math.sin( t ) ) * Math.min( 1, ( 1 - u ) * 40 + 0.12 ); return [ px * Math.cos( w ) + py * Math.sin( w ), py * Math.cos( w ) - px * Math.sin( w ), - r ];

			}, [ Math.max( 3, Math.round( 20 * ( u1 - u0 ) ) ), 12 ], radius * ( u1 - u0 ), { wrapV: true, lod: 3 } ) ) );

		} ), d ) );

	}
	kit.fans.push( { frame: 'hull', at, axis: UP, dir: [ - Math.sin( from ), 0, - Math.cos( from ) ], channel: 'rotorAngle', back, per: count, pair: 0, radius, root, chord, thick, cone, hinge, tone: 0.05 } );

}

function rotors( def, kit ) {

	const { radius, chord, blades, hub, coax } = def.air, n = blades / 2, low = [ 0, hub - coax / 2, 0 ], high = [ 0, hub + coax / 2, 0 ], cone = 0.045;
	/** Head of one rotor: two star plates with three arms, bolts, the horns that turn the blades. */
	const head = ( from = 0 ) => { kit.lathe( [ [ - 0.15, 0.14 ], [ - 0.12, 0.27 ], [ - 0.08, 0.3 ], [ 0.08, 0.3 ], [ 0.12, 0.26 ], [ 0.15, 0.14 ] ], { axis: 'y', mat: 'hubgrey', lod: 3 } ); for ( let i = 0; i < n; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / n * TAU + from }, () => { for ( const y of [ - 0.085, 0.085 ] ) kit.prism( 'y', [ [ - 0.2, - 0.05 ], [ 0.2, - 0.05 ], [ 0.13, - 0.46 ], [ 0.08, - 0.52 ], [ - 0.08, - 0.52 ], [ - 0.13, - 0.46 ] ], y - 0.02, y + 0.02, { mat: 'hubgrey', bevel: 0.008, cell: 0, lod: 1 } ); for ( const z of [ - 0.3, - 0.44 ] ) kit.rod( [ 0, - 0.125, z ], [ 0, 0.125, z ], 0.032, { mat: 'steel', lod: 1 } ); } ); };
	// lower rotor with the column that turns with it: it turns against the upper one, so its axis points down
	kit.bone( 'hub_low', { kind: 'spin', axis: DOWN, channel: 'rotorAngle', at: low } ); kit.bone( 'hub_high', { kind: 'spin', axis: UP, channel: 'rotorAngle', at: high } );
	kit.on( 'hub_low', () => kit.at( low, () => kit.with( { spins: true, ao: 0.85, mat: 'hubgrey' }, () => {

		head( Math.PI / n ); kit.lathe( [ [ 0.15, 0.17 ], [ 0.3, 0.15 ], [ 0.3, 0.3 ], [ 0.32, 0.33 ], [ 0.38, 0.33 ], [ 0.4, 0.3 ], [ 0.4, 0.14 ], [ 0.5, 0.13 ] ], { axis: 'y', mat: 'hubgrey', lod: 2 } ); for ( let i = 0; i < n; i ++ ) { const a = i / n * TAU + 0.4; kit.rod( [ Math.sin( a ) * 0.3, 0.34, Math.cos( a ) * 0.3 ], [ Math.sin( a + 0.25 ) * 0.36, - 0.02, Math.cos( a + 0.25 ) * 0.36 ], 0.018, { mat: 'steel', lod: 1 } ); }

	} ) ) );
	kit.on( 'hub_high', () => kit.at( high, () => kit.with( { spins: true, ao: 0.85, mat: 'hubgrey' }, () => {

		// shaft between the rotors, the upper swash plate on it with its long rods, the cap with the current collector
		head(); kit.lathe( [ [ - 0.92, 0.11 ], [ - 0.6, 0.11 ], [ - 0.56, 0.29 ], [ - 0.54, 0.31 ], [ - 0.48, 0.31 ], [ - 0.46, 0.28 ], [ - 0.44, 0.13 ], [ - 0.15, 0.14 ] ], { axis: 'y', mat: 'hubgrey', lod: 3 } ); for ( let i = 0; i < n; i ++ ) { const a = i / n * TAU + 0.4; kit.rod( [ Math.sin( a ) * 0.28, - 0.5, Math.cos( a ) * 0.28 ], [ Math.sin( a - 0.25 ) * 0.36, - 0.03, Math.cos( a - 0.25 ) * 0.36 ], 0.018, { mat: 'steel', lod: 1 } ); kit.rod( [ Math.sin( a + 1 ) * 0.15, - 0.86, Math.cos( a + 1 ) * 0.15 ], [ Math.sin( a + 1 ) * 0.15, - 0.58, Math.cos( a + 1 ) * 0.15 ], 0.016, { mat: 'steel', lod: 1 } ); }
		kit.lathe( [ [ 0.15, 0.15 ], [ 0.17, 0.2 ], [ 0.2, 0.2 ], [ 0.22, 0.12 ], [ 0.27, 0.1 ], [ 0.29, 0.06 ], [ 0.29, 0 ] ], { axis: 'y', mat: 'gungrey', lod: 2 } ); kit.boltRing( [ 0, 0.2, 0 ], UP, 0.17, 9, 0.01 );

	} ) ) );
	// sleeve of one blade: long, narrow at the head, flat where it holds the root; horn at its trailing side
	const grip = r => {

		const ring = ( z, w, h ) => ringAt( z, 0, 0, w, h, 0.7 ), S = [ ring( - r - 0.12, 0.13, 0.036 ), ring( - 1.0, 0.115, 0.06 ), ring( - 0.7, 0.1, 0.07 ), ring( - 0.34, 0.09, 0.062 ) ]; kit.tubular( S, { round: 0.05, step: 0.3, arcs: [ 3, 1, 0, 0 ], mat: 'hubgrey', lod: 2 } ); kit.box( [ - 0.11, - 0.05, - r - 0.1 ], [ 0.11, 0.05, - 0.3 ], { mat: 'hubgrey', bevel: 0, cell: 0, from: 3, lod: 3 } );
		kit.polys( [ { v: S[ 0 ].pts.map( p => [ ...p, S[ 0 ].z ] ) } ], { mat: 'hubgrey', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ 0.06, - 0.045, - 0.66 ], [ 0.36, 0.015, - 0.54 ], { mat: 'hubgrey', bevel: 0.02, cell: 0, lod: 1 } );
		for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.065, 0, - r + 0.04 ], () => kit.lathe( [ [ - 0.07, 0 ], [ - 0.07, 0.028 ], [ 0.058, 0.028 ], [ 0.066, 0.02 ], [ 0.066, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ) );

	};
	const o = { count: n, radius, chord, root: 1.3, hinge: 0.5, cone, droop: 0.32, thick: 0.1, grip }; rotor( kit, 'upper', { ...o, at: high, way: - 1 } ); rotor( kit, 'lower', { ...o, at: low, way: 1, from: Math.PI / n } );          // at rest the lower blades stand in the gaps of the upper ones

}

/** GOES-451 under the nose: a ball that nods inside a fork that turns; big thermal window, the day camera, the laser. */
function sight( kit ) {

	const r = 0.4; kit.on( 'sight', () => kit.at( [ 0, - 0.06, 0 ], () => { kit.lathe( [ [ 0.29, 0.29 ], [ 0.345, 0.3 ], [ 0.345, 0.2 ] ], { axis: 'y', mat: 'radome', seg: 28, lod: 2 } ); } ) );
	kit.on( 'sight_gun', () => kit.at( [ 0, - 0.06, 0 ], () => {

		kit.lathe( Array.from( { length: 15 }, ( _, i ) => { const a = i / 14 * Math.PI; return [ - Math.cos( a ) * r, Math.sin( a ) * r ]; } ), { axis: 'y', crease: 60, mat: 'radome', seg: 32, lod: 3 } );
		for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.385, 0, 0 ], [ s, 0, 0 ], () => { kit.lathe( [ [ - 0.02, 0.15 ], [ 0.016, 0.14 ], [ 0.018, 0.12 ], [ 0.01, 0 ] ], { axis: 'y', mat: 'radome', seg: 22, lod: 1 } ); for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * TAU; kit.bolt( [ Math.cos( a ) * 0.13, 0.016, Math.sin( a ) * 0.13 ], UP, 0.007 ); } } );
		// flat face with its windows
		kit.at( [ 0, 0, - 0.31 ], () => { kit.lathe( [ [ 0.08, 0.335 ], [ - 0.005, 0.28 ], [ - 0.012, 0.27 ], [ - 0.012, 0 ] ], { mat: 'radome', seg: 28, lod: 2, cell: 0 } );
		for ( const [ x, y, q, mat, lod ] of [ [ 0.115, - 0.005, 0.115, 'night', 2 ], [ - 0.125, 0.07, 0.085, 'glass', 2 ], [ - 0.1, - 0.115, 0.055, 'glass', 1 ], [ 0.03, - 0.19, 0.035, 'glass', 0 ], [ 0.03, 0.19, 0.035, 'night', 0 ] ] ) kit.at( [ x, y, 0 ], () => { kit.lathe( [ [ 0, q + 0.016 ], [ - 0.03, q + 0.012 ], [ - 0.032, q ], [ - 0.02, q - 0.004 ] ], { mat: 'dark', seg: 22, lod: Math.min( 1, lod ), cell: 0 } ); kit.lathe( [ [ - 0.022, q ], [ - 0.026, 0 ] ], { mat, face: - 1, seg: 22, lod, cell: 0 } ); } ); } );

	} ) );

}

/** 30 mm gun in its fork on the right flank: it nods, the machine does nearly all the turning. */
function gun( kit ) {

	kit.on( 'gun', () => kit.with( { mat: 'gungrey' }, () => {

		// cradle: two cheeks tied by cross pieces, hinge to the fuselage, rod that raises it
		for ( const x of [ - 0.14, 0.12 ] ) kit.prism( 'x', [ [ - 0.42, 0.02 ], [ - 0.36, 0.17 ], [ 0.6, 0.17 ], [ 0.76, 0.06 ], [ 0.76, - 0.1 ], [ 0.5, - 0.17 ], [ - 0.3, - 0.17 ], [ - 0.42, - 0.1 ] ], x, x + 0.02, { bevel: 0.006, lod: 2 } ); for ( const z of [ - 0.3, 0.2, 0.66 ] ) kit.box( [ - 0.14, 0.12, z - 0.04 ], [ 0.14, 0.17, z + 0.04 ], { bevel: 0.006, cell: 0, lod: 1 } );
		kit.box( [ - 0.14, 0.17, - 0.3 ], [ 0.14, 0.2, 0.55 ], { bevel: 0.006, cell: 0, lod: 2 } ); kit.box( [ - 0.14, - 0.2, - 0.4 ], [ 0.14, - 0.17, 0.7 ], { bevel: 0.006, cell: 0, lod: 2 } ); kit.box( [ - 0.17, - 0.12, 0.34 ], [ - 0.12, 0.12, 0.62 ], { mat: 'steel', bevel: 0.01, cell: 0, lod: 1 } ); kit.rod( [ - 0.1, 0.16, 0.5 ], [ - 0.06, 0.02, 0.1 ], 0.022, { mat: 'steel', lod: 1 } ); kit.box( [ - 0.15, - 0.2, - 0.45 ], [ 0.15, 0.2, 0.75 ], { bevel: 0, cell: 0, from: 3, lod: 3 } );
		// belt from the box inside the fuselage
		kit.tube( [ [ - 0.16, 0.13, 0.16 ], [ - 0.08, 0.2, 0.12 ], [ - 0.02, 0.12, 0.06 ] ], 0.05, { mat: 'dark', seg: 8, round: 0.06, lod: 1 } );

	} ) );
	kit.on( 'gun_gun', () => kit.with( { mat: 'dark' }, () => { kit.prism( 'x', [ [ - 0.2, - 0.09 ], [ - 0.2, 0.09 ], [ 0.34, 0.09 ], [ 0.52, 0.03 ], [ 0.52, - 0.09 ] ], - 0.085, 0.085, { bevel: 0.014, lod: 2 } ); kit.rod( [ - 0.13, 0, 0 ], [ 0.13, 0, 0 ], 0.04, { mat: 'steel', lod: 1 } ); kit.box( [ - 0.065, - 0.07, - 0.5 ], [ 0.065, 0.07, - 0.18 ], { mat: 'gungrey', bevel: 0.015, cell: 0, lod: 1 } ); } ) );
	kit.bone( '2a42_barrel', { frame: 'gun_gun', kind: 'recoil', weapon: '2a42', stroke: 0.03, rise: 0.015, home: 0.09 } );
	kit.on( '2a42_barrel', () => kit.with( { mat: 'dark', heat: { barrel: p => 1.02 + p[ 2 ] * 0.18 } }, () => kit.barrel( [ [ - 0.34, 0.05 ], [ - 0.78, 0.046 ], [ - 0.8, 0.034 ], [ - 1.6, 0.03 ], [ - 2.26, 0.026 ], [ - 2.27, 0.04 ], [ - 2.38, 0.043 ], [ - 2.39, 0.034 ], [ - 2.43, 0.034 ], [ - 2.44, 0.043 ], [ - 2.55, 0.043 ] ], 0.015 ) ) );

}
`;export{e as default};