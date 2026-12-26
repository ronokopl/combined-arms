var e=`// Ready-made parts. Every export becomes a method of the kit: kit.hatch( .. ), kit.roadWheel( .. ). Pure JS.
// "Standing" parts are drawn on the plane y = 0 of the current coordinates, y out of the surface, facing -z: put them there with kit.stand( pos, normal, .. ).
import { boxPolys, bend, clamp, wobble, unit, sub, add, mul, mad, cross, dot, len, mix, foilPoint } from './geometry.js';
import { Belt } from './tracks.js';

const TAU = Math.PI * 2, ring = ( n, r, f = 0 ) => Array.from( { length: n }, ( _, i ) => { const t = ( i + f ) / n * TAU; return [ Math.cos( t ) * r, Math.sin( t ) * r ]; } );

// ---------------------------------------------------------------- fasteners and small steel

/** Hexagon head on a washer, standing at \`at\` along \`normal\`. r = half the width of the head. */
export function bolt( kit, at, normal, r = 0.011, o = {} ) {

	const mat = o.mat ?? '', lod = o.lod ?? ( r > 0.02 ? 1 : 0 ), h = r * 0.9;
	kit.stand( at, normal, () => kit.stamp( \`bolt \${ r } \${ mat || kit.st.mat } \${ o.washer } \${ lod } \${ kit.st.soot } \${ kit.st.flags } \${ kit.st.ao } \${ kit.st.heat }\`, () => kit.levels( 1, { mat: o.mat, lod }, () => {

		const { v, t } = kit.sink, q = ring( 6, r, 0.5 ), top = q.map( ( [ x, z ] ) => v( [ x, h, z ], [ x * 0.25 / r, 1, z * 0.25 / r ], 1, 0 ) );
		for ( let i = 1; i < 5; i ++ ) t( top[ 0 ], top[ i + 1 ], top[ i ] );
		for ( let i = 0; i < 6; i ++ ) { const a = q[ i ], b = q[ ( i + 1 ) % 6 ], n = [ a[ 0 ] + b[ 0 ], 0, a[ 1 ] + b[ 1 ] ], k = [ v( [ a[ 0 ], 0, a[ 1 ] ], n, 0, 1 ), v( [ b[ 0 ], 0, b[ 1 ] ], n, 0, 1 ), v( [ b[ 0 ], h, b[ 1 ] ], n, 0.8, 0 ), v( [ a[ 0 ], h, a[ 1 ] ], n, 0.8, 0 ) ]; t( k[ 0 ], k[ 2 ], k[ 1 ] ); t( k[ 0 ], k[ 3 ], k[ 2 ] ); }
		if ( o.washer !== false ) { const w = ring( 8, r * 1.55 ).map( ( [ x, z ] ) => v( [ x, r * 0.16, z ], [ x * 0.4 / r, 1, z * 0.4 / r ], 0.5, 0.4 ) ); for ( let i = 1; i < 7; i ++ ) t( w[ 0 ], w[ i + 1 ], w[ i ] ); }

	} ) ) );

}
/** n bolts from a to b, both ends included. */
export function boltRow( kit, a, b, n, normal, r, o ) { for ( let i = 0; i < n; i ++ ) bolt( kit, n > 1 ? mix( a, b, i / ( n - 1 ) ) : a, normal, r, o ); }
/** n bolts on a circle of radius R round c. */
export function boltRing( kit, c, normal, R, n, r, o = {} ) { kit.stand( c, normal, () => { for ( const [ x, z ] of ring( n, R, o.phase ?? 0 ) ) bolt( kit, [ x, 0, z ], [ 0, 1, 0 ], r, o ); } ); }

/** Weld bead along points, half sunk into the joint, with the ripples of the electrode. A long line keeps its uneven width in pieces of up to 12 cm: ripples 2 mm high cannot be told apart on it, but there would be hundreds of them. */
export function weld( kit, pts, r = 0.008, o = {} ) {

	let L = 0; for ( let i = 1; i < pts.length; i ++ ) L += len( sub( pts[ i ], pts[ i - 1 ] ) );
	const step = Math.max( r * 3.4, Math.min( 0.12, L / 24 ) ), q = []; for ( let i = 1; i < pts.length; i ++ ) { const n = Math.max( 1, Math.round( len( sub( pts[ i ], pts[ i - 1 ] ) ) / step ) ); for ( let k = i > 1 ? 1 : 0; k <= n; k ++ ) q.push( mix( pts[ i - 1 ], pts[ i ], k / n ) ); }
	kit.tube( q, t => r * ( 0.86 + 0.2 * Math.abs( Math.sin( t * L / step * 1.7 ) ) + 0.14 * wobble( t * L * 90, pts[ 0 ][ 0 ] * 9 ) ), { seg: 4, lod: 0, cap: false, ...o } );

}

/** Grab handle: a bar from a to b that stands off by \`out\` ( vector ). */
export function handle( kit, a, b, out, r = 0.008, o = {} ) { kit.tube( [ a, add( a, out ), add( b, out ), b ], r, { round: Math.min( len( out ) * 0.6, 0.04 ), lod: 1, ...o } ); }

/** Knuckle hinge along a-b. */
export function hinge( kit, a, b, r = 0.012, n = 3, o = {} ) { for ( let i = 0; i < n; i ++ ) kit.rod( mix( a, b, ( i + 0.04 ) / n ), mix( a, b, ( i + 0.96 ) / n ), r, { seg: 10, lod: r > 0.018 ? 1 : 0, ...o } ); }

/** Lifting eye or tie-down ring, standing. Bow in the x-y plane. */
export function eye( kit, at, normal, R = 0.045, r = 0.012, ahead, o = {} ) { kit.stand( at, normal, () => { const q = []; for ( let i = 0; i <= 8; i ++ ) { const t = i / 8 * Math.PI; q.push( [ Math.cos( t ) * R, Math.sin( t ) * R * 1.25, 0 ] ); } kit.tube( [ [ R, - 0.01, 0 ], ...q, [ - R, - 0.01, 0 ] ], r, { lod: 1, ...o } ); }, ahead ); }

/** Towing eye: two lugs, a pin and a D shackle hanging from it. Standing on the plate, the pin runs along x. */
export function shackle( kit, at, normal, s = 1, ahead ) {

	kit.stand( at, normal, () => {

		for ( const x of [ - 0.045, 0.045 ] ) kit.prism( 'x', [ [ - 0.075 * s, 0 ], [ 0.075 * s, 0 ], [ 0.055 * s, 0.09 * s ], [ - 0.055 * s, 0.09 * s ] ], ( x - 0.018 ) * s, ( x + 0.018 ) * s, { bevel: 0.006 } );
		kit.rod( [ - 0.085 * s, 0.05 * s, 0 ], [ 0.085 * s, 0.05 * s, 0 ], 0.019 * s, { seg: 10, mat: 'steel' } );
		kit.tube( bend( [ [ - 0.022 * s, 0.05 * s, 0 ], [ - 0.055 * s, 0.09 * s, 0.09 * s ], [ - 0.04 * s, 0.1 * s, 0.17 * s ], [ 0.04 * s, 0.1 * s, 0.17 * s ], [ 0.055 * s, 0.09 * s, 0.09 * s ], [ 0.022 * s, 0.05 * s, 0 ] ], 0.05 * s ), 0.017 * s, { seg: 8, lod: 1 } );

	}, ahead );

}

// ---------------------------------------------------------------- hatches, optics, openings

/** Round hatch lid, standing: ring, slightly domed lid, hinge behind, handle, lock. Lid on its own bone when o.bone is given ( must be of kind 'hatch', same place ). */
export function hatch( kit, R = 0.3, { h = 0.05, dome = 0.025, collar = 0.045, hinges = 2, bone = null, mat, pad = true } = {} ) {

	kit.lathe( [ [ - 0.02, R + collar ], [ h * 0.55, R + collar ], [ h * 0.7, R + collar - 0.012 ], [ h * 0.7, R + 0.004 ], [ - 0.02, R + 0.004 ] ], { axis: 'y', mat } );
	const lid = () => {

		kit.lathe( [ [ h * 0.25, R - 0.03 ], [ h * 0.3, R ], [ h, R ], [ h + 0.012, R - 0.014 ], [ h + dome * 0.75, R * 0.6 ], [ h + dome, 0 ] ], { axis: 'y', crease: 40, mat } );
		if ( pad ) kit.lathe( [ [ h * 0.25, 0 ], [ h * 0.25, R - 0.03 ] ], { axis: 'y', mat: 'black', lod: 1, face: - 1 } );   // padded underside, seen when it stands open
		kit.handle( [ - 0.07, h + dome * 0.7, - R * 0.55 ], [ 0.07, h + dome * 0.7, - R * 0.55 ], [ 0, 0.045, 0 ], 0.009 );
		kit.lathe( [ [ h, 0.045 ], [ h + dome + 0.02, 0.04 ], [ h + dome + 0.02, 0 ] ], { axis: 'y' } );

	};
	if ( bone ) { const M = kit.M, f = kit.flipped; kit.on( bone, () => { const m = kit.M, g = kit.flipped; kit.M = M; kit.flipped = f; lid(); kit.M = m; kit.flipped = g; } ); } else lid();
	for ( let i = 0; i < hinges; i ++ ) { const x = hinges > 1 ? ( i / ( hinges - 1 ) - 0.5 ) * R : 0; kit.box( [ x - 0.03, 0, R - 0.06 ], [ x + 0.03, h + 0.025, R + collar + 0.05 ], { bevel: 0.008, mat } ); kit.rod( [ x - 0.045, h * 0.6, R + collar + 0.03 ], [ x + 0.045, h * 0.6, R + collar + 0.03 ], 0.017, { seg: 10 } ); }

}

/** Dark room behind openings: a box seen from the inside. Put one under every hatch and under the turret, or an open wreck shows the ground through its floor. */
export function cavity( kit, lo, hi, { open = [] } = {} ) { kit.polys( boxPolys( lo, hi, open ).map( q => ( { v: q.v.slice().reverse() } ) ), { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); }

/** Vision block, standing, looking along -z: armoured hood with a slanted prism window. */
export function periscope( kit, at, yaw = 0, { w = 0.16, h = 0.085, d = 0.12, mat, normal = [ 0, 1, 0 ] } = {} ) {

	kit.stand( at, normal, () => kit.at( [ 0, 0, 0 ], { yaw }, () => {

		kit.prism( 'x', [ [ d / 2, 0 ], [ d / 2, h * 0.75 ], [ d * 0.3, h ], [ - d * 0.42, h ], [ - d * 0.36, h * 0.86 ], [ - d * 0.28, 0 ] ], - w / 2, w / 2, { bevel: 0.006, mat } );
		kit.plate( [ [ w * 0.42, h * 0.2, - d * 0.312 ], [ - w * 0.42, h * 0.2, - d * 0.312 ], [ - w * 0.42, h * 0.8, - d * 0.365 ], [ w * 0.42, h * 0.8, - d * 0.365 ] ], 0.012, { mat: 'glass', bevel: 0, lod: 2 } );
		for ( const s of [ - 1, 1 ] ) kit.box( [ s * w * 0.5, 0, - d * 0.5 ], [ s * w * 0.44, h, - d * 0.25 ], { bevel: 0.003, mat, lod: 0 } );

	} ) );

}

/** Window in a frame, standing: glass of w x l set \`deep\` below the rim. */
export function window( kit, w, l, { rim = 0.018, deep = 0.012, mat, glass = 'glass' } = {} ) {

	const a = w / 2, b = l / 2; kit.box( [ - a, 0, - b ], [ a, 0.004, b ], { mat: glass, bevel: 0, lod: 2 } );
	for ( const s of [ - 1, 1 ] ) { kit.box( [ s * a, 0, - b - rim ], [ s * ( a + rim ), deep + 0.004, b + rim ], { mat, bevel: 0.004, lod: 1 } ); kit.box( [ - a, 0, s * b ], [ a, deep + 0.004, s * ( b + rim ) ], { mat, bevel: 0.004, lod: 1 } ); }

}

/** Louvred grille, standing: frame w ( x ) by l ( z ), n blades across x, over a black opening. tilt in radians leans the blades. In level 2 one flatter blade covers as much of the opening as two did, so that the mean brightness stays. */
export function grille( kit, w, l, n, { h = 0.03, tilt = 0.6, rim = 0.03, bar = 0.0035, mat, posts = 0, hollow = true } = {} ) {

	const a = w / 2, b = l / 2; if ( hollow ) kit.box( [ - a, - 0.002, - b ], [ a, 0.003, b ], { mat: 'inside', bevel: 0, open: [ 'bottom' ] } );
	kit.with( { cap: Math.min( 1, kit.st.cap ) }, () => { for ( const s of [ - 1, 1 ] ) { kit.box( [ s * a, 0, - b - rim ], [ s * ( a + rim ), h + 0.004, b + rim ], { mat, bevel: 0.005 } ); kit.box( [ - a, 0, s * b ], [ a, h + 0.004, s * ( b + rim ) ], { mat, bevel: 0.005 } ); } } );
	const c = Math.cos( tilt ) * h * 0.5, s = Math.sin( tilt ) * h * 0.5;
	for ( let i = 0; i < n; i ++ ) { const z = - b + ( i + 0.5 ) / n * l; kit.polys( [ { v: [ [ a, h * 0.5 + c, z - s - bar ], [ - a, h * 0.5 + c, z - s - bar ], [ - a, h * 0.5 + c, z - s + bar ], [ a, h * 0.5 + c, z - s + bar ] ] }, { v: [ [ - a, h * 0.5 + c, z - s - bar ], [ a, h * 0.5 + c, z - s - bar ], [ a, h * 0.5 - c, z + s - bar ], [ - a, h * 0.5 - c, z + s - bar ] ] }, { v: [ [ a, h * 0.5 + c, z - s + bar ], [ - a, h * 0.5 + c, z - s + bar ], [ - a, h * 0.5 - c, z + s + bar ], [ a, h * 0.5 - c, z + s + bar ] ] } ], { mat, bevel: 0, cell: 0, lod: 1 } ); }
	for ( let i = 0; i < n; i += 2 ) { const m = Math.min( 2, n - i ), z = - b + ( i + m / 2 ) / n * l, w2 = m * ( s + Math.sign( s || 1 ) * bar ), t = h * 0.5 + c, u = h * 0.5 - c, f = [ [ - a, t, z - w2 ], [ a, t, z - w2 ], [ a, u, z + w2 ], [ - a, u, z + w2 ] ]; kit.polys( [ { v: f }, { v: f.slice().reverse() } ], { mat, bevel: 0, cell: 0, from: 2, lod: 2 } ); }
	// the bars of the frame one by one fall below the smallest part of level 2, the short sides sooner than the long ones: there it is one piece
	if ( rim > 0.01 && kit._lod( Math.sqrt( ( w + 2 * rim ) * ( l + 2 * rim ) ) ) > 1 ) { const y = h + 0.004, at = ( g, e ) => [ [ - a - g, e, - b - g ], [ - a - g, e, b + g ], [ a + g, e, b + g ], [ a + g, e, - b - g ] ], I = at( 0, y ), O = at( rim, y ), D = at( rim, 0 ), B = at( 0, 0 ); kit.polys( [ 0, 1, 2, 3 ].flatMap( i => { const j = ( i + 1 ) % 4; return [ { v: [ O[ i ], O[ j ], I[ j ], I[ i ] ] }, { v: [ D[ i ], D[ j ], O[ j ], O[ i ] ] }, { v: [ B[ j ], B[ i ], I[ i ], I[ j ] ] } ]; } ), { mat, bevel: 0, cell: 0, from: 2, lod: 2 } ); }
	for ( let i = 1; i <= posts; i ++ ) { const x = - a + i / ( posts + 1 ) * w; kit.box( [ x - 0.006, 0, - b ], [ x + 0.006, h + 0.002, b ], { mat, bevel: 0.002, lod: 1 } ); }

}

/** Lamp, standing, shining along -z: housing, reflector and lens; colour 'lamp' or 'red'. */
export function lamp( kit, r = 0.07, { depth = 0.09, colour = 'lamp', mat } = {} ) {

	kit.lathe( [ [ depth, 0 ], [ depth, r * 0.45 ], [ depth * 0.55, r * 0.9 ], [ 0, r ], [ - 0.012, r * 1.06 ], [ - 0.018, r * 1.02 ], [ - 0.018, r * 0.9 ], [ - 0.004, r * 0.88 ] ], { mat } );
	kit.lathe( [ [ - 0.004, r * 0.89 ], [ - 0.014, r * 0.5 ], [ - 0.017, 0 ] ], { mat: colour, crease: 60, face: - 1 } );

}

/** Brush guard of bent bars round a lamp cluster: w x h x d, open to the rear, bars every ~d. Local -z = forward. */
export function guard( kit, w, h, d, r = 0.009, bars = 3 ) { for ( let i = 0; i < bars; i ++ ) { const x = ( i / ( bars - 1 ) - 0.5 ) * w; kit.tube( [ [ x, 0, - d ], [ x, h, - d ], [ x, h, 0 ] ], r, { round: 0.05, lod: 1 } ); } for ( const y of [ h * 0.55, h ] ) kit.rod( [ - w / 2, y, - d ], [ w / 2, y, - d ], r, { lod: 1 } ); }

/** Row of launcher tubes on a base, standing, pointing along -z and up. tubes: [ { x, y, yaw } ], pitch in radians. */
export function launchers( kit, tubes, { r = 0.045, length = 0.24, pitch = 0.6, cap = true, mat } = {} ) { for ( const t of tubes ) kit.at( [ t.x, t.y ?? 0, t.z ?? 0 ], { yaw: t.yaw ?? 0, pitch }, () => { kit.lathe( [ [ 0.03, 0 ], [ 0.03, r * 0.7 ], [ 0, r ], [ - length, r ], [ - length, r * 0.86 ], [ - length + 0.05, r * 0.84 ] ], { mat } ); kit.lathe( cap ? [ [ - length + 0.018, r * 0.86 ], [ - length + 0.008, 0 ] ] : [ [ - length + 0.05, r * 0.85 ], [ - length + 0.05, 0 ] ], { mat: cap ? 'rubber' : 'inside', crease: 60, face: - 1 } ); } ); }

// ---------------------------------------------------------------- guns ( shapes only )

/**
 * Barrel along -z in a gun frame. profile [ [ z, radius ] .. ] from the breech end to the muzzle, bore = its radius; bands: [ z, .. ] clamps of the thermal sleeve.
 * The muzzle plane is the last z: keep it equal to the definition's muzzle.
 */
export function barrel( kit, profile, bore, { mat, bands = [], sleeve = 0.004, seg } = {} ) {

	const [ z, r ] = profile[ profile.length - 1 ], at = q => { for ( let i = 1; i < profile.length; i ++ ) if ( q >= profile[ i ][ 0 ] ) { const a = profile[ i - 1 ], b = profile[ i ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( q - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ); } return r; };
	kit.lathe( [ ...profile, [ z, bore + ( r - bore ) * 0.25 ], [ z + 0.006, bore ] ], { mat, seg, cell: 0.22, lod: 3 } );
	kit.lathe( [ [ z + 0.006, bore ], [ z + bore * 3, bore * 0.98 ], [ z + bore * 9, bore * 0.98 ] ], { mat: 'steel', inside: true, soot: 1, lod: 1 } ); kit.lathe( [ [ z + bore * 9, bore ], [ z + bore * 9 + 0.001, 0 ] ], { mat: 'inside', lod: 1, face: - 1 } );
	for ( const q of bands ) { const R = at( q ); kit.lathe( [ [ q + 0.022, R - 0.002 ], [ q + 0.02, R + sleeve ], [ q - 0.02, R + sleeve ], [ q - 0.022, R - 0.002 ] ], { mat, lod: 1 } ); kit.block( [ 0, R + sleeve, q ], [ 0.02, 0.018, 0.03 ], { mat, lod: 0 } ); }

}

/** Machine gun lying along -z, origin at the trunnion. type: 'm2' 'm240' 'kord' 'pkt'. length = trunnion to muzzle. */
export function machineGun( kit, type = 'm2', length = 1.1, { ammo = true } = {} ) {

	kit.with( { mat: 'dark', heat: { barrel: 0.25 } }, () => {

		const big = type === 'm2' || type === 'kord', w = big ? 0.075 : 0.06, h = big ? 0.12 : 0.11, back = big ? 0.42 : 0.3, r = big ? 0.0175 : 0.011;
		kit.box( [ - w / 2, - h * 0.6, - 0.22 ], [ w / 2, h * 0.4, back ], { bevel: 0.005 } ); kit.box( [ - w * 0.62, h * 0.32, - 0.16 ], [ w * 0.62, h * 0.52, back * 0.55 ], { bevel: 0.006 } );
		if ( type === 'm2' ) { kit.lathe( [ [ - 0.22, 0.033 ], [ - 0.55, 0.033 ], [ - 0.56, 0.024 ] ], { seg: 14 } ); for ( let i = 0; i < 6; i ++ ) for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.0325, 0, - 0.26 - i * 0.05 ], [ s, 0, 0 ], () => kit.lathe( [ [ 0, 0.011 ], [ 0.0012, 0 ] ], { axis: 'y', mat: 'inside', lod: 0, seg: 8, face: 1 } ) ); }
		kit.lathe( [ [ - 0.2, r * 1.5 ], [ - 0.5, r * 1.35 ], [ - length + 0.08, r ], [ - length + 0.08, r * 1.5 ], [ - length, r * 1.6 ], [ - length, r * 0.5 ], [ - length + 0.03, 0 ] ], { seg: 12 } );
		if ( type === 'm240' || type === 'pkt' ) { kit.rod( [ 0, - 0.045, - 0.2 ], [ 0, - 0.04, - length * 0.62 ], 0.012 ); kit.box( [ - 0.02, 0.05, - 0.28 ], [ 0.02, 0.085, - 0.24 ] ); }
		for ( const s of [ - 1, 1 ] ) kit.tube( [ [ s * 0.03, 0, back ], [ s * 0.05, 0.005, back + 0.06 ], [ s * 0.05, - 0.07, back + 0.09 ] ], 0.013, { seg: 8, round: 0.02, lod: 1, mat: 'black' } );
		kit.rod( [ 0.04, 0.02, 0.05 ], [ 0.085, 0.02, 0.05 ], 0.01, { lod: 0 } );

	} );
	if ( ammo ) kit.with( { mat: 'canvas' }, () => kit.box( [ - 0.32, - 0.12, - 0.1 ], [ - 0.08, 0.08, 0.06 ], { bevel: 0.01 } ) );

}

// ---------------------------------------------------------------- running gear. x = across the vehicle, + = its outer side

/**
 * Double road wheel at the origin, turning about x. r tyre radius, width over both discs, gap between them ( the guide horns run there ), rim = radius under the rubber.
 * face: profile [ [ x from the outer edge inwards, radius ] .. ] of the outer disc from the rim to the middle; bolts [ n, circle, size ].
 */
export function roadWheel( kit, { r, width, gap = 0.1, rim = r * 0.84, hub = r * 0.3, face = null, bolts = [ 10, r * 0.36, 0.013 ], mat = 'paint', cap = 0.03 } ) {

	const w = ( width - gap ) / 2, X = width / 2, prof = face ?? [ [ 0.004, rim ], [ 0.004, rim - 0.022 ], [ 0.03, rim - 0.035 ], [ w * 0.62, hub * 1.75 ], [ w * 0.62, hub * 1.25 ], [ w * 0.3, hub * 1.05 ], [ w * 0.3 - cap, hub * 0.9 ], [ w * 0.3 - cap - 0.012, hub * 0.55 ], [ w * 0.3 - cap - 0.012, 0 ] ];
	kit.with( { spins: true, ao: 0.8, heat: { tracks: 1 } }, () => {

		for ( const s of [ 1, - 1 ] ) {

			const a = s > 0 ? X - w : - X, b = a + w, c = Math.min( 0.012, w * 0.12 );
			kit.with( { mat: 'rubber', burns: true, heat: { tracks: 0.85 } }, () => kit.lathe( [ [ b - 0.002, rim ], [ b, rim + 0.012 ], [ b, r - c ], [ b - c, r ], [ a + c, r ], [ a, r - c ], [ a, rim + 0.012 ], [ a + 0.002, rim ] ], { axis: 'x', lod: s > 0 ? 3 : 2, cell: 0 } ) );
			kit.with( { mat }, () => kit.lathe( [ [ b - 0.003, rim - 0.012 ], [ b - 0.003, rim + 0.001 ], [ a + 0.003, rim + 0.001 ], [ a + 0.003, rim - 0.012 ], [ b - 0.003, rim - 0.012 ] ], { axis: 'x', lod: 1, cell: 0 } ) );

		}

		kit.with( { mat, heat: { tracks: 0.6 }, spins: true }, () => { kit.lathe( prof.map( ( [ x, q ] ) => [ X - x, q ] ), { axis: 'x', crease: 28, lod: 3, cell: 0, face: 1 } ); for ( const [ a, b, face ] of [ [ X - w + 0.012, X - w + 0.03, - 1 ], [ - X + w - 0.012, - X + w - 0.03, 1 ], [ - X + 0.03, - X + 0.05, - 1 ] ] ) kit.lathe( [ [ a, rim - 0.01 ], [ b, 0 ] ], { axis: 'x', lod: 1, cell: 0, face } ); } );
		if ( bolts ) kit.with( { mat }, () => { let k = 1; while ( k < prof.length - 1 && prof[ k ][ 1 ] > bolts[ 1 ] ) k ++; const [ p, q ] = [ prof[ k - 1 ], prof[ k ] ], x = X - p[ 0 ] - ( q[ 0 ] - p[ 0 ] ) * ( p[ 1 ] - bolts[ 1 ] ) / ( p[ 1 ] - q[ 1 ] || 1 ); for ( const [ y, z ] of ring( bolts[ 0 ], bolts[ 1 ] ) ) bolt( kit, [ x, y, z ], [ 1, 0, 0 ], bolts[ 2 ], { lod: 0, washer: false } ); } );

	} );

}

/** Toothed drive wheel. r = pitch radius ( teeth x link pitch / 2 pi ), tooth rings at x = +- rings; mat of the bolted-on rings may differ ( spare parts ). */
export function sprocket( kit, { r, teeth, rings, thick = 0.045, hub = 0.17, mat = 'paint', ringMat = 'steel', bolts = 11 } ) {

	kit.with( { spins: true, ao: 0.75, heat: { tracks: 0.8 } }, () => {

		const o = []; for ( let k = 0; k < teeth; k ++ ) for ( const [ f, q ] of [ [ - 0.3, - 0.024 ], [ - 0.17, 0.0 ], [ - 0.075, 0.036 ], [ 0.075, 0.036 ], [ 0.17, 0.0 ], [ 0.3, - 0.024 ] ] ) { const t = ( k + f ) / teeth * TAU; o.push( [ Math.cos( t ) * ( r + q ), Math.sin( t ) * ( r + q ) ] ); }
		const plain = ring( 12, r );
		for ( const s of [ 1, - 1 ] ) { kit.with( { mat: ringMat }, () => { kit.prism( 'x', o, s * rings - thick / 2, s * rings + thick / 2, { bevel: 0.005, lod: 1, cell: 0 } ); kit.prism( 'x', plain, s * rings - thick / 2, s * rings + thick / 2, { from: 2, lod: 3 } ); } ); }
		kit.with( { mat }, () => {

			kit.lathe( [ [ rings + thick / 2 + 0.012, r * 0.72 ], [ rings + thick / 2 + 0.012, r * 0.6 ], [ rings - 0.03, r * 0.52 ], [ rings - 0.03, hub ], [ rings + 0.05, hub * 0.92 ], [ rings + 0.075, hub * 0.6 ], [ rings + 0.075, 0 ] ], { axis: 'x', lod: 2, cell: 0, face: 1 } );
			kit.lathe( [ [ rings + 0.002, r * 0.5 ], [ - rings, r * 0.5 ] ], { axis: 'x', lod: 2, cell: 0 } );
			for ( const [ y, z ] of ring( bolts, r * 0.67 ) ) bolt( kit, [ rings + thick / 2 + 0.012, y, z ], [ 1, 0, 0 ], 0.015, { lod: 0, washer: false } );

		} );

	} );

}

/** Small rubber-tyred return roller, turning about x. */
export function roller( kit, { r, width, mat = 'paint' } ) { kit.with( { spins: true, ao: 0.4, heat: { tracks: 0.6 } }, () => { for ( const s of [ 1, - 1 ] ) { const a = s > 0 ? width * 0.14 : - width * 0.5, b = a + width * 0.36; kit.with( { mat: 'rubber', burns: true }, () => kit.lathe( [ [ b - 0.012, r * 0.78 ], [ b, r * 0.78 ], [ b, r ], [ a, r ], [ a, r * 0.78 ], [ a + 0.012, r * 0.78 ] ], { axis: 'x', cell: 0 } ) ); kit.with( { mat }, () => kit.lathe( [ [ b - 0.01, 0 ], [ b - 0.01, r * 0.8 ], [ a + 0.01, r * 0.8 ], [ a + 0.01, 0 ] ], { axis: 'x', cell: 0 } ) ); } } ); }

/** Draw for the right-hand side; s = -1 mirrors it to the left. */
export function hand( kit, s, fn ) { if ( s > 0 ) fn( kit ); else kit._under( [ - 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0 ], true, fn ); }

/**
 * Both tracks. count links of \`pitch\` a side ( left out: worked out from the definition ), belt centre at x = +- gauge / 2. link( kit ) draws one link of the right-hand track round its own
 * middle: +x the outer side, y away from the wheels, z along the belt, pins at z = +- pitch / 2 on y = 0; the wheels run on y = - thick / 2. Links are drawn in the two fine levels,
 * the coarse ones get a ribbon. teeth = of the sprocket.
 */
export function track( kit, { pitch = kit.def.dims.trackPitch, count = 0, gauge = kit.def.dims.trackGauge, width = kit.def.dims.trackWidth, thick = 0.07, teeth, link, mat = 'track' } ) {

	const spec = kit.tracks = { pitch, count, gauge, width, thick, teeth }; new Belt( kit.def, 1, spec ); count = spec.count; if ( count > 125 ) throw new Error( \`\${ kit.def.id }: more than 125 links a side\` );
	for ( const s of [ - 1, 1 ] ) {

		const name = s < 0 ? 'track_l' : 'track_r', first = s < 0 ? 0 : count; kit.bone( name, { kind: 'track', side: s } );
		kit.on( name, () => kit.with( { heat: { tracks: 0.17 }, ao: 0.85 }, () => {

			for ( let k = 0; k < count; k ++ ) kit.with( { link: first + k, cap: 1 }, () => kit.at( [ s * gauge / 2, 0, 0 ], () => hand( kit, s, () => kit.stamp( 'link', link ) ) ) );
			// ribbon: every cross-section hangs on its own link
			kit.with( { link: first }, () => kit.levels( 1, { mat, from: 2, lod: 3 }, l => {

				const x0 = s * gauge / 2 - width / 2, x1 = x0 + width, t = thick / 2, step = l === 2 ? 2 : 4, faces = [ [ x1, t, x0, t, [ 0, 1, 0 ] ], [ x0, - t, x1, - t, [ 0, - 1, 0 ] ], [ x0, t, x0, - t, [ - 1, 0, 0 ] ], [ x1, - t, x1, t, [ 1, 0, 0 ] ] ]; let last = null;
				for ( let k = 0; k <= count; k += k + step > count && k < count ? count - k : step ) { kit.st.id = first + k % count; const row = faces.map( f => [ kit.sink.v( [ f[ 0 ], f[ 1 ], - pitch / 2 ], f[ 4 ], 0.2, 0 ), kit.sink.v( [ f[ 2 ], f[ 3 ], - pitch / 2 ], f[ 4 ], 0.2, 0 ) ] ); if ( last ) row.forEach( ( q, i ) => { const o = last[ i ]; kit.sink.t( o[ 0 ], o[ 1 ], q[ 1 ] ); kit.sink.t( o[ 0 ], q[ 1 ], q[ 0 ] ); } ); last = row; }

			} ) );

		} ) );

	}

}

/** Plain steel link: body plate with pins, an optional rubber pad, an optional guide horn. */
export function plainLink( kit, { width, pitch, thick, pad = false, horn = 0.07, ribs = 1 } ) {

	const a = width / 2, t = thick / 2, p = pitch / 2;
	kit.box( [ - a, - t, - p * 0.8 ], [ a, t * 0.35, p * 0.8 ], { mat: 'track', bevel: 0.006, cell: 0 } );
	for ( const z of [ - p, p ] ) kit.rod( [ - a * 1.01, 0, z ], [ a * 1.01, 0, z ], thick * 0.24, { mat: 'steel', seg: 8, lod: 1 } );
	if ( pad ) for ( const x of [ - 0.52, 0.52 ] ) kit.block( [ x * a, t * 0.55, 0 ], [ a * 0.84, thick * 0.55, pitch * 0.72 ], { mat: 'pad', bevel: 0.008, cell: 0 } );
	else for ( let i = 0; i < ribs; i ++ ) kit.block( [ 0, t * 0.62, ( ribs > 1 ? i / ( ribs - 1 ) - 0.5 : 0 ) * pitch * 0.55 ], [ width * 0.97, thick * 0.5, pitch * 0.16 ], { mat: 'steel', bevel: 0.006, cell: 0 } );
	if ( horn ) kit.prism( 'x', [ [ - p * 0.5, - t ], [ p * 0.5, - t ], [ p * 0.2, - t - horn ], [ - p * 0.2, - t - horn ] ], - 0.022, 0.022, { mat: 'steel', bevel: 0.006, cell: 0, lod: 1 } );

}

/**
 * Everything that turns under the hull, placed from the definition: road wheels, arms, sprocket, idler, return rollers. Each argument is handed on to its part
 * ( roadWheel, sprocket, roller ); wheelOf( i ) may return other options for single wheels.
 */
export function runningGear( kit, { wheel = {}, wheelOf = null, sprocket: drive = {}, idler = {}, roller: small = {}, arm = 0.42, teeth } = {} ) {

	const d = kit.def, W = d.dims.trackWidth; const count = {};
	d.wheels.forEach( ( w, i ) => {

		const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], r = w.tyre ?? w.r, name = \`wheel_\${ i }\`; kit.bone( name, { kind: 'wheel', wheel: i, side: s, r, at, rubber: r - ( wheelOf?.( i )?.rim ?? wheel.rim ?? r * 0.84 ) } ); count[ s ] = ( count[ s ] || 0 ) + 1;
		kit.on( name, () => kit.at( at, () => hand( kit, s, () => { const own = wheelOf ? wheelOf( i ) : null; kit.stamp( 'wheel ' + r + JSON.stringify( own ?? '' ), () => roadWheel( kit, { r, width: W * 0.92, ...wheel, ...own } ) ); } ) ) );
		if ( arm ) { const f = \`arm_\${ i }\`, x = w.x - s * W * 0.42, piv = [ x - s * 0.08, w.y + 0.06, w.z - arm ]; kit.bone( f, { kind: 'arm', wheel: i, reach: arm, at: piv } ); kit.on( f, () => kit.with( { ao: 0.35, heat: { tracks: 0.35 }, cap: 1 }, () => { kit.rod( [ piv[ 0 ] - s * 0.12, piv[ 1 ], piv[ 2 ] ], [ piv[ 0 ] + s * 0.05, piv[ 1 ], piv[ 2 ] ], 0.075, { seg: 12 } ); kit.tube( [ piv, [ x, w.y, w.z ] ], 0.052, { seg: 6 } ); kit.rod( [ x - s * 0.04, w.y, w.z ], [ x + s * W * 0.3, w.y, w.z ], 0.05, { seg: 10 } ); } ) ); }

	} );
	const pitchR = teeth * d.dims.trackPitch / TAU;
	d.sprocket.forEach( w => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = s < 0 ? 'sprocket_l' : 'sprocket_r'; kit.bone( n, { kind: 'sprocket', side: s, at } ); kit.on( n, () => kit.at( at, () => hand( kit, s, () => kit.stamp( 'sprocket', () => sprocket( kit, { r: pitchR, teeth, rings: W * 0.41, ...drive } ) ) ) ) ); } );
	d.idler.forEach( w => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = s < 0 ? 'idler_l' : 'idler_r'; kit.bone( n, { kind: 'roll', side: s, r: w.r, at } ); kit.on( n, () => kit.at( at, () => hand( kit, s, () => kit.stamp( 'idler', () => roadWheel( kit, { r: w.r, width: W * 0.9, bolts: null, ...wheel, ...idler } ) ) ) ) ); } );
	( d.returnRollers || [] ).forEach( ( w, i ) => { const s = Math.sign( w.x ), at = [ w.x, w.y, w.z ], n = \`roller_\${ i }\`; kit.bone( n, { kind: 'roll', side: s, r: w.r, at } ); kit.on( n, () => kit.at( at, () => hand( kit, s, () => kit.stamp( 'roller', () => roller( kit, { r: w.r, width: W * 0.8, ...small } ) ) ) ) ); } );

}

// ---------------------------------------------------------------- stowage: gone from a wreck

/** Soft things fold into diamonds with the few points of level 2: from there on they are a plain block w by h by l on y = 0, narrower on top so that it looks as big as the soft shape, up to the level a part of this size reaches. fn draws the soft shape. */
function soft( kit, size, w, h, l, fn ) {

	kit.with( { cap: Math.min( 1, kit.st.cap ) }, fn );
	const a = [ [ - 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ] ], ring = ( y, k ) => a.map( ( [ x, z ] ) => [ x * w / 2 * k, y, z * l / 2 * k ] ), D = ring( 0, 0.98 ), U = ring( h * 0.94, 0.86 );
	kit.polys( [ { v: U }, ...a.map( ( _, i ) => ( { v: [ D[ i ], D[ ( i + 1 ) % 4 ], U[ ( i + 1 ) % 4 ], U[ i ] ] } ) ) ], { bevel: 0, cell: 0, from: 2, lod: kit._lod( size ) } );

}
/** Soft bag lying on y = 0, w ( x ) by h by l ( z ), sagging and creased; seed makes each one different. */
export function bag( kit, w, h, l, { mat = 'canvas', seed = 1, square = 0.42, straps = 2, creases = 0.05 } = {} ) {

	const pw = ( c, e ) => Math.sign( c ) * Math.abs( c ) ** e;
	kit.with( { burns: true, mat }, () => {

		const f = ( u, v ) => { const a = u * Math.PI, b = v * TAU, sy = pw( Math.sin( a ), square ), x = sy * pw( Math.cos( b ), square ), z = - sy * pw( Math.sin( b ), square ), y = pw( Math.cos( a ), square * 1.1 ), k = 1 + creases * wobble( x * 2.6 + seed * 9, y * 3.1, z * 2.6 ) + creases * 0.7 * wobble( x * 6 + seed, y * 7, z * 6 ), low = 1 + 0.07 * ( 1 - y ); return [ x * w / 2 * k * low, ( y * 0.5 + 0.5 ) * h * ( 1 - 0.05 * wobble( x * 2 + seed * 5, 0, z * 2 ) ), z * l / 2 * k * low ]; };
		const size = Math.max( Math.min( w, l ), h ) * 1.1; soft( kit, size, w, h, l, () => kit.skin( f, [ 7, 14 ], size, { wrapV: true } ) );
		kit.with( { mat: 'webbing' }, () => { for ( let i = 0; i < straps; i ++ ) { const x = ( ( i + 0.5 ) / straps - 0.5 ) * w * 0.72, q = []; for ( let k = 0; k <= 8; k ++ ) { const t = k / 8 * Math.PI, y = pw( Math.sin( t ), square ) * h * 0.505 + h * 0.5, z = pw( Math.cos( t ), square ) * l * 0.545; q.push( [ x, k === 0 || k === 8 ? h * 0.15 : y + 0.004, z ] ); } kit.tube( q, 0.011, { seg: 4, flat: true, lod: 0, cap: false } ); } } );

	} );

}
/** Military rucksack standing on y = 0, back towards +z: main bag, lid, side and front pouches, bed roll. */
export function rucksack( kit, { s = 1, mat = 'coyote', seed = 1, roll = true } = {} ) {

	bag( kit, 0.36 * s, 0.5 * s, 0.24 * s, { mat, seed, straps: 2 } ); kit.at( [ 0, 0.42 * s, - 0.01 ], () => bag( kit, 0.34 * s, 0.13 * s, 0.26 * s, { mat, seed: seed + 3, straps: 1 } ) );
	for ( const x of [ - 0.21, 0.21 ] ) kit.at( [ x * s, 0.06 * s, 0 ], () => bag( kit, 0.11 * s, 0.26 * s, 0.15 * s, { mat, seed: seed + x * 9, straps: 1 } ) ); kit.at( [ 0, 0.08 * s, - 0.15 * s ], () => bag( kit, 0.24 * s, 0.22 * s, 0.1 * s, { mat, seed: seed + 5, straps: 1 } ) );
	if ( roll ) kit.at( [ 0, - 0.02, - 0.1 * s ], () => tarpRoll( kit, 0.46 * s, 0.075 * s, { mat: 'canvas', seed } ) );

}
/** Rolled tarpaulin or net along x, lying on y = 0, tied with cords. */
export function tarpRoll( kit, length, r, { mat = 'tarp', seed = 1, cords = 3 } = {} ) {

	kit.with( { burns: true, mat }, () => {

		const f = ( u, v ) => { const b = v * TAU, x = ( u - 0.5 ) * length, end = Math.min( 1, Math.min( u, 1 - u ) * 14 ), cord = Math.min( 1, Math.abs( ( ( u * cords ) % 1 ) - 0.5 ) * 9 ), q = r * Math.sqrt( end ) * ( 0.9 + 0.1 * cord + 0.09 * wobble( x * 9 + seed * 7, Math.cos( b ) * 1.7, Math.sin( b ) * 1.7 ) + 0.05 * wobble( x * 30, b * 2.2, seed ) ); return [ x, Math.max( 0.0, r * 0.94 + Math.sin( b ) * q ), Math.cos( b ) * q * 1.04 ]; };
		// level 1 has few rows: the first and the last stand where the end is as thick as the rest, or the roll would run out to two points
		const n = Math.max( 8, Math.round( length * 15 ) ), rows = Math.round( n * 0.55 ), size = Math.max( r * 2, length * 0.5 ), blunt = ( u, v ) => { const i = Math.round( u * rows ); return f( i === 1 ? 1 / 14 : i === rows - 1 ? 13 / 14 : u, v ); };
		soft( kit, size, length, r * 1.8, r * 1.85, () => { kit.skin( f, [ n, 10 ], size, { wrapV: true, lod: 0 } ); kit.skin( blunt, [ n, 10 ], size, { wrapV: true, from: 1, lod: Math.min( 1, kit._lod( size ) ) } ); } );
		for ( let i = 0; i < cords; i ++ ) { const x = ( ( i + 0.5 ) / cords - 0.5 ) * length; kit.tube( ring( 9, r * 0.95 ).map( ( [ y, z ] ) => [ x, r * 0.94 + y, z ] ), 0.006, { closed: true, seg: 4, mat: 'webbing', lod: 0 } ); }

	} );

}
/** 20 l can standing on y = 0. */
export function jerrycan( kit, { mat = 'canvas' } = {} ) {

	kit.with( { mat, burns: mat !== 'paint' }, () => { kit.prism( 'z', [ [ - 0.17, 0 ], [ 0.17, 0 ], [ 0.17, 0.4 ], [ 0.12, 0.45 ], [ - 0.17, 0.45 ] ], - 0.08, 0.08, { bevel: 0.022, cell: 0 } ); for ( const s of [ - 1, 1 ] ) for ( const [ a, b ] of [ [ [ - 0.12, 0.06 ], [ 0.12, 0.36 ] ], [ [ - 0.12, 0.36 ], [ 0.12, 0.06 ] ] ] ) kit.rod( [ ...a, s * 0.08 ], [ ...b, s * 0.08 ], 0.008, { seg: 6, lod: 0 } ); for ( const z of [ - 0.045, 0, 0.045 ] ) handle( kit, [ - 0.1, 0.44, z ], [ 0.06, 0.44, z ], [ 0, 0.05, 0 ], 0.008, { lod: 0 } ); kit.lathe( [ [ 0.43, 0.032 ], [ 0.49, 0.03 ], [ 0.49, 0 ] ], { axis: 'y', seg: 12, lod: 0 } ); } );

}
/** Insulated cooler box on y = 0. */
export function cooler( kit, w = 0.6, h = 0.34, l = 0.34, { mat = 'white', lid = mat } = {} ) { kit.with( { burns: true }, () => { kit.box( [ - w / 2, 0, - l / 2 ], [ w / 2, h * 0.78, l / 2 ], { mat, bevel: 0.02, cell: 0 } ); kit.box( [ - w / 2 - 0.012, h * 0.79, - l / 2 - 0.012 ], [ w / 2 + 0.012, h, l / 2 + 0.012 ], { mat: lid, bevel: 0.02, cell: 0 } ); for ( const s of [ - 1, 1 ] ) handle( kit, [ s * w / 2, h * 0.5, - 0.08 ], [ s * w / 2, h * 0.5, 0.08 ], [ s * 0.03, 0, 0 ], 0.009, { mat: 'black' } ); } ); }
/** Ammunition or tool box on y = 0 with a lid seam, latches and a handle. */
export function crate( kit, w, h, l, { mat = 'canvas', burns = true } = {} ) { kit.with( { mat, burns }, () => { kit.box( [ - w / 2, 0, - l / 2 ], [ w / 2, h * 0.8, l / 2 ], { bevel: 0.006, cell: 0 } ); kit.box( [ - w / 2 - 0.004, h * 0.81, - l / 2 - 0.004 ], [ w / 2 + 0.004, h, l / 2 + 0.004 ], { bevel: 0.006, cell: 0 } ); for ( const x of w > 0.4 ? [ - 0.3, 0.3 ] : [ 0 ] ) kit.block( [ x * w, h * 0.78, - l / 2 - 0.008 ], [ 0.04, 0.07, 0.014 ], { lod: 0 } ); handle( kit, [ - 0.06, h * 0.5, - l / 2 ], [ 0.06, h * 0.5, - l / 2 ], [ 0, - 0.01, - 0.03 ], 0.006, { lod: 0 } ); } ); }
/** Steel tow cable along points with eyes at both ends; sag in metres hangs it between them. */
export function cable( kit, pts, r = 0.014, { sag = 0, mat = 'steel', eyes = true } = {} ) {

	const q = []; for ( let i = 0; i + 1 < pts.length; i ++ ) for ( let k = i ? 1 : 0; k <= 6; k ++ ) { const t = k / 6, p = mix( pts[ i ], pts[ i + 1 ], t ); p[ 1 ] -= sag * 4 * t * ( 1 - t ); q.push( p ); }
	kit.with( { mat }, () => { kit.tube( q, r, { seg: 8, lod: 2 } ); if ( eyes ) for ( const [ a, b ] of [ [ q[ 0 ], q[ 1 ] ], [ q[ q.length - 1 ], q[ q.length - 2 ] ] ] ) { const d = unit( sub( a, b ) ), s = unit( cross( d, [ 0.13, 0.97, 0.2 ] ) ), c = mad( a, d, r * 4 ); kit.tube( Array.from( { length: 10 }, ( _, i ) => { const t = i / 10 * TAU; return add( c, add( mul( d, Math.cos( t ) * r * 4.4 ), mul( s, Math.sin( t ) * r * 3 ) ) ); } ), r * 1.15, { closed: true, seg: 6, lod: 1 } ); } } );

}
/** Rack of tubes round a box lo..hi, open on top: posts every ~spacing, rails at the given heights ( 0..1 ), floor bars. sides: which of front rear left right get rails. */
export function rack( kit, lo, hi, { r = 0.013, rails = [ 0.05, 0.5, 1 ], spacing = 0.36, sides = [ 'rear', 'left', 'right' ], floor = 6, round = 0.06, mat } = {} ) {

	const [ x0, y0, z0 ] = lo, [ x1, y1, z1 ] = hi, h = t => y0 + ( y1 - y0 ) * t;
	kit.with( mat ? { mat } : {}, () => {

		const path = y => { const p = []; if ( sides.includes( 'left' ) ) p.push( [ x0, y, z0 ] ); if ( sides.includes( 'rear' ) ) p.push( [ x0, y, z1 ], [ x1, y, z1 ] ); if ( sides.includes( 'right' ) ) p.push( [ x1, y, z0 ] ); return p; };
		for ( const t of rails ) kit.tube( path( h( t ) ), t === 1 ? r * 1.2 : r, { round, lod: 2 } );
		const post = ( x, z ) => kit.rod( [ x, h( rails[ 0 ] ), z ], [ x, y1, z ], r * 0.9, { lod: 1 } );
		if ( sides.includes( 'rear' ) ) { const n = Math.max( 1, Math.round( ( x1 - x0 ) / spacing ) ); for ( let i = 0; i <= n; i ++ ) post( clamp( x0 + ( x1 - x0 ) * i / n, x0 + round * 0.4, x1 - round * 0.4 ), z1 ); }
		const m = Math.max( 1, Math.round( ( z1 - z0 ) / spacing ) ); for ( const [ s, x ] of [ [ 'left', x0 ], [ 'right', x1 ] ] ) if ( sides.includes( s ) ) for ( let i = 0; i < m; i ++ ) post( x, z0 + ( z1 - z0 ) * i / m );
		for ( let i = 0; i < floor; i ++ ) { const x = x0 + ( x1 - x0 ) * ( i + 0.5 ) / floor; kit.rod( [ x, h( rails[ 0 ] ), z0 ], [ x, h( rails[ 0 ] ), z1 ], r * 0.8, { lod: 1 } ); }

	} );

}

/** Whip antenna, standing, on a bone of kind 'sway' whose pivot is this point. */
export function antenna( kit, bone, at, length = 2.6, { r = 0.0075, base = 0.16, mat = 'black' } = {} ) {

	kit.on( kit.bones[ kit.boneId.get( bone ) ].frame, () => kit.at( at, () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.05 ], [ 0.03, 0.034 ], [ base * 0.6, 0.03 ], [ base, 0.022 ], [ base, 0 ] ], { axis: 'y', mat: 'rubber' } ); kit.boltRing( [ 0, 0.02, 0 ], [ 0, 1, 0 ], 0.04, 4, 0.006 ); } ) );
	kit.on( bone, () => kit.at( at, () => kit.with( { mat, burns: true, ao: 1, flex: p => clamp( ( p[ 1 ] - base ) / ( length - base ), 0, 1 ) }, () => { const q = []; for ( let i = 0; i <= 10; i ++ ) q.push( [ 0, base * 0.8 + ( length - base * 0.8 ) * i / 10, 0 ] ); kit.tube( q, t => r * ( 1.5 - 0.95 * t ), { seg: 6, lod: 2 } ); } ) ) );

}

// ---------------------------------------------------------------- markings

/** Strokes of the digits in a box 1 x 1, top left = 0, 0. */
const SIX = [ [ 0.95, 0.12 ], [ 0.72, 0 ], [ 0.32, 0 ], [ 0.05, 0.2 ], [ 0, 0.5 ], [ 0, 0.8 ], [ 0.28, 1 ], [ 0.72, 1 ], [ 1, 0.8 ], [ 1, 0.62 ], [ 0.72, 0.42 ], [ 0.28, 0.42 ], [ 0.02, 0.6 ] ], DIGIT = [
	[ [ [ 0.5, 0 ], [ 0.72, 0 ], [ 1, 0.18 ], [ 1, 0.82 ], [ 0.72, 1 ], [ 0.28, 1 ], [ 0, 0.82 ], [ 0, 0.18 ], [ 0.28, 0 ], [ 0.5, 0 ] ] ], [ [ [ 0.22, 0.22 ], [ 0.58, 0 ], [ 0.58, 1 ] ] ],
	[ [ [ 0, 0.26 ], [ 0.06, 0.1 ], [ 0.3, 0 ], [ 0.7, 0 ], [ 1, 0.14 ], [ 1, 0.34 ], [ 0.86, 0.5 ], [ 0.02, 1 ], [ 1, 1 ] ] ], [ [ [ 0, 0.14 ], [ 0.28, 0 ], [ 0.7, 0 ], [ 0.95, 0.13 ], [ 0.95, 0.35 ], [ 0.7, 0.47 ], [ 0.36, 0.47 ] ], [ [ 0.68, 0.47 ], [ 1, 0.62 ], [ 1, 0.85 ], [ 0.7, 1 ], [ 0.28, 1 ], [ 0, 0.86 ] ] ],
	[ [ [ 0.74, 1 ], [ 0.74, 0 ], [ 0, 0.7 ], [ 1, 0.7 ] ] ], [ [ [ 0.95, 0 ], [ 0.1, 0 ], [ 0.05, 0.45 ], [ 0.3, 0.38 ], [ 0.7, 0.38 ], [ 1, 0.54 ], [ 1, 0.83 ], [ 0.72, 1 ], [ 0.28, 1 ], [ 0, 0.86 ] ] ], [ SIX ], [ [ [ 0, 0 ], [ 1, 0 ], [ 0.38, 1 ] ] ],
	[ [ [ 0.3, 0.47 ], [ 0.05, 0.34 ], [ 0.05, 0.13 ], [ 0.3, 0 ], [ 0.7, 0 ], [ 0.95, 0.13 ], [ 0.95, 0.34 ], [ 0.7, 0.47 ], [ 0.3, 0.47 ], [ 0, 0.63 ], [ 0, 0.85 ], [ 0.3, 1 ], [ 0.7, 1 ], [ 1, 0.85 ], [ 1, 0.63 ], [ 0.7, 0.47 ] ] ], [ SIX.map( ( [ x, y ] ) => [ 1 - x, 1 - y ] ) ] ];
/** Strokes of the capital letters in the same box, block letters as painted through a stencil. */
const RIM = [ [ 1, 0.2 ], [ 0.72, 0 ], [ 0.28, 0 ], [ 0, 0.2 ], [ 0, 0.8 ], [ 0.28, 1 ], [ 0.72, 1 ], [ 1, 0.8 ] ], BOWL = [ [ 0, 0 ], [ 0.72, 0 ], [ 1, 0.14 ], [ 1, 0.38 ], [ 0.72, 0.52 ], [ 0, 0.52 ] ], LETTER = {
	A: [ [ [ 0, 1 ], [ 0, 0.28 ], [ 0.28, 0 ], [ 0.72, 0 ], [ 1, 0.28 ], [ 1, 1 ] ], [ [ 0, 0.62 ], [ 1, 0.62 ] ] ], B: [ [ [ 0, 0.5 ], [ 0, 0 ], [ 0.7, 0 ], [ 0.95, 0.12 ], [ 0.95, 0.36 ], [ 0.7, 0.48 ], [ 0, 0.48 ], [ 0, 1 ], [ 0.72, 1 ], [ 1, 0.86 ], [ 1, 0.62 ], [ 0.72, 0.48 ] ] ], C: [ RIM ],
	D: [ [ [ 0, 0.5 ], [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.22 ], [ 1, 0.78 ], [ 0.7, 1 ], [ 0, 1 ], [ 0, 0.5 ] ] ], E: [ [ [ 1, 0 ], [ 0, 0 ], [ 0, 1 ], [ 1, 1 ] ], [ [ 0, 0.48 ], [ 0.8, 0.48 ] ] ], F: [ [ [ 1, 0 ], [ 0, 0 ], [ 0, 1 ] ], [ [ 0, 0.48 ], [ 0.8, 0.48 ] ] ], G: [ [ ...RIM, [ 1, 0.55 ], [ 0.6, 0.55 ] ] ],
	H: [ [ [ 0, 0 ], [ 0, 1 ] ], [ [ 1, 0 ], [ 1, 1 ] ], [ [ 0, 0.5 ], [ 1, 0.5 ] ] ], I: [ [ [ 0.5, 0 ], [ 0.5, 1 ] ] ], J: [ [ [ 1, 0 ], [ 1, 0.8 ], [ 0.72, 1 ], [ 0.28, 1 ], [ 0, 0.8 ] ] ], K: [ [ [ 0, 0 ], [ 0, 1 ] ], [ [ 1, 0 ], [ 0.08, 0.58 ] ], [ [ 0.38, 0.42 ], [ 1, 1 ] ] ], L: [ [ [ 0, 0 ], [ 0, 1 ], [ 1, 1 ] ] ],
	M: [ [ [ 0, 1 ], [ 0, 0 ], [ 0.5, 0.55 ], [ 1, 0 ], [ 1, 1 ] ] ], N: [ [ [ 0, 1 ], [ 0, 0 ], [ 1, 1 ], [ 1, 0 ] ] ], O: [ [ [ 0.5, 0 ], ...RIM.slice( 2, 7 ), [ 1, 0.8 ], [ 1, 0.2 ], [ 0.72, 0 ], [ 0.5, 0 ] ] ], P: [ BOWL, [ [ 0, 0 ], [ 0, 1 ] ] ], Q: [ [ [ 0.5, 0 ], ...RIM.slice( 2, 7 ), [ 1, 0.8 ], [ 1, 0.2 ], [ 0.72, 0 ], [ 0.5, 0 ] ], [ [ 0.6, 0.7 ], [ 1, 1 ] ] ],
	R: [ BOWL, [ [ 0, 0 ], [ 0, 1 ] ], [ [ 0.55, 0.52 ], [ 1, 1 ] ] ], S: [ [ [ 1, 0.18 ], [ 0.72, 0 ], [ 0.28, 0 ], [ 0, 0.16 ], [ 0, 0.36 ], [ 0.25, 0.48 ], [ 0.75, 0.52 ], [ 1, 0.64 ], [ 1, 0.84 ], [ 0.72, 1 ], [ 0.28, 1 ], [ 0, 0.82 ] ] ], T: [ [ [ 0, 0 ], [ 1, 0 ] ], [ [ 0.5, 0 ], [ 0.5, 1 ] ] ],
	U: [ [ [ 0, 0 ], [ 0, 0.8 ], [ 0.28, 1 ], [ 0.72, 1 ], [ 1, 0.8 ], [ 1, 0 ] ] ], V: [ [ [ 0, 0 ], [ 0.5, 1 ], [ 1, 0 ] ] ], W: [ [ [ 0, 0 ], [ 0.2, 1 ], [ 0.5, 0.4 ], [ 0.8, 1 ], [ 1, 0 ] ] ], X: [ [ [ 0, 0 ], [ 1, 1 ] ], [ [ 1, 0 ], [ 0, 1 ] ] ], Y: [ [ [ 0, 0 ], [ 0.5, 0.5 ], [ 1, 0 ] ], [ [ 0.5, 0.5 ], [ 0.5, 1 ] ] ], Z: [ [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ] ], '-': [ [ [ 0.15, 0.5 ], [ 0.85, 0.5 ] ] ], 'И': [ [ [ 0, 0 ], [ 0, 1 ], [ 1, 0 ], [ 1, 1 ] ] ] };
/** Corners of a line rounded with radius r in as few pieces as keep it within \`off\` metres of the curve, at most \`most\`; a blunt corner that is closer than that to its curve stays as it is. */
function soften( pts, r, off, most ) {

	const out = [ pts[ 0 ] ];
	for ( let i = 1; i + 1 < pts.length; i ++ ) {

		const p = pts[ i ], a = sub( pts[ i - 1 ], p ), b = sub( pts[ i + 1 ], p ), la = len( a ), lb = len( b ), d = Math.min( r, la * 0.48, lb * 0.48 ), s = mad( p, a, d / la ), e = mad( p, b, d / lb ), sag = len( sub( mix( s, e, 0.5 ), p ) ) / 2;
		if ( sag <= off && dot( a, b ) < - 0.35 * la * lb ) { out.push( p ); continue; } const n = Math.min( most, Math.ceil( Math.sqrt( sag / off ) ) ); for ( let k = 0; k <= n; k ++ ) { const t = k / n; out.push( mix( mix( s, p, t ), mix( p, e, t ), t ) ); }

	}
	out.push( pts[ pts.length - 1 ] ); return out;

}
/** Painted line of a given width on a surface, standing: points [ [ x, z ] .. ], grow = metres added at either end, steps = most pieces a corner is rounded with ( it takes fewer where nobody can see the difference ), 0 leaves it sharp. */
export function stroke( kit, pts, width, { mat = 'black', lift = 0.004, lod = 1, grow = 0, steps = 3 } = {} ) {

	const raw = pts.map( ( [ x, z ] ) => [ x, 0, z ] ), n = raw.length - 1; if ( grow ) [ raw[ 0 ], raw[ n ] ] = [ mad( raw[ 0 ], unit( sub( raw[ 0 ], raw[ 1 ] ) ), grow ), mad( raw[ n ], unit( sub( raw[ n ], raw[ n - 1 ] ) ), grow ) ];
	const round = off => ( steps ? soften( raw, width * 1.2, off, steps ) : raw ).filter( ( p, i, a ) => ! i || len( sub( p, a[ i - 1 ] ) ) > 1e-4 );
	kit.levels( 1, { mat, lod }, l => { const q = l > 1 ? raw : round( l ? 0.008 : 0.0025 ); let last = null; q.forEach( ( p, i ) => { const a = unit( sub( p, q[ Math.max( 0, i - 1 ) ] ) ), b = unit( sub( q[ Math.min( q.length - 1, i + 1 ) ], p ) ), d = unit( add( i ? a : b, i < q.length - 1 ? b : a ) ), w = width / 2 / Math.max( 0.6, d[ 0 ] * ( i ? a : b )[ 0 ] + d[ 2 ] * ( i ? a : b )[ 2 ] ), e = [ 1, - 1 ].map( s => kit.sink.v( [ p[ 0 ] + d[ 2 ] * w * s, lift, p[ 2 ] - d[ 0 ] * w * s ], [ 0, 1, 0 ], 0.2, 0 ) ); if ( last ) { kit.sink.t( last[ 0 ], e[ 1 ], e[ 0 ] ); kit.sink.t( last[ 0 ], last[ 1 ], e[ 1 ] ); } last = e; } ); } );

}
/** Flat patch a b c d ( counter-clockwise from outside ) lit as if it looked along \`normal\`: takes the place of blades and slats in the coarse levels, so their colour does not jump. */
export function patch( kit, corners, normal, o = {} ) { kit.levels( 1, { from: 2, lod: 3, ...o }, () => { const n = unit( normal ), [ a, b, c, d ] = corners.map( p => kit.sink.v( p, n, 0.2, 0 ) ); kit.sink.t( a, b, c ); kit.sink.t( a, c, d ); } ); }
/** Flat paint on a surface, standing: polygon [ [ x, z ] .. ] a hair above it. */
export function mark( kit, outline, { mat = 'black', lift = 0.004, lod = 1 } = {} ) { const v = outline.map( ( [ x, z ] ) => [ x, lift, z ] ); let a = 0; for ( let i = 0; i < outline.length; i ++ ) { const p = outline[ i ], q = outline[ ( i + 1 ) % outline.length ]; a += p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; } kit.polys( [ { v: a > 0 ? v.reverse() : v } ], { mat, bevel: 0, cell: 0, lod } ); }
/** Painted digits, capital letters, spaces and hyphens of height h, standing, centred, top towards -z. The Cyrillic И is the only letter without a Latin twin that Russian markings need: 'BBC POCCИИ'. rim: metres the strokes are wider on every side: the edging that lies under a number. */
export function digits( kit, text, h, { rim = 0, ...o } = {} ) { const t = h * 0.165, w = h * 0.56 - t, all = text.length * h * 0.56 + ( text.length - 1 ) * h * 0.18; [ ...text ].forEach( ( c, i ) => { const x0 = - all / 2 + i * h * 0.74 + t / 2; for ( const line of c === ' ' ? [] : DIGIT[ c ] ?? LETTER[ c ] ) stroke( kit, line.map( ( [ x, y ] ) => [ x0 + x * w, - h / 2 + t / 2 + y * ( h - t ) ] ), t + 2 * rim, rim ? { ...o, grow: rim, steps: 0 } : o ); } ); }
/** Digits that differ from vehicle to vehicle: \`places\` digits of height h, centred, standing. */
export function number( kit, places, h, o = {} ) { const w = h * 0.76; for ( let i = 0; i < places; i ++ ) kit.at( [ ( i - ( places - 1 ) / 2 ) * w, 0, 0 ], () => kit.variant( 10, d => digits( kit, String( d ), h, o ), null, \`digit_\${ i }\` ) ); }
/** Battle-tank chevron, standing: open towards \`angle\` ( 0 = tip up, -z ). */
export function chevron( kit, size, angle = 0, o = {} ) { kit.at( [ 0, 0, 0 ], { yaw: - angle }, () => { const s = size / 2, t = size * 0.2; for ( const k of [ - 1, 1 ] ) mark( kit, [ [ 0, - s * 0.6 ], [ k * s, s * 0.6 ], [ k * s, s * 0.6 + t * 1.4 ], [ 0, - s * 0.6 + t * 1.4 ] ], o ); } ); }

// ---------------------------------------------------------------- armour add-ons

/** Reactive armour brick, standing: w ( x ) by l ( z ) by h, rounded, with the bolts of its lid. */
export function brick( kit, w, h, l, { mat = 'paint', bevel = 0.012, bolts = 2 } = {} ) { kit.box( [ - w / 2, 0, - l / 2 ], [ w / 2, h, l / 2 ], { mat, bevel, cell: 0, lod: 2, open: [ 'bottom' ] } ); if ( bolts ) for ( const s of bolts > 2 ? [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] : [ [ - 1, 0 ], [ 1, 0 ] ] ) bolt( kit, [ s[ 0 ] * w * 0.36, h, s[ 1 ] * l * 0.34 ], [ 0, 1, 0 ], 0.012, { mat } ); }
/** Bar armour between four corners a b c d ( counter-clockwise from outside ), n bars from edge ab to edge dc. */
export function slat( kit, a, b, c, d, n, { r = 0.008, posts = 3, mat } = {} ) { for ( let i = 0; i < n; i ++ ) { const t = n > 1 ? i / ( n - 1 ) : 0; kit.rod( mix( a, d, t ), mix( b, c, t ), r, { seg: 4, mat, lod: 2, cap: false } ); } for ( let i = 0; i < posts; i ++ ) { const t = posts > 1 ? i / ( posts - 1 ) : 0.5; kit.rod( mix( a, b, t ), mix( d, c, t ), r * 1.3, { seg: 4, mat, lod: 2 } ); } }
/** Curtain of chains with balls, hanging from a to b, \`drop\` long. */
export function chains( kit, a, b, drop, n, { mat = 'dark' } = {} ) { for ( let i = 0; i < n; i ++ ) { const p = mix( a, b, n > 1 ? i / ( n - 1 ) : 0 ), w = 0.02 * wobble( i * 3.7 ); kit.tube( [ p, [ p[ 0 ] + w, p[ 1 ] - drop, p[ 2 ] + w ] ], 0.006, { seg: 4, mat, lod: 2 } ); kit.at( [ p[ 0 ] + w, p[ 1 ] - drop, p[ 2 ] + w ], () => kit.lathe( [ [ - 0.022, 0 ], [ - 0.014, 0.018 ], [ 0.004, 0.022 ], [ 0.022, 0 ] ], { axis: 'y', seg: 8, mat, crease: 80, lod: 1 } ) ); } }

// ---------------------------------------------------------------- aircraft

/** Fuselage from cross sections [ { z, x?, y, w, h, p? } ] front to rear: centre, half width, half height, squareness p ( 2 = ellipse, 4 = rounded box ). Smooth skin, noses may close to a point. */
export function body( kit, stations, { sides = 24, mat, steps = 3 } = {} ) {

	const n = stations.length - 1, cat = ( k, u, d = 0 ) => { const i = clamp( Math.floor( u * n ), 0, n - 1 ), t = u * n - i, g = j => stations[ clamp( j, 0, n ) ][ k ] ?? d, a = g( i - 1 ), b = g( i ), c = g( i + 1 ), e = g( i + 2 ); return 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - e ) * t * t + ( 3 * b - a - 3 * c + e ) * t * t * t ); };
	let size = 0; for ( const s of stations ) size = Math.max( size, s.w, s.h ); const way = Math.sign( stations[ 0 ].z - stations[ n ].z );   // the skin looks outwards whichever end comes first
	kit.skin( ( u, v ) => { const t = way * v * TAU, e = 2 / Math.max( 1, cat( 'p', u, 2 ) ), c = Math.cos( t ), s = Math.sin( t ), w = Math.max( 0, cat( 'w', u ) ), h = Math.max( 0, cat( 'h', u ) ); return [ cat( 'x', u ) + Math.sign( c ) * Math.abs( c ) ** e * w, cat( 'y', u ) + Math.sign( s ) * Math.abs( s ) ** e * h, stations[ Math.min( n, Math.floor( u * n ) ) ].z + ( u * n - Math.floor( u * n ) ) * ( ( stations[ Math.min( n, Math.floor( u * n ) + 1 ) ] ).z - stations[ Math.min( n, Math.floor( u * n ) ) ].z ) ]; }, [ n * steps, sides ], size * 4, { wrapV: true, mat, lod: 3 } );

}
/** Wing, fin, tail plane or control surface: aerofoil lofted from root to tip. root, tip: { at: [ x, y, z of the leading edge ], chord, thick ( share of the chord ) }; up: the side with the longer curve; lens: pointed at both ends, as close to the diamond section of the definitions as a curve gets. */
export function wing( kit, root, tip, { up = [ 0, 1, 0 ], mat, camber = 0.02, span = 6, lens = false } = {} ) {

	const X = [ 0, 0.02, 0.08, 0.2, 0.4, 0.7, 1 ], T = x => lens ? 0.5 * Math.min( ( x / 0.4 ) ** 0.72, ( ( 1 - x ) / 0.6 ) ** 0.9 ) + 0.004 : 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 ), prof = [ ...X.map( x => [ x, T( x ), 1 ] ), ...X.slice( 1, - 1 ).reverse().map( x => [ x, T( x ), - 1 ] ) ], m = prof.length;
	const d = sub( tip.at, root.at ), n = unit( sub( up, mul( unit( d ), ( up[ 0 ] * d[ 0 ] + up[ 1 ] * d[ 1 ] + up[ 2 ] * d[ 2 ] ) / len( d ) ) ) ), flip = cross( d, n )[ 2 ] < 0;
	const pt = ( t, j ) => { const q = prof[ ( ( flip ? m - j : j ) % m + m ) % m ], c = root.chord + ( tip.chord - root.chord ) * t, th = ( root.thick ?? 0.08 ) + ( ( tip.thick ?? root.thick ?? 0.08 ) - ( root.thick ?? 0.08 ) ) * t, a = add( root.at, mul( d, t ) ), y = c * ( q[ 1 ] * th * 0.5 * q[ 2 ] * 2 + camber * 4 * q[ 0 ] * ( 1 - q[ 0 ] ) ); return [ a[ 0 ] + n[ 0 ] * y, a[ 1 ] + n[ 1 ] * y, a[ 2 ] + q[ 0 ] * c + n[ 2 ] * y ]; };
	kit.levels( len( d ), { mat, lod: 3 }, l => { const s = [ span, 3, 1, 1 ][ l ], ids = []; for ( let i = 0; i <= s; i ++ ) { ids.push( [] ); for ( let j = 0; j < m; j ++ ) { const t = i / s, a = sub( pt( t, j + 1 ), pt( t, j - 1 ) ); ids[ i ].push( kit.sink.v( pt( t, j ), unit( cross( a, d ) ), j === 0 || j === ( flip ? m - X.length + 1 : X.length - 1 ) ? 0.8 : 0.05, 0 ) ); } } for ( let i = 0; i < s; i ++ ) for ( let j = 0; j < m; j ++ ) { const k = ( j + 1 ) % m; kit.sink.t( ids[ i ][ j ], ids[ i ][ k ], ids[ i + 1 ][ k ] ); kit.sink.t( ids[ i ][ j ], ids[ i + 1 ][ k ], ids[ i + 1 ][ j ] ); } const e = Array.from( { length: m }, ( _, j ) => kit.sink.v( pt( 1, j ), unit( d ), 0.6, 0 ) ); for ( let j = 1; j + 1 < m; j ++ ) kit.sink.t( e[ 0 ], e[ j ], e[ j + 1 ] ); } );

}
/** Rotor on a bone of kind 'spin', turning about y at the origin: hub, grips and blades. droop in metres at the tip. */
export function rotor( kit, { blades, radius, chord, hub = radius * 0.05, root = 0.16, droop = 0.02 * radius, twist = 0.12, mat = 'black', phase = 0, thick = 0.1, tipSweep = 0 } ) {

	kit.with( { ao: 1, spins: true }, () => {

		kit.lathe( [ [ - hub * 0.8, hub * 0.6 ], [ - hub * 0.5, hub ], [ hub * 0.5, hub ], [ hub * 0.9, hub * 0.4 ], [ hub * 0.9, 0 ] ], { axis: 'y', mat: 'dark' } );
		for ( let i = 0; i < blades; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: ( i + phase ) / blades * TAU }, () => {

			kit.box( [ hub * 0.6, - chord * 0.09, - chord * 0.16 ], [ radius * root, chord * 0.09, chord * 0.16 ], { mat: 'dark', bevel: 0.01, lod: 2, cell: 0 } ); const n = 5;
			for ( let k = 0; k < n; k ++ ) { const f = t => { const r = root + ( 1 - root ) * t; return { at: [ radius * r, - droop * r * r, - chord * 0.3 + Math.max( 0, r - 0.92 ) / 0.08 * tipSweep ], chord, thick }; }; wing( kit, f( k / n ), f( ( k + 1 ) / n ), { mat, camber: 0.01, span: 1, up: [ 0, 1, Math.sin( twist * ( 0.5 - k / n ) ) ] } ); }

		} );

	} );

}
/** Landing gear leg from the top pivot to the axle, wheel(s) included. a, b points; r tyre radius, w tyre width, twin = distance between two wheels. */
export function gearLeg( kit, a, b, r, w, { twin = 0, strut = 0.05, mat = 'white', tyre = 'rubber' } = {} ) {

	const m = mix( a, b, 0.55 ); kit.rod( a, m, strut, { mat, seg: 14, lod: 2 } ); kit.rod( m, b, strut * 0.66, { mat: 'steel', seg: 14, lod: 2 } ); kit.rod( mad( m, [ 0, 0, 1 ], strut ), [ b[ 0 ], b[ 1 ] + r * 0.6, b[ 2 ] + strut * 2.2 ], strut * 0.35, { mat, lod: 1 } );
	for ( const x of twin ? [ - twin / 2, twin / 2 ] : [ 0 ] ) kit.at( [ b[ 0 ] + x, b[ 1 ], b[ 2 ] ], () => kit.with( { ao: 0.9 }, () => { const h = w / 2; kit.lathe( [ [ h * 0.7, r * 0.55 ], [ h, r * 0.7 ], [ h * 0.9, r * 0.92 ], [ h * 0.4, r ], [ - h * 0.4, r ], [ - h * 0.9, r * 0.92 ], [ - h, r * 0.7 ], [ - h * 0.7, r * 0.55 ] ], { axis: 'x', mat: tyre, crease: 50, lod: 3, cell: 0 } ); kit.lathe( [ [ h * 0.55, 0 ], [ h * 0.7, r * 0.3 ], [ h * 0.72, r * 0.56 ], [ - h * 0.72, r * 0.56 ], [ - h * 0.7, r * 0.3 ], [ - h * 0.55, 0 ] ], { axis: 'x', mat, lod: 1, cell: 0 } ); } ) );

}
/** Canopy bubble over y = 0: stations like body(), only the upper half, with frames of \`mat\` at the listed stations. */
export function canopy( kit, stations, { frames = [], mat = 'paint', r = 0.016 } = {} ) {

	const n = stations.length - 1, back = stations[ 0 ].z < stations[ n ].z, p = ( i, v ) => { const s = stations[ i ], t = ( back ? 1 - v : v ) * Math.PI; return [ Math.cos( t ) * s.w, s.y + Math.sin( t ) * s.h, s.z ]; }, at = ( u, v ) => { const i = clamp( Math.floor( u * n ), 0, n - 1 ); return mix( p( i, v ), p( i + 1, v ), u * n - i ); };
	kit.skin( at, [ n * 2, 12 ], 1.2, { mat: 'glass', lod: 3 } ); for ( const i of frames ) kit.tube( Array.from( { length: 11 }, ( _, k ) => p( i, k / 10 ) ), r, { mat, seg: 6, lod: 2 } );

}
/** Intake or nozzle: ring of points [ [ x, y ] .. ] ( counter-clockwise seen from the front ) at z, lip of width \`lip\`, dark duct \`deep\` metres long towards +z ( - = towards -z ). */
export function duct( kit, outline, z, deep, { lip = 0.03, mat = 'paint', inner = 'inside' } = {} ) {

	const c = outline.reduce( ( s, p ) => [ s[ 0 ] + p[ 0 ] / outline.length, s[ 1 ] + p[ 1 ] / outline.length ], [ 0, 0 ] ), n = outline.length, k = 1 - lip / Math.max( 0.05, Math.hypot( outline[ 0 ][ 0 ] - c[ 0 ], outline[ 0 ][ 1 ] - c[ 1 ] ) ), a = outline.map( p => [ ...p, z ] ), b = outline.map( p => [ c[ 0 ] + ( p[ 0 ] - c[ 0 ] ) * k, c[ 1 ] + ( p[ 1 ] - c[ 1 ] ) * k, z ] ), d = b.map( p => [ p[ 0 ], p[ 1 ], z + deep ] );
	const s = deep > 0 ? 1 : - 1, face = v => ( { v: s > 0 ? v : v.slice().reverse() } ), list = []; for ( let i = 0; i < n; i ++ ) { const j = ( i + 1 ) % n; list.push( { ...face( [ a[ j ], a[ i ], b[ i ], b[ j ] ] ), mat } ); list.push( { ...face( [ b[ j ], b[ i ], d[ i ], d[ j ] ] ), mat: inner } ); } list.push( { ...face( d.slice().reverse() ), mat: inner } );
	kit.polys( list, { bevel: 0, cell: 0, lod: 3 } );

}
/** Weapon pylon: streamlined post under y = 0, length l along z, height h, thickness t. */
export function pylon( kit, l, h, t = 0.09, o = {} ) { kit.prism( 'y', [ [ 0, - l / 2 ], [ t / 2, - l * 0.3 ], [ t / 2, l * 0.25 ], [ 0, l / 2 ], [ - t / 2, l * 0.25 ], [ - t / 2, - l * 0.3 ] ], - h, 0, { bevel: 0.004, smooth: 24, ...o } ); for ( const s of [ - 0.22, 0.22 ] ) kit.block( [ 0, - h - 0.015, s * l ], [ t * 0.6, 0.03, 0.06 ], { mat: 'dark', lod: 1 } ); }

/** Turn a point about an axis through the origin. */
const turned = ( p, axis, a ) => { const c = Math.cos( a ), s = Math.sin( a ), k = cross( axis, p ), d = ( axis[ 0 ] * p[ 0 ] + axis[ 1 ] * p[ 1 ] + axis[ 2 ] * p[ 2 ] ) * ( 1 - c ); return [ p[ 0 ] * c + k[ 0 ] * s + axis[ 0 ] * d, p[ 1 ] * c + k[ 1 ] * s + axis[ 1 ] * d, p[ 2 ] * c + k[ 2 ] * s + axis[ 2 ] * d ]; };
/**
 * Blades of a rotor, each on its own bone \`<name>_<i>\`: they turn with phys.rotorAngle or tailAngle, hang down at rest, cone up at speed, and at speed the view draws their smear instead ( only one call per rotor ).
 * at: hub in the frame; axis: the way the rotor lifts; dir: where the first blade points at angle 0. pair: angle in rad of a second blade after each of \`count\` / 2 blades ( crossed tail rotor ).
 * snap: where each blade breaks in a crash, share of the radius: its outer part sits on a second bone \`<name>_<i>_tip\`.
 * root: radius where the blade proper begins, inside of it everything is up to grip( radius ): called once per blade, standing in the hub with +y = axis and the blade along -z, leading edge towards -x.
 * tip: share of the radius where coloured tips begin ( none if left out ), tipMat their paint on the blades; the smear shows them red. tone: brightness of the paint in the smear, linear.
 */
export function blades( kit, name, { frame = 'hull', at, axis = [ 0, 1, 0 ], dir = [ 0, 0, - 1 ], channel = 'rotorAngle', count = 4, pair = 0, radius, chord, root = radius * 0.12, hinge = radius * 0.04, cone = 0.045, droop = radius * 0.03, thick = 0.1, twist = 0.14, sweep = 0, mat = 'black', gear, tone, tip, tipMat, grip = null, snap = [ 0.46, 0.68, 0.34, 0.57 ] } ) {

	const per = pair ? count / 2 : count, foil = x => thick * chord * 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 );
	for ( let i = 0; i < count; i ++ ) {

		const a = pair ? Math.floor( i / 2 ) * TAU / per + ( i & 1 ? pair : 0 ) : i * TAU / per, d = turned( dir, axis, a ), bone = \`\${ name }_\${ i }\`;
		const spec = { kind: 'blade', frame, at, axis, channel, hinge: mul( d, hinge ), flap: cross( d, axis ), cone, droop }, k0 = snap[ i % snap.length ], cut = ( k0 * radius - root ) / ( radius - root ); kit.bone( bone, spec ); kit.bone( bone + '_tip', { ...spec, snaps: [ bone, 0.9 ] } );
		const end = tip ? ( tip * radius - root ) / ( radius - root ) : 1; for ( const [ on, u0, u1, paint ] of [ [ bone, 0, cut, mat ], [ bone + '_tip', cut, end, mat ], ...tip ? [ [ bone + '_tip', end, 1, tipMat ] ] : [] ] ) kit.on( on, () => kit.stand( at, axis, () => {

			if ( grip && u0 === 0 ) kit.with( { spins: true, ao: 0.85 }, () => grip( root ) );
			kit.with( { spins: true, ao: 1, blade: true, mat: paint, flex: p => Math.max( 0, - p[ 2 ] / radius ) }, () => kit.stamp( \`\${ name } \${ k0 } \${ u0 }\`, () => kit.skin( ( q0, v ) => {

				const u = u0 + ( u1 - u0 ) * q0, r = root + ( radius - root ) * u, t = ( 1 - v ) * TAU, x = 0.5 - 0.5 * Math.cos( t ), k = r / radius, q = Math.min( 1, ( 1 - u ) * 40 + 0.12 ) * Math.min( 1, 0.55 + u * 12 ), w = - twist * ( k - 0.75 ), back = sweep * Math.max( 0, k - 0.93 ) / 0.07 * chord, X = ( x - 0.25 ) * chord * Math.min( 1, 0.45 + u * 9 ) * ( 1 - 0.25 * Math.max( 0, k - 0.95 ) / 0.05 ) + back, Y = foil( x ) * Math.sign( Math.sin( t ) ) * q;
				return [ X * Math.cos( w ) + Y * Math.sin( w ), Y * Math.cos( w ) - X * Math.sin( w ), - r ];

			}, [ Math.max( 3, Math.round( 18 * ( u1 - u0 ) ) ), 12 ], radius * ( u1 - u0 ), { wrapV: true, lod: 3 } ) ) );

		}, d ) );

	}
	kit.fans.push( { name, frame, at, axis, dir, channel, per, pair, radius, root, chord, thick, cone, hinge, gear, tone, tip } );

}

/** Bolted cover over an opening, standing: w across, l along. bolts = their distance ( 0 = none ), latch = two quick fasteners at its rear edge. */
export function cover( kit, w, l, { mat = 'paint', bolts = 0.18, h = 0.005, latch = false } = {} ) {

	kit.box( [ - w / 2, - 0.01, - l / 2 ], [ w / 2, h, l / 2 ], { mat, bevel: 0.004, cell: 0.4, open: [ 'bottom' ], lod: 1 } );
	if ( bolts ) kit.with( { mat: 'steel' }, () => { const a = w / 2 - 0.018, b = l / 2 - 0.018, nx = Math.max( 1, Math.round( 2 * a / bolts ) ), nz = Math.max( 1, Math.round( 2 * b / bolts ) ); for ( let i = 0; i <= nx; i ++ ) for ( const z of [ - b, b ] ) kit.bolt( [ - a + 2 * a * i / nx, h, z ], [ 0, 1, 0 ], 0.0045 ); for ( let i = 1; i < nz; i ++ ) for ( const x of [ - a, a ] ) kit.bolt( [ x, h, - b + 2 * b * i / nz ], [ 0, 1, 0 ], 0.0045 ); } );
	if ( latch ) for ( const x of [ - 0.3, 0.3 ] ) kit.block( [ x * w, h, l * 0.42 ], [ 0.05, 0.012, 0.03 ], { mat: 'dark', bevel: 0.003, lod: 0 } );

}
/** Outline of a flush access panel, standing: w across, l along, r = its corners. A drawn line, no step in the skin. */
export function panel( kit, w, l, r = 0.03 ) { const a = w / 2, b = l / 2; kit.stroke( [ [ - a + r, - b ], [ a - r, - b ], [ a, - b + r ], [ a, b - r ], [ a - r, b ], [ - a + r, b ], [ - a, b - r ], [ - a, - b + r ], [ - a + r, - b ] ], 0.007, { mat: 'seam', lift: 0.002, lod: 0 } ); }
/** Row of n flush fasteners from a to b, dark dots on a smooth skin. For raised rivet heads: boltRow() with a radius of 0.004 in the paint. */
export function flush( kit, a, b, n, normal ) { for ( let i = 0; i < n; i ++ ) kit.stand( mix( a, b, n > 1 ? i / ( n - 1 ) : 0 ), normal, () => kit.stamp( 'fastener', () => kit.lathe( [ [ 0.0012, 0.0055 ], [ 0.0012, 0 ] ], { axis: 'y', face: 1, seg: 6, mat: 'seam', lod: 0, cell: 0 } ) ) ); }

/**
 * Nozzle of an engine with afterburner: ring with its bolts, \`leaves\` flaps on bones \`<name>_<i>\` that open by \`open\` rad with the power, seals between them, pipe with flame holder, and the flame. One call per
 * engine, each with a name of its own. at: middle of the hinge circle in the frame, the jet goes towards +z; r0 = radius there, r1 = radius of the lip when narrow, length from hinge to lip, deep = pipe in front of it.
 * The skin of the nacelle has to end 0.22 r0 / 0.5 in front of \`at\` with a radius of 1.1 r0. Plates the leaves stand clear of go into OFF_PLATES.
 */
export function nozzle( kit, name, { frame = 'hull', at, r0 = 0.5, r1 = r0 * 0.72, length = r0 * 1.4, leaves = 16, open = 0.15, deep = r0 * 2.84 } ) {

	const w = Math.PI / leaves, q = r0 / 0.5, S = t => length * t, R = t => r0 + ( r1 - r0 ) * t + 0.028 * Math.sin( Math.PI * t ), ring = p => p.map( ( [ z, r ] ) => [ z * q, r * q ] ), pipe = p => p.map( ( [ z, r ] ) => [ z - deep, r * q ] );
	kit.on( frame, () => kit.at( at, () => {

		// bare titanium ring in front of the flaps: a joint, a band of short plates, a row of bolts
		kit.lathe( ring( [ [ - 0.22, 0.553 ], [ - 0.18, 0.551 ], [ - 0.175, 0.545 ], [ - 0.165, 0.545 ], [ - 0.16, 0.55 ], [ - 0.02, 0.532 ], [ 0.01, 0.506 ], [ 0.02, 0.488 ] ] ), { mat: 'flap0', lod: 3 } );
		for ( let i = 0; i < leaves * 2; i ++ ) { const a = ( i + 0.5 ) / leaves * Math.PI, c = Math.cos( a ), k = Math.sin( a ), p = ( r, z ) => [ c * r * q, k * r * q, z * q ]; kit.tube( [ p( 0.5485, - 0.15 ), p( 0.535, - 0.02 ) ], 0.004, { mat: 'gapseal', seg: 4, lod: 0 } ); kit.bolt( p( 0.552, - 0.195 ), [ c, k, 0 ], 0.006, { mat: 'flap0' } ); }
		// pipe: soot dims the glow towards the lip, so that it looks deep; end wall, two rings and spokes of the flame holder
		kit.with( { soot: p => 0.75 * Math.min( 1, Math.max( 0, ( p[ 2 ] + deep - 0.1 ) / ( deep - 0.22 ) ) ) ** 0.7 }, () => kit.lathe( [ [ - deep, r0 * 0.88 ], [ 0.3 - deep, r0 * 0.88 ], [ - 0.52 * q, r0 * 0.88 ], [ 0.08 * q, r0 * 0.956 ] ], { mat: 'burner', inside: true, lod: 3, cell: 0.2 } ) ); kit.lathe( pipe( [ [ 0.05, 0.45 ], [ 0.05, 0.13 ], [ 0.35, 0.05 ], [ 0.4, 0 ] ] ), { mat: 'burner', face: 1, lod: 3 } );
		kit.with( { soot: 0.55 }, () => { for ( const r of [ 0.2, 0.33 ] ) kit.lathe( pipe( [ [ 0.1, r - 0.02 ], [ 0.2, r - 0.022 ], [ 0.2, r + 0.022 ], [ 0.1, r + 0.02 ] ] ), { mat: 'burner', lod: 1 } ); for ( let i = 0; i < 12; i ++ ) { const a = i / 6 * Math.PI, c = Math.cos( a ) * q, k = Math.sin( a ) * q; kit.rod( [ c * 0.12, k * 0.12, 0.15 - deep ], [ c * 0.43, k * 0.43, 0.15 - deep ], 0.011, { mat: 'burner', seg: 5, lod: 1 } ); } } );
		kit.flame( [ 0, 0, length - 0.05 ], r0 * 2 );

	} ) );
	for ( let i = 0; i < leaves; i ++ ) {

		const a = ( 2 * i + 1 ) * w, c = Math.cos( a ), k = Math.sin( a ), p = ( r, side, s ) => [ c * r + k * side, k * r - c * side, s ];
		kit.bone( \`\${ name }_\${ i }\`, { frame, kind: 'petal', at: add( at, [ c * r0, k * r0, 0 ] ), axis: [ - k, c, 0 ], open } );
		kit.on( \`\${ name }_\${ i }\`, () => kit.at( at, () => {

			// a leaf through the stations t: outside coloured by the heat in bands, its end cut off at the corners. The seals behind get wider towards the lip, or the light of the pipe shines through between open leaves
			const seal = t => 1.12 + 0.26 * t, leaf = ( T, wide, up, thick, mats, inner, o ) => {

				const e = T.map( ( t, j ) => { const r = R( t ) + up; return [ r, S( t ), r * Math.tan( w ) * ( wide === seal ? seal( t ) : wide * ( j === T.length - 1 ? 0.8 : 1 ) ) ]; } ), P = [];
				for ( let j = 0; j + 1 < e.length; j ++ ) { const [ [ ra, sa, ha ], [ rb, sb, hb ] ] = [ e[ j ], e[ j + 1 ] ], mat = mats[ j ] ?? mats[ mats.length - 1 ]; P.push( { v: [ p( rb, - hb, sb ), p( rb, hb, sb ), p( ra, ha, sa ), p( ra, - ha, sa ) ], mat } ); if ( inner ) P.push( { v: [ p( ra - thick, - ha, sa ), p( ra - thick, ha, sa ), p( rb - thick, hb, sb ), p( rb - thick, - hb, sb ) ], mat: inner } ); for ( const u of [ - 1, 1 ] ) { const v = [ p( ra, u * ha, sa ), p( rb, u * hb, sb ), p( rb - thick, u * hb, sb ), p( ra - thick, u * ha, sa ) ]; P.push( { v: u > 0 ? v : v.reverse(), mat } ); } }
				const [ r, s, h ] = e[ e.length - 1 ]; P.push( { v: [ p( r, - h, s ), p( r - thick, - h, s ), p( r - thick, h, s ), p( r, h, s ) ], mat: mats[ mats.length - 1 ] } ); kit.polys( P, { bevel: 0, cell: 0, ...o } );

			};
			leaf( [ - 0.02, 0.32, 0.66, 0.93, 1 ], 0.93, 0, 0.012, [ 'flap0', 'flap1', 'flap2', 'flap2' ], null, { lod: 1 } ); leaf( [ - 0.02, 0.5, 1 ], 1.1, 0, 0.022, [ 'flap0', 'flap2' ], null, { from: 2, lod: 3 } );
			kit.with( { soot: v => 0.75 + 0.2 * v[ 2 ] / length }, () => { leaf( [ - 0.02, 0.5, 0.965 ], seal, - 0.014, 0.012, [ 'gapseal' ], 'burner', { lod: 1 } ); leaf( [ - 0.02, 1 ], seal, - 0.02, 0.004, [ 'gapseal' ], 'burner', { from: 2, lod: 3 } ); } );

		} ) );

	}

}

/** Dark line on a skin given by the same f( u, v ): joint of two sheets, edge of a flap or a door. path: [ [ u, v ] .. ], cut into steps of about \`step\` metres. Only in the finest level. */
export function seam( kit, f, path, { width = 0.007, lift = 0.0015, step = 0.12, mat = 'seam', lod = 0 } = {} ) {

	const h = 1e-3, pts = []; for ( let i = 0; i + 1 < path.length; i ++ ) { const [ a, b ] = [ path[ i ], path[ i + 1 ] ], n = Math.max( 1, Math.ceil( len( sub( f( ...b ), f( ...a ) ) ) / step ) ); for ( let k = i ? 1 : 0; k <= n; k ++ ) pts.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k / n, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k / n ] ); }
	const at = pts.map( ( [ u, v ] ) => { const p = f( u, v ), u0 = u > 0.5 ? - h : h, n = unit( cross( mul( sub( f( u + u0, v ), p ), Math.sign( u0 ) ), sub( f( u, v + h ), f( u, v - h ) ) ) ); return { p: mad( p, n, lift ), n }; } );
	kit.levels( 1, { mat, lod }, () => { let last = null; at.forEach( ( { p, n }, i ) => { const d = sub( at[ Math.min( at.length - 1, i + 1 ) ].p, at[ Math.max( 0, i - 1 ) ].p ), s = unit( cross( d, n ) ), e = [ 1, - 1 ].map( k => kit.sink.v( mad( p, s, k * width / 2 ), n, 0, 0 ) ); if ( last ) { kit.sink.t( last[ 0 ], e[ 0 ], e[ 1 ] ); kit.sink.t( last[ 0 ], e[ 1 ], last[ 1 ] ); } last = e; } ); } );

}
/**
 * Painted frame round a flat window of a canopy: corners of the glass counter-clockwise seen from outside, width of the frame in metres ( one number or one per edge, edge i runs from corner i to i + 1 ),
 * r = radius of the inner corners. It stands \`lift\` proud of the glass and is dark on the inside. The corners may be a centimetre or two out of one plane.
 */
export function sash( kit, pts, width, { r = 0.07, lift = 0.012, mat = 'paint', back = 'black', lod = 2 } = {} ) {

	const n = pts.length, W = i => Array.isArray( width ) ? width[ ( i + n ) % n ] : width; let N = [ 0, 0, 0 ]; for ( let i = 1; i + 1 < n; i ++ ) N = add( N, cross( sub( pts[ i ], pts[ 0 ] ), sub( pts[ i + 1 ], pts[ 0 ] ) ) ); N = unit( N );
	const dir = i => unit( sub( pts[ ( i + 1 ) % n ], pts[ ( i + n ) % n ] ) ), up = ( p, h ) => mad( p, N, h );
	const inner = pts.map( ( p, i ) => { const a = dir( i - 1 ), b = dir( i ), na = cross( N, a ), nb = cross( N, b ), d = 1 - ( na[ 0 ] * nb[ 0 ] + na[ 1 ] * nb[ 1 ] + na[ 2 ] * nb[ 2 ] ) ** 2, k = na[ 0 ] * nb[ 0 ] + na[ 1 ] * nb[ 1 ] + na[ 2 ] * nb[ 2 ]; return add( p, add( mul( na, ( W( i - 1 ) - W( i ) * k ) / d ), mul( nb, ( W( i ) - W( i - 1 ) * k ) / d ) ) ); } );
	const arcs = inner.map( ( p, i ) => { const a = inner[ ( i + n - 1 ) % n ], b = inner[ ( i + 1 ) % n ], q = Math.min( r, len( sub( a, p ) ) * 0.45, len( sub( b, p ) ) * 0.45 ), f = mad( p, unit( sub( a, p ) ), q ), g = mad( p, unit( sub( b, p ) ), q ); return Array.from( { length: 5 }, ( _, j ) => mix( mix( f, p, j / 4 ), mix( p, g, j / 4 ), j / 4 ) ); } );
	const P = [], face = v => { P.push( { v: v.map( q => up( q, lift ) ) } ); P.push( { v: v.map( q => up( q, - 0.012 ) ).reverse(), mat: back } ); }, rim = ( a, b ) => P.push( { v: [ up( a, lift ), up( b, lift ), up( b, - 0.012 ), up( a, - 0.012 ) ] } );
	pts.forEach( ( p, i ) => { const j = ( i + 1 ) % n, a = arcs[ i ], b = arcs[ j ]; for ( let k = 0; k < 4; k ++ ) { face( [ p, a[ k + 1 ], a[ k ] ] ); rim( a[ k ], a[ k + 1 ] ); } face( [ p, pts[ j ], b[ 0 ], a[ 4 ] ] ); rim( a[ 4 ], b[ 0 ] ); } );
	kit.polys( P.map( q => ( { v: q.v, mat: q.mat ?? mat } ) ), { bevel: 0, cell: 0, lod } );

}
/** Pilot from the waist up in his seat, for canopies one can see into: hips at the origin, looking ahead ( -z ). lean: back rest, rad. */
export function pilot( kit, { helmet = 'white', suit = 'canvas', visor = 'glass', mask = true, lean = 0.2, seat = 'black' } = {} ) {

	const ball = ( c, r, k, o ) => kit.skin( ( u, v ) => { const a = u * Math.PI, b = v * TAU; return [ c[ 0 ] + Math.sin( a ) * Math.cos( b ) * r * k[ 0 ], c[ 1 ] + Math.cos( a ) * r * k[ 1 ], c[ 2 ] - Math.sin( a ) * Math.sin( b ) * r * k[ 2 ] ]; }, [ 8, 12 ], r * 3, { wrapV: true, ...o } );
	kit.with( { burns: true, ao: 0.8 }, () => {

		kit.at( [ 0, 0, 0 ], { pitch: lean }, () => {

			kit.box( [ - 0.23, - 0.1, 0.12 ], [ 0.23, 0.86, 0.24 ], { mat: seat, bevel: 0.03, cell: 0 } ); kit.box( [ - 0.15, 0.62, 0.05 ], [ 0.15, 0.98, 0.2 ], { mat: seat, bevel: 0.03, cell: 0 } );
			kit.skin( ( u, v ) => { const b = v * TAU, w = 0.13 + 0.1 * Math.sin( Math.min( 1, u * 1.25 ) * Math.PI * 0.62 ), k = u > 0.93 ? ( 1 - u ) / 0.07 : 1; return [ Math.cos( b ) * w * k * 1.02, u * 0.58, Math.sin( b ) * 0.13 * k ]; }, [ 9, 14 ], 0.6, { wrapV: true, mat: suit } );
			for ( const s of [ - 1, 1 ] ) { kit.tube( [ [ s * 0.2, 0.5, 0 ], [ s * 0.27, 0.26, - 0.03 ], [ s * 0.2, 0.18, - 0.3 ] ], 0.052, { mat: suit, round: 0.08, seg: 8, lod: 1 } ); kit.tube( [ [ s * 0.09, 0.5, - 0.12 ], [ s * 0.07, 0.1, - 0.15 ] ], 0.022, { mat: 'webbing', seg: 4, lod: 0 } ); }

		} );
		const y = 0.74, z = - 0.02 + lean * 0.55; kit.rod( [ 0, y - 0.2, z ], [ 0, y - 0.08, z - 0.01 ], 0.055, { mat: suit, seg: 8 } );
		ball( [ 0, y, z ], 0.135, [ 0.95, 1.05, 1.1 ], { mat: helmet } ); ball( [ 0, y + 0.012, z - 0.035 ], 0.125, [ 0.93, 0.62, 1.02 ], { mat: visor, lod: 1 } );
		if ( mask ) { kit.box( [ - 0.045, y - 0.12, z - 0.17 ], [ 0.045, y - 0.03, z - 0.08 ], { mat: 'black', bevel: 0.02, cell: 0, lod: 1 } ); kit.tube( [ [ 0, y - 0.1, z - 0.15 ], [ 0.05, y - 0.26, z - 0.17 ], [ 0.12, y - 0.4, z - 0.1 ] ], 0.018, { mat: 'black', seg: 6, round: 0.05, lod: 0 } ); } else for ( const s of [ - 1, 1 ] ) kit.rod( [ s * 0.12, y - 0.02, z ], [ s * 0.15, y - 0.02, z ], 0.045, { mat: helmet, seg: 10, lod: 0 } );

	} );

}
/** Aircraft tyre with its rim, axle along x: tread grooves, rim, hub with bolts. */
export function tyre( kit, r, w, { rim = 'white', hub = r * 0.3, grooves = 3 } = {} ) {

	const h = w / 2; kit.with( { ao: 0.9, spins: true }, () => {

		const crown = [ [ h * 0.62, r * 0.56 ], [ h * 0.95, r * 0.64 ], [ h, r * 0.8 ], [ h * 0.86, r * 0.94 ] ], prof = [ ...crown ]; for ( let i = 0; i < grooves; i ++ ) { const x = h * 0.6 * ( 1 - 2 * ( i + 0.5 ) / grooves ) , g = w * 0.02; prof.push( [ x + g * 1.6, r ], [ x + g, r * 0.978 ], [ x - g, r * 0.978 ], [ x - g * 1.6, r ] ); } prof.push( ...crown.map( ( [ x, q ] ) => [ - x, q ] ).reverse() );
		kit.lathe( prof, { axis: 'x', mat: 'rubber', crease: 40, lod: 3, cell: 0 } );
		// far away one plain square closes each side, or one could look through the wheel
		const q = r * 0.52, far = s => [ [ s, 1, 0 ], [ s, 0, s ], [ s, - 1, 0 ], [ s, 0, - s ] ].map( ( [ x, y, z ] ) => [ x * h * 0.7, y * q, z * q ] ); kit.polys( [ { v: far( 1 ) }, { v: far( - 1 ) } ], { mat: rim, bevel: 0, cell: 0, from: 3, lod: 3 } );
		for ( const s of [ - 1, 1 ] ) { kit.lathe( [ [ s * h * 0.62, r * 0.57 ], [ s * h * 0.7, r * 0.53 ], [ s * h * 0.35, r * 0.46 ], [ s * h * 0.3, hub ], [ s * h * 0.66, hub * 0.86 ], [ s * h * 0.7, 0 ] ], { axis: 'x', mat: rim, face: s, lod: 2, cell: 0 } ); for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * TAU; kit.bolt( [ s * h * 0.33, Math.cos( a ) * r * 0.38, Math.sin( a ) * r * 0.38 ], [ s, 0, 0 ], r * 0.035, { mat: 'steel' } ); } }

	} );

}

/**
 * Body from cross sections with corners: [ { z, pts: [ [ x, y ] .. ] } .. ], front to rear, all with the same number of points in the same order ( octagon() and ringAt() of geometry.js, or your own ).
 * Front to rear draws the outside; where the list runs forwards again it draws the inside of a duct or a lip.
 * Straight between sections and flat between corners like the plates of the definition, but with round corners ( round: radius in metres or fn( corner, section ) ) and smooth shading.
 * matOf( bay, facet ): surface of a facet, facet i runs from point i to i + 1; null leaves it open. step: length of the cells along z in the finest level.
 */
export function tubular( kit, sections, { round = 0.05, step = 0.3, matOf = null, mat, lod = 3, arcs = [ 3, 1, 0, 0 ] } = {} ) {

	const n = sections[ 0 ].pts.length, R = typeof round === 'function' ? round : () => round; let size = 0, area = 0; for ( const { pts } of sections ) { const x = pts.map( p => p[ 0 ] ), y = pts.map( p => p[ 1 ] ); size = Math.max( size, Math.max( ...x ) - Math.min( ...x ), Math.max( ...y ) - Math.min( ...y ) ); for ( let i = 0; i < n; i ++ ) { const a = pts[ i ], b = pts[ ( i + 1 ) % n ]; area += a[ 0 ] * b[ 1 ] - b[ 0 ] * a[ 1 ]; } }
	const way = - Math.sign( area ), L = Math.abs( sections[ sections.length - 1 ].z - sections[ 0 ].z );
	kit.levels( Math.sqrt( size * Math.max( size, L ) ), { mat, lod }, l => {

		const k = arcs[ l ], rows = [], bays = [], facets = [], st = kit.st;
		const open = ( b, i ) => matOf && b >= 0 && b < sections.length - 1 && matOf( b, ( i + n ) % n ) === null, sharp = ( s, i ) => { const b = sections.indexOf( s ); return open( b, i ) || open( b, i - 1 ) || open( b - 1, i ) || open( b - 1, i - 1 ); };   // the rim of an open facet stays where the next part expects it
		const ringOf = s => s.pts.flatMap( ( p, i ) => { const { z, pts } = s; const a = pts[ ( i + n - 1 ) % n ], b = pts[ ( i + 1 ) % n ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ), lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ), r = sharp( s, i ) ? 0 : Math.min( R( i, s ), la * 0.45, lb * 0.45 ); if ( ! k ) return [ [ ...p, z ] ]; const f = r > 1e-6 ? mix( [ ...p, z ], [ ...a, z ], r / la ) : [ ...p, z ], e = r > 1e-6 ? mix( [ ...p, z ], [ ...b, z ], r / lb ) : [ ...p, z ]; return Array.from( { length: k + 1 }, ( _, q ) => { const t = q / k; return mix( mix( f, [ ...p, z ], t ), mix( [ ...p, z ], e, t ), t ); } ); } );
		for ( let i = 0; i < n; i ++ ) { for ( let q = 0; q < k; q ++ ) facets.push( q < k / 2 ? ( i + n - 1 ) % n : i ); facets.push( i ); }
		sections.forEach( ( s, b ) => { if ( ! b ) return rows.push( ringOf( s ) ); const A = ringOf( sections[ b - 1 ] ), B = ringOf( s ), c = l > 1 ? 1 : Math.max( 1, Math.round( Math.abs( s.z - sections[ b - 1 ].z ) / ( step * ( l ? 2.4 : 1 ) ) ) ); for ( let q = 1; q <= c; q ++ ) { rows.push( A.map( ( p, i ) => mix( p, B[ i ], q / c ) ) ); bays.push( b - 1 ); } } );
		const m = rows[ 0 ].length, at = ( i, j ) => rows[ clamp( i, 0, rows.length - 1 ) ][ ( j + m ) % m ], N = rows.map( ( r, i ) => r.map( ( p, j ) => { let a = j, b = j; do a --; while ( len( sub( at( i, a ), p ) ) < 1e-5 && j - a < m ); do b ++; while ( len( sub( at( i, b ), p ) ) < 1e-5 && b - j < m ); let q = cross( sub( at( i + 1, j ), at( i - 1, j ) ), sub( at( i, b ), at( i, a ) ) ); if ( len( q ) < 1e-9 ) { const o = i < rows.length / 2 ? 1 : - 1; q = mul( cross( sub( at( i + o, j ), p ), sub( at( i + o, j + 1 ), at( i + o, j - 1 ) ) ), o ); } return mul( unit( q ), way ); } ) );
		const seen = new Map(), name = matOf ?? ( () => undefined );
		const put = ( i, j, mat ) => { const jj = j % m, key = \`\${ i } \${ jj } \${ mat }\`; let q = seen.get( key ); if ( q === undefined ) { q = kit.sink.v( rows[ i ][ jj ], N[ i ][ jj ], 0.1, 0 ); seen.set( key, q ); } return q; };
		for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let j = 0; j < m; j ++ ) {

			const surf = name( bays[ i ], facets[ j ] ); if ( surf === null || len( sub( rows[ i ][ j ], rows[ i ][ ( j + 1 ) % m ] ) ) + len( sub( rows[ i + 1 ][ j ], rows[ i + 1 ][ ( j + 1 ) % m ] ) ) < 1e-5 ) continue;
			kit.st = surf === undefined ? st : { ...st, mat: kit._mat( surf ) }; const a = put( i, j, surf ), b = put( i + 1, j, surf ), c = put( i + 1, j + 1, surf ), d = put( i, j + 1, surf );
			if ( way > 0 ) { kit.sink.t( a, b, c ); kit.sink.t( a, c, d ); } else { kit.sink.t( a, c, b ); kit.sink.t( a, d, c ); }

		}
		kit.st = st;

	} );

}

/**
 * Where something was torn off: ring = the outline of the clean edge, three-dimensional points in order round it, out = the way the opening looks. Strips of the outer skin, torn to different lengths ( up to \`long\` m )
 * and bent outwards or inwards, primer on their inside; behind them a lining that gets dark within \`deep\` m, ribs at the depths \`ribs\`, stringers that stick out, \`cables\` hanging towards \`down\`.
 * Use it inside kit.stump(), once on the vehicle and once, with out turned round, on the piece: skin sections that end in the same ring close without a gap while nothing has happened.
 */
export function torn( kit, ring, out, { long = 0.3, width = 0.12, deep = 0.7, ribs = [ 0.08, 0.5 ], stringers = 8, cables = 4, down = [ 0, - 1, 0 ], mat = 'paint', inside = 'primer', seed = 1, lod = 2 } = {} ) {

	const O = unit( out ), mid = mul( ring.reduce( add ), 1 / ring.length ); let turn = 0, h = seed * 7919; const rnd = () => { h = Math.imul( h ^ h >>> 15, 2246822519 ) + 0x9E3779B9 | 0; return ( ( h ^ h >>> 13 ) >>> 0 ) / 4294967296; };
	for ( let i = 0; i < ring.length; i ++ ) turn += dot( cross( sub( ring[ i ], mid ), sub( ring[ ( i + 1 ) % ring.length ], mid ) ), O ); const P = turn > 0 ? ring : ring.slice().reverse(), n = P.length;
	const way = [ 0 ]; for ( let i = 0; i < n; i ++ ) way.push( way[ i ] + len( sub( P[ ( i + 1 ) % n ], P[ i ] ) ) ); const round = way[ n ], size = round / Math.PI;
	/** Point of the outline at this distance along it, shrunk towards the middle. */
	const at = ( s, k = 1 ) => { s = ( s % round + round ) % round; let i = 0; while ( i < n - 1 && way[ i + 1 ] < s ) i ++; const p = mix( P[ i ], P[ ( i + 1 ) % n ], ( s - way[ i ] ) / Math.max( 1e-6, way[ i + 1 ] - way[ i ] ) ); return k === 1 ? p : mix( mid, p, k ); };
	const normal = s => { const e = Math.min( 0.02, size * 0.05 ); return unit( cross( sub( at( s + e ), at( s - e ) ), O ) ); };
	// strips of skin
	for ( let s = rnd() * width; s < round + width * 0.3; ) {

		const w = width * ( 0.55 + 1.1 * rnd() ), a = s, L = long * ( 0.12 + 0.88 * rnd() ** 1.7 ), curl = rnd() < 0.72 ? 0.25 + 1.25 * rnd() ** 1.5 : - 0.25 - 0.9 * rnd(), N = normal( a + w / 2 ), cut = [ 0, 1, 2, 3 ].map( () => 0.6 + 0.4 * rnd() ), lean = ( rnd() - 0.5 ) * 0.5, tip = 0.35 + 0.5 * rnd(), rows = 5, line = [ [ 0, 0 ] ]; s += w;
		for ( let i = 1; i <= rows; i ++ ) { const q = curl * ( ( i - 0.5 ) / rows ) ** 1.3; line.push( [ line[ i - 1 ][ 0 ] + Math.cos( q ) / rows, line[ i - 1 ][ 1 ] + Math.sin( q ) / rows ] ); }
		const flap = lift => ( u, v ) => { const c = cut[ Math.min( 3, Math.floor( u * 3.999 ) ) ], t = v * c, x = t * rows, i = Math.min( rows - 1, Math.floor( x ) ), f = x - i, z = ( line[ i ][ 0 ] + ( line[ i + 1 ][ 0 ] - line[ i ][ 0 ] ) * f ) * L, y = ( line[ i ][ 1 ] + ( line[ i + 1 ][ 1 ] - line[ i ][ 1 ] ) * f ) * L, k = 1 - ( 1 - tip ) * v ** 1.6; return mad( mad( at( a + w * ( 0.5 + ( u - 0.5 ) * k + lean * v * v * L / w * 0.4 ) ), O, z ), N, y + lift ); };
		kit.skin( flap( 0 ), [ 3, rows ], Math.max( 0.2, L ), { mat, lod } ); kit.skin( ( u, v ) => flap( - 0.0025 )( 1 - u, v ), [ 3, rows ], Math.max( 0.2, L ), { mat: inside, lod } );

	}
	// lining: lit for a hand's breadth, then dark, closed at its end
	const near = Math.min( 0.18, deep * 0.3 ), wall = ( z0, z1, k0, k1, m, ao ) => kit.with( { ao }, () => kit.skin( ( u, v ) => mad( at( ( 1 - u ) * round, k0 + ( k1 - k0 ) * v ), O, - ( z0 + ( z1 - z0 ) * v ) ), [ Math.max( 12, Math.round( round / 0.12 ) ), 1 ], 1, { mat: m, wrapU: true, lod: lod + 1 } ) );
	wall( deep, near, 0.93, 0.95, 'inside', 0.2 ); wall( near, 0, 0.95, 0.985, inside, 0.4 ); const N = Math.max( 8, Math.round( round / 0.2 ) ); kit.polys( [ { v: Array.from( { length: N }, ( _, i ) => mad( at( i / N * round, 0.94 ), O, - deep * 0.98 ) ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: lod + 1 } );
	// ribs: a flat ring with a lip
	ribs.forEach( ( z, r ) => kit.with( { ao: r ? 0.2 : 0.5 }, () => { const list = [], K = Math.max( 10, Math.round( round / 0.16 ) ), q = ( i, k, d ) => mad( at( i / K * round, k ), O, d - z ); for ( let i = 0; i < K; i ++ ) list.push( { v: [ q( i, 0.965, 0 ), q( i + 1, 0.965, 0 ), q( i + 1, 0.8, 0 ), q( i, 0.8, 0 ) ] }, { v: [ q( i, 0.8, 0 ), q( i + 1, 0.8, 0 ), q( i + 1, 0.8, - 0.035 ), q( i, 0.8, - 0.035 ) ] } ); kit.polys( list, { mat: inside, bevel: 0, cell: 0, lod: r ? 1 : 2 } ); } ) );
	// stringers along the skin, snapped off at different lengths
	for ( let i = 0; i < stringers; i ++ ) { const s = ( i + 0.2 + 0.6 * rnd() ) / stringers * round, l = long * ( 0.1 + 0.75 * rnd() ), N = normal( s ), b = ( rnd() - 0.35 ) * l * 0.9; kit.tube( [ mad( at( s, 0.93 ), O, - deep * 0.6 ), at( s, 0.93 ), mad( mad( at( s, 0.93 ), O, l * 0.55 ), N, b * 0.25 ), mad( mad( at( s, 0.93 ), O, l * 0.95 ), N, b ) ], 0.008, { seg: 4, mat: rnd() < 0.5 ? 'alu' : inside, lod: 1 } ); }
	// cables and pipes that were pulled out
	for ( let i = 0; i < cables; i ++ ) { const s = rnd() * round, k = 0.25 + 0.5 * rnd(), l = long * ( 0.7 + 1.1 * rnd() ), p = at( s, k ), across = normal( s ); kit.tube( [ mad( p, O, - deep * 0.5 ), mad( p, O, l * 0.2 ), mad( mad( p, O, l * 0.55 ), down, l * 0.22 ), mad( mad( mad( p, O, l * 0.72 ), down, l * ( 0.6 + 0.5 * rnd() ) ), across, l * 0.2 * ( rnd() - 0.5 ) ) ], 0.006 + 0.006 * rnd(), { seg: 5, round: l * 0.25, mat: i % 3 === 2 ? 'alu' : 'black', lod: 1 } ); }

}

/**
 * Any part of a wing, fin or tail plane: lofted through ribs [ { at: [ x, y, z of the leading edge ], chord, thick } .. ] from root to tip, between the chord shares from .. to, so that a wing with its flap
 * cut out and the flap on its own bone come from the same ribs. mat: the side \`up\` points to, under: the other. root, tip: close the ends.
 */
export function foil( kit, ribs, { from = 0, to = 1, up = [ 0, 1, 0 ], lens = false, camber = 0, mat, under = mat, root = false, tip = true, cells = [ 8, 4 ], lod = 3 } = {} ) {

	const o = { up, lens, camber }, X = u => from > 0 || to < 0.5 ? from + ( to - from ) * u : u < 0.5 ? 0.4 * ( 2 * u ) ** 1.6 : 0.4 + ( to - 0.4 ) * ( 2 * u - 1 );
	for ( let b = 0; b + 1 < ribs.length; b ++ ) {

		const A = ribs[ b ], B = ribs[ b + 1 ], d = sub( B.at, A.at ), way = cross( [ 0, 0, 1 ], d ), size = Math.max( len( d ), A.chord ); let turn = way[ 0 ] * up[ 0 ] + way[ 1 ] * up[ 1 ] + way[ 2 ] * up[ 2 ] > 0 ? 1 : - 1;
		for ( const face of [ 1, - 1 ] ) kit.skin( ( u, v ) => foilPoint( A, B, turn * face > 0 ? v : 1 - v, X( u ), face, o ), cells, size, { mat: face > 0 ? mat : under, lod } );
		// blunt faces where a flap or a slat is cut out
		const cut = ( x, s ) => { const q = [ [ 0, 1 ], [ 1, 1 ], [ 1, - 1 ], [ 0, - 1 ] ].map( ( [ v, f ] ) => foilPoint( A, B, v, x, f, o ) ); kit.polys( [ { v: s * turn > 0 ? q : q.reverse() } ], { mat, bevel: 0, cell: 0, lod: 2 } ); };
		if ( from > 0 ) cut( from, 1 ); if ( to < 1 ) cut( to, - 1 );
		const end = ( v, s ) => { const x = [ 0, 0.12, 0.3, 0.5, 0.75, 1 ].map( X ), q = [ ...x.map( e => foilPoint( A, B, v, e, 1, o ) ), ...x.slice().reverse().map( e => foilPoint( A, B, v, e, - 1, o ) ) ]; kit.polys( [ { v: s * turn > 0 ? q : q.reverse() } ], { mat, bevel: 0, cell: 0, lod: 2 } ); };
		if ( root && ! b ) end( 0, - 1 ); if ( tip && b === ribs.length - 2 ) end( 1, 1 );

	}

}
/** Star and bars of an American aircraft in one low contrast colour, standing, r = radius of the star. disc: surface of the star on a disc of \`mat\`, the way the jets with a full roundel wear it; without it the star itself is \`mat\`. */
export function starbar( kit, r, { mat = 'dark', disc = null } = {} ) {

	if ( disc ) {

		const ring = Array.from( { length: 20 }, ( _, i ) => [ Math.sin( i / 20 * TAU ) * r * 1.06, - Math.cos( i / 20 * TAU ) * r * 1.06 ] ), tip = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ];
		mark( kit, ring, { mat, lift: 0.002 } ); for ( let i = 0; i < 5; i ++ ) mark( kit, [ [ 0, 0 ], tip( i * 2 - 1, r * 0.382 ), tip( i * 2, r ), tip( i * 2 + 1, r * 0.382 ) ], { mat: disc, lift: 0.0035 } );
		for ( const s of [ - 1, 1 ] ) for ( const [ m, lift, a, b, h ] of [ [ mat, 0.002, 0.98, 2.06, 0.31 ], [ disc, 0.0035, 1.1, 1.98, 0.23 ], [ mat, 0.005, 1.1, 1.98, 0.075 ] ] ) mark( kit, [ [ s * r * a, - r * h ], [ s * r * b, - r * h ], [ s * r * b, r * h ], [ s * r * a, r * h ] ], { mat: m, lift, lod: lift > 0.004 ? 0 : 1 } );
		return;

	}
	const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ];
	for ( let i = 0; i < 5; i ++ ) mark( kit, [ [ 0, 0 ], p( i * 2 - 1, r * 0.382 ), p( i * 2, r ), p( i * 2 + 1, r * 0.382 ) ], { mat, lift: 0.002 } );
	for ( const s of [ - 1, 1 ] ) for ( const [ z0, z1 ] of [ [ - 0.3, - 0.2 ], [ - 0.06, 0.06 ], [ 0.2, 0.3 ] ] ) mark( kit, [ [ s * r * 1.02, z0 * r ], [ s * r * 2, z0 * r ], [ s * r * 2, z1 * r ], [ s * r * 1.02, z1 * r ] ], { mat, lift: 0.002 } );

}
`;export{e as default};