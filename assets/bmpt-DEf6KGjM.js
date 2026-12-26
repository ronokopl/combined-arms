var e=`// BMPT "Terminator": T-90A hull under angular hoods, tall boxes and two layers of side armour, a flat faceted cover where the tank has its turret, two pillars that lean back with a closed gun cradle between them,
// two armoured missile pods outside, drum sight on the right pillar, mast on the left one, a grenade launcher over each track. Hull and running gear: t72-family.js. Sources: docs/reference/bmpt.md.
import { UP, lr, hung, onto, scraps, glacisY, surfaces, hull, deck, stern, gear, cage, smoke, mast, whip, droop, quad, piece } from './t72-family.js';
import { sub, unit, wobble } from './kit.js';

const RIGHT = [ 1, 0, 0 ], AHEAD = [ 0, 0, - 1 ], BACK = [ 0, 0, 1 ];

export function build( def, kit ) {

	surfaces( def, kit, { color: [ 66, 74, 55 ] } );          // one dark olive on every photograph
	kit.surface( 'plug', { from: 'rubber', color: [ 112, 34, 28 ], rough: 0.7, dirt: 0.3 } );       // red covers of the missile tubes
	hull( def, kit, { top: 1.46, hoods: false } ); deck( def, kit, { lift: 0.03 } ); stern( def, kit ); gear( def, kit, { pockets: 8 } );
	glacis( def, kit ); kit.on( 'hull', () => { for ( const s of [ 1, - 1 ] ) { hood( def, kit, s ); boxes( def, kit, s ); station( kit, s ); } } );
	sides( def, kit ); rear( def, kit );
	cover( def, kit ); for ( const s of [ 1, - 1 ] ) { pillar( def, kit, s ); pod( def, kit, s ); grenades( def, kit, s ); } sights( kit ); cradle( def, kit );

}

// ---------------------------------------------------------------- hull

/** Two rows of flat Relikt boxes, ribs in the middle three. */
function glacis( def, kit ) {

	for ( let i = 1; i <= 10; i ++ ) {

		const id = \`era_glacis_\${ i }\`, column = ( i - 1 ) % 5;
		kit.onPlate( id, ( w, l ) => { for ( const x of [ - 0.42, 0.42 ] ) for ( const z of [ - 0.4, 0.4 ] ) kit.rod( [ x * w, - 0.102, z * l ], [ x * w, - 0.06, z * l ], 0.015, { mat: 'steel', seg: 6, lod: 0 } ); } );
		kit.reactive( id, () => kit.onPlate( id, ( w, l ) => {

			kit.box( [ - w / 2 + 0.004, - 0.085, - l / 2 ], [ w / 2 - 0.004, 0, l / 2 ], { bevel: 0.012, cell: 0, lod: 3 } );
			if ( column > 0 && column < 4 ) for ( let k = 0; k < 4; k ++ ) kit.box( [ - w * 0.4, - 0.002, ( k - 1.5 ) * l * 0.2 - 0.018 ], [ w * 0.4, 0.014, ( k - 1.5 ) * l * 0.2 + 0.018 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } );
			for ( const x of [ - 0.455, 0.455 ] ) for ( const z of [ - 0.42, 0, 0.42 ] ) kit.bolt( [ x * w, 0, z * l ], UP, 0.013 );

		} ) );

	}

}

/** Hood over the front wheel: a flat nose, a long flat top and an upright cheek, seams with rows of screws, headlamp in a basket on its inner side. */
function hood( def, kit, s ) {

	const own = \`hood_\${ lr( s ) }\`, side = new RegExp( \`^hood_.*_\${ lr( s ) }$\` ), TOP = [ 0, 0.8 / 0.8105, - 0.13 / 0.8105 ], NOSE = [ 0, 0.32 / 0.4742, - 0.35 / 0.4742 ], ACROSS = [ [ 1.16, 1.78 ], [ 1.14, 1.8 ] ];
	const y = z => z < - 3.3 ? 1.33 + ( z + 3.3 ) * 0.35 / 0.32 : 1.33 + ( z + 3.3 ) * 0.1625, give = p => 0.7 * ( - 2.5 - p[ 2 ] ) / 1.12;
	onto( def, kit, own, give, () => {

		kit.armour( p => side.test( p.id ), { bevel: 0.01, cell: 0.24, lod: 3 } );
		kit.polys( def.armor.filter( p => side.test( p.id ) ).map( p => ( { v: p.verts.map( v => [ v[ 0 ] - s * ( v[ 0 ] * s > 1.5 ? 0.005 : - 0.005 ), v[ 1 ] - 0.004, v[ 2 ] + 0.004 ] ).reverse() } ) ), { mat: 'low', bevel: 0, cell: 0, lod: 2 } );
		kit.mirrored( s, () => {

			// flat plates on both slopes, held by screws along their edges, seam over the bend
			for ( const [ a, b, n, [ x0, x1 ] ] of [ [ - 3.57, - 3.34, NOSE, ACROSS[ 0 ] ], [ - 3.25, - 2.9, TOP, ACROSS[ 1 ] ], [ - 2.87, - 2.53, TOP, ACROSS[ 1 ] ] ] ) {

				const up = ( z, d ) => [ y( z ) + n[ 1 ] * d, z + n[ 2 ] * d ], q = ( x, z ) => [ x, ...up( z, 0.011 ) ]; kit.plate( [ q( x0, b ), q( x1, b ), q( x1, a ), q( x0, a ) ], 0.014, { bevel: 0.004, cell: 0.3, lod: 1 } );
				for ( const x of [ x0 + 0.035, x1 - 0.035 ] ) kit.boltRow( [ x, ...up( a + 0.04, 0.011 ) ], [ x, ...up( b - 0.04, 0.011 ) ], 3, n, 0.0115 ); kit.boltRow( [ x0 + 0.18, ...up( a + 0.035, 0.011 ) ], [ x1 - 0.18, ...up( a + 0.035, 0.011 ) ], 3, n, 0.0115 );

			}
			kit.weld( [ [ 1.12, 1.332, - 3.302 ], [ 1.82, 1.332, - 3.302 ] ], 0.01 ); kit.boltRow( [ 1.82, 1.06, - 3.42 ], [ 1.82, 1.06, - 2.6 ], 6, RIGHT, 0.012 ); kit.boltRow( [ 1.82, 1.27, - 3.22 ], [ 1.82, 1.38, - 2.56 ], 5, RIGHT, 0.012 );
			kit.stand( [ 1.47, y( - 3.075 ) + 0.012, - 3.075 ], TOP, () => kit.handle( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], [ 0, 0.04, 0 ], 0.009, { seg: 6 } ) );
			for ( const x of [ 1.124, 1.816 ] ) kit.rod( [ x, 0.982, - 3.61 ], [ x, 0.982, - 2.5 ], 0.009, { seg: 6, lod: 1 } );
			// upright lip and the rubber under it
			kit.box( [ 1.12, 0.86, - 3.632 ], [ 1.82, 0.99, - 3.612 ], { bevel: 0.005, cell: 0.3, lod: 2 } ); kit.boltRow( [ 1.2, 0.9, - 3.632 ], [ 1.74, 0.9, - 3.632 ], 5, AHEAD, 0.011 );
			kit.with( { mat: 'flap', burns: true, ao: 0.8 }, () => kit.skin( ( u, v ) => [ 1.13 + 0.68 * v, 0.88 - 0.3 * u, - 3.612 + 0.05 * u * u + 0.012 * wobble( v * 6, u * 3 ) * u ], [ 4, 7 ], 0.6, { double: true, lod: 2 } ) );
			// headlamp, marker lamp, their basket
			kit.at( [ 1.03, 1.475, - 2.66 ], () => {

				kit.tube( [ [ 0.1, - 0.09, 0.08 ], [ 0, - 0.09, 0.08 ], [ 0, - 0.02, 0.08 ] ], 0.018, { seg: 7, round: 0.03 } ); kit.lamp( 0.075, { depth: 0.12, mat: 'dark' } ); kit.at( [ 0, - 0.115, 0.04 ], () => kit.guard( 0.2, 0.225, 0.13, 0.008, 4 ) );
				for ( const x of [ - 0.1, 0.1 ] ) kit.tube( [ [ x, 0.11, 0.04 ], [ x, 0.09, 0.13 ], [ x, - 0.1, 0.13 ] ], 0.008, { seg: 5, lod: 0, round: 0.03 } );

			} );

		} );

	} );
	kit.stump( own, () => kit.mirrored( s, () => { scraps( kit, [ 1.27, 1.146, - 3.2 ], [ 1.74, 1.146, - 3.2 ], 5, [ 0, - 0.35, - 0.94 ], [ 0, 0.94, - 0.35 ] ); scraps( kit, [ 1.27, 1.456, - 2.505 ], [ 1.76, 1.456, - 2.505 ], 4, [ 0, 0.1, - 0.99 ], UP ); } ) );

}

/** Low box behind the hood, the tall one back to the stern, bins on top of its rear end, lamps and a hook at the end. */
function boxes( def, kit, s ) {

	const latch = ( x, y, z ) => { kit.box( [ x - 0.002, y - 0.055, z - 0.018 ], [ x + 0.016, y + 0.02, z + 0.018 ], { bevel: 0.004, cell: 0, lod: 0 } ); kit.box( [ x - 0.05, y + 0.004, z - 0.02 ], [ x + 0.014, y + 0.022, z + 0.02 ], { bevel: 0.004, cell: 0, lod: 0 } ); };
	kit.mirrored( s, () => {

		kit.box( [ 1.25, 1.15, - 2.5 ], [ 1.78, 1.46, - 1.665 ], { bevel: 0.012, cell: 0.3, lod: 3 } ); kit.box( [ 1.29, 1.455, - 2.46 ], [ 1.75, 1.472, - 2.08 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } );
		for ( const x of [ 1.32, 1.72 ] ) kit.boltRow( [ x, 1.472, - 2.42 ], [ x, 1.472, - 2.12 ], 3, UP, 0.012 ); kit.boltRow( [ 1.78, 1.38, - 2.42 ], [ 1.78, 1.38, - 1.74 ], 5, RIGHT, 0.012 );
		kit.box( [ 1.27, 1.15, - 1.66 ], [ 1.74, 1.8, 3.3 ], { bevel: 0.014, cell: 0.3, lod: 3 } );
		// lids over the front part: hinges on the inner edge, latches on the outer one, grips, a rib
		for ( const [ a, b ] of [ [ - 1.62, - 0.82 ], [ - 0.78, 0.02 ], [ 0.06, 0.86 ], [ 0.9, 1.66 ] ] ) {

			const m = ( a + b ) / 2; kit.box( [ 1.29, 1.796, a ], [ 1.725, 1.818, b ], { bevel: 0.006, cell: 0.3, open: [ 'bottom' ], lod: 2 } ); kit.box( [ 1.36, 1.814, a + 0.1 ], [ 1.42, 1.828, b - 0.1 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 0 } );
			for ( const z of [ a + 0.15, b - 0.15 ] ) { kit.hinge( [ 1.285, 1.818, z - 0.05 ], [ 1.285, 1.818, z + 0.05 ], 0.012, 3, { seg: 7 } ); latch( 1.737, 1.806, z ); } kit.handle( [ 1.62, 1.818, m - 0.07 ], [ 1.62, 1.818, m + 0.07 ], [ 0.045, 0.012, 0 ], 0.008, { seg: 5 } );

		}
		// front wall: seen behind the grenade launcher
		kit.stand( [ 1.505, 1.62, - 1.66 ], AHEAD, () => { kit.box( [ - 0.19, - 0.002, - 0.13 ], [ 0.19, 0.012, 0.13 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.165, 0.165 ] ) kit.boltRow( [ x, 0.012, - 0.1 ], [ x, 0.012, 0.1 ], 3, UP, 0.011 ); }, UP );
		// inner wall, towards the carriage: ribs
		for ( const z of [ - 1.2, - 0.4, 0.4, 1.2, 2.0, 2.8 ] ) kit.box( [ 1.258, 1.43, z - 0.02 ], [ 1.272, 1.78, z + 0.02 ], { bevel: 0.003, cell: 0, lod: 1 } );
		// stern end: lamps in a guard, hook, flap behind the track
		kit.at( [ 1.6, 1.62, 3.305 ], { yaw: Math.PI }, () => { kit.box( [ - 0.1, - 0.06, - 0.03 ], [ 0.1, 0.06, 0.01 ], { bevel: 0.007, lod: 1 } ); kit.at( [ - 0.045, 0, - 0.03 ], () => kit.lamp( 0.036, { depth: 0.03, colour: 'red', mat: 'dark' } ) ); kit.at( [ 0.045, 0, - 0.03 ], () => kit.lamp( 0.03, { depth: 0.03, mat: 'dark' } ) ); kit.at( [ 0, - 0.08, - 0.01 ], () => kit.guard( 0.24, 0.17, 0.08, 0.007, 3 ) ); } );
		kit.stand( [ 1.38, 1.36, 3.3 ], BACK, () => { kit.box( [ - 0.07, - 0.002, - 0.09 ], [ 0.07, 0.02, 0.09 ], { bevel: 0.006, lod: 1 } ); kit.tube( [ [ 0, 0.01, - 0.05 ], [ 0, 0.09, - 0.05 ], [ 0, 0.1, 0.04 ], [ 0, 0.05, 0.05 ] ], 0.016, { seg: 7, round: 0.03 } ); }, UP );
		kit.with( { mat: 'flap', burns: true, ao: 0.8 }, () => kit.skin( ( u, v ) => [ 1.72 - 0.58 * v, 0.96 - 0.32 * u, 3.585 - 0.04 * u * u + 0.014 * wobble( v * 6, u * 3 ) * u ], [ 4, 7 ], 0.6, { double: true, lod: 2 } ) );

	} );
	const own = \`topbin_\${ lr( s ) }\`, give = p => 0.45 * ( p[ 1 ] - 1.8 ) / 0.26;
	onto( def, kit, own, give, () => kit.mirrored( s, () => { for ( const [ a, b ] of [ [ 1.7, 2.46 ], [ 2.48, 3.24 ] ] ) {

		kit.box( [ 1.27, 1.803, a ], [ 1.74, 2.045, b ], { bevel: 0.012, cell: 0.22, lod: 3 } ); kit.box( [ 1.26, 2.025, a + 0.004 ], [ 1.752, 2.06, b - 0.004 ], { bevel: 0.008, cell: 0.22, lod: 2 } );
		for ( const z of [ a + 0.15, b - 0.15 ] ) { latch( 1.745, 2.03, z ); kit.hinge( [ 1.255, 2.045, z - 0.05 ], [ 1.255, 2.045, z + 0.05 ], 0.012, 3, { seg: 7 } ); } kit.handle( [ 1.74, 1.93, ( a + b ) / 2 - 0.07 ], [ 1.74, 1.93, ( a + b ) / 2 + 0.07 ], [ 0.045, 0, 0 ], 0.008, { seg: 5 } );
		for ( const x of [ 1.4, 1.61 ] ) kit.box( [ x - 0.02, 2.056, a + 0.08 ], [ x + 0.02, 2.07, b - 0.08 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 0 } );

	} } ) );
	kit.stump( own, () => kit.mirrored( s, () => { scraps( kit, [ 1.3, 1.804, 1.76 ], [ 1.3, 1.804, 3.18 ], 6, UP, RIGHT ); kit.boltRow( [ 1.68, 1.803, 1.8 ], [ 1.68, 1.803, 3.14 ], 5, UP, 0.012 ); } ) );

}

/** Place of a grenadier: rectangular hatch, before it the armoured head of his sight with a square window and a flat roof. */
function station( kit, s ) {

	kit.mirrored( s, () => { kit.box( [ 0.47, 1.415, - 1.95 ], [ 0.5, 1.452, - 1.37 ], { bevel: 0.004, lod: 1 } ); kit.box( [ 0.47, 1.415, - 1.4 ], [ 0.97, 1.452, - 1.37 ], { bevel: 0.004, lod: 1 } ); for ( const z of [ - 1.8, - 1.52 ] ) kit.hinge( [ 0.955, 1.44, z - 0.06 ], [ 0.955, 1.44, z + 0.06 ], 0.018, 3 ); } );
	kit.mirrored( s, () => { kit.box( [ 0.505, 1.412, - 1.915 ], [ 0.935, 1.446, - 1.405 ], { bevel: 0.008, cell: 0, lod: 3 } ); kit.box( [ 0.56, 1.444, - 1.86 ], [ 0.88, 1.458, - 1.46 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.handle( [ 0.6, 1.457, - 1.74 ], [ 0.6, 1.457, - 1.58 ], [ 0, 0.04, 0 ], 0.009 ); } );
	kit.mirrored( s, () => {

		kit.box( [ 0.5, 1.415, - 2.16 ], [ 0.94, 1.66, - 1.965 ], { bevel: 0.012, cell: 0, lod: 3 } ); kit.box( [ 0.48, 1.655, - 2.21 ], [ 0.96, 1.675, - 1.95 ], { bevel: 0.006, cell: 0, lod: 2 } );
		kit.stand( [ 0.68, 1.555, - 2.16 ], AHEAD, () => kit.window( 0.2, 0.12, { rim: 0.022, deep: 0.016 } ), UP ); kit.stand( [ 0.86, 1.555, - 2.16 ], AHEAD, () => kit.window( 0.06, 0.09, { rim: 0.014, deep: 0.012 } ), UP );
		for ( const x of [ 0.53, 0.91 ] ) for ( const z of [ - 2.17, - 1.99 ] ) kit.bolt( [ x, 1.675, z ], UP, 0.012 ); for ( const y of [ 1.47, 1.61 ] ) kit.boltRow( [ 0.94, y, - 2.12 ], [ 0.94, y, - 2.0 ], 2, RIGHT, 0.011 );

	} );

}

/** Below: two rows of flat panels over the reactive tiles, a window of bars beside the last wheels, a panel cut up at the end. Above: a row of eight leaning plates. */
function sides( def, kit ) {

	const give = p => 0.9 * ( 1.4 - p[ 1 ] ) / 0.66, cuts = [ - 3, - 1.587, - 0.173, 1.26 ];
	kit.on( 'hull', () => kit.both( s => {

		for ( let i = 0; i < 3; i ++ ) {

			const own = \`skirt_\${ lr( s ) }\${ i + 1 }\`, a = cuts[ i ] + 0.004, b = cuts[ i + 1 ] - 0.004;
			kit.piece( own, () => kit.with( { flex: give }, () => {

				kit.box( [ 1.828, 0.745, a ], [ 1.842, 1.4, b ], { mat: 'low', bevel: 0.003, cell: 0.2, lod: 3 } ); for ( const y of [ 0.8, 1.06, 1.35 ] ) kit.box( [ 1.76, y - 0.018, a + 0.02 ], [ 1.83, y + 0.018, b - 0.02 ], { mat: 'low', bevel: 0.004, cell: 0, lod: 1 } );
				kit.with( { mat: 'flap', burns: true }, () => kit.skin( ( u, v ) => [ 1.84 + 0.012 * wobble( v * 9, u, i ) * u, 0.77 - 0.13 * u, b + ( a - b ) * v ], [ 2, 10 ], 0.4, { double: true, lod: 1 } ) );

			} ) );
			kit.stump( own, () => { scraps( kit, [ 1.765, 1.37, a + 0.06 ], [ 1.765, 1.37, b - 0.06 ], 6, [ 0, - 1, 0 ], RIGHT ); for ( const z of [ a + 0.3, b - 0.3 ] ) kit.box( [ 1.74, 1.3, z - 0.03 ], [ 1.79, 1.39, z + 0.03 ], { bevel: 0.004, lod: 2 } ); } );

		}
		// carrier between fender and skirts
		kit.box( [ 1.74, 1.1, - 2.45 ], [ 1.775, 1.17, 3.3 ], { mat: 'low', bevel: 0.004, cell: 0.4, lod: 1 } ); for ( const z of [ - 2.3, - 1.6, - 0.9, - 0.2, 0.5, 1.22 ] ) kit.box( [ 1.76, 1.36, z - 0.02 ], [ 1.83, 1.4, z + 0.02 ], { mat: 'low', bevel: 0.004, cell: 0, lod: 1 } );

	} ) );
	for ( const s of [ 'r', 'l' ] ) {

		for ( let i = 1; i <= 6; i ++ ) kit.reactive( \`era_side_\${ s }_\${ i }\`, () => hung( def, kit, \`era_side_\${ s }_\${ i }\`, give, ( w, l ) => { for ( const v of [ - 1, 1 ] ) kit.at( [ 0, 0, v * l / 4 ], () => kit.stamp( 'side panel', () => {

			const a = w / 2 - 0.004, c = l / 4 - 0.004; kit.box( [ - a, - 0.046, - c ], [ a, 0, c ], { bevel: 0.006, cell: 0.2, lod: 3 } );
			for ( const x of [ - 0.92, - 0.31, 0.31, 0.92 ] ) for ( const z of [ - 0.78, 0.78 ] ) kit.bolt( [ x * a, 0, z * c ], UP, 0.0145 );

		} ) ); } ) );
		const S = s === 'r' ? 1 : - 1; cage( def, kit, \`cage_\${ s }\`, { bars: 11, posts: 3, struts: [ [ [ S * 1.87, 1.36, 1.45 ], [ S * 1.76, 1.16, 1.45 ] ], [ [ S * 1.87, 1.36, 2.4 ], [ S * 1.76, 1.16, 2.4 ] ] ] } );
		hung( def, kit, \`cage_\${ s }\`, give, ( w, l ) => { for ( const [ z, h ] of [ [ - l / 2 + 0.012, 0.022 ], [ 0.01, 0.034 ], [ l / 2 - 0.012, 0.022 ] ] ) kit.box( [ - w / 2, - 0.036, z - h ], [ w / 2, 0.004, z + h ], { bevel: 0.004, cell: 0, lod: 2 } ); for ( const x of [ - w / 2 + 0.014, 0, w / 2 - 0.014 ] ) kit.box( [ x - 0.014, - 0.036, - l / 2 ], [ x + 0.014, 0.003, l / 2 ], { bevel: 0.004, cell: 0, lod: 1 } ); } );
		hung( def, kit, \`skirt_rear_\${ s }\`, give, () => { const q = quad( def, \`skirt_rear_\${ s }\` ); kit.prism( 'y', piece( q, 0.01, 0.99 ), - 0.04, 0, { bevel: 0.006, cell: 0.2, lod: 3 } ); for ( const u of [ 0.1, 0.5, 0.9 ] ) for ( const v of [ 0.1, 0.86 ] ) { const [ x, z ] = q( u, v ); kit.bolt( [ x, 0, z ], UP, 0.0145 ); } } );
		// the leaning screen: eight plates, screws above and below, a big nut on every joint, arms to the box behind
		hung( def, kit, \`screen_\${ s }\`, p => 0.5 * ( 1.84 - p[ 1 ] ) / 0.44, ( w, l ) => { const n = 8, d = w / n; for ( let i = 0; i < n; i ++ ) kit.at( [ - w / 2 + d * ( i + 0.5 ), 0, 0 ], () => kit.stamp( 'screen plate', () => { kit.box( [ - d / 2 + 0.005, - 0.018, - l / 2 ], [ d / 2 - 0.005, 0, l / 2 ], { bevel: 0.005, cell: 0.24, lod: 3 } ); for ( const z of [ - 0.42, 0.42 ] ) kit.boltRow( [ - d * 0.36, 0, z * l ], [ d * 0.36, 0, z * l ], 4, UP, 0.013 ); } ) );
			for ( let i = 0; i <= n; i ++ ) { const x = - w / 2 + Math.min( Math.max( d * i, 0.03 ), w - 0.03 ); for ( const z of [ - 0.24, 0.24 ] ) kit.bolt( [ x, 0, z * l ], UP, 0.026 ); kit.box( [ x - 0.02, - 0.05, - l * 0.46 ], [ x + 0.02, - 0.018, l * 0.46 ], { mat: 'low', bevel: 0.003, cell: 0, lod: 1 } ); } } );
		kit.on( 'hull', () => kit.mirrored( S, () => { for ( let i = 0; i <= 8; i ++ ) { const z = - 1.57 + i * 0.5625; kit.rod( [ 1.73, 1.72, z ], [ 1.79, 1.72, z ], 0.016, { lod: 1 } ); kit.rod( [ 1.73, 1.47, z ], [ 1.825, 1.47, z ], 0.016, { lod: 1 } ); } } ) );

	}

}

/** Bars across the stern on double posts, a low screen behind the ring, tow cables. */
function rear( def, kit ) {

	const arms = []; for ( const x of [ - 1.2, - 0.42, 0.42, 1.2 ] ) arms.push( [ [ x, 1.32, 3.71 ], [ x * 0.9, 1.3, 3.4 ] ], [ [ x, 0.86, 3.71 ], [ x * 0.85, 1.02, 3.42 ] ] );
	cage( def, kit, 'cage_rear', { bars: 13, posts: 4, struts: arms } );
	hung( def, kit, 'cage_rear', p => ( 1.44 - p[ 1 ] ) * 1.2, ( w, l ) => { for ( const x of [ - 1.42, - 0.72, 0, 0.72, 1.42 ] ) for ( const e of [ - 0.035, 0.035 ] ) kit.box( [ x + e * ( Math.abs( x ) > 1 ? 0.6 : 1 ) - 0.009, - 0.036, - l / 2 ], [ x + e * ( Math.abs( x ) > 1 ? 0.6 : 1 ) + 0.009, 0.006, l / 2 ], { mat: 'bars', bevel: 0, cell: 0, lod: 1 } ); for ( const z of [ - l / 2, l / 2 ] ) kit.box( [ - w / 2, - 0.036, z - 0.014 ], [ w / 2, 0.004, z + 0.014 ], { bevel: 0.003, cell: 0, lod: 2 } ); } );
	kit.on( 'hull', () => { for ( const x of [ - 1, 0, 1 ] ) kit.rod( [ x, 1.72, 1.43 ], [ x, 1.44, 1.66 ], 0.014, { seg: 8, lod: 1 } ); } );
	kit.onPlate( 'cage_deck', ( w, l ) => { for ( let i = 0; i < 7; i ++ ) kit.box( [ - w / 2, - 0.03, ( i / 6 - 0.5 ) * l - 0.0035 ], [ w / 2, 0, ( i / 6 - 0.5 ) * l + 0.0035 ], { mat: 'bars', bevel: 0, cell: 0, lod: 1 } ); for ( let i = 0; i < 6; i ++ ) kit.box( [ ( i / 5 - 0.5 ) * ( w - 0.03 ) - 0.014, - 0.044, - l / 2 ], [ ( i / 5 - 0.5 ) * ( w - 0.03 ) + 0.014, 0.003, l / 2 ], { mat: 'bars', bevel: 0, cell: 0, lod: 1 } );
		kit.box( [ - w / 2, - 0.044, - l / 2 ], [ w / 2, - 0.038, l / 2 ], { mat: 'mesh', bevel: 0, lod: 2 } ); for ( const z of [ - l / 2 + 0.012, l / 2 - 0.012 ] ) kit.box( [ - w / 2, - 0.036, z - 0.014 ], [ w / 2, 0.004, z + 0.014 ], { bevel: 0.003, cell: 0, lod: 2 } ); } );
	kit.on( 'hull', () => {

		for ( const s of [ - 1, 1 ] ) kit.cable( [ [ s * 0.98, 1.08, 3.46 ], [ s * 0.5, 1.2, 3.46 ], [ - s * 0.1, 1.24 - s * 0.03, 3.47 ], [ - s * 0.9, 1.2 - s * 0.05, 3.46 ] ], 0.016, { sag: 0.02 } );
		for ( const x of [ - 0.6, 0, 0.6 ] ) kit.box( [ x - 0.02, 1.12, 3.4 ], [ x + 0.02, 1.32, 3.49 ], { bevel: 0.005, lod: 1 } );
		// hoses and wires along the engine deck to the carriage
		kit.tube( droop( [ - 1.18, 1.44, 1.0 ], [ - 1.18, 1.44, 3.2 ], - 0.02 ), 0.012, { mat: 'black', seg: 6, lod: 0 } );

	} );

}

// ---------------------------------------------------------------- carriage

/** Faceted cover over ring and crew, its two hatches, vision blocks, smoke tubes low on both sides. */
function cover( def, kit ) {

	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: BACK, open: 1.9, at: [ - 0.69, 0.48, - 0.24 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: AHEAD, open: 1.9, at: [ 0.69, 0.48, - 0.24 ] } );
	kit.on( 'turret', () => {

		kit.armour( p => /^(cover|roof_t|floor|ring)_/.test( p.id ), { bevel: 0.014, cell: 0.24, lod: 3 } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.01, 1.06 ], [ 0.05, 1.06 ] ], { axis: 'y', lod: 2 } ) ); kit.lathe( [ [ - 0.012, 0 ], [ - 0.012, 1.06 ] ], { axis: 'y', lod: 1, face: - 1, mat: 'inside' } ); kit.cavity( [ - 0.72, 0.06, - 0.52 ], [ 0.72, 0.45, 0.06 ], { open: [ 'top' ] } );
		// screwed plates on the facets; none in front, where the guns come down
		for ( let i = 1; i <= 8; i ++ ) kit.onPlate( \`cover_\${ i }\`, ( w, l ) => { kit.box( [ - w * 0.32, - 0.004, - l * 0.34 ], [ w * 0.32, 0.014, l * 0.34 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.28, 0, 0.28 ] ) for ( const z of [ - 0.27, 0.27 ] ) kit.bolt( [ x * w, 0.014, z * l ], UP, 0.012 ); } );
		for ( const x of [ - 0.1, 0.1 ] ) kit.boltRow( [ x, 0.46, - 0.8 ], [ x, 0.46, 0.0 ], 5, UP, 0.013 ); kit.weld( [ [ 0, 0.461, - 0.88 ], [ 0, 0.461, 0.1 ] ], 0.008 );
		kit.both( s => {

			for ( const z of [ - 0.45, - 0.03 ] ) kit.hinge( [ 0.69, 0.478, z - 0.06 ], [ 0.69, 0.478, z + 0.06 ], 0.018, 3 ); kit.box( [ 0.165, 0.455, - 0.535 ], [ 0.2, 0.49, 0.055 ], { bevel: 0.004, lod: 1 } ); kit.box( [ 0.2, 0.455, 0.022 ], [ 0.68, 0.49, 0.055 ], { bevel: 0.004, lod: 1 } ); kit.box( [ 0.2, 0.455, - 0.535 ], [ 0.68, 0.49, - 0.502 ], { bevel: 0.004, lod: 1 } );
			kit.periscope( [ 0.8, 0.455, - 0.36 ], - Math.PI / 2, { w: 0.17, h: 0.08, d: 0.11 } ); kit.periscope( [ 0.8, 0.455, - 0.1 ], - Math.PI / 2, { w: 0.17, h: 0.08, d: 0.11 } ); kit.eye( [ 0.52, 0.455, - 0.93 + 0.02 ], [ 0, 0.8, - 0.6 ], 0.04, 0.012, RIGHT );

		} );
		// ammunition ducts: flat bends from the cover up to the cradle, one on each side, left of the daylight
		kit.both( () => kit.tube( [ [ 0.3, 0.44, 0.62 ], [ 0.3, 0.72, 0.68 ], [ 0.28, 0.93, 0.9 ] ], 0.06, { mat: 'dark', seg: 8, round: 0.12, lod: 2 } ) );

	} );
	for ( const s of [ 1, - 1 ] ) {

		const lid = s > 0 ? 'hatch_commander' : 'hatch_gunner';
		kit.on( lid, () => kit.mirrored( s, () => { kit.box( [ 0.203, 0.45, - 0.497 ], [ 0.677, 0.486, 0.017 ], { bevel: 0.009, cell: 0, lod: 3 } ); kit.box( [ 0.27, 0.484, - 0.43 ], [ 0.61, 0.5, - 0.05 ], { bevel: 0.007, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.handle( [ 0.31, 0.498, - 0.33 ], [ 0.31, 0.498, - 0.15 ], [ 0, 0.045, 0 ], 0.009 ); } ) ); kit.piece( lid, { bones: [ lid ] } );
		const row = [ 0, 1, 2, 3, 4 ].map( i => [ 0.95, 0.42, 0.02 + i * 0.118, - 0.62 - i * 0.16, 0.16 ] );
		kit.on( 'turret', () => { kit.mirrored( s, () => { smoke( kit, row, 0.046, 0.26 ); kit.box( [ 0.88, 0.34, - 0.05 ], [ 0.94, 0.4, 0.55 ], { bevel: 0.006, lod: 2 } ); } ); } );

	}

}

/** One of the two pillars: slab that leans back, round covers and vision blocks on its outer side, the bearing of the pod. */
function pillar( def, kit, s ) {

	const k = lr( s ), side = new RegExp( \`^pillar_.*_\${ k }$\` ); kit.on( 'turret', () => {

		kit.armour( p => side.test( p.id ), { bevel: 0.016, cell: 0.24, lod: 3 } );
		kit.mirrored( s, () => {

			const disc = ( y, z, r, h, n ) => { kit.lathe( [ [ 0.876, r ], [ 0.88 + h * 0.7, r ], [ 0.88 + h, r - h * 0.4 ], [ 0.88 + h, 0 ] ], { axis: 'x', cell: 0, face: 1, lod: 2 } ); kit.boltRing( [ 0.88 + h, y * 0, 0 ], RIGHT, r * 0.8, n, 0.012 ); };
			kit.at( [ 0, 0.82, 0.62 ], () => disc( 0, 0, 0.17, 0.02, 10 ) ); kit.at( [ 0, 1.16, 1.02 ], () => disc( 0, 0, 0.175, 0.018, 12 ) ); kit.rod( [ 0.88, 1.16, 1.02 ], [ 0.95, 1.16, 1.02 ], 0.1, { seg: 18, lod: 2 } );
			// vision block with two small panes, low in front
			kit.stand( [ 0.88, 0.58, 0.36 ], RIGHT, () => { kit.box( [ - 0.12, - 0.004, - 0.065 ], [ 0.12, 0.05, 0.065 ], { bevel: 0.008, cell: 0, lod: 2 } ); for ( const x of [ - 0.055, 0.055 ] ) kit.at( [ x, 0.05, 0 ], () => kit.window( 0.07, 0.06, { rim: 0.01, deep: 0.006 } ) ); }, UP );
			// foot on the cover, plate on the leaning front, grips
			kit.box( [ 0.46, 0.455, 0.08 ], [ 0.91, 0.49, 0.8 ], { bevel: 0.008, cell: 0, lod: 2 } ); for ( const x of [ 0.475, 0.895 ] ) kit.boltRow( [ x, 0.49, 0.14 ], [ x, 0.49, 0.74 ], 5, UP, 0.012 );
			const n = unit( [ 0, 0.6, - 0.94 ] ); kit.stand( [ 0.69, 0.93, 0.42 ], n, () => { kit.box( [ - 0.15, - 0.004, - 0.4 ], [ 0.15, 0.014, 0.4 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.boltRow( [ x, 0.014, - 0.36 ], [ x, 0.014, 0.36 ], 5, UP, 0.012 ); kit.handle( [ - 0.07, 0.014, 0.1 ], [ 0.07, 0.014, 0.1 ], [ 0, 0.045, 0 ], 0.009 ); }, UP );
			for ( const [ y, z ] of [ [ 1.36, 0.8 ], [ 1.36, 1.24 ], [ 0.98, 1.18 ] ] ) kit.bolt( [ 0.88, y, z ], RIGHT, 0.018 );

		} );
		kit.weld( [ [ s * 0.88, 0.462, 0.13 ], [ s * 0.88, 1.4, 0.725 ] ], 0.008 );

	} );

}

/** Missile pod: four armoured walls, the upper one reaching further forward, two tubes side by side with red covers at both ends. */
function pod( def, kit, s ) {

	const own = \`pod_\${ lr( s ) }\`; kit.on( 'ataka_gun', () => {

		kit.piece( own, () => kit.mirrored( s, () => {

			const x0 = 0.94, x1 = 1.38, h = 0.19, wall = [ [ - 1.5, h ], [ 0.62, h ], [ 0.62, - h ], [ - 1.3, - h ] ];
			for ( const [ a, b ] of [ [ x0, x0 + 0.018 ], [ x1 - 0.018, x1 ] ] ) kit.prism( 'x', wall, a, b, { bevel: 0.006, cell: 0.24, lod: 3 } );
			kit.box( [ x0 + 0.016, h - 0.018, - 1.5 ], [ x1 - 0.016, h, 0.62 ], { bevel: 0.005, cell: 0.24, lod: 3 } ); kit.box( [ x0 + 0.016, - h, - 1.3 ], [ x1 - 0.016, - h + 0.018, 0.62 ], { bevel: 0.005, cell: 0.24, lod: 3 } );
			for ( const z of [ - 1.2, 0.54 ] ) kit.box( [ x0 + 0.018, - h + 0.018, z - 0.01 ], [ x1 - 0.018, h - 0.018, z + 0.01 ], { mat: 'dark', bevel: 0, lod: 2 } );
			// outside: seam of the lid, screws, bands, the stepped edge with its three clamps
			kit.weld( [ [ x1, 0.1, - 1.42 ], [ x1, 0.1, 0.6 ] ], 0.006 ); for ( const y of [ 0.155, - 0.11 ] ) kit.boltRow( [ x1, y, - 1.2 ], [ x1, y, 0.54 ], 8, RIGHT, 0.0125 );
			for ( const z of [ - 0.98, - 0.22, 0.42 ] ) { kit.box( [ x0 - 0.008, - h - 0.03, z - 0.035 ], [ x1 + 0.012, - h + 0.004, z + 0.035 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ x1 - 0.004, - h - 0.03, z - 0.035 ], [ x1 + 0.018, - h + 0.07, z + 0.035 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.rod( [ x1 + 0.014, - h + 0.03, z - 0.05 ], [ x1 + 0.014, - h + 0.03, z + 0.05 ], 0.014, { seg: 8, lod: 1 } ); }
			kit.box( [ x0 + 0.03, - h - 0.022, - 0.9 ], [ x1 - 0.03, - h + 0.002, 0.36 ], { bevel: 0.008, cell: 0, lod: 2 } );
			for ( const z of [ - 0.8, 0.1 ] ) { kit.handle( [ 1.16, h, z - 0.08 ], [ 1.16, h, z + 0.08 ], [ 0, 0.045, 0 ], 0.009 ); kit.box( [ x0 + 0.03, h - 0.002, z - 0.28 ], [ x1 - 0.03, h + 0.01, z - 0.24 ], { bevel: 0.004, cell: 0, lod: 1 } ); } kit.boltRow( [ x0 + 0.04, h, - 1.4 ], [ x0 + 0.04, h, 0.54 ], 7, UP, 0.0115 ); kit.boltRow( [ x1 - 0.04, h, - 1.4 ], [ x1 - 0.04, h, 0.54 ], 7, UP, 0.0115 );
			kit.lathe( [ [ x0 + 0.004, 0.13 ], [ x0 - 0.016, 0.13 ], [ x0 - 0.024, 0.115 ] ].reverse(), { axis: 'x', cell: 0, lod: 1 } );
			for ( const [ i, x ] of [ 1.26, 1.06 ].entries() ) kit.at( [ x, 0, 0 ], () => {

				kit.stamp( 'missile tube', () => {

					for ( const [ a, b, face ] of [ [ - 1.36, - 1.18, - 1 ], [ 0.6, 0.52, 1 ] ] ) { kit.lathe( [ [ Math.min( a, b ), 0.078 ], [ Math.max( a, b ), 0.078 ] ], { cell: 0, lod: 2 } ); kit.lathe( [ [ a, 0.079 ], [ a, 0.068 ] ], { face, cell: 0, lod: 1 } ); kit.lathe( [ [ a - face * 0.03, 0.07 ], [ a - face * 0.03, 0 ] ], { face, mat: 'inside', cell: 0, lod: 2 } ); kit.lathe( [ [ Math.min( a, a - face * 0.03 ), 0.07 ], [ Math.max( a, a - face * 0.03 ), 0.07 ] ], { mat: 'inside', inside: true, cell: 0, lod: 1 } ); }
					for ( const z of [ - 1.24, 0.565 ] ) kit.lathe( [ [ z - 0.014, 0.078 ], [ z - 0.012, 0.086 ], [ z + 0.012, 0.086 ], [ z + 0.014, 0.078 ] ], { cell: 0, lod: 1, mat: 'dark' } );

				} );
				kit.store( 'ataka', i * 2 + ( s > 0 ? 0 : 1 ), () => { for ( const [ z, face ] of [ [ - 1.36, - 1 ], [ 0.6, 1 ] ] ) kit.lathe( face < 0 ? [ [ z - 0.012, 0 ], [ z - 0.012, 0.062 ], [ z - 0.004, 0.071 ], [ z + 0.012, 0.071 ] ] : [ [ z - 0.012, 0.071 ], [ z + 0.004, 0.071 ], [ z + 0.012, 0.062 ], [ z + 0.012, 0 ] ], { mat: 'plug', cell: 0, crease: 50, lod: 2 } ); } );

			} );

		} ) );
		kit.stump( own, () => kit.mirrored( s, () => { kit.lathe( [ [ 0.885, 0.1 ], [ 0.915, 0.1 ], [ 0.915, 0.05 ], [ 0.9, 0.045 ], [ 0.9, 0 ] ], { axis: 'x', mat: 'steel', face: 1, lod: 2 } ); for ( let i = 0; i < 3; i ++ ) kit.tube( [ [ 0.89, 0.04 - i * 0.04, 0.14 ], [ 0.98, 0.02 - i * 0.05, 0.17 ], [ 1.02 + i * 0.02, - 0.1 - i * 0.03, 0.15 ] ], 0.01, { mat: 'black', seg: 5, lod: 1, round: 0.04 } ); } ) );

	} );

}

/** Gunner's sight low on the left, box beside it, commander's drum on the right pillar with a bin behind it, mast and whip on the left one. */
function sights( kit ) {

	kit.on( 'turret', () => {

		kit.piece( 'sosna', () => {

			const x0 = - 0.72, x1 = - 0.26, y0 = 0.46, y1 = 0.96, z0 = - 0.86, z1 = - 0.56; kit.box( [ x0, y0 - 0.01, z0 ], [ x1, y1, z1 - 0.004 ], { bevel: 0.014, cell: 0, lod: 3 } );
			kit.box( [ x0 - 0.014, y1 - 0.01, z0 - 0.05 ], [ x1 + 0.014, y1 + 0.016, z1 ], { bevel: 0.007, cell: 0, lod: 2 } );
			kit.stand( [ - 0.5, 0.78, z0 ], AHEAD, () => { kit.window( 0.26, 0.21, { rim: 0.024, deep: 0.02 } ); kit.box( [ - 0.004, 0.002, - 0.105 ], [ 0.004, 0.012, 0.105 ], { bevel: 0, lod: 0 } ); }, UP );
			kit.stand( [ - 0.5, 0.56, z0 ], AHEAD, () => { kit.box( [ - 0.17, - 0.002, - 0.055 ], [ 0.17, 0.014, 0.055 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.14, 0, 0.14 ] ) kit.bolt( [ x, 0.014, 0 ], UP, 0.012 ); }, UP );
			// laser head on the side, screws of the housing
			kit.box( [ x0 - 0.1, 0.62, - 0.8 ], [ x0 + 0.01, 0.8, - 0.6 ], { bevel: 0.012, cell: 0, lod: 1 } ); kit.at( [ x0 - 0.05, 0.71, - 0.8 ], () => kit.lathe( [ [ 0.004, 0.034 ], [ - 0.022, 0.034 ], [ - 0.022, 0.026 ], [ - 0.006, 0.025 ], [ - 0.006, 0 ] ], { mat: 'dark', cell: 0 } ) ); kit.at( [ x0 - 0.05, 0.71, - 0.809 ], () => kit.lathe( [ [ 0, 0.025 ], [ - 0.003, 0 ] ], { mat: 'glass', face: - 1, cell: 0, lod: 1 } ) );
			for ( const y of [ 0.52, 0.72, 0.9 ] ) { kit.bolt( [ x1, y, - 0.8 ], RIGHT, 0.0125 ); kit.bolt( [ x1, y, - 0.62 ], RIGHT, 0.0125 ); } for ( const x of [ x0 + 0.05, x1 - 0.05 ] ) kit.boltRow( [ x, y1 + 0.016, - 0.82 ], [ x, y1 + 0.016, - 0.6 ], 2, UP, 0.0125 );

		} );
		kit.stump( 'sosna', () => { kit.box( [ - 0.66, 0.46, - 0.82 ], [ - 0.32, 0.466, - 0.6 ], { mat: 'inside', bevel: 0, lod: 2 } ); kit.boltRow( [ - 0.69, 0.462, - 0.84 ], [ - 0.29, 0.462, - 0.84 ], 5, UP, 0.0125 ); kit.tube( [ [ - 0.5, 0.46, - 0.7 ], [ - 0.46, 0.58, - 0.72 ], [ - 0.38, 0.5, - 0.78 ] ], 0.012, { mat: 'black', seg: 5, lod: 1, round: 0.05 } ); } );
		// box with latches in front of the right pillar
		kit.box( [ 0.28, 0.455, - 0.84 ], [ 0.68, 0.7, - 0.58 ], { bevel: 0.012, cell: 0, lod: 3 } ); kit.box( [ 0.272, 0.69, - 0.85 ], [ 0.688, 0.722, - 0.57 ], { bevel: 0.008, cell: 0, lod: 2 } ); for ( const x of [ 0.36, 0.6 ] ) kit.box( [ x - 0.02, 0.63, - 0.858 ], [ x + 0.02, 0.71, - 0.838 ], { bevel: 0.004, cell: 0, lod: 1 } ); kit.handle( [ 0.42, 0.59, - 0.84 ], [ 0.54, 0.59, - 0.84 ], [ 0, 0, - 0.045 ], 0.008 );

		// drum on its square neck: flat door in front with the two windows
		kit.piece( 'pano', () => kit.at( [ 0.68, 0, 0.98 ], () => {

			kit.box( [ - 0.17, 1.415, - 0.17 ], [ 0.17, 1.56, 0.17 ], { bevel: 0.014, cell: 0, lod: 3 } ); kit.lathe( [ [ 1.55, 0.19 ], [ 1.6, 0.2 ], [ 1.602, 0.215 ], [ 1.985, 0.215 ], [ 2.015, 0.195 ], [ 2.02, 0 ] ], { axis: 'y', cell: 0.24, lod: 3 } ); kit.boltRing( [ 0, 2.018, 0 ], UP, 0.17, 10, 0.012 ); kit.boltRing( [ 0, 1.6, 0 ], UP, 0.226, 0, 0.01 );
			kit.box( [ - 0.155, 1.64, - 0.228 ], [ 0.155, 1.975, - 0.1 ], { bevel: 0.012, cell: 0, lod: 2 } ); kit.stand( [ - 0.03, 1.82, - 0.228 ], AHEAD, () => kit.window( 0.17, 0.19, { rim: 0.02, deep: 0.014 } ), UP ); kit.stand( [ 0.11, 1.86, - 0.228 ], AHEAD, () => kit.window( 0.05, 0.05, { rim: 0.012, deep: 0.01 } ), UP );
			for ( const y of [ 1.675, 1.94 ] ) kit.boltRow( [ - 0.13, y, - 0.228 ], [ 0.13, y, - 0.228 ], 3, AHEAD, 0.011 ); kit.box( [ 0.2, 1.72, - 0.06 ], [ 0.232, 1.9, 0.06 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.eye( [ 0, 2.018, 0.05 ], UP, 0.035, 0.01 );

		} ) );
		kit.stump( 'pano', () => kit.at( [ 0.68, 1.42, 0.98 ], () => { kit.lathe( [ [ 0, 0.15 ], [ 0.02, 0.15 ], [ 0.02, 0.11 ], [ 0.004, 0.106 ], [ 0.004, 0 ] ], { axis: 'y', mat: 'inside', lod: 2 } ); kit.boltRing( [ 0, 0.02, 0 ], UP, 0.132, 8, 0.011 ); for ( let i = 0; i < 3; i ++ ) kit.tube( [ [ - 0.04 + i * 0.04, 0, 0 ], [ - 0.06 + i * 0.05, 0.12, 0.02 ], [ - 0.1 + i * 0.09, 0.06, 0.1 - 0.05 * i ] ], 0.011, { mat: 'black', seg: 5, lod: 1, round: 0.05 } ); } ) );
		// bin on the back of the right pillar, cap with two red lamps on that of the left one
		kit.box( [ 0.5, 0.98, 1.36 ], [ 0.88, 1.44, 1.6 ], { bevel: 0.014, cell: 0, lod: 3 } ); kit.box( [ 0.49, 1.42, 1.35 ], [ 0.89, 1.452, 1.61 ], { bevel: 0.008, cell: 0, lod: 2 } ); for ( const x of [ 0.58, 0.8 ] ) kit.box( [ x - 0.02, 1.36, 1.595 ], [ x + 0.02, 1.44, 1.614 ], { bevel: 0.004, cell: 0, lod: 1 } ); kit.handle( [ 0.63, 1.24, 1.6 ], [ 0.75, 1.24, 1.6 ], [ 0, 0, 0.045 ], 0.008 );
		kit.at( [ - 0.69, 1.24, 1.345 ], { yaw: Math.PI }, () => { kit.lathe( [ [ - 0.05, 0 ], [ - 0.05, 0.1 ], [ - 0.035, 0.115 ], [ 0.05, 0.115 ] ], { cell: 0, lod: 1 } ); for ( const x of [ - 0.04, 0.04 ] ) kit.at( [ x, 0, - 0.05 ], () => kit.lamp( 0.026, { depth: 0.01, colour: 'red', mat: 'dark' } ) ); } );
		kit.box( [ - 0.76, 1.41, 0.98 ], [ - 0.52, 1.5, 1.24 ], { bevel: 0.01, cell: 0, lod: 2 } ); mast( kit, [ - 0.64, 1.5, 1.1 ], 0.52 );

	} );
	whip( kit, 'whip', [ - 0.8, 1.42, 0.92 ], 2.1 );

}

/** Closed cradle, two carriers with round holes, twin barrels with slotted brakes that slide back in turn, machine gun above them. */
function cradle( def, kit ) {

	const Z = def.weapons.find( w => w.id === '2a42t' ).muzzles[ 0 ][ 2 ], GUN = def.weapons.find( w => w.id === '2a42t' ).muzzles[ 0 ][ 0 ], MG = def.weapons.find( w => w.id === 'pktm' ).muzzles[ 0 ];
	kit.on( 'turret_gun', () => {

		kit.armour( p => /^cradle_/.test( p.id ), { bevel: 0.016, cell: 0.24, lod: 3 } );
		kit.rod( [ - 0.51, 0, 0 ], [ 0.51, 0, 0 ], 0.13, { seg: 20, lod: 2 } );
		for ( const x of [ - 0.21, 0.21 ] ) kit.box( [ x - 0.18, 0.256, - 0.62 ], [ x + 0.18, 0.276, 0.36 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.36, - 0.06, 0.06, 0.36 ] ) kit.boltRow( [ x, 0.276, - 0.56 ], [ x, 0.276, 0.3 ], 5, UP, 0.0125 );
		// flat cover at the back: grip on top, two round caps
		kit.box( [ - 0.4, - 0.22, 0.515 ], [ 0.4, 0.24, 0.54 ], { bevel: 0.007, cell: 0, lod: 2 } ); for ( const x of [ - 0.2, 0.2 ] ) kit.at( [ x, 0.02, 0.54 ], () => { kit.lathe( [ [ 0, 0.095 ], [ 0.018, 0.095 ], [ 0.024, 0.085 ], [ 0.024, 0 ] ], { cell: 0, face: 1, lod: 1 } ); kit.boltRing( [ 0, 0, 0.024 ], BACK, 0.075, 6, 0.01 ); } );
		kit.handle( [ - 0.09, 0.27, 0.42 ], [ 0.09, 0.27, 0.42 ], [ 0, 0.06, 0 ], 0.01 ); for ( const y of [ - 0.19, 0.21 ] ) kit.boltRow( [ - 0.36, y, 0.54 ], [ 0.36, y, 0.54 ], 6, BACK, 0.0125 );
		// carrier of the barrels: two sheets with round holes, crosspieces, a collar at the front
		for ( const x of [ - 0.245, 0.245 ] ) {

			kit.prism( 'x', [ [ - 0.72, 0.12 ], [ - 0.72, - 0.14 ], [ - 1.5, - 0.09 ], [ - 1.62, - 0.05 ], [ - 1.62, 0.05 ], [ - 1.5, 0.075 ] ], x - 0.008, x + 0.008, { bevel: 0.003, cell: 0, lod: 2 } );
			for ( let i = 0; i < 6; i ++ ) for ( const s of [ - 1, 1 ] ) kit.stand( [ x + s * 0.0082, - 0.008, - 0.82 - i * 0.125 ], [ s, 0, 0 ], () => { const r = 0.05 - i * 0.004; kit.lathe( [ [ 0, r ], [ 0.0012, 0 ] ], { axis: 'y', mat: 'inside', face: 1, seg: 12, lod: 0 } ); kit.lathe( [ [ 0, r + 0.009 ], [ 0.004, r + 0.007 ], [ 0.004, r ] ], { axis: 'y', seg: 12, lod: 0, cell: 0 } ); } );

		}
		for ( const z of [ - 0.78, - 1.15, - 1.6 ] ) kit.box( [ - 0.24, - 0.105 + ( - z - 0.78 ) * 0.06, z - 0.02 ], [ 0.24, - 0.05, z + 0.02 ], { bevel: 0.005, cell: 0, lod: 1 } );
		for ( const x of [ - GUN, GUN ] ) for ( const z of [ - 1.14, - 1.59 ] ) kit.at( [ x, 0, 0 ], () => kit.lathe( [ [ z - 0.025, 0.044 ], [ z - 0.023, 0.062 ], [ z + 0.023, 0.062 ], [ z + 0.025, 0.044 ] ], { cell: 0, lod: 1 } ) );
		kit.box( [ - 0.06, 0.13, - 0.86 ], [ 0.06, 0.26, - 0.7 ], { bevel: 0.01, cell: 0, lod: 1 } );
		// wires from the pillars
		for ( const s of [ - 1, 1 ] ) kit.tube( [ [ s * 0.3, 0.24, 0.1 ], [ s * 0.36, 0.3, 0.2 ], [ s * 0.47, 0.27, 0.12 ] ], 0.012, { mat: 'black', seg: 6, round: 0.05, lod: 0 } );

	} );
	for ( const [ i, x ] of [ GUN, - GUN ].entries() ) {

		const name = i ? 'barrel_l' : 'barrel_r'; kit.bone( name, { frame: 'turret_gun', kind: 'recoil', weapon: '2a42t', muzzle: i, stroke: 0.05, home: 0.06 } );
		kit.on( name, () => kit.at( [ x, 0, 0 ], () => kit.with( { mat: 'dark', heat: { barrel: p => 1.05 + ( p[ 2 ] + 0.6 ) * 0.22 } }, () => {

			kit.barrel( [ [ - 0.6, 0.055 ], [ - 0.95, 0.052 ], [ - 1.0, 0.042 ], [ - 1.6, 0.037 ], [ Z + 0.3, 0.033 ], [ Z + 0.29, 0.045 ], [ Z + 0.02, 0.047 ], [ Z, 0.04 ] ], 0.015, { seg: 16 } ); kit.rod( [ 0, 0, - 0.7 ], [ 0, 0, Z ], 0.055, { seg: 12, from: 3, lod: 3 } );
			// slots of the brake, on both sides and above
			for ( let k = 0; k < 4; k ++ ) for ( const n of [ RIGHT, [ - 1, 0, 0 ], UP ] ) kit.stand( [ n[ 0 ] * 0.0452, n[ 1 ] * 0.0452, Z + 0.07 + k * 0.055 ], n, () => kit.box( [ - 0.026, - 0.004, - 0.012 ], [ 0.026, 0.0022, 0.012 ], { mat: 'inside', bevel: 0, lod: 0 } ) );
			for ( const z of [ - 1.3, - 1.45 ] ) kit.lathe( [ [ z - 0.012, 0.037 ], [ z - 0.01, 0.045 ], [ z + 0.01, 0.045 ], [ z + 0.012, 0.037 ] ], { cell: 0, lod: 0 } );

		} ) ) );

	}
	kit.on( 'turret_gun', () => kit.at( [ MG[ 0 ], MG[ 1 ], 0 ], () => kit.with( { mat: 'dark', heat: { barrel: 0.5 } }, () => kit.lathe( [ [ - 0.7, 0.02 ], [ MG[ 2 ] + 0.09, 0.0135 ], [ MG[ 2 ] + 0.085, 0.021 ], [ MG[ 2 ] + 0.01, 0.023 ], [ MG[ 2 ], 0.012 ], [ MG[ 2 ] + 0.02, 0 ] ], { seg: 12, lod: 1 } ) ) ) );

}

/** Grenade launcher over a track: round mount under a canvas skirt, armoured box, short thick barrel, drum for the belt outside. */
function grenades( def, kit, s ) {

	const k = lr( s ), id = \`ag17_\${ k }\`, F = \`ag_\${ k }\`, G = F + '_gun', Z = def.weapons.find( w => w.id === id ).muzzles[ 0 ][ 2 ], bone = \`ag_tube_\${ k }\`;
	kit.on( F, () => {

		kit.with( { mat: 'canvas', burns: true }, () => kit.skin( ( u, v ) => { const t = v * Math.PI * 2, r = 0.155 - 0.045 * u + 0.006 * Math.sin( t * 9 ) * Math.sin( u * 3 ); return [ - Math.cos( t ) * r, - 0.135 + 0.075 * u, Math.sin( t ) * r ]; }, [ 3, 26 ], 0.3, { wrapV: true, double: true, lod: 2 } ) );
		for ( const x of [ - 0.15, 0.15 ] ) kit.prism( 'x', [ [ - 0.05, - 0.13 ], [ 0.05, - 0.13 ], [ 0.03, 0.035 ], [ - 0.03, 0.035 ] ], x - 0.009, x + 0.009, { bevel: 0.004, cell: 0, lod: 1 } );

	} );
	kit.bone( bone, { frame: G, kind: 'recoil', weapon: id, stroke: 0.018 } );
	kit.on( G, () => {

		kit.mirrored( s, () => {

			kit.box( [ - 0.13, - 0.12, - 0.2 ], [ 0.13, 0.13, 0.2 ], { bevel: 0.016, cell: 0, lod: 3 } ); kit.box( [ - 0.09, 0.126, - 0.16 ], [ 0.09, 0.142, 0.14 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.075, 0.075 ] ) kit.boltRow( [ x, 0.142, - 0.13 ], [ x, 0.142, 0.11 ], 3, UP, 0.0095 );
			kit.at( [ 0.2, - 0.01, 0.03 ], () => kit.lathe( [ [ - 0.07, 0 ], [ - 0.07, 0.11 ], [ - 0.06, 0.12 ], [ 0.06, 0.12 ], [ 0.07, 0.11 ], [ 0.07, 0 ] ], { axis: 'x', cell: 0, crease: 40, lod: 2 } ) );
			kit.lathe( [ [ - 0.26, 0.05 ], [ - 0.25, 0.062 ], [ - 0.19, 0.062 ] ], { cell: 0, lod: 1 } ); kit.rod( [ - 0.17, 0, 0 ], [ - 0.13, 0, 0 ], 0.04, { seg: 12, lod: 1 } );

		} );

	} );
	kit.on( bone, () => kit.with( { mat: 'dark', heat: { barrel: 0.7 } }, () => { kit.barrel( [ [ - 0.16, 0.034 ], [ Z + 0.12, 0.031 ], [ Z + 0.11, 0.037 ], [ Z, 0.036 ] ], 0.0155, { seg: 14 } ); for ( let i = 0; i < 5; i ++ ) kit.lathe( [ [ - 0.33 + i * 0.022, 0.031 ], [ - 0.329 + i * 0.022, 0.04 ], [ - 0.321 + i * 0.022, 0.04 ], [ - 0.32 + i * 0.022, 0.031 ] ], { cell: 0, lod: 0 } ); } ) );
	kit.piece( \`ag_\${ k }\`, { frames: [ G ] } ); kit.on( F, () => kit.stump( \`ag_\${ k }\`, () => kit.box( [ - 0.14, - 0.1, - 0.04 ], [ 0.14, - 0.07, 0.04 ], { mat: 'dark', bevel: 0.006, lod: 1 } ) ) );

}
`;export{e as default};