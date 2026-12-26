var e=`// T-72B3 of 2016: small round cast turret in the middle of the hull with separate angled plates beside the gun, bricks on the roof, box sight and smoke tubes on the left, snorkel across the turret rear,
// pale canvas bags along the sides, bar armour round the engine. Hull and running gear: t72-family.js.
import { UP, lr, hung, scraps, fenderX, surfaces, hull, deck, stern, gear, cage, smoke, mast, whip, boot, tube125, log, droop, glacisY, quad, piece } from './t72-family.js';
import { sub, unit, cross, mad, len } from './kit.js';

/** Plates the model leaves on purpose: walls of the gun port, hidden behind the mantlet. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^port_wall/;

const RIGHT = [ 1, 0, 0 ];

export function build( def, kit ) {

	surfaces( def, kit, { color: [ 71, 85, 70 ] } );                                               // a cool green in the photos; the warm light of the ground takes some of it away again
	kit.surface( 'bag', { from: 'canvas', color: [ 150, 156, 146 ], nir: 0.45, tile: 0.2, bump: 0.7, dirt: 0.8, grain: 1.3 } );
	kit.surface( 'bagdark', { from: 'bag', color: [ 134, 142, 132 ], dirt: 1 } ); kit.surface( 'bagfar', { from: 'bag', color: [ 130, 135, 126 ] } );   // a greyer batch; the mean of cloth, straps and folds for the far levels
	kit.surface( 'strap', { from: 'webbing', color: [ 47, 51, 41 ], dirt: 0.25 } );
	kit.surface( 'logpaint', { from: 'bark', color: [ 82, 84, 64 ] } );                               // painted along with the tank, worn off again
	kit.surface( 'white', { color: [ 188, 186, 172 ], rough: 0.9, dirt: 0.5, chip: 1.2 } );                 // numbers painted with a brush, a season old
	kit.surface( 'pale', { from: 'canvas', color: [ 158, 150, 126 ], nir: 0.45, dirt: 0.6 } );
	hull( def, kit, { top: 1.44, flap: true } );
	deck( def, kit, { lift: 0.05 } ); stern( def, kit, { links: 5 } ); gear( def, kit, { pockets: 6 } );
	glacis( def, kit ); sides( def, kit ); turret( def, kit ); roof( def, kit ); rear( kit ); machineGun( kit ); gun( def, kit ); stowage( kit );

}

/** Two rows of six flat ERA boxes, each with two inspection covers; studs and bare armour below. */
function glacis( def, kit ) {

	for ( let i = 1; i <= 12; i ++ ) {

		kit.onPlate( \`era_glacis_\${ i }\`, ( w, l ) => { for ( const x of [ - 0.4, 0.4 ] ) for ( const z of [ - 0.36, 0.36 ] ) kit.rod( [ x * w, - 0.072, z * l ], [ x * w, - 0.045, z * l ], 0.014, { mat: 'steel', seg: 8, lod: 0 } ); } );
		kit.reactive( \`era_glacis_\${ i }\`, () => kit.onPlate( \`era_glacis_\${ i }\`, ( w, l ) => {

			kit.box( [ - w / 2 + 0.003, - 0.05, - l / 2 ], [ w / 2 - 0.003, 0, l / 2 ], { bevel: 0.012, cell: 0, lod: 2 } ); kit.patch( [ [ - w / 2, 0, l / 2 ], [ w / 2, 0, l / 2 ], [ w / 2, 0, - l / 2 ], [ - w / 2, 0, - l / 2 ] ], UP, { from: 3, mat: 'far' } );
			for ( const x of [ - 0.25, 0.25 ] ) kit.box( [ x * w - 0.07, - 0.002, - l * 0.4 ], [ x * w + 0.07, 0.011, l * 0.1 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } );
			for ( const x of [ - 0.44, 0, 0.44 ] ) for ( const z of [ - 0.44, 0.43 ] ) kit.bolt( [ x * w, 0, z * l ], UP, 0.013 ); kit.bolt( [ - 0.25 * w, 0, 0.27 * l ], UP, 0.018 ); kit.bolt( [ 0.25 * w, 0, 0.27 * l ], UP, 0.018 );

		} ) );

	}
	// a tow cable laid out below the splash board
	kit.on( 'hull', () => kit.maybe( 0.6, () => kit.cable( [ [ - 1.05, glacisY( - 2.36 ) + 0.02, - 2.37 ], [ 0, 1.44, - 2.39 ], [ 1.02, glacisY( - 2.36 ) + 0.02, - 2.37 ] ], 0.0135, { sag: 0 } ) ) );

}

/** Steel skirt with its zigzag edge, the bags hung on it in six pairs, bar armour round the engine bay. */
function sides( def, kit ) {

	const X = fenderX( def ), low = 0.6, tip = 0.45;
	/** Held along the edge of the fender: the sheet gives way below it, the upper half of the bags above it. */
	const give = p => p[ 1 ] > 1.12 ? 0.6 * ( p[ 1 ] - 1.12 ) / 0.3 : ( 1.12 - p[ 1 ] ) / 0.67, panel = ( s, i, fn ) => kit.piece( \`skirt_\${ lr( s ) }\${ i }\`, () => kit.with( { flex: give }, fn ) );
	kit.on( 'hull', () => {

		kit.both( s => {

			for ( let i = 0; i < 6; i ++ ) panel( s, 1 + ( i >> 1 ), () => {

				const a = - 2.8 + i * 0.667, b = a + 0.655, m = ( a + b ) / 2; kit.prism( 'x', [ [ a, 1.14 ], [ b, 1.14 ], [ b, low ], [ m + 0.14, tip ], [ m - 0.14, tip ], [ a, low ] ], X - 0.006, X + 0.006, { mat: 'low', bevel: 0.003, cell: 0.17, lod: 3 } );
				for ( const z of [ a + 0.05, b - 0.05 ] ) kit.bolt( [ X + 0.006, 0.7, z ], RIGHT, 0.012 ); kit.hinge( [ X + 0.012, 0.755, b - 0.07 ], [ X + 0.012, 0.755, b + 0.08 ], 0.011, 3, { seg: 7 } );
				// frame of the bags: two posts, rails
				for ( const z of [ a + 0.02, b - 0.04 ] ) kit.box( [ X + 0.004, 0.74, z ], [ X + 0.016, 1.42, z + 0.03 ], { bevel: 0.002, cell: 0.2, lod: 1 } );

			} );
			panel( s, 1, () => kit.box( [ X - 0.008, 0.72, - 3.1 ], [ X + 0.004, 1.14, - 2.81 ], { bevel: 0.003, lod: 3 } ) );
			for ( const [ i, a, b ] of [ [ 1, - 2.8, - 1.469 ], [ 2, - 1.469, - 0.135 ], [ 3, - 0.135, 1.19 ] ] ) {

				panel( s, i, () => { for ( const y of [ 0.78, 1.09, 1.4 ] ) kit.box( [ X + 0.004, y - 0.012, a ], [ X + 0.014, y + 0.012, b ], { bevel: 0.002, cell: 0, lod: 2 } ); for ( let k = 0; k < 5; k ++ ) { const z = - 2.6 + k * 0.9; if ( z > a && z < b ) kit.rod( [ X + 0.004, 1.38, z ], [ X - 0.05, 1.38, z ], 0.012, { lod: 0 } ); } } );
				// left on the fender: scraps of sheet under the bolts, one length of the upper hinge
				kit.stump( \`skirt_\${ lr( s ) }\${ i }\`, () => { scraps( kit, [ X + 0.002, 1.135, a + 0.04 ], [ X + 0.002, 1.135, b - 0.04 ], 6, [ 0, - 1, 0 ], RIGHT ); kit.box( [ X - 0.006, 1.06, a + 0.3 ], [ X + 0.006, 1.135, a + 0.62 ], { mat: 'low', bevel: 0.002, cell: 0, lod: 2 } ); } );

			}
			// behind the bags the skirt climbs to clear the drive wheel
			kit.prism( 'x', [ [ 1.2, 1.14 ], [ 3.05, 1.14 ], [ 3.05, 1.02 ], [ 2.32, 0.84 ], [ 1.55, 0.58 ], [ 1.2, 0.56 ] ], X - 0.006, X + 0.006, { bevel: 0.003, cell: 0.3, lod: 3 } );
			for ( const z of [ 1.3, 1.9, 2.5, 2.95 ] ) kit.bolt( [ X + 0.006, 1.09, z ], RIGHT, 0.012 );

		} );

	} );
	for ( const s of [ 1, - 1 ] ) for ( let i = 1; i <= 12; i ++ ) {

		const up = i > 6, c = ( i - 1 ) % 6, z = - 2.4665 + c * 0.6667, id = \`bag_\${ s > 0 ? 'r' : 'l' }_\${ i }\`;
		kit.reactive( id, () => kit.on( 'hull', () => panel( s, 1 + ( c >> 1 ), () => kit.hand( s, () => kit.with( { mat: 'bag', burns: true }, () => {

			for ( const k of [ 0, 1 ] ) kit.at( [ X, 0, z + ( k ? 0.158 : - 0.158 ) ], () => { const seed = ( c * 2 + k + ( s > 0 ? 0 : 5 ) ) % 5; kit.stamp( \`bag \${ up } \${ seed }\`, () => bag( kit, up, seed ) ); } );
			kit.box( [ X + 0.01, up ? 1.09 : 0.765, z - 0.312 ], [ X + 0.068, up ? 1.42 : 1.09, z + 0.312 ], { mat: 'bagfar', from: 2, lod: 2, bevel: 0, cell: 0, open: [ 'left' ] } );
			kit.patch( [ [ X + 0.064, up ? 1.09 : 0.765, z + 0.31 ], [ X + 0.064, up ? 1.09 : 0.765, z - 0.31 ], [ X + 0.064, up ? 1.42 : 1.09, z - 0.31 ], [ X + 0.064, up ? 1.42 : 1.09, z + 0.31 ] ], RIGHT, { from: 3, mat: 'bagfar' } );

		} ) ) ) ) );

	}
	cage( def, kit, 'cage_r', { posts: 5, struts: [ [ [ 1.775, 1.48, 1.45 ], [ 1.62, 1.45, 1.45 ] ], [ [ 1.775, 1.45, 2.3 ], [ 1.62, 1.42, 2.3 ] ], [ [ 1.775, 1.45, 3.2 ], [ 1.62, 1.42, 3.2 ] ] ] } );
	cage( def, kit, 'cage_l1', { posts: 2, struts: [ [ [ - 1.775, 1.48, 1.5 ], [ - 1.62, 1.38, 1.5 ] ] ] } ); cage( def, kit, 'cage_l2', { posts: 3, struts: [ [ [ - 1.775, 1.45, 2.6 ], [ - 1.62, 1.42, 2.6 ] ], [ [ - 1.775, 1.45, 3.2 ], [ - 1.62, 1.42, 3.2 ] ] ] } );
	const arms = []; for ( const x of [ - 1.2, - 0.45, 0.45, 1.2 ] ) arms.push( [ [ x, 1.36, 3.7 ], [ x * 0.92, 1.33, 3.4 ] ], [ [ x, 0.95, 3.7 ], [ x * 0.88, 1.03, 3.42 ] ] );
	cage( def, kit, 'cage_rear', { posts: 7, struts: arms } );

}

/** Upper or lower half of one tall canvas bag standing at x = 0 on the skirt, 31 cm wide: stuffed, slumped over the upper rail, pulled in by two straps. The definition counts both halves on their own, so either can be blown off. */
function bag( kit, up, seed ) {

	const pw = ( c, e ) => Math.sign( c ) * Math.abs( c ) ** e, H = 0.655 + 0.012 * wob( seed * 2.7, 1, 4 ), y0 = 0.765, lean = 0.03 * wob( seed * 5.1, 2, 1 ), strap = [ - 0.082 + 0.022 * wob( seed * 3.3, 0, 2 ), 0.084 + 0.02 * wob( seed * 1.9, 3, 5 ) ];
	/** Thickness of the bag at z, t: fullest a hand above the bottom, drawn in under the straps and at the seams. */
	const deep = ( z, t ) => { const belt = Math.max( ...strap.map( q => Math.exp( - ( ( ( z - q ) / 0.03 ) ** 2 ) ) ) ); return 0.05 + 0.017 * Math.sin( Math.min( 1, ( 1 - t ) * 1.25 ) * Math.PI * 0.8 ) - 0.012 * belt + 0.007 * wob( z * 13, t * 8, seed * 7.3 ) + 0.005 * wob( z * 29, t * 5, seed * 3.1 ); };
	const end = t => Math.min( 1, ( Math.max( 0, Math.min( t, 1 - t ) ) * 11 ) ** 0.5 ), mat = seed % 3 === 1 ? 'bagdark' : 'bag';
	kit.skin( ( u, v ) => {

		const t = up ? 1 - u / 2 : 0.5 - u / 2, a = v * Math.PI * 2, z = pw( Math.cos( a ), 0.32 ) * 0.157 * ( 0.92 + 0.08 * end( t ) ), o = Math.max( 0, pw( Math.sin( a ), 0.45 ) );
		return [ 0.012 + o * deep( z, t ) * ( 0.35 + 0.65 * end( t ) ), y0 + t * H + 0.014 * t * wob( z * 9, t * 3, seed ), z + lean * ( t - 0.4 ) ];

	}, [ 6, 18 ], 0.4, { wrapV: true, lod: 1, mat } );
	kit.box( [ 0.02, up ? 1.088 : 1.086, - 0.14 ], [ 0.05, up ? 1.092 : 1.09, 0.14 ], { mat: 'inside', bevel: 0, cell: 0, lod: 0 } );
	// webbing straps with their buckles, never quite upright; the free end hangs down
	strap.forEach( ( z, i ) => {

		const run = ( t, w ) => { const y = y0 + t * H, k = z + lean * ( t - 0.4 ) + 0.005 * wob( t * 4, z * 20, seed ); return [ 0.022 + 0.005 * t + deep( z, Math.min( 1, t ) ) * ( 0.35 + 0.65 * end( t ) ), y + 0.003, k + w ]; };
		kit.skin( ( u, v ) => run( up ? 0.5 + u * 0.52 : u * 0.5, ( v - 0.5 ) * 0.036 ), [ 6, 1 ], 0.2, { double: true, lod: 1, mat: 'strap' } );
		if ( ! up ) { const p = run( 0.12 + 0.05 * i, 0 ); kit.box( [ p[ 0 ] - 0.004, p[ 1 ] - 0.012, p[ 2 ] - 0.024 ], [ p[ 0 ] + 0.009, p[ 1 ] + 0.012, p[ 2 ] + 0.024 ], { mat: 'dark', bevel: 0.002, lod: 0 } ); kit.skin( ( u, v ) => [ p[ 0 ] + 0.006 - 0.012 * u, p[ 1 ] - 0.012 - 0.1 * u, p[ 2 ] + ( v - 0.5 ) * 0.03 + 0.02 * u * wob( seed, z * 9, 1 ) ], [ 2, 1 ], 0.1, { double: true, lod: 0, mat: 'strap' } ); }

	} );

}
const wob = ( x, y, z ) => Math.sin( x * 1.7 + z * 2.3 + Math.sin( y * 1.3 + z ) * 1.6 ) * Math.cos( y * 1.9 - z * 1.1 + x * 0.6 );

// ---------------------------------------------------------------- turret

function turret( def, kit ) {

	kit.on( 'turret', () => {

		// casting: soft shading instead of bevels, which would open cracks along its bent plates
		kit.armour( p => ! p.era && ! /^(ring|port|hatch|sosna|bin)/.test( p.id ), { bevel: 0, smooth: 52, lod: 3, matOf: () => 'cast' } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.01, 1.06 ], [ 0.05, 1.06 ] ], { axis: 'y', lod: 2 } ) ); kit.lathe( [ [ - 0.012, 0 ], [ - 0.012, 1.06 ] ], { axis: 'y', lod: 1, face: - 1, mat: 'inside' } );
		kit.cavity( [ - 0.62, 0.06, - 0.42 ], [ 0.62, 0.755, 0.44 ], { open: [ 'top' ] } );
		// seam where the roof is welded into the casting, lifting eyes
		kit.weld( [ [ 0.6, 0.772, - 0.54 ], [ 0.78, 0.772, 0.31 ], [ 0.33, 0.772, 0.82 ], [ - 0.33, 0.772, 0.82 ], [ - 0.78, 0.772, 0.31 ], [ - 0.6, 0.772, - 0.54 ] ], 0.009, { mat: 'cast' } );
		for ( const [ x, y, z, n ] of [ [ 0.98, 0.49, - 0.56, [ 0.5, 0.8, - 0.4 ] ], [ - 0.98, 0.49, - 0.56, [ - 0.5, 0.8, - 0.4 ] ], [ 0.75, 0.6, 0.72, [ 0.4, 0.8, 0.4 ] ], [ - 0.75, 0.6, 0.72, [ - 0.4, 0.8, 0.4 ] ] ] ) kit.eye( [ x, y, z ], n, 0.05, 0.015 );

	} );
	// angled plates: three a side, a hand's breadth apart, each a tilted box lid on two brackets
	for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2, 3 ] ) {

		const top = def.armor.find( p => p.id === \`era_turret_top\${ i }_\${ s }\` ).verts, y = v => v[ 1 ];
		kit.on( 'turret', () => { for ( const q of [ 0.25, 0.75 ] ) { const [ a, b ] = top.filter( v => y( v ) > 0.5 ), p = [ 0, 1, 2 ].map( k => a[ k ] + ( b[ k ] - a[ k ] ) * q ); kit.rod( [ p[ 0 ], p[ 1 ] - 0.05, p[ 2 ] ], [ p[ 0 ] * 0.86, p[ 1 ] - 0.1, p[ 2 ] * 0.86 ], 0.026, { lod: 1 } ); kit.bolt( [ p[ 0 ] * 0.97, p[ 1 ] - 0.018, p[ 2 ] * 0.97 ], UP, 0.022 ); } } );
		const give = p => 0.9 * ( 0.6 - p[ 1 ] ) / 0.5;
		kit.reactive( \`era_turret_top\${ i }_\${ s }\`, () => hung( def, kit, \`era_turret_top\${ i }_\${ s }\`, give, ( w, l ) => {

			// a little narrower than the plate of the definition, so daylight falls between the three
			const q = quad( def, \`era_turret_top\${ i }_\${ s }\` ); kit.prism( 'y', piece( q, 0.05, 0.95 ), - 0.085, 0, { bevel: 0.012, cell: 0.2, lod: 3 } );
			for ( const [ x, z ] of piece( q, 0.13, 0.87, 0.07, 0.94 ) ) kit.bolt( [ x, 0, z ], UP, 0.012 ); kit.weld( piece( q, 0.07, 0.93, 0.9, 0.9 ).slice( 0, 2 ).map( ( [ x, z ] ) => [ x, 0.001, z ] ), 0.005 );

		} ) );
		// the bracket that carried the pair stays, with its nuts and a torn edge
		kit.onPlate( \`era_turret_top\${ i }_\${ s }\`, ( w, l ) => kit.stump( \`cheek_\${ s }\${ i }\`, () => { for ( const x of [ - 0.24, 0.24 ] ) { kit.box( [ x * w - 0.022, - 0.2, - l * 0.36 ], [ x * w + 0.022, - 0.09, - l * 0.36 + 0.03 ], { bevel: 0.004, lod: 2 } ); kit.box( [ x * w - 0.022, - 0.2, l * 0.1 ], [ x * w + 0.022, - 0.12, l * 0.1 + 0.03 ], { bevel: 0.004, lod: 2 } ); } scraps( kit, [ - w * 0.3, - 0.1, - l * 0.34 ], [ w * 0.3, - 0.1, - l * 0.34 ], 3, [ 0, - 0.3, 0.95 ], UP, 'paint' ); } ) );
		kit.reactive( \`era_turret_low\${ i }_\${ s }\`, () => hung( def, kit, \`era_turret_low\${ i }_\${ s }\`, give, ( w, l ) => { kit.box( [ - w / 2 + 0.03, - 0.045, - l / 2 ], [ w / 2 - 0.03, 0, l / 2 ], { bevel: 0.008, cell: 0, lod: 3 } ); kit.boltRow( [ - w * 0.36, 0, 0 ], [ w * 0.36, 0, 0 ], 3, UP, 0.011 ); } ) );

	}
	// bricks on the roof, two on every plate, on studs
	for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2, 3, 4 ] ) {

		const id = \`era_roof_\${ s }_\${ i }\`; kit.onPlate( id, ( w, l ) => { for ( const x of [ - 0.25, 0.25 ] ) for ( const z of [ - 0.3, 0.3 ] ) kit.rod( [ x * w, - 0.062, z * l ], [ x * w, - 0.03, z * l ], 0.012, { mat: 'steel', lod: 0 } ); } );
		kit.reactive( id, () => kit.onPlate( id, ( w, l ) => { for ( const x of [ - 0.25, 0.25 ] ) kit.at( [ x * w, - 0.042, 0 ], { pitch: 0.05 }, () => kit.brick( w / 2 - 0.01, 0.045, l * 0.94, { bolts: 2, bevel: 0.009 } ) ); kit.box( [ - w / 2, - 0.04, - l / 2 ], [ w / 2, 0.002, l / 2 ], { from: 3, lod: 3, bevel: 0, open: [ 'bottom' ] } ); } ) );

	}
	// more of them on the slopes of the casting: right of the gun, over the angled plates, beside the hatches
	kit.on( 'turret', () => {

		bricks( kit, [ 0.28, 0.47, - 1.196 ], [ 0.857, 0.491, - 0.857 ], [ 0.281, 0.77, - 0.711 ], [ 0.599, 0.77, - 0.542 ], 3, 0.56, 0.95 );
		bricks( kit, [ 0.0, 0.47, - 1.196 ], [ 0.28, 0.47, - 1.196 ], [ 0.0, 0.77, - 0.711 ], [ 0.281, 0.77, - 0.711 ], 1, 0.56, 0.95 );
		kit.both( s => { bricks( kit, [ 0.93, 0.52, - 0.7 ], [ 1.237, 0.384, - 0.19 ], [ 0.62, 0.77, - 0.45 ], [ 0.69, 0.77, - 0.12 ], 2, 0.5, 0.96 ); bricks( kit, [ 1.237, 0.384, - 0.19 ], [ 1.157, 0.517, 0.347 ], [ 0.69, 0.77, - 0.1 ], [ 0.781, 0.77, 0.314 ], s > 0 ? 3 : 2, 0.52, 0.96 ); } );

	} );
	sideBoxes( kit );

}

/** n bricks side by side on studs, between the lower edge a-b and the upper edge c-d of a slope; v0..v1 = the part of its height they cover. */
function bricks( kit, a, b, c, d, n, v0, v1 ) {

	const lerp = ( p, q, t ) => p.map( ( x, k ) => x + ( q[ k ] - x ) * t ), at = ( u, v ) => lerp( lerp( a, b, u ), lerp( c, d, u ), v );
	for ( let i = 0; i < n; i ++ ) {

		const u = ( i + 0.5 ) / n, up = sub( at( u, v1 ), at( u, v0 ) ), m = cross( sub( at( ( i + 1 ) / n, v0 ), at( i / n, v0 ) ), up ), k = unit( m[ 1 ] < 0 ? m.map( q => - q ) : m ), w = len( sub( at( ( i + 0.97 ) / n, 0.75 ), at( ( i + 0.03 ) / n, 0.75 ) ) ), l = len( up );
		kit.stand( mad( at( u, ( v0 + v1 ) / 2 ), k, 0.034 ), k, () => { kit.brick( w, 0.045, l, { bolts: 2, bevel: 0.009 } ); kit.patch( [ [ - w / 2, 0.003, - l / 2 ], [ w / 2, 0.003, - l / 2 ], [ w / 2, 0.003, l / 2 ], [ - w / 2, 0.003, l / 2 ] ], [ 0, - 1, 0 ], { from: 0, lod: 2 } ); for ( const s of [ - 1, 1 ] ) kit.rod( [ s * w * 0.36, - 0.045, 0 ], [ s * w * 0.36, 0.001, 0 ], 0.013, { mat: 'steel', seg: 6, lod: 0 } ); }, up );

	}

}

/** Flat boxes along both turret sides behind the angled plates, with the number of the tank; the left ones start behind the smoke tubes. */
function sideBoxes( kit ) {

	const box = ( x0, z0, x1, z1, side, digit ) => {

		// from ( x0, z0 ) in front to ( x1, z1 ) behind: the outer face
		const L = Math.hypot( x1 - x0, z1 - z0 ), n = [ side * ( z1 - z0 ) / L, 0, - side * ( x1 - x0 ) / L ];
		kit.stand( [ ( x0 + x1 ) / 2, 0.35, ( z0 + z1 ) / 2 ], n, () => {

			kit.box( [ - L / 2 + 0.006, - 0.12, - 0.19 ], [ L / 2 - 0.006, 0, 0.19 ], { bevel: 0.01, cell: 0, lod: 3 } );
			for ( const x of [ - 0.42, 0.42 ] ) for ( const z of [ - 0.168, 0.168 ] ) kit.bolt( [ x * L, 0, z ], UP, 0.011 );
			if ( digit !== null ) kit.variant( 10, d => kit.digits( String( d ), 0.27, { mat: 'white', lod: 2 } ), digit ? null : [ 0, 3, 3, 2, 1, 1, 0, 0, 0, 0 ], \`digit_\${ digit }\` );

		}, UP );

	};
	kit.on( 'turret', () => {

		// read from left to right on both sides: from the front on the left, from the rear on the right. A row comes off as one, its two arms stay
		const row = ( k, fn ) => kit.piece( 'boxes_' + k, () => kit.with( { flex: p => 0.9 * ( 0.54 - p[ 1 ] ) / 0.38 }, fn ) );
		row( 'r', () => { box( 1.385, - 0.2, 1.4, 0.09, 1, 2 ); box( 1.4, 0.1, 1.38, 0.39, 1, 1 ); box( 1.38, 0.4, 1.31, 0.69, 1, 0 ); box( 1.3, 0.7, 1.1, 0.92, 1, null ); } );
		row( 'l', () => { box( - 1.4, 0.12, - 1.375, 0.4, - 1, 0 ); box( - 1.373, 0.41, - 1.3, 0.69, - 1, 1 ); box( - 1.292, 0.7, - 1.1, 0.92, - 1, 2 ); } );
		kit.both( s => kit.stump( 'boxes_' + lr( s ), () => { kit.box( [ 1.24, 0.23, 0.18 ], [ 1.262, 0.27, 0.74 ], { bevel: 0.003, lod: 2 } ); scraps( kit, [ 1.264, 0.25, 0.2 ], [ 1.264, 0.25, 0.72 ], 3, [ 0, - 1, 0 ], RIGHT, 'paint' ); } ) );
		kit.both( () => { for ( const z of [ 0.25, 0.65 ] ) kit.rod( [ 1.0, 0.22, z ], [ 1.27, 0.22, z ], 0.025, { lod: 1 } ); } );

	} );

}

function roof( def, kit ) {

	const y = 0.77, HX = 0.4;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: [ 0.6, 0, 0.8 ], open: 1.7, at: [ - 0.4 - 0.8 * 0.285, y + 0.03, 0.06 + 0.6 * 0.285 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.35, at: [ HX, y + 0.05, 0.42 ] } );
	kit.on( 'turret', () => {

		kit.at( [ - 0.4, y, 0.06 ], () => { kit.lathe( [ [ - 0.01, 0.36 ], [ 0.016, 0.36 ], [ 0.024, 0.345 ], [ 0.024, 0.3 ] ], { axis: 'y', mat: 'cast' } ); kit.hatch( 0.265, { h: 0.034, dome: 0.018, collar: 0.03, bone: 'hatch_gunner', hinges: 1 } ); } );
		kit.on( 'hatch_gunner', () => { kit.periscope( [ - 0.4, y + 0.04, - 0.07 ], 0, { w: 0.13, h: 0.06, d: 0.09 } ); kit.at( [ - 0.42, y + 0.05, 0.12 ], () => kit.lathe( [ [ 0, 0.12 ], [ 0.012, 0.12 ], [ 0.02, 0.1 ], [ 0.02, 0 ] ], { axis: 'y' } ) ); } );
		// commander: low ring with vision blocks, night sight in front, domed lid
		kit.at( [ HX, y, 0.14 ], () => {

			kit.lathe( [ [ - 0.01, 0.41 ], [ 0.02, 0.41 ], [ 0.035, 0.395 ], [ 0.05, 0.345 ], [ 0.05, 0.28 ], [ - 0.01, 0.28 ] ], { axis: 'y', mat: 'cast', lod: 2 } ); kit.boltRing( [ 0, 0.02, 0 ], UP, 0.4, 12, 0.009 );
			for ( const a of [ 0.75, - 0.75, 1.6, - 1.6 ] ) kit.periscope( [ - Math.sin( a ) * 0.33, 0.035, - Math.cos( a ) * 0.33 ], a, { w: 0.13, h: 0.06, d: 0.09 } );
			kit.at( [ 0, 0.05, - 0.31 ], () => { kit.lathe( [ [ - 0.02, 0.1 ], [ 0.05, 0.1 ], [ 0.085, 0.075 ], [ 0.095, 0 ] ], { axis: 'y', crease: 50 } ); kit.stand( [ 0, 0.045, - 0.098 ], [ 0, 0, - 1 ], () => kit.window( 0.1, 0.055, { rim: 0.01, deep: 0.008 } ), UP ); } );
			kit.at( [ 0, 0.012, 0.02 ], () => kit.hatch( 0.255, { h: 0.035, dome: 0.03, collar: 0.015, bone: 'hatch_commander' } ) );

		} );
		// day sight beside the gun behind its splash shield, box sight ( Sosna-U ) left of it
		kit.at( [ - 0.2, 0.68, - 0.72 ], { pitch: 0.12 }, () => { kit.box( [ - 0.11, - 0.06, 0 ], [ 0.11, 0.09, 0.26 ], { bevel: 0.014, mat: 'cast' } ); kit.boltRow( [ - 0.08, 0.09, 0.05 ], [ 0.08, 0.09, 0.05 ], 3, UP, 0.013 ); kit.boltRow( [ - 0.08, 0.09, 0.2 ], [ 0.08, 0.09, 0.2 ], 3, UP, 0.013 ); for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.1, - 0.05, - 0.13 ], [ s * 0.112, 0.085, 0.01 ], { bevel: 0.003 } ); kit.box( [ - 0.112, 0.08, - 0.12 ], [ 0.112, 0.092, 0.01 ], { bevel: 0.003 } ); kit.stand( [ 0, 0.01, 0 ], [ 0, 0, - 1 ], () => kit.window( 0.13, 0.08, { rim: 0.012 } ), UP ); } );
		sosna( kit );
		// roof fittings: ventilator dome, mast, filler, conduit
		kit.at( [ 0.02, y, 0.5 ], () => { kit.lathe( [ [ - 0.004, 0.12 ], [ 0.03, 0.12 ], [ 0.055, 0.09 ], [ 0.06, 0 ] ], { axis: 'y', mat: 'cast' } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.108, 8, 0.009 ); } );
		mast( kit, [ - 0.08, y, 0.68 ], 0.72 ); kit.tube( [ [ - 0.3, y + 0.01, - 0.62 ], [ - 0.06, y + 0.012, - 0.35 ], [ - 0.04, y + 0.012, 0.35 ] ], 0.011, { mat: 'black', round: 0.1, lod: 0 } );

	} );
	for ( const id of [ 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	whip( kit, 'whip', [ - 0.72, 0.68, 0.55 ], 2.5 );
	// smoke tubes: eight in three rows on a tilted plate behind the left angled plates
	kit.on( 'turret', () => {

		kit.at( [ - 1.13, 0.5, 0.0 ], { yaw: 0.95, pitch: 0.42 }, () => { kit.box( [ - 0.05, - 0.16, 0.05 ], [ 0.05, 0.02, 0.24 ], { bevel: 0.01, lod: 1 } ); kit.stump( 'smoke', () => { for ( const x of [ - 0.03, 0.03 ] ) kit.tube( [ [ x, - 0.1, 0.06 ], [ x * 1.6, - 0.08, - 0.02 ], [ x * 4, - 0.15, - 0.06 ] ], 0.008, { mat: 'black', seg: 5, lod: 1, round: 0.03 } ); scraps( kit, [ - 0.07, - 0.04, 0.048 ], [ 0.07, - 0.04, 0.048 ], 2, UP, [ 0, 0, - 1 ], 'paint' ); } ); } );
		kit.piece( 'smoke', () => kit.with( { flex: p => ( p[ 1 ] - 0.28 ) / 0.5 }, () => { kit.at( [ - 1.13, 0.5, 0.0 ], { yaw: 0.95, pitch: 0.42 }, () => kit.box( [ - 0.23, - 0.2, 0.03 ], [ 0.2, 0.2, 0.055 ], { bevel: 0.006, lod: 2 } ) ); smoke( kit, [ [ - 0.135, 0.13 ], [ 0, 0.135 ], [ 0.13, 0.13 ], [ - 0.17, 0 ], [ - 0.035, 0.005 ], [ 0.1, 0 ], [ - 0.09, - 0.125 ], [ 0.045, - 0.125 ] ].map( ( [ u, v ] ) => { const c = Math.cos( 0.95 ), s = Math.sin( 0.95 ); return [ - 1.13 + u * c + v * Math.sin( 0.42 ) * s, 0.5 + v * 0.92, - u * s + v * Math.sin( 0.42 ) * c, 0.95 - u * 0.9, 0.42 + v * 0.5 ]; } ), 0.052, 0.26 ); } ) );

	} );

}

/** Square armoured housing of the thermal sight: chamfered box, door in front that stands open on some tanks. */
function sosna( kit ) {

	const c = 0.045, out = [ [ - 0.66, - 0.98 + c ], [ - 0.66 + c, - 0.98 ], [ - 0.32 - c, - 0.98 ], [ - 0.32, - 0.98 + c ], [ - 0.32, - 0.6 ], [ - 0.66, - 0.6 ] ];
	// torn off it leaves the open foot of the housing and the cables to the gunner
	kit.stump( 'sosna', () => { kit.prism( 'y', out.map( ( [ x, z ] ) => [ - 0.49 + ( x + 0.49 ) * 0.97, - 0.79 + ( z + 0.79 ) * 0.97 ] ), 0.52, 0.7, { bevel: 0.004, lod: 2, mat: 'inside' } ); for ( let i = 0; i < 6; i ++ ) { const a = out[ i ], b = out[ ( i + 1 ) % 6 ], h = q => 0.77 + 0.07 * wob( q * 2.3, i, 1 ); kit.plate( [ [ a[ 0 ], 0.68, a[ 1 ] ], [ b[ 0 ], 0.68, b[ 1 ] ], [ b[ 0 ], h( i + 1 ), b[ 1 ] ], [ a[ 0 ], h( i ), a[ 1 ] ] ], 0.01, { bevel: 0, lod: 2 } ); } for ( let i = 0; i < 4; i ++ ) kit.tube( [ [ - 0.56 + i * 0.05, 0.69, - 0.78 ], [ - 0.58 + i * 0.07, 0.82, - 0.76 + 0.03 * i ], [ - 0.62 + i * 0.09, 0.78 + 0.02 * i, - 0.7 - 0.05 * i ] ], 0.01, { mat: 'black', seg: 5, lod: 1, round: 0.05 } ); } );
	kit.piece( 'sosna', () => kit.with( { flex: p => ( p[ 1 ] - 0.65 ) / 0.37 }, () => {

	kit.prism( 'y', out, 0.52, 1.02, { bevel: 0.012, lod: 3, cell: 0.2 } ); kit.box( [ - 0.55, 1.015, - 0.86 ], [ - 0.43, 1.03, - 0.76 ], { bevel: 0.004, cell: 0 } ); for ( const [ x, z ] of [ [ - 0.61, - 0.9 ], [ - 0.37, - 0.9 ], [ - 0.61, - 0.65 ], [ - 0.37, - 0.65 ] ] ) kit.bolt( [ x, 1.02, z ], UP, 0.014 );
	kit.boltRow( [ - 0.32, 0.72, - 0.88 ], [ - 0.32, 0.72, - 0.64 ], 3, RIGHT, 0.011 ); kit.boltRow( [ - 0.66, 0.72, - 0.64 ], [ - 0.66, 0.72, - 0.88 ], 3, [ - 1, 0, 0 ], 0.011 );
	kit.stand( [ - 0.49, 0.83, - 0.98 ], [ 0, 0, - 1 ], () => {

		kit.variant( 2, open => {

			if ( open ) { kit.window( 0.2, 0.2, { rim: 0.02, deep: 0.012 } ); kit.at( [ - 0.125, 0.006, 0 ], { roll: 1.9 }, () => kit.box( [ 0, 0, - 0.14 ], [ 0.24, 0.012, 0.14 ], { bevel: 0.004, cell: 0 } ) ); }
			else { kit.box( [ - 0.125, - 0.002, - 0.15 ], [ 0.125, 0.014, 0.14 ], { bevel: 0.005, cell: 0, lod: 1 } ); kit.hinge( [ - 0.125, 0.014, - 0.1 ], [ - 0.125, 0.014, 0.1 ], 0.011, 3, { seg: 7 } ); kit.box( [ 0.085, 0.012, - 0.03 ], [ 0.14, 0.026, 0.03 ], { bevel: 0.004, lod: 0 } ); }

		}, [ 0.45, 0.55 ] );

	}, UP );

	} ) );

}

/** Stowage box at the back of the turret inside its bar cage, snorkel tube across the top. */
function rear( kit ) {

	kit.on( 'turret', () => {

		kit.piece( 'bin', () => kit.with( { flex: p => ( p[ 2 ] - 1.24 ) / 0.46 * ( 0.5 + 0.5 * Math.abs( p[ 0 ] ) / 0.85 ) }, () => {

			kit.box( [ - 0.85, 0.12, 1.24 ], [ 0.85, 0.6, 1.7 ], { bevel: 0.018, lod: 3, cell: 0.2 } );
			for ( const x of [ - 0.43, 0.43 ] ) { kit.box( [ x - 0.4, 0.596, 1.27 ], [ x + 0.4, 0.614, 1.67 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.handle( [ x - 0.07, 0.5, 1.7 ], [ x + 0.07, 0.5, 1.7 ], [ 0, 0, 0.035 ], 0.008, { seg: 5 } ); }

		} ) );
		kit.stump( 'bin', () => { for ( const x of [ - 0.6, 0.6 ] ) for ( const y of [ 0.2, 0.44 ] ) { kit.box( [ x - 0.05, y - 0.03, 1.16 ], [ x + 0.05, y + 0.03, 1.27 ], { bevel: 0.004, lod: 2 } ); kit.bolt( [ x, y, 1.27 ], [ 0, 0, 1 ], 0.016 ); } } );
		// snorkel: flanged tube in two saddles, a little off centre as on every photo
		kit.piece( 'snorkel', () => kit.with( { flex: p => Math.abs( p[ 0 ] - 0.05 ) / 1.1 }, () => kit.at( [ 0.06, 0.79, 1.56 ], () => {

			const R = 0.145; kit.lathe( [ [ - 1.15, 0 ], [ - 1.15, R - 0.02 ], [ - 1.14, R + 0.022 ], [ - 1.08, R + 0.022 ], [ - 1.075, R ], [ 1.0, R ], [ 1.005, R + 0.03 ], [ 1.08, R + 0.03 ], [ 1.09, R + 0.01 ], [ 1.09, 0 ] ], { axis: 'x', crease: 40, cell: 0.3, lod: 3 } );
			for ( const x of [ - 0.62, 0.58 ] ) { kit.lathe( [ [ x - 0.02, R + 0.001 ], [ x - 0.018, R + 0.01 ], [ x + 0.018, R + 0.01 ], [ x + 0.02, R + 0.001 ] ], { axis: 'x', lod: 1 } ); kit.box( [ x - 0.03, - 0.195, - 0.1 ], [ x + 0.03, - 0.1, 0.1 ], { bevel: 0.008, lod: 1 } ); }
			for ( let i = 0; i < 6; i ++ ) { const a = ( i + 0.5 ) / 3 * Math.PI; kit.bolt( [ 1.09, Math.cos( a ) * 0.115, Math.sin( a ) * 0.115 ], RIGHT, 0.011 ); }

		} ) ) );
		kit.piece( 'bin', () => kit.stump( 'snorkel', () => { for ( const x of [ - 0.56, 0.64 ] ) kit.tube( [ [ x, 0.61, 1.42 ], [ x, 0.7, 1.4 ], [ x + 0.03, 0.72, 1.5 ], [ x + 0.05, 0.63, 1.58 ] ], 0.012, { flat: true, seg: 4, mat: 'steel', lod: 1, round: 0.05 } ); } ) );
		// bars round the box from one row of side boxes to the other, open on top
		const splay = p => ( 0.68 - p[ 1 ] ) / 0.5 * ( 0.72 + 0.28 * wob( p[ 0 ] * 2.3, p[ 2 ] * 2, p[ 1 ] * 7 ) ), bars = fn => kit.piece( 'turret_bars', () => kit.with( { flex: splay }, fn ) );
		const path = [ [ 1.33, 0.95 ], [ 1.24, 1.55 ], [ 1.1, 1.9 ], [ - 1.1, 1.9 ], [ - 1.24, 1.55 ], [ - 1.33, 0.95 ] ];
		for ( let k = 0; k + 1 < path.length; k ++ ) bars( () => {

			const [ a, b ] = [ path[ k ], path[ k + 1 ] ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = [ ( b[ 1 ] - a[ 1 ] ) / L, 0, - ( b[ 0 ] - a[ 0 ] ) / L ];
			kit.stand( [ ( a[ 0 ] + b[ 0 ] ) / 2, 0.42, ( a[ 1 ] + b[ 1 ] ) / 2 ], n, () => {

				for ( let i = 0; i < 7; i ++ ) kit.box( [ - L / 2, - 0.034, - 0.2435 + i * 0.08 ], [ L / 2, 0, - 0.2365 + i * 0.08 ], { mat: 'bars', bevel: 0, cell: 0.34, lod: 1, open: [ 'left', 'right' ] } );
				for ( let i = 0; i < 4; i ++ ) kit.box( [ - L / 2, - 0.02, - 0.251 + i * 0.16 ], [ L / 2, 0, - 0.229 + i * 0.16 ], { mat: 'bars', bevel: 0, cell: 0, from: 2, lod: 2, open: [ 'left', 'right' ] } );
				for ( const x of L > 1 ? [ - 0.95, - 0.32, 0.32, 0.95 ] : [ - L / 2 + 0.06, L / 2 - 0.06 ] ) kit.box( [ x - 0.013, - 0.046, - 0.255 ], [ x + 0.013, - 0.032, 0.255 ], { mat: 'bars', bevel: 0, cell: 0, lod: 1 } );
				kit.patch( [ [ - L / 2, - 0.03, 0.24 ], [ L / 2, - 0.03, 0.24 ], [ L / 2, - 0.03, - 0.24 ], [ - L / 2, - 0.03, - 0.24 ] ], UP, { from: 3, mat: 'cage' } );

			}, UP );

		} );
		bars( () => { for ( const x of [ - 0.75, 0.75 ] ) kit.rod( [ x, 0.3, 1.69 ], [ x, 0.3, 1.87 ], 0.016, { lod: 1 } ); } );
		kit.stump( 'turret_bars', () => kit.both( () => { for ( const y of [ 0.26, 0.42 ] ) kit.tube( [ [ 0.88, y, 0.78 ], [ 1.06, y, 0.86 ], [ 1.13, y - 0.05, 0.93 ] ], 0.014, { seg: 6, lod: 1, round: 0.04 } ); } ) );

	} );

}

/** Heavy machine gun of the commander on its cradle over the cupola. */
function machineGun( kit ) {

	kit.piece( 'nsvt', { frames: [ 'aa', 'aa_gun' ] } );
	kit.on( 'turret', () => kit.stump( 'nsvt', () => kit.at( [ 0.4, 0.77, 0.14 ], () => { for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.37, 0.04 ], [ - 0.25, 0.04 ], [ - 0.27, 0.13 ], [ - 0.31, 0.16 ], [ - 0.35, 0.11 ] ], s * 0.065 - 0.011, s * 0.065 + 0.011, { bevel: 0.003, lod: 2 } ); kit.box( [ - 0.13, 0.035, - 0.4 ], [ 0.13, 0.07, - 0.22 ], { bevel: 0.008, lod: 2 } ); } ) ) );

	kit.on( 'aa', () => {

		kit.with( { mat: 'cast' }, () => kit.lathe( [ [ 0.052, 0.35 ], [ 0.07, 0.345 ], [ 0.07, 0.29 ], [ 0.052, 0.285 ] ], { axis: 'y', lod: 1 } ) );
		for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.36, 0.05 ], [ - 0.24, 0.05 ], [ - 0.26, 0.36 ], [ - 0.34, 0.37 ] ], s * 0.065 - 0.011, s * 0.065 + 0.011, { bevel: 0.005, lod: 2 } ); kit.box( [ - 0.13, 0.045, - 0.4 ], [ 0.13, 0.085, - 0.22 ], { bevel: 0.008 } );
		kit.tube( [ [ 0.1, 0.08, - 0.28 ], [ 0.15, 0.2, - 0.1 ], [ 0.12, 0.3, 0.02 ] ], 0.014, { round: 0.06 } );

	} );
	kit.on( 'aa_gun', () => {

		kit.machineGun( 'kord', 1.1, { ammo: false } ); kit.rod( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], 0.02, { mat: 'steel' } ); kit.box( [ - 0.055, - 0.1, - 0.35 ], [ 0.055, - 0.07, 0.3 ], { bevel: 0.006, lod: 1 } );
		// belt box on the left, collimator above
		kit.box( [ - 0.27, - 0.12, - 0.16 ], [ - 0.085, 0.09, 0.14 ], { bevel: 0.012, lod: 3 } ); kit.box( [ - 0.265, 0.088, - 0.15 ], [ - 0.09, 0.1, 0.13 ], { bevel: 0.004, lod: 0 } ); kit.at( [ 0, 0.17, 0.1 ], () => { kit.box( [ - 0.035, - 0.025, - 0.06 ], [ 0.035, 0.035, 0.05 ], { bevel: 0.008 } ); kit.rod( [ 0, - 0.12, 0 ], [ 0, - 0.02, 0 ], 0.012 ); } );

	} );

}

function gun( def, kit ) {

	kit.on( 'turret_gun', () => {

		kit.armour( () => true, { bevel: 0.03, lod: 3, matOf: () => 'cast' } ); boot( kit, { a: 0.285, b: 0.2, y0: - 0.015, z0: - 0.45, r: 0.138, z1: - 0.98, mat: 'tarp' } );
		// port of the coaxial gun
		kit.rod( [ 0.22, 0.04, - 0.4 ], [ 0.22, 0.04, - 0.62 ], 0.013, { mat: 'dark' } ); kit.lathe( [ [ - 0.42, 0.14 ], [ - 1.0, 0.134 ], [ - 1.02, 0.12 ] ], { cell: 0, lod: 1 } ); kit.hot( 'barrel', [ 0, 0, - 1 ], 0.4, 0.5, 0.4 );

	} );
	tube125( def, kit );
	// canvas cover of the muzzle, pushed back and tied behind it
	const Z = def.weapons.find( w => w.id === '2a46m5' ).muzzles[ 0 ][ 2 ];
	kit.on( 'barrel', () => kit.with( { burns: true, mat: 'pale' }, () => {

		kit.skin( ( u, v ) => { const t = v * Math.PI * 2, r = 0.102 + 0.016 * Math.sin( u * Math.PI ) + 0.008 * Math.sin( u * 26 + Math.sin( t * 2 ) * 1.5 ) + 0.005 * Math.sin( t * 5 + u * 9 ); return [ Math.cos( t ) * r, Math.sin( t ) * r, Z + 0.34 - u * 0.31 ]; }, [ 9, 16 ], 0.5, { wrapV: true, lod: 2 } ); kit.lathe( [ [ Z + 0.34, 0.102 ], [ Z + 0.18, 0.118 ], [ Z + 0.03, 0.102 ] ], { seg: 24, from: 3, lod: 3 } );
		for ( const q of [ 0.3, 0.08 ] ) kit.lathe( [ [ Z + q + 0.012, 0.104 ], [ Z + q + 0.008, 0.116 ], [ Z + q - 0.008, 0.116 ], [ Z + q - 0.012, 0.104 ] ], { mat: 'webbing', lod: 0 } );

	} ) );

}

/** What differs from tank to tank. */
function stowage( kit ) {

	kit.on( 'turret', () => {

		// wind shield of the commander's hatch: a plate with a window, canvas below it
		kit.maybe( 0.45, () => kit.at( [ 0.4, 0.86, 0.5 ], { pitch: - 0.12 }, () => {

			kit.prism( 'z', [ [ - 0.3, 0.12 ], [ 0.3, 0.12 ], [ 0.3, 0.42 ], [ 0.2, 0.54 ], [ - 0.2, 0.54 ], [ - 0.3, 0.42 ] ], - 0.008, 0.008, { bevel: 0.003, cell: 0, lod: 2 } );
			for ( const s of [ - 1, 1 ] ) kit.box( [ - 0.13, 0.3, s * 0.009 ], [ 0.13, 0.42, s * 0.012 ], { mat: 'glass', bevel: 0, lod: 1 } ); kit.with( { mat: 'pale', burns: true }, () => kit.skin( ( u, v ) => [ ( u - 0.5 ) * 0.58, 0.14 - v * 0.2, 0.012 * Math.sin( u * 14 ) * v ], [ 8, 2 ], 0.3, { double: true, lod: 1 } ) );

		} ) );
		// on the box at the back, and between it and the bars: they fall with what holds them
		kit.piece( 'bin', () => { kit.maybe( 0.55, () => kit.at( [ - 0.4, 0.61, 1.4 ], { yaw: 0.05 }, () => kit.tarpRoll( 0.75, 0.07, { seed: 3 } ) ) ); kit.maybe( 0.4, () => kit.at( [ 0.5, 0.61, 1.36 ], { yaw: - 0.08 }, () => kit.bag( 0.5, 0.17, 0.26, { seed: 8, mat: 'canvas' } ) ) ); } );
		kit.piece( 'turret_bars', () => { for ( const [ x, seed ] of [ [ - 0.95, 2 ], [ 0.98, 6 ] ] ) kit.maybe( 0.5, () => kit.at( [ x, 0.12, 1.55 ], { yaw: 1.5 }, () => kit.bag( 0.4, 0.3, 0.2, { seed, mat: seed > 4 ? 'coyote' : 'canvas' } ) ) ); } );

	} );
	kit.on( 'hull', () => {

		// silver tow cable draped over the stern
		kit.variant( 3, i => { if ( i < 2 ) { const s = i ? 1 : - 1; kit.cable( [ [ s * 1.0, 1.36, 3.47 ], ...droop( [ s * 0.95, 1.47, 3.4 ], [ - s * 0.5, 1.47, 3.36 ], - 0.02, 3 ), [ - s * 0.98, 1.42, 3.46 ], [ - s * 0.76, 0.98, 3.56 ] ], 0.016 ); } }, [ 0.4, 0.35, 0.25 ] );
		// log behind the stern, on the struts of the bar armour
		kit.maybe( 1, () => kit.piece( 'log', () => kit.with( { flex: p => ( 0.9 - p[ 0 ] ) / 2.2 }, () => log( kit, [ 0.03, 1.475, 3.565 ], 2.75, 0.105, 'logpaint' ) ) ) );
		kit.stump( 'log', () => { for ( const s of [ - 0.8, 0.86 ] ) kit.tube( [ [ s, 1.36, 3.44 ], [ s, 1.3, 3.5 ], [ s + 0.02, 1.16, 3.53 ], [ s + 0.04, 1.1, 3.6 ] ], 0.012, { flat: true, seg: 4, mat: 'steel', lod: 1, round: 0.06 } ); } );
		kit.maybe( 0.4, () => kit.at( [ 1.52, 1.525, - 2.2 ], { yaw: 1.57 }, () => kit.tarpRoll( 0.72, 0.075, { seed: 5, mat: 'canvas' } ) ) ); kit.maybe( 0.35, () => kit.at( [ 1.5, 1.462, 2.42 ], { yaw: 1.5 }, () => kit.crate( 0.5, 0.16, 0.28 ) ) );
		kit.maybe( 0.3, () => kit.at( [ - 1.5, 1.462, 2.75 ], { yaw: 0.2 }, () => kit.jerrycan( { mat: 'paint' } ) ) );

	} );

}
`;export{e as default};