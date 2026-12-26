var e=`// T-90M: wide low wedge of a turret with grey rubber-faced tiles on green steel, a net of cords and balls under its whole rim, tall drum sight with the remote machine gun at the right rear, long bustle box in bar armour,
// narrow ERA boxes with a cloth hem along the sides, two fat drums and a log behind the stern. Hull and running gear: t72-family.js.
import { UP, lr, hung, scraps, fenderX, surfaces, hull, deck, stern, gear, cage, smoke, mast, whip, boot, tube125, log, droop, quad, piece } from './t72-family.js';
import { TEX, sub, unit, cross, mad, wobble } from './kit.js';

/** Plates the model leaves on purpose: walls of the gun port, hidden behind the mantlet. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^port_wall/;

const RIGHT = [ 1, 0, 0 ];

export function build( def, kit ) {

	surfaces( def, kit, { camo: null, color: [ 74, 85, 63 ] } );                                    // plain green on every photo of the reference
	kit.surface( 'tile', { color: [ 80, 82, 79 ], tex: TEX.GRIT, tile: 0.34, bump: 0.75, dirt: 0.55, grain: 1.3 } );   // coarse grey rubber, a little darker than the paint in the sun and without its green
	kit.surface( 'net', { from: 'dark', color: [ 126, 128, 114 ], metal: 0.1, rough: 0.7, dirt: 0.35 } );
	kit.surface( 'netfar', { from: 'net', color: [ 66, 67, 59 ], dirt: 0.3 } );                    // cords and the shade between them, for the far levels
	kit.surface( 'drum', { from: 'paint', heat: - 0.045 } );                                        // fuel stays colder than the hull at night
	kit.surface( 'hose', { from: 'rubber', color: [ 104, 106, 100 ], dirt: 0.5 } );
	kit.surface( 'hem', { from: 'tarp', color: [ 62, 66, 52 ], dirt: 1.1, tile: 0.3 } );
	hull( def, kit, { top: 1.505 } );
	deck( def, kit, { lift: 0.03 } ); stern( def, kit ); gear( def, kit, { pockets: 8 } );
	glacis( def, kit ); sides( def, kit ); turret( def, kit ); net( def, kit ); roof( def, kit ); bustle( def, kit ); station( kit ); gun( def, kit ); drums( kit ); stowage( kit );

}

/** Two rows of ERA boxes, slotted covers in the middle columns. */
function glacis( def, kit ) {

	for ( let i = 1; i <= 10; i ++ ) {

		const id = \`era_glacis_\${ i }\`, mid = ( i - 1 ) % 5 > 0 && ( i - 1 ) % 5 < 4;
		kit.onPlate( id, ( w, l ) => { for ( const x of [ - 0.42, 0.42 ] ) for ( const z of [ - 0.4, 0.4 ] ) kit.rod( [ x * w, - 0.102, z * l ], [ x * w, - 0.06, z * l ], 0.015, { mat: 'steel', seg: 6, lod: 0 } ); } );
		kit.reactive( id, () => kit.onPlate( id, ( w, l ) => {

			kit.box( [ - w / 2 + 0.003, - 0.085, - l / 2 ], [ w / 2 - 0.003, 0, l / 2 ], { bevel: 0.014, cell: 0, lod: 2 } ); kit.patch( [ [ - w / 2, 0, l / 2 ], [ w / 2, 0, l / 2 ], [ w / 2, 0, - l / 2 ], [ - w / 2, 0, - l / 2 ] ], UP, { from: 3, mat: 'far' } );
			if ( mid ) for ( let k = 0; k < 6; k ++ ) kit.box( [ - w * 0.42, - 0.002, - l * 0.42 + k * l * 0.142 ], [ w * 0.42, 0.014, - l * 0.42 + k * l * 0.142 + 0.042 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } );
			else for ( const x of [ - 0.24, 0.24 ] ) kit.box( [ x * w - 0.09, - 0.002, - l * 0.34 ], [ x * w + 0.09, 0.012, l * 0.34 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } );
			for ( const x of [ - 0.465, 0.465 ] ) for ( const z of [ - 0.42, 0, 0.42 ] ) kit.bolt( [ x * w, 0, z * l ], UP, 0.013 );

		} ) );

	}

}

/** Rubber skirt, three narrow ERA boxes on every plate of the definition, cloth hem under them, bar armour round the engine bay. */
function sides( def, kit ) {

	const X = fenderX( def ), O = 1.89, give = p => 0.9 * ( 1.42 - p[ 1 ] ) / 0.68;
	kit.on( 'hull', () => {

		kit.both( s => {

			// rubber sheet, rails and hem in three lengths, each with two Relikt boxes of the definition: that is what comes off in one piece
			[ [ - 3.1, - 1.548 ], [ - 1.548, - 0.148 ], [ - 0.148, 1.27 ] ].forEach( ( [ a, b ], i ) => {

				const own = \`skirt_\${ lr( s ) }\${ i + 1 }\`; kit.piece( own, () => kit.with( { flex: give }, () => {

					kit.box( [ X - 0.008, 0.79, a ], [ X + 0.006, 1.14, b ], { mat: 'rubber', bevel: 0.003, cell: 0.17, lod: 3 } );
					for ( const y of [ 0.86, 1.13, 1.4 ] ) kit.box( [ X, y - 0.02, Math.max( a, - 2.94 ) ], [ X + 0.03, y + 0.02, Math.min( b, 1.24 ) ], { bevel: 0.004, cell: 0, lod: 1 } );
					// hem: heavy cloth, longer in some places, frayed by the wheels
					for ( const j of [ i * 2, i * 2 + 1 ] ) { const z0 = - 2.945 + j * 0.7; kit.with( { mat: 'hem', burns: true }, () => { kit.skin( ( u, v ) => { const z = z0 + v * 0.695, low = 0.105 + 0.03 * wobble( z * 3.1, 2 ) + 0.022 * wobble( z * 11, 7 ); return [ O - 0.05 + 0.02 * Math.sin( z * 9 ) * u + 0.012 * wobble( z * 14, u * 3 ), 0.84 - low * u, z ]; }, [ 4, 8 ], 0.6, { double: true, lod: 2 } ); kit.patch( [ [ O - 0.05, 0.735, z0 + 0.7 ], [ O - 0.05, 0.735, z0 ], [ O - 0.05, 0.84, z0 ], [ O - 0.05, 0.84, z0 + 0.7 ] ], RIGHT, { from: 3 } ); } ); }

				} ) );
				// a strip of rubber stays under the bolts of the fender edge, and the feet of the rails
				kit.stump( own, () => { scraps( kit, [ X + 0.004, 1.13, a + 0.05 ], [ X + 0.004, 1.13, b - 0.03 ], 6, [ 0, - 1, 0 ], RIGHT, 'rubber' ); for ( const z of [ a + 0.35, b - 0.3 ] ) kit.box( [ X - 0.002, 1.09, z - 0.025 ], [ X + 0.045, 1.13, z + 0.025 ], { bevel: 0.004, lod: 2 } ); } );

			} );
			kit.prism( 'x', [ [ 1.27, 1.14 ], [ 3.05, 1.14 ], [ 3.05, 1.0 ], [ 2.3, 0.82 ], [ 1.6, 0.6 ], [ 1.27, 0.58 ] ], X - 0.006, X + 0.006, { bevel: 0.003, cell: 0.3, lod: 3 } );
		} );

	} );
	for ( const s of [ 'r', 'l' ] ) for ( let i = 1; i <= 6; i ++ ) kit.reactive( \`era_side_\${ s }_\${ i }\`, () => hung( def, kit, \`era_side_\${ s }_\${ i }\`, give, ( w, l ) => {

		for ( let k = 0; k < 3; k ++ ) kit.at( [ ( k - 1 ) * w / 3, 0, 0 ], () => kit.stamp( 'side box', () => {

			const a = w / 6 - 0.006; kit.box( [ - a, - 0.1, - l / 2 ], [ a, 0, l / 2 ], { bevel: 0.012, cell: 0.2, lod: 2 } );
			for ( const x of [ - 0.66, 0.66 ] ) for ( const z of [ - 0.42, 0.42 ] ) kit.bolt( [ x * a, 0, z * l ], UP, 0.0125, { washer: false } ); kit.box( [ - a * 0.45, - 0.002, - l * 0.36 ], [ a * 0.45, 0.005, - l * 0.24 ], { bevel: 0.002, cell: 0, lod: 0 } );

		} ) );
		kit.box( [ - w / 2, - 0.1, - l / 2 ], [ w / 2, 0, l / 2 ], { from: 3, lod: 3, bevel: 0, open: [ 'bottom', 'left', 'right' ] } );

	} ) );
	cage( def, kit, 'cage_r', { posts: 5, struts: [ [ [ 1.87, 1.48, 1.45 ], [ 1.62, 1.47, 1.45 ] ], [ [ 1.87, 1.45, 2.3 ], [ 1.62, 1.42, 2.3 ] ], [ [ 1.87, 1.45, 3.2 ], [ 1.62, 1.42, 3.2 ] ] ] } );
	cage( def, kit, 'cage_l1', { posts: 2, struts: [ [ [ - 1.87, 1.48, 1.5 ], [ - 1.62, 1.38, 1.5 ] ] ] } ); cage( def, kit, 'cage_l2', { posts: 3, struts: [ [ [ - 1.87, 1.45, 2.6 ], [ - 1.62, 1.42, 2.6 ] ], [ [ - 1.87, 1.45, 3.2 ], [ - 1.62, 1.42, 3.2 ] ] ] } );
	const arms = []; for ( const x of [ - 1.25, - 0.45, 0.45, 1.25 ] ) arms.push( [ [ x, 1.24, 3.72 ], [ x * 0.92, 1.3, 3.4 ] ], [ [ x, 0.92, 3.72 ], [ x * 0.84, 1.03, 3.42 ] ] );
	cage( def, kit, 'cage_rear', { posts: 7, struts: arms } );

}

// ---------------------------------------------------------------- turret

/** Upper outline of the net and of the steel strip, from the gun backwards; right side. */
const RIM = [ [ 0.39, 0.3, - 1.548 ], [ 0.872, 0.3, - 1.314 ], [ 1.23, 0.3, - 0.896 ], [ 1.352, 0.3, - 0.47 ], [ 1.352, 0.2, - 0.45 ], [ 1.334, 0.2, 0.95 ] ];

function turret( def, kit ) {

	/** The modules are stiff boxes; what gives way is their lower edge with the net. */
	const give = p => 0.8 * ( 0.72 - p[ 1 ] ) / 0.72;
	kit.on( 'turret', () => {

		kit.armour( p => ! p.era && ! /^(ring|port|hatch|sosna|net|bustle|blowout)/.test( p.id ), { bevel: 0.014, lod: 3 } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.01, 1.06 ], [ 0.05, 1.06 ] ], { axis: 'y', lod: 2 } ) ); kit.lathe( [ [ - 0.012, 0 ], [ - 0.012, 1.06 ] ], { axis: 'y', lod: 1, face: - 1, mat: 'inside' } );
		kit.cavity( [ - 0.68, 0.06, - 0.32 ], [ 0.68, 0.845, 1.0 ], { open: [ 'top' ] } );
		// armoured hood over the root of the gun, high enough for the full elevation of the tube
		const top = [ [ - 0.29, 0.885, - 0.6 ], [ 0.29, 0.885, - 0.6 ], [ 0.29, 0.705, - 1.25 ], [ 0.19, 0.644, - 1.47 ], [ - 0.19, 0.644, - 1.47 ], [ - 0.29, 0.705, - 1.25 ] ];
		kit.plate( top.slice().reverse(), 0.03, { bevel: 0.008, lod: 3 } ); for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.62, 0.86 ], [ - 1.25, 0.69 ], [ - 1.25, 0.54 ], [ - 0.7, 0.79 ] ], s * 0.262, s * 0.286, { bevel: 0.004, lod: 2 } );
		for ( const x of [ - 0.24, 0.24 ] ) for ( const z of [ - 0.68, - 1.2 ] ) kit.bolt( [ x, 0.885 + ( z + 0.6 ) * 0.277, z ], [ 0, 0.964, - 0.267 ], 0.014 );
		// second row of tiles between the wedge and the roof; the box sight takes the place of the inner one on the left
		kit.piece( 'cheek_r1', () => tile( kit, [ [ 0.66, 0.9, - 0.42 ], [ 0.33, 0.9, - 0.62 ], [ 0.33, 0.752, - 1.14 ], [ 0.66, 0.752, - 0.985 ] ], 2 ) );
		kit.both( s => kit.piece( \`cheek_\${ lr( s ) }1\`, () => tile( kit, [ [ 0.78, 0.895, - 0.23 ], [ 0.68, 0.895, - 0.4 ], [ 0.69, 0.752, - 0.96 ], [ 0.94, 0.752, - 0.665 ], [ 1.02, 0.752, - 0.4 ], [ 0.96, 0.8, - 0.22 ] ], 1 ) ) );
		// steel strip bolted along the break edge
		kit.both( s => { for ( let i = 0; i + 1 < RIM.length; i ++ ) if ( i !== 3 ) kit.piece( \`cheek_\${ lr( s ) }\${ i < 2 ? 1 : 2 }\`, () => kit.with( { flex: give }, () => { const [ a, b ] = [ RIM[ i ], RIM[ i + 1 ] ], d = sub( b, a ), L = Math.hypot( ...d ), n = unit( [ - d[ 2 ], 0, d[ 0 ] ] ); kit.stand( a.map( ( q, k ) => ( q + b[ k ] ) / 2 ), n[ 0 ] < 0 ? n.map( q => - q ) : n, () => { kit.box( [ - L / 2, - 0.012, - 0.028 ], [ L / 2, 0.006, 0.028 ], { bevel: 0.004, cell: 0.3, lod: 2 } ); const m = Math.max( 2, Math.round( L / 0.16 ) ); kit.boltRow( [ - L / 2 + 0.05, 0.006, 0 ], [ L / 2 - 0.05, 0.006, 0 ], m, UP, 0.0105 ); }, UP ); } ) ); } );
		// corner piece between the side modules and the bars of the bustle
		kit.both( () => { kit.plate( [ [ 1.335, 0.16, 0.95 ], [ 1.245, 0.655, 0.945 ], [ 1.215, 0.69, 1.2 ], [ 1.25, 0.12, 1.2 ] ], 0.03, { bevel: 0.006, lod: 2 } ); kit.eye( [ 0.7, 0.862, 0.98 ], UP, 0.05, 0.015, RIGHT, { seg: 6 } ); } );

	} );
	// wedge: closed boxes, rubber on the upper face, bare steel below the edge
	for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2, 3 ] ) {

		const id = \`era_turret_top\${ i }_\${ s }\`, low = \`era_turret_low\${ i }_\${ s }\`, q = quad( def, id );
		kit.reactive( id, () => hung( def, kit, id, give, () => {

			kit.prism( 'y', piece( q, 0.008, 0.992 ), - 0.15, - 0.03, { bevel: 0.008, cell: 0.24, lod: 3 } );
			const cut = i === 1 ? ( s === 'r' ? [ 0, 0.36, 1 ] : [ 0, 0.64, 1 ] ) : i === 2 ? [ 0, 0.5, 1 ] : [ 0, 1 ];
			for ( let k = 0; k + 1 < cut.length; k ++ ) { const a = cut[ k ] + 0.022, b = cut[ k + 1 ] - 0.022; kit.prism( 'y', piece( q, a, b, 0.03, 0.965 ), - 0.034, 0, { mat: 'tile', bevel: 0.01, cell: 0.2, lod: 3, open: [ 'lo' ] } ); for ( const u of [ a + 0.05, b - 0.05 ] ) { const [ x, z ] = q( u, 0.0 ); kit.at( [ x, - 0.035, z - 0.012 ], () => { kit.box( [ - 0.018, - 0.05, - 0.025 ], [ 0.018, 0.02, 0.02 ], { bevel: 0.005, lod: 0 } ); kit.bolt( [ 0, 0.02, 0 ], UP, 0.012 ); } ); } }
			// laser warning sensor: small box with one round eye, close to the gun
			if ( i === 1 ) { const [ x, z ] = q( s === 'r' ? 0.52 : 0.48, 0.74 ); kit.at( [ x, 0, z ], { pitch: - 0.75 }, () => { kit.box( [ - 0.075, - 0.12, - 0.06 ], [ 0.075, 0.075, 0.08 ], { bevel: 0.014, lod: 1 } ); kit.at( [ 0, 0.015, - 0.06 ], () => { kit.lathe( [ [ 0.01, 0.05 ], [ - 0.018, 0.048 ], [ - 0.022, 0.036 ], [ - 0.012, 0.03 ], [ - 0.012, 0 ] ], { mat: 'cap', crease: 40, face: - 1 } ); kit.lathe( [ [ - 0.013, 0.028 ], [ - 0.02, 0 ] ], { mat: 'glass', crease: 60, face: - 1, lod: 0 } ); } ); } ); }

		} ) );
		kit.reactive( low, () => hung( def, kit, low, give, ( w, l ) => { kit.prism( 'y', piece( quad( def, low ), 0.004, 0.996 ), - 0.04, 0, { bevel: 0.005, cell: 0.24, lod: 3 } ); kit.boltRow( [ - w * 0.38, 0, 0 ], [ w * 0.38, 0, 0 ], 3, UP, 0.011 ); } ) );

	}
	// side modules: smooth green boxes
	for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2, 3 ] ) {

		const id = \`era_tside_\${ s }_\${ i }\`; kit.reactive( id, () => hung( def, kit, id, give, ( w, l ) => { kit.box( [ - w / 2 + 0.004, - 0.12, - l / 2 ], [ w / 2 - 0.004, 0, l / 2 ], { bevel: 0.012, cell: 0.24, lod: 3 } ); for ( const x of [ - 0.42, 0.42 ] ) kit.bolt( [ x * w, 0, - l * 0.42 ], UP, 0.013 ); kit.box( [ - w * 0.4, - 0.02, - l / 2 - 0.012 ], [ w * 0.4, - 0.004, - l / 2 + 0.03 ], { bevel: 0.004, cell: 0, lod: 0 } ); } ) );

	}
	// under the modules: the arms they were bolted to, torn plate at the root of the net
	for ( const s of [ 'r', 'l' ] ) {

		for ( const i of [ 1, 2, 3 ] ) kit.onPlate( \`era_turret_top\${ i }_\${ s }\`, ( w, l ) => kit.stump( \`cheek_\${ s }\${ i < 3 ? 1 : 2 }\`, () => { for ( const x of [ - 0.3, 0.28 ] ) { kit.box( [ x * w - 0.03, - 0.3, l * 0.12 ], [ x * w + 0.03, - 0.16, l * 0.12 + 0.03 ], { bevel: 0.004, lod: 2 } ); kit.box( [ x * w - 0.03, - 0.3, - l * 0.3 ], [ x * w + 0.03, - 0.13, - l * 0.3 + 0.03 ], { bevel: 0.004, lod: 2 } ); kit.bolt( [ x * w, - 0.13, - l * 0.28 ], UP, 0.016, { lod: 1 } ); } } ) );
		kit.onPlate( \`era_tside_\${ s }_2\`, ( w, l ) => kit.stump( \`cheek_\${ s }2\`, () => { for ( const z of [ - 0.3, 0.3 ] ) { kit.box( [ - 0.66, - 0.135, z * l - 0.02 ], [ 0.66, - 0.115, z * l + 0.02 ], { bevel: 0.004, lod: 2 } ); kit.boltRow( [ - 0.6, - 0.115, z * l ], [ 0.6, - 0.115, z * l ], 5, UP, 0.013 ); } } ) );

	}
	for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2 ] ) {

		const id = \`era_roof_\${ s }_\${ i }\`, q = quad( def, id ); kit.reactive( id, () => kit.onPlate( id, () => { kit.prism( 'y', piece( q, 0.0, 1, 0, 1 ), - 0.097, - 0.03, { bevel: 0.006, cell: 0, lod: 2 } ); kit.prism( 'y', piece( q, 0.02, 0.98, 0.03, 0.97 ), - 0.034, 0, { mat: 'tile', bevel: 0.008, cell: 0, lod: 3, open: [ 'lo' ] } ); for ( const [ x, z ] of piece( q, 0.12, 0.88, 0.14, 0.86 ) ) ringBolt( kit, [ x, 0, z ], UP ); } ) );

	}

}

/** Bolt in the dark dimple of a rubber tile. */
function ringBolt( kit, at, n ) { kit.stand( at, n, () => { kit.lathe( [ [ 0.002, 0.026 ], [ 0.003, 0 ] ], { axis: 'y', mat: 'black', face: 1, seg: 12, lod: 0 } ); kit.bolt( [ 0, 0.003, 0 ], UP, 0.013, { washer: false } ); } ); }

/** Rubber tile on a green carrier between corners that go round clockwise seen from above; split into n beside each other ( four corners only ). */
function tile( kit, c, n ) {

	const v = c.slice().reverse(), N = unit( cross( sub( v[ 1 ], v[ 0 ] ), sub( v[ 2 ], v[ 0 ] ) ) ), up = N[ 1 ] < 0 ? N.map( q => - q ) : N, face = N[ 1 ] < 0 ? c : v;
	kit.plate( face.map( p => mad( p, up, - 0.03 ) ), 0.03, { bevel: 0.005, lod: 2 } );
	const lerp = ( a, b, t ) => a.map( ( q, k ) => q + ( b[ k ] - q ) * t ), parts = n === 1 ? [ face ] : Array.from( { length: n }, ( _, i ) => { const [ a, b, d, e ] = face, u = ( i + 0.02 ) / n, w = ( i + 0.98 ) / n; return [ lerp( a, b, u ), lerp( a, b, w ), lerp( e, d, w ), lerp( e, d, u ) ]; } );
	for ( const p of parts ) { const m = p.reduce( ( s, q ) => mad( s, q, 1 / p.length ), [ 0, 0, 0 ] ); kit.plate( p.map( q => lerp( m, q, 0.985 ) ), 0.032, { mat: 'tile', bevel: 0.008, lod: 3, cell: 0.2 } ); for ( const q of p ) ringBolt( kit, lerp( m, q, 0.78 ), up ); }

}

/** Net of cords with a ball on every knot, hanging from the break edge down to the hull all the way round; torn off at different heights. */
function net( def, kit ) {

	const curtain = ( a, b, drop, seed ) => {

		const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), n = Math.max( 2, Math.round( L / 0.055 ) ), at = t => a.map( ( q, k ) => q + ( b[ k ] - q ) * t ), out = unit( [ b[ 2 ] - a[ 2 ], 0, a[ 0 ] - b[ 0 ] ] ), flat = out.map( q => out[ 0 ] * a[ 0 ] + out[ 2 ] * a[ 2 ] < 0 ? - q : q );
		const low = i => drop * ( 0.95 + 0.1 * wobble( i * 0.37, seed ) - ( wobble( i * 1.7, seed + 9 ) > 0.4 ? 0.19 : 0 ) ), sway = ( i, y ) => 0.012 * wobble( i * 0.6, seed, y * 9 ) + 0.006 * wobble( i * 2.3, y * 20, seed );
		const p = ( i, y ) => { const q = at( i / n ), s = sway( i, y ); return [ q[ 0 ] + flat[ 0 ] * s, q[ 1 ] - y, q[ 2 ] + flat[ 2 ] * s ]; };
		kit.with( { mat: 'net', ao: 0.7 }, () => {

			for ( let i = 0; i <= n; i ++ ) {

				const d = low( i ); kit.tube( [ p( i, 0 ), p( i, d * 0.5 ), p( i, d ) ], 0.0048, { seg: 3, lod: 0, cap: false } ); if ( i % 2 === 0 ) kit.tube( [ p( i, 0 ), p( i, d ) ], 0.007, { seg: 3, from: 1, lod: 1, cap: false } );
				for ( let y = 0.05; y <= d + 0.012; y += 0.055 ) kit.at( p( i, Math.min( y, d ) ), () => kit.stamp( 'ball', () => kit.lathe( [ [ - 0.017, 0 ], [ 0, 0.0165 ], [ 0.017, 0 ] ], { axis: 'y', seg: 4, crease: 100, lod: 0 } ) ) );

			}
			for ( const y of [ 0.055, 0.11, 0.165 ] ) if ( y < drop * 0.8 ) for ( let i = 0; i < n; i ++ ) if ( Math.min( low( i ), low( i + 1 ) ) >= y - 0.005 ) kit.tube( [ p( i, y ), p( i + 1, y ) ], 0.004, { seg: 3, lod: 0, cap: false } );
			const [ q, r ] = [ at( 0 ), at( 1 ) ], c = [ [ q[ 0 ], q[ 1 ] - drop, q[ 2 ] ], [ r[ 0 ], r[ 1 ] - drop, r[ 2 ] ], r, q ]; kit.patch( order( c, flat ), flat, { from: 2, mat: 'netfar' } );

		} );

	};
	kit.on( 'turret', () => {

		// it hangs from the modules of the wedge and from the bars, and goes with them; only the short bit at the corner is tied to the turret itself
		const soft = p => ( 0.3 - p[ 1 ] ) / 0.3, on = ( id, ...a ) => kit.piece( id, () => kit.with( { flex: soft }, () => curtain( ...a ) ) );
		for ( const s of [ 'r', 'l' ] ) for ( const i of [ 1, 2, 3 ] ) { const v = def.armor.find( p => p.id === \`net_\${ i }_\${ s }\` ).verts, y = Math.max( ...v.map( p => p[ 1 ] ) ), [ a, b ] = v.filter( p => p[ 1 ] === y ).sort( ( p, q ) => p[ 2 ] - q[ 2 ] ); on( \`cheek_\${ s }\${ i < 3 ? 1 : 2 }\`, a, b, y - 0.005, i * 3 + ( s === 'r' ? 0 : 1 ) ); }
		for ( const s of [ - 1, 1 ] ) { on( \`cheek_\${ lr( s ) }2\`, [ s * 1.178, 0.17, - 0.855 ], [ s * 1.31, 0.18, - 0.72 ], 0.17, 20 + s ); curtain( [ s * 1.31, 0.2, 0.95 ], [ s * 1.25, 0.14, 1.2 ], 0.14, 30 + s ); on( 'bustle_cage_' + lr( s ), [ s * 1.25, 0.1, 1.2 ], [ s * 1.25, 0.1, 3.5 ], 0.1, 40 + s ); on( \`cheek_\${ lr( s ) }1\`, [ s * 0.361, 0.17, - 1.482 ], [ s * 0.3, 0.15, - 1.36 ], 0.12, 50 + s ); }
		on( 'bustle_cage_rear', [ - 1.25, 0.1, 3.5 ], [ 1.25, 0.1, 3.5 ], 0.1, 60 );

	} );

}
/** Corners in the order that makes the patch look along n. */
const order = ( c, n ) => { const k = cross( sub( c[ 1 ], c[ 0 ] ), sub( c[ 2 ], c[ 0 ] ) ); return k[ 0 ] * n[ 0 ] + k[ 2 ] * n[ 2 ] < 0 ? c.slice().reverse() : c; };

function roof( def, kit ) {

	const y = 0.86, HX = 0.42;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: [ 0.6, 0, 0.8 ], open: 1.7, at: [ - HX - 0.8 * 0.3, y + 0.03, 0.06 + 0.6 * 0.3 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 0, 0, - 1 ], open: 1.5, at: [ HX + 0.295, y + 0.05, 0.06 ] } );
	kit.on( 'turret', () => {

		kit.at( [ - HX, y, 0.06 ], () => { kit.lathe( [ [ - 0.01, 0.35 ], [ 0.02, 0.35 ], [ 0.028, 0.335 ], [ 0.028, 0.3 ] ], { axis: 'y' } ); kit.hatch( 0.28, { h: 0.036, dome: 0.018, collar: 0.03, bone: 'hatch_gunner', hinges: 1 } ); } ); kit.on( 'hatch_gunner', () => kit.periscope( [ - HX, y + 0.042, - 0.08 ], 0, { w: 0.13, h: 0.06, d: 0.09 } ) );
		// commander: raised ring full of vision blocks
		kit.at( [ HX, y, 0.06 ], () => {

			kit.lathe( [ [ - 0.01, 0.345 ], [ 0.05, 0.345 ], [ 0.065, 0.33 ], [ 0.065, 0.285 ], [ - 0.01, 0.285 ] ], { axis: 'y', lod: 2 } ); for ( let i = 0; i < 7; i ++ ) { const a = ( i / 7 - 0.05 ) * Math.PI * 2; if ( Math.abs( a - 3.1 ) > 0.5 ) kit.periscope( [ - Math.sin( a ) * 0.335, 0.05, - Math.cos( a ) * 0.335 ], a, { w: 0.15, h: 0.075, d: 0.1 } ); }
			kit.at( [ 0, 0.008, 0 ], () => kit.hatch( 0.272, { h: 0.036, dome: 0.03, collar: 0.012, bone: 'hatch_commander' } ) );

		} );
		sight( kit );
		// ventilator, conduit, lifting eyes
		kit.at( [ - 0.02, y, 0.42 ], () => { kit.lathe( [ [ - 0.004, 0.11 ], [ 0.035, 0.11 ], [ 0.055, 0.085 ], [ 0.055, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.035, 0 ], UP, 0.1, 8, 0.009 ); } ); kit.box( [ - 0.18, y - 0.004, 0.78 ], [ 0.14, y + 0.07, 1.1 ], { bevel: 0.012, lod: 2 } ); kit.boltRow( [ - 0.14, y + 0.07, 0.82 ], [ 0.1, y + 0.07, 0.82 ], 3, UP, 0.011 ); kit.boltRow( [ - 0.14, y + 0.07, 1.06 ], [ 0.1, y + 0.07, 1.06 ], 3, UP, 0.011 );
		mast( kit, [ - 0.62, y, 0.72 ], 0.92 ); kit.tube( [ [ - 0.5, y + 0.012, - 0.5 ], [ - 0.05, y + 0.014, - 0.18 ], [ - 0.05, y + 0.014, 0.3 ] ], 0.012, { mat: 'black', round: 0.12, lod: 0 } );
		// six smoke tubes a side on brackets behind the wedge
		kit.both( s => { const own = 'smoke_' + lr( s ), at = fn => kit.at( [ 1.05, 0.7, - 0.1 ], { yaw: - 0.62, pitch: 0.3 }, fn ); at( () => kit.box( [ - 0.05, - 0.14, 0.03 ], [ 0.05, 0.02, 0.2 ], { bevel: 0.01 } ) ); kit.stump( own, () => at( () => { for ( const x of [ - 0.03, 0.03 ] ) kit.tube( [ [ x, - 0.1, 0.05 ], [ x * 1.5, - 0.08, - 0.02 ], [ x * 4, - 0.13, - 0.07 ] ], 0.008, { mat: 'black', seg: 5, lod: 1, round: 0.03 } ); scraps( kit, [ - 0.07, - 0.02, 0.028 ], [ 0.07, - 0.02, 0.028 ], 2, UP, [ 0, 0, - 1 ], 'paint' ); } ) );
			kit.piece( own, () => kit.with( { flex: p => ( p[ 1 ] - 0.5 ) / 0.45 }, () => { at( () => kit.box( [ - 0.19, - 0.12, 0.02 ], [ 0.19, 0.13, 0.045 ], { bevel: 0.006, lod: 1 } ) ); smoke( kit, [ [ - 0.125, 0.065 ], [ 0, 0.07 ], [ 0.125, 0.065 ], [ - 0.125, - 0.062 ], [ 0, - 0.057 ], [ 0.125, - 0.062 ] ].map( ( [ u, v ] ) => { const c = Math.cos( - 0.62 ), s = Math.sin( - 0.62 ), t = v * Math.sin( 0.3 ); return [ 1.05 + u * c + t * s, 0.7 + v, - 0.1 - u * s + t * c, - 0.62 - u * 0.8, 0.3 + v * 0.6 ]; } ), 0.056, 0.27 ); } ) ); } );

	} );
	for ( const id of [ 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	whip( kit, 'whip_l', [ - 0.8, 0.76, 1.42 ], 2.7 ); whip( kit, 'whip_r', [ 0.82, 0.76, 2.55 ], 1.5 );

}

/** Gunner's sight in its upright housing with cut-off corners: flat lid, two round lens covers in front, spring latches at the sides; the smaller second sight beside it. */
function sight( kit ) {

	const c = 0.075, [ x0, x1, z0, z1 ] = [ - 0.7, - 0.34, - 1, - 0.58 ], out = d => [ [ x0 - d, z0 + c ], [ x0 + c, z0 - d ], [ x1 - c, z0 - d ], [ x1 + d, z0 + c ], [ x1 + d, z1 - c ], [ x1 - c, z1 + d ], [ x0 + c, z1 + d ], [ x0 - d, z1 - c ] ];
	kit.piece( 'sosna', () => kit.with( { flex: p => ( p[ 1 ] - 0.72 ) / 0.4 }, () => {

	kit.prism( 'y', out( 0 ), 0.56, 1.1, { bevel: 0.012, lod: 3, cell: 0.2 } ); kit.prism( 'y', out( 0.014 ), 1.092, 1.122, { bevel: 0.008, lod: 2 } ); for ( const [ x, z ] of out( - 0.03 ).filter( ( _, i ) => i % 2 ) ) kit.bolt( [ x, 1.122, z ], UP, 0.013 );
	for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.082 - 0.52, 0.93, z0 ], () => { kit.lathe( [ [ 0.01, 0.075 ], [ - 0.02, 0.074 ], [ - 0.026, 0.06 ], [ - 0.016, 0.052 ], [ - 0.016, 0 ] ], { mat: 'cap', crease: 40, face: - 1, lod: 1 } ); for ( let i = 0; i < 4; i ++ ) kit.box( [ - 0.055, - 0.034 + i * 0.022, - 0.024 ], [ 0.055, - 0.026 + i * 0.022, - 0.014 ], { mat: 'cap', bevel: 0, lod: 0 } ); } );
	for ( const x of [ x0, x1 ] ) { const s = x === x0 ? - 1 : 1; for ( const z of [ - 0.88, - 0.7 ] ) { kit.rod( [ x + s * 0.016, 0.9, z ], [ x + s * 0.016, 1.06, z ], 0.012, { mat: 'steel', lod: 0 } ); kit.box( [ x, 1.03, z - 0.02 ], [ x + s * 0.03, 1.065, z + 0.02 ], { bevel: 0.004, lod: 0 } ); kit.box( [ x, 0.88, z - 0.02 ], [ x + s * 0.03, 0.905, z + 0.02 ], { bevel: 0.004, lod: 0 } ); } }

	} ) );
	// what is left of it: the foot of the housing, torn open, with the cables to the gunner
	kit.stump( 'sosna', () => { kit.prism( 'y', out( - 0.004 ), 0.56, 0.8, { bevel: 0.004, lod: 2, mat: 'inside' } ); const c = out( - 0.006 ); for ( let i = 0; i < 8; i ++ ) { const a = c[ i ], b = c[ ( i + 1 ) % 8 ], h = q => 0.86 + 0.07 * wobble( q * 2.3, i ); kit.plate( [ [ a[ 0 ], 0.78, a[ 1 ] ], [ b[ 0 ], 0.78, b[ 1 ] ], [ b[ 0 ], h( i + 1 ), b[ 1 ] ], [ a[ 0 ], h( i ), a[ 1 ] ] ], 0.01, { bevel: 0, lod: 2 } ); } for ( let i = 0; i < 4; i ++ ) kit.tube( [ [ - 0.58 + i * 0.05, 0.79, - 0.78 ], [ - 0.6 + i * 0.07, 0.9, - 0.76 + 0.03 * i ], [ - 0.64 + i * 0.09, 0.86 + 0.02 * i, - 0.7 - 0.05 * i ] ], 0.01, { mat: 'black', seg: 5, lod: 1, round: 0.05 } ); } );
	kit.at( [ - 0.17, 0.86, - 0.42 ], () => { kit.box( [ - 0.09, - 0.03, - 0.1 ], [ 0.09, 0.15, 0.1 ], { bevel: 0.014, lod: 2 } ); kit.stand( [ 0, 0.085, - 0.1 ], [ 0, 0, - 1 ], () => kit.window( 0.11, 0.075, { rim: 0.012 } ), UP ); kit.box( [ - 0.1, 0.145, - 0.15 ], [ 0.1, 0.158, 0.1 ], { bevel: 0.004 } ); } );

}

/** Box for ammunition behind the turret with its lids, tubular basket with a mesh floor, bars all round. */
function bustle( def, kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => /^(bustle_(front|rear|outer|inner|bottom)|blowout)/.test( p.id ), { bevel: 0.016, lod: 3 } );
		const y = 0.76; for ( const x of [ - 0.47, 0.47 ] ) for ( const z of [ 1.65, 2.37 ] ) { kit.prism( 'y', [ [ x - 0.42, z - 0.26 ], [ x - 0.35, z - 0.33 ], [ x + 0.35, z - 0.33 ], [ x + 0.42, z - 0.26 ], [ x + 0.42, z + 0.26 ], [ x + 0.35, z + 0.33 ], [ x - 0.35, z + 0.33 ], [ x - 0.42, z + 0.26 ] ], y - 0.004, y + 0.016, { bevel: 0.006, open: [ 'lo' ], lod: 1 } ); kit.handle( [ x - 0.07, y + 0.016, z + 0.05 ], [ x + 0.07, y + 0.016, z + 0.05 ], [ 0, 0.04, 0 ], 0.009, { seg: 5 } ); for ( const q of [ - 0.25, 0.25 ] ) { kit.hinge( [ x + q - 0.05, y + 0.02, z - 0.335 ], [ x + q + 0.05, y + 0.02, z - 0.335 ], 0.013, 3, { seg: 7 } ); kit.box( [ x + q - 0.03, y + 0.01, z + 0.29 ], [ x + q + 0.03, y + 0.034, z + 0.35 ], { bevel: 0.006, lod: 0 } ); } }
		kit.both( () => { for ( const z of [ 1.6, 2.2 ] ) kit.handle( [ 0.95, 0.52, z ], [ 0.95, 0.52, z + 0.18 ], [ 0.045, 0, 0 ], 0.01, { seg: 5 } ); kit.boltRow( [ 0.95, 0.2, 1.36 ], [ 0.95, 0.2, 2.66 ], 8, RIGHT, 0.011 ); kit.boltRow( [ 0.95, 0.71, 1.36 ], [ 0.95, 0.71, 2.66 ], 8, RIGHT, 0.011 ); } );
		// basket between the box and the bars
		const rail = h => [ [ - 0.96, h, 1.3 ], [ - 1.19, h, 1.45 ], [ - 1.19, h, 3.2 ], [ - 1.0, h, 3.44 ], [ 1.0, h, 3.44 ], [ 1.19, h, 3.2 ], [ 1.19, h, 1.45 ], [ 0.96, h, 1.3 ] ];
		for ( const h of [ 0.14, 0.62 ] ) kit.tube( rail( h ), 0.016, { round: 0.08, seg: 8, lod: 2 } ); for ( const x of [ - 1.19, 1.19 ] ) for ( const z of [ 1.5, 2.1, 2.7, 3.15 ] ) kit.rod( [ x, 0.14, z ], [ x, 0.62, z ], 0.013, { lod: 1 } ); for ( const x of [ - 0.9, - 0.3, 0.3, 0.9 ] ) kit.rod( [ x, 0.14, 3.44 ], [ x, 0.62, 3.44 ], 0.013, { lod: 1 } );
		kit.box( [ - 1.17, 0.13, 2.76 ], [ 1.17, 0.138, 3.42 ], { mat: 'mesh', bevel: 0, lod: 2 } ); for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.955, 0.13, 1.42 ], [ s * 1.17, 0.138, 2.76 ], { mat: 'mesh', bevel: 0, lod: 2 } );

	} );
	const s = ( x, z, d ) => [ [ x, 0.62, z ], [ x + d[ 0 ], 0.66, z + d[ 1 ] ] ];
	cage( def, kit, 'bustle_cage_r', { posts: 5, struts: [ s( 1.19, 1.6, [ 0.05, 0 ] ), s( 1.19, 2.6, [ 0.05, 0 ] ), s( 1.19, 3.15, [ 0.05, 0 ] ) ] } ); cage( def, kit, 'bustle_cage_l', { posts: 5, struts: [ s( - 1.19, 1.6, [ - 0.05, 0 ] ), s( - 1.19, 2.6, [ - 0.05, 0 ] ), s( - 1.19, 3.15, [ - 0.05, 0 ] ) ] } );
	cage( def, kit, 'bustle_cage_rear', { posts: 6, struts: [ s( - 0.8, 3.44, [ 0, 0.06 ] ), s( 0.8, 3.44, [ 0, 0.06 ] ) ] } );

}

/** Remote station: eight-sided foot, drum with the sight behind an armoured door, gun cradle beside it. */
function station( kit ) {

	const eight = r => Array.from( { length: 8 }, ( _, i ) => [ Math.cos( ( i + 0.5 ) / 4 * Math.PI ) * r, Math.sin( ( i + 0.5 ) / 4 * Math.PI ) * r ] );
	kit.piece( 'pano', { frames: [ 'rws' ] } ); kit.piece( 'kord', { frames: [ 'rws_gun' ] } );
	// without it: the ring it turned on, its bolts and a bundle of cables
	kit.on( 'turret', () => kit.stump( 'pano', () => kit.at( [ 0.52, 0.86, 0.62 ], () => { kit.lathe( [ [ 0, 0.262 ], [ 0.028, 0.262 ], [ 0.028, 0.2 ], [ 0.006, 0.196 ], [ 0.006, 0 ] ], { axis: 'y', mat: 'inside', lod: 2 } ); kit.boltRing( [ 0, 0.028, 0 ], UP, 0.232, 12, 0.011 ); for ( let i = 0; i < 4; i ++ ) kit.tube( [ [ - 0.06 + i * 0.04, 0, 0.02 * i ], [ - 0.08 + i * 0.05, 0.12, 0.02 ], [ - 0.12 + i * 0.09, 0.07 + 0.02 * i, 0.12 - 0.05 * i ] ], 0.011, { mat: 'black', seg: 5, lod: 1, round: 0.05 } ); } ) ) );
	kit.on( 'rws', () => kit.stump( 'kord', () => { kit.box( [ 0.27, 0.44, - 0.11 ], [ 0.3, 0.56, 0.01 ], { bevel: 0.004, mat: 'steel', lod: 1 } ); kit.tube( [ [ 0.28, 0.5, 0.02 ], [ 0.34, 0.47, 0.05 ], [ 0.35, 0.36, 0.04 ] ], 0.009, { mat: 'black', seg: 5, lod: 1, round: 0.04 } ); } ) );
	kit.on( 'rws', () => kit.with( { flex: p => ( p[ 1 ] - 0.42 ) / 0.66 }, () => {

		kit.prism( 'y', eight( 0.238 ), 0, 0.42, { bevel: 0.012, lod: 3 } ); kit.lathe( [ [ - 0.01, 0.275 ], [ 0.03, 0.275 ], [ 0.045, 0.255 ], [ 0.045, 0.22 ] ], { axis: 'y', lod: 1 } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.264, 12, 0.0095 ); kit.box( [ - 0.1, 0.1, 0.2 ], [ 0.1, 0.34, 0.27 ], { bevel: 0.012, lod: 1 } ); for ( let i = 0; i < 5; i ++ ) kit.box( [ - 0.085, 0.13 + i * 0.04, 0.268 ], [ 0.085, 0.145 + i * 0.04, 0.28 ], { bevel: 0.002, cell: 0, lod: 0 } );
		// drum
		kit.prism( 'y', eight( 0.178 ), 0.42, 1.07, { bevel: 0.014, lod: 3 } ); kit.prism( 'y', eight( 0.192 ), 1.05, 1.085, { bevel: 0.01, lod: 1 } ); kit.lathe( [ [ 0.42, 0.215 ], [ 0.45, 0.215 ], [ 0.46, 0.19 ] ], { axis: 'y', lod: 1 } );
		kit.stand( [ 0, 0.82, - 0.164 ], [ 0, 0, - 1 ], () => { kit.box( [ - 0.105, - 0.01, - 0.15 ], [ 0.105, 0.045, 0.16 ], { bevel: 0.01, lod: 2 } ); kit.at( [ 0, 0.045, - 0.055 ], () => kit.window( 0.15, 0.13, { rim: 0.014, deep: 0.014 } ) ); kit.at( [ 0, 0.045, 0.085 ], () => kit.window( 0.11, 0.07, { rim: 0.014, deep: 0.012 } ) ); }, UP ); kit.box( [ - 0.125, 0.975, - 0.27 ], [ 0.125, 0.99, - 0.15 ], { bevel: 0.004, lod: 1 } );
		// slanted armour plates on the left, electronics behind
		kit.prism( 'z', [ [ - 0.17, 0.45 ], [ - 0.245, 0.6 ], [ - 0.245, 0.88 ], [ - 0.17, 1.02 ] ], - 0.14, 0.15, { bevel: 0.01, lod: 2 } ); kit.boltRow( [ - 0.245, 0.65, - 0.1 ], [ - 0.245, 0.65, 0.11 ], 3, [ - 1, 0, 0 ], 0.011 ); kit.boltRow( [ - 0.245, 0.83, - 0.1 ], [ - 0.245, 0.83, 0.11 ], 3, [ - 1, 0, 0 ], 0.011 );
		kit.prism( 'x', [ [ 0.15, 0.5 ], [ 0.27, 0.56 ], [ 0.27, 0.9 ], [ 0.15, 0.98 ] ], - 0.12, 0.12, { bevel: 0.012, lod: 3 } );
		// bearing of the cradle
		kit.lathe( [ [ 0.15, 0.1 ], [ 0.2, 0.1 ], [ 0.215, 0.085 ], [ 0.25, 0.085 ], [ 0.25, 0 ] ], { axis: 'x', lod: 1 } );
		kit.at( [ 0, 0.5, - 0.05 ], () => kit.lathe( [ [ 0.15, 0 ], [ 0.15, 0.075 ], [ 0.27, 0.075 ], [ 0.27, 0 ] ], { axis: 'x', lod: 1 } ) );

	} ) );
	kit.on( 'rws_gun', () => {

		kit.prism( 'x', [ [ - 0.42, - 0.07 ], [ 0.3, - 0.09 ], [ 0.42, - 0.02 ], [ 0.42, 0.1 ], [ 0.2, 0.15 ], [ - 0.2, 0.13 ], [ - 0.42, 0.05 ] ], - 0.08, 0.055, { bevel: 0.01, lod: 3 } );
		kit.machineGun( 'kord', 1.25, { ammo: false } ); kit.box( [ 0.06, - 0.17, - 0.12 ], [ 0.24, 0.12, 0.26 ], { bevel: 0.012, lod: 2 } ); kit.box( [ 0.065, 0.118, - 0.11 ], [ 0.235, 0.132, 0.25 ], { bevel: 0.004, lod: 0 } ); kit.boltRow( [ 0.24, 0.07, - 0.07 ], [ 0.24, 0.07, 0.21 ], 3, RIGHT, 0.01 );

	} );

}

function gun( def, kit ) {

	kit.on( 'turret_gun', () => {

		kit.armour( () => true, { bevel: 0.016, lod: 3 } ); boot( kit, { a: 0.29, b: 0.22, y0: 0.005, z0: - 0.44, r: 0.14, z1: - 0.86, mat: 'tarp' } ); kit.lathe( [ [ - 0.4, 0.15 ], [ - 0.9, 0.142 ], [ - 1.02, 0.142 ], [ - 1.04, 0.125 ] ], { cell: 0, lod: 1 } );
		kit.rod( [ 0.22, 0.04, - 0.4 ], [ 0.22, 0.04, - 0.62 ], 0.013, { mat: 'dark' } ); kit.hot( 'barrel', [ 0, 0, - 1 ], 0.4, 0.5, 0.4 );

	} );
	tube125( def, kit );

}

/** Two fuel drums side by side across the stern above the bar armour, their hoses, the log slung below them. */
function drums( kit ) {

	const Z = 4.03, Y = 1.67, R = 0.3;                                                            // just clear of the corners of the bustle when the turret turns
	kit.on( 'hull', () => {

		/** Dented in the middle of the side that looks aft. */
		const dent = s => ( { flex: p => ( 1 - ( ( Math.abs( p[ 0 ] ) - 0.56 ) / 0.52 ) ** 2 ) * ( p[ 2 ] > Z ? 1 : 0.35 ) } );
		for ( const s of [ - 1, 1 ] ) kit.piece( 'drum_' + lr( s ), () => kit.with( dent( s ), () => kit.at( [ s * 0.56, Y, Z ], () => kit.stamp( 'drum', () => {

			// pressed hoops, sunken ends
			const p = [ [ - 0.475, 0 ], [ - 0.475, R - 0.05 ], [ - 0.5, R - 0.04 ], [ - 0.5, R - 0.008 ], [ - 0.485, R ] ]; for ( const x of [ - 0.17, 0.17 ] ) p.push( [ x - 0.028, R ], [ x - 0.017, R + 0.018 ], [ x + 0.017, R + 0.018 ], [ x + 0.028, R ] ); p.push( [ 0.485, R ], [ 0.5, R - 0.008 ], [ 0.5, R - 0.04 ], [ 0.475, R - 0.05 ], [ 0.475, 0 ] );
			kit.lathe( p, { axis: 'x', lod: 3, crease: 36, mat: 'drum' } );
			for ( const x of [ - 0.33, 0.33 ] ) { kit.lathe( [ [ x - 0.022, R + 0.001 ], [ x - 0.02, R + 0.009 ], [ x + 0.02, R + 0.009 ], [ x + 0.022, R + 0.001 ] ], { axis: 'x', lod: 1, mat: 'drum' } ); kit.box( [ x - 0.028, R - 0.004, - 0.05 ], [ x + 0.028, R + 0.036, 0.05 ], { bevel: 0.006, lod: 0 } ); }
			kit.at( [ 0, R, - 0.05 ], () => { kit.lathe( [ [ - 0.01, 0.05 ], [ 0.03, 0.048 ], [ 0.045, 0.03 ], [ 0.045, 0 ] ], { axis: 'y' } ); kit.handle( [ - 0.03, 0.04, 0 ], [ 0.03, 0.04, 0 ], [ 0, 0.03, 0 ], 0.006, { seg: 5 } ); } );

		} ) ) ) );
		// arms that carry them; the outer ones break off with their drum and leave a foot on the stern, the inner ones stay
		const arm = x => kit.prism( 'x', [ [ 3.37, 1.14 ], [ 3.37, 1.36 ], [ 3.66, 1.47 ], [ 3.74, 1.5 ], [ 3.82, 1.42 ], [ 4.03, 1.355 ], [ 4.23, 1.41 ], [ 4.25, 1.37 ], [ 4.04, 1.3 ], [ 3.8, 1.33 ] ], x - 0.022, x + 0.022, { bevel: 0.004, cell: 0, lod: 2 } );
		for ( const x of [ - 0.89, - 0.23, 0.23, 0.89 ] ) if ( Math.abs( x ) > 0.5 ) kit.piece( 'drum_' + lr( x ), () => arm( x ) ); else arm( x );
		for ( const s of [ - 1, 1 ] ) kit.stump( 'drum_' + lr( s ), () => { kit.prism( 'x', [ [ 3.37, 1.14 ], [ 3.37, 1.36 ], [ 3.49, 1.42 ], [ 3.53, 1.3 ], [ 3.47, 1.21 ] ], s * 0.89 - 0.022, s * 0.89 + 0.022, { bevel: 0.004, cell: 0, lod: 2 } ); kit.tube( [ [ s * 0.23, 1.43, 3.82 ], [ s * 0.25, 1.56, 3.76 ], [ s * 0.31, 1.62, 3.85 ], [ s * 0.36, 1.5, 3.9 ] ], 0.012, { flat: true, seg: 4, mat: 'steel', lod: 1, round: 0.06 } ); } );
		kit.box( [ - 0.95, 1.2, 3.38 ], [ 0.95, 1.42, 4 ], { from: 3, lod: 3, bevel: 0, mat: 'cage', open: [ 'front' ] } );
		// hoses: from drum to drum over the top, from below the left one into the stern
		// the upper one is split where it sags lowest, so each drum keeps its own half; from = part of the way
		const hose = ( p, n ) => { kit.tube( p, t => 0.023 + ( Math.round( t * n ) % 2 ? 0.004 : 0 ), { mat: 'hose', seg: 6, lod: 0 } ); kit.tube( p.filter( ( _, i ) => i % 4 === 0 ), 0.025, { mat: 'hose', seg: 5, from: 1, lod: 1 } ); };
		const over = droop( [ - 0.56, Y + R + 0.03, Z - 0.05 ], [ 0.5, Y + R + 0.02, Z - 0.1 ], 0.07, 24 ); kit.piece( 'drum_l', () => { hose( over.slice( 0, 13 ), 12 ); hose( droop( [ - 0.62, Y - 0.17, Z - 0.23 ], [ - 0.98, 1.3, 3.44 ], 0.02, 24 ), 24 ); } ); kit.piece( 'drum_r', () => hose( over.slice( 12 ), 12 ) );
		kit.maybe( 1, () => kit.piece( 'log', () => kit.with( { flex: p => ( 0.9 - p[ 0 ] ) / 2.2 }, () => log( kit, [ 0.08, 1.17, 4 ], 2.7, 0.115 ) ) ) );
		// its straps dangle from the outer arms and go with them
		for ( const s of [ - 1, 1 ] ) kit.piece( 'drum_' + lr( s ), () => kit.stump( 'log', () => kit.tube( [ [ s * 0.89, 1.35, 3.9 ], [ s * 0.89, 1.22, 3.87 ], [ s * 0.9, 1.08, 3.9 ], [ s * 0.92, 1, 3.97 ] ], 0.012, { flat: true, seg: 4, mat: 'steel', lod: 1, round: 0.06 } ) ) );

	} );

}

/** What differs from tank to tank. */
function stowage( kit ) {

	kit.on( 'turret', () => {

		const load = [ s => kit.bag( 0.62, 0.34, 0.44, { seed: s } ), s => kit.bag( 0.5, 0.3, 0.42, { seed: s, mat: 'coyote' } ), () => kit.crate( 0.55, 0.3, 0.4 ), s => { kit.tarpRoll( 0.66, 0.12, { seed: s, mat: 'tarp' } ); } ];
		[ [ - 0.75, 0, 2 ], [ 0.05, 1, 3 ], [ 0.8, 3, 0 ] ].forEach( ( [ x, a, b ], i ) => kit.variant( 3, k => { if ( k < 2 ) kit.at( [ x, 0.14, 3.08 ], { yaw: 0.1 * ( i - 1 ) }, () => load[ k ? b : a ]( i * 3 + k + 1 ) ); } ) );
		kit.maybe( 0.6, () => kit.at( [ 0.1, 0.775, 2.1 ], { yaw: 0.06 }, () => kit.tarpRoll( 1.5, 0.1, { seed: 4 } ) ) ); kit.maybe( 0.35, () => kit.at( [ - 0.45, 0.775, 1.65 ], { yaw: 0.4 }, () => kit.bag( 0.6, 0.22, 0.4, { seed: 11, mat: 'hessian', creases: 0.1 } ) ) );
		for ( const s of [ - 1, 1 ] ) kit.maybe( 0.4, () => kit.at( [ s * 1.07, 0.14, 2.0 + s * 0.2 ], { yaw: 1.57 }, () => kit.bag( 0.6, 0.36, 0.2, { seed: 6 + s } ) ) );

	} );
	// nothing on the fenders: the bars of the bustle sweep over them
	kit.on( 'hull', () => {

		kit.maybe( 0.55, () => { for ( const s of [ - 1, 1 ] ) kit.cable( [ [ s * 1.16, 1.44, 3.36 ], ...droop( [ s * 1.13, 1.47, 3.1 ], [ s * 1.13, 1.46, 1.5 ], 0.0, 2 ) ], 0.016 ); } );

	} );

}
`;export{e as default};