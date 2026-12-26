var e=`// Sample board: one of every ready-made part on a flat table, for judging the parts and as short examples of how each is called. lab/vehicle.html?show=board
const UP = [ 0, 1, 0 ];

function build( def, kit ) {

	kit.surface( 'paint', { color: [ 74, 82, 68 ] } );
	const put = ( col, row, fn ) => kit.at( [ - 6 + col * 1.1, 0.02, - 4 + row * 1.2 ], fn );
	kit.on( 'hull', () => kit.at( [ 0, 1.2, 0 ], () => {   // at the height of a deck: dirt thins out upwards

		kit.box( [ - 7, - 0.1, - 5 ], [ 7, 0, 6 ], { bevel: 0.02, cell: 1 } );
		// row 0: fasteners, openings, optics
		put( 0, 0, () => { kit.boltRow( [ - 0.3, 0, - 0.2 ], [ 0.3, 0, - 0.2 ], 5, UP, 0.02 ); kit.boltRing( [ 0, 0, 0.15 ], UP, 0.16, 8, 0.012 ); } ); put( 1, 0, () => { kit.weld( [ [ - 0.35, 0, 0 ], [ 0.1, 0, 0 ], [ 0.3, 0, 0.3 ] ], 0.012 ); kit.handle( [ - 0.2, 0, 0.3 ], [ 0.1, 0, 0.3 ], [ 0, 0.07, 0 ], 0.01 ); } );
		put( 2, 0, () => { kit.hinge( [ - 0.2, 0.02, 0 ], [ 0.2, 0.02, 0 ], 0.02 ); kit.eye( [ 0, 0, 0.3 ], UP, 0.06, 0.015 ); } ); put( 3, 0, () => kit.shackle( [ 0, 0, 0 ], UP, 1.4 ) ); put( 4, 0, () => kit.hatch( 0.3 ) ); put( 5, 0, () => { kit.periscope( [ - 0.2, 0, 0 ], 0 ); kit.periscope( [ 0.15, 0, 0 ], 0.6, { w: 0.22 } ); } );
		put( 6, 0, () => kit.window( 0.4, 0.3 ) ); put( 7, 0, () => { kit.grille( 0.7, 0.6, 9 ); kit.patch( [ [ - 0.35, 0.05, - 0.3 ], [ - 0.35, 0.05, 0.3 ], [ 0.35, 0.05, 0.3 ], [ 0.35, 0.05, - 0.3 ] ], [ 0, 0.8, 0.6 ], { mat: 'dark' } ); } ); put( 8, 0, () => { kit.at( [ - 0.12, 0.15, 0 ], () => kit.lamp( 0.09 ) ); kit.at( [ 0.12, 0.13, 0 ], () => kit.lamp( 0.05, { colour: 'red' } ) ); kit.at( [ 0, 0, 0.15 ], () => kit.guard( 0.5, 0.28, 0.35 ) ); } );
		put( 9, 0, () => kit.launchers( [ - 0.2, 0, 0.2 ].map( x => ( { x, y: 0.1, yaw: - x } ) ) ) ); put( 10, 0, () => kit.brick( 0.3, 0.09, 0.3, { bolts: 4 } ) ); put( 11, 0, () => kit.chains( [ - 0.4, 0.5, 0 ], [ 0.4, 0.5, 0 ], 0.35, 14 ) );
		// row 1: things on top of a vehicle
		[ 'm2', 'm240', 'kord', 'pkt' ].forEach( ( t, i ) => put( i, 1, () => kit.at( [ 0, 0.2, 0.3 ], () => kit.machineGun( t, 0.9 ) ) ) );
		put( 4, 1, () => kit.bag( 0.6, 0.35, 0.4 ) ); put( 5, 1, () => kit.rucksack() ); put( 6, 1, () => kit.tarpRoll( 0.8, 0.09 ) ); put( 7, 1, () => { kit.at( [ - 0.2, 0, 0 ], () => kit.jerrycan() ); kit.at( [ 0.25, 0, 0 ], () => kit.jerrycan( { mat: 'coyote' } ) ); } ); put( 8, 1, () => kit.cooler() ); put( 9, 1, () => kit.crate( 0.45, 0.25, 0.3 ) );
		put( 10, 1, () => kit.rack( [ - 0.4, 0, - 0.3 ], [ 0.4, 0.35, 0.3 ] ) ); put( 11, 1, () => kit.slat( [ - 0.45, 0, 0 ], [ 0.45, 0, 0 ], [ 0.45, 0.6, 0.1 ], [ - 0.45, 0.6, 0.1 ], 9 ) );
		// row 2: running gear
		put( 0, 2, () => kit.at( [ 0, 0.34, 0 ], { yaw: - 1 }, () => kit.roadWheel( { r: 0.33, width: 0.45 } ) ) ); put( 1, 2, () => kit.at( [ 0, 0.34, 0 ], { yaw: - 1 }, () => kit.sprocket( { r: 0.3, teeth: 12, rings: 0.2 } ) ) ); put( 2, 2, () => kit.at( [ 0, 0.14, 0 ], { yaw: - 1 }, () => kit.roller( { r: 0.12, width: 0.4 } ) ) );
		put( 3, 2, () => { for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0.12, - 0.25 + i * 0.16 ], () => kit.plainLink( { width: 0.6, pitch: 0.16, thick: 0.07, pad: i > 1 } ) ); } ); put( 5, 2, () => kit.cable( [ [ - 0.8, 0.05, 0 ], [ 0, 0.05, 0.2 ], [ 0.6, 0.05, 0 ] ], 0.016 ) );
		put( 7.5, 2, () => kit.digits( '0123456789', 0.3 ) ); put( 10, 2, () => kit.chevron( 0.5 ) ); put( 11, 2, () => kit.barrel( [ [ 0.4, 0.09 ], [ - 0.4, 0.08 ] ], 0.055, { bands: [ 0 ] } ) );
		// row 3: aircraft parts, put together to something with wings
		kit.at( [ - 2.5, 1.0, 2.6 ], () => kit.with( { mat: 'alu' }, () => {

			kit.body( [ { z: - 2.2, y: - 0.05, w: 0, h: 0 }, { z: - 1.7, y: 0, w: 0.22, h: 0.2 }, { z: - 0.8, y: 0.03, w: 0.36, h: 0.34 }, { z: 0.4, y: 0, w: 0.4, h: 0.36, p: 3 }, { z: 1.6, y: 0, w: 0.28, h: 0.26 }, { z: 2.1, y: 0, w: 0.22, h: 0.22 } ] );
			for ( const s of [ - 1, 1 ] ) { kit.wing( { at: [ s * 0.35, 0, - 0.2 ], chord: 1.3, thick: 0.07 }, { at: [ s * 2.1, 0.05, 0.6 ], chord: 0.45, thick: 0.05 } ); kit.at( [ s * 1.2, - 0.02, 0.25 ], () => kit.pylon( 0.5, 0.16, 0.05 ) ); kit.gearLeg( [ s * 0.3, - 0.2, 0.4 ], [ s * 0.6, - 0.8, 0.4 ], 0.18, 0.12 ); }
			kit.wing( { at: [ 0, 0.2, 1.2 ], chord: 0.8, thick: 0.07 }, { at: [ 0, 1.0, 1.7 ], chord: 0.35 }, { up: [ 1, 0, 0 ], camber: 0 } );
			kit.at( [ 0, 0.2, 0 ], () => kit.canopy( [ { z: - 1.5, y: - 0.05, w: 0.02, h: 0.02 }, { z: - 1.2, y: 0, w: 0.16, h: 0.18 }, { z: - 0.8, y: 0.08, w: 0.2, h: 0.24 }, { z: - 0.3, y: 0.12, w: 0.16, h: 0.12 }, { z: 0.0, y: 0.12, w: 0.03, h: 0.02 } ], { frames: [ 1, 3 ] } ) );
			kit.duct( Array.from( { length: 16 }, ( _, i ) => [ Math.cos( i / 8 * Math.PI ) * 0.21, Math.sin( i / 8 * Math.PI ) * 0.21 ] ), 2.12, - 0.8 );

		} ) );
		kit.at( [ 3.5, 0.6, 3.2 ], () => { kit.rod( [ 0, - 0.6, 0 ], [ 0, 0, 0 ], 0.06 ); kit.rotor( { blades: 4, radius: 2.1, chord: 0.2 } ); } );

	} ) );

}

/** Looks enough like a vehicle definition for the view. */
export const BOARD = { id: 'board', side: 'blue', class: 'board', dims: {}, armor: [], turrets: [], modules: [], weapons: [], wheels: [], build };
`;export{e as default};