var e=`// Leopard 2A6. Hull, turret and wedges are the armour plates of the definition, everything bolted to them follows docs/reference/ground-vehicles.md section 4
// and photographs of the type ( Commons: Leo2A6M li / re, Leopard 2 A6M, Leopard 2 A6 front Rostock 2024, Strong Europe Tank Challenge 2018 ).
import { applyScheme, teethOf } from './plates.js';
import { TEX, add, mul, mad, cross, len, unit, sub, wobble } from './kit.js';

const UP = [ 0, 1, 0 ], OUT = [ 1, 0, 0 ], GLACIS = [ 0, 0.9825, - 0.186 ], REAR = [ 0, - 0.0733, 0.9973 ], LOW = [ 0, - 0.775, 0.632 ];
/** Height of the glacis, and the two plates of the stern, as functions of the other coordinate. */
const glacisY = z => 1.36 + ( z + 3.86 ) * 0.18932, rearZ = y => 3.8 + ( y - 1.05 ) * 0.0733, lowZ = y => 3.2 + ( y - 0.56 ) * 1.2245;
/** Side wall of the turret: it draws in towards the stern behind z = 1.35. */
const wallX = z => 1.36 - Math.max( 0, z - 1.35 ) * 0.1051;

const lr = s => s > 0 ? 'r' : 'l';
/** Torn scraps of sheet that stay under the bolts of a row when the panel itself is ripped off: along z at height y, hanging down. */
const scraps = ( kit, x, y, z0, z1, n, mat = 'skirt' ) => { for ( let i = 0; i < n; i ++ ) { const z = z0 + ( i + 0.5 ) * ( z1 - z0 ) / n, w = 0.035 + 0.03 * wobble( z * 7, i, 3 ), d = 0.045 + 0.05 * Math.abs( wobble( z * 11, 5, i ) ), out = 0.012 + 0.03 * wobble( z * 5, i, 8 ); kit.plate( [ [ x, y, z - w ], [ x, y, z + w ], [ x + out, y - d, z + w * 0.5 ], [ x + out * 0.6, y - d * 0.7, z - w * 0.8 ] ], 0.005, { mat, bevel: 0, lod: 1 } ); kit.bolt( [ x + 0.006, y - 0.02, z ], OUT, 0.0095, { washer: false } ); } };

/** Plates the model leaves on purpose: the funnel behind the mantlet. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^port_wall/;

export function build( def, kit ) {

	applyScheme( def, kit );
	// colours of the scheme; patches of about a metre with soft bays, drawn out along the vehicle
	kit.surface( 'paint', { color: [ 72, 86, 63 ], camo: { size: 1.5, a: [ 42, 42, 39 ], shareA: 0.27, b: [ 84, 66, 55 ], shareB: 0.25, hard: 1, stretch: [ 0.5, 1, 1 ], seed: 2.3 }, dirt: 0.55 } );
	kit.surface( 'walk', { from: 'paint', tex: TEX.GRIT, tile: 0.3, bump: 0.8, dirt: 0.75, chip: 0.6 } );
	kit.surface( 'crown', { from: 'walk', dirt: 0.4 } );   // roof of the turret, out of the dust
	kit.surface( 'skirt', { from: 'paint', dirt: 1.65 } );
	kit.surface( 'wheel', { from: 'paint', camo: null, dirt: 0.8, chip: 1.1 } );
	kit.surface( 'under', { from: 'paint', dirt: 0.35, chip: 0.3 } );
	kit.surface( 'mesh', { from: 'paint', color: [ 52, 55, 45 ], camo: null, dirt: 0.9 } );
	kit.surface( 'flap', { from: 'paint', color: [ 112, 117, 103 ], camo: null, dirt: 0.95 } );
	kit.surface( 'net', { from: 'canvas', color: [ 70, 76, 56 ], tile: 0.24, bump: 1.2, dirt: 0.3, grain: 1.6, camo: { size: 0.075, a: [ 38, 43, 33 ], shareA: 0.42, b: [ 92, 82, 62 ], shareB: 0.16, hard: 0.55 } } );
	kit.surface( 'amber', { from: 'red', color: [ 168, 84, 22 ] } );
	kit.surface( 'yellow', { from: 'white', color: [ 168, 140, 66 ] } );
	hull( kit ); bow( kit ); deck( kit ); stern( kit ); sides( def, kit ); gear( def, kit ); turret( kit ); wedges( def, kit ); roof( kit ); bustle( kit ); gun( kit ); stowage( kit );
	// diesel under the rear deck, warm cooling air leaves through the louvres ( see stern() ), exhaust through the two round grilles below them
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0, 1.87, 2.75 ], 1.05, 0.9, 0.45 ); for ( const s of [ - 1, 1 ] ) kit.hot( 'exhaust', [ s * 0.73, 1.22, 3.82 ], 0.15, 0.24, 0.45 ); } );

}

/** Part of a convex outline [ [ z, y ] .. ] on the side of a line where a z + b y <= c. */
function clip( v, a, b, c ) {

	const out = [], d = p => a * p[ 0 ] + b * p[ 1 ] - c;
	v.forEach( ( p, i ) => { const q = v[ ( i + 1 ) % v.length ], e = d( p ), f = d( q ); if ( e <= 0 ) out.push( p ); if ( e < 0 && f > 0 || e > 0 && f < 0 ) { const t = e / ( e - f ); out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); } } );
	return out;

}

/** Round grille lying on y = 0: rim, rings and spokes over a dark hole. */
function fan( kit, r, { rings = 9, spokes = 6, h = 0.03, mat, rim = 0.04 } = {} ) {

	kit.lathe( [ [ - 0.01, r + rim ], [ h, r + rim ], [ h + 0.008, r + rim * 0.75 ], [ h + 0.008, r + 0.004 ], [ 0, r ] ], { axis: 'y', mat, lod: 2 } );
	kit.lathe( [ [ 0.003, r ], [ 0.003, 0 ] ], { axis: 'y', mat: 'inside', lod: 1, face: 1 } ); kit.lathe( [ [ 0.006, r ], [ 0.006, 0 ] ], { axis: 'y', mat: 'mesh', from: 2, lod: 3, face: 1 } );
	const w = r / ( rings + 0.5 ); for ( let i = 1; i <= rings; i ++ ) kit.lathe( [ [ h * 0.7, ( i + 0.28 ) * w ], [ h * 0.7, ( i - 0.28 ) * w ] ], { axis: 'y', mat, lod: 1, cell: 0, face: 1 } );
	for ( let i = 0; i < spokes; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / spokes * Math.PI }, () => kit.box( [ - r, h * 0.35, - 0.007 ], [ r, h * 0.8, 0.007 ], { mat, bevel: 0, cell: 0, lod: 1 } ) );
	kit.lathe( [ [ 0, w * 0.9 ], [ h, w * 0.9 ], [ h + 0.004, w * 0.6 ], [ h + 0.004, 0 ] ], { axis: 'y', mat } );

}

/** Long weld seams, each a list of points: a bead of uneven width, without the ripples of kit.weld(). */
function welds( kit, r, lines, o = {} ) {

	for ( const l of lines ) { const q = [ l[ 0 ] ]; for ( let i = 1; i < l.length; i ++ ) { const d = sub( l[ i ], l[ i - 1 ] ), n = Math.max( 1, Math.round( len( d ) / 0.3 ) ); for ( let k = 1; k <= n; k ++ ) q.push( mad( l[ i - 1 ], d, k / n ) ); } kit.tube( q, t => r * ( 0.9 + 0.22 * wobble( t * 31, l[ 0 ][ 0 ] * 9, l[ 0 ][ 2 ] ) ), { seg: 4, lod: 0, cap: false, ...o } ); }

}

function hull( kit ) {

	kit.on( 'hull', () => {

		// the cooling air blackens the stern a little, the exhaust more
		const fanOut = p => p[ 2 ] < 3.2 ? 0 : 0.75 * Math.max( ...[ - 0.73, 0.73 ].map( x => Math.exp( - ( ( ( p[ 0 ] - x ) / 0.26 ) ** 2 ) - ( ( p[ 1 ] - 1.25 ) / 0.24 ) ** 2 ) ) );
		kit.with( { soot: fanOut }, () => kit.armour( p => ! /^skirt/.test( p.id ), { bevel: 0.012, cell: 0.3, lod: 3, matOf: p => /^(glacis|roof|deck)/.test( p.id ) ? 'walk' : 'paint' } ) );
		kit.cavity( [ - 1.0, 0.56, - 1.5 ], [ 1.0, 1.735, 0.7 ], { open: [ 'top' ] } );
		welds( kit, 0.009, [ [ [ - 1.7, 1.364, - 3.858 ], [ 1.7, 1.364, - 3.858 ] ], [ [ - 1.7, 1.752, - 1.8 ], [ 1.7, 1.752, - 1.8 ] ], [ [ - 1.02, 1.085, - 3.782 ], [ 1.02, 1.085, - 3.782 ] ] ] );

		// driver: front right, his hatch swings sideways over the glacis
		const hz = - 2.3, hy = glacisY( hz ); kit.bone( 'hatch_driver', { kind: 'hatch', axis: GLACIS, open: - 1.9, at: [ 0.84, hy, hz ] } );
		kit.stand( [ 0.5, hy, hz ], GLACIS, () => { kit.lathe( [ [ 0.006, 0.28 ], [ 0.006, 0 ] ], { axis: 'y', mat: 'inside', lod: 1, face: 1 } ); kit.hatch( 0.28, { h: 0.05, dome: 0.015, hinges: 0, bone: 'hatch_driver', mat: 'walk' } ); kit.box( [ 0.29, 0, - 0.06 ], [ 0.4, 0.06, 0.06 ], { bevel: 0.01 } ); } );
		// three wide vision blocks behind an armoured sill
		kit.stand( [ 0.5, glacisY( - 2.74 ), - 2.74 ], GLACIS, () => { kit.box( [ - 0.46, - 0.01, - 0.045 ], [ 0.46, 0.028, - 0.02 ], { bevel: 0.006, mat: 'walk' } ); for ( const [ x, a, w ] of [ [ 0, 0, 0.27 ], [ - 0.3, 0.3, 0.24 ], [ 0.3, - 0.3, 0.24 ] ] ) kit.at( [ x, 0, Math.abs( x ) * 0.2 + 0.06 ], () => kit.periscope( [ 0, 0, 0 ], a, { w, h: 0.095, d: 0.13 } ) ); } );

	} );

}

/** What sits on the glacis: lamps, snow cleats, spare coupling parts, tow hooks, the boxes over the tracks. */
function bow( kit ) {

	kit.on( 'hull', () => {

		const on = ( x, z, fn, ahead ) => kit.stand( [ x, glacisY( z ), z ], GLACIS, fn, ahead );
		// cleats for ice: a cross of two toothed blades on a base plate
		const cleat = () => kit.stamp( 'cleat', () => { kit.box( [ - 0.075, 0, - 0.1 ], [ 0.075, 0.012, 0.1 ], { bevel: 0.003, mat: 'dark', cell: 0 } ); for ( const a of [ - 0.62, 0.62 ] ) kit.at( [ 0, 0, 0 ], { yaw: a }, () => kit.prism( 'x', [ [ - 0.118, 0.008 ], [ - 0.108, 0.066 ], [ - 0.04, 0.03 ], [ 0.04, 0.03 ], [ 0.108, 0.066 ], [ 0.118, 0.008 ] ], - 0.007, 0.007, { bevel: 0.003, cell: 0 } ) ); } );
		kit.both( s => {

			for ( const [ x, z ] of [ [ 0.40, - 3.36 ], [ 0.57, - 3.36 ], [ 0.74, - 3.36 ], [ 0.40, - 3.58 ], [ 0.57, - 3.58 ] ] ) on( x, z, cleat );
			on( 0.57, - 3.47, () => { kit.box( [ - 0.27, 0, - 0.012 ], [ 0.27, 0.022, 0.012 ], { bevel: 0.003 } ); for ( const x of [ - 0.255, - 0.085, 0.085, 0.255 ] ) kit.bolt( [ x, 0.022, 0 ], UP, 0.011 ); } );
			// headlamp in its housing, blackout lamp on top of it
			on( 0.95, - 3.66, () => { kit.box( [ - 0.07, 0, - 0.02 ], [ 0.07, 0.05, 0.09 ], { bevel: 0.008 } ); kit.at( [ 0, 0.125, - 0.03 ], { pitch: - 0.18 }, () => { kit.lamp( 0.092, { depth: 0.14 } ); kit.box( [ - 0.055, 0.085, - 0.03 ], [ 0.055, 0.125, 0.05 ], { bevel: 0.008 } ); } ); kit.tube( [ [ 0.03, 0.05, 0.08 ], [ 0.08, 0.02, 0.14 ], [ 0.2, 0.015, 0.2 ] ], 0.009, { mat: 'black', round: 0.04, lod: 0 } ); } );
			kit.shackle( [ 0.68, 1.335, - 3.853 ], [ 0, 0.27, - 0.96 ], 1.25, UP );
			// lifting eye, filler caps, the hand rail along the edge of the glacis
			kit.eye( [ 1.25, glacisY( - 2.95 ), - 2.95 ], GLACIS, 0.045, 0.012, OUT, { lod: 0 } ); kit.eye( [ 1.5, 1.75, 0.35 ], UP, 0.045, 0.012, OUT, { lod: 0 } );
			// box over the track: front, side and top, open below. Front and side are thin and come off together, the strip on the edge of the hull stays
			const fender = 'fender_' + lr( s );
			kit.piece( fender, () => kit.with( { mat: 'skirt', flex: p => ( 1.36 - p[ 1 ] ) / 0.2 }, () => {

				kit.prism( 'x', [ [ - 3.895, 1.372 ], [ - 3.925, 1.355 ], [ - 3.895, 1.125 ], [ - 3.875, 1.125 ], [ - 3.895, 1.35 ] ], 1.03, 1.875, { bevel: 0.004, lod: 2, cell: 0.17 } );
				kit.prism( 'x', [ [ - 3.92, 1.355 ], [ - 3.505, 1.436 ], [ - 3.505, 1.16 ], [ - 3.62, 1.16 ], [ - 3.89, 1.125 ] ], 1.853, 1.875, { bevel: 0.004, lod: 2, cell: 0.17 } );
				kit.with( { mat: 'paint' }, () => { kit.boltRow( [ 1.12, 1.33, - 3.922 ], [ 1.78, 1.33, - 3.922 ], 5, [ 0, 0.13, - 0.99 ], 0.0105 ); kit.hinge( [ 1.1, 1.372, - 3.885 ], [ 1.8, 1.372, - 3.885 ], 0.012, 5 ); } );

			} ) );
			kit.stump( fender, () => { kit.with( { mat: 'skirt' }, () => { for ( const [ x, w, d ] of [ [ 1.13, 0.05, 0.05 ], [ 1.31, 0.03, 0.03 ], [ 1.52, 0.06, 0.075 ], [ 1.74, 0.035, 0.04 ] ] ) kit.plate( [ [ x - w, 1.35, - 3.915 ], [ x + w, 1.35, - 3.915 ], [ x + w * 0.6, 1.35 - d, - 3.93 ], [ x - w * 0.8, 1.35 - d * 0.6, - 3.9 ] ], 0.006, { bevel: 0, lod: 1 } ); } ); kit.rod( [ 1.12, 1.368, - 3.895 ], [ 1.62, 1.36, - 3.9 ], 0.01, { mat: 'steel', lod: 1 } ); } );
			kit.with( { mat: 'skirt' }, () => { kit.prism( 'x', [ [ - 3.92, 1.362 ], [ - 1.762, 1.768 ], [ - 1.762, 1.735 ], [ - 3.92, 1.33 ] ], 1.69, 1.866, { bevel: 0.006, lod: 3, cell: 0.4 } ); } );
			// indicator with a round lens, mirror on its folding arm
			on( 1.42, - 3.62, () => { kit.box( [ - 0.045, 0, - 0.03 ], [ 0.045, 0.02, 0.06 ], { bevel: 0.004 } ); kit.box( [ - 0.012, 0.02, - 0.005 ], [ 0.012, 0.06, 0.03 ], { bevel: 0.003, lod: 0 } ); kit.at( [ 0, 0.1, 0.01 ], () => { kit.lathe( [ [ 0.05, 0 ], [ 0.05, 0.044 ], [ - 0.02, 0.05 ], [ - 0.024, 0.045 ] ], { mat: 'black' } ); kit.lathe( [ [ - 0.02, 0.045 ], [ - 0.034, 0.026 ], [ - 0.037, 0 ] ], { mat: 'amber', face: - 1, crease: 60, lod: 1 } ); } ); } );
			on( 1.52, - 3.2, () => { kit.box( [ - 0.04, 0, - 0.05 ], [ 0.04, 0.05, 0.05 ], { bevel: 0.006 } ); kit.tube( [ [ 0, 0.05, 0 ], [ 0.01, 0.2, 0.03 ], [ 0.1, 0.27, 0.05 ] ], 0.011, { mat: 'black', round: 0.05, lod: 1 } ); kit.at( [ 0.13, 0.29, 0.05 ], { pitch: 0.17, yaw: - 0.2 }, () => { kit.prism( 'z', [ [ - 0.09, - 0.04 ], [ - 0.07, - 0.06 ], [ 0.07, - 0.06 ], [ 0.09, - 0.04 ], [ 0.09, 0.06 ], [ 0.07, 0.08 ], [ - 0.07, 0.08 ], [ - 0.09, 0.06 ] ], - 0.012, 0.012, { mat: 'black', bevel: 0.004 } ); } ); } );

		} );

		// spare parts of the towing gear between the cleats
		on( 0, - 3.46, () => {

			for ( const z of [ - 0.12, 0.1 ] ) { kit.rod( [ - 0.31, 0.045, z ], [ 0.31, 0.045, z ], 0.026, { seg: 10, lod: 1 } ); for ( const x of [ - 0.27, - 0.1, 0.1, 0.27 ] ) kit.box( [ x - 0.028, 0, z - 0.04 ], [ x + 0.028, 0.078, z + 0.04 ], { bevel: 0.006, lod: 1 } ); }
			for ( const x of [ - 0.055, 0.055 ] ) kit.prism( 'x', [ [ - 0.06, 0 ], [ - 0.03, 0.15 ], [ 0.0, 0.17 ], [ 0.03, 0.15 ], [ 0.07, 0 ] ], x - 0.013, x + 0.013, { bevel: 0.005, lod: 1 } );
			kit.box( [ - 0.2, 0, - 0.02 ], [ 0.2, 0.035, 0.03 ], { bevel: 0.006, lod: 1 } );

		} );
		on( 0, - 3.7, () => { kit.box( [ - 0.09, 0, - 0.06 ], [ 0.09, 0.05, 0.06 ], { bevel: 0.01 } ); kit.rod( [ - 0.11, 0.055, 0 ], [ 0.11, 0.055, 0 ], 0.022, { seg: 10, mat: 'steel' } ); } );
		// covers and seams on the upper glacis
		for ( const [ x0, x1, z0, z1 ] of [ [ - 1.45, - 0.42, - 2.95, - 2.2 ], [ - 0.3, - 0.02, - 2.95, - 2.45 ] ] ) kit.stand( [ ( x0 + x1 ) / 2, glacisY( ( z0 + z1 ) / 2 ), ( z0 + z1 ) / 2 ], GLACIS, () => { const a = ( x1 - x0 ) / 2, b = ( z1 - z0 ) / 2; kit.box( [ - a, - 0.004, - b ], [ a, 0.012, b ], { mat: 'walk', bevel: 0.004, open: [ 'bottom' ], lod: 1 } ); for ( const s of [ - 1, 1 ] ) kit.boltRow( [ - a + 0.05, 0.012, s * ( b - 0.05 ) ], [ a - 0.05, 0.012, s * ( b - 0.05 ) ], Math.max( 2, Math.round( a * 9 ) ), UP, 0.01, { mat: 'walk' } ); } );
		plateNumber( kit, [ 0.12, 1.2, - 3.816 ], [ 0, - 0.275, - 0.961 ], 0.46, 0.105, 1 );

	} );

}

const NUMBERS = [ '509479', '810865' ];
/** Number plate: black on white, one or two lines, standing on a surface. The same vehicle has the same number in front and behind. */
function plateNumber( kit, at, normal, w, h, lines ) {

	kit.stand( at, normal, () => {

		kit.box( [ - w / 2, 0, - h / 2 ], [ w / 2, 0.006, h / 2 ], { mat: 'white', bevel: 0.002, cell: 0, lod: 1 } );
		kit.variant( NUMBERS.length, i => { const t = NUMBERS[ i ], s = h / lines * 0.68; kit.at( [ 0, 0.004, 0 ], () => { if ( lines === 1 ) kit.digits( t, s, { lod: 0 } ); else { kit.at( [ w * 0.14, 0, - h * 0.23 ], () => kit.digits( t.slice( 0, 2 ), s, { lod: 0 } ) ); kit.at( [ 0, 0, h * 0.23 ], () => kit.digits( t.slice( 2 ), s, { lod: 0 } ) ); } } ); }, null, 'plate' );

	}, UP );

}

/** Engine deck: two big round grilles over the fans, intake grilles, bolted covers, cleaning rods along the edges. */
function deck( kit ) {

	const y = 1.87;
	kit.on( 'hull', () => {

		const cover = ( x0, z0, x1, z1 ) => { kit.box( [ x0, y - 0.004, z0 ], [ x1, y + 0.012, z1 ], { mat: 'walk', bevel: 0.004, open: [ 'bottom' ], lod: 1 } ); const n = Math.max( 2, Math.round( ( x1 - x0 ) / 0.24 ) ), m = Math.max( 2, Math.round( ( z1 - z0 ) / 0.24 ) ); for ( const z of [ z0 + 0.035, z1 - 0.035 ] ) kit.boltRow( [ x0 + 0.04, y + 0.012, z ], [ x1 - 0.04, y + 0.012, z ], n, UP, 0.0095, { mat: 'walk', washer: false } ); for ( const x of [ x0 + 0.035, x1 - 0.035 ] ) kit.boltRow( [ x, y + 0.012, z0 + 0.2 ], [ x, y + 0.012, z1 - 0.2 ], m, UP, 0.0095, { mat: 'walk', washer: false } ); };
		cover( - 1.12, 1.62, 1.12, 2.52 ); cover( - 1.62, 2.62, - 1.16, 3.72 ); cover( 1.16, 2.62, 1.62, 3.72 );
		kit.both( s => {

			kit.at( [ 0.56, y, 3.17 ], () => kit.stamp( 'fan', () => { fan( kit, 0.46, { rings: 11, spokes: 4, mat: 'walk' } ); kit.boltRing( [ 0, 0.038, 0 ], UP, 0.48, 14, 0.009 ); } ) );
			kit.at( [ 1.4, y, 2.08 ], () => { kit.grille( 0.36, 0.82, 15, { h: 0.032, tilt: 0.6, rim: 0.035, posts: 1, mat: 'walk' } ); kit.patch( [ [ - 0.18, 0.02, 0.41 ], [ 0.18, 0.02, 0.41 ], [ 0.18, 0.02, - 0.41 ], [ - 0.18, 0.02, - 0.41 ] ], UP, { mat: 'mesh' } ); } );
			for ( const z of [ 1.9, 2.3 ] ) kit.handle( [ 0.7, y + 0.012, z ], [ 0.9, y + 0.012, z ], [ 0, 0.045, 0 ], 0.009 );
			kit.eye( [ 1.05, y, 3.74 ], UP, 0.05, 0.014, OUT, { lod: 0 } ); kit.eye( [ 1.55, y, 1.42 ], UP, 0.05, 0.014, OUT, { lod: 0 } );
			// filler cap, only on the right: flat, the wedges pass over it
			if ( s > 0 ) kit.at( [ 1.28, y, 1.36 ], () => { kit.lathe( [ [ - 0.01, 0.2 ], [ 0.006, 0.2 ], [ 0.01, 0.19 ], [ 0.01, 0 ] ], { axis: 'y', lod: 1 } ); kit.boltRing( [ 0, 0.01, 0 ], UP, 0.16, 8, 0.009, { washer: false } ); } );

		} );
		// rods and pipes for cleaning the gun, strapped along the rear edge
		kit.with( { mat: 'dark' }, () => { for ( const [ x0, x1, z, r ] of [ [ - 1.5, 0.5, 3.79, 0.02 ], [ - 1.45, 0.42, 3.745, 0.016 ], [ 0.62, 1.55, 3.79, 0.02 ] ] ) kit.rod( [ x0, y + r, z ], [ x1, y + r, z ], r, { seg: 8, lod: 1 } ); } );
		for ( const x of [ - 1.3, - 0.45, 0.3, 0.8, 1.42 ] ) kit.box( [ x - 0.022, y, 3.72 ], [ x + 0.022, y + 0.045, 3.815 ], { bevel: 0.005, lod: 0 } );
		// bracket of the travel lock and the lamp cover in the middle of the rear edge
		kit.box( [ - 0.16, y, 3.7 ], [ 0.16, y + 0.05, 3.84 ], { bevel: 0.012, lod: 1 } ); kit.boltRow( [ - 0.12, y + 0.05, 3.77 ], [ 0.12, y + 0.05, 3.77 ], 3, UP, 0.0115 );

	} );

}

/** Stern: louvres over the whole width, lamps at their ends, round exhaust grilles, convoy cross, number plate, tow gear, flaps. */
function stern( kit ) {

	kit.on( 'hull', () => {

		const louvre = y => kit.stand.bind( kit, [ 0, y, rearZ( y ) ], REAR );
		louvre( 1.635 )( () => { kit.with( { heat: { engine: 0.72 } }, () => { kit.with( { soot: 0.12 }, () => kit.grille( 3.32, 0.4, 13, { h: 0.036, tilt: - 0.52, rim: 0.03, bar: 0.0035, posts: 5 } ) ); kit.with( { soot: 0.2 }, () => kit.patch( [ [ - 1.66, 0.026, 0.2 ], [ 1.66, 0.026, 0.2 ], [ 1.66, 0.026, - 0.2 ], [ - 1.66, 0.026, - 0.2 ] ], [ 0, 0.9, - 0.44 ] ) ); } ); }, UP );
		const plate = ( x, y, fn ) => kit.stand( [ x, y, rearZ( y ) ], REAR, fn, UP ), slope = ( x, y, fn ) => kit.stand( [ x, y, lowZ( y ) ], LOW, fn, UP );
		kit.both( s => {

			// side cheeks of the louvres, carrier and lamps below them
			kit.prism( 'x', [ [ 3.8, 1.4 ], [ 3.86, 1.4 ], [ 3.92, 1.86 ], [ 3.8, 1.86 ] ], 1.7, 1.855, { bevel: 0.008, lod: 2 } );
			kit.box( [ 1.05, 1.27, 3.72 ], [ 1.855, 1.385, 3.85 ], { bevel: 0.01, lod: 2 } ); kit.box( [ 1.05, 1.25, 3.84 ], [ 1.855, 1.272, 3.93 ], { bevel: 0.004, lod: 1 } );
			kit.at( [ 1.42, 1.335, 3.855 ], { yaw: Math.PI }, () => { kit.lathe( [ [ 0.03, 0.062 ], [ - 0.03, 0.062 ], [ - 0.034, 0.054 ] ], { mat: 'dark' } ); kit.lathe( [ [ - 0.024, 0.054 ], [ - 0.036, 0.03 ], [ - 0.038, 0 ] ], { mat: 'red', face: - 1, crease: 60, lod: 1 } ); } );
			kit.box( [ 1.52, 1.29, 3.845 ], [ 1.77, 1.375, 3.885 ], { mat: 'dark', bevel: 0.006 } ); kit.box( [ 1.535, 1.3, 3.884 ], [ 1.645, 1.365, 3.893 ], { mat: 'red', bevel: 0.003, lod: 1 } ); kit.box( [ 1.652, 1.3, 3.884 ], [ 1.755, 1.365, 3.893 ], { mat: 'amber', bevel: 0.003, lod: 1 } );
			// exhaust
			plate( 0.73, 1.215, () => kit.with( { heat: { exhaust: 0.75 }, soot: 0.7 }, () => { fan( kit, 0.125, { rings: 4, spokes: 4, h: 0.045, rim: 0.022, mat: 'dark' } ); } ) );
			slope( 0.62, 0.86, () => { kit.lathe( [ [ 0, 0.075 ], [ 0.03, 0.07 ], [ 0.03, 0.055 ] ], { axis: 'y' } ); kit.lathe( [ [ 0.026, 0.056 ], [ 0.034, 0 ] ], { axis: 'y', mat: 'red', lod: 1, face: 1 } ); } );
			kit.shackle( [ 0.86, 0.93, lowZ( 0.93 ) ], LOW, 1.2, UP );
			// flap behind the track: two pale sheets, the lower one hinged to the upper one
			kit.with( { mat: 'flap', burns: true }, () => { kit.plate( [ [ 1.09, 1.02, 3.905 ], [ 1.73, 1.02, 3.905 ], [ 1.73, 1.255, 3.875 ], [ 1.09, 1.255, 3.875 ] ], 0.012, { bevel: 0.003, lod: 3 } ); kit.plate( [ [ 1.09, 0.70, 3.925 ], [ 1.73, 0.70, 3.925 ], [ 1.73, 1.0, 3.91 ], [ 1.09, 1.0, 3.91 ] ], 0.014, { bevel: 0.003, lod: 3 } ); } );
			kit.with( { burns: true }, () => { kit.hinge( [ 1.12, 1.012, 3.912 ], [ 1.7, 1.012, 3.912 ], 0.011, 5 ); kit.boltRow( [ 1.14, 1.225, 3.88 ], [ 1.68, 1.225, 3.88 ], 5, [ 0, 0.12, 0.99 ], 0.0105 ); } );

		} );
		// tow coupling in the middle
		plate( 0, 1.075, () => { kit.box( [ - 0.15, 0, - 0.05 ], [ 0.15, 0.03, 0.06 ], { bevel: 0.008 } ); for ( const x of [ - 0.07, 0.07 ] ) kit.prism( 'x', [ [ - 0.05, 0.02 ], [ 0.05, 0.02 ], [ 0.035, 0.15 ], [ - 0.03, 0.15 ] ], x - 0.017, x + 0.017, { bevel: 0.006 } ); kit.rod( [ - 0.1, 0.11, 0 ], [ 0.1, 0.11, 0 ], 0.02, { mat: 'steel', seg: 10 } ); kit.tube( [ [ 0, 0.1, 0.02 ], [ 0, 0.18, 0.04 ], [ 0, 0.22, 0 ], [ 0, 0.18, - 0.05 ] ], 0.024, { mat: 'dark', seg: 8, round: 0.03 } ); } );
		// convoy cross: white on a black disc
		plate( - 0.08, 1.25, () => { kit.lathe( [ [ 0, 0.105 ], [ 0.012, 0.105 ], [ 0.016, 0.1 ], [ 0.016, 0 ] ], { axis: 'y', mat: 'black', lod: 1 } ); for ( const [ a, b ] of [ [ 0.028, 0.1 ], [ 0.1, 0.028 ] ] ) kit.mark( [ [ - a, - b ], [ a, - b ], [ a, b ], [ - a, b ] ], { mat: 'white', lift: a > b ? 0.019 : 0.018, lod: 1 } ); } );
		plateNumber( kit, [ 0.29, 1.27, rearZ( 1.27 ) + 0.002 ], REAR, 0.3, 0.17, 2 );
		// tactical sign, sockets and the seam of the access plate
		plate( - 0.38, 1.27, () => { for ( const [ a, b ] of [ [ 0.075, 0.045 ], [ 0.045, 0.02 ] ] ) kit.stroke( [ [ - a, - b ], [ a, - b ], [ a, b ], [ - a, b ], [ - a, - b ] ], 0.009, { mat: 'white', lod: 0 } ); } );
		welds( kit, 0.009, [ [ [ - 1, 1.052, 3.802 ], [ 1, 1.052, 3.802 ] ] ] );
		slope( 0, 0.76, () => { kit.box( [ - 0.3, 0, - 0.12 ], [ 0.3, 0.012, 0.12 ], { bevel: 0.004 } ); for ( const z of [ - 0.09, 0.09 ] ) kit.boltRow( [ - 0.26, 0.012, z ], [ 0.26, 0.012, z ], 6, UP, 0.012 ); } );

	} );

}

/** Boxes above the tracks, the long hinge rod that reads as a rib, swing-up skirts below it, wire stirrups. The skirts take their outline from the definition. */
function sides( def, kit ) {

	const plate = id => def.armor.find( p => p.id === id ).verts, side = v => v.map( p => [ p[ 2 ], p[ 1 ] ] );
	kit.on( 'hull', () => kit.both( s => {

		// boxes on the sponsons, flush with the skirts: tool lockers and air intakes
		kit.prism( 'x', [ [ - 1.752, 1.575 ], [ 3.845, 1.575 ], [ 3.87, 1.86 ], [ 1.155, 1.86 ], [ 0.72, 1.74 ], [ - 1.752, 1.74 ] ], 1.7, 1.855, { bevel: 0.012, lod: 3, cell: 0.38 } );
		for ( const [ z0, z1 ] of [ [ 1.95, 2.75 ], [ 2.95, 3.55 ] ] ) {

			const a = 0.06, y0 = 1.62, y1 = 1.82; kit.tube( [ [ z0 + a, y0 ], [ z1 - a, y0 ], [ z1, y0 + a ], [ z1, y1 - a ], [ z1 - a, y1 ], [ z0 + a, y1 ], [ z0, y1 - a ], [ z0, y0 + a ] ].map( ( [ z, y ] ) => [ 1.855, y, z ] ), 0.0045, { closed: true, seg: 4, lod: 0 } );
			kit.handle( [ 1.855, 1.735, ( z0 + z1 ) / 2 - 0.05 ], [ 1.855, 1.735, ( z0 + z1 ) / 2 + 0.05 ], [ 0.025, 0, 0 ], 0.007 ); for ( const z of [ z0 + 0.12, z1 - 0.12 ] ) { kit.box( [ 1.85, 1.6, z - 0.03 ], [ 1.868, 1.655, z + 0.03 ], { bevel: 0.004, lod: 0 } ); kit.bolt( [ 1.868, 1.63, z ], OUT, 0.01 ); }

		}
		kit.stand( [ 1.855, 1.7, 1.27 ], OUT, () => { kit.box( [ - 0.13, 0, - 0.105 ], [ 0.13, 0.004, 0.105 ], { mat: 'inside', bevel: 0, lod: 2 } ); for ( let i = 0; i < 9; i ++ ) { const x = - 0.12 + i * 0.03; kit.box( [ x - 0.0055, 0, - 0.105 ], [ x + 0.0055, 0.014, 0.105 ], { bevel: 0, cell: 0, lod: 1 } ); } }, UP );
		for ( const z of [ - 1.68, - 0.72, 0.31, 1.02 ] ) kit.boltRow( [ 1.855, 1.61, z ], [ 1.855, 1.7, z ], 2, OUT, 0.01 );
		welds( kit, 0.005, [ [ [ 1.856, 1.585, - 0.2 ], [ 1.856, 1.735, - 0.2 ] ], [ [ 1.856, 1.585, 1.75 ], [ 1.856, 1.855, 1.75 ] ] ] );

		// the rod
		kit.rod( [ 1.872, 1.565, - 1.73 ], [ 1.872, 1.565, 3.82 ], 0.02, { seg: 10, lod: 2, mat: 'skirt' } );
		for ( const z of [ - 1.5, - 0.72, 0.31, 1.34, 2.36, 3.3 ] ) { kit.box( [ 1.85, 1.538, z - 0.05 ], [ 1.895, 1.59, z + 0.05 ], { bevel: 0.006, lod: 1 } ); kit.bolt( [ 1.895, 1.564, z - 0.028 ], OUT, 0.01 ); kit.bolt( [ 1.895, 1.564, z + 0.028 ], OUT, 0.01 ); }

		// two thick armoured skirts in front, five of sheet behind them. They hang from the rod: sheet gives way below, the thick ones less
		const hang = i => 'skirt_' + lr( s ) + [ 0, 1, 2, 3, 3, 4, 4, 5 ][ i ], give = i => ( { flex: p => ( i < 3 ? 0.95 : 1 ) * ( 1.55 - p[ 1 ] ) / 0.56 } );
		for ( let i = 1; i <= 7; i ++ ) kit.piece( hang( i ), () => kit.with( { mat: 'skirt', ...give( i ) }, () => {

			const v = plate( \`skirt_\${ i }_r\` ), x = v[ 0 ][ 0 ], heavy = i < 3; let o = side( v );
			if ( i === 1 ) { o = clip( o, - 0.18932, 1, glacisY( 0 ) ); o = clip( o, - 0.75, - 1, 0.75 * 3.5 - 1.1 ); }   // under the edge of the glacis, front corner cut off
			if ( i === 7 ) o = clip( o, 0.59, - 1, 0.59 * 3.1 - 0.95 );                                                         // rear corner cut away from the sprocket
			kit.prism( 'x', o, x - ( heavy ? 0.07 : 0.02 ), x, { bevel: heavy ? 0.01 : 0.005, lod: 3, cell: 0.17 } );
			const z0 = Math.min( ...o.map( p => p[ 0 ] ) ), z1 = Math.max( ...o.map( p => p[ 0 ] ) ), top = z => i === 1 ? Math.min( 1.56, glacisY( z ) ) : 1.56;
			if ( heavy ) for ( const z of [ z0 + 0.09, z1 - 0.09 ] ) for ( const y of [ i === 1 && z < - 3.3 ? 1.16 : 1.03, top( z ) - 0.07 ] ) kit.bolt( [ x, y, z ], OUT, 0.019 );
			else { kit.boltRow( [ x, 1.51, z0 + 0.08 ], [ x, 1.51, z1 - 0.08 ], 5, OUT, 0.0095, { washer: false } ); if ( i < 7 ) kit.boltRow( [ x, 0.985, z0 + 0.06 ], [ x, 0.985, z1 - 0.06 ], 7, OUT, 0.007, { washer: false } ); kit.handle( [ x, 1.17, z1 - 0.16 ], [ x, 1.3, z1 - 0.13 ], [ 0.022, 0, 0 ], 0.007 ); }

		} ) );
		// upper row of the armoured skirts, along the slope of the glacis; the last bit of side above the sprocket
		kit.piece( hang( 2 ), () => { kit.prism( 'x', [ [ - 2.79, 1.572 ], [ - 1.765, 1.572 ], [ - 1.765, 1.764 ], [ - 2.79, 1.574 ] ], 1.805, 1.875, { bevel: 0.008, lod: 3 } ); for ( const [ y, z ] of [ [ 1.61, - 2.4 ], [ 1.61, - 1.85 ], [ 1.7, - 1.85 ] ] ) kit.bolt( [ 1.875, y, z ], OUT, 0.019 ); } );
		kit.piece( hang( 7 ), () => kit.with( give( 7 ), () => { kit.box( [ 1.835, 1.29, 3.4 ], [ 1.855, 1.56, 3.845 ], { bevel: 0.005, lod: 2, mat: 'skirt', cell: 0.17 } ); kit.boltRow( [ 1.855, 1.51, 3.46 ], [ 1.855, 1.51, 3.78 ], 3, OUT, 0.0095 ); } ) );
		// what stays on the hull: arms the thick ones swung on, scraps of sheet under the bolts of the light ones
		for ( const [ i, a, b ] of [ [ 1, - 3.42, - 2.7 ], [ 2, - 2.54, - 1.83 ] ] ) kit.stump( hang( i ), () => { for ( const z of [ a + 0.08, b - 0.08 ] ) { const y = Math.min( 1.53, glacisY( z ) - 0.05 ); kit.box( [ 1.76, y - 0.1, z - 0.03 ], [ 1.8, y + 0.02, z + 0.03 ], { mat: 'dark', bevel: 0.006, lod: 2 } ); kit.tube( [ [ 1.79, y - 0.07, z ], [ 1.83, y - 0.1, z + 0.02 ], [ 1.845, y - 0.17, z + 0.05 ] ], 0.014, { mat: 'steel', round: 0.03, seg: 6, lod: 1 } ); } } );
		for ( const [ i, a, b, n ] of [ [ 3, - 1.7, 0.27, 9 ], [ 5, 0.36, 2.33, 9 ], [ 7, 2.42, 3.8, 6 ] ] ) kit.stump( hang( i ), () => scraps( kit, 1.85, 1.555, a, b, n ) );

		// stirrups of bent wire hanging from the skirts
		for ( const [ z, w, i ] of [ [ - 0.45, 1, 4 ], [ 1.34, 1, 5 ] ] ) kit.piece( hang( i ), () => kit.with( give( i ), () => { for ( const k of [ - 1, 1 ] ) { kit.tube( [ [ 1.845, 0.965, z + k * 0.36 * w ], [ 1.85, 0.935, z + k * 0.35 * w ], [ 1.86, 0.765, z + k * 0.14 * w ], [ 1.86, 0.765, z ] ], 0.0095, { round: 0.03, lod: 2, seg: 6 } ); kit.rod( [ 1.86, 0.765, z + k * 0.14 * w ], [ 1.848, 0.965, z + k * 0.14 * w ], 0.0095, { lod: 2, seg: 6 } ); } } ) );
		kit.piece( hang( 2 ), () => kit.with( give( 2 ), () => kit.tube( [ [ 1.86, 0.97, - 2.35 ], [ 1.87, 0.86, - 2.29 ], [ 1.87, 0.86, - 2.03 ], [ 1.86, 0.97, - 1.97 ] ], 0.0095, { round: 0.03, lod: 1 } ) ) );

	} ) );

}

function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, T = 0.07, teeth = teethOf( def );
	// dished discs with a long hub that stands out as far as the tyre
	const face = ( r, k ) => [ [ 0.004, r ], [ 0.004, r - 0.02 ], [ 0.03, r - 0.032 ], [ 0.084, r - 0.032 - 0.075 * k ], [ 0.088, 0.108 ], [ - 0.028, 0.08 ], [ - 0.036, 0.066 ], [ - 0.036, 0 ] ];
	kit.runningGear( { teeth, wheel: { mat: 'wheel', gap: 0.11, rim: 0.302, bolts: [ 8, 0.14, 0.0145 ], face: face( 0.302, 1 ) }, sprocket: { mat: 'wheel', ringMat: 'steel', thick: 0.045, rings: 0.262, hub: 0.12, bolts: 12 }, idler: { rim: 0.262, face: face( 0.262, 0.85 ), bolts: null } } );
	// red grease caps, holes and yellow mark of the drive wheel
	const X = W * 0.46 + 0.036, spot = ( x, r, mat ) => kit.with( { spins: true, ao: 0.9 }, () => kit.lathe( [ [ x, r ], [ x + 0.004, r * 0.6 ], [ x + 0.004, 0 ] ], { axis: 'x', mat, face: 1, lod: 1, seg: 10 } ) );
	def.wheels.forEach( ( w, i ) => kit.on( \`wheel_\${ i }\`, () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => spot( X + 0.006, 0.024, 'red' ) ) ) ) );
	def.sprocket.forEach( w => kit.on( w.x < 0 ? 'sprocket_l' : 'sprocket_r', () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => { spot( 0.337, 0.03, 'yellow' ); for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * Math.PI * 2; kit.at( [ 0, Math.cos( a ) * 0.192, Math.sin( a ) * 0.192 ], () => kit.with( { spins: true }, () => kit.lathe( [ [ 0.2875, 0.037 ], [ 0.2875, 0 ] ], { axis: 'x', mat: 'inside', face: 1, lod: 1, seg: 10 } ) ) ); } } ) ) ) );

	kit.track( { thick: T, teeth, link: () => {

		// Diehl type: two rubber-shod blocks on two pins, joined in the middle and at both ends. About 130 triangles, it is drawn 160 times
		for ( const x of [ - 0.148, 0.148 ] ) {

			const inner = x < 0 ? 'right' : 'left';
			kit.block( [ x, 0, 0 ], [ 0.236, 0.034, 0.16 ], { mat: 'track', bevel: 0, cell: 0, lod: 0, open: [ inner ] } );
			kit.box( [ x - 0.108, 0.014, - 0.068 ], [ x + 0.108, T / 2 + 0.004, 0.068 ], { mat: 'pad', bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 0 } );
			kit.box( [ x - 0.108, - T / 2, - 0.07 ], [ x + 0.108, - 0.014, 0.07 ], { mat: 'pad', bevel: 0, cell: 0, open: [ 'top' ], lod: 0 } );
			kit.box( [ x - 0.114, - T / 2, - 0.076 ], [ x + 0.114, T / 2 + 0.004, 0.076 ], { mat: 'pad', bevel: 0, cell: 0, from: 1, lod: 1 } );

		}
		for ( const x of [ - W / 2 + 0.02, W / 2 - 0.02 ] ) kit.block( [ x, 0, P / 2 ], [ 0.04, 0.05, 0.096 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0, open: [ x < 0 ? 'right' : 'left' ] } );
		kit.block( [ 0, 0, P / 2 ], [ 0.054, 0.05, 0.088 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0, open: [ 'left', 'right' ] } );
		kit.prism( 'x', [ [ P / 2 - 0.04, - 0.02 ], [ P / 2 + 0.04, - 0.02 ], [ P / 2 + 0.018, - T / 2 - 0.075 ], [ P / 2 - 0.018, - T / 2 - 0.075 ] ], - 0.022, 0.022, { mat: 'steel', bevel: 0, cell: 0, open: [ 'side0' ], lod: 1 } );

	} } );

}

function turret( kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => ! /^(ring|port|hatch|wedge|module|emes|peri|bin)/.test( p.id ), { bevel: 0.014, cell: 0.24, lod: 3, matOf: p => /^(roof|bustle_roof|blowout)/.test( p.id ) ? 'crown' : /floor/.test( p.id ) ? 'under' : 'paint' } );
		kit.with( { mat: 'dark', ao: 0.4 }, () => kit.lathe( [ [ - 0.01, 1.0 ], [ 0.132, 1.0 ] ], { axis: 'y', lod: 2 } ) ); kit.with( { mat: 'inside' }, () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 1.0 ] ], { axis: 'y', lod: 1, face: - 1 } ) );
		kit.cavity( [ - 1.28, 0.16, - 0.2 ], [ 1.28, 0.855, 1.3 ], { open: [ 'top' ] } );
		// opening for the gun
		kit.with( { mat: 'inside' }, () => { const b = - 1.0, f = - 1.245, a = 0.398, lo = 0.135, hi = 0.82; kit.polys( [ { v: [ [ - a, hi, b ], [ a, hi, b ], [ a, lo, b ], [ - a, lo, b ] ] }, { v: [ [ - a, lo, b ], [ - a, lo, f ], [ - a, hi, f ], [ - a, hi, b ] ] }, { v: [ [ a, hi, b ], [ a, hi, f ], [ a, lo, f ], [ a, lo, b ] ] }, { v: [ [ - a, lo, f ], [ - a, lo, b ], [ a, lo, b ], [ a, lo, f ] ] } ].map( q => ( { v: q.v.slice().reverse() } ) ), { bevel: 0, cell: 0, lod: 2 } ); } );
		kit.both( s => {

			welds( kit, 0.009, [ [ [ 1.362, 0.14, 1.35 ], [ 1.362, 0.865, 1.35 ] ], [ [ 1.362, 0.868, 0.5 ], [ 1.362, 0.868, 1.35 ], [ 1.206, 0.868, 2.85 ] ], [ [ 0.42, 0.832, - 1.235 ], [ 0.42, 0.872, - 0.25 ] ] ] );
			// brackets under the roof edge
			for ( const z of [ 0.62, 1.02 ] ) kit.box( [ 1.355, 0.76, z - 0.012 ], [ 1.395, 0.85, z + 0.012 ], { bevel: 0.004, lod: 1 } );
			const smoke = 'smoke_' + lr( s ); kit.piece( smoke, () => kit.with( { flex: p => ( p[ 0 ] - wallX( p[ 2 ] ) ) / 0.16 }, () => mortars( kit ) ) );
			// loose, the two shelves are held together by the straps behind them; on the wall stay the feet of the brackets and the firing leads
			kit.piece( smoke, () => kit.stump( smoke, () => { for ( const z of [ 1.6, 1.83 ] ) kit.box( [ wallX( z ) - 0.004, 0.2, z - 0.02 ], [ wallX( z ) + 0.008, 0.575, z + 0.02 ], { mat: 'dark', bevel: 0, lod: 2 } ); }, 2 ) );
			kit.stump( smoke, () => { for ( const [ y, m ] of [ [ 0.33, 1.45 ], [ 0.62, 1.98 ] ] ) for ( const z of [ m - 0.24, m + 0.24 ] ) { const x = wallX( z ); kit.box( [ x - 0.005, y - 0.16, z - 0.03 ], [ x + 0.012, y - 0.08, z + 0.03 ], { mat: 'dark', bevel: 0.003, lod: 1 } ); kit.tube( [ [ x, y - 0.03, z + 0.08 ], [ x + 0.05, y - 0.05, z + 0.09 ], [ x + 0.055, y - 0.17, z + 0.11 + 0.04 * wobble( z * 9, y ) ] ], 0.008, { mat: 'black', round: 0.03, seg: 5, lod: 1 } ); } } );

		} );
		for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 1.361, 0.58, 0.71 ], [ s, 0, 0 ], () => cross_( kit, 0.155 ), UP );

	} );

}

/** Iron cross as painted today: black arms that flare, white lines along their sides only. r = half its size. Standing. */
function cross_( kit, r ) {

	for ( let k = 0; k < 4; k ++ ) kit.at( [ 0, 0, 0 ], { yaw: k * Math.PI / 2 }, () => {

		kit.mark( [ [ - 0.12, 0 ], [ - 0.15, - 0.4 ], [ - 0.22, - 0.7 ], [ - 0.36, - 1 ], [ 0.36, - 1 ], [ 0.22, - 0.7 ], [ 0.15, - 0.4 ], [ 0.12, 0 ] ].map( ( [ x, z ] ) => [ x * r, z * r ] ), { lod: 2, lift: 0.003 + k * 0.0004 } );
		for ( const s of [ - 1, 1 ] ) kit.stroke( [ [ 0.17, - 0.24 ], [ 0.2, - 0.48 ], [ 0.27, - 0.74 ], [ 0.42, - 1 ] ].map( ( [ x, z ] ) => [ s * x * r, z * r ] ), 0.11 * r, { mat: 'white', lift: 0.006, lod: 2 } );

	} );

}

/** Eight smoke mortars a side: the front four on the lower shelf, the rear four on the upper one, all looking forwards and up. */
function mortars( kit ) {

	const cup = () => kit.stamp( 'mortar', () => {

		// foot, clamp and the short tube with its rubber lid
		kit.box( [ - 0.035, - 0.075, 0.0 ], [ 0.02, 0.02, 0.1 ], { bevel: 0.006, lod: 0 } );
		kit.at( [ 0.02, 0.0, 0.03 ], { pitch: 0.78 }, () => { kit.lathe( [ [ 0.09, 0 ], [ 0.09, 0.03 ], [ 0.065, 0.046 ], [ - 0.03, 0.046 ], [ - 0.034, 0.055 ], [ - 0.062, 0.055 ], [ - 0.066, 0.049 ], [ - 0.13, 0.049 ] ], { crease: 40, lod: 2, seg: 10 } ); kit.lathe( [ [ - 0.125, 0.052 ], [ - 0.15, 0.053 ], [ - 0.162, 0.042 ], [ - 0.168, 0 ] ], { mat: 'black', lod: 2, seg: 10 } ); kit.box( [ - 0.012, 0.05, - 0.07 ], [ 0.012, 0.072, - 0.03 ], { bevel: 0.003, lod: 0 } ); } );

	} );
	for ( const [ y, z0, n, gap ] of [ [ 0.33, 1.15, 4, 0.2 ], [ 0.62, 1.66, 4, 0.215 ] ] ) {

		const z1 = z0 + ( n - 1 ) * gap, m = ( z0 + z1 ) / 2, x = z => wallX( z );
		// shelf with two brackets
		kit.polys( [ { v: [ [ x( z0 ) - 0.01, y - 0.062, z0 - 0.12 ], [ x( z0 ) + 0.115, y - 0.062, z0 - 0.12 ], [ x( z1 ) + 0.115, y - 0.062, z1 + 0.14 ], [ x( z1 ) - 0.01, y - 0.062, z1 + 0.14 ] ].reverse() }, { v: [ [ x( z0 ) - 0.01, y - 0.078, z0 - 0.12 ], [ x( z0 ) + 0.115, y - 0.078, z0 - 0.12 ], [ x( z1 ) + 0.115, y - 0.078, z1 + 0.14 ], [ x( z1 ) - 0.01, y - 0.078, z1 + 0.14 ] ] }, { v: [ [ x( z0 ) + 0.115, y - 0.078, z0 - 0.12 ], [ x( z0 ) + 0.115, y - 0.062, z0 - 0.12 ], [ x( z1 ) + 0.115, y - 0.062, z1 + 0.14 ], [ x( z1 ) + 0.115, y - 0.078, z1 + 0.14 ] ] }, { v: [ [ x( z0 ) - 0.01, y - 0.078, z0 - 0.12 ], [ x( z0 ) - 0.01, y - 0.062, z0 - 0.12 ], [ x( z0 ) + 0.115, y - 0.062, z0 - 0.12 ], [ x( z0 ) + 0.115, y - 0.078, z0 - 0.12 ] ] }, { v: [ [ x( z1 ) + 0.115, y - 0.078, z1 + 0.14 ], [ x( z1 ) + 0.115, y - 0.062, z1 + 0.14 ], [ x( z1 ) - 0.01, y - 0.062, z1 + 0.14 ], [ x( z1 ) - 0.01, y - 0.078, z1 + 0.14 ] ] } ], { bevel: 0.003, cell: 0, lod: 2 } );
		for ( const z of [ m - 0.24, m + 0.24 ] ) kit.prism( 'z', [ [ x( z ) - 0.01, y - 0.17 ], [ x( z ) + 0.1, y - 0.076 ], [ x( z ) - 0.01, y - 0.076 ] ], z - 0.008, z + 0.008, { bevel: 0.002, cell: 0, lod: 1 } );
		// the fan opens forwards: the first tube looks ahead, the last one almost sideways
		for ( let i = 0; i < n; i ++ ) { const z = z0 + i * gap; kit.at( [ x( z ) + 0.06, y + 0.012, z ], { yaw: - 0.2 - i * 0.13 }, cup ); }

	}

}

/** Add-on armour: hollow wedges in front of the turret face and the modules behind them, with an open joint between the two. */
function wedges( def, kit ) {

	const pick = ( re, dz ) => def.armor.filter( p => re.test( p.id ) ).map( p => ( { id: p.id, v: p.verts.map( q => [ q[ 0 ], q[ 1 ], dz && q[ 2 ] > - 1 && q[ 2 ] < - 0.9 ? q[ 2 ] + dz : q[ 2 ] ] ) } ) );
	const dark = id => /lower|bottom/.test( id );
	kit.on( 'turret', () => {

		for ( const s of [ 'r', 'l' ] ) {

			// both bodies step back 1.4 cm from the joint; the plates that face the ground get a fixed, low light: the baked one is pitch black there
			const tip = { flex: p => ( - 1.35 - p[ 2 ] ) / 0.95 }, w = pick( new RegExp( \`^wedge_\\\\w+_\${ s }$\` ), - 0.014 ), m = pick( new RegExp( \`^module_\\\\w+_\${ s }$\` ), 0.014 );
			kit.piece( 'wedge_' + s, () => kit.with( tip, () => {

				kit.polys( w.filter( p => ! dark( p.id ) ).map( p => ( { v: p.v, mat: /upper/.test( p.id ) ? 'crown' : 'paint' } ) ), { bevel: 0.012, cell: 0.24, lod: 3 } );
				kit.with( { mat: 'under', ao: 0.34 }, () => kit.polys( w.filter( p => dark( p.id ) ).map( p => ( { v: p.v } ) ), { bevel: 0.012, cell: 0.3, lod: 3 } ) );

			} ) );
			kit.polys( m.map( p => ( { v: p.v, mat: dark( p.id ) ? 'under' : 'paint' } ) ), { bevel: 0.012, cell: 0.24, lod: 3 } );
			// black insides close the open ends
			const g = s === 'r' ? 1 : - 1, wall = v => ( { v: g > 0 ? v : v.slice().reverse() } );
			kit.piece( 'wedge_' + s, () => kit.with( { mat: 'inside' }, () => kit.polys( [ wall( [ [ g * 1.565, 0.135, - 0.955 ], [ g * 1.515, 0.852, - 0.969 ], [ g * 0.425, 0.852, - 1.262 ], [ g * 0.425, 0.135, - 1.262 ] ] ) ], { bevel: 0, cell: 0, lod: 2 } ) ) );
			kit.with( { mat: 'inside' }, () => kit.polys( [ wall( [ [ g * 1.365, 0.135, - 0.94 ], [ g * 1.365, 0.855, - 0.94 ], [ g * 1.515, 0.84, - 0.934 ], [ g * 1.563, 0.162, - 0.922 ] ] ) ], { bevel: 0, cell: 0, lod: 2 } ) );

		}

		const lowN = unit( cross( [ 1.14, 0, 0.31 ], [ 0, - 0.14, 0.4265 ] ) ), upN = unit( cross( [ 0, 0.587, 1.07 ], [ 1.14, 0, 0.31 ] ) ), under = ( u, t ) => [ 0.42 + 1.14 * u, 0.27 - 0.14 * t, - 2.32 + 0.31 * u + 0.4265 * t ], over = ( u, t ) => [ 0.42 + 1.11 * u, 0.27 + 0.587 * t, - 2.32 + 0.31 * u + 1.07 * t ];
		kit.both( s => {

			kit.piece( 'wedge_' + lr( s ), () => kit.with( { flex: p => ( - 1.35 - p[ 2 ] ) / 0.95 }, () => {

			// the edge: a folded lip, big washers below it, small heads above
			welds( kit, 0.008, [ [ [ 0.43, 0.271, - 2.322 ], [ 1.555, 0.271, - 2.016 ] ] ] );
			for ( let i = 0; i < 6; i ++ ) kit.bolt( under( 0.08 + i * 0.168, 0.3 ), lowN, 0.017, { mat: 'under' } ); for ( let i = 0; i < 5; i ++ ) kit.bolt( over( 0.08 + i * 0.21, 0.07 ), upN, 0.014 );
			for ( const t of [ 0.36, 0.7 ] ) for ( const u of [ 0.05, 0.93 ] ) kit.bolt( over( u, t ), upN, 0.014 );
			for ( let i = 0; i < 4; i ++ ) kit.bolt( over( 0.12 + i * 0.25, 0.94 ), upN, 0.014 );
			// recess in the right-hand underside that clears the driver's view
			if ( s > 0 ) kit.stand( under( 0.55, 0.66 ), lowN, () => { kit.box( [ - 0.23, 0, - 0.12 ], [ 0.23, 0.003, 0.12 ], { mat: 'inside', bevel: 0, lod: 1 } ); for ( const [ a, b ] of [ [ [ - 0.245, 0, - 0.135 ], [ 0.245, 0.012, - 0.12 ] ], [ [ - 0.245, 0, - 0.12 ], [ - 0.23, 0.012, 0.12 ] ], [ [ 0.23, 0, - 0.12 ], [ 0.245, 0.012, 0.12 ] ] ] ) kit.box( a, b, { bevel: 0.003, cell: 0, lod: 1, mat: 'under' } ); } );

			// outer cheek of the wedge: two lock slots, a hand rail
			const cheek = unit( [ 1, 0.07, 0 ] ), cx = y => 1.57 - ( y - 0.13 ) * 0.07;
			for ( const y of [ 0.3, 0.66 ] ) kit.stand( [ cx( y ), y, - 1.13 ], cheek, () => { kit.mark( [ [ - 0.15, - 0.024 ], [ 0.17, - 0.024 ], [ 0.17, 0.024 ], [ - 0.12, 0.024 ] ], { mat: 'inside', lift: 0.002, lod: 1 } ); for ( const x of [ - 0.03, 0.07 ] ) kit.at( [ x, 0, 0 ], () => kit.lathe( [ [ 0.001, 0.02 ], [ 0.006, 0.014 ], [ 0.006, 0 ] ], { axis: 'y', mat: 'dark', lod: 0 } ) ); }, UP );
			kit.handle( [ cx( 0.48 ), 0.48, - 1.62 ], [ cx( 0.48 ), 0.48, - 1.0 ], [ 0.055, 0, 0 ], 0.013 );
			for ( const [ y, z ] of [ [ 0.2, - 1.0 ], [ 0.2, - 1.45 ], [ 0.42, - 1.0 ], [ 0.55, - 1.42 ], [ 0.79, - 1.0 ], [ 0.27, - 1.75 ] ] ) kit.bolt( [ cx( y ), y, z ], cheek, 0.0135 );

			} ) );
			// the upright face behind a lost wedge: the feet it was bolted to, one bolt drawn out and bent, bright steel where the plates sat
			kit.stump( 'wedge_' + lr( s ), () => { for ( const [ x, y, k ] of [ [ 0.58, 0.24, 0 ], [ 1.2, 0.24, 1 ], [ 0.58, 0.7, 1 ], [ 1.2, 0.7, 0 ] ] ) kit.stand( [ x, y, - 1.262 + ( x - 0.42 ) * 0.2717 ], [ 0.262, 0, - 0.965 ], () => {

				kit.box( [ - 0.075, 0, - 0.055 ], [ 0.075, 0.03, 0.055 ], { mat: 'dark', bevel: 0.008, lod: 2 } ); kit.box( [ - 0.055, 0.03, - 0.014 ], [ 0.055, 0.105, 0.014 ], { mat: 'under', bevel: 0.006, lod: 2 } );
				if ( k ) kit.tube( [ [ 0, 0.075, 0 ], [ 0.02, 0.15, 0.01 ], [ 0.07, 0.19, 0.05 ] ], 0.013, { mat: 'steel', round: 0.03, seg: 6, lod: 1 } ); else kit.plate( [ [ - 0.05, 0.1, 0.0 ], [ 0.045, 0.1, 0.0 ], [ 0.03, 0.2, 0.05 ], [ - 0.035, 0.17, 0.03 ] ], 0.008, { mat: 'paint', bevel: 0, lod: 1 } );

			}, UP ); } );
			// module: rail, bolts, hinges on its rear edge
			const mx = ( y, z ) => 1.567 - ( y - 0.159 ) * 0.07 - ( z + 0.94 ) * 0.035, out = unit( [ 1, 0.07, 0.035 ] );
			kit.handle( [ mx( 0.5, - 0.8 ), 0.5, - 0.8 ], [ mx( 0.5, 0.18 ), 0.5, 0.18 ], [ 0.055, 0, 0 ], 0.013 ); kit.rod( [ mx( 0.5, - 0.3 ) - 0.01, 0.5, - 0.3 ], [ mx( 0.5, - 0.3 ) + 0.055, 0.5, - 0.3 ], 0.01, { lod: 1 } );
			for ( const [ y, z ] of [ [ 0.23, - 0.85 ], [ 0.23, - 0.4 ], [ 0.23, 0.05 ], [ 0.23, 0.32 ], [ 0.77, - 0.85 ], [ 0.77, - 0.4 ], [ 0.77, 0.05 ], [ 0.77, 0.32 ], [ 0.42, 0.34 ] ] ) kit.bolt( [ mx( y, z ), y, z ], out, 0.0135 );
			for ( const y of [ 0.27, 0.68 ] ) { kit.box( [ 1.35, y - 0.05, 0.43 ], [ 1.47, y + 0.05, 0.5 ], { bevel: 0.01, lod: 1 } ); kit.rod( [ 1.43, y - 0.075, 0.5 ], [ 1.43, y + 0.075, 0.5 ], 0.018, { mat: 'steel', seg: 10, lod: 1 } ); }

		} );

	} );

}

function roof( kit ) {

	const y = 0.87;
	kit.bone( 'hatch_loader', { frame: 'turret', kind: 'hatch', axis: OUT, open: 1.85, at: [ - 0.62, 0.9, 0.79 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: OUT, open: 1.85, at: [ 0.62, 0.9, 0.79 ] } );
	kit.on( 'turret', () => {

		// loader: hatch inside a flat ring rail on posts
		kit.at( [ - 0.62, y, 0.42 ], () => {

			kit.hatch( 0.31, { h: 0.045, collar: 0.05, bone: 'hatch_loader', mat: 'crown' } );
			kit.with( { mat: 'dark' }, () => { kit.lathe( [ [ 0.072, 0.47 ], [ 0.086, 0.47 ], [ 0.086, 0.39 ], [ 0.072, 0.39 ] ], { axis: 'y', lod: 2, crease: 40 } ); for ( let i = 0; i < 10; i ++ ) { const a = ( i + 0.5 ) / 10 * Math.PI * 2; kit.rod( [ Math.sin( a ) * 0.43, 0, Math.cos( a ) * 0.43 ], [ Math.sin( a ) * 0.43, 0.075, Math.cos( a ) * 0.43 ], 0.011, { seg: 6, lod: 1 } ); } } );

		} );
		// commander: raised collar with vision blocks, lid with pressed ribs
		kit.at( [ 0.62, y, 0.42 ], () => {

			kit.lathe( [ [ - 0.01, 0.47 ], [ 0.02, 0.47 ], [ 0.03, 0.46 ], [ 0.03, 0.37 ], [ 0.0, 0.37 ] ], { axis: 'y', lod: 2 } ); kit.hatch( 0.31, { h: 0.055, collar: 0.05, bone: 'hatch_commander', mat: 'crown' } );
			for ( const a of [ 0, 0.78, - 0.78, 1.56, - 1.56 ] ) kit.periscope( [ - Math.sin( a ) * 0.42, 0.028, - Math.cos( a ) * 0.42 ], a, { w: 0.2, h: 0.085, d: 0.1, mat: 'dark' } );

		} );
		kit.on( 'hatch_commander', () => kit.at( [ 0.62, y + 0.075, 0.42 ], () => { for ( const a of [ 0.5, 1.55, 2.6 ] ) kit.at( [ 0, 0, 0 ], { yaw: a }, () => kit.box( [ - 0.22, - 0.01, - 0.02 ], [ 0.22, 0.012, 0.02 ], { bevel: 0.008, mat: 'crown', lod: 0 } ) ); } ) );
		kit.on( 'hatch_loader', () => kit.at( [ - 0.62, y + 0.062, 0.42 ], () => kit.box( [ - 0.13, 0, 0.02 ], [ 0.13, 0.03, 0.2 ], { mat: 'black', bevel: 0.01, lod: 0 } ) ) );

		// gunner's sight: the box of the definition, two windows, its armoured doors swung open to both sides
		kit.armour( p => /^emes/.test( p.id ), { bevel: 0.012, lod: 3 } );
		for ( const [ x, w ] of [ [ 0.575, 0.21 ], [ 0.86, 0.19 ] ] ) kit.stand( [ x, 0.975, - 0.951 ], [ 0, 0, - 1 ], () => kit.window( w, 0.2, { rim: 0.022, deep: 0.02 } ), UP );
		for ( const [ x, a ] of [ [ 0.385, 0.1 ], [ 1.035, - 0.1 ] ] ) kit.at( [ x, 0, - 0.945 ], { yaw: a }, () => { kit.box( [ - 0.012, 0.86, - 0.23 ], [ 0.012, 1.135, 0.0 ], { bevel: 0.005, lod: 2, mat: 'dark' } ); kit.box( [ x < 0.5 ? 0.014 : - 0.034, 0.87, - 0.22 ], [ x < 0.5 ? 0.034 : - 0.014, 1.12, - 0.01 ], { bevel: 0.004, lod: 0, mat: 'dark' } ); } );
		for ( const z of [ - 0.89, - 0.34 ] ) kit.boltRow( [ 0.46, 1.12, z ], [ 0.96, 1.12, z ], 5, UP, 0.0115 ); for ( const z of [ - 0.78, - 0.62, - 0.46 ] ) kit.bolt( [ 1.02, 1.04, z ], OUT, 0.0115 );
		kit.box( [ 0.36, 0.845, - 0.99 ], [ 1.06, 0.872, - 0.24 ], { bevel: 0.006, lod: 1 } );

		// commander's independent sight: turned base, chamfered head with a deep window, guard rail beside it
		kit.piece( 'peri', () => kit.with( { flex: p => ( p[ 1 ] - 0.9 ) / 0.36 }, () => kit.at( [ 0.16, 0, 0.86 ], () => {

			kit.lathe( [ [ 0.82, 0.24 ], [ 0.9, 0.24 ], [ 0.905, 0.225 ], [ 0.905, 0.19 ], [ 0.93, 0.182 ], [ 1.05, 0.182 ], [ 1.055, 0.19 ], [ 1.08, 0.19 ], [ 1.085, 0.17 ] ], { axis: 'y', crease: 40, lod: 2, mat: 'dark' } ); kit.boltRing( [ 0, 0.902, 0 ], UP, 0.212, 10, 0.011, { mat: 'dark' } );
			const c = 0.168, b = 0.075, o = [ [ - c + b, - c ], [ c - b, - c ], [ c, - c + b ], [ c, c - b ], [ c - b, c ], [ - c + b, c ], [ - c, c - b ], [ - c, - c + b ] ];
			kit.prism( 'y', o, 0.86, 1.235, { bevel: 0.012, lod: 3 } ); kit.box( [ - 0.15, 1.228, - 0.15 ], [ 0.15, 1.252, 0.15 ], { bevel: 0.01, lod: 2, mat: 'crown' } );
			kit.stand( [ 0, 1.15, - 0.168 ], [ 0, 0, - 1 ], () => kit.window( 0.17, 0.13, { rim: 0.016, deep: 0.018, mat: 'dark' } ), UP );
			for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.168, 1.07, - 0.21 ], [ s * 0.182, 1.24, - 0.02 ], { bevel: 0.004, lod: 1 } ); kit.boltRow( [ s * 0.1, 1.253, - 0.1 ], [ s * 0.1, 1.253, 0.1 ], 3, UP, 0.009, { mat: 'dark' } ); }

		} ) ) );
		kit.stump( 'peri', () => kit.at( [ 0.16, 0, 0.86 ], () => {

			kit.lathe( [ [ 0.865, 0.245 ], [ 0.9, 0.24 ], [ 0.905, 0.2 ], [ 0.86, 0.185 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.874, 0.19 ], [ 0.874, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } );
			for ( const a of [ 0.4, 2.1, 3.9, 5.2 ] ) kit.tube( [ [ Math.cos( a ) * 0.07, 0.87, Math.sin( a ) * 0.07 ], [ Math.cos( a ) * 0.12, 1.0, Math.sin( a ) * 0.11 ], [ Math.cos( a ) * 0.21, 0.98, Math.sin( a + 0.3 ) * 0.2 ] ], 0.01, { mat: 'black', round: 0.04, seg: 5, lod: 1 } );
			for ( const a of [ 1.2, 4.6 ] ) kit.at( [ Math.cos( a ) * 0.2, 0.9, Math.sin( a ) * 0.2 ], { yaw: - a }, () => kit.plate( [ [ 0, 0, - 0.05 ], [ 0, 0, 0.05 ], [ 0.02, 0.09, 0.03 ], [ 0.015, 0.06, - 0.04 ] ], 0.008, { mat: 'dark', bevel: 0, lod: 1 } ) );

		} ) );

		// lifting eyes on their pads, hood of the auxiliary fan, loader's vision block, conduit, small domes
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.22, 0.835, - 0.86 ], [ s * 0.36, 0.862, - 0.52 ], { bevel: 0.006, mat: 'crown', lod: 1 } ); kit.eye( [ s * 0.29, 0.862, - 0.7 ], UP, 0.055, 0.02, [ 0, 0, - 1 ] ); kit.eye( [ s * 1.02, 0.87, 2.62 ], UP, 0.055, 0.018, OUT, { lod: 0 } ); }
		kit.at( [ - 0.82, 0.862, - 0.36 ], { yaw: 0.35 }, () => { kit.prism( 'x', [ [ 0.1, 0 ], [ 0.1, 0.1 ], [ 0.03, 0.13 ], [ - 0.14, 0.13 ], [ - 0.12, 0 ] ], - 0.15, 0.15, { bevel: 0.008, lod: 2 } ); kit.plate( [ [ 0.12, 0.02, - 0.128 ], [ - 0.12, 0.02, - 0.128 ], [ - 0.12, 0.115, - 0.143 ], [ 0.12, 0.115, - 0.143 ] ], 0.01, { mat: 'glass', bevel: 0, lod: 1 } ); } );
		kit.at( [ 0.62, 0.87, - 0.14 ], () => { kit.box( [ - 0.2, 0, - 0.07 ], [ 0.2, 0.15, 0.07 ], { bevel: 0.01, lod: 2 } ); kit.stand( [ 0, 0.08, - 0.071 ], [ 0, 0, - 1 ], () => kit.window( 0.34, 0.085, { rim: 0.014, deep: 0.012 } ), UP ); } );
		kit.lathe( [ [ y, 0.022 ], [ y + 0.1, 0.022 ], [ y + 0.11, 0.014 ], [ y + 0.2, 0.014 ], [ y + 0.2, 0 ] ], { axis: 'y', mat: 'dark' } ); kit.at( [ - 0.08, y, 1.12 ], () => { kit.lathe( [ [ 0, 0.12 ], [ 0.045, 0.12 ], [ 0.065, 0.1 ], [ 0.07, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.066, 0 ], UP, 0.085, 6, 0.01 ); } );
		welds( kit, 0.007, [ [ [ - 1.34, 0.872, - 0.195 ], [ 1.34, 0.872, - 0.195 ] ], [ [ 0, 0.872, - 0.18 ], [ 0, 0.872, 1.33 ] ], [ [ - 1.34, 0.872, 1.352 ], [ 1.34, 0.872, 1.352 ] ] ], { mat: 'crown' } );
		// blow-out panel over the ammunition on the left, cover of the electronics on the right
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.07, y - 0.005, 1.47 ], [ s * 1.16, y + 0.014, 2.45 ], { mat: 'crown', bevel: 0.006, open: [ 'bottom' ], lod: 2 } ); for ( const z of [ 1.52, 2.4 ] ) kit.boltRow( [ s * 0.13, y + 0.014, z ], [ s * 1.1, y + 0.014, z ], 7, UP, 0.0115, { mat: 'crown' } ); for ( const x of [ 0.12, 1.11 ] ) kit.boltRow( [ s * x, y + 0.014, 1.68 ], [ s * x, y + 0.014, 2.24 ], 4, UP, 0.0115, { mat: 'crown' } ); }
		for ( const s of [ - 1, 1 ] ) kit.handle( [ s * 1.25, y, 0.62 ], [ s * 1.25, y, 1.15 ], [ 0, 0.07, 0 ], 0.012 );

	} );
	for ( const [ n, x, L ] of [ [ 'whip_l', - 1.02, 2.5 ], [ 'whip_r', 1.02, 2.7 ] ] ) { kit.bone( n, { frame: 'turret', kind: 'sway', at: [ x, y, 2.32 ], length: L, stiff: 7.5 } ); kit.antenna( n, [ x, y, 2.32 ], L ); }

	// mount and machine gun on the loader's ring: shapes only
	kit.on( 'aa', () => kit.with( { mat: 'dark' }, () => { kit.box( [ - 0.09, 0.06, - 0.49 ], [ 0.09, 0.1, - 0.37 ], { bevel: 0.008, lod: 1 } ); kit.rod( [ 0, 0.09, - 0.42 ], [ 0, 0.25, - 0.42 ], 0.024, { seg: 10, lod: 1 } ); kit.box( [ - 0.05, 0.22, - 0.46 ], [ 0.05, 0.26, - 0.38 ], { bevel: 0.006 } ); kit.tube( [ [ 0.02, 0.2, - 0.4 ], [ 0.06, 0.16, - 0.3 ], [ 0.05, 0.1, - 0.27 ] ], 0.01, { round: 0.03 } ); } ) );
	kit.on( 'aa_gun', () => { kit.machineGun( 'm240', 0.8 ); kit.with( { mat: 'dark' }, () => { kit.lathe( [ [ - 0.2, 0.024 ], [ - 0.72, 0.022 ], [ - 0.725, 0.013 ] ], { seg: 8 } ); kit.box( [ - 0.022, - 0.09, 0.28 ], [ 0.022, 0.045, 0.52 ], { bevel: 0.01 } ); } ); } );
	kit.piece( 'mg3', { frames: [ 'aa_gun' ] } ); kit.piece( 'hatch_loader', { bones: [ 'hatch_loader' ] } ); kit.piece( 'hatch_commander', { bones: [ 'hatch_commander' ] } );

}

const LETTERS = [ [ [ [ 0, 1 ], [ 0.5, 0 ], [ 1, 1 ] ], [ [ 0.2, 0.66 ], [ 0.8, 0.66 ] ] ], [ [ [ 0, 1 ], [ 0, 0 ], [ 0.7, 0 ], [ 0.95, 0.22 ], [ 0.7, 0.47 ], [ 0, 0.47 ] ], [ [ 0.7, 0.47 ], [ 1, 0.73 ], [ 0.7, 1 ], [ 0, 1 ] ] ], [ [ [ 1, 0.15 ], [ 0.7, 0 ], [ 0.3, 0 ], [ 0, 0.3 ], [ 0, 0.7 ], [ 0.3, 1 ], [ 0.7, 1 ], [ 1, 0.85 ] ] ] ];
/** Tactical number of company and tank, standing: letter and digit, the same on every place of one vehicle. */
function tactical( kit, h ) {

	const o = { mat: 'yellow', lod: 1 }, w = h * 0.5;
	kit.at( [ - h * 0.36, 0, 0 ], () => kit.variant( 3, i => { for ( const line of LETTERS[ i ] ) kit.stroke( line.map( ( [ x, z ] ) => [ ( x - 0.5 ) * w, ( z - 0.5 ) * h * 0.86 ] ), h * 0.14, o ); }, null, 'company' ) );
	kit.at( [ h * 0.36, 0, 0 ], () => kit.variant( 4, i => kit.digits( String( i + 1 ), h, o ), null, 'tank' ) );

}

/** The boxes at the corners of the bustle are thin sheet, held in front: their far edge gives way. */
const loose = { flex: p => ( p[ 2 ] - 2.75 ) / 0.62 };

/** Rear of the turret: stowage bins at both corners, doors and lamps between them, cable reel. */
function bustle( kit ) {

	kit.on( 'turret', () => {

		kit.both( s => {

			kit.piece( 'bin_' + lr( s ), () => kit.with( loose, () => {

			// the bin of the definition, continued round the corner of the bustle; tapered, with rounded edges and a rolled rim
			kit.box( [ 0.28, 0.26, 2.852 ], [ 1.16, 0.735, 3.38 ], { bevel: 0.03, lod: 3 } );
			kit.loft( [ [ 1.165, 0.29, 3.36 ], [ 1.36, 0.29, 3.3 ], [ 1.36, 0.29, 2.56 ], [ 1.238, 0.29, 2.56 ], [ 1.205, 0.29, 2.86 ], [ 1.165, 0.29, 2.86 ] ].reverse(), [ [ 1.165, 0.735, 3.378 ], [ 1.43, 0.735, 3.32 ], [ 1.43, 0.735, 2.5 ], [ 1.244, 0.735, 2.5 ], [ 1.205, 0.735, 2.86 ], [ 1.165, 0.735, 2.86 ] ].reverse(), { bevel: 0.012, lod: 3 } );
			kit.with( { mat: 'tarp', burns: true }, () => kit.skin( ( u, v ) => { const x = 0.275 + 1.14 * v, z = 2.885 + 0.5 * u, k = Math.min( 1, 5 * Math.min( u, 1 - u, v * 1.6, ( 1 - v ) * 1.6 ) ); return [ x, 0.742 + 0.022 * k - 0.05 * k * Math.sin( v * 9.4 ) ** 2 * ( 0.6 + wobble( x * 4, z * 5, s * 3 ) ) + 0.012 * wobble( x * 13, z * 16, s ), z - ( z > 3.3 ? Math.max( 0, x - 1.17 ) * 0.2 : 0 ) ]; }, [ 7, 14 ], 0.7, { lod: 1 } ) );
			kit.tube( [ [ 0.28, 0.74, 3.372 ], [ 1.17, 0.74, 3.372 ], [ 1.428, 0.74, 3.316 ], [ 1.428, 0.74, 2.51 ] ], 0.012, { round: 0.05, lod: 1 } );
			for ( const [ x, z ] of [ [ 0.5, 3.38 ], [ 0.92, 3.38 ] ] ) { kit.box( [ x - 0.02, 0.62, z ], [ x + 0.02, 0.76, z + 0.014 ], { bevel: 0.004, mat: 'dark', lod: 0 } ); }
			// clasp and bracket at the inner end
			kit.box( [ 0.2, 0.46, 3.0 ], [ 0.29, 0.62, 3.16 ], { bevel: 0.012, lod: 1 } );

			} ) );
			// the rails it hung on, one of them bent down, and a rag of its front wall
			kit.stump( 'bin_' + lr( s ), () => { for ( const [ x, d ] of [ [ 0.42, 0.02 ], [ 0.98, 0.12 ] ] ) kit.tube( [ [ x, 0.31, 2.845 ], [ x, 0.31, 2.93 ], [ x + 0.02, 0.31 - d, 3.04 ] ], 0.02, { mat: 'dark', round: 0.03, seg: 6, lod: 2 } ); for ( const x of [ 0.45, 0.95 ] ) kit.box( [ x - 0.05, 0.62, 2.845 ], [ x + 0.05, 0.68, 2.872 ], { mat: 'dark', bevel: 0.004, lod: 1 } ); kit.plate( [ [ 0.62, 0.7, 2.862 ], [ 0.86, 0.69, 2.862 ], [ 0.8, 0.5, 2.9 ], [ 0.67, 0.56, 2.885 ] ], 0.006, { bevel: 0, lod: 1 } ); } );

		} );
		for ( const s of [ - 1, 1 ] ) kit.piece( 'bin_' + lr( s ), () => kit.with( loose, () => kit.stand( [ s * 1.402, 0.52, 2.93 ], [ s, - 0.155, 0 ], () => tactical( kit, 0.14 ), UP ) ) ); kit.piece( 'bin_l', () => kit.with( loose, () => kit.stand( [ - 0.72, 0.5, 3.381 ], [ 0, 0, 1 ], () => tactical( kit, 0.15 ), UP ) ) );
		// doors of the ammunition loading hatch and the convoy lamps in front of them
		kit.box( [ - 0.27, 0.24, 2.84 ], [ 0.27, 0.8, 2.9 ], { bevel: 0.012, lod: 2 } ); kit.box( [ - 0.012, 0.26, 2.89 ], [ 0.012, 0.79, 2.915 ], { bevel: 0.004, lod: 0 } );
		for ( const s of [ - 1, 1 ] ) { kit.prism( 'x', [ [ 2.895, 0.77 ], [ 2.97, 0.78 ], [ 3.02, 0.66 ], [ 3.0, 0.6 ], [ 2.895, 0.62 ] ], s * 0.14 - 0.075, s * 0.14 + 0.075, { bevel: 0.01, lod: 1 } ); kit.handle( [ s * 0.14 - 0.05, 0.36, 2.9 ], [ s * 0.14 + 0.05, 0.36, 2.9 ], [ 0, 0, 0.035 ], 0.008 ); for ( const y of [ 0.34, 0.68 ] ) kit.hinge( [ s * 0.262, y - 0.04, 2.905 ], [ s * 0.262, y + 0.04, 2.905 ], 0.012, 3 ); }
		// reel of field cable, hung on the left bin
		kit.piece( 'bin_l', () => kit.maybe( 0.6, () => kit.at( [ - 0.36, 0.5, 3.45 ], () => { kit.lathe( [ [ - 0.09, 0 ], [ - 0.09, 0.13 ], [ - 0.08, 0.13 ], [ - 0.08, 0.05 ], [ 0.08, 0.05 ], [ 0.08, 0.13 ], [ 0.09, 0.13 ], [ 0.09, 0 ] ], { axis: 'x', crease: 40, lod: 1 } ); kit.lathe( [ [ - 0.078, 0.1 ], [ 0.078, 0.1 ] ], { axis: 'x', mat: 'black', lod: 1 } ); } ) ) );

	} );

}

function gun( kit ) {

	const F = 'turret_gun';
	kit.on( F, () => {

		kit.armour( () => true, { bevel: 0.02, cell: 0.2, lod: 3, matOf: p => /bottom/.test( p.id ) ? 'under' : /top/.test( p.id ) ? 'crown' : 'paint' } );
		for ( const x of [ - 0.36, 0.36 ] ) for ( const y of [ - 0.06, 0.13, 0.32 ] ) kit.bolt( [ x, y, - 0.88 ], [ 0, 0, - 1 ], 0.017 );
		// port of the coaxial gun on the left, half-round hood of the auxiliary sight on the mantlet roof
		kit.at( [ - 0.27, 0.05, - 0.88 ], () => { kit.lathe( [ [ 0.004, 0.06 ], [ - 0.035, 0.052 ], [ - 0.035, 0.03 ], [ 0.0, 0.028 ] ], {} ); kit.lathe( [ [ - 0.004, 0.029 ], [ - 0.004, 0 ] ], { mat: 'inside', lod: 1, face: - 1 } ); } );
		kit.stand( [ 0.17, 0.497, - 0.5 ], [ 0, 0.956, - 0.293 ], () => { const q = Array.from( { length: 9 }, ( _, i ) => { const a = i / 8 * Math.PI; return [ Math.cos( a ) * 0.085, Math.sin( a ) * 0.1 ]; } ); kit.loft( q.map( ( [ x, y ] ) => [ x, y, - 0.16 ] ).reverse(), q.map( ( [ x, y ] ) => [ x * 0.8, y * 0.62, 0.16 ] ).reverse(), { bevel: 0.006, smooth: 30, lod: 2, mat: 'crown' } ); } );
		// collar and dust cover where the tube leaves the mantlet
		kit.lathe( [ [ - 0.86, 0.196 ], [ - 0.9, 0.196 ], [ - 0.905, 0.172 ], [ - 1.02, 0.168 ], [ - 1.1, 0.146 ], [ - 1.235, 0.142 ], [ - 1.24, 0.12 ] ], { cell: 0.1, crease: 20, lod: 2 } );

	} );
	kit.bone( 'barrel', { frame: F, kind: 'recoil', weapon: 'l55', stroke: 0.3 } );
	kit.on( 'barrel', () => kit.with( { heat: { barrel: p => 1.05 + p[ 2 ] * 0.12 } }, () => {

		// long slim tube in its sleeve; the fume extractor sits close to the mantlet
		kit.barrel( [ [ - 0.7, 0.125 ], [ - 1.3, 0.122 ], [ - 1.32, 0.105 ], [ - 2.1, 0.098 ], [ - 3.35, 0.093 ], [ - 3.352, 0.0885 ], [ - 4.5, 0.0845 ], [ - 5.2, 0.082 ], [ - 5.2, 0.093 ], [ - 5.47, 0.093 ], [ - 5.52, 0.086 ] ], 0.06, { bands: [ - 2.2, - 2.75, - 3.33, - 3.95, - 4.6 ] } );
		kit.lathe( [ [ - 1.24, 0.11 ], [ - 1.27, 0.125 ], [ - 1.36, 0.136 ], [ - 1.52, 0.142 ], [ - 1.86, 0.142 ], [ - 1.92, 0.136 ], [ - 1.925, 0.122 ], [ - 1.99, 0.122 ], [ - 2.0, 0.095 ] ], { crease: 45, cell: 0.16, lod: 3 } ); kit.lathe( [ [ - 1.93, 0.12 ], [ - 1.932, 0.134 ], [ - 1.975, 0.134 ], [ - 1.977, 0.12 ] ], { lod: 1 } ); for ( const a of [ 0.6, 2.7, 4.8 ] ) kit.block( [ Math.sin( a ) * 0.134, Math.cos( a ) * 0.134, - 1.953 ], [ 0.03, 0.03, 0.036 ], { lod: 0 } );
		// muzzle reference on top
		kit.box( [ - 0.03, 0.08, - 5.38 ], [ 0.03, 0.142, - 5.27 ], { bevel: 0.007, lod: 1 } );

	} ) );
	kit.on( F, () => kit.hot( 'barrel', [ 0, 0, - 1.2 ], 0.5, 0.6, 0.45 ) );

}

/** Camouflage net or hessian over a surface: at( u, v ) gives points, outside = along u x along v. Lumpy cloth, tufts of garnish on it, rags along the edge v = 1. */
function net( kit, at, n, size, { seed = 1, tufts = 200, rags = 40, lift = 0.03, mat = 'net', drop = 0.22, double = false } = {} ) {

	let r = seed * 7919 + 13; const rnd = () => ( r = r * 16807 % 2147483647 ) / 2147483647, e = 0.02;
	const out = ( u, v ) => unit( cross( sub( at( Math.min( 1, u + e ), v ), at( Math.max( 0, u - e ), v ) ), sub( at( u, Math.min( 1, v + e ) ), at( u, Math.max( 0, v - e ) ) ) ) );
	const p = ( u, v ) => { const q = at( u, v ), k = Math.min( 1, Math.min( u, 1 - u ) * 9 ); return mad( q, out( u, v ), lift * ( 0.25 + k * ( 0.75 + 0.6 * wobble( q[ 0 ] * 7 + seed, q[ 1 ] * 7, q[ 2 ] * 7 ) + 0.4 * wobble( q[ 0 ] * 17, q[ 1 ] * 17, q[ 2 ] * 17 + seed ) ) ) ); };
	kit.with( { mat, burns: true }, () => {

		kit.skin( p, n, size, { double, lod: 2 } );
		kit.levels( 1, { lod: 1 }, l => {

			r = seed * 104729 + 7; const { v, t } = kit.sink, m = l ? 0.25 : 1, big = l ? 1.9 : 1;
			const leaf = ( c, nn, a, b, both ) => { const q = [ sub( sub( c, a ), b ), sub( add( c, a ), b ), add( add( c, a ), b ), add( sub( c, a ), b ) ]; for ( const s of both ? [ 1, - 1 ] : [ 1 ] ) { const k = q.map( ( w, i ) => v( mad( w, nn, i & 1 ? 0.012 : - 0.004 ), mul( nn, s ), 0.2, i > 1 ? 0.6 : 0 ) ); if ( s > 0 ) { t( k[ 0 ], k[ 1 ], k[ 2 ] ); t( k[ 0 ], k[ 2 ], k[ 3 ] ); } else { t( k[ 0 ], k[ 2 ], k[ 1 ] ); t( k[ 0 ], k[ 3 ], k[ 2 ] ); } } };
			for ( let i = 0; i < tufts * m; i ++ ) { const u = 0.02 + 0.96 * rnd(), w = 0.02 + 0.97 * rnd() ** 0.8, o = out( u, w ), tilt = unit( add( o, [ ( rnd() - 0.5 ) * 0.9, ( rnd() - 0.5 ) * 0.5, ( rnd() - 0.5 ) * 0.9 ] ) ), a = unit( cross( tilt, [ rnd() - 0.5, rnd() - 0.5, rnd() - 0.5 ] ) ), b = cross( tilt, a ), s = ( 0.022 + 0.03 * rnd() ) * big; leaf( mad( p( u, w ), o, 0.012 + 0.016 * rnd() ), tilt, mul( a, s ), mul( b, s * ( 0.24 + 0.2 * rnd() ) ), false ); }
			for ( let i = 0; i < rags * m; i ++ ) { const u = ( i + rnd() ) / ( rags * m ), c = p( u, 1 ), c2 = p( u > 0.97 ? u - 0.03 : u + 0.02, 1 ), a = mul( unit( sub( c2, c ) ), ( 0.014 + 0.022 * rnd() ) * big ), d = drop * ( 0.3 + 0.7 * rnd() ), down = [ ( rnd() - 0.5 ) * 0.03, - d / 2, ( rnd() - 0.5 ) * 0.03 ]; if ( len( a ) < 1e-4 ) continue; leaf( add( c, down ), unit( cross( a, down ) ), a, down, true ); }

		} );

	} );

}

/** What differs from tank to tank: nets on bow, wedges and barrel, load on the bustle, tow cables across the stern. */
function stowage( kit ) {

	kit.on( 'hull', () => {

		// net over the bow, hanging down in front of the nose
		kit.maybe( 0.5, () => net( kit, ( u, v ) => { const s = v * 1.25, a = - 1.3 + 0.16 * wobble( v * 6, 3 ), x = a + ( 1.36 + 0.18 * wobble( v * 5, 9 ) - a ) * u; return s < 0.95 ? [ x, glacisY( - 2.98 - s * 0.94 ) + 0.03, - 2.98 - s * 0.94 ] : [ x, 1.375 - ( s - 0.95 ) * ( 0.75 + 0.35 * Math.sin( u * 9 + 1 ) ), - 3.9 - 0.05 * Math.sin( ( s - 0.95 ) * 5 ) ]; }, [ 26, 14 ], 1.6, { seed: 3, tufts: 480, rags: 80, lift: 0.045, drop: 0.3, double: true } ) );
		// tow cables: crossed over the louvres to the shackles, or stowed along the deck
		const rope = pts => kit.with( { mat: 'steel' }, () => { kit.tube( pts, 0.0165, { round: 0.12, seg: 6, lod: 2 } ); for ( const [ a, b ] of [ [ pts[ 0 ], pts[ 1 ] ], [ pts[ pts.length - 1 ], pts[ pts.length - 2 ] ] ] ) { const d = unit( sub( a, b ) ), w = unit( cross( d, [ 0.13, 0.97, 0.2 ] ) ), c = mad( a, d, 0.066 ); kit.tube( Array.from( { length: 9 }, ( _, i ) => { const t = i / 9 * Math.PI * 2; return add( c, add( mul( d, Math.cos( t ) * 0.072 ), mul( w, Math.sin( t ) * 0.05 ) ) ); } ), 0.019, { closed: true, seg: 6, lod: 1 } ); } } );
		kit.variant( 2, k => { for ( const s of [ - 1, 1 ] ) rope( k ? [ [ s * 1.6, 1.89, 1.3 ], [ s * 1.63, 1.89, 2.5 ], [ s * 1.58, 1.89, 3.3 ], [ s * 1.3, 1.89, 3.62 ], [ s * 1.12, 1.89, 3.3 ] ] : [ [ s * 1.45, 1.892, 2.6 ], [ s * 1.12, 1.895, 3.62 ], [ s * 0.92, 1.88, 3.92 ], [ s * 0.2, 1.36, 3.965 ], [ - s * 0.35, 1.02, 3.965 ], [ - s * 0.8, 0.96, 3.84 ] ] ); }, [ 0.55, 0.45 ] );

	} );
	kit.on( 'turret', () => {

		// nets on the slopes of the wedges, thrown over the sight housing side or left off; the edge and the shadow below it stay free
		for ( const s of [ - 1, 1 ] ) kit.piece( 'wedge_' + lr( s ), () => kit.with( { flex: p => ( - 1.35 - p[ 2 ] ) / 0.95 }, () => kit.maybe( 0.5, () => net( kit, ( u, v ) => { const a = 0.5 + 0.95 * ( s > 0 ? u : 1 - u ), t = 0.97 - v * 0.85, y = 0.27 + 0.587 * t; return [ s * a, y, - 2.32 + ( a - 0.42 ) * 0.272 + 1.07 * t - 0.012 ]; }, [ 14, 13 ], 1.1, { seed: 11 + s, tufts: 290, rags: 34, lift: 0.032, drop: 0.09 } ) ) ) );
		// load in the bins and on the bustle roof
		for ( const s of [ - 1, 1 ] ) kit.piece( 'bin_' + lr( s ), () => kit.variant( 3, k => {

			if ( k === 0 ) kit.at( [ s * 0.78, 0.68, 3.1 ], () => kit.bag( 1.0, 0.26, 0.42, { mat: 'net', seed: 5 + s, straps: 0, creases: 0.14, square: 0.6 } ) );
			else if ( k === 1 ) { kit.at( [ s * 0.55, 0.69, 3.1 ], { yaw: 0.2 * s }, () => kit.bag( 0.46, 0.26, 0.4, { mat: 'tarp', seed: 8 + s } ) ); kit.at( [ s * 1.0, 0.56, 3.08 ], { yaw: 0.1 }, () => kit.jerrycan() ); }
			else kit.at( [ s * 0.8, 0.735, 3.1 ], { yaw: s * 0.04 }, () => kit.tarpRoll( 1.05, 0.105, { seed: 6 + s, mat: 'tarp' } ) );

		} ) );
		kit.variant( 3, k => { if ( k === 0 ) kit.at( [ - 0.45, 0.88, 2.2 ], { yaw: 0.08 }, () => kit.bag( 0.95, 0.2, 0.5, { mat: 'net', seed: 17, straps: 2, creases: 0.16, square: 0.6 } ) ); if ( k === 1 ) kit.at( [ - 0.5, 0.885, 2.28 ], { yaw: - 0.05 }, () => kit.tarpRoll( 0.85, 0.095, { seed: 21, mat: 'hessian' } ) ); }, [ 0.35, 0.3, 0.35 ] );
		kit.maybe( 0.5, () => kit.at( [ 0.62, 0.885, 2.1 ], { yaw: 1.3 }, () => kit.tarpRoll( 0.9, 0.08, { seed: 12, mat: 'canvas' } ) ) );
		kit.maybe( 0.45, () => kit.at( [ 0.62, 0.885, 1.62 ], { yaw: 0.15 }, () => kit.crate( 0.32, 0.17, 0.4 ) ) );

	} );
	// strips of hessian and net wound round the tube
	kit.on( 'barrel', () => kit.maybe( 0.4, () => net( kit, ( u, v ) => { const z = - 2.25 - 1.5 * u, a = - v * Math.PI * 1.9 + 2.9, r = 0.108; return [ Math.sin( a ) * r, Math.cos( a ) * r, z ]; }, [ 16, 11 ], 0.8, { seed: 23, tufts: 140, rags: 26, lift: 0.024, drop: 0.2 } ) ) );

}
`;export{e as default};