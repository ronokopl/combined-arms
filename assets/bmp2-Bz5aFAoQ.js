var e=`// BMP-2: boat bow, ribbed glacis, pressed float panels along the tracks, low cone turret behind the middle with a needle barrel and the missile tube on its roof, two bulged doors at the stern.
// Plates, wheels, muzzles and frames come from the definition. Reference: docs/reference/ground-vehicles.md, photos of the "RWS2017" and "TankBiathlon14part1" series on Wikimedia Commons.
import { applyScheme, teethOf } from './plates.js';
import { sub, clamp } from './kit.js';
import { wobble } from './geometry.js';
import { ragged, wires, feet } from './scraps.js';
import { UP, whip } from './t72-family.js';

/** Walls of the gun port: hidden behind the mask. */
export const OFF_PLATES = /^port_wall/;

const TAU = Math.PI * 2, ROOF = 1.55;
/** Planes of the hull: stern z( y ), upper side x( y ), glacis y( z ), bow z( y ). */
const rearZ = y => y > 1.08 ? 3.355 - ( y - 1.08 ) * 0.1596 : y > 1 ? 3.368 - ( y - 1 ) * 0.1625 : 3 + ( y - 0.42 ) * 0.6345;
const sideX = y => 1.545 - ( y - 1.08 ) * 0.2447, glacisY = z => 1.15 + ( z + 3.368 ) * 0.1889, bowZ = y => - 3.26 + ( 1.08 - y ) * 1.5303;
const SIDE = [ 0.9713, 0.2377, 0 ], GLACIS = [ 0, 0.9826, - 0.1856 ], BOW = [ 0, - 0.837, - 0.547 ];
/** Opening of a stern door, right side: x, y, radius of its corners. */
const DOOR = { a: 0.05, b: 0.92, lo: 0.56, hi: 1.48, r: 0.19 };
/** Openings of the roof hatches over the squad, right side. */
const TOP = { a: 0.12, b: 0.74, z0: 1.84, z1: 2.66 };

const R = s => s > 0 ? 'r' : 'l';

export function build( def, kit ) {

	applyScheme( def, kit ); kit.surface( 'paint', { dirt: 0.42 } );
	kit.surface( 'low', { from: 'paint', camo: null, dirt: 0.6 } );                                       // sheet beside the running gear
	kit.surface( 'wheel', { from: 'paint', camo: null, dirt: 0.38, chip: 1.2 } ); kit.surface( 'pressed', { from: 'paint', chip: 0.25 } );   // wheels; thin sheet of the floats, whose many folds would otherwise all be worn bright
	kit.surface( 'bark', { from: 'wood', color: [ 70, 62, 50 ], dirt: 0.35, bump: 1.6 } ); kit.surface( 'sawn', { from: 'wood', color: [ 128, 108, 76 ], dirt: 0.4 } );
	kit.surface( 'cap', { from: 'rubber', color: [ 44, 38, 37 ], rough: 0.72, dirt: 0.35 } );
	kit.surface( 'number', { from: 'white', color: [ 188, 186, 172 ], rough: 0.9, dirt: 0.5, chip: 1.2 } );
	kit.surface( 'room', { from: 'paint', color: [ 128, 134, 122 ], dirt: 0.25, chip: 0.6, camo: null } );      // inside of the squad compartment
	hull( def, kit ); stern( kit ); floats( kit ); deck( kit ); sides( kit ); turret( def, kit ); gun( def, kit ); missile( kit ); gear( def, kit );

}

// ---------------------------------------------------------------- hull

/** Points of a rounded rectangle, counter-clockwise in x-y, shrunk by \`inset\`; extra points on its long sides at the heights \`at\`. */
export function rounded( { a, b, lo, hi, r }, inset = 0, at = [ 1, 1.08 ], n = 4 ) {

	const R = Math.max( 0.012, r - inset ), x0 = a + inset, x1 = b - inset, y0 = lo + inset, y1 = hi - inset, out = [], bow = ( cx, cy, from ) => { for ( let i = 0; i <= n; i ++ ) { const t = ( from + i / n ) * Math.PI / 2; out.push( [ cx + Math.cos( t ) * R, cy + Math.sin( t ) * R ] ); } };
	bow( x1 - R, y1 - R, 0 ); bow( x0 + R, y1 - R, 1 ); for ( const y of at.slice().reverse() ) out.push( [ x0, y ] ); bow( x0 + R, y0 + R, 2 ); bow( x1 - R, y0 + R, 3 ); for ( const y of at ) out.push( [ x1, y ] ); return out;

}
/** Part of a convex outline between two heights. */
function band( pts, y0, y1 ) {

	for ( const [ y, s ] of [ [ y0, 1 ], [ y1, - 1 ] ] ) pts = pts.flatMap( ( p, i ) => { const q = pts[ ( i + 1 ) % pts.length ], a = ( p[ 1 ] - y ) * s, b = ( q[ 1 ] - y ) * s, out = a >= - 1e-9 ? [ p ] : []; if ( a * b < - 1e-12 ) out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * a / ( a - b ), y ] ); return out; } );
	return pts.filter( ( p, i ) => { const q = pts[ ( i + 1 ) % pts.length ]; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 1e-6; } );

}

/** Skin of the hull from the plates of the definition; stern and squad roof get the openings of doors and hatches. */
function hull( def, kit ) {

	const own = p => p.frame === 'hull' && ! /^(in_|float_|rear_|troop_hatch|hatch_)/.test( p.id ), list = def.armor.filter( own ).map( p => ( { v: p.verts, mat: /^(side_low|fender|belly)/.test( p.id ) ? 'low' : undefined } ) );
	const D = rounded( DOOR ), put = ( s, pts, mat ) => { const v = pts.map( ( [ x, y ] ) => [ s * x, y, rearZ( y ) ] ); list.push( { v: s > 0 ? v : v.reverse(), mat } ); };
	const half = ( y, up ) => D.filter( p => up ? p[ 1 ] >= y - 1e-6 : p[ 1 ] <= y + 1e-6 );
	for ( const s of [ 1, - 1 ] ) {

		// frame round the door: above, beside, below
		const top = half( 1.08, true ), low = half( 1, false ), i = low.findIndex( p => p[ 0 ] < 0.1 && Math.abs( p[ 1 ] - 1 ) < 1e-6 ), under = [ ...low.slice( i ), ...low.slice( 0, i ) ], j = top.findIndex( p => p[ 0 ] > 0.9 && Math.abs( p[ 1 ] - 1.08 ) < 1e-6 ), over = [ ...top.slice( j ), ...top.slice( 0, j ) ];
		put( s, [ [ 0, 1.55 ], [ 0, 1.08 ], ...over.slice().reverse(), [ 1.545, 1.08 ], [ 1.43, 1.55 ] ] );
		put( s, [ [ 0, 1.08 ], [ 0, 1 ], [ DOOR.a, 1 ], [ DOOR.a, 1.08 ] ] ); put( s, [ [ DOOR.b, 1.08 ], [ DOOR.b, 1 ], [ 1.1, 1 ], [ 1.1, 1.08 ] ] );
		put( s, [ [ 0, 1 ], [ 0, 0.42 ], [ 1.1, 0.42 ], [ 1.1, 1 ], ...under.slice().reverse() ] );
		// reveal of the opening
		D.forEach( ( p, k ) => { const q = D[ ( k + 1 ) % D.length ], v = [ [ s * p[ 0 ], p[ 1 ], rearZ( p[ 1 ] ) ], [ s * p[ 0 ], p[ 1 ], 3.07 ], [ s * q[ 0 ], q[ 1 ], 3.07 ], [ s * q[ 0 ], q[ 1 ], rearZ( q[ 1 ] ) ] ]; list.push( { v: s > 0 ? v : v.reverse(), mat: 'room' } ); } );
		// roof over the squad with its hatch opening
		const { a, b, z0, z1 } = TOP; for ( const [ xa, xb, za, zb ] of [ [ 0, 1.43, 1.55, z0 ], [ 0, a, z0, z1 ], [ b, 1.43, z0, z1 ], [ 0, 1.43, z1, 3.28 ] ] ) { const v = [ [ s * xa, ROOF, zb ], [ s * xb, ROOF, zb ], [ s * xb, ROOF, za ], [ s * xa, ROOF, za ] ]; list.push( { v: s > 0 ? v : v.reverse() } ); }

	}
	kit.on( 'hull', () => {

		kit.with( { soot: p => 0.8 * Math.exp( - ( ( ( p[ 0 ] - 1.2 ) / 0.33 ) ** 2 ) - ( ( p[ 2 ] + 0.8 ) / 0.55 ) ** 2 ) * ( p[ 1 ] > 1.2 ? 1 : 0 ) }, () => kit.polys( list, { bevel: 0.01, cell: 0.3, lod: 3 } ) );
		kit.armour( p => /^hatch_/.test( p.id ), { bevel: 0, from: 3, lod: 3 } );                               // far away the lids are too small to be drawn: plates close the openings
		// rooms: driver, below the turret, squad
		kit.cavity( [ - 1.05, 0.55, - 1.1 ], [ - 0.2, 1.53, - 0.45 ], { open: [ 'top' ] } ); kit.cavity( [ - 0.86, 0.5, - 0.2 ], [ 0.86, 1.53, 1.5 ], { open: [ 'top' ] } );
		kit.polys( [ [ - 1.04, 1.04 ] ].flatMap( ( [ x0, x1 ] ) => [ [ [ x0, 0.58, 3.08 ], [ x1, 0.58, 3.08 ], [ x1, 0.58, 1.6 ], [ x0, 0.58, 1.6 ] ], [ [ x0, 0.58, 3.08 ], [ x0, 0.58, 1.6 ], [ x0, 1.53, 1.6 ], [ x0, 1.53, 3.08 ] ], [ [ x1, 0.58, 1.6 ], [ x1, 0.58, 3.08 ], [ x1, 1.53, 3.08 ], [ x1, 1.53, 1.6 ] ], [ [ x0, 0.58, 1.6 ], [ x1, 0.58, 1.6 ], [ x1, 1.53, 1.6 ], [ x0, 1.53, 1.6 ] ] ] ).map( v => ( { v } ) ), { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		kit.with( { ao: 0.32, mat: 'room' }, () => {

			// the squad sits back to back against the tank in the middle
			kit.box( [ - 0.17, 0.6, 1.7 ], [ 0.17, 1.3, 3.0 ], { bevel: 0.03, cell: 0, lod: 1 } ); kit.box( [ - 1.03, 0.585, 1.62 ], [ 1.03, 0.6, 3.07 ], { bevel: 0, cell: 0, lod: 1 } );
			for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.17, 0.86, 1.7 ], [ s * 0.52, 0.93, 2.98 ], { mat: 'canvas', bevel: 0.02, cell: 0, lod: 1 } ); kit.box( [ s * 0.172, 0.98, 1.72 ], [ s * 0.23, 1.28, 2.96 ], { mat: 'canvas', bevel: 0.02, cell: 0, lod: 1 } ); for ( const z of [ 1.95, 2.45 ] ) kit.box( [ s * 0.96, 0.75, z ], [ s * 1.035, 1.4, z + 0.3 ], { bevel: 0.02, cell: 0, lod: 1 } ); }

		} );
		bow( kit );

	} );

}

/** Glacis with its cross ribs, trim vane folded on the nose, lamps on the corners, fittings of the bow. */
function bow( kit ) {

	kit.stand( [ 0, 1.35, - 2.309 ], GLACIS, () => {

		// local z = distance along the slope from its middle, - = to the nose. Cover over the engine with nine ribs, wider at its rear end
		const edge = z => 0.93 + ( z + 0.12 ) * 0.27, cover = [ [ - edge( - 0.18 ) - 0.09, - 0.18 ], [ edge( - 0.18 ) + 0.09, - 0.18 ], [ edge( 1.02 ) + 0.09, 1.02 ], [ - edge( 1.02 ) - 0.09, 1.02 ] ];
		kit.prism( 'y', cover, - 0.004, 0.012, { bevel: 0.004, open: [ 'bottom' ], lod: 2 } );
		for ( let i = 0; i < 9; i ++ ) { const z = - 0.07 + i * 0.122, a = edge( z ); kit.loft( [ [ - a, 0.008, z + 0.047 ], [ a, 0.008, z + 0.047 ], [ a - 0.02, 0.034, z + 0.03 ], [ - a + 0.02, 0.034, z + 0.03 ] ], [ [ - a, 0.008, z - 0.05 ], [ a, 0.008, z - 0.05 ], [ a - 0.02, 0.022, z - 0.03 ], [ - a + 0.02, 0.022, z - 0.03 ] ], { bevel: 0.004, cell: 0, lod: 2 } ); }
		for ( const x of [ - 0.8, - 0.27, 0.27, 0.8 ] ) kit.bolt( [ x, 0.012, - 0.155 ], UP, 0.013 ); for ( const s of [ - 1, 1 ] ) for ( const z of [ 0.05, 0.35, 0.65, 0.95 ] ) kit.bolt( [ s * ( edge( z ) + 0.055 ), 0.012, z ], UP, 0.013 );
		// trim vane: plate as wide as the bow between the lamps, two hinges to the bow and a stiffener. The rear edge gives way, most of all in its corners
		const slope = ( p, k ) => ( p[ 2 ] + 2.309 ) * 0.9826 + ( p[ 1 ] - 1.35 ) * 0.1856 + k; kit.piece( 'vane', () => kit.with( { flex: p => clamp( slope( p, 1.085 ) / 0.8, 0, 1 ) * ( 0.35 + 0.65 * Math.abs( p[ 0 ] ) / 1.15 ) }, () => {

		kit.prism( 'y', [ [ - 1.17, - 1.085 ], [ 1.17, - 1.085 ], [ 1.13, - 0.27 ], [ - 1.13, - 0.27 ] ], - 0.004, 0.02, { bevel: 0.006, cell: 0.2, lod: 2 } );
		kit.box( [ - 1.1, 0.016, - 0.34 ], [ 1.1, 0.036, - 0.3 ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } );
		for ( const x of [ - 0.92, - 0.46, 0, 0.46, 0.92 ] ) { kit.box( [ x - 0.05, 0.012, - 1.09 ], [ x + 0.05, 0.034, - 1.03 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.bolt( [ x, 0.034, - 1.055 ], UP, 0.01 ); }
		kit.handle( [ - 0.09, 0.02, - 0.5 ], [ 0.09, 0.02, - 0.5 ], [ 0, 0.05, 0 ], 0.008 );

		} ) );
		kit.stump( 'vane', () => { for ( const x of [ - 0.92, 0, 0.92 ] ) { kit.box( [ x - 0.06, - 0.003, - 1.08 ], [ x + 0.06, 0.02, - 0.98 ], { mat: 'dark', bevel: 0, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.rod( [ x - 0.07, 0.022, - 1.06 ], [ x + 0.05, 0.026, - 1.06 ], 0.012, { mat: 'steel', seg: 6, lod: 1 } ); } ragged( kit, [ - 1.1, 0.004, - 1.075 ], [ - 0.6, 0.004, - 1.075 ], [ 0, 0, 1 ], UP, { deep: 0.07, n: 5, seed: 3, mat: 'paint' } ); } );

	} );
	kit.both( s => {

		// headlamp in its cage of two bent bars, marker lamp behind it
		const z = - 2.86, y = glacisY( z ); kit.box( [ 1.24, y - 0.02, z - 0.02 ], [ 1.42, y + 0.02, z + 0.2 ], { bevel: 0.006, lod: 1 } );
		kit.stump( 'lamp_' + R( s ), () => { wires( kit, [ 1.335, y + 0.02, z + 0.06 ], [ 0, 1, - 0.3 ], { n: 2, long: 0.16, seed: 2 } ); for ( const x of [ 1.225, 1.445 ] ) kit.rod( [ x, y - 0.02, z - 0.13 ], [ x + 0.012, y + 0.05, z - 0.14 ], 0.011, { seg: 5, lod: 1 } ); } );
		kit.piece( 'lamp_' + R( s ), () => kit.with( { flex: p => clamp( ( p[ 1 ] - y ) / 0.24, 0, 1 ) }, () => {

		kit.at( [ 1.335, y + 0.115, z ], () => { kit.lamp( 0.088, { depth: 0.14, mat: 'dark' } ); kit.rod( [ 0, - 0.12, 0.06 ], [ 0, - 0.05, 0.06 ], 0.02 ); } );
		for ( const x of [ 1.225, 1.445 ] ) kit.tube( [ [ x, y - 0.02, z - 0.13 ], [ x, y + 0.24, z - 0.13 ], [ x, y + 0.24, z + 0.17 ], [ x, y + 0.02, z + 0.2 ] ], 0.011, { round: 0.09, lod: 2, seg: 7 } );
		for ( const [ h, q ] of [ [ 0.21, - 0.125 ], [ 0.08, - 0.13 ] ] ) kit.rod( [ 1.225, y + h, z + q ], [ 1.445, y + h, z + q ], 0.009, { lod: 1, seg: 6 } );

		} ) );
		kit.at( [ 1.15, glacisY( - 2.55 ) + 0.05, - 2.55 ], () => { kit.lamp( 0.03, { depth: 0.06 } ); kit.rod( [ 0, - 0.06, 0.03 ], [ 0, - 0.02, 0.03 ], 0.012, { lod: 0 } ); } );
		// towing hook high on the bow, lugs and studs of the mine plough, lifting eye behind the lamp
		kit.stand( [ 0.76, 1.0, bowZ( 1.0 ) ], BOW, () => { for ( const x of [ - 0.035, 0.035 ] ) kit.prism( 'x', [ [ - 0.09, - 0.004 ], [ 0.09, - 0.004 ], [ 0.05, 0.1 ], [ - 0.03, 0.1 ] ], x - 0.014, x + 0.014, { bevel: 0.006, lod: 1 } ); kit.rod( [ - 0.055, 0.065, 0.01 ], [ 0.055, 0.065, 0.01 ], 0.018, { mat: 'steel', seg: 9 } ); kit.tube( [ [ 0, 0.03, 0.01 ], [ 0, 0.1, 0.05 ], [ 0, 0.09, 0.14 ], [ 0, 0.03, 0.13 ] ], 0.02, { round: 0.04, seg: 8, lod: 1 } ); }, UP );
		for ( const [ x, yy ] of [ [ 0.42, 0.52 ], [ 0.9, 0.52 ], [ 0.92, 0.74 ] ] ) kit.stand( [ x, yy, bowZ( yy ) ], BOW, () => { kit.box( [ - 0.07, - 0.004, - 0.03 ], [ 0.07, 0.025, 0.03 ], { bevel: 0.006, cell: 0, lod: 1 } ); for ( const s of [ - 1, 1 ] ) kit.bolt( [ s * 0.045, 0.025, 0 ], UP, 0.014 ); }, UP );
		for ( const [ x, yy ] of [ [ 0.05, 0.97 ], [ 0.16, 0.97 ], [ 0.58, 1.04 ], [ 0.98, 0.93 ], [ 0.62, 0.62 ] ] ) kit.stand( [ x, yy, bowZ( yy ) ], BOW, () => { kit.lathe( [ [ - 0.004, 0.032 ], [ 0.02, 0.032 ], [ 0.026, 0.024 ], [ 0.045, 0.022 ], [ 0.05, 0 ] ], { axis: 'y', cell: 0, lod: 1 } ); }, UP );
		kit.eye( [ 1.38, glacisY( - 2.2 ), - 2.2 ], GLACIS, 0.04, 0.011, [ 1, 0, 0 ] );

	} );
	kit.weld( [ [ - 1.09, 1.082, - 3.268 ], [ 1.09, 1.082, - 3.268 ] ], 0.007 );

}

/** Two doors that are fuel tanks: a flange in the plane of the stern, on it a body with round shoulders. Hinges on the outer edges, lamps and hooks round them. */
function stern( kit ) {

	const face = y => 3.475 - 0.3 * ( y - 1.1 ) ** 2, LEAF = { ...DOOR, a: DOOR.a - 0.02, b: DOOR.b + 0.02, lo: DOOR.lo - 0.02, hi: DOOR.hi + 0.02, r: DOOR.r + 0.02 };
	/** Section from the rim of the leaf inwards: distance from the edge, share of the way from the flange to the face. */
	const rows = [ [ 0, 0 ], [ 0.042, 0 ], [ 0.05, 0.3 ], [ 0.058, 0.62 ], [ 0.08, 0.86 ], [ 0.125, 0.975 ], [ 0.2, 1 ] ];
	for ( const s of [ 1, - 1 ] ) {

		const name = s > 0 ? 'door_r' : 'door_l', M = fn => kit.on( name, () => kit.mirrored( s, fn ) );
		kit.bone( name, { kind: 'door', at: [ s * 0.985, 1, 3.43 ], axis: [ 0, 1, 0 ], open: s * 1.8, wreck: 0.75 } ); kit.piece( name, { bones: [ name ] } );
		// what is left of the hinges: arms broken off at the pin
		kit.stump( name, () => kit.on( 'hull', () => kit.mirrored( s, () => { for ( const y of [ 0.76, 1.29 ] ) { kit.rod( [ 0.985, y - 0.06, 3.43 ], [ 0.98, y + 0.055, 3.44 ], 0.02, { mat: 'steel', seg: 6, lod: 1 } ); ragged( kit, [ 0.965, y - 0.04, 3.42 ], [ 0.965, y + 0.04, 3.42 ], [ - 1, 0, 0 ], [ 0, 0, 1 ], { deep: 0.06, n: 3, seed: 5 + y * 9 } ); } } ) ) );
		M( () => {

			const ring = rows.map( ( [ d ] ) => rounded( LEAF, d ) ), n = ring[ 0 ].length, at = ( u, v ) => { const q = u * rows.length, i = Math.min( rows.length - 1, Math.floor( q ) ), t = q - i, k = ( 1 - v ) * n, a = Math.floor( k ) % n, b = ( a + 1 ) % n, f = k - Math.floor( k ), pick = j => { if ( j === rows.length ) return [ 0.485, 1.03, 1 ]; const p = ring[ j ][ a ], r = ring[ j ][ b ]; return [ p[ 0 ] + ( r[ 0 ] - p[ 0 ] ) * f, p[ 1 ] + ( r[ 1 ] - p[ 1 ] ) * f, rows[ j ][ 1 ] ]; }, p = pick( i ), r = pick( i + 1 ), x = p[ 0 ] + ( r[ 0 ] - p[ 0 ] ) * t, y = p[ 1 ] + ( r[ 1 ] - p[ 1 ] ) * t, h = p[ 2 ] + ( r[ 2 ] - p[ 2 ] ) * t; return [ x, y, ( rearZ( y ) + 0.02 ) * ( 1 - h ) + face( y ) * h ]; };
			kit.skin( at, [ rows.length, n ], 1, { wrapV: true, lod: 1 } );
			const far = ( d, z ) => rounded( LEAF, d, [], 2 ).map( ( [ x, y ] ) => [ x, y, z( y ) ] ); kit.loft( far( 0.07, face ), far( 0, y => rearZ( y ) + 0.004 ), { from: 2, lod: 3 } );
			// edge of the leaf and its inner side
			const o = ring[ 0 ]; kit.polys( o.map( ( p, k ) => { const q = o[ ( k + 1 ) % n ]; return { v: [ [ p[ 0 ], p[ 1 ], rearZ( p[ 1 ] ) + 0.02 ], [ p[ 0 ], p[ 1 ], rearZ( p[ 1 ] ) + 0.003 ], [ q[ 0 ], q[ 1 ], rearZ( q[ 1 ] ) + 0.003 ], [ q[ 0 ], q[ 1 ], rearZ( q[ 1 ] ) + 0.02 ] ] }; } ), { bevel: 0, cell: 0, smooth: 40, lod: 1 } );
			kit.with( { mat: 'room', ao: 0.6 }, () => {

				for ( const [ outline, l ] of [ [ rounded( LEAF, 0.022 ), { lod: 1 } ], [ rounded( LEAF, 0.03, [ 1, 1.08 ], 2 ), { from: 2, lod: 3 } ] ] ) kit.polys( [ [ 0, 1 ], [ 1, 1.08 ], [ 1.08, 2 ] ].map( ( [ a, b ] ) => ( { v: band( outline, a, b ).map( ( [ x, y ] ) => [ x, y, rearZ( y ) + 0.003 ] ).reverse() } ) ), { bevel: 0, cell: 0, ...l } );
				kit.prism( 'z', rounded( { ...DOOR, lo: 0.74 }, 0.03, [] ), 3.2, 3.33, { bevel: 0.012, cell: 0.3, open: [ 'rear' ], lod: 2 } );
				kit.box( [ 0.3, 1.1, 3.18 ], [ 0.7, 1.36, 3.21 ], { bevel: 0.01, cell: 0, lod: 1 } ); kit.tube( [ [ 0.14, 1.2, 3.21 ], [ 0.14, 1.2, 3.15 ], [ 0.14, 1.0, 3.15 ], [ 0.14, 1.0, 3.21 ] ], 0.011, { round: 0.03, lod: 1 } );

			} );
			// vision block above, latch lever and pull at the inner edge
			kit.box( [ 0.36, 1.375, 3.4 ], [ 0.62, 1.47, 3.485 ], { bevel: 0.01, lod: 2 } ); kit.box( [ 0.385, 1.392, 3.482 ], [ 0.595, 1.425, 3.489 ], { mat: 'glass', bevel: 0, cell: 0 } ); kit.box( [ 0.35, 1.462, 3.36 ], [ 0.63, 1.478, 3.5 ], { bevel: 0.004, cell: 0, lod: 1 } );
			kit.box( [ 0.22, 1.28, 3.46 ], [ 0.76, 1.31, 3.478 ], { bevel: 0.008, cell: 0, lod: 1 } );
			kit.stand( [ 0.17, 0.95, face( 0.95 ) - 0.012 ], [ 0, 0, 1 ], () => { kit.lathe( [ [ 0, 0.04 ], [ 0.03, 0.036 ], [ 0.05, 0.026 ], [ 0.065, 0 ] ], { axis: 'y', cell: 0 } ); kit.tube( [ [ 0, 0.05, 0 ], [ - 0.07, 0.06, 0.012 ], [ - 0.17, 0.05, 0.035 ] ], 0.012, { seg: 7, lod: 1 } ); }, UP );
			kit.box( [ 0.052, 0.84, 3.36 ], [ 0.072, 1.08, 3.42 ], { bevel: 0.006, cell: 0, lod: 1 } );
			// hinge arms: from the shoulder of the leaf to the pin
			for ( const y of [ 0.76, 1.29 ] ) { kit.box( [ 0.8, y - 0.045, 3.385 ], [ 0.985, y + 0.045, 3.43 ], { bevel: 0.01, cell: 0, lod: 2 } ); kit.rod( [ 0.985, y - 0.05, 3.43 ], [ 0.985, y + 0.05, 3.43 ], 0.034, { seg: 12, lod: 1 } ); }
			// filler of the tank, on the left leaf only
			if ( s < 0 ) kit.stand( [ 0.66, 1.17, face( 1.17 ) - 0.006 ], [ 0, 0, 1 ], () => { kit.prism( 'y', [ [ - 0.1, - 0.07 ], [ 0.05, - 0.085 ], [ 0.1, - 0.02 ], [ 0.06, 0.07 ], [ - 0.02, 0.09 ], [ - 0.09, 0.05 ] ], 0, 0.03, { bevel: 0.008, cell: 0, lod: 1 } ); kit.bolt( [ 0.02, 0.03, 0.05 ], UP, 0.018 ); }, UP );
			else kit.stand( [ 0.3, 1.42, face( 1.42 ) - 0.008 ], [ 0, 0, 1 ], () => { kit.lathe( [ [ - 0.004, 0.05 ], [ 0.012, 0.05 ], [ 0.02, 0.03 ], [ 0.03, 0 ] ], { axis: 'y', cell: 0 } ); }, UP );

		} );

	}
	kit.on( 'hull', () => {

		kit.both( () => {

			// fixed half of the hinges, buffer that keeps the open door off the hull
			for ( const y of [ 0.76, 1.29 ] ) { const z = rearZ( y ); for ( const d of [ - 0.075, 0.075 ] ) kit.prism( 'y', [ [ 0.95, z - 0.03 ], [ 1.08, z - 0.03 ], [ 1.03, 3.45 ], [ 0.985, 3.47 ], [ 0.95, 3.45 ] ], y + d - 0.02, y + d + 0.02, { bevel: 0.008, cell: 0, lod: 1 } ); }
			// tail lamps under a hood, hooks on the shoulders, shackles below
			kit.at( [ 1.29, 1.43, rearZ( 1.43 ) ], () => { kit.box( [ - 0.07, - 0.05, - 0.02 ], [ 0.07, 0.05, 0.045 ], { bevel: 0.008, lod: 1 } ); kit.at( [ 0, 0, 0.05 ], { yaw: Math.PI }, () => kit.lamp( 0.036, { depth: 0.04, colour: 'red', mat: 'dark' } ) ); kit.box( [ - 0.08, 0.045, - 0.02 ], [ 0.08, 0.055, 0.09 ], { bevel: 0.003, cell: 0, lod: 1 } ); } );
			kit.stand( [ 1.3, 1.24, rearZ( 1.24 ) ], [ 0, 0.158, 0.987 ], () => { kit.box( [ - 0.075, - 0.004, - 0.055 ], [ 0.075, 0.022, 0.055 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.tube( [ [ - 0.045, 0.01, - 0.02 ], [ - 0.045, 0.1, - 0.02 ], [ 0.045, 0.1, - 0.02 ], [ 0.045, 0.01, - 0.02 ] ], 0.02, { round: 0.04, seg: 8, lod: 2 } ); }, UP );
			kit.shackle( [ 0.99, 0.56, rearZ( 0.56 ) ], [ 0, - 0.5358, 0.8443 ], 0.95, UP );

		} );
		kit.at( [ 0, 1.505, rearZ( 1.505 ) + 0.03 ], { yaw: Math.PI }, () => kit.lamp( 0.03, { depth: 0.03, colour: 'red', mat: 'dark' } ) );
		for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ 3.02, ROOF - 0.004 ], [ 3.28, ROOF - 0.004 ], [ 3.31, ROOF + 0.08 ], [ 3.29, ROOF + 0.08 ], [ 3.26, ROOF + 0.012 ], [ 3.02, ROOF + 0.012 ] ], s * 0.78 - 0.025, s * 0.78 + 0.025, { bevel: 0.003, cell: 0, lod: 1 } );
		// two poles for soft ground, tied across the stern; everything on this roof stays below 1.705 m, the underside of the level gun
		kit.piece( 'poles', () => kit.variant( 2, i => {

			pole( kit, [ i ? 0.06 : - 0.05, ROOF + 0.066, 3.2 ], i ? 2.3 : 2.5, 0.06, 1 + i ); pole( kit, [ i ? - 0.16 : 0.2, ROOF + 0.058, 3.085 ], i ? 2.05 : 1.75, 0.05, 5 + i );
			for ( const x of [ - 0.62, 0.66 ] ) kit.tube( [ [ x, ROOF + 0.02, 3.285 ], [ x, ROOF + 0.115, 3.27 ], [ x + 0.01, ROOF + 0.141, 3.2 ], [ x + 0.012, ROOF + 0.128, 3.08 ], [ x, ROOF + 0.07, 3.022 ], [ x, ROOF + 0.004, 3.02 ] ], 0.009, { round: 0.03, seg: 5, mat: 'steel', lod: 1 } );   // wire round both

		}, [ 0.5, 0.5 ] ) );

	} );

}

/** Rough tree trunk along x: thinner towards one end, slightly bent, stumps of branches, sawn ends. */
function pole( kit, at, length, r, seed ) {

	const bark = ( u, v ) => { const t = - v * TAU, c = Math.cos( t ), s = Math.sin( t ), q = r * ( 1.06 - 0.24 * u + 0.1 * wobble( u * length * 4, c * 1.7 + seed * 7, s * 1.7 ) + 0.05 * wobble( u * length * 15, c * 3, s * 3 + seed ) ); return [ ( u - 0.5 ) * length, c * q + 0.006 * wobble( u * 2.4, seed * 3 ), s * q + 0.022 * wobble( u * 2, seed * 5 ) ]; };
	kit.at( at, () => kit.with( { burns: true, mat: 'bark' }, () => {

		kit.skin( bark, [ 14, 10 ], 1, { wrapV: true, lod: 3 } );
		for ( const s of [ 0, 1 ] ) { const a = bark( s, 0 ), b = bark( s, 0.5 ), m = a.map( ( p, i ) => ( p + b[ i ] ) / 2 ); kit.skin( ( u, v ) => { const p = bark( s, v ), k = 0.99 * ( s ? u : 1 - u ); return p.map( ( q, i ) => q + ( m[ i ] - q ) * k ); }, [ 1, 10 ], 1, { wrapV: true, lod: 2, mat: 'sawn' } ); }
		for ( const [ u, v ] of [ [ 0.16, 0.12 ], [ 0.41, 0.35 ], [ 0.63, 0.06 ], [ 0.86, 0.28 ] ] ) { const p = bark( u, v ), a = - v * TAU; kit.rod( [ p[ 0 ], p[ 1 ] - Math.cos( a ) * 0.012, p[ 2 ] - Math.sin( a ) * 0.012 ], [ p[ 0 ] + 0.012, p[ 1 ] + Math.cos( a ) * 0.014, p[ 2 ] + Math.sin( a ) * 0.014 ], 0.014, { seg: 6, lod: 0 } ); }

	} ) );

}

/** Float panels over the tracks: pressed sheet with four grooves, top folded in to the hull, sharp at the bow, louvres at the stern. */
function floats( kit ) {

	const X = 1.576, groove = y => [ [ X, y - 0.014 ], [ X - 0.011, y - 0.006 ], [ X - 0.011, y + 0.006 ], [ X, y + 0.014 ] ];
	const fine = [ [ 1.45, 0.862 ], [ 1.548, 0.872 ], [ X, 0.905 ], ...[ 0.95, 1.005, 1.06, 1.115 ].flatMap( groove ), [ X, 1.165 ], [ 1.558, 1.2 ], [ 1.512, 1.262 ], [ 1.45, 1.262 ] ], plain = [ fine[ 0 ], fine[ 1 ], fine[ 2 ], ...fine.slice( - 4 ) ];
	// held along the fold at the top; the lower edge gives way, the ends more than the middle
	const give = ( a, b ) => p => clamp( ( 1.25 - p[ 1 ] ) / 0.36, 0, 1 ) * ( 0.6 + 0.4 * Math.abs( ( p[ 2 ] - ( a + b ) / 2 ) / ( b - a ) * 2 ) ), ENDS = [ [ - 3.35, - 2.03 ], [ - 2.03, 0 ], [ 0, 2.03 ], [ 2.03, 3.28 ] ];
	kit.on( 'hull', () => kit.both( s => {

		const part = ( i, fn ) => kit.piece( \`float_\${ R( s ) }\${ i }\`, () => kit.with( { flex: give( ...ENDS[ i - 1 ] ) }, fn ) );
		for ( const [ i, a, b ] of [ [ 2, - 2.02, - 0.006 ], [ 3, 0.006, 2.02 ] ] ) part( i, () => { kit.prism( 'z', fine, a, b, { mat: 'pressed', bevel: 0.003, cell: 0.26, lod: 1 } );
			kit.with( { ao: 0.8, soot: 0.07, mat: 'pressed' }, () => kit.prism( 'z', plain, i === 2 ? - 2.032 : 0, i === 2 ? 0 : 2.032, { from: 2, lod: 3 } ) ); } );   // a little darker: stands for the shade in the grooves
		// a torn strip and bent brackets along the hull
		ENDS.forEach( ( [ a, b ], i ) => kit.stump( \`float_\${ R( s ) }\${ i + 1 }\`, () => { const from = Math.max( a, - 2.75 ) + 0.04; ragged( kit, [ 1.503, 1.256, from ], [ 1.503, 1.256, b - 0.1 ], [ 1, - 0.25, 0 ], [ 0, - 1, 0 ], { deep: 0.06, n: 16, seed: 11 + i * 3, mat: 'paint', lod: 1 } ); for ( let z = from + 0.3; z < b - 0.1; z += 0.7 ) kit.box( [ 1.5, 1.075, z - 0.025 ], [ 1.57, 1.087, z + 0.025 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); } ) );
		// rear piece: runs out in a slope, open behind, slats across the opening
		const tail = p => p.map( ( [ x, y ] ) => [ x, y, 3.05 + ( y - 0.862 ) * 0.62 ] ), at = z => p => p.map( ( [ x, y ] ) => [ x, y, z ] );
		part( 4, () => {

		kit.polys( [ { v: at( 2.034 )( plain ).reverse() } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		for ( const [ p, o ] of [ [ fine, { lod: 1 } ], [ plain, { from: 2, lod: 3 } ] ] ) kit.polys( strip( at( 2.032 )( p ), tail( p ) ), { mat: 'pressed', bevel: from( o ) ? 0 : 0.003, cell: 0.4, ...o } );
		kit.polys( [ { v: tail( plain ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } ); for ( const y of [ 0.94, 1.02, 1.1, 1.18 ] ) kit.box( [ 1.455, y - 0.005, 3.02 + ( y - 0.862 ) * 0.62 ], [ 1.565, y + 0.005, 3.075 + ( y - 0.862 ) * 0.62 ], { bevel: 0, cell: 0, lod: 1 } );

		} );
		// front piece: grooves end one behind the other, then the smooth cutwater runs to the corner of the bow
		const nose = p => p.map( ( [ x, y ] ) => [ x, y, - 2.62 + ( y - 0.862 ) * 0.8 ] );
		part( 1, () => {

		for ( const [ p, o ] of [ [ fine, { lod: 1 } ], [ plain, { from: 2, lod: 3 } ] ] ) kit.polys( strip( nose( p ), at( - 2.032 )( p ) ), { mat: 'pressed', bevel: from( o ) ? 0 : 0.003, cell: 0.26, ...o } );
		kit.polys( [ { v: at( - 2.034 )( plain ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		cutwater( kit, nose( plain ) );

		} );
		// joints: strap with two catches
		for ( const [ i, z ] of [ [ 2, - 2.026 ], [ 3, 0 ], [ 3, 2.026 ] ] ) part( i, () => { kit.box( [ X - 0.006, 0.88, z - 0.007 ], [ X - 0.002, 1.2, z + 0.007 ], { mat: 'black', bevel: 0, cell: 0, lod: 1 } ); for ( const y of [ 0.955, 1.115 ] ) for ( const s of [ - 1, 1 ] ) { kit.box( [ X - 0.008, y + s * 0.017 - 0.011, z - 0.05 ], [ X + 0.012, y + s * 0.017 + 0.011, z + 0.05 ], { bevel: 0.005, cell: 0, lod: 0 } ); } kit.bolt( [ X - 0.002, 1.035, z + 0.04 ], [ 1, 0, 0 ], 0.01 ); } );
		for ( const z of [ - 1.4, - 0.7, 0.7, 1.4 ] ) part( z < 0 ? 2 : 3, () => kit.bolt( [ 1.535, 1.232, z ], [ 0.8, 0.6, 0 ], 0.009 ) );

	} ) );

}
const from = o => o.from > 1;
/** Sides of a sleeve between two outlines with the same number of corners, a in front of b, both counter-clockwise seen from behind. */
const strip = ( a, b ) => a.map( ( p, i ) => { const j = ( i + 1 ) % a.length; return { v: [ p, a[ j ], b[ j ], b[ i ] ] }; } );

/** Wedge between float panel and nose: its underside lies in the plane of the bow, which makes the bow as wide as the vehicle. */
function cutwater( kit, edge ) {

	// edge: rim of the panel, from its inner lower corner round the outside to the inner upper one
	const [ in0, a, b, c, d, e, in1 ] = edge, low = y => bowZ( y ) + 0.002, Q = [ 1.574, 0.83, low( 0.83 ) ], N = [ 1.546, 1.078, low( 1.078 ) ], lip = [ 1.53, 1.152, - 3.368 ], T = [ 1.5, 1.262, - 2.78 ], P = [ 1.574, 1.17, - 2.78 ], R = [ 1.1, 0.83, low( 0.83 ) ], S = [ 1.1, 1.078, low( 1.078 ) ];
	const tri = list => list.map( v => ( { v } ) );
	kit.polys( tri( [ [ R, S, N ], [ R, N, Q ],                                                       // underside, plane of the bow
		[ Q, N, P ], [ N, lip, P ], [ lip, T, P ],                                                // outer face, folded from the panel to the corner of the bow
		[ P, T, e ], [ P, e, d ], [ P, d, c ], [ T, in1, e ],                                      // top
		[ Q, P, c ], [ Q, c, b ], [ Q, b, a ], [ Q, a, in0 ], [ Q, in0, R ], [ R, in0, [ 1.1, 0.862, - 2.62 ] ],
		[ [ 1.1, 0.862, - 2.62 ], in0, [ 1.45, 1.075, - 2.55 ], [ 1.1, 1.075, - 2.55 ] ] ] ), { bevel: 0.006, cell: 0.3, lod: 3 } );
	kit.boltRow( [ 1.2, 0.87, low( 0.87 ) ], [ 1.5, 0.87, low( 0.87 ) ], 3, BOW, 0.012 );

}

// ---------------------------------------------------------------- roof and sides

/** Roof: driver, engine grilles, hatches over the squad, vision blocks, tow cables, stowage. */
function deck( kit ) {

	kit.bone( 'hatch_driver', { kind: 'hatch', axis: [ 0, 1, 0 ], open: 2, at: [ - 0.98, ROOF + 0.03, - 0.72 ] } ); kit.piece( 'hatch_driver', { bones: [ 'hatch_driver' ] } );
	for ( const s of [ 1, - 1 ] ) {

		const name = s > 0 ? 'hatch_r' : 'hatch_l', { a, b, z0, z1 } = TOP; kit.bone( name, { kind: 'hatch', axis: [ 0, 0, 1 ], open: - s * 1.9, at: [ s * ( b + 0.03 ), ROOF + 0.02, ( z0 + z1 ) / 2 ] } ); kit.piece( name, { bones: [ name ] } );
		kit.on( name, () => kit.mirrored( s, () => {

			kit.box( [ a - 0.025, ROOF + 0.002, z0 - 0.025 ], [ b + 0.025, ROOF + 0.026, z1 + 0.025 ], { bevel: 0.007, lod: 3 } );
			for ( const x of [ a + 0.13, b - 0.13 ] ) kit.box( [ x - 0.022, ROOF + 0.022, z0 + 0.07 ], [ x + 0.022, ROOF + 0.036, z1 - 0.07 ], { bevel: 0.007, cell: 0, open: [ 'bottom' ], lod: 1 } );
			kit.handle( [ a + 0.05, ROOF + 0.024, 2.17 ], [ a + 0.05, ROOF + 0.024, 2.33 ], [ 0.02, 0.05, 0 ], 0.01 );

		} ) );

	}
	kit.on( 'hull', () => {

		// driver: lid that swings aside, three blocks in front of it
		kit.at( [ - 0.68, ROOF, - 0.84 ], () => kit.hatch( 0.235, { h: 0.034, dome: 0.018, collar: 0.034, hinges: 0, bone: 'hatch_driver' } ) );
		for ( const [ x, z, yaw ] of [ [ - 0.68, - 1.19, 0 ], [ - 0.96, - 1.14, 0.45 ], [ - 0.4, - 1.14, - 0.45 ] ] ) kit.periscope( [ x, ROOF - 0.004, z ], yaw, { w: 0.2, h: 0.085, d: 0.13 } );
		// second man behind the driver
		kit.at( [ - 1.07, ROOF, - 0.1 ], () => kit.hatch( 0.19, { h: 0.03, dome: 0.014, collar: 0.03, hinges: 1 } ) ); kit.periscope( [ - 1.12, ROOF - 0.004, - 0.42 ], 0.3, { w: 0.17, h: 0.075, d: 0.11 } );
		// radiator inlet, exhaust right of it: hood of louvres, blown black
		kit.at( [ 0.31, ROOF, - 0.76 ], () => { kit.grille( 0.8, 0.72, 11, { h: 0.032, tilt: 0.7, rim: 0.035, posts: 2 } ); kit.boltRow( [ - 0.415, 0.036, - 0.375 ], [ 0.415, 0.036, - 0.375 ], 6, UP, 0.01 ); kit.boltRow( [ - 0.415, 0.036, 0.375 ], [ 0.415, 0.036, 0.375 ], 6, UP, 0.01 ); } );
		kit.with( { soot: 0.72, heat: { exhaust: 0.4 } }, () => kit.box( [ 0.79, ROOF - 0.004, - 1.243 ], [ 1.31, ROOF + 0.045, - 0.31 ], { bevel: 0.01, cell: 0.12, open: [ 'bottom' ], lod: 3 } ) );
		kit.with( { soot: 0.94, heat: { exhaust: 0.85 } }, () => { kit.at( [ 1.05, ROOF + 0.045, - 0.777 ], { yaw: Math.PI / 2 }, () => kit.grille( 0.82, 0.38, 6, { h: 0.034, tilt: - 0.75, rim: 0.03, posts: 3 } ) ); kit.patch( [ [ 0.86, ROOF + 0.06, - 0.367 ], [ 1.24, ROOF + 0.06, - 0.367 ], [ 1.24, ROOF + 0.06, - 1.187 ], [ 0.86, ROOF + 0.06, - 1.187 ] ], UP, { from: 3, mat: 'inside' } ); } );
		kit.hot( 'engine', [ 0.5, 1.45, - 1.5 ], 0.75, 0.9, 0.46 ); kit.hot( 'exhaust', [ 1.05, 1.62, - 0.78 ], 0.12, 0.34, 0.5 );
		// welds and covers of the roof
		kit.weld( [ [ - 1.42, ROOF + 0.002, - 1.25 ], [ - 0.2, ROOF + 0.002, - 1.25 ] ], 0.006 );
		kit.at( [ 0.0, ROOF, 1.7 ], () => kit.cover( 0.2, 0.16, { bolts: 0.08 } ) ); kit.at( [ - 0.96, ROOF, 2.92 ], () => { kit.lathe( [ [ - 0.004, 0.1 ], [ 0.03, 0.1 ], [ 0.055, 0.075 ], [ 0.062, 0 ] ], { axis: 'y', lod: 1 } ); kit.boltRing( [ 0, 0.028, 0 ], UP, 0.115, 6, 0.009 ); } );
		kit.both( () => {

			// blocks of the squad on the roof edge, looking out
			for ( const [ z, yaw ] of [ [ 1.72, - 1.35 ], [ 2.24, - 1.57 ], [ 2.76, - 1.8 ] ] ) kit.periscope( [ 1.29, ROOF - 0.004, z ], yaw, { w: 0.19, h: 0.08, d: 0.12 } );
			kit.eye( [ 1.32, ROOF, 0.98 ], UP, 0.042, 0.012 ); kit.eye( [ 1.0, ROOF, 2.98 ], UP, 0.045, 0.013, [ 1, 0, 0 ] );

		} );
		kit.cable( [ [ - 1.38, ROOF + 0.02, - 0.9 ], [ - 1.385, ROOF + 0.02, 0.4 ], [ - 1.385, ROOF + 0.02, 1.5 ], [ - 1.18, ROOF + 0.02, 2.1 ], [ - 1.13, ROOF + 0.02, 2.75 ], [ - 0.95, ROOF + 0.02, 3.0 ], [ - 0.4, ROOF + 0.02, 3.02 ] ], 0.014 );
		// what the squad ties to the roof
		kit.piece( 'poles', () => kit.maybe( 0.55, () => kit.at( [ 0.0, ROOF + 0.026, 2.86 ], () => kit.tarpRoll( 1.5, 0.054, { mat: 'tarp', seed: 3, cords: 4 } ) ) ) );
		kit.maybe( 0.5, () => { for ( const [ x, z, yaw ] of [ [ 1.03, 2.62, 1.53 ], [ 1.05, 2.1, 1.6 ] ] ) kit.at( [ x, ROOF, z ], { yaw }, () => { kit.crate( 0.46, 0.13, 0.3, { mat: 'paint', burns: false } ); kit.tube( [ [ 0, 0.01, - 0.17 ], [ 0, 0.137, - 0.165 ], [ 0, 0.137, 0.165 ], [ 0, 0.01, 0.17 ] ], 0.012, { round: 0.015, flat: true, seg: 4, mat: 'webbing', lod: 1 } ); } ); } );   // ammunition boxes, strapped down
		kit.maybe( 0.4, () => kit.at( [ - 0.98, ROOF, 1.95 ], { yaw: - 1.4 }, () => kit.bag( 0.5, 0.105, 0.34, { mat: 'tarp', seed: 7 } ) ) );

	} );

}

/** Upper sides: firing ports, covers, number. */
function sides( kit ) {

	const plate = ( w, h, r ) => rounded( { a: - w / 2, b: w / 2, lo: - h / 2, hi: h / 2, r }, 0, [], 3 );
	kit.on( 'hull', () => {

		for ( const s of [ 1, - 1 ] ) kit.stand( [ s * sideX( 1.4 ), 1.4, - 0.42 ], [ s * SIDE[ 0 ], SIDE[ 1 ], 0 ], () => kit.number( 3, 0.2, { mat: 'number', lod: 2 } ), UP );
		kit.both( () => {

			const on = ( y, z, fn ) => kit.stand( [ sideX( y ), y, z ], SIDE, fn, UP );
			for ( const z of [ - 1.3, 0.92 ] ) on( 1.39, z, () => { kit.prism( 'y', plate( 0.31, 0.19, 0.05 ), - 0.004, 0.01, { bevel: 0.004, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.bolt( [ x, 0.01, 0 ], UP, 0.01 ); } );
			// firing ports: a cushion-shaped cover on a hinge, black rubber round its edge
			for ( const z of [ 1.62, 2.14, 2.66 ] ) on( 1.36, z, () => { kit.prism( 'y', plate( 0.225, 0.205, 0.062 ), - 0.004, 0.009, { mat: 'black', bevel: 0, cell: 0, open: [ 'bottom' ], lod: 2 } ); kit.prism( 'y', plate( 0.19, 0.17, 0.05 ), 0.004, 0.026, { bevel: 0.008, cell: 0, open: [ 'bottom' ], lod: 1 } ); kit.lathe( [ [ 0.022, 0.05 ], [ 0.036, 0.04 ], [ 0.04, 0 ] ], { axis: 'y', cell: 0, lod: 0 } ); kit.box( [ 0.05, 0.004, - 0.022 ], [ 0.14, 0.034, 0.022 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.hinge( [ 0.135, 0.022, - 0.04 ], [ 0.135, 0.022, 0.04 ], 0.012, 3 ); } );
			// step behind the bow, tie-down rings under the roof edge
			on( 1.42, - 1.72, () => kit.eye( [ 0, 0, 0 ], UP, 0.035, 0.01, [ 1, 0, 0 ] ) ); on( 1.47, 0.5, () => kit.eye( [ 0, 0, 0 ], UP, 0.035, 0.01, [ 1, 0, 0 ] ) ); on( 1.47, 2.95, () => kit.eye( [ 0, 0, 0 ], UP, 0.035, 0.01, [ 1, 0, 0 ] ) );
			kit.box( [ sideX( 1.542 ) - 0.004, 1.538, - 1.2 ], [ sideX( 1.542 ) + 0.007, 1.55, 3.2 ], { bevel: 0, cell: 0, open: [ 'left' ], lod: 0 } );

		} );

	} );

}

// ---------------------------------------------------------------- turret

function turret( def, kit ) {

	const own = p => ! /^(port_|hatch_|cupola|bpk_|post)/.test( p.id ), h = 0.38;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.9, at: [ - 0.36, h + 0.03, 0.44 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.9, at: [ 0.36, 0.53, 0.42 ] } );
	for ( const id of [ 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	kit.on( 'turret', () => {

		kit.armour( own, { bevel: 0.014, smooth: 34, cell: 0.2, lod: 3 } ); kit.armour( p => /^hatch_/.test( p.id ), { bevel: 0, from: 3, lod: 3 } );
		kit.cavity( [ - 0.55, - 0.9, - 0.2 ], [ 0.54, 0.36, 0.42 ], { open: [ 'top', 'bottom' ] } );
		// bolted plates that thicken the front, a rail at their foot
		for ( const s of [ 1, - 1 ] ) kit.onPlate( s > 0 ? 'front_r' : 'front_l', ( w, l ) => { const k = s, q = ( x, z ) => [ k * x, z ]; kit.prism( 'y', [ q( - 0.17, - l / 2 + 0.03 ), q( 0.12, - l / 2 + 0.03 ), q( 0.34, l / 2 - 0.05 ), q( - 0.33, l / 2 - 0.05 ) ], - 0.004, 0.018, { bevel: 0.005, open: [ 'bottom' ], cell: 0, lod: 2 } ); for ( const [ x, z ] of [ [ - 0.13, - 0.17 ], [ 0.09, - 0.17 ], [ - 0.26, 0.13 ], [ 0.0, 0.14 ], [ 0.25, 0.13 ] ] ) kit.bolt( [ k * x, 0.018, z ], UP, 0.017, { lod: 1 } ); } );
		for ( const s of [ 1, - 1 ] ) kit.onPlate( s > 0 ? 'cheek_r' : 'cheek_l', ( w, l ) => { kit.prism( 'y', [ [ - 0.11, - l / 2 + 0.04 ], [ 0.11, - l / 2 + 0.04 ], [ 0.18, l / 2 - 0.06 ], [ - 0.18, l / 2 - 0.06 ] ], - 0.004, 0.018, { bevel: 0.005, open: [ 'bottom' ], cell: 0, lod: 2 } ); for ( const [ x, z ] of [ [ - 0.07, - 0.17 ], [ 0.07, - 0.17 ], [ - 0.12, 0.13 ], [ 0.12, 0.13 ] ] ) kit.bolt( [ x, 0.018, z ], UP, 0.017, { lod: 1 } ); } );
		for ( const s of [ - 1, 1 ] ) kit.eye( [ s * 0.63, 0.33, - 0.28 ], [ s * 0.6, 0.7, - 0.4 ], 0.035, 0.012 );
		// gunner: lid, two blocks, sight in its housing
		kit.at( [ - 0.36, h, 0.2 ], () => kit.hatch( 0.215, { h: 0.034, dome: 0.016, collar: 0.032, hinges: 2, bone: 'hatch_gunner' } ) ); kit.periscope( [ - 0.62, h - 0.004, - 0.02 ], 0.7, { w: 0.15, h: 0.075, d: 0.1 } ); kit.periscope( [ - 0.16, h - 0.004, - 0.16 ], - 0.1, { w: 0.13, h: 0.07, d: 0.1 } );
		kit.piece( 'bpk', () => kit.with( { flex: p => clamp( ( p[ 1 ] - 0.36 ) / 0.2, 0, 1 ) }, () => sight( kit ) ) );
		// hole in the roof with a torn rim, plugs of the sight
		kit.stump( 'bpk', () => { kit.patch( [ [ - 0.53, 0.384, - 0.13 ], [ - 0.27, 0.384, - 0.13 ], [ - 0.27, 0.384, - 0.39 ], [ - 0.53, 0.384, - 0.39 ] ], UP, { mat: 'inside', lod: 2 } ); ragged( kit, [ - 0.54, 0.382, - 0.12 ], [ - 0.54, 0.382, - 0.4 ], [ - 0.5, 0.3, 0 ], UP, { deep: 0.05, n: 5, seed: 3 } ); ragged( kit, [ - 0.26, 0.382, - 0.4 ], [ - 0.26, 0.382, - 0.12 ], [ 0.5, 0.3, 0 ], UP, { deep: 0.05, n: 5, seed: 6 } ); wires( kit, [ - 0.4, 0.385, - 0.26 ], [ 0.3, 1, - 0.4 ], { n: 4, long: 0.24, spread: 0.05, seed: 8 } ); } );
		cupola( kit );
		// drum light on a bracket right of the gun, turned with it by a rod
		kit.stump( 'light_gun', () => { kit.box( [ 0.42, 0.14, - 0.62 ], [ 0.52, 0.2, - 0.56 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); wires( kit, [ 0.47, 0.19, - 0.62 ], [ 0.2, 0.4, - 1 ], { n: 2, long: 0.2, seed: 4 } ); } );
		kit.piece( 'light_gun', () => kit.at( [ 0.47, 0.335, - 0.72 ], () => { drum( kit, 0.105 ); kit.prism( 'x', [ [ - 0.02, - 0.1 ], [ 0.05, - 0.1 ], [ 0.13, - 0.16 ], [ 0.0, - 0.19 ] ], - 0.05, 0.05, { bevel: 0.006, cell: 0, lod: 1 } ); kit.tube( [ [ - 0.09, 0, 0.03 ], [ - 0.2, 0.0, 0.05 ], [ - 0.3, - 0.02, 0.16 ] ], 0.013, { seg: 7, lod: 1 } ); } ) );
		// smoke tubes in a fan along each side
		kit.both( s => { kit.stump( 'smoke_' + R( s ), () => { feet( kit, [ [ 0.9, 0.12, - 0.02 ], [ 0.86, 0.12, 0.17 ], [ 0.83, 0.12, 0.34 ] ], [ 0.82, 0.57, 0 ], { w: 0.05 } ); wires( kit, [ 0.88, 0.13, 0.08 ], [ 1, 0.4, 0 ], { n: 3, long: 0.15, spread: 0.11, seed: 9 } ); } ); kit.piece( 'smoke_' + R( s ), () => {

			tubes( kit, [ [ 0.985, 0.135, - 0.02, - 0.5, 0.78 ], [ 0.955, 0.135, 0.17, - 0.62, 0.78 ], [ 0.915, 0.135, 0.36, - 0.76, 0.78 ] ], 0.046, 0.27 );
			kit.tube( [ [ 0.97, 0.1, - 0.1 ], [ 0.945, 0.1, 0.17 ], [ 0.88, 0.1, 0.45 ] ], 0.02, { seg: 6, lod: 1 } ); for ( const [ x, z ] of [ [ 0.9, - 0.02 ], [ 0.85, 0.34 ] ] ) kit.box( [ x - 0.06, 0.08, z - 0.02 ], [ x + 0.07, 0.115, z + 0.02 ], { bevel: 0.004, cell: 0, lod: 0 } );

		} ); } );
		// stern of the turret: straps for the tarpaulin, junction box, tarpaulin on most vehicles
		kit.onPlate( 'back', ( w, l ) => { for ( const x of [ - 0.24, - 0.08, 0.08, 0.24 ] ) { kit.box( [ x - 0.012, - 0.002, - l / 2 + 0.02 ], [ x + 0.012, 0.006, l / 2 - 0.02 ], { mat: 'webbing', bevel: 0, cell: 0, lod: 0 } ); kit.box( [ x - 0.018, 0.002, - 0.02 ], [ x + 0.018, 0.012, 0.02 ], { mat: 'steel', bevel: 0.003, cell: 0, lod: 0 } ); } } );
		kit.maybe( 0.7, () => kit.stand( [ 0, 0.09, 0.93 ], [ 0, 0.5, 0.87 ], () => kit.tarpRoll( 1.0, 0.11, { mat: 'tarp', seed: 11, cords: 4 } ), UP ) );
		kit.maybe( 0.5, () => { for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.74, 0.2, 0.68 ], { yaw: - s * 0.7 }, () => kit.bag( 0.34, 0.2, 0.2, { mat: 'canvas', seed: 4 + s } ) ); } );

	} );
	whip( kit, 'whip_l', [ - 0.5, 0.35, 0.62 ], 2.4 ); whip( kit, 'whip_r', [ 0.5, 0.35, 0.62 ], 2.4 );

}

/** Smoke tubes with plum-black caps: [ x, y, z, yaw, pitch ] of each foot. Far away one closed cylinder. */
export function tubes( kit, list, r, length ) {

	for ( const [ x, y, z, yaw, pitch ] of list ) kit.at( [ x, y, z ], { yaw, pitch }, () => kit.stamp( 'smoke tube', () => {

		kit.lathe( [ [ 0.02, 0 ], [ 0.02, r * 0.75 ], [ 0, r * 0.9 ], [ 0.05 - length, r * 0.9 ] ], { cell: 0, lod: 1 } );
		kit.lathe( [ [ 0.08 - length, r * 0.92 ], [ 0.075 - length, r * 1.12 ], [ 0.008 - length, r * 1.14 ], [ - length, r * 1.04 ], [ - length, r * 0.84 ], [ 0.007 - length, r * 0.8 ], [ 0.007 - length, 0 ] ], { mat: 'cap', crease: 40, cell: 0, lod: 1 } );
		kit.lathe( [ [ 0.02, 0 ], [ 0.02, r ], [ - length, r ], [ - length, 0 ] ], { mat: 'cap', cell: 0, from: 2, lod: 2 } );

	} ) );

}

/** Six corners round the origin, x-z. */
export const hexagon = r => [ 0, 1, 2, 3, 4, 5 ].map( i => [ Math.cos( i * TAU / 6 ) * r, Math.sin( i * TAU / 6 ) * r ] );

/** Round searchlight: drum with a rim and dark glass, looking along -z. */
export function drum( kit, r ) {

	kit.lathe( [ [ 0.12, 0 ], [ 0.12, r * 0.6 ], [ 0.09, r * 0.92 ], [ - 0.02, r * 0.96 ], [ - 0.025, r * 1.08 ], [ - 0.055, r * 1.08 ], [ - 0.058, r * 0.95 ], [ - 0.04, r * 0.92 ] ], { mat: 'dark', cell: 0, lod: 3 } ); kit.lathe( [ [ - 0.042, r * 0.93 ], [ - 0.046, 0 ] ], { mat: 'glass', face: - 1, cell: 0, lod: 2 } );
	for ( const x of [ - 0.4, 0.4 ] ) kit.rod( [ x * r, - r * 0.93, - 0.05 ], [ x * r, r * 0.93, - 0.05 ], 0.006, { seg: 5, lod: 0, mat: 'dark' } );

}

/** Gunner's sight: armoured housing with a window and a raised flap. */
function sight( kit ) {

	kit.polys( [ { v: [ [ - 0.56, 0.34, - 0.1 ], [ - 0.24, 0.34, - 0.1 ], [ - 0.24, 0.56, - 0.1 ], [ - 0.56, 0.56, - 0.1 ] ] }, { v: [ [ - 0.56, 0.56, - 0.1 ], [ - 0.24, 0.56, - 0.1 ], [ - 0.24, 0.56, - 0.42 ], [ - 0.56, 0.56, - 0.42 ] ] }, { v: [ [ - 0.56, 0.34, - 0.42 ], [ - 0.56, 0.34, - 0.1 ], [ - 0.56, 0.56, - 0.1 ], [ - 0.56, 0.56, - 0.42 ] ] }, { v: [ [ - 0.24, 0.34, - 0.1 ], [ - 0.24, 0.34, - 0.42 ], [ - 0.24, 0.56, - 0.42 ], [ - 0.24, 0.56, - 0.1 ] ] },
		{ v: [ [ - 0.24, 0.34, - 0.42 ], [ - 0.56, 0.34, - 0.42 ], [ - 0.56, 0.385, - 0.42 ], [ - 0.24, 0.385, - 0.42 ] ] }, { v: [ [ - 0.24, 0.385, - 0.42 ], [ - 0.56, 0.385, - 0.42 ], [ - 0.56, 0.56, - 0.42 ], [ - 0.24, 0.56, - 0.42 ] ] } ], { bevel: 0.012, cell: 0, lod: 3 } );
	kit.stand( [ - 0.4, 0.468, - 0.42 ], [ 0, 0, - 1 ], () => kit.window( 0.2, 0.115, { rim: 0.022, deep: 0.02 } ), UP );
	kit.box( [ - 0.565, 0.545, - 0.47 ], [ - 0.235, 0.565, - 0.3 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.boltRow( [ - 0.53, 0.56, - 0.13 ], [ - 0.27, 0.56, - 0.13 ], 3, UP, 0.012 ); kit.hinge( [ - 0.5, 0.57, - 0.3 ], [ - 0.3, 0.57, - 0.3 ], 0.012, 3 );
	// infrared lamp with two round eyes on the housing's outer side
	kit.at( [ - 0.66, 0.5, - 0.16 ], () => { drum( kit, 0.075 ); kit.box( [ 0.05, - 0.07, 0.02 ], [ 0.12, - 0.03, 0.08 ], { bevel: 0.005, cell: 0, lod: 1 } ); kit.rod( [ 0, - 0.16, 0.04 ], [ 0, - 0.05, 0.04 ], 0.018 ); } );

}

/** Commander: ring with vision blocks, day and night sight in front, searchlight over it. */
function cupola( kit ) {

	kit.at( [ 0.36, 0.38, 0.2 ], () => {

		kit.lathe( [ [ - 0.01, 0.268 ], [ 0.03, 0.268 ], [ 0.045, 0.256 ], [ 0.11, 0.254 ], [ 0.12, 0.244 ], [ 0.12, 0.2 ], [ 0.1, 0.196 ] ], { axis: 'y', lod: 2 } ); kit.prism( 'y', hexagon( 0.262 ), - 0.01, 0.13, { from: 3, lod: 3 } );
		kit.at( [ 0, 0.112, 0 ], () => kit.hatch( 0.185, { h: 0.03, dome: 0.018, collar: 0.018, hinges: 2, bone: 'hatch_commander' } ) );
		for ( const yaw of [ 0.95, - 0.95 ] ) kit.at( [ - Math.sin( yaw ) * 0.235, 0.075, - Math.cos( yaw ) * 0.235 ], { yaw }, () => kit.periscope( [ 0, 0, 0 ], 0, { w: 0.14, h: 0.09, d: 0.1 } ) );
		kit.prism( 'x', [ [ - 0.14, 0.08 ], [ - 0.14, 0.12 ], [ - 0.29, 0.13 ], [ - 0.3, 0.25 ], [ - 0.2, 0.27 ], [ - 0.13, 0.2 ] ], - 0.085, 0.085, { bevel: 0.01, cell: 0, lod: 3 } ); kit.stand( [ 0, 0.19, - 0.296 ], [ 0, 0, - 1 ], () => kit.window( 0.12, 0.07, { rim: 0.014, deep: 0.014 } ), UP );
		kit.stump( 'light_cmd', () => { for ( const s of [ - 1, 1 ] ) kit.rod( [ s * 0.09, 0.2, - 0.16 ], [ s * 0.1, 0.27, - 0.15 ], 0.011, { seg: 5, lod: 1 } ); wires( kit, [ 0, 0.24, - 0.17 ], [ 0, 1, - 0.5 ], { n: 2, long: 0.16, seed: 5 } ); } );
		kit.piece( 'light_cmd', () => kit.at( [ 0, 0.38, - 0.19 ], () => { drum( kit, 0.098 ); for ( const s of [ - 1, 1 ] ) kit.tube( [ [ s * 0.09, - 0.17, 0.03 ], [ s * 0.112, - 0.05, 0.03 ], [ s * 0.105, 0.005, 0.03 ] ], 0.011, { seg: 6, lod: 1 } ); } ) );

	} );

}

/** Canvas between mount and barrel: starts behind the sloping face of the mount, z = front( y ), hangs in folds and is gathered at z1. root, end = middle x, y and half width, half height; square = exponent of the outline, 1 = round. */
export function cloth( kit, { root, end, front, z1, square } ) {

	const pw = ( c, e ) => Math.sign( c ) * Math.abs( c ) ** e, mix = ( a, b, k ) => a + ( b - a ) * k, at = ( t, k, fold ) => { const e = mix( square[ 0 ], square[ 1 ], k ); return [ mix( root[ 0 ], end[ 0 ], k ) + pw( Math.cos( t ), e ) * ( mix( root[ 2 ], end[ 2 ], k ) + fold ), mix( root[ 1 ], end[ 1 ], k ) + pw( Math.sin( t ), e ) * ( mix( root[ 3 ], end[ 3 ], k ) + fold ) ]; };
	kit.with( { mat: 'canvas', burns: true }, () => {

		kit.skin( ( u, v ) => { const t = v * TAU, w = Math.sin( u * Math.PI ), [ x, y ] = at( t, u ** 0.7, 0.014 * Math.sin( u * 16 + 1.4 * Math.sin( t * 3 ) ) * w ), z0 = front( at( t, 0, 0 )[ 1 ] ) + 0.03; return [ x, y - 0.015 * w, mix( z0, z1, u ) ]; }, [ 9, 24 ], 0.8, { wrapV: true, lod: 2 } );
		kit.prism( 'z', Array.from( { length: 16 }, ( _, i ) => at( i * TAU / 16, 1, 0.003 ) ), z1 - 0.006, z1 + 0.014, { bevel: 0.005, cell: 0, lod: 2 } );

	} );

}

/** Mask with its canvas, coaxial machine gun, barrel of the 2A42 on a bone of its own; muzzles from the definition. Shapes only. */
function gun( def, kit ) {

	const Z = def.weapons.find( w => w.id === '2a42' ).muzzles[ 0 ][ 2 ], C = def.weapons.find( w => w.id === 'pkt' ).muzzles[ 0 ];
	kit.bone( 'barrel', { frame: 'turret_gun', kind: 'recoil', weapon: '2a42', stroke: 0.06 } ); kit.bone( 'coax', { frame: 'turret_gun', kind: 'recoil', weapon: 'pkt', stroke: 0.012 } );
	kit.on( 'turret_gun', () => {

		kit.armour( () => true, { bevel: 0.014, cell: 0.12, lod: 3 } );
		cloth( kit, { root: [ 0, 0.005, 0.15, 0.158 ], end: [ 0, 0, 0.074, 0.074 ], front: y => - 0.204 - ( 0.178 - y ) * 0.969, z1: - 0.75, square: [ 0.55, 1 ] } );
		kit.stand( [ 0, 0.002, - 0.3745 ], [ 0, 0.696, - 0.718 ], () => { for ( const s of [ - 1, 1 ] ) kit.boltRow( [ s * 0.135, 0, - 0.2 ], [ s * 0.135, 0, 0.2 ], 5, UP, 0.01 ); }, UP );

	} );
	kit.on( 'barrel', () => kit.with( { mat: 'dark', heat: { barrel: p => 1.05 + p[ 2 ] * 0.2 } }, () => {

		// cradle: a deep channel round the root of the barrel
		kit.prism( 'x', [ [ - 0.3, - 0.075 ], [ - 1.02, - 0.06 ], [ - 1.1, - 0.03 ], [ - 1.1, 0.045 ], [ - 1.02, 0.06 ], [ - 0.3, 0.07 ] ], - 0.052, 0.052, { bevel: 0.01, lod: 2, cell: 0.2 } ); kit.box( [ - 0.058, - 0.04, - 0.98 ], [ 0.058, 0.03, - 0.86 ], { bevel: 0.006, cell: 0, lod: 1 } );
		kit.barrel( [ [ - 0.3, 0.05 ], [ - 1.08, 0.046 ], [ - 1.16, 0.036 ], [ - 1.5, 0.033 ], [ Z + 0.2, 0.027 ], [ Z + 0.19, 0.04 ], [ Z + 0.02, 0.042 ], [ Z, 0.036 ] ], 0.015, { seg: 16 } ); kit.rod( [ 0, 0, - 0.4 ], [ 0, 0, Z ], 0.06, { seg: 12, from: 3, lod: 3 } );   // far away the needle would fall between the pixels
		// muzzle brake: two pairs of side slots
		for ( const z of [ Z + 0.145, Z + 0.075 ] ) kit.box( [ - 0.0425, - 0.013, z - 0.02 ], [ 0.0425, 0.013, z + 0.02 ], { mat: 'inside', bevel: 0, cell: 0, lod: 0 } );

	} ) );
	kit.on( 'coax', () => kit.at( [ C[ 0 ], C[ 1 ], 0 ], () => kit.with( { mat: 'dark', heat: { barrel: 0.3 } }, () => kit.lathe( [ [ - 0.25, 0.026 ], [ C[ 2 ] + 0.12, 0.024 ], [ C[ 2 ] + 0.11, 0.016 ], [ C[ 2 ] + 0.06, 0.017 ], [ C[ 2 ], 0.023 ], [ C[ 2 ], 0.009 ], [ C[ 2 ] + 0.05, 0 ] ], { cell: 0, seg: 12, lod: 1 } ) ) ) );

}

/** Missile in its tube on the post in the middle of the roof. */
function missile( kit ) {

	kit.piece( 'konkurs', { frames: [ 'launcher', 'launcher_gun' ] } );
	kit.on( 'turret', () => {

		kit.at( [ 0, 0, 0.3 ], () => { kit.lathe( [ [ 0.374, 0.105 ], [ 0.402, 0.105 ], [ 0.412, 0.062 ], [ 0.6, 0.056 ], [ 0.61, 0.07 ], [ 0.64, 0.07 ], [ 0.645, 0 ] ], { axis: 'y', cell: 0, lod: 3 } ); kit.boltRing( [ 0, 0.402, 0 ], UP, 0.086, 8, 0.009 ); } );
		// one leg of the fork and the plug of the missile stay on the post
		kit.stump( 'konkurs', () => kit.at( [ 0, 0.38, 0.3 ], () => { kit.prism( 'x', [ [ - 0.06, 0.24 ], [ 0.06, 0.24 ], [ 0.03, 0.33 ], [ - 0.01, 0.29 ], [ - 0.045, 0.35 ] ], 0.104, 0.122, { mat: 'dark', bevel: 0, cell: 0, lod: 2 } ); ragged( kit, [ - 0.115, 0.262, - 0.05 ], [ - 0.115, 0.262, 0.05 ], [ - 0.3, 1, 0 ], [ - 1, 0, 0 ], { deep: 0.06, n: 4, seed: 7 } ); wires( kit, [ 0, 0.27, 0.03 ], [ - 0.7, 1, 0.5 ], { n: 3, long: 0.26, seed: 12 } ); } ) );

	} );
	kit.on( 'launcher', () => {

		// fork that carries the cradle, hand wheels, guard rail
		for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.06, 0.22 ], [ 0.06, 0.22 ], [ 0.04, 0.39 ], [ - 0.04, 0.39 ] ], s * 0.105, s * 0.125, { bevel: 0.005, cell: 0, lod: 2 } ); kit.box( [ - 0.125, 0.235, - 0.06 ], [ 0.125, 0.262, 0.06 ], { bevel: 0.006, cell: 0, lod: 2 } );
		kit.rod( [ - 0.15, 0.36, 0 ], [ 0.15, 0.36, 0 ], 0.022, { seg: 10 } );

	} );
	kit.on( 'launcher_gun', () => {

		kit.box( [ - 0.055, - 0.105, - 0.36 ], [ 0.055, - 0.08, 0.4 ], { bevel: 0.006, cell: 0, lod: 1 } );
		kit.lathe( [ [ 0.66, 0 ], [ 0.66, 0.088 ], [ 0.62, 0.094 ], [ 0.36, 0.094 ], [ 0.32, 0.08 ], [ - 0.56, 0.08 ], [ - 0.57, 0.09 ], [ - 0.64, 0.092 ], [ - 0.66, 0.084 ], [ - 0.66, 0 ] ], { lod: 3 } );
		for ( const z of [ - 0.34, - 0.02, 0.28 ] ) kit.lathe( [ [ z + 0.018, 0.078 ], [ z + 0.016, 0.09 ], [ z - 0.016, 0.09 ], [ z - 0.018, 0.078 ] ], { lod: 1, mat: 'dark', cell: 0 } );
		kit.box( [ - 0.02, 0.078, - 0.3 ], [ 0.02, 0.1, 0.22 ], { bevel: 0.004, cell: 0, lod: 1 } );

	} );

}

// ---------------------------------------------------------------- running gear

/** Six pressed wheels with twelve petals, drive wheel in front, spoked idler, three rollers, narrow steel track. */
function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, teeth = teethOf( def ), arm = 0.32, X = 0.122, rim = 0.277;
	const place = ( list, name, spec, draw ) => list.forEach( ( w, i ) => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = \`\${ name }_\${ i }\`; kit.bone( n, { side: s, at, ...spec( w, i ) } ); kit.on( n, () => kit.at( at, () => kit.hand( s, () => kit.stamp( name, () => draw( w ) ) ) ) ); } );
	place( def.wheels, 'wheel', ( w, i ) => ( { kind: 'wheel', wheel: i, r: w.tyre, rubber: w.tyre - rim } ), w => wheel( kit, X, w.tyre, rim ) );
	place( def.sprocket, 'sprocket', () => ( { kind: 'sprocket' } ), () => star( kit, { R: teeth * P / TAU, teeth, X: W * 0.36 } ) );
	place( def.idler, 'idler', w => ( { kind: 'roll', r: w.r } ), w => star( kit, { R: w.r, X: 0.1 } ) );
	place( def.returnRollers, 'roller', w => ( { kind: 'roll', r: w.r } ), w => kit.roller( { r: w.r, width: 0.2, mat: 'wheel' } ) );
	def.wheels.forEach( ( w, i ) => {

		const s = Math.sign( w.x ), x = w.x - s * W * 0.42, piv = [ x - s * 0.04, w.y + 0.16, w.z + arm ]; kit.bone( \`arm_\${ i }\`, { kind: 'arm', wheel: i, reach: - arm, at: piv } );
		kit.on( \`arm_\${ i }\`, () => kit.with( { mat: 'low', ao: 0.5, heat: { tracks: 0.35 }, cap: 1 }, () => { kit.rod( [ piv[ 0 ] - s * 0.05, piv[ 1 ], piv[ 2 ] ], [ piv[ 0 ] + s * 0.06, piv[ 1 ], piv[ 2 ] ], 0.068, { seg: 12 } ); kit.tube( [ piv, [ x, w.y, w.z ] ], 0.045, { seg: 6 } ); kit.rod( [ x - s * 0.03, w.y, w.z ], [ x + s * 0.1, w.y, w.z ], 0.05, { seg: 10 } ); } ) );

	} );
	kit.track( { teeth, thick: def.dims.trackThickness, link: () => link( kit, W, P ) } );
	kit.on( 'hull', () => kit.both( () => kit.with( { mat: 'low', heat: { tracks: 0.2 } }, () => {

		// shock absorbers at the first two and the last wheel, stops between them, roots of rollers, final drive
		for ( const [ z, d ] of [ [ - 1.48, 0.2 ], [ - 0.82, 0.2 ], [ 1.95, - 0.22 ] ] ) { kit.rod( [ 1.18, 0.5, z ], [ 1.16, 0.74, z + d * 0.5 ], 0.028, { seg: 8, lod: 1, mat: 'steel' } ); kit.rod( [ 1.165, 0.68, z + d * 0.4 ], [ 1.15, 1.03, z + d ], 0.047, { seg: 10, lod: 1 } ); }
		for ( const w of def.wheels ) if ( w.x > 0 ) kit.box( [ 1.095, 0.72, w.z - 0.05 ], [ 1.17, 0.8, w.z + 0.05 ], { bevel: 0.01, cell: 0, lod: 1 } );
		for ( const w of def.returnRollers ) if ( w.x > 0 ) kit.rod( [ 1.09, w.y, w.z ], [ 1.24, w.y, w.z ], 0.04, { seg: 9, lod: 1 } );
		const g = def.sprocket[ 0 ]; kit.at( [ 1.09, g.y, g.z ], () => { kit.lathe( [ [ - 0.01, 0.23 ], [ 0.02, 0.23 ], [ 0.05, 0.19 ], [ 0.08, 0.15 ], [ 0.1, 0 ] ], { axis: 'x', lod: 1, cell: 0 } ); kit.boltRing( [ 0.02, 0, 0 ], [ 1, 0, 0 ], 0.21, 10, 0.012 ); } );
		const q = def.idler[ 0 ]; kit.rod( [ 1.09, q.y, q.z ], [ 1.22, q.y, q.z ], 0.06, { seg: 10, lod: 1 } ); kit.box( [ 1.09, q.y - 0.05, q.z - 0.3 ], [ 1.15, q.y + 0.05, q.z ], { bevel: 0.012, cell: 0, lod: 1 } );

	} ) ) );

}

/** Road wheel turning about x, X = half its width: two thin tyres, a shallow dish with twelve pressed petals, cap with six nuts and a red plug. */
function wheel( kit, X, r, rim ) {

	const w = X - 0.026, c = 0.01, turn = { axis: 'x', cell: 0 }, n = 12;
	kit.with( { spins: true, ao: 0.85, heat: { tracks: 0.85 }, mat: 'rubber', burns: true }, () => { for ( const s of [ 1, - 1 ] ) { const a = s > 0 ? X - w : - X, b = a + w; kit.lathe( [ [ b - 0.002, rim ], [ b, r - c ], [ b - c, r ], [ a + c, r ], [ a, r - c ], [ a + 0.002, rim ] ], { ...turn, lod: s > 0 ? 3 : 1 } ); } } );
	// radius, depth from the outer edge, share of the hollow between the petals
	const ring = [ [ rim + 0.002, 0.004, 0 ], [ 0.262, 0.005, 0 ], [ 0.254, 0.02, 0 ], [ 0.243, 0.024, 0 ], [ 0.228, 0.026, 1 ], [ 0.13, 0.032, 1 ], [ 0.113, 0.032, 0 ], [ 0.094, 0.032, 0 ] ], cut = [ 0, 0.15, 0.27, 0.73, 0.85 ], hollow = [ 0, 0, 1, 1, 0 ];
	const skin = ( rows, cols, lod ) => { const nv = n * cols.length; kit.levels( 1, { from: lod, lod, mat: 'wheel' }, () => {

		const id = [], at = ( i, j ) => { const [ q, d, k ] = ring[ rows[ clamp( i, 0, rows.length - 1 ) ] ], m = ( j + nv ) % nv, e = cols[ m % cols.length ], t = ( Math.floor( m / cols.length ) + cut[ e ] ) / n * TAU; return [ X - d - 0.013 * k * hollow[ e ], Math.cos( t ) * q, - Math.sin( t ) * q ]; };
		for ( let i = 0; i < rows.length; i ++ ) { id.push( [] ); for ( let j = 0; j < nv; j ++ ) { const a = sub( at( i + 1, j ), at( i - 1, j ) ), b = sub( at( i, j + 1 ), at( i, j - 1 ) ); id[ i ].push( kit.sink.v( at( i, j ), [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], i === 0 ? 0.8 : hollow[ cols[ j % cols.length ] ] ? 0 : 0.35, hollow[ cols[ j % cols.length ] ] * ring[ rows[ i ] ][ 2 ] * 0.9 ) ); } }
		for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let j = 0; j < nv; j ++ ) { const k = ( j + 1 ) % nv; kit.sink.t( id[ i ][ j ], id[ i + 1 ][ j ], id[ i + 1 ][ k ] ); kit.sink.t( id[ i ][ j ], id[ i + 1 ][ k ], id[ i ][ k ] ); }

	} ); };
	kit.with( { spins: true, ao: 0.9, heat: { tracks: 0.6 }, mat: 'wheel' }, () => {

		skin( [ 0, 1, 2, 3, 4, 5, 6, 7 ], [ 0, 1, 2, 3, 4 ], 0 ); skin( [ 0, 2, 4, 5, 7 ], [ 0, 2, 3 ], 1 ); kit.lathe( [ [ X - 0.004, rim ], [ X - 0.028, 0.24 ], [ X - 0.034, 0 ] ], { ...turn, from: 2, lod: 3, face: 1 } );
		for ( const [ p, q, face ] of [ [ 0.024, 0.05, - 1 ], [ - 0.024, - 0.05, 1 ], [ 0.004 - X, 0.04 - X, - 1 ] ] ) kit.lathe( [ [ p, rim + 0.003 ], [ q, 0 ] ], { ...turn, lod: 1, face } );
		kit.lathe( [ [ X - 0.034, 0.098 ], [ X - 0.012, 0.094 ], [ X - 0.008, 0.086 ], [ X - 0.008, 0.062 ], [ X + 0.02, 0.056 ], [ X + 0.028, 0.044 ], [ X + 0.028, 0 ] ], { ...turn, crease: 34, lod: 2, face: 1 } ); kit.boltRing( [ X - 0.008, 0, 0 ], [ 1, 0, 0 ], 0.074, 6, 0.0095, { washer: false } );
		kit.lathe( [ [ X + 0.03, 0.017 ], [ X + 0.034, 0 ] ], { ...turn, mat: 'red', face: 1, lod: 0 } );

	} );

}

/** Closed profile of a ring on the outer ( s = 1 ) or, mirrored and run the other way round, on the inner side of a wheel. */
export const hoop = ( s, p ) => s > 0 ? p : p.map( ( [ x, r ] ) => [ - x, r ] ).reverse();

/** Wheel cut out to a star of six spokes: the drive wheel with teeth, the idler without. R = pitch radius or tread. */
export function star( kit, { R, X, teeth = 0 } ) {

	const t = 0.017, hub = 0.1, web = R - 0.055, o = { bevel: 0, cell: 0, lod: 1 }, pt = ( f, r ) => [ Math.cos( f * TAU ) * r, Math.sin( f * TAU ) * r ];
	kit.with( { spins: true, ao: 0.8, heat: { tracks: teeth ? 0.7 : 0.6 }, mat: 'wheel' }, () => {

		for ( const s of [ 1, - 1 ] ) {

			// rim: toothed ring or plain tread, then the spokes, each widening to both ends
			if ( teeth ) { const tooth = [ [ - 0.5, - 0.028 ], [ - 0.3, - 0.024 ], [ - 0.16, 0 ], [ - 0.07, 0.034 ], [ 0.07, 0.034 ], [ 0.16, 0 ], [ 0.3, - 0.024 ], [ 0.5, - 0.028 ] ].map( ( [ f, q ] ) => pt( f / teeth, R + q ) ); for ( let k = 0; k < teeth; k ++ ) kit.at( [ s * X, 0, 0 ], { pitch: k / teeth * TAU }, () => kit.stamp( 'tooth', () => kit.prism( 'x', [ ...tooth, pt( 0.5 / teeth, web ), pt( - 0.5 / teeth, web ) ].map( ( [ y, z ] ) => [ z, y ] ), - t, t, o ) ) ); }
			else kit.lathe( hoop( s, [ [ X + t, web ], [ X + t, R - 0.006 ], [ X + t - 0.006, R ], [ X - 0.045, R ], [ X - 0.045, web ], [ X + t, web ] ] ), { axis: 'x', cell: 0, lod: 1 } );
			kit.lathe( [ [ s * ( X + t ), R ], [ s * ( X + t ), web - 0.03 ] ], { axis: 'x', face: s, from: 2, lod: s > 0 ? 3 : 2, cell: 0 } ); kit.lathe( [ [ s * ( X - t ), web ], [ s * ( X - t ), 0 ] ], { axis: 'x', face: s, mat: 'inside', from: 2, lod: s > 0 ? 3 : 2, cell: 0 } );
			for ( let k = 0; k < 6; k ++ ) kit.at( [ 0, 0, 0 ], { pitch: k / 6 * TAU }, () => kit.stamp( \`spoke \${ teeth } \${ s }\`, () => kit.prism( 'x', [ [ - 0.055, hub - 0.02 ], [ 0.055, hub - 0.02 ], [ 0.026, ( hub + web ) / 2 ], [ 0.06, web + 0.006 ], [ - 0.06, web + 0.006 ], [ - 0.026, ( hub + web ) / 2 ] ], s * X - 0.012, s * X + 0.012, { ...o, lod: 1 } ) ) );

		}
		kit.lathe( [ [ X + t, R ], [ - X - t, R ] ], { axis: 'x', from: 2, lod: 3, cell: 0 } ); kit.lathe( [ [ X + 0.01, 0.085 ], [ - X - 0.01, 0.085 ] ], { axis: 'x', mat: 'dark', lod: 1, cell: 0 } );
		kit.lathe( [ [ X, hub + 0.012 ], [ X + 0.02, hub + 0.006 ], [ X + 0.028, 0.09 ], [ X + 0.028, 0.06 ], [ X + 0.052, 0.05 ], [ X + 0.056, 0 ] ], { axis: 'x', lod: 2, cell: 0, face: 1 } ); kit.boltRing( [ X + 0.028, 0, 0 ], [ 1, 0, 0 ], 0.076, 8, 0.01, { washer: false } );

	} );

}

/** One link: shoe with a low cleat, eyes for the pins, one guide horn. Drawn some 170 times, so nothing is round. */
function link( kit, W, P ) {

	const a = W / 2, p = P / 2, o = { mat: 'track', bevel: 0, cell: 0 };
	kit.prism( 'x', [ [ - 0.05, - 0.024 ], [ 0.05, - 0.024 ], [ 0.046, 0.004 ], [ 0.016, 0.012 ], [ 0.009, 0.032 ], [ - 0.009, 0.032 ], [ - 0.016, 0.012 ], [ - 0.046, 0.004 ] ], - a + 0.012, a - 0.012, { ...o, lod: 0 } ); kit.box( [ - a, - 0.024, - 0.052 ], [ a, 0.016, 0.052 ], { ...o, from: 1, lod: 1 } );
	for ( const [ x0, x1, z ] of [ [ - a, - 0.075, p - 0.012 ], [ 0.075, a, p - 0.012 ], [ - 0.07, 0.07, 0.012 - p ] ] ) kit.prism( 'x', [ [ z - 0.02, - 0.018 ], [ z + 0.02, - 0.018 ], [ z + 0.02, 0.016 ], [ z - 0.02, 0.016 ] ], x0, x1, { ...o, mat: 'steel', lod: 0 } );
	kit.prism( 'x', [ [ - 0.034, - 0.022 ], [ 0.034, - 0.022 ], [ 0.014, - 0.092 ], [ - 0.014, - 0.092 ] ], - 0.016, 0.016, { ...o, mat: 'steel', lod: 1 } );

}
`;export{e as default};