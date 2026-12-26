var e=`// Where a jet comes apart: the torn end of a wing, a tailplane, a fin or an engine pylon, for kit.stump(). Leaner than torn() in parts.js, because a jet has twenty such ends and most of them are thin and long:
// tongues of skin with the primer on their inside, one rib, broken spars, pipes and cables in the first two levels, a dark lid with a ragged edge in the coarser ones.
// Also the guided bombs that more than one of them carries.
// Seen on photographs of A-10s, F-16s and Su-25s that came home damaged: the skin tears along rivet lines into tongues that curl outwards, the ribs inside are yellow-green, the edges bright, cables hang out.
import { sub, add, mul, unit, cross, dot, mix, mad, len } from './geometry.js';

/**
 * ring: outline of the section, points in order; out: which way the missing part was.
 * long, width: of the tongues; deep: how far one sees in; spars: [ [ place on the outline, 0 = where the ring begins and ends, 1 = its far end, length, surface? ], .. ]; stringers, cables: how many; edge: false = only the lid at level 2 ( the end that fell ); hollow: nothing but the tongues, for a pipe one looks into
 */
export function rip( kit, ring, out, { long = 0.4, width = 0.2, deep = 0.4, spars = [], stringers = 4, cables = 3, rib = true, down = [ 0, - 1, 0 ], mat = 'paint', under = 'belly', inside = 'primer', seed = 1, edge = true, hollow = false, far = edge ? 3 : 2 } = {} ) {

	const O = unit( out ), n = ring.length, mid = mul( ring.reduce( add ), 1 / n ); let turn = 0, h = seed * 7919; const rnd = () => { h = Math.imul( h ^ h >>> 15, 2246822519 ) + 0x9E3779B9 | 0; return ( ( h ^ h >>> 13 ) >>> 0 ) / 4294967296; };
	for ( let i = 0; i < n; i ++ ) turn += dot( cross( sub( ring[ i ], mid ), sub( ring[ ( i + 1 ) % n ], mid ) ), O );
	const P = turn > 0 ? ring : ring.slice().reverse(), way = [ 0 ]; for ( let i = 0; i < n; i ++ ) way.push( way[ i ] + len( sub( P[ ( i + 1 ) % n ], P[ i ] ) ) ); const round = way[ n ];
	/** Point of the outline at this distance along it, moved towards the opposite side: a thin section stays as long as it is. */
	const thick = Math.min( ...[ 0.25, 0.5, 0.75 ].map( q => { let best = 1e9; const a = q * round; for ( let s = 0; s < round; s += round / 40 ) { const d = Math.abs( s - a ), e = Math.min( d, round - d ); if ( e > round * 0.2 ) best = Math.min( best, len( sub( spot( s ), spot( a ) ) ) ); } return best; } ) );
	function spot( s ) { s = ( s % round + round ) % round; let i = 0; while ( i < n - 1 && way[ i + 1 ] < s ) i ++; return mix( P[ i ], P[ ( i + 1 ) % n ], ( s - way[ i ] ) / Math.max( 1e-6, way[ i + 1 ] - way[ i ] ) ); }
	const e = Math.min( 0.03, round * 0.01 ), normal = s => unit( cross( sub( spot( s + e ), spot( s - e ) ), O ) ), at = ( s, d = 0, z = 0 ) => mad( mad( spot( s ), normal( s ), - Math.min( d, thick * 0.4 ) ), O, z );
	const oval = ( N, d, z ) => Array.from( { length: N }, ( _, i ) => at( i / N * round, d, z ) ), flat = { bevel: 0, cell: 0 };

	// tongues of skin, bent out or in
	for ( let s = rnd() * width; s < round - width * 0.2; ) {

		const w = width * ( 0.6 + 0.9 * rnd() ), a = s + w / 2, L = long * ( 0.15 + 0.85 * rnd() ** 1.5 ), curl = rnd() < 0.7 ? 0.2 + 1.1 * rnd() ** 1.4 : - 0.25 - 0.7 * rnd(), N = normal( a ), tip = 0.25 + 0.55 * rnd(), lean = ( rnd() - 0.5 ) * 0.7 * L, notch = [ 0.7 + 0.3 * rnd(), 1, 0.75 + 0.25 * rnd() ]; s += w;
		const tongue = d => ( u, v ) => { const q = v * notch[ Math.min( 2, Math.round( u * 2 ) ) ], g = curl * q, z = q * L * ( 1 - g * g * 0.22 ), y = q * L * g * 0.62; return mad( mad( mad( spot( a + w * ( u - 0.5 ) * ( 1 - ( 1 - tip ) * q ) ), O, z ), N, y + d ), cross( O, N ), lean * q * q ); };
		kit.skin( tongue( 0 ), [ 2, 3 ], 0.3, { mat: N[ 1 ] < - 0.35 ? under : mat, lod: 1 } ); kit.skin( ( u, v ) => tongue( - 0.0025 )( 1 - u, v ), [ 2, 3 ], 0.3, { mat: inside, lod: 1 } );

	}
	// lining: primer for a hand's breadth, then dark, closed at its end
	const wall = ( z0, z1, d0, d1, m, ao, lod ) => kit.with( { ao }, () => { const N = Math.max( 10, Math.round( round / 0.3 ) ), a = oval( N, d0, - z0 ), b = oval( N, d1, - z1 ); kit.polys( a.map( ( p, i ) => ( { v: [ p, b[ i ], b[ ( i + 1 ) % N ], a[ ( i + 1 ) % N ] ].reverse() } ) ), { ...flat, mat: m, lod } ); } ), near = Math.min( 0.16, deep * 0.4 );
	if ( ! hollow ) { wall( 0, near, 0.004, 0.012, inside, 0.45, 1 ); wall( near, deep, 0.012, 0.02, 'inside', 0.2, 0 );
	kit.with( { ao: 0.2 }, () => { for ( const [ z, N, from, lod ] of [ [ deep, 16, 0, 0 ], [ near, 12, 1, 1 ], [ 0.03, 8, 2, far ] ] ) if ( lod >= from ) kit.polys( [ { v: oval( N, 0.012, - z ) } ], { ...flat, mat: 'inside', from, lod } ); } ); }
	if ( edge ) { const list = [], K = Math.max( 3, Math.min( 5, Math.round( round / 0.7 ) ) ); for ( let i = 0; i < K; i ++ ) { const s = ( i + 0.2 + 0.5 * rnd() ) / K * round, w = round / K * 0.4, v = [ at( s - w ), at( s + w ), mad( spot( s + w * ( rnd() - 0.5 ) ), O, long * ( 0.35 + 0.6 * rnd() ) ) ]; list.push( { v }, { v: v.slice().reverse() } ); } kit.polys( list, { ...flat, mat, from: 2, lod: 2 } ); }
	// a rib with its lip
	if ( rib ) kit.with( { ao: 0.6 }, () => { const N = Math.max( 10, Math.round( round / 0.3 ) ), hole = Math.min( 0.09, thick * 0.3 ), a = oval( N, 0.01, - 0.05 ), b = oval( N, hole, - 0.05 ), c = oval( N, hole, - 0.085 ), band = ( p, q, m, lod ) => kit.polys( p.map( ( x, i ) => ( { v: [ x, p[ ( i + 1 ) % N ], q[ ( i + 1 ) % N ], q[ i ] ] } ) ), { ...flat, mat: m, lod } ); band( a, b, inside, 0 ); band( b, c, 'alu', 0 ); } );
	// spars from skin to skin, snapped off
	const half = round / 2; for ( const [ q, l, m = inside ] of spars ) { const a = at( q * half, 0.012 ), b = at( round - q * half, 0.012 ), t = unit( cross( sub( a, b ), O ) ), v = ( p, x, z ) => mad( mad( p, t, x ), O, z ), l2 = l * ( 0.45 + 0.5 * rnd() ); for ( const x of [ - 0.006, 0.006 ] ) { const f = [ v( a, x, - deep ), v( a, x, l ), v( b, x, l2 ), v( b, x, - deep ) ]; kit.polys( [ { v: x > 0 ? f : f.reverse() } ], { ...flat, mat: m, lod: 1 } ); } for ( const [ p, k ] of [ [ a, l ], [ b, l2 ] ] ) for ( const w of [ 1, - 1 ] ) { const f = [ v( p, - 0.045, - deep ), v( p, 0.045, - deep ), v( p, 0.045, k * 0.92 ), v( p, - 0.045, k ) ]; kit.polys( [ { v: w > 0 ? f : f.reverse() } ], { ...flat, mat: 'alu', lod: 0 } ); } }
	for ( let i = 0; i < stringers; i ++ ) { const s = ( i + 0.2 + 0.6 * rnd() ) / stringers * round, l = long * ( 0.2 + 0.7 * rnd() ), N = normal( s ), b = ( rnd() - 0.4 ) * l * 0.8, p = at( s, 0.02 ); kit.tube( [ mad( p, O, - deep * 0.5 ), mad( p, O, l * 0.4 ), mad( mad( p, O, l ), N, b ) ], 0.009, { seg: 3, mat: i & 1 ? inside : 'alu', lod: 0 } ); }
	for ( let i = 0; i < cables; i ++ ) { const a = rnd() * half, p = mix( at( a, 0.03 ), at( round - a, 0.03 ), 0.3 + 0.4 * rnd() ), l = long * ( 0.7 + 0.9 * rnd() ), across = unit( cross( O, down ) ); kit.tube( [ mad( p, O, - deep * 0.4 ), mad( p, O, l * 0.3 ), mad( mad( p, O, l * 0.65 ), down, l * 0.3 ), mad( mad( mad( p, O, l * 0.72 ), down, l * ( 0.7 + 0.5 * rnd() ) ), across, l * 0.3 * ( rnd() - 0.5 ) ) ], 0.007 + 0.007 * rnd(), { seg: 4, mat: i % 3 === 2 ? 'alu' : 'black', lod: i ? 0 : 1 } ); }

}

/** Two lugs and a cable end under a wing or a body: what a lost pylon or pod leaves. at: [ x, height of the skin, [ stations ] ]. */
export function lugs( kit, [ x, y, stations ] ) {

	for ( const s of stations ) kit.box( [ x - 0.03, y - 0.075, s - 0.06 ], [ x + 0.03, y + 0.02, s + 0.06 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } );
	kit.tube( [ [ x, y, stations[ 0 ] + 0.3 ], [ x + 0.02, y - 0.12, stations[ 0 ] + 0.32 ], [ x + 0.05, y - 0.26, stations[ 0 ] + 0.42 ] ], 0.009, { mat: 'black', seg: 4, lod: 1 } );

}
/** What makes a laser guided bomb of the plain Mk 82, 2.2 m, nose at the origin: seeker and steering fins on its nose, folding wings at its tail. */
export function guidance( kit ) {

	kit.lathe( [ [ 0.14, 0.072 ], [ - 0.32, 0.072 ], [ - 0.34, 0.056 ], [ - 0.6, 0.056 ], [ - 0.62, 0.036 ], [ - 0.73, 0.034 ], [ - 0.74, 0.05 ], [ - 0.84, 0.05 ] ], { mat: 'mav', crease: 40, seg: 10, lod: 1, cell: 0 } ); kit.lathe( [ [ - 0.84, 0.05 ], [ - 0.88, 0 ] ], { mat: 'glass', seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ 2.5, 0 ], [ 2.5, 0.07 ], [ 1.6, 0.1 ] ], { mat: 'mav', crease: 40, seg: 12, lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 2 * Math.PI }, () => { for ( const v of [ [ [ - 0.36, 0.05 ], [ - 0.3, 0.2 ], [ - 0.18, 0.2 ], [ - 0.12, 0.06 ] ], [ [ 1.7, 0.08 ], [ 1.95, 0.2 ], [ 2.5, 0.2 ], [ 2.5, 0.06 ] ] ].map( q => q.map( ( [ z, y ] ) => [ 0, y, z ] ) ) ) kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'mav', bevel: 0, cell: 0, lod: 1 } ); } );

}
/** Four plates round a missile or bomb: outline [ station, distance from the axis ]. */
export const plates = ( kit, mat, turned, from, ...shapes ) => { for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + ( turned ? 0.5 : 0 ) ) / 4 * Math.PI * 2 }, () => { for ( const s of shapes ) { const v = s.map( ( [ z, y ] ) => [ 0, y, z ] ); kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat, bevel: 0, cell: 0, from, lod: from ? 2 : 1 } ); } } ); };
/** Laser guided bomb KAB-500, 3.05 m, nose at the origin: loose seeker with its ring, small fins ahead, broad ones behind. */
export function laserBomb( kit ) {

	const r = 0.2; kit.lathe( [ [ 3.05, 0 ], [ 3.05, 0.11 ], [ 2.75, 0.15 ], [ 2.4, r ], [ 0.85, r ], [ 0.66, 0.14 ], [ 0.4, 0.13 ], [ 0.36, 0.05 ], [ 0.26, 0.05 ] ], { mat: 'bomb', crease: 35, seg: 16, lod: 1, cell: 0 } ); kit.lathe( [ [ 3.05, 0.1 ], [ 2.4, r ], [ 0.75, r ], [ 0, 0.03 ] ], { mat: 'bomb', seg: 8, from: 2, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.27, 0.05 ], [ 0.22, 0.075 ], [ 0.04, 0.07 ], [ 0, 0.045 ], [ 0, 0 ] ], { mat: 'lip', crease: 40, seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.25, 0.1 ], [ 0.12, 0.1 ] ], { mat: 'lip', seg: 14, lod: 1, cell: 0 } );
	plates( kit, 'bomb', true, 0, [ [ 0.42, 0.12 ], [ 0.52, 0.24 ], [ 0.68, 0.24 ], [ 0.7, 0.13 ] ], [ [ 2.05, r ], [ 2.4, 0.375 ], [ 3.02, 0.375 ], [ 3.02, 0.1 ] ] ); for ( const s of [ 1.1, 1.9 ] ) kit.lathe( [ [ s + 0.02, r + 0.002 ], [ s, r + 0.002 ] ], { mat: 'seam', seg: 16, lod: 0, cell: 0 } );

}
/** Low drag bomb of radius r and length L, nose at the origin; tail: with its own four fins. */
export const slick = ( r, L, tail ) => kit => {

	const z = q => q * L / 2.2; kit.lathe( [ [ 2.2, 0 ], [ 2.2, 0.3 ], [ 1.62, 0.72 ], [ 1.38, 0.9 ], [ 1.1, 1 ], [ 0.78, 1 ], [ 0.5, 0.9 ], [ 0.26, 0.66 ], [ 0.08, 0.37 ], [ 0, 0.2 ], [ 0, 0 ] ].map( ( [ a, b ] ) => [ z( a ), r * b ] ), { mat: 'bomb', crease: 30, seg: 14, lod: 0, cell: 0 } );
	kit.lathe( [ [ 2.2, 0.3 ], [ 1.6, 0.75 ], [ 1.1, 1 ], [ 0.7, 1 ], [ 0.3, 0.7 ], [ 0, 0.15 ] ].map( ( [ a, b ] ) => [ z( a ), r * b ] ), { mat: 'bomb', crease: 40, seg: 16, from: 1, lod: 1, cell: 0 } ); kit.lathe( [ [ 2.2, 0.35 ], [ 1.3, 1 ], [ 0.7, 1 ], [ 0, 0 ] ].map( ( [ a, b ] ) => [ z( a ), r * b ] ), { mat: 'bomb', crease: 40, seg: 8, from: 2, lod: 2, cell: 0 } ); kit.lathe( [ [ 2.2, 0.3 ], [ 0.95, 1 ], [ 0, 0 ] ].map( ( [ a, b ] ) => [ z( a ), r * b ] ), { mat: 'bomb', seg: 4, from: 3, lod: 3, cell: 0 } );
	kit.lathe( [ [ 0.31, 0.732 ], [ 0.27, 0.68 ] ].map( ( [ a, b ] ) => [ z( a ), r * b ] ), { mat: 'yellow', lod: 1, cell: 0 } );
	if ( tail ) plates( kit, 'bomb', true, 0, [ [ z( 1.66 ), r * 0.68 ], [ z( 1.95 ), r * 1.38 ], [ z( 2.18 ), r * 1.38 ], [ z( 2.18 ), r * 0.3 ] ] );

};
/** Seeker, steering fins and folding wings that make a GBU-10 of the Mk 84. */
export function bigGuidance( kit ) {

	kit.lathe( [ [ 0.2, 0.115 ], [ - 0.3, 0.115 ], [ - 0.33, 0.085 ], [ - 0.62, 0.085 ], [ - 0.64, 0.042 ], [ - 0.8, 0.038 ], [ - 0.81, 0.06 ], [ - 0.95, 0.06 ] ], { mat: 'mav', crease: 40, seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ - 0.95, 0.06 ], [ - 1, 0 ] ], { mat: 'glass', seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ 3.36, 0 ], [ 3.36, 0.11 ], [ 2.4, 0.17 ] ], { mat: 'mav', crease: 40, seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.2, 0.115 ], [ - 1, 0 ] ], { mat: 'mav', seg: 6, from: 2, lod: 2, cell: 0 } );
	plates( kit, 'mav', true, 0, [ [ - 0.36, 0.08 ], [ - 0.26, 0.3 ], [ - 0.06, 0.3 ], [ 0.02, 0.1 ] ], [ [ 2.5, 0.12 ], [ 2.8, 0.31 ], [ 3.36, 0.31 ], [ 3.36, 0.1 ] ] );

}
`;export{e as default};