var e=`// AH-64D Longbow. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the sensor nose; at( .. ) below moves the kit there.
// Fuselage, cheeks, engines, wings and tail lie on the armour plates of src/sim/vehicles/defs/ah64d.js; what is bolted on follows photographs and docs/reference/aircraft.md 2.1 to 2.3.
import { applyScheme } from './plates.js';
import { octagon, ringAt } from './geometry.js';
import { TEX } from './kit.js';

const S0 = 4.875, Y0 = 1.91, H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], OUT = [ 1, 0, 0 ], TAU = Math.PI * 2;

/** Plates the model leaves on purpose: sight drums and gun mount are round and shaped after photographs, the engines are open in front and behind, the roots of wing and tail are inside the fuselage. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(tads|pnvs|mount|nac_front|nac_rear|stub_root|fin_root|stab_root)/;

// fuselage sections of the definition, nose to tail
const C = [ octagon( 0.9, 0.46, 1.98, 1.06, 0.15, 0.45 ), octagon( 1.55, 0.52, 2.06, 1.0, 0.15, 0.45 ), octagon( 2.2, 0.56, 2.14, 0.97, 0.15, 0.45 ), octagon( 2.7, 0.59, 2.2, 0.96, 0.15, 0.45 ), octagon( 3.6, 0.62, 2.3, 0.96, 0.15, 0.45 ), octagon( 4.3, 0.64, 2.38, 0.96, 0.15, 0.45 ), octagon( 6.4, 0.64, 2.42, 1.0, 0.15, 0.45 ), octagon( 7.5, 0.55, 2.42, 1.2, 0.15, 0.45 ), octagon( 8.5, 0.38, 2.4, 1.5, 0.3, 0.45 ) ];
const NOSE = octagon( 0.5, 0.36, 1.9, 1.2, 0.15, 0.45 ), TAIL = octagon( 14.1, 0.17, 2.2, 1.74 );
/** Canopy and gearbox deck: s, height of the sill and its half width, height of the roof and its half width. */
export const ROOF = [ 1.98, 2.6, 2.66, 3.02, 3.1, 3.28, 3.22, 2.9, 2.4 ].map( ( top, i ) => { const [ x, sill ] = C[ i ].pts[ 0 ]; return { s: C[ i ].z, x, sill, top, xt: x - 0.14 * ( top - sill ) }; } );

/** Where the boom comes off: s of the last frame of the fuselage, and the outline there. The skin in front of it belongs to the hull, all behind it to the piece 'tail'. */
const CUT = 8.9, SEAM = { z: CUT, pts: C[ 8 ].pts.map( ( p, i ) => { const t = ( CUT - C[ 8 ].z ) / ( TAIL.z - C[ 8 ].z ); return [ p[ 0 ] + ( TAIL.pts[ i ][ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( TAIL.pts[ i ][ 1 ] - p[ 1 ] ) * t ]; } ) }, RIM = SEAM.pts.map( p => [ ...p, CUT ] );
/** Section of the stub wing at x: chord line, outline as in kit.wing( { lens: true } ). */
const rib = x => { const t = ( x - 0.5 ) / 2.115, c = 1.35 - 0.35 * t, y = 2.0 - 0.04 * t, s = 4.5 + 0.22 * t, X = [ 0.02, 0.1, 0.22, 0.4, 0.62, 0.82, 0.98 ], h = u => c * 0.17 * ( 0.5 * Math.min( ( u / 0.4 ) ** 0.72, ( ( 1 - u ) / 0.6 ) ** 0.9 ) + 0.004 ); return [ ...X.map( u => [ x, y + h( u ), s + u * c ] ), ...X.slice().reverse().map( u => [ x, y - h( u ), s + u * c ] ) ]; };
/** What gives way when a piece is bent, 0..1, each in the frame it is drawn in. The boom is held at the break and where the fin with the tail rotor sits, its middle bows and the tip of the fin leans; wings, tailplanes and sights give way away from their root. */
const GIVE = {
	tail: p => Math.max( 0.95 * Math.min( ( p[ 2 ] - 9.05 ) / 1.3, ( 13 - p[ 2 ] ) / 1.1, 1 ) * Math.min( 1, ( 2.9 - p[ 1 ] ) / 0.3 ), ( p[ 1 ] - 3.1 ) / 0.62 ),
	stab: p => ( p[ 0 ] - 0.2 ) / 1.45, wing: p => Math.max( 0.9 * ( p[ 2 ] - 5.2 ) / 0.6 * Math.min( 1, p[ 0 ] - 0.5 ), ( p[ 0 ] - 2.38 ) / 0.3 ), pylon: p => ( 1.93 - p[ 1 ] ) / 0.75, radar: p => 0.9 * ( p[ 1 ] - 4.04 ) / 0.55, tads: p => 0.8 * ( Math.abs( p[ 0 ] ) - 0.1 ) / 0.28
};
const circle = ( c, r, n = 14 ) => Array.from( { length: n }, ( _, i ) => [ c[ 0 ] + Math.cos( i / n * TAU ) * r, c[ 1 ] + Math.sin( i / n * TAU ) * r, c[ 2 ] ] );

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'worn', { from: 'paint', color: [ 70, 69, 59 ], rough: 0.78, dirt: 1.1, tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );            // doors and cowlings painted at another time
	kit.surface( 'blade', { from: 'black', color: [ 63, 63, 60 ], rough: 0.95, dirt: 0.06, grain: 0.5 } );
	kit.surface( 'cockpit', { from: 'black', color: [ 30, 31, 32 ], dirt: 0.1 } ); kit.surface( 'hubgrey', { from: 'black', color: [ 52, 52, 48 ], rough: 0.7, dirt: 0.4 } ); kit.surface( 'radome', { from: 'worn', color: [ 74, 73, 62 ], rough: 0.7 } ); kit.surface( 'letter', { from: 'black', color: [ 26, 26, 24 ], rough: 0.85, chip: 0 } );
	kit.surface( 'crewsuit', { from: 'canvas', color: [ 96, 92, 72 ], dirt: 0.1 } );
	kit.surface( 'helmet', { from: 'black', color: [ 84, 82, 70 ], rough: 0.55, dirt: 0.05 } );
	kit.surface( 'day', { from: 'glass', color: [ 36, 16, 52 ] } ); kit.surface( 'laser', { from: 'glass', color: [ 14, 40, 26 ] } ); kit.surface( 'night', { from: 'glass', color: [ 44, 28, 18 ] } );
	kit.surface( 'missile', { from: 'black', color: [ 44, 45, 38 ], rough: 0.6, dirt: 0.4 } ); kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'brown', { from: 'white', color: [ 84, 54, 34 ] } );
	const at = fn => kit.on( 'hull', () => kit.at( [ 0, - Y0, - S0 ], fn ) );
	at( () => { fuselage( kit ); canopy( kit ); cheeks( kit ); engines( kit ); deck( kit ); kit.piece( 'tail', () => kit.with( { flex: GIVE.tail }, () => tail( kit ) ) ); undercarriage( kit ); wings( kit ); } );
	kit.on( 'hull', () => kit.armour( p => p.id.startsWith( 'bay' ), { bevel: 0.03, cell: 0.3, lod: 3 } ) );                // plates are in hull coordinates, not in the drawing frame
	rotors( kit ); sights( kit ); gun( kit );
	// what moves by itself comes off as it is, without a bone more
	kit.piece( 'tail_rotor', { bones: [ 'tail_hub', /^tail_blade_/ ] } ); kit.piece( 'tads', { frames: [ 'tads', 'tads_gun' ] } ); kit.piece( 'pnvs', { frames: [ 'pnvs', 'pnvs_gun' ] } ); kit.piece( 'gun', { frames: [ 'gun', 'gun_gun' ] } ); at( () => stumps( kit ) );
	at( () => { for ( const s of [ - 1, 1 ] ) { kit.hot( 'exhaust', [ s * 1.0, 2.84, 7.3 ], 0.28, 0.4 ); kit.hot( 'exhaust', [ s * 0.5, 2.5, 8.3 ], 0.3, 1.1, 0.16 ); kit.hot( 'engine', [ s * 0.97, 2.8, 6.1 ], 0.5, 1.2, 0.3 ); } kit.hot( 'engine', [ 0, 3.3, 4.9 ], 0.35, 0.55, 0.4 ); } );
	const flat = ( s, hw, hl, y0, y1, piece ) => kit.shade( [ 0, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 3.9, 0.72, 3.4, 0.98, 2.6 ); flat( 5.15, 2.5, 0.75, 1.2, 2.1 ); flat( 11.6, 0.3, 2.6, 1.6, 2.4, 'tail' );

}

/** Cover in the worn paint of hatches. */
const door = ( kit, w, l, o ) => kit.cover( w, l, { mat: 'worn', ...o } );
/** Row of rivets between two points of a side. */
const rivets = ( kit, a, b, n, normal ) => kit.with( { mat: 'paint' }, () => kit.boltRow( a, b, n, normal, 0.0038 ) );

function fuselage( kit ) {

	kit.tubular( [ NOSE, ...C, SEAM ], { round: i => i % 4 === 0 || i % 4 === 3 ? 0.06 : 0.12, step: 0.32, matOf: ( bay, f ) => f === 7 && bay > 0 && bay < 9 ? null : undefined } );
	kit.polys( [ { v: NOSE.pts.map( p => [ ...p, 0.5 ] ) } ], { bevel: 0, lod: 3 } );
	kit.both( () => {

		// doors and joints of the side below the cockpit and of the tail boom
		for ( const [ s, y, w, l ] of [ [ 4.62, 1.72, 0.5, 0.62 ], [ 5.3, 1.7, 0.62, 0.66 ], [ 6.05, 1.72, 0.7, 0.6 ] ] ) kit.stand( [ 0.641, y, s ], OUT, () => door( kit, w, l, { latch: true } ), [ 0, 1, 0 ] );
		kit.stand( [ 0.6, 1.86, 7.0 ], [ 0.99, 0, 0.09 ], () => door( kit, 0.55, 0.5 ), [ 0, 1, 0 ] );
		joint( kit, 8.7 );
		for ( const y of [ 1.3, 1.95 ] ) rivets( kit, [ 0.642, y, 4.4 ], [ 0.642, y, 6.3 ], 26, OUT );

	} );
	// cover of the drive shaft up to the break
	kit.tube( [ [ 0, 2.36, 8.1 ], [ 0, 2.37, 8.7 ], [ 0, 2.362, CUT ] ], 0.105, { round: 0.3, seg: 14, lod: 2, cap: false } );
	// belly: blade antennas, towing eyes, steps
	kit.prism( 'x', [ [ 6.6, 1.06 ], [ 6.95, 1.1 ], [ 6.9, 0.88 ], [ 6.76, 0.87 ] ], - 0.014, 0.014, { bevel: 0.005, lod: 2 } );
	// flat fairing of the navigation radar where the belly rises to the boom
	kit.tubular( [ ringAt( 7.35, 0, 1.24, 0.12, 0.05, 0.5 ), ringAt( 7.55, 0, 1.22, 0.23, 0.12, 0.5 ), ringAt( 8.6, 0, 1.41, 0.23, 0.12, 0.5 ), ringAt( 8.88, 0, 1.51, 0.1, 0.05, 0.5 ) ], { round: 0.05, step: 0.4, arcs: [ 2, 1, 0, 0 ], mat: 'worn', lod: 2 } );
	kit.at( [ 0, 0.965, 4.1 ], () => { kit.lathe( [ [ 0, 0.16 ], [ - 0.05, 0.13 ], [ - 0.06, 0 ] ], { axis: 'y', mat: 'worn', lod: 1 } ); } );
	// warning sensors on the shoulders of the nose
	kit.both( () => kit.stand( [ 0.44, 1.78, 0.82 ], [ 0.9, 0.12, - 0.42 ], () => { kit.lathe( [ [ - 0.03, 0.075 ], [ 0.035, 0.07 ], [ 0.05, 0.052 ] ], { axis: 'y', mat: 'worn', seg: 16, lod: 1 } ); kit.lathe( [ [ 0.048, 0.052 ], [ 0.058, 0 ] ], { axis: 'y', mat: 'glass', seg: 16, lod: 0 } ); }, UP ) );
	// wire cutter under the nose
	kit.prism( 'x', [ [ 0.95, 1.08 ], [ 1.3, 1.02 ], [ 1.12, 0.78 ], [ 1.05, 0.78 ] ], - 0.012, 0.012, { mat: 'dark', bevel: 0.004, lod: 1 } );
	// nose shoulder that carries the pilot's night sensor
	kit.prism( 'x', [ [ 0.24, 1.76 ], [ 0.24, 1.88 ], [ 0.62, 1.94 ], [ 0.95, 2.0 ], [ 0.95, 1.7 ] ], - 0.19, 0.19, { bevel: 0.03, smooth: 30, lod: 2 } );
	kit.box( [ - 0.3, 1.24, 0.42 ], [ 0.3, 1.8, 0.56 ], { bevel: 0.03, lod: 2 } );

}

function canopy( kit ) {

	const R = ROOF, corner = ( i, side, up ) => up ? [ side * R[ i ].xt, R[ i ].top, R[ i ].s ] : [ side * R[ i ].x, R[ i ].sill, R[ i ].s ];
	// tub, crew and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/ah64d.js draws the inside
	const pit = fn => kit.breakable( 'pit', 0, fn );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		const wall = []; for ( let i = 0; i < 4; i ++ ) for ( const s of [ - 1, 1 ] ) { const a = R[ i ], b = R[ i + 1 ], v = [ [ s * a.x, a.sill, a.s ], [ s * a.x, 1.18, a.s ], [ s * b.x, 1.18, b.s ], [ s * b.x, b.sill, b.s ] ]; wall.push( { v: s > 0 ? v : v.reverse() } ); }
		wall.push( { v: [ [ - R[ 0 ].x, 1.18, 0.92 ], [ R[ 0 ].x, 1.18, 0.92 ], [ R[ 0 ].x, 1.97, 0.92 ], [ - R[ 0 ].x, 1.97, 0.92 ] ] } ); kit.polys( wall, { bevel: 0, cell: 0.3, lod: 1 } );
		kit.box( [ - 0.46, 1.12, 0.92 ], [ 0.46, 1.2, 3.56 ], { bevel: 0, lod: 1 } ); kit.box( [ - 0.46, 1.2, 2.42 ], [ 0.46, 1.6, 3.56 ], { bevel: 0.01, lod: 1 } );
		kit.polys( [ { v: [ [ - R[ 4 ].x, 1.6, 3.57 ], [ R[ 4 ].x, 1.6, 3.57 ], [ R[ 4 ].x, R[ 4 ].sill, 3.57 ], [ R[ 4 ].xt, 3.08, 3.57 ], [ - R[ 4 ].xt, 3.08, 3.57 ], [ - R[ 4 ].x, R[ 4 ].sill, 3.57 ] ].reverse() } ], { bevel: 0, lod: 1 } );
		// instrument panels with their screens, side consoles, sticks
		kit.prism( 'x', [ [ 1.12, 1.6 ], [ 1.12, 2.0 ], [ 1.3, 2.07 ], [ 1.42, 2.02 ], [ 1.36, 1.55 ] ], - 0.3, 0.3, { bevel: 0.015, lod: 1 } ); kit.prism( 'x', [ [ 2.24, 1.9 ], [ 2.24, 2.42 ], [ 2.42, 2.52 ], [ 2.56, 2.46 ], [ 2.5, 1.9 ] ], - 0.33, 0.33, { bevel: 0.015, lod: 1 } );
		for ( const [ y, s ] of [ [ 1.82, 1.395 ], [ 2.24, 2.535 ] ] ) for ( const x of [ - 0.15, 0.15 ] ) kit.box( [ x - 0.085, y - 0.085, s ], [ x + 0.085, y + 0.085, s + 0.012 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.29, 1.2, 1.4 ], [ s * 0.45, 1.72, 2.2 ], { bevel: 0.01, lod: 1 } ); kit.box( [ s * 0.3, 1.6, 2.6 ], [ s * 0.48, 2.06, 3.5 ], { bevel: 0.01, lod: 1 } ); }
		kit.box( [ - 0.36, 1.25, 2.28 ], [ 0.36, 2.55, 2.32 ], { bevel: 0.005, lod: 1 } );

	} ) );
	const crew = { suit: 'crewsuit', helmet: 'helmet', mask: false, lean: 0.12, seat: 'cockpit' }; pit( () => { kit.at( [ 0, 1.5, 2.0 ], () => kit.pilot( crew ) ); kit.at( [ 0, 1.92, 3.2 ], () => kit.pilot( crew ) ); } );

	// flat panes in a stepped frame
	pit( () => kit.with( { mat: 'pane', burns: true }, () => {

		for ( let i = 0; i < 4; i ++ ) { kit.polys( [ { v: [ corner( i, - 1, true ), corner( i, 1, true ), corner( i + 1, 1, true ), corner( i + 1, - 1, true ) ].reverse() } ], { bevel: 0, cell: 0, lod: 3 } );
			kit.both( () => { const v = [ corner( i, 1, false ), corner( i + 1, 1, false ), corner( i + 1, 1, true ), corner( i, 1, true ) ]; kit.polys( [ { v: ( i ? v : v.slice( 0, 3 ) ).reverse() } ], { bevel: 0, cell: 0, lod: 3 } ); } ); }

	} ) );
	// broad painted frames: a windscreen and a roof pane for each man, one large window with round corners on each side of him
	const lo = i => corner( i, 1, false ), hi = i => corner( i, 1, true ), bar = ( a, b, r = 0.014, lod = 2 ) => kit.tube( [ a, b ], r, { mat: 'paint', seg: 6, lod } );
	for ( let i = 0; i < 4; i ++ ) kit.sash( [ corner( i + 1, - 1, true ), hi( i + 1 ), hi( i ), corner( i, - 1, true ) ], [ i === 3 ? 0.08 : 0.045, 0.05, i ? 0.045 : 0.06, 0.05 ], { r: 0.05 } );
	for ( let i = 1; i < 5; i ++ ) bar( corner( i, - 1, true ), hi( i ) );
	kit.both( () => {

		kit.sash( [ lo( 2 ), lo( 1 ), lo( 0 ), hi( 1 ), hi( 2 ) ], [ 0.055, 0.055, 0.05, 0.04, 0.06 ], { r: 0.09 } ); kit.sash( [ lo( 4 ), lo( 3 ), lo( 2 ), hi( 2 ), hi( 3 ), hi( 4 ) ], [ 0.055, 0.055, 0.05, 0.05, 0.04, 0.085 ], { r: 0.09 } );
		for ( let i = 0; i < 4; i ++ ) bar( hi( i ), hi( i + 1 ) );
		for ( let i = 0; i < 4; i ++ ) for ( let k = 1; k < 7; k ++ ) { const a = lo( i ), b = lo( i + 1 ), t = k / 7; kit.bolt( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t + 0.008, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + 0.028, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ], [ 0.99, 0.14, 0 ], 0.005, { mat: 'paint' } ); }
		for ( const s of [ 1.85, 3.1 ] ) kit.at( [ s < 2 ? 0.505 : 0.57, s < 2 ? 2.13 : 2.28, s ], () => kit.handle( [ 0, 0, - 0.06 ], [ 0, 0, 0.06 ], [ 0.025, 0, 0 ], 0.007, { mat: 'dark' } ) );

	} );
	// wiper, rubber seal and rain channel of the front pane; wire cutter on the roof edge
	kit.tube( [ [ 0.05, 2.0, 0.88 ], [ - 0.02, 2.26, 1.17 ], [ 0.06, 2.42, 1.34 ] ], 0.007, { mat: 'black', seg: 4, lod: 1 } ); kit.tube( [ [ - 0.1, 2.16, 1.07 ], [ 0.1, 2.36, 1.27 ] ], 0.008, { mat: 'rubber', seg: 4, lod: 0 } );
	kit.prism( 'x', [ [ 3.4, 3.07 ], [ 3.85, 3.12 ], [ 3.62, 3.4 ], [ 3.55, 3.4 ] ], - 0.014, 0.014, { mat: 'dark', bevel: 0.004, lod: 1 } );

}

function cheeks( kit ) {

	kit.both( () => {

		const side = ( s, y, fn ) => kit.stand( [ 0.88 + 0.04 * ( s - 1.75 ) / 2.45, y, s ], [ 0.9999, 0, - 0.0163 ], fn, UP );
		for ( const [ s, l ] of [ [ 2.07, 0.56 ], [ 2.68, 0.56 ], [ 3.32, 0.6 ] ] ) side( s, 1.4, () => door( kit, l, 0.48, { bolts: 0.12, latch: true } ) );
		side( 3.9, 1.4, () => { door( kit, 0.46, 0.48, { bolts: 0.15 } ); kit.at( [ 0, 0.004, 0.02 ], () => kit.grille( 0.3, 0.26, 7, { h: 0.02, hollow: false, mat: 'dark' } ) ); } );
		for ( const [ s, y ] of [ [ 2.38, 1.13 ], [ 3.0, 1.13 ], [ 3.62, 1.13 ] ] ) side( s, y, () => kit.lathe( [ [ - 0.01, 0.036 ], [ 0.008, 0.034 ], [ 0.012, 0.02 ], [ 0.012, 0 ] ], { axis: 'y', mat: 'dark', seg: 14, lod: 0 } ) );
		// folding step and tread strip the crew climbs by
		kit.box( [ 0.9, 1.03, 2.3 ], [ 1.02, 1.055, 2.62 ], { mat: 'dark', bevel: 0.006, cell: 0 } ); kit.at( [ 0.68, 1.701, 2.85 ], () => kit.box( [ - 0.17, - 0.005, - 1.0 ], [ 0.17, 0.004, 1.2 ], { mat: 'black', bevel: 0.002, cell: 0.4, lod: 1 } ) );
		for ( const s of [ 1.9, 3.95 ] ) kit.at( [ 0.8, 1.69, s ], () => kit.handle( [ 0, 0, - 0.07 ], [ 0, 0, 0.07 ], [ 0, 0.045, 0 ], 0.009, { mat: 'dark' } ) );

	} );

}

function engines( kit ) {

	const ring = [ ringAt( 4.2, 0.97, 2.8, 0.27, 0.3, 0.5 ), ringAt( 4.6, 0.97, 2.8, 0.36, 0.42, 0.5 ), ringAt( 6.4, 0.97, 2.8, 0.36, 0.42, 0.5 ), ringAt( 7.35, 1.0, 2.84, 0.3, 0.4, 0.5 ) ];
	const end = ( r, z, k ) => { const x = r.pts.map( p => p[ 0 ] ), y = r.pts.map( p => p[ 1 ] ), cx = ( Math.min( ...x ) + Math.max( ...x ) ) / 2, cy = ( Math.min( ...y ) + Math.max( ...y ) ) / 2; return { z, pts: r.pts.map( p => [ cx + ( p[ 0 ] - cx ) * k, cy + ( p[ 1 ] - cy ) * k ] ) }; };
	const soot = p => p[ 2 ] < 6.5 ? 0 : 0.75 * ( ( p[ 2 ] - 6.5 ) / 0.85 ) ** 2;
	kit.both( () => {

		kit.with( { soot }, () => kit.tubular( ring, { round: 0.11, step: 0.3, arcs: [ 4, 2, 0, 0 ] } ) );
		// air intake: rounded lip, dark throat, the round housing of the nose gearbox in the middle with its three struts
		kit.tubular( [ end( ring[ 0 ], 4.62, 0.72 ), end( ring[ 0 ], 4.24, 0.86 ), end( ring[ 0 ], 4.17, 0.94 ), ring[ 0 ] ], { round: 0.08, step: 0.5, matOf: b => b === 0 ? 'inside' : undefined, lod: 2 } );
		kit.polys( [ { v: end( ring[ 0 ], 4.6, 0.73 ).pts.map( p => [ ...p, 4.6 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } );
		kit.at( [ 0.97, 2.8, 0 ], () => { kit.lathe( [ [ 4.58, 0.13 ], [ 4.25, 0.155 ], [ 4.02, 0.15 ], [ 3.9, 0.115 ], [ 3.84, 0.06 ], [ 3.825, 0 ] ], { crease: 50, lod: 3 } ); for ( const a of [ 0.4, 2.5, 4.6 ] ) kit.rod( [ Math.cos( a ) * 0.13, Math.sin( a ) * 0.13, 4.3 ], [ Math.cos( a ) * 0.27, Math.sin( a ) * 0.27, 4.32 ], 0.018, { lod: 1 } ); } );
		// shaft from the nose gearbox to the main gearbox
		kit.tube( [ [ 0.9, 2.8, 4.08 ], [ 0.5, 2.86, 4.5 ] ], 0.075, { lod: 2 } );
		// exhaust that hides its glow: an upright slot between vanes, cut off at an angle
		kit.tubular( [ ring[ 3 ], end( ring[ 3 ], 7.4, 0.93 ), end( ring[ 3 ], 7.3, 0.84 ), end( ring[ 3 ], 6.8, 0.7 ) ], { round: 0.06, step: 0.6, matOf: b => b === 2 ? 'soot' : undefined, lod: 2 } ); kit.polys( [ { v: end( ring[ 3 ], 6.85, 0.72 ).pts.map( p => [ ...p, 6.85 ] ).reverse() } ], { mat: 'soot', bevel: 0, cell: 0, lod: 3 } );
		kit.with( { mat: 'soot', heat: { exhaust: 1 } }, () => { for ( const x of [ 0.9, 1.0, 1.1 ] ) kit.box( [ x - 0.008, 2.53, 6.95 ], [ x + 0.008, 3.15, 7.36 ], { bevel: 0, cell: 0, lod: 1 } ); } );
		// cowling: doors, latches, scoop and the light on its flank
		for ( const [ s, l ] of [ [ 5.02, 0.66 ], [ 5.76, 0.7 ] ] ) kit.stand( [ 1.331, 2.8, s ], OUT, () => door( kit, l, 0.46, { latch: true } ), UP );
		for ( const s of [ 4.66, 6.2, 6.42 ] ) kit.tube( [ [ 1.332, 2.56, s ], [ 1.332, 3.04, s ] ], 0.0035, { seg: 4, mat: 'seam', lod: 0 } );
		for ( const s of [ 5.02, 5.76 ] ) kit.stand( [ 0.97, 3.221, s ], UP, () => door( kit, 0.34, 0.6 ) );
		kit.stand( [ 1.331, 2.98, 6.3 ], OUT, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.05 ], [ 0.03, 0.036 ] ], { axis: 'y', mat: 'dark', seg: 14 } ); kit.lathe( [ [ 0.028, 0.036 ], [ 0.05, 0.026 ], [ 0.056, 0 ] ], { axis: 'y', mat: 'red', seg: 14 } ); } );
		kit.at( [ 1.28, 2.44, 5.5 ], () => kit.prism( 'x', [ [ - 0.16, 0 ], [ 0.14, 0.05 ], [ 0.16, - 0.06 ], [ - 0.14, - 0.07 ] ], - 0.05, 0.05, { bevel: 0.01, lod: 1 } ) );
		// fairing between engine and fuselage
		kit.box( [ 0.4, 2.5, 4.55 ], [ 0.7, 3.0, 6.85 ], { bevel: 0.05, cell: 0.4, lod: 2 } );
		// air data probe on its outrigger over the cowling
		kit.tube( [ [ 0.86, 3.2, 4.85 ], [ 0.98, 3.46, 4.78 ], [ 0.98, 3.48, 4.52 ] ], t => 0.022 - 0.01 * t, { round: 0.06, seg: 8, mat: 'dark', lod: 1 } );

	} );

}

function deck( kit ) {

	kit.tubular( ROOF.slice( 4 ).map( r => ( { z: r.s, pts: [ [ r.xt, r.top ], [ r.x, r.sill ], [ - r.x, r.sill ], [ - r.xt, r.top ] ] } ) ), { round: i => i % 3 === 0 ? 0.14 : 0.0, step: 0.3, arcs: [ 4, 2, 1, 0 ], matOf: ( b, f ) => f === 1 ? null : undefined } );
	for ( const s of [ 4.35, 5.45, 6.1 ] ) kit.at( [ 0, s < 4.4 ? 3.279 : 3.245, s ], () => { for ( const x of [ - 0.2, 0.2 ] ) kit.at( [ x, 0, 0 ], () => door( kit, 0.34, s < 4.4 ? 0.3 : 0.5, { bolts: 0.1 } ) ); } );
	// grille of the oil cooler, infrared jammer behind the mast, antennas
	kit.stand( [ 0, 3.12, 6.95 ], [ 0, 0.96, 0.28 ], () => kit.grille( 0.5, 0.44, 9, { h: 0.03, mat: 'dark' } ) );
	kit.at( [ 0, 3.22, 6.36 ], () => { kit.lathe( [ [ 0, 0.12 ], [ 0.08, 0.1 ], [ 0.1, 0.17 ], [ 0.34, 0.15 ], [ 0.38, 0.09 ], [ 0.38, 0 ] ], { axis: 'y', mat: 'dark', seg: 20, lod: 2 } ); for ( let i = 0; i < 14; i ++ ) { const a = i / 14 * TAU; kit.at( [ Math.cos( a ) * 0.165, 0.22, Math.sin( a ) * 0.165 ], { yaw: - a }, () => kit.box( [ - 0.012, - 0.09, - 0.022 ], [ 0.006, 0.09, 0.022 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } ) ); } } );
	kit.at( [ 0, 3.0, 7.7 ], () => kit.lathe( [ [ - 0.15, 0.06 ], [ - 0.03, 0.055 ], [ 0.0, 0.03 ], [ 0.005, 0 ] ], { axis: 'y', mat: 'lamp', seg: 14, lod: 1 } ) );
	kit.both( () => { rivets( kit, [ ROOF[ 5 ].xt - 0.1, 3.281, 4.35 ], [ ROOF[ 6 ].xt - 0.1, 3.224, 6.3 ], 24, UP ); for ( const s of [ 3.9, 6.9 ] ) kit.at( [ 0.44, s < 4 ? 2.95 : 2.86, s ], () => kit.handle( [ 0, 0, - 0.08 ], [ 0, 0, 0.08 ], [ 0.045, 0.02, 0 ], 0.009, { mat: 'dark' } ) ); } );
	// mast: fairing, swash plate that stands still, tube through the hub that carries the radar
	kit.at( [ 0, 0, S0 ], () => {

		kit.lathe( [ [ 3.2, 0.48 ], [ 3.31, 0.44 ], [ 3.36, 0.3 ], [ 3.4, 0.27 ], [ 3.4, 0.16 ], [ 3.55, 0.15 ] ], { axis: 'y', lod: 3 } ); kit.lathe( [ [ 3.4, 0.18 ], [ 3.4, 0.38 ], [ 3.415, 0.4 ], [ 3.45, 0.4 ], [ 3.465, 0.38 ], [ 3.465, 0.18 ] ], { axis: 'y', mat: 'alu', lod: 2 } );
		for ( let i = 0; i < 3; i ++ ) { const a = i / 3 * TAU + 0.5; kit.rod( [ Math.cos( a ) * 0.36, 3.24, Math.sin( a ) * 0.36 ], [ Math.cos( a ) * 0.32, 3.42, Math.sin( a ) * 0.32 ], 0.028, { mat: 'steel', lod: 1 } ); }
		kit.piece( 'radar', () => kit.with( { flex: GIVE.radar }, () => {

		kit.lathe( [ [ 3.74, 0.1 ], [ 4.02, 0.1 ], [ 4.04, 0.17 ], [ 4.08, 0.17 ], [ 4.12, 0.27 ], [ 4.23, 0.3 ] ], { axis: 'y', mat: 'worn', lod: 3 } ); kit.boltRing( [ 0, 4.08, 0 ], UP, 0.145, 12, 0.009 );
		// radome like a cheese, round above and below: a joint with screws under its widest line, sockets for the lifting eyes
		kit.lathe( [ [ 4.215, 0.0 ], [ 4.218, 0.3 ], [ 4.224, 0.47 ], [ 4.238, 0.59 ], [ 4.264, 0.662 ], [ 4.303, 0.693 ], [ 4.35, 0.694 ], [ 4.42, 0.677 ], [ 4.5, 0.656 ], [ 4.548, 0.632 ], [ 4.585, 0.58 ], [ 4.61, 0.49 ], [ 4.626, 0.36 ], [ 4.634, 0.18 ], [ 4.637, 0 ] ], { axis: 'y', crease: 70, mat: 'radome', lod: 3 } );
		kit.lathe( [ [ 4.303, 0.6945 ], [ 4.308, 0.6955 ] ], { axis: 'y', mat: 'seam', lod: 0, cell: 0 } ); kit.lathe( [ [ 4.5, 0.6575 ], [ 4.505, 0.6555 ] ], { axis: 'y', mat: 'seam', lod: 0, cell: 0 } );
		for ( let i = 0; i < 24; i ++ ) { const a = i / 24 * TAU; kit.bolt( [ Math.cos( a ) * 0.68, 4.288, Math.sin( a ) * 0.68 ], [ Math.cos( a ), - 0.7, Math.sin( a ) ], 0.007, { mat: 'steel' } ); } for ( const a of [ 0.7, 2.27, 3.84, 5.41 ] ) kit.at( [ Math.cos( a ) * 0.3, 4.628, Math.sin( a ) * 0.3 ], () => kit.lathe( [ [ - 0.004, 0.026 ], [ 0.007, 0.022 ], [ 0.007, 0 ] ], { axis: 'y', mat: 'worn', seg: 10, lod: 0 } ) );
		// electronics between drum and mast, with their cables
		kit.box( [ - 0.24, 4.1, - 0.13 ], [ 0.24, 4.222, 0.13 ], { mat: 'worn', bevel: 0.015, cell: 0, lod: 2 } ); kit.box( [ - 0.12, 4.08, - 0.27 ], [ 0.12, 4.22, 0.27 ], { mat: 'worn', bevel: 0.015, cell: 0, lod: 1 } );
		for ( const a of [ 0.6, 2.4, 4.2, 5.3 ] ) kit.tube( [ [ Math.cos( a ) * 0.09, 3.86, Math.sin( a ) * 0.09 ], [ Math.cos( a ) * 0.2, 3.96, Math.sin( a ) * 0.2 ], [ Math.cos( a + 0.3 ) * 0.22, 4.12, Math.sin( a + 0.3 ) * 0.22 ] ], 0.013, { mat: 'black', round: 0.06, seg: 6, lod: 0 } );

		} ) );

	} );

}

/** Rivets and a seam round one frame of the boom, right side. */
function joint( kit, s ) { const t = ( s - 8.5 ) / 5.6, w = 0.38 - 0.21 * t, y0 = 1.5 + 0.24 * t + 0.45 * w, y1 = 2.4 - 0.2 * t - 0.4 * w; rivets( kit, [ w, y0, s ], [ w, y1, s ], 9, OUT ); kit.tube( [ [ w + 0.001, y0, s + 0.02 ], [ w + 0.001, y1, s + 0.02 ] ], 0.003, { seg: 4, mat: 'seam', lod: 0 } ); }

/** Everything behind the break: it is one piece, with tailplane and tail rotor sitting on it as pieces of their own. */
function tail( kit ) {

	kit.tubular( [ SEAM, TAIL ], { round: i => i % 4 === 0 || i % 4 === 3 ? 0.06 : 0.12, step: 0.32 } ); kit.polys( [ { v: TAIL.pts.map( p => [ ...p, 14.1 ] ).reverse() } ], { bevel: 0, lod: 2 } );
	kit.both( () => { for ( const s of [ 9.6, 10.5, 11.4, 12.3, 13.2 ] ) joint( kit, s ); kit.stand( [ 0.3, 1.88, 9.9 ], OUT, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.012, 0.045 ], [ 0.012, 0 ] ], { axis: 'y', seg: 14, mat: 'dark', lod: 1 } ); }, UP ); } );
	kit.prism( 'x', [ [ 9.1, 1.56 ], [ 9.42, 1.57 ], [ 9.36, 1.3 ], [ 9.24, 1.3 ] ], - 0.014, 0.014, { bevel: 0.005, lod: 2 } );
	// countermeasure dispensers on the left of the boom: a grid of square cells
	kit.stand( [ - 0.325, 2.0, 9.75 ], [ - 1, 0, 0 ], () => { kit.box( [ - 0.16, - 0.05, - 0.13 ], [ 0.16, 0.06, 0.13 ], { mat: 'dark', bevel: 0.008, cell: 0 } ); for ( let i = 0; i < 6; i ++ ) for ( let k = 0; k < 5; k ++ ) kit.block( [ - 0.125 + i * 0.05, 0.061, - 0.1 + k * 0.05 ], [ 0.038, 0.004, 0.038 ], { mat: 'missile', bevel: 0, cell: 0, lod: 0 } ); }, UP );
	// tail wheel
	kit.tube( [ [ 0, 1.72, 13.1 ], [ 0, 1.0, 13.5 ], [ 0, 0.62, 13.86 ] ], t => 0.1 - 0.03 * t, { round: 0.15, seg: 12, lod: 3 } ); kit.rod( [ 0, 1.75, 13.75 ], [ 0, 1.2, 13.78 ], 0.075, { lod: 2 } ); kit.rod( [ 0, 1.2, 13.78 ], [ 0, 0.72, 13.82 ], 0.045, { mat: 'steel', lod: 1 } ); kit.tube( [ [ 0.09, 1.62, 13.2 ], [ 0.07, 1.05, 13.52 ], [ 0.06, 0.64, 13.84 ] ], 0.01, { mat: 'black', seg: 5, lod: 0 } );
	kit.box( [ - 0.09, 0.5, 13.8 ], [ 0.09, 0.62, 13.96 ], { bevel: 0.02, lod: 3 } ); for ( const x of [ - 0.085, 0.085 ] ) kit.tube( [ [ x, 0.56, 13.88 ], [ x, 0.2, 13.95 ] ], 0.022, { seg: 8, lod: 3 } ); kit.at( [ 0, 0.2, 13.95 ], () => kit.tyre( 0.2, 0.12, { rim: 'worn', grooves: 1 } ) );
	// cover of the drive shaft along the boom, then up the fin
	kit.tube( [ [ 0, 2.362, CUT ], [ 0, 2.21, 12.7 ], [ 0, 2.36, 13.2 ] ], t => t > 0.99 ? 0.09 : 0.105, { round: 0.3, seg: 14, lod: 2 } );
	for ( let i = 0; i < 6; i ++ ) { const s = 9 + i * 0.68, y = 2.36 - ( s - 8.7 ) * 0.04 + 0.102; kit.block( [ 0, y, s ], [ 0.13, 0.012, 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 0 } ); }
	const foil = { up: [ 1, 0, 0 ], camber: 0, lens: true }; kit.wing( { at: [ 0, 2.12, 12.6 ], chord: 1.5, thick: 0.15 }, { at: [ 0, 3.7, 14.12 ], chord: 0.88, thick: 0.15 }, foil );
	kit.both( () => { for ( const t of [ 0.22, 0.45, 0.68, 0.9 ] ) { const y = 2.12 + 1.58 * t, s = 12.6 + 1.52 * t, c = 1.5 - 0.62 * t; rivets( kit, [ c * 0.069, y, s + c * 0.34 ], [ c * 0.036, y, s + c * 0.8 ], 9, OUT ); } kit.tube( [ [ 0.075, 2.3, 13.55 ], [ 0.045, 3.6, 14.65 ] ], 0.004, { seg: 4, mat: 'seam', lod: 0 } ); } );
	// serial, black on olive; it differs from machine to machine
	for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.107, 2.62, 13.68 ], [ s, 0.02, 0 ], () => kit.number( 3, 0.16, { mat: 'black' } ), UP );
	// lettering on the boom, sensors of the missile warner and formation lights
	for ( const s of [ - 1, 1 ] ) { kit.stand( [ s * 0.278, 2.0, 11.12 ], [ s, 0, 0.0375 ], () => kit.digits( 'UNITED STATES ARMY', 0.15, { mat: 'letter', lod: 0 } ), UP ); kit.stand( [ s * 0.24, 2.12, 12.55 ], [ s, 0.3, 0.04 ], () => kit.lathe( [ [ - 0.02, 0.085 ], [ 0.03, 0.08 ], [ 0.05, 0.05 ], [ 0.052, 0 ] ], { axis: 'y', mat: 'worn', seg: 16, lod: 1 } ), UP ); }
	// gearboxes of the tail rotor, light and whip antenna on the tip
	kit.at( [ 0, 2.16, 13.0 ], () => kit.lathe( [ [ - 0.45, 0.02 ], [ - 0.28, 0.13 ], [ 0.05, 0.17 ], [ 0.34, 0.12 ], [ 0.5, 0.02 ] ], { crease: 60, lod: 2 } ) );
	kit.at( [ 0, 2.9, 13.885 ], () => { kit.lathe( [ [ - 0.42, 0.02 ], [ - 0.25, 0.14 ], [ 0.1, 0.17 ], [ 0.4, 0.11 ], [ 0.6, 0.02 ] ], { crease: 60, lod: 2 } ); kit.lathe( [ [ - 0.32, 0.075 ], [ - 0.12, 0.1 ], [ - 0.02, 0.15 ] ], { axis: 'x', mat: 'worn', lod: 3 } ); kit.lathe( [ [ 0.12, 0.12 ], [ 0.2, 0.09 ], [ 0.22, 0 ] ], { axis: 'x', mat: 'worn', lod: 1 } ); } );
	kit.at( [ 0, 3.71, 14.5 ], () => { kit.lathe( [ [ 0, 0.04 ], [ 0.04, 0.034 ], [ 0.05, 0 ] ], { axis: 'y', mat: 'lamp', seg: 12, lod: 1 } ); } ); kit.tube( [ [ 0, 3.68, 14.75 ], [ 0, 3.95, 15.1 ] ], t => 0.012 * ( 1.3 - t ), { seg: 5, mat: 'black', lod: 1 } );
	// tail plane, low and right at the end
	kit.both( s => kit.piece( s > 0 ? 'stab_r' : 'stab_l', () => kit.with( { flex: GIVE.stab }, () => { kit.wing( { at: [ 0.08, 1.72, 13.72 ], chord: 1.1, thick: 0.13 }, { at: [ 1.72, 1.72, 13.85 ], chord: 0.97, thick: 0.13 }, { camber: 0, lens: true } ); rivets( kit, [ 0.3, 1.785, 14.2 ], [ 1.6, 1.778, 14.24 ], 16, UP ); kit.tube( [ [ 0.2, 1.74, 14.6 ], [ 1.7, 1.738, 14.62 ] ], 0.004, { seg: 4, mat: 'seam', lod: 0 } ); } ) ) );
	kit.box( [ - 0.15, 1.6, 13.6 ], [ 0.15, 1.86, 14.25 ], { bevel: 0.04, lod: 2 } );

}

function undercarriage( kit ) {

	kit.both( () => {

		// trailing arm from the corner of the belly, shock strut up into the fuselage
		kit.rod( [ 0.3, 1.1, 2.72 ], [ 0.62, 1.1, 2.72 ], 0.085, { lod: 2 } ); kit.tube( [ [ 0.6, 1.1, 2.72 ], [ 0.72, 0.86, 2.95 ], [ 0.83, 0.38, 3.4 ] ], t => 0.08 - 0.02 * t, { round: 0.2, seg: 12, lod: 3 } );
		kit.rod( [ 0.56, 1.52, 3.62 ], [ 0.72, 0.92, 3.5 ], 0.058, { lod: 2 } ); kit.rod( [ 0.72, 0.92, 3.5 ], [ 0.82, 0.46, 3.42 ], 0.036, { mat: 'steel', lod: 2 } ); kit.rod( [ 0.74, 0.33, 3.45 ], [ 0.95, 0.33, 3.45 ], 0.05, { mat: 'steel', lod: 1 } );
		kit.tube( [ [ 0.6, 1.02, 2.8 ], [ 0.75, 0.75, 3.12 ], [ 0.86, 0.42, 3.36 ] ], 0.011, { mat: 'black', round: 0.1, seg: 5, lod: 0 } );
		kit.at( [ 1.015, 0.33, 3.45 ], () => kit.tyre( 0.33, 0.235, { rim: 'worn' } ) ); kit.at( [ 0.86, 0.33, 3.45 ], () => kit.lathe( [ [ 0.04, 0.16 ], [ - 0.03, 0.15 ], [ - 0.03, 0.04 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );

	} );

}

/** Rocket pod with 19 tubes, middle at the origin, front towards -z. */
function pod( kit ) {

	const r = 0.2, L = 0.83; kit.lathe( [ [ L, 0 ], [ L, r * 0.86 ], [ L - 0.03, r ], [ - L + 0.03, r ], [ - L, r * 0.97 ], [ - L, 0 ] ], { lod: 3, crease: 40, mat: 'worn' } ); for ( const z of [ - 0.55, - 0.18, 0.18, 0.55 ] ) kit.lathe( [ [ z + 0.02, r ], [ z + 0.015, r + 0.006 ], [ z - 0.015, r + 0.006 ], [ z - 0.02, r ] ], { lod: 1 } );
	const holes = [ [ 0, 0 ] ]; for ( let i = 0; i < 6; i ++ ) holes.push( [ Math.cos( i / 6 * TAU ) * 0.079, Math.sin( i / 6 * TAU ) * 0.079 ] ); for ( let i = 0; i < 12; i ++ ) holes.push( [ Math.cos( ( i + 0.5 ) / 12 * TAU ) * 0.153, Math.sin( ( i + 0.5 ) / 12 * TAU ) * 0.153 ] );
	for ( const [ x, y ] of holes ) kit.at( [ x, y, 0 ], () => kit.stamp( 'rocket tube', () => { kit.lathe( [ [ - L + 0.004, 0.036 ], [ - L - 0.02, 0.034 ], [ - L - 0.02, 0.029 ], [ - L - 0.004, 0.029 ] ], { mat: 'alu', seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ - L - 0.004, 0.03 ], [ - L - 0.004, 0 ] ], { mat: 'inside', face: - 1, seg: 12, lod: 1, cell: 0 } ); } ) );

}
/** Missile, 1.76 m long, middle at the origin, nose towards -z. */
function missile( kit ) {

	const r = 0.089; kit.lathe( [ [ 0.88, 0 ], [ 0.88, r * 0.8 ], [ 0.86, r ], [ - 0.62, r ], [ - 0.74, r * 0.93 ], [ - 0.8, r * 0.78 ] ], { mat: 'missile', lod: 3, cell: 0, crease: 40 } ); kit.lathe( [ [ - 0.8, r * 0.78 ], [ - 0.86, r * 0.5 ], [ - 0.88, 0 ] ], { mat: 'glass', lod: 2, cell: 0, crease: 60 } );
	for ( const [ z, m ] of [ [ - 0.5, 'yellow' ], [ 0.18, 'brown' ] ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: m, lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.6, r ], [ 0.86, r ], [ 0.86, r + 0.075 ], [ 0.78, r + 0.075 ] ], - 0.004, 0.004, { mat: 'missile', bevel: 0.001, cell: 0, lod: 1 } ); kit.prism( 'x', [ [ - 0.36, r ], [ - 0.24, r ], [ - 0.24, r + 0.04 ], [ - 0.3, r + 0.04 ] ], - 0.003, 0.003, { mat: 'missile', bevel: 0.001, cell: 0, lod: 0 } ); } );

}

/** The pylons and what hangs on them, right side. Outer: rack with four rails; inner: rocket pod; either can carry the other, see loadouts.js. A pod and a rack hang in the same place at every station. */
function station( kit, slot, x ) {

	// what is taken along less often does without the coarsest level
	const far = ( usual, fn ) => usual ? fn() : kit.with( { cap: 2 }, fn ), rack = option => kit.fit( slot, option, () => far( slot === 'outer', () => kit.at( [ x, 1.44, 5.12 ], () => {

		kit.box( [ - 0.055, - 0.24, - 0.6 ], [ 0.055, 0.27, 0.62 ], { mat: 'dark', bevel: 0.015, lod: 2 } );
		for ( const a of [ - 0.18, 0.18 ] ) for ( const y of [ - 0.18, 0.18 ] ) { const s = Math.sign( a ); kit.box( [ s * 0.05, y - 0.035, - 0.7 ], [ s * 0.088, y + 0.035, 0.82 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); }
		// they leave left, right, left, right: the inner rails of the upper row, the outer ones, then the lower row
		[ [ - 0.18, 0.18 ], [ 0.18, 0.18 ], [ - 0.18, - 0.18 ], [ 0.18, - 0.18 ] ].forEach( ( [ a, y ], i ) => kit.store( 'hellfire', i * 2 + ( kit.flipped ? 0 : 1 ), () => kit.at( [ a, y, 0.08 ], () => kit.stamp( 'missile ' + slot, () => missile( kit ) ) ) ) );

	} ) ) ), pods = option => kit.fit( slot, option, () => far( slot === 'inner', () => kit.at( [ x, 1.45, 5.2 ], () => pod( kit ) ) ) );
	if ( slot === 'outer' ) { rack( [ 'hellfire_k', 'hellfire_l' ] ); pods( [ 'hydra', 'apkws' ] ); } else { pods( [ 'hydra', 'apkws' ] ); rack( [ 'hellfire_k', 'hellfire_l' ] ); }

}

function wings( kit ) {

	kit.both( side => { const k = side > 0 ? 'r' : 'l'; kit.piece( 'wing_' + k, () => kit.with( { flex: GIVE.wing }, () => {

		kit.wing( { at: [ 0.5, 2.0, 4.5 ], chord: 1.35, thick: 0.17 }, { at: [ 2.615, 1.96, 4.72 ], chord: 1.0, thick: 0.17 }, { camber: 0, lens: true, mat: 'paint' } );
		for ( const x of [ 0.95, 1.7, 2.1 ] ) { const t = ( x - 0.5 ) / 2.115, c = 1.35 - 0.35 * t, y = 2.0 - 0.04 * t, s = 4.5 + 0.22 * t; rivets( kit, [ x, y + c * 0.082, s + c * 0.35 ], [ x, y + c * 0.045, s + c * 0.78 ], 9, UP ); }
		// rounded tip with its lights
		kit.at( [ 2.63, 1.96, 0 ], () => { kit.lathe( [ [ 5.95, 0.012 ], [ 5.75, 0.07 ], [ 5.2, 0.1 ], [ 4.85, 0.085 ], [ 4.7, 0.045 ], [ 4.66, 0 ] ], { crease: 60, lod: 2 } ); kit.at( [ 0.075, 0, 4.86 ], () => kit.lathe( [ [ 0.05, 0.05 ], [ - 0.02, 0.045 ], [ - 0.06, 0 ] ], { mat: 'lamp', seg: 12, lod: 1 } ) ); } );
		// pylons
		for ( const [ slot, x, y0 ] of [ [ 'inner', 1.5, 1.65 ], [ 'outer', 2.3, 1.74 ] ] ) kit.piece( \`\${ slot }_\${ k }\`, () => kit.with( { flex: GIVE.pylon }, () => { kit.prism( 'y', [ [ x, 4.62 ], [ x + 0.075, 4.85 ], [ x + 0.075, 5.62 ], [ x, 5.9 ], [ x - 0.075, 5.62 ], [ x - 0.075, 4.85 ] ], y0, 1.96, { bevel: 0.01, smooth: 40, lod: 2 } ); for ( const s of [ 4.98, 5.45 ] ) kit.block( [ x, y0 - 0.02, s ], [ 0.05, 0.07, 0.09 ], { mat: 'dark', lod: 1 } ); station( kit, slot, x ); } ) );

	} ) ); } );

}

/** What shows when something is gone: on the vehicle, and on the piece the end that belongs to it. */
function stumps( kit ) {

	const down = [ 0, - 1, 0 ], boom = { long: 0.42, width: 0.13, deep: 0.8, ribs: [ 0.06, 0.45 ], stringers: 10, cables: 6 };
	const shaft = ( z, d ) => { kit.rod( [ 0, 2.362, z - d * 0.3 ], [ 0.02, 2.35, z + d * 0.16 ], 0.03, { mat: 'alu', seg: 10, lod: 1 } ); kit.with( { ao: 0.3 }, () => kit.at( [ 0, 2.362, z - d * 0.2 ], () => kit.lathe( [ [ 0, 0.1 ], [ 0, 0 ] ], { mat: 'inside', face: d, lod: 2 } ) ) ); };
	kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, 1 ], { ...boom, down, seed: 3 } ); shaft( CUT, 1 ); } );
	kit.piece( 'tail', () => kit.stump( 'tail', () => { kit.torn( RIM, [ 0, 0, - 1 ], { ...boom, long: 0.3, down, seed: 8 } ); shaft( CUT, - 1 ); } ) );
	kit.both( s => { const k = s > 0 ? 'r' : 'l', o = { long: 0.2, width: 0.1, deep: 0.35, ribs: [ 0.05 ], stringers: 5, cables: 3, down, lod: 1 }; kit.stump( 'wing_' + k, () => kit.torn( rib( 0.95 ), [ 1, 0, 0 ], { ...o, seed: 5 + s } ) ); } );
	// sockets of the sights and of the gun, cables hanging out
	const socket = ( id, c, r, out, seed ) => kit.stump( id, () => kit.torn( out[ 2 ] ? circle( c, r ) : circle( [ 0, 0, 0 ], r ).map( p => [ c[ 0 ] + p[ 0 ], c[ 1 ], c[ 2 ] + p[ 1 ] ] ), out, { long: 0.14, width: 0.08, deep: 0.16, ribs: [ 0.03 ], stringers: 3, cables: 5, down, seed, lod: 1 } ) );
	socket( 'tads', [ 0, 1.52, 0.4 ], 0.17, [ 0, 0, - 1 ], 11 ); socket( 'gun', [ 0, 0.965, 3.55 ], 0.2, down, 12 ); socket( 'radar', [ 0, 3.76, S0 ], 0.09, UP, 14 );

}

function rotors( kit ) {

	const hub = H( 0, 3.66, S0 );
	// turning part of the hub: plates that hold the straps, scissors, pitch links
	kit.bone( 'hub', { kind: 'spin', axis: UP, channel: 'rotorAngle', at: hub } );
	kit.on( 'hub', () => kit.at( hub, () => kit.with( { spins: true, ao: 0.85, mat: 'dark' }, () => {

		kit.lathe( [ [ - 0.2, 0.14 ], [ - 0.17, 0.3 ], [ - 0.13, 0.33 ], [ - 0.12, 0.2 ], [ - 0.07, 0.2 ], [ - 0.06, 0.36 ], [ - 0.035, 0.37 ], [ - 0.03, 0.18 ], [ 0.03, 0.18 ], [ 0.035, 0.37 ], [ 0.06, 0.36 ], [ 0.07, 0.17 ], [ 0.1, 0.15 ], [ 0.1, 0.11 ] ], { axis: 'y', lod: 3 } ); kit.boltRing( [ 0, 0.06, 0 ], UP, 0.27, 16, 0.013 );
		for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / 4 * TAU }, () => { kit.rod( [ - 0.27, - 0.2, - 0.26 ], [ - 0.25, - 0.02, - 0.5 ], 0.022, { mat: 'steel', lod: 1 } ); for ( const y of [ - 0.2, - 0.02 ] ) kit.lathe( [ [ - 0.03, 0.03 ], [ - 0.02, 0.036 ], [ 0.02, 0.036 ], [ 0.03, 0.03 ] ].map( ( [ z, r ] ) => [ z + ( y < - 0.1 ? - 0.26 : - 0.5 ), r ] ), { mat: 'dark', lod: 0 } ); } );
		// scissors between swash plate and hub, dome of the slip ring
		for ( const s of [ - 1, 1 ] ) { kit.tube( [ [ s * 0.34, - 0.21, 0.1 * s ], [ s * 0.44, - 0.12, 0.05 * s ], [ s * 0.3, - 0.03, 0 ] ], 0.026, { mat: 'alu', seg: 6, lod: 1 } ); }

	} ) ) );
	// forged housing that carries the blade, with its horn, a damper on either side and the two pins of the blade root
	const grip = r => {

		const ring = ( z, w, h ) => ringAt( z, 0, 0, w, h, 0.7 ); kit.tubular( [ ring( - r - 0.12, 0.15, 0.035 ), ring( - r, 0.165, 0.062 ), ring( - 0.74, 0.12, 0.085 ), ring( - 0.4, 0.15, 0.1 ), ring( - 0.3, 0.12, 0.085 ) ], { round: 0.05, step: 0.3, arcs: [ 3, 1, 0, 0 ], mat: 'hubgrey', lod: 3 } );
		kit.polys( [ { v: ring( - r - 0.12, 0.15, 0.035 ).pts.map( p => [ ...p, - r - 0.12 ] ) } ], { mat: 'hubgrey', bevel: 0, cell: 0, lod: 1 } ); kit.box( [ - 0.09, - 0.03, - 0.34 ], [ 0.09, 0.03, - 0.16 ], { mat: 'steel', bevel: 0.01, cell: 0, lod: 1 } );
		kit.box( [ - 0.3, - 0.05, - 0.57 ], [ - 0.1, 0.02, - 0.44 ], { mat: 'hubgrey', bevel: 0.02, cell: 0, lod: 1 } );
		for ( const s of [ - 1, 1 ] ) { kit.tube( [ [ s * 0.17, 0.02, - 0.24 ], [ s * 0.215, 0.02, - 0.5 ] ], 0.048, { mat: 'dark', seg: 10, lod: 1 } ); kit.rod( [ s * 0.215, 0.02, - 0.5 ], [ s * 0.17, 0.02, - r + 0.05 ], 0.02, { mat: 'steel', lod: 1 } ); kit.at( [ s * 0.075, 0, - r + 0.02 ], () => kit.lathe( [ [ - 0.085, 0 ], [ - 0.085, 0.034 ], [ 0.066, 0.034 ], [ 0.074, 0.026 ], [ 0.074, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ) ); }

	};
	kit.blades( 'blade', { at: hub, count: 4, radius: 7.315, chord: 0.533, root: 0.98, hinge: 0.3, cone: 0.045, droop: 0.34, sweep: 0.35, thick: 0.1, mat: 'blade', grip } );
	// two crossed pairs, 55 degrees apart, on the left of the fin
	const end = H( - 0.42, 2.9, 13.885 ); kit.bone( 'tail_hub', { kind: 'spin', axis: [ - 1, 0, 0 ], channel: 'tailAngle', at: end } );
	kit.on( 'tail_hub', () => kit.at( end, () => kit.with( { spins: true, ao: 0.9 }, () => { kit.lathe( [ [ - 0.12, 0 ], [ - 0.12, 0.05 ], [ - 0.08, 0.09 ], [ 0.03, 0.1 ], [ 0.1, 0.07 ] ], { axis: 'x', mat: 'dark', lod: 2 } ); } ) ) );
	kit.blades( 'tail_blade', { at: end, axis: [ - 1, 0, 0 ], dir: UP, channel: 'tailAngle', count: 4, pair: 55 * Math.PI / 180, radius: 1.4, chord: 0.254, root: 0.26, hinge: 0.05, cone: 0.015, droop: 0, thick: 0.13, mat: 'blade', gear: 4.85, grip: r => kit.box( [ - 0.045, - 0.02, - r - 0.04 ], [ 0.045, 0.02, 0 ], { mat: 'steel', bevel: 0.008, cell: 0, lod: 3 } ) } );

}

/** Target sight: two drums side by side on a yoke; the night sensor of the pilot on top of the nose. */
function sights( kit ) {

	kit.on( 'tads', () => { kit.box( [ - 0.095, - 0.25, - 0.2 ], [ 0.095, 0.27, 0.24 ], { bevel: 0.03, lod: 2 } ); kit.box( [ - 0.3, 0.2, - 0.02 ], [ 0.3, 0.29, 0.26 ], { bevel: 0.03, lod: 1 } ); kit.rod( [ 0, 0, 0 ], [ 0, 0, 0.3 ], 0.2, { mat: 'dark', lod: 2 } ); } );
	kit.on( 'tads_gun', () => kit.with( { flex: GIVE.tads }, () => {

		// round at the back, flat in front where the windows are
		const drum = []; for ( let i = 0; i <= 14; i ++ ) { const a = - 0.76 * Math.PI + i / 14 * 1.52 * Math.PI; drum.push( [ Math.cos( a ) * 0.275, Math.sin( a ) * 0.275 ] ); }
		for ( const s of [ - 1, 1 ] ) { kit.prism( 'x', drum, s * 0.1, s * 0.41, { bevel: 0.018, smooth: 32, cell: 0, lod: 3 } ); kit.at( [ s * 0.41, 0, 0.02 ], () => { kit.lathe( [ [ 0, 0.15 ], [ s * 0.012, 0.14 ], [ s * 0.012, 0 ] ], { axis: 'x', face: s, mat: 'worn', lod: 1 } ); for ( let i = 0; i < 6; i ++ ) kit.bolt( [ s * 0.012, Math.cos( i / 6 * TAU ) * 0.12, Math.sin( i / 6 * TAU ) * 0.12 ], [ s, 0, 0 ], 0.007 ); } ); }
		const F = - 0.2; // right: one big window for the thermal sight. Left: day television above, direct optics and laser below
		kit.at( [ 0.255, 0.01, F ], () => { kit.lathe( [ [ 0.004, 0.142 ], [ - 0.022, 0.14 ], [ - 0.022, 0.122 ], [ - 0.004, 0.12 ] ], { mat: 'dark', lod: 1 } ); kit.lathe( [ [ - 0.006, 0.122 ], [ - 0.01, 0 ] ], { mat: 'night', face: - 1, lod: 2 } ); } );
		kit.box( [ - 0.4, - 0.17, F - 0.022 ], [ - 0.11, 0.185, F + 0.01 ], { mat: 'dark', bevel: 0.008, cell: 0, lod: 1 } ); kit.box( [ - 0.385, 0.02, F - 0.027 ], [ - 0.125, 0.17, F - 0.018 ], { mat: 'day', bevel: 0.004, cell: 0, lod: 2 } ); kit.box( [ - 0.385, - 0.155, F - 0.027 ], [ - 0.125, 0.0, F - 0.018 ], { mat: 'laser', bevel: 0.004, cell: 0, lod: 2 } );

	} ) );
	kit.on( 'pnvs', () => { kit.lathe( [ [ - 0.02, 0.17 ], [ 0.02, 0.17 ], [ 0.03, 0.15 ], [ 0.05, 0.145 ] ], { axis: 'y', lod: 2 } ); } );
	kit.on( 'pnvs_gun', () => { kit.lathe( [ [ - 0.15, 0.03 ], [ - 0.12, 0.125 ], [ 0.12, 0.125 ], [ 0.15, 0.03 ] ], { axis: 'x', crease: 50, lod: 3 } ); kit.lathe( [ [ 0.1, 0.1 ], [ - 0.1, 0.105 ], [ - 0.17, 0.1 ], [ - 0.17, 0.082 ], [ - 0.15, 0.08 ] ], { lod: 2 } ); kit.lathe( [ [ - 0.152, 0.082 ], [ - 0.158, 0 ] ], { mat: 'night', face: - 1, lod: 2 } ); } );

}

/** Cannon under the belly: ring, fork, receiver with its chain box, barrel, and the belt chute that comes down from the magazine. */
function gun( kit ) {

	kit.on( 'gun', () => {

		kit.lathe( [ [ 0.03, 0.25 ], [ - 0.02, 0.27 ], [ - 0.1, 0.26 ], [ - 0.13, 0.2 ], [ - 0.13, 0 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.boltRing( [ 0, - 0.13, 0 ], [ 0, - 1, 0 ], 0.17, 10, 0.01 );
		for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.16, - 0.08 ], [ 0.12, - 0.08 ], [ 0.03, - 0.28 ], [ - 0.12, - 0.28 ] ], s * 0.13, s * 0.17, { mat: 'dark', bevel: 0.008, cell: 0, lod: 1 } );
		const chute = []; for ( let i = 0; i <= 8; i ++ ) { const t = i / 8; chute.push( [ 0.16 + 0.12 * Math.sin( t * Math.PI ), 0.0 - 0.2 * t - 0.04 * Math.sin( t * Math.PI ), 0.42 - 0.3 * t ] ); } kit.tube( chute, 0.05, { seg: 8, mat: 'steel', lod: 1 } ); for ( const p of chute ) kit.block( p, [ 0.115, 0.018, 0.115 ], { mat: 'dark', bevel: 0.003, cell: 0, lod: 0 } );

	} );
	kit.on( 'gun_gun', () => kit.with( { mat: 'dark' }, () => {

		kit.box( [ - 0.105, - 0.12, - 0.3 ], [ 0.105, 0.1, 0.36 ], { bevel: 0.014, lod: 2 } ); kit.box( [ - 0.075, - 0.09, 0.34 ], [ 0.075, 0.07, 0.56 ], { bevel: 0.014, lod: 1 } ); kit.box( [ 0.09, - 0.06, - 0.22 ], [ 0.15, 0.06, 0.2 ], { bevel: 0.01, lod: 1 } ); kit.rod( [ - 0.17, 0, - 0.02 ], [ 0.17, 0, - 0.02 ], 0.035, { mat: 'steel', lod: 1 } );
		kit.rod( [ - 0.09, - 0.1, - 0.3 ], [ - 0.09, - 0.1, - 0.62 ], 0.018, { mat: 'steel', lod: 1 } ); kit.rod( [ 0.09, - 0.1, - 0.3 ], [ 0.09, - 0.1, - 0.62 ], 0.018, { mat: 'steel', lod: 1 } );

	} ) );
	kit.bone( 'm230_barrel', { frame: 'gun_gun', kind: 'recoil', weapon: 'm230', stroke: 0.025, rise: 0.015, home: 0.08 } );
	kit.on( 'm230_barrel', () => kit.with( { mat: 'dark', heat: { barrel: 1 } }, () => { kit.barrel( [ [ - 0.28, 0.052 ], [ - 0.58, 0.05 ], [ - 0.6, 0.034 ], [ - 1.1, 0.03 ], [ - 1.11, 0.042 ], [ - 1.25, 0.042 ] ], 0.015 ); kit.block( [ 0, - 0.05, - 0.6 ], [ 0.22, 0.05, 0.05 ], { bevel: 0.006, cell: 0, lod: 1 } ); } ) );

}
`;export{e as default};