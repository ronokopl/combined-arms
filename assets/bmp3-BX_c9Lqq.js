var e=`// BMP-3: flat-sided box with the engine low in the stern, round turret ahead of the middle with the 100 mm and the 30 mm in one mount, two machine guns in the bow, rubber fenders.
// The squad leaves over the engine deck: two doors at the stern, two long flaps in the roof above them. Plates, wheels, muzzles and frames come from the definition.
// Reference: docs/reference/ground-vehicles.md, photos of the "TankBiathlon14part2" and "BMP-3 ( 1 ) .. ( 9 )" series on Wikimedia Commons.
import { applyScheme, teethOf } from './plates.js';
import { TEX, clamp } from './kit.js';
import { ragged, wires, feet } from './scraps.js';
import { UP, whip } from './t72-family.js';
import { cloth, drum, hexagon, hoop, rounded, star, tubes } from './bmp2.js';

/** Walls of the gun port: hidden behind the mask. */
export const OFF_PLATES = /^port_wall/;

const TAU = Math.PI * 2, ROOF = 1.83, SIDE = 1.55, R = s => s > 0 ? 'r' : 'l';
const rearZ = y => y > 1.09 ? 3.517 + ( y - 1.09 ) * 0.0716 : y > 0.85 ? 3.5 + ( y - 0.85 ) * 0.0708 : 3.15 + ( y - 0.45 ) * 0.875;
/** Way out over the engine: x from the middle, floor, front wall. The doors reach up to the roof, the flaps back to the stern. */
const WAY = { a: 0.09, b: 0.82, floor: 1.13, front: 1.72 };
/** Slot of the exhaust in the right side. */
const SLOT = { z0: 2.16, z1: 3.3, y0: 1.47, y1: 1.67 };

export function build( def, kit ) {

	applyScheme( def, kit ); kit.surface( 'paint', { dirt: 0.42 } );
	kit.surface( 'low', { from: 'paint', camo: null, dirt: 0.6 } );                                       // sheet beside the running gear
	kit.surface( 'vane', { from: 'paint', dirt: 0.16 } );                                                  // shed by the spray that runs down it
	kit.surface( 'wheel', { from: 'paint', camo: null, dirt: 0.4, chip: 1.2 } );
	kit.surface( 'fender', { from: 'paint', camo: null, tex: TEX.RUBBER, tile: 0.4, bump: 0.45, chip: 0.3, dirt: 0.4, under: [ 40, 40, 38 ] } );   // painted rubber
	kit.surface( 'bare', { from: 'paint', color: [ 96, 98, 76 ], dirt: 0.55, chip: 2.2 } );                    // what lay behind a bolted plate
	kit.surface( 'cap', { from: 'rubber', color: [ 44, 38, 37 ], rough: 0.72, dirt: 0.35 } );
	kit.surface( 'number', { from: 'white', color: [ 188, 186, 172 ], rough: 0.9, dirt: 0.5, chip: 1.2 } );
	kit.surface( 'room', { from: 'paint', color: [ 92, 106, 84 ], dirt: 0.25, chip: 0.6, camo: null } );      // inside of the way out
	const slope = bowOf( def ); hull( def, kit ); bow( def, kit, slope ); stern( kit ); fenders( kit ); deck( def, kit, slope ); sides( kit ); turret( kit ); gun( def, kit ); gear( def, kit );

}

/** Upper bow plate of the definition: height at z, and its normal. */
function bowOf( def ) {

	const v = def.armor.find( p => p.id === 'glacis_2' ).verts, hi = v[ 0 ], lo = v[ 2 ], k = ( hi[ 1 ] - lo[ 1 ] ) / ( hi[ 2 ] - lo[ 2 ] ), l = Math.hypot( 1, k );
	return { y: z => lo[ 1 ] + ( z - lo[ 2 ] ) * k, n: [ 0, 1 / l, - k / l ], lo, hi, length: Math.hypot( hi[ 1 ] - lo[ 1 ], hi[ 2 ] - lo[ 2 ] ) };

}

// ---------------------------------------------------------------- hull

/** Skin of the hull from the plates of the definition, with the openings of the way out, of the exhaust and of the hatches. */
function hull( def, kit ) {

	const own = p => p.frame === 'hull' && ! /^(in_|strip_|rear_1|troop_hatch|hatch_|side_r)/.test( p.id ), list = def.armor.filter( own ).map( p => ( { v: p.verts, mat: /^(side_low|fender|belly)/.test( p.id ) ? 'low' : undefined } ) );
	const { a, b, floor, front } = WAY, end = rearZ( ROOF ), add = ( s, v, mat ) => list.push( { v: s > 0 ? v : v.map( ( [ x, y, z ] ) => [ - x, y, z ] ).reverse(), mat } ), lay = ( x0, x1, z0, z1 ) => [ [ x0, ROOF, z1 ], [ x1, ROOF, z1 ], [ x1, ROOF, z0 ], [ x0, ROOF, z0 ] ], back = ( x0, x1, y0, y1 ) => [ [ x0, y0, rearZ( y0 ) ], [ x1, y0, rearZ( y0 ) ], [ x1, y1, rearZ( y1 ) ], [ x0, y1, rearZ( y1 ) ] ];
	for ( const s of [ 1, - 1 ] ) {

		add( s, lay( 0, a, front, end ) ); add( s, lay( b, SIDE, front, end ) ); add( s, lay( 0, SIDE, 0.8, front ) );
		add( s, back( 0, a, floor, ROOF ) ); add( s, back( b, SIDE, floor, ROOF ) ); add( s, back( 0, SIDE, 1.09, floor ) );
		// the way out: floor over the engine, two walls, bulkhead
		add( s, [ [ a, floor, rearZ( floor ) ], [ b, floor, rearZ( floor ) ], [ b, floor, front ], [ a, floor, front ] ], 'room' ); add( s, [ [ a, floor, rearZ( floor ) ], [ a, floor, front ], [ a, ROOF, front ], [ a, ROOF, end ] ], 'room' );
		add( s, [ [ b, floor, front ], [ b, floor, rearZ( floor ) ], [ b, ROOF, end ], [ b, ROOF, front ] ], 'room' ); add( s, [ [ a, floor, front ], [ b, floor, front ], [ b, ROOF, front ], [ a, ROOF, front ] ], 'room' );

	}
	// right side round the exhaust slot, and the slot itself
	const { z0, z1, y0, y1 } = SLOT, S = SIDE, D = S - 0.16, top = def.armor.find( p => p.id === 'side_r' ).verts, edge = y => { const [ p, q ] = [ top[ 0 ], top[ 1 ] ]; return p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * ( y - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] ); }, wall = ( za, zb, ya, yb ) => ( { v: [ [ S, ya, zb( ya ) ], [ S, ya, za( ya ) ], [ S, yb, za( yb ) ], [ S, yb, zb( yb ) ] ] } ), at = z => () => z;
	list.push( wall( edge, at( z0 ), 1.09, y0 ), wall( edge, at( z0 ), y0, y1 ), wall( edge, at( z0 ), y1, ROOF ), wall( at( z0 ), at( z1 ), 1.09, y0 ), wall( at( z0 ), at( z1 ), y1, ROOF ), wall( at( z1 ), rearZ, 1.09, y0 ), wall( at( z1 ), rearZ, y0, y1 ), wall( at( z1 ), rearZ, y1, ROOF ) );
	const burnt = [ [ [ S, y0, z1 ], [ D, y0, z1 ], [ D, y0, z0 ], [ S, y0, z0 ] ].reverse(), [ [ S, y1, z0 ], [ D, y1, z0 ], [ D, y1, z1 ], [ S, y1, z1 ] ].reverse(), [ [ S, y0, z0 ], [ D, y0, z0 ], [ D, y1, z0 ], [ S, y1, z0 ] ].reverse(), [ [ D, y0, z1 ], [ S, y0, z1 ], [ S, y1, z1 ], [ D, y1, z1 ] ].reverse() ];
	kit.on( 'hull', () => {

		// the shade is baked with the doors shut: the way out gets a fixed one, or its walls stay black in full sun
		kit.with( { ao: 0.62 }, () => kit.polys( list.filter( q => q.mat === 'room' ), { bevel: 0.006, cell: 0.4, lod: 3 } ) );
		kit.with( { soot: p => p[ 0 ] < 1.5 ? 0 : 0.85 * Math.exp( - ( ( ( p[ 2 ] - 2.95 ) / 0.62 ) ** 2 ) - ( ( p[ 1 ] - 1.66 ) / 0.17 ) ** 2 ) }, () => kit.polys( list.filter( q => q.mat !== 'room' ), { bevel: 0.01, cell: 0.32, lod: 3 } ) );
		kit.armour( p => /^hatch_/.test( p.id ), { bevel: 0, from: 3, lod: 3 } );                               // far away the lids are too small to be drawn: plates close the openings
		kit.with( { soot: 0.9, heat: { exhaust: 0.85 } }, () => {

			kit.polys( burnt.map( v => ( { v } ) ), { bevel: 0, cell: 0, lod: 3 } ); kit.polys( [ { v: [ [ D, y0, z1 ], [ D, y0, z0 ], [ D, y1, z0 ], [ D, y1, z1 ] ] } ], { mat: 'soot', bevel: 0, cell: 0, lod: 3 } );
			for ( const t of [ 0.33, 0.67 ] ) { const z = z0 + ( z1 - z0 ) * t; kit.box( [ D, y0, z - 0.008 ], [ S - 0.02, y1, z + 0.008 ], { bevel: 0, cell: 0, open: [ 'left' ], lod: 1 } ); }
			for ( let i = 0; i < 4; i ++ ) { const y = y0 + 0.025 + i * 0.05; kit.polys( [ { v: [ [ S - 0.004, y - 0.012, z1 ], [ S - 0.004, y - 0.012, z0 ], [ S - 0.05, y + 0.016, z0 ], [ S - 0.05, y + 0.016, z1 ] ] }, { v: [ [ S - 0.004, y - 0.016, z0 ], [ S - 0.004, y - 0.016, z1 ], [ S - 0.05, y + 0.012, z1 ], [ S - 0.05, y + 0.012, z0 ] ] }, { v: [ [ S - 0.004, y - 0.016, z1 ], [ S - 0.004, y - 0.016, z0 ], [ S - 0.004, y - 0.011, z0 ], [ S - 0.004, y - 0.011, z1 ] ] } ], { bevel: 0, cell: 0, lod: 1 } ); }

		} );
		kit.with( { soot: 0.55, heat: { exhaust: 0.4 } }, () => { for ( const [ lo, hi ] of [ [ [ y0 - 0.022, z0 - 0.022 ], [ y0, z1 + 0.022 ] ], [ [ y1, z0 - 0.022 ], [ y1 + 0.022, z1 + 0.022 ] ], [ [ y0, z0 - 0.022 ], [ y1, z0 ] ], [ [ y0, z1 ], [ y1, z1 + 0.022 ] ] ] ) kit.box( [ S - 0.004, ...lo ], [ S + 0.014, ...hi ], { bevel: 0.004, cell: 0, open: [ 'left' ], lod: 1 } ); } );
		kit.cavity( [ - 1.1, 0.6, - 1.88 ], [ 1.1, 1.8, - 1.33 ], { open: [ 'top' ] } ); kit.cavity( [ - 0.95, 0.6, - 1.25 ], [ 0.95, 1.8, 0.62 ], { open: [ 'top' ] } );
		kit.with( { ao: 0.62 }, () => kit.both( () => {

			// ribs of the two walls, door to the squad in the bulkhead, treads on the engine cover, pipe along the wall
			for ( let i = 0; i < 4; i ++ ) { const z = front + 0.26 + i * 0.4; for ( const [ lo, hi ] of [ [ a - 0.002, a + 0.014 ], [ b - 0.014, b + 0.002 ] ] ) kit.box( [ lo, floor + 0.05, z - 0.022 ], [ hi, ROOF - 0.05, z + 0.022 ], { mat: 'room', bevel: 0, cell: 0, open: [ 'bottom', 'top', lo < a ? 'left' : 'right' ], lod: 0 } ); }
			kit.box( [ a + 0.05, floor + 0.02, front - 0.01 ], [ b - 0.05, ROOF - 0.03, front + 0.004 ], { mat: 'inside', bevel: 0, cell: 0, open: [ 'front' ], lod: 1 } );
			for ( let i = 0; i < 6; i ++ ) kit.box( [ a + 0.06, floor - 0.002, front + 0.2 + i * 0.26 ], [ b - 0.06, floor + 0.008, front + 0.26 + i * 0.26 ], { mat: 'room', bevel: 0.002, cell: 0, open: [ 'bottom' ], lod: 0 } );
			kit.tube( [ [ b - 0.03, 1.62, front + 0.1 ], [ b - 0.03, 1.62, 3.3 ] ], 0.022, { mat: 'steel', seg: 8, lod: 1 } ); kit.box( [ b - 0.06, 1.28, 2.2 ], [ b - 0.002, 1.5, 2.55 ], { mat: 'room', bevel: 0.01, cell: 0, lod: 1 } );

		} ) );
		kit.hot( 'engine', [ 0, 1.15, 2.7 ], 0.75, 0.95, 0.42, ( [ x, y ] ) => y > ROOF - 0.025 && Math.abs( x ) < b + 0.04 ? 0.45 : 1 );   // air of the way out lies between the engine and the flaps kit.hot( 'exhaust', [ SIDE + 0.05, 1.6, 2.85 ], 0.1, 0.42, 0.45 );

	} );

}

/** Bow: trim vane hanging in front of the nose, lamps in their guards, ball mounts of the two machine guns, rails, fittings below. */
function bow( def, kit, { y, n, lo, length } ) {

	const nose = def.armor.find( p => p.id === 'lower_front' ).verts, F = nose[ 0 ], B = nose[ 2 ], d = [ B[ 1 ] - F[ 1 ], B[ 2 ] - F[ 2 ] ], l = Math.hypot( ...d ), under = [ 0, - d[ 1 ] / l, d[ 0 ] / l ], low = q => F[ 2 ] + ( q - F[ 1 ] ) * d[ 1 ] / d[ 0 ];
	kit.on( 'hull', () => {

		kit.stand( [ 0, lo[ 1 ], lo[ 2 ] ], n, () => {

			// local -z = up the plate from its lower edge. Bolted covers over the gear of the vane, joint with the roof
			for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.2, - 0.004, - 0.66 ], [ s * 0.98, 0.012, - 0.16 ], { bevel: 0.004, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ 0.24, 0.59, 0.94 ] ) for ( const z of [ - 0.62, - 0.2 ] ) kit.bolt( [ s * x, 0.012, z ], UP, 0.013 ); }
			kit.handle( [ - 0.08, 0, - 0.4 ], [ 0.08, 0, - 0.4 ], [ 0, 0.05, 0 ], 0.01 ); kit.box( [ - 1.5, - 0.004, - length ], [ 1.5, 0.007, - length + 0.014 ], { bevel: 0, cell: 0, lod: 0 } );

		}, [ 0, 1, 1 ] );
		// trim vane: one plate as wide as the bow, hinged under a sharp lip, resting on struts a hand's breadth before the nose
		const V = ( x, q ) => [ x, 1.075 - 0.515 * q, - 3.604 + 0.43 * q ], out = [ 0, - 0.641, - 0.7675 ];
		const push = fn => kit.piece( 'vane', () => kit.with( { flex: p => clamp( ( 1.06 - p[ 1 ] ) / 0.5, 0, 1 ) * ( 0.4 + 0.6 * Math.abs( p[ 0 ] ) / 1.36 ) }, fn ) );
		push( () => kit.plate( [ V( - 1.36, 0 ), V( 1.36, 0 ), V( 1.36, 0.66 ), V( 1.2, 1 ), V( - 1.2, 1 ), V( - 1.36, 0.66 ) ], 0.02, { mat: 'vane', bevel: 0.006, cell: 0.2, lod: 3 } ) );
		kit.stump( 'vane', () => { for ( const x of [ - 1.05, 1.05 ] ) { kit.rod( [ x, 0.6, low( 0.6 ) + 0.01 ], [ x + 0.01, 0.603, low( 0.6 ) - 0.05 ], 0.023, { mat: 'steel', seg: 7, lod: 2 } ); } for ( const x of [ - 1.0, - 0.35, 0.35, 1.0 ] ) ragged( kit, [ x - 0.08, 1.07, - 3.604 ], [ x + 0.08, 1.07, - 3.604 ], [ 0, - 1, 0.6 ], [ 0, 0, - 1 ], { deep: 0.045, n: 4, seed: 5 + x * 3, mat: 'vane' } ); } );
		kit.plate( [ [ - 1.545, 1.098, - 3.42 ], [ 1.545, 1.098, - 3.42 ], [ 1.37, 1.092, - 3.612 ], [ - 1.37, 1.092, - 3.612 ] ], 0.022, { bevel: 0.006, cell: 0.4, lod: 3 } ); for ( const x of [ - 1.0, - 0.35, 0.35, 1.0 ] ) kit.hinge( [ x - 0.09, 1.082, - 3.618 ], [ x + 0.09, 1.082, - 3.618 ], 0.019, 3 );
		push( () => { for ( const x of [ - 0.9, 0, 0.9 ] ) kit.stand( V( x, 0.93 ), out, () => { kit.box( [ - 0.09, - 0.004, - 0.03 ], [ 0.09, 0.016, 0.03 ], { bevel: 0.005, cell: 0, lod: 1 } ); for ( const s of [ - 1, 1 ] ) kit.bolt( [ s * 0.055, 0.016, 0 ], UP, 0.013 ); }, UP );
		for ( const x of [ - 1.05, 1.05 ] ) { const a = V( x, 0.9 ); kit.rod( a, [ x, 0.6, low( 0.6 ) + 0.01 ], 0.024, { seg: 8, lod: 1 } ); } } );
		kit.both( s => {

			// headlamp, two bent bars over it, blackout lamp beside it
			const z = - 3.08, h = y( z ); kit.stump( 'lamp_' + R( s ), () => { wires( kit, [ 0.62, h - 0.01, z + 0.03 ], [ 0, 1, - 0.4 ], { n: 2, long: 0.18, seed: 2 } ); for ( const x of [ 0.5, 0.74 ] ) kit.rod( [ x, h - 0.08, z - 0.13 ], [ x + 0.02, h + 0.0, z - 0.14 ], 0.014, { seg: 5, lod: 1 } ); } );
			kit.piece( 'lamp_' + R( s ), () => kit.with( { flex: p => clamp( ( p[ 1 ] - h ) / 0.23, 0, 1 ) }, () => {

			kit.at( [ 0.62, h + 0.115, z - 0.02 ], () => { kit.lamp( 0.085, { depth: 0.13, mat: 'dark' } ); kit.rod( [ 0, - 0.13, 0.05 ], [ 0, - 0.05, 0.05 ], 0.022 ); } );
			for ( const x of [ 0.5, 0.74 ] ) kit.tube( [ [ x, h - 0.09, z - 0.13 ], [ x, h + 0.235, z - 0.13 ], [ x, h + 0.235, z + 0.12 ], [ x, h + 0.04, z + 0.15 ] ], 0.015, { round: 0.08, seg: 7, lod: 2 } ); kit.rod( [ 0.5, h + 0.22, z - 0.125 ], [ 0.74, h + 0.22, z - 0.125 ], 0.012, { seg: 6, lod: 1 } );

			} ) );
			// ball mount: cup welded into the plate, ball, sleeve, barrel up to the muzzle of the definition
			const m = def.weapons.find( w => w.id === 'pkt_bow' ).muzzles[ 1 ], c = [ m[ 0 ], m[ 1 ] - 0.012, m[ 2 ] + 0.33 ];
			kit.at( c, () => {

				kit.lathe( [ [ 0.1, 0.17 ], [ - 0.02, 0.165 ], [ - 0.045, 0.15 ], [ - 0.045, 0.125 ] ], { lod: 2, cell: 0 } ); kit.lathe( [ [ - 0.03, 0.128 ], [ - 0.08, 0.112 ], [ - 0.112, 0.078 ], [ - 0.12, 0.05 ] ], { crease: 60, lod: 2, cell: 0 } );
				kit.lathe( [ [ - 0.09, 0.056 ], [ - 0.17, 0.052 ], [ - 0.175, 0.044 ], [ - 0.175, 0 ] ], { lod: 2, cell: 0 } );

			} );
			kit.at( [ m[ 0 ], m[ 1 ], m[ 2 ] ], () => kit.with( { mat: 'dark', heat: { barrel: 0.3 } }, () => { kit.lathe( [ [ 0.2, 0.019 ], [ 0.07, 0.018 ], [ 0.065, 0.014 ], [ 0.05, 0.015 ], [ 0, 0.021 ], [ 0, 0.009 ], [ 0.04, 0 ] ], { seg: 12, lod: 2, cell: 0 } ); } ) );
			// rail from the shoulder down to the fender, mirror on a stalk, post of the vane's cylinder
			kit.tube( [ [ 1.36, y( - 2.0 ) - 0.02, - 2.0 ], [ 1.36, y( - 2.0 ) + 0.115, - 2.08 ], [ 1.36, y( - 2.75 ) + 0.16, - 2.75 ], [ 1.36, y( - 2.95 ) - 0.01, - 2.95 ] ], 0.016, { round: 0.07, seg: 8, lod: 2 } );
			kit.tube( [ [ 1.46, y( - 2.35 ), - 2.35 ], [ 1.47, y( - 2.35 ) + 0.19, - 2.4 ] ], 0.009, { seg: 6, lod: 1 } ); kit.at( [ 1.47, y( - 2.35 ) + 0.24, - 2.41 ], { yaw: - 0.25 }, () => { kit.box( [ - 0.075, - 0.055, - 0.012 ], [ 0.075, 0.055, 0.008 ], { mat: 'dark', bevel: 0.005, cell: 0, lod: 1 } ); kit.box( [ - 0.065, - 0.045, 0.008 ], [ 0.065, 0.045, 0.011 ], { mat: 'glass', bevel: 0, cell: 0, lod: 0 } ); } );
			kit.stand( [ 1.4, y( - 3.2 ), - 3.2 ], n, () => { kit.box( [ - 0.07, - 0.004, - 0.12 ], [ 0.07, 0.03, 0.12 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ 0, 0.06, - 0.1 ], [ 0, 0.05, 0.17 ], 0.034, { seg: 10, lod: 1 } ); kit.rod( [ 0, 0.05, 0.15 ], [ - 0.1, 0.04, 0.22 ], 0.016, { mat: 'steel', seg: 8 } ); }, [ 0, 1, 1 ] );
			kit.shackle( [ 0.86, 0.51, low( 0.51 ) ], under, 1, UP );
			kit.eye( [ 1.2, y( - 2.12 ), - 2.12 ], n, 0.042, 0.012, [ 1, 0, 0 ] );

		} );

	} );

}

/** Stern: two flat doors hinged on their outer edges, covers of the water jets, handles, lamps, deep mudguards of the drive wheels. */
function stern( kit ) {

	const { a, b, floor, front } = WAY, end = rearZ( ROOF ), N = [ 0, - 0.0714, 0.9974 ], leaf = { a: a - 0.02, b: b + 0.02, lo: floor - 0.02, hi: ROOF - 0.006 };
	for ( const s of [ 1, - 1 ] ) {

		const door = s > 0 ? 'door_r' : 'door_l', flap = s > 0 ? 'flap_r' : 'flap_l';
		kit.bone( door, { kind: 'door', at: [ s * 0.875, 1.5, 3.575 ], axis: [ 0, 1, 0 ], open: s * 1.85, from: 0.4, to: 1, wreck: 0.7 } ); kit.bone( flap, { kind: 'door', at: [ s * ( b + 0.035 ), ROOF + 0.02, 2.6 ], axis: [ 0, 0, 1 ], open: - s * 1.75, from: 0, to: 0.65, wreck: 0.9 } );
		for ( const id of [ door, flap ] ) kit.piece( id, { bones: [ id ] } );
		kit.on( 'hull', () => kit.mirrored( s, () => { kit.stump( door, () => { for ( const y of [ 1.3, 1.68 ] ) kit.rod( [ 0.875, y - 0.05, rearZ( y ) + 0.034 ], [ 0.868, y + 0.045, rearZ( y ) + 0.04 ], 0.016, { mat: 'steel', seg: 6, lod: 1 } ); } ); kit.stump( flap, () => { for ( const z of [ 1.95, 2.6, 3.25 ] ) { kit.rod( [ b + 0.035, ROOF + 0.02, z - 0.07 ], [ b + 0.035, ROOF + 0.026, z + 0.06 ], 0.014, { mat: 'steel', seg: 6, lod: 1 } ); ragged( kit, [ b + 0.022, ROOF + 0.012, z - 0.06 ], [ b + 0.022, ROOF + 0.012, z + 0.06 ], [ - 1, 0, 0 ], UP, { deep: 0.05, n: 3, seed: z * 9 } ); } } ); } ) );
		kit.on( door, () => {

			kit.mirrored( s, () => {

				// leaf with a round lower outer corner; it hangs in the plane of the stern
				const out = [ [ leaf.a, leaf.lo ], ...[ 0, 1, 2, 3 ].map( i => { const t = ( i / 3 - 1 ) * Math.PI / 2; return [ leaf.b - 0.11 + Math.cos( t ) * 0.11, leaf.lo + 0.11 + Math.sin( t ) * 0.11 ]; } ), [ leaf.b, leaf.hi ], [ leaf.a, leaf.hi ] ], put = d => out.map( ( [ x, y ] ) => [ x, y, rearZ( y ) + d ] );
				kit.loft( put( 0.024 ), put( - 0.03 ), { bevel: 0.007, cell: 0.24, lod: 3 } );
				// lever with its boss, hinge arms
				kit.stand( [ 0.24, 1.68, rearZ( 1.68 ) + 0.022 ], N, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.046 ], [ 0.03, 0.03 ], [ 0.055, 0.024 ], [ 0.06, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ); kit.tube( [ [ - 0.02, 0.048, 0 ], [ 0.12, 0.055, 0 ], [ 0.17, 0.05, 0.01 ] ], 0.012, { seg: 7, lod: 1 } ); for ( const x of [ - 0.03, 0.03 ] ) for ( const z of [ 0.09, 0.12 ] ) kit.bolt( [ x, 0, z ], UP, 0.008 ); }, UP );
				for ( const y of [ 1.3, 1.68 ] ) { const z = rearZ( y ) + 0.022; for ( const e of [ - 0.022, 0.022 ] ) kit.box( [ b - 0.1, y + e - 0.013, z - 0.004 ], [ 0.875, y + e + 0.013, z + 0.034 ], { bevel: 0.005, cell: 0, lod: 1 } ); kit.rod( [ 0.875, y - 0.045, z + 0.012 ], [ 0.875, y + 0.045, z + 0.012 ], 0.021, { seg: 10, lod: 1 } ); kit.bolt( [ b - 0.07, y - 0.022, z + 0.03 ], N, 0.01 ); kit.bolt( [ b - 0.07, y + 0.022, z + 0.03 ], N, 0.01 ); }
				kit.with( { mat: 'room', ao: 0.7 }, () => { kit.box( [ leaf.a + 0.06, 1.22, 3.46 ], [ leaf.b - 0.08, 1.74, 3.5 ], { bevel: 0.01, cell: 0, lod: 1 } ); kit.handle( [ 0.2, 1.4, 3.47 ], [ 0.2, 1.6, 3.47 ], [ 0, 0, - 0.06 ], 0.011 ); } );

			} );
			if ( s > 0 ) kit.stand( [ 0.4, 1.47, rearZ( 1.47 ) + 0.024 ], N, () => kit.number( 3, 0.2, { mat: 'number', lod: 2 } ), UP );
			else kit.stand( [ - 0.5, 1.56, rearZ( 1.56 ) + 0.024 ], N, () => { kit.lathe( [ [ - 0.004, 0.075 ], [ 0.01, 0.075 ], [ 0.016, 0.06 ], [ 0.016, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ); kit.hinge( [ - 0.03, 0.012, - 0.085 ], [ 0.03, 0.012, - 0.085 ], 0.011, 3 ); }, UP );

		} );
		kit.on( flap, () => kit.mirrored( s, () => {

			kit.box( [ a - 0.025, ROOF + 0.003, front - 0.03 ], [ b + 0.03, ROOF + 0.025, end + 0.012 ], { bevel: 0.006, lod: 3 } );
			for ( const z of [ 2.05, 2.6, 3.15 ] ) kit.box( [ a + 0.05, ROOF + 0.021, z - 0.03 ], [ b - 0.05, ROOF + 0.034, z + 0.03 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const z of [ 1.95, 2.6, 3.25 ] ) kit.hinge( [ b + 0.035, ROOF + 0.026, z - 0.07 ], [ b + 0.035, ROOF + 0.026, z + 0.07 ], 0.018, 3, { lod: 1 } );
			kit.handle( [ a + 0.05, ROOF + 0.024, 2.8 ], [ a + 0.05, ROOF + 0.024, 2.95 ], [ 0.01, 0.045, 0 ], 0.01 );
			kit.with( { mat: 'room', ao: 0.7 }, () => { kit.box( [ a + 0.03, ROOF - 0.02, front + 0.03 ], [ b - 0.03, ROOF + 0.004, end - 0.1 ], { bevel: 0.006, lod: 1 } ); for ( const z of [ 2.1, 2.9 ] ) kit.box( [ a + 0.1, ROOF - 0.045, z ], [ b - 0.1, ROOF - 0.018, z + 0.05 ], { bevel: 0.005, cell: 0, lod: 1 } ); } );

		} ) );

	}
	kit.on( 'hull', () => {

		// post between the doors with its latch
		kit.box( [ - 0.055, 1.24, rearZ( 1.5 ) - 0.02 ], [ 0.055, 1.79, rearZ( 1.5 ) + 0.03 ], { bevel: 0.008, lod: 2 } ); kit.tube( [ [ - 0.022, 1.44, 3.585 ], [ - 0.022, 1.68, 3.6 ], [ 0.022, 1.68, 3.6 ], [ 0.022, 1.44, 3.585 ] ], 0.011, { round: 0.02, seg: 7, lod: 1 } ); kit.stand( [ 0, 1.42, 3.575 ], N, () => kit.lathe( [ [ - 0.004, 0.034 ], [ 0.02, 0.034 ], [ 0.028, 0 ] ], { axis: 'y', cell: 0 } ), UP );
		kit.box( [ - 1.14, 1.04, rearZ( 1.05 ) - 0.01 ], [ 1.14, 1.075, rearZ( 1.05 ) + 0.02 ], { bevel: 0.006, lod: 1 } );
		kit.both( s => {

			for ( const y of [ 1.3, 1.68 ] ) kit.box( [ 0.875, y - 0.045, rearZ( y ) - 0.004 ], [ 0.985, y + 0.045, rearZ( y ) + 0.045 ], { bevel: 0.008, cell: 0, lod: 1 } );
			// lamp in its guard, plate with two towing bosses at the corner
			kit.at( [ 1.41, 1.72, rearZ( 1.72 ) ], () => { kit.box( [ - 0.055, - 0.05, - 0.01 ], [ 0.055, 0.05, 0.03 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.at( [ 0, 0, 0.045 ], { yaw: Math.PI }, () => kit.lamp( 0.036, { depth: 0.03, colour: 'red', mat: 'dark' } ) ); kit.tube( [ [ - 0.12, - 0.06, 0 ], [ - 0.12, - 0.06, 0.07 ], [ - 0.12, 0.06, 0.07 ], [ - 0.12, 0.06, 0 ] ], 0.013, { round: 0.03, seg: 7, lod: 1 } ); } );
			kit.stand( [ 1.44, 1.49, rearZ( 1.49 ) ], N, () => { kit.prism( 'y', [ [ - 0.075, - 0.11 ], [ - 0.035, - 0.16 ], [ 0.075, - 0.16 ], [ 0.075, 0.16 ], [ - 0.035, 0.16 ], [ - 0.075, 0.11 ] ], - 0.004, 0.018, { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const z of [ - 0.075, 0.075 ] ) kit.at( [ 0, 0, z ], () => kit.lathe( [ [ 0.014, 0.05 ], [ 0.05, 0.046 ], [ 0.056, 0.03 ], [ 0.03, 0.026 ], [ 0.03, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ) ); }, UP );
			// cover of the water jet on its hinge
			kit.stand( [ 0.93, 0.74, rearZ( 0.74 ) ], [ 0, - 0.6585, 0.7526 ], () => { kit.lathe( [ [ - 0.02, 0.16 ], [ 0.03, 0.16 ], [ 0.045, 0.145 ], [ 0.05, 0 ] ], { axis: 'y', cell: 0, lod: 2 } ); kit.box( [ - 0.03, 0.04, - 0.2 ], [ 0.03, 0.075, 0.03 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ - 0.06, 0.06, - 0.19 ], [ 0.06, 0.06, - 0.19 ], 0.022, { seg: 9, lod: 1 } ); kit.boltRing( [ 0, 0.044, 0 ], UP, 0.125, 8, 0.01 ); }, UP );
			// louvres of the water jet, slanting down
			for ( let i = 0; i < 4; i ++ ) kit.stand( [ 0.86, 0.93 + i * 0.045, rearZ( 0.93 + i * 0.045 ) ], N, () => { kit.prism( 'x', [ [ - 0.014, - 0.003 ], [ 0.016, - 0.003 ], [ 0.016, 0.018 ] ], - 0.2, 0.2, { bevel: 0.002, cell: 0, lod: 1 } ); }, UP );
			// towing bar low on the stern, small eyes beside it
			kit.stand( [ 0.42, 0.63, rearZ( 0.63 ) ], [ 0, - 0.6585, 0.7526 ], () => { for ( const x of [ - 0.2, 0.2 ] ) kit.box( [ x - 0.03, - 0.004, - 0.035 ], [ x + 0.03, 0.09, 0.035 ], { bevel: 0.01, cell: 0, lod: 1 } ); kit.rod( [ - 0.2, 0.066, 0 ], [ 0.2, 0.066, 0 ], 0.022, { seg: 9, lod: 1 } ); }, UP );
			// mudguard over the drive wheel: hinged sheet with a stiffened hem
			kit.stump( 'guard_' + R( s ), () => ragged( kit, [ 1.14, 1.292, 3.52 ], [ 1.58, 1.292, 3.52 ], [ 0, - 0.3, 1 ], UP, { deep: 0.07, n: 8, seed: 6, mat: 'paint', lod: 2 } ) );
			kit.piece( 'guard_' + R( s ), () => kit.with( { flex: p => clamp( ( 1.28 - p[ 1 ] ) / 0.42, 0, 1 ) }, () => {

			kit.prism( 'x', [ [ 3.49, 0.86 ], [ 3.628, 0.86 ], [ 3.628, 1.18 ], [ 3.595, 1.262 ], [ 3.49, 1.3 ] ], 1.135, 1.6, { bevel: 0.01, cell: 0.2, lod: 3 } ); kit.box( [ 1.13, 0.858, 3.615 ], [ 1.605, 0.885, 3.638 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( const x of [ 1.2, 1.36, 1.53 ] ) kit.bolt( [ x, 1.221, 3.612 ], [ 0, 0.37, 0.93 ], 0.012 ); for ( const x of [ 1.24, 1.47 ] ) kit.hinge( [ x - 0.05, 1.302, 3.545 ], [ x + 0.05, 1.302, 3.545 ], 0.016, 3 );

			} ) );

		} );

	} );

}

/** Rubber fenders in the colour of the hull: smooth, with a fold along the upper edge and a hem that sags a little between its clamps; curved down in front of the idlers. */
function fenders( kit ) {

	const n = 13, z0 = - 2.86, z1 = 3.44, wave = u => 0.5 - 0.5 * Math.cos( u * n * TAU ), prof = [ [ 1.546, 1.3 ], [ 1.592, 1.284 ], [ 1.625, 1.235 ], [ 1.632, 1.16 ], [ 1.625, 1.06 ], [ 1.612, 0.97 ], [ 1.6, 0.9 ] ], at = v => { const q = v * ( prof.length - 1 ), i = Math.min( prof.length - 2, Math.floor( q ) ), t = q - i; return [ 0, 1 ].map( k => prof[ i ][ k ] + ( prof[ i + 1 ][ k ] - prof[ i ][ k ] ) * t ); };
	// three pieces a side between clamps: [ first clamp, last clamp ]. Held along the fold at the top, the hem gives way, most of all at its ends
	const PARTS = [ [ 0, 3 ], [ 3, 8 ], [ 8, n ] ], zAt = i => z0 + ( z1 - z0 ) * i / n, give = ( [ a, b ] ) => p => clamp( ( 1.29 - p[ 1 ] ) / 0.38, 0, 1 ) * ( 0.6 + 0.4 * Math.min( 1, Math.abs( ( p[ 2 ] - ( zAt( a ) + zAt( b ) ) / 2 ) / ( zAt( b ) - zAt( a ) ) * 2 ) ) );
	kit.on( 'hull', () => kit.both( s => PARTS.forEach( ( part, at_ ) => { const [ from, to ] = part, name = \`strip_\${ R( s ) }\${ at_ + 1 }\`; kit.stump( name, () => ragged( kit, [ 1.556, 1.296, zAt( from ) + 0.03 ], [ 1.556, 1.296, zAt( to ) - 0.03 ], [ 1, - 0.7, 0 ], [ 0, - 1, 0 ], { deep: 0.07, n: 6 * ( to - from ), seed: 3 + at_ * 5, mat: 'dark', lod: 1 } ) ); kit.piece( name, () => kit.with( { flex: give( part ) }, () => {

		kit.with( { mat: 'fender' }, () => {

			// between the clamps the rubber swells a little and hangs lower
			kit.skin( ( q, v ) => { const u = ( from + ( to - from ) * q ) / n, [ x, y ] = at( v ), w = wave( u ); return [ x + 0.004 * w * Math.sin( v * Math.PI ), y - 0.014 * w * v * v * v, z0 + ( z1 - z0 ) * u ]; }, [ ( to - from ) * 4, 6 ], 1, { double: true, lod: 1 } );
			kit.skin( ( q, v ) => { const [ x, y ] = at( v ); return [ x, y, zAt( from + ( to - from ) * q ) ]; }, [ 2, 12 ], 1, { double: true, from: 2, lod: 3 } );
			// front end: leaves the hull side, bends down before the idler and ends in a flap
			if ( from ) return;
			kit.skin( ( u, v ) => { const [ x, y ] = at( v ), t = u * 1.2; return [ x + 0.012 * u * v, y - 0.4 * ( 1 - Math.cos( t ) ) * ( 1 - 0.45 * v ), z0 - 0.42 * Math.sin( t ) + 0.06 * v * u ]; }, [ 7, 6 ], 0.8, { double: true, lod: 3 } );
			kit.skin( ( u, v ) => [ 1.14 + ( 0.408 + 0.078 * Math.min( 1, Math.max( 0, ( u - 0.08 ) * 4.6 ) ) ) * v, 1.09 - 0.335 * u, - 3.262 + 0.068 * u - 0.035 * Math.sin( u * Math.PI ) * ( 1 - v ) ], [ 7, 3 ], 0.6, { double: true, lod: 3 } );   // closes the front between fender and hull

		} );
		for ( let i = from + 1; i <= to; i ++ ) { const z = z0 + ( z1 - z0 ) * i / n; if ( i < n ) { kit.tube( [ 0.04, 0.2, 0.36, 0.5 ].map( v => { const [ x, y ] = at( v ); return [ x + 0.003, y + ( v < 0.3 ? 0.003 : 0 ), z ]; } ), 0.013, { flat: true, seg: 4, mat: 'fender', lod: 1 } ); const [ x, y ] = at( 0.44 ); kit.bolt( [ x + 0.007, y, z ], [ 1, 0.05, 0 ], 0.011 ); } }

	} ) ); } ) ) );
	kit.on( 'hull', () => kit.both( () => {

		kit.box( [ SIDE - 0.004, 1.29, - 2.9 ], [ SIDE + 0.012, 1.325, 3.44 ], { bevel: 0.004, cell: 0.4, open: [ 'left' ], lod: 1 } ); kit.boltRow( [ SIDE + 0.012, 1.308, - 2.7 ], [ SIDE + 0.012, 1.308, 3.3 ], 25, [ 1, 0, 0 ], 0.011 );

	} ) );

}

/** Roof: three hatches of the bow crew, plates and grilles behind the turret, stowage that stays below 1.93 m, the underside of the level guns. */
function deck( def, kit, { y, n } ) {

	for ( const [ id, x, side ] of [ [ 'hatch_driver', 0, 1 ], [ 'hatch_bow_l', - 0.78, - 1 ], [ 'hatch_bow_r', 0.78, 1 ] ] ) kit.bone( id, { kind: 'hatch', axis: [ 0, 1, 0 ], open: - side * 1.9, at: [ x + side * 0.28, ROOF + 0.02, - 1.5 ] } ); for ( const id of [ 'hatch_driver', 'hatch_bow_l', 'hatch_bow_r' ] ) kit.piece( id, { bones: [ id ] } );
	kit.on( 'hull', () => {

		for ( const [ id, x ] of [ [ 'hatch_driver', 0 ], [ 'hatch_bow_l', - 0.78 ], [ 'hatch_bow_r', 0.78 ] ] ) {

			kit.at( [ x, ROOF, - 1.6 ], () => kit.hatch( 0.236, { h: 0.024, dome: 0.006, collar: 0.034, hinges: 0, bone: id } ) );
			for ( const [ dx, dz, yaw, w ] of x ? [ [ 0, - 0.33, 0, 0.2 ], [ Math.sign( x ) * 0.25, - 0.27, - Math.sign( x ) * 0.55, 0.16 ] ] : [ [ 0, - 0.35, 0, 0.24 ], [ - 0.25, - 0.29, 0.5, 0.17 ], [ 0.25, - 0.29, - 0.5, 0.17 ] ] ) kit.periscope( [ x + dx, Math.min( ROOF, y( - 1.6 + dz + 0.05 ) ) - 0.006, - 1.6 + dz ], yaw, { w, h: 0.09, d: 0.12 } );

		}
		for ( const x of [ - 0.39, 0.39 ] ) kit.at( [ x, ROOF, - 1.72 ], () => { kit.lathe( [ [ - 0.004, 0.055 ], [ 0.016, 0.055 ], [ 0.024, 0.045 ], [ 0.024, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ); } );
		// behind the turret: two small lids with their blocks, a cover between them
		for ( const s of [ - 1, 1 ] ) { kit.at( [ s * 0.55, ROOF, 1.24 ], () => { kit.prism( 'y', rounded( { a: - 0.29, b: 0.29, lo: - 0.24, hi: 0.24, r: 0.07 }, 0, [] ), - 0.004, 0.022, { bevel: 0.006, open: [ 'bottom' ], lod: 2 } ); kit.handle( [ - 0.08, 0.02, 0.1 ], [ 0.08, 0.02, 0.1 ], [ 0, 0.045, 0 ], 0.009 ); for ( const x of [ - 0.15, 0.15 ] ) kit.hinge( [ x - 0.05, 0.02, - 0.25 ], [ x + 0.05, 0.02, - 0.25 ], 0.016, 3 ); } ); kit.periscope( [ s * 1.02, ROOF - 0.004, 1.3 ], - s * 1.57, { w: 0.18, h: 0.08, d: 0.12 } ); }
		kit.at( [ 0, ROOF, 1.24 ], () => kit.cover( 0.36, 0.42, { bolts: 0.12 } ) );
		// radiator inlets beside the flaps
		for ( const s of [ - 1, 1 ] ) kit.at( [ s * 1.2, ROOF, s > 0 ? 2.72 : 2.95 ], { yaw: Math.PI / 2 }, () => { const w = s > 0 ? 1.2 : 0.75; kit.grille( w, 0.42, 6, { h: 0.032, tilt: s * 0.65, rim: 0.03, posts: s > 0 ? 3 : 2 } ); } );
		kit.at( [ 1.2, ROOF, 1.86 ], () => { kit.lathe( [ [ - 0.004, 0.09 ], [ 0.02, 0.09 ], [ 0.032, 0.07 ], [ 0.032, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ); kit.handle( [ - 0.04, 0.03, 0 ], [ 0.04, 0.03, 0 ], [ 0, 0.03, 0 ], 0.008 ); } );
		for ( const s of [ - 1, 1 ] ) for ( const z of [ - 0.9, 0.95, 3.4 ] ) kit.eye( [ s * 1.46, ROOF, z ], UP, 0.042, 0.012 );
		kit.cable( [ [ 1.42, ROOF + 0.02, - 1.2 ], [ 1.44, ROOF + 0.02, 0.0 ], [ 1.43, ROOF + 0.02, 1.0 ], [ 1.2, ROOF + 0.02, 1.62 ] ], 0.015 );
		kit.maybe( 0.5, () => kit.at( [ 0.05, ROOF + 0.004, 0.95 ], () => kit.tarpRoll( 1.7, 0.042, { mat: 'tarp', seed: 5, cords: 4 } ) ) );
		kit.maybe( 0.45, () => kit.at( [ 1.2, ROOF, 1.45 ], { yaw: 1.5 }, () => kit.bag( 0.55, 0.085, 0.36, { mat: 'canvas', seed: 9 } ) ) );

	} );

}

/** Upper sides: ports, covers, number, rings, weld along the roof, air mast on the left. */
function sides( kit ) {

	kit.on( 'hull', () => {

		for ( const s of [ 1, - 1 ] ) kit.stand( [ s * SIDE, 1.55, - 0.32 ], [ s, 0, 0 ], () => kit.number( 3, 0.3, { mat: 'number', lod: 2 } ), UP );
		// air mast: long tube along the left edge of the roof, its top 3 cm below the clamp of the guns when they point over it
		kit.stump( 'mast', () => kit.at( [ - SIDE - 0.09, ROOF - 0.05, 1.2 ], () => { for ( const z of [ - 0.8, 0.0, 0.8 ] ) kit.prism( 'z', [ [ 0.05, - 0.14 ], [ 0.094, - 0.19 ], [ 0.094, 0.0 ], [ 0.06, - 0.03 ], [ 0.075, - 0.08 ] ], z - 0.03, z + 0.03, { mat: 'dark', bevel: 0, cell: 0, lod: 2 } ); wires( kit, [ 0.09, - 0.06, 1.05 ], [ - 1, - 0.2, 0 ], { n: 2, long: 0.16, seed: 3 } ); } ) );
		kit.piece( 'mast', () => kit.at( [ - SIDE - 0.09, ROOF - 0.05, 1.2 ], () => {

			kit.lathe( [ [ - 1.18, 0 ], [ - 1.18, 0.1 ], [ - 1.165, 0.113 ], [ - 1.1, 0.113 ], [ - 1.095, 0.107 ], [ 1.09, 0.107 ], [ 1.1, 0.116 ], [ 1.15, 0.116 ], [ 1.18, 0.108 ], [ 1.18, 0.09 ], [ 1.15, 0.086 ], [ 1.15, 0 ] ], { lod: 3, crease: 40, cell: 0.7 } );
			for ( const z of [ - 0.8, 0.0, 0.8 ] ) { kit.lathe( [ [ z - 0.024, 0.106 ], [ z - 0.022, 0.114 ], [ z + 0.022, 0.114 ], [ z + 0.024, 0.106 ] ], { lod: 1, cell: 0 } ); kit.prism( 'z', [ [ 0.02, - 0.11 ], [ 0.094, - 0.19 ], [ 0.094, 0.0 ], [ 0.08, 0.02 ] ], z - 0.03, z + 0.03, { bevel: 0.006, cell: 0, lod: 2 } ); }

		} ) );
		kit.both( s => {

			const X = [ 1, 0, 0 ], on = ( y, z, fn ) => kit.stand( [ SIDE, y, z ], X, fn, UP ), plate = ( w, h ) => rounded( { a: - w / 2, b: w / 2, lo: - h / 2, hi: h / 2, r: 0.025 }, 0, [], 2 );
			for ( const z of [ 0.62, 1.42 ] ) on( 1.55, z, () => { kit.prism( 'y', plate( 0.2, 0.17 ), - 0.004, 0.014, { bevel: 0.004, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.lathe( [ [ 0.012, 0.05 ], [ 0.028, 0.044 ], [ 0.032, 0 ] ], { axis: 'y', cell: 0 } ); kit.hinge( [ - 0.06, 0.012, - 0.095 ], [ 0.06, 0.012, - 0.095 ], 0.011, 3 ); } );
			for ( const z of s > 0 ? [ - 1.45, 1.95 ] : [ - 1.45 ] ) on( 1.72, z, () => { kit.box( [ - 0.05, - 0.004, - 0.06 ], [ 0.05, 0.014, 0.06 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.tube( [ [ - 0.03, 0.01, - 0.02 ], [ - 0.03, 0.06, 0.0 ], [ 0.03, 0.06, 0.0 ], [ 0.03, 0.01, - 0.02 ] ], 0.011, { round: 0.02, seg: 7, lod: 1 } ); } );
			if ( s < 0 ) on( 1.55, 2.75, () => kit.cover( 0.9, 0.24, { bolts: 0.15 } ) );
			kit.box( [ SIDE - 0.002, ROOF - 0.02, - 1.88 ], [ SIDE + 0.006, ROOF - 0.006, 3.5 ], { bevel: 0, cell: 0, open: [ 'left' ], lod: 0 } );

		} );

	} );

}

// ---------------------------------------------------------------- turret

function turret( kit ) {

	const own = p => ! /^(port_|hatch_|cupola|sight_box)/.test( p.id ), h = 0.44;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.9, at: [ - 0.42, h + 0.03, 0.5 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.9, at: [ 0.42, 0.67, 0.48 ] } );
	for ( const id of [ 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	kit.on( 'turret', () => {

		kit.armour( own, { bevel: 0.014, smooth: 38, cell: 0.2, lod: 3 } ); kit.armour( p => /^hatch_/.test( p.id ), { bevel: 0, from: 3, lod: 3 } );
		kit.cavity( [ - 0.62, - 1.1, - 0.35 ], [ 0.68, 0.42, 0.62 ], { open: [ 'top', 'bottom' ] } );
		// spaced plates bolted on the front, one either side of the mount
		for ( const s of [ 1, - 1 ] ) kit.onPlate( s > 0 ? 'front_r' : 'front_l', ( w, l ) => { const q = ( x, z ) => [ s * x, z ], holes = [ [ - 0.34, - 0.17 ], [ 0.12, - 0.17 ], [ - 0.36, 0.17 ], [ 0.3, 0.17 ] ]; kit.stump( 'extra_' + R( s ), () => { kit.prism( 'y', [ q( - 0.37, - l / 2 + 0.05 ), q( 0.15, - l / 2 + 0.05 ), q( 0.35, l / 2 - 0.06 ), q( - 0.39, l / 2 - 0.06 ) ], - 0.004, 0.003, { mat: 'bare', bevel: 0, open: [ 'bottom' ], cell: 0, lod: 2 } ); feet( kit, holes.map( ( [ x, z ] ) => [ s * x, 0.003, z ] ), UP, { w: 0.045, h: 0.012 } ); } );
			kit.piece( 'extra_' + R( s ), () => { const gives = { flex: p => clamp( Math.abs( Math.abs( p[ 0 ] ) - 0.7 ) / 0.36, 0, 1 ) }; kit.with( gives, () => kit.prism( 'y', [ q( - 0.38, - l / 2 + 0.04 ), q( 0.16, - l / 2 + 0.04 ), q( 0.36, l / 2 - 0.05 ), q( - 0.4, l / 2 - 0.05 ) ], - 0.004, 0.02, { bevel: 0.006, cell: 0.16, lod: 2 } ) ); for ( const [ x, z ] of [ [ - 0.34, - 0.17 ], [ 0.12, - 0.17 ], [ - 0.36, 0.17 ], [ 0.0, 0.18 ], [ 0.3, 0.17 ] ] ) kit.bolt( [ s * x, 0.02, z ], UP, 0.017, { lod: 1 } ); } ); } );
		for ( const s of [ - 1, 1 ] ) { kit.eye( [ s * 0.86, 0.36, - 0.12 ], [ s * 0.8, 0.6, 0 ], 0.038, 0.013 ); kit.eye( [ s * 0.46, 0.37, 0.78 ], [ s * 0.4, 0.6, 0.6 ], 0.038, 0.013 ); }
		// three smoke tubes either side of the guns
		kit.both( s => { kit.stump( 'smoke_' + R( s ), () => { feet( kit, [ [ 0.64, 0.15, - 0.9 ], [ 0.78, 0.15, - 0.78 ], [ 0.9, 0.15, - 0.62 ] ], [ 0.45, 0.6, - 0.66 ], { w: 0.05, h: 0.03 } ); wires( kit, [ 0.76, 0.16, - 0.8 ], [ 0.4, 0.7, - 0.6 ], { n: 3, long: 0.16, spread: 0.12, seed: 4 } ); } ); kit.piece( 'smoke_' + R( s ), () => { tubes( kit, [ [ 0.655, 0.155, - 0.77, - 0.3, 0.86 ], [ 0.785, 0.155, - 0.665, - 0.42, 0.86 ], [ 0.915, 0.155, - 0.56, - 0.54, 0.86 ] ], 0.048, 0.28 ); kit.tube( [ [ 0.58, 0.12, - 0.8 ], [ 0.95, 0.12, - 0.5 ] ], 0.022, { seg: 6, lod: 1 } ); } ); } );
		// searchlight right of the mount, on a bracket
		kit.stump( 'light_gun', () => { kit.box( [ 0.42, 0.18, - 0.69 ], [ 0.49, 0.245, - 0.62 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); wires( kit, [ 0.455, 0.24, - 0.65 ], [ 0.2, 0.5, - 1 ], { n: 2, long: 0.22, seed: 4 } ); } );
		kit.piece( 'light_gun', () => { kit.at( [ 0.455, 0.425, - 0.7 ], () => { drum( kit, 0.12 ); kit.box( [ - 0.045, - 0.22, 0.0 ], [ 0.045, - 0.1, 0.09 ], { bevel: 0.01, cell: 0, lod: 1 } ); } );
			kit.variant( 2, i => { if ( i === 0 ) kit.at( [ 0.455, 0.295, - 0.7 ], () => kit.bag( 0.28, 0.27, 0.27, { mat: 'canvas', seed: 3, straps: 0, square: 0.7, creases: 0.12 } ) ); }, [ 0.45, 0.55 ], 'hoods' ); } );             // cloth hood over the lamp, the other one in cupola()
		kit.at( [ - 0.42, h, 0.24 ], () => kit.hatch( 0.236, { h: 0.034, dome: 0.016, collar: 0.034, hinges: 2, bone: 'hatch_gunner' } ) ); kit.periscope( [ - 0.72, h - 0.004, 0.02 ], 0.75, { w: 0.16, h: 0.08, d: 0.11 } ); kit.periscope( [ - 0.78, h - 0.03, 0.3 ], 1.57, { w: 0.15, h: 0.08, d: 0.1 } );
		kit.piece( 'sight', () => kit.with( { flex: p => clamp( ( p[ 1 ] - 0.4 ) / 0.42, 0, 1 ) }, () => sight( kit ) ) ); cupola( kit );
		// hole in the roof with a torn rim, plugs of the sight
		kit.stump( 'sight', () => { const u = 0.446; kit.patch( [ [ - 0.67, u, - 0.17 ], [ - 0.39, u, - 0.17 ], [ - 0.39, u, - 0.49 ], [ - 0.67, u, - 0.49 ] ], UP, { mat: 'inside', lod: 2 } ); ragged( kit, [ - 0.68, u, - 0.15 ], [ - 0.68, u, - 0.5 ], [ - 0.5, 0.3, 0 ], UP, { deep: 0.05, n: 6, seed: 3 } ); ragged( kit, [ - 0.38, u, - 0.5 ], [ - 0.38, u, - 0.15 ], [ 0.5, 0.3, 0 ], UP, { deep: 0.05, n: 6, seed: 6 } ); wires( kit, [ - 0.53, u, - 0.33 ], [ 0.3, 1, - 0.4 ], { n: 4, long: 0.28, spread: 0.05, seed: 8 } ); } );
		for ( const s of [ - 1, 1 ] ) kit.onPlate( s > 0 ? 'side_t_r' : 'side_t_l', ( w, l ) => {

			kit.tube( [ [ - w * 0.34, 0, - 0.12 ], [ - w * 0.34, 0.055, - 0.12 ], [ w * 0.34, 0.055, - 0.12 ], [ w * 0.34, 0, - 0.12 ] ], 0.0125, { round: 0.03, seg: 6, lod: 1 } ); kit.rod( [ 0, 0, - 0.12 ], [ 0, 0.055, - 0.12 ], 0.01, { seg: 6, lod: 0 } );
			for ( const x of [ - 0.28, - 0.09, 0.1, 0.29 ] ) kit.tube( [ [ x - 0.02, 0, 0.13 ], [ x - 0.02, 0.026, 0.13 ], [ x + 0.02, 0.026, 0.13 ], [ x + 0.02, 0, 0.13 ] ], 0.007, { seg: 5, lod: 0 } );   // hooks for the cover

		} );
		kit.cable( [ [ 0.47, 0.35, - 0.62 ], [ 0.5, 0.44, - 0.58 ], [ 0.52, 0.462, - 0.4 ], [ 0.5, 0.462, - 0.1 ] ], 0.008, { mat: 'black', eyes: false } );
		// cloth and boxes behind the hatches
		kit.box( [ - 0.24, h - 0.004, 0.5 ], [ 0.1, h + 0.05, 0.74 ], { bevel: 0.01, lod: 2 } ); kit.maybe( 0.65, () => kit.stand( [ 0, 0.12, 1.02 ], [ 0, 0.45, 0.9 ], () => kit.tarpRoll( 1.15, 0.12, { mat: 'tarp', seed: 2, cords: 4 } ), UP ) );
		kit.maybe( 0.6, () => { for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.93, 0.13, 0.66 ], { yaw: - s * 0.95 }, () => kit.bag( 0.62, 0.22, 0.2, { mat: 'tarp', seed: 6 + s, straps: 3 } ) ); } );

	} );
	whip( kit, 'whip_l', [ - 0.6, 0.4, 0.62 ], 2.5 ); whip( kit, 'whip_r', [ 0.66, 0.4, 0.58 ], 2.5 );

}

/** Gunner's sight: tall armoured housing, two windows behind a flap that stands open. */
function sight( kit ) {

	const x0 = - 0.7, x1 = - 0.36, y0 = 0.36, y1 = 0.82, z0 = - 0.52, z1 = - 0.14;
	kit.box( [ x0, y0, z0 ], [ x1, y1, z1 ], { bevel: 0.016, cell: 0, open: [ 'bottom' ], lod: 3 } ); kit.box( [ x0 - 0.012, y1 - 0.02, z0 - 0.05 ], [ x1 + 0.012, y1 + 0.008, z1 + 0.012 ], { bevel: 0.006, cell: 0, lod: 1 } );
	kit.stand( [ - 0.53, 0.7, z0 ], [ 0, 0, - 1 ], () => kit.window( 0.23, 0.13, { rim: 0.022, deep: 0.02 } ), UP ); kit.stand( [ - 0.61, 0.53, z0 ], [ 0, 0, - 1 ], () => kit.window( 0.1, 0.08, { rim: 0.016, deep: 0.014 } ), UP );
	kit.stand( [ - 0.44, 0.53, z0 ], [ 0, 0, - 1 ], () => { kit.lathe( [ [ - 0.004, 0.045 ], [ 0.014, 0.045 ], [ 0.014, 0.036 ], [ 0.006, 0.034 ] ], { axis: 'y', cell: 0 } ); kit.lathe( [ [ 0.006, 0.036 ], [ 0.007, 0 ] ], { axis: 'y', mat: 'glass', face: 1, cell: 0 } ); }, UP );
	kit.box( [ x0 - 0.02, 0.6, z0 - 0.16 ], [ x0 - 0.004, 0.79, z0 + 0.01 ], { bevel: 0.004, cell: 0, lod: 1 } ); kit.boltRow( [ x1, 0.46, z1 - 0.05 ], [ x1, 0.76, z1 - 0.05 ], 3, [ 1, 0, 0 ], 0.012 ); kit.boltRow( [ x0, 0.46, z1 - 0.05 ], [ x0, 0.76, z1 - 0.05 ], 3, [ - 1, 0, 0 ], 0.012 );

}

/** Commander: ring with blocks all round, sight in front, searchlight right of it. */
function cupola( kit ) {

	kit.at( [ 0.42, 0.44, 0.24 ], () => {

		kit.lathe( [ [ - 0.01, 0.288 ], [ 0.05, 0.288 ], [ 0.07, 0.276 ], [ 0.185, 0.272 ], [ 0.2, 0.258 ], [ 0.2, 0.21 ], [ 0.17, 0.206 ] ], { axis: 'y', lod: 2 } ); kit.prism( 'y', hexagon( 0.28 ), - 0.01, 0.21, { from: 3, lod: 3 } ); kit.at( [ 0, 0.19, 0 ], () => kit.hatch( 0.2, { h: 0.032, dome: 0.02, collar: 0.018, hinges: 2, bone: 'hatch_commander' } ) );
		for ( const yaw of [ 0.9, - 0.9, 1.9, - 1.9 ] ) kit.at( [ - Math.sin( yaw ) * 0.262, 0.1, - Math.cos( yaw ) * 0.262 ], { yaw }, () => kit.periscope( [ 0, 0, 0 ], 0, { w: 0.15, h: 0.09, d: 0.09 } ) );
		kit.prism( 'x', [ [ - 0.16, 0.14 ], [ - 0.27, 0.15 ], [ - 0.33, 0.2 ], [ - 0.34, 0.33 ], [ - 0.24, 0.35 ], [ - 0.15, 0.27 ] ], - 0.09, 0.09, { bevel: 0.01, cell: 0, lod: 3 } ); kit.stand( [ 0, 0.267, - 0.336 ], [ 0, 0, - 1 ], () => kit.window( 0.13, 0.075, { rim: 0.014, deep: 0.014 } ), UP );
		kit.stump( 'light_cmd', () => { kit.rod( [ 0.2, 0.125, - 0.2 ], [ 0.205, 0.18, - 0.195 ], 0.016, { seg: 6, lod: 1 } ); wires( kit, [ 0.2, 0.17, - 0.2 ], [ 0.3, 1, - 0.5 ], { n: 2, long: 0.16, seed: 5 } ); } );
		kit.piece( 'light_cmd', () => kit.at( [ 0.2, 0.285, - 0.24 ], () => { drum( kit, 0.09 ); kit.box( [ - 0.125, - 0.03, 0.0 ], [ - 0.07, 0.03, 0.07 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.rod( [ 0, - 0.16, 0.04 ], [ 0, - 0.06, 0.04 ], 0.016, { lod: 1 } ); } ) );

	} );
	kit.piece( 'light_cmd', () => kit.variant( 2, i => { if ( i === 0 ) kit.at( [ 0.62, 0.62, 0.02 ], () => kit.bag( 0.22, 0.22, 0.22, { mat: 'canvas', seed: 8, straps: 0, square: 0.7, creases: 0.12 } ) ); }, [ 0.45, 0.55 ], 'hoods' ) );

}

/** Mount with its cloth, the 100 mm tube with the 30 mm one clamped to its right, machine gun on the left. Muzzles from the definition; shapes only. */
function gun( def, kit ) {

	const [ A, C, M ] = [ '2a70', '2a72', 'pkt' ].map( id => def.weapons.find( w => w.id === id ).muzzles[ 0 ] );
	for ( const [ name, weapon, stroke ] of [ [ 'barrel', '2a70', 0.16 ], [ 'barrel_30', '2a72', 0.05 ], [ 'coax', 'pkt', 0.012 ] ] ) kit.bone( name, { frame: 'turret_gun', kind: 'recoil', weapon, stroke } );
	kit.on( 'turret_gun', () => {

		kit.armour( () => true, { bevel: 0.016, cell: 0.14, lod: 3 } );
		// cloth from the frame of the mount to a collar round both tubes
		cloth( kit, { root: [ 0.02, 0.04, 0.28, 0.19 ], end: [ 0.065, 0, 0.165, 0.098 ], front: y => - 0.148 - ( 0.248 - y ) * 0.888, z1: - 0.77, square: [ 0.6, 0.6 ] } );
		kit.stand( [ 0, 0.042, - 0.331 ], [ 0, 0.664, - 0.748 ], () => { for ( const s of [ - 1, 1 ] ) kit.boltRow( [ s * 0.3, 0, - 0.22 ], [ s * 0.3, 0, 0.22 ], 6, UP, 0.011 ); kit.boltRow( [ - 0.25, 0, - 0.24 ], [ 0.25, 0, - 0.24 ], 5, UP, 0.011 ); }, UP );

	} );
	kit.on( 'barrel', () => kit.with( { heat: { barrel: p => 1 + p[ 2 ] * 0.2 } }, () => {

		kit.barrel( [ [ - 0.3, 0.09 ], [ - 0.95, 0.086 ], [ - 0.97, 0.078 ], [ - 1.6, 0.074 ], [ A[ 2 ] + 0.12, 0.066 ], [ A[ 2 ] + 0.11, 0.071 ], [ A[ 2 ], 0.071 ] ], 0.05 ); kit.rod( [ 0.05, 0, - 0.7 ], [ 0.05, 0, A[ 2 ] ], 0.1, { seg: 16, from: 3, lod: 3 } );   // far away both tubes read as one
		// clamp that carries the thinner tube, second one near the mount
		for ( const [ z, r ] of [ [ - 1.88, 0.074 ], [ - 1.02, 0.08 ] ] ) { kit.lathe( [ [ z + 0.035, r ], [ z + 0.032, r + 0.014 ], [ z - 0.032, r + 0.014 ], [ z - 0.035, r ] ], { cell: 0, lod: 2 } ); kit.box( [ r - 0.01, - 0.032, z - 0.03 ], [ C[ 0 ] - 0.02, 0.032, z + 0.03 ], { bevel: 0.006, cell: 0, lod: 2 } ); kit.at( [ C[ 0 ], 0, 0 ], () => kit.lathe( [ [ z + 0.034, 0.034 ], [ z + 0.032, 0.05 ], [ z - 0.032, 0.05 ], [ z - 0.034, 0.034 ] ], { cell: 0, lod: 2 } ) ); }

	} ) );
	kit.on( 'barrel_30', () => kit.at( [ C[ 0 ], C[ 1 ], 0 ], () => kit.with( { mat: 'dark', heat: { barrel: p => 1 + p[ 2 ] * 0.2 } }, () => { kit.barrel( [ [ - 0.3, 0.042 ], [ - 1.2, 0.036 ], [ C[ 2 ] + 0.17, 0.03 ], [ C[ 2 ] + 0.16, 0.038 ], [ C[ 2 ] + 0.02, 0.04 ], [ C[ 2 ], 0.036 ] ], 0.015, { seg: 16 } ); for ( const z of [ C[ 2 ] + 0.115, C[ 2 ] + 0.06 ] ) kit.box( [ - 0.0405, - 0.012, z - 0.016 ], [ 0.0405, 0.012, z + 0.016 ], { mat: 'inside', bevel: 0, cell: 0, lod: 0 } ); } ) ) );
	kit.on( 'coax', () => kit.at( [ M[ 0 ], M[ 1 ], 0 ], () => kit.with( { mat: 'dark', heat: { barrel: 0.3 } }, () => kit.lathe( [ [ - 0.2, 0.03 ], [ M[ 2 ] + 0.1, 0.028 ], [ M[ 2 ] + 0.09, 0.016 ], [ M[ 2 ] + 0.05, 0.017 ], [ M[ 2 ], 0.022 ], [ M[ 2 ], 0.009 ], [ M[ 2 ] + 0.05, 0 ] ], { cell: 0, seg: 12, lod: 1 } ) ) ) );

}

// ---------------------------------------------------------------- running gear

/** Six pairs of plain dished wheels, drive wheel at the stern, pierced idler in front, three rollers, steel track with hoop-shaped guide horns. */
function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, teeth = teethOf( def ), arm = 0.36, rim = 0.262, width = 0.33;
	const place = ( list, name, spec, draw ) => list.forEach( ( w, i ) => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = \`\${ name }_\${ i }\`; kit.bone( n, { side: s, at, ...spec( w, i ) } ); kit.on( n, () => kit.at( at, () => kit.hand( s, () => kit.stamp( name, () => draw( w ) ) ) ) ); } );
	place( def.wheels, 'wheel', ( w, i ) => ( { kind: 'wheel', wheel: i, r: w.tyre, rubber: w.tyre - rim } ), w => { kit.roadWheel( { r: w.tyre, width, gap: 0.11, rim, mat: 'wheel', bolts: [ 8, 0.082, 0.01 ], face: [ [ 0.004, rim ], [ 0.004, rim - 0.018 ], [ 0.03, rim - 0.03 ], [ 0.06, rim - 0.05 ], [ 0.066, 0.175 ], [ 0.05, 0.165 ], [ 0.05, 0.15 ], [ 0.07, 0.138 ], [ 0.07, 0.108 ], [ 0.03, 0.1 ], [ 0.03, 0.062 ], [ 0.004, 0.056 ], [ - 0.004, 0.044 ], [ - 0.004, 0 ] ] } ); kit.with( { spins: true, ao: 0.9 }, () => kit.lathe( [ [ width / 2 + 0.006, 0.02 ], [ width / 2 + 0.01, 0 ] ], { axis: 'x', mat: 'red', face: 1, cell: 0, lod: 0 } ) ); } );
	place( def.sprocket, 'sprocket', () => ( { kind: 'sprocket' } ), () => star( kit, { R: teeth * P / TAU, teeth, X: W * 0.36 } ) );
	place( def.idler, 'idler', w => ( { kind: 'roll', r: w.r } ), w => idler( kit, w.r ) );
	place( def.returnRollers, 'roller', w => ( { kind: 'roll', r: w.r } ), w => kit.roller( { r: w.r, width: 0.24, mat: 'wheel' } ) );
	def.wheels.forEach( ( w, i ) => {

		const s = Math.sign( w.x ), x = w.x - s * W * 0.42, piv = [ x - s * 0.04, w.y + 0.17, w.z - arm ]; kit.bone( \`arm_\${ i }\`, { kind: 'arm', wheel: i, reach: arm, at: piv } );
		kit.on( \`arm_\${ i }\`, () => kit.with( { mat: 'low', ao: 0.5, heat: { tracks: 0.35 }, cap: 1 }, () => { kit.rod( [ piv[ 0 ] - s * 0.05, piv[ 1 ], piv[ 2 ] ], [ piv[ 0 ] + s * 0.06, piv[ 1 ], piv[ 2 ] ], 0.075, { seg: 12 } ); kit.tube( [ piv, [ x, w.y, w.z ] ], 0.052, { seg: 6 } ); kit.rod( [ x - s * 0.03, w.y, w.z ], [ x + s * 0.12, w.y, w.z ], 0.055, { seg: 10 } ); } ) );

	} );
	kit.track( { teeth, thick: def.dims.trackThickness, link: () => link( kit, W, P ) } );
	kit.on( 'hull', () => kit.both( () => kit.with( { mat: 'low', heat: { tracks: 0.2 } }, () => {

		// shock absorbers lean forward, two at the bow and one at the stern; stops, roots of the rollers, final drive
		for ( const [ z, d ] of [ [ - 1.74, 0.26 ], [ - 0.98, 0.26 ], [ 2.46, - 0.26 ] ] ) for ( const e of [ - 0.055, 0.055 ] ) { kit.rod( [ 1.22, 0.52, z + e ], [ 1.2, 0.78, z + e + d * 0.55 ], 0.026, { seg: 8, lod: 1, mat: 'steel' } ); kit.rod( [ 1.205, 0.7, z + e + d * 0.4 ], [ 1.19, 1.03, z + e + d ], 0.045, { seg: 10, lod: 1 } ); }
		for ( const w of def.wheels ) if ( w.x > 0 ) kit.box( [ 1.145, 0.7, w.z - 0.05 ], [ 1.22, 0.79, w.z + 0.05 ], { bevel: 0.012, cell: 0, lod: 1 } );
		for ( const w of def.returnRollers ) if ( w.x > 0 ) { kit.rod( [ 1.14, w.y, w.z ], [ 1.32, w.y, w.z ], 0.042, { seg: 9, lod: 1 } ); kit.box( [ 1.145, w.y - 0.07, w.z - 0.07 ], [ 1.17, w.y + 0.07, w.z + 0.07 ], { bevel: 0.008, cell: 0, lod: 1 } ); }
		const g = def.sprocket[ 0 ]; kit.at( [ 1.14, g.y, g.z ], () => { kit.lathe( [ [ - 0.01, 0.24 ], [ 0.02, 0.24 ], [ 0.05, 0.2 ], [ 0.09, 0.16 ], [ 0.12, 0 ] ], { axis: 'x', lod: 1, cell: 0 } ); kit.boltRing( [ 0.02, 0, 0 ], [ 1, 0, 0 ], 0.22, 12, 0.012 ); } );
		const q = def.idler[ 0 ]; kit.rod( [ 1.14, q.y, q.z ], [ 1.3, q.y, q.z ], 0.065, { seg: 10, lod: 1 } ); kit.box( [ 1.14, q.y - 0.055, q.z ], [ 1.2, q.y + 0.055, q.z + 0.34 ], { bevel: 0.012, cell: 0, lod: 1 } );

	} ) ) );

}

/** Idler: two steel discs pierced by eight round holes, ribs between them. */
function idler( kit, R ) {

	const X = 0.14, turn = { axis: 'x', cell: 0 };
	kit.with( { spins: true, ao: 0.8, heat: { tracks: 0.6 }, mat: 'wheel' }, () => {

		for ( const s of [ 1, - 1 ] ) kit.lathe( hoop( s, [ [ X, R - 0.05 ], [ X, R - 0.008 ], [ X - 0.008, R ], [ X - 0.075, R ], [ X - 0.075, R - 0.05 ], [ X, R - 0.05 ] ] ), { ...turn, lod: s > 0 ? 2 : 1 } );
		kit.lathe( [ [ X - 0.022, R - 0.048 ], [ X - 0.03, 0.09 ] ], { ...turn, face: 1, lod: 2 } ); kit.lathe( [ [ X, R ], [ X - 0.03, 0 ] ], { ...turn, face: 1, from: 3, lod: 3 } ); kit.lathe( [ [ - X + 0.02, R - 0.048 ], [ - X + 0.03, 0 ] ], { ...turn, face: - 1, lod: 1 } ); kit.lathe( [ [ X - 0.07, R - 0.05 ], [ 0.07 - X, R - 0.05 ] ], { ...turn, lod: 1 } );
		for ( let k = 0; k < 8; k ++ ) kit.at( [ 0, 0, 0 ], { pitch: k / 8 * TAU }, () => kit.stamp( 'idler hole', () => { kit.at( [ X - 0.024, 0.15, 0 ], () => { kit.lathe( [ [ 0.004, 0.034 ], [ 0.004, 0 ] ], { ...turn, mat: 'inside', face: 1, seg: 12, lod: 1 } ); kit.lathe( [ [ - 0.002, 0.046 ], [ 0.012, 0.043 ], [ 0.012, 0.035 ], [ 0.003, 0.033 ] ], { ...turn, seg: 12, lod: 0 } ); } ); kit.at( [ 0, 0, 0 ], { pitch: Math.PI / 8 }, () => kit.box( [ X - 0.034, 0.095, - 0.008 ], [ X - 0.006, R - 0.045, 0.008 ], { bevel: 0, cell: 0, lod: 0 } ) ); } ) );
		kit.lathe( [ [ X - 0.034, 0.1 ], [ X, 0.096 ], [ X + 0.008, 0.086 ], [ X + 0.008, 0.056 ], [ X + 0.034, 0.048 ], [ X + 0.038, 0 ] ], { ...turn, face: 1, lod: 2 } ); kit.boltRing( [ X + 0.008, 0, 0 ], [ 1, 0, 0 ], 0.072, 8, 0.009, { washer: false } );

	} );

}

/** One link: wide shoe with two cleats, pins at both ends, hoop between the wheels. Drawn some 180 times, so nothing is round. */
function link( kit, W, P ) {

	const a = W / 2, p = P / 2, o = { mat: 'track', bevel: 0, cell: 0 };
	kit.prism( 'x', [ [ - 0.056, - 0.024 ], [ 0.056, - 0.024 ], [ 0.05, 0.004 ], [ 0.034, 0.032 ], [ 0.02, 0.032 ], [ 0.008, 0.01 ], [ - 0.034, 0.01 ], [ - 0.05, 0.002 ] ], 0.01 - a, a - 0.01, { ...o, lod: 0 } );
	kit.box( [ - a, - 0.024, - 0.058 ], [ a, 0.018, 0.058 ], { ...o, from: 1, lod: 1 } ); kit.rod( [ - a, 0, p ], [ a, 0, p ], 0.0165, { mat: 'steel', seg: 5, lod: 0 } );
	for ( const s of [ - 1, 1 ] ) kit.box( [ - 0.013, - 0.1, s * 0.032 - 0.009 ], [ 0.013, - 0.02, s * 0.032 + 0.009 ], { ...o, mat: 'steel', lod: 0, open: [ 'top' ] } ); kit.box( [ - 0.013, - 0.112, - 0.036 ], [ 0.013, - 0.094, 0.036 ], { ...o, mat: 'steel', lod: 0 } );
	kit.box( [ - 0.013, - 0.108, - 0.03 ], [ 0.013, - 0.02, 0.03 ], { ...o, mat: 'steel', from: 1, lod: 1, open: [ 'top' ] } );

}
`;export{e as default};