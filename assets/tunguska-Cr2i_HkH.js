var e=`// 2S6M Tunguska. Hull, turret body and gun cradles are the armour plates of the definition; what is bolted to them was measured in photographs whose cameras were worked out first: docs/reference/tunguska.md.
// All coordinates below are those of the hull at rest, also inside turret, guns, launchers and radars ( inside() shifts them ): that is how they were read off the pictures.
import { applyScheme, teethOf } from './plates.js';
import { TEX, add, mul, mad, unit, sub, len, wobble } from './kit.js';
import { ragged, wires, feet } from './scraps.js';

const UP = [ 0, 1, 0 ], OUT = [ 1, 0, 0 ], FORE = [ 0, 0, - 1 ], AFT = [ 0, 0, 1 ], TAU = Math.PI * 2, SIDE = 1.49;
const lr = s => s > 0 ? 'r' : 'l', GUN = [ 'turret_gun', 2.64, 0.5 ], AXLE = 0.83;
/** Where the origin of the hull lies in every frame while everything looks ahead. */
const FROM = { hull: [ 0, 0, 0 ], turret: [ 0, - 1.8, 0.82 ], turret_gun: [ 0, - 2.64, - 0.5 ], launcher_gun: [ 0, - 2.4, - 0.55 ], tracker: [ 0, - 2.56, 2.12 ], tracker_gun: [ 0, - 2.56, 2.12 ] };
const inside = ( kit, frame, fn ) => kit.on( frame, () => kit.at( FROM[ frame ], fn ) ), local = ( frame, p ) => add( p, FROM[ frame ] );
/** Heights of the sloping plates: bow deck, front plate of the driver, shoulders beside him, engine deck behind z = 2.9; the bow plate as z at a height. */
const bowY = z => 1.26 + ( z + 3.94 ) * 0.2069, nicheY = z => 1.38 + ( z + 3.36 ) * 0.8571, shoulderY = z => 1.62 + ( z + 3.35 ) * 0.375, tailY = z => 1.835 - ( z - 2.9 ) * 0.1814, beakZ = y => - 3.7 - ( y - 0.93 ) * ( y > 0.93 ? 0.7273 : 0.7442 );
const BOW = unit( [ 0, 1, - 0.2069 ] ), NICHE = unit( [ 0, 0.49, - 0.42 ] ), SHOULDER = unit( [ 0, 1, - 0.375 ] ), BEAK = unit( [ 0, - 0.59, - 0.807 ] ), TAIL = unit( [ 0, 1, 0.1814 ] );

/**
 * Plates the model leaves on purpose. antenna, post: a hollow reflector, a ball and the arm of the feed for three flat boards. dish: a drum with a rim. mount: a round table. sight_box, cupola, head: round things drawn as a few flats.
 * strip: bent along its middle. bin, tray: hoods with rounded backs. tubes: eight round containers in place of two boxes. Checked by test/vehicle-view.test.js.
 */
export const OFF_PLATES = /^(antenna|post|dish|mount|sight_box|cupola|head|tubes)/;

export function build( def, kit ) {

	applyScheme( def, kit ); kit.surface( 'paint', { dirt: 0.24, chip: 0.5 } );
	kit.surface( 'walk', { from: 'paint', tex: TEX.GRIT, tile: 0.3, bump: 0.5, dirt: 0.4, chip: 0.7 } );
	kit.surface( 'low', { from: 'paint', dirt: 0.5, chip: 0.6 } );                                          // sheet beside the running gear
	kit.surface( 'guard', { from: 'paint', dirt: 0.12, chip: 0.6 } );                                        // leans outwards: the shader would bury it in dust, on the photographs it is as green as the hull
	kit.surface( 'wheel', { from: 'paint', dirt: 0.3, chip: 0.8 } );
	kit.surface( 'gun', { from: 'dark', color: [ 33, 36, 46 ], dirt: 0.06 } );                                // blued steel, bluish on every photograph
	kit.surface( 'mesh', { from: 'paint', color: [ 40, 44, 38 ], dirt: 0.7 } );
	kit.surface( 'pale', { from: 'white', color: [ 188, 186, 172 ], rough: 0.9, dirt: 0.5, chip: 1.2 } );       // numbers and the padded rim on the bow
	hull( kit ); bow( kit ); deck( kit ); flanks( kit ); guards( kit ); stern( kit ); gear( def, kit ); turret( kit ); sides( kit ); roof( kit ); house( kit ); searchRadar( kit ); trackRadar( kit ); guns( kit ); launchers( kit );
	// the V-46 stands behind the bulkhead; its exhaust and the cooling air leave through the slot in the left side
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0.1, 1.82, 1.9 ], 0.85, 0.8, 0.45 ); for ( const z of [ 1.45, 1.97, 2.49 ] ) kit.hot( 'exhaust', [ - 1.49, 1.34, z ], 0.12, 0.5, 0.17, p => p[ 0 ] < - 1.3 && p[ 1 ] > 1.02 ? 1 : 0 ); kit.hot( 'engine', [ 0.5, 1.7, - 3.0 ], 0.35, 0.35, 0.16 ); } );

}

// ---------------------------------------------------------------- small things used in several places

/** Long weld seams, each a list of points: a bead of uneven width. */
function welds( kit, r, lines, o = {} ) {

	for ( const l of lines ) { const q = [ l[ 0 ] ]; for ( let i = 1; i < l.length; i ++ ) { const d = sub( l[ i ], l[ i - 1 ] ), n = Math.max( 1, Math.round( len( d ) / 0.3 ) ); for ( let k = 1; k <= n; k ++ ) q.push( mad( l[ i - 1 ], d, k / n ) ); } kit.tube( q, t => r * ( 0.9 + 0.22 * wobble( t * 31, l[ 0 ][ 0 ] * 9, l[ 0 ][ 2 ] ) ), { seg: 4, lod: 0, cap: false, ...o } ); }

}

/** Rectangle with round corners, counter-clockwise: a0 .. a1 by b0 .. b1; r may differ from corner to corner ( low-low, high-low, high-high, low-high ). */
function pane( a0, a1, b0, b1, r, n = 3 ) {

	const R = Array.isArray( r ) ? r : [ r, r, r, r ], out = []; [ [ a0, b0, 1, 1, 2 ], [ a1, b0, - 1, 1, 3 ], [ a1, b1, - 1, - 1, 0 ], [ a0, b1, 1, - 1, 1 ] ].forEach( ( [ a, b, u, v, q ], k ) => { if ( R[ k ] < 0.004 ) return out.push( [ a, b ] ); for ( let i = 0; i <= n; i ++ ) { const t = ( q + i / n ) * Math.PI / 2; out.push( [ a + u * R[ k ] + Math.cos( t ) * R[ k ], b + v * R[ k ] + Math.sin( t ) * R[ k ] ] ); } } ); return out;

}

/** Perforated sheet, w ( x ) by l ( z ), standing: staggered dark holes, from the second level on a dark field instead of them. */
function holes( kit, w, l, { pitch = 0.024, r = 0.0075, lift = 0.0015, field = true } = {} ) {

	const nz = Math.floor( l / ( pitch * 0.87 ) ), nx = Math.floor( w / pitch );
	kit.levels( 1, { mat: 'inside', lod: 0 }, () => { const put = ( x, z ) => kit.sink.v( [ x, lift, z ], UP, 0.2, 0 ); for ( let i = 0; i < nz; i ++ ) for ( let j = 0; j < nx - i % 2; j ++ ) { const x = ( j + 0.5 + i % 2 / 2 - nx / 2 ) * pitch, z = ( i + 0.5 - nz / 2 ) * pitch * 0.87, a = put( x, z - r ), b = put( x - r, z ), c = put( x, z + r ), d = put( x + r, z ); kit.sink.t( a, b, c ); kit.sink.t( a, c, d ); } } );
	if ( field ) kit.patch( [ [ - w / 2, lift, l / 2 ], [ w / 2, lift, l / 2 ], [ w / 2, lift, - l / 2 ], [ - w / 2, lift, - l / 2 ] ], UP, { mat: 'mesh', from: 1, lod: 2 } );

}

/** Pressed lid of a locker in the side of the hull: a pan with round corners, two square-headed locks, two hinges on one end. Written for the right side; z0 < z1. */
function lid( kit, z0, z1, y0, y1, { hinges = 0, r = 0.085, t = 0.034, corner = null, locks = 2 } = {} ) {

	kit.prism( 'x', pane( z0, z1, y0, y1, corner ?? r ), SIDE - 0.004, SIDE + t, { bevel: 0.016, cell: 0.35, lod: 2 } );
	if ( locks ) for ( const v of locks > 1 ? [ 0.16, 0.84 ] : [ 0.5 ] ) kit.bolt( [ SIDE + t, y0 + ( y1 - y0 ) * v, hinges > 0 ? z0 + 0.09 : z1 - 0.09 ], OUT, 0.014 );
	if ( hinges ) for ( const v of [ 0.2, 0.8 ] ) { const y = y0 + ( y1 - y0 ) * v, z = hinges > 0 ? z1 : z0, d = hinges; kit.box( [ SIDE, y - 0.028, Math.min( z - d * 0.03, z + d * 0.035 ) ], [ SIDE + 0.032, y + 0.028, Math.max( z - d * 0.03, z + d * 0.035 ) ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.rod( [ SIDE + 0.03, y - 0.045, z + d * 0.012 ], [ SIDE + 0.03, y + 0.045, z + d * 0.012 ], 0.012, { seg: 8, lod: 0 } ); }

}

/** Tension latch, standing. Its lever points along -z. */
const latch = kit => kit.stamp( 'latch', () => { kit.box( [ - 0.02, 0, - 0.012 ], [ 0.02, 0.012, 0.05 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.012, 0.008, - 0.055 ], [ 0.012, 0.022, 0.03 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.022, 0, - 0.07 ], [ 0.022, 0.016, - 0.045 ], { bevel: 0.003, cell: 0, lod: 0 } ); } );

/** Round lid with a soft dome on its bone: dark hole below, collar, hinge towards +z. Standing on the roof at \`at\`. */
function roundHatch( kit, name, at, R, o = {} ) {

	kit.at( at, () => { kit.lathe( [ [ 0.003, R - 0.02 ], [ 0.003, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 1 } ); kit.hatch( R, { h: 0.045, dome: 0.035, hinges: 2, bone: name, mat: 'walk', ...o } ); } ); kit.piece( name, { bones: [ name ] } );

}

// ---------------------------------------------------------------- hull

function hull( kit ) {

	kit.bone( 'hatch_driver', { kind: 'hatch', axis: OUT, open: 1.7, at: [ - 0.55, 1.83, - 2.24 ] } );
	kit.on( 'hull', () => {

		kit.with( { soot: p => p[ 0 ] < - 1.4 && p[ 2 ] > 0.9 ? 0.5 * Math.exp( - ( ( Math.max( 0, Math.abs( p[ 2 ] - 2.2 ) - 0.9 ) / 0.4 ) ** 2 ) - ( ( p[ 1 ] - 1.36 ) / 0.2 ) ** 2 ) : 0 }, () => kit.armour( p => ! /^(strip|flap|bin|tray|hatch_driver)/.test( p.id ), { bevel: 0.014, cell: 0.3, lod: 3, matOf: p => /^(belly|side_low|track_floor|lower|rear_(belly|low|ledge))/.test( p.id ) ? 'low' : p.id === 'grille' ? 'mesh' : /^(roof|deck)/.test( p.id ) ? 'walk' : 'paint' } ) );
		kit.cavity( [ - 0.76, 0.62, - 1.58 ], [ 0.76, 1.79, - 0.06 ], { open: [ 'top' ] } ); kit.cavity( [ - 0.77, 1.1, - 2.76 ], [ - 0.33, 1.79, - 2.32 ], { open: [ 'top' ] } );
		// seams: front plate, belly corner, shoulder, the joint in front of the engine
		kit.both( () => welds( kit, 0.008, [ [ [ 1.488, 1.262, - 3.945 ], [ 1.488, 0.93, - 3.703 ] ], [ [ SIDE, 1.383, - 3.36 ], [ SIDE, 1.622, - 3.352 ], [ SIDE, 1.8, - 2.872 ] ], [ [ SIDE + 0.001, 1.79, 0.81 ], [ SIDE + 0.001, 1.23, 0.81 ] ], [ [ 1.022, 0.5, - 3.38 ], [ 1.022, 0.92, - 3.692 ] ] ] ) );
		welds( kit, 0.008, [ [ [ - 1.48, 1.261, - 3.942 ], [ 1.48, 1.261, - 3.942 ] ], [ [ - 0.93, 1.8, - 2.871 ], [ - 0.93, 1.622, - 3.35 ], [ - 0.93, 1.385, - 3.36 ] ], [ [ 0.1, 1.8, - 2.871 ], [ 0.1, 1.622, - 3.35 ], [ 0.1, 1.385, - 3.36 ] ] ] );
		// driver's lid, eight-sided with a soft crown, three periscopes of his before it
		roundHatch( kit, 'hatch_driver', [ - 0.55, 1.8, - 2.54 ], 0.29, { h: 0.055 } );
		for ( const [ x, a ] of [ [ - 0.78, 0.35 ], [ - 0.55, 0 ], [ - 0.32, - 0.35 ] ] ) kit.periscope( [ x, 1.8, - 2.86 + Math.abs( a ) * 0.12 ], a, { w: 0.17, h: 0.07, d: 0.1 } );

	} );

}

/** Bow: coupling gear on the front plate, tow ropes and the tow bar's channel on the short deck, lamps under hoods, the driver's window under its raised flap, the lid of the auxiliary turbine, hood and box on the shoulders. */
function bow( kit ) {

	kit.on( 'hull', () => {

		const front = ( x, y, fn ) => kit.stand( [ x, y, beakZ( y ) ], BEAK, fn, UP ), ondeck = ( x, z, fn ) => kit.stand( [ x, bowY( z ), z ], BOW, fn, FORE );
		kit.both( s => {

			// tow hook: a foot, a thick horn that turns up, the spring that closes it
			front( 0.85, 0.96, () => { kit.box( [ - 0.055, 0, - 0.07 ], [ 0.055, 0.022, 0.16 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.tube( [ [ 0, 0.01, - 0.04 ], [ 0, 0.1, - 0.03 ], [ 0, 0.115, 0.12 ], [ 0, 0.05, 0.17 ], [ 0, 0.045, 0.1 ] ], t => 0.034 - 0.012 * Math.max( 0, t - 0.6 ), { round: 0.055, seg: 8, lod: 2 } ); kit.rod( [ - 0.045, 0.06, 0.02 ], [ 0.045, 0.06, 0.02 ], 0.012, { seg: 6, mat: 'steel', lod: 0 } ); } );
			front( 0.52, 1.07, () => { kit.eye( [ 0, 0, 0 ], UP, 0.062, 0.021, OUT, { lod: 1 } ); } ); front( 0.42, 0.84, () => kit.eye( [ 0, 0, 0 ], UP, 0.05, 0.016, OUT, { lod: 1 } ) );
			// sheet with three slots that guards the belly beside the track
			front( 0.94, 0.72, () => { kit.box( [ - 0.12, 0, - 0.11 ], [ 0.12, 0.014, 0.11 ], { bevel: 0.004, cell: 0, lod: 1, mat: 'low' } ); for ( const x of [ - 0.07, 0, 0.07 ] ) kit.mark( pane( x - 0.018, x + 0.018, - 0.07, 0.07, 0.016 ).reverse(), { mat: 'inside', lift: 0.016, lod: 0 } ); } );
			// step on the outer end of the bow deck
			ondeck( 1.26, - 3.8, () => { kit.box( [ - 0.13, 0, - 0.085 ], [ 0.13, 0.006, 0.085 ], { bevel: 0.002, cell: 0, lod: 0, mat: 'walk' } ); holes( kit, 0.24, 0.15, { pitch: 0.036, r: 0.011, lift: 0.0075, field: false } ); } );
			lamps( kit, s );

		} );
		// black heads of the coupling between the eyes, a strap over the edge, the loop of a rope hung on two shackles
		for ( const x of [ - 0.2, 0, 0.2 ] ) front( x, 1.07, () => kit.with( { mat: 'gun' }, () => { kit.lathe( [ [ 0, 0.042 ], [ 0.03, 0.042 ], [ 0.035, 0.03 ], [ 0.1, 0.028 ], [ 0.105, 0.045 ], [ 0.14, 0.043 ], [ 0.145, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ); kit.box( [ - 0.018, 0.05, 0 ], [ 0.018, 0.09, x ? 0.09 : 0.15 ], { bevel: 0.006, cell: 0, lod: 1 } ); } ) );
		kit.at( [ - 0.36, 1.262, - 3.945 ], () => { kit.box( [ - 0.055, - 0.005, - 0.008 ], [ 0.055, 0.008, 0.12 ], { bevel: 0.003, cell: 0, lod: 1 } ); } ); front( - 0.36, 1.19, () => kit.box( [ - 0.055, 0, - 0.07 ], [ 0.055, 0.008, 0.08 ], { bevel: 0.003, cell: 0, lod: 1 } ) );
		kit.tube( [ [ - 0.62, 1.07, - 3.86 ], [ - 0.64, 0.92, - 3.83 ], [ - 0.55, 0.76, - 3.76 ], [ - 0.46, 0.92, - 3.83 ], [ - 0.44, 1.07, - 3.86 ] ], 0.0115, { mat: 'steel', round: 0.09, seg: 6, lod: 1 } );
		// ribbed channel across the deck
		ondeck( 0, - 3.79, () => { kit.prism( 'x', [ [ - 0.075, 0.004 ], [ 0.075, 0.004 ], [ 0.075, 0.03 ], [ 0.055, 0.032 ], [ 0.05, 0.014 ], [ 0.016, 0.014 ], [ 0.01, 0.04 ], [ - 0.01, 0.04 ], [ - 0.016, 0.014 ], [ - 0.05, 0.014 ], [ - 0.055, 0.032 ], [ - 0.075, 0.03 ] ], - 1.0, 0.98, { bevel: 0.002, cell: 0.5, lod: 1 } ); kit.box( [ - 1.0, 0.002, - 0.075 ], [ 0.98, 0.03, 0.075 ], { from: 2, lod: 2, bevel: 0, open: [ 'bottom' ] } ); } );
		// two tow ropes laid in three bights, their eyes in a heap at the right end
		kit.with( { mat: 'dark' }, () => {

			const y = ( z, h ) => bowY( z ) + h, bight = ( zs, h, x0, x1 ) => kit.tube( [ [ x0, y( zs[ 0 ], h ), zs[ 0 ] ], [ 0.3, y( zs[ 0 ], h + 0.004 ), zs[ 0 ] + 0.02 ], [ - 0.5, y( zs[ 0 ], h ), zs[ 0 ] - 0.012 ], [ x1, y( zs[ 0 ], h ), zs[ 0 ] ], [ x1 - 0.1, y( ( zs[ 0 ] + zs[ 1 ] ) / 2, h + 0.004 ), ( zs[ 0 ] + zs[ 1 ] ) / 2 ], [ x1, y( zs[ 1 ], h ), zs[ 1 ] ], [ - 0.55, y( zs[ 1 ], h ), zs[ 1 ] ] ], 0.0155, { round: 0.07, seg: 7, lod: 1 } );
			bight( [ - 3.46, - 3.68 ], 0.02, 0.8, - 0.96 ); bight( [ - 3.5, - 3.655 ], 0.022, 0.84, - 0.92 ); bight( [ - 3.485, - 3.63 ], 0.05, 0.82, - 0.9 );
			for ( const [ x, z, a, h ] of [ [ 0.86, - 3.6, 0.3, 0.04 ], [ 0.7, - 3.63, 1.2, 0.05 ], [ 0.52, - 3.65, 2.2, 0.04 ], [ 0.95, - 3.5, 0.1, 0.05 ] ] ) kit.at( [ x, y( z, h ), z ], { yaw: a, pitch: - 0.2 }, () => kit.stamp( 'rope eye', () => kit.tube( [ [ - 0.02, 0, 0.1 ], [ - 0.055, 0.02, - 0.02 ], [ 0, 0.03, - 0.09 ], [ 0.055, 0.02, - 0.02 ], [ 0.02, 0, 0.1 ] ], 0.02, { round: 0.05, seg: 7, lod: 1 } ) ) );

		} );
		for ( const x of [ - 0.62, 0.05, 0.58 ] ) ondeck( x, - 3.57, () => kit.tube( [ [ 0, 0.0, - 0.13 ], [ 0, 0.06, - 0.1 ], [ 0, 0.06, 0.1 ], [ 0, 0.0, 0.13 ] ], 0.008, { round: 0.03, seg: 5, lod: 0 } ) );

		// driver: window in the leaning plate, wiper, the armoured flap swung up over it
		kit.stand( [ - 0.525, nicheY( - 3.14 ), - 3.14 ], NICHE, () => { kit.window( 0.7, 0.36, { rim: 0.03, deep: 0.022 } ); kit.tube( [ [ 0.05, 0.02, 0.2 ], [ 0.06, 0.035, 0.12 ], [ 0.2, 0.035, - 0.1 ] ], 0.006, { mat: 'black', round: 0.03, seg: 5, lod: 0 } ); for ( const x of [ - 0.32, 0.32 ] ) kit.box( [ x - 0.03, 0, - 0.235 ], [ x + 0.03, 0.045, - 0.17 ], { bevel: 0.008, cell: 0, lod: 1 } ); }, UP );
		kit.at( [ - 0.525, 1.795, - 2.94 ], { pitch: - 0.06 }, () => { kit.loft( [ [ - 0.42, 0, - 0.43 ], [ 0.42, 0, - 0.43 ], [ 0.44, 0, 0 ], [ - 0.44, 0, 0 ] ], [ [ - 0.36, 0.055, - 0.36 ], [ 0.36, 0.055, - 0.36 ], [ 0.39, 0.055, 0 ], [ - 0.39, 0.055, 0 ] ], { bevel: 0.012, lod: 2 } ); kit.handle( [ - 0.07, 0.055, - 0.2 ], [ 0.07, 0.055, - 0.2 ], [ 0, 0.045, 0 ], 0.011 ); } );
		kit.rod( [ - 0.16, 1.785, - 3.2 ], [ - 0.14, 1.62, - 3.05 ], 0.012, { seg: 6, lod: 1 } ); kit.rod( [ - 0.89, 1.785, - 3.2 ], [ - 0.91, 1.62, - 3.05 ], 0.012, { seg: 6, lod: 1 } );
		// auxiliary turbine: blunt edge of its housing, lid with a pressed cross, pins on wires round it
		kit.prism( 'x', [ [ - 3.41, 1.44 ], [ - 3.352, 1.4 ], [ - 3.352, 1.6 ], [ - 2.95, 1.76 ], [ - 2.95, 1.793 ], [ - 3.33, 1.652 ], [ - 3.4, 1.585 ] ], 0.115, 0.92, { bevel: 0.012, cell: 0.35, lod: 2 } );
		kit.stand( [ 0.42, shoulderY( - 3.1 ) + 0.024, - 3.1 ], SHOULDER, () => { kit.box( [ - 0.29, 0, - 0.17 ], [ 0.29, 0.012, 0.17 ], { bevel: 0.005, cell: 0, lod: 1 } ); for ( const s of [ - 1, 1 ] ) kit.tube( [ [ - 0.22, 0.012, s * 0.11 ], [ 0.22, 0.012, - s * 0.11 ] ], 0.011, { seg: 5, flat: true, lod: 0 } ); for ( const [ x, z ] of [ [ - 0.31, - 0.1 ], [ - 0.31, 0.1 ], [ 0.31, - 0.1 ], [ 0.31, 0.1 ], [ 0, - 0.19 ], [ 0, 0.19 ] ] ) kit.at( [ x, 0.004, z ], () => { kit.rod( [ 0, - 0.004, 0 ], [ 0, 0.026, 0 ], 0.009, { mat: 'steel', seg: 6, lod: 0 } ); kit.tube( [ [ 0, 0.022, 0 ], [ 0.035, 0.034, 0.015 ], [ 0.05, 0.002, 0.03 ] ], 0.0035, { mat: 'black', seg: 4, lod: 0, round: 0.02 } ); } ); }, UP );
		// bolted lid with a handle on the left shoulder
		kit.stand( [ - 1.22, shoulderY( - 3.08 ), - 3.08 ], SHOULDER, () => { kit.box( [ - 0.2, 0, - 0.17 ], [ 0.2, 0.012, 0.17 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( const x of [ - 0.17, 0, 0.17 ] ) for ( const z of [ - 0.14, 0.14 ] ) kit.bolt( [ x, 0.012, z ], UP, 0.01 ); kit.handle( [ - 0.09, 0.012, 0.03 ], [ 0.07, 0.012, 0.03 ], [ 0, 0.05, 0 ], 0.012 ); }, UP );

		// roof before the turret: wide lid of the auxiliary turbine with a soft crown, mesh beside it, padded rim round the knob of the periscope washer
		kit.at( [ 0.41, 1.8, - 2.44 ], () => { const o = k => pane( - 0.35 * k, 0.35 * k, - 0.35 * k, 0.35 * k, 0.09, 2 ), y = ( p, h ) => p.map( ( [ x, z ] ) => [ x, h, z ] ); kit.loft( y( o( 1 ), 0.0 ), y( o( 1 ), 0.03 ), { bevel: 0.004, lod: 2, cell: 0 } ); kit.loft( y( o( 0.92 ), 0.028 ), y( o( 0.62 ), 0.058 ), { bevel: 0.012, lod: 1, mat: 'walk', cell: 0 } ); for ( const x of [ - 0.29, 0.29 ] ) for ( const z of [ - 0.29, 0, 0.29 ] ) kit.bolt( [ x, 0.03, z ], UP, 0.013 ); } );
		kit.stand( [ - 0.1, 1.8, - 2.24 ], UP, () => { kit.box( [ - 0.12, 0, - 0.17 ], [ 0.12, 0.014, 0.17 ], { bevel: 0.004, cell: 0, lod: 1 } ); holes( kit, 0.2, 0.3, { pitch: 0.034, r: 0.012, lift: 0.0155 } ); } );
		kit.at( [ - 1.1, 1.8, - 2.5 ], () => { kit.with( { mat: 'walk' }, () => kit.tube( [ [ 0.06, 0.03, - 0.27 ], [ - 0.2, 0.03, - 0.24 ], [ - 0.3, 0.03, - 0.02 ], [ - 0.29, 0.03, 0.22 ] ], 0.042, { round: 0.17, seg: 8, lod: 1 } ) ); kit.lathe( [ [ 0, 0.15 ], [ 0.012, 0.15 ], [ 0.016, 0.125 ], [ 0.05, 0.12 ], [ 0.06, 0.1 ], [ 0.062, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ); for ( let i = 0; i < 14; i ++ ) { const a = i / 14 * TAU; kit.box( [ Math.cos( a ) * 0.122 - 0.007, 0.014, Math.sin( a ) * 0.122 - 0.007 ], [ Math.cos( a ) * 0.122 + 0.007, 0.05, Math.sin( a ) * 0.122 + 0.007 ], { bevel: 0, cell: 0, lod: 0 } ); } kit.rod( [ 0, 0.06, 0 ], [ 0, 0.12, 0 ], 0.012, { mat: 'steel', seg: 6, lod: 0 } ); } );

	} );
	hood( kit ); tray( kit );

}

/** Two lamps under a hood of bent sheet, two small marker lamps on top of it. The big one stands inboard on the left, outboard on the right side. */
function lamps( kit, s ) {

	const id = 'lamp_' + lr( s ), big = s > 0 ? 1.36 : 1.17, small = s > 0 ? 1.17 : 1.36;
	kit.piece( id, () => kit.with( { flex: p => ( - 3.4 - p[ 2 ] ) / 0.4 }, () => {

		// hood: a lip in front, its outer edge folded down; box with the plugs behind the lamps
		kit.polys( [ { v: [ [ 1.03, 1.585, - 3.36 ], [ 1.5, 1.585, - 3.36 ], [ 1.5, 1.56, - 3.72 ], [ 1.03, 1.56, - 3.72 ] ] }, { v: [ [ 1.5, 1.585, - 3.36 ], [ 1.503, 1.44, - 3.36 ], [ 1.503, 1.47, - 3.66 ], [ 1.5, 1.56, - 3.72 ] ] }, { v: [ [ 1.03, 1.56, - 3.72 ], [ 1.027, 1.5, - 3.66 ], [ 1.027, 1.44, - 3.36 ], [ 1.03, 1.585, - 3.36 ] ] } ].flatMap( q => [ q, { v: q.v.map( p => [ p[ 0 ] + ( p[ 0 ] > 1.2 ? - 0.004 : 0.004 ), p[ 1 ] - 0.006, p[ 2 ] ] ).reverse() } ] ), { bevel: 0, cell: 0.16, lod: 2 } );
		kit.tube( [ [ 1.027, 1.45, - 3.4 ], [ 1.027, 1.5, - 3.66 ], [ 1.03, 1.557, - 3.72 ], [ 1.5, 1.557, - 3.72 ], [ 1.503, 1.47, - 3.66 ], [ 1.503, 1.45, - 3.4 ] ], 0.0055, { seg: 4, lod: 0 } );
		kit.box( [ 1.06, bowY( - 3.42 ), - 3.56 ], [ 1.47, 1.575, - 3.352 ], { bevel: 0.008, lod: 2, cell: 0 } );
		for ( const [ x, r, amber ] of [ [ big, 0.082, false ], [ small, 0.056, true ] ] ) kit.stand( [ x, amber ? 1.462 : 1.468, - 3.6 ], FORE, () => { kit.lamp( r, { depth: amber ? 0.09 : 0.12, mat: 'dark' } ); kit.box( [ - 0.012, 0, r * 0.7 ], [ 0.012, 0.05, r + 0.04 ], { bevel: 0.003, cell: 0, lod: 0 } ); }, UP );
		for ( const x of [ 1.3, 1.37 ] ) kit.stand( [ x, 1.628, - 3.46 ], FORE, () => { kit.lathe( [ [ - 0.06, 0 ], [ - 0.06, 0.026 ], [ 0, 0.03 ], [ 0.01, 0.028 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.lathe( [ [ 0.006, 0.027 ], [ 0.014, 0.018 ], [ 0.017, 0 ] ], { axis: 'y', mat: 'glass', face: 1, lod: 0 } ); }, UP ); kit.box( [ 1.29, 1.58, - 3.43 ], [ 1.38, 1.605, - 3.4 ], { bevel: 0.003, cell: 0, lod: 0 } );

	} ) );
	kit.stump( id, () => { feet( kit, [ [ 1.1, bowY( - 3.42 ), - 3.42 ], [ 1.42, bowY( - 3.42 ), - 3.42 ] ], BOW ); wires( kit, [ 1.26, 1.45, - 3.37 ], [ 0.1, 0.3, - 1 ], { n: 4, long: 0.2, seed: 5 + s } ); ragged( kit, [ 1.04, 1.585, - 3.357 ], [ 1.48, 1.585, - 3.357 ], FORE, [ 0, 0.4, 0 ], { deep: 0.07, n: 9, seed: 11 + s, mat: 'paint' } ); } );

}

/** Hood on the right shoulder: a long roof of sheet with a chamfer all round, a hand above the hull, on a post and two feet. */
function hood( kit ) {

	kit.on( 'hull', () => {

		kit.piece( 'hood', () => kit.with( { flex: p => ( p[ 0 ] - 1.06 ) / 0.44 }, () => {

			// plates of the definition: nose, back, tail. The inner edge is folded down as well
			const Z = [ - 3.33, - 3.13, - 2.35, - 1.61 ], Y = [ 1.81, 1.96, 1.96, 1.83 ], q = []; for ( let i = 0; i < 3; i ++ ) q.push( { v: [ [ 1.06, Y[ i + 1 ], Z[ i + 1 ] ], [ 1.48, Y[ i + 1 ], Z[ i + 1 ] ], [ 1.48, Y[ i ], Z[ i ] ], [ 1.06, Y[ i ], Z[ i ] ] ] } );
			const flank = Z.map( ( z, i ) => [ 1.48, Y[ i ], z ] ); q.push( { v: flank }, { v: flank.map( p => [ 1.06, p[ 1 ], p[ 2 ] ] ).reverse() } );
			kit.polys( q, { bevel: 0.01, cell: 0.2, lod: 3 } ); kit.polys( q.map( f => ( { v: f.v.map( p => [ p[ 0 ] + ( p[ 0 ] > 1.2 ? - 0.006 : 0.006 ), p[ 1 ] - 0.007, p[ 2 ] ] ).reverse() } ) ), { bevel: 0, cell: 0, lod: 1, mat: 'inside' } ); for ( const x of [ 1.063, 1.477 ] ) kit.tube( Z.map( ( z, i ) => [ x, Y[ i ] - 0.003, z ] ), 0.0055, { seg: 4, lod: 0 } ); kit.rod( [ 1.063, 1.808, - 3.328 ], [ 1.477, 1.808, - 3.328 ], 0.0055, { seg: 4, lod: 0 } ); for ( const x of [ 1.063, 1.477 ] ) kit.rod( [ x, 1.809, - 3.328 ], [ x, 1.829, - 1.612 ], 0.0055, { seg: 4, lod: 0 } );

		} ) );
		kit.stump( 'hood', () => { feet( kit, [ [ 1.1, 1.8, - 2.7 ], [ 1.42, 1.8, - 2.7 ], [ 1.1, 1.8, - 1.9 ], [ 1.42, 1.8, - 1.9 ] ], UP ); } );
		// what it covers: air intake of the turbine, a pipe standing beside it
		kit.box( [ 1.12, 1.795, - 2.72 ], [ 1.42, 1.87, - 1.98 ], { mat: 'mesh', bevel: 0.01, cell: 0, lod: 1 } ); kit.at( [ 0.93, 0, - 2.62 ], () => kit.lathe( [ [ 1.795, 0.062 ], [ 1.9, 0.062 ], [ 1.908, 0.055 ], [ 1.9, 0.048 ], [ 1.84, 0.046 ], [ 1.84, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ) );

	} );

}

/** Box on the left shoulder, its rear end round, a round cover let into its lid. */
function tray( kit ) {

	kit.on( 'hull', () => {

		kit.piece( 'tray', () => {

			const o = [ [ - 1.02, - 2.28 ], [ - 1.02, - 1.745 ], [ - 1.12, - 1.705 ], [ - 1.24, - 1.695 ], [ - 1.36, - 1.705 ], [ - 1.46, - 1.745 ], [ - 1.46, - 2.28 ] ], at = ( p, y, k = 0 ) => p.map( ( [ x, z ] ) => [ x + ( - 1.24 - x ) * k, y, z + ( - 1.96 - z ) * k ] );
			kit.loft( at( o, 1.8, 0.06 ), at( o, 1.893 ), { bevel: 0.006, lod: 3, cell: 0.2 } ); kit.loft( at( o, 1.886, - 0.02 ), at( o, 1.9, - 0.02 ), { bevel: 0.004, lod: 1, cell: 0 } );
			kit.at( [ - 1.2, 1.9, - 1.92 ], () => { kit.lathe( [ [ 0, 0.15 ], [ 0.007, 0.148 ], [ 0.007, 0.128 ], [ 0.002, 0.124 ], [ 0.002, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ); kit.boltRing( [ 0, 0.007, 0 ], UP, 0.138, 6, 0.007 ); } ); kit.stand( [ - 1.24, 1.86, - 2.292 ], FORE, () => { for ( const x of [ - 0.13, 0.13 ] ) kit.at( [ x, 0, 0 ], () => latch( kit ) ); }, UP );

		} );
		kit.stump( 'tray', () => feet( kit, [ [ - 1.08, 1.8, - 2.2 ], [ - 1.4, 1.8, - 2.2 ], [ - 1.08, 1.8, - 1.8 ], [ - 1.4, 1.8, - 1.8 ] ], UP ) );

	} );

}

/** Engine deck: long bars of the air intake on the left, ribbed lids in the middle, three boxes at the rear. */
function deck( kit ) {

	kit.on( 'hull', () => {

		const top = z => 1.86 - ( z - 1.06 ) * 0.01359;
		// intake: frame, bars along the hull, four ties
		for ( const x of [ - 1.462, - 0.745 ] ) kit.prism( 'x', [ [ 1.07, top( 1.07 ) - 0.004 ], [ 2.89, top( 2.89 ) - 0.004 ], [ 2.89, top( 2.89 ) + 0.03 ], [ 1.07, top( 1.07 ) + 0.03 ] ], x - 0.02, x + 0.02, { bevel: 0.005, cell: 0, lod: 1 } );
		for ( let i = 0; i < 5; i ++ ) { const z = 1.09 + i * 0.445; kit.box( [ - 1.445, top( z ) - 0.002, z - 0.018 ], [ - 0.76, top( z ) + 0.028, z + 0.018 ], { bevel: 0.004, cell: 0, lod: 1 } ); }
		for ( let i = 0; i < 19; i ++ ) { const x = - 1.425 + i * 0.0362; kit.prism( 'x', [ [ 1.1, top( 1.1 ) + 0.002 ], [ 2.87, top( 2.87 ) + 0.002 ], [ 2.87, top( 2.87 ) + 0.021 ], [ 1.1, top( 1.1 ) + 0.021 ] ], x - 0.0065, x + 0.0065, { bevel: 0, cell: 0, lod: i % 2 ? 0 : 1, mat: 'low', open: [ 'side0' ] } ); }
		// lids over engine and transmission: pressed ribs across, handles, bolts at the corners
		const cover = ( x0, x1, z0, z1, n ) => { const y = z => z > 2.9 ? tailY( z ) : top( z ), zm = ( z0 + z1 ) / 2, w = ( x1 - x0 ) / 2, l = ( z1 - z0 ) / 2; kit.stand( [ ( x0 + x1 ) / 2, y( zm ), zm ], zm > 2.9 ? TAIL : UP, () => { kit.box( [ - w, - 0.004, - l ], [ w, 0.014, l ], { mat: 'walk', bevel: 0.005, cell: 0.4, lod: 1, open: [ 'bottom' ] } ); for ( let i = 0; i < n; i ++ ) { const z = ( ( i + 0.5 ) / n * 2 - 1 ) * ( l - 0.05 ); kit.prism( 'x', [ [ z - 0.035, 0.013 ], [ z + 0.035, 0.013 ], [ z + 0.02, 0.028 ], [ z - 0.02, 0.028 ] ], - w + 0.07, w - 0.07, { mat: 'walk', bevel: 0.004, cell: 0, lod: 0, open: [ 'side0' ] } ); } for ( const x of [ - w + 0.035, w - 0.035 ] ) for ( const z of [ - l + 0.04, 0, l - 0.04 ] ) kit.bolt( [ x, 0.014, z ], UP, 0.0105 ); }, FORE ); };
		cover( - 0.7, 0.33, 1.1, 1.94, 5 ); cover( - 0.7, 0.33, 1.98, 2.84, 5 ); cover( 0.37, 1.42, 1.1, 1.66, 3 ); cover( 0.37, 1.42, 1.7, 2.27, 3 ); cover( - 0.9, 0.86, 2.97, 3.8, 4 );
		for ( const [ x, z ] of [ [ - 0.55, 1.52 ], [ 0.18, 1.52 ], [ - 0.55, 2.41 ], [ 0.18, 2.41 ], [ 0.55, 1.38 ], [ 1.24, 1.38 ] ] ) kit.handle( [ x - 0.06, top( z ) + 0.012, z ], [ x + 0.06, top( z ) + 0.012, z ], [ 0, 0.045, 0 ], 0.009, { mat: 'walk' } );
		// boxes: filter on the left rear corner, hood of the fan on the right, a low one before it; both lie on the slope to the stern
		const chest = ( x0, x1, z0, z1, y1, k = 0.03, o = {} ) => { const y = z => ( z > 2.9 ? tailY( z ) : top( z ) ) - 0.004, a = [ [ x0, y( z0 ), z0 ], [ x1, y( z0 ), z0 ], [ x1, y( z1 ), z1 ], [ x0, y( z1 ), z1 ] ]; kit.loft( a, a.map( ( [ x, , z ] ) => [ x + ( ( x0 + x1 ) / 2 - x ) * k, y1, z + ( ( z0 + z1 ) / 2 - z ) * k ] ), { bevel: 0.012, lod: 2, cell: 0, ...o } ); };
		chest( - 1.475, - 1.0, 3.1, 3.42, 1.915 ); kit.stand( [ - 1.24, 1.916, 3.26 ], UP, () => { kit.lathe( [ [ - 0.003, 0.085 ], [ 0.014, 0.085 ], [ 0.02, 0.074 ], [ 0.022, 0 ] ], { axis: 'y', lod: 1 } ); for ( const x of [ - 0.18, 0.18 ] ) kit.bolt( [ x, 0, 0.1 ], UP, 0.011 ); } );
		chest( 0.92, 1.44, 3.02, 3.56, 1.895, 0.32 ); chest( 0.8, 1.42, 2.31, 2.65, 1.925, 0.05 ); kit.both( () => kit.tube( [ [ 1.4, 1.79, 0.42 ], [ 1.4, 1.87, 0.46 ], [ 1.4, 1.87, 0.72 ], [ 1.4, 1.79, 0.76 ] ], 0.013, { round: 0.05, seg: 7, lod: 1 } ) );
		// filler caps and lifting eyes
		for ( const [ x, z ] of [ [ 1.2, 0.86 ], [ - 1.2, 0.9 ] ] ) kit.at( [ x, 1.8, z ], () => { kit.lathe( [ [ 0, 0.075 ], [ 0.012, 0.075 ], [ 0.016, 0.06 ], [ 0.03, 0.055 ], [ 0.034, 0 ] ], { axis: 'y', lod: 1 } ); kit.box( [ - 0.045, 0.03, - 0.008 ], [ 0.045, 0.045, 0.008 ], { bevel: 0.003, cell: 0, lod: 0 } ); } );
		kit.both( () => { kit.eye( [ 1.4, tailY( 3.78 ), 3.78 ], TAIL, 0.045, 0.014, FORE, { lod: 1 } ); } );

	} );

}

/** The tall sides of the hull: pressed lids, the slot of the engine's exhaust on the left, saw and shovel between their clips. */
function flanks( kit ) {

	kit.on( 'hull', () => {

		// ---- right side
		const wall = ( z, y, fn, ahead = UP ) => kit.stand( [ SIDE, y, z ], OUT, fn, ahead ), ringCover = ( z, y ) => wall( z, y, () => { kit.lathe( [ [ 0, 0.1 ], [ 0.012, 0.1 ], [ 0.016, 0.092 ], [ 0.016, 0.078 ], [ 0.007, 0.074 ], [ 0.007, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ); kit.boltRing( [ 0, 0.014, 0 ], UP, 0.086, 6, 0.007, { washer: false } ); kit.lathe( [ [ 0.007, 0.07 ], [ 0.015, 0.064 ], [ 0.015, 0 ] ], { axis: 'y', seg: 4, crease: 30, lod: 0 } ); } );
		lid( kit, - 3.3, - 2.3, 1.24, 1.7, { hinges: 1, corner: [ 0.09, 0.09, 0.09, 0.2 ] } ); ringCover( - 1.945, 1.62 ); lid( kit, - 1.74, - 1.22, 1.22, 1.64, { hinges: - 1 } );
		for ( const [ a, b ] of [ [ [ - 1.11, 1.58 ], [ - 1.03, 1.35 ] ], [ [ - 0.205, 1.67 ], [ - 0.12, 1.44 ] ] ] ) { kit.rod( [ SIDE + 0.014, a[ 1 ], a[ 0 ] ], [ SIDE + 0.014, b[ 1 ], b[ 0 ] ], 0.013, { seg: 6, lod: 1 } ); for ( const p of [ a, b ] ) kit.box( [ SIDE - 0.004, p[ 1 ] - 0.022, p[ 0 ] - 0.022 ], [ SIDE + 0.022, p[ 1 ] + 0.022, p[ 0 ] + 0.022 ], { bevel: 0.005, cell: 0, lod: 0 } ); }
		for ( const [ z, y ] of [ [ - 0.43, 1.66 ], [ - 0.8, 1.36 ] ] ) wall( z, y, () => { kit.rod( [ 0, 0, 0 ], [ 0, 0.06, 0 ], 0.009, { mat: 'steel', seg: 6, lod: 0 } ); kit.box( [ - 0.032, 0.035, - 0.006 ], [ 0.032, 0.055, 0.006 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.03, 0, - 0.03 ], [ 0.03, 0.01, 0.03 ], { bevel: 0.003, cell: 0, lod: 0 } ); } );
		lid( kit, 0.01, 0.75, 1.19, 1.67, { hinges: - 1 } ); wall( 0.38, 1.43, () => kit.at( [ 0, 0.0345, 0 ], () => { for ( const [ w, l ] of [ [ 0.055, 0.018 ], [ 0.018, 0.055 ] ] ) kit.mark( [ [ - w, - l ], [ - w, l ], [ w, l ], [ w, - l ] ], { mat: 'red', lod: 0 } ); } ) ); lid( kit, 0.89, 1.61, 1.29, 1.75, { hinges: - 1 } );
		wall( 1.755, 1.42, () => { kit.box( [ - 0.095, 0, - 0.15 ], [ 0.095, 0.012, 0.15 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( let i = 0; i < 4; i ++ ) kit.box( [ - 0.07, 0.01, - 0.115 + i * 0.075 ], [ 0.07, 0.014, - 0.085 + i * 0.075 ], { mat: 'inside', bevel: 0, cell: 0, lod: 0 } ); } );
		// heavier door with a frame and a grid of bars before its window
		lid( kit, 1.95, 2.29, 1.25, 1.78, { hinges: - 1, r: 0.05, locks: 0 } ); wall( 2.12, 1.515, () => { kit.box( [ - 0.12, 0.03, - 0.2 ], [ 0.12, 0.037, 0.2 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); for ( let i = 0; i < 4; i ++ ) kit.rod( [ - 0.13, 0.045, - 0.2 + i * 0.133 ], [ 0.13, 0.045, - 0.2 + i * 0.133 ], 0.009, { seg: 5, lod: 0 } ); for ( let i = 0; i < 3; i ++ ) kit.rod( [ - 0.12 + i * 0.12, 0.05, - 0.21 ], [ - 0.12 + i * 0.12, 0.05, 0.21 ], 0.009, { seg: 5, lod: 0 } ); } ); wall( 2.33, 1.52, () => kit.handle( [ 0, 0, - 0.05 ], [ 0, 0, 0.05 ], [ 0, 0.04, 0 ], 0.009 ) );
		lid( kit, 2.81, 3.28, 1.27, 1.67, { hinges: - 1 } );

		// ---- left side, drawn as if it were the right one
		kit.mirrored( - 1, () => {

			lid( kit, - 3.04, - 2.3, 1.22, 1.7, { hinges: 1 } ); lid( kit, - 2.19, - 1.65, 1.22, 1.64, { hinges: - 1 } ); ringCover( - 0.34, 1.32 ); ringCover( - 0.13, 1.32 ); lid( kit, 0.02, 0.77, 1.2, 1.67, { hinges: - 1 } );
			// two-man saw in its cloth, wooden grips at both ends, curved rail below
			kit.with( { burns: true, mat: 'wood' }, () => { for ( const z of [ - 1.29, - 0.21 ] ) kit.rod( [ SIDE + 0.026, 1.53, z ], [ SIDE + 0.026, 1.74, z ], 0.017, { seg: 8, lod: 1 } ); } );
			kit.with( { burns: true, mat: 'rubber' }, () => kit.prism( 'x', [ [ - 1.27, 1.505 ], [ - 0.75, 1.46 ], [ - 0.23, 1.505 ], [ - 0.23, 1.6 ], [ - 0.75, 1.585 ], [ - 1.27, 1.6 ] ], SIDE + 0.004, SIDE + 0.02, { bevel: 0.004, cell: 0, lod: 1 } ) );
			kit.tube( [ [ SIDE + 0.012, 1.5, - 1.18 ], [ SIDE + 0.016, 1.452, - 0.75 ], [ SIDE + 0.012, 1.5, - 0.3 ] ], 0.011, { round: 0.3, seg: 5, lod: 0 } ); for ( const z of [ - 1.29, - 0.21 ] ) kit.box( [ SIDE - 0.003, 1.595, z - 0.05 ], [ SIDE + 0.05, 1.64, z + 0.05 ], { bevel: 0.006, cell: 0, lod: 1 } );
			// small bolted plates over the engine, most of them with one pointed end
			const plate = ( z0, z1, y0, y1, tip = 0 ) => { const m = ( y0 + y1 ) / 2; kit.prism( 'x', tip ? [ [ z0, y0 ], [ z1 - tip, y0 ], [ z1, m ], [ z1 - tip, y1 ], [ z0, y1 ] ] : pane( z0, z1, y0, y1, 0.02, 1 ), SIDE - 0.003, SIDE + 0.009, { bevel: 0.003, cell: 0, lod: 1 } ); for ( const z of [ z0 + 0.025, z1 - 0.025 - tip ] ) for ( const y of [ y0 + 0.022, y1 - 0.022 ] ) kit.bolt( [ SIDE + 0.009, y, z ], OUT, 0.007, { washer: false } ); };
			plate( 0.98, 1.17, 1.53, 1.71 ); plate( 1.18, 1.5, 1.43, 1.57 ); plate( 1.66, 1.96, 1.43, 1.58 ); plate( 2.04, 2.33, 1.43, 1.58 ); plate( 2.35, 2.54, 1.43, 1.55, 0.05 ); plate( 2.61, 2.89, 1.43, 1.57 ); plate( 3.06, 3.28, 1.19, 1.32 );
			// slot: dark behind, frame, wire in diamonds
			kit.with( { heat: { exhaust: 0.4 } }, () => {

				kit.box( [ SIDE - 0.002, 1.24, 1.0 ], [ SIDE + 0.004, 1.41, 2.94 ], { mat: 'inside', bevel: 0, cell: 0.4, lod: 3 } ); for ( const [ a, b, c, d ] of [ [ 1.232, 1.252, 0.985, 2.955 ], [ 1.4, 1.42, 0.985, 2.955 ], [ 1.24, 1.41, 0.985, 1.005 ], [ 1.24, 1.41, 2.935, 2.955 ] ] ) kit.box( [ SIDE - 0.002, a, c ], [ SIDE + 0.018, b, d ], { bevel: 0.003, cell: 0, lod: 1 } );
				kit.with( { mat: 'gun' }, () => { const H = 0.15, n = 32, step = 1.93 / n; for ( let i = - 3; i < n + 1; i ++ ) for ( const w of [ - 1, 1 ] ) { let a = 1.005 + i * step, b = a + 3 * step, y0 = 0, y1 = 1; if ( a < 1.005 ) { y0 = ( 1.005 - a ) / ( b - a ); a = 1.005; } if ( b > 2.935 ) { y1 = y0 + ( 1 - y0 ) * ( 2.935 - a ) / ( b - a ); b = 2.935; } if ( b - a < 0.01 ) continue; const Y = t => 1.252 + H * ( w > 0 ? t : 1 - t ); kit.rod( [ SIDE + 0.012, Y( y0 ), a ], [ SIDE + 0.012, Y( y1 ), b ], 0.0035, { seg: 3, cap: false, lod: 0 } ); } } );

			} );

		} );

	} );

}

/** Strip of bent sheet over the track in two lengths, mud flaps of rubber. */
function guards( kit ) {

	const joints = [ - 3.71, - 3.35, - 2.47, - 0.82, 0.83, 2.4, 3.9 ];
	kit.on( 'hull', () => kit.both( s => {

		const k = lr( s ), drop = z => z < - 3.35 ? ( - 3.35 - z ) / 0.36 * 0.25 : 0, P = [ [ 1.488, 1.222 ], [ 1.58, 1.15 ], [ 1.632, 0.985 ] ];
		for ( const [ i, a, b ] of [ [ 1, 0, 3 ], [ 2, 3, 6 ] ] ) {

			const id = \`guard_\${ k }\${ i }\`;
			kit.piece( id, () => kit.with( { flex: p => ( 1.22 - drop( p[ 2 ] ) - p[ 1 ] ) / 0.24, mat: 'guard' }, () => {

				for ( let j = a; j < b; j ++ ) { const z0 = joints[ j ] + 0.0015, z1 = joints[ j + 1 ] - 0.0015, q = []; for ( let n = 0; n < 2; n ++ ) { const at = ( m, z, d ) => [ P[ m ][ 0 ] - d, P[ m ][ 1 ] - drop( z ) - d * 0.6, z ], f = [ at( n, z0, 0 ), at( n, z1, 0 ), at( n + 1, z1, 0 ), at( n + 1, z0, 0 ) ], g = [ at( n, z0, 0.006 ), at( n, z1, 0.006 ), at( n + 1, z1, 0.006 ), at( n + 1, z0, 0.006 ) ]; q.push( { v: f.slice().reverse() }, { v: g } ); } kit.polys( q.map( f => ( { v: f.v.slice().reverse() } ) ), { bevel: 0, cell: 0.22, lod: 3, smooth: 0 } ); kit.polys( [ { v: [ [ z0, 0 ], [ z1, 0 ], [ z1, 0.006 ], [ z0, 0.006 ] ].map( ( [ z, d ] ) => [ P[ 2 ][ 0 ] - d, P[ 2 ][ 1 ] - drop( z ) - d * 0.6, z ] ) } ], { bevel: 0, cell: 0.22, lod: 1, smooth: 0 } ); if ( j > a ) kit.box( [ 1.5, 1.1 - drop( joints[ j ] ), joints[ j ] - 0.02 ], [ 1.585, 1.14 - drop( joints[ j ] ), joints[ j ] + 0.02 ], { bevel: 0.004, cell: 0, lod: 0 } ); }
				// bolts along the upper edge
				for ( let z = Math.max( - 3.3, joints[ a ] + 0.12 ); z < joints[ b ] - 0.05; z += 0.42 ) kit.stand( [ 1.522, 1.1988, z ], unit( [ 0.56, 0.83, 0 ] ), () => kit.bolt( [ 0, 0, 0 ], UP, 0.0095 ) );

			} ) );
			kit.stump( id, () => ragged( kit, [ SIDE, 1.215, Math.max( - 3.35, joints[ a ] ) ], [ SIDE, 1.215, joints[ b ] ], unit( [ 1, - 0.6, 0 ] ), [ 0, 0.3, 0 ], { deep: 0.05, n: 24, seed: 27 + i + s, mat: 'low' } ) );

		}
		// rubber before the track, hung on a bar under the bow, and behind it under the stern
		for ( const [ i, z, y0, y1, x0, x1, way ] of [ [ 1, - 3.69, 0.53, 0.94, 1.06, 1.56, - 1 ], [ 2, 3.95, 0.62, 1.02, 1.0, 1.63, 1 ] ] ) {

			const id = \`flap_\${ k }\${ i }\`;
			kit.piece( id, () => { kit.with( { mat: 'black', flex: p => ( y1 - p[ 1 ] ) / ( y1 - y0 ), burns: true }, () => kit.box( [ x0, y0, z - 0.007 ], [ x1, y1, z + 0.007 ], { bevel: 0.003, cell: 0.13, lod: 3 } ) ); kit.box( [ x0 - 0.005, y1 - 0.05, z + way * 0.006 - 0.006 ], [ x1 + 0.005, y1 + 0.004, z + way * 0.006 + 0.006 ], { bevel: 0.003, cell: 0, lod: 1, mat: 'low' } ); for ( let j = 0; j < 5; j ++ ) kit.bolt( [ x0 + 0.05 + j * ( x1 - x0 - 0.1 ) / 4, y1 - 0.023, z + way * 0.012 ], [ 0, 0, way ], 0.0095 ); } );
			kit.stump( id, () => ragged( kit, [ x0, y1 - 0.02, z ], [ x1, y1 - 0.02, z ], [ 0, - 1, 0 ], [ 0, 0, way * 0.2 ], { deep: 0.07, n: 9, seed: 31 + i + s, mat: 'rubber' } ) );

		}
		kit.box( [ 1.05, 0.925, - 3.69 ], [ 1.56, 0.955, - 3.5 ], { mat: 'low', bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ 1.03, 1.0, 3.915 ], [ 1.62, 1.03, 3.95 ], { mat: 'low', bevel: 0.005, cell: 0, lod: 1 } );

	} ) );

}

/** Stern: lamps on brackets, the lid of the starter, the spare torsion bar in its clips, a channel on two straps, eyes and hooks below. */
function stern( kit ) {

	const Z = 3.92, wall = ( kit, x, y, fn ) => kit.stand( [ x, y, Z ], AFT, fn, UP ), low = y => 3.74 + ( y - 0.62 ) * 0.1875, LOW = unit( [ 0, - 0.1875, 1 ] );
	kit.on( 'hull', () => {

		kit.both( () => {

			// three small lamps side by side on an arm at the upper corner
			kit.box( [ 1.3, 1.6, Z - 0.01 ], [ 1.46, 1.64, Z + 0.05 ], { bevel: 0.005, cell: 0, lod: 1 } ); for ( const [ i, x ] of [ 1.32, 1.385, 1.45 ].entries() ) kit.stand( [ x, 1.675, Z ], AFT, () => { kit.lathe( [ [ - 0.05, 0 ], [ - 0.05, 0.026 ], [ 0.035, 0.031 ], [ 0.045, 0.029 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.lathe( [ [ 0.04, 0.028 ], [ 0.05, 0.018 ], [ 0.053, 0 ] ], { axis: 'y', mat: i === 1 ? 'red' : 'glass', face: 1, lod: 0 } ); }, UP );
			for ( const [ x, y, R ] of [ [ 0.51, 0.87, 0.05 ], [ 0.25, 0.78, 0.05 ], [ 0.5, 0.66, 0.045 ] ] ) kit.eye( [ x, y, low( y ) ], LOW, R, 0.016, OUT, { lod: 1 } );
			kit.stand( [ 0.85, 0.82, low( 0.82 ) ], LOW, () => { kit.box( [ - 0.055, 0, - 0.09 ], [ 0.055, 0.02, 0.13 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.tube( [ [ 0, 0.01, - 0.04 ], [ 0, 0.1, - 0.03 ], [ 0, 0.115, 0.12 ], [ 0, 0.05, 0.17 ], [ 0, 0.045, 0.1 ] ], t => 0.034 - 0.012 * Math.max( 0, t - 0.6 ), { round: 0.055, seg: 8, lod: 2 } ); }, UP );

		} );
		// tear-shaped lid with two strap hinges
		wall( kit, 0.95, 1.31, () => { const o = Array.from( { length: 18 }, ( _, i ) => { const a = i / 18 * TAU; return [ Math.cos( a ) * 0.18 * ( 1 - 0.22 * Math.max( 0, - Math.sin( a ) ) ), Math.sin( a ) * 0.24 + ( Math.sin( a ) < 0 ? 0 : 0.02 ) ]; } ); const y = ( p, h, k = 1 ) => p.map( ( [ x, z ] ) => [ x * k, h, z * k ] ); kit.loft( y( o, - 0.003 ), y( o, 0.026 ), { bevel: 0.01, cell: 0, lod: 2 } ); kit.loft( y( o, 0.025, 0.8 ), y( o, 0.036, 0.66 ), { bevel: 0.004, cell: 0, lod: 0 } ); for ( const z of [ - 0.11, 0.11 ] ) { kit.box( [ 0.08, 0.02, z - 0.02 ], [ 0.25, 0.036, z + 0.02 ], { bevel: 0.005, cell: 0, lod: 1 } ); kit.rod( [ 0.235, 0.025, z - 0.035 ], [ 0.235, 0.025, z + 0.035 ], 0.014, { seg: 8, lod: 0 } ); } kit.bolt( [ - 0.13, 0.026, 0 ], UP, 0.014 ); } );
		// bar on two arms and a bracket
		kit.rod( [ - 0.8, 1.58, Z + 0.055 ], [ 0.58, 1.58, Z + 0.055 ], 0.024, { seg: 10, lod: 2 } ); for ( const x of [ - 0.8, 0.58 ] ) kit.box( [ x - 0.018, 1.45, Z - 0.004 ], [ x + 0.018, 1.61, Z + 0.075 ], { bevel: 0.007, cell: 0, lod: 1 } ); kit.box( [ - 0.2, 1.46, Z - 0.004 ], [ - 0.08, 1.55, Z + 0.05 ], { bevel: 0.008, cell: 0, lod: 1 } );
		// channel hung on straps
		kit.at( [ - 0.42, 1.215, Z ], () => { kit.box( [ - 0.61, - 0.145, 0.012 ], [ 0.61, 0.145, 0.03 ], { bevel: 0.004, cell: 0.4, lod: 2 } ); for ( const y of [ - 0.135, 0.135 ] ) kit.box( [ - 0.61, y - 0.01, 0.012 ], [ 0.61, y + 0.01, 0.085 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( const x of [ - 0.4, 0.4 ] ) { kit.box( [ x - 0.022, - 0.16, 0.03 ], [ x + 0.022, 0.25, 0.094 ], { bevel: 0.004, cell: 0, lod: 1, mat: 'dark' } ); kit.bolt( [ x, 0.2, 0.094 ], AFT, 0.012 ); } } );
		wall( kit, 0.56, 1.345, () => kit.prism( 'y', [ [ - 0.075, - 0.06 ], [ 0.075, - 0.06 ], [ 0, 0.07 ] ].reverse(), - 0.003, 0.014, { bevel: 0.003, cell: 0, lod: 0 } ) ); wall( kit, 0.55, 1.13, () => { kit.box( [ - 0.075, 0, - 0.075 ], [ 0.075, 0.012, 0.075 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( const x of [ - 0.055, 0.055 ] ) for ( const z of [ - 0.055, 0.055 ] ) kit.bolt( [ x, 0.012, z ], UP, 0.008 ); } );
		welds( kit, 0.008, [ [ [ - 1.48, 1.655, Z ], [ 1.48, 1.655, Z ] ], [ [ - 1.02, 1.0, Z ], [ 1.02, 1.0, Z ] ] ] );

	} );

}

// ---------------------------------------------------------------- running gear: GM-352, six double wheels on gas springs, drive at the rear

function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, thick = def.dims.trackThickness, teeth = teethOf( def );
	// deep bowls: rim, wall that falls inwards, flat floor, the hub with its cap standing in the middle
	const face = r => [ [ 0.003, r ], [ 0.003, r - 0.016 ], [ 0.028, r - 0.026 ], [ 0.1, r - 0.062 ], [ 0.112, r - 0.08 ], [ 0.112, 0.112 ], [ 0.082, 0.104 ], [ 0.076, 0.096 ], [ 0.076, 0.052 ], [ 0.05, 0.048 ], [ 0.042, 0.038 ], [ 0.042, 0 ] ];
	kit.runningGear( { teeth, arm: 0.4, wheel: { mat: 'wheel', gap: 0.13, rim: 0.285, bolts: null, face: face( 0.285 ) }, sprocket: { mat: 'wheel', ringMat: 'wheel', thick: 0.04, rings: 0.205, hub: 0.12, bolts: 10 }, idler: { rim: 0.27, face: face( 0.27 ), bolts: null }, roller: { width: 0.3, mat: 'wheel' } } );
	const spin = fn => kit.with( { spins: true, ao: 0.9 }, fn ), X = W * 0.46, nuts = ( x, r, n, size ) => spin( () => { for ( let i = 0; i < n; i ++ ) { const a = ( i + 0.5 ) / n * TAU; kit.bolt( [ x, Math.cos( a ) * r, Math.sin( a ) * r ], OUT, size, { washer: false } ); } } );
	def.wheels.forEach( ( w, i ) => kit.on( \`wheel_\${ i }\`, () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => {

		nuts( X - 0.076, 0.075, 8, 0.0125 ); nuts( X - 0.112, 0.146, 6, 0.014 ); spin( () => kit.lathe( [ [ X - 0.041, 0.02 ], [ X - 0.036, 0.012 ], [ X - 0.036, 0 ] ], { axis: 'x', mat: 'wheel', face: 1, lod: 0, seg: 8 } ) );
		// one spare wheel of another make on each side: ribs pressed into the bowl
		if ( i === ( w.x > 0 ? def.wheels.findIndex( q => q.x > 0 ) + 3 : def.wheels.findIndex( q => q.x < 0 ) + 1 ) ) spin( () => { for ( let k = 0; k < 6; k ++ ) kit.at( [ 0, 0, 0 ], { pitch: k / 6 * TAU }, () => kit.prism( 'z', [ [ X - 0.11, 0.115 ], [ X - 0.035, 0.235 ], [ X - 0.105, 0.225 ] ].reverse(), - 0.012, 0.012, { mat: 'wheel', bevel: 0.004, cell: 0, lod: 0 } ) ); } );

	} ) ) ) );
	def.idler.forEach( w => kit.on( w.x < 0 ? 'idler_l' : 'idler_r', () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => nuts( W * 0.45 - 0.076, 0.075, 8, 0.0125 ) ) ) ) );
	kit.on( 'hull', () => kit.both( () => kit.with( { mat: 'low', heat: { tracks: 0.2 } }, () => {

		// gas springs: a thick ribbed cylinder lying along the hull behind every arm, its round foot, a hose
		def.wheels.filter( w => w.x > 0 ).forEach( ( w, i ) => { const z = w.z - 0.4; kit.at( [ 1.06, 0.74, z ], () => {

			kit.lathe( [ [ - 0.05, 0.125 ], [ 0.02, 0.125 ], [ 0.03, 0.115 ], [ 0.03, 0.09 ], [ 0.05, 0.085 ], [ 0.05, 0 ] ], { axis: 'x', lod: 1, crease: 30 } ); kit.boltRing( [ 0.03, 0, 0 ], OUT, 0.103, 8, 0.0095, { washer: false } );
			kit.box( [ - 0.03, - 0.02, - 0.24 ], [ 0.11, 0.19, - 0.06 ], { bevel: 0.012, cell: 0, lod: 1 } ); for ( const y of [ 0.02, 0.15 ] ) kit.bolt( [ 0.11, y, - 0.21 ], OUT, 0.012 );
			kit.at( [ 0.03, 0.085, 0 ], () => kit.lathe( [ [ - 0.22, 0 ], [ - 0.22, 0.07 ], [ - 0.36, 0.07 ], [ - 0.365, 0.084 ], [ - 0.4, 0.084 ], [ - 0.405, 0.07 ], [ - 0.5, 0.07 ], [ - 0.505, 0.082 ], [ - 0.56, 0.082 ], [ - 0.57, 0.058 ], [ - 0.62, 0.052 ], [ - 0.62, 0 ] ], { lod: 1, crease: 30, seg: 14 } ) ); if ( i ) kit.tube( [ [ 0.04, 0.16, - 0.5 ], [ 0.03, 0.22, - 0.52 ], [ 0.0, 0.3, - 0.58 ] ], 0.013, { mat: 'black', round: 0.05, seg: 5, lod: 0 } );

		} ); } );
		for ( const w of def.returnRollers ) if ( w.x > 0 ) { kit.rod( [ 1.01, w.y, w.z ], [ 1.2, w.y, w.z ], 0.045, { seg: 9, lod: 1 } ); kit.box( [ 1.015, w.y - 0.08, w.z - 0.08 ], [ 1.045, w.y + 0.08, w.z + 0.08 ], { bevel: 0.008, cell: 0, lod: 1 } ); }
		const g = def.sprocket[ 0 ]; kit.at( [ 1.02, g.y, g.z ], () => { kit.lathe( [ [ - 0.01, 0.25 ], [ 0.02, 0.25 ], [ 0.03, 0.22 ], [ 0.07, 0.17 ], [ 0.12, 0.15 ], [ 0.12, 0 ] ], { axis: 'x', lod: 1, cell: 0 } ); kit.boltRing( [ 0.02, 0, 0 ], OUT, 0.235, 12, 0.012 ); } );
		const q = def.idler[ 0 ]; kit.rod( [ 1.01, q.y, q.z ], [ 1.2, q.y, q.z ], 0.07, { seg: 10, lod: 1 } ); kit.box( [ 1.015, q.y - 0.06, q.z - 0.02 ], [ 1.09, q.y + 0.06, q.z + 0.36 ], { bevel: 0.012, cell: 0, lod: 1 } );

	} ) ) );
	kit.track( { teeth, thick, link: () => {

		// cast shoe with a high bar across, open at the ends for the teeth of the drive wheel; two thin horns stand close together
		const a = W / 2, p = P / 2, o = { mat: 'track', bevel: 0, cell: 0 };
		kit.prism( 'x', [ [ - 0.054, - 0.026 ], [ 0.054, - 0.026 ], [ 0.05, 0.004 ], [ 0.014, 0.01 ], [ 0.008, 0.03 ], [ - 0.01, 0.03 ], [ - 0.018, 0.01 ], [ - 0.05, 0.004 ] ], 0.03 - a, a - 0.03, { ...o, lod: 0 } ); kit.box( [ - a, - 0.026, - 0.056 ], [ a, 0.02, 0.056 ], { ...o, from: 1, lod: 1 } );
		kit.rod( [ - a, 0, p ], [ a, 0, p ], 0.017, { mat: 'steel', seg: 5, lod: 0 } ); for ( const s of [ - 1, 1 ] ) kit.box( [ Math.min( s * a, s * ( a - 0.05 ) ), - 0.022, p - 0.05 ], [ Math.max( s * a, s * ( a - 0.05 ) ), 0.022, p + 0.026 ], { ...o, lod: 0 } );
		for ( const x of [ - 0.034, 0.034 ] ) kit.prism( 'x', [ [ - 0.04, - 0.024 ], [ 0.036, - 0.024 ], [ 0.028, - 0.098 ], [ - 0.028, - 0.098 ] ], x - 0.0065, x + 0.0065, { ...o, mat: 'steel', lod: 0 } ); kit.prism( 'x', [ [ - 0.036, - 0.024 ], [ 0.036, - 0.024 ], [ 0.026, - 0.098 ], [ - 0.026, - 0.098 ] ], - 0.038, 0.038, { ...o, mat: 'steel', from: 1, lod: 1 } );

	} } );

}

// ---------------------------------------------------------------- turret

function turret( kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => ! /^(ring|shroud|antenna|post|mount|sight_box|cupola|head|fairing|hatch|house_rear)/.test( p.id ), { bevel: 0.05, cell: 0.24, lod: 3, matOf: p => /^(roof|brow|house_(top|step))/.test( p.id ) ? 'walk' : /^(floor|house_floor)/.test( p.id ) ? 'low' : 'paint' } );
		kit.armour( p => p.id === 'house_rear', { bevel: 0.03, cell: 0.24, lod: 3 } );
		kit.with( { mat: 'dark', ao: 0.4 }, () => kit.armour( p => /^ring/.test( p.id ), { bevel: 0, cell: 0, smooth: 50, lod: 2 } ) );

	} );
	inside( kit, 'turret', () => {

		const C = - 0.82;
		kit.with( { mat: 'dark', ao: 0.4 }, () => kit.at( [ 0, 0, C ], () => { kit.lathe( [ [ 1.795, 0 ], [ 1.795, 1.1 ] ], { axis: 'y', lod: 1, face: - 1, mat: 'inside' } ); } ) );
		kit.cavity( [ - 0.62, 1.95, - 1.39 ], [ 0.62, 2.98, 0.5 ], { open: [ 'top' ] } );      // 3 cm further forward its edge came through the brow as a dotted line
		// skirt over the ring: rolled sheet in six lengths, their joints covered by riveted straps
		kit.at( [ 0, 0, C ], () => {

			kit.lathe( [ [ 1.91, 1.1 ], [ 1.91, 1.592 ], [ 1.915, 1.602 ], [ 1.935, 1.6025 ], [ 2.095, 1.6025 ], [ 2.115, 1.602 ], [ 2.13, 1.59 ], [ 2.13, 1.55 ], [ 2.13, 0.72 ] ], { axis: 'y', crease: 30, lod: 3, cell: 0.24 } );
			for ( const a of [ 28, 74, 118, 152, 208, 242, 286, 332 ] ) kit.at( [ 0, 0, 0 ], { yaw: a * Math.PI / 180 }, () => { kit.box( [ - 0.022, 1.915, - 1.608 ], [ 0.022, 2.118, - 1.598 ], { bevel: 0.002, cell: 0, lod: 0 } ); kit.boltRow( [ - 0.01, 1.935, - 1.608 ], [ - 0.01, 2.1, - 1.608 ], 7, FORE, 0.0055, { washer: false } ); } );
			for ( const a of [ 14, 52, 132, 228, 308, 346 ] ) kit.at( [ 0, 0, 0 ], { yaw: a * Math.PI / 180 }, () => kit.box( [ - 0.04, 2.0, - 1.64 ], [ 0.04, 2.018, - 1.59 ], { bevel: 0.004, cell: 0, lod: 0 } ) );
			// flat spot under the tracking radar with the gap the driver's lid needs
			kit.box( [ - 0.5, 1.92, - 1.625 ], [ 0.5, 2.06, - 1.5 ], { bevel: 0.01, cell: 0, lod: 2 } );

		} );
		// foot of the body on the skirt, straps that hold it down
		for ( const s of [ - 1, 1 ] ) { kit.box( [ Math.min( s * 0.7, s * 0.735 ), 2.128, - 1.62 ], [ Math.max( s * 0.7, s * 0.735 ), 2.16, 0.62 ], { bevel: 0.004, cell: 0, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.bolt( [ s * 0.735, 2.144, - 1.5 + i * 0.25 ], [ s, 0, 0 ], 0.009 ); }
		// the roof is cut round its hatches and has more corners at the fold than the brow: a strip closes the slit from below
		kit.prism( 'x', [ [ - 1.37, 2.9 ], [ - 1.27, 2.9 ], [ - 1.27, 2.9965 ], [ - 1.32, 2.9965 ], [ - 1.37, 2.984 ] ], - 0.67, 0.67, { bevel: 0, cell: 0, lod: 1, mat: 'walk' } );
		// far away the lids are left out: one sheet over all the openings
		kit.box( [ - 0.62, 2.97, - 1.2 ], [ 0.66, 3.004, 0.85 ], { from: 3, lod: 3, bevel: 0, cell: 0, mat: 'walk' } );
		// front: two clips a side for the cover of the radar, a lamp socket
		kit.both( () => { for ( const y of [ 2.42, 2.82 ] ) kit.stand( [ 0.52, y, - 1.77 + ( y - 2.13 ) * 0.1405 ], unit( [ 0.1, 0.14, - 1 ] ), () => kit.handle( [ - 0.045, 0, 0 ], [ 0.045, 0, 0 ], [ 0, 0.03, 0 ], 0.0075 ), UP ); } );

	} );

}

/** Both flanks of the body: round cover of the gun's bearing, lockers at the rear, the curved sheet that turns the blast of the missiles up, struts and lifting gear of the launchers. */
function sides( kit ) {

	const X = 0.7;
	inside( kit, 'turret', () => kit.both( s => {

		kit.at( [ 0, 2.68, 0.5 ], () => { kit.lathe( [ [ X - 0.01, 0.335 ], [ X + 0.022, 0.335 ], [ X + 0.034, 0.32 ], [ X + 0.034, 0 ] ], { axis: 'x', lod: 2, crease: 30, face: 1 } ); kit.lathe( [ [ X - 0.01, 0 ], [ X - 0.01, 0.335 ] ], { axis: 'x', lod: 1, face: - 1 } ); for ( let i = 0; i < 14; i ++ ) { const a = i / 14 * TAU; if ( Math.cos( a ) < 0.9 ) kit.bolt( [ X + 0.034, Math.cos( a ) * 0.3, Math.sin( a ) * 0.3 ], OUT, 0.011 ); } } );
		// joint between body and radar housing, rows of rivets
		welds( kit, 0.008, [ [ [ X + 0.001, 1.9, 1.12 ], [ X + 0.001, 3.0, 1.12 ] ] ] ); kit.boltRow( [ X, 2.83, 1.16 ], [ X, 2.83, 1.76 ], 9, OUT, 0.0075, { washer: false } ); kit.boltRow( [ X, 2.0, 1.16 ], [ X, 2.78, 1.16 ], 9, OUT, 0.0075, { washer: false } );
		kit.stand( [ X, 2.72, 1.42 ], OUT, () => { kit.box( [ - 0.11, 0, - 0.065 ], [ 0.11, 0.008, 0.065 ], { bevel: 0.003, cell: 0, lod: 1 } ); for ( const x of [ - 0.09, 0.09 ] ) for ( const z of [ - 0.045, 0.045 ] ) kit.bolt( [ x, 0.008, z ], UP, 0.007 ); }, UP );
		locker( kit, s );

		// sheet under the rear ends of the containers: flat, then up in a bend, five ribs across its lip
		const path = [ [ 0.35, 1.9 ], [ 0.62, 1.885 ], [ 0.88, 1.915 ], [ 1.1, 2.0 ], [ 1.28, 2.13 ], [ 1.4, 2.27 ] ], shovel = d => ( u, v ) => { const t = u * 5, i = Math.min( 4, Math.floor( t ) ), f = t - i, a = path[ i ], b = path[ i + 1 ]; return [ 0.98 + v * 0.48, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f + d, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f ]; };
		kit.skin( shovel( 0.008 ), [ 10, 3 ], 0.7, { lod: 2 } ); kit.skin( ( u, v ) => shovel( 0 )( u, 1 - v ), [ 10, 3 ], 0.7, { lod: 2 } ); kit.tube( path.map( ( [ z, y ] ) => [ 1.46, y + 0.004, z ] ), 0.009, { seg: 5, lod: 0 } ); kit.tube( path.map( ( [ z, y ] ) => [ 0.98, y + 0.004, z ] ), 0.009, { seg: 5, lod: 0 } ); kit.rod( [ 0.98, 2.274, 1.4 ], [ 1.46, 2.274, 1.4 ], 0.01, { seg: 5, lod: 1 } );
		for ( let i = 0; i < 5; i ++ ) { const x = 1.01 + i * 0.105; kit.prism( 'x', [ [ 1.12, 2.014 ], [ 1.285, 2.14 ], [ 1.4, 2.275 ], [ 1.355, 2.29 ], [ 1.2, 2.13 ] ], x - 0.006, x + 0.006, { bevel: 0.002, cell: 0, lod: 1 } ); }
		kit.box( [ 0.69, 1.93, 0.95 ], [ 1.0, 1.99, 1.03 ], { bevel: 0.008, cell: 0, lod: 2 } ); kit.box( [ 0.69, 2.1, 1.2 ], [ 1.0, 2.15, 1.26 ], { bevel: 0.008, cell: 0, lod: 1 } );

		// bearing of the launcher, its lifting cylinder, arms that carry the outer cover
		kit.rod( [ 0.69, 2.4, 0.55 ], [ 0.99, 2.4, 0.55 ], 0.075, { seg: 14, lod: 1, mat: 'dark' } );
		kit.box( [ 0.69, 2.14, - 0.2 ], [ 1.478, 2.18, 0.42 ], { bevel: 0.01, cell: 0, lod: 2, mat: 'low' } ); kit.box( [ 0.96, 2.128, - 0.62 ], [ 1.478, 2.165, - 0.42 ], { bevel: 0.008, cell: 0, lod: 1, mat: 'low' } );
		kit.at( [ 0, 2.33, 0.98 ], { roll: 0.28 }, () => { kit.lathe( [ [ 0.7, 0 ], [ 0.7, 0.05 ], [ 0.84, 0.05 ], [ 0.845, 0.064 ], [ 1.12, 0.064 ], [ 1.125, 0.055 ], [ 1.14, 0.055 ], [ 1.14, 0.03 ], [ 1.3, 0.028 ], [ 1.3, 0 ] ], { axis: 'x', lod: 1, crease: 30, seg: 14 } ); for ( const x of [ 0.88, 1.0, 1.09 ] ) kit.lathe( [ [ x, 0.064 ], [ x + 0.004, 0.072 ], [ x + 0.016, 0.072 ], [ x + 0.02, 0.064 ] ], { axis: 'x', lod: 0, seg: 14 } ); } );
		kit.tube( [ [ 0.72, 2.2, 0.72 ], [ 0.86, 2.22, 0.84 ], [ 0.98, 2.3, 0.9 ] ], 0.014, { mat: 'black', round: 0.05, seg: 6, lod: 0 } ); kit.tube( [ [ 0.72, 2.24, 0.8 ], [ 0.84, 2.18, 0.92 ], [ 1.0, 2.27, 0.96 ] ], 0.011, { mat: 'black', round: 0.05, seg: 6, lod: 0 } );
		for ( const x of [ 1.44 ] ) { kit.box( [ x - 0.02, 2.6, 0.5 ], [ x + 0.02, 2.64, 1.02 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.rod( [ x, 2.6, 0.98 ], [ x, 2.3, 0.56 ], 0.018, { seg: 7, lod: 1 } ); } kit.box( [ 0.69, 2.575, 0.93 ], [ 1.46, 2.625, 1.0 ], { bevel: 0.008, cell: 0, lod: 1 } );
		cover( kit, s );

	} ) );

}

/** Flat locker with a pressed cross and ring, lid on top. */
function locker( kit, s ) {

	const id = 'locker_' + lr( s );
	kit.piece( id, () => {

		kit.box( [ 0.7, 2.02, 1.425 ], [ 0.822, 2.57, 1.805 ], { bevel: 0.008, cell: 0.2, lod: 2 } ); kit.box( [ 0.698, 2.565, 1.41 ], [ 0.835, 2.592, 1.82 ], { bevel: 0.005, cell: 0, lod: 1 } );
		kit.stand( [ 0.822, 2.29, 1.615 ], OUT, () => { kit.lathe( [ [ - 0.004, 0.062 ], [ 0.008, 0.056 ], [ 0.008, 0.048 ], [ - 0.004, 0.042 ] ], { axis: 'y', lod: 0, seg: 16 } ); for ( const a of [ - 1, 1 ] ) for ( const b of [ - 1, 1 ] ) kit.tube( [ [ a * 0.036, 0, b * 0.042 ], [ a * 0.125, 0, b * 0.2 ] ], 0.009, { seg: 5, flat: true, lod: 0 } ); }, UP );
		for ( const z of [ 1.5, 1.73 ] ) kit.stand( [ 0.826, 2.55, z ], OUT, () => latch( kit ), UP );

	} );
	kit.stump( id, () => { feet( kit, [ [ 0.7, 2.08, 1.47 ], [ 0.7, 2.08, 1.76 ], [ 0.7, 2.5, 1.47 ], [ 0.7, 2.5, 1.76 ] ], OUT ); } );

}

/** Outer cover of a launcher: one plate with round corners and a flange along its upper edge; bolts, a hole at the rear. */
function cover( kit, s ) {

	const id = 'fairing_' + lr( s );
	kit.piece( id, () => kit.with( { flex: p => Math.max( Math.abs( p[ 2 ] + 0.04 ) / 0.75, ( 2.66 - p[ 1 ] ) / 0.6 ) }, () => {

		kit.prism( 'x', pane( - 0.72, 0.64, 2.17, 2.685, [ 0.07, 0.13, 0.05, 0.07 ], 4 ), 1.474, 1.492, { bevel: 0.006, cell: 0.2, lod: 3 } );
		kit.box( [ 1.4, 2.672, - 0.6 ], [ 1.478, 2.682, 0.55 ], { bevel: 0.003, cell: 0, lod: 1 } );
		kit.stand( [ 1.4925, 2.62, 0.57 ], OUT, () => kit.lathe( [ [ 0.002, 0.014 ], [ 0.002, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 0, seg: 10 } ) ); for ( const [ z, y ] of [ [ - 0.63, 2.62 ], [ - 0.63, 2.24 ], [ - 0.05, 2.64 ], [ - 0.05, 2.21 ], [ 0.45, 2.21 ] ] ) kit.bolt( [ 1.492, y, z ], OUT, 0.0095 );

	} ) );
	// three figures on the front half, where the photographed 602 carries them. They ride on the cover and go with it
	kit.piece( id, () => kit.stand( [ 1.4925, 2.45, - 0.2 ], OUT, () => kit.hand( s, () => kit.number( 3, 0.22, { mat: 'pale', lod: 2 } ) ), UP ) );
	kit.stump( id, () => { feet( kit, [ [ 1.478, 2.16, - 0.1 ], [ 1.478, 2.16, 0.32 ], [ 1.478, 2.147, - 0.52 ] ], OUT, { w: 0.045, h: 0.02 } ); } );

}

/** Roof: the gunner's periscope in its can, the commander's cupola with windows and searchlight, two crew lids, the fan's dome, a chimney of corrugated hose, the whip. */
function roof( kit ) {

	const Y = 3.0;
	inside( kit, 'turret', () => {

		// gunner's sight: a drum with a flat glazed front, its shutter hung open below the window
		kit.at( [ - 0.36, 0, - 0.46 ], () => {

			kit.lathe( [ [ Y - 0.02, 0.27 ], [ Y + 0.012, 0.27 ], [ Y + 0.018, 0.255 ], [ Y + 0.018, 0.2 ] ], { axis: 'y', lod: 1, crease: 30 } ); kit.boltRing( [ 0, Y + 0.012, 0 ], UP, 0.255, 14, 0.009 );
			kit.piece( 'sight', () => kit.with( { flex: p => ( p[ 1 ] - 3.02 ) / 0.3 }, () => {

				const o = Array.from( { length: 22 }, ( _, i ) => { const a = ( 32 + i * 296 / 21 ) * Math.PI / 180; return [ Math.sin( a ) * 0.213, - Math.cos( a ) * 0.213 ]; } ), at = ( y, k ) => o.map( ( [ x, z ] ) => [ x * k, y, z * k ] ); kit.loft( at( Y + 0.01, 1 ), at( 3.3, 1 ), { bevel: 0, smooth: 40, cell: 0, lod: 3 } ); kit.loft( at( 3.3, 1 ), at( 3.333, 0.86 ), { bevel: 0.006, smooth: 40, cell: 0, lod: 2 } );
				kit.stand( [ 0, 3.17, - 0.1815 ], FORE, () => { kit.window( 0.2, 0.2, { rim: 0.02, deep: 0.03, mat: 'dark' } ); }, UP );
				kit.at( [ 0, 3.31, - 0.19 ], { pitch: 0.25 }, () => { kit.loft( [ [ - 0.14, - 0.006, 0 ], [ 0.14, - 0.006, 0 ], [ 0.11, - 0.006, - 0.17 ], [ - 0.11, - 0.006, - 0.17 ] ].reverse(), [ [ - 0.14, 0.008, 0 ], [ 0.14, 0.008, 0 ], [ 0.11, 0.008, - 0.17 ], [ - 0.11, 0.008, - 0.17 ] ].reverse(), { bevel: 0.003, cell: 0, lod: 1 } ); } );
				for ( const a of [ 1.2, 2.4, 3.9, 5.1 ] ) kit.bolt( [ Math.sin( a ) * 0.213, 3.06, - Math.cos( a ) * 0.213 ], [ Math.sin( a ), 0, - Math.cos( a ) ], 0.009 );

			} ) );
			kit.stump( 'sight', () => { kit.lathe( [ [ Y + 0.02, 0.2 ], [ Y + 0.02, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } ); wires( kit, [ 0, Y + 0.02, 0 ], [ 0.2, 1, - 0.2 ], { n: 5, long: 0.22, seed: 23 } ); ragged( kit, [ - 0.16, Y + 0.018, - 0.13 ], [ 0.16, Y + 0.018, - 0.13 ], UP, [ 0, 0, - 0.3 ], { deep: 0.07, n: 7, seed: 5, mat: 'paint' } ); } );

		} );

		// commander: ring, three windows in front of it, lid, searchlight on a fork that turns with the ring
		const cx = 0.34, cz = - 0.85; kit.at( [ cx, 0, cz ], () => {

			kit.lathe( [ [ Y - 0.02, 0.4 ], [ Y + 0.012, 0.4 ], [ Y + 0.016, 0.375 ], [ Y + 0.05, 0.37 ], [ Y + 0.068, 0.355 ], [ Y + 0.07, 0.25 ] ], { axis: 'y', lod: 2, crease: 30 } ); kit.boltRing( [ 0, Y + 0.012, 0 ], UP, 0.388, 16, 0.008 );
			for ( const a of [ 0.62, - 0.62 ] ) kit.at( [ 0, Y + 0.06, 0 ], { yaw: a }, () => kit.periscope( [ 0, 0, - 0.3 ], 0, { w: 0.17, h: 0.09, d: 0.11 } ) );
			// sight box in front, between the two windows
			kit.loft( [ [ - 0.11, Y + 0.03, - 0.33 ], [ 0.13, Y + 0.03, - 0.33 ], [ 0.13, Y + 0.03, - 0.19 ], [ - 0.11, Y + 0.03, - 0.19 ] ], [ [ - 0.1, 3.27, - 0.32 ], [ 0.12, 3.27, - 0.32 ], [ 0.12, 3.24, - 0.2 ], [ - 0.1, 3.24, - 0.2 ] ], { bevel: 0.012, lod: 2, cell: 0 } ); kit.stand( [ 0.01, 3.17, - 0.3265 ], FORE, () => kit.window( 0.17, 0.11, { rim: 0.016, deep: 0.02, mat: 'dark' } ), UP );

			// searchlight, its glass under a painted lid held by three clamps as on every photograph
			kit.piece( 'searchlight', () => {

				kit.box( [ - 0.16, 3.26, - 0.27 ], [ 0.2, 3.285, - 0.22 ], { bevel: 0.006, cell: 0, lod: 1 } ); for ( const x of [ - 0.155, 0.195 ] ) kit.box( [ x - 0.008, 3.265, - 0.27 ], [ x + 0.008, 3.46, - 0.225 ], { bevel: 0.003, cell: 0, lod: 1 } );
				kit.at( [ 0.02, 3.44, - 0.235 ], () => { kit.lathe( [ [ 0.17, 0 ], [ 0.165, 0.055 ], [ 0.12, 0.09 ], [ 0.02, 0.138 ], [ - 0.075, 0.143 ], [ - 0.085, 0.152 ], [ - 0.105, 0.152 ], [ - 0.11, 0.138 ] ], { lod: 2, crease: 34, seg: 18 } ); kit.lathe( [ [ - 0.1, 0.139 ], [ - 0.114, 0.134 ], [ - 0.114, 0.104 ], [ - 0.12, 0.1 ], [ - 0.12, 0 ] ], { face: - 1, crease: 30, lod: 2, seg: 18 } ); for ( const a of [ 0.8, 2.9, 5.0 ] ) kit.box( [ Math.sin( a ) * 0.138 - 0.012, Math.cos( a ) * 0.138 - 0.012, - 0.128 ], [ Math.sin( a ) * 0.138 + 0.012, Math.cos( a ) * 0.138 + 0.012, - 0.085 ], { bevel: 0.003, cell: 0, lod: 0, mat: 'dark' } ); kit.box( [ - 0.03, - 0.02, 0.15 ], [ 0.03, 0.02, 0.2 ], { bevel: 0.005, cell: 0, lod: 0 } ); kit.tube( [ [ 0, 0, 0.19 ], [ 0.03, - 0.12, 0.26 ], [ 0.07, - 0.36, 0.3 ] ], 0.009, { mat: 'black', round: 0.08, seg: 5, lod: 0 } ); } );

			} );
			kit.stump( 'searchlight', () => { kit.box( [ - 0.12, 3.24, - 0.275 ], [ 0.16, 3.262, - 0.215 ], { bevel: 0.004, cell: 0, lod: 2, mat: 'dark' } ); ragged( kit, [ - 0.1, 3.262, - 0.245 ], [ 0.14, 3.262, - 0.245 ], UP, [ 0, 0, 0.2 ], { deep: 0.05, n: 5, seed: 31, mat: 'paint' } ); wires( kit, [ 0.09, 3.1, 0.06 ], [ 0.2, 1, - 0.3 ], { n: 2, long: 0.2, seed: 37 } ); } );
			kit.lathe( [ [ Y + 0.03, 0.27 ], [ Y + 0.03, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 1 } );

		} );
		kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: OUT, open: 1.6, at: local( 'turret', [ cx, Y + 0.09, cz + 0.27 ] ) } );
		kit.on( 'hatch_commander', () => kit.at( FROM.turret, () => kit.at( [ cx, Y + 0.066, cz + 0.02 ], () => { kit.lathe( [ [ 0, 0.27 ], [ 0.02, 0.272 ], [ 0.032, 0.255 ], [ 0.052, 0.15 ], [ 0.056, 0 ] ], { axis: 'y', lod: 2, crease: 40, mat: 'walk' } ); kit.lathe( [ [ 0.001, 0 ], [ 0.001, 0.27 ] ], { axis: 'y', face: - 1, lod: 1, mat: 'inside' } ); kit.handle( [ - 0.07, 0.045, - 0.1 ], [ 0.07, 0.045, - 0.1 ], [ 0, 0.04, 0 ], 0.009 ); for ( const x of [ - 0.1, 0.1 ] ) kit.box( [ x - 0.025, 0.01, 0.18 ], [ x + 0.025, 0.045, 0.3 ], { bevel: 0.006, cell: 0, lod: 1 } ); } ) ) );
		kit.piece( 'hatch_commander', { bones: [ 'hatch_commander' ] } );

	} );
	// two crew lids on flat frames, the rear one with a small dome in it
	for ( const [ name, x, z, R ] of [ [ 'hatch_gunner', - 0.33, - 0.02, 0.25 ], [ 'hatch_operator', - 0.3, 0.54, 0.23 ] ] ) {

		kit.bone( name, { frame: 'turret', kind: 'hatch', axis: OUT, open: 1.65, at: local( 'turret', [ x, Y + 0.04, z + R + 0.01 ] ) } );
		inside( kit, 'turret', () => { kit.box( [ x - R - 0.05, Y - 0.01, z - R - 0.03 ], [ x + R + 0.05, Y + 0.008, z + R + 0.05 ], { mat: 'walk', bevel: 0.004, cell: 0, lod: 1 } ); roundHatch( kit, name, [ x, Y + 0.006, z ], R, { h: 0.035, dome: name === 'hatch_operator' ? 0.05 : 0.02 } ); } );

	}
	inside( kit, 'turret', () => {

		// fan with its dome on a bolted plate, vent of mesh beside it, chimney of hose
		kit.at( [ - 0.4, Y, 0.95 ], () => { kit.lathe( [ [ - 0.01, 0.27 ], [ 0.014, 0.27 ], [ 0.018, 0.255 ], [ 0.018, 0.225 ], [ 0.05, 0.222 ], [ 0.055, 0.235 ], [ 0.085, 0.235 ], [ 0.115, 0.2 ], [ 0.135, 0.11 ], [ 0.14, 0 ] ], { axis: 'y', lod: 2, crease: 34, mat: 'walk' } ); kit.boltRing( [ 0, 0.016, 0 ], UP, 0.243, 12, 0.009 ); } );
		kit.at( [ 0.4, Y, 1.05 ], () => { const p = [ [ - 0.01, 0.075 ], [ 0.01, 0.075 ], [ 0.012, 0.06 ] ]; for ( let i = 0; i < 7; i ++ ) p.push( [ 0.02 + i * 0.027, 0.054 ], [ 0.03 + i * 0.027, 0.061 ], [ 0.04 + i * 0.027, 0.061 ] ); p.push( [ 0.215, 0.054 ], [ 0.215, 0.046 ], [ 0.12, 0.044 ], [ 0.12, 0 ] ); kit.lathe( p, { axis: 'y', lod: 1, crease: 30, mat: 'dark', seg: 14 } ); } );
		kit.at( [ 0.33, Y, 0.3 ], () => { kit.box( [ - 0.24, - 0.004, - 0.42 ], [ 0.24, 0.014, 0.42 ], { mat: 'walk', bevel: 0.004, cell: 0, lod: 1 } ); for ( const x of [ - 0.2, 0.2 ] ) for ( const z of [ - 0.37, 0, 0.37 ] ) kit.bolt( [ x, 0.014, z ], UP, 0.011 ); for ( const z of [ - 0.2, 0.2 ] ) kit.handle( [ - 0.06, 0.012, z ], [ 0.06, 0.012, z ], [ 0, 0.04, 0 ], 0.009 ); } );
		kit.box( [ 0.2, Y - 0.005, 0.8 ], [ 0.56, Y + 0.05, 0.94 ], { bevel: 0.008, cell: 0, lod: 1, mat: 'walk' } ); kit.stand( [ 0.38, Y + 0.022, 0.8 ], FORE, () => holes( kit, 0.32, 0.04, { pitch: 0.016, r: 0.0055, field: false } ), UP );
		kit.both( () => { for ( const z of [ - 1.28, 0.62 ] ) kit.eye( [ 0.6, z < 0 ? 2.965 : Y - 0.004, z ], UP, 0.05, 0.016, FORE, { lod: 1 } ); } );
		kit.tube( [ [ - 0.2, Y + 0.012, - 0.6 ], [ - 0.04, Y + 0.014, - 0.5 ], [ - 0.02, Y + 0.014, 0.1 ], [ - 0.04, Y + 0.012, 0.75 ] ], 0.011, { mat: 'black', round: 0.08, seg: 5, lod: 0 } );

	} );
	// whip on the right edge, in front of the bearing
	const at = local( 'turret', [ 0.6, 3.0, - 0.17 ] ); kit.bone( 'whip', { frame: 'turret', kind: 'sway', at: add( at, [ 0, 0.2, 0 ] ), length: 2.4, stiff: 7 } );
	kit.antenna( 'whip', add( at, [ 0, 0.12, 0 ] ), 2.4, { base: 0.2 } ); kit.on( 'whip', () => kit.at( at, () => { kit.lathe( [ [ - 0.005, 0.06 ], [ 0.012, 0.06 ], [ 0.016, 0.045 ], [ 0.09, 0.045 ], [ 0.1, 0.036 ], [ 0.12, 0.034 ] ], { axis: 'y', lod: 1, crease: 30 } ); kit.lathe( [ [ 0.115, 0.04 ], [ 0.16, 0.034 ], [ 0.32, 0.018 ], [ 0.33, 0 ] ], { axis: 'y', mat: 'rubber', crease: 50, lod: 1 } ); } ) ); kit.piece( 'aerial', { bones: [ 'whip' ] } );
	kit.on( 'turret', () => kit.stump( 'aerial', () => { kit.at( at, () => kit.lathe( [ [ 0.0, 0.05 ], [ 0.02, 0.045 ], [ 0.022, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ) ); wires( kit, add( at, [ 0, 0.02, 0 ] ), UP, { n: 2, long: 0.12, seed: 3 } ); } ) );

}

/** Rear of the radar housing: door with the notch the neck of the radar folds into, two pressed ribs, hinges on the right, latches all round. */
function house( kit ) {

	inside( kit, 'turret', () => {

		const Z = 1.79, wall = ( x, y, fn ) => kit.stand( [ x, y, Z + 0.022 ], AFT, fn, UP );
		const o = [ [ - 0.6, 2.03 ], [ 0.6, 2.03 ], [ 0.6, 2.72 ], [ 0.55, 2.78 ], [ 0.27, 2.78 ], [ 0.21, 2.68 ], [ - 0.21, 2.68 ], [ - 0.27, 2.78 ], [ - 0.55, 2.78 ], [ - 0.6, 2.72 ] ]; kit.prism( 'z', o, Z - 0.006, Z + 0.022, { bevel: 0.01, cell: 0.3, lod: 2 } );
		for ( const y of [ 2.27, 2.47 ] ) kit.at( [ 0, y, Z + 0.02 ], () => kit.loft( [ [ - 0.52, 0.03, 0 ], [ 0.52, 0.03, 0 ], [ 0.52, - 0.03, 0 ], [ - 0.52, - 0.03, 0 ] ], [ [ - 0.5, 0.014, 0.017 ], [ 0.5, 0.014, 0.017 ], [ 0.5, - 0.014, 0.017 ], [ - 0.5, - 0.014, 0.017 ] ], { bevel: 0.004, cell: 0, lod: 1 } ) );
		for ( const y of [ 2.14, 2.45, 2.7 ] ) { kit.box( [ 0.57, y - 0.035, Z - 0.02 ], [ 0.705, y + 0.035, Z + 0.036 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.rod( [ 0.645, y - 0.055, Z + 0.034 ], [ 0.645, y + 0.055, Z + 0.034 ], 0.016, { seg: 8, lod: 0 } ); }
		for ( const [ x, y, l ] of [ [ - 0.5, 2.52, 0.11 ], [ - 0.27, 2.45, 0.13 ], [ 0.33, 2.55, 0.11 ] ] ) wall( x, y, () => { kit.box( [ - 0.014, 0, - l / 2 ], [ 0.014, 0.026, l / 2 ], { bevel: 0.005, cell: 0, lod: 1 } ); kit.box( [ - 0.026, 0, l / 2 - 0.02 ], [ 0.026, 0.018, l / 2 + 0.02 ], { bevel: 0.004, cell: 0, lod: 0 } ); } );
		for ( const [ x, y ] of [ [ - 0.53, 2.08 ], [ 0, 2.07 ], [ 0.5, 2.09 ], [ - 0.53, 2.36 ], [ - 0.53, 2.66 ], [ 0.42, 2.7 ], [ - 0.36, 2.71 ] ] ) wall( x, y, () => { kit.lathe( [ [ 0, 0.021 ], [ 0.016, 0.019 ], [ 0.018, 0 ] ], { axis: 'y', lod: 0, seg: 10 } ); kit.box( [ - 0.004, 0.014, - 0.016 ], [ 0.004, 0.024, 0.016 ], { bevel: 0, cell: 0, lod: 0 } ); } ); wall( - 0.42, 2.6, () => kit.handle( [ - 0.05, 0, 0 ], [ 0.05, 0, 0 ], [ 0, 0.03, 0 ], 0.008 ) );
		// notch: dark hollow round the ball, lugs that lock the folded neck on both sides of it
		kit.prism( 'z', [ [ - 0.2, 2.69 ], [ 0.2, 2.69 ], [ 0.2, 3.04 ], [ - 0.2, 3.04 ] ], Z - 0.004, Z + 0.004, { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); kit.tube( Array.from( { length: 9 }, ( _, i ) => { const a = Math.PI * ( 1 + i / 8 ); return [ Math.cos( a ) * 0.175, 2.88 + Math.sin( a ) * 0.175, Z + 0.004 ]; } ), 0.022, { seg: 7, lod: 1 } );
		kit.both( () => { kit.box( [ 0.19, 2.82, Z - 0.03 ], [ 0.225, 3.12, Z + 0.09 ], { bevel: 0.006, cell: 0, lod: 1 } ); for ( const y of [ 2.88, 3.05 ] ) kit.box( [ 0.215, y - 0.03, Z + 0.02 ], [ 0.27, y + 0.03, Z + 0.075 ], { bevel: 0.006, cell: 0, lod: 1, mat: 'dark' } ); kit.boltRow( [ 0.34, 2.83, Z ], [ 0.64, 2.83, Z ], 5, AFT, 0.0075, { washer: false } ); } );

	} );

}

// ---------------------------------------------------------------- radars

/** Search radar on its ball: a hollow reflector 2.2 m wide, behind it the housing with its cooler, before it two finned feeds on lattice arms. Goes round once a second. */
function searchRadar( kit ) {

	const Z = 1.62, at = [ 0, 2.94, Z ]; kit.bone( 'radar', { frame: 'turret', kind: 'spin', axis: UP, rpm: 60, at: local( 'turret', at ), stops: [ 'radar' ] } );
	kit.on( 'radar', () => kit.at( FROM.turret, () => kit.at( [ 0, 0, Z ], () => {

		// ball, neck, turntable
		kit.lathe( Array.from( { length: 11 }, ( _, i ) => { const a = ( - 1 + i / 10 * 1.72 ) * Math.PI / 2; return [ 2.94 + Math.sin( a ) * 0.155, Math.max( 0, Math.cos( a ) * 0.155 ) ]; } ), { axis: 'y', crease: 60, lod: 2 } ); kit.box( [ - 0.17, 3.05, - 0.13 ], [ 0.17, 3.17, 0.13 ], { bevel: 0.014, cell: 0, lod: 3 } ); for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.17, 3.11, 0 ], [ s, 0, 0 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.048 ], [ 0.024, 0.03 ], [ 0.012, 0.026 ], [ 0.012, 0 ] ], { axis: 'y', lod: 0 } ); kit.box( [ 0.07, 0, - 0.03 ], [ 0.1, 0.006, 0.03 ], { mat: 'inside', bevel: 0, cell: 0, lod: 0 } ); }, UP );
		kit.lathe( [ [ 3.165, 0.21 ], [ 3.18, 0.215 ], [ 3.2, 0.215 ], [ 3.205, 0.19 ] ], { axis: 'y', lod: 1, mat: 'dark' } );
		// platform, box with cooling ribs on its left, housing with perforated back and the mesh of the cooler
		kit.box( [ - 0.27, 3.17, - 0.42 ], [ 0.28, 3.33, 0.1 ], { bevel: 0.012, cell: 0, lod: 3 } ); kit.box( [ 0.27, 3.21, - 0.34 ], [ 0.36, 3.4, - 0.06 ], { bevel: 0.008, cell: 0, lod: 1 } ); for ( let i = 0; i < 9; i ++ ) kit.box( [ 0.355, 3.225, - 0.325 + i * 0.031 ], [ 0.385, 3.385, - 0.317 + i * 0.031 ], { bevel: 0, cell: 0, lod: 0 } );
		kit.box( [ - 0.17, 3.32, - 0.52 ], [ 0.17, 3.96, - 0.13 ], { bevel: 0.014, cell: 0, lod: 3 } ); kit.loft( [ [ - 0.17, 3.95, - 0.52 ], [ 0.17, 3.95, - 0.52 ], [ 0.17, 3.95, - 0.13 ], [ - 0.17, 3.95, - 0.13 ] ], [ [ - 0.1, 4.0, - 0.36 ], [ 0.1, 4.0, - 0.36 ], [ 0.1, 4.0, - 0.13 ], [ - 0.1, 4.0, - 0.13 ] ], { bevel: 0.008, cell: 0, lod: 1 } );
		kit.stand( [ 0, 3.64, - 0.522 ], FORE, () => { kit.box( [ - 0.19, 0, - 0.31 ], [ 0.19, 0.012, 0.31 ], { bevel: 0.003, cell: 0, lod: 1 } ); kit.at( [ 0, 0.012, 0 ], () => holes( kit, 0.34, 0.58, { pitch: 0.044, r: 0.013 } ) ); }, UP );
		for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.171, 3.62, - 0.4 ], [ s, 0, 0 ], () => { kit.box( [ - 0.085, 0, - 0.24 ], [ 0.085, 0.004, 0.24 ], { mat: 'mesh', bevel: 0, cell: 0, lod: 2 } ); for ( const x of [ - 0.09, 0.09 ] ) kit.box( [ x - 0.008, 0, - 0.25 ], [ x + 0.008, 0.012, 0.25 ], { bevel: 0.002, cell: 0, lod: 1 } ); for ( let i = 0; i < 15; i ++ ) kit.box( [ - 0.082, 0.003, - 0.234 + i * 0.033 ], [ 0.082, 0.007, - 0.222 + i * 0.033 ], { mat: 'low', bevel: 0, cell: 0, lod: 0 } ); for ( let i = 0; i < 4; i ++ ) kit.box( [ s * - 0.2 - 0.02, 0, - 0.22 + i * 0.14 ], [ s * - 0.2 + 0.02, 0.014, - 0.2 + i * 0.14 ], { bevel: 0.003, cell: 0, lod: 0 } ); }, UP );

		// reflector: bent only round the vertical, leaning back a little. Six pockets are pressed into the back of each half
		const HX = 1.1, HY = 0.315, CY = 3.705, sag = x => 0.38 * ( x / HX ) ** 2 - 0.08, lean = - 0.1;
		const edge = ( x, y ) => { const r = 0.09, dx = Math.max( 0, Math.abs( x ) - ( HX - r ) ), lim = HY - r + Math.sqrt( Math.max( 0, r * r - dx * dx ) ); return y * lim / HY; };          // squeezed, not cut off: points that fall together have no normal
		const spot = ( x, y ) => { const u = Math.abs( x ), cols = [ [ 0.3, 0.09, 1 ], [ 0.575, 0.12, 2 ], [ 0.86, 0.12, 1 ] ]; let d = 0; for ( const [ c, w, kind ] of cols ) for ( const q of [ - 1, 1 ] ) { const v = ( y * q - 0.125 ) / 0.092, t = kind === 2 ? 0.35 + 0.65 * ( v + 1 ) / 2 : 1 - 0.28 * Math.max( 0, - v ), h = Math.min( ( 1 - Math.abs( v ) ) * 4, ( 1 - Math.abs( u - c ) / ( w * t ) ) * 4 ); d = Math.max( d, Math.min( 1, Math.max( 0, h ) ) ); } return d; };
		const refl = ( u, v, d, press ) => { const x = ( u * 2 - 1 ) * HX, y = edge( x, ( v * 2 - 1 ) * HY ); return [ x, CY + y, sag( x ) + y * lean - d + ( press ? 0.047 * spot( x, y ) : 0 ) ]; };
		kit.skin( ( u, v ) => refl( u, v, 0, false ), [ 26, 6 ], 1.6, { lod: 3 } ); kit.skin( ( u, v ) => refl( 1 - u, v, 0.055, true ), [ 108, 28 ], 1.6, { lod: 0 } ); kit.skin( ( u, v ) => refl( 1 - u, v, 0.055, true ), [ 44, 14 ], 1.6, { from: 1, lod: 1 } ); kit.skin( ( u, v ) => refl( 1 - u, v, 0.03, false ), [ 14, 3 ], 1.6, { from: 2, lod: 3 } );
		const rim = []; for ( let i = 0; i <= 40; i ++ ) rim.push( refl( i / 40, 0, 0.0275, false ) ); for ( let i = 1; i < 6; i ++ ) rim.push( refl( 1, i / 6, 0.0275, false ) ); for ( let i = 40; i >= 0; i -- ) rim.push( refl( i / 40, 1, 0.0275, false ) ); for ( let i = 5; i > 0; i -- ) rim.push( refl( 0, i / 6, 0.0275, false ) ); kit.tube( rim, 0.0315, { closed: true, seg: 6, lod: 1 } );      // as thick as both skins stand apart
		for ( const s of [ - 1, 1 ] ) for ( const y of [ 3.5, 3.9 ] ) kit.rod( [ s * 0.15, y, - 0.2 ], [ s * 0.42, y, sag( 0.42 ) - 0.05 ], 0.014, { seg: 6, lod: 0 } );

		// feeds: two finned bars side by side, hung between an upper and a lower arm of welded rod
		const F = 0.78; for ( const x of [ - 0.075, 0.075 ] ) { kit.box( [ x - 0.032, 3.5, F - 0.03 ], [ x + 0.032, 3.9, F + 0.09 ], { bevel: 0.006, cell: 0, lod: 2 } ); kit.box( [ x - 0.04, 3.52, F - 0.045 ], [ x - 0.026, 3.88, F - 0.02 ], { bevel: 0.002, cell: 0, lod: 0 } ); kit.box( [ x + 0.026, 3.52, F - 0.045 ], [ x + 0.04, 3.88, F - 0.02 ], { bevel: 0.002, cell: 0, lod: 0 } ); for ( const y of [ 3.47, 3.93 ] ) kit.rod( [ x, y - 0.03, F + 0.03 ], [ x, y + 0.03, F + 0.03 ], 0.018, { seg: 8, lod: 1 } ); }
		const lattice = ( a, b, ha, hb, w ) => { const q = ( t, s, u ) => { const h = ha + ( hb - ha ) * t; return [ s * w * ( 1 - 0.35 * t ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + u * h, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ]; }; for ( const s of [ - 1, 1 ] ) { for ( const u of [ 0, 1 ] ) kit.rod( q( 0, s, u ), q( 1, s, u ), 0.0085, { seg: 5, lod: 1 } ); for ( let i = 0; i < 5; i ++ ) kit.rod( q( i / 5, s, i % 2 ), q( ( i + 1 ) / 5, s, 1 - i % 2 ), 0.006, { seg: 4, lod: 0, cap: false } ); } for ( let i = 0; i <= 5; i ++ ) for ( const u of [ 0, 1 ] ) kit.rod( q( i / 5, - 1, u ), q( i / 5, 1, u ), 0.006, { seg: 4, lod: 0, cap: false } ); };
		lattice( [ 0, 3.99, - 0.1 ], [ 0, 3.93, F + 0.02 ], 0.07, 0.04, 0.13 ); lattice( [ 0, 3.25, 0.09 ], [ 0, 3.42, F + 0.02 ], 0.09, 0.04, 0.13 ); kit.box( [ - 0.12, 3.92, F - 0.01 ], [ 0.12, 3.96, F + 0.07 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ - 0.12, 3.42, F - 0.01 ], [ 0.12, 3.455, F + 0.07 ], { bevel: 0.006, cell: 0, lod: 1 } );
		kit.box( [ - 0.05, 3.9, - 0.16 ], [ 0.05, 4.03, 0.02 ], { bevel: 0.01, cell: 0, lod: 1 } ); kit.tube( [ [ 0.05, 3.3, 0.05 ], [ 0.07, 3.36, 0.4 ], [ 0.04, 3.45, F ] ], 0.013, { mat: 'black', round: 0.1, seg: 6, lod: 0 } );

	} ) ) );
	kit.piece( 'search_radar', { bones: [ 'radar' ] } );
	inside( kit, 'turret', () => kit.stump( 'search_radar', () => kit.at( at, () => { kit.lathe( [ [ - 0.14, 0 ], [ - 0.13, 0.08 ], [ - 0.06, 0.15 ], [ - 0.01, 0.155 ], [ 0.0, 0.14 ], [ - 0.02, 0.1 ] ], { axis: 'y', crease: 40, lod: 2, mat: 'dark' } ); kit.lathe( [ [ - 0.02, 0.12 ], [ - 0.02, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } ); wires( kit, [ 0, - 0.02, 0 ], [ 0.2, 1, 0.4 ], { n: 6, long: 0.28, seed: 13 } ); ragged( kit, [ - 0.13, 0, 0.02 ], [ 0.13, 0, 0.02 ], UP, [ 0, 0, 0.5 ], { deep: 0.1, n: 7, seed: 9 } ); } ) ) );

}

/** Tracking radar before the face of the turret: a round table, two arms, between them the drum with its flat cover of plastic. */
function trackRadar( kit ) {

	const Z = - 2.12;
	inside( kit, 'turret', () => { kit.at( [ 0, 0, Z ], () => { kit.lathe( [ [ 2.12, 0.43 ], [ 2.17, 0.43 ], [ 2.18, 0.415 ], [ 2.18, 0.39 ], [ 2.23, 0.385 ], [ 2.235, 0 ] ], { axis: 'y', lod: 3, crease: 30 } ); kit.boltRing( [ 0, 2.17, 0 ], UP, 0.405, 18, 0.0095 ); } ); kit.box( [ - 0.36, 2.128, - 2.0 ], [ 0.36, 2.3, - 1.72 ], { bevel: 0.015, cell: 0, lod: 2 } ); } );
	inside( kit, 'tracker', () => {

		kit.at( [ 0, 0, Z ], () => kit.lathe( [ [ 2.23, 0.37 ], [ 2.3, 0.365 ], [ 2.32, 0.34 ], [ 2.32, 0 ] ], { axis: 'y', lod: 2, crease: 30 } ) );
		kit.both( () => {

			// arm that leans forward, on it the housing of the drive: round above, drawn out downwards to the rear
			const ear = [ ...Array.from( { length: 9 }, ( _, i ) => { const a = ( - 0.62 + i / 8 * 1.2 ) * Math.PI; return [ - Math.sin( a ) * 0.165, Math.cos( a ) * 0.165 ]; } ), [ - 0.02, - 0.26 ], [ 0.12, - 0.28 ], [ 0.17, - 0.22 ] ];
			kit.prism( 'x', [ [ Z - 0.13, 2.3 ], [ Z + 0.24, 2.3 ], [ Z + 0.17, 2.55 ], [ Z + 0.1, 2.68 ], [ Z - 0.08, 2.7 ], [ Z - 0.155, 2.58 ] ], 0.36, 0.44, { bevel: 0.016, cell: 0, lod: 2 } );
			kit.at( [ 0, 2.56, Z ], () => { kit.prism( 'x', ear, 0.33, 0.5, { bevel: 0.02, cell: 0, lod: 2 } ); kit.prism( 'x', ear.map( ( [ a, b ] ) => [ a * 0.86 + 0.012, b * 0.86 - 0.012 ] ), 0.495, 0.512, { bevel: 0.006, cell: 0, lod: 1 } ); for ( const [ a, b ] of ear ) kit.bolt( [ 0.5, b * 0.93, a * 0.93 ], OUT, 0.0075, { washer: false } ); } );
			kit.box( [ 0.37, 2.3, Z + 0.1 ], [ 0.5, 2.44, Z + 0.32 ], { bevel: 0.012, cell: 0, lod: 1 } ); kit.tube( [ [ 0.44, 2.44, Z + 0.24 ], [ 0.46, 2.6, Z + 0.3 ], [ 0.36, 2.72, Z + 0.26 ], [ 0.24, 2.7, Z + 0.16 ] ], 0.014, { mat: 'black', round: 0.06, seg: 6, lod: 0 } );

		} );

	} );
	inside( kit, 'tracker_gun', () => {

		const Y = 2.55;
		// drum with a bolted rim, its cover a little darker than the paint, then the box of the receiver behind it, ribbed
		kit.at( [ 0, Y, 0 ], () => {

			kit.lathe( [ [ - 2.22, 0.24 ], [ - 2.26, 0.27 ], [ - 2.315, 0.375 ], [ - 2.33, 0.392 ], [ - 2.345, 0.405 ], [ - 2.37, 0.405 ], [ - 2.375, 0.393 ], [ - 2.46, 0.393 ], [ - 2.465, 0.408 ], [ - 2.515, 0.408 ], [ - 2.524, 0.4 ], [ - 2.524, 0.375 ], [ - 2.514, 0.37 ] ], { crease: 26, lod: 3, seg: 36 } ); kit.lathe( [ [ - 2.514, 0.372 ], [ - 2.518, 0 ] ], { face: - 1, lod: 3, cell: 0.2 } );
			for ( let i = 0; i < 20; i ++ ) { const a = i / 20 * TAU; kit.bolt( [ Math.sin( a ) * 0.388, Math.cos( a ) * 0.388, - 2.524 ], FORE, 0.0085, { washer: false } ); }
			kit.box( [ - 0.3, - 0.2, - 2.28 ], [ 0.3, 0.2, - 1.99 ], { bevel: 0.02, cell: 0, lod: 2 } ); for ( let i = 0; i < 7; i ++ ) kit.box( [ - 0.24 + i * 0.08 - 0.008, 0.19, - 2.24 ], [ - 0.24 + i * 0.08 + 0.008, 0.235, - 2.02 ], { bevel: 0.002, cell: 0, lod: 0 } );
			kit.box( [ - 0.14, 0.18, - 2.24 ], [ 0.02, 0.31, - 2.06 ], { bevel: 0.01, cell: 0, lod: 1 } ); kit.lathe( [ [ - 2.02, 0 ], [ - 2.02, 0.16 ], [ - 1.93, 0.15 ], [ - 1.92, 0 ] ].reverse(), { lod: 1, crease: 30 } ); for ( const s of [ - 1, 1 ] ) kit.box( [ s * 0.22 - 0.03, 0.2, - 2.3 ], [ s * 0.22 + 0.03, 0.37, - 2.24 ], { bevel: 0.006, cell: 0, lod: 1 } );

		} );

	} );
	kit.piece( 'track_radar', { frames: [ 'tracker', 'tracker_gun' ] } );
	inside( kit, 'turret', () => kit.stump( 'track_radar', () => kit.at( [ 0, 2.235, Z ], () => { kit.lathe( [ [ 0, 0.37 ], [ 0.02, 0.365 ], [ 0.024, 0.3 ], [ 0.004, 0.29 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.004, 0.3 ], [ 0.004, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 2 } ); kit.boltRing( [ 0, 0.022, 0 ], UP, 0.332, 14, 0.012, { mat: 'steel' } ); wires( kit, [ 0, 0.01, 0.05 ], [ 0.1, 1, - 0.4 ], { n: 6, long: 0.26, seed: 31 } ); ragged( kit, [ - 0.25, 0.02, - 0.2 ], [ 0.25, 0.02, - 0.2 ], UP, [ 0, 0, - 0.4 ], { deep: 0.12, n: 7, seed: 9, mat: 'dark' } ); } ) ) );

}

// ---------------------------------------------------------------- guns and missiles

function guns( kit ) {

	const F = 'turret_gun';
	kit.on( F, () => kit.armour( p => /^cradle/.test( p.id ), { bevel: 0.03, cell: 0.24, lod: 3 } ) );
	inside( kit, F, () => kit.both( () => cradle( kit ) ) );
	for ( const s of [ 1, - 1 ] ) {

		const k = lr( s ), id = 'guns_' + k, bone = 'barrels_' + k;
		// both barrels sit in one receiver, clamped together: they jump as one, with the shot of the outer barrel
		kit.bone( bone, { frame: F, kind: 'recoil', weapon: '2a38m', muzzle: s > 0 ? 0 : 1, stroke: 0.045, rise: 0.012, home: 0.05 } ); kit.on( bone, () => kit.at( FROM[ F ], () => kit.mirrored( s, () => kit.with( { mat: 'gun', heat: { barrel: p => 1.02 + ( p[ 2 ] + 0.6 ) * 0.2 } }, () => { for ( const out of [ true, false ] ) kit.at( [ out ? 0.885 : 0.775, 2.64, 0 ], () => tube( kit, out ) ); } ) ) ) );
		kit.piece( id, { bones: [ bone ] } );
		inside( kit, F, () => { kit.hot( 'barrel', [ s * AXLE, 2.64, - 0.7 ], 0.3, 0.4, 0.5 ); kit.mirrored( s, () => kit.stump( id, () => { for ( const x of [ 0.885, 0.775 ] ) kit.at( [ x, 2.64, 0 ], () => { kit.lathe( [ [ - 1.0, 0.055 ], [ - 1.14, 0.052 ], [ - 1.17, 0.036 ], [ - 1.08, 0.022 ] ], { mat: 'steel', soot: 0.6, lod: 1 } ); } ); kit.at( [ AXLE, 2.64, 0 ], () => { kit.lathe( [ [ - 1.052, 0.095 ], [ - 1.052, 0 ] ], { face: - 1, mat: 'inside', lod: 2 } ); ragged( kit, [ - 0.08, 0.06, - 1.05 ], [ 0.08, 0.06, - 1.05 ], FORE, [ 0, 0.5, 0 ], { deep: 0.1, n: 5, seed: 17 + s } ); } ); } ) ); } );

	}

}

/** Green housing of a gun behind the barrels: chamfered nose, ribs, lid of the feed, the scoop behind that throws the empty cases out. Right one. */
function cradle( kit ) {

	const q = ( z, x0, x1, y0, y1, c ) => [ [ x0, y0 ], [ x1 - c, y0 ], [ x1, y0 + c ], [ x1, y1 - c ], [ x1 - c, y1 ], [ x0, y1 ] ].map( ( [ x, y ] ) => [ x, y, z ] ).reverse();
	// collar: the box narrows to the round of the sleeve
	kit.loft( q( - 0.21, 0.718, 0.942, 2.545, 2.735, 0.07 ), q( - 0.09, 0.722, 0.938, 2.485, 2.795, 0.03 ), { bevel: 0.01, lod: 2, cell: 0 } );
	// sleeve of black steel round the roots of both barrels, one metre long: an oval of 23 by 19 cm, a hoop at each end
	const oval = ( z, k ) => Array.from( { length: 20 }, ( _, i ) => { const a = i / 20 * TAU, c = Math.cos( a ), s = Math.sin( a ), e = v => Math.sign( v ) * Math.abs( v ) ** 0.86; return [ AXLE + e( c ) * 0.12 * k, 2.64 + e( s ) * 0.1 * k, z ]; } ).reverse();
	kit.with( { mat: 'gun', heat: { barrel: p => 0.9 + ( p[ 2 ] + 0.6 ) * 0.2 } }, () => { const o = { bevel: 0, cell: 0, smooth: 40, lod: 3 }; kit.loft( oval( - 1.05, 1 ), oval( - 0.18, 1 ), o ); for ( const [ z, k, l ] of [ [ - 1.05, 1.035, 0.05 ], [ - 0.66, 1.025, 0.02 ], [ - 0.3, 1.03, 0.02 ], [ - 0.24, 1.05, 0.05 ] ] ) kit.loft( oval( z, k ), oval( z + l, k ), { ...o, lod: 1 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.box( [ AXLE + x - 0.02, 2.6, - 0.9 ], [ AXLE + x + 0.02, 2.62, - 0.86 ], { bevel: 0.004, cell: 0, lod: 0 } ); } );
	// beam under the sleeve with the roller of the travel lock
	kit.box( [ 0.795, 2.488, - 0.74 ], [ 0.865, 2.535, - 0.1 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.at( [ 0, 2.5, - 0.74 ], () => kit.lathe( [ [ 0.775, 0 ], [ 0.775, 0.04 ], [ 0.79, 0.045 ], [ 0.87, 0.045 ], [ 0.885, 0.04 ], [ 0.885, 0 ] ], { axis: 'x', lod: 1, crease: 30, seg: 12 } ) );
	// outer face: two pressed ribs, lid with latches, seams
	kit.stand( [ 0.94, 2.64, 0.1 ], OUT, () => { kit.box( [ - 0.34, 0, - 0.105 ], [ 0.36, 0.014, 0.105 ], { bevel: 0.006, cell: 0, lod: 1 } ); for ( const x of [ - 0.25, 0, 0.25 ] ) { kit.at( [ x, 0.014, 0.08 ], () => latch( kit ) ); kit.box( [ x - 0.012, 0.012, - 0.09 ], [ x + 0.012, 0.022, 0.03 ], { bevel: 0.003, cell: 0, lod: 0 } ); } }, UP );
	kit.stand( [ AXLE, 2.8, 0.1 ], UP, () => { kit.box( [ - 0.075, 0, - 0.36 ], [ 0.075, 0.016, 0.36 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.hinge( [ - 0.075, 0.016, - 0.3 ], [ - 0.075, 0.016, 0.3 ], 0.009, 5 ); for ( const z of [ - 0.22, 0.22 ] ) kit.handle( [ - 0.03, 0.014, z ], [ 0.045, 0.014, z ], [ 0, 0.03, 0 ], 0.007 ); } );
	kit.box( [ 0.71, 2.8, - 0.4 ], [ 0.74, 2.835, 0.7 ], { bevel: 0.006, cell: 0, lod: 1 } );
	// tail of the box; behind it stands a leaf of sheet, hollow side to the front, that turns the empty cases aside
	kit.loft( q( 0.94, 0.735, 0.925, 2.49, 2.79, 0.03 ), q( 1.08, 0.76, 0.9, 2.56, 2.72, 0.02 ), { bevel: 0.01, lod: 2, cell: 0 } );
	const leaf = d => ( u, v ) => { const a = ( v * 2 - 1 ) * 1.15, w = 0.125 - 0.02 * u; return [ AXLE + Math.sin( a ) * w, 2.74 + u * 0.33, 0.95 + u * 0.1 + Math.cos( a ) * w * 0.8 + d ]; }; kit.skin( ( u, v ) => leaf( 0.006 )( u, 1 - v ), [ 4, 9 ], 0.4, { lod: 2 } ); kit.skin( leaf( 0 ), [ 4, 9 ], 0.4, { lod: 2, mat: 'inside' } ); kit.tube( Array.from( { length: 9 }, ( _, i ) => leaf( 0.003 )( 1, i / 8 ) ), 0.007, { seg: 5, lod: 0 } ); for ( const v of [ 0, 1 ] ) kit.tube( [ 0, 0.5, 1 ].map( u => leaf( 0.003 )( u, v ) ), 0.005, { seg: 4, lod: 0 } );

}

/** One of the two barrels: the outer one carries the open cage of three bars that breaks the flash, the inner one the clamp, the bracket and the pipes on top. */
function tube( kit, out ) {

	const tip = out ? - 2.6 : - 2.32;
	// water jacket of 11 cm up to the clamp, the bare barrel before it
	kit.barrel( [ [ - 1.02, 0.055 ], [ - 2.13, 0.055 ], [ - 2.15, 0.05 ], [ - 2.18, 0.036 ], [ - 2.3, 0.032 ], ...( out ? [ [ - 2.33, 0.031 ] ] : [ [ tip, 0.031 ] ] ) ], 0.015, { seg: 12 } );
	if ( out ) {

		// cage: collar, three bars, ring at the end
		kit.lathe( [ [ - 2.2, 0.033 ], [ - 2.205, 0.047 ], [ - 2.33, 0.05 ], [ - 2.34, 0.03 ] ], { lod: 1, crease: 30, seg: 12 } ); for ( let i = 0; i < 3; i ++ ) { const a = ( i + 0.5 ) / 3 * TAU + Math.PI / 6, c = Math.cos( a ), s = Math.sin( a ); kit.tube( [ [ c * 0.036, s * 0.036, - 2.33 ], [ c * 0.045, s * 0.045, - 2.42 ], [ c * 0.04, s * 0.04, - 2.63 ] ], 0.0105, { seg: 6, lod: 1 } ); } kit.lathe( [ [ - 2.615, 0.032 ], [ - 2.615, 0.05 ], [ - 2.625, 0.053 ], [ - 2.65, 0.053 ], [ - 2.66, 0.048 ], [ - 2.66, 0.032 ], [ - 2.615, 0.032 ] ], { lod: 1, crease: 30, seg: 14 } ); kit.lathe( [ [ - 2.3, 0.045 ], [ - 2.66, 0.045 ], [ - 2.66, 0 ] ], { from: 2, lod: 2 } ); kit.box( [ - 0.036, - 0.036, - 2.66 ], [ 0.036, 0.036, - 2.28 ], { from: 3, lod: 3, bevel: 0, cell: 0 } );

	} else {

		// clamp near the muzzles, bracket with two pipes at mid length; both hold the outer barrel as well
		kit.box( [ - 0.058, - 0.056, - 2.19 ], [ 0.168, 0.058, - 2.1 ], { bevel: 0.012, cell: 0, lod: 1 } ); kit.box( [ - 0.03, 0.05, - 2.18 ], [ 0.03, 0.1, - 2.12 ], { bevel: 0.008, cell: 0, lod: 1 } ); for ( const x of [ - 0.01, 0.12 ] ) kit.bolt( [ x + 0.03, 0.058, - 2.145 ], UP, 0.012 );
		kit.box( [ - 0.06, - 0.058, - 1.54 ], [ 0.17, 0.062, - 1.48 ], { bevel: 0.012, cell: 0, lod: 2 } ); for ( const x of [ 0.0, 0.11 ] ) { kit.box( [ x - 0.024, 0.055, - 1.545 ], [ x + 0.024, 0.13, - 1.475 ], { bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ x, 0.1, - 1.04 ], [ x, 0.1, - 1.62 ], 0.0165, { seg: 8, lod: 1 } ); kit.rod( [ x, 0.1, - 1.62 ], [ x, 0.082, - 2.18 ], 0.01, { seg: 6, lod: 1 } ); }

	}

}

/** Four containers a side on a cradle, a flat rail box on top. The upper pair is always there; a container stays when its missile has gone, open at the front. */
function launchers( kit ) {

	for ( const s of [ 1, - 1 ] ) {

		const id = 'tubes_' + lr( s );
		inside( kit, 'launcher_gun', () => kit.mirrored( s, () => {

			kit.piece( id, () => {

				const tube = ( x, y, nth ) => kit.at( [ x, y, 0 ], () => {

					kit.stamp( 'container', () => { kit.lathe( [ [ 0.8, 0 ], [ 0.8, 0.078 ], [ 0.775, 0.086 ], [ 0.72, 0.086 ], [ 0.715, 0.08 ], [ - 1.7, 0.08 ], [ - 1.705, 0.087 ], [ - 1.81, 0.087 ], [ - 1.82, 0.082 ], [ - 1.82, 0.074 ], [ - 1.62, 0.072 ] ], { crease: 30, lod: 3, seg: 20, cell: 0.4 } ); kit.lathe( [ [ - 1.64, 0.074 ], [ - 1.64, 0 ] ], { mat: 'inside', face: - 1, lod: 2 } ); for ( const z of [ - 1.1, - 0.4, 0.3 ] ) kit.lathe( [ [ z + 0.02, 0.079 ], [ z + 0.018, 0.0865 ], [ z - 0.018, 0.0865 ], [ z - 0.02, 0.079 ] ], { lod: 0, crease: 30, seg: 16, mat: 'dark' } ); kit.at( [ 0, 0, 0.8 ], () => { kit.lathe( [ [ 0.002, 0.07 ], [ 0.012, 0.066 ], [ 0.012, 0.05 ], [ 0.004, 0.046 ], [ 0.004, 0 ] ], { mat: 'dark', face: 1, lod: 1 } ); for ( let i = 0; i < 6; i ++ ) { const a = i / 6 * TAU; kit.bolt( [ Math.cos( a ) * 0.058, Math.sin( a ) * 0.058, 0.012 ], AFT, 0.006, { washer: false } ); } } ); } );
					kit.store( '9m311', nth, () => { kit.lathe( [ [ - 1.8, 0.0745 ], [ - 1.806, 0.07 ], [ - 1.806, 0.05 ], [ - 1.8, 0.046 ], [ - 1.8, 0 ] ], { face: - 1, lod: 2, mat: 'paint' } ); } );

				} ), a = s > 0 ? 0 : 1;
				kit.fit( 'missiles', [ 'eight', 'four' ], () => { tube( 1.32, 2.495, a ); tube( 1.11, 2.495, 2 + a ); } ); kit.fit( 'missiles', 'eight', () => { tube( 1.32, 2.305, 4 + a ); tube( 1.11, 2.305, 6 + a ); } );
				// cradle: spine between the containers, clamps, rail box with its studs, plugs at the rear
				kit.box( [ 1.2, 2.2, - 0.7 ], [ 1.23, 2.6, 0.72 ], { bevel: 0.004, cell: 0, lod: 1, mat: 'low' } ); kit.box( [ 1.02, 2.385, - 0.72 ], [ 1.41, 2.415, 0.66 ], { bevel: 0.004, cell: 0, lod: 2, mat: 'low' } ); for ( const z of [ - 0.66, 0.58 ] ) { kit.box( [ 1.01, 2.4, z - 0.03 ], [ 1.42, 2.6, z + 0.03 ], { bevel: 0.006, cell: 0, lod: 1, mat: 'low' } ); }
				kit.box( [ 1.02, 2.59, - 0.68 ], [ 1.4, 2.64, 0.7 ], { bevel: 0.008, cell: 0, lod: 2 } ); kit.box( [ 1.05, 2.635, - 0.76 ], [ 1.11, 2.72, 0.76 ], { bevel: 0.006, cell: 0, lod: 2 } ); kit.box( [ 1.31, 2.635, - 0.76 ], [ 1.37, 2.72, 0.76 ], { bevel: 0.006, cell: 0, lod: 2 } ); for ( let i = 0; i < 8; i ++ ) kit.box( [ 1.1, 2.65, - 0.7 + i * 0.2 ], [ 1.32, 2.69, - 0.66 + i * 0.2 ], { bevel: 0.004, cell: 0, lod: 0 } );
				kit.box( [ 0.94, 2.32, 0.42 ], [ 1.03, 2.5, 0.68 ], { bevel: 0.012, cell: 0, lod: 1, mat: 'dark' } ); for ( const [ x, y ] of [ [ 1.32, 2.495 ], [ 1.11, 2.495 ] ] ) kit.tube( [ [ x, y + 0.05, 0.81 ], [ x, y + 0.09, 0.86 ], [ x, y + 0.13, 0.78 ], [ x, y + 0.13, 0.7 ] ], 0.012, { mat: 'black', round: 0.03, seg: 5, lod: 0 } );

			} );

		} ) );
		inside( kit, 'turret', () => kit.mirrored( s, () => kit.stump( id, () => { kit.at( [ 0.99, 2.4, 0.55 ], () => { kit.lathe( [ [ 0, 0.09 ], [ 0.012, 0.085 ], [ 0.012, 0 ] ], { axis: 'x', mat: 'dark', face: 1, lod: 2 } ); wires( kit, [ 0.01, 0.02, 0 ], [ 1, 0.2, 0.2 ], { n: 5, long: 0.24, seed: 40 + s } ); } ); } ) ) );

	}

}
`;export{e as default};