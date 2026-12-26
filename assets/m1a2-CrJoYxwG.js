var e=`// M1A2 SEP. Hull and turret bodies are the armour plates of the definition; everything bolted to them follows docs/reference/ground-vehicles.md section 4.
// Read this file next to docs/VEHICLE-KIT.md: it is the worked example of the guide.
import { applyScheme } from './plates.js';
import { TEX } from './kit.js';

const UP = [ 0, 1, 0 ], REAR = [ 0, - 0.085, 0.996 ], GLACIS = [ 0, 0.986, - 0.167 ], glacisY = z => 1.26 + ( z + 3.96 ) * 0.169;

/** Plates the model leaves on purpose: funnel behind the mantlet, open tubular rack, hatch on its raised cupola. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(port_wall|rack_|hatch_commander)/;

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'walk', { from: 'paint', color: [ 160, 143, 118 ], nir: 0.4, tex: TEX.GRIT, tile: 0.3, bump: 0.75, dirt: 1.15, chip: 0.7, under: [ 82, 84, 66 ] } );
	kit.surface( 'wheel', { from: 'paint', color: [ 156, 139, 114 ], nir: 0.4, dirt: 1.15, chip: 1.2, under: [ 82, 84, 66 ] } );
	kit.surface( 'slats', { from: 'kit', color: [ 48, 54, 40 ], dirt: 0.12 } ); // the blades lean back and catch the noon sun; in the reference they are the darkest thing on the turret side
	hull( def, kit ); rear( kit ); skirts( kit ); gear( kit ); turret( def, kit ); roof( kit ); gun( kit ); stowage( kit );
	// engine under the rear deck, turbine exhaust in the middle of the stern
	kit.on( 'hull', () => { kit.hot( 'engine', [ 0, 1.75, 2.75 ], 1.05, 0.9, 0.5 ); kit.hot( 'engine', [ 0, 1.2, 3.5 ], 0.8, 0.8, 0.45 ); kit.hot( 'exhaust', [ 0, 1.4, 4.0 ], 0.35, 0.75, 0.22 ); } );

}

function hull( def, kit ) {

	kit.on( 'hull', () => {

		// the exhaust blackens the stern round its outlet
		const fan = p => p[ 2 ] < 3.2 ? 0 : 0.85 * Math.exp( - ( ( p[ 0 ] / 0.7 ) ** 2 ) - ( ( p[ 1 ] - 1.25 ) / 0.45 ) ** 2 );
		kit.with( { soot: fan }, () => kit.armour( p => ! /^(skirt|hatch|grille)/.test( p.id ), { bevel: 0.012, cell: 0.24, lod: 3, matOf: p => /^(glacis|roof|deck)/.test( p.id ) ? 'walk' : 'paint' } ) );
		kit.cavity( [ - 1.0, 0.5, - 2.0 ], [ 1.0, 1.585, 1.35 ], { open: [ 'top' ] } );
		// edge of the glacis armour, welds
		kit.weld( [ [ - 1.7, 1.264, - 3.955 ], [ 1.7, 1.264, - 3.955 ] ], 0.009 ); kit.weld( [ [ - 1.7, glacisY( - 2.95 ) + 0.002, - 2.95 ], [ 1.7, glacisY( - 2.95 ) + 0.002, - 2.95 ] ], 0.008, { mat: 'walk' } );
		kit.both( s => {

			// sponson side: joint of the armour module and the ledge that carries the skirts
			kit.weld( [ [ 1.722, 1.165, - 1.95 ], [ 1.722, 1.6, - 1.95 ] ], 0.007 ); kit.weld( [ [ 1.722, 1.17, 1.02 ], [ 1.722, 1.6, 1.0 ] ], 0.007 );
			kit.box( [ 1.70, 1.425, - 3.0 ], [ 1.765, 1.475, 3.4 ], { bevel: 0.006, cell: 0 } );
			// headlight cluster behind its guard
			kit.stand( [ 1.28, glacisY( - 3.62 ), - 3.62 ], GLACIS, () => {

				kit.box( [ - 0.2, 0, - 0.1 ], [ 0.2, 0.02, 0.12 ], { bevel: 0.004 } );
				kit.at( [ - 0.09, 0.105, - 0.02 ], { pitch: - 0.16 }, () => kit.lamp( 0.078, { depth: 0.12 } ) ); kit.at( [ 0.085, 0.085, - 0.03 ], { pitch: - 0.16 }, () => kit.lamp( 0.052, { depth: 0.09, mat: 'dark' } ) );
				kit.at( [ 0, 0, 0.1 ], () => kit.guard( 0.42, 0.21, 0.24, 0.011, 4 ) ); kit.tube( [ [ - 0.09, 0.05, 0.08 ], [ - 0.06, 0.02, 0.16 ], [ 0.02, 0.015, 0.22 ] ], 0.009, { mat: 'black', lod: 0 } );

			} );
			// tow lugs on the nose, front fender with its rubber flap
			kit.shackle( [ 0.78, 1.075, - 3.918 ], [ 0, - 0.2, - 0.98 ], 1.05, [ 0, 1, 0 ] );
			const tin = p => ( - 3.46 - p[ 2 ] ) / 0.5; kit.piece( \`fender_\${ s > 0 ? 'r' : 'l' }\`, () => kit.with( { flex: tin }, () => {

			kit.box( [ 1.05, 1.155, - 3.95 ], [ 1.77, 1.185, - 3.45 ], { bevel: 0.006, cell: 0.17 } ); kit.box( [ 1.05, 1.02, - 3.965 ], [ 1.77, 1.2, - 3.93 ], { bevel: 0.006 } );
			kit.with( { mat: 'rubber', burns: true, ao: 0.75 }, () => kit.skin( ( u, v ) => [ 1.07 + 0.68 * v, 1.06 - 0.47 * u, - 3.965 - 0.045 * Math.sin( u * 2.2 ) + 0.018 * Math.sin( v * 5 + u * 3 ) * u ], [ 6, 6 ], 0.6, { double: true, lod: 2 } ) );
			for ( let i = 0; i < 5; i ++ ) kit.bolt( [ 1.12 + i * 0.145, 1.055, - 3.968 ], [ 0, 0, - 1 ], 0.011 );

			} ) );
			// rear flap above the sprocket
			kit.with( { mat: 'rubber', burns: true, ao: 0.6 }, () => kit.skin( ( u, v ) => [ 1.07 + 0.63 * v, 1.33 - 0.34 * u, 3.935 + 0.05 * u * u ], [ 4, 4 ], 0.5, { double: true, lod: 2, wrapU: false } ) );
			// tie-downs, fuel caps, mirror bracket
			kit.eye( [ 1.55, glacisY( - 3.0 ), - 3.02 ], GLACIS, 0.04, 0.011, [ 1, 0, 0 ] ); kit.eye( [ 1.6, 1.73, 3.7 ], UP, 0.045, 0.012, [ 1, 0, 0 ] ); kit.eye( [ 1.6, 1.73, 1.42 ], UP, 0.04, 0.011, [ 1, 0, 0 ] );
			kit.at( [ 1.42, 1.6, - 1.5 ], () => { kit.lathe( [ [ - 0.01, 0.115 ], [ 0.02, 0.115 ], [ 0.028, 0.105 ], [ 0.028, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.026, 0 ], UP, 0.085, 6, 0.009 ); kit.handle( [ - 0.04, 0.026, 0 ], [ 0.04, 0.026, 0 ], [ 0, 0.03, 0 ], 0.007 ); } );

		} );

		// driver: hatch with three periscopes in front of it
		const [ hx, , hz ] = [ 0, 0, - 1.648 ]; kit.bone( 'hatch_driver', { kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.7, at: [ hx, 1.62, hz + 0.36 ] } );
		kit.at( [ hx, 1.6, hz ], () => kit.hatch( 0.285, { h: 0.05, dome: 0.02, bone: 'hatch_driver' } ) );
		for ( const [ x, z, a ] of [ [ 0, - 2.03, 0 ], [ - 0.27, - 1.97, 0.42 ], [ 0.27, - 1.97, - 0.42 ] ] ) kit.periscope( [ x, glacisY( - 1.95 ), z ], a, { w: 0.19, h: 0.09, d: 0.13 } );

		// engine deck: lifted covers with bolts, air grilles, handles, seams
		kit.on( 'hull', () => {

			const y = 1.73, cover = ( x0, z0, x1, z1, o = {} ) => { kit.box( [ x0, y - 0.004, z0 ], [ x1, y + 0.012, z1 ], { mat: 'walk', bevel: 0.004, cell: 0.24, open: [ 'bottom' ], lod: 1 } ); const n = Math.max( 2, Math.round( ( z1 - z0 ) / 0.2 ) ), m = Math.max( 2, Math.round( ( x1 - x0 ) / 0.22 ) ); if ( o.bolts !== false ) for ( const x of [ x0 + 0.035, x1 - 0.035 ] ) kit.boltRow( [ x, y + 0.012, z0 + 0.05 ], [ x, y + 0.012, z1 - 0.05 ], n, UP, 0.0095, { mat: 'walk' } ); if ( o.bolts !== false ) for ( const z of [ z0 + 0.035, z1 - 0.035 ] ) kit.boltRow( [ x0 + 0.13, y + 0.012, z ], [ x1 - 0.13, y + 0.012, z ], m, UP, 0.0095, { mat: 'walk' } ); };
			cover( - 0.5, 1.36, 0.5, 2.22 ); cover( - 0.62, 2.98, 0.62, 3.88 ); cover( 0.66, 2.98, 1.6, 3.88 ); cover( - 1.6, 2.98, - 0.66, 3.88 ); cover( 0.54, 1.36, 0.98, 1.72 ); cover( - 0.98, 1.36, - 0.54, 1.72 );
			for ( const [ x, z, w, l, n ] of [ [ 0.82, 2.35, 0.5, 1.08, 17 ], [ - 0.82, 2.35, 0.5, 1.08, 17 ], [ 0, 2.6, 0.9, 0.6, 10 ] ] ) kit.at( [ x, y, z ], () => kit.grille( w, l, n, { h: 0.034, tilt: 0.7, rim: 0.035, posts: 1, mat: 'walk' } ) );
			for ( const [ x, z ] of [ [ 0.3, 3.15 ], [ - 0.3, 3.15 ], [ 1.13, 3.15 ], [ - 1.13, 3.15 ], [ 0, 1.52 ] ] ) kit.handle( [ x - 0.08, y + 0.012, z ], [ x + 0.08, y + 0.012, z ], [ 0, 0.045, 0 ], 0.008 );
			for ( const s of [ - 1, 1 ] ) { kit.hinge( [ s * 0.64 - 0.1, y + 0.014, 2.965 ], [ s * 0.64 + 0.1, y + 0.014, 2.965 ], 0.013, 3 ); kit.at( [ s * 1.34, y, 1.62 ], () => { kit.lathe( [ [ - 0.01, 0.13 ], [ 0.022, 0.13 ], [ 0.032, 0.115 ], [ 0.032, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.031, 0 ], UP, 0.095, 8, 0.009 ); } ); }

		} );

	} );

}

/** Stern: louvred doors over the whole width, turbine outlet in the middle, lights, tow gear, phone box. */
function rear( kit ) {

	const at = y => 3.925 + ( y - 1.32 ) * 0.085, stand = ( x, y, fn ) => kit.stand( [ x, y, at( y ) ], REAR, fn, UP );
	kit.on( 'hull', () => {

		kit.armour( p => /^grille/.test( p.id ), { bevel: 0, cell: 0.25, lod: 3 } );
		for ( const s of [ - 1, 1 ] ) kit.with( { soot: 0.16 }, () => stand( s * 1.11, 1.525, () => { kit.grille( 1.0, 0.29, 6, { h: 0.045, tilt: - 0.6, rim: 0.035, bar: 0.004, posts: 4 } ); for ( const x of [ - 0.52, 0.52 ] ) kit.boltRow( [ x, 0.05, - 0.13 ], [ x, 0.05, 0.13 ], 3, UP, 0.01 ); } ) );
		// exhaust: deeper, darker, hot
		kit.with( { soot: 0.95, heat: { exhaust: 0.8 } }, () => stand( 0, 1.36, () => { kit.grille( 0.92, 0.58, 10, { h: 0.075, tilt: - 0.5, rim: 0.045, bar: 0.006, posts: 3 } ); for ( const x of [ - 0.48, 0.48 ] ) kit.boltRow( [ x, 0.08, - 0.25 ], [ x, 0.08, 0.25 ], 5, UP, 0.012 ); } ) );
		kit.box( [ - 1.7, 1.705, 3.93 ], [ 1.7, 1.742, 3.985 ], { bevel: 0.008 } ); kit.weld( [ [ - 1.02, 1.025, 3.905 ], [ 1.02, 1.025, 3.905 ] ], 0.009 );
		const low = [ 0, - 0.727, 0.687 ], plate = y => 3.35 + ( y - 0.5 ) * 1.058;
		kit.both( () => {

			// tail lights in their guards
			kit.at( [ 1.45, 1.285, 3.94 ], () => { kit.box( [ - 0.11, - 0.055, - 0.04 ], [ 0.11, 0.055, 0.05 ], { bevel: 0.008 } ); for ( const x of [ - 0.055, 0.055 ] ) kit.at( [ x, 0, 0.055 ], { yaw: Math.PI }, () => kit.lamp( 0.036, { depth: 0.05, colour: x > 0 ? 'red' : 'lamp', mat: 'dark' } ) ); kit.tube( [ [ - 0.125, 0.07, 0.03 ], [ - 0.125, 0.07, 0.11 ], [ 0.125, 0.07, 0.11 ], [ 0.125, 0.07, 0.03 ] ], 0.008, { round: 0.03 } ); kit.tube( [ [ - 0.125, - 0.07, 0.03 ], [ - 0.125, - 0.07, 0.11 ], [ 0.125, - 0.07, 0.11 ], [ 0.125, - 0.07, 0.03 ] ], 0.008, { round: 0.03 } ); } );
			kit.shackle( [ 0.74, 0.86, plate( 0.86 ) ], low, 1.1, UP );
			kit.stand( [ 0.72, 0.68, plate( 0.68 ) ], low, () => { kit.box( [ - 0.2, 0, - 0.1 ], [ 0.2, 0.012, 0.1 ], { bevel: 0.004 } ); kit.boltRow( [ - 0.16, 0.012, 0.07 ], [ 0.16, 0.012, 0.07 ], 4, UP, 0.012 ); }, UP );

		} );
		// pintle hook
		kit.stand( [ 0, 0.86, plate( 0.86 ) ], low, () => { kit.box( [ - 0.15, 0, - 0.12 ], [ 0.15, 0.022, 0.12 ], { bevel: 0.006 } ); for ( const x of [ - 0.11, 0.11 ] ) for ( const z of [ - 0.08, 0.08 ] ) kit.bolt( [ x, 0.022, z ], UP, 0.016 ); kit.lathe( [ [ 0.02, 0.055 ], [ 0.1, 0.045 ], [ 0.1, 0 ] ], { axis: 'y', mat: 'dark' } ); kit.tube( [ [ 0, 0.1, 0.045 ], [ 0, 0.17, 0.05 ], [ 0, 0.2, 0 ], [ 0, 0.17, - 0.05 ], [ 0, 0.12, - 0.045 ] ], 0.02, { mat: 'dark', seg: 8 } ); }, UP );
		// infantry phone box on the right
		kit.maybe( 0.6, () => { kit.at( [ 1.3, 1.52, 4.0 ], () => { kit.box( [ - 0.14, - 0.17, 0 ], [ 0.14, 0.17, 0.13 ], { mat: 'kit', bevel: 0.012 } ); kit.hinge( [ - 0.145, - 0.12, 0.125 ], [ - 0.145, 0.12, 0.125 ], 0.01 ); kit.block( [ 0.12, 0, 0.135 ], [ 0.03, 0.05, 0.02 ], { mat: 'dark', lod: 0 } ); } ); } );

	} );

}

/** Seven flat panels a side; the lower edge sits on the wheel tops, the last one is cut away round the sprocket. */
function skirts( kit ) {

	const Z = [ - 3.58, - 2.62, - 1.62, - 0.62, 0.38, 1.38, 2.38, 3.42 ];
	// sheet metal: held at its upper edge, the lower one gives way
	const give = p => 1.05 * ( 1.41 - p[ 1 ] ) / 0.745;
	kit.on( 'hull', () => { kit.both( s => { for ( let i = 0; i < 7; i ++ ) kit.piece( \`skirt_\${ s > 0 ? 'r' : 'l' }\${ i + 1 }\`, () => kit.with( { flex: give }, () => {

		const a = Z[ i ], b = Z[ i + 1 ] - 0.012, heavy = i < 3, t = heavy ? 0.06 : 0.022, last = i === 6;
		const panel = mat => {

			kit.with( { mat }, () => {

				if ( last ) kit.prism( 'x', [ [ a, 1.42 ], [ b, 1.42 ], [ b, 1.1 ], [ a + 0.34, 0.665 ], [ a, 0.665 ] ], 1.83 - t, 1.83, { bevel: 0.006, cell: 0.17, lod: 3 } ); else kit.box( [ 1.83 - t, 0.665, a ], [ 1.83, 1.42, b ], { bevel: heavy ? 0.009 : 0.006, cell: 0.17, lod: 3 } );
				// folded stiffener along the bottom of the light panels, frame of the heavy ones
				if ( ! heavy && ! last ) { kit.box( [ 1.829, 0.672, a + 0.03 ], [ 1.839, 0.702, b - 0.03 ], { bevel: 0.003, lod: 0, cell: 0 } ); kit.box( [ 1.829, 1.35, a + 0.03 ], [ 1.839, 1.385, b - 0.03 ], { bevel: 0.003, lod: 0, cell: 0 } ); }
				if ( heavy ) { for ( const y of [ 0.72, 1.36 ] ) kit.boltRow( [ 1.83, y, a + 0.07 ], [ 1.83, y, b - 0.07 ], 5, [ 1, 0, 0 ], 0.0125 ); }
				else kit.boltRow( [ 1.838, 1.367, a + 0.09 ], [ 1.838, 1.367, b - 0.09 ], 4, [ 1, 0, 0 ], 0.0105 );
				// lifting handle, latch to the next panel
				if ( ! last ) { kit.handle( [ 1.83, 0.86, b - 0.14 ], [ 1.83, 1.04, b - 0.14 ], [ 0.032, 0, 0 ], 0.008 ); kit.box( [ 1.828, 1.16, b - 0.05 ], [ 1.846, 1.22, b + 0.06 ], { bevel: 0.004, lod: 1 } ); kit.bolt( [ 1.846, 1.19, b - 0.02 ], [ 1, 0, 0 ], 0.012 ); kit.bolt( [ 1.846, 1.19, b + 0.032 ], [ 1, 0, 0 ], 0.012 ); }

			} );
			for ( const z of [ a + 0.17, b - 0.17 ] ) { kit.box( [ 1.755, 1.385, z - 0.045 ], [ 1.838, 1.452, z + 0.045 ], { bevel: 0.006, lod: 1 } ); kit.rod( [ 1.80, 1.455, z - 0.06 ], [ 1.80, 1.455, z + 0.06 ], 0.014, { mat: 'steel', lod: 1 } ); }

		};
		// spare parts come in green
		if ( last || i === 4 ) kit.variant( 2, k => panel( k ? 'kit' : 'paint' ), last ? [ 0.35, 0.65 ] : [ 0.82, 0.18 ] ); else panel( 'paint' );

	} ) ); } );

	// chevron and number; on the left the picture must not be mirrored
	for ( const s of [ - 1, 1 ] ) { const k = s > 0 ? 'r' : 'l', paint = ( i, y, z, fn ) => kit.piece( \`skirt_\${ k }\${ i }\`, () => kit.with( { flex: give }, () => kit.stand( [ s * 1.83, y, z ], [ s, 0, 0 ], fn, UP ) ) ); paint( 1, 1.04, - 3.14, () => kit.chevron( 0.36, 0, { lod: 2 } ) ); paint( 2, 1.06, - 2.12, () => kit.number( 2, 0.34, { lod: 2 } ) ); }

	} );

}

function gear( kit ) {

	const W = 0.635, P = 0.194, T = 0.07;
	kit.runningGear( { teeth: 11, wheel: { mat: 'wheel', gap: 0.11, rim: 0.268, hub: 0.095, bolts: [ 10, 0.112, 0.0135 ], face: [ [ 0.004, 0.268 ], [ 0.004, 0.243 ], [ 0.022, 0.232 ], [ 0.05, 0.226 ], [ 0.118, 0.17 ], [ 0.13, 0.15 ], [ 0.13, 0.09 ], [ 0.072, 0.083 ], [ 0.05, 0.075 ], [ 0.044, 0.05 ], [ 0.052, 0.042 ], [ 0.052, 0 ] ] }, sprocket: { mat: 'wheel', ringMat: 'kit', thick: 0.042, rings: 0.262, hub: 0.15 }, idler: { rim: 0.272 } } );
	kit.track( { pitch: P, count: 79, thick: T, teeth: 11, link: () => {

		// T158 type: two rubber-faced blocks on two pins, end connectors, centre guide. 150 triangles: it is drawn 158 times
		const oct = ( x, a, b, c ) => [ [ x - a, - b ], [ x - c, - b - 0.025 ], [ x + c, - b - 0.025 ], [ x + a, - b ], [ x + a, b ], [ x + c, b + 0.025 ], [ x - c, b + 0.025 ], [ x - a, b ] ];
		for ( const x of [ - 0.148, 0.148 ] ) {

			kit.block( [ x, 0, 0 ], [ 0.232, 0.03, 0.168 ], { mat: 'track', bevel: 0, cell: 0 } );
			kit.prism( 'y', oct( x, 0.108, 0.052, 0.08 ), 0.014, T / 2 + 0.004, { mat: 'pad', bevel: 0, cell: 0, open: [ 'lo' ], lod: 0 } );
			kit.box( [ x - 0.104, 0.014, - 0.072 ], [ x + 0.104, T / 2 + 0.003, 0.072 ], { mat: 'pad', bevel: 0, cell: 0, open: [ 'bottom' ], from: 1, lod: 1 } );
			kit.box( [ x - 0.108, - T / 2, - 0.075 ], [ x + 0.108, - 0.013, 0.075 ], { mat: 'pad', bevel: 0, cell: 0, open: [ 'top' ], lod: 0 } );

		}
		for ( const x of [ - W / 2 + 0.022, W / 2 - 0.022 ] ) kit.prism( 'x', [ [ P / 2 - 0.052, 0 ], [ P / 2 - 0.03, 0.03 ], [ P / 2 + 0.03, 0.03 ], [ P / 2 + 0.052, 0 ], [ P / 2 + 0.03, - 0.03 ], [ P / 2 - 0.03, - 0.03 ] ], x - 0.022, x + 0.022, { mat: 'steel', bevel: 0, cell: 0, lod: 0 } );
		kit.block( [ 0, 0, P / 2 ], [ 0.055, 0.052, 0.09 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } );
		kit.prism( 'x', [ [ P / 2 - 0.042, - 0.02 ], [ P / 2 + 0.042, - 0.02 ], [ P / 2 + 0.02, - T / 2 - 0.07 ], [ P / 2 - 0.02, - T / 2 - 0.07 ] ], - 0.02, 0.02, { mat: 'steel', bevel: 0, cell: 0, open: [ 'side0' ], lod: 1 } );

	} } );

}

function turret( def, kit ) {

	kit.on( 'turret', () => {

		kit.armour( p => ! /^(ring|port|hatch|gps|citv|side_box|rack)/.test( p.id ), { bevel: 0.014, cell: 0.24, lod: 3, matOf: p => /^(roof|bustle_roof|blowout)/.test( p.id ) ? 'walk' : 'paint' } );
		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ - 0.01, 1.07 ], [ 0.142, 1.07 ] ], { axis: 'y', lod: 2 } ) ); kit.with( { mat: 'inside' }, () => kit.lathe( [ [ - 0.02, 0 ], [ - 0.02, 1.07 ] ], { axis: 'y', lod: 1, face: - 1 } ) );
		kit.cavity( [ - 1.4, 0.16, - 0.32 ], [ 1.4, 0.845, 1.2 ], { open: [ 'top' ] } );   // only under the flat part of the roof, it would stick out of the slope
		// opening for the gun
		kit.with( { mat: 'inside' }, () => { const back = - 1.3; kit.polys( [ { v: [ [ - 0.42, 0.22, back ], [ 0.42, 0.22, back ], [ 0.42, 0.76, back ], [ - 0.42, 0.76, back ] ].reverse() }, { v: [ [ - 0.42, 0.221, - 1.918 ], [ - 0.42, 0.221, back ], [ - 0.42, 0.756, back ], [ - 0.42, 0.756, - 1.793 ] ].reverse() }, { v: [ [ 0.42, 0.221, - 1.918 ], [ 0.42, 0.221, back ], [ 0.42, 0.756, back ], [ 0.42, 0.756, - 1.793 ] ] }, { v: [ [ - 0.42, 0.221, - 1.918 ], [ 0.42, 0.221, - 1.918 ], [ 0.42, 0.221, back ], [ - 0.42, 0.221, back ] ].reverse() } ], { bevel: 0, cell: 0, lod: 2 } ); } );
		kit.both( s => {

			// welds of the armour boxes: cheek to side, cheek to roof, the vertical seams
			kit.weld( [ [ 1.64, 0.235, - 1.352 ], [ 1.559, 0.79, - 1.258 ] ], 0.011 ); kit.weld( [ [ 0.44, 0.758, - 1.79 ], [ 1.55, 0.794, - 1.258 ] ], 0.009 ); kit.weld( [ [ 1.553, 0.8, - 1.15 ], [ 1.548, 0.862, - 0.3 ], [ 1.548, 0.862, 1.24 ] ], 0.008 );
			kit.weld( [ [ 1.642, 0.19, 1.25 ], [ 1.548, 0.85, 1.25 ] ], 0.009 ); kit.weld( [ [ 1.0, 0.24, - 1.655 ], [ 0.98, 0.765, - 1.53 ] ], 0.007 );
			// cover plate of the armour cavity on the cheek
			for ( const [ u, y ] of [ [ 0.1, 0.3 ], [ 0.5, 0.31 ], [ 0.9, 0.31 ], [ 0.1, 0.69 ], [ 0.5, 0.705 ], [ 0.9, 0.72 ] ] ) kit.bolt( [ 0.46 + u * 1.1, y, - 1.9 + u * 0.518 + ( y - 0.22 ) * 0.226 ], [ 0.415, 0.207, - 0.886 ], 0.013 );
			// lifting eyes
			kit.eye( [ 1.3, 0.80, - 1.12 ], UP, 0.05, 0.015, [ 1, 0, 0 ] ); kit.eye( [ 1.42, 0.86, 1.32 ], UP, 0.05, 0.015, [ 1, 0, 0 ] );
			// smoke launcher: six tubes in a box on the side of the cheek
			const side = s > 0 ? 'r' : 'l'; kit.piece( 'smoke_' + side, () => kit.at( [ 1.665, 0.5, - 0.78 ], { yaw: - 0.35 }, () => { kit.box( [ - 0.09, - 0.17, - 0.02 ], [ 0.085, 0.15, 0.3 ], { bevel: 0.012 } ); kit.box( [ - 0.14, - 0.1, 0.05 ], [ - 0.05, 0.1, 0.25 ], { bevel: 0.01 } ); const t = []; for ( let r = 0; r < 2; r ++ ) for ( let c = 0; c < 3; c ++ ) t.push( { x: - 0.03 + r * 0.075, y: - 0.115 + c * 0.1 + r * 0.02, z: 0.03, yaw: - 0.12 * ( c - 1 ) - 0.05 * r } ); kit.launchers( t, { r: 0.041, length: 0.17, pitch: 0.42, mat: 'paint' } ); kit.boltRow( [ 0.086, - 0.13, 0.22 ], [ 0.086, 0.11, 0.22 ], 3, [ 1, 0, 0 ], 0.01 ); } ) );
			kit.stump( 'smoke_' + side, () => { kit.box( [ 1.555, 0.4, - 0.72 ], [ 1.625, 0.6, - 0.5 ], { mat: 'dark', bevel: 0.006, lod: 2 } ); for ( const y of [ 0.44, 0.5, 0.56 ] ) kit.tube( [ [ 1.6, y, - 0.6 ], [ 1.68, y - 0.02, - 0.62 ], [ 1.7, y - 0.09, - 0.66 + y * 0.05 ] ], 0.008, { mat: 'black', round: 0.03, seg: 5, lod: 1 } ); } );
			// stowage box with a green slatted recognition panel on its outside
			kit.piece( 'box_' + side, () => kit.with( { flex: p => 0.35 + 0.6 * ( p[ 0 ] - 1.54 ) / 0.2 }, () => {

			kit.with( { mat: 'paint' }, () => { kit.box( [ 1.54, 0.3, 0.1 ], [ 1.70, 0.69, 1.95 ], { bevel: 0.012, lod: 3 } ); kit.box( [ 1.545, 0.692, 0.09 ], [ 1.715, 0.722, 1.96 ], { bevel: 0.006, lod: 2 } ); } );
			for ( const z of [ 0.45, 1.0, 1.6 ] ) { kit.hinge( [ 1.56, 0.725, z - 0.06 ], [ 1.56, 0.725, z + 0.06 ], 0.011 ); kit.box( [ 1.70, 0.6, z - 0.025 ], [ 1.722, 0.72, z + 0.025 ], { bevel: 0.004, lod: 0, mat: 'dark' } ); }
			for ( const [ z0, z1 ] of [ [ 0.13, 0.98 ], [ 1.05, 1.92 ] ] ) kit.with( { mat: 'slats' }, () => {

				kit.box( [ 1.70, 0.315, z0 ], [ 1.708, 0.665, z1 ], { bevel: 0, lod: 1 } ); kit.patch( [ [ 1.712, 0.315, z1 ], [ 1.712, 0.315, z0 ], [ 1.712, 0.665, z0 ], [ 1.712, 0.665, z1 ] ], [ 0.74, 0.67, 0 ] ); for ( const z of [ z0, z1 - 0.022, ( z0 + z1 ) / 2 - 0.011 ] ) kit.box( [ 1.705, 0.31, z ], [ 1.742, 0.67, z + 0.022 ], { bevel: 0.003, lod: 1 } );
				for ( let i = 0; i < 9; i ++ ) { const y = 0.325 + i * 0.0385; kit.polys( [ { v: [ [ 1.712, y + 0.031, z0 + 0.02 ], [ 1.712, y + 0.031, z1 - 0.02 ], [ 1.74, y, z1 - 0.02 ], [ 1.74, y, z0 + 0.02 ] ] }, { v: [ [ 1.712, y + 0.028, z0 + 0.02 ], [ 1.712, y + 0.028, z1 - 0.02 ], [ 1.74, y, z1 - 0.02 ], [ 1.74, y, z0 + 0.02 ] ].reverse() } ], { bevel: 0, cell: 0, lod: 1 } ); }

			} );
			} ) );
			// brackets that stay behind
			kit.stump( 'box_' + side, () => { for ( const z of [ 0.3, 1.0, 1.7 ] ) kit.box( [ 1.52, 0.4, z - 0.03 ], [ 1.63, 0.43, z + 0.03 ], { mat: 'dark', bevel: 0.004, lod: 1 } ); } );
			// rail along the lower edge of the side with a tow cable on it
			for ( const z of [ - 0.2, 0.7, 1.6, 2.4 ] ) kit.box( [ 1.63, 0.2, z - 0.02 ], [ 1.70, 0.225, z + 0.02 ], { bevel: 0.004, lod: 0 } );
			kit.cable( [ [ 1.675, 0.245, - 0.35 ], [ 1.68, 0.245, 0.7 ], [ 1.68, 0.245, 1.6 ], [ 1.675, 0.245, 2.5 ] ], 0.0145, { sag: 0.012 } );
			// bustle side
			kit.handle( [ 1.6, 0.52, 2.15 ], [ 1.6, 0.52, 2.45 ], [ 0.05, 0, 0 ], 0.011 ); kit.boltRow( [ 1.56, 0.78, 1.5 ], [ 1.56, 0.78, 2.4 ], 6, [ 0.99, 0.14, 0 ], 0.011 );

		} );
		// slatted panel on the stern of the bustle, below it the drain plugs
		kit.box( [ - 1.5, 0.24, 2.588 ], [ 1.5, 0.3, 2.612 ], { bevel: 0.006 } );

	} );

}

function roof( kit ) {

	kit.bone( 'hatch_loader', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.75, at: [ - 0.66, 0.9, 0.62 ] } ); kit.bone( 'hatch_commander', { frame: 'turret', kind: 'hatch', axis: [ 1, 0, 0 ], open: 1.75, at: [ 0.66, 0.98, 0.68 ] } );
	kit.on( 'turret', () => {

		const y = 0.86;
		// loader's hatch with a skate rail round it
		kit.at( [ - 0.66, y, 0.25 ], () => { kit.hatch( 0.325, { h: 0.055, bone: 'hatch_loader', mat: 'walk' } ); kit.with( { mat: 'dark' }, () => { kit.lathe( [ [ 0.0, 0.455 ], [ 0.035, 0.455 ], [ 0.045, 0.445 ], [ 0.045, 0.425 ], [ 0.0, 0.425 ] ], { axis: 'y', lod: 1 } ); } ); kit.boltRing( [ 0, 0.0, 0 ], UP, 0.405, 12, 0.0095, { mat: 'walk' } ); } );
		kit.on( 'hatch_loader', () => kit.at( [ - 0.66, y, 0.25 ], () => kit.periscope( [ 0, 0.06, - 0.14 ], 0, { w: 0.15, h: 0.07, d: 0.1 } ) ) );
		// commander's cupola: a collar with vision blocks all round
		kit.at( [ 0.66, y, 0.28 ], () => {

			kit.lathe( [ [ - 0.01, 0.5 ], [ 0.03, 0.5 ], [ 0.045, 0.485 ], [ 0.09, 0.45 ], [ 0.1, 0.44 ], [ 0.1, 0.36 ], [ 0.0, 0.36 ] ], { axis: 'y', lod: 2 } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.492, 16, 0.009 );
			for ( let i = 0; i < 8; i ++ ) { const a = ( i + 0.5 ) / 8 * Math.PI * 2; kit.periscope( [ - Math.sin( a ) * 0.425, 0.085, - Math.cos( a ) * 0.425 ], a, { w: 0.17, h: 0.075, d: 0.1 } ); }
			kit.at( [ 0, 0.085, 0 ], () => kit.hatch( 0.345, { h: 0.05, collar: 0.02, bone: 'hatch_commander', mat: 'walk' } ) );

		} );
		// gunner's sight: armoured housing with two doors swung to the sides
		kit.polys( [ { v: [ [ 0.98, 0.78, - 1.02 ], [ 0.42, 0.78, - 1.02 ], [ 0.42, 1.08, - 1.0 ], [ 0.98, 1.08, - 1.0 ] ] }, { v: [ [ 0.42, 0.78, - 0.42 ], [ 0.98, 0.78, - 0.42 ], [ 0.98, 1.05, - 0.42 ], [ 0.42, 1.05, - 0.42 ] ] }, { v: [ [ 0.42, 0.78, - 1.02 ], [ 0.42, 0.78, - 0.42 ], [ 0.42, 1.05, - 0.42 ], [ 0.42, 1.08, - 0.5 ], [ 0.42, 1.08, - 1.0 ] ] }, { v: [ [ 0.98, 0.78, - 0.42 ], [ 0.98, 0.78, - 1.02 ], [ 0.98, 1.08, - 1.0 ], [ 0.98, 1.08, - 0.5 ], [ 0.98, 1.05, - 0.42 ] ] }, { v: [ [ 0.42, 1.08, - 0.5 ], [ 0.98, 1.08, - 0.5 ], [ 0.98, 1.08, - 1.0 ], [ 0.42, 1.08, - 1.0 ] ] }, { v: [ [ 0.42, 1.05, - 0.42 ], [ 0.98, 1.05, - 0.42 ], [ 0.98, 1.08, - 0.5 ], [ 0.42, 1.08, - 0.5 ] ] } ], { bevel: 0.012, lod: 3 } );
		for ( const [ x, w ] of [ [ 0.565, 0.2 ], [ 0.835, 0.2 ] ] ) kit.stand( [ x, 0.945, - 1.016 ], [ 0, 0.066, - 0.998 ], () => kit.window( w, 0.17, { rim: 0.022, deep: 0.02 } ), UP );
		for ( const s of [ - 1, 1 ] ) kit.at( [ 0.7 + s * 0.3, 0.945, - 1.03 ], { yaw: - s * 1.25 }, () => { kit.box( [ s > 0 ? 0 : - 0.15, - 0.11, - 0.012 ], [ s > 0 ? 0.15 : 0, 0.11, 0.012 ], { bevel: 0.005 } ); } );
		kit.boltRow( [ 0.48, 1.08, - 0.93 ], [ 0.92, 1.08, - 0.93 ], 4, UP, 0.011 ); kit.boltRow( [ 0.48, 1.08, - 0.56 ], [ 0.92, 1.08, - 0.56 ], 4, UP, 0.011 ); kit.weld( [ [ 0.415, 0.83, - 1.02 ], [ 0.415, 0.86, - 0.42 ] ], 0.008 );
		// commander's independent sight: a drum with one window
		kit.piece( 'citv', () => kit.at( [ - 0.72, 0, - 0.62 ], () => {

			kit.lathe( [ [ 0.8, 0.25 ], [ 0.875, 0.25 ], [ 0.885, 0.24 ], [ 0.885, 0.196 ], [ 1.235, 0.196 ], [ 1.262, 0.185 ], [ 1.28, 0.15 ], [ 1.28, 0 ] ], { axis: 'y', crease: 40, lod: 3 } ); kit.boltRing( [ 0, 0.885, 0 ], UP, 0.222, 10, 0.011 ); kit.lathe( [ [ 1.0, 0.2 ], [ 1.016, 0.2 ] ], { axis: 'y', lod: 0, mat: 'black' } );
			kit.at( [ 0, 1.12, - 0.188 ], () => { kit.box( [ - 0.105, - 0.095, - 0.02 ], [ 0.105, 0.095, 0.03 ], { bevel: 0.008 } ); kit.stand( [ 0, 0, - 0.02 ], [ 0, 0, - 1 ], () => kit.window( 0.15, 0.13, { rim: 0.014, deep: 0.012 } ), UP ); } );
			kit.eye( [ 0, 1.28, 0 ], UP, 0.03, 0.009 ); kit.tube( [ [ 0.2, 0.9, 0.1 ], [ 0.27, 0.88, 0.16 ], [ 0.3, 0.862, 0.3 ] ], 0.014, { mat: 'black', round: 0.05, lod: 1 } );

		} ) );
		// its socket in the roof, with the plugs torn out
		kit.stump( 'citv', () => kit.at( [ - 0.72, 0, - 0.62 ], () => { kit.lathe( [ [ 0.8, 0.245 ], [ 0.885, 0.245 ], [ 0.89, 0.2 ], [ 0.83, 0.19 ] ], { axis: 'y', mat: 'dark', lod: 2 } ); kit.lathe( [ [ 0.84, 0.195 ], [ 0.84, 0 ] ], { axis: 'y', face: 1, mat: 'inside', lod: 2 } ); for ( const a of [ 0.3, 1.9, 3.6, 5 ] ) kit.tube( [ [ Math.cos( a ) * 0.08, 0.83, Math.sin( a ) * 0.08 ], [ Math.cos( a ) * 0.12, 1.0, Math.sin( a ) * 0.12 ], [ Math.cos( a ) * 0.24, 0.97, Math.sin( a + 0.3 ) * 0.24 ] ], 0.01, { mat: a > 3 ? 'black' : 'alu', round: 0.06, seg: 5, lod: 1 } ); } ) );
		// blow-out panels over the ammunition
		for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.06, y - 0.005, 1.47 ], [ s * 1.44, y + 0.016, 2.5 ], { mat: 'walk', bevel: 0.006, cell: 0.24, open: [ 'bottom' ], lod: 2 } ); for ( const z of [ 1.52, 2.45 ] ) kit.boltRow( [ s * 0.12, y + 0.016, z ], [ s * 1.38, y + 0.016, z ], 8, UP, 0.012, { mat: 'walk' } ); for ( const x of [ 0.11, 1.39 ] ) kit.boltRow( [ s * x, y + 0.016, 1.66 ], [ s * x, y + 0.016, 2.31 ], 5, UP, 0.012, { mat: 'walk' } ); }
		// wind sensor, satellite antenna puck, vent, conduit
		kit.lathe( [ [ y, 0.055 ], [ y + 0.03, 0.05 ], [ y + 0.04, 0.02 ], [ y + 0.3, 0.017 ], [ y + 0.31, 0.034 ], [ y + 0.36, 0.036 ], [ y + 0.375, 0.02 ], [ y + 0.375, 0 ] ], { axis: 'y', seg: 14 } );
		kit.at( [ 0, 0, 1.3 ], () => kit.lathe( [ [ y, 0.07 ], [ y + 0.04, 0.07 ], [ y + 0.055, 0.05 ], [ y + 0.055, 0 ] ], { axis: 'y', mat: 'white' } ) );
		kit.at( [ 0.0, y, 0.78 ], () => { kit.lathe( [ [ 0, 0.13 ], [ 0.05, 0.13 ], [ 0.07, 0.11 ], [ 0.07, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.07, 0 ], UP, 0.09, 6, 0.01 ); } );
		kit.tube( [ [ 0.05, y + 0.01, 0.0 ], [ 0.1, y + 0.012, - 0.25 ], [ 0.4, y - 0.02, - 0.5 ] ], 0.011, { mat: 'black', round: 0.08, lod: 0 } );
		// grab rails beside the hatches
		for ( const s of [ - 1, 1 ] ) kit.handle( [ s * 1.38, y, 0.05 ], [ s * 1.38, y, 0.75 ], [ 0, 0.07, 0 ], 0.012 );

	} );
	// two tall whips at the rear corners of the roof
	for ( const [ n, x, L ] of [ [ 'whip_l', - 1.3, 2.75 ], [ 'whip_r', 1.3, 2.6 ] ] ) { kit.bone( n, { frame: 'turret', kind: 'sway', at: [ x, 0.86, 2.42 ], length: L, stiff: 7.5 } ); kit.antenna( n, [ x, 0.86, 2.42 ], L ); }

	// low heavy machine gun mount on the commander's cupola
	kit.on( 'cws', () => {

		kit.with( { mat: 'dark' }, () => kit.lathe( [ [ 0.1, 0.5 ], [ 0.125, 0.5 ], [ 0.125, 0.455 ], [ 0.1, 0.455 ] ], { axis: 'y', lod: 1 } ) );
		for ( const s of [ - 1, 1 ] ) { kit.prism( 'x', [ [ - 0.5, 0.1 ], [ - 0.36, 0.1 ], [ - 0.38, 0.32 ], [ - 0.46, 0.33 ] ], s * 0.075 - 0.011, s * 0.075 + 0.011, { bevel: 0.004, lod: 2 } ); } kit.rod( [ - 0.1, 0.3, - 0.42 ], [ 0.1, 0.3, - 0.42 ], 0.018, { mat: 'steel' } ); kit.box( [ - 0.12, 0.1, - 0.52 ], [ 0.12, 0.125, - 0.34 ], { bevel: 0.005 } );

	} );
	kit.on( 'cws_gun', () => { kit.at( [ 0, 0.02, 0 ], () => { kit.machineGun( 'm2', 1.15, { ammo: false } ); kit.box( [ - 0.33, - 0.13, - 0.12 ], [ - 0.07, 0.07, 0.1 ], { mat: 'canvas', bevel: 0.01 } ); kit.tube( [ [ - 0.09, 0.03, 0 ], [ - 0.055, 0.055, 0 ], [ - 0.035, 0.03, 0 ] ], 0.024, { mat: 'steel', seg: 5, lod: 1 } ); } ); } );
	// loader's machine gun on the skate rail, stowed pointing forwards
	kit.on( 'turret', () => kit.piece( 'loader_mg', () => kit.at( [ - 1.0, 1.06, - 0.02 ], { yaw: 0.12, pitch: 0.05 }, () => { kit.machineGun( 'm240', 0.72 ); kit.rod( [ 0, - 0.06, 0.02 ], [ 0, - 0.17, 0.02 ], 0.02, { mat: 'dark' } ); kit.box( [ - 0.05, - 0.2, - 0.04 ], [ 0.05, - 0.15, 0.08 ], { mat: 'dark', bevel: 0.005 } ); } ) ) );
	kit.piece( 'm2', { frames: [ 'cws_gun' ] } ); kit.piece( 'hatch_loader', { bones: [ 'hatch_loader' ] } ); kit.piece( 'hatch_commander', { bones: [ 'hatch_commander' ] } );

}

function gun( kit ) {

	const F = 'turret_gun';
	kit.on( F, () => {

		kit.armour( () => true, { bevel: 0.022, cell: 0.2, lod: 3 } );
		// rotor shield bolts, coaxial gun port, sight port, collar of the barrel
		const n = [ 0, 0.228, - 0.974 ], z = y => - 0.76 + y * 0.234; for ( const x of [ - 0.37, 0.37 ] ) for ( const y of [ - 0.03, 0.12, 0.27, 0.41 ] ) kit.bolt( [ x, y, z( y ) ], n, 0.017 );
		kit.stand( [ 0.29, 0.12, z( 0.12 ) ], n, () => { kit.lathe( [ [ - 0.005, 0.06 ], [ 0.03, 0.055 ], [ 0.03, 0.03 ], [ - 0.004, 0.028 ] ], { axis: 'y' } ); kit.lathe( [ [ 0.0, 0.03 ], [ 0.001, 0 ] ], { axis: 'y', mat: 'inside', lod: 1, face: 1 } ); } ); kit.rod( [ 0.29, 0.12, - 0.6 ], [ 0.29, 0.12, - 0.8 ], 0.0125, { mat: 'dark', lod: 1 } );
		kit.stand( [ 0.29, 0.31, z( 0.31 ) ], n, () => { kit.lathe( [ [ - 0.005, 0.045 ], [ 0.018, 0.042 ], [ 0.018, 0.026 ], [ 0, 0.024 ] ], { axis: 'y' } ); kit.lathe( [ [ 0.006, 0.025 ], [ 0.007, 0 ] ], { axis: 'y', mat: 'glass', lod: 1, face: 1 } ); } );
		kit.lathe( [ [ - 0.55, 0.215 ], [ - 0.86, 0.2 ], [ - 0.9, 0.18 ], [ - 0.9, 0.12 ] ], { cell: 0, lod: 2 } );

	} );
	kit.bone( 'barrel', { frame: F, kind: 'recoil', weapon: 'm256', stroke: 0.22 } );
	kit.on( 'barrel', () => kit.with( { heat: { barrel: p => 1.05 + p[ 2 ] * 0.15 } }, () => {

		// thermal shroud in sections, bore evacuator from the spares ( green ), muzzle reference mirror
		kit.barrel( [ [ - 0.62, 0.118 ], [ - 1.0, 0.116 ], [ - 1.55, 0.108 ], [ - 2.2, 0.102 ], [ - 2.21, 0.098 ], [ - 3.4, 0.09 ], [ - 4.3, 0.083 ], [ - 4.3, 0.0885 ], [ - 4.44, 0.0885 ], [ - 4.48, 0.084 ] ], 0.06, { bands: [ - 1.05, - 1.52, - 3.05, - 3.65, - 4.2 ] } );
		kit.variant( 2, k => kit.with( { mat: k ? 'kit' : 'paint' }, () => { kit.lathe( [ [ - 1.98, 0.103 ], [ - 2.0, 0.122 ], [ - 2.04, 0.134 ], [ - 2.66, 0.134 ], [ - 2.7, 0.122 ], [ - 2.72, 0.098 ] ], { crease: 45, lod: 3 } ); for ( const q of [ - 2.06, - 2.64 ] ) kit.lathe( [ [ q + 0.014, 0.132 ], [ q + 0.012, 0.14 ], [ q - 0.012, 0.14 ], [ q - 0.014, 0.132 ] ], { lod: 1 } ); } ), [ 0.35, 0.65 ] );
		kit.box( [ - 0.026, 0.078, - 4.42 ], [ 0.026, 0.135, - 4.33 ], { bevel: 0.007 } ); kit.box( [ - 0.018, 0.093, - 4.331 ], [ 0.018, 0.127, - 4.326 ], { mat: 'glass', bevel: 0, lod: 0 } );

	} ) );
	kit.on( F, () => { kit.hot( 'barrel', [ 0, 0, - 1.2 ], 0.5, 0.6, 0.5 ); } );

}

/** What the crew carries: the tubular rack behind the bustle, full of kit that differs from tank to tank. */
function stowage( kit ) {

	kit.on( 'turret', () => { kit.piece( 'rack', () => {

		kit.rack( [ - 1.45, 0.22, 2.6 ], [ 1.45, 0.72, 3.17 ], { r: 0.0145, rails: [ 0.03, 0.36, 0.68, 1 ], spacing: 0.4, floor: 9 } );
		const y = 0.245, load = [
			s => kit.rucksack( { s: 1.05, mat: 'coyote', seed: s } ), s => kit.rucksack( { s: 1, mat: 'canvas', seed: s + 2 } ), () => kit.cooler( 0.52, 0.36, 0.36, { mat: 'tarp' } ),
			() => { kit.at( [ - 0.13, 0, 0 ], () => kit.crate( 0.18, 0.28, 0.42 ) ); kit.at( [ 0.1, 0, 0.02 ], () => kit.crate( 0.16, 0.22, 0.4 ) ); }, s => { kit.bag( 0.5, 0.3, 0.42, { mat: 'canvas', seed: s } ); kit.at( [ 0.02, 0.27, 0 ], () => kit.bag( 0.44, 0.24, 0.36, { mat: 'coyote', seed: s + 7 } ) ); } ];
		// place, then which three loads it can get
		[ [ - 1.16, 0, 2, 4 ], [ - 0.68, 1, 0, 3 ], [ - 0.2, 4, 0, 2 ], [ 0.28, 0, 1, 3 ], [ 0.76, 2, 4, 1 ], [ 1.2, 3, 0, 4 ] ].forEach( ( [ x, ...pick ], i ) => kit.variant( 3, k => kit.at( [ x, y, 2.89 + 0.03 * Math.sin( i * 5 ) ], { yaw: ( i * 7 % 5 - 2 ) * 0.09 }, () => load[ pick[ k ] ]( i * 3 + k + 1 ) ) ) );
		// rolled tarpaulins across the load
		kit.maybe( 0.75, () => kit.at( [ - 0.4, 0.66, 2.78 ], { roll: 0.03 }, () => kit.tarpRoll( 1.7, 0.095, { seed: 4 } ) ) ); kit.maybe( 0.55, () => kit.at( [ 0.55, 0.62, 3.0 ], { roll: - 0.05, yaw: 0.05 }, () => kit.tarpRoll( 1.3, 0.08, { seed: 9, mat: 'canvas' } ) ) );
		// what found no room inside: a pack hung on the outside, a bundled net thrown on top
		kit.maybe( 0.55, () => kit.at( [ 0.92, 0.3, 3.31 ], { yaw: Math.PI, roll: 0.06 }, () => kit.rucksack( { s: 1.05, mat: 'coyote', seed: 21, roll: false } ) ) );
		kit.maybe( 0.6, () => kit.at( [ - 0.62, 0.6, 2.95 ], { yaw: 0.12, roll: - 0.04 }, () => kit.bag( 1.05, 0.32, 0.5, { mat: 'hessian', seed: 31, straps: 3, creases: 0.11, square: 0.6 } ) ) );
		} );
		kit.stump( 'rack', () => { for ( const x of [ - 1.4, - 0.5, 0.5, 1.4 ] ) kit.tube( [ [ x, 0.3, 2.58 ], [ x, 0.29, 2.66 ], [ x + 0.02, 0.24, 2.72 ] ], 0.015, { round: 0.03, seg: 6, lod: 1 } ); } );
		// rolled tarpaulin, rucksacks on the side rails, ammunition boxes on the roof
		kit.maybe( 0.45, () => kit.at( [ - 0.75, 0.876, 1.95 ], { yaw: 1.45 }, () => kit.tarpRoll( 0.95, 0.075, { seed: 12, mat: 'coyote' } ) ) );
		for ( const s of [ - 1, 1 ] ) kit.maybe( 0.5, () => kit.at( [ s * 1.66, 0.33, 2.2 ], { yaw: s * Math.PI / 2 }, () => kit.rucksack( { s: 0.95, mat: s > 0 ? 'canvas' : 'coyote', seed: 5 + s, roll: false } ) ) );
		kit.maybe( 0.6, () => { for ( const [ x, z, a ] of [ [ 1.25, 0.95, 0.1 ], [ 1.05, 0.98, - 0.06 ] ] ) kit.at( [ x, 0.86, z ], { yaw: a }, () => kit.crate( 0.16, 0.19, 0.29 ) ); } ); kit.maybe( 0.4, () => kit.at( [ - 1.28, 0.86, 1.02 ], { yaw: 0.2 }, () => kit.crate( 0.3, 0.16, 0.42 ) ) );

	} );

}
`;export{e as default};