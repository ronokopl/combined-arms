var e=`// What T-72B3 and T-90M share: hull, running gear, tracks, engine deck, stern, bar armour and the fittings bolted to all of them. Every position that the definition knows is read from it.
// What tells the two apart lives in t72b3.js and t90m.js. Reference: docs/reference/ground-vehicles.md section 4, photos of the Army-2022 and "mod. 2016" series on Wikimedia Commons.
import { applyScheme, teethOf } from './plates.js';
import { TEX, add, mul, mad, sub, unit, len, dot, cross, clamp, wobble } from './kit.js';

export const UP = [ 0, 1, 0 ];
/** Slopes of the hull: plate under the nose, lower stern, stern. */
const NOSE = [ 0, - 0.857, - 0.516 ], LOW = [ 0, - 0.5286, 0.8489 ], REAR = [ 0, 0.119, 0.993 ];
export const glacisY = z => 1.42 + ( z + 2.316 ) * 0.404;
const lowZ = y => 3.1 + ( y - 0.47 ) * 0.6226, noseZ = y => - 2.6 - ( y - 0.47 ) * 1.66;
/** Skin of the hull; fenders, boxes, skirts and cages are drawn on their own. */
const BODY = /^(glacis_|roof_|deck|rear_|belly|lower_front|side_|upper_|bulge_)/;
/** Outer edge of the fenders, x. */
export const fenderX = def => Math.max( ...def.armor.find( p => p.id === 'fender_r' ).verts.map( v => v[ 0 ] ) );

export const lr = s => s > 0 ? 'r' : 'l';
/**
 * kit.onPlate() on the piece that owns this plate ( src/sim/vehicles/pieces ): what fn draws bends, hangs and leaves with it. The bone has to be chosen inside onPlate(), which goes back to the frame.
 * flex: how far a point gives way, in the coordinates of the frame. Both helpers draw in place what no piece owns.
 */
export const hung = ( def, kit, plate, flex, fn ) => { const p = def.pieces?.find( q => q.plates.includes( plate ) ); return p ? kit.on( p.frame, () => kit.with( { flex }, () => kit.onPlate( plate, ( w, l ) => kit.piece( p.id, () => fn( w, l ) ) ) ) ) : kit.onPlate( plate, fn ); };
/** The same for what stands beside the plates: call it inside on( frame ). */
export const onto = ( def, kit, id, flex, fn ) => def.pieces?.some( p => p.id === id ) ? kit.piece( id, () => kit.with( { flex }, fn ) ) : fn();
/** Torn scraps of sheet that stay under the bolts of a row when the panel itself is ripped off: n of them from a to b, pointing along d, curled towards o, with every bolt still in place. */
export function scraps( kit, a, b, n, d, o, mat = 'low' ) {

	const e = unit( sub( b, a ) ), turn = dot( cross( e, d ), o ) < 0;
	for ( let i = 0; i < n; i ++ ) {

		const m = mad( a, sub( b, a ), ( i + 0.5 ) / n ), w = 0.035 + 0.03 * wobble( i * 1.7, n, 3 ), l = 0.045 + 0.05 * Math.abs( wobble( i * 2.9, 5, n ) ), c = 0.012 + 0.03 * wobble( i * 1.3, n, 8 ), v = [ mad( m, e, - w ), mad( m, e, w ), mad( mad( mad( m, e, w * 0.5 ), d, l ), o, c ), mad( mad( mad( m, e, - w * 0.8 ), d, l * 0.7 ), o, c * 0.6 ) ];
		kit.plate( turn ? v.reverse() : v, 0.005, { mat, bevel: 0, lod: 1 } ); kit.bolt( mad( mad( m, d, 0.02 ), o, 0.006 ), o, 0.0095, { washer: false } );

	}

}

/** Surfaces both types use; paint = what differs from the scheme. Call it first. */
export function surfaces( def, kit, paint ) {

	applyScheme( def, kit ); kit.surface( 'paint', { dirt: 0.5, ...paint } );
	const { color } = kit.palette.rows[ kit.surfaces.get( 'paint' ) ], tone = k => color.map( v => Math.round( v * k ) );
	kit.surface( 'low', { from: 'paint', camo: null, dirt: 0.8 } );                                           // sheet beside the running gear
	kit.surface( 'bark', { from: 'wood', color: [ 80, 74, 64 ], dirt: 0.8, bump: 1.4 } );
	kit.surface( 'flap', { from: 'rubber', color: [ 34, 34, 33 ], dirt: 0.12 } );
	kit.surface( 'wheel', { from: 'paint', camo: null, dirt: 0.7, chip: 1.2 } );
	kit.surface( 'cast', { from: 'paint', tex: TEX.CAST, tile: 0.55, bump: 0.55 } );
	kit.surface( 'bars', { from: 'paint', camo: null, color: tone( 0.92 ), dirt: 0.7 } );
	kit.surface( 'cage', { from: 'paint', camo: null, color: tone( 0.66 ), dirt: 0.12, chip: 0 } );      // bars seen from afar: a third paint, the rest shade
	kit.surface( 'far', { from: 'paint', color: tone( 0.66 ), dirt: 0.3 } );                                         // boxes seen from afar: paint and the shade in the joints between them
	kit.surface( 'mesh', { from: 'dark', color: [ 50, 53, 45 ], metal: 0.1, rough: 0.8, tex: TEX.CANVAS, tile: 0.05, bump: 1.6 } );
	kit.surface( 'cap', { from: 'rubber', color: [ 44, 38, 37 ], rough: 0.72, dirt: 0.35 } );             // the smoke tubes wear big plum-black caps

}

// ---------------------------------------------------------------- hull

/**
 * Tub, fenders, hoods over the front wheels, driver's hatch and nose. top = height at which the hood leaves the fender boxes; flap = a rubber sheet hangs from its lip; hoods: false = the type draws its own, headlamps included.
 */
export function hull( def, kit, { top, flap = false, hoods = true } ) {

	const F = fenderX( def ), fan = p => p[ 0 ] > - 0.95 ? 0 : 0.75 * Math.exp( - ( ( ( p[ 2 ] - 2.3 ) / 0.5 ) ** 2 ) - ( ( p[ 1 ] - 1.2 ) / 0.35 ) ** 2 );
	kit.on( 'hull', () => {

		kit.with( { soot: fan }, () => kit.armour( p => BODY.test( p.id ), { bevel: 0.012, cell: 0.34, lod: 3 } ) );
		kit.cavity( [ - 0.95, 0.55, - 2.2 ], [ 0.95, 1.405, 0.95 ], { open: [ 'top' ] } );
		if ( def.armor.some( p => /^(cells|bins)_/.test( p.id ) ) ) kit.with( { soot: fan }, () => kit.armour( p => /^(cells|bins)_/.test( p.id ), { bevel: 0.016, cell: 0.3, lod: 3 } ) );
		for ( const p of def.armor ) if ( /^(cells|bins)_.*_top$/.test( p.id ) ) lid( kit, p );
		// the definition leaves out the wall of these boxes that faces the turret
		for ( const p of def.armor ) if ( /^(cells|bins)_.*_top$/.test( p.id ) ) { const c = k => p.verts.map( v => v[ k ] ), x = Math.min( ...c( 0 ).map( Math.abs ) ) * Math.sign( p.verts[ 0 ][ 0 ] ), z = c( 2 ), [ a, b ] = [ Math.min( ...z ), Math.max( ...z ) ].map( ( q, i ) => q + ( i ? - 0.004 : 0.004 ) ); kit.patch( ( x > 0 ? [ [ x, 1.15, a ], [ x, 1.15, b ], [ x, 1.516, b ], [ x, 1.516, a ] ] : [ [ x, 1.15, b ], [ x, 1.15, a ], [ x, 1.516, a ], [ x, 1.516, b ] ] ), [ - Math.sign( x ), 0, 0 ], { from: 0, lod: 3 } ); }
		kit.weld( [ [ - 1.06, glacisY( - 3.06 ) + 0.002, - 3.06 ], [ 1.06, glacisY( - 3.06 ) + 0.002, - 3.06 ] ], 0.009 );
		kit.both( s => {

			// fender: plate, turned-down edge, brackets from the tub
			kit.box( [ 1.24, 1.136, - 3.2 ], [ F, 1.15, 3.4 ], { bevel: 0, cell: 0.4, lod: 3 } ); kit.box( [ F - 0.012, 1.085, - 3.2 ], [ F, 1.166, 3.4 ], { bevel: 0.003, cell: 0.4, lod: 1 } );
			for ( const z of [ - 2.6, - 1.2, 0.2, 1.6 ] ) kit.prism( 'z', [ [ 1.24, 1.136 ], [ 1.6, 1.136 ], [ 1.24, 1.0 ] ], z - 0.008, z + 0.008, { bevel: 0, lod: 1 } );
			// the hood stands on the fender and leaves it bare when it goes: torn sheet along the front edge, its two feet
			const own = 'hood_' + lr( s ); if ( hoods ) onto( def, kit, own, p => ( - 2.45 - p[ 2 ] ) / 1.15, () => hood( kit, F, top, flap ) );
			if ( hoods && def.pieces ) kit.stump( own, () => { scraps( kit, [ 1.27, 1.146, - 3.2 ], [ F - 0.02, 1.146, - 3.2 ], 5, [ 0, - 0.35, - 0.94 ], [ 0, 0.94, - 0.35 ] ); for ( const x of [ 1.32, F - 0.08 ] ) kit.prism( 'x', [ [ - 2.44, 1.15 ], [ - 2.36, 1.15 ], [ - 2.36, 1.3 ], [ - 2.39, 1.31 ] ], x - 0.004, x + 0.004, { bevel: 0, lod: 1 } ); scraps( kit, [ 1.27, top - 0.004, - 2.31 ], [ F - 0.03, top - 0.004, - 2.31 ], 4, [ 0, 0.2, - 0.98 ], UP ); } );
			// rear end of the fender, curved down behind the drive wheel
			kit.skin( ( u, v ) => { const a = u * 1.35; return [ F - ( F - 1.11 ) * v, 1.143 - 0.24 * ( 1 - Math.cos( a ) ), 3.4 + 0.2 * Math.sin( a ) ]; }, [ 5, 1 ], 0.45, { double: true, lod: 2 } );
			if ( hoods ) headlamp( kit );
			// tow hook under the nose
			kit.shackle( [ 0.78, 0.84, noseZ( 0.84 ) ], NOSE, 1.05, UP );

		} );

		// nose edge: strip with the lugs that carry a mine plough, folded dozer blade below it
		kit.box( [ - 1.07, 0.955, - 3.462 ], [ 1.07, 1.005, - 3.41 ], { bevel: 0.008, lod: 2 } );
		for ( const x of [ - 0.86, - 0.56, - 0.3, 0.3, 0.56, 0.86 ] ) { kit.box( [ x - 0.028, 0.94, - 3.535 ], [ x + 0.028, 1.03, - 3.44 ], { bevel: 0.01, lod: 1 } ); kit.bolt( [ x, 0.985, - 3.535 ], [ 0, 0, - 1 ], 0.018 ); }
		kit.stand( [ 0, 0.71, noseZ( 0.71 ) ], NOSE, () => {

			kit.box( [ - 1.02, 0.02, - 0.2 ], [ 1.02, 0.045, 0.24 ], { bevel: 0.006, lod: 2 } ); kit.box( [ - 1.02, 0.02, 0.21 ], [ 1.02, 0.075, 0.25 ], { bevel: 0.008, lod: 1 } );
			for ( const x of [ - 0.8, - 0.4, 0, 0.4, 0.8 ] ) kit.box( [ x - 0.02, 0.04, - 0.18 ], [ x + 0.02, 0.07, 0.22 ], { bevel: 0.006, lod: 1 } );

		}, UP );
		// splash board behind the glacis, vision block, driver's hatch
		for ( const s of [ - 1, 1 ] ) kit.plate( s > 0 ? [ [ 0.03, 1.42, - 2.33 ], [ 0.03, 1.475, - 2.33 ], [ 1.12, 1.475, - 2.14 ], [ 1.12, 1.42, - 2.14 ] ] : [ [ - 1.12, 1.42, - 2.14 ], [ - 1.12, 1.475, - 2.14 ], [ - 0.03, 1.475, - 2.33 ], [ - 0.03, 1.42, - 2.33 ] ], 0.012, { bevel: 0.003, lod: 1 } );
		kit.bone( 'hatch_driver', { kind: 'hatch', axis: [ 0, 1, 0 ], open: - 2.1, at: [ 0.33, 1.44, - 1.62 ] } );   // swings aside under the gun
		kit.at( [ 0, 1.42, - 1.75 ], () => kit.hatch( 0.29, { h: 0.032, dome: 0.02, collar: 0.05, bone: 'hatch_driver' } ) ); kit.periscope( [ 0, 1.418, - 2.13 ], 0, { w: 0.26, h: 0.075, d: 0.13 } );
		for ( const s of [ - 1, 1 ] ) { kit.eye( [ s * 1.12, 1.42, - 2.02 ], UP, 0.045, 0.013, [ 1, 0, 0 ] ); kit.at( [ s * 0.62, 1.42, - 1.9 ], () => { kit.lathe( [ [ - 0.004, 0.085 ], [ 0.016, 0.085 ], [ 0.026, 0.07 ], [ 0.026, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.016, 0 ], UP, 0.075, 6, 0.008 ); } ); }

	} );

}

/**
 * Hood of pressed sheet over the front wheel: seen from the side it leaves the fender box level, bends down all the way, lies on the mudguard plate of the definition and rolls into an upright lip.
 * Outer edge rounded, cheeks on both sides, open below. F = outer x of the fender.
 */
function hood( kit, F, top, flap ) {

	const W = F + 0.006, R = 0.05, a = 1.153, m = clamp( ( top - a ) * 1.6, 0.4, 0.54 ), line = [ [ - 2.305, top ] ];
	for ( let i = 0; i <= 5; i ++ ) { const t = i / 5; line.push( [ - 2.36 - 0.9 * t, top + ( a - top ) * t * t * ( 3 - 2 * t ) - m * 0.9 * t * t * ( t - 1 ) ] ); }
	line.push( [ - 3.4, a - 0.14 * m ], [ - 3.53, a - 0.275 * m ], [ - 3.6, a - 0.365 * m - 0.012 ], [ - 3.645, 0.9 ], [ - 3.662, 0.845 ], [ - 3.656, 0.79 ] );
	const n = line.length - 1, at = u => { const i = Math.min( n - 1, Math.floor( u * n ) ), t = u * n - i; return [ 0, 1 ].map( k => line[ i ][ k ] + ( line[ i + 1 ][ k ] - line[ i ][ k ] ) * t ); };
	const out = u => { const p = at( Math.max( 0, u - 0.04 ) ), q = at( Math.min( 1, u + 0.04 ) ), l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); return [ ( q[ 1 ] - p[ 1 ] ) / l, - ( q[ 0 ] - p[ 0 ] ) / l ]; };
	/** Inner edge: along the hull behind, as wide as the track in front of it. Lower edge of the outer cheek. */
	const inner = z => 1.252 - 0.15 * clamp( ( - 3.3 - z ) / 0.14, 0, 1 ), hem = z => 0.93 - 0.14 * clamp( ( - 2.5 - z ) / 1.15, 0, 1 );
	const edge = ( u, d ) => { const p = at( u ), q = out( u ); return [ p[ 0 ] - q[ 0 ] * d, p[ 1 ] - q[ 1 ] * d ]; };
	kit.skin( ( u, v ) => { const w = Math.max( 0, v - 0.25 ) / 0.75 * Math.PI / 2, p = edge( u, R * ( 1 - Math.cos( w ) ) ), x0 = inner( p[ 0 ] ); return [ v < 0.25 ? x0 + ( W - R - x0 ) * v * 4 : W - R + R * Math.sin( w ), p[ 1 ], p[ 0 ] ]; }, [ n, 4 ], 0.8, { double: true, lod: 3 } );
	kit.skin( ( u, v ) => { const p = edge( u, R ); return [ W, p[ 1 ] + ( Math.min( p[ 1 ], hem( p[ 0 ] ) ) - p[ 1 ] ) * v, p[ 0 ] ]; }, [ n, 2 ], 0.8, { double: true, lod: 3 } );
	kit.skin( ( u, v ) => { const p = at( u ), low = p[ 0 ] > - 3.42 ? Math.min( p[ 1 ], 1.13 ) : Math.max( 0.79, 1.13 + ( p[ 0 ] + 3.42 ) * 1.6 ); return [ inner( p[ 0 ] ), low + ( p[ 1 ] - low ) * v, p[ 0 ] ]; }, [ n, 1 ], 0.4, { double: true, lod: 2 } );
	// folded rim along the lower edges, seam and screws that hold the hood
	kit.tube( [ ...[ 0, 0.3, 0.6, 0.85, 1 ].map( u => { const p = edge( u, R ); return [ W, hem( p[ 0 ] ), p[ 0 ] ]; } ), [ W - R, 0.79, - 3.657 ], [ 1.102, 0.79, - 3.657 ] ], 0.007, { seg: 5, lod: 1, round: 0.02 } );
	for ( const u of [ 2 / n, 5 / n ] ) { const p = at( u ), q = out( u ), N = [ 0, q[ 1 ], q[ 0 ] ]; kit.weld( [ [ 1.26, p[ 1 ] + 0.001, p[ 0 ] ], [ W - R, p[ 1 ] + 0.001, p[ 0 ] ] ], 0.006 ); kit.boltRow( mad( [ 1.3, p[ 1 ], p[ 0 ] + 0.035 ], N, - 0.002 ), mad( [ W - R - 0.02, p[ 1 ], p[ 0 ] + 0.035 ], N, - 0.002 ), 5, N, 0.0105 ); }
	for ( const u of [ 0.14, 0.27, 0.4, 0.52, 0.64, 0.75 ] ) { const p = edge( u, R + 0.05 ); kit.bolt( [ W, p[ 1 ], p[ 0 ] ], [ 1, 0, 0 ], 0.0105 ); }
	{ const u = 3.6 / n, p = at( u ), q = out( u ); kit.stand( [ ( 1.25 + W ) / 2, p[ 1 ], p[ 0 ] ], [ 0, q[ 1 ], q[ 0 ] ], () => kit.handle( [ - 0.09, 0, 0 ], [ 0.09, 0, 0 ], [ 0, 0.035, 0.012 ], 0.008, { seg: 5 } ) ); }
	if ( ! flap ) return;
	kit.with( { mat: 'flap', burns: true, ao: 0.8 }, () => kit.skin( ( u, v ) => [ 1.12 + ( F - 1.14 ) * v, 0.86 - ( 0.35 + 0.014 * wobble( v * 5, 3 ) - 0.03 * ( 2 * v - 1 ) ** 6 ) * u, - 3.642 + 0.09 * u * u + ( 0.022 * Math.sin( v * 5 + u * 3 ) + 0.012 * wobble( v * 7, u * 4 ) ) * u ], [ 6, 8 ], 0.6, { double: true, lod: 3 } ) );
	for ( let i = 0; i < 5; i ++ ) kit.bolt( [ 1.17 + i * ( F - 1.24 ) / 4, 0.828, - 3.662 ], [ 0, 0, - 1 ], 0.011 );

}

/** Lid of a fender box, all of it low, because the turret passes just above: raised plate with pressed ribs, hinges on the inner edge, clamps on the outer one. p = top plate of the box. */
function lid( kit, p ) {

	const x = p.verts.map( v => Math.abs( v[ 0 ] ) ), z = p.verts.map( v => v[ 2 ] ), y = p.verts[ 0 ][ 1 ], x0 = Math.min( ...x ), x1 = Math.max( ...x ), z0 = Math.min( ...z ), z1 = Math.max( ...z ), s = Math.sign( p.verts[ 0 ][ 0 ] ), n = Math.round( ( z1 - z0 ) / 1.05 ), l = ( z1 - z0 ) / n;
	for ( let i = 0; i < n; i ++ ) {

		const a = z0 + i * l + 0.03, b = a + l - 0.06, m = ( a + b ) / 2; kit.box( [ s * ( x0 + 0.03 ), y - 0.004, a ], [ s * ( x1 - 0.02 ), y + 0.012, b ], { bevel: 0.006, cell: 0, open: [ 'bottom' ], lod: 1 } );
		for ( const q of [ 0.36, 0.64 ] ) kit.box( [ s * ( x0 + ( x1 - x0 ) * q - 0.018 ), y + 0.008, a + 0.09 ], [ s * ( x0 + ( x1 - x0 ) * q + 0.018 ), y + 0.02, b - 0.09 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 0 } );
		for ( const q of [ a + 0.14, b - 0.14 ] ) { kit.hinge( [ s * ( x0 + 0.02 ), y + 0.014, q - 0.05 ], [ s * ( x0 + 0.02 ), y + 0.014, q + 0.05 ], 0.011, 3, { seg: 7 } ); kit.box( [ s * ( x1 - 0.06 ), y + 0.008, q - 0.018 ], [ s * ( x1 + 0.012 ), y + 0.024, q + 0.018 ], { bevel: 0.004, cell: 0, lod: 0 } ); kit.box( [ s * ( x1 - 0.004 ), y - 0.07, q - 0.015 ], [ s * ( x1 + 0.014 ), y + 0.022, q + 0.015 ], { bevel: 0.004, cell: 0, lod: 0 } ); }
		kit.handle( [ s * ( x1 - 0.09 ), y + 0.012, m - 0.07 ], [ s * ( x1 - 0.09 ), y + 0.012, m + 0.07 ], [ - s * 0.045, 0.006, 0 ], 0.008, { seg: 5 } );

	}

}

/** Headlamp in its wire basket on an arm from the fender box, a small marker lamp beside it. */
function headlamp( kit ) {

	const y = 1.4, z = - 2.86; kit.tube( [ [ 1.27, y - 0.05, z + 0.12 ], [ 1.1, y - 0.05, z + 0.12 ], [ 1.1, y, z + 0.1 ] ], 0.02, { seg: 8, round: 0.04 } );
	kit.at( [ 1.08, y, z ], () => {

		kit.lamp( 0.088, { depth: 0.13, mat: 'dark' } ); const loop = ( r, q ) => Array.from( { length: 12 }, ( _, i ) => [ Math.cos( i / 6 * Math.PI ) * r, Math.sin( i / 6 * Math.PI ) * r, q ] );
		kit.tube( loop( 0.112, 0.08 ), 0.008, { closed: true, seg: 6, lod: 1 } ); kit.tube( loop( 0.105, - 0.06 ), 0.007, { closed: true, seg: 6, lod: 1 } ); kit.tube( loop( 0.045, - 0.085 ), 0.006, { closed: true, seg: 5, lod: 0 } );
		for ( let i = 0; i < 6; i ++ ) { const a = ( i + 0.5 ) / 3 * Math.PI, c = Math.cos( a ), s = Math.sin( a ); kit.tube( [ [ c * 0.112, s * 0.112, 0.08 ], [ c * 0.105, s * 0.105, - 0.06 ], [ c * 0.045, s * 0.045, - 0.085 ] ], 0.006, { seg: 5, lod: 0 } ); }
		kit.at( [ - 0.17, 0.0, 0.06 ], () => { kit.lamp( 0.032, { depth: 0.07 } ); kit.rod( [ 0, - 0.03, 0.03 ], [ 0.17, - 0.05, 0.05 ], 0.01, { lod: 0 } ); } );

	} );

}

/**
 * Engine deck behind the turret: cover plate, two mesh panels over the radiators, air outlet under armoured flaps, containers on the rear fenders, and the exhaust on the left fender, 5.6 m from the nose.
 * spans = [ z0, z1 ] of the containers of the left and of the right side.
 */
export function deck( def, kit, { lift = 0.62 } = {} ) {

	const F = fenderX( def ), y = 1.42;
	kit.on( 'hull', () => {

		kit.box( [ - 1.02, y - 0.004, 1.16 ], [ 1.02, y + 0.02, 1.99 ], { bevel: 0.006, open: [ 'bottom' ], lod: 2 } );
		for ( const x of [ - 0.8, - 0.48, - 0.16, 0.16, 0.48, 0.8 ] ) kit.box( [ x - 0.03, y + 0.016, 1.3 ], [ x + 0.03, y + 0.031, 1.86 ], { bevel: 0.008, cell: 0, open: [ 'bottom' ], lod: 1 } );
		for ( const z of [ 1.2, 1.95 ] ) kit.boltRow( [ - 0.97, y + 0.02, z ], [ 0.97, y + 0.02, z ], 9, UP, 0.012 );
		// torsion bar that lifts the deck, with its brackets
		kit.rod( [ - 1.05, y + 0.045, 2.045 ], [ 1.05, y + 0.045, 2.045 ], 0.02, { seg: 10, lod: 1 } ); for ( const x of [ - 0.95, - 0.36, 0.36, 0.95 ] ) { kit.box( [ x - 0.045, y, 2.0 ], [ x + 0.045, y + 0.075, 2.09 ], { bevel: 0.01, lod: 1 } ); kit.bolt( [ x, y + 0.075, 2.045 ], UP, 0.015 ); }
		// radiator inlet: raised frame, wire mesh held down by strips
		kit.box( [ - 1.04, y - 0.004, 2.1 ], [ 1.04, y + 0.04, 2.76 ], { bevel: 0.01, open: [ 'bottom' ], lod: 2 } );
		for ( const s of [ - 1, 1 ] ) {

			const a = s * 0.05, b = s * 0.97; kit.box( [ a, y + 0.03, 2.15 ], [ b, y + 0.0425, 2.71 ], { mat: 'mesh', bevel: 0, open: [ 'bottom' ], lod: 3 } );
			for ( const z of [ 2.15, 2.43, 2.71 ] ) kit.box( [ a, y + 0.038, z - 0.013 ], [ b, y + 0.052, z + 0.013 ], { bevel: 0.003, cell: 0, lod: 1 } ); for ( const q of [ 0, 0.25, 0.5, 0.75, 1 ] ) kit.box( [ a + ( b - a ) * q - 0.012, y + 0.038, 2.14 ], [ a + ( b - a ) * q + 0.012, y + 0.051, 2.72 ], { bevel: 0.003, cell: 0, lod: 1 } );

		}
		// clamps between inlet and outlet, outlet grilles, flaps folded back over them
		for ( const x of [ - 0.9, - 0.45, 0, 0.45, 0.9 ] ) { kit.box( [ x - 0.03, y, 2.78 ], [ x + 0.03, y + 0.05, 2.86 ], { bevel: 0.01, lod: 1 } ); kit.bolt( [ x, y + 0.05, 2.82 ], UP, 0.016 ); }
		for ( const s of [ - 1, 1 ] ) {

			kit.at( [ s * 0.52, y, 3.1 ], () => kit.grille( 0.86, 0.36, 7, { h: 0.034, tilt: - 0.6, rim: 0.03, posts: 2 } ) ); kit.at( [ s * 0.52, y + 0.045, 2.9 ], { pitch: - lift }, () => { kit.box( [ - 0.45, - 0.006, 0 ], [ 0.45, 0.006, 0.24 ], { bevel: 0.003, cell: 0.2, lod: 2 } ); for ( const x of [ - 0.3, 0.3 ] ) kit.box( [ x - 0.02, 0, 0.02 ], [ x + 0.02, 0.018, 0.2 ], { bevel: 0.004, cell: 0, lod: 0 } ); } );
			kit.at( [ s * 1.13, y, 1.42 ], () => { kit.lathe( [ [ - 0.004, 0.075 ], [ 0.02, 0.075 ], [ 0.03, 0.062 ], [ 0.03, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.02, 0 ], UP, 0.066, 6, 0.007 ); } ); kit.eye( [ s * 1.13, y, 1.8 ], UP, 0.04, 0.012 ); kit.eye( [ s * 1.13, y, 3.2 ], UP, 0.045, 0.013 );
			kit.rod( [ s * 1.13, y + 0.02, 1.95 ], [ s * 1.13, y + 0.02, 2.75 ], 0.012, { lod: 1, mat: 'steel' } );   // crowbar in its clips

		}

		// containers behind the boxes of the definition: thin steel, so they are no plates there
		for ( const [ s, z0, z1, h ] of [ [ - 1, 1.33, 1.9, 1.41 ], [ - 1, 2.45, 3.34, 1.45 ], [ 1, 2.13, 2.72, 1.45 ], [ 1, 2.75, 3.34, 1.45 ] ] ) {

			const X = F - 0.03; kit.prism( 'z', [ [ s * 1.29, 1.15 ], [ s * X, 1.15 ], [ s * X, h - 0.08 ], [ s * ( X - 0.07 ), h ], [ s * 1.29, h ] ], z0, z1, { bevel: 0.012, lod: 3 } );
			kit.box( [ s * 1.33, h - 0.004, z0 + 0.06 ], [ s * ( X - 0.1 ), h + 0.012, z1 - 0.06 ], { bevel: 0.005, cell: 0, open: [ 'bottom' ], lod: 1 } ); for ( const z of [ z0 + 0.16, z1 - 0.16 ] ) kit.box( [ s * ( X - 0.12 ), h - 0.06, z - 0.02 ], [ s * ( X - 0.02 ), h + 0.02, z + 0.02 ], { bevel: 0.005, cell: 0, lod: 0 } ); kit.handle( [ s * 1.42, h + 0.012, ( z0 + z1 ) / 2 - 0.07 ], [ s * 1.42, h + 0.012, ( z0 + z1 ) / 2 + 0.07 ], [ s * 0.045, 0.006, 0 ], 0.008, { seg: 5 } );

		}

		// exhaust: a box with a sloping hood, blowing out to the left below it
		kit.with( { soot: p => p[ 1 ] < 1.3 ? 0.75 : 0.2, heat: { exhaust: 0.35 } }, () => {

			kit.prism( 'z', [ [ - 1.29, 1.15 ], [ - 1.29, 1.5 ], [ - 1.42, 1.51 ], [ - F - 0.02, 1.3 ], [ - F - 0.02, 1.275 ], [ - F + 0.1, 1.275 ], [ - F + 0.1, 1.15 ] ], 1.94, 2.4, { bevel: 0.008, cell: 0.1, lod: 3 } );
			for ( const z of [ 2.05, 2.17, 2.29 ] ) kit.tube( [ [ - 1.4, 1.515, z ], [ - F, 1.318, z ] ], 0.012, { seg: 6, lod: 0 } );

		} );
		kit.with( { soot: 0.95, heat: { exhaust: 0.85 } }, () => kit.stand( [ - F + 0.098, 1.212, 2.17 ], [ - 1, 0, 0 ], () => { kit.grille( 0.42, 0.08, 2, { h: 0.03, tilt: 0.4, rim: 0.014, posts: 3 } ); kit.patch( [ [ - 0.21, 0.02, 0.05 ], [ 0.21, 0.02, 0.05 ], [ 0.21, 0.02, - 0.05 ], [ - 0.21, 0.02, - 0.05 ] ], UP, { mat: 'inside' } ); }, UP ) );
		kit.hot( 'engine', [ 0, 1.45, 2.3 ], 0.8, 0.85, 0.46 ); kit.hot( 'exhaust', [ - 1.62, 1.22, 2.17 ], 0.22, 0.4, 0.75 );

	} );

}

/** Stern: gearbox cover, tow hooks, lamps, brackets, struts of the rear cage. links = number of spare track links hung on it. */
export function stern( def, kit, { links = 0 } = {} ) {

	kit.on( 'hull', () => {

		kit.stand( [ 0, 0.78, lowZ( 0.78 ) ], LOW, () => { kit.lathe( [ [ - 0.005, 0.25 ], [ 0.02, 0.25 ], [ 0.03, 0.235 ], [ 0.03, 0.12 ], [ 0.05, 0.1 ], [ 0.05, 0 ] ], { axis: 'y', lod: 2 } ); kit.boltRing( [ 0, 0.03, 0 ], UP, 0.205, 12, 0.014 ); }, UP );
		kit.weld( [ [ - 1.06, 1.12, 3.418 ], [ 1.06, 1.12, 3.418 ] ], 0.009 );
		kit.both( s => {

			kit.shackle( [ 0.76, 0.8, lowZ( 0.8 ) ], LOW, 1.15, UP );
			// covers of the final drives, tail lamp
			kit.stand( [ 0.42, 0.62, lowZ( 0.62 ) ], LOW, () => { kit.lathe( [ [ - 0.004, 0.1 ], [ 0.016, 0.1 ], [ 0.024, 0.085 ], [ 0.024, 0 ] ], { axis: 'y' } ); kit.boltRing( [ 0, 0.016, 0 ], UP, 0.085, 6, 0.01 ); }, UP );
			kit.at( [ 1.13, 1.3, 3.42 ], () => { kit.box( [ - 0.075, - 0.05, - 0.03 ], [ 0.075, 0.05, 0.035 ], { bevel: 0.008 } ); kit.at( [ - 0.025, 0, 0.04 ], { yaw: Math.PI }, () => kit.lamp( 0.034, { depth: 0.05, colour: 'red', mat: 'dark' } ) ); kit.handle( [ - 0.09, 0.055, 0.03 ], [ - 0.09, - 0.055, 0.03 ], [ 0, 0, 0.05 ], 0.007, { seg: 5 } ); } );

		} );
		if ( links ) for ( let i = 0; i < links; i ++ ) kit.stand( [ 0, 1.268, 3.415 ], REAR, () => kit.at( [ ( i - ( links - 1 ) / 2 ) * 0.185, 0.05, 0 ], { yaw: Math.PI / 2 }, () => kit.with( { keep: 0.6 }, () => kit.stamp( 'spare link', () => link( kit, 0.3 ) ) ) ), UP );

	} );

}

// ---------------------------------------------------------------- running gear

/** Wheels, drive wheel, idler, rollers and tracks. pockets = number of hollows in the wheel disc ( 6 on the T-72B3 photos, 8 on the T-90M ). */
export function gear( def, kit, { pockets } ) {

	const W = def.dims.trackWidth, P = def.dims.trackPitch, teeth = teethOf( def ), rim = 0.327, arm = 0.34;
	const place = ( list, name, spec, draw ) => list.forEach( ( w, i ) => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = \`\${ name }_\${ i }\`; kit.bone( n, { side: s, at, ...spec( w, i ) } ); kit.on( n, () => kit.at( at, () => kit.hand( s, () => kit.stamp( name, () => draw( w ) ) ) ) ); } );
	place( def.wheels, 'wheel', ( w, i ) => ( { kind: 'wheel', wheel: i, r: w.tyre, rubber: w.tyre - rim } ), w => { wheel( kit, W * 0.46, w.tyre, rim ); disc( kit, W * 0.46, pockets ); } );
	place( def.sprocket, 'sprocket', () => ( { kind: 'sprocket' } ), () => sprocket( kit, teeth * P / Math.PI / 2, teeth, W * 0.41 ) );
	place( def.idler, 'idler', w => ( { kind: 'roll', r: w.r } ), w => kit.roadWheel( { r: w.r, width: W * 0.84, gap: 0.12, rim: w.r - 0.026, bolts: null, mat: 'wheel', face: [ [ 0.004, w.r - 0.014 ], [ 0.004, w.r - 0.05 ], [ 0.05, w.r - 0.065 ], [ 0.07, 0.12 ], [ 0.03, 0.09 ], [ 0.02, 0 ] ] } ) );
	place( def.returnRollers, 'roller', w => ( { kind: 'roll', r: w.r } ), w => kit.roller( { r: w.r, width: W * 0.72, mat: 'wheel' } ) );
	def.wheels.forEach( ( w, i ) => {

		const s = Math.sign( w.x ), x = w.x - s * W * 0.42, piv = [ x - s * 0.08, w.y + 0.07, w.z - arm ]; kit.bone( \`arm_\${ i }\`, { kind: 'arm', wheel: i, reach: arm, at: piv } );
		kit.on( \`arm_\${ i }\`, () => kit.with( { ao: 0.35, heat: { tracks: 0.35 }, cap: 1 }, () => { kit.rod( [ piv[ 0 ] - s * 0.12, piv[ 1 ], piv[ 2 ] ], [ piv[ 0 ] + s * 0.05, piv[ 1 ], piv[ 2 ] ], 0.075, { seg: 12 } ); kit.tube( [ piv, [ x, w.y, w.z ] ], 0.055, { seg: 6 } ); } ) );

	} );
	kit.track( { teeth, thick: 0.07, link: () => link( kit, W ) } );

}

/** Pair of rubber-tyred discs, X = half their width: tyres, rims, backs, and the plain dish that stands in for disc() from afar. */
function wheel( kit, X, r, rim ) {

	const w = X - 0.05, c = 0.011, turn = { axis: 'x', cell: 0 };
	kit.with( { spins: true, ao: 0.8, heat: { tracks: 0.85 }, mat: 'rubber', burns: true }, () => { for ( const s of [ 1, - 1 ] ) { const a = s > 0 ? X - w : - X, b = a + w; kit.lathe( [ [ b - 0.002, rim ], [ b, r - c ], [ b - c, r ], [ a + c, r ], [ a, r - c ], [ a + 0.002, rim ] ], { ...turn, lod: s > 0 ? 3 : 2 } ); } } );
	kit.with( { spins: true, ao: 0.8, heat: { tracks: 0.6 }, mat: 'wheel' }, () => {

		kit.lathe( [ [ X - 0.004, rim + 0.012 ], [ X - 0.004, 0.294 ] ], { ...turn, lod: 2, face: 1 } ); kit.lathe( [ [ X - 0.004, 0.294 ], [ X - 0.118, 0.284 ], [ X - 0.118, 0 ] ], { ...turn, from: 2, lod: 2, face: 1 } ); kit.lathe( [ [ X - 0.004, rim ], [ X - 0.1, 0 ] ], { ...turn, from: 3, lod: 3, face: 1 } );
		for ( const [ p, q, face ] of [ [ 0.053, 0.08, - 1 ], [ - 0.053, - 0.08, 1 ], [ 0.004 - X, 0.05 - X, - 1 ] ] ) kit.lathe( [ [ p, rim + 0.012 ], [ q, 0 ] ], { ...turn, lod: 1, face } );

	} );

}

/** Outer disc of a road wheel in the two fine levels: a dish with hollows between broad ribs, flange with nuts, domed cap. X = outer edge. */
function disc( kit, X, n ) {

	// radius and depth from the outer edge; the last number says how much of the hollow is there
	const ring = [ [ 0.295, 0.004, 0 ], [ 0.287, 0.018, 0 ], [ 0.27, 0.05, 0 ], [ 0.258, 0.056, 0 ], [ 0.247, 0.058, 1 ], [ 0.178, 0.064, 1 ], [ 0.166, 0.064, 0 ], [ 0.148, 0.062, 0 ], [ 0.118, 0.06, 0 ] ], turn = [ 0, 0.15, 0.21, 0.5, 0.79, 0.85 ], hollow = [ 0, 0, 1, 1, 1, 0 ];
	const skin = ( rows, cols, lod ) => { const nv = n * cols.length; kit.levels( 1, { from: lod, lod, mat: 'wheel' }, l => {

		const id = [], at = ( i, j ) => { const [ r, d, k ] = ring[ rows[ clamp( i, 0, rows.length - 1 ) ] ], q = ( j + nv ) % nv, c = cols[ q % cols.length ], t = ( Math.floor( q / cols.length ) + turn[ c ] ) / n * Math.PI * 2; return [ X - d - 0.048 * k * hollow[ c ], Math.cos( t ) * r, - Math.sin( t ) * r ]; };
		for ( let i = 0; i < rows.length; i ++ ) { id.push( [] ); for ( let j = 0; j < nv; j ++ ) { const a = sub( at( i + 1, j ), at( i - 1, j ) ), b = sub( at( i, j + 1 ), at( i, j - 1 ) ); id[ i ].push( kit.sink.v( at( i, j ), [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], i === 0 ? 0.8 : 0.1, hollow[ cols[ j % cols.length ] ] * ring[ rows[ i ] ][ 2 ] ) ); } }
		for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let j = 0; j < nv; j ++ ) { const k = ( j + 1 ) % nv; kit.sink.t( id[ i ][ j ], id[ i + 1 ][ j ], id[ i + 1 ][ k ] ); kit.sink.t( id[ i ][ j ], id[ i + 1 ][ k ], id[ i ][ k ] ); }

	} ); };
	kit.with( { spins: true, ao: 0.8, heat: { tracks: 0.6 }, soot: p => clamp( ( X - p[ 0 ] - 0.066 ) * 11, 0, 0.42 ) }, () => { skin( [ 0, 1, 2, 3, 4, 5, 6, 8 ], [ 0, 1, 2, 3, 4, 5 ], 0 ); skin( [ 0, 2, 4, 5, 8 ], [ 0, 2, 3, 4 ], 1 ); } );
	kit.with( { mat: 'wheel', spins: true, ao: 0.85, heat: { tracks: 0.6 } }, () => {

		kit.lathe( [ [ X - 0.07, 0.122 ], [ X - 0.046, 0.12 ], [ X - 0.042, 0.112 ], [ X - 0.042, 0.082 ], [ X - 0.012, 0.074 ], [ X + 0.004, 0.056 ], [ X + 0.008, 0 ] ], { axis: 'x', crease: 34, lod: 2, cell: 0, face: 1 } );
		kit.boltRing( [ X - 0.042, 0, 0 ], [ 1, 0, 0 ], 0.099, 8, 0.0115, { washer: false } );

	} );

}

/** Drive wheel: two toothed rings on six spokes with daylight between them. R = pitch radius. */
function sprocket( kit, R, teeth, rings ) {

	const TAU = Math.PI * 2, pt = ( f, r ) => [ Math.cos( f / teeth * TAU ) * r, Math.sin( f / teeth * TAU ) * r ], t = 0.021, tooth = [ [ - 0.5, - 0.03 ], [ - 0.32, - 0.026 ], [ - 0.17, 0 ], [ - 0.075, 0.036 ], [ 0.075, 0.036 ], [ 0.17, 0 ], [ 0.32, - 0.026 ], [ 0.5, - 0.03 ] ].map( ( [ f, q ] ) => pt( f, R + q ) );
	kit.with( { spins: true, ao: 0.75, heat: { tracks: 0.7 }, mat: 'wheel' }, () => {

		for ( const s of [ 1, - 1 ] ) {

			for ( let k = 0; k < teeth; k ++ ) kit.at( [ s * rings, 0, 0 ], { pitch: k / teeth * TAU }, () => kit.stamp( 'tooth', () => kit.prism( 'x', [ ...tooth, pt( 0.5, 0.215 ), pt( - 0.5, 0.215 ) ].map( ( [ y, z ] ) => [ z, y ] ), - t, t, { bevel: 0, cell: 0, lod: 1 } ) ) );
			kit.lathe( [ [ s * ( rings + t ), R ], [ s * ( rings + t ), 0.2 ] ], { axis: 'x', face: s, from: 2, lod: s > 0 ? 3 : 2 } );
			for ( let k = 0; k < 6; k ++ ) kit.at( [ 0, 0, 0 ], { pitch: k / 6 * TAU }, () => kit.stamp( 'spoke' + s, () => kit.prism( 'x', [ [ - 0.05, 0.08 ], [ 0.05, 0.08 ], [ 0.034, 0.225 ], [ - 0.034, 0.225 ] ], s * rings - 0.016, s * rings + 0.012, { bevel: 0, cell: 0, lod: 1 } ) ) );

		}
		kit.lathe( [ [ rings + 0.018, 0.13 ], [ - rings - 0.018, 0.13 ] ], { axis: 'x', mat: 'dark', lod: 1, cell: 0 } );
		kit.lathe( [ [ rings + 0.005, 0.135 ], [ rings + 0.034, 0.132 ], [ rings + 0.04, 0.12 ], [ rings + 0.04, 0.085 ], [ rings + 0.075, 0.07 ], [ rings + 0.08, 0 ] ], { axis: 'x', lod: 2, cell: 0, face: 1 } ); kit.boltRing( [ rings + 0.04, 0, 0 ], [ 1, 0, 0 ], 0.104, 10, 0.012, { washer: false } );

	} );

}

/** One link: two shoes with two cleats each, joined by a pin with end connectors, guide horn between the wheels. Drawn some 190 times, so nothing is round. */
function link( kit, W ) {

	const p = 0.082, a = W / 2 - 0.028;
	for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.067, - 0.033 ], [ 0.067, - 0.033 ], [ 0.057, 0.035 ], [ 0.03, 0.035 ], [ 0.018, 0.006 ], [ - 0.018, 0.006 ], [ - 0.03, 0.035 ], [ - 0.057, 0.035 ] ], s * 0.032, s * a, { mat: 'track', bevel: 0, cell: 0, lod: 0 } );
	kit.box( [ - a, - 0.033, - 0.07 ], [ a, 0.022, 0.07 ], { mat: 'track', bevel: 0, cell: 0, from: 1, lod: 1, open: [ 'bottom' ] } ); kit.box( [ - a, 0.02, - 0.03 ], [ a, 0.036, 0.03 ], { mat: 'track', bevel: 0, cell: 0, from: 1, lod: 1, open: [ 'bottom' ] } );
	for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ p - 0.052, 0 ], [ p - 0.028, 0.028 ], [ p + 0.028, 0.028 ], [ p + 0.052, 0 ], [ p + 0.028, - 0.028 ], [ p - 0.028, - 0.028 ] ], s * a, s * ( W / 2 ), { mat: 'steel', bevel: 0, cell: 0, lod: 0 } );
	kit.prism( 'x', [ [ - 0.045, - 0.03 ], [ 0.045, - 0.03 ], [ 0.022, - 0.105 ], [ - 0.022, - 0.105 ] ], - 0.022, 0.022, { mat: 'steel', bevel: 0, cell: 0, lod: 1 } );

}

// ---------------------------------------------------------------- bar armour, tubes, masts, cloth

/**
 * Bar armour on a plate of the definition: thin bars on edge, seen as lines from the side and as slats from above, posts behind them. In the far levels fewer and thicker bars, at last a dark patch.
 * struts: points of the frame to which the panel is braced.
 */
export function cage( def, kit, id, { bars = 9, posts = 4, struts = [] } = {} ) {

	const { frame, verts } = def.armor.find( p => p.id === id ), high = Math.max( ...verts.map( v => v[ 1 ] ) ), tall = high - Math.min( ...verts.map( v => v[ 1 ] ) ), own = def.pieces?.find( p => p.plates.includes( id ) ).id;
	// held along the top: further down every bar bends its own way, like the fingers of a hand
	const give = p => ( high - p[ 1 ] ) / tall * ( 0.72 + 0.28 * wobble( ( p[ 0 ] + p[ 2 ] ) * 2.3, p[ 1 ] * 7 ) );
	hung( def, kit, id, give, ( w, l ) => {

		const a = w / 2, row = ( z, h, d, o ) => kit.box( [ - a, - d, z - h ], [ a, 0, z + h ], { mat: 'bars', bevel: 0, cell: own ? 0.34 : 0, open: [ 'left', 'right' ], ...o } );
		for ( let i = 0; i < bars; i ++ ) row( ( i / ( bars - 1 ) - 0.5 ) * l, 0.0035, 0.034, { lod: 1 } ); for ( let i = 0; i < 5; i ++ ) row( ( i / 4 - 0.5 ) * l, 0.011, 0.02, { from: 2, lod: 2 } );
		for ( let i = 0; i < posts; i ++ ) { const x = ( ( i + 0.12 ) / ( posts - 0.76 ) - 0.5 ) * w; kit.box( [ x - 0.014, - 0.046, - l / 2 ], [ x + 0.014, - 0.032, l / 2 ], { mat: 'bars', bevel: 0, cell: 0, lod: 1 } ); for ( const z of [ - 0.375, 0.125 ] ) kit.bolt( [ x, - 0.032, z * l ], UP, 0.009, { washer: false } ); }
		kit.patch( [ [ - a, - 0.03, l / 2 ], [ a, - 0.03, l / 2 ], [ a, - 0.03, - l / 2 ], [ - a, - 0.03, - l / 2 ] ], UP, { from: 3, mat: 'cage' } );

	} );
	kit.on( frame, () => {

		onto( def, kit, own, give, () => { for ( const [ p, q ] of struts ) kit.rod( p, q, 0.014, { seg: 8, lod: 1 } ); } );
		// torn off, the braces leave a bent end behind
		if ( own ) kit.stump( own, () => struts.forEach( ( [ p, q ], i ) => { const d = sub( p, q ), l = len( d ); if ( l > 0.1 ) kit.tube( [ q, mad( q, d, 0.3 ), mad( mad( q, d, 0.5 ), UP, ( 0.12 + 0.1 * wobble( i * 2.1, l * 9 ) ) * ( i % 2 ? 1 : - 1 ) * l ) ], 0.014, { seg: 6, lod: 1 } ); } ) );

	} );

}

/** Smoke tubes with their big dark caps: [ [ x, y, z, yaw, pitch ] .. ]. */
export function smoke( kit, list, r = 0.05, length = 0.3 ) {

	for ( const [ x, y, z, yaw, pitch ] of list ) kit.at( [ x, y, z ], { yaw, pitch }, () => kit.stamp( 'smoke tube', () => {

		kit.lathe( [ [ 0.02, 0 ], [ 0.02, r * 0.75 ], [ 0, r * 0.9 ], [ - length + 0.05, r * 0.9 ] ], { cell: 0 } );
		kit.lathe( [ [ - length + 0.08, r * 0.92 ], [ - length + 0.075, r * 1.12 ], [ - length + 0.008, r * 1.14 ], [ - length, r * 1.04 ], [ - length, r * 0.84 ], [ - length + 0.007, r * 0.8 ], [ - length + 0.007, 0 ] ], { mat: 'cap', crease: 40, cell: 0 } );

	} ) );

}

/** Weather sensor on its post, a stack of discs: stands on \`at\` in the current coordinates. */
export function mast( kit, at, h ) {

	kit.at( at, () => {

		kit.lathe( [ [ - 0.01, 0.085 ], [ 0.03, 0.085 ], [ 0.045, 0.05 ], [ h * 0.3, 0.046 ], [ h * 0.3, 0.075 ], [ h * 0.38, 0.075 ], [ h * 0.4, 0.045 ], [ h * 0.58, 0.05 ], [ h * 0.6, 0.082 ], [ h * 0.7, 0.082 ], [ h * 0.73, 0.055 ], [ h * 0.88, 0.05 ], [ h * 0.9, 0.024 ], [ h * 0.95, 0.024 ], [ h * 0.955, 0.042 ], [ h, 0.036 ], [ h, 0 ] ], { axis: 'y', crease: 50, cell: 0, lod: 2 } );
		for ( let i = 0; i < 5; i ++ ) { const y = h * ( 0.42 + i * 0.03 ); kit.lathe( [ [ y, 0.04 ], [ y + 0.003, 0.062 ], [ y + h * 0.015, 0.062 ], [ y + h * 0.015 + 0.003, 0.04 ] ], { axis: 'y', cell: 0, lod: 0 } ); } kit.boltRing( [ 0, 0.03, 0 ], UP, 0.07, 6, 0.008 );
		kit.rod( [ 0, h * 0.52, 0 ], [ 0.12, h * 0.52, 0.03 ], 0.018, { seg: 8 } ); kit.at( [ 0.15, h * 0.52, 0.035 ], () => kit.lathe( [ [ - 0.045, 0 ], [ - 0.032, 0.032 ], [ 0, 0.045 ], [ 0.032, 0.032 ], [ 0.045, 0 ] ], { axis: 'y', crease: 60 } ) );

	} );

}

/** Whip antenna on a thick rubber foot. */
export function whip( kit, name, at, length ) {

	kit.bone( name, { frame: 'turret', kind: 'sway', at, length, stiff: 7 } ); kit.antenna( name, at, length, { base: 0.2 } );
	kit.on( 'turret', () => kit.at( at, () => { kit.lathe( [ [ - 0.01, 0.075 ], [ 0.05, 0.075 ], [ 0.055, 0.055 ], [ 0.12, 0.05 ], [ 0.13, 0.04 ] ], { axis: 'y' } ); kit.lathe( [ [ 0.12, 0.058 ], [ 0.17, 0.05 ], [ 0.34, 0.026 ], [ 0.36, 0 ] ], { axis: 'y', mat: 'rubber', crease: 50 } ); } ) );

}

/** Canvas boot over the root of the gun: from an oblong of half width a, half height b, centre y0, at z0 to a collar of radius r at z1. Coordinates of the gun frame. */
export function boot( kit, { a, b, y0, z0, r, z1, mat = 'canvas' } ) {

	const pw = ( c, e ) => Math.sign( c ) * Math.abs( c ) ** e;
	kit.with( { mat, burns: true }, () => {

		kit.skin( ( u, v ) => { const t = v * Math.PI * 2, c = Math.cos( t ), s = Math.sin( t ), k = u ** 0.75, fold = 0.018 * Math.sin( u * 15 + 1.5 * Math.sin( t * 2 ) ) * Math.sin( u * Math.PI ) + 0.014 * wobble( c * 3, s * 3, u * 5 ), x = pw( c, 0.55 ) * a * ( 1 - k ) + c * r * k, y = ( pw( s, 0.55 ) * b + y0 ) * ( 1 - k ) + s * r * k; return [ x + c * fold, y + s * fold - 0.02 * Math.sin( u * Math.PI ), z0 + ( z1 - z0 ) * u ]; }, [ 9, 20 ], 0.7, { wrapV: true, lod: 2 } );
		for ( const z of [ z1 + 0.03 ] ) kit.lathe( [ [ z + 0.02, r + 0.004 ], [ z + 0.015, r + 0.012 ], [ z - 0.015, r + 0.012 ], [ z - 0.02, r + 0.004 ] ], { mat: 'webbing', lod: 1 } );

	} );

}

/** Barrel of the 2A46M-5 in its sleeve, on a bone of its own; z of the muzzle from the definition. Shape and picture only. */
export function tube125( def, kit ) {

	const Z = def.weapons.find( w => w.id === '2a46m5' ).muzzles[ 0 ][ 2 ];
	kit.bone( 'barrel', { frame: 'turret_gun', kind: 'recoil', weapon: '2a46m5', stroke: 0.3 } );
	kit.on( 'barrel', () => kit.with( { heat: { barrel: p => 1.05 + p[ 2 ] * 0.12 } }, () => {

		kit.barrel( [ [ - 0.4, 0.13 ], [ - 1.3, 0.122 ], [ - 2.2, 0.108 ], [ - 3.0, 0.102 ], [ - 3.8, 0.094 ], [ Z + 0.32, 0.086 ], [ Z + 0.31, 0.095 ], [ Z + 0.06, 0.095 ], [ Z, 0.089 ] ], 0.0625, { bands: [ - 1.36, - 2.1, - 2.96, - 4.35 ] } );
		// bore evacuator, reference mirror on the muzzle
		kit.lathe( [ [ - 3.02, 0.1 ], [ - 3.05, 0.12 ], [ - 3.1, 0.13 ], [ - 3.72, 0.13 ], [ - 3.77, 0.12 ], [ - 3.8, 0.093 ] ], { crease: 45, lod: 3 } ); for ( const q of [ - 3.14, - 3.68 ] ) kit.lathe( [ [ q + 0.016, 0.128 ], [ q + 0.013, 0.137 ], [ q - 0.013, 0.137 ], [ q - 0.016, 0.128 ] ], { lod: 1 } );
		kit.box( [ - 0.028, 0.088, Z + 0.1 ], [ 0.028, 0.142, Z + 0.24 ], { bevel: 0.008, lod: 1 } ); kit.boltRow( [ 0.02, 0.093, Z + 0.28 ], [ 0.02, 0.093, Z + 0.07 ], 2, UP, 0.008 );
		// cable of the sleeve heater along the top
		kit.tube( [ [ 0.02, 0.128, - 1.0 ], [ 0.02, 0.121, - 1.8 ], [ 0.02, 0.108, - 2.9 ] ], 0.008, { mat: 'black', lod: 0 } );

	} ) );

}

/** Unditching log along x, bark on, sawn ends, held by two straps. */
export function log( kit, at, length, r, mat = 'bark' ) {

	const bark = ( u, v ) => { const t = - v * Math.PI * 2, q = r * ( 1 + 0.08 * wobble( u * 7, Math.cos( t ) * 1.6, Math.sin( t ) * 1.6 ) - 0.1 * u + 0.03 * wobble( u * 30, t * 2, 3 ) ); return [ ( u - 0.5 ) * length, Math.cos( t ) * q + 0.02 * wobble( u * 3, 5 ), Math.sin( t ) * q ]; };
	kit.at( at, () => kit.with( { burns: true }, () => {

		kit.skin( bark, [ 10, 12 ], 1, { wrapV: true, lod: 3, mat } );
		for ( const s of [ 0, 1 ] ) { const m = mul( add( bark( s, 0 ), bark( s, 0.5 ) ), 0.5 ); kit.skin( ( u, v ) => { const p = bark( s, v ), k = 0.99 * ( s ? u : 1 - u ); return add( mul( p, 1 - k ), mul( m, k ) ); }, [ 1, 12 ], 1, { wrapV: true, lod: 3, mat: 'coyote' } ); }   // sawn ends
		for ( const s of [ - 0.3, 0.3 ] ) kit.at( [ s * length, 0, 0 ], () => kit.tube( Array.from( { length: 12 }, ( _, i ) => [ 0, Math.cos( i / 6 * Math.PI ) * r * 1.06, Math.sin( i / 6 * Math.PI ) * r * 1.06 ] ), 0.012, { closed: true, seg: 4, flat: true, mat: 'steel', lod: 1 } ) );

	} ) );

}

/** Polyline through points with a few of them drooping: hose or rope between fixed ends. */
export const droop = ( a, b, sag, n = 8 ) => Array.from( { length: n + 1 }, ( _, i ) => { const t = i / n; return mad( add( mul( a, 1 - t ), mul( b, t ) ), UP, - sag * 4 * t * ( 1 - t ) * ( len( sub( a, b ) ) > 0 ? 1 : 0 ) ); } );

/**
 * Corners of a plate in the frame kit.onPlate() gives to it, as ( u, v ) -> [ x, z ]: u runs along its upper edge, v from the upper to the lower one. For plates with slanting sides, split into tiles.
 */
export function quad( def, id ) {

	const v = def.armor.find( p => p.id === id ).verts, a = sub( v[ 1 ], v[ 0 ] ), b = sub( v[ 2 ], v[ 0 ] ), n = unit( [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ] ), dot = ( p, q ) => p[ 0 ] * q[ 0 ] + p[ 1 ] * q[ 1 ] + p[ 2 ] * q[ 2 ];
	const f = Math.abs( n[ 1 ] ) > 0.8 ? [ 0, 0, - 1 ] : UP, z = unit( mad( mul( f, - 1 ), n, dot( f, n ) ) ), x = [ n[ 1 ] * z[ 2 ] - n[ 2 ] * z[ 1 ], n[ 2 ] * z[ 0 ] - n[ 0 ] * z[ 2 ], n[ 0 ] * z[ 1 ] - n[ 1 ] * z[ 0 ] ];
	const p = v.map( q => [ dot( q, x ), dot( q, z ) ] ), mid = k => ( Math.min( ...p.map( q => q[ k ] ) ) + Math.max( ...p.map( q => q[ k ] ) ) ) / 2, [ mx, mz ] = [ mid( 0 ), mid( 1 ) ], c = p.map( q => [ q[ 0 ] - mx, q[ 1 ] - mz ] ).sort( ( s, t ) => s[ 1 ] - t[ 1 ] );
	const [ tl, tr ] = c.slice( 0, 2 ).sort( ( s, t ) => s[ 0 ] - t[ 0 ] ), [ bl, br ] = c.slice( 2 ).sort( ( s, t ) => s[ 0 ] - t[ 0 ] );
	return ( u, w ) => [ 0, 1 ].map( k => ( tl[ k ] * ( 1 - u ) + tr[ k ] * u ) * ( 1 - w ) + ( bl[ k ] * ( 1 - u ) + br[ k ] * u ) * w );

}
/** Outline of the part u0..u1, v0..v1 of a quad(). */
export const piece = ( q, u0, u1, v0 = 0, v1 = 1 ) => [ q( u0, v0 ), q( u1, v0 ), q( u1, v1 ), q( u0, v1 ) ];
`;export{e as default};