var e=`// Strf 9040C in Swedish splinter paint: long flat front plate that runs from a wedge on the nose up to the turret, driver on the left, engine grille on the right, thick smooth plates along the whole side over
// seven big wheels, two pointed wedges on the turret with a slot for the cradle, a ribbed sleeve and a thin barrel that ends in a funnel; one wide door at the stern, hinged on its right, between boxes and a grille.
// Hull and turret bodies, wedges and boxes are the plates of the definition; the rest follows the photographs listed in docs/reference/cv90.md.
import { applyScheme, teethOf } from './plates.js';
import { TEX, sub, mad, cross, dot, len, unit, mix, add, clamp } from './kit.js';
import { ragged, wires, feet } from './scraps.js';

const UP = [ 0, 1, 0 ], RIGHT = [ 1, 0, 0 ], AHEAD = [ 0, 0, - 1 ], BACK = [ 0, 0, 1 ], DECK = 1.74, STERN = 3;
/** Front plate: height above the ground at z, normal. Face of the nose wedge: z at a height, normal. */
const SLOPE = 0.47 / 2.13, glacisY = z => 1.27 + ( z + 2.93 ) * SLOPE, GLACIS = unit( [ 0, 1, - SLOPE ] ), prowZ = y => - 3.275 + ( 1.14 - y ) * 0.7738, PROW = unit( [ 0, - 0.7738, - 1 ] );
/** Rear door: edges, thickness, hinge line. It opens a little past the square, more would hit the grille beside it. */
const DOOR = { a: - 0.4, b: 0.7, lo: 0.62, hi: 1.66, t: 0.06 }, PIN = [ 0.74, 1.14, 3.045 ], OPEN = 1.66;
const R = s => s > 0 ? 'r' : 'l';

/** Plates the model leaves on purpose: walls of the gun port, hidden behind the cradle. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^port_wall/;

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'walk', { from: 'paint', tex: TEX.GRIT, tile: 0.3, bump: 0.75, dirt: 0.6, chip: 0.7 } );
	kit.surface( 'skirt', { from: 'paint', dirt: 1.15, chip: 1.2 } );
	kit.surface( 'wheel', { from: 'paint', camo: null, color: [ 56, 69, 49 ], dirt: 0.6, chip: 1.1 } );
	kit.surface( 'digits', { from: 'white', color: [ 206, 164, 44 ], dirt: 0.35 } );                      // yellow figures of the number plates, warning label
	// the same rows as on the Bradley: black rubber of flaps, amber glass, coated windows, green of the troop room, net
	kit.surface( 'lip', { from: 'rubber', color: [ 30, 31, 34 ], dirt: 0.22 } ); kit.surface( 'amber', { from: 'red', color: [ 168, 84, 22 ] } );
	kit.surface( 'coated', { from: 'glass', color: [ 14, 18, 36 ] } ); kit.surface( 'filter', { from: 'glass', color: [ 44, 14, 24 ] } );
	kit.surface( 'room', { from: 'white', color: [ 126, 139, 114 ], nir: 0.4, dirt: 0.25, chip: 0.6, under: [ 120, 118, 108 ] } );
	hull( def, kit ); bow( def, kit ); deck( kit ); sides( def, kit ); stern( kit ); door( kit ); room( kit ); gear( def, kit ); turret( def, kit ); wedges( def, kit ); roof( kit ); gun( def, kit ); stowage( kit );
	// diesel in front on the right, its hot air leaves through the box at the right end of the stern
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0.62, 1.6, - 1.55 ], 0.5, 0.7, 0.48 ); kit.hot( 'exhaust', [ 1.23, 1.4, 3.27 ], 0.2, 0.35, 0.75 ); } );

}

// ---------------------------------------------------------------- helpers

const normal = v => { let n = [ 0, 0, 0 ]; for ( let i = 1; i + 1 < v.length; i ++ ) n = add( n, cross( sub( v[ i ], v[ 0 ] ), sub( v[ i + 1 ], v[ 0 ] ) ) ); return unit( n ); };
/** Convex polygon with every edge moved inwards by m. */
function inset( v, n, m ) { return v.map( ( p, i ) => { const a = cross( n, unit( sub( p, v[ ( i + v.length - 1 ) % v.length ] ) ) ), b = cross( n, unit( sub( v[ ( i + 1 ) % v.length ], p ) ) ); return mad( p, add( a, b ), m / ( 1 + dot( a, b ) ) ); } ); }
/** Bolts round a flat polygon, \`edge\` inside its border, one every \`gap\` metres. */
function rim( kit, v, { gap = 0.24, edge = 0.05, r = 0.013, lift = 0, mat } = {} ) { const n = normal( v ); inset( v, n, edge ).forEach( ( p, i, b ) => { const e = b[ ( i + 1 ) % b.length ], k = Math.max( 1, Math.round( len( sub( e, p ) ) / gap ) ); for ( let j = 0; j < k; j ++ ) kit.bolt( mad( mix( p, e, j / k ), n, lift ), n, r, { mat, washer: false } ); } ); }
/** Sheet laid on a flat face, corners on that face, with a rim of bolts. */
function sheet( kit, v, { t = 0.012, lod = 1, mat, ...o } = {} ) { const n = normal( v ); kit.plate( v.map( p => mad( p, n, t ) ), t + 0.004, { mat, bevel: 0.005, lod } ); rim( kit, v, { lift: t, mat, ...o } ); }
/** One flat face that looks along n, whichever way its corners were listed. */
function cap( kit, v, n, o = {} ) { kit.polys( [ { v: dot( normal( v ), n ) > 0 ? v : v.slice().reverse() } ], { bevel: 0, cell: 0, lod: 3, ...o } ); }
/** Vision block with a coated window, standing: w x h x d, looking along -z turned by yaw. */
function vision( kit, at, yaw, w = 0.18, h = 0.09, d = 0.12 ) {

	kit.at( at, { yaw }, () => {

		kit.prism( 'x', [ [ d / 2, 0 ], [ d / 2, h * 0.72 ], [ d * 0.25, h ], [ - d * 0.45, h ], [ - d * 0.4, h * 0.84 ], [ - d * 0.34, 0 ] ], - w / 2, w / 2, { bevel: 0, cell: 0, lod: 1 } );
		kit.plate( [ [ w * 0.41, h * 0.2, - d * 0.366 ], [ - w * 0.41, h * 0.2, - d * 0.366 ], [ - w * 0.41, h * 0.8, - d * 0.406 ], [ w * 0.41, h * 0.8, - d * 0.406 ] ], 0.01, { mat: 'filter', bevel: 0, lod: 1 } );

	} );

}

// ---------------------------------------------------------------- hull

function hull( def, kit ) {

	kit.on( 'hull', () => {

		kit.armour( p => ! /^(skirt|plate|prow|stowage|air|rear_bin|hatch|door)/.test( p.id ), { bevel: 0.012, cell: 0.24, lod: 3, matOf: p => /^(glacis|roof|cargo)/.test( p.id ) ? 'walk' : 'paint' } );
		kit.cavity( [ - 0.97, 0.5, - 0.72 ], [ 0.97, 1.725, 1.3 ], { open: [ 'top' ] } ); kit.cavity( [ - 0.95, 0.7, - 1.74 ], [ - 0.3, 1.52, - 1.1 ], { open: [ 'top' ] } );
		// round housings of the final drives beside the nose
		kit.both( () => kit.at( [ 0, 0.72, - 2.66 ], () => { kit.lathe( [ [ 1.07, 0.1 ], [ 1.07, 0.235 ], [ 1.04, 0.26 ], [ 0.95, 0.27 ], [ 0.94, 0 ] ], { axis: 'x', crease: 30, lod: 1 } ); } ) );

	} );

}

/** Nose wedge with number plate and tow gear, fenders with the lamps on them, everything on the front plate. */
function bow( def, kit ) {

	const G = ( x, z ) => [ x, glacisY( z ), z ], on = ( x, z, fn ) => kit.stand( G( x, z ), GLACIS, fn ), P = ( x, y ) => [ x, y, prowZ( y ) ];
	kit.bone( 'hatch_driver', { kind: 'hatch', axis: BACK, open: 1.6, at: [ - 0.96, 1.62, - 1.42 ] } );
	kit.on( 'hull', () => {

		kit.piece( 'prow', () => {

			kit.armour( p => /^prow/.test( p.id ), { bevel: 0.014, cell: 0.24, lod: 3, matOf: p => p.id === 'prow_top' ? 'walk' : 'paint' } ); cap( kit, [ [ - 0.84, 0.5, - 2.78 ], [ 0.84, 0.5, - 2.78 ], [ 1.04, 1.3, - 2.78 ], [ - 1.04, 1.3, - 2.78 ] ], BACK, { mat: 'dark', lod: 2 } );
			rim( kit, [ P( - 0.97, 1.11 ), P( - 0.86, 0.55 ), P( 0.86, 0.55 ), P( 0.97, 1.11 ) ], { gap: 0.3, r: 0.015 } );
			const T = unit( [ 0, 1, - 0.33 ] ), top = ( x, z ) => [ x, 1.14 + ( z + 3.275 ) * 0.329, z ]; for ( const x of [ - 0.75, 0.75 ] ) kit.eye( top( x, - 2.98 ), T, 0.045, 0.014, RIGHT, { seg: 6 } ); for ( const x of [ - 0.3, 0.3 ] ) kit.stand( top( x, - 3.0 ), T, () => kit.handle( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], [ 0, 0.05, 0 ], 0.01, { seg: 5 } ) );
			kit.boltRow( top( - 0.9, - 3.17 ), top( 0.9, - 3.17 ), 9, T, 0.013, { washer: false } );
			kit.stand( P( 0, 0.99 ), PROW, () => {

				kit.box( [ - 0.29, - 0.004, - 0.075 ], [ 0.29, 0.012, 0.075 ], { mat: 'black', bevel: 0.004, open: [ 'bottom' ], lod: 2 } );
				kit.at( [ 0, 0.012, 0 ], () => kit.variant( 4, i => kit.digits( [ '204117', '204126', '204131', '204140' ][ i ], 0.105, { mat: 'digits', lod: 1 } ), null, 'plate' ) );

			}, UP );
			for ( const x of [ - 0.62, 0.62 ] ) kit.shackle( P( x, 0.76 ), PROW, 1.05, UP );
			kit.stand( P( 0, 0.68 ), PROW, () => { kit.box( [ - 0.16, - 0.004, - 0.07 ], [ 0.16, 0.03, 0.07 ], { bevel: 0.008, lod: 1 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.bolt( [ x, 0.03, 0 ], UP, 0.018 ); }, UP );

		} );
		kit.stump( 'prow', () => { feet( kit, [ [ - 0.8, 1.2, - 2.945 ], [ 0, 1.2, - 2.945 ], [ 0.8, 1.2, - 2.945 ], [ - 0.7, 0.8, - 2.96 ], [ 0, 0.8, - 2.96 ], [ 0.7, 0.8, - 2.96 ] ], AHEAD, { w: 0.09, h: 0.06, lod: 2 } ); } );
		kit.both( s => {

			// fender: sheet over the drive wheel with a thick rubber lip; on it the box of the lamps, slanted like the front plate
			const id = 'fender_' + R( s ); kit.piece( id, () => kit.with( { flex: p => clamp( ( - 2.96 - p[ 2 ] ) / 0.3, 0, 1 ) * ( 0.5 + 0.5 * clamp( ( p[ 0 ] - 1.05 ) / 0.55, 0, 1 ) ) }, () => {

				kit.box( [ 1.03, 1.085, - 3.12 ], [ 1.63, 1.108, - 2.945 ], { bevel: 0.005, cell: 0.17, lod: 3 } );
				kit.with( { mat: 'lip', burns: true }, () => kit.prism( 'x', [ [ - 3.09, 1.11 ], [ - 3.17, 1.1 ], [ - 3.235, 1.065 ], [ - 3.265, 1.0 ], [ - 3.27, 0.94 ], [ - 3.235, 0.94 ], [ - 3.21, 1.02 ], [ - 3.17, 1.06 ], [ - 3.09, 1.08 ] ], 1.03, 1.632, { bevel: 0.007, smooth: 50, cell: 0.2, lod: 3 } ) );
				kit.boltRow( [ 1.08, 1.112, - 3.1 ], [ 1.58, 1.112, - 3.1 ], 6, UP, 0.011, { washer: false } );
				kit.prism( 'x', [ [ - 2.94, 1.1 ], [ - 2.94, 1.265 ], [ - 3.05, 1.24 ], [ - 3.085, 1.22 ], [ - 3.085, 1.1 ] ], 1.075, 1.58, { bevel: 0.01, lod: 3 } );
				for ( const [ x, r, colour ] of [ [ 1.15, 0.045, 'lamp' ], [ 1.31, 0.058, 'lamp' ], [ 1.47, 0.038, 'amber' ] ] ) kit.at( [ x, 1.162, - 3.082 ], () => kit.lamp( r, { depth: 0.035, colour } ) );
				kit.box( [ 1.4, 1.102, - 3.1 ], [ 1.56, 1.12, - 3.08 ], { bevel: 0, lod: 0 } ); kit.box( [ 1.06, 1.236, - 3.12 ], [ 1.595, 1.25, - 3.03 ], { bevel: 0.004, lod: 1 } );
				for ( const x of [ 1.1, 1.23, 1.4, 1.56 ] ) kit.tube( [ [ x, 1.11, - 3.13 ], [ x, 1.215, - 3.135 ], [ x, 1.243, - 3.09 ] ], 0.007, { round: 0.02, seg: 5, lod: 0 } );

			} ) );
			kit.stump( id, () => { ragged( kit, [ 1.05, 1.095, - 2.955 ], [ 1.6, 1.095, - 2.955 ], AHEAD, UP, { deep: 0.06, n: 9, seed: 4, mat: 'paint', lod: 2 } ); wires( kit, [ 1.3, 1.18, - 2.945 ], [ 0.2, 0.3, - 1 ], { n: 4, long: 0.2, spread: 0.03, seed: 3 } ); } );
			// lifting eyes, tow rope along the outer edge with its eyes held in hooks
			for ( const z of [ - 2.62, - 1.0 ] ) kit.eye( G( 1.44, z ), GLACIS, 0.05, 0.015, RIGHT, { seg: 6 } );
			kit.tube( [ G( 1.19, - 2.79 ), G( 1.2, - 2.7 ), G( 1.26, - 2.5 ), G( 1.31, - 1.9 ), G( 1.3, - 1.3 ), G( 1.24, - 0.94 ), G( 1.23, - 0.87 ) ].map( p => add( p, [ 0, 0.03, 0 ] ) ), 0.0155, { round: 0.15, seg: 6, lod: 1, mat: 'dark' } );
			for ( const [ x, z, e ] of [ [ 1.19, - 2.78, - 1 ], [ 1.23, - 0.88, 1 ] ] ) on( x, z, () => kit.tube( [ [ 0, 0.03, 0 ], [ 0.04, 0.03, e * 0.04 ], [ 0.04, 0.03, e * 0.1 ], [ 0, 0.03, e * 0.13 ], [ - 0.04, 0.03, e * 0.1 ], [ - 0.04, 0.03, e * 0.04 ] ], 0.014, { closed: true, seg: 6, lod: 1, mat: 'steel' } ) );
			for ( const z of [ - 2.3, - 1.6 ] ) on( 1.31, z, () => kit.box( [ - 0.035, 0, - 0.022 ], [ 0.035, 0.05, 0.022 ], { bevel: 0, lod: 0 } ) );

		} );
		// seams of the front plate: long flat covers over gearbox and engine
		const quad = ( x0, z0, x1, z1 ) => [ G( x0, z1 ), G( x1, z1 ), G( x1, z0 ), G( x0, z0 ) ];
		kit.with( { mat: 'walk' }, () => { sheet( kit, quad( - 1.08, - 2.72, 0.98, - 2.12 ), { gap: 0.3 } ); sheet( kit, quad( - 0.1, - 2.09, 1.08, - 1.0 ), { gap: 0.28 } ); } );
		on( 0.52, - 1.52, () => kit.at( [ 0, 0.012, 0 ], () => kit.grille( 0.82, 0.62, 13, { h: 0.032, tilt: - 0.7, rim: 0.035, posts: 2, mat: 'walk' } ) ) );
		for ( const x of [ 0.2, 0.84 ] ) { on( x, - 2.0, () => kit.at( [ 0, 0.012, 0 ], () => kit.handle( [ - 0.08, 0, 0 ], [ 0.08, 0, 0 ], [ 0, 0.045, 0 ], 0.009, { seg: 5 } ) ) ); on( x, - 1.06, () => kit.hinge( [ - 0.1, 0.026, 0 ], [ 0.1, 0.026, 0 ], 0.018, 3 ) ); }
		for ( const x of [ - 0.75, 0.65 ] ) on( x, - 2.42, () => { kit.lathe( [ [ 0.008, 0.095 ], [ 0.026, 0.095 ], [ 0.034, 0.08 ], [ 0.034, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.034, 0 ], UP, 0.062, 6, 0.008, { washer: false } ); } );
		// the driver: lid that turns to the left, three vision blocks behind a low coaming in front of it
		on( - 0.62, - 1.42, () => {

			kit.at( [ 0, 0, 0 ], { yaw: - Math.PI / 2 }, () => { kit.hatch( 0.3, { h: 0.055, dome: 0.028, collar: 0.05, bone: 'hatch_driver', mat: 'walk' } ); } ); kit.boltRing( [ 0, 0.034, 0 ], UP, 0.33, 12, 0.009, { mat: 'walk', washer: false } );
			for ( const a of [ - 0.62, 0, 0.62 ] ) vision( kit, [ - Math.sin( a ) * 0.43, 0, - Math.cos( a ) * 0.43 ], a, 0.22, 0.105, 0.12 );
			kit.prism( 'y', [ [ - 0.4, - 0.36 ], [ - 0.16, - 0.54 ], [ 0.16, - 0.54 ], [ 0.4, - 0.36 ], [ 0.38, - 0.34 ], [ 0.15, - 0.52 ], [ - 0.15, - 0.52 ], [ - 0.38, - 0.34 ] ].reverse(), - 0.004, 0.03, { bevel: 0, lod: 1 } );

		} );

	} );

}

/** Roof of the hull behind the turret: two long hatches over the squad, vision blocks, vents, a rope. */
function deck( kit ) {

	kit.on( 'hull', () => {

		const y = DECK; kit.both( () => {

			for ( const [ x, z, r ] of [ [ 1.28, 0.25, 0.1 ], [ 1.3, 1.5, 0.08 ] ] ) kit.at( [ x, y, z ], () => { kit.lathe( [ [ - 0.01, r ], [ 0.02, r ], [ 0.028, r - 0.012 ], [ 0.028, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.028, 0 ], UP, r - 0.03, 6, 0.008, { washer: false } ); } );
			for ( const z of [ - 0.62, 1.2, 2.86 ] ) kit.eye( [ 1.46, y, z ], UP, 0.045, 0.013, RIGHT, { seg: 6, lod: 0 } ); vision( kit, [ 1.0, y, 1.9 ], - Math.PI / 2, 0.2, 0.09, 0.11 ); vision( kit, [ 1.0, y, 2.6 ], - Math.PI / 2, 0.2, 0.09, 0.11 );
			kit.boltRow( [ 1.52, y, - 0.7 ], [ 1.52, y, 2.92 ], 11, UP, 0.0105, { mat: 'walk', washer: false } );

		} );
		kit.boltRow( [ - 1.4, y, 2.95 ], [ 1.4, y, 2.95 ], 12, UP, 0.0105, { mat: 'walk', washer: false } );
		kit.box( [ - 0.078, y - 0.004, 1.96 ], [ 0.078, y + 0.028, 2.88 ], { bevel: 0.006, lod: 1, mat: 'walk' } );

	} );
	for ( const s of [ 1, - 1 ] ) {

		const id = 'hatch_troop_' + R( s ); kit.bone( id, { kind: 'hatch', axis: [ 0, 0, 1 ], open: - s * 1.9, at: [ s * 0.8, DECK + 0.02, 2.41 ] } ); kit.piece( id, { bones: [ id ] } );
		kit.on( id, () => kit.mirrored( s, () => {

			kit.box( [ 0.076, DECK - 0.012, 1.976 ], [ 0.784, DECK + 0.022, 2.844 ], { mat: 'walk', bevel: 0.01, lod: 3 } ); kit.with( { ao: 0.6 }, () => kit.box( [ 0.12, DECK - 0.03, 2.02 ], [ 0.74, DECK - 0.012, 2.8 ], { mat: 'room', bevel: 0.005, open: [ 'top' ], lod: 1 } ) );
			for ( const z of [ 2.14, 2.68 ] ) { kit.box( [ 0.56, DECK + 0.02, z - 0.03 ], [ 0.8, DECK + 0.036, z + 0.03 ], { bevel: 0, lod: 1 } ); kit.rod( [ 0.8, DECK + 0.022, z - 0.06 ], [ 0.8, DECK + 0.022, z + 0.06 ], 0.02, { seg: 8, lod: 1 } ); }
			kit.handle( [ 0.16, DECK + 0.02, 2.33 ], [ 0.16, DECK + 0.02, 2.5 ], [ 0, 0.05, 0 ], 0.01, { seg: 5 } ); kit.boltRow( [ 0.3, DECK + 0.022, 2.05 ], [ 0.3, DECK + 0.022, 2.77 ], 5, UP, 0.0095, { mat: 'walk', washer: false } );

		} ) );
		kit.on( 'hull', () => kit.mirrored( s, () => kit.stump( id, () => { for ( const z of [ 2.14, 2.68 ] ) kit.box( [ 0.785, DECK - 0.004, z - 0.08 ], [ 0.83, DECK + 0.03, z + 0.08 ], { mat: 'dark', bevel: 0, lod: 1 } ); } ) ) );

	}

}

/** Add-on plates along the sides, the brackets with their gaps under them, the skirt. */
function sides( def, kit ) {

	const PLATES = [ [ - 2.95, - 0.96 ], [ - 0.94, 1.12 ], [ 1.14, 3.2 ] ], top = z => z < - 0.8 ? 1.73 + ( z + 0.8 ) * SLOPE : 1.73, SKIRTS = [ [ - 2.72, - 1.32 ], [ - 1.31, 0.09 ], [ 0.1, 1.5 ], [ 1.51, 2.88 ] ];
	const hanging = p => 1.05 * clamp( ( 1.09 - p[ 1 ] ) / 0.33, 0, 1 );
	kit.on( 'hull', () => kit.both( s => {

		PLATES.forEach( ( [ a, b ], i ) => {

			const id = \`plate_\${ R( s ) }\${ i + 1 }\`, bent = p => { const u = ( p[ 2 ] - ( a + b ) / 2 ) / ( b - a ) * 2, v = ( p[ 1 ] - 1.4 ) / 0.32; return 0.12 + 0.55 * u * u * Math.abs( u ) + 0.25 * v * v; };
			const outline = [ [ a, 1.09 ], [ b, 1.09 ], [ b, top( b ) ], ...( a < - 0.8 && b > - 0.8 ? [ [ - 0.8, top( - 0.8 ) ] ] : [] ), [ a, top( a ) ] ];
			kit.piece( id, () => kit.with( { flex: bent }, () => {

				kit.prism( 'x', outline, 1.6, 1.69, { bevel: 0.012, cell: 0.24, lod: 3 } );
				// a few large bolts, a seam of the cassette, reflector, a grab handle
				for ( const z of [ a + 0.16, ( a + b ) / 2, b - 0.16 ] ) for ( const y of [ 1.16, top( z ) - 0.09 ] ) kit.bolt( [ 1.69, y, z ], RIGHT, 0.019, { washer: false } );
				kit.with( { ao: 0.5 }, () => kit.box( [ 1.685, 1.115, ( a * 2 + b ) / 3 - 0.004 ], [ 1.692, top( ( a * 2 + b ) / 3 ) - 0.03, ( a * 2 + b ) / 3 + 0.004 ], { mat: 'dark', bevel: 0, cell: 0, open: [ 'left' ], lod: 0 } ) );
				kit.box( [ 1.688, 1.2, b - 0.34 ], [ 1.697, 1.245, b - 0.24 ], { mat: 'amber', bevel: 0, open: [ 'left' ], lod: 1 } );
				if ( ! i ) { kit.handle( [ 1.69, 1.16, - 2.84 ], [ 1.69, 1.16, - 2.62 ], [ 0.05, 0, 0 ], 0.011, { seg: 6 } ); } else kit.handle( [ 1.69, 1.62, a + 0.35 ], [ 1.69, 1.62, a + 0.57 ], [ 0.045, 0, 0 ], 0.01, { seg: 5 } );

			} ) );
			kit.stump( id, () => { const q = []; for ( let z = a + 0.2; z < Math.min( b, 2.95 ); z += 0.85 ) for ( const y of [ 1.15, Math.min( 1.62, glacisY( Math.min( z, - 0.8 ) ) - 0.09 ) ] ) q.push( [ 1.585, y, z ] ); feet( kit, q, RIGHT, { w: 0.06, h: 0.05 } ); cap( kit, outline.map( ( [ z, y ] ) => [ 1.589, y, Math.min( z, 2.99 ) ] ), RIGHT ); if ( i === 1 ) ragged( kit, [ 1.61, 1.68, - 0.6 ], [ 1.61, 1.68, 0.4 ], UP, RIGHT, { deep: 0.05, n: 7, seed: 5 } ); }, 2 );          // from 2: a plate that hangs leaves the wall open too, and its shade was baked with the plate on it

		} );
		// ledge the skirts hang from: brackets with an oval gap between two of them
		kit.box( [ 1.585, 1.062, - 2.93 ], [ 1.65, 1.084, 2.97 ], { bevel: 0, cell: 0, lod: 3 } );
		SKIRTS.forEach( ( [ a, b ], i ) => {

			const id = \`skirt_\${ R( s ) }\${ i < 2 ? 1 : 2 }\`; kit.piece( id, () => kit.with( { flex: hanging, mat: 'skirt' }, () => {

				kit.prism( 'x', i ? [ [ a, 0.76 ], [ b, 0.76 ], [ b, 1.07 ], [ a, 1.07 ] ] : [ [ a + 0.3, 0.76 ], [ b, 0.76 ], [ b, 1.07 ], [ a, 1.07 ] ], 1.648, 1.665, { bevel: 0.004, cell: 0.26, lod: 3 } );
				const n = 4; for ( let k = 0; k < n; k ++ ) { const z = a + ( b - a ) * ( k + 0.5 ) / n; kit.box( [ 1.62, 1.02, z - 0.075 ], [ 1.678, 1.075, z + 0.075 ], { bevel: 0, cell: 0, lod: 1 } ); kit.rod( [ 1.67, 1.078, z - 0.09 ], [ 1.67, 1.078, z + 0.09 ], 0.013, { seg: 6, lod: 0, mat: 'steel' } ); kit.bolt( [ 1.678, 1.045, z ], RIGHT, 0.012, { washer: false } ); }
				kit.boltRow( [ 1.665, 0.81, a + ( i ? 0.1 : 0.36 ) ], [ 1.665, 0.81, b - 0.1 ], 4, RIGHT, 0.0135, { washer: false } ); if ( i ) kit.handle( [ 1.665, 0.93, ( a + b ) / 2 - 0.09 ], [ 1.665, 0.93, ( a + b ) / 2 + 0.09 ], [ 0.04, 0, 0 ], 0.009, { seg: 5 } );
				kit.box( [ 1.663, 0.765, b - 0.012 ], [ 1.672, 1.065, b + 0.002 ], { bevel: 0, lod: 1 } );

			} ) );

		} );
		for ( const n of [ 1, 2 ] ) kit.stump( \`skirt_\${ R( s ) }\${ n }\`, () => { for ( const [ a, b ] of SKIRTS.slice( n * 2 - 2, n * 2 ) ) for ( let k = 0; k < 4; k ++ ) { const z = a + ( b - a ) * ( k + 0.5 ) / 4; kit.box( [ 1.62, 1.05, z - 0.07 ], [ 1.665, 1.076, z + 0.01 ], { mat: 'dark', bevel: 0, cell: 0, lod: 0 } ); } } );

	} ) );

}

/** Stern: boxes on both sides of the door, lamps, flaps, tow eyes. */
function stern( kit ) {

	const face = ( x, y, z, fn ) => kit.stand( [ x, y, z ], BACK, fn, UP );
	kit.on( 'hull', () => {

		// frame of the door opening: the armour is a skin, its edge needs a thickness
		const { a, b, lo, hi } = DOOR; kit.with( { ao: 0.5 }, () => { for ( const [ p, q ] of [ [ [ a - 0.05, lo - 0.03, 2.93 ], [ a, hi + 0.04, 2.996 ] ], [ [ b, lo - 0.03, 2.93 ], [ b + 0.05, hi + 0.04, 2.996 ] ], [ [ a, hi, 2.93 ], [ b, hi + 0.04, 2.996 ] ], [ [ a, lo - 0.03, 2.93 ], [ b, lo, 2.996 ] ] ] ) kit.box( p, q, { bevel: 0, cell: 0, lod: 2 } ); } );
		kit.tube( [ [ a - 0.03, lo - 0.01, 3.004 ], [ a - 0.03, hi + 0.03, 3.004 ], [ b + 0.02, hi + 0.03, 3.004 ], [ b + 0.02, lo - 0.01, 3.004 ] ], 0.012, { closed: true, round: 0.06, seg: 6, mat: 'lip', lod: 1 } );
		// left: tall stowage box, lamp and reflector on it, a flap of rubber below
		kit.piece( 'stowage_box', () => kit.with( { flex: p => clamp( ( - 1.0 - p[ 0 ] ) / 0.6, 0, 1 ) * clamp( ( p[ 2 ] - 2.98 ) / 0.28, 0.4, 1 ) }, () => {

			kit.armour( p => /^stowage_box/.test( p.id ), { bevel: 0.014, cell: 0.2, lod: 3 } );
			face( - 1.3, 1.35, 3.275, () => { kit.box( [ - 0.27, - 0.004, - 0.3 ], [ 0.27, 0.014, 0.3 ], { bevel: 0.006, open: [ 'bottom' ], lod: 1 } ); for ( const z of [ - 0.16, 0.16 ] ) { kit.box( [ - 0.05, 0.012, z - 0.03 ], [ 0.05, 0.034, z + 0.03 ], { bevel: 0.004, lod: 1 } ); kit.rod( [ - 0.27, 0.02, z - 0.06 ], [ - 0.27, 0.02, z + 0.06 ], 0.016, { seg: 6 } ); } } );
			lamps( kit, - 1.42 ); flap( kit, - 1.6, - 1.02 );

		} ) );
		kit.stump( 'stowage_box', () => { feet( kit, [ [ - 1.5, 1.62, 3 ], [ - 1.08, 1.62, 3 ], [ - 1.5, 1.1, 3 ], [ - 1.08, 1.1, 3 ] ], BACK, { w: 0.08, h: 0.035 } ); wires( kit, [ - 1.42, 1.5, 3 ], [ 0, 0.1, 1 ], { n: 3, long: 0.24, seed: 6, spread: 0.025 } ); } );
		// right: grille of the cooling air, the exhaust joins it. Its upper edge is the hottest place of the vehicle
		kit.piece( 'air_box', () => kit.with( { flex: p => clamp( ( p[ 0 ] - 0.9 ) / 0.7, 0, 1 ) * clamp( ( p[ 2 ] - 2.98 ) / 0.28, 0.4, 1 ) }, () => {

			kit.with( { soot: p => 0.45 * clamp( ( p[ 1 ] - 1.2 ) / 0.5, 0, 1 ) }, () => kit.armour( p => /^air_box/.test( p.id ), { bevel: 0.014, cell: 0.2, lod: 3 } ) );
			face( 1.23, 1.42, 3.275, () => kit.with( { heat: { exhaust: 0.8 }, soot: 0.35 }, () => kit.grille( 0.68, 0.46, 17, { h: 0.03, tilt: 0.6, rim: 0.03, posts: 2, bar: 0.004 } ) ) );
			face( 1.23, 1.08, 3.275, () => { kit.box( [ - 0.34, - 0.004, - 0.07 ], [ 0.34, 0.012, 0.07 ], { bevel: 0.005, open: [ 'bottom' ], lod: 1 } ); kit.boltRow( [ - 0.3, 0.012, 0 ], [ 0.3, 0.012, 0 ], 5, UP, 0.011, { washer: false } ); } );
			kit.with( { heat: { exhaust: 1 }, mat: 'dark', soot: 0.6 }, () => kit.at( [ 1.42, 0, 3.13 ], () => { kit.lathe( [ [ 1.69, 0.085 ], [ 1.71, 0.085 ], [ 1.715, 0.06 ], [ 1.8, 0.058 ], [ 1.8, 0.05 ], [ 1.72, 0.05 ] ], { axis: 'y', lod: 1 } ); kit.lathe( [ [ 1.72, 0.05 ], [ 1.72, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 0 } ); } ) );
			flap( kit, 1.02, 1.6 );

		} ) );
		kit.stump( 'air_box', () => { cap( kit, [ [ 0.9, 1.1, 3.006 ], [ 1.5, 1.1, 3.006 ], [ 1.5, 1.62, 3.006 ], [ 0.9, 1.62, 3.006 ] ], BACK, { mat: 'inside', lod: 2 } ); ragged( kit, [ 0.9, 1.1, 3.004 ], [ 0.9, 1.62, 3.004 ], [ - 0.2, 0, 1 ], [ - 1, 0, 0 ], { deep: 0.07, n: 7, seed: 4 } ); ragged( kit, [ 0.9, 1.62, 3.004 ], [ 1.5, 1.62, 3.004 ], [ 0, 0.2, 1 ], UP, { deep: 0.07, n: 7, seed: 9 } ); } );
		// bin between the left box and the door
		kit.piece( 'rear_bin', () => {

			kit.armour( p => /^rear_bin/.test( p.id ), { bevel: 0.012, lod: 3 } ); face( - 0.7, 1.23, 3.27, () => { kit.box( [ - 0.23, - 0.004, - 0.375 ], [ 0.23, 0.012, - 0.2 ], { bevel: 0.005, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.14, 0.14 ] ) kit.box( [ x - 0.02, 0.01, - 0.24 ], [ x + 0.02, 0.03, - 0.14 ], { bevel: 0, lod: 0, mat: 'dark' } ); kit.box( [ - 0.252, - 0.01, 0.02 ], [ 0.252, 0.006, 0.05 ], { mat: 'webbing', bevel: 0, lod: 1 } ); } );

		} );
		kit.stump( 'rear_bin', () => feet( kit, [ [ - 0.85, 1.5, 3 ], [ - 0.55, 1.5, 3 ], [ - 0.85, 0.95, 3 ], [ - 0.55, 0.95, 3 ] ], BACK, { w: 0.06, h: 0.03 } ) );
		// right rear corner carries its lamps on the skin above the grille box, shackles and pintle below
		lamps( kit, 1.5, 3.0, 1.765 ); const N = unit( [ 0, - 0.8, 0.6 ] ); kit.both( () => kit.shackle( [ 0.74, 0.53, 2.905 ], N, 1.05, UP ) );
		kit.stand( [ 0.15, 0.525, 2.9 ], N, () => { kit.box( [ - 0.15, 0, - 0.08 ], [ 0.15, 0.02, 0.08 ], { bevel: 0.006 } ); for ( const x of [ - 0.11, 0.11 ] ) for ( const z of [ - 0.05, 0.05 ] ) kit.bolt( [ x, 0.02, z ], UP, 0.015, { washer: false } ); kit.lathe( [ [ 0.02, 0.05 ], [ 0.08, 0.042 ], [ 0.08, 0 ] ], { axis: 'y', mat: 'dark' } ); }, UP );
		// fixed half of the door hinges, what is left of them when the door is gone
		for ( const y of [ 0.84, 1.44 ] ) { kit.box( [ 0.725, y - 0.1, 2.99 ], [ 0.8, y - 0.04, 3.06 ], { bevel: 0.006, lod: 1 } ); kit.box( [ 0.725, y + 0.04, 2.99 ], [ 0.8, y + 0.1, 3.06 ], { bevel: 0.006, lod: 1 } ); }
		kit.stump( 'door', () => { for ( const y of [ 0.84, 1.44 ] ) { kit.rod( [ 0.74, y - 0.06, 3.045 ], [ 0.735, y + 0.05, 3.055 ], 0.02, { mat: 'steel', seg: 6, lod: 1 } ); ragged( kit, [ 0.72, y - 0.04, 3.04 ], [ 0.72, y + 0.04, 3.04 ], [ - 1, 0, 0 ], BACK, { deep: 0.06, n: 3, seed: 5 + y * 9 } ); } } );

	} );

}

/** Tail lamps in a small housing at the upper edge of the stern. */
function lamps( kit, x, z = 3.275, y = 1.72 ) {

	kit.at( [ x, y, z ], () => {

		kit.box( [ - 0.11, - 0.03, - 0.09 ], [ 0.11, 0.08, 0.012 ], { bevel: 0.007, lod: 2 } ); kit.at( [ - 0.055, 0.025, 0.02 ], { yaw: Math.PI }, () => kit.lamp( 0.036, { depth: 0.03, colour: 'red', mat: 'dark' } ) ); kit.at( [ 0.045, 0.025, 0.02 ], { yaw: Math.PI }, () => kit.lamp( 0.026, { depth: 0.03, colour: 'amber', mat: 'dark' } ) );
		kit.box( [ - 0.12, 0.076, - 0.09 ], [ 0.12, 0.088, 0.05 ], { bevel: 0, lod: 1 } );

	} );

}
/** Rubber flap behind the track. */
function flap( kit, a, b ) { kit.with( { mat: 'lip', burns: true }, () => kit.box( [ a, 0.6, 3.17 ], [ b, 1.02, 3.188 ], { bevel: 0.004, cell: 0.2, lod: 3 } ) ); kit.boltRow( [ a + 0.06, 0.985, 3.188 ], [ b - 0.06, 0.985, 3.188 ], 5, BACK, 0.011 ); }

/** The door: one leaf over most of the stern, two hinge arms, lever, spy hole, a shovel strapped across it. */
function door( kit ) {

	const { a, b, lo, hi, t } = DOOR, Z = STERN + 0.012, cx = ( a + b ) / 2, cy = ( lo + hi ) / 2, w = ( b - a ) / 2, h = ( hi - lo ) / 2;
	kit.bone( 'door', { kind: 'door', at: PIN, axis: UP, open: OPEN, wreck: 0.8 } ); kit.piece( 'door', { bones: [ 'door' ] } );
	kit.on( 'door', () => {

		const c = 0.025, o = ( e, r ) => [ [ a - e, lo - e + r ], [ a - e + r, lo - e ], [ b + e - r, lo - e ], [ b + e, lo - e + r ], [ b + e, hi + e - r ], [ b + e - r, hi + e ], [ a - e + r, hi + e ], [ a - e, hi + e - r ] ];
		kit.prism( 'z', o( - 0.008, c ), Z - t, Z, { bevel: 0.012, cell: 0.24, lod: 3 } );
		kit.stand( [ cx, cy, Z ], BACK, () => {

			// raised field, hinge arms on the right, lever with its rod on the left, spy hole, number of the vehicle
			kit.box( [ - w + 0.09, - 0.004, - h + 0.1 ], [ w - 0.12, 0.012, h - 0.1 ], { bevel: 0.006, open: [ 'bottom' ], lod: 1 } );
			for ( const z of [ - 0.3, 0.3 ] ) { kit.prism( 'y', [ [ 0.1, - 0.035 ], [ w + 0.02, - 0.05 ], [ w + 0.02, 0.05 ], [ 0.1, 0.035 ] ].map( q => [ q[ 0 ], q[ 1 ] + z ] ), 0, 0.045, { bevel: 0.007, lod: 1 } ); kit.rod( [ w + 0.04, 0.033, z - 0.04 ], [ w + 0.04, 0.033, z + 0.04 ], 0.032, { seg: 10, lod: 1 } ); for ( const x of [ 0.16, 0.28, 0.4 ] ) kit.bolt( [ x, 0.045, z ], UP, 0.014, { washer: false } ); }
			kit.at( [ - w + 0.13, 0.012, 0.02 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.03, 0.045 ], [ 0.045, 0.02 ], [ 0.045, 0 ] ], { axis: 'y' } ); kit.tube( [ [ 0, 0.04, 0 ], [ 0.05, 0.06, 0.03 ], [ 0.2, 0.06, 0.05 ] ], 0.013, { round: 0.03, seg: 6, lod: 1 } ); } ); kit.handle( [ - w + 0.08, 0.004, 0.2 ], [ - w + 0.08, 0.004, 0.4 ], [ 0, 0.055, 0 ], 0.012, { seg: 6 } );
			kit.box( [ - 0.09, 0.008, - 0.21 ], [ 0.09, 0.04, - 0.1 ], { bevel: 0.008, lod: 1 } ); kit.box( [ - 0.065, 0.036, - 0.185 ], [ 0.065, 0.046, - 0.125 ], { mat: 'filter', bevel: 0, lod: 1 } );
			kit.at( [ 0, 0.012, - h + 0.16 ], () => { kit.box( [ - 0.2, 0, - 0.055 ], [ 0.2, 0.006, 0.055 ], { mat: 'black', bevel: 0, open: [ 'bottom' ], lod: 1 } ); kit.at( [ 0, 0.006, 0 ], () => kit.variant( 4, i => kit.digits( [ '204117', '204126', '204131', '204140' ][ i ], 0.075, { mat: 'digits', lod: 0 } ), null, 'plate' ) ); } );
			// shovel
			kit.at( [ - 0.02, 0.05, 0.13 ], { yaw: 0.06 }, () => { kit.rod( [ - 0.42, 0.014, 0 ], [ 0.2, 0.014, 0 ], 0.016, { mat: 'wood', seg: 7, lod: 1 } ); kit.rod( [ - 0.42, 0.014, - 0.06 ], [ - 0.42, 0.014, 0.06 ], 0.015, { mat: 'wood', seg: 6, lod: 0 } ); kit.prism( 'y', [ [ 0.16, - 0.03 ], [ 0.2, - 0.095 ], [ 0.38, - 0.085 ], [ 0.44, 0 ], [ 0.38, 0.085 ], [ 0.2, 0.095 ], [ 0.16, 0.03 ] ], 0.004, 0.018, { mat: 'dark', bevel: 0.003, lod: 1 } ); for ( const x of [ - 0.3, 0.08 ] ) kit.box( [ x - 0.02, - 0.045, - 0.03 ], [ x + 0.02, 0.036, 0.03 ], { bevel: 0, lod: 0, mat: 'webbing' } ); } );
			// inner side, in the light when the door stands open: fixed shade
			kit.with( { ao: 0.66 }, () => { kit.box( [ - w + 0.03, - t - 0.004, - h + 0.03 ], [ w - 0.03, - t + 0.004, h - 0.03 ], { mat: 'room', bevel: 0, cell: 0, open: [ 'top' ], lod: 3 } ); kit.box( [ - w + 0.14, - t - 0.035, - h + 0.14 ], [ w - 0.14, - t, h - 0.14 ], { mat: 'room', bevel: 0.01, cell: 0.3, open: [ 'top' ], lod: 2 } ); kit.box( [ - 0.24, - t - 0.09, 0.12 ], [ 0.3, - t - 0.03, 0.34 ], { mat: 'canvas', bevel: 0.015, open: [ 'top' ], lod: 1 } ); kit.tube( [ [ - w + 0.09, - t, - 0.1 ], [ - w + 0.09, - t - 0.06, - 0.1 ], [ - w + 0.09, - t - 0.06, 0.12 ], [ - w + 0.09, - t, 0.12 ] ], 0.012, { round: 0.03, lod: 1 } ); } );

		}, UP );

	} );

}

/** Troop room behind the door: walls in pale green, four seats on either side, the drum of the turret in front. Seen only through the open door, so its shade is fixed. */
function room( kit ) {

	const Y = 0.62, X = 0.97, top = 1.71, z0 = 1.34, z1 = 2.985, M = 2.2;
	kit.on( 'hull', () => {

		const wall = ( v, n, mat, ao ) => kit.with( { mat, ao }, () => cap( kit, v, n, { lod: 2 } ) );
		for ( const [ a, b, ao ] of [ [ z0, M, 0.2 ], [ M, z1, 0.36 ] ] ) { for ( const s of [ - 1, 1 ] ) wall( [ [ s * X, Y, a ], [ s * X, Y, b ], [ s * X, top, b ], [ s * X, top, a ] ], [ - s, 0, 0 ], 'room', ao ); wall( [ [ - X, top, a ], [ X, top, a ], [ X, top, b ], [ - X, top, b ] ], [ 0, - 1, 0 ], 'room', ao * 0.7 ); wall( [ [ - X, Y, a ], [ X, Y, a ], [ X, Y, b ], [ - X, Y, b ] ], UP, 'dark', ao ); }
		wall( [ [ - X, Y, z0 ], [ X, Y, z0 ], [ X, top, z0 ], [ - X, top, z0 ] ], BACK, 'room', 0.14 );
		// coarsest level: a dark back wall close behind the opening, so that an open door does not show the ground through the hull
		kit.with( { mat: 'inside' }, () => cap( kit, [ [ - 0.5, 0.6, 2.9 ], [ 0.8, 0.6, 2.9 ], [ 0.8, 1.7, 2.9 ], [ - 0.5, 1.7, 2.9 ] ], BACK, { from: 3, lod: 3 } ) );
		kit.both( () => { for ( let i = 0; i < 4; i ++ ) { const a = 1.42 + i * 0.385; kit.with( { mat: 'canvas', burns: true, ao: 0.2 + i * 0.06 }, () => { kit.box( [ 0.54, 0.98, a ], [ 0.93, 1.05, a + 0.36 ], { bevel: 0.02, cell: 0, lod: 2 } ); kit.box( [ 0.89, 1.09, a + 0.02 ], [ 0.96, 1.52, a + 0.34 ], { bevel: 0, cell: 0, open: [ 'right' ], lod: 2 } ); } ); kit.with( { mat: 'room', ao: 0.25 }, () => kit.rod( [ 0.56, Y, a + 0.05 ], [ 0.56, 0.97, a + 0.05 ], 0.015, { seg: 6, lod: 0, cap: false } ) ); kit.tube( [ [ 0.84, 1.7, a + 0.18 ], [ 0.85, 1.55, a + 0.2 ], [ 0.9, 1.3, a + 0.17 ] ], 0.013, { mat: 'black', seg: 4, flat: true, round: 0.05, lod: 0 } ); } } );
		kit.with( { ao: 0.26 }, () => {

			for ( let i = 0; i < 6; i ++ ) kit.rod( [ - 0.4 + i * 0.16, Y, z0 + 0.07 ], [ - 0.4 + i * 0.16, top, z0 + 0.07 ], 0.01, { mat: 'dark', seg: 5, lod: 0 } ); for ( const y of [ 0.95, 1.38 ] ) kit.rod( [ - 0.42, y, z0 + 0.07 ], [ 0.42, y, z0 + 0.07 ], 0.012, { mat: 'dark', seg: 5, lod: 1 } );
			for ( const [ x, z, s ] of [ [ - 0.76, 2.6, 1 ], [ 0.76, 2.1, 4 ], [ 0.76, 2.7, 7 ] ] ) kit.at( [ x, Y, z ], { yaw: 1.5 }, () => kit.bag( 0.4, 0.28, 0.32, { mat: 'coyote', seed: s, straps: 1 } ) );
			kit.at( [ - 0.86, 1.16, 2.9 ], () => kit.lathe( [ [ 0, 0 ], [ 0, 0.05 ], [ 0.3, 0.055 ], [ 0.34, 0.03 ], [ 0.38, 0.02 ], [ 0.38, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ) );

		} );

	} );

}

function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, T = def.dims.trackThickness, teeth = teethOf( def );
	// dished steel discs with a flat rim. No bones for the arms, they are hidden behind the discs: short fixed ones stand in for them
	kit.runningGear( { teeth, arm: 0, wheel: { mat: 'wheel', gap: 0.1, rim: 0.252, hub: 0.08, bolts: [ 6, 0.115, 0.0135 ], face: [ [ 0.004, 0.252 ], [ 0.012, 0.222 ], [ 0.07, 0.15 ], [ 0.07, 0.088 ], [ 0.025, 0.068 ], [ 0.02, 0 ] ] }, sprocket: { mat: 'wheel', ringMat: 'steel', thick: 0.04, rings: 0.215, hub: 0.14, bolts: 11 }, idler: { rim: 0.215 } } );
	kit.on( 'hull', () => kit.both( () => { for ( const w of def.wheels ) if ( w.x > 0 ) kit.with( { ao: 0.3, cap: 0 }, () => { kit.rod( [ 0.96, 0.52, w.z - 0.3 ], [ 1.04, 0.52, w.z - 0.3 ], 0.07, { seg: 8 } ); kit.tube( [ [ 1.03, 0.52, w.z - 0.3 ], [ 1.05, 0.4, w.z - 0.02 ] ], 0.045, { seg: 5 } ); } ); } ) );
	kit.track( { teeth, thick: T, link: () => {

		// steel shoe with two rubber pads, a guide horn between the discs, connectors at both ends. It is drawn some 170 times
		const plain = { bevel: 0, cell: 0 }; kit.box( [ - W / 2, - T / 2, - P * 0.4 ], [ W / 2, T * 0.12, P * 0.4 ], { mat: 'track', ...plain } );
		for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.045, T * 0.1, - P * 0.3 ], [ s * 0.225, T / 2, P * 0.3 ], { mat: 'pad', ...plain, open: [ 'bottom' ], lod: 0 } );
		kit.box( [ W * 0.4, - T * 0.34, P * 0.3 ], [ W * 0.51, T * 0.26, P * 0.7 ], { mat: 'steel', ...plain, open: [ 'left', 'bottom' ], lod: 0 } );
		kit.box( [ - 0.225, T * 0.1, - P * 0.3 ], [ 0.225, T / 2, P * 0.3 ], { mat: 'pad', ...plain, open: [ 'bottom', 'left', 'right' ], from: 1, lod: 1 } );
		kit.prism( 'x', [ [ - P * 0.26, - T / 2 ], [ P * 0.26, - T / 2 ], [ P * 0.1, - T / 2 - 0.075 ], [ - P * 0.1, - T / 2 - 0.075 ] ], - 0.02, 0.02, { mat: 'steel', ...plain, open: [ 'side0' ], lod: 1 } );

	} } );

}

// ---------------------------------------------------------------- turret

const ROOF = 0.71;

function turret( def, kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => /^(front|corner|side_t|quarter|back|roof_t|floor)/.test( p.id ), { bevel: 0.012, cell: 0.24, lod: 3, matOf: p => /^roof/.test( p.id ) ? 'walk' : 'paint' } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.012, 0.86 ], [ 0.045, 0.86 ] ], { axis: 'y', lod: 2 } ) ); kit.with( { mat: 'inside' }, () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 0.85 ] ], { axis: 'y', lod: 1, face: - 1 } ) );
		kit.cavity( [ - 0.98, 0.06, - 0.5 ], [ 0.98, 0.695, 0.72 ], { open: [ 'top' ] } );
		// what shows of the gun port beside the cradle
		cap( kit, [ [ - 0.34, 0.06, - 0.86 ], [ 0.34, 0.06, - 0.86 ], [ 0.34, 0.7, - 0.86 ], [ - 0.34, 0.7, - 0.86 ] ], AHEAD, { mat: 'inside', lod: 2 } );
		for ( const s of [ - 1, 1 ] ) cap( kit, [ [ s * 0.338, 0.05, - 1.115 ], [ s * 0.338, 0.05, - 0.86 ], [ s * 0.338, 0.7, - 0.86 ], [ s * 0.338, 0.7, - 1.08 ] ], [ - s, 0, 0 ], { mat: 'inside', lod: 2 } );
		cap( kit, [ [ - 0.34, 0.046, - 1.12 ], [ 0.34, 0.046, - 1.12 ], [ 0.34, 0.046, - 0.86 ], [ - 0.34, 0.046, - 0.86 ] ], UP, { mat: 'inside', lod: 2 } ); cap( kit, [ [ - 0.34, 0.695, - 1.08 ], [ 0.34, 0.695, - 1.08 ], [ 0.34, 0.695, - 0.86 ], [ - 0.34, 0.695, - 0.86 ] ], [ 0, - 1, 0 ], { mat: 'inside', lod: 2 } ); kit.box( [ - 0.36, ROOF - 0.012, - 1.12 ], [ 0.36, ROOF + 0.012, - 1.0 ], { mat: 'walk', bevel: 0.005, lod: 1 } );
		// studs of the wedges where one is gone
		for ( const k of [ 'l', 'r' ] ) { const s = k === 'r' ? 1 : - 1; kit.stump( \`wedge_front_\${ k }\`, () => { feet( kit, [ [ s * 0.45, 0.55, - 1.09 ], [ s * 0.45, 0.2, - 1.11 ], [ s * 0.68, 0.4, - 1.065 ] ], unit( [ s * 0.14, 0.07, - 1 ] ), { w: 0.07, h: 0.06, lod: 2 } ); feet( kit, [ [ s * 0.89, 0.5, - 0.87 ], [ s * 0.92, 0.2, - 0.88 ] ], unit( [ s * 0.74, 0.07, - 0.67 ] ), { w: 0.07, h: 0.06, lod: 1 } ); } ); kit.stump( \`wedge_side_\${ k }\`, () => feet( kit, [ - 0.4, 0, 0.4, 0.75 ].flatMap( z => [ [ s * 1.065, 0.58, z ], [ s * 1.078, 0.2, z ] ] ), [ s, 0, 0 ], { w: 0.07, h: 0.06, lod: 2 } ) ); }

	} );
	// links of spare track on the left rear quarter, a box on the right one
	kit.onPlate( 'quarter_l', ( w, l ) => { for ( let i = 0; i < 4; i ++ ) kit.at( [ - 0.21 + i * 0.14, 0, 0.04 ], () => { kit.box( [ - 0.06, 0.0, - 0.23 ], [ 0.06, 0.045, 0.23 ], { mat: 'track', bevel: 0.006, lod: 2 } ); for ( const z of [ - 0.12, 0.12 ] ) kit.box( [ - 0.045, 0.044, z - 0.085 ], [ 0.045, 0.062, z + 0.085 ], { mat: 'pad', bevel: 0, open: [ 'bottom' ], lod: 1 } ); } ); kit.box( [ - 0.3, 0.05, - 0.012 ], [ 0.3, 0.075, 0.03 ], { bevel: 0.004, lod: 1 } ); } );
	kit.onPlate( 'quarter_r', () => { kit.box( [ - 0.24, - 0.004, - 0.16 ], [ 0.24, 0.13, 0.2 ], { bevel: 0.012, lod: 2 } ); kit.box( [ - 0.246, 0.0, - 0.18 ], [ 0.246, 0.138, - 0.155 ], { bevel: 0, lod: 1 } ); for ( const x of [ - 0.14, 0.14 ] ) kit.box( [ x - 0.018, 0.126, - 0.17 ], [ x + 0.018, 0.142, - 0.06 ], { bevel: 0, lod: 0, mat: 'dark' } ); } );
	kit.on( 'turret', () => {

		// rack across the rear with a rolled net, bags and cans
		kit.piece( 'rack', () => kit.with( { flex: p => clamp( ( p[ 2 ] - 1.26 ) / 0.36, 0, 1 ) }, () => {

			kit.rack( [ - 0.8, 0.13, 1.28 ], [ 0.8, 0.58, 1.62 ], { r: 0.014 } ); for ( const x of [ - 0.45, 0.45 ] ) kit.box( [ x - 0.03, 0.12, 1.22 ], [ x + 0.03, 0.16, 1.62 ], { bevel: 0, lod: 1 } );
			kit.with( { mat: 'tarp', burns: true }, () => kit.box( [ - 0.76, 0.16, 1.3 ], [ 0.76, 0.52, 1.6 ], { bevel: 0, from: 2, lod: 3 } ) );
			kit.with( { cap: 1 }, () => { kit.at( [ - 0.28, 0.47, 1.46 ], () => kit.tarpRoll( 0.9, 0.12, { seed: 4, cords: 4 } ) ); kit.at( [ - 0.47, 0.16, 1.45 ], () => kit.bag( 0.58, 0.3, 0.28, { mat: 'canvas', seed: 12 } ) ); kit.at( [ 0.1, 0.16, 1.45 ], () => kit.bag( 0.46, 0.33, 0.28, { mat: 'coyote', seed: 23 } ) ); kit.at( [ 0.56, 0.16, 1.44 ], { yaw: Math.PI / 2 }, () => kit.jerrycan() ); } );

		} ) );
		kit.stump( 'rack', () => feet( kit, [ [ - 0.45, 0.5, 1.245 ], [ 0.45, 0.5, 1.245 ], [ - 0.45, 0.16, 1.28 ], [ 0.45, 0.16, 1.28 ] ], unit( [ 0, 0.1, 1 ] ), { w: 0.07, h: 0.04 } ) );

	} );

}

/** The two wedges of a side: the front one with the shoulder and the long one along the flank, closed towards the slot, behind and where they meet. */
function wedges( def, kit ) {

	const verts = def.armor.filter( p => /^wedge_/.test( p.id ) ).flatMap( p => p.verts ).filter( v => v[ 0 ] > 0 ), near = ( ...q ) => verts.reduce( ( a, v ) => len( sub( v, q ) ) < len( sub( a, q ) ) ? v : a );
	kit.on( 'turret', () => kit.both( s => {

		const k = R( s ), edge = p => clamp( len( sub( p, [ 0.9, 0.35, - 0.9 ] ) ) / 0.75 - 0.35, 0, 1 );
		kit.piece( \`wedge_front_\${ k }\`, () => kit.with( { flex: edge }, () => {

			cap( kit, [ near( 0.36, 0.26, - 1.55 ), near( 0.36, 0.7, - 1.06 ), [ 0.36, 0.7, - 1.0 ], [ 0.36, 0.05, - 1.05 ], near( 0.36, 0.05, - 1.3 ) ], [ - 1, 0, 0 ] );
			cap( kit, [ near( 0.36, 0.05, - 1.3 ), near( 0.79, 0.05, - 1.24 ), near( 1.04, 0.05, - 0.96 ), near( 1.04, 0.05, - 0.62 ), [ 0.95, 0.05, - 0.62 ], [ 0.36, 0.05, - 1.05 ] ], [ 0, - 1, 0 ], { mat: 'dark', lod: 1 } );
			cap( kit, [ near( 1.25, 0.26, - 0.62 ), near( 1.09, 0.7, - 0.62 ), [ 1.0, 0.7, - 0.62 ], [ 1.0, 0.05, - 0.62 ], near( 1.04, 0.05, - 0.62 ) ].map( p => mad( p, BACK, - 0.004 ) ), BACK, { mat: 'dark', lod: 2 } );

		} ) );
		// lids over the gap between the wedges and the wall
		const lid = v => cap( kit, v.map( ( [ x, z ] ) => [ x, 0.697, z ] ), UP, { mat: 'walk' } ), top = ( x, z ) => { const q = near( x, 0.7, z ); return [ q[ 0 ], q[ 2 ] ]; };
		kit.piece( \`wedge_front_\${ k }\`, () => { lid( [ top( 0.36, - 1.06 ), top( 0.82, - 0.99 ), [ 0.7, - 0.94 ], [ 0.36, - 0.98 ] ] ); lid( [ top( 0.82, - 0.99 ), top( 1.09, - 0.69 ), [ 1.0, - 0.64 ], [ 0.7, - 0.94 ] ] ); lid( [ top( 1.09, - 0.69 ), top( 1.09, - 0.62 ), [ 1.0, - 0.62 ], [ 1.0, - 0.64 ] ] ); } );
		kit.piece( \`wedge_side_\${ k }\`, () => {

			lid( [ top( 1.09, - 0.62 ), top( 1.09, 0.92 ), [ 0.92, 0.92 ], [ 1.0, - 0.62 ] ] );
			const end = z => [ near( 1.25, 0.26, z ), near( 1.09, 0.7, z ), [ 0.92, 0.7, z ], [ 0.92, 0.05, z ], near( 1.04, 0.05, z ) ]; cap( kit, end( 0.92 ), BACK ); cap( kit, end( - 0.62 ).map( p => mad( p, BACK, 0.004 ) ), AHEAD, { mat: 'dark', lod: 2 } );

		} );

	} ) );
	for ( const k of [ 'l', 'r' ] ) {

		const s = k === 'r' ? 1 : - 1, own = ( id, piece, fn ) => kit.onPlate( id, ( w, l ) => kit.piece( piece, () => fn( w, l ) ) );
		kit.on( 'turret', () => { for ( const [ n, piece ] of [ [ 1, 'wedge_front_' ], [ 2, 'wedge_side_' ] ] ) kit.piece( piece + k, () => kit.armour( p => new RegExp( \`^wedge_.*_\${ n }_\${ k }$\` ).test( p.id ), { bevel: 0.012, cell: 0.2, lod: 3 } ) ); } );
		const stud = ( x, z ) => { kit.lathe( [ [ - 0.004, 0.03 ], [ 0.01, 0.03 ], [ 0.012, 0.024 ] ], { axis: 'y', lod: 0, seg: 8 } ); kit.bolt( [ x, 0.004, z ], UP, 0.016, { washer: false } ); }, bolts = ( w, l, nx, nz ) => { for ( let i = 0; i < nx; i ++ ) for ( let j = 0; j < nz; j ++ ) kit.at( [ ( ( i + 0.5 ) / nx - 0.5 ) * w, 0, ( ( j + 0.5 ) / nz - 0.5 ) * l ], () => stud( 0, 0 ) ); };
		own( \`wedge_front_1_\${ k }\`, 'wedge_front_' + k, ( w, l ) => { kit.at( [ 0, 0, 0 ], () => bolts( w * 0.9, l * 1.1, 2, 2 ) ); kit.handle( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], [ 0, 0.05, 0 ], 0.011, { seg: 6 } ); } );
		own( \`wedge_front_low_1_\${ k }\`, 'wedge_front_' + k, w => { for ( const x of [ - 0.14, 0.14 ] ) kit.bolt( [ x, 0, 0 ], UP, 0.017, { washer: false } ); } );
		own( \`wedge_corner_1_\${ k }\`, 'wedge_front_' + k, ( w, l ) => bolts( w * 0.85, l, 2, 2 ) );
		own( \`wedge_side_2_\${ k }\`, 'wedge_side_' + k, ( w, l ) => { bolts( w, l, 4, 2 ); for ( const x of [ - 0.6, 0.6 ] ) kit.handle( [ x - 0.09, 0, 0 ], [ x + 0.09, 0, 0 ], [ 0, 0.05, 0 ], 0.011, { seg: 6 } ); kit.box( [ 0.02 * s - 0.004, - 0.002, - l / 2 + 0.03 ], [ 0.02 * s + 0.004, 0.002, l / 2 - 0.03 ], { mat: 'dark', bevel: 0, cell: 0, lod: 0 } ); } );
		own( \`wedge_side_2_\${ k }\`, 'wedge_side_' + k, () => kit.at( [ s * 0.24, 0, 0.02 ], () => kit.variant( 4, i => kit.digits( [ '431', '432', '441', '443' ][ i ], 0.16, { mat: 'white', lod: 1 } ), null, 'call' ) ) );
		own( \`wedge_side_low_2_\${ k }\`, 'wedge_side_' + k, () => { for ( const x of [ - 0.6, - 0.2, 0.2, 0.6 ] ) kit.bolt( [ x, 0, 0 ], UP, 0.017, { washer: false } ); } );

	}

}

/** Roof: the commander's ring and lid on the left, box of the gunner's sight and his lid on the right, smoke tubes, whips. */
function roof( kit ) {

	const y = ROOF;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: RIGHT, open: 1.8, at: [ 0.52, y + 0.02, 0.76 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: RIGHT, open: 1.8, at: [ - 0.5, 0.91, 0.46 ] } );
	for ( const id of [ 'hatch_driver', 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	kit.on( 'turret', () => {

		kit.at( [ 0.52, y, 0.4 ], () => { kit.hatch( 0.285, { h: 0.055, dome: 0.024, collar: 0.045, bone: 'hatch_gunner', mat: 'walk' } ); kit.boltRing( [ 0, 0.032, 0 ], UP, 0.31, 12, 0.009, { mat: 'walk', washer: false } ); for ( const a of [ - 2.3, - 1.55 ] ) vision( kit, [ - Math.sin( a ) * 0.4, 0, - Math.cos( a ) * 0.4 ], a, 0.18, 0.09, 0.1 ); } );
		kit.at( [ - 0.5, 0, 0.12 ], () => {

			kit.lathe( [ [ y - 0.01, 0.385 ], [ y + 0.03, 0.385 ], [ y + 0.045, 0.37 ], [ y + 0.045, 0.32 ], [ 0.88, 0.315 ], [ 0.9, 0.3 ], [ 0.9, 0.27 ] ], { axis: 'y', crease: 40, lod: 3 } ); kit.boltRing( [ 0, y + 0.038, 0 ], UP, 0.35, 16, 0.009, { washer: false } );
			for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * Math.PI * 2; if ( ! i ) continue; kit.at( [ - Math.sin( a ) * 0.33, y + 0.045, - Math.cos( a ) * 0.33 ], { yaw: a }, () => { kit.prism( 'x', [ [ 0.05, 0 ], [ 0.05, 0.155 ], [ - 0.045, 0.14 ], [ - 0.045, 0.12 ], [ - 0.03, 0.015 ], [ - 0.03, 0 ] ], - 0.1, 0.1, { bevel: 0, lod: 1 } ); kit.plate( [ [ 0.08, 0.025, - 0.034 ], [ - 0.08, 0.025, - 0.034 ], [ - 0.08, 0.114, - 0.046 ], [ 0.08, 0.114, - 0.046 ] ], 0.01, { mat: 'filter', bevel: 0, lod: 2 } ); } ); }
			kit.at( [ 0, 0.875, 0 ], () => kit.hatch( 0.27, { h: 0.045, dome: 0.022, collar: 0.022, bone: 'hatch_commander', mat: 'walk' } ) );
			// his periscope in front of the ring
			kit.at( [ 0, 0, - 0.37 ], () => { kit.box( [ - 0.105, y - 0.005, - 0.085 ], [ 0.105, 0.99, 0.075 ], { bevel: 0.012, lod: 2 } ); kit.box( [ - 0.118, 0.985, - 0.12 ], [ 0.118, 1.002, 0.08 ], { bevel: 0.004, lod: 1 } ); kit.stand( [ 0, 0.91, - 0.085 ], AHEAD, () => kit.window( 0.15, 0.11, { rim: 0.014, deep: 0.014, glass: 'coated' } ), UP ); } );

		} );
		sight( kit );
		// three smoke tubes on either edge of the roof, fanned out to the side
		kit.both( s => {

			const id = 'smoke_' + R( s ); kit.piece( id, () => kit.at( [ 0.98, y, 0.32 ], () => { kit.prism( 'z', [ [ - 0.05, - 0.004 ], [ 0.07, - 0.004 ], [ 0.07, 0.05 ], [ - 0.02, 0.09 ], [ - 0.05, 0.09 ] ], - 0.25, 0.25, { bevel: 0.007, lod: 2 } ); for ( const i of [ - 1, 0, 1 ] ) kit.at( [ 0.0, 0.075, i * 0.165 ], { yaw: - Math.PI / 2 + 0.38 - i * 0.24, pitch: 0.42 }, () => { kit.lathe( [ [ 0.04, 0 ], [ 0.04, 0.034 ], [ 0.01, 0.046 ], [ - 0.2, 0.046 ], [ - 0.2, 0.04 ], [ - 0.17, 0.038 ] ], { lod: 2 } ); kit.lathe( [ [ - 0.17, 0.04 ], [ - 0.178, 0 ] ], { mat: 'lip', lod: 1, face: - 1 } ); } ); } ) );
			kit.stump( id, () => { feet( kit, [ [ 0.97, y, 0.14 ], [ 0.97, y, 0.32 ], [ 0.97, y, 0.5 ] ], UP, { w: 0.05 } ); wires( kit, [ 0.96, y, 0.36 ], [ 0.4, 1, 0 ], { n: 4, long: 0.14, spread: 0.06, seed: 2 } ); } );
			kit.eye( [ 0.88, y, - 0.72 ], UP, 0.045, 0.014, RIGHT, { seg: 6, lod: 0 } ); kit.eye( [ 0.62, y, 0.98 ], UP, 0.045, 0.014, RIGHT, { seg: 6, lod: 0 } );

		} );
		// vents, cover over the gun, leads
		kit.at( [ 0.02, y, 0.72 ], () => { kit.lathe( [ [ - 0.01, 0.11 ], [ 0.05, 0.11 ], [ 0.07, 0.09 ], [ 0.07, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.07, 0 ], UP, 0.07, 6, 0.009, { washer: false } ); } );
		sheet( kit, [ [ - 0.12, y, - 0.1 ], [ 0.32, y, - 0.1 ], [ 0.32, y, - 0.94 ], [ - 0.12, y, - 0.94 ] ], { mat: 'walk', gap: 0.17, edge: 0.03, r: 0.01 } ); kit.box( [ - 0.75, y - 0.004, - 0.86 ], [ - 0.4, y + 0.05, - 0.62 ], { bevel: 0.008, lod: 1, mat: 'walk' } );
		kit.tube( [ [ 0.3, y + 0.012, 0.05 ], [ 0.12, y + 0.012, 0.16 ], [ 0.08, y + 0.012, 0.6 ] ], 0.013, { mat: 'black', round: 0.1, lod: 0 } );

	} );
	for ( const [ n, at, L ] of [ [ 'whip_l', [ - 0.78, y, 0.82 ], 2.6 ], [ 'whip_r', [ 0.82, y, 0.86 ], 2.4 ] ] ) { kit.bone( n, { frame: 'turret', kind: 'sway', at, length: L, stiff: 7.5 } ); kit.antenna( n, at, L, { base: 0.2 } ); }

}

/** Box of the gunner's sight: one wide window under a hood, its armoured lid folded up, yellow label. */
function sight( kit ) {

	const x0 = 0.38, x1 = 0.9, z0 = - 0.62, y1 = 0.97, x = 0.64;
	kit.piece( 'sight', () => kit.with( { flex: p => clamp( ( p[ 1 ] - 0.74 ) / 0.3, 0, 1 ) }, () => {

		kit.armour( p => /^utaas_box/.test( p.id ), { bevel: 0.016, cell: 0.2, lod: 3 } ); kit.box( [ x0 + 0.05, y1 - 0.004, - 0.5 ], [ x1 - 0.05, y1 + 0.016, - 0.06 ], { bevel: 0.006, lod: 1, mat: 'walk' } );
		kit.stand( [ x - 0.06, 0.845, z0 ], AHEAD, () => kit.window( 0.27, 0.17, { rim: 0.022, deep: 0.02, glass: 'coated' } ), UP ); kit.stand( [ x + 0.17, 0.845, z0 ], AHEAD, () => kit.window( 0.1, 0.1, { rim: 0.016, deep: 0.016, glass: 'coated' } ), UP );
		kit.at( [ x - 0.06, y1 - 0.005, z0 - 0.006 ], { pitch: 0.25 }, () => { kit.box( [ - 0.18, 0, - 0.2 ], [ 0.18, 0.016, 0 ], { bevel: 0.005, lod: 2 } ); kit.hinge( [ - 0.15, 0.006, 0.004 ], [ 0.15, 0.006, 0.004 ], 0.013, 5 ); } );
		kit.stand( [ x1, 0.85, - 0.42 ], RIGHT, () => { kit.box( [ - 0.07, - 0.002, - 0.035 ], [ 0.07, 0.004, 0.035 ], { mat: 'digits', bevel: 0, open: [ 'bottom' ], lod: 1 } ); }, UP );
		for ( const z of [ - 0.54, - 0.08 ] ) { kit.boltRow( [ x1, 0.76, z ], [ x1, 0.92, z ], 3, RIGHT, 0.011, { washer: false } ); kit.boltRow( [ x0, 0.76, z ], [ x0, 0.92, z ], 3, [ - 1, 0, 0 ], 0.011, { washer: false } ); }
		kit.handle( [ x1, 0.88, - 0.28 ], [ x1, 0.88, - 0.14 ], [ 0.04, 0, 0 ], 0.009, { seg: 5 } );

	} ) );
	kit.stump( 'sight', () => { kit.box( [ x0 + 0.03, ROOF - 0.003, z0 + 0.04 ], [ x1 - 0.03, ROOF + 0.014, - 0.03 ], { mat: 'dark', bevel: 0, open: [ 'bottom' ], lod: 2 } ); kit.box( [ x - 0.12, ROOF + 0.013, - 0.42 ], [ x + 0.12, ROOF + 0.017, - 0.18 ], { mat: 'inside', bevel: 0, open: [ 'bottom' ], lod: 1 } ); wires( kit, [ x, ROOF + 0.015, - 0.3 ], [ 0.3, 1, 0.3 ], { n: 5, long: 0.26, spread: 0.045, seed: 7, r: 0.01 } ); } );

}

/** Faceted cradle in the slot, ribbed sleeve, long thin barrel with a collar and a funnel, tube of the machine gun on its left. */
function gun( def, kit ) {

	const F = 'turret_gun';
	kit.on( F, () => {

		kit.armour( p => p.id !== 'mantlet_rear', { bevel: 0.02, cell: 0.2, lod: 3, matOf: p => p.id === 'mantlet_top' ? 'walk' : 'paint' } );
		kit.stand( [ 0, - 0.035, - 1.12 ], AHEAD, () => { for ( const [ x, z ] of [ [ - 0.18, - 0.125 ], [ 0.18, - 0.125 ], [ 0.18, 0.125 ], [ - 0.18, 0.125 ] ] ) kit.bolt( [ x, 0, z ], UP, 0.016 ); }, UP );
		// bellows: eight ribs, narrower towards the barrel
		const rib = []; for ( let i = 0; i < 8; i ++ ) { const z = - 1.1 - i * 0.055, r = 0.125 - i * 0.0042; rib.push( [ z, r - 0.02 ], [ z - 0.018, r ], [ z - 0.036, r ] ); } rib.push( [ - 1.55, 0.082 ], [ - 1.55, 0.06 ] );
		kit.with( { mat: 'lip' }, () => kit.lathe( rib, { crease: 30, lod: 2, seg: 18 } ) ); kit.with( { mat: 'lip' }, () => kit.rod( [ 0, 0, - 1.1 ], [ 0, 0, - 1.55 ], 0.105, { from: 3, lod: 3, seg: 6 } ) );
		// machine gun: housing on the flank of the cradle, short tube
		kit.at( [ - 0.26, 0.08, 0 ], () => { kit.prism( 'x', [ [ - 0.2, - 0.07 ], [ - 0.2, 0.07 ], [ - 0.6, 0.055 ], [ - 0.66, 0.02 ], [ - 0.66, - 0.05 ] ], - 0.05, 0.06, { bevel: 0.008, lod: 1 } ); kit.lathe( [ [ - 0.64, 0.032 ], [ - 0.72, 0.03 ], [ - 0.72, 0.016 ], [ - 0.9, 0.015 ], [ - 0.9, 0.02 ], [ - 0.92, 0.02 ], [ - 0.92, 0.007 ] ], { mat: 'dark', seg: 10, lod: 1 } ); } );

	} );
	kit.bone( 'barrel', { frame: F, kind: 'recoil', weapon: 'bofors40', stroke: 0.2 } );
	kit.on( 'barrel', () => kit.with( { heat: { barrel: p => 1.05 + p[ 2 ] * 0.22 } }, () => {

		kit.barrel( [ [ - 0.9, 0.064 ], [ - 1.66, 0.062 ], [ - 1.67, 0.052 ], [ - 2.3, 0.046 ], [ - 2.86, 0.04 ], [ - 2.87, 0.046 ], [ - 2.93, 0.046 ], [ - 3.13, 0.068 ], [ - 3.18, 0.068 ] ], 0.0205, { seg: 18, mat: 'wheel' } );
		kit.lathe( [ [ - 1.62, 0.062 ], [ - 1.625, 0.076 ], [ - 1.69, 0.076 ], [ - 1.7, 0.052 ] ], { lod: 1, mat: 'dark' } ); kit.lathe( [ [ - 3.12, 0.069 ], [ - 3.125, 0.073 ], [ - 3.17, 0.073 ], [ - 3.175, 0.068 ] ], { lod: 1, mat: 'dark' } );
		kit.rod( [ 0, 0, - 1.5 ], [ 0, 0, - 3.18 ], 0.06, { seg: 6, from: 3, lod: 3, mat: 'wheel' } );          // far away the thin tube would fall between the pixels

	} ) );
	kit.on( F, () => kit.hot( 'barrel', [ 0, 0, - 1.2 ], 0.3, 0.4, 0.4 ) );

}

/** What the crew hangs on it: differs from vehicle to vehicle. */
function stowage( kit ) {

	const far = ( w, h, l, mat, fn ) => { kit.with( { cap: 1 }, fn ); kit.with( { mat, burns: true }, () => kit.box( [ - w / 2, 0.01, - l / 2 ], [ w / 2, h, l / 2 ], { bevel: 0, from: 2, lod: 2 } ) ); };
	kit.on( 'hull', () => {

		// low enough to pass under the wedges of the turret or clear of their reach
		const y = DECK; kit.maybe( 0.6, () => kit.at( [ 1.2, y, 2.35 ], { yaw: Math.PI / 2 }, () => far( 0.8, 0.22, 0.34, 'canvas', () => kit.bag( 0.82, 0.24, 0.36, { mat: 'canvas', seed: 11 } ) ) ) );
		kit.maybe( 0.55, () => kit.at( [ - 1.24, y, 2.3 ], { yaw: Math.PI / 2 }, () => kit.tarpRoll( 1.1, 0.1, { seed: 5, cords: 4 } ) ) ); kit.maybe( 0.4, () => kit.at( [ - 1.2, y, 2.78 ], { yaw: 0.1 }, () => kit.crate( 0.34, 0.2, 0.24, { mat: 'tarp' } ) ) );

	} );

}
`;export{e as default};