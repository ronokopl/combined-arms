var e=`// M2A3 Bradley in US tan: tall slab-sided hull with bolted plates and a row of skirt plates with bent handles, lamp boxes on the shoulders of the glacis, driver on the left, engine grille on the right,
// two-man turret right of the middle with the cone of a thin 25 mm gun, launcher box folded against its left side, box sight beside the gun, the commander's tall sight at the right rear,
// a ramp over the whole stern with a troop room behind it. Hull and turret bodies are the plates of the definition; the rest follows photos of vehicles without reactive tiles.
import { SCHEME, teethOf } from './plates.js';
import { TEX, sub, mad, cross, len, unit, mix, add, mul, wobble, clamp } from './kit.js';
import { ragged, wires, feet } from './scraps.js';

const UP = [ 0, 1, 0 ], RIGHT = [ 1, 0, 0 ], AHEAD = [ 0, 0, - 1 ];
/** Glacis: height above the ground at z, normal. Stern: z at a height, normal; it leans back a little. */
const glacisY = z => 1.13 + ( z + 3.087 ) * 0.4261, GLACIS = unit( [ 0, 1, - 0.4261 ] ), rearZ = y => 3.2 + ( y - 0.62 ) * 0.0615, REAR = unit( [ 0, - 0.0615, 1 ] );
/** Front of the gun shield in the gun frame. */
const shieldZ = y => - 0.416 + ( y + 0.424 ) * 0.4037, SHIELD = unit( [ 0, 0.4037, - 1 ] );
/** Ramp: hinge line, height of its upper edge, half width, and the turn that lays that edge on the ground. */
const HINGE = [ 0, 0.6, rearZ( 0.6 ) ], RAMP = { top: 1.795, w: 0.965, t: 0.07, open: 2.0 };

/** Plates the model leaves on purpose: walls of the gun port, hidden behind the shield. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^port_wall/;

export function build( def, kit ) {

	// US tan and the green of unpainted spares are those of the Abrams: same surfaces, no rows of the palette used twice
	for ( const name in SCHEME.m1a2 ) kit.surface( name, { ...SCHEME.m1a2[ name ], chip: 0.65 } );
	kit.surface( 'walk', { from: 'paint', color: [ 160, 143, 118 ], nir: 0.4, tex: TEX.GRIT, tile: 0.3, bump: 0.75, dirt: 1.15, chip: 0.7, under: [ 82, 84, 66 ] } );
	kit.surface( 'wheel', { from: 'paint', color: [ 156, 139, 114 ], nir: 0.4, dirt: 0.55, chip: 1.2, under: [ 82, 84, 66 ] } ); kit.surface( 'lip', { from: 'rubber', color: [ 30, 31, 34 ], dirt: 0.22 } );   // thick black rubber: lips of the fenders, flaps
	kit.surface( 'net', { from: 'canvas', color: [ 74, 74, 54 ], tile: 0.24, bump: 1.2, dirt: 0.3, grain: 1.6 } ); kit.surface( 'leaf', { from: 'net', color: [ 50, 56, 40 ] } ); kit.surface( 'dry', { from: 'net', color: [ 92, 82, 60 ] } );
	kit.surface( 'amber', { from: 'red', color: [ 168, 84, 22 ] } );
	kit.surface( 'ident', { from: 'paint', color: [ 136, 116, 91 ], dirt: 0.35, chip: 0.2 } );            // recognition panels: louvres in a browner tan
	kit.surface( 'room', { from: 'white', color: [ 126, 139, 114 ], nir: 0.4, dirt: 0.25, chip: 0.6, under: [ 120, 118, 108 ] } );   // sea-foam green of the troop room
	kit.surface( 'bare', { from: 'paint', color: [ 118, 112, 90 ], dirt: 0.75, chip: 2.2 } );             // what lay behind a bolted plate: less bleached, mud that ran down behind it
	kit.surface( 'coated', { from: 'glass', color: [ 14, 18, 36 ] } ); kit.surface( 'filter', { from: 'glass', color: [ 44, 14, 24 ] } );   // laser protection: sight windows look blue, vision blocks wine red
	hull( def, kit ); bow( kit ); deck( kit ); sides( def, kit ); stern( kit ); room( kit ); gear( def, kit ); turret( def, kit ); roof( def, kit ); gun( def, kit ); stowage( kit );
	// diesel at the front right, outlet on the right shoulder of the deck
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0.55, 1.75, - 1.15 ], 0.55, 0.8, 0.5 ); kit.hot( 'engine', [ 0.45, 1.35, - 2.3 ], 0.4, 0.7, 0.28 ); kit.hot( 'exhaust', [ 1.06, 1.9, - 1.17 ], 0.22, 0.4, 0.75 ); } );

}

// ---------------------------------------------------------------- helpers

const normal = v => { let n = [ 0, 0, 0 ]; for ( let i = 1; i + 1 < v.length; i ++ ) n = add( n, cross( sub( v[ i ], v[ 0 ] ), sub( v[ i + 1 ], v[ 0 ] ) ) ); return unit( n ); };
/** Convex polygon with every edge moved inwards by m. */
function inset( v, n, m ) { return v.map( ( p, i ) => { const a = cross( n, unit( sub( p, v[ ( i + v.length - 1 ) % v.length ] ) ) ), b = cross( n, unit( sub( v[ ( i + 1 ) % v.length ], p ) ) ); return mad( p, add( a, b ), m / ( 1 + a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] ) ); } ); }
/** Sheet bolted on a flat face: corners on that face, counter-clockwise from outside; a rim of bolts \`edge\` inside its border, one every \`gap\` metres. */
function sheet( kit, v, { t = 0.013, gap = 0.2, edge = 0.04, r = 0.011, shrink = 0, mat, lod = 1, bolts = true } = {} ) {

	const n = normal( v ), q = shrink ? inset( v, n, shrink ) : v; kit.plate( q.map( p => mad( p, n, t ) ), t + 0.004, { mat, bevel: 0.005, lod } );
	if ( bolts ) inset( q, n, edge ).forEach( ( p, i, b ) => { const e = b[ ( i + 1 ) % b.length ], k = Math.max( 1, Math.round( len( sub( e, p ) ) / gap ) ); for ( let j = 0; j < k; j ++ ) kit.bolt( mad( mix( p, e, j / k ), n, t ), n, r, { mat, washer: false } ); } );

}
const R = s => s > 0 ? 'r' : 'l';
/** What gives way when a piece is bent, 0 at its fixings, 1 at the free edge: skirts below, bolted plates at their corners, boxes at the end away from the wall. */
const HANGING = p => 1.05 * ( 1.12 - p[ 1 ] ) / 0.47, bolted = ( a, b ) => p => { const u = ( p[ 2 ] - ( a + b ) / 2 ) / ( b - a ) * 2, v = ( p[ 1 ] - 1.37 ) / 0.22; return 0.15 + 0.6 * u * u * Math.abs( u ) + 0.25 * v * v; };
const plateOf = ( def, id ) => def.armor.find( p => p.id === id ).verts;
/** Round-cornered outline [ [ x, y ] .. ] round ( cx, cy ), counter-clockwise. */
function oval( cx, cy, hw, hh, r, k = 5 ) { const o = []; for ( let q = 0; q < 4; q ++ ) for ( let i = 0; i <= k; i ++ ) { const a = ( q + i / k ) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : - 1, sy = q < 2 ? 1 : - 1; o.push( [ cx + sx * ( hw - r ) + Math.cos( a ) * r, cy + sy * ( hh - r ) + Math.sin( a ) * r ] ); } return o; }

/** Louvred recognition panel on a wall: w along x, h along z of a standing frame, slats leaning out at their lower edge. */
function ident( kit, w, h, n ) {

	kit.with( { mat: 'ident' }, () => {

		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * w / 2, 0, - h / 2 ], [ s * ( w / 2 - 0.022 ), 0.03, h / 2 ], { bevel: 0, lod: 1 } ); kit.box( [ - w / 2, 0, s * h / 2 ], [ w / 2, 0.03, s * ( h / 2 - 0.016 ) ], { bevel: 0, lod: 1 } ); }
		const a = w / 2 - 0.022, l = ( h - 0.032 ) / n; for ( let i = 0; i < n; i ++ ) { const z = - h / 2 + 0.016 + i * l; kit.polys( [ { v: [ [ - a, 0.004, z ], [ - a, 0.034, z + l * 0.74 ], [ a, 0.034, z + l * 0.74 ], [ a, 0.004, z ] ] }, { v: [ [ - a, 0.034, z + l * 0.74 ], [ - a, 0.002, z + l ], [ a, 0.002, z + l ], [ a, 0.034, z + l * 0.74 ] ] } ], { bevel: 0, cell: 0, lod: 1 } ); }
		kit.patch( [ [ - w / 2, 0.012, h / 2 ], [ w / 2, 0.012, h / 2 ], [ w / 2, 0.012, - h / 2 ], [ - w / 2, 0.012, - h / 2 ] ], [ 0, 0.96, - 0.28 ] );

	} );

}

/** Bent carrying handle on a wall, standing: hangs in a shallow bow between its two feet. */
function bow3( kit, w, mat ) { const q = []; for ( let i = 0; i <= 6; i ++ ) { const t = i / 6 * 2 - 1; q.push( [ t * w / 2, 0.034 - 0.012 * t * t, 0.045 * ( 1 - t * t ) ] ); } kit.tube( [ [ - w / 2, - 0.004, - 0.002 ], ...q, [ w / 2, - 0.004, - 0.002 ] ], 0.009, { seg: 5, lod: 1, mat } ); for ( const s of [ - 1, 1 ] ) kit.block( [ s * w / 2, 0.006, - 0.002 ], [ 0.05, 0.012, 0.036 ], { bevel: 0, lod: 0, mat } ); }

/** Tow eye, standing on a plate: two lugs, pin and hanging shackle, s = size. */
function towEye( kit, at, n, s, ahead ) {

	kit.stand( at, n, () => {

		for ( const x of [ - 0.045, 0.045 ] ) kit.prism( 'x', [ [ - 0.075 * s, 0 ], [ 0.075 * s, 0 ], [ 0.055 * s, 0.09 * s ], [ - 0.055 * s, 0.09 * s ] ], ( x - 0.018 ) * s, ( x + 0.018 ) * s, { bevel: 0, lod: 1 } );
		kit.rod( [ - 0.085 * s, 0.05 * s, 0 ], [ 0.085 * s, 0.05 * s, 0 ], 0.019 * s, { seg: 8, mat: 'steel', lod: 0 } );
		kit.tube( [ [ - 0.022, 0.05, 0 ], [ - 0.055, 0.09, 0.09 ], [ - 0.045, 0.1, 0.16 ], [ 0, 0.103, 0.185 ], [ 0.045, 0.1, 0.16 ], [ 0.055, 0.09, 0.09 ], [ 0.022, 0.05, 0 ] ].map( p => mul( p, s ) ), 0.017 * s, { seg: 6, lod: 1 } );

	}, ahead );

}

/** Camouflage net over a surface: at( u, v ) gives points, outside = along u x along v. Lumpy cloth, tufts of garnish, rags along the edge v = 1. */
function net( kit, at, n, size, { seed = 1, tufts = 200, rags = 40, lift = 0.03, drop = 0.2, double = false } = {} ) {

	let r = seed * 7919 + 13; const rnd = () => ( r = r * 16807 % 2147483647 ) / 2147483647, e = 0.02;
	const out = ( u, v ) => unit( cross( sub( at( Math.min( 1, u + e ), v ), at( Math.max( 0, u - e ), v ) ), sub( at( u, Math.min( 1, v + e ) ), at( u, Math.max( 0, v - e ) ) ) ) );
	const rim = t => Math.max( 0, 1 - Math.min( t, 1 - t ) * 5 ) ** 2, p = ( u, v ) => { const q = at( u + rim( u ) * 0.07 * wobble( v * 6 + seed, u * 2, 1 ), v + rim( v ) * 0.16 * wobble( u * 7, v * 2 + seed, 3 ) ), k = Math.min( 1, Math.min( u, 1 - u ) * 9 ); return mad( q, out( u, v ), lift * ( 0.3 + k * ( 0.75 + 0.6 * wobble( q[ 0 ] * 7 + seed, q[ 1 ] * 7, q[ 2 ] * 7 ) + 0.4 * wobble( q[ 0 ] * 17, q[ 1 ] * 17, q[ 2 ] * 17 + seed ) ) ) ); };
	kit.with( { mat: 'net', burns: true }, () => {

		kit.skin( p, n, size, { double, lod: 2 } );
		for ( const [ k, mat ] of [ 'leaf', 'dry', 'net' ].entries() ) kit.levels( 1, { lod: 1, mat }, l => {

			r = ( seed + k * 31 ) * 104729 + 7; const { v, t } = kit.sink, m = ( l ? 0.25 : 1 ) * [ 0.45, 0.2, 0.35 ][ k ], big = l ? 1.9 : 1;
			const leaf = ( c, nn, a, b, both ) => { const q = [ sub( sub( c, a ), b ), sub( add( c, a ), b ), add( add( c, a ), b ), add( sub( c, a ), b ) ]; for ( const s of both ? [ 1, - 1 ] : [ 1 ] ) { const e = q.map( ( w, i ) => v( mad( w, nn, i & 1 ? 0.012 : - 0.004 ), mul( nn, s ), 0.2, i > 1 ? 0.6 : 0 ) ); if ( s > 0 ) { t( e[ 0 ], e[ 1 ], e[ 2 ] ); t( e[ 0 ], e[ 2 ], e[ 3 ] ); } else { t( e[ 0 ], e[ 2 ], e[ 1 ] ); t( e[ 0 ], e[ 3 ], e[ 2 ] ); } } };
			for ( let i = 0; i < tufts * m; i ++ ) { const u = rnd(), w = rnd(), o = out( u, w ), tilt = unit( add( o, [ ( rnd() - 0.5 ) * 0.6, ( rnd() - 0.5 ) * 0.4, ( rnd() - 0.5 ) * 0.6 ] ) ), a = unit( cross( tilt, [ rnd() - 0.5, rnd() - 0.5, rnd() - 0.5 ] ) ), b = cross( tilt, a ), s = ( 0.018 + 0.022 * rnd() ) * big; leaf( mad( p( u, w ), o, 0.012 + 0.018 * rnd() ), tilt, mul( a, s ), mul( b, s * ( 0.3 + 0.25 * rnd() ) ), false ); }
			for ( let i = 0; i < rags * m; i ++ ) { const u = ( i + rnd() ) / ( rags * m ), c = p( u, 1 ), c2 = p( u > 0.97 ? u - 0.03 : u + 0.02, 1 ), a = mul( unit( sub( c2, c ) ), ( 0.014 + 0.022 * rnd() ) * big ), d = drop * ( 0.3 + 0.7 * rnd() ), down = [ ( rnd() - 0.5 ) * 0.03, - d / 2, ( rnd() - 0.5 ) * 0.03 ]; if ( len( a ) < 1e-4 ) continue; leaf( add( c, down ), unit( cross( a, down ) ), a, down, true ); }

		} );

	} );

}

// ---------------------------------------------------------------- hull

function hull( def, kit ) {

	kit.on( 'hull', () => {

		const fan = p => p[ 1 ] < 1.5 ? 0 : 0.7 * Math.exp( - ( ( ( p[ 0 ] - 1.3 ) / 0.2 ) ** 2 ) - ( ( p[ 2 ] + 1.0 ) / 0.4 ) ** 2 );
		kit.with( { soot: fan }, () => kit.armour( p => ! /^(tile|skirt|ramp|hatch)/.test( p.id ), { bevel: 0.012, cell: 0.24, lod: 3, matOf: p => /^(glacis|roof|engine|cargo)/.test( p.id ) ? 'walk' : 'paint' } ) );
		kit.cavity( [ - 1.04, 0.5, - 1.36 ], [ 1.04, 1.815, 1.4 ], { open: [ 'top' ] } );
		kit.both( () => { for ( const [ x, y, z ] of [ [ 1.352, 1.838, - 1.42 ], [ 1.53, 1.6, - 1.98 ] ] ) kit.rod( [ x, y, z ], [ x, y, 3.25 ], 0.008, { seg: 5, lod: 0, cap: false } ); } );

	} );

}

/** Everything on glacis and nose: bolted sheets, lamp boxes, fenders, housings of the final drives, tow gear, the driver's camera. */
function bow( kit ) {

	const G = ( x, z ) => [ x, glacisY( z ), z ], on = ( x, z ) => mad( G( x, z ), GLACIS, 0.013 );
	kit.on( 'hull', () => {

		// sheets with slanting joints, a narrow one along the foot
		kit.with( { mat: 'walk' }, () => {

			sheet( kit, [ G( - 0.86, - 2.66 ), G( 0.86, - 2.66 ), G( 0.86, - 2.2 ), G( 0.62, - 1.46 ), G( - 0.62, - 1.46 ), G( - 0.86, - 2.2 ) ], { gap: 0.28, r: 0.015 } );
			sheet( kit, [ G( - 1.48, - 3.04 ), G( 1.48, - 3.04 ), G( 1.48, - 2.69 ), G( - 1.48, - 2.69 ) ], { gap: 0.3, r: 0.015 } );
			for ( const x of [ - 0.5, 0, 0.5 ] ) kit.boltRow( on( x, - 2.45 ), on( x * 0.8, - 1.8 ), 3, GLACIS, 0.013, { washer: false } );

		} );
		for ( const x of [ - 0.42, 0.42 ] ) { kit.stand( on( x, - 2.6 ), GLACIS, () => kit.handle( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], [ 0, 0.045, 0 ], 0.009, { seg: 5 } ) ); kit.stand( on( x, - 1.62 ), GLACIS, () => { kit.hinge( [ - 0.1, 0.008, 0 ], [ 0.1, 0.008, 0 ], 0.016, 3 ); kit.box( [ - 0.09, 0, 0.012 ], [ 0.09, 0.008, 0.1 ], { bevel: 0, lod: 1 } ); } ); }
		kit.both( s => {

			kit.with( { mat: 'walk' }, () => sheet( kit, [ G( 0.885, - 2.66 ), G( 1.48, - 2.66 ), G( 1.48, - 2.12 ), G( 1.31, - 1.46 ), G( 0.645, - 1.46 ), G( 0.885, - 2.2 ) ], { gap: 0.22, r: 0.015 } ) );
			// lamp box: hood open to the front, white drive lamp beside the amber marker
			kit.piece( 'lamp_' + R( s ), () => kit.with( { flex: p => clamp( ( p[ 1 ] - 1.3 ) / 0.3, 0, 1 ) }, () => kit.at( G( 1.27, - 2.62 ), () => {

				const o = oval( 0, 0.065, 0.172, 0.155, 0.055, 3 ), i = oval( 0, 0.065, 0.154, 0.137, 0.04, 3 ), n = o.length, a = - 0.17, b = 0.13, list = [];
				for ( let k = 0; k < n; k ++ ) { const j = ( k + 1 ) % n; list.push( { v: [ [ ...o[ k ], a ], [ ...o[ j ], a ], [ ...o[ j ], b ], [ ...o[ k ], b ] ] }, { v: [ [ ...i[ k ], b - 0.03 ], [ ...i[ j ], b - 0.03 ], [ ...i[ j ], a ], [ ...i[ k ], a ] ] }, { v: [ [ ...i[ k ], a ], [ ...i[ j ], a ], [ ...o[ j ], a ], [ ...o[ k ], a ] ] } ); }
				kit.polys( [ ...list, { v: i.map( p => [ ...p, b - 0.03 ] ).reverse() }, { v: o.map( p => [ ...p, b ] ) } ], { bevel: 0, smooth: 40, cell: 0, lod: 2 } );
				kit.at( [ 0.075, 0.118, - 0.12 ], () => kit.lamp( 0.054, { depth: 0.12, colour: 'amber' } ) ); kit.at( [ - 0.06, 0.082, - 0.12 ], () => kit.lamp( 0.07, { depth: 0.12 } ) );
				kit.box( [ - 0.17, - 0.08, - 0.17 ], [ 0.17, 0.22, 0.13 ], { from: 3, lod: 3, open: [ 'bottom' ] } ); kit.box( [ - 0.12, 0.215, - 0.165 ], [ 0.12, 0.228, 0.06 ], { bevel: 0, lod: 1 } ); for ( const x of [ - 0.09, 0.09 ] ) for ( const z of [ - 0.13, 0.03 ] ) kit.bolt( [ x, 0.228, z ], UP, 0.01, { washer: false } );
				for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.17, - 0.06, 0.0 ], [ s * 0.235, 0.0, 0.1 ], { bevel: 0, lod: 0 } );
				kit.tube( [ [ - 0.05, 0.12, 0.12 ], [ - 0.06, 0.09, 0.2 ], [ - 0.2, 0.13, 0.3 ] ], 0.011, { mat: 'black', round: 0.04, lod: 0 } );

			} ) ) );
			kit.stump( 'lamp_' + R( s ), () => kit.stand( on( 1.27, - 2.6 ), GLACIS, () => { kit.box( [ - 0.15, - 0.003, - 0.14 ], [ 0.15, 0.008, 0.13 ], { mat: 'bare', bevel: 0, open: [ 'bottom' ], lod: 2 } ); feet( kit, [ [ - 0.12, 0.008, - 0.1 ], [ 0.12, 0.008, - 0.1 ], [ 0.12, 0.008, 0.1 ], [ - 0.12, 0.008, 0.1 ] ], UP, { w: 0.04 } ); wires( kit, [ - 0.02, 0.008, 0.04 ], [ 0.2, 1, 0.3 ], { n: 4, long: 0.2, spread: 0.022, seed: 3 } ); } ) );
			// fender: short sheet over the drive sprocket, its front a thick lip of black rubber. Below it the track lies open
			kit.piece( 'fender_' + R( s ), () => kit.with( { flex: p => clamp( ( - 2.98 - p[ 2 ] ) / 0.36, 0, 1 ) * ( 0.55 + 0.45 * clamp( ( p[ 0 ] - 1.05 ) / 0.55, 0, 1 ) ) }, () => {

			kit.box( [ 1.05, 1.14, - 3.12 ], [ 1.63, 1.17, - 2.98 ], { bevel: 0.006, cell: 0.17, lod: 3 } ); kit.box( [ 1.05, 1.168, - 3.13 ], [ 1.63, 1.182, - 3.07 ], { bevel: 0, lod: 1 } ); kit.boltRow( [ 1.1, 1.182, - 3.1 ], [ 1.58, 1.182, - 3.1 ], 6, UP, 0.0115, { washer: false } );
			kit.with( { mat: 'lip', burns: true }, () => kit.prism( 'x', [ [ - 3.09, 1.172 ], [ - 3.2, 1.158 ], [ - 3.29, 1.115 ], [ - 3.335, 1.045 ], [ - 3.345, 0.955 ], [ - 3.3, 0.95 ], [ - 3.27, 1.04 ], [ - 3.2, 1.1 ], [ - 3.09, 1.125 ] ], 1.05, 1.632, { bevel: 0.008, smooth: 50, cell: 0.2, lod: 3 } ) );

			} ) );
			kit.stump( 'fender_' + R( s ), () => { ragged( kit, [ 1.06, 1.152, - 3.0 ], [ 1.62, 1.152, - 3.0 ], [ 0, 0, - 1 ], UP, { deep: 0.06, n: 9, seed: 4, mat: 'paint', lod: 2 } ); ragged( kit, [ 1.3, 1.14, - 3.0 ], [ 1.6, 1.14, - 3.0 ], [ 0, - 0.4, - 1 ], [ 0, - 1, 0 ], { deep: 0.13, n: 3, seed: 9, mat: 'lip' } ); } );
			// round housing of the final drive bulging out of the lower nose
			kit.at( [ 0, 0.75, - 2.86 ], () => { kit.lathe( [ [ 1.06, 0.12 ], [ 1.06, 0.31 ], [ 0.78, 0.31 ], [ 0.72, 0.27 ], [ 0.7, 0.18 ] ], { axis: 'x', crease: 30, lod: 2 } ); kit.lathe( [ [ 0.98, 0.31 ], [ 0.98, 0.33 ], [ 0.95, 0.33 ], [ 0.95, 0.31 ] ], { axis: 'x', seg: 28, lod: 0 } ); } );
			// tow gear on the nose
			const N = unit( [ 0, - 0.268, - 0.964 ] ); for ( const x of [ 0.36, 0.76 ] ) towEye( kit, [ x, 0.93, - 3.242 ], N, 1.05, UP );
			kit.stand( [ 0.56, 0.99, - 3.258 ], N, () => { kit.box( [ - 0.3, 0, - 0.035 ], [ 0.3, 0.014, 0.035 ], { bevel: 0, lod: 1 } ); kit.boltRow( [ - 0.25, 0.014, 0 ], [ 0.25, 0.014, 0 ], 4, UP, 0.013, { washer: false } ); }, UP );
			kit.eye( G( 1.42, - 2.3 ), GLACIS, 0.045, 0.013, RIGHT, { seg: 6, lod: 0 } );
			kit.boltRow( [ 0.25, 0.69, - 3.034 ], [ 0.62, 0.69, - 3.034 ], 4, unit( [ 0, - 0.65, - 0.35 ] ), 0.014, { washer: false } );

		} );
		// camera of the driver at the head of the glacis: two eyes under a hood
		kit.at( [ - 0.1, glacisY( - 1.62 ), - 1.62 ], () => {

			kit.prism( 'x', [ [ - 0.14, - 0.07 ], [ - 0.14, 0.13 ], [ 0.16, 0.16 ], [ 0.16, 0.03 ] ], - 0.17, 0.17, { bevel: 0.01, lod: 2 } );
			for ( const x of [ - 0.075, 0.075 ] ) kit.stand( [ x, 0.06, - 0.14 ], AHEAD, () => kit.window( 0.1, 0.075, { rim: 0.012, deep: 0.014, glass: 'coated' } ), UP ); kit.prism( 'x', [ [ - 0.2, 0.128 ], [ - 0.2, 0.14 ], [ 0.02, 0.162 ], [ 0.02, 0.14 ] ], - 0.175, 0.175, { bevel: 0, lod: 1 } );

		} );

	} );

}

/** Roof of the hull: driver's hatch, engine cover with intake and outlet grilles, cargo hatch behind the turret, vision blocks over the ramp. */
function deck( kit ) {

	kit.bone( 'hatch_driver', { kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.7, at: [ - 0.68, 1.86, - 0.56 ] } );
	kit.on( 'hull', () => {

		const y = 1.84;
		kit.at( [ - 0.68, y, - 0.92 ], () => {

			kit.hatch( 0.29, { h: 0.055, dome: 0.03, collar: 0.05, bone: 'hatch_driver', mat: 'walk' } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.322, 12, 0.009, { mat: 'walk', washer: false } );
			for ( const a of [ - 0.62, 0, 0.62, 1.24 ] ) vision( kit, [ - Math.sin( a ) * 0.43, 0, - Math.cos( a ) * 0.43 ], a, 0.21, 0.1, 0.12 );

		} );
		// engine cover: intake over the radiator, outlet at the outer front corner, bolted lids
		const lid = ( x0, z0, x1, z1 ) => sheet( kit, [ [ x0, y, z1 ], [ x1, y, z1 ], [ x1, y, z0 ], [ x0, y, z0 ] ], { mat: 'walk', gap: 0.19, edge: 0.03, r: 0.0095 } );
		lid( - 0.09, - 1.4, 0.8, - 1.21 ); lid( 0.8, - 0.86, 1.32, - 0.34 ); lid( - 1.32, - 0.5, - 0.14, - 0.34 );
		kit.at( [ 0.355, y, - 0.77 ], () => kit.grille( 0.8, 0.78, 15, { h: 0.034, tilt: 0.75, rim: 0.04, posts: 2, mat: 'walk' } ) );
		kit.with( { soot: 0.5, heat: { exhaust: 0.8 } }, () => kit.at( [ 1.07, y, - 1.14 ], () => kit.grille( 0.4, 0.4, 7, { h: 0.055, tilt: - 0.6, rim: 0.045, bar: 0.006, posts: 1 } ) ) );
		kit.handle( [ 0.98, y + 0.013, - 0.6 ], [ 1.14, y + 0.013, - 0.6 ], [ 0, 0.045, 0 ], 0.009, { seg: 5 } ); for ( const [ x, z ] of [ [ - 1.2, - 0.42 ], [ 1.27, - 0.42 ], [ - 1.2, 1.36 ], [ 1.27, 1.36 ], [ - 1.27, 3.16 ], [ 1.27, 3.16 ] ] ) kit.eye( [ x, y, z ], UP, 0.042, 0.012, RIGHT, { seg: 6, lod: 0 } );
		// fuel filler and vents beside the turret
		for ( const [ x, z, r ] of [ [ 1.2, - 0.12, 0.1 ], [ - 1.12, 0.0, 0.12 ], [ - 0.95, 1.4, 0.08 ] ] ) kit.at( [ x, y, z ], () => { kit.lathe( [ [ - 0.01, r ], [ 0.02, r ], [ 0.028, r - 0.012 ], [ 0.028, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.028, 0 ], UP, r - 0.03, 6, 0.008, { washer: false } ); } );
		// cargo hatch: a flat pyramid, hinged at the front
		const a = [ [ - 0.74, 3.06 ], [ 0.74, 3.06 ], [ 0.74, 2.02 ], [ - 0.74, 2.02 ] ], b = a.map( ( [ x, z ] ) => [ x * 0.87, 2.54 + ( z - 2.54 ) * 0.84 ] ), at = ( q, h ) => q.map( ( [ x, z ] ) => [ x, y + h, z ] ), A = at( a, 0 ), B = at( b, 0.06 );
		kit.polys( [ { v: B }, ...[ 0, 1, 2, 3 ].map( i => ( { v: [ A[ i ], A[ ( i + 1 ) % 4 ], B[ ( i + 1 ) % 4 ], B[ i ] ] } ) ) ], { mat: 'walk', bevel: 0.008, lod: 2 } );
		kit.with( { mat: 'walk' }, () => { for ( const s of [ - 1, 1 ] ) kit.boltRow( [ s * 0.69, y + 0.027, 2.12 ], [ s * 0.69, y + 0.027, 2.98 ], 6, [ s * 0.53, 0.85, 0 ], 0.011, { washer: false } ); } );
		for ( const x of [ - 0.5, 0.5 ] ) { kit.with( { cap: 0 }, () => kit.hinge( [ x - 0.12, y + 0.02, 2.0 ], [ x + 0.12, y + 0.02, 2.0 ], 0.02, 3 ) ); kit.box( [ x - 0.1, y + 0.01, 2.0 ], [ x + 0.1, y + 0.066, 2.16 ], { bevel: 0, lod: 0 } ); } kit.handle( [ - 0.12, y + 0.06, 2.86 ], [ 0.12, y + 0.06, 2.86 ], [ 0, 0.05, 0 ], 0.01, { seg: 5 } );
		for ( const s of [ - 1, 1 ] ) { vision( kit, [ s * 0.42, 0 + y, 3.17 ], Math.PI, 0.2, 0.09, 0.11 ); vision( kit, [ s * 1.02, y, 2.7 ], - s * Math.PI / 2, 0.2, 0.08, 0.11 ); }
		kit.boltRow( [ - 1.28, y, 3.235 ], [ 1.28, y, 3.235 ], 9, UP, 0.0095, { mat: 'walk', washer: false } );

	} );

}

/** Vision block with a coated window, standing: w x h x d, looking along -z turned by yaw. */
function vision( kit, at, yaw, w = 0.18, h = 0.09, d = 0.12 ) {

	kit.at( at, { yaw }, () => {

		kit.prism( 'x', [ [ d / 2, 0 ], [ d / 2, h * 0.72 ], [ d * 0.25, h ], [ - d * 0.45, h ], [ - d * 0.4, h * 0.84 ], [ - d * 0.34, 0 ] ], - w / 2, w / 2, { bevel: 0.006, lod: 1 } );
		kit.plate( [ [ w * 0.41, h * 0.2, - d * 0.366 ], [ - w * 0.41, h * 0.2, - d * 0.366 ], [ - w * 0.41, h * 0.8, - d * 0.406 ], [ w * 0.41, h * 0.8, - d * 0.406 ] ], 0.01, { mat: 'filter', bevel: 0, lod: 1 } );

	} );

}

/** Bolted plates over the sponsons, black panel and louvred recognition panel in them, seven skirts below. */
function sides( def, kit ) {

	/** Pieces of a side: bolted plates by groups, skirts by twos, as in src/sim/vehicles/pieces/m2a3.js. */
	const PLATES = [ [ - 2.92, - 1.19 ], [ - 1.18, 0.56 ], [ 0.58, 3.19 ] ], ofPlate = i => i < 1 ? 1 : i < 3 ? 2 : 3, ofSkirt = i => 1 + Math.floor( ( i + 1 ) / 2 );
	kit.on( 'hull', () => {

		kit.both( s => {

			const plate = ( n, fn ) => kit.piece( \`plate_\${ R( s ) }\${ n }\`, () => kit.with( { flex: bolted( ...PLATES[ n - 1 ] ) }, fn ) ), skirt = ( n, fn ) => kit.piece( \`skirt_\${ R( s ) }\${ n }\`, () => kit.with( { flex: HANGING }, fn ) );
			for ( let i = 0; i < 6; i ++ ) plate( ofPlate( i ), () => {

				const a = - 2.054 + i * 0.8766, b = a + 0.8646; kit.box( [ 1.53, 1.156, a ], [ 1.6, 1.584, b ], { bevel: 0.007, cell: 0.22, lod: 3 } );
				if ( i !== 2 ) { for ( const y of [ 1.19, 1.55 ] ) kit.boltRow( [ 1.6, y, a + 0.045 ], [ 1.6, y, b - 0.045 ], 7, RIGHT, 0.0145 ); if ( i ) for ( const y of [ 1.31, 1.43 ] ) kit.boltRow( [ 1.6, y, a + 0.045 ], [ 1.6, y, b - 0.045 ], 3, RIGHT, 0.0145 ); }

			} );
			plate( 1, () => {

			kit.prism( 'x', [ [ - 2.92, 1.15 ], [ - 2.07, 1.15 ], [ - 2.07, 1.59 ] ], 1.53, 1.6, { bevel: 0.007, lod: 3 } );
			for ( const [ z, y ] of [ [ - 2.12, 1.19 ], [ - 2.34, 1.19 ], [ - 2.56, 1.19 ], [ - 2.76, 1.19 ], [ - 2.12, 1.33 ], [ - 2.12, 1.47 ], [ - 2.36, 1.38 ], [ - 2.58, 1.275 ] ] ) kit.bolt( [ 1.6, y, z ], RIGHT, 0.0145 );
			// black rubber sheet behind the slope, louvres of the recognition panel
			kit.with( { mat: 'black' }, () => kit.prism( 'x', [ [ - 2.06, 1.17 ], [ - 1.39, 1.17 ], [ - 1.39, 1.54 ], [ - 1.46, 1.61 ], [ - 1.97, 1.61 ], [ - 2.06, 1.51 ] ], 1.598, 1.622, { bevel: 0.005, open: [ 'side0' ], lod: 3 } ) ); for ( const y of [ 1.2, 1.57 ] ) kit.boltRow( [ 1.622, y, - 1.95 ], [ 1.622, y, - 1.47 ], 4, RIGHT, 0.011, { mat: 'black', washer: false } );

			} );
			plate( 2, () => kit.stand( [ 1.6, 1.37, 0.131 ], RIGHT, () => { ident( kit, 0.82, 0.4, 7 ); for ( const x of [ - 0.425, 0.425 ] ) kit.boltRow( [ x, 0, - 0.17 ], [ x, 0, 0.17 ], 3, UP, 0.0095, { washer: false } ); }, UP ) );
			// wall behind the plates: spacers welded to it, most with a sheared bolt
			PLATES.forEach( ( [ a, b ], i ) => kit.stump( \`plate_\${ R( s ) }\${ i + 1 }\`, () => { const z0 = i ? a + 0.02 : - 2.05; kit.patch( [ [ 1.533, 1.165, b - 0.02 ], [ 1.533, 1.165, z0 ], [ 1.533, 1.575, z0 ], [ 1.533, 1.575, b - 0.02 ] ], RIGHT, { mat: 'bare', from: 0, lod: 2 } ); const q = []; for ( let z = z0 + 0.1; z < b; z += 0.42 ) for ( const y of [ 1.21, 1.53 ] ) q.push( [ 1.53, y, z ] ); feet( kit, q, RIGHT, { w: 0.045, h: 0.05, mat: 'bare' } ); }, 2 ) );          // from 2: a plate that hangs leaves the wall open too
			// rail with loops for the load on the slanting edge, ledge with the hinges of the skirts
			kit.tube( [ [ 1.555, 1.64, 0.68 ], [ 1.555, 1.64, 3.12 ] ], 0.0105, { seg: 6, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.box( [ 1.49, 1.628, 0.7 + i * 0.3 ], [ 1.562, 1.652, 0.735 + i * 0.3 ], { bevel: 0, lod: 0 } );
			kit.box( [ 1.53, 1.128, - 2.99 ], [ 1.632, 1.158, 2.84 ], { bevel: 0, lod: 3, cell: 0 } );
			for ( let i = 0; i < 7; i ++ ) {

				const a = - 3 + i * 0.8, b = i < 6 ? a + 0.788 : 2.838, m = ( a + b ) / 2, o = { bevel: 0.005, cell: 0.17, lod: 3 }; skirt( ofSkirt( i ), () => {
				if ( i ) kit.box( [ 1.62, 0.65, a ], [ 1.64, 1.124, b ], o ); else kit.prism( 'x', [ [ a, 1.124 ], [ b, 1.124 ], [ b, 0.65 ], [ a + 0.15, 0.65 ], [ a, 0.86 ] ], 1.62, 1.64, o );
				kit.stand( [ 1.64, 0.9, m ], RIGHT, () => { bow3( kit, 0.3 ); for ( const [ z, n ] of [ [ - 0.19, 4 ], [ 0.21, 3 ] ] ) kit.boltRow( [ - 0.32, 0, z ], [ 0.32 - ( i ? 0 : z > 0 ? 0.12 : 0 ), 0, z ], n, UP, 0.0125, { washer: false } ); }, UP );
				for ( const z of [ a + 0.13, b - 0.13 ] ) { kit.box( [ 1.6, 1.085, z - 0.055 ], [ 1.652, 1.13, z + 0.055 ], { bevel: 0, lod: 1 } ); kit.rod( [ 1.642, 1.136, z - 0.07 ], [ 1.642, 1.136, z + 0.07 ], 0.013, { seg: 5, lod: 0, mat: 'steel' } ); }

				} );

			}
			// halves of the hinges that stay on the ledge
			for ( let n = 1; n <= 4; n ++ ) kit.stump( \`skirt_\${ R( s ) }\${ n }\`, () => { for ( let i = 0; i < 7; i ++ ) if ( ofSkirt( i ) === n ) { const a = - 3 + i * 0.8, b = i < 6 ? a + 0.788 : 2.838; for ( const z of [ a + 0.13, b - 0.13 ] ) { kit.box( [ 1.6, 1.1, z - 0.05 ], [ 1.64, 1.132, z + 0.01 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); kit.rod( [ 1.638, 1.136, z - 0.06 ], [ 1.65, 1.122, z + 0.06 ], 0.011, { seg: 5, lod: 1, mat: 'steel' } ); } } } );
			// steps to climb by
			for ( const [ z, w, h, n ] of [ [ - 2.52, 0.15, 0.15, 1 ], [ - 1.0, 0.1, 0.07, 2 ], [ 1.4, 0.1, 0.07, 4 ] ] ) skirt( n, () => kit.tube( [ [ 1.628, 0.66, z - w ], [ 1.628, 0.65 - h, z - w * 0.85 ], [ 1.628, 0.65 - h, z + w * 0.85 ], [ 1.628, 0.66, z + w ] ], 0.0095, { round: 0.035, seg: 6, lod: 1 } ) );

		} );

	} );

}

/** Stern: fixed frame with stowage boxes and lights beside the ramp; the ramp itself swings on its lower edge, its door outlined in the left half. */
function stern( kit ) {

	const P = ( x, y ) => [ x, y, rearZ( y ) ], stand = ( x, y, fn ) => kit.stand( P( x, y ), REAR, fn, UP );
	kit.on( 'hull', () => {

		kit.plate( [ P( - 0.975, 1.803 ), P( 0.975, 1.803 ), P( 0.975, 1.84 ), P( - 0.975, 1.84 ) ], 0.05, { bevel: 0.004, lod: 3 } );
		const caved = p => clamp( ( p[ 0 ] - 1.02 ) / 0.56, 0, 1 ) * ( 0.5 + 0.5 * clamp( ( p[ 2 ] - 3 ) / 0.33, 0, 1 ) );
		kit.both( s => {

			kit.plate( [ P( 0.975, 0.62 ), P( 1.05, 0.62 ), P( 1.05, 1.13 ), P( 0.975, 1.13 ) ], 0.05, { bevel: 0, lod: 3 } ); kit.plate( [ P( 0.975, 1.13 ), P( 1.53, 1.13 ), P( 1.53, 1.6 ), P( 1.35, 1.84 ), P( 0.975, 1.84 ) ], 0.05, { bevel: 0, lod: 3 } );
			// stowage box from the lamps down to the track, its outer shoulder cut off; lid hinged on the outside
			kit.piece( 'stern_box_' + R( s ), () => kit.with( { flex: caved }, () => {

			const box = [ [ 1.01, 0.84 ], [ 1.6, 0.84 ], [ 1.6, 1.24 ], [ 1.4, 1.46 ], [ 1.01, 1.46 ] ], lid = [ [ 1.045, 0.875 ], [ 1.57, 0.875 ], [ 1.57, 1.225 ], [ 1.385, 1.425 ], [ 1.045, 1.425 ] ];
			kit.prism( 'z', box, 2.99, 3.33, { bevel: 0.012, cell: 0.2, lod: 3 } ); kit.prism( 'z', lid, 3.326, 3.343, { bevel: 0.006, open: [ 'side0' ], lod: 1 } ); for ( const [ x, y ] of [ [ 1.07, 0.9 ], [ 1.3, 0.9 ], [ 1.54, 0.9 ], [ 1.07, 1.4 ], [ 1.36, 1.4 ], [ 1.07, 1.15 ] ] ) kit.bolt( [ x, y, 3.343 ], [ 0, 0, 1 ], 0.012, { washer: false } );
			for ( const y of [ 0.95, 1.16 ] ) { kit.hinge( [ 1.606, y - 0.045, 3.335 ], [ 1.606, y + 0.045, 3.335 ], 0.016, 3 ); kit.box( [ 1.52, y - 0.03, 3.338 ], [ 1.606, y + 0.03, 3.352 ], { bevel: 0, lod: 0 } ); }
			// lamps on top of it behind a black bow
			kit.at( [ 1.21, 1.46, 3.23 ], () => {

				kit.box( [ - 0.13, 0, - 0.03 ], [ 0.13, 0.19, 0.04 ], { bevel: 0.008, mat: 'black', lod: 2 } ); for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.12, 0, 0.0 ], [ s * 0.142, 0.21, 0.1 ], { bevel: 0.004, mat: 'black', lod: 1 } ); kit.box( [ - 0.142, 0.198, - 0.03 ], [ 0.142, 0.216, 0.1 ], { bevel: 0.004, mat: 'black', lod: 1 } );
				kit.at( [ - 0.02, 0.1, 0.085 ], { yaw: Math.PI }, () => kit.lamp( 0.06, { depth: 0.06, colour: 'red', mat: 'dark' } ) ); kit.box( [ - 0.062, 0.05, 0.08 ], [ 0.022, 0.15, 0.094 ], { mat: 'red', bevel: 0, cell: 0, open: [ 'front' ], from: 2, lod: 2 } ); kit.at( [ 0.085, 0.045, 0.06 ], { yaw: Math.PI }, () => kit.lamp( 0.028, { depth: 0.04, mat: 'dark' } ) );

			} );
			// short flap below the box, tow eye on the bevel under the ramp
			kit.with( { mat: 'lip', burns: true }, () => kit.box( [ 1.05, 0.71, 3.285 ], [ 1.6, 0.87, 3.305 ], { bevel: 0.004, lod: 3 } ) );

			} ) );
			kit.stump( 'stern_box_' + R( s ), () => { feet( kit, [ [ 1.03, 0.95, 3.225 ], [ 1.03, 1.35, 3.25 ], [ 1.3, 1.4, 3.253 ], [ 1.45, 1.2, 3.24 ] ], REAR, { w: 0.07, h: 0.03 } ); wires( kit, [ 1.21, 1.47, 3.26 ], [ 0, 0.1, 1 ], { n: 3, long: 0.24, seed: 6, spread: 0.025 } ); } );
			towEye( kit, [ 0.72, 0.53, 3.08 ], unit( [ 0, - 0.796, 0.605 ] ), 1.05, UP );

		} );
		for ( const [ s, y, h, names ] of [ [ 1, 1.13, 0.1, [ 'B33', 'A12', 'C24' ] ], [ - 1, 1.18, 0.075, [ '1-16', '3-8', '2-7' ] ], [ - 1, 1.06, 0.075, [ '1 ID', '1 CD', '3 ID' ] ] ] ) kit.piece( 'stern_box_' + R( s ), () => kit.with( { flex: p => caved( [ Math.abs( p[ 0 ] ), 0, p[ 2 ] ] ) }, () => kit.stand( [ s * 1.3, y, 3.343 ], [ 0, 0, 1 ], () => kit.variant( 3, i => kit.digits( names[ i ], h, { lod: 0 } ), null, 'unit' ), UP ) ) );
		kit.stand( [ 0, 0.535, 3.09 ], unit( [ 0, - 0.796, 0.605 ] ), () => { kit.box( [ - 0.15, 0, - 0.09 ], [ 0.15, 0.02, 0.09 ], { bevel: 0.006 } ); for ( const x of [ - 0.11, 0.11 ] ) for ( const z of [ - 0.055, 0.055 ] ) kit.bolt( [ x, 0.02, z ], UP, 0.015, { washer: false } ); kit.lathe( [ [ 0.02, 0.05 ], [ 0.09, 0.042 ], [ 0.09, 0 ] ], { axis: 'y', mat: 'dark' } ); kit.tube( [ [ 0, 0.09, 0.04 ], [ 0, 0.15, 0.045 ], [ 0, 0.18, 0 ], [ 0, 0.15, - 0.045 ], [ 0, 0.1, - 0.04 ] ], 0.018, { mat: 'dark', seg: 8 } ); }, UP );
		kit.hinge( [ - 0.9, 0.598, 3.212 ], [ 0.9, 0.598, 3.212 ], 0.021, 9 );

	} );
	kit.bone( 'ramp', { kind: 'door', at: HINGE, axis: [ 1, 0, 0 ], open: RAMP.open, wreck: 0.86 } ); kit.piece( 'ramp', { bones: [ 'ramp' ] } );
	kit.on( 'ramp', () => {

		const w = RAMP.w, t = RAMP.t; kit.plate( [ P( - w, 0.622 ), P( w, 0.622 ), P( w, RAMP.top ), P( - w, RAMP.top ) ], t, { bevel: 0.008, lod: 3 } );
		stand( 0, 1.2, () => {

			// inner sheet, tread, stiffeners along the edges. The shade is baked with the ramp shut, so the inside gets a fixed one: else it lies black in the grass
			kit.with( { ao: 0.72 }, () => { kit.box( [ - w + 0.012, - t - 0.004, - 0.585 ], [ w - 0.012, - t + 0.002, 0.57 ], { bevel: 0, cell: 0, open: [ 'top' ], lod: 3 } ); kit.box( [ - 0.62, - t - 0.008, - 0.56 ], [ 0.62, - t, 0.54 ], { mat: 'walk', bevel: 0.002, open: [ 'top' ], lod: 2 } ); for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.93, - t - 0.03, - 0.57 ], [ s * 0.86, - t, 0.52 ], { mat: 'room', bevel: 0, open: [ 'top' ], lod: 1 } ); kit.box( [ s * 0.8, - t - 0.02, - 0.57 ], [ s * 0.66, - t, 0.52 ], { mat: 'room', bevel: 0, open: [ 'top' ], lod: 1 } ); }
				for ( let i = 0; i < 6; i ++ ) kit.box( [ - 0.6, - t - 0.02, - 0.48 + i * 0.19 ], [ 0.6, - t - 0.006, - 0.46 + i * 0.19 ], { mat: 'steel', bevel: 0, open: [ 'top' ], lod: 1 } ); } );
			// door with round corners, its frame, hinges, handle and spy port
			const o = ( e, r, k ) => { const a = - 0.375, w = 0.385 + e, top = - 0.45 - e, low = 0.49 + e, q = []; for ( let i = 0; i <= k; i ++ ) { const t = i / k * Math.PI; q.push( [ a + Math.cos( t ) * w, top + w * 0.72 - Math.sin( t ) * w * 0.72 ] ); } for ( const s of [ - 1, 1 ] ) for ( let i = 0; i <= 3; i ++ ) { const t = ( s < 0 ? i : 3 - i ) / 3 * Math.PI / 2; q.push( [ a + s * ( w - r + Math.cos( t ) * r ), low - r + Math.sin( t ) * r ] ); } return q; };
			kit.tube( o( 0.012, 0.13, 10 ).map( ( [ x, z ] ) => [ x, 0.001, z ] ), 0.008, { closed: true, seg: 4, lod: 1, mat: 'dark' } ); kit.prism( 'y', o( 0, 0.12, 10 ), - 0.004, 0.018, { bevel: 0.007, open: [ 'lo' ], lod: 1 } );
			for ( const z of [ - 0.06, 0.34 ] ) { kit.hinge( [ 0.045, 0.026, z - 0.075 ], [ 0.045, 0.026, z + 0.075 ], 0.021, 3 ); kit.box( [ - 0.13, 0.012, z - 0.05 ], [ 0.045, 0.031, z + 0.05 ], { bevel: 0, lod: 1 } ); for ( const x of [ - 0.1, - 0.03 ] ) kit.bolt( [ x, 0.031, z ], UP, 0.013, { washer: false } ); }
			for ( const x of [ - 0.45, 0.5 ] ) kit.at( [ x, x < 0 ? 0.018 : 0, - 0.02 ], () => { kit.prism( 'y', [ [ - 0.085, - 0.075 ], [ 0.085, - 0.075 ], [ 0.085, 0.075 ], [ - 0.085, 0.075 ] ], - 0.004, 0.03, { bevel: 0.007, open: [ 'lo' ], lod: 1 } ); kit.box( [ - 0.05, 0.026, - 0.042 ], [ 0.05, 0.034, 0.042 ], { mat: 'filter', bevel: 0, lod: 1 } ); } );
			kit.handle( [ - 0.71, 0.016, 0.1 ], [ - 0.71, 0.016, 0.4 ], [ 0, 0.05, 0 ], 0.013, { seg: 6 } ); for ( const z of [ - 0.1, 0.3 ] ) kit.at( [ - 0.6, 0.018, z ], () => kit.lathe( [ [ 0, 0.03 ], [ 0.012, 0.028 ], [ 0.018, 0.016 ], [ 0.018, 0 ] ], { axis: 'y', cell: 0, lod: 0 } ) );
			// lifting eyes, rim bolts
			for ( const s of [ - 1, 1 ] ) { kit.eye( [ s * 0.88, 0, - 0.52 ], UP, 0.035, 0.011, RIGHT, { seg: 6, lod: 0 } ); }
			kit.boltRow( [ - 0.8, 0, - 0.555 ], [ 0.8, 0, - 0.555 ], 8, UP, 0.012, { washer: false } ); kit.boltRow( [ 0.92, 0, - 0.42 ], [ 0.92, 0, 0.5 ], 6, UP, 0.012, { washer: false } );
			// tow cable laid in one wide ring round the port, its ends lashed together
			kit.maybe( 0.8, () => {

				const ring = ( a, R ) => [ 0.5 + Math.cos( a ) * R, 0, 0.06 + Math.sin( a ) * R * 1.04 ], q = []; for ( let i = 0; i <= 30; i ++ ) { const a = 1.9 + i / 30 * 6.75, p = ring( a, 0.385 - 0.017 * i / 30 ); p[ 1 ] = 0.02 + 0.03 * Math.max( 0, i / 30 - 0.9 ) * 10; q.push( p ); }
				kit.tube( q, 0.0155, { seg: 6, lod: 2, mat: 'dark' } ); for ( const [ i, s ] of [ [ 0, - 1 ], [ 30, 1 ] ] ) { const p = q[ i ], a = 1.9 + i / 30 * 6.75; kit.at( p, () => kit.tube( [ [ 0, 0, 0 ], [ - s * Math.sin( a ) * 0.09, 0, s * Math.cos( a ) * 0.09 ] ], 0.025, { seg: 6, lod: 1, mat: 'steel' } ) ); }
				for ( const a of [ - 2.2, - 0.9, 0.35, 2.75 ] ) kit.at( ring( a, 0.38 ), { yaw: - a }, () => kit.box( [ - 0.03, 0, - 0.02 ], [ 0.03, 0.046, 0.02 ], { bevel: 0, lod: 0 } ) );

			} );

		} );

	} );

}

/** Troop room behind the ramp: green walls, benches along both sides, tubes racked over the left one, straps, the cage of the turret in front. Seen only through the open ramp, so its shade is fixed. */
function room( kit ) {

	const Y = 0.632, top = 1.8, low = 1.7, X = 1.035, z0 = 1.56, z1 = 3.2;
	kit.on( 'hull', () => {

		const wall = ( v, mat, ao ) => kit.with( { mat, ao }, () => kit.polys( [ { v } ], { bevel: 0, lod: 2 } ) ), M = 2.35;
		for ( const [ a, b, ao ] of [ [ z0, M, 0.2 ], [ M, z1, 0.36 ] ] ) {

			const c = b === z1 ? 3.262 : b, h = a === z0 ? low : top; wall( [ [ X, Y, a ], [ X, Y, b ], [ X, top, c ], [ X, h, a ] ], 'room', ao ); wall( [ [ - X, Y, b ], [ - X, Y, a ], [ - X, h, a ], [ - X, top, c ] ], 'room', ao );
			wall( [ [ - X, h, a ], [ X, h, a ], [ X, top, c ], [ - X, top, c ] ], 'room', ao * 0.7 ); wall( [ [ - X, Y, b ], [ X, Y, b ], [ X, Y, a ], [ - X, Y, a ] ], 'walk', ao );

		}
		// coarsest level: bare dark walls, so that an open ramp does not show the ground through the hull
		const c = 3.262, far = { bevel: 0, from: 3, lod: 3 }, [ floor, ...rest ] = [ [ [ - X, Y ], [ X, Y ] ], [ [ X, Y ], [ X, top ] ], [ [ X, top ], [ - X, top ] ], [ [ - X, top ], [ - X, Y ] ] ].map( ( [ a, b ] ) => ( { v: [ [ ...a, z0 ], [ ...a, c ], [ ...b, c ], [ ...b, z0 ] ] } ) );
		kit.with( { mat: 'walk', ao: 0.3 }, () => kit.polys( [ floor ], far ) ); kit.with( { mat: 'room', ao: 0.2 }, () => kit.polys( [ ...rest, { v: [ [ - X, Y, z0 ], [ X, Y, z0 ], [ X, top, z0 ], [ - X, top, z0 ] ] } ], far ) );
		wall( [ [ - X, Y, z0 ], [ X, Y, z0 ], [ X, low, z0 ], [ - X, low, z0 ] ], 'room', 0.14 ); kit.box( [ - X, 1.61, z0 ], [ X, 1.73, z0 + 0.07 ], { mat: 'inside', bevel: 0, open: [ 'front', 'left', 'right', 'top' ], lod: 1 } );
		kit.with( { ao: 0.3 }, () => {

			kit.both( () => {

				// bench: three padded seats on a green frame, back rests on the wall
				for ( let i = 0; i < 3; i ++ ) { const a = 1.68 + i * 0.47; kit.with( { mat: 'canvas', burns: true, ao: 0.2 + i * 0.09 }, () => { kit.box( [ 0.6, 1.0, a ], [ 0.99, 1.075, a + 0.45 ], { bevel: 0.022, cell: 0, lod: 2 } ); kit.box( [ 0.955, 1.12, a + 0.02 ], [ 1.02, 1.55, a + 0.43 ], { bevel: 0.02, cell: 0, open: [ 'right' ], lod: 2 } ); } ); kit.with( { mat: 'room' }, () => { for ( const z of [ a + 0.03, a + 0.42 ] ) kit.rod( [ 0.62, Y, z ], [ 0.62, 0.985, z ], 0.015, { seg: 6, lod: 0, cap: false } ); } ); }
				kit.with( { mat: 'room' }, () => kit.rod( [ 0.61, 0.985, 1.66 ], [ 0.61, 0.985, 3.09 ], 0.016, { seg: 6, lod: 0 } ) );
				for ( let i = 0; i < 4; i ++ ) kit.tube( [ [ 0.86, 1.79, 1.78 + i * 0.38 ], [ 0.88, 1.62, 1.79 + i * 0.38 ], [ 0.94, 1.36, 1.77 + i * 0.38 ] ], 0.014, { mat: 'black', seg: 4, flat: true, round: 0.05, lod: 0 } );
				kit.rod( [ 0.4, 1.68, 1.6 ], [ 0.4, 1.755, 3.1 ], 0.013, { mat: 'room', seg: 6, lod: 1 } );

			} );
			// tubes in their rack, packs under the bench, fire extinguisher by the door, a screen and the turret cage ahead
			for ( const [ x, y ] of [ [ - 0.9, 1.67 ], [ - 0.74, 1.69 ] ] ) kit.at( [ x, y, 0 ], () => { kit.lathe( [ [ 2.98, 0 ], [ 2.98, 0.07 ], [ 2.93, 0.078 ], [ 1.75, 0.078 ], [ 1.75, 0 ] ], { mat: 'tarp', seg: 14, lod: 2 } ); for ( const z of [ 2.0, 2.7 ] ) kit.lathe( [ [ z + 0.03, 0.083 ], [ z, 0.083 ] ], { mat: 'black', seg: 14, lod: 0 } ); } );
			for ( const [ x, z, s ] of [ [ - 0.82, 2.7, 1 ], [ 0.82, 2.35, 4 ], [ 0.82, 2.85, 7 ] ] ) kit.at( [ x, Y, z ], { yaw: 1.5 }, () => kit.bag( 0.4, 0.28, 0.32, { mat: 'coyote', seed: s, straps: 1 } ) );
			kit.at( [ 0.93, 1.15, 3.09 ], () => { kit.lathe( [ [ 0, 0 ], [ 0, 0.05 ], [ 0.3, 0.055 ], [ 0.34, 0.03 ], [ 0.38, 0.02 ], [ 0.38, 0 ] ], { axis: 'y', mat: 'red', seg: 12, lod: 1 } ); kit.box( [ - 0.02, 0.37, - 0.03 ], [ 0.02, 0.41, 0.06 ], { mat: 'black', lod: 0 } ); } );
			kit.with( { ao: 0.2 }, () => { kit.box( [ 0.46, 1.2, 1.58 ], [ 0.88, 1.5, 1.64 ], { mat: 'black', bevel: 0.008, lod: 1 } ); kit.box( [ 0.49, 1.23, 1.638 ], [ 0.85, 1.47, 1.644 ], { mat: 'glass', bevel: 0, lod: 1 } ); for ( let i = 0; i < 6; i ++ ) kit.rod( [ - 0.42 + i * 0.15, Y, 1.66 ], [ - 0.42 + i * 0.15, 1.7, 1.66 ], 0.009, { mat: 'dark', seg: 5, lod: 0 } ); for ( const y of [ 0.95, 1.4 ] ) kit.rod( [ - 0.44, y, 1.66 ], [ 0.35, y, 1.66 ], 0.011, { mat: 'dark', seg: 5, lod: 1 } ); } );

		} );

	} );

}

function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, T = def.dims.trackThickness, teeth = teethOf( def );
	kit.runningGear( { teeth, arm: 0.36, wheel: { mat: 'wheel', gap: 0.1, rim: 0.243, hub: 0.085, bolts: [ 8, 0.1, 0.0125 ], face: [ [ 0.004, 0.243 ], [ 0.004, 0.222 ], [ 0.03, 0.212 ], [ 0.1, 0.145 ], [ 0.1, 0.078 ], [ 0.04, 0.066 ], [ 0.03, 0.04 ], [ 0.03, 0 ] ] }, sprocket: { mat: 'wheel', ringMat: 'steel', thick: 0.04, rings: 0.215, hub: 0.13, bolts: 12 }, idler: { rim: 0.215 } } );
	kit.track( { teeth, thick: T, link: () => {

		// steel shoe with a removable rubber pad on both sides of the guide horn, ends of the pins. Some 60 triangles: it is drawn 170 times
		const plain = { bevel: 0, cell: 0 }; kit.box( [ - W / 2, - T / 2, - P * 0.4 ], [ W / 2, T * 0.12, P * 0.4 ], { mat: 'track', ...plain } );
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.05, T * 0.1, - P * 0.31 ], [ s * 0.235, T / 2, P * 0.31 ], { mat: 'pad', ...plain, open: [ 'bottom' ], lod: 0 } ); }
		kit.box( [ W * 0.36, - T * 0.3, P * 0.4 ], [ W * 0.5, T * 0.2, P * 0.6 ], { mat: 'steel', ...plain, open: [ 'front', 'rear' ], lod: 0 } );
		kit.box( [ - 0.235, T * 0.1, - P * 0.31 ], [ 0.235, T / 2, P * 0.31 ], { mat: 'pad', ...plain, open: [ 'bottom', 'left', 'right' ], from: 1, lod: 1 } );
		kit.prism( 'x', [ [ - P * 0.26, - T / 2 ], [ P * 0.26, - T / 2 ], [ P * 0.1, - T / 2 - 0.075 ], [ - P * 0.1, - T / 2 - 0.075 ] ], - 0.02, 0.02, { mat: 'steel', ...plain, open: [ 'side0' ], lod: 1 } );

	} } );

}

// ---------------------------------------------------------------- turret

function turret( def, kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => ! /^(ring|port|hatch|cupola|tow|ibas|civ)/.test( p.id ), { bevel: 0.012, cell: 0.24, lod: 3, matOf: p => /^roof/.test( p.id ) ? 'walk' : 'paint' } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.012, 0.775 ], [ 0.045, 0.775 ] ], { axis: 'y', lod: 2 } ) ); kit.with( { mat: 'inside' }, () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 0.765 ] ], { axis: 'y', lod: 1, face: - 1 } ) );
		kit.cavity( [ - 0.6, 0.06, - 0.5 ], [ 0.6, 0.735, 0.8 ], { open: [ 'top' ] } );
		// funnel of the gun port behind the shield
		kit.with( { mat: 'inside' }, () => { const a = 0.338, z = - 0.45, q = y => - 1.02 + ( y - 0.05 ) * 0.4043; kit.polys( [ { v: [ [ - a, 0.05, z ], [ a, 0.05, z ], [ a, 0.735, z ], [ - a, 0.735, z ] ].reverse() }, { v: [ [ - a, 0.05, q( 0.05 ) ], [ - a, 0.05, z ], [ - a, 0.735, z ], [ - a, 0.735, q( 0.735 ) ] ].reverse() }, { v: [ [ a, 0.05, q( 0.05 ) ], [ a, 0.05, z ], [ a, 0.735, z ], [ a, 0.735, q( 0.735 ) ] ] } ].map( f => ( { v: f.v.slice().reverse() } ) ), { bevel: 0, cell: 0, lod: 2 } ); } );
		// bolted sheets on front, shoulders and flanks
		for ( const id of [ 'front_l', 'front_r', 'corner_l', 'corner_r', 'side_t_r', 'side_t_l' ] ) sheet( kit, plateOf( def, id ), { shrink: 0.022, gap: 0.17, edge: 0.035, r: 0.0135, t: 0.014 } );
		for ( const s of [ 'l', 'r' ] ) {

			// four smoke tubes low on each cheek
			kit.onPlate( \`front_\${ s }\`, () => { kit.stump( 'smoke_' + s, () => kit.at( [ s === 'l' ? - 0.02 : 0.02, 0.014, 0.17 ], () => { feet( kit, [ [ - 0.16, 0, 0 ], [ 0.16, 0, 0 ], [ - 0.16, 0, 0.07 ], [ 0.16, 0, 0.07 ] ], UP, { w: 0.04 } ); wires( kit, [ 0, 0, 0.02 ], [ 0, 1, 0.3 ], { n: 4, long: 0.12, spread: 0.09, seed: 2 } ); } ) ); kit.piece( 'smoke_' + s, () => kit.at( [ s === 'l' ? - 0.02 : 0.02, 0.014, 0.17 ], () => { kit.box( [ - 0.2, 0, - 0.05 ], [ 0.2, 0.045, 0.1 ], { bevel: 0.008, lod: 1 } ); for ( const i of [ - 1.5, - 0.5, 0.5, 1.5 ] ) kit.at( [ i * 0.1, 0.045, 0.05 ], { yaw: - i * 0.09, pitch: 0.85 }, () => { kit.lathe( [ [ 0.03, 0 ], [ 0.03, 0.03 ], [ 0, 0.043 ], [ - 0.17, 0.043 ] ], { lod: 2 } ); kit.lathe( [ [ - 0.145, 0.043 ], [ - 0.15, 0.048 ], [ - 0.185, 0.048 ], [ - 0.198, 0.036 ], [ - 0.2, 0 ] ], { mat: 'rubber', lod: 2, face: - 1 } ); } ); } ) ); } );
			// lids and eyes on the shoulders
			kit.onPlate( \`corner_\${ s }\`, ( w, l ) => { kit.box( [ - 0.12, 0.012, - 0.2 ], [ 0.12, 0.032, 0.06 ], { bevel: 0.006, lod: 1 } ); for ( const x of [ - 0.095, 0.095 ] ) for ( const z of [ - 0.17, 0.03 ] ) kit.bolt( [ x, 0.032, z ], UP, 0.011, { washer: false } ); kit.handle( [ - 0.07, 0.014, 0.18 ], [ 0.07, 0.014, 0.18 ], [ 0, 0.045, 0 ], 0.009, { seg: 5 } ); } );
			kit.eye( [ s === 'l' ? - 0.72 : 0.72, 0.745, - 0.5 ], UP, 0.045, 0.014, RIGHT, { seg: 6, lod: 0 } );

		}
		kit.piece( 'bustle', () => kit.with( { flex: p => clamp( ( p[ 2 ] - 0.84 ) / 0.4, 0, 1 ) * ( 0.45 + 0.55 * Math.abs( p[ 0 ] ) / 0.94 ) }, () => bustle( kit ) ) );
		kit.stump( 'bustle', () => feet( kit, [ [ - 0.5, 0.2, 1.135 ], [ 0.5, 0.2, 1.135 ], [ - 0.5, 0.52, 1.1 ], [ 0.5, 0.52, 1.1 ] ], unit( [ 0, 0.14, 1 ] ), { w: 0.07, h: 0.05 } ) );
		// flank on the right: spare box and rail for the load
		kit.onPlate( 'side_t_r', ( w, l ) => { kit.box( [ - w * 0.42, 0.012, - 0.2 ], [ - 0.02, 0.15, 0.2 ], { bevel: 0.012, lod: 2 } ); kit.box( [ - w * 0.425, 0.012, - 0.22 ], [ - 0.015, 0.16, - 0.195 ], { bevel: 0, lod: 1 } ); for ( const x of [ - 0.42, - 0.1 ] ) kit.box( [ x - 0.016, 0.146, - 0.2 ], [ x + 0.016, 0.162, - 0.08 ], { bevel: 0, lod: 0, mat: 'dark' } ); kit.handle( [ 0.1, 0.012, - 0.26 ], [ 0.5, 0.012, - 0.26 ], [ 0, 0.055, 0 ], 0.011, { seg: 5 } ); } );
		kit.onPlate( 'side_t_r', w => kit.at( [ - w * 0.21 - 0.01, 0.15, 0.06 ], () => kit.number( 1, 0.22, { lod: 2 } ) ) );
		tow( kit );

	} );

}

/** Stowage across the stern of the turret: one flat box over its whole width with the name of the vehicle, four small ribbed bins hung on its upper edge. */
function bustle( kit ) {

	const Z = 1.23, y0 = 0.11, y1 = 0.6, out = d => [ [ - 0.94 - d, 0.82 ], [ - 0.94 - d, 1.06 ], [ - 0.76, Z + d ], [ 0.76, Z + d ], [ 0.94 + d, 1.06 ], [ 0.94 + d, 0.82 ] ];
	kit.prism( 'y', out( 0 ), y0, y1, { bevel: 0.012, cell: 0.22, lod: 3 } ); kit.prism( 'y', out( 0.014 ), y0 + 0.13, y0 + 0.148, { bevel: 0, lod: 1 } ); kit.boltRow( [ - 0.7, y0 + 0.065, Z ], [ 0.7, y0 + 0.065, Z ], 7, [ 0, 0, 1 ], 0.0115, { washer: false } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ - 0.63 + i * 0.36, 0, Z ], () => {

		kit.prism( 'x', [ [ - 0.01, 0.45 ], [ 0.085, 0.45 ], [ 0.12, 0.61 ], [ - 0.01, 0.61 ] ], - 0.16, 0.16, { bevel: 0.006, lod: 2 } ); kit.box( [ - 0.17, 0.605, - 0.02 ], [ 0.17, 0.625, 0.135 ], { bevel: 0, lod: 1 } );
		for ( let k = 0; k < 7; k ++ ) kit.prism( 'x', [ [ 0.08, 0.455 ], [ 0.092, 0.455 ], [ 0.126, 0.6 ], [ 0.114, 0.6 ] ], - 0.143 + k * 0.044, - 0.121 + k * 0.044, { bevel: 0, open: [ 'side0', 'side1' ], lod: 0 } );

	} );
	kit.stand( [ - 0.42, 0.35, Z ], [ 0, 0, 1 ], () => kit.variant( 3, i => kit.digits( [ 'BANSHEE', 'BAD NEWS', 'WARPIG' ][ i ], 0.1, { lod: 0 } ) ), UP );
	kit.box( [ 0.3, 0.29, Z - 0.004 ], [ 0.46, 0.41, Z + 0.007 ], { mat: 'black', bevel: 0, open: [ 'front' ], lod: 1 } );
	// lamp of the interphone and its lid on the right shoulder, pulls on both ends
	kit.at( [ 0.62, 0.35, Z ], () => { kit.box( [ - 0.09, - 0.09, - 0.004 ], [ 0.09, 0.09, 0.05 ], { bevel: 0.008, lod: 1 } ); kit.at( [ 0.02, 0, 0.055 ], { yaw: Math.PI }, () => kit.lamp( 0.045, { depth: 0.03, mat: 'dark' } ) ); } );
	for ( const s of [ - 1, 1 ] ) kit.handle( [ s * 0.94, 0.4, 0.86 ], [ s * 0.94, 0.4, 1.02 ], [ s * 0.05, 0, 0 ], 0.011, { seg: 5 } );

}

/** Launcher box folded down against the left flank: two square tubes one above the other. */
function tow( kit ) {

	const x0 = - 1.5, x1 = - 1.1, y0 = 0.08, y1 = 0.72, z0 = - 0.66, z1 = 0.8, m = ( y0 + y1 ) / 2, x = ( x0 + x1 ) / 2;
	kit.piece( 'tow', () => kit.with( { flex: p => clamp( Math.abs( p[ 2 ] - 0.07 ) / 0.73, 0, 1 ) ** 1.5 * clamp( 0.4 + ( x1 - p[ 0 ] ) / 0.4 * 0.6, 0, 1 ) }, () => {

	kit.prism( 'z', [ [ x0, y0 + 0.09 ], [ x0 + 0.09, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0 + 0.025, y1 ], [ x0, y1 - 0.025 ] ], z0, z1, { bevel: 0.012, cell: 0.22, lod: 3 } );
	// front doors of the two tubes, rear door with its two locks
	for ( const y of [ m - 0.158, m + 0.158 ] ) { kit.at( [ x, y, z0 ], () => kit.stand( [ 0, 0, 0 ], AHEAD, () => { kit.box( [ - 0.17, - 0.004, - 0.143 ], [ 0.17, 0.018, 0.143 ], { bevel: 0.007, lod: 2 } ); kit.prism( 'y', oval( 0, 0, 0.11, 0.1, 0.05, 3 ), 0.014, 0.026, { bevel: 0, lod: 1 } ); for ( const s of [ - 1, 1 ] ) for ( const z of [ - 0.115, 0.115 ] ) kit.bolt( [ s * 0.145, 0.018, z ], UP, 0.01, { washer: false } ); }, UP ) ); kit.hinge( [ x1 - 0.01, y - 0.09, z0 - 0.012 ], [ x1 - 0.01, y + 0.09, z0 - 0.012 ], 0.015, 3 ); }
	kit.prism( 'z', [ [ x0 + 0.03, y0 + 0.11 ], [ x0 + 0.105, y0 + 0.03 ], [ x1 - 0.03, y0 + 0.03 ], [ x1 - 0.03, y1 - 0.03 ], [ x0 + 0.03, y1 - 0.03 ] ], z1 - 0.004, z1 + 0.018, { bevel: 0.007, open: [ 'side0' ], lod: 2 } );
	for ( const y of [ m - 0.15, m + 0.17 ] ) { kit.box( [ x0 + 0.05, y - 0.03, z1 + 0.014 ], [ x0 + 0.17, y + 0.03, z1 + 0.036 ], { bevel: 0, lod: 1 } ); kit.rod( [ x0 + 0.13, y - 0.05, z1 + 0.045 ], [ x0 + 0.13, y + 0.05, z1 + 0.045 ], 0.02, { seg: 8, lod: 1 } ); kit.box( [ x1 - 0.1, y - 0.02, z1 + 0.014 ], [ x1 - 0.02, y + 0.02, z1 + 0.03 ], { bevel: 0, lod: 0 } ); }
	// joint of its two halves, lock and pull on the flank, rims with bolts, lifting eyes
	kit.box( [ x0 - 0.012, y0 + 0.09, 0.06 ], [ x0 + 0.01, y1 + 0.006, 0.085 ], { bevel: 0, lod: 1 } ); kit.box( [ x0 - 0.008, y1 - 0.01, 0.06 ], [ x1, y1 + 0.01, 0.085 ], { bevel: 0, lod: 1 } );
	for ( const y of [ m - 0.12, m + 0.2 ] ) kit.box( [ x0 - 0.026, y - 0.03, 0.02 ], [ x0 + 0.004, y + 0.03, 0.13 ], { bevel: 0, lod: 1 } ); kit.handle( [ x0, m - 0.06, 0.5 ], [ x0, m - 0.06, 0.66 ], [ - 0.045, 0, 0 ], 0.01, { seg: 5 } );
	for ( const z of [ - 0.61, 0.75 ] ) kit.boltRow( [ x0, y0 + 0.13, z ], [ x0, y1 - 0.06, z ], 4, [ - 1, 0, 0 ], 0.011, { washer: false } );
	// canvas pulled over its rear end
	kit.maybe( 0.4, () => kit.with( { mat: 'canvas', burns: true }, () => { const cx = x - 0.005, w = 0.222, h = 0.345, at = ( u, v ) => { const a = - v * Math.PI * 2, s = Math.min( 1, ( 1 - u ) * 5 ) ** 0.45, q = c => Math.sign( c ) * Math.abs( c ) ** 0.36, k = 1 + 0.045 * wobble( u * 5, v * 9, 2 ); return [ cx + q( Math.cos( a ) ) * w * s * k, m + 0.004 + q( Math.sin( a ) ) * h * s * k - 0.03 * u * ( 1 - Math.sin( a ) ) * 0.5, 0.5 + 0.42 * u + 0.02 * Math.sin( v * 20 ) * ( 1 - u ) ]; }; kit.skin( at, [ 9, 20 ], 0.7, { wrapV: true, lod: 2 } ); kit.tube( Array.from( { length: 14 }, ( _, i ) => mad( at( 0.16, i / 14 ), sub( at( 0.16, i / 14 ), [ cx, m, 0.56 ] ), 0.02 ) ), 0.007, { closed: true, seg: 4, lod: 0, mat: 'webbing' } ); } ) );
	for ( const z of [ - 0.35, 0.55 ] ) kit.eye( [ x, y1, z ], UP, 0.035, 0.011, RIGHT, { seg: 6, lod: 0 } );
	kit.tube( [ [ - 1.12, 0.6, 0.79 ], [ - 1.12, 0.6, 0.87 ], [ - 1.0, 0.5, 0.86 ], [ - 0.96, 0.4, 0.74 ] ], 0.016, { mat: 'black', round: 0.05, lod: 1 } );
	// chevron and number of the vehicle
	kit.stand( [ x0, m + 0.01, - 0.3 ], [ - 1, 0, 0 ], () => kit.chevron( 0.3, 0, { lod: 2 } ), UP ); kit.stand( [ x0, m + 0.02, 0.29 ], [ - 1, 0, 0 ], () => kit.number( 1, 0.28, { lod: 2 } ), UP );

	} ) );
	// arm that swings the box up, with the cable of the launcher torn out
	kit.stump( 'tow', () => { ragged( kit, [ x1 - 0.008, 0.15, - 0.18 ], [ x1 - 0.008, 0.15, 0.32 ], [ - 1, 0.1, 0 ], [ 0, - 1, 0 ], { deep: 0.07, n: 6, seed: 5 } ); ragged( kit, [ x1 - 0.008, 0.4, - 0.18 ], [ x1 - 0.008, 0.4, 0.32 ], [ - 1, 0, 0 ], UP, { deep: 0.06, n: 6, seed: 8 } ); wires( kit, [ - 0.97, 0.42, 0.6 ], [ - 1, 0.3, 0.2 ], { n: 3, long: 0.3, spread: 0.03, seed: 4, r: 0.01 } ); } );
	kit.box( [ x1 - 0.01, 0.13, - 0.2 ], [ - 0.95, 0.42, 0.34 ], { bevel: 0.012, lod: 2 } ); kit.rod( [ - 1.02, 0.45, - 0.24 ], [ - 1.02, 0.45, 0.38 ], 0.05, { seg: 12 } ); for ( const z of [ - 0.17, 0.3 ] ) kit.box( [ x1 - 0.01, 0.4, z - 0.035 ], [ - 0.94, 0.52, z + 0.035 ], { bevel: 0, lod: 0 } );

}

/** Roof of the turret: gunner's hatch, commander's ring of vision blocks, box sight beside the gun, the tall sight at the right rear, whips. */
function roof( def, kit ) {

	const y = 0.745;
	kit.bone( 'hatch_gunner', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.8, at: [ - 0.4, y + 0.02, 0.7 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.8, at: [ 0.42, 0.98, 0.52 ] } );
	for ( const id of [ 'hatch_driver', 'hatch_gunner', 'hatch_commander' ] ) kit.piece( id, { bones: [ id ] } );
	kit.on( 'turret', () => {

		kit.at( [ - 0.4, y, 0.34 ], () => { kit.hatch( 0.29, { h: 0.06, dome: 0.025, collar: 0.05, bone: 'hatch_gunner', mat: 'walk' } ); kit.boltRing( [ 0, 0.034, 0 ], UP, 0.318, 12, 0.009, { mat: 'walk', washer: false } ); for ( const a of [ 0.75, 1.5, 2.25 ] ) vision( kit, [ - Math.sin( a ) * 0.4, 0, - Math.cos( a ) * 0.4 ], a, 0.19, 0.1, 0.11 ); } );
		// commander: collar, drum with vision blocks round it, padded lid
		kit.at( [ 0.42, 0, 0.18 ], () => {

			kit.lathe( [ [ y - 0.01, 0.39 ], [ y + 0.03, 0.39 ], [ y + 0.045, 0.375 ], [ y + 0.045, 0.325 ], [ 0.965, 0.32 ], [ 0.985, 0.305 ], [ 0.985, 0.27 ] ], { axis: 'y', crease: 40, lod: 3 } ); kit.boltRing( [ 0, y + 0.038, 0 ], UP, 0.36, 16, 0.009, { washer: false } );
			for ( let i = 0; i < 8; i ++ ) { const a = ( i + 0.5 ) / 8 * Math.PI * 2; kit.at( [ - Math.sin( a ) * 0.335, y + 0.05, - Math.cos( a ) * 0.335 ], { yaw: a }, () => { kit.prism( 'x', [ [ 0.05, 0 ], [ 0.05, 0.185 ], [ - 0.045, 0.165 ], [ - 0.045, 0.145 ], [ - 0.03, 0.02 ], [ - 0.03, 0 ] ], - 0.11, 0.11, { bevel: 0, lod: 1 } ); kit.plate( [ [ 0.088, 0.03, - 0.034 ], [ - 0.088, 0.03, - 0.034 ], [ - 0.088, 0.138, - 0.046 ], [ 0.088, 0.138, - 0.046 ] ], 0.01, { mat: 'filter', bevel: 0, lod: 2 } ); } ); }
			kit.at( [ 0, 0.945, 0 ], () => kit.hatch( 0.275, { h: 0.05, dome: 0.02, collar: 0.025, bone: 'hatch_commander', mat: 'walk' } ) );

		} );
		sight( kit ); civ( kit );
		// hoods, vents and leads
		kit.at( [ 0.02, y, 0.72 ], () => { kit.lathe( [ [ - 0.01, 0.11 ], [ 0.05, 0.11 ], [ 0.07, 0.09 ], [ 0.07, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.07, 0 ], UP, 0.07, 6, 0.009, { washer: false } ); } );
		kit.box( [ - 0.03, y, - 0.6 ], [ 0.22, y + 0.05, - 0.38 ], { bevel: 0.008, lod: 1 } ); kit.boltRow( [ 0.01, y + 0.05, - 0.56 ], [ 0.18, y + 0.05, - 0.56 ], 3, UP, 0.01, { washer: false } ); kit.boltRow( [ 0.01, y + 0.05, - 0.42 ], [ 0.18, y + 0.05, - 0.42 ], 3, UP, 0.01, { washer: false } );
		kit.tube( [ [ - 0.2, y + 0.012, - 0.1 ], [ - 0.06, y + 0.012, 0.1 ], [ - 0.02, y + 0.012, 0.5 ], [ 0.3, y + 0.012, 0.72 ] ], 0.013, { mat: 'black', round: 0.1, lod: 0 } );
		// mast of the wind and position receiver
		kit.at( [ - 0.12, y, 0.93 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.03, 0.045 ], [ 0.04, 0.018 ], [ 0.36, 0.016 ], [ 0.36, 0 ] ], { axis: 'y', seg: 10, lod: 2 } ); kit.lathe( [ [ 0.35, 0.03 ], [ 0.365, 0.062 ], [ 0.4, 0.07 ], [ 0.43, 0.055 ], [ 0.445, 0 ] ], { axis: 'y', seg: 14, mat: 'dark', lod: 2 } ); } );
		for ( const s of [ - 1, 1 ] ) kit.handle( [ s * 0.83, y, - 0.2 ], [ s * 0.83, y, 0.28 ], [ 0, 0.07, 0 ], 0.012, { seg: 5 } );

	} );
	for ( const [ n, frame, at, L ] of [ [ 'whip_l', 'turret', [ - 0.74, y, 0.66 ], 2.7 ], [ 'whip_r', 'turret', [ 0.78, y, 0.56 ], 2.45 ], [ 'whip_h', 'hull', [ - 1.18, 1.84, 2.95 ], 2.3 ] ] ) { kit.bone( n, { frame, kind: 'sway', at, length: L, stiff: 7.5 } ); kit.antenna( n, at, L ); }

}

/** Gunner's sight: armoured box with two deep windows, its doors swung to the sides. */
function sight( kit ) {

	const x0 = - 0.72, x1 = - 0.16, z0 = - 0.62, z1 = - 0.06, x = ( x0 + x1 ) / 2;
	kit.box( [ x0, 0.72, z0 ], [ x1, 1.06, z1 ], { bevel: 0.014, lod: 3, open: [ 'bottom' ] } );
	kit.box( [ x0 - 0.012, 1.052, z0 - 0.07 ], [ x1 + 0.012, 1.078, z1 + 0.01 ], { bevel: 0.007, lod: 2, mat: 'walk' } ); kit.boltRow( [ x0 + 0.05, 1.078, z0 + 0.03 ], [ x1 - 0.05, 1.078, z0 + 0.03 ], 5, UP, 0.011, { mat: 'walk', washer: false } ); kit.boltRow( [ x0 + 0.05, 1.078, z1 - 0.05 ], [ x1 - 0.05, 1.078, z1 - 0.05 ], 5, UP, 0.011, { mat: 'walk', washer: false } );
	for ( const [ dx, w ] of [ [ - 0.135, 0.2 ], [ 0.13, 0.21 ] ] ) kit.stand( [ x + dx, 0.905, z0 ], AHEAD, () => kit.window( w, 0.2, { rim: 0.024, deep: 0.024, glass: 'coated' } ), UP );
	for ( const s of [ - 1, 1 ] ) { kit.at( [ x + s * 0.285, 0.9, z0 - 0.012 ], { yaw: - s * 0.55 }, () => { kit.box( [ s > 0 ? 0 : - 0.24, - 0.13, - 0.014 ], [ s > 0 ? 0.24 : 0, 0.13, 0.014 ], { bevel: 0.006, lod: 1 } ); kit.box( [ s > 0 ? 0.04 : - 0.2, - 0.09, - 0.022 ], [ s > 0 ? 0.2 : - 0.04, 0.09, - 0.012 ], { bevel: 0, lod: 0 } ); } ); kit.hinge( [ x + s * 0.287, 0.79, z0 - 0.012 ], [ x + s * 0.287, 1.01, z0 - 0.012 ], 0.013, 3 ); kit.boltRow( [ x + s * 0.28, 0.8, z0 + 0.12 ], [ x + s * 0.28, 0.8, z1 - 0.06 ], 4, [ s, 0, 0 ], 0.011, { washer: false } ); }
	kit.at( [ x + 0.02, 1.078, - 0.3 ], () => { kit.lathe( [ [ - 0.005, 0.1 ], [ 0.05, 0.1 ], [ 0.065, 0.085 ], [ 0.065, 0 ] ], { axis: 'y', lod: 1 } ); kit.boltRing( [ 0, 0.065, 0 ], UP, 0.065, 6, 0.008, { washer: false } ); } );

}

/** The commander's own sight: cone, neck, square head with cut corners, one round window under a hood. */
function civ( kit ) {

	// its foot stays in the roof, with the plugs torn out
	kit.stump( 'civ', () => kit.at( [ 0.52, 0, 0.78 ], () => { kit.lathe( [ [ 0.735, 0.262 ], [ 0.835, 0.262 ], [ 0.85, 0.245 ], [ 0.853, 0.2 ], [ 0.79, 0.19 ] ], { axis: 'y', crease: 30, lod: 2 } ); kit.lathe( [ [ 0.8, 0.195 ], [ 0.8, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 2 } ); wires( kit, [ 0, 0.8, 0 ], [ 0.4, 1, 0.3 ], { n: 5, long: 0.3, spread: 0.045, seed: 7, r: 0.01 } ); } ) );
	kit.piece( 'civ', () => kit.with( { flex: p => clamp( ( p[ 1 ] - 0.9 ) / 0.65, 0, 1 ) }, () => kit.at( [ 0.52, 0, 0.78 ], () => {

		kit.lathe( [ [ 0.735, 0.262 ], [ 0.835, 0.262 ], [ 0.85, 0.245 ], [ 0.853, 0.19 ], [ 0.87, 0.175 ], [ 1.0, 0.17 ], [ 1.01, 0.235 ], [ 1.035, 0.235 ], [ 1.036, 0.1 ] ], { axis: 'y', crease: 30, lod: 3 } ); kit.boltRing( [ 0, 0.85, 0 ], UP, 0.22, 10, 0.0095, { washer: false } );
		const cut = ( a, b, c ) => [ [ a, b - c ], [ a - c, b ], [ c - a, b ], [ - a, b - c ], [ - a, c - b ], [ c - a, - b ], [ a - c, - b ], [ a, c - b ] ];
		kit.prism( 'y', cut( 0.154, 0.17, 0.06 ), 1.03, 1.545, { bevel: 0.012, lod: 3 } ); kit.prism( 'y', cut( 0.172, 0.188, 0.066 ), 1.535, 1.565, { bevel: 0.008, lod: 2, mat: 'walk' } );
		// deep boxes on both sides make the head wider than high: electronics on the left, open below; bearing on the right down to the ring
		for ( const [ s, w, h0, h1, d ] of [ [ - 1, 0.292, 1.17, 1.5, 0.15 ], [ 1, 0.252, 1.04, 1.53, 0.135 ] ] ) { kit.prism( 'x', [ [ - d + 0.03, h0 ], [ d - 0.03, h0 ], [ d, h0 + 0.035 ], [ d, h1 - 0.05 ], [ d - 0.04, h1 ], [ 0.04 - d, h1 ], [ - d, h1 - 0.05 ], [ - d, h0 + 0.035 ] ], s * 0.15, s * w, { bevel: 0.009, lod: 3 } ); for ( const z of [ - d + 0.03, d - 0.03 ] ) kit.boltRow( [ s * w, h0 + 0.06, z ], [ s * w, h1 - 0.07, z ], 4, [ s, 0, 0 ], 0.0105, { washer: false } ); }
		kit.box( [ - 0.12, 1.09, 0.17 ], [ 0.12, 1.47, 0.215 ], { bevel: 0.01, lod: 2 } ); for ( let i = 0; i < 5; i ++ ) kit.box( [ - 0.1, 1.135 + i * 0.066, 0.213 ], [ 0.1, 1.157 + i * 0.066, 0.227 ], { bevel: 0, lod: 0 } );
		// window
		kit.at( [ 0, 1.32, - 0.17 ], () => { kit.lathe( [ [ 0.01, 0.125 ], [ - 0.055, 0.125 ], [ - 0.06, 0.118 ], [ - 0.06, 0.1 ], [ - 0.02, 0.095 ] ], { crease: 40, lod: 2 } ); kit.lathe( [ [ - 0.02, 0.097 ], [ - 0.024, 0.06 ], [ - 0.026, 0 ] ], { mat: 'coated', crease: 60, face: - 1, lod: 2 } ); kit.lathe( [ [ 0.0, 0.142 ], [ - 0.075, 0.142 ], [ - 0.075, 0.13 ], [ - 0.002, 0.13 ] ], { arc: [ - 0.1, Math.PI + 0.1 ], lod: 1 } ); } );
		kit.stand( [ 0, 1.14, - 0.174 ], AHEAD, () => { kit.box( [ - 0.08, 0, - 0.03 ], [ 0.08, 0.02, 0.03 ], { bevel: 0, lod: 1 } ); }, UP );
		kit.eye( [ 0, 1.565, 0.06 ], UP, 0.03, 0.009, RIGHT, { seg: 6, lod: 0 } ); kit.tube( [ [ 0.1, 1.08, 0.2 ], [ 0.12, 0.9, 0.235 ], [ 0.08, 0.77, 0.24 ], [ - 0.1, 0.757, 0.22 ] ], 0.014, { mat: 'black', round: 0.06, lod: 1 } );

	} ) ) );

}

/** Shield with the smooth cone of the rotor, thin barrel with a slotted brake, port of the machine gun on its right. */
function gun( def, kit ) {

	const F = 'turret_gun', at = ( x, y, fn ) => kit.stand( [ x, y, shieldZ( y ) ], SHIELD, fn, UP );
	kit.on( F, () => {

		kit.armour( () => true, { bevel: 0.02, cell: 0.2, lod: 3 } );
		for ( const x of [ - 0.31, 0.31 ] ) for ( const y of [ - 0.37, - 0.22, - 0.07, 0.08, 0.23 ] ) at( x, y, () => kit.bolt( [ 0, 0, 0 ], UP, 0.0145, { washer: false } ) ); for ( const x of [ - 0.15, 0, 0.15 ] ) for ( const y of [ - 0.38, 0.245 ] ) at( x, y, () => kit.bolt( [ 0, 0, 0 ], UP, 0.0145, { washer: false } ) );
		kit.lathe( [ [ - 0.14, 0.232 ], [ - 0.27, 0.232 ], [ - 0.305, 0.212 ], [ - 0.44, 0.176 ], [ - 0.6, 0.128 ], [ - 0.75, 0.084 ], [ - 0.78, 0.07 ], [ - 0.78, 0.03 ] ], { crease: 28, lod: 3, cell: 0.2 } ); for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * Math.PI * 2; kit.bolt( [ Math.sin( a ) * 0.204, Math.cos( a ) * 0.204, - 0.335 ], unit( [ Math.sin( a ), Math.cos( a ), - 0.27 ] ), 0.011, { washer: false } ); }
		// coaxial gun, lamp port below it
		at( 0.262, 0.02, () => { kit.prism( 'y', oval( 0, 0, 0.055, 0.1, 0.03, 3 ), - 0.02, 0.05, { bevel: 0.006, lod: 1 } ); kit.box( [ - 0.03, 0.045, - 0.06 ], [ 0.03, 0.052, 0.06 ], { mat: 'inside', bevel: 0, lod: 1 } ); } );
		kit.lathe( [ [ - 0.2, 0.017 ], [ - 0.36, 0.015 ], [ - 0.36, 0.019 ], [ - 0.42, 0.018 ], [ - 0.42, 0.006 ] ], { mat: 'dark', seg: 10, lod: 0 } );

	} );
	kit.bone( 'barrel', { frame: F, kind: 'recoil', weapon: 'm242', stroke: 0.1 } );
	kit.on( 'barrel', () => kit.with( { mat: 'dark', heat: { barrel: p => 1.05 + p[ 2 ] * 0.3 } }, () => {

		kit.barrel( [ [ - 0.5, 0.05 ], [ - 0.86, 0.049 ], [ - 0.87, 0.04 ], [ - 1.45, 0.035 ], [ - 1.96, 0.031 ], [ - 1.965, 0.041 ], [ - 2.15, 0.041 ] ], 0.0135, { seg: 16 } ); kit.rod( [ 0, 0, - 0.6 ], [ 0, 0, - 2.15 ], 0.06, { seg: 12, from: 3, lod: 3 } );   // far away the thin tube would fall between the pixels
		for ( let i = 0; i < 6; i ++ ) { const a = i / 6 * Math.PI * 2; for ( const z of [ - 2.01, - 2.06, - 2.11 ] ) kit.stand( [ Math.cos( a ) * 0.0405, Math.sin( a ) * 0.0405, z ], [ Math.cos( a ), Math.sin( a ), 0 ], () => kit.lathe( [ [ 0, 0.0095 ], [ 0.0015, 0 ] ], { axis: 'y', mat: 'inside', seg: 8, lod: 0, face: 1 } ) ); }
		kit.lathe( [ [ - 0.84, 0.056 ], [ - 0.845, 0.062 ], [ - 0.885, 0.062 ], [ - 0.89, 0.05 ] ], { lod: 1 } );

	} ) );
	kit.on( F, () => kit.hot( 'barrel', [ 0, 0, - 0.9 ], 0.35, 0.5, 0.5 ) );

}

/** What the crew hangs on it: differs from vehicle to vehicle. */
function stowage( kit ) {

	// soft bags lose their shape with few points: from level 2 on a block of the same size and cloth stands in for them
	const far = ( w, h, l, mat, fn ) => { kit.with( { cap: 1 }, fn ); kit.with( { mat, burns: true }, () => kit.box( [ - w / 2, 0.01, - l / 2 ], [ w / 2, h, l / 2 ], { bevel: 0, from: 2, lod: 2 } ) ); };

	kit.on( 'hull', () => {

		// packs along the upper edge of the flanks, back to the wall
		for ( const s of [ - 1, 1 ] ) for ( const [ z, share ] of [ [ 0.95, 0.8 ], [ 1.75, 0.6 ] ] ) kit.piece( \`plate_\${ R( s ) }3\`, () => kit.maybe( share, () => kit.at( [ s * 1.74, 1.17, z ], { yaw: - s * Math.PI / 2 }, () => { if ( z < 1.2 ) far( 0.4, 0.5, 0.26, 'coyote', () => kit.rucksack( { s: 0.92, seed: z * 3 + s, roll: false } ) ); else { far( 0.6, 0.46, 0.24, 'canvas', () => { kit.bag( 0.62, 0.36, 0.26, { mat: 'canvas', seed: 5 + s } ); kit.at( [ 0.02, 0.33, 0.02 ], () => kit.tarpRoll( 0.66, 0.075, { seed: 8 + s } ) ); } ); } } ) ) );
		// load behind the turret, out of the reach of the launcher box; every piece may be missing by itself, so none leaves its shade behind
		const y = 1.845; kit.maybe( 0.55, () => kit.at( [ - 0.55, y, 2.88 ], { yaw: 0.06 }, () => far( 0.78, 0.25, 0.4, 'canvas', () => kit.bag( 0.8, 0.27, 0.42, { mat: 'canvas', seed: 11 } ) ) ) ); kit.maybe( 0.5, () => kit.at( [ 0.52, y, 2.86 ], { yaw: - 0.08 }, () => kit.crate( 0.5, 0.28, 0.36, { mat: 'tarp' } ) ) );
		kit.maybe( 0.5, () => kit.at( [ - 0.1, y + 0.055, 2.56 ], { yaw: 0.02 }, () => kit.tarpRoll( 1.5, 0.095, { seed: 5, cords: 5 } ) ) );
		// net thrown over the bow
		kit.maybe( 0.35, () => net( kit, ( u, v ) => { const z = - 1.96 - 0.6 * v - 0.05 * Math.sin( u * 7 ), x = - 1.0 + 1.5 * u + 0.04 * Math.sin( v * 5 ), edge = t => Math.min( 1, 6 * Math.min( t, 1 - t ) ); return [ x, glacisY( z ) - 0.03 + 0.06 * edge( u ) * edge( v ) + 0.05 * Math.sin( v * Math.PI ) * Math.sin( u * Math.PI ), z ]; }, [ 18, 9 ], 1.0, { seed: 4, tufts: 290, rags: 44, lift: 0.035, drop: 0.09 } ) );

	} );
	kit.on( 'turret', () => {

		// net bundled over the left half of the stern, a pack hung on the right half, odds and ends
		kit.piece( 'bustle', () => { kit.maybe( 0.45, () => net( kit, ( u, v ) => { const a = 0.02 - 1.14 * u, t = Math.min( 1, Math.max( 0, v * 1.9 ) ), R = 0.98 + 0.36 * t ** 0.8; return [ Math.sin( a ) * R, 0.79 - 0.13 * t * t - Math.max( 0, v - 0.5 ) * ( 0.36 + 0.42 * Math.sin( Math.PI * u ) ) + 0.02 * Math.sin( u * 9 ), 0.2 + Math.cos( a ) * R ]; }, [ 14, 8 ], 1.0, { seed: 6, tufts: 270, rags: 40, lift: 0.045, drop: 0.16, double: true } ) );
		kit.maybe( 0.55, () => kit.at( [ 0.34, 0.13, 1.38 ], { yaw: - 0.05 }, () => far( 0.54, 0.38, 0.22, 'coyote', () => kit.bag( 0.56, 0.4, 0.24, { mat: 'coyote', seed: 21 } ) ) ) ); } );
		kit.maybe( 0.5, () => kit.at( [ - 0.4, 0.75, 0.86 ], { yaw: 0.35 }, () => kit.crate( 0.32, 0.2, 0.2 ) ) );
		kit.maybe( 0.45, () => kit.at( [ 1.13, 0.52, 0.02 ], { yaw: Math.PI / 2 }, () => kit.tarpRoll( 0.8, 0.075, { seed: 3 } ) ) );

	} );

}
`;export{e as default};