var e=`// Flakpanzer Gepard 1A2. Hull, turret and gun housings are the armour plates of the definition; what is bolted to them follows docs/reference/gepard.md: photographs of eleven vehicles
// ( Commons, "Flakpanzer Gepard" ), two of them with the camera worked out from the road wheels, so that places could be read off to a few centimetres.
import { applyScheme, teethOf } from './plates.js';
import { TEX, add, mul, mad, cross, len, unit, sub, wobble } from './kit.js';
import { ragged, wires, feet } from './scraps.js';

const UP = [ 0, 1, 0 ], OUT = [ 1, 0, 0 ], FORE = [ 0, 0, - 1 ], AFT = [ 0, 0, 1 ];
const GLACIS = unit( [ 0, 0.788, - 0.455 ] ), CREST = unit( [ 0, 0.774, - 0.095 ] ), REAR = unit( [ 0, - 0.055, 0.785 ] ), LOW = unit( [ 0, - 0.47, 0.51 ] ), FLANK = unit( [ 0.5, 0.548, 0 ] );
/** Glacis, the flatter plate above it, the two plates of the stern and the leaning sides, each as a function of the other coordinate. */
const glacisY = z => 1.06 + ( z + 3.45 ) * 0.57741, crestY = z => 1.515 + ( z + 2.662 ) * 0.12274, rearZ = y => 3.52 + ( y - 0.95 ) * 0.07006, lowZ = y => 3.05 + ( y - 0.44 ) * 0.92157, flankX = y => 1.625 - ( y - 1.24 ) * 1.0962;
/** Front plate of the turret and the plate beside it, in the frame of the turret. */
const frontZ = y => - 1.47 + ( y - 0.07 ) * 0.22353;
const lr = s => s > 0 ? 'r' : 'l';

/**
 * Plates the model leaves on purpose. dish: a curved spoon of sheet in a square box. mast: a round drum. fcr: a domed dish. smoke: four cups on a shelf. peri: heads with chamfered corners.
 * Checked by test/vehicle-view.test.js.
 */
export const OFF_PLATES = /^(dish|mast|fcr|smoke|peri)_/;

export function build( def, kit ) {

	applyScheme( def, kit );
	// the same paint as the Leopard 2 in this game: green with large soft fields of brown and black
	kit.surface( 'paint', { color: [ 72, 86, 63 ], camo: { size: 1.5, a: [ 42, 42, 39 ], shareA: 0.27, b: [ 84, 66, 55 ], shareB: 0.25, hard: 1, stretch: [ 0.5, 1, 1 ], seed: 2.3 }, dirt: 0.55 } );
	kit.surface( 'walk', { from: 'paint', tex: TEX.GRIT, tile: 0.3, bump: 0.8, dirt: 0.75, chip: 0.6 } );
	kit.surface( 'crown', { from: 'walk', dirt: 0.4, chip: 0.4 } );
	kit.surface( 'skirt', { from: 'paint', dirt: 0.95 } );
	kit.surface( 'wheel', { from: 'paint', camo: null, dirt: 0.42, chip: 1.1 } );
	kit.surface( 'under', { from: 'paint', dirt: 0.35, chip: 0.3 } );
	kit.surface( 'mesh', { from: 'paint', color: [ 52, 55, 45 ], camo: null, dirt: 0.9 } );
	kit.surface( 'gun', { from: 'dark', color: [ 36, 37, 37 ], dirt: 0.12 } );          // barrels, search radar, smoke cups: black that is wiped or shaken clean
	kit.surface( 'rust', { from: 'track', color: [ 112, 72, 46 ], dirt: 0.6 } );
	kit.surface( 'amber', { from: 'red', color: [ 168, 84, 22 ] } );
	hull( kit ); bow( kit ); deck( kit ); flanks( kit ); stern( kit ); gear( def, kit ); turret( kit ); sides( kit ); roof( kit ); rear( kit ); searchRadar( kit ); trackRadar( kit ); guns( kit ); stowage( kit );
	// ten cylinders under the rear deck; their exhaust leaves with the cooling air through the louvres on both sides, that of the power unit through the channel on the left
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0, 1.75, 2.3 ], 0.95, 0.8, 0.45 ); kit.hot( 'engine', [ - 0.52, 1.5, - 2.1 ], 0.35, 0.35, 0.3 ); for ( const s of [ - 1, 1 ] ) kit.hot( 'exhaust', [ s * 1.4, 1.46, 2.5 ], 0.3, 0.45, 0.32 ); kit.hot( 'exhaust', [ - 1.48, 1.41, 1.75 ], 0.12, 0.4, 0.4 ); } );

}

// ---------------------------------------------------------------- small things used in several places

/** Long weld seams, each a list of points: a bead of uneven width. */
function welds( kit, r, lines, o = {} ) {

	for ( const l of lines ) { const q = [ l[ 0 ] ]; for ( let i = 1; i < l.length; i ++ ) { const d = sub( l[ i ], l[ i - 1 ] ), n = Math.max( 1, Math.round( len( d ) / 0.3 ) ); for ( let k = 1; k <= n; k ++ ) q.push( mad( l[ i - 1 ], d, k / n ) ); } kit.tube( q, t => r * ( 0.9 + 0.22 * wobble( t * 31, l[ 0 ][ 0 ] * 9, l[ 0 ][ 2 ] ) ), { seg: 4, lod: 0, cap: false, ...o } ); }

}

/** Perforated sheet, w ( x ) by l ( z ), standing: staggered dark holes, from the second level on a dark field instead of them. */
function holes( kit, w, l, { pitch = 0.024, r = 0.0072, lift = 0.0015, field = true } = {} ) {

	const nz = Math.floor( l / ( pitch * 0.87 ) ), nx = Math.floor( w / pitch );
	kit.levels( 1, { mat: 'inside', lod: 0 }, () => { const put = ( x, z ) => kit.sink.v( [ x, lift, z ], UP, 0.2, 0 ); for ( let i = 0; i < nz; i ++ ) for ( let j = 0; j < nx - i % 2; j ++ ) { const x = ( j + 0.5 + i % 2 / 2 - nx / 2 ) * pitch, z = ( i + 0.5 - nz / 2 ) * pitch * 0.87, a = put( x, z - r ), b = put( x - r, z ), c = put( x, z + r ), d = put( x + r, z ); kit.sink.t( a, b, c ); kit.sink.t( a, c, d ); } } );
	if ( field ) kit.patch( [ [ - w / 2, lift, l / 2 ], [ w / 2, lift, l / 2 ], [ w / 2, lift, - l / 2 ], [ - w / 2, lift, - l / 2 ] ], UP, { mat: 'mesh', from: 1, lod: 2 } );

}

/** Tension latch, standing: foot, hook and lever. Its lever points along -z. */
const latch = kit => kit.stamp( 'latch', () => { kit.box( [ - 0.02, 0, - 0.012 ], [ 0.02, 0.012, 0.05 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.012, 0.008, - 0.055 ], [ 0.012, 0.022, 0.03 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.022, 0, - 0.07 ], [ 0.022, 0.016, - 0.045 ], { bevel: 0.003, cell: 0, lod: 0 } ); } );

/** Catch of a locker, standing: a loop of black bar round a lever, a hand long. -z is up. */
const catchOf = kit => kit.stamp( 'catch', () => kit.with( { mat: 'gun' }, () => { kit.tube( [ [ - 0.026, 0.004, - 0.055 ], [ - 0.026, 0.012, 0.05 ], [ 0.026, 0.012, 0.05 ], [ 0.026, 0.004, - 0.055 ] ], 0.0065, { round: 0.02, seg: 5, lod: 1 } ); kit.box( [ - 0.014, 0, - 0.06 ], [ 0.014, 0.02, 0.025 ], { bevel: 0.004, cell: 0, lod: 1 } ); kit.box( [ - 0.034, 0, - 0.075 ], [ 0.034, 0.024, - 0.052 ], { bevel: 0.004, cell: 0, lod: 1 } ); } ) );

/** Iron cross as painted today: black arms that flare, white lines along their sides only. r = half its size. Standing. */
function balkenkreuz( kit, r ) {

	for ( let k = 0; k < 4; k ++ ) kit.at( [ 0, 0, 0 ], { yaw: k * Math.PI / 2 }, () => {

		kit.mark( [ [ - 0.17, 0 ], [ - 0.17, - 0.17 ], [ - 0.2, - 0.5 ], [ - 0.27, - 0.8 ], [ - 0.36, - 1 ], [ 0.36, - 1 ], [ 0.27, - 0.8 ], [ 0.2, - 0.5 ], [ 0.17, - 0.17 ], [ 0.17, 0 ] ].map( ( [ x, z ] ) => [ x * r, z * r ] ), { lod: 2, lift: 0.003 + k * 0.0004 } );
		for ( const s of [ - 1, 1 ] ) kit.stroke( [ [ 0.24, - 0.24 ], [ 0.265, - 0.5 ], [ 0.335, - 0.8 ], [ 0.43, - 1 ] ].map( ( [ x, z ] ) => [ s * x * r, z * r ] ), 0.125 * r, { mat: 'white', lift: 0.006, lod: 2 } );

	} );

}

const NUMBERS = [ '246804', '238157' ];
/** Number plate: flag, Y, hyphen, six digits, black on white. The same vehicle has the same number in front and behind. */
function plateNumber( kit, at, normal, w, h ) {

	kit.stand( at, normal, () => {

		kit.box( [ - w / 2, 0, - h / 2 ], [ w / 2, 0.006, h / 2 ], { mat: 'white', bevel: 0.002, cell: 0, lod: 1 } );
		for ( const [ i, m ] of [ 'black', 'red', 'amber' ].entries() ) kit.at( [ 0.042 - w / 2, 0.006, ( i - 1 ) * h * 0.18 ], () => kit.mark( [ [ - 0.024, - h * 0.09 ], [ 0.024, - h * 0.09 ], [ 0.024, h * 0.09 ], [ - 0.024, h * 0.09 ] ], { mat: m, lift: 0.0015, lod: 1 } ) );
		kit.variant( NUMBERS.length, i => kit.at( [ 0.035, 0.004, 0 ], () => kit.digits( 'Y-' + NUMBERS[ i ], h * 0.62, { lod: 1, steps: 1 } ) ), null, 'plate' );      // the camera behind the player's own vehicle sees level 1: an empty white strip without them

	}, UP );

}

// ---------------------------------------------------------------- hull

function hull( kit ) {

	kit.on( 'hull', () => {

		// the louvres blacken what lies behind and above them
		const sooty = p => p[ 2 ] < 1.7 || Math.abs( p[ 0 ] ) < 0.9 ? 0 : 0.42 * Math.exp( - ( ( ( p[ 2 ] - 2.7 ) / 0.8 ) ** 2 ) );
		kit.with( { soot: sooty }, () => kit.armour( p => ! /^(channel|mudguard|fender|flap)/.test( p.id ), { bevel: 0.014, cell: 0.3, lod: 3, matOf: p => /^(roof|deck|glacis_top)/.test( p.id ) ? 'walk' : /^(belly|sponson_floor)/.test( p.id ) ? 'under' : 'paint' } ) );
		kit.cavity( [ - 0.95, 0.52, - 1.65 ], [ 0.95, 1.58, 0.4 ], { open: [ 'top' ] } );
		welds( kit, 0.009, [ [ [ - 1.3, 1.519, - 2.664 ], [ 1.3, 1.519, - 2.664 ] ], [ [ - 1.02, 1.062, - 3.452 ], [ 1.02, 1.062, - 3.452 ] ], [ [ - 1.2, 1.614, 0.99 ], [ 1.2, 1.614, 0.99 ] ] ] );

		// driver: front right, his lid lifts and swings to the right
		const hx = 0.58, hz = - 2.24, hy = crestY( hz ); kit.bone( 'hatch_driver', { kind: 'hatch', axis: CREST, open: - 1.7, at: [ hx + 0.36, hy, hz + 0.08 ] } );
		kit.stand( [ hx, hy, hz ], CREST, () => { kit.lathe( [ [ 0.006, 0.28 ], [ 0.006, 0 ] ], { axis: 'y', mat: 'inside', lod: 1, face: 1 } ); kit.hatch( 0.29, { h: 0.034, dome: 0.012, hinges: 0, bone: 'hatch_driver', mat: 'walk' } ); kit.box( [ 0.3, 0, 0.02 ], [ 0.42, 0.045, 0.14 ], { bevel: 0.01, mat: 'walk' } ); } );
		kit.on( 'hatch_driver', () => kit.stand( [ hx, hy, hz ], CREST, () => kit.handle( [ - 0.12, 0.044, 0.12 ], [ 0.02, 0.044, 0.16 ], [ 0, 0.026, 0 ], 0.008 ) ) );
		kit.piece( 'hatch_driver', { bones: [ 'hatch_driver' ] } );
		// three wide vision blocks in front of it, and above them the guard of bent sheet with a perforated lip
		kit.stand( [ hx, crestY( - 2.555 ), - 2.555 ], CREST, () => { for ( const [ x, a, w ] of [ [ 0, 0, 0.22 ], [ - 0.27, 0.32, 0.2 ], [ 0.27, - 0.32, 0.2 ] ] ) kit.at( [ x, 0, Math.abs( x ) * 0.2 ], () => kit.periscope( [ 0, 0, 0 ], a, { w, h: 0.085, d: 0.11, mat: 'paint' } ) ); } );
		kit.at( [ hx, crestY( - 2.44 ), - 2.44 ], () => {

			for ( const x of [ - 0.29, 0.29 ] ) kit.tube( [ [ x, - 0.01, 0.05 ], [ x, 0.07, 0.03 ], [ x, 0.095, - 0.02 ] ], 0.011, { mat: 'dark', round: 0.02, lod: 1 } );
			kit.at( [ 0, 0.1, - 0.03 ], { pitch: 0.1 }, () => {

				kit.polys( [ { v: [ [ - 0.3, 0, - 0.09 ], [ - 0.27, 0.022, 0.07 ], [ 0.27, 0.022, 0.07 ], [ 0.3, 0, - 0.09 ] ] }, { v: [ [ 0.3, - 0.007, - 0.09 ], [ 0.27, 0.015, 0.07 ], [ - 0.27, 0.015, 0.07 ], [ - 0.3, - 0.007, - 0.09 ] ] }, { v: [ [ - 0.3, - 0.007, - 0.09 ], [ - 0.3, 0, - 0.09 ], [ 0.3, 0, - 0.09 ], [ 0.3, - 0.007, - 0.09 ] ] }, { v: [ [ 0.27, 0.015, 0.07 ], [ 0.27, 0.022, 0.07 ], [ - 0.27, 0.022, 0.07 ], [ - 0.27, 0.015, 0.07 ] ] } ], { bevel: 0.002, cell: 0, lod: 2 } );
				for ( const s of [ - 1, 1 ] ) kit.plate( s > 0 ? [ [ 0.3, 0, - 0.09 ], [ 0.27, 0.022, 0.07 ], [ 0.37, - 0.05, 0.05 ], [ 0.36, - 0.055, - 0.05 ] ] : [ [ - 0.27, 0.022, 0.07 ], [ - 0.3, 0, - 0.09 ], [ - 0.36, - 0.055, - 0.05 ], [ - 0.37, - 0.05, 0.05 ] ], 0.006, { bevel: 0.002, cell: 0, lod: 2 } );
				kit.stand( [ 0, 0.0075, - 0.045 ], unit( [ 0, 0.16, - 0.022 ] ), () => holes( kit, 0.54, 0.08, { pitch: 0.026, r: 0.008, field: false } ) );

			} );

		} );
		// second lid beside the driver's, over the switch gear, on short feet
		kit.at( [ 0.02, crestY( - 2.42 ), - 2.42 ], { yaw: 0.1 }, () => { kit.plate( [ [ - 0.27, 0.05, 0.13 ], [ 0.23, 0.05, 0.12 ], [ 0.2, 0.05, - 0.13 ], [ - 0.24, 0.05, - 0.1 ] ], 0.014, { bevel: 0.004, lod: 1, mat: 'walk' } ); for ( const [ x, z ] of [ [ - 0.2, - 0.06 ], [ 0.17, - 0.08 ], [ 0, 0.09 ] ] ) kit.rod( [ x, - 0.02, z ], [ x, 0.045, z ], 0.016, { mat: 'dark', seg: 8, lod: 1 } ); } );
		kit.handle( [ - 0.36, crestY( - 2.56 ), - 2.56 ], [ - 0.2, crestY( - 2.6 ), - 2.6 ], [ 0, 0.045, - 0.02 ], 0.011 );

	} );

}

/** Glacis: lamps, tow hooks, rubber pads in their rack, signs, the low humps over the power unit, mudguards with mirrors. */
function bow( kit ) {

	kit.on( 'hull', () => {

		const on = ( x, z, fn, ahead ) => kit.stand( [ x, z < - 2.662 ? glacisY( z ) : crestY( z ), z ], z < - 2.662 ? GLACIS : CREST, fn, ahead );
		kit.both( s => {

			// headlamp on a swivel foot, blackout lamp on top of it, cable into the hull
			on( 0.93, - 3.2, () => { kit.lathe( [ [ - 0.01, 0.055 ], [ 0.02, 0.05 ], [ 0.045, 0.03 ] ], { axis: 'y' } ); kit.box( [ - 0.03, 0.0, - 0.02 ], [ 0.03, 0.09, 0.05 ], { bevel: 0.008, lod: 1 } ); } );
			kit.at( [ 0.93, glacisY( - 3.2 ) + 0.135, - 3.245 ], () => { kit.lamp( 0.088, { depth: 0.13 } ); kit.lathe( [ [ 0.0, 0.088 ], [ - 0.012, 0.099 ], [ - 0.028, 0.099 ], [ - 0.03, 0.09 ] ], { crease: 30 } ); kit.lathe( [ [ - 0.03, 0.09 ], [ 0, 0.087 ] ], { inside: true, lod: 1 } ); kit.box( [ - 0.05, 0.075, - 0.03 ], [ 0.05, 0.112, 0.045 ], { bevel: 0.008 } ); kit.box( [ - 0.034, 0.083, - 0.034 ], [ 0.034, 0.101, - 0.028 ], { mat: 'glass', bevel: 0, lod: 0 } ); } );
			kit.tube( [ [ 0.95, glacisY( - 3.16 ) + 0.13, - 3.12 ], [ 0.97, glacisY( - 3.08 ) + 0.06, - 3.04 ], [ 0.98, glacisY( - 2.98 ), - 2.98 ] ], 0.009, { mat: 'black', round: 0.04, lod: 0 } );
			// tow hook: lug, pin and the forged hook with its spring catch, hanging over the lower edge
			kit.at( [ 0.74, glacisY( - 3.4 ), - 3.4 ], () => {

				for ( const x of [ - 0.04, 0.04 ] ) kit.prism( 'x', [ [ - 0.075, - 0.02 ], [ 0.07, 0.03 ], [ 0.03, 0.12 ], [ - 0.045, 0.1 ] ], x - 0.013, x + 0.013, { bevel: 0.005, lod: 2 } );
				kit.rod( [ - 0.07, 0.07, - 0.012 ], [ 0.07, 0.07, - 0.012 ], 0.017, { mat: 'steel', seg: 10 } );
				kit.tube( [ [ 0, 0.07, - 0.01 ], [ 0, 0.02, - 0.075 ], [ 0, - 0.065, - 0.1 ], [ 0, - 0.11, - 0.05 ], [ 0, - 0.085, - 0.005 ] ], t => 0.027 - 0.011 * t, { round: 0.04, seg: 8, lod: 1 } );

			} );
			// lifting eye on the shoulder of the glacis
			kit.eye( [ 1.12, crestY( - 2.5 ), - 2.5 ], CREST, 0.042, 0.012, OUT, { lod: 0 } );
			mudguard( kit, s );

		} );
		// bracket with three holes beside the right lamp
		on( 0.67, - 3.05, () => { kit.prism( 'z', [ [ - 0.16, 0 ], [ 0.17, 0 ], [ 0.15, 0.105 ], [ - 0.16, 0.105 ] ], - 0.006, 0.006, { bevel: 0.002, cell: 0, lod: 1 } ); for ( const x of [ - 0.07, 0.03, 0.115 ] ) for ( const f of [ - 1, 1 ] ) kit.lathe( [ [ f * 0.007, x > 0.1 ? 0.018 : 0.028 ], [ f * 0.007, 0 ] ], { face: f, mat: 'inside', lod: 0, seg: 12 } ) ; }, [ 0, 0.5, - 0.87 ] );
		// four spare rubber pads in a rusty frame
		on( 0, - 2.93, () => {

			for ( const z of [ - 0.088, 0.088 ] ) for ( const x of [ - 0.118, 0.118 ] ) kit.at( [ x, 0, z ], () => kit.stamp( 'pads', () => { kit.box( [ - 0.105, 0.012, - 0.07 ], [ 0.105, 0.062, 0.07 ], { mat: 'pad', bevel: 0.012, lod: 2 } ); kit.box( [ - 0.112, 0, - 0.076 ], [ 0.112, 0.016, 0.076 ], { mat: 'track', bevel: 0.003, lod: 1 } ); } ) );
			for ( const z of [ - 0.168, 0.0, 0.168 ] ) { kit.rod( [ - 0.27, 0.02, z ], [ 0.27, 0.02, z ], 0.011, { mat: 'track', seg: 6, lod: 1 } ); for ( const x of [ - 0.255, 0, 0.255 ] ) kit.box( [ x - 0.016, 0, z - 0.02 ], [ x + 0.016, 0.045, z + 0.02 ], { mat: 'track', bevel: 0.005, lod: 1 } ); }
			for ( const z of [ - 0.088, 0.088 ] ) kit.bolt( [ 0, 0.05, z ], UP, 0.016 );

		} );
		plateNumber( kit, [ 0.03, glacisY( - 3.3 ), - 3.3 ], GLACIS, 0.56, 0.11 );
		// bridge class, white in a ring, and the sign of the battery on the hump
		on( 0.6, - 2.8, () => { kit.lathe( [ [ 0.0035, 0.108 ], [ 0.0035, 0 ] ], { axis: 'y', mat: 'black', face: 1, lod: 1, seg: 28 } ); ring( kit, 0.108, 0.011 ); kit.at( [ 0, 0.003, 0 ], () => kit.digits( '52', 0.1, { mat: 'white', lod: 0 } ) ); }, UP );
		// two low humps: over the power unit front left, and one beside the turret
		hump( kit, - 0.64, - 2.5, 0.3, 0.27, 0.1, 0.0, () => { kit.stroke( [ [ - 0.09, 0.055 ], [ - 0.09, - 0.055 ], [ 0.09, - 0.055 ], [ 0.09, 0.055 ], [ - 0.09, 0.055 ] ], 0.01, { mat: 'white', lod: 0, lift: 0.006 } ); kit.stroke( Array.from( { length: 9 }, ( _, i ) => [ - 0.08 + i * 0.02, 0.045 - 0.07 * Math.sin( i / 8 * Math.PI ) ] ), 0.009, { mat: 'white', lod: 0, lift: 0.006 } ); } );
		hump( kit, - 0.98, - 2.02, 0.17, 0.27, 0.062, 0.25 );
		kit.boltRow( [ - 0.4, crestY( - 2.05 ), - 2.05 ], [ - 0.4, crestY( - 2.6 ), - 2.6 ], 5, UP, 0.011, { mat: 'walk' } );

	} );

}

/** Ring painted on a standing surface. */
function ring( kit, r, w, mat = 'white' ) { kit.lathe( [ [ 0.005, r + w / 2 ], [ 0.005, r - w / 2 ] ], { axis: 'y', mat, face: 1, lod: 1, seg: 28 } ); }

/** Low hump with rounded edges on the roof plates: half sizes a, b, height h. \`top\` paints on it. */
function hump( kit, x, z, a, b, h, yaw, top = null ) {

	kit.stand( [ x, crestY( z ), z ], z < - 1.888 ? CREST : UP, () => kit.at( [ 0, 0, 0 ], { yaw }, () => {

		const f = ( u, v ) => { const t = v * Math.PI * 2, c = Math.cos( t ), s = Math.sin( t ), q = ( Math.abs( c ) ** 4 + Math.abs( s ) ** 4 ) ** - 0.25, k = Math.sin( u * Math.PI / 2 ), y = Math.cos( u * Math.PI / 2 ); return [ c * q * a * k, h * Math.min( 1, y ** 0.7 * 1.08 ) - 0.004, - s * q * b * k ]; };
		kit.skin( f, [ 7, 28 ], 0.4, { mat: 'paint', wrapV: true, lod: 2 } ); kit.boltRing( [ 0, 0, 0 ], UP, Math.min( a, b ) * 1.12, 8, 0.011 );
		if ( top ) kit.at( [ 0, h, 0 ], top );

	} ) );

}

/** Mudguard: sheet that follows the plates of the definition, a side wall down to the axle of the front wheel, an apron of rubber in front that is bolted on, the mirror. */
function mudguard( kit, s ) {

	const id = 'fender_' + lr( s ), top = [ [ - 2.965, 1.35 ], [ - 3.255, 1.342 ], [ - 3.345, 1.285 ], [ - 3.43, 1.185 ], [ - 3.5, 1.095 ], [ - 3.575, 1.0 ] ];
	kit.piece( id, () => kit.with( { flex: p => ( - 2.98 - p[ 2 ] ) / 0.8 }, () => {

		kit.prism( 'x', [ ...top, [ - 3.565, 0.99 ], [ - 3.49, 1.085 ], [ - 3.42, 1.173 ], [ - 3.335, 1.273 ], [ - 3.25, 1.328 ], [ - 2.965, 1.336 ] ], 1.035, 1.628, { bevel: 0.004, lod: 3, cell: 0.17, mat: 'skirt', smooth: 30 } );
		// the apron in front is bolted on, hangs further forward and flares at its lower edge; painted like the rest
		kit.with( { mat: 'skirt' }, () => { kit.prism( 'x', [ [ - 3.36, 1.282 ], [ - 3.46, 1.17 ], [ - 3.6, 1.055 ], [ - 3.73, 0.98 ], [ - 3.79, 0.93 ], [ - 3.775, 0.92 ], [ - 3.71, 0.965 ], [ - 3.59, 1.04 ], [ - 3.45, 1.152 ], [ - 3.35, 1.268 ] ], 1.03, 1.632, { bevel: 0.004, lod: 3, cell: 0.17, smooth: 40 } ); kit.prism( 'x', [ [ - 2.99, 1.335 ], [ - 3.25, 1.33 ], [ - 3.36, 1.278 ], [ - 3.46, 1.165 ], [ - 3.6, 1.05 ], [ - 3.73, 0.975 ], [ - 3.785, 0.92 ], [ - 3.55, 0.865 ], [ - 3.17, 0.815 ], [ - 3.1, 1.15 ], [ - 2.99, 1.2 ] ], 1.622, 1.636, { bevel: 0.004, lod: 3, cell: 0.17 } ); } );
		for ( const z of [ - 3.04, - 3.14, - 3.24 ] ) kit.bolt( [ 1.636, 1.28, z ], OUT, 0.009 );
		kit.box( [ 1.05, 1.262, - 3.392 ], [ 1.62, 1.276, - 3.352 ], { bevel: 0.003, lod: 1, cell: 0 } ); for ( let i = 0; i < 6; i ++ ) kit.bolt( [ 1.09 + i * 0.1, 1.262, - 3.378 ], [ 0, 0.75, - 0.66 ], 0.0095 );
		// folded grip on the outer edge, foot and post of the mirror
		kit.rod( [ 1.6, 1.375, - 3.3 ], [ 1.6, 1.38, - 3.02 ], 0.021, { mat: 'black', seg: 8, lod: 1 } ); for ( const z of [ - 3.27, - 3.06 ] ) kit.box( [ 1.57, 1.33, z - 0.014 ], [ 1.625, 1.37, z + 0.014 ], { bevel: 0.003, lod: 0 } );
		kit.box( [ 1.22, 1.335, - 3.09 ], [ 1.38, 1.375, - 3.0 ], { mat: 'dark', bevel: 0.006, lod: 1 } ); kit.lathe( [ [ 1.37, 0.03 ], [ 1.43, 0.026 ], [ 1.435, 0.012 ] ], { axis: 'y', mat: 'dark', lod: 0 } );

	} ) );
	kit.piece( id, () => kit.at( [ 1.3, 1.37, - 3.05 ], () => {

		kit.tube( [ [ 0, 0, 0 ], [ 0.005, 0.2, 0.0 ], [ 0.012, 0.3, 0.02 ] ], 0.0085, { mat: 'black', lod: 2, seg: 6 } );
		kit.at( [ 0.02, 0.31, 0.02 ], { yaw: - 0.14 }, () => { kit.with( { mat: 'black' }, () => { const q = Array.from( { length: 16 }, ( _, i ) => { const t = i / 16 * Math.PI * 2, c = Math.cos( t ), v = Math.sin( t ), k = ( Math.abs( c ) ** 3 + Math.abs( v ) ** 3 ) ** ( - 1 / 3 ); return [ c * k * 0.112, v * k * 0.072 ]; } ); kit.loft( q.map( ( [ x, y ] ) => [ x * 0.8, y * 0.75, - 0.045 ] ).reverse(), q.map( ( [ x, y ] ) => [ x, y, 0.022 ] ).reverse(), { bevel: 0.006, smooth: 40, lod: 2 } ); } ); kit.stand( [ 0, 0, 0.0235 ], AFT, () => kit.mark( Array.from( { length: 12 }, ( _, i ) => { const t = i / 12 * Math.PI * 2; return [ Math.cos( t ) * 0.095, Math.sin( t ) * 0.058 ]; } ), { mat: 'glass', lift: 0.001, lod: 0 } ), UP ); } );

	} ) );
	// left behind: the hinge bar with shreds of sheet, one end of the mirror's cable
	kit.stump( id, () => { kit.rod( [ 1.04, 1.336, - 2.965 ], [ 1.62, 1.336, - 2.965 ], 0.009, { mat: 'steel', lod: 1 } ); ragged( kit, [ 1.04, 1.335, - 2.97 ], [ 1.62, 1.335, - 2.97 ], FORE, [ 0, 0.5, 0 ], { deep: 0.07, n: 9, seed: 3 + s, mat: 'skirt' } ); } );

}

/** Engine deck: one lid over the whole rear with a rubber lip, intake grilles in front, grips, filler caps, cleats along the edge. */
function deck( kit ) {

	const Y = z => 1.75 - ( z - 1.15 ) * 0.00619;
	kit.on( 'hull', () => {

		// the lid: eight corners, a joint all round it, bolts along the rim
		const o = [ [ - 0.62, 1.24 ], [ - 0.98, 1.62 ], [ - 0.98, 3.12 ], [ - 0.72, 3.4 ], [ 0.72, 3.4 ], [ 0.98, 3.12 ], [ 0.98, 1.62 ], [ 0.62, 1.24 ] ];
		kit.polys( [ { v: o.map( ( [ x, z ] ) => [ x, Y( z ) + 0.012, z ] ) } ], { mat: 'walk', bevel: 0, cell: 0.4, lod: 1 } ); kit.tube( o.map( ( [ x, z ] ) => [ x, Y( z ) + 0.004, z ] ), 0.0125, { closed: true, seg: 5, mat: 'rubber', lod: 1 } );
		o.forEach( ( a, i ) => { const b = o[ ( i + 1 ) % 8 ], c = p => [ p[ 0 ] * 0.955, Y( p[ 1 ] ) + 0.012, 2.32 + ( p[ 1 ] - 2.32 ) * 0.957 ], n = Math.max( 2, Math.round( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 0.24 ) ), [ p, q ] = [ c( a ), c( b ) ]; for ( let k = 0; k < n; k ++ ) kit.bolt( mad( p, sub( q, p ), k / n ), UP, 0.012, { mat: 'walk', washer: false } ); } );
		kit.both( () => {

			// air for the engine: two grilles close behind the turret
			kit.at( [ 0.5, Y( 1.62 ) + 0.012, 1.63 ], () => { kit.grille( 0.6, 0.46, 13, { h: 0.024, tilt: 0.6, rim: 0.03, posts: 1, mat: 'walk' } ); kit.patch( [ [ - 0.3, 0.018, 0.23 ], [ 0.3, 0.018, 0.23 ], [ 0.3, 0.018, - 0.23 ], [ - 0.3, 0.018, - 0.23 ] ], UP, { mat: 'mesh' } ); } );
			for ( const [ x, z ] of [ [ 0.42, 2.15 ], [ 0.42, 3.05 ] ] ) kit.handle( [ x - 0.08, Y( z ) + 0.012, z ], [ x + 0.08, Y( z ) + 0.012, z ], [ 0, 0.04, 0 ], 0.009 );
			for ( const z of [ 1.98, 2.78 ] ) { kit.box( [ 0.86, Y( z ), z - 0.05 ], [ 1.02, Y( z ) + 0.04, z + 0.05 ], { bevel: 0.008, mat: 'walk', lod: 1 } ); kit.bolt( [ 0.94, Y( z ) + 0.04, z ], UP, 0.014 ); }
			// snow cleats, folded flat, in a row along the rear edge
			for ( const x of [ 0.14, 0.42, 0.7, 0.96 ] ) kit.at( [ x, Y( 3.49 ), 3.49 ], () => kit.stamp( 'clip', () => { kit.box( [ - 0.045, 0, - 0.03 ], [ 0.045, 0.014, 0.03 ], { bevel: 0.003, cell: 0, mat: 'dark', lod: 0 } ); kit.tube( [ [ - 0.03, 0.012, 0.01 ], [ - 0.025, 0.036, 0 ], [ 0.025, 0.036, 0 ], [ 0.03, 0.012, 0.01 ] ], 0.006, { mat: 'steel', seg: 5, lod: 0 } ); } ) );
			// perforated ramp from the roof to the deck, behind the guns
			kit.stand( [ 0.93, 1.69, 0.9 ], unit( [ 0, 0.54, - 0.14 ] ), () => { kit.box( [ - 0.27, - 0.012, - 0.28 ], [ 0.27, 0, 0.28 ], { bevel: 0.003, lod: 2, mat: 'skirt' } ); holes( kit, 0.48, 0.42, { pitch: 0.028, r: 0.0088 } ); kit.handle( [ - 0.08, 0, 0.26 ], [ 0.08, 0, 0.26 ], [ 0, 0.012, 0.045 ], 0.008 ); } );
			for ( const z of [ 0.66, 1.1 ] ) kit.box( [ 1.18, 1.6, z - 0.02 ], [ 1.21, 1.65 + ( z - 0.62 ) * 0.2, z + 0.02 ], { mat: 'dark', bevel: 0.003, lod: 0 } );

		} );
		// filler caps, only on the right; the box with the shut-off of the fuel on the left
		for ( const z of [ 1.32, 3.28 ] ) kit.at( [ 0.92, Y( z ), z ], () => { kit.lathe( [ [ - 0.01, 0.075 ], [ 0.018, 0.075 ], [ 0.024, 0.066 ], [ 0.024, 0 ] ], { axis: 'y', lod: 1 } ); kit.boltRing( [ 0, 0.024, 0 ], UP, 0.05, 5, 0.008, { washer: false } ); } );
		kit.box( [ - 1.02, 1.74, 1.24 ], [ - 0.8, 1.775, 1.46 ], { bevel: 0.006, mat: 'walk', lod: 1 } );

	} );

}

/** The leaning sides. Right: four long lockers. Left: the perforated air channel of the power unit with a short locker on top. Behind them on both sides the louvres that let the cooling air out. */
function flanks( kit ) {

	const Q = z0 => [ [ 1.255, 1.552 ], [ 1.565, 1.262 ], [ 1.6, 1.262 ], [ 1.6, 1.552 ] ];
	const lip = ( z0, z1 ) => kit.box( [ 1.27, 1.546, z0 + 0.006 ], [ 1.608, 1.558, z1 - 0.006 ], { bevel: 0.004, cell: 0.4, lod: 1 } );
	kit.on( 'hull', () => {

		kit.both( s => {

			// smooth strip that carries it all, bolted on in pairs
			kit.with( { mat: 'skirt' }, () => { kit.box( [ 1.575, 1.145, - 3.1 ], [ 1.63, 1.28, 1.86 ], { bevel: 0.006, lod: 3, cell: 0.4 } ); kit.box( [ 1.575, 1.145, 1.86 ], [ 1.63, 1.25, 3.5 ], { bevel: 0.006, lod: 3, cell: 0.4 } ); } );
			for ( const z of [ - 2.75, - 1.98, - 1.2, - 0.42, 0.42, 1.2, 1.98, 2.72 ] ) for ( const d of [ - 0.035, 0.035 ] ) kit.bolt( [ 1.63, 1.205, z + d ], OUT, 0.0105 );
			// louvres: eight blades over a dark hole, black with exhaust
			kit.stand( [ flankX( 1.492 ), 1.492, 2.5 ], FLANK, () => {

				kit.with( { heat: { exhaust: 0.22, engine: 0.3 }, mat: 'soot' }, () => {

					kit.box( [ - 0.63, 0.002, - 0.31 ], [ 0.63, 0.008, 0.31 ], { mat: 'inside', bevel: 0, open: [ 'bottom' ], lod: 1 } );
					for ( let i = 0; i < 8; i ++ ) { const z = - 0.275 + i * 0.0785; kit.polys( [ { v: [ [ 0.63, 0.052, z - 0.028 ], [ - 0.63, 0.052, z - 0.028 ], [ - 0.63, 0.044, z + 0.018 ], [ 0.63, 0.044, z + 0.018 ] ] }, { v: [ [ 0.63, 0.044, z + 0.018 ], [ - 0.63, 0.044, z + 0.018 ], [ - 0.63, 0.036, z + 0.018 ], [ 0.63, 0.036, z + 0.018 ] ] }, { v: [ [ 0.63, 0.036, z + 0.018 ], [ - 0.63, 0.036, z + 0.018 ], [ - 0.63, 0.006, z - 0.022 ], [ 0.63, 0.006, z - 0.022 ] ] }, { v: [ [ - 0.63, 0.052, z - 0.028 ], [ 0.63, 0.052, z - 0.028 ], [ 0.63, 0.006, z - 0.03 ], [ - 0.63, 0.006, z - 0.03 ] ] } ], { bevel: 0, cell: 0.3, lod: 1 } ); }
					kit.patch( [ [ - 0.63, 0.03, 0.32 ], [ 0.63, 0.03, 0.32 ], [ 0.63, 0.03, - 0.32 ], [ - 0.63, 0.03, - 0.32 ] ], UP );

				} );
				for ( const x of [ - 0.65, 0.65 ] ) kit.box( [ x - 0.022, - 0.01, - 0.37 ], [ x + 0.022, 0.056, 0.36 ], { bevel: 0.005, lod: 2 } );
				kit.box( [ - 0.67, - 0.01, - 0.372 ], [ 0.67, 0.055, - 0.32 ], { bevel: 0.006, lod: 2 } ); kit.box( [ - 0.67, - 0.01, 0.33 ], [ 0.67, 0.05, 0.365 ], { bevel: 0.006, lod: 2 } );

			}, UP );
			// plate over the rear corner, cut off below
			kit.stand( [ flankX( 1.492 ), 1.492, 3.355 ], FLANK, () => { const k = s > 0 ? 1 : 1; kit.prism( 'y', [ [ - 0.2, - 0.355 ], [ 0.215 * k, - 0.355 ], [ 0.19, 0.24 ], [ 0.06, 0.36 ], [ - 0.2, 0.17 ] ].map( ( [ x, z ] ) => [ - x, z ] ), 0, 0.012, { bevel: 0.004, lod: 2, mat: 'paint' } ); }, UP );

		} );

		lockers( kit, Q, lip ); channel( kit, Q, lip );

	} );

}

function lockers( kit, Q, lip ) {

	const face = ( z, y, fn ) => kit.stand( [ 1.6, y, z ], OUT, fn, UP ), L = z => face( z, 1.478, () => catchOf( kit ) ), give = { flex: p => ( p[ 1 ] - 1.28 ) / 0.28 };
	const lidded = ( z0, z1, at ) => { kit.prism( 'z', Q(), z0 + 0.004, z1 - 0.004, { bevel: 0.007, lod: 3, cell: 0.2, mat: 'skirt' } ); lip( z0, z1 ); at.forEach( L ); };
	kit.piece( 'side_r2', () => kit.with( give, () => {

		lidded( 0.78, 1.84, [ 1.02, 1.62 ] ); lidded( - 0.35, 0.78, [ - 0.18, 0.55 ] );
		// ribs pressed into the first lid, crosswise
		for ( const k of [ - 1, 1 ] ) kit.tube( [ [ 1.6, 1.41 - k * 0.055, 0.9 ], [ 1.602, 1.41, 1.31 ], [ 1.6, 1.41 + k * 0.055, 1.72 ] ], 0.013, { seg: 6, lod: 1, mat: 'skirt' } );

	} ) );
	kit.piece( 'side_r1', () => kit.with( give, () => {

		// wedge between the lockers: a step for the foot
		kit.prism( 'z', [ [ 1.33, 1.47 ], [ 1.565, 1.262 ], [ 1.6, 1.262 ], [ 1.6, 1.3 ], [ 1.45, 1.47 ] ], - 0.576, - 0.354, { bevel: 0.008, lod: 2, mat: 'skirt' } );
		lidded( - 1.97, - 0.58, [ - 0.86, - 1.36, - 1.8 ] );
		// the last one gets lower with the glacis; then a sloping end
		kit.prism( 'x', [ [ - 1.975, 1.262 ], [ - 1.975, 1.552 ], [ - 2.78, 1.43 ], [ - 2.78, 1.262 ] ], 1.3, 1.6, { bevel: 0.007, lod: 3, cell: 0.2, mat: 'skirt' } ); kit.prism( 'x', [ [ - 1.985, 1.546 ], [ - 1.985, 1.558 ], [ - 2.775, 1.438 ], [ - 2.775, 1.426 ] ], 1.29, 1.608, { bevel: 0.004, lod: 1 } );
		kit.prism( 'x', [ [ - 2.785, 1.262 ], [ - 2.785, 1.42 ], [ - 3.08, 1.28 ], [ - 3.08, 1.262 ] ], 1.32, 1.6, { bevel: 0.006, lod: 2, mat: 'skirt' } ); face( - 2.36, 1.41, () => catchOf( kit ) );
		// bulkhead inside, where the sloping front of the box in the definition runs
		kit.plate( [ [ 1.291, 1.55, - 2.038 ], [ 1.6, 1.55, - 2.038 ], [ 1.6, 1.268, - 2.201 ] ].reverse(), 0.004, { bevel: 0, cell: 0, lod: 0, mat: 'dark' } );

	} ) );
	bare( kit, 'side_r1', 1, - 2.9, - 0.4 ); bare( kit, 'side_r2', 1, - 0.3, 1.8 );

}

/** What stays when the sheet is gone: brackets on the strip and on the slope, shreds under their bolts. */
function bare( kit, id, s, z0, z1 ) {

	kit.stump( id, () => {

		const n = Math.round( ( z1 - z0 ) / 0.42 ); for ( let i = 0; i <= n; i ++ ) { const z = z0 + ( z1 - z0 ) * i / n, y = z < - 2.662 ? 1.34 : 1.44; kit.stand( [ flankX( y ), y, z ], FLANK, () => { kit.box( [ - 0.02, 0, - 0.045 ], [ 0.02, 0.028, 0.045 ], { mat: 'dark', bevel: 0.003, cell: 0, lod: 1 } ); if ( i % 3 ) kit.bolt( [ 0, 0.028, 0 ], UP, 0.011, { mat: 'steel' } ); }, UP ); }
		ragged( kit, [ 1.6, 1.28, z0 ], [ 1.6, 1.28, z1 ], UP, [ 0.4, 0, 0 ], { deep: 0.06, n: 14, seed: 5 + Math.round( z1 * 3 ) + s, mat: 'skirt' } );
		if ( s < 0 ) { kit.tube( [ [ 1.42, 1.4, z0 + 0.1 ], [ 1.425, 1.4, z1 - 0.12 ] ], 0.035, { mat: 'dark', seg: 8, lod: 2, soot: 0.5 } ); }

	} );

}

function channel( kit, Q, lip ) {

	const give = { flex: p => ( p[ 1 ] - 1.28 ) / 0.28 }, box = ( z0, z1 ) => { kit.prism( 'z', Q(), z0 + 0.003, z1 - 0.003, { bevel: 0.012, lod: 3, cell: 0.2, mat: 'skirt' } ); };
	const panel = ( z0, z1 ) => { box( z0, z1 ); kit.stand( [ 1.6, 1.42, ( z0 + z1 ) / 2 ], OUT, () => holes( kit, z1 - z0 - 0.08, 0.175, { pitch: 0.022, r: 0.0068 } ), UP ); for ( const z of [ z0 + 0.03, z1 - 0.03 ] ) kit.boltRow( [ 1.6, 1.31, z ], [ 1.6, 1.525, z ], 2, OUT, 0.007, { washer: false } ); kit.boltRow( [ 1.6, 1.292, z0 + 0.08 ], [ 1.6, 1.292, z1 - 0.08 ], Math.max( 2, Math.round( ( z1 - z0 ) / 0.3 ) ), OUT, 0.008 ); };
	kit.mirrored( - 1, () => {

		kit.piece( 'side_l1', () => kit.with( give, () => {

			panel( - 2.02, - 1.76 ); panel( - 1.76, - 1.2 ); panel( - 1.2, - 0.35 );
			// closed end in front, running out on the glacis
			kit.prism( 'x', [ [ - 2.025, 1.262 ], [ - 2.025, 1.55 ], [ - 2.07, 1.548 ], [ - 2.62, 1.45 ], [ - 2.72, 1.262 ] ], 1.32, 1.6, { bevel: 0.01, lod: 3, cell: 0.2, mat: 'skirt' } );
			kit.plate( [ [ 1.291, 1.55, - 2.038 ], [ 1.6, 1.55, - 2.038 ], [ 1.6, 1.268, - 2.201 ] ].reverse(), 0.004, { bevel: 0, cell: 0, lod: 0, mat: 'dark' } );
			kit.rod( [ 1.45, 1.275, - 2.98 ], [ 1.45, 1.275, - 2.74 ], 0.026, { mat: 'black', seg: 8, lod: 1 } ); kit.box( [ 1.42, 1.24, - 2.76 ], [ 1.48, 1.31, - 2.7 ], { mat: 'dark', bevel: 0.006, lod: 0 } );

		} ) );
		kit.piece( 'side_l2', () => kit.with( give, () => {

			panel( - 0.35, 0.02 ); panel( 0.02, 0.27 ); panel( 0.27, 1.0 ); panel( 1.0, 1.72 );
			// outlet of the power unit: the channel ends in a rolled lip before the louvres
			kit.stand( [ 1.47, 1.41, 1.72 ], AFT, () => { kit.with( { soot: 0.7 }, () => kit.lathe( [ [ - 0.01, 0.1 ], [ 0.05, 0.1 ], [ 0.055, 0.09 ], [ 0.055, 0.078 ], [ 0.0, 0.074 ] ], { axis: 'y', mat: 'dark', lod: 2 } ) ); kit.lathe( [ [ 0.012, 0.08 ], [ 0.012, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 1 } ); }, UP );
			// short locker on top of it
			kit.box( [ 1.2, 1.56, 0.66 ], [ 1.575, 1.742, 1.79 ], { bevel: 0.008, lod: 3, cell: 0.3 } ); kit.box( [ 1.192, 1.722, 0.65 ], [ 1.583, 1.752, 1.8 ], { bevel: 0.006, lod: 1 } );
			for ( const z of [ 0.92, 1.53 ] ) kit.stand( [ 1.575, 1.672, z ], OUT, () => catchOf( kit ), UP );

		} ) );
		bare( kit, 'side_l1', - 1, - 2.6, - 0.4 ); bare( kit, 'side_l2', - 1, - 0.3, 1.7 );

	} );
	// handle and clamp on the roof edge above
	kit.mirrored( - 1, () => { kit.stand( [ 1.17, 1.612, 0.1 ], UP, () => { kit.box( [ - 0.03, 0, - 0.03 ], [ 0.03, 0.02, 0.03 ], { bevel: 0.004, lod: 0, mat: 'dark' } ); kit.eye( [ 0, 0.015, 0 ], UP, 0.026, 0.009, OUT, { lod: 0 } ); } ); } );

}

/** Stern: cleats, two pressed covers, number, convoy cross, coupling, lamps, shackles, flaps. */
function stern( kit ) {

	kit.on( 'hull', () => {

		const plate = ( x, y, fn ) => kit.stand( [ x, y, rearZ( y ) ], REAR, fn, UP );
		kit.both( s => {

			for ( const x of [ 0.13, 0.37, 0.61, 0.85 ] ) plate( x, 1.57, () => kit.stamp( 'cleat', () => { kit.box( [ - 0.05, 0, - 0.012 ], [ 0.05, 0.01, 0.012 ], { bevel: 0.003, cell: 0, lod: 0 } ); kit.tube( [ [ - 0.04, 0.0, 0 ], [ - 0.036, 0.034, 0.01 ], [ 0.036, 0.034, 0.01 ], [ 0.04, 0.0, 0 ] ], 0.0065, { seg: 5, round: 0.012, lod: 1 } ); } ) );
			// oval cover with a pressed rim and a bar across
			plate( 0.52, 1.27, () => { const o = ( a, b ) => Array.from( { length: 20 }, ( _, i ) => { const t = i / 20 * Math.PI * 2, c = Math.cos( t ), v = Math.sin( t ), k = ( Math.abs( c ) ** 3 + Math.abs( v ) ** 3 ) ** ( - 1 / 3 ); return [ c * k * a, v * k * b ]; } ); kit.prism( 'y', o( 0.3, 0.165 ), - 0.004, 0.012, { bevel: 0.004, lod: 2 } ); kit.tube( o( 0.262, 0.128 ).map( ( [ x, z ] ) => [ x, 0.012, z ] ), 0.006, { closed: true, seg: 4, lod: 0 } ); kit.handle( [ - 0.07, 0.012, - 0.02 ], [ 0.07, 0.012, 0.03 ], [ 0, 0.025, 0 ], 0.008 ); } );
			kit.box( [ 0.2, 1.31, rearZ( 1.36 ) - 0.01 ], [ 0.225, 1.45, rearZ( 1.36 ) + 0.045 ], { bevel: 0.004, lod: 1 } );
			// lamp cluster at the corner: big red one, amber below and outside, a small one
			kit.at( [ 1.24, 1.44, rearZ( 1.44 ) ], { yaw: Math.PI }, () => { kit.box( [ - 0.13, - 0.13, - 0.03 ], [ 0.1, 0.09, 0.02 ], { bevel: 0.012, lod: 2 } ); for ( const [ x, y, r, m ] of [ [ - 0.0, 0.03, 0.048, 'red' ], [ - 0.075, - 0.07, 0.044, 'amber' ], [ 0.03, - 0.08, 0.026, 'red' ] ] ) kit.at( [ x, y, - 0.03 ], () => { kit.lathe( [ [ 0.02, r + 0.008 ], [ - 0.022, r + 0.008 ], [ - 0.026, r ], [ - 0.017, r ] ], { mat: 'dark', lod: 1 } ); kit.lathe( [ [ - 0.018, r ], [ - 0.03, r * 0.55 ], [ - 0.032, 0 ] ], { mat: m, face: - 1, crease: 60, lod: 1 } ); } ); } );
			// round reflector low down, shackle beside it
			plate( 0.68, 1.02, () => { kit.lathe( [ [ - 0.005, 0.066 ], [ 0.022, 0.066 ], [ 0.026, 0.056 ] ], { axis: 'y', mat: 'dark' } ); kit.lathe( [ [ 0.02, 0.056 ], [ 0.028, 0 ] ], { axis: 'y', mat: 'red', lod: 1, face: 1 } ); } );
			kit.shackle( [ 0.88, 1.03, rearZ( 1.03 ) ], REAR, 1.15, UP );
			// box behind the drive wheel, a flap of rubber hangs from its lower edge
			const flap = 'flap_' + lr( s );
			kit.piece( flap, () => kit.with( { flex: p => ( 1.18 - p[ 1 ] ) / 0.66 }, () => {

				kit.box( [ 1.052, 0.75, 3.075 ], [ 1.618, 1.2, 3.21 ], { bevel: 0.014, lod: 3, cell: 0.2, mat: 'skirt' } ); kit.plate( [ [ 1.06, 0.53, 3.206 ], [ 1.61, 0.53, 3.206 ], [ 1.61, 0.8, 3.216 ], [ 1.06, 0.8, 3.216 ] ], 0.012, { mat: 'rubber', bevel: 0.003, lod: 3, cell: 0.17 } );
				kit.box( [ 1.06, 0.765, 3.212 ], [ 1.61, 0.8, 3.224 ], { bevel: 0.003, lod: 1, mat: 'skirt' } ); kit.boltRow( [ 1.1, 0.782, 3.224 ], [ 1.57, 0.782, 3.224 ], 5, AFT, 0.0105 ); kit.handle( [ 1.27, 1.04, 3.21 ], [ 1.4, 1.04, 3.21 ], [ 0, 0, 0.035 ], 0.008 );

			} ) );
			kit.stump( flap, () => { kit.rod( [ 1.06, 1.19, 3.2 ], [ 1.6, 1.19, 3.2 ], 0.01, { mat: 'steel', lod: 1 } ); ragged( kit, [ 1.08, 1.18, 3.205 ], [ 1.58, 1.18, 3.205 ], [ 0, - 1, 0 ], [ 0, 0, 0.5 ], { deep: 0.08, n: 7, seed: 11, mat: 'rubber' } ); } );

		} );
		// coupling with its sockets in the middle, convoy cross on a shield above it
		plate( 0.06, 1.0, () => { kit.box( [ - 0.13, 0, - 0.065 ], [ 0.13, 0.03, 0.065 ], { bevel: 0.008, lod: 2 } ); for ( const [ x, z, r ] of [ [ - 0.08, - 0.02, 0.035 ], [ 0, 0.0, 0.045 ], [ 0.08, - 0.02, 0.035 ] ] ) { kit.lathe( [ [ 0.02, r ], [ 0.06, r ], [ 0.066, r * 0.8 ], [ 0.066, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.bolt( [ x, 0.03, z + 0.04 ], UP, 0.008 ); } } );
		for ( const x of [ - 0.02, 0.14 ] ) kit.at( [ x, 0.84, lowZ( 0.84 ) ], () => { kit.prism( 'x', [ [ - 0.1, - 0.06 ], [ 0.09, 0.0 ], [ 0.1, 0.05 ], [ 0.03, 0.08 ], [ - 0.02, 0.07 ] ], - 0.018, 0.018, { bevel: 0.006, lod: 2 } ); } ); kit.rod( [ - 0.07, 0.86, lowZ( 0.84 ) + 0.055 ], [ 0.19, 0.86, lowZ( 0.84 ) + 0.055 ], 0.02, { mat: 'steel', seg: 10 } );
		plate( 0.06, 1.24, () => { kit.prism( 'y', [ [ - 0.09, - 0.1 ], [ 0.09, - 0.1 ], [ 0.09, 0.03 ], [ 0.05, 0.085 ], [ 0, 0.105 ], [ - 0.05, 0.085 ], [ - 0.09, 0.03 ] ].reverse(), 0, 0.012, { mat: 'black', bevel: 0.002, cell: 0, lod: 1 } ); for ( const [ a, b ] of [ [ 0.018, 0.085 ], [ 0.075, 0.018 ] ] ) kit.mark( [ [ - a, - b ], [ a, - b ], [ a, b * 0.9 ], [ - a, b * 0.9 ] ], { mat: 'white', lift: a > b ? 0.0155 : 0.0145, lod: 1 } ); } );
		plateNumber( kit, [ - 0.35, 1.045, rearZ( 1.045 ) + 0.002 ], REAR, 0.45, 0.095 );
		welds( kit, 0.009, [ [ [ - 1.0, 0.952, 3.525 ], [ 1.0, 0.952, 3.525 ] ], [ [ - 1.08, 1.737, 3.577 ], [ 1.08, 1.737, 3.577 ] ] ] );
		// hand of the unit on the rear corners
		for ( const s of [ - 1, 1 ] ) kit.mirrored( s, () => kit.stand( [ flankX( 1.53 ), 1.53, 3.37 ], FLANK, () => kit.at( [ 0, 0.013, 0 ], () => { for ( const [ x0, z0, x1, z1, w ] of [ [ - 0.03, 0.06, 0.035, 0.0, 0.05 ], [ - 0.02, 0.01, - 0.062, - 0.04, 0.012 ], [ 0.0, - 0.01, - 0.035, - 0.085, 0.012 ], [ 0.018, - 0.015, 0.0, - 0.1, 0.012 ], [ 0.034, - 0.01, 0.033, - 0.092, 0.012 ], [ 0.045, 0.012, 0.075, - 0.035, 0.013 ] ] ) kit.stroke( [ [ x0, z0 ], [ x1, z1 ] ], w, { mat: 'white', lod: 0, lift: 0.003 } ); } ), UP ) );

	} );

}

function gear( def, kit ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, T = def.dims.trackThickness, teeth = teethOf( def );
	// deep dished discs, a ring of bright bolts, a long hub with a red grease cap
	const face = r => [ [ 0.004, r ], [ 0.004, r - 0.02 ], [ 0.05, r - 0.034 ], [ 0.112, r - 0.075 ], [ 0.118, r - 0.09 ], [ 0.118, 0.085 ], [ 0.1, 0.075 ], [ 0.03, 0.058 ], [ - 0.006, 0.052 ], [ - 0.012, 0.043 ], [ - 0.012, 0 ] ];
	kit.runningGear( { teeth, wheel: { mat: 'wheel', gap: 0.11, rim: 0.285, bolts: null, face: face( 0.285 ) }, sprocket: { mat: 'wheel', ringMat: 'wheel', thick: 0.045, rings: 0.262, hub: 0.115, bolts: 11 }, idler: { rim: 0.281, face: face( 0.281 ), bolts: null } } );
	const X = W * 0.46, spin = fn => kit.with( { spins: true, ao: 0.9 }, fn ), spot = ( x, r, mat ) => spin( () => kit.lathe( [ [ x, r ], [ x + 0.004, r * 0.6 ], [ x + 0.004, 0 ] ], { axis: 'x', mat, face: 1, lod: 1, seg: 10 } ) );
	const nuts = ( x, r, n, size ) => spin( () => { for ( let i = 0; i < n; i ++ ) { const a = ( i + 0.5 ) / n * Math.PI * 2; kit.bolt( [ x, Math.cos( a ) * r, Math.sin( a ) * r ], OUT, size, { mat: 'steel', washer: false } ); } } );
	def.wheels.forEach( ( w, i ) => kit.on( \`wheel_\${ i }\`, () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => { spot( X + 0.012, 0.022, 'red' ); nuts( X - 0.118, 0.152, 8, 0.019 ); nuts( X - 0.1, 0.07, 5, 0.012 ); } ) ) ) );
	def.idler.forEach( w => kit.on( w.x < 0 ? 'idler_l' : 'idler_r', () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => { spot( W * 0.45 + 0.012, 0.022, 'red' ); nuts( W * 0.45 - 0.118, 0.145, 12, 0.012 ); } ) ) ) );
	// the drive wheel is open: five windows between five spokes, bright bolts on the ring, a second ring on the hub
	def.sprocket.forEach( w => kit.on( w.x < 0 ? 'sprocket_l' : 'sprocket_r', () => kit.at( [ w.x, w.y, w.z ], () => kit.hand( Math.sign( w.x ), () => spin( () => {

		for ( let i = 0; i < 5; i ++ ) { const at = ( r, t ) => { const a = ( i + t ) / 5 * Math.PI * 2; return [ - Math.sin( a ) * r, Math.cos( a ) * r ]; }; kit.stand( [ 0.2885, 0, 0 ], OUT, () => kit.mark( [ at( 0.128, 0.16 ), at( 0.205, 0.1 ), at( 0.21, 0.3 ), at( 0.212, 0.5 ), at( 0.21, 0.7 ), at( 0.205, 0.9 ), at( 0.128, 0.84 ), at( 0.124, 0.5 ) ].reverse(), { mat: 'inside', lift: 0.012, lod: 1 } ), UP ); }

	} ) ) ) ) );
	// shock absorbers behind the first three and the last two wheels, and the rubber stops between them
	kit.on( 'hull', () => kit.both( () => {

		for ( const z of [ - 2.46, - 1.754, - 1.048, 1.15, 1.856 ] ) kit.at( [ 1.1, 0.91, z + 0.13 ], () => { kit.rod( [ 0, 0.06, - 0.05 ], [ 0.02, - 0.18, 0.08 ], 0.055, { seg: 10, lod: 1, mat: 'wheel' } ); kit.rod( [ 0.02, - 0.17, 0.075 ], [ 0.03, - 0.36, 0.17 ], 0.034, { seg: 8, lod: 1, mat: 'wheel' } ); } );
		for ( const z of [ - 2.18, - 1.46, - 0.72, 0.1, 0.74, 1.44, 2.12 ] ) { kit.box( [ 1.01, 0.76, z - 0.05 ], [ 1.13, 0.9, z + 0.05 ], { bevel: 0.01, mat: 'wheel', lod: 1 } ); kit.lathe( [ [ 0.66, 0 ], [ 0.67, 0.034 ], [ 0.76, 0.042 ] ], { axis: 'y', mat: 'rubber', lod: 0, seg: 8 } ) ; }

	} ) );

	// one link less than the belt would need to hang loose: on the photographs the upper run is nearly straight
	kit.track( { thick: T, teeth, count: 85, link: () => {

		// Diehl type: two rubber-shod blocks on two pins, joined in the middle and at both ends
		for ( const x of [ - 0.127, 0.127 ] ) {

			const inner = x < 0 ? 'right' : 'left';
			kit.block( [ x, 0, 0 ], [ 0.2, 0.036, 0.16 ], { mat: 'track', bevel: 0, cell: 0, lod: 0, open: [ inner ] } );
			kit.box( [ x - 0.092, 0.015, - 0.068 ], [ x + 0.092, T / 2 + 0.002, 0.068 ], { mat: 'pad', bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 0 } );
			kit.box( [ x - 0.092, - T / 2, - 0.07 ], [ x + 0.092, - 0.015, 0.07 ], { mat: 'pad', bevel: 0, cell: 0, open: [ 'top' ], lod: 0 } );
			kit.box( [ x - 0.098, - T / 2, - 0.076 ], [ x + 0.098, T / 2 + 0.002, 0.076 ], { mat: 'pad', bevel: 0, cell: 0, from: 1, lod: 1 } );

		}
		for ( const x of [ - W / 2 + 0.022, W / 2 - 0.022 ] ) kit.block( [ x, 0, P / 2 ], [ 0.044, 0.056, 0.1 ], { mat: 'rust', bevel: 0, cell: 0, lod: 0, open: [ x < 0 ? 'right' : 'left' ] } );
		kit.block( [ 0, 0, P / 2 ], [ 0.054, 0.052, 0.09 ], { mat: 'rust', bevel: 0, cell: 0, lod: 0, open: [ 'left', 'right' ] } );
		kit.prism( 'x', [ [ P / 2 - 0.04, - 0.02 ], [ P / 2 + 0.04, - 0.02 ], [ P / 2 + 0.018, - T / 2 - 0.082 ], [ P / 2 - 0.018, - T / 2 - 0.082 ] ], - 0.022, 0.022, { mat: 'rust', bevel: 0, cell: 0, open: [ 'side0' ], lod: 1 } );

	} } );

}

// ---------------------------------------------------------------- turret

function turret( kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => ! /^(ring|bins|peri|smoke|dish|mast)/.test( p.id ), { bevel: 0.024, cell: 0.26, lod: 3, matOf: p => /^(roof|hatch|tray$|tray_[rl])/.test( p.id ) ? 'crown' : /^(floor|overhang)/.test( p.id ) ? 'under' : 'paint' } );
		kit.with( { mat: 'dark', ao: 0.4 }, () => kit.lathe( [ [ - 0.01, 0.975 ], [ 0.05, 0.975 ] ], { axis: 'y', lod: 2 } ) ); kit.with( { mat: 'inside' }, () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 0.975 ] ], { axis: 'y', lod: 1, face: - 1 } ) );
		kit.cavity( [ - 0.66, 0.1, - 1.0 ], [ 0.66, 1.17, 1.1 ], { open: [ 'top' ] } );
		// skirt of sheet and rubber round the joint between turret and hull
		kit.with( { mat: 'rubber' }, () => kit.lathe( [ [ 0.003, 1.0 ], [ 0.003, 1.425 ], [ 0.014, 1.432 ], [ 0.02, 1.36 ], [ 0.045, 1.2 ] ], { axis: 'y', lod: 2, cell: 0 } ) );
		// the shelf of the tracking radar is round, with a soft edge below
		kit.at( [ 0, 0, - 1.685 ], () => kit.lathe( [ [ 0.08, 0 ], [ 0.1, 0.17 ], [ 0.17, 0.295 ], [ 0.235, 0.36 ], [ 0.262, 0.374 ], [ 0.352, 0.38 ], [ 0.366, 0.37 ], [ 0.366, 0 ] ], { axis: 'y', crease: 38, lod: 3, cell: 0.2 } ) );
		welds( kit, 0.008, [ [ [ - 0.49, 0.37, - 1.41 ], [ - 0.485, 1.09, - 1.25 ] ], [ [ 0.49, 0.37, - 1.41 ], [ 0.485, 1.09, - 1.25 ] ] ] );

	} );

}

/** The two sides: cross, seams, smoke cups on their shelf, the round cover of the gun's bearing, antenna box, latches of the rear door. */
function sides( kit ) {

	kit.on( 'turret', () => kit.both( s => {

		const X = 0.745, wall = ( y, z, fn, ahead = UP ) => kit.stand( [ X, y, z ], OUT, fn, ahead );
		welds( kit, 0.008, [ [ [ X + 0.001, 0.37, - 1.112 ], [ X + 0.001, 1.09, - 0.962 ] ], [ [ X + 0.001, 0.37, - 0.62 ], [ X + 0.001, 1.09, - 0.62 ] ], [ [ X + 0.004, 0.362, - 1.1 ], [ X + 0.004, 0.362, 0.33 ] ] ] );
		kit.stand( [ X + 0.001, 0.96, - 0.8 ], OUT, () => kit.hand( s, () => balkenkreuz( kit, 0.135 ) ), UP );

		// bearing of the gun: a big black disc with a rim, close behind the housing, cut off above where the wall leans in
		kit.at( [ 0, 0.77, 0.67 ], () => kit.with( { mat: 'dark' }, () => {

			const disc = R => Array.from( { length: 32 }, ( _, i ) => { const t = i / 32 * Math.PI * 2; return [ Math.sin( t ) * R, Math.min( Math.cos( t ) * R, R * 0.65 ) ]; } );
			kit.prism( 'x', disc( 0.47 ), X - 0.01, X + 0.022, { bevel: 0.005, lod: 2, cell: 0 } ); kit.lathe( [ [ X + 0.02, 0.29 ], [ X + 0.034, 0.284 ], [ X + 0.034, 0 ] ], { axis: 'x', lod: 1, crease: 30, face: 1 } );
			for ( let i = 0; i < 13; i ++ ) { const t = ( 60 + i * 20 ) * Math.PI / 180; kit.bolt( [ X + 0.022, Math.cos( t ) * 0.43, Math.sin( t ) * 0.43 ], OUT, 0.011 ); }

		} ) );

		smoke( kit, s );
		// panel and cap on the plate below the shelf
		kit.stand( [ 0.965, 0.18, - 0.905 ], unit( [ 0.735, 0.139, - 0.662 ] ), () => { kit.box( [ - 0.16, 0, - 0.1 ], [ 0.16, 0.012, 0.1 ], { bevel: 0.004, lod: 1 } ); for ( const z of [ - 0.095, 0.095 ] ) kit.rod( [ - 0.15, 0.014, z ], [ 0.15, 0.014, z ], 0.006, { seg: 5, lod: 0 } ); kit.at( [ - 0.03, 0.012, 0 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.048 ], [ 0.03, 0.036 ], [ 0.032, 0 ] ], { axis: 'y', mat: 'dark' } ); kit.boltRing( [ 0, 0.004, 0 ], UP, 0.072, 6, 0.007 ); } ); }, UP );
		// lamp in a guard of bent bar on the rear part of the shoulder
		kit.stand( [ 1.09, 0.2286, - 0.02 ], unit( [ 0.381, 1, 0 ] ), () => { kit.box( [ - 0.05, 0, - 0.06 ], [ 0.05, 0.015, 0.06 ], { mat: 'dark', bevel: 0.004, lod: 1 } ); kit.at( [ 0, 0.015, 0 ], () => { kit.lathe( [ [ 0, 0.034 ], [ 0.11, 0.034 ], [ 0.13, 0.02 ], [ 0.13, 0 ] ], { axis: 'y', mat: 'black' } ); kit.guard( 0.13, 0.17, 0.07, 0.008, 2 ); } ); } );
		// perforated air inlet behind the shoulder, over the ring cover
		kit.stand( [ 1.04, 0.1, 0.345 ], unit( [ 0.2, 0.6, 1 ] ), () => { kit.box( [ - 0.16, - 0.05, - 0.07 ], [ 0.16, 0, 0.07 ], { bevel: 0.006, lod: 1 } ); holes( kit, 0.28, 0.11, { pitch: 0.026, r: 0.008, field: false } ); } );

		// rear part: door with a hinge post and three latches, round cover above, panel below
		kit.at( [ 0, 0.645, 1.735 ], { pitch: - 0.155 }, () => { kit.box( [ X - 0.01, - 0.45, - 0.02 ], [ X + 0.03, 0.45, 0.02 ], { bevel: 0.006, lod: 2 } ); for ( const y of [ - 0.4, - 0.04, 0.42 ] ) { kit.box( [ X + 0.004, y - 0.036, - 0.075 ], [ X + 0.08, y + 0.036, 0.055 ], { bevel: 0.01, lod: 1 } ); kit.rod( [ X + 0.05, y, - 0.1 ], [ X + 0.05, y, 0.085 ], 0.014, { mat: 'steel', seg: 8, lod: 0 } ); } } );
		wall( 0.945, 1.9, () => { kit.lathe( [ [ - 0.01, 0.146 ], [ 0.012, 0.146 ], [ 0.018, 0.138 ], [ 0.026, 0.136 ], [ 0.03, 0.128 ], [ 0.03, 0 ] ], { axis: 'y', crease: 30, lod: 2 } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.114, 8, 0.011 ); } );
		wall( 0.38, 1.9, () => { kit.box( [ - 0.15, 0, - 0.15 ], [ 0.15, 0.007, 0.15 ], { bevel: 0.003, lod: 1 } ); for ( const x of [ - 0.12, 0, 0.12 ] ) for ( const z of [ - 0.125, 0.125 ] ) kit.bolt( [ x, 0.007, z ], UP, 0.009 ); } );
		// cable plugs and a socket plate in front of the door
		for ( const [ y, z ] of [ [ 0.93, 1.38 ], [ 0.82, 1.4 ] ] ) wall( y, z, () => { kit.lathe( [ [ 0, 0.032 ], [ 0.03, 0.032 ], [ 0.034, 0.022 ], [ 0.02, 0.02 ] ], { axis: 'y', mat: 'dark' } ); kit.lathe( [ [ 0.02, 0.02 ], [ 0.02, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 0 } ); } );
		wall( 0.93, 1.22, () => { kit.box( [ - 0.045, 0, - 0.045 ], [ 0.045, 0.018, 0.045 ], { bevel: 0.006 } ); for ( const x of [ - 0.026, 0.026 ] ) for ( const z of [ - 0.026, 0.026 ] ) kit.bolt( [ x, 0.018, z ], UP, 0.009 ); } );
		kit.tube( [ [ X + 0.01, 0.62, 1.27 ], [ X + 0.03, 0.42, 1.28 ], [ X + 0.035, 0.2, 1.22 ], [ X + 0.05, 0.1, 1.12 ] ], 0.024, { round: 0.06, mat: 'dark', lod: 1 } ); wall( 0.13, 1.35, () => kit.lathe( [ [ 0, 0.045 ], [ 0.035, 0.045 ], [ 0.04, 0.03 ], [ 0.03, 0.026 ] ], { axis: 'y', lod: 1 } ) );
		aerial( kit, s );

	} ) );

}

/** Four cups on a curved shelf, lids on chains, all looking forwards and up. */
function smoke( kit, s ) {

	const id = 'smoke_' + lr( s ), path = [ [ 1.08, - 0.93 ], [ 1.2, - 0.77 ], [ 1.27, - 0.57 ], [ 1.285, - 0.35 ] ], y = 0.315;
	kit.piece( id, () => kit.with( { flex: p => ( p[ 0 ] - 0.95 ) / 0.5 }, () => {

		// shelf: thin plate with a lip, two arms below
		const o = [ [ 0.93, - 0.93 ], [ 1.06, - 1.03 ], [ 1.19, - 0.95 ], [ 1.31, - 0.78 ], [ 1.375, - 0.56 ], [ 1.385, - 0.22 ], [ 1.14, - 0.22 ], [ 1.13, - 0.5 ], [ 1.06, - 0.68 ] ];
		kit.polys( [ { v: o.map( ( [ x, z ] ) => [ x, y, z ] ) }, { v: o.map( ( [ x, z ] ) => [ x, y - 0.034, z ] ).reverse() }, ...o.map( ( a, i ) => { const b = o[ ( i + 1 ) % o.length ]; return { v: [ [ a[ 0 ], y - 0.034, a[ 1 ] ], [ b[ 0 ], y - 0.034, b[ 1 ] ], [ b[ 0 ], y, b[ 1 ] ], [ a[ 0 ], y, a[ 1 ] ] ] }; } ) ].map( q => ( { v: q.v.slice().reverse() } ) ), { bevel: 0.002, cell: 0, lod: 2, mat: 'gun' } );
		for ( const [ x0, x1, z ] of [ [ 0.96, 1.2, - 0.86 ], [ 1.07, 1.35, - 0.4 ] ] ) kit.prism( 'z', [ [ x0, y - 0.13 ], [ x1, y - 0.03 ], [ x1, y - 0.008 ], [ x0, y - 0.008 ] ], z - 0.006, z + 0.006, { mat: 'gun', bevel: 0.002, cell: 0, lod: 1 } );
		path.forEach( ( [ x, z ], i ) => kit.at( [ x, y, z ], { yaw: - 0.12 - i * 0.2 }, () => kit.with( { mat: 'gun' }, () => kit.stamp( 'cup', () => {

			// foot, tube, lid with a bead and a chain that keeps it
			kit.loft( [ [ - 0.05, 0, - 0.055 ], [ 0.05, 0, - 0.055 ], [ 0.05, 0, 0.07 ], [ - 0.05, 0, 0.07 ] ], [ [ - 0.043, 0.05, - 0.045 ], [ 0.043, 0.05, - 0.045 ], [ 0.043, 0.095, 0.045 ], [ - 0.043, 0.095, 0.045 ] ], { bevel: 0.008, lod: 2 } );
			kit.at( [ 0, 0.06, 0.012 ], { pitch: 0.9 }, () => { kit.lathe( [ [ 0.04, 0 ], [ 0.04, 0.034 ], [ 0.02, 0.046 ], [ - 0.12, 0.046 ], [ - 0.123, 0.053 ], [ - 0.17, 0.053 ], [ - 0.178, 0.045 ], [ - 0.18, 0 ] ], { crease: 34, lod: 2, seg: 14 } ); kit.eye( [ 0, 0, - 0.178 ], FORE, 0.012, 0.004, OUT, { lod: 0, mat: 'steel' } ); kit.tube( [ [ 0.0, 0.012, - 0.184 ], [ 0.05, 0.03, - 0.172 ], [ 0.062, 0.0, - 0.1 ], [ 0.052, - 0.03, - 0.02 ] ], 0.0042, { mat: 'steel', seg: 4, lod: 0, round: 0.03 } ); } );

		} ) ) ) );
		// numbers on the feet, 1 in front
		path.forEach( ( [ x, z ], i ) => kit.at( [ x, y, z ], { yaw: - 0.12 - i * 0.2 }, () => kit.stand( [ 0.0475, 0.035, 0.005 ], unit( [ 1, 0.08, 0 ] ), () => kit.hand( s, () => kit.digits( String( i + 1 ), 0.03, { mat: 'white', lod: 0 } ) ), UP ) ) );
		// angle bars behind the cups and a frame below that guards the plug of their lead
		for ( const z of [ - 0.5, - 0.27 ] ) kit.box( [ 1.1, y, z - 0.01 ], [ 1.13, y + 0.2, z + 0.02 ], { mat: 'gun', bevel: 0.004, lod: 2 } ); kit.box( [ 1.1, y + 0.18, - 0.5 ], [ 1.125, y + 0.205, - 0.25 ], { mat: 'gun', bevel: 0.004, lod: 1 } ); kit.box( [ 1.1, y, - 0.255 ], [ 1.3, y + 0.13, - 0.235 ], { mat: 'gun', bevel: 0.004, lod: 2 } );
		for ( const z of [ - 0.42, - 0.25 ] ) kit.box( [ 1.335, y - 0.2, z - 0.012 ], [ 1.375, y - 0.03, z + 0.012 ], { mat: 'gun', bevel: 0.004, lod: 1 } ); kit.box( [ 1.335, y - 0.215, - 0.44 ], [ 1.375, y - 0.19, - 0.23 ], { mat: 'gun', bevel: 0.004, lod: 1 } ); kit.rod( [ 1.35, y - 0.19, - 0.335 ], [ 1.33, y - 0.03, - 0.335 ], 0.024, { mat: 'gun', seg: 8, lod: 1 } );

	} ) );
	kit.stump( id, () => { feet( kit, [ [ 0.98, 0.24, - 0.9 ], [ 1.1, 0.22, - 0.58 ], [ 1.13, 0.21, - 0.3 ] ], unit( [ 0.6, 0.8, - 0.2 ] ) ); wires( kit, [ 1.1, 0.235, - 0.42 ], [ 0.8, 0.5, - 0.2 ], { n: 4, long: 0.18, seed: 7 + s } ); } );

}

/** Box with the foot of the whip antenna. */
function aerial( kit, s ) {

	const id = 'aerial_' + lr( s ), at = [ 0.875, 0.6, 1.53 ];
	kit.piece( id, () => { kit.box( [ 0.745, 0.44, 1.41 ], [ 0.98, 0.6, 1.7 ], { bevel: 0.007, lod: 3 } ); kit.box( [ 0.742, 0.42, 1.395 ], [ 0.765, 0.64, 1.715 ], { bevel: 0.005, lod: 1 } ); kit.at( at, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.13, 0.05 ], [ 0.135, 0.044 ], [ 0.02, 0.04 ] ], { axis: 'y', lod: 1 } ); } ); kit.stand( [ 0.98, 0.52, 1.6 ], OUT, () => { kit.box( [ - 0.035, 0, - 0.05 ], [ 0.035, 0.002, 0.05 ], { mat: 'amber', bevel: 0, cell: 0, lod: 0 } ); }, UP ); for ( const z of [ 1.43, 1.68 ] ) kit.boltRow( [ 0.98, 0.46, z ], [ 0.98, 0.58, z ], 2, OUT, 0.007, { washer: false } ); } );
	kit.stump( id, () => { feet( kit, [ [ 0.746, 0.45, 1.43 ], [ 0.746, 0.61, 1.43 ], [ 0.746, 0.45, 1.68 ], [ 0.746, 0.61, 1.68 ] ], OUT, { w: 0.045, h: 0.02 } ); wires( kit, [ 0.75, 0.53, 1.55 ], [ 1, 0.3, 0 ], { n: 3, long: 0.16, seed: 4 + s } ); } );

}

/** Roof: two periscope heads on their rings, the wide hatch with its rim of grilles, vents, hoops, beacon. */
function roof( kit ) {

	const Y = 1.19;
	// the hatch over both men tips up over its rear edge
	kit.bone( 'hatch_crew', { frame: 'turret', kind: 'hatch', axis: OUT, open: 1.7, at: [ 0, Y + 0.09, 0.06 ] } );
	kit.on( 'turret', () => {

		const oval = ( a, b, n = 28 ) => Array.from( { length: n }, ( _, i ) => { const t = i / n * Math.PI * 2, c = Math.cos( t ), v = Math.sin( t ); return [ Math.sign( c ) * Math.max( 0, a - b ) * Math.min( 1, Math.abs( c ) * 4 ) + c * b, v * b - 0.2 ]; } ), at = ( o, y ) => o.map( ( [ x, z ] ) => [ x, y, z ] );
		// frame with the grilles of the air conditioning standing round it
		const wallRing = ( a, b, y0, y1, o = {} ) => { const p = oval( a, b ); kit.polys( p.map( ( q, i ) => { const r = p[ ( i + 1 ) % p.length ]; return { v: [ [ r[ 0 ], y0, r[ 1 ] ], [ q[ 0 ], y0, q[ 1 ] ], [ q[ 0 ], y1, q[ 1 ] ], [ r[ 0 ], y1, r[ 1 ] ] ] }; } ), { bevel: 0, cell: 0, smooth: 40, ...o } ); };
		wallRing( 0.6, 0.245, Y - 0.01, Y + 0.055, { mat: 'black', lod: 2 } );
		kit.with( { mat: 'dark' }, () => { const a = oval( 0.655, 0.3 ), b = oval( 0.575, 0.222 ); kit.polys( a.map( ( p, i ) => { const j = ( i + 1 ) % a.length; return { v: [ [ p[ 0 ], Y + 0.066, p[ 1 ] ], [ b[ i ][ 0 ], Y + 0.066, b[ i ][ 1 ] ], [ b[ j ][ 0 ], Y + 0.066, b[ j ][ 1 ] ], [ a[ j ][ 0 ], Y + 0.066, a[ j ][ 1 ] ] ] }; } ), { bevel: 0, cell: 0, lod: 2 } ); } );
		wallRing( 0.655, 0.3, Y + 0.052, Y + 0.066, { mat: 'dark', lod: 1 } );
		for ( let i = 0; i < 26; i ++ ) { const p = oval( 0.635, 0.28, 26 )[ i ]; kit.box( [ p[ 0 ] - 0.007, Y, p[ 1 ] - 0.007 ], [ p[ 0 ] + 0.007, Y + 0.055, p[ 1 ] + 0.007 ], { mat: 'dark', bevel: 0, cell: 0, lod: 0 } ); }
		kit.polys( [ { v: at( oval( 0.57, 0.22 ), Y + 0.004 ) } ].map( q => ( { v: q.v.slice().reverse() } ) ), { mat: 'inside', bevel: 0, cell: 0, lod: 1 } );
		kit.on( 'hatch_crew', () => { const p = oval( 0.585, 0.232 ), q = oval( 0.56, 0.21 ), y0 = Y + 0.05, y1 = Y + 0.092; kit.polys( [ { v: at( q, y1 + 0.006 ).reverse() }, { v: at( p, y0 ) }, ...p.map( ( a, i ) => { const j = ( i + 1 ) % p.length, b = p[ j ]; return { v: [ [ b[ 0 ], y0, b[ 1 ] ], [ a[ 0 ], y0, a[ 1 ] ], [ a[ 0 ], y1, a[ 1 ] ], [ b[ 0 ], y1, b[ 1 ] ] ] }; } ), ...p.map( ( a, i ) => { const j = ( i + 1 ) % p.length; return { v: [ [ p[ j ][ 0 ], y1, p[ j ][ 1 ] ], [ a[ 0 ], y1, a[ 1 ] ], [ q[ i ][ 0 ], y1 + 0.006, q[ i ][ 1 ] ], [ q[ j ][ 0 ], y1 + 0.006, q[ j ][ 1 ] ] ] }; } ) ], { mat: 'crown', bevel: 0.002, cell: 0.3, lod: 2 } ); for ( const x of [ - 0.3, 0.3 ] ) { kit.box( [ x - 0.12, y1, - 0.24 ], [ x + 0.12, y1 + 0.016, - 0.16 ], { mat: 'crown', bevel: 0.006, lod: 1 } ); kit.handle( [ x - 0.07, y1 + 0.004, - 0.32 ], [ x + 0.07, y1 + 0.004, - 0.32 ], [ 0, 0.035, 0 ], 0.009 ); } for ( const x of [ - 0.33, 0.33 ] ) kit.box( [ x - 0.05, y0, 0.0 ], [ x + 0.05, y1 + 0.012, 0.09 ], { mat: 'dark', bevel: 0.008, lod: 1 } );  kit.box( [ - 0.55, Y - 0.01, - 0.4 ], [ 0.55, y1, 0 ], { mat: 'crown', bevel: 0, cell: 0, from: 3, lod: 3, open: [ 'bottom' ] } ); } );
		kit.piece( 'hatch_crew', { bones: [ 'hatch_crew' ] } );

		kit.both( s => {

			periscope( kit, s );
			// hoops for the crane: in front, behind the guns, and lugs of plate on the rear corners
			for ( const z of [ - 0.92, 1.12 ] ) kit.eye( [ 0.57, Y - 0.005, z ], UP, 0.06, 0.02, z < 0 ? OUT : FORE, { lod: 1 } );
			kit.stand( [ 0.68, 1.145, 1.98 ], unit( [ 0.5, 1, 0 ] ), () => { const o = [ [ - 0.075, - 0.03 ], [ 0.075, - 0.03 ], [ 0.06, 0.07 ], [ 0.03, 0.115 ], [ - 0.03, 0.115 ], [ - 0.06, 0.07 ] ]; kit.prism( 'z', o, - 0.012, 0.012, { bevel: 0.005, lod: 1 } ); for ( const f of [ - 1, 1 ] ) kit.at( [ 0, 0.06, 0 ], () => kit.lathe( [ [ f * 0.0135, 0.027 ], [ f * 0.0135, 0 ] ], { mat: 'inside', face: f, lod: 0, seg: 12 } ) ); }, OUT );
			// ribs on the roof edge behind the hatch, two rods beside them
			for ( const z of [ 1.42, 1.62 ] ) kit.box( [ 0.36, Y - 0.01, z - 0.045 ], [ 0.6, Y + 0.026, z + 0.045 ], { mat: 'crown', bevel: 0.008, lod: 1 } );

		} );
		// box between the heads, cap of the vent, lead to the left head
		kit.box( [ - 0.105, Y - 0.005, - 0.74 ], [ 0.055, Y + 0.05, - 0.6 ], { mat: 'crown', bevel: 0.012, lod: 1 } ); kit.at( [ 0.125, Y, - 0.62 ], () => { kit.lathe( [ [ 0, 0.055 ], [ 0.016, 0.055 ], [ 0.03, 0.045 ], [ 0.034, 0 ] ], { axis: 'y', mat: 'crown' } ); kit.bolt( [ 0, 0.034, 0 ], UP, 0.011 ); } );
		kit.tube( [ [ - 0.42, Y + 0.012, - 0.6 ], [ - 0.5, Y + 0.012, - 0.7 ], [ - 0.6, Y + 0.012, - 0.72 ], [ - 0.62, Y + 0.0, - 0.6 ] ], 0.008, { mat: 'black', round: 0.05, seg: 5, lod: 0 } );
		// intake hood, whip rods, orange lamp for the road on the left
		kit.loft( [ [ - 0.2, Y - 0.01, 0.36 ], [ - 0.2, Y - 0.01, 0.78 ], [ 0.26, Y - 0.01, 0.78 ], [ 0.26, Y - 0.01, 0.36 ] ].reverse(), [ [ - 0.16, Y + 0.105, 0.4 ], [ - 0.16, Y + 0.105, 0.74 ], [ 0.22, Y + 0.105, 0.74 ], [ 0.22, Y + 0.105, 0.4 ] ].reverse(), { mat: 'crown', bevel: 0.02, lod: 2 } );
		for ( const x of [ - 0.12, 0.18 ] ) kit.lathe( [ [ Y, 0.02 ], [ Y + 0.1, 0.018 ], [ Y + 0.115, 0.01 ], [ Y + 0.15, 0.01 ], [ Y + 0.15, 0 ] ], { axis: 'y', mat: 'dark', lod: 1 } );
		kit.maybe( 0.6, () => kit.at( [ - 0.56, Y, 0.3 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.03, 0.05 ], [ 0.035, 0.03 ], [ 0.07, 0.03 ], [ 0.075, 0.075 ], [ 0.095, 0.078 ], [ 0.095, 0.06 ] ], { axis: 'y', mat: 'black', lod: 1 } ); kit.lathe( [ [ 0.092, 0.068 ], [ 0.17, 0.066 ], [ 0.2, 0.05 ], [ 0.21, 0 ] ], { axis: 'y', mat: 'amber', lod: 1, crease: 50 } ); } ) );
		welds( kit, 0.007, [ [ [ - 0.64, 1.192, 0.22 ], [ 0.64, 1.192, 0.22 ] ], [ [ - 0.64, 1.192, - 1.035 ], [ 0.64, 1.192, - 1.035 ] ] ], { mat: 'crown' } );
		kit.both( () => kit.polys( [ { v: [ [ 0.623, 1.189, - 1.049 ], [ 0.657, 1.182, - 1.018 ], [ 0.664, 1.175, - 1.034 ], [ 0.652, 1.161, - 1.058 ], [ 0.631, 1.182, - 1.064 ] ] } ], { mat: 'crown', bevel: 0, cell: 0, lod: 0 } ) );      // the corner where three bevels meet at a skew stood open

	} );

}

/** Head of the crew's stabilised periscope: base ring, chamfered armoured box, deep window with its shutter hanging open below. */
function periscope( kit, s ) {

	const id = 'peri_' + lr( s ), at = [ 0.31, 1.19, - 0.66 ];
	kit.piece( id, () => kit.with( { flex: p => ( p[ 1 ] - 1.2 ) / 0.22 }, () => kit.at( at, () => {

		kit.with( { mat: 'dark' }, () => { kit.lathe( [ [ - 0.01, 0.165 ], [ 0.016, 0.165 ], [ 0.02, 0.155 ], [ 0.02, 0.135 ], [ 0.045, 0.13 ], [ 0.05, 0.12 ], [ 0.05, 0.08 ] ], { axis: 'y', lod: 2, crease: 30 } ); kit.boltRing( [ 0, 0.018, 0 ], UP, 0.15, 12, 0.008 ); } );
		// lower at the back, all corners cut, window leaning back a little
		const lo = [ [ - 0.115, - 0.105 ], [ 0.115, - 0.105 ], [ 0.12, 0.05 ], [ 0.07, 0.115 ], [ - 0.07, 0.115 ], [ - 0.12, 0.05 ] ], hi = [ [ - 0.095, - 0.075 ], [ 0.095, - 0.075 ], [ 0.095, 0.03 ], [ 0.05, 0.07 ], [ - 0.05, 0.07 ], [ - 0.095, 0.03 ] ];
		kit.loft( lo.map( ( [ x, z ] ) => [ x, 0.03, z ] ), hi.map( ( [ x, z ] ) => [ x, z > 0 ? 0.175 : 0.215, z ] ), { bevel: 0.008, lod: 3 } );
		kit.stand( [ 0, 0.13, - 0.0935 ], unit( [ 0, 0.16, - 1 ] ), () => { kit.window( 0.13, 0.1, { rim: 0.018, deep: 0.024, mat: 'dark' } ); }, UP );
		kit.at( [ 0, 0.222, - 0.075 ], { pitch: 0.7 }, () => { kit.box( [ - 0.09, - 0.006, - 0.085 ], [ 0.09, 0.008, 0 ], { mat: 'dark', bevel: 0.004, lod: 1 } ); for ( const x of [ - 0.05, 0.05 ] ) kit.box( [ x - 0.012, 0.004, - 0.07 ], [ x + 0.012, 0.018, 0.0 ], { mat: 'dark', bevel: 0.003, lod: 0 } ); } );
		kit.stand( [ 0.05, 0.12, 0.094 ], unit( [ 0, 0.3, 1 ] ), () => { kit.lathe( [ [ - 0.01, 0.026 ], [ 0.008, 0.026 ], [ 0.01, 0 ] ], { axis: 'y', mat: 'dark', lod: 0 } ); kit.box( [ - 0.085, 0, - 0.03 ], [ - 0.045, 0.008, 0.035 ], { mat: 'dark', bevel: 0.002, lod: 0 } ); }, UP );

	} ) ) );
	kit.stump( id, () => kit.at( at, () => { kit.lathe( [ [ - 0.005, 0.17 ], [ 0.016, 0.165 ], [ 0.02, 0.13 ], [ - 0.01, 0.122 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.003, 0.125 ], [ 0.003, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } ); wires( kit, [ 0.02, 0.0, 0.02 ], [ 0.3, 1, 0.2 ], { n: 4, long: 0.16, seed: 9 + s } ); } ) );

}

/** Behind the turret: the recess with the drum of the search radar, two sheet boxes below it. */
function rear( kit ) {

	kit.on( 'turret', () => {

		// drum of the drive, tapering, with a flat lip that sticks out to the rear
		kit.at( [ 0, 0, 2.05 ], () => { kit.lathe( [ [ 0.92, 0 ], [ 0.92, 0.155 ], [ 0.94, 0.178 ], [ 1.2, 0.222 ], [ 1.262, 0.25 ], [ 1.3, 0.262 ], [ 1.31, 0.252 ], [ 1.31, 0 ] ], { axis: 'y', lod: 3, crease: 34, cell: 0.2 } ); } );
		kit.prism( 'y', [ [ - 0.2, 2.1 ], [ - 0.11, 2.4 ], [ 0.11, 2.4 ], [ 0.2, 2.1 ] ].reverse(), 1.262, 1.302, { bevel: 0.012, lod: 2 } );
		kit.box( [ - 0.27, 1.15, 1.79 ], [ 0.27, 1.2, 2.0 ], { bevel: 0.008, lod: 1, mat: 'crown' } );
		// cheeks: bolts in a row, straps
		kit.both( () => { kit.boltRow( [ 0.34, 0.45, 2.1 ], [ 0.34, 1.08, 2.1 ], 5, AFT, 0.0115 ); kit.boltRow( [ 0.66, 0.78, 2.1 ], [ 0.66, 1.08, 2.1 ], 3, AFT, 0.0115 ); kit.box( [ 0.47, 0.74, 2.095 ], [ 0.6, 1.0, 2.13 ], { bevel: 0.008, lod: 2 } ); } );
		const bin = ( s, fn ) => kit.piece( 'bins', () => kit.with( { mat: 'paint', flex: p => ( p[ 2 ] - 2.14 ) / 0.5 }, fn ) );
		bin( 1, () => {

			kit.both( () => {

				kit.box( [ 0.018, 0.2, 2.12 ], [ 0.62, 0.7, 2.58 ], { bevel: 0.01, lod: 3, cell: 0.2 } ); kit.box( [ 0.014, 0.655, 2.118 ], [ 0.626, 0.706, 2.586 ], { bevel: 0.008, lod: 1, cell: 0.4 } );
				kit.at( [ 0.32, 0.706, 2.35 ], () => holes( kit, 0.5, 0.36, { pitch: 0.027, r: 0.0085 } ) );
				for ( const x of [ 0.17, 0.47 ] ) kit.stand( [ x, 0.63, 2.58 ], AFT, () => latch( kit ), UP );
				kit.tube( [ [ 0.622, 0.24, 2.16 ], [ 0.622, 0.62, 2.16 ], [ 0.622, 0.62, 2.54 ], [ 0.622, 0.24, 2.54 ] ], 0.005, { closed: true, seg: 4, lod: 0 } );

			} );
			// smaller one hung on the left side of it, with a round pressed badge
			kit.box( [ - 0.77, 0.2, 2.16 ], [ - 0.615, 0.6, 2.52 ], { bevel: 0.009, lod: 3 } ); kit.box( [ - 0.776, 0.565, 2.152 ], [ - 0.612, 0.606, 2.528 ], { bevel: 0.006, lod: 1 } ); kit.box( [ - 0.72, 0.6, 2.3 ], [ - 0.68, 0.63, 2.36 ], { mat: 'dark', bevel: 0.004, lod: 0 } );
			kit.stand( [ - 0.77, 0.41, 2.34 ], [ - 1, 0, 0 ], () => { kit.lathe( [ [ 0, 0.058 ], [ 0.007, 0.056 ], [ 0.007, 0.046 ], [ 0.003, 0.044 ], [ 0.003, 0.02 ], [ 0.007, 0.018 ], [ 0.007, 0 ] ], { axis: 'y', lod: 0 } ); kit.boltRing( [ 0, 0, 0 ], UP, 0.074, 4, 0.006, { phase: Math.PI / 4 } ); }, UP );

		} );
		kit.stump( 'bins', () => { feet( kit, [ [ - 0.5, 0.26, 2.1 ], [ - 0.1, 0.24, 2.1 ], [ 0.12, 0.24, 2.1 ], [ 0.52, 0.26, 2.1 ], [ - 0.52, 0.66, 2.1 ], [ 0.5, 0.67, 2.1 ] ], AFT ); ragged( kit, [ - 0.6, 0.22, 2.1 ], [ 0.6, 0.22, 2.1 ], AFT, [ 0, - 0.4, 0 ], { deep: 0.09, n: 12, seed: 21, mat: 'paint' } ); } );

	} );

}

/** Search radar: goes round once a second. A spoon of sheet, bent both ways, its hollow side towards the horn; the wave guide comes up in an arc behind it. */
function searchRadar( kit ) {

	kit.bone( 'radar', { frame: 'turret', kind: 'spin', axis: UP, rpm: 60, at: [ 0, 1.31, 2.05 ], stops: [ 'radar', 'power_unit' ] } );
	kit.on( 'radar', () => kit.at( [ 0, 0, 2.05 ], () => kit.with( { mat: 'gun' }, () => {

		kit.lathe( [ [ 1.31, 0 ], [ 1.31, 0.2 ], [ 1.318, 0.205 ], [ 1.342, 0.205 ], [ 1.35, 0.196 ], [ 1.35, 0 ] ], { axis: 'y', lod: 3 } ); kit.boltRing( [ 0, 1.35, 0 ], UP, 0.17, 12, 0.011 );
		kit.box( [ - 0.09, 1.345, - 0.095 ], [ 0.09, 1.525, 0.09 ], { bevel: 0.01, lod: 3 } ); for ( const s of [ - 1, 1 ] ) for ( const y of [ 1.37, 1.5 ] ) for ( const z of [ - 0.075, 0.07 ] ) kit.bolt( [ s * 0.09, y, z ], [ s, 0, 0 ], 0.0085 );

	} ) ) );
	kit.piece( 'search_radar', () => 0 );
	kit.on( 'radar', () => kit.at( [ 0, 0, 2.05 ], () => kit.with( { mat: 'gun' }, () => {

		// two legs that lean apart, up to the back of the dish
		for ( const x of [ - 1, 1 ] ) kit.loft( [ [ x * 0.055 - 0.022, 1.35, - 0.13 ], [ x * 0.055 + 0.022, 1.35, - 0.13 ], [ x * 0.055 + 0.022, 1.35, - 0.075 ], [ x * 0.055 - 0.022, 1.35, - 0.075 ] ], [ [ x * 0.13 - 0.02, 1.78, - 0.205 ], [ x * 0.13 + 0.02, 1.78, - 0.205 ], [ x * 0.13 + 0.02, 1.78, - 0.125 ], [ x * 0.13 - 0.02, 1.78, - 0.125 ] ], { bevel: 0.006, lod: 2 } );
		// middle line and ends of the dish as seen from the side
		const mid = y => y > 1.86 ? - 0.215 + ( y - 1.86 ) ** 2 * 1.08 : - 0.215 + ( 1.86 - y ) ** 2 * 1.9, end = y => 0.135 + ( y - 2.04 ) ** 2 * 0.45;
		const at = ( u, v, d ) => { const t = u * 2 - 1, a = t * ( 1.35 - 0.35 * t * t ), b = v * 2 - 1, x = a * 0.775, y = 2.035 + b * ( 0.17 + Math.sqrt( Math.max( 0, 0.04 - Math.max( 0, Math.abs( x ) - 0.575 ) ** 2 ) ) ), k = Math.abs( a ) ** 2.1; return [ x, y, mid( y ) + ( end( y ) - mid( y ) ) * k + d ]; };          // corners rounded with 20 cm
		kit.skin( ( u, v ) => at( 1 - u, v, 0 ), [ 34, 12 ], 1.2, { lod: 3 } ); kit.skin( ( u, v ) => at( u, v, 0.02 ), [ 34, 12 ], 1.2, { lod: 3 } );
		const rim = []; for ( let i = 0; i < 80; i ++ ) { const t = i / 20, k = Math.floor( t ), f = t - k; rim.push( at( ...[ [ f, 0 ], [ 1, f ], [ 1 - f, 1 ], [ 0, 1 - f ] ][ k ], 0.01 ) ); } kit.tube( rim, 0.0155, { closed: true, seg: 6, lod: 2 } );
		// red ring with a bar on its back: keep off
		kit.stand( [ 0.12, 2.17, mid( 2.17 ) + 0.011 ], unit( [ 0, 0.66, - 1 ] ), () => { ring( kit, 0.05, 0.012, 'red' ); kit.stroke( [ [ - 0.034, - 0.034 ], [ 0.034, 0.034 ] ], 0.012, { mat: 'red', lod: 1 } ); }, UP );
		// horn in front of the hollow side, wave guide in a wide arc from the block
		kit.at( [ 0, 1.79, 0.25 ], { pitch: - 0.16 }, () => { kit.box( [ - 0.17, - 0.155, - 0.02 ], [ 0.17, 0.155, 0.0 ], { bevel: 0.004, lod: 2 } ); kit.loft( [ [ - 0.14, 0.11, 0.0 ], [ 0.14, 0.11, 0.0 ], [ 0.14, - 0.11, 0.0 ], [ - 0.14, - 0.11, 0.0 ] ], [ [ - 0.045, 0.05, 0.11 ], [ 0.045, 0.05, 0.11 ], [ 0.045, - 0.05, 0.11 ], [ - 0.045, - 0.05, 0.11 ] ], { bevel: 0.004, lod: 2 } ); kit.box( [ - 0.05, - 0.06, 0.1 ], [ 0.05, 0.055, 0.21 ], { bevel: 0.006, lod: 2 } ); kit.boltRing( [ 0, 0, 0.0 ], AFT, 0.14, 8, 0.007 ); } );
		kit.tube( [ [ 0, 1.44, 0.08 ], [ 0, 1.445, 0.2 ], [ 0, 1.5, 0.345 ], [ 0, 1.62, 0.405 ], [ 0, 1.75, 0.405 ] ], 0.046, { round: 0.13, seg: 10, lod: 3 } ); kit.lathe( [ [ 1.69, 0.044 ], [ 1.69, 0.058 ], [ 1.715, 0.058 ], [ 1.715, 0.044 ] ], { axis: 'y', lod: 0 } );
		// second antenna on top: which side are you on?
		kit.at( [ 0, 2.38, 0.07 ], () => kit.lathe( [ [ 0, 0.02 ], [ 0.05, 0.02 ], [ 0.055, 0.075 ], [ 0.064, 0.075 ], [ 0.07, 0.022 ], [ 0.15, 0.02 ], [ 0.152, 0 ] ], { axis: 'y', lod: 1, crease: 30 } ) );

	} ) ) );
	kit.piece( 'search_radar', { bones: [ 'radar' ] } );
	kit.on( 'turret', () => kit.stump( 'search_radar', () => kit.at( [ 0, 1.31, 2.05 ], () => { kit.lathe( [ [ - 0.005, 0.21 ], [ 0.018, 0.205 ], [ 0.022, 0.16 ], [ 0.004, 0.15 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.006, 0.155 ], [ 0.006, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } ); kit.boltRing( [ 0, 0.02, 0 ], UP, 0.182, 9, 0.011, { mat: 'steel' } ); wires( kit, [ 0, 0.0, 0 ], [ 0.2, 1, 0.3 ], { n: 5, long: 0.24, seed: 13 } ); kit.tube( [ [ 0.05, 0, 0.05 ], [ 0.06, 0.09, 0.09 ], [ 0.03, 0.13, 0.17 ] ], 0.034, { mat: 'dark', seg: 8, round: 0.05, lod: 1 } ); } ) ) );

}

/** Tracking radar: a fork that turns on the round shelf, two drums with domed covers, the dish between them. A box with the laser rides on top. */
function trackRadar( kit ) {

	kit.on( 'tracker', () => {

		// ring on the shelf and the front wall of the fork, black
		kit.with( { mat: 'dark' }, () => { kit.lathe( [ [ - 0.37, 0.24 ], [ - 0.37, 0.345 ], [ - 0.335, 0.345 ], [ - 0.325, 0.335 ], [ - 0.325, 0 ] ], { axis: 'y', lod: 2 } ); } ); kit.prism( 'x', [ [ - 0.3, - 0.4 ], [ 0.25, - 0.4 ], [ 0.2, 0 ], [ - 0.28, - 0.1 ] ], - 0.28, 0.28, { mat: 'dark', from: 3, lod: 3, bevel: 0 } );
		const o = Array.from( { length: 11 }, ( _, i ) => { const a = ( - 65 + i * 13 ) * Math.PI / 180; return [ Math.sin( a ) * 0.33, - Math.cos( a ) * 0.33 ]; } );
		kit.with( { mat: 'dark' }, () => { kit.polys( [ ...o.slice( 0, - 1 ).map( ( a, i ) => { const b = o[ i + 1 ], h = p => - 0.13 + 0.05 * ( p[ 0 ] / 0.3 ) ** 2; return { v: [ [ b[ 0 ], - 0.335, b[ 1 ] ], [ a[ 0 ], - 0.335, a[ 1 ] ], [ a[ 0 ], h( a ), a[ 1 ] ], [ b[ 0 ], h( b ), b[ 1 ] ] ] }; } ), ...o.slice( 0, - 1 ).map( ( a, i ) => { const b = o[ i + 1 ], h = p => - 0.13 + 0.05 * ( p[ 0 ] / 0.3 ) ** 2; return { v: [ [ a[ 0 ], h( a ), a[ 1 ] ], [ a[ 0 ] * 0.92, h( a ), a[ 1 ] * 0.92 ], [ b[ 0 ] * 0.92, h( b ), b[ 1 ] * 0.92 ], [ b[ 0 ], h( b ), b[ 1 ] ] ].reverse() }; } ) ], { bevel: 0, cell: 0, smooth: 30, lod: 3 } ); } );
		kit.both( () => {

			// cheek of the fork, drum, domed cover held by four screws
			kit.prism( 'x', [ [ - 0.2, - 0.33 ], [ 0.2, - 0.33 ], [ 0.23, - 0.1 ], [ 0.2, 0.1 ], [ - 0.2, 0.1 ], [ - 0.23, - 0.1 ] ], 0.17, 0.3, { mat: 'dark', bevel: 0.01, lod: 2 } );
			kit.lathe( [ [ 0.165, 0 ], [ 0.165, 0.215 ], [ 0.175, 0.232 ], [ 0.335, 0.236 ], [ 0.345, 0.246 ], [ 0.372, 0.246 ], [ 0.382, 0.236 ], [ 0.41, 0.17 ], [ 0.424, 0.09 ], [ 0.427, 0 ] ], { axis: 'x', crease: 24, lod: 3, cell: 0.14 } );
			for ( const a of [ 0.7, 2.3, 3.9, 5.5 ] ) kit.bolt( [ 0.384, Math.cos( a ) * 0.222, Math.sin( a ) * 0.222 ], OUT, 0.012 );
			kit.stand( [ 0.24, - 0.24, - 0.222 ], unit( [ 0.7, 0, - 0.75 ] ), () => { kit.box( [ - 0.07, 0, - 0.055 ], [ 0.07, 0.008, 0.055 ], { mat: 'dark', bevel: 0.003, lod: 0 } ); for ( const x of [ - 0.055, 0.055 ] ) for ( const z of [ - 0.04, 0.04 ] ) kit.bolt( [ x, 0.008, z ], UP, 0.0065 ); }, UP );

		} );

	} );
	kit.on( 'tracker_gun', () => {

		kit.lathe( [ [ - 0.163, 0 ], [ - 0.163, 0.196 ], [ - 0.155, 0.202 ], [ 0.155, 0.202 ], [ 0.163, 0.196 ], [ 0.163, 0 ] ], { axis: 'x', mat: 'dark', lod: 2, cell: 0.2 } );
		// the dish: a shallow cone behind, a rim, a dome of fibre glass in front
		kit.lathe( [ [ - 0.1, 0.1 ], [ - 0.18, 0.12 ], [ - 0.225, 0.2 ], [ - 0.262, 0.288 ], [ - 0.27, 0.3 ], [ - 0.298, 0.302 ], [ - 0.304, 0.297 ] ], { mat: 'dark', crease: 26, lod: 3 } );
		kit.lathe( Array.from( { length: 9 }, ( _, i ) => { const t = i / 8 * Math.PI / 2; return [ - 0.303 - 0.098 * Math.sin( t ), 0.296 * Math.cos( t ) ]; } ), { crease: 60, face: - 1, lod: 3, cell: 0.12, mat: 'mesh' } );
		for ( let i = 0; i < 12; i ++ ) { const a = i / 12 * Math.PI * 2; kit.bolt( [ Math.sin( a ) * 0.302, Math.cos( a ) * 0.302, - 0.285 ], [ Math.sin( a ), Math.cos( a ), 0 ], 0.007 ); }
		// laser range finder on top: cast box with cooling ribs, a small junction box and its lead
		kit.loft( [ [ - 0.135, 0.17, - 0.15 ], [ 0.135, 0.17, - 0.15 ], [ 0.135, 0.17, 0.17 ], [ - 0.135, 0.17, 0.17 ] ], [ [ - 0.115, 0.315, - 0.13 ], [ 0.115, 0.315, - 0.13 ], [ 0.105, 0.3, 0.14 ], [ - 0.105, 0.3, 0.14 ] ], { bevel: 0.02, lod: 3 } );
		for ( let i = 0; i < 9; i ++ ) kit.box( [ - 0.1 + i * 0.025 - 0.0045, 0.29, - 0.1 ], [ - 0.1 + i * 0.025 + 0.0045, 0.328 - 0.0012 * Math.abs( i - 4 ), 0.11 ], { bevel: 0.002, cell: 0, lod: 0 } );
		kit.stand( [ 0, 0.25, - 0.1445 ], unit( [ 0, 0.13, - 1 ] ), () => { for ( const x of [ - 0.055, 0.055 ] ) kit.at( [ x, 0, 0 ], () => { kit.lathe( [ [ 0, 0.036 ], [ 0.014, 0.036 ], [ 0.016, 0.028 ], [ 0.008, 0.026 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.lathe( [ [ 0.008, 0.027 ], [ 0.01, 0 ] ], { axis: 'y', mat: 'glass', face: 1, lod: 1 } ); } ); }, UP );
		kit.box( [ 0.13, 0.2, - 0.13 ], [ 0.19, 0.24, 0.02 ], { bevel: 0.006, lod: 1 } ); kit.tube( [ [ 0.16, 0.22, - 0.13 ], [ 0.15, 0.2, - 0.19 ], [ 0.1, 0.17, - 0.21 ] ], 0.01, { mat: 'black', round: 0.03, seg: 6, lod: 0 } );

	} );
	kit.piece( 'track_radar', { frames: [ 'tracker', 'tracker_gun' ] } );
	kit.on( 'turret', () => kit.stump( 'track_radar', () => kit.at( [ 0, 0.368, - 1.7 ], () => { kit.lathe( [ [ 0, 0.34 ], [ 0.02, 0.335 ], [ 0.024, 0.27 ], [ 0.004, 0.26 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.004, 0.265 ], [ 0.004, 0 ] ], { axis: 'y', mat: 'inside', face: 1, lod: 2 } ); kit.boltRing( [ 0, 0.022, 0 ], UP, 0.302, 14, 0.012, { mat: 'steel' } ); wires( kit, [ 0, 0.01, 0.05 ], [ 0.1, 1, - 0.4 ], { n: 6, long: 0.26, seed: 31 } ); ragged( kit, [ - 0.22, 0.02, - 0.2 ], [ 0.22, 0.02, - 0.2 ], UP, [ 0, 0, - 0.4 ], { deep: 0.12, n: 7, seed: 9, mat: 'dark' } ); } ) ) );

}

// ---------------------------------------------------------------- guns

function guns( kit ) {

	const F = 'turret_gun';
	kit.on( F, () => {

		kit.armour( p => /^gunbox/.test( p.id ), { bevel: 0.012, cell: 0.2, lod: 3, matOf: p => /inner|floor|low/.test( p.id ) ? 'under' : 'paint' } );
		kit.both( () => housing( kit ) );

	} );
	for ( const s of [ 1, - 1 ] ) {

		const k = lr( s ), bone = 'barrel_' + k, tube = 'tube_' + k; kit.bone( bone, { frame: F, kind: 'recoil', weapon: 'kda', muzzle: s > 0 ? 0 : 1, stroke: 0.05, rise: 0.02, home: 0.09 } );
		kit.on( F, () => kit.mirrored( s, () => { kit.piece( tube, () => nose( kit ) ); kit.stump( tube, () => { kit.at( [ 0.92, 0, - 0.65 ], () => { kit.lathe( [ [ - 0.012, 0.085 ], [ - 0.012, 0 ] ], { face: - 1, mat: 'inside', lod: 2 } ); kit.lathe( [ [ 0.0, 0.1 ], [ - 0.03, 0.098 ], [ - 0.034, 0.075 ], [ 0.0, 0.07 ] ], { mat: 'dark', lod: 2 } ); kit.lathe( [ [ - 0.01, 0.05 ], [ - 0.11, 0.045 ], [ - 0.13, 0.03 ], [ - 0.06, 0.022 ] ], { mat: 'steel', soot: 0.6, lod: 1 } ); ragged( kit, [ - 0.1, 0.08, - 0.01 ], [ 0.1, 0.08, - 0.01 ], FORE, [ 0, 0.5, 0 ], { deep: 0.12, n: 6, seed: 17 + s, mat: 'paint' } ); wires( kit, [ 0.07, - 0.05, - 0.02 ], [ 0.2, 0.1, - 1 ], { n: 3, long: 0.2, seed: 6 + s } ); } ); } ); } ) );
		kit.on( bone, () => kit.mirrored( s, () => kit.with( { mat: 'gun', heat: { barrel: p => 1.05 + p[ 2 ] * 0.16 } }, () => kit.at( [ 0.92, 0, 0 ], () => barrel( kit ) ) ) ) );
		kit.piece( tube, { bones: [ bone ] } );
		kit.on( F, () => kit.hot( 'barrel', [ s * 0.92, 0, - 0.9 ], 0.3, 0.45, 0.45 ) );

	}

}

/** Green block that runs from the housing to the root of the barrel. */
function nose( kit ) {

	kit.with( { flex: p => ( - 0.65 - p[ 2 ] ) / 1.6 }, () => {

		const q = ( a, b, up, c ) => [ [ a, - b + c ], [ a, up - c ], [ a - c, up ], [ - a + c, up ], [ - a, up - c ], [ - a, - b + c ], [ - a + c, - b ], [ a - c, - b ] ], x = 0.92;
		kit.loft( q( 0.096, 0.088, 0.088, 0.03 ).map( ( [ u, v ] ) => [ x + u, v, - 1.25 ] ).reverse(), q( 0.142, 0.135, 0.142, 0.03 ).map( ( [ u, v ] ) => [ x + u, v, - 0.62 ] ).reverse(), { bevel: 0.01, lod: 3 } );
		kit.at( [ x, 0, 0 ], () => { kit.lathe( [ [ - 1.24, 0.077 ], [ - 1.262, 0.077 ], [ - 1.268, 0.066 ], [ - 1.25, 0.056 ] ], { mat: 'dark', lod: 1 } ); for ( const y of [ - 0.05, 0.05 ] ) for ( const z of [ - 0.75, - 1.12 ] ) kit.bolt( [ 0.115 + ( z + 0.95 ) * - 0.09 * - 1, y, z ], OUT, 0.009 ); } );

	} );

}

/** What is fixed to the housing of a gun: hinges, latches, the opening over the feed, the seams of its plates, lifting rings. Written for the right one. */
function housing( kit ) {

	const A = [ 0.894, 0.43, - 0.032 ], B = [ 1.256, 0.24, - 0.501 ], C = [ 1.171, 0.285, 0.43 ], D = [ 1.39, 0.17, - 0.33 ], E = [ 1.39, 0.17, 0.15 ];
	welds( kit, 0.007, [ [ A, B ], [ A, C ], [ B, D ], [ C, E ], [ D, E ], [ [ 1.14, 0.18, - 0.65 ], [ 1.14, - 0.2, - 0.65 ] ], [ D, [ 1.39, - 0.1, - 0.33 ] ], [ E, [ 1.39, - 0.1, 0.15 ] ], [ [ 1.39, - 0.1, - 0.33 ], [ 1.39, - 0.1, 0.15 ] ] ], { seg: 4 } );
	const LID = unit( [ 0.463, 0.886, 0 ] ), lid = ( x, z, fn, ahead = [ - 1, 0, 0 ] ) => kit.stand( [ x, 0.17 + ( 1.39 - x ) * 0.5228, z ], LID, fn, ahead );
	// raised cover over the feed with an opening: rollers and links of the belt show
	lid( 1.06, - 0.02, () => {

		const w = 0.105, l = 0.115; kit.box( [ - 0.23, - 0.004, - l - 0.03 ], [ - w, 0.026, l + 0.03 ], { bevel: 0.006, lod: 2 } ); kit.box( [ w, - 0.004, - l - 0.03 ], [ 0.23, 0.026, l + 0.03 ], { bevel: 0.006, lod: 2 } );
		kit.box( [ - w, 0.001, - l ], [ w, 0.004, l ], { mat: 'inside', bevel: 0, open: [ 'bottom' ], lod: 1 } );
		kit.with( { mat: 'steel' }, () => { for ( const x of [ - 0.05, 0.05 ] ) kit.at( [ x, 0.004, 0.01 ], () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 0.042 ], [ 0.02, 0.042 ], [ 0.02, 0 ] ], { axis: 'x', lod: 1, seg: 14 } ) ); kit.box( [ - 0.08, 0.003, - 0.1 ], [ 0.08, 0.018, - 0.045 ], { bevel: 0.004, lod: 1 } ); kit.box( [ - 0.022, 0.012, - 0.09 ], [ 0.022, 0.036, - 0.02 ], { bevel: 0.004, lod: 0 } ); kit.box( [ - 0.095, 0.003, 0.07 ], [ 0.095, 0.012, 0.1 ], { bevel: 0.003, lod: 0 } ); for ( const x of [ - 0.08, 0.08 ] ) kit.rod( [ x - 0.018, 0.022, - 0.1 ], [ x + 0.018, 0.022, - 0.1 ], 0.008, { seg: 8, lod: 0 } ); } );

	} );
	// door in the outer front corner: piano hinge above, two latches; the panel outside has two more
	const BOW = unit( [ 0.788, 0, - 0.616 ] ), TAIL = unit( [ 0.788, 0, 0.616 ] );
	kit.stand( [ 1.265, - 0.01, - 0.49 ], BOW, () => { kit.box( [ - 0.17, 0, - 0.12 ], [ 0.17, 0.008, 0.13 ], { bevel: 0.003, lod: 1 } ); kit.hinge( [ - 0.17, 0.01, - 0.125 ], [ 0.17, 0.01, - 0.125 ], 0.009, 5 ); for ( const x of [ - 0.1, 0.1 ] ) kit.at( [ x, 0.008, 0.095 ], () => latch( kit ) ); }, UP );
	kit.stand( [ 1.391, 0.035, - 0.09 ], OUT, () => { kit.box( [ - 0.215, 0, - 0.115 ], [ 0.215, 0.007, 0.115 ], { bevel: 0.003, lod: 1 } ); for ( const x of [ - 0.16, 0.16 ] ) kit.at( [ x, 0.007, 0.075 ], () => latch( kit ) ); kit.handle( [ - 0.04, 0.007, - 0.03 ], [ 0.04, 0.007, - 0.03 ], [ 0, 0.028, 0 ], 0.007 ); }, UP );
	kit.stand( [ 1.25, 0.04, 0.33 ], TAIL, () => { kit.box( [ - 0.13, 0, - 0.09 ], [ 0.13, 0.007, 0.1 ], { bevel: 0.003, lod: 1 } ); kit.hinge( [ - 0.135, 0.01, - 0.08 ], [ - 0.135, 0.01, 0.09 ], 0.009, 4 ); kit.at( [ 0.1, 0.007, 0.0 ], { yaw: Math.PI / 2 }, () => latch( kit ) ); }, UP );
	// catches along the lower edge, rings, bolts
	for ( const z of [ - 0.24, 0.06 ] ) kit.box( [ 1.375, - 0.125, z - 0.02 ], [ 1.4, - 0.075, z + 0.02 ], { bevel: 0.004, lod: 0, mat: 'steel' } );
	kit.eye( [ 1.31, 0.212, - 0.36 ], LID, 0.024, 0.007, FORE, { lod: 0 } ); kit.eye( [ 1.31, 0.212, 0.2 ], LID, 0.024, 0.007, FORE, { lod: 0 } );
	kit.rod( [ 1.375, 0.188, - 0.3 ], [ 1.27, 0.243, - 0.3 ], 0.009, { mat: 'steel', seg: 6, lod: 0 } ); kit.rod( [ 1.375, 0.188, 0.14 ], [ 1.27, 0.243, 0.14 ], 0.009, { mat: 'steel', seg: 6, lod: 0 } );
	kit.stand( [ 0.867, 0.06, 0.7 ], AFT, () => { kit.box( [ - 0.07, 0, - 0.11 ], [ 0.07, 0.01, 0.11 ], { bevel: 0.003, lod: 1 } ); for ( const x of [ - 0.05, 0.05 ] ) for ( const z of [ - 0.09, 0.09 ] ) kit.bolt( [ x, 0.01, z ], UP, 0.0085 ); }, UP );
	// chute of the empty cases below, hinge bar over the front edge
	kit.prism( 'x', [ [ 0.02, - 0.3 ], [ 0.34, - 0.3 ], [ 0.29, - 0.375 ], [ 0.08, - 0.375 ] ], 0.84, 1.08, { bevel: 0.008, lod: 2, mat: 'dark' } );
	kit.rod( [ 0.8, 0.192, - 0.648 ], [ 1.12, 0.192, - 0.648 ], 0.0105, { mat: 'dark', seg: 8, lod: 0 } );

}

/** 35 mm KDA: tube with a ribbed sleeve at its root, the lead of the coils beside it in clamps, and at the muzzle the cage with the two coils that measure every round. */
function barrel( kit ) {

	const tip = - 4.1, z1 = - 3.84;
	kit.barrel( [ [ - 0.6, 0.06 ], [ - 1.95, 0.056 ], [ - 1.99, 0.043 ], [ - 2.9, 0.039 ], [ z1, 0.035 ] ], 0.0175, { seg: 14 } );
	for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * Math.PI * 2; kit.rod( [ Math.cos( a ) * 0.057, Math.sin( a ) * 0.057, - 1.27 ], [ Math.cos( a ) * 0.054, Math.sin( a ) * 0.054, - 1.93 ], 0.009, { seg: 4, lod: 0 } ); }
	// lead and its clamps
	const [ cx, cy ] = [ 0.042, - 0.045 ]; kit.tube( [ [ cx, cy, - 1.22 ], [ cx, cy, - 3.5 ] ], 0.017, { seg: 8, lod: 2 } );
	for ( const [ z, r ] of [ [ - 1.62, 0.064 ], [ - 2.02, 0.049 ], [ - 2.78, 0.045 ], [ - 3.42, 0.042 ] ] ) { kit.lathe( [ [ z + 0.03, r - 0.006 ], [ z + 0.028, r + 0.006 ], [ z - 0.028, r + 0.006 ], [ z - 0.03, r - 0.006 ] ], { lod: 1, seg: 14 } ); kit.at( [ cx * 0.95, cy * 0.95, z ], { roll: - 0.81 }, () => kit.box( [ - 0.028, - 0.024, - 0.026 ], [ 0.028, 0.028, 0.026 ], { bevel: 0.004, cell: 0, lod: 1 } ) ); }
	kit.tube( [ [ cx, cy, - 3.5 ], [ cx + 0.012, cy - 0.006, - 3.58 ], [ cx + 0.004, cy - 0.012, - 3.68 ], [ 0.05, - 0.052, - 3.78 ] ], 0.0095, { mat: 'steel', round: 0.05, seg: 6, lod: 1 } );
	// collar, six arms bent outwards, two rings with a coil each, arms standing out in front
	kit.lathe( [ [ z1 + 0.13, 0.038 ], [ z1 + 0.126, 0.05 ], [ z1 + 0.03, 0.052 ], [ z1 + 0.02, 0.066 ], [ z1 - 0.008, 0.068 ], [ z1 - 0.012, 0.03 ] ], { lod: 2, crease: 30, seg: 16 } );
	for ( let i = 0; i < 6; i ++ ) { const a = ( i + 0.5 ) / 6 * Math.PI * 2, c = Math.cos( a ), s = Math.sin( a ), p = ( r, z ) => [ c * r, s * r, z ]; kit.tube( [ p( 0.06, z1 + 0.012 ), p( 0.079, z1 - 0.022 ), p( 0.081, tip ) ], 0.0135, { seg: 6, lod: 1 } ); }
	for ( const [ a, b ] of [ [ - 3.93, - 3.972 ], [ - 4.022, - 4.064 ] ] ) kit.lathe( [ [ a, 0.066 ], [ a, 0.09 ], [ a - 0.004, 0.092 ], [ b + 0.004, 0.092 ], [ b, 0.09 ], [ b, 0.066 ], [ a, 0.066 ] ], { lod: 1, crease: 30, seg: 18 } );
	// far away the cage is a plain sleeve
	kit.lathe( [ [ z1, 0.05 ], [ z1 - 0.03, 0.085 ], [ tip + 0.02, 0.088 ], [ tip + 0.02, 0 ] ], { from: 2, lod: 3 } );

}

// ---------------------------------------------------------------- loose load

function stowage( kit ) {

	for ( const [ s, L ] of [ [ - 1, 2.4 ], [ 1, 2.3 ] ] ) { const n = 'whip_' + lr( s ), at = [ s * 0.875, 0.62, 1.53 ]; kit.bone( n, { frame: 'turret', kind: 'sway', at, length: L, stiff: 7.5 } ); whip( kit, n, at, L ); kit.piece( 'aerial_' + lr( s ), { bones: [ n ] } ); }
	kit.on( 'hull', () => {

		// two tow ropes lie along the edges of the deck, their eyes hang over the stern in a loop
		const rope = pts => kit.with( { mat: 'steel' }, () => { kit.tube( pts, 0.021, { round: 0.14, seg: 6, lod: 2 } ); for ( const [ a, b ] of [ [ pts[ 0 ], pts[ 1 ] ], [ pts[ pts.length - 1 ], pts[ pts.length - 2 ] ] ] ) { const d = unit( sub( a, b ) ), w = unit( cross( d, [ 0.13, 0.97, 0.2 ] ) ), c = mad( a, d, 0.066 ); kit.rod( mad( a, d, - 0.16 ), a, 0.032, { seg: 8, lod: 1 } ); kit.tube( Array.from( { length: 9 }, ( _, i ) => { const t = i / 9 * Math.PI * 2; return add( c, add( mul( d, Math.cos( t ) * 0.072 ), mul( w, Math.sin( t ) * 0.05 ) ) ); } ), 0.019, { closed: true, seg: 6, lod: 1 } ); } } );
		kit.variant( 2, k => { for ( const s of [ - 1, 1 ] ) rope( k ? [ [ s * 1.03, 1.77, 1.5 ], [ s * 1.04, 1.765, 2.6 ], [ s * 0.99, 1.765, 3.36 ], [ s * 0.6, 1.765, 3.46 ], [ s * 0.2, 1.765, 3.44 ] ] : [ [ s * 1.03, 1.77, 1.9 ], [ s * 1.045, 1.765, 2.7 ], [ s * 1.02, 1.765, 3.45 ], [ s * 1.0, 1.73, 3.72 ], [ s * 0.98, 1.4, 3.84 ], [ s * 0.93, 1.16, 3.72 ] ] ); for ( const s of [ - 1, 1 ] ) for ( const z of [ 2.2, 3.1 ] ) kit.box( [ s * 1.0 - 0.014, 1.738, z - 0.02 ], [ s * 1.075 + 0.014, 1.79, z + 0.02 ], { mat: 'dark', bevel: 0.005, lod: 0 } ); }, [ 0.5, 0.5 ] );

	} );
	kit.on( 'turret', () => {

		// two transport cases behind the hatch, or a rolled tarpaulin
		kit.variant( 3, k => {

			if ( k === 0 ) kit.at( [ - 0.26, 1.2, 1.1 ], () => { for ( const [ z, l ] of [ [ - 0.17, 0.42 ], [ 0.29, 0.44 ] ] ) kit.at( [ 0, 0, z ], () => { kit.box( [ - 0.24, 0.01, - l / 2 ], [ 0.24, 0.31, l / 2 ], { bevel: 0.014, lod: 2 } ); kit.box( [ - 0.246, 0.255, - l / 2 - 0.006 ], [ 0.246, 0.325, l / 2 + 0.006 ], { bevel: 0.01, lod: 1 } ); for ( const s of [ - 1, 1 ] ) for ( const q of [ - 0.12, 0.12 ] ) kit.stand( [ s * 0.24, 0.24, q ], [ s, 0, 0 ], () => latch( kit ), UP ); } ); } );
			if ( k === 1 ) kit.at( [ 0.02, 1.2, 1.3 ], { yaw: 0.05 }, () => kit.tarpRoll( 0.95, 0.085, { seed: 21, mat: 'tarp' } ) );

		}, [ 0.35, 0.3, 0.35 ] );
		kit.piece( 'bins', () => kit.maybe( 0.45, () => kit.at( [ - 0.3, 0.71, 2.35 ], { yaw: 0.1 }, () => kit.bag( 0.46, 0.2, 0.36, { mat: 'tarp', seed: 5 } ) ) ) );

	} );

}

/** Whip in its cup; the cup itself belongs to the box below it. */
function whip( kit, bone, at, length ) { kit.on( bone, () => kit.at( at, () => kit.with( { mat: 'black', burns: true, ao: 1, flex: p => Math.min( 1, Math.max( 0, ( p[ 1 ] - 0.14 ) / ( length - 0.14 ) ) ) }, () => { kit.lathe( [ [ 0, 0.026 ], [ 0.17, 0.02 ], [ 0.24, 0.012 ], [ 0.24, 0 ] ], { axis: 'y', lod: 1, mat: 'rubber' } ); const q = []; for ( let i = 0; i <= 10; i ++ ) q.push( [ 0, 0.18 + ( length - 0.18 ) * i / 10, 0 ] ); kit.tube( q, t => 0.0075 * ( 1.5 - 0.95 * t ), { seg: 6, lod: 2 } ); } ) ) ); }
`;export{e as default};