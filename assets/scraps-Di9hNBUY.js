var e=`// What stays on a vehicle when something was torn off: edges of sheet, wires, feet of a box. For the inside of kit.stump(), in its current coordinates. Cheap on purpose, up to level 2 at most.
import { add, sub, mul, mad, cross, unit, len } from './geometry.js';

const dice = seed => { let r = seed * 7919 + 13; return () => ( r = r * 16807 % 2147483647 ) / 2147483647; };

/** Rest of a torn sheet along the line a - b: shreds of uneven width and length towards \`out\`, bent up along \`curl\`. gaps: share of the line where nothing is left. */
export function ragged( kit, a, b, out, curl, { deep = 0.05, n = 8, seed = 1, gaps = n > 5 ? 0.45 : 0, mat = 'dark', lod = 1 } = {} ) {

	const rnd = dice( seed ), o = unit( out ), list = [], along = t => add( a, mul( sub( b, a ), t ) ), at = [ 0 ]; for ( let i = 1; i < n; i ++ ) at.push( ( i + 0.7 * ( rnd() - 0.5 ) ) / n ); at.push( 1 );
	for ( let i = 0, skip = false; i < n; i ++ ) {

		skip = rnd() < ( skip ? gaps ** 0.5 : gaps * 0.7 ); if ( skip ) continue;          // what is missing is missing in stretches
		const w = at[ i + 1 ] - at[ i ], end = ( t, k ) => add( along( at[ i ] + w * t ), add( mul( o, k ), mul( curl, k * ( 0.2 + 0.8 * rnd() ) ) ) ), v = [ along( at[ i ] ), along( at[ i + 1 ] ), end( 0.55 + 0.4 * rnd(), deep * ( 0.15 + 0.85 * rnd() ) ), end( 0.05 + 0.4 * rnd(), deep * ( 0.15 + 0.85 * rnd() ) ) ];
		for ( const q of [ [ v[ 0 ], v[ 1 ], v[ 2 ] ], [ v[ 0 ], v[ 2 ], v[ 3 ] ] ] ) list.push( { v: q }, { v: q.slice().reverse() } );

	}
	if ( list.length ) kit.polys( list, { mat, bevel: 0, cell: 0, lod } );

}

/** Torn wires out of a hole at \`at\`: they start along \`dir\`, fall over and hang, in front of what is behind them. */
export function wires( kit, at, dir, { n = 3, long = 0.16, seed = 1, spread = 0.03, r = 0.007, lod = 1 } = {} ) {

	const rnd = dice( seed ), d = unit( dir ), side = len( cross( d, [ 0, 1, 0 ] ) ) > 0.1 ? unit( cross( d, [ 0, 1, 0 ] ) ) : [ 1, 0, 0 ];
	for ( let i = 0; i < n; i ++ ) { const s = ( i - ( n - 1 ) / 2 ) * spread, l = long * ( 0.6 + 0.4 * rnd() ), w = ( rnd() - 0.5 ) * l, p = mad( at, side, s ), q = add( mad( p, d, l * 0.45 ), mul( side, w * 0.4 ) ); kit.tube( [ p, add( q, [ 0, l * 0.12, 0 ] ), add( mad( q, d, l * 0.18 ), add( mul( side, w * 0.4 ), [ 0, - l * 0.6, 0 ] ) ) ], r, { mat: i % 3 === 1 ? 'alu' : 'black', round: l * 0.2, seg: 4, lod: i ? Math.min( lod, 1 ) : lod } ); }

}

/** Feet a box or a plate was bolted to: [ x, y, z ] each on a surface with this normal; every third has lost its bolt. */
export function feet( kit, list, normal, { w = 0.05, h = 0.022, ahead, mat = 'dark', lod = 1 } = {} ) {

	list.forEach( ( p, i ) => kit.stand( p, normal, () => { kit.box( [ - w / 2, - 0.003, - w / 2 ], [ w / 2, h, w / 2 ], { mat, bevel: 0, cell: 0, open: [ 'bottom' ], lod } ); if ( i % 3 !== 1 ) kit.bolt( [ 0, h, 0 ], [ 0, 1, 0 ], w * 0.24, { mat: 'steel' } ); }, ahead ) );

}
`;export{e as default};