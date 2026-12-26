var e=`// AH-6M Little Bird. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the tip of the nose; H() turns such a point into the hull frame.
// The cabin is one smooth egg, bent round the stations of src/sim/vehicles/defs/ah6m.js ( EGG ); doors and panes are cut out of it. What is bolted on follows photographs, see docs/reference/ah6m.md.
import { applyScheme } from './plates.js';
import { ringAt, rib, foilPoint, add, sub, mul, mad, mix, unit, cross, clamp } from './geometry.js';
import { TEX } from './kit.js';
import { ragged, wires, feet } from './scraps.js';
import { EGG } from '../../sim/vehicles/defs/ah6m.js';

const S0 = 2.0, Y0 = 1.25, H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], DOWN = [ 0, - 1, 0 ], OUT = [ 1, 0, 0 ], LEFT = [ - 1, 0, 0 ], AFT = [ 0, 0, 1 ], FORE = [ 0, 0, - 1 ], TAU = Math.PI * 2;

/**
 * Plates the model leaves on purpose, checked by test/vehicle-view.test.js: the bubble is round where the definition has flat panes, and the metal under it is one skin with it; the rear doorway stands open like the front one and shows
 * the cans with the belts, the thin plates across it stand for them; the walls behind the seats and at the end of the boom and the roots of the surfaces are inside, so are the inner faces of roof and floor; the pipe is open; the sight is a ball.
 */
export const OFF_PLATES = /^(nose|body0_[12]|body_front|body_rear|boom_front|fair_front|fin_root|stab_root|plank_root|cap_root|ball|pipe_front|pipe_rear|roof0_1|roof0_bottom|roof_front|floor0_top|floor_front|floor_rear|boom_rear)/;

// ---------------------------------------------------------------- the egg

const smooth = t => { const q = clamp( t, 0, 1 ); return q * q * ( 3 - 2 * q ); };
/** Rows [ root of s, half width, middle, half height, roundness ]; the root makes the nose blunt. The curve runs a little inside the corners of the plates and outside of their middles; behind the last station it runs into the boom. */
const CUT = 3.9, BOOM = [ [ 3.32, 1.62, 0.2, 0.215 ], [ 6.95, 1.655, 0.085, 0.095 ] ], boom = s => { const t = ( s - 3.32 ) / 3.63; return BOOM[ 0 ].map( ( a, i ) => a + ( BOOM[ 1 ][ i ] - a ) * t ); };
const ROWS = [ [ 0, 0, 1.2, 0, 2.3 ], ...EGG.slice( 1 ).map( ( [ s, w, top, low ] ) => { const k = s < 3.5 ? 0.972 : 1; return [ Math.sqrt( s ), w * k, ( top + low ) / 2, ( top - low ) / 2 * k, s < 3 ? 2.56 : s < 3.5 ? 2.4 : 2.2 ]; } ), [ Math.sqrt( CUT ), boom( CUT )[ 2 ], boom( CUT )[ 1 ], boom( CUT )[ 3 ], 2.1 ] ];
const row = s => { const q = Math.sqrt( Math.max( 0, s ) ), P = ROWS; let i = 0; while ( i < P.length - 2 && P[ i + 1 ][ 0 ] < q ) i ++; const a = P[ i ], b = P[ i + 1 ], h = b[ 0 ] - a[ 0 ], t = clamp( ( q - a[ 0 ] ) / h, 0, 1 ), t2 = t * t, t3 = t2 * t; return [ 1, 2, 3, 4 ].map( k => { const m = j => { const p = P[ Math.max( 0, j - 1 ) ], r = P[ Math.min( P.length - 1, j + 1 ) ]; return ( r[ k ] - p[ k ] ) / ( r[ 0 ] - p[ 0 ] ) * h; }; return a[ k ] * ( 2 * t3 - 3 * t2 + 1 ) + b[ k ] * ( 3 * t2 - 2 * t3 ) + m( i ) * ( t3 - 2 * t2 + t ) + m( i + 1 ) * ( t3 - t2 ); } ); };
/** Point of the skin at station s and angle a, 0 = right, a quarter turn = top. */
export const skinAt = ( s, a ) => { const [ w, y, h, n ] = row( s ), c = Math.cos( a ), d = Math.sin( a ), r = 1 / ( Math.abs( c ) ** n + Math.abs( d ) ** n ) ** ( 1 / n ); return [ w * r * c, y + h * r * d * ( d < 0 ? BELLY : 1 ), s ]; }, BELLY = 1.02;
export const normalAt = ( s, a ) => { const e = 0.004, z = Math.max( s, 0.006 ); return unit( cross( sub( skinAt( z, a + e ), skinAt( z, a - e ) ), sub( skinAt( z + e, a ), skinAt( z - e, a ) ) ) ); };
export const proud = ( s, a, h ) => h ? mad( skinAt( s, a ), normalAt( s, a ), h ) : skinAt( s, a );
/** Half width of the skin at s and height y; its top at s and x; where the nose is at x and y. */
export const wideAt = ( s, y ) => { const [ w, m, h, n ] = row( s ), v = Math.min( 1, Math.abs( y - m ) / h / ( y < m ? BELLY : 1 ) ); return w * ( 1 - v ** n ) ** ( 1 / n ); };
export const topAt = ( s, x ) => { const [ w, m, h, n ] = row( s ), v = Math.min( 1, Math.abs( x ) / w ); return m + h * ( 1 - v ** n ) ** ( 1 / n ); };
export const noseAt = ( x, y ) => { let lo = 0, hi = 1.8; for ( let i = 0; i < 26; i ++ ) { const s = ( lo + hi ) / 2, [ w, m, h, n ] = row( s ); if ( w < 1e-4 || h < 1e-4 || ( Math.abs( x ) / w ) ** n + ( Math.abs( y - m ) / h ) ** n > 1 ) lo = s; else hi = s; } return hi; };
/** Sheet of the skin between two stations and two angles, smooth like the whole; proud: its height over it, inward ones look in. Steps along the length grow with s, so that the nose gets the fine ones. */
export const sheet = ( kit, [ s0, s1 ], [ a0, a1 ], cells, o = {}, h = 0 ) => { const f = typeof s1 === 'function' ? s1 : () => s1, g = typeof s0 === 'function' ? s0 : () => s0, q = ( u, a ) => { const x = Math.sqrt( g( a ) ), y = Math.sqrt( f( a ) ); return ( x + ( y - x ) * u ) ** 2; }; kit.skin( h < 0 ? ( u, v ) => { const a = a0 + ( a1 - a0 ) * v; return proud( q( u, a ), a, h ); } : ( u, v ) => { const a = a1 + ( a0 - a1 ) * v; return proud( q( u, a ), a, h ); }, cells, 1.4, { lod: 3, ...o } ); };

// ---- cutting: what is sent to the mesh is cut along straight lines first, seen from the side
const linesOf = P => { const next = i => P[ ( i + 1 ) % P.length ], way = Math.sign( P.reduce( ( a, p, i ) => a + p[ 0 ] * next( i )[ 1 ] - next( i )[ 0 ] * p[ 1 ], 0 ) ); return P.map( ( p, i ) => { const x = next( i )[ 0 ] - p[ 0 ], y = next( i )[ 1 ] - p[ 1 ], l = Math.hypot( x, y ) * way; return [ - y / l, x / l, ( p[ 0 ] * y - p[ 1 ] * x ) / l ]; } ); };
const halves = ( v, [ a, b, c ] ) => { const g = v.map( q => a * q[ 0 ][ 2 ] + b * q[ 0 ][ 1 ] + c ), out = [ [], [] ], e = 1e-6; v.forEach( ( q, i ) => { const j = ( i + 1 ) % v.length, w = v[ j ]; if ( g[ i ] >= - e ) out[ 0 ].push( q ); if ( g[ i ] <= e ) out[ 1 ].push( q ); if ( g[ i ] > e && g[ j ] < - e || g[ i ] < - e && g[ j ] > e ) { const t = g[ i ] / ( g[ i ] - g[ j ] ), m = [ mix( q[ 0 ], w[ 0 ], t ), mix( q[ 1 ], w[ 1 ], t ), q[ 2 ], q[ 3 ] ]; out[ 0 ].push( m ); out[ 1 ].push( m ); } } ); return out.map( p => p.length > 2 ? p : null ); };
/** Everything fn draws, without what lies inside the convex outlines [ s, y ] .. on either side. */
export const holes = ( kit, outlines, fn ) => {

	const old = kit.sink, ids = new Map(), put = q => { let i = ids.get( q ); if ( i === undefined ) ids.set( q, i = old.v( ...q ) ); return i; }, fine = outlines.map( linesOf ), rough = outlines.map( o => linesOf( o.filter( ( _, i ) => i % 4 === 0 ) ) );
	kit.sink = { v: ( ...q ) => q, t: ( ...t ) => { let list = [ t ]; if ( t.every( q => Math.abs( q[ 0 ][ 0 ] ) > 0.2 ) ) for ( const L of kit.level > 1 ? rough : fine ) list = list.flatMap( p => { const out = []; let rest = p; for ( const l of L ) { const [ a, b ] = halves( rest, l ); if ( b ) out.push( b ); if ( ! ( rest = a ) ) return [ p ]; } return out; } ); for ( const p of list ) for ( let i = 1; i + 1 < p.length; i ++ ) old.t( put( p[ 0 ] ), put( p[ i ] ), put( p[ i + 1 ] ) ); } };
	fn(); kit.sink = old;

};
/** Doorways: rounded, the front edge leans aft. */
const oval = ( s, y, w, h, n, lean, k = 32 ) => Array.from( { length: k }, ( _, i ) => { const a = i / k * TAU, c = Math.cos( a ), d = Math.sin( a ), r = 1 / ( Math.abs( c ) ** n + Math.abs( d ) ** n ) ** ( 1 / n ), v = r * d; return [ s + r * c * w + lean * v * ( 1 - r * c ) / 2, y + v * h ]; } );
export const DOORWAY = oval( 1.375, 1.445, 0.4, 0.49, 3.6, 0.09 );
const REAR = oval( 2.24, 1.46, 0.27, 0.44, 3.4, 0.0 ), on = ( [ s, y ], h = 0 ) => [ wideAt( s, y ) + h, y, s ];

const FIN = [ [ 0, 0.97, 6.88, 0.27 ], [ 0, 1.63, 6.5, 0.42 ], [ 0, 2.45, 6.83, 0.36 ] ].map( r => rib( r, 0.13 ) ), STAB = [ [ 0.02, 2.45, 6.84, 0.4 ], [ 0.8, 2.45, 6.95, 0.38 ] ].map( r => rib( r, 0.12 ) ), CAP = [ [ 0.81, 2.3, 7.02, 0.38 ], [ 0.83, 2.63, 7.12, 0.38 ] ].map( r => rib( r, 0.07 ) );
const HUB = [ - 0.27, 1.63, 6.99 ];
/** What gives way when a piece is bent, 0..1, in the drawing. */
const GIVE = {
	tail: p => 0.95 * Math.min( ( p[ 2 ] - CUT - 0.1 ) / 1.1, ( 6.6 - p[ 2 ] ) / 1.0, 1 ), fin: p => Math.max( ( p[ 1 ] - 1.7 ) / 0.7, ( 1.5 - p[ 1 ] ) / 0.5 ), stab: p => ( Math.abs( p[ 0 ] ) - 0.1 ) / 0.8, plank: p => ( Math.abs( p[ 0 ] ) - 0.8 ) / 0.7, skid: p => ( 0.55 - p[ 1 ] ) / 0.5,
	cowl: p => ( 1.5 - p[ 1 ] ) / 0.6, fairing: p => Math.min( 1, ( p[ 1 ] - 2.05 ) / 0.25 ) * Math.abs( p[ 2 ] - 2.2 ) / 0.6, gun: p => ( 1.5 - p[ 2 ] ) / 0.5, outer: p => 0.8 * ( 0.8 - p[ 1 ] ) / 0.25
};
const part = ( kit, id, fn, give = GIVE[ id ] ?? GIVE[ id.replace( /_[lr]$/, '' ) ] ?? 0 ) => kit.piece( id, () => kit.with( { flex: give }, fn ) );
const pit = ( kit, fn ) => kit.breakable( 'pit', 0, fn );

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'plain', { from: 'paint', tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );                       // legs, fittings, posts of the panes: the same paint without rivets
	// the rest are rows other aircraft have as well: the table of all surfaces is short
	kit.surface( 'blade', { from: 'black', color: [ 63, 63, 60 ], rough: 0.95, dirt: 0.06, grain: 0.5 } ); kit.surface( 'cockpit', { from: 'black', color: [ 30, 31, 32 ], dirt: 0.1 } ); kit.surface( 'hubgrey', { from: 'black', color: [ 52, 52, 48 ], rough: 0.7, dirt: 0.4 } );
	kit.surface( 'crewsuit', { from: 'canvas', color: [ 96, 92, 72 ], dirt: 0.1 } ); kit.surface( 'helmet', { from: 'black', color: [ 84, 82, 70 ], rough: 0.55, dirt: 0.05 } ); kit.surface( 'day', { from: 'glass', color: [ 36, 16, 52 ] } ); kit.surface( 'night', { from: 'glass', color: [ 44, 28, 18 ] } );
	kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'missile', { from: 'black', color: [ 44, 45, 38 ], rough: 0.6, dirt: 0.4 } );
	const at = fn => kit.on( 'hull', () => kit.at( H( 0, 0, 0 ), fn ) );
	at( () => { cabin( kit ); bubble( kit ); room( kit ); rear( kit ); deck( kit ); part( kit, 'tail', () => tail( kit ) ); part( kit, 'tail', () => fin( kit ), GIVE.fin ); skids( kit ); planks( kit ); fittings( kit ); } );
	rotors( def, kit ); sight( kit );
	kit.piece( 'tail_rotor', { bones: [ 'tail_hub', /^tail_blade_/ ] } ); kit.piece( 'ball', { frames: [ 'tads', 'tads_gun' ] } ); at( () => stumps( kit ) );
	at( () => { kit.hot( 'exhaust', [ 0, 1.2, 3.7 ], 0.16, 0.35, 0.9 ); kit.hot( 'exhaust', [ 0, 1.4, 4.1 ], 0.25, 0.7, 0.3 ); kit.hot( 'engine', [ 0, 1.35, 3.05 ], 0.5, 0.5, 0.4 ); kit.hot( 'engine', [ 0, 2.3, 2.1 ], 0.3, 0.5, 0.35 ); } );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => kit.shade( [ x, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 0, 1.7, 0.6, 1.4, 0.8, 2.0 ); flat( 0, 5.4, 0.14, 1.5, 1.5, 1.75, 'tail' ); flat( 1.15, 1.8, 0.4, 0.6, 0.65, 0.92, 'plank_r' ); flat( - 1.15, 1.8, 0.4, 0.6, 0.65, 0.92, 'plank_l' );

}

/** Row of rivets: heads as flat pyramids. */
const rivets = ( kit, a, b, n, normal, mat = 'plain' ) => { for ( let i = 0; i < n; i ++ ) rivet( kit, mix( a, b, i / Math.max( 1, n - 1 ) ), normal, mat ); };
const rivet = ( kit, p, normal, mat = 'plain' ) => kit.stand( p, normal, () => kit.stamp( 'rivet ' + mat, () => kit.levels( 1, { mat, lod: 0 }, () => { const q = [ [ 0, 1 ], [ 1, 0 ], [ 0, - 1 ], [ - 1, 0 ] ], top = kit.sink.v( [ 0, 0.003, 0 ], UP, 1, 0 ), rim = q.map( ( [ x, z ] ) => kit.sink.v( [ x * 0.0065, 0, z * 0.0065 ], [ x, 0.7, z ], 0.2, 0.7 ) ); q.forEach( ( _, j ) => kit.sink.t( top, rim[ j ], rim[ ( j + 1 ) % 4 ] ) ); } ) ) );
/** Flat band \`w\` wide along points of the right side, \`h\` proud: outer edges first to last, inner ones shifted by \`out\` away from the middle of the outline. */
const frameRound = ( kit, outline, w, h, o = {} ) => {

	const n = outline.length, c = mul( outline.reduce( ( a, p ) => [ a[ 0 ] + p[ 0 ], a[ 1 ] + p[ 1 ] ], [ 0, 0 ] ).map( x => x ), 1 ), m = [ c[ 0 ] / n, c[ 1 ] / n ], grow = ( [ s, y ], d ) => { const l = Math.hypot( s - m[ 0 ], y - m[ 1 ] ); return [ s + ( s - m[ 0 ] ) / l * d, y + ( y - m[ 1 ] ) / l * d ]; };
	// the band on the skin, its inner edge turned in like the return of a pressed frame, the dark side of it towards the crew
	const P = ( u, d, dx ) => { const p = outline[ Math.round( u * n ) % n ], q = on( grow( p, d ), dx ); return q; }, ring = ( d0, x0, d1, x1, mat ) => kit.skin( ( v, u ) => { const a = P( u, d0, x0 ), b = P( u, d1, x1 ); return mix( a, b, v ); }, [ 1, n ], 1, { mat, lod: 3, ...o } );
	ring( w, 0.001, 0, h ); ring( 0, h, - 0.012, - 0.055 );

};

function cabin( kit ) {

	// bottom of the nose: metal up to the chin panes. Roof behind the glass, sides round the two doorways, belly: one skin in four strips
	sheet( kit, [ 0.0004, 0.93 ], [ - Math.PI - CHIN, CHIN ], [ 12, 14 ] );
	holes( kit, [ DOORWAY, REAR ], () => {

		for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => { sheet( kit, [ rim, 2.6 ], [ 0, Math.PI / 2 ], [ 12, 12 ] ); sheet( kit, [ rim, 2.6 ], [ CHIN, 0 ], [ 12, 6 ] ); } );
		sheet( kit, [ 0.93, 2.6 ], [ - Math.PI - CHIN, CHIN ], [ 9, 14 ] );

	} );
	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => {

		frameRound( kit, DOORWAY, 0.042, 0.012 ); frameRound( kit, REAR, 0.03, 0.009 );
		// rivets along the frames
		for ( const [ o, d ] of [ [ DOORWAY, 0.022 ], [ REAR, 0.016 ] ] ) { const m = [ o.reduce( ( a, p ) => a + p[ 0 ], 0 ) / o.length, o.reduce( ( a, p ) => a + p[ 1 ], 0 ) / o.length ]; for ( let i = 0; i < o.length; i ++ ) { const p = mix( [ ...o[ i ], 0 ], [ ...o[ ( i + 1 ) % o.length ], 0 ], 0.5 ), l = Math.hypot( p[ 0 ] - m[ 0 ], p[ 1 ] - m[ 1 ] ), q = [ p[ 0 ] + ( p[ 0 ] - m[ 0 ] ) / l * d, p[ 1 ] + ( p[ 1 ] - m[ 1 ] ) / l * d ]; rivet( kit, on( q, 0.008 ), OUT ); } }
		// empty hinges of the doors that stayed at home, on the front edge; step below
		for ( const y of [ 1.2, 1.68 ] ) { const s = Math.min( ...DOORWAY.filter( p => Math.abs( p[ 1 ] - y ) < 0.12 ).map( p => p[ 0 ] ) ) - 0.03; kit.at( on( [ s, y ], 0.014 ), () => { for ( const k of [ - 0.03, 0.03 ] ) kit.block( [ 0, k, 0 ], [ 0.03, 0.02, 0.04 ], { mat: 'plain', bevel: 0.004, cell: 0, lod: 1 } ); } ); }

	} );

}

// ---------------------------------------------------------------- bubble

/** Angle where the panes begin above the metal of the nose; station where they end, by angle: at the doorway, over the heads further aft. */
export const CHIN = - 0.62, rim = a => 0.93 + 0.24 * smooth( ( Math.sin( a ) - 0.45 ) / 0.5 );
/** Strip over the glass along f( t, x ), x across: a post or a bar, painted outside and dark inside. */
const post = ( kit, f, half, cells, o = {} ) => { const w = typeof half === 'function' ? half : () => half, g = ( t, v, h ) => f( t, w( t ) * ( 2 * v - 1 ), h ); kit.skin( ( u, v ) => g( u, 1 - v, 0.007 ), cells, 1.2, { mat: 'plain', lod: 3, ...o } ); kit.skin( ( u, v ) => g( u, v, - 0.012 ), cells, 1.2, { mat: 'cockpit', lod: 1, ...o } ); };
/** Outward normal at a point of the nose. */
export const outOf = p => { const [ w, m, h, n ] = row( p[ 2 ] ), e = 0.004, g = ( x, y, s ) => { const [ w, m, h, n ] = row( Math.max( 1e-4, s ) ); return ( Math.abs( x ) / w ) ** n + ( Math.abs( y - m ) / h ) ** n; }, [ x, y, s ] = p; return unit( [ g( x + e, y, s ) - g( x - e, y, s ), g( x, y + e, s ) - g( x, y - e, s ), Math.max( - 1e3, g( x, y, s + e ) - g( x, y, Math.max( 0.0005, s - e ) ) ) ] ); };
const lifted = ( p, h ) => mad( p, outOf( p ), h );
/** Middle line: from height y0 on the nose up to y1, then over the roof to s1. */
export const Y_UP = 1.72, ridge = ( y0, s1 ) => ( t, x, h ) => { const k = 0.62, y = y0 + ( Y_UP - y0 ) * Math.min( 1, t / k ), s = noseAt( x, y ), q = t > k ? s + ( s1 - s ) * ( t - k ) / ( 1 - k ) : s; return lifted( [ x, t > k ? topAt( q, x ) : y, q ], h ); };
/** Level line round the bubble at height y, t 0..1 from the left doorway to the right one. */
export const level = ( y, sag = 0 ) => ( t, v, h ) => { const f = 2 * t - 1, z = y + v - sag * f * f, a = noseAt( 0, z ), s = a + ( 0.93 - a ) * f * f; return lifted( [ Math.sign( f ) * wideAt( Math.max( s, a ), z ), z, s ], h ); };

function bubble( kit ) {

	pit( kit, () => {

		kit.with( { burns: true }, () => { for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => sheet( kit, [ 0.0004, rim ], [ CHIN, Math.PI / 2 ], [ 16, 16 ], { mat: 'pane' } ) ); } );
		// riveted post in the middle, wide where the number stands below; one bar round at the height of the hands
		post( kit, ridge( 1.0, 1.19 ), t => 0.024 + 0.05 * smooth( ( 0.3 - t ) / 0.18 ), [ 26, 2 ] ); post( kit, ( t, x, h ) => level( BAR, 0.02 )( t, x, h ), 0.021, [ 30, 2 ] );
		// edges: over the metal of the nose, at the roof and down the doorway
		for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => {

			post( kit, ( t, x, h ) => { const q = ( 0.05 + 0.9 * t ) ** 2; return proud( Math.max( 0.003, q ), CHIN + x / Math.max( 0.16, wideAt( q, 1.2 ) ), h ); }, 0.022, [ 14, 2 ] );
			post( kit, ( t, x, h ) => { const a = Math.PI / 2 - ( Math.PI / 2 - CHIN ) * t; return proud( rim( a ) + x, a, h ); }, 0.026, [ 18, 2 ] );

		} );
		const along = ( f, half, n ) => { for ( let i = 0; i <= n; i ++ ) for ( const x of [ - half, half ] ) { const p = f( 0.02 + 0.96 * i / n, x, 0.0068 ); rivet( kit, p, outOf( p ) ); } };
		along( ridge( 1.0, 1.19 ), 0.017, 34 ); along( level( BAR, 0.02 ), 0.013, 36 );
		// panel in the lower middle post: round hole of the camera, landing lamp under it
		{ const f = ridge( 1.0, 1.19 ), p = f( 0.05, 0, 0.004 ); kit.stand( lifted( [ 0, 1.07, noseAt( 0, 1.07 ) ], 0.006 ), outOf( [ 0, 1.07, noseAt( 0, 1.07 ) ] ), () => { kit.lathe( [ [ 0, 0.04 ], [ 0.012, 0.036 ], [ 0.012, 0.028 ], [ 0.002, 0.026 ] ], { axis: 'y', mat: 'plain', seg: 16, lod: 1 } ); kit.lathe( [ [ 0.003, 0.028 ], [ 0.003, 0 ] ], { axis: 'y', mat: 'glass', seg: 16, lod: 1 } ); } ); void p; }

	} );
	// lamps in the metal of the nose, wiperless: nothing else is on it but the shelf of the sight
	for ( const s of [ - 1, 1 ] ) { const a = - Math.PI / 2 + s * 0.5, p = proud( 0.2, a, 0.002 ); kit.stand( p, normalAt( 0.2, a ), () => { kit.lathe( [ [ 0, 0.062 ], [ 0.012, 0.058 ], [ 0.012, 0.05 ] ], { axis: 'y', mat: 'plain', seg: 18, lod: 1 } ); kit.lathe( [ [ 0.011, 0.051 ], [ 0.016, 0 ] ], { axis: 'y', mat: 'lamp', seg: 18, lod: 1 } ); } ); }

}
/** Height of the bar across the bubble. */
export const BAR = 1.475;

// ---------------------------------------------------------------- inside

/** Cross section of the cabin a finger inside the skin, looking forward ( or aft ), as one flat wall. */
const wall = ( kit, s, look, mat = 'cockpit', y0 = 0 ) => { const v = []; for ( let i = 0; i < 28; i ++ ) { const p = proud( s, i / 28 * TAU, - 0.012 ); v.push( [ p[ 0 ], Math.max( y0, p[ 1 ] ), s ] ); } kit.polys( [ { v: look > 0 ? v.slice() : v.reverse() } ], { mat, bevel: 0, cell: 0, lod: 2 } ); };

function room( kit ) {

	pit( kit, () => kit.with( { mat: 'cockpit' }, () => {

		// lining of roof, posts and nose; floor; wall behind the seats
		holes( kit, [ DOORWAY ], () => kit.with( { ao: 0.5 }, () => { for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => sheet( kit, [ rim, 1.8 ], [ CHIN, Math.PI / 2 ], [ 5, 12 ], { mat: 'cockpit', lod: 2 }, - 0.02 ) ); } ) );
		const F = [ 0.32, 0.5, 0.75, 1.1, 1.45, 1.79 ]; kit.with( { ao: 0.45 }, () => { kit.polys( F.slice( 1 ).map( ( b, i ) => { const a = F[ i ], w = s => Math.max( 0.05, wideAt( s, FLOOR ) - 0.015 ); return { v: [ [ - w( a ), FLOOR, a ], [ - w( b ), FLOOR, b ], [ w( b ), FLOOR, b ], [ w( a ), FLOOR, a ] ] }; } ), { bevel: 0, cell: 0, lod: 2 } ); wall( kit, 1.795, - 1, 'cockpit', FLOOR ); } );
		// pillar between the seats with the two displays, its hood; box under it down to the floor
		kit.prism( 'x', [ [ 0.52, FLOOR ], [ 0.56, 1.36 ], [ 0.6, 1.5 ], [ 0.72, 1.5 ], [ 0.76, 1.34 ], [ 0.86, 1.18 ], [ 1.06, 1.06 ], [ 1.28, 1.04 ], [ 1.28, FLOOR ] ], - 0.115, 0.115, { bevel: 0.01, lod: 1 } );
		for ( const x of [ - 0.09, 0.09 ] ) kit.box( [ x - 0.07, 1.34, 0.74 ], [ x + 0.07, 1.47, 0.755 ], { mat: 'glass', bevel: 0.003, cell: 0, lod: 0 } ); kit.box( [ - 0.18, 1.31, 0.6 ], [ 0.18, 1.5, 0.742 ], { bevel: 0.015, lod: 1 } );
		// boxes on the wall between the heads, handles over the doors
		kit.box( [ - 0.1, 1.25, 1.66 ], [ 0.1, 1.72, 1.79 ], { bevel: 0.01, lod: 1 } );
		for ( const x of [ - 0.33, 0.33 ] ) crewman( kit, x );

	} ) );

}
export const FLOOR = 0.82;
/** Man in his seat with legs on the pedals and the stick in his hand: one sees all of him through the open door. */
function crewman( kit, x ) {

	kit.at( [ x, 1.0, 1.4 ], () => {

		kit.pilot( { suit: 'crewsuit', helmet: 'helmet', mask: false, lean: 0.13, seat: 'cockpit' } );
		kit.box( [ - 0.22, - 0.18, - 0.3 ], [ 0.22, - 0.08, 0.2 ], { mat: 'cockpit', bevel: 0.03, lod: 2 } ); kit.box( [ - 0.2, - 0.18, - 0.2 ], [ 0.2, 0.0 - 0.17, 0.16 ], { mat: 'dark', bevel: 0.01, lod: 1 } );
		kit.with( { burns: true, ao: 0.75 }, () => {

			// vest with its pouches, thighs, shins, boots
			kit.box( [ - 0.17, 0.16, - 0.17 ], [ 0.17, 0.5, - 0.06 ], { mat: 'webbing', bevel: 0.03, cell: 0, lod: 1 } ); for ( const k of [ - 0.1, 0, 0.1 ] ) kit.box( [ k - 0.04, 0.17, - 0.215 ], [ k + 0.04, 0.3, - 0.16 ], { mat: 'webbing', bevel: 0.012, cell: 0, lod: 0 } );
			for ( const s of [ - 1, 1 ] ) {

				kit.tube( [ [ s * 0.1, - 0.01, 0.02 ], [ s * 0.15, 0.09, - 0.4 ], [ s * 0.12, - 0.12, - 0.66 ] ], t => 0.085 - 0.03 * t, { mat: 'crewsuit', round: 0.12, seg: 10, lod: 2 } );
				kit.box( [ s * 0.12 - 0.045, - 0.17, - 0.82 ], [ s * 0.12 + 0.045, - 0.08, - 0.58 ], { mat: 'cockpit', bevel: 0.025, cell: 0, lod: 1 } );

			}

		} );
		kit.tube( [ [ 0, - 0.17, - 0.34 ], [ 0, 0.05, - 0.32 ], [ 0, 0.2, - 0.38 ] ], 0.014, { mat: 'black', seg: 6, round: 0.05, lod: 1 } ); kit.box( [ - 0.02, 0.17, - 0.41 ], [ 0.02, 0.29, - 0.36 ], { mat: 'black', bevel: 0.01, cell: 0, lod: 1 } );

	} );

}

/** Rear cabin with the belts of the guns; engine under two doors, exhaust, the skin aft to the boom. */
function rear( kit ) {

	kit.with( { ao: 0.32 }, () => {

		const y = 0.93, w = s => wideAt( s, y ) - 0.012; kit.polys( [ { v: [ [ - w( 1.81 ), y, 1.81 ], [ - w( 2.58 ), y, 2.58 ], [ w( 2.58 ), y, 2.58 ], [ w( 1.81 ), y, 1.81 ] ] } ], { mat: 'cockpit', bevel: 0, cell: 0, lod: 2 } ); wall( kit, 1.81, 1, 'cockpit', y ); wall( kit, 2.58, - 1, 'cockpit', y );
		holes( kit, [ REAR ], () => { for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => sheet( kit, [ 1.8, 2.59 ], [ CHIN, Math.PI / 2 ], [ 4, 10 ], { mat: 'cockpit', lod: 1 }, - 0.02 ) ); } );

	} );
	kit.with( { ao: 0.6 }, () => kit.both( () => {

		// two cans a side on their tray, lids with clips, straps; behind them the shaft housing of the gearbox
		for ( const [ s, h ] of [ [ 2.07, 0.4 ], [ 2.36, 0.34 ] ] ) kit.at( [ 0.42, 0.95, s ], () => { kit.box( [ - 0.2, 0, - 0.12 ], [ 0.2, h, 0.12 ], { mat: 'missile', bevel: 0.012, cell: 0, lod: 2 } ); kit.box( [ - 0.205, h, - 0.125 ], [ 0.205, h + 0.025, 0.125 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ 0.198, h - 0.1, - 0.02 ], [ 0.212, h + 0.02, 0.02 ], { mat: 'steel', bevel: 0.003, cell: 0, lod: 0 } ); for ( const y of [ 0.1, 0.22 ] ) kit.box( [ 0.199, y, - 0.125 ], [ 0.204, y + 0.02, 0.125 ], { mat: 'dark', bevel: 0, cell: 0, lod: 0 } ); } );
		kit.tube( [ [ 0.6, 1.62, 1.86 ], [ 0.6, 1.62, 2.5 ] ], 0.012, { mat: 'webbing', seg: 5, lod: 0 } );

	} ) );
	kit.rod( [ 0, 0.95, 2.2 ], [ 0, 1.98, 2.1 ], 0.1, { mat: 'cockpit', lod: 1 } );
	// skin over and under the engine; its two doors are pieces
	const TOP = [ 0, Math.PI ]; sheet( kit, [ 2.6, CUT ], TOP, [ 9, 20 ] ); sheet( kit, [ 2.6, CUT ], [ - Math.PI + LOW, - LOW ], [ 9, 6 ] );
	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => part( kit, s > 0 ? 'cowl_r' : 'cowl_l', () => {

		sheet( kit, [ 2.6, CUT ], [ - LOW, 0 ], [ 9, 6 ] ); sheet( kit, [ 2.6, CUT ], [ - LOW, 0 ], [ 6, 4 ], { mat: 'inside', lod: 1 }, - 0.012 );
		// joints round the door, louvres, latches
		for ( const a of [ - 0.03, - LOW + 0.03 ] ) kit.tube( [ 2.66, 2.9, 3.15, 3.4, 3.62 ].map( q => proud( q, a, 0.001 ) ), 0.0035, { seg: 4, mat: 'seam', lod: 0 } );
		for ( let i = 0; i < 6; i ++ ) { const q = 2.78 + i * 0.05, a = - 0.42; kit.stand( proud( q, a, 0.002 ), normalAt( q, a ), () => kit.box( [ - 0.075, - 0.004, - 0.012 ], [ 0.075, 0.012, 0.008 ], { mat: 'inside', bevel: 0.003, cell: 0, lod: 1 } ), DOWN ); }
		for ( const q of [ 2.75, 3.1, 3.4 ] ) kit.stand( proud( q, - 0.06, 0.002 ), normalAt( q, - 0.06 ), () => kit.box( [ - 0.018, 0, - 0.03 ], [ 0.018, 0.008, 0.03 ], { mat: 'steel', bevel: 0.003, cell: 0, lod: 0 } ), UP );

	} ) );
	// round scoop behind the doorway, joint of the sheets
	kit.both( () => { for ( const s of [ 2.62, 3.3 ] ) for ( const [ a0, a1 ] of [ [ 0.05, 1.4 ] ] ) for ( let i = 0; i < 12; i ++ ) for ( const d of [ - 0.018, 0.018 ] ) { const a = a0 + ( a1 - a0 ) * i / 11; rivet( kit, proud( s + d, a, 0 ), normalAt( s + d, a ) ); } } );
	// exhaust
	kit.at( [ 0, 1.24, 3.3 ], { pitch: 0.083 }, () => kit.with( { soot: p => 0.5 + p[ 2 ] }, () => { kit.lathe( [ [ - 0.1, 0.09 ], [ 0.44, 0.09 ], [ 0.485, 0.098 ], [ 0.487, 0.09 ] ], { mat: 'soot', seg: 24, lod: 3 } ); kit.lathe( [ [ 0.487, 0.09 ], [ 0.42, 0.082 ], [ - 0.05, 0.08 ] ], { mat: 'soot', inside: true, seg: 24, lod: 2 } ); kit.lathe( [ [ 0.05, 0.082 ], [ 0.05, 0 ] ], { mat: 'inside', lod: 2 } ); kit.lathe( [ [ 0.2, 0.0915 ], [ 0.19, 0.099 ], [ 0.17, 0.099 ], [ 0.16, 0.0915 ] ], { mat: 'steel', lod: 1 } ); } ) );

}
const LOW = 1.13;

/** Fairing of the gearbox with the mouth of the air intake, mast. */
function deck( kit ) {

	const R = [ ringAt( 1.5, 0, 2.02, 0.17, 0.1, 0.4 ), ringAt( 1.72, 0, 2.105, 0.25, 0.215, 0.4 ), ringAt( 2.95, 0, 2.07, 0.25, 0.265, 0.4 ) ];
	part( kit, 'fairing', () => {

		kit.tubular( R, { round: 0.09, step: 0.25 } ); kit.polys( [ { v: R[ 2 ].pts.map( p => [ ...p, 2.95 ] ).reverse() } ], { bevel: 0, lod: 3 } );
		// the front is one screen behind a rim, lettering and a hatch on the flank
		kit.stand( [ 0, 2.21, 1.6 ], [ 0, 0.68, - 0.73 ], () => { kit.box( [ - 0.185, - 0.02, - 0.085 ], [ 0.185, 0.012, 0.085 ], { mat: 'plain', bevel: 0.01, cell: 0, lod: 1 } ); kit.at( [ 0, 0.01, 0 ], () => kit.grille( 0.34, 0.14, 7, { h: 0.012, hollow: false, mat: 'dark' } ) ); }, UP );
		kit.both( () => { kit.stand( [ 0.251, 2.12, 2.02 ], OUT, () => kit.cover( 0.3, 0.2, { mat: 'plain', bolts: 0.09 } ), UP ); kit.boltRow( [ 0.252, 1.9, 1.8 ], [ 0.252, 1.9, 2.9 ], 14, OUT, 0.004, { mat: 'plain' } ); kit.stand( [ 0.251, 2.13, 2.78 ], OUT, () => kit.grille( 0.18, 0.18, 6, { h: 0.012, hollow: false, mat: 'dark' } ), UP ); } );
		for ( const s of [ - 1, 1 ] ) kit.stand( [ s * 0.252, 2.1, 2.42 ], [ s, 0, 0 ], () => kit.number( 5, 0.085, { mat: 'crewsuit', lod: 0 } ), UP );
		kit.stand( [ 0, 2.336, 2.5 ], UP, () => kit.cover( 0.34, 0.5, { mat: 'plain', bolts: 0.1 } ) );
		// red light
		kit.at( [ 0, 2.33, 2.86 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.02, 0.048 ], [ 0.022, 0.036 ] ], { axis: 'y', mat: 'dark', seg: 14, lod: 1 } ); kit.lathe( [ [ 0.02, 0.036 ], [ 0.055, 0.028 ], [ 0.068, 0 ] ], { axis: 'y', mat: 'red', seg: 14, lod: 1 } ); } );

	} );
	// mast that stands still, plate that tilts, its rods
	kit.at( [ 0, 0, S0 ], () => {

		kit.lathe( [ [ 2.28, 0.17 ], [ 2.35, 0.15 ], [ 2.36, 0.075 ], [ 2.5, 0.06 ] ], { axis: 'y', mat: 'plain', lod: 3 } ); kit.lathe( [ [ 2.385, 0.07 ], [ 2.385, 0.16 ], [ 2.395, 0.175 ], [ 2.42, 0.175 ], [ 2.43, 0.16 ], [ 2.43, 0.07 ] ], { axis: 'y', mat: 'alu', lod: 2 } );
		for ( let i = 0; i < 3; i ++ ) { const a = i / 3 * TAU + 0.5; kit.rod( [ Math.cos( a ) * 0.15, 2.3, Math.sin( a ) * 0.15 ], [ Math.cos( a ) * 0.155, 2.4, Math.sin( a ) * 0.155 ], 0.013, { mat: 'steel', lod: 1 } ); }

	} );

}

// ---------------------------------------------------------------- tail

const boomRing = ( s, n = 18, h = 0 ) => { const [ , y, w, t ] = boom( s ); return Array.from( { length: n }, ( _, i ) => { const a = i / n * TAU; return [ Math.cos( a ) * ( w + h ), y + Math.sin( a ) * ( t + h ), s ]; } ); };
function tail( kit ) {

	kit.skin( ( u, v ) => { const s = CUT + ( 6.95 - CUT ) * u, [ , y, w, h ] = boom( s ), a = - v * TAU; return [ Math.cos( a ) * w, y + Math.sin( a ) * h, s ]; }, [ 10, 22 ], 2, { wrapV: true, lod: 3 } );
	// cone behind the fin, sleeve with the gearbox that carries the rotor
	kit.at( [ 0, 1.655, 0 ], () => kit.lathe( [ [ 7.16, 0 ], [ 7.14, 0.05 ], [ 7.04, 0.082 ], [ 6.93, 0.093 ] ], { crease: 60, lod: 3 } ) ); kit.at( [ 0, HUB[ 1 ], HUB[ 2 ] ], () => { kit.lathe( [ [ - 0.2, 0.045 ], [ - 0.17, 0.06 ], [ - 0.06, 0.07 ], [ 0.05, 0.08 ], [ 0.1, 0.05 ], [ 0.105, 0 ] ], { axis: 'x', mat: 'plain', crease: 50, lod: 3 } ); } );
	// joints with their rivets
	for ( const s of [ 4.0, 4.75, 5.5, 6.25 ] ) { const [ , y, w, h ] = boom( s ); for ( let i = 0; i < 16; i ++ ) { const a = ( i + 0.5 ) / 16 * TAU, n = [ Math.cos( a ), Math.sin( a ), 0 ]; rivet( kit, [ Math.cos( a ) * w, y + Math.sin( a ) * h, s ], n ); } kit.tube( boomRing( s + 0.018, 20, - 0.001 ), 0.003, { seg: 4, mat: 'seam', closed: true, lod: 0 } ); }
	// aerials on the root of the boom: a T on a post, blades below; warning sensors; flare boxes on both sides
	kit.rod( [ 0, 1.8, 4.18 ], [ 0, 2.02, 4.2 ], 0.011, { mat: 'dark', lod: 1 } ); kit.rod( [ - 0.17, 2.02, 4.2 ], [ 0.17, 2.02, 4.2 ], 0.011, { mat: 'dark', lod: 1 } );
	kit.prism( 'x', [ [ 4.55, 1.44 ], [ 4.75, 1.445 ], [ 4.74, 1.27 ], [ 4.65, 1.27 ] ], - 0.01, 0.01, { mat: 'dark', bevel: 0.004, lod: 1 } ); kit.prism( 'x', [ [ 5.02, 1.8 ], [ 5.2, 1.795 ], [ 5.19, 1.96 ], [ 5.11, 1.96 ] ], - 0.01, 0.01, { mat: 'dark', bevel: 0.004, lod: 1 } );
	kit.both( () => { kit.stand( [ boom( 4.42 )[ 2 ] - 0.004, 1.62, 4.42 ], [ 1, 0, 0.03 ], () => { kit.box( [ - 0.11, - 0.01, - 0.09 ], [ 0.11, 0.055, 0.09 ], { mat: 'plain', bevel: 0.006, cell: 0, lod: 2 } ); for ( let i = 0; i < 5; i ++ ) for ( let k = 0; k < 3; k ++ ) kit.block( [ - 0.084 + i * 0.042, 0.056, - 0.05 + k * 0.05 ], [ 0.03, 0.004, 0.036 ], { mat: 'dark', bevel: 0, cell: 0, lod: 0 } ); }, UP ); } );

}

function fin( kit ) {

	kit.foil( FIN, { up: OUT, lens: true, tip: true, root: true, cells: [ 8, 5 ] } );
	// skid under the tail: a bent tube that keeps the rotor off the ground
	kit.tube( [ [ 0, 1.12, 6.95 ], [ 0, 0.93, 7.04 ], [ 0, 0.86, 7.2 ], [ 0, 0.88, 7.34 ] ], 0.014, { mat: 'dark', round: 0.08, seg: 8, lod: 2 } );
	kit.both( () => { for ( const [ A, B, v ] of [ [ 0, 1, 0.3 ], [ 1, 2, 0.12 ], [ 1, 2, 0.5 ], [ 1, 2, 0.9 ] ] ) for ( let i = 0; i < 7; i ++ ) { const p = foilPoint( FIN[ A ], FIN[ B ], v, 0.2 + 0.1 * i, 1, { up: OUT, lens: true } ); rivet( kit, p, OUT ); } } );
	kit.tube( [ [ 0, 2.44, 6.9 ], [ 0, 2.56, 6.86 ] ], 0.007, { mat: 'dark', seg: 5, lod: 0 } ); kit.at( [ 0, 1.655, 7.16 ], () => kit.lathe( [ [ 0.02, 0 ], [ 0.012, 0.02 ], [ - 0.01, 0.024 ] ], { mat: 'lamp', seg: 12, lod: 1 } ) );
	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => part( kit, s > 0 ? 'stab_r' : 'stab_l', () => {

		kit.foil( STAB, { lens: true, tip: true, cells: [ 8, 5 ] } ); kit.foil( CAP, { up: OUT, lens: true, root: true, tip: true, cells: [ 6, 3 ] } );
		for ( const v of [ 0.25, 0.6, 0.93 ] ) for ( let i = 0; i < 6; i ++ ) for ( const f of [ 1, - 1 ] ) rivet( kit, foilPoint( STAB[ 0 ], STAB[ 1 ], v, 0.2 + 0.12 * i, f, { lens: true } ), [ 0, f, 0 ] );
		kit.at( [ 0.848, 2.47, 7.1 ], () => kit.lathe( [ [ 0.0, 0.016 ], [ 0.018, 0.013 ], [ 0.026, 0 ] ], { axis: 'x', mat: s > 0 ? 'lamp' : 'red', seg: 10, lod: 0 } ) );

	} ) );

}

// ---------------------------------------------------------------- skids

function skids( kit ) {

	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => part( kit, s > 0 ? 'skid_r' : 'skid_l', () => {

		// tube bent up in front, a wearing strip under it, a plug behind
		kit.tube( [ [ 0.93, 0.27, 0.3 ], [ 0.94, 0.16, 0.36 ], [ 0.94, 0.045, 0.6 ], [ 0.94, 0.04, 0.8 ], [ 0.94, 0.04, 3.02 ], [ 0.94, 0.055, 3.08 ] ], 0.034, { mat: 'plain', round: 0.12, seg: 12, lod: 3 } );
		for ( const q of [ 1.0, 1.75, 2.75 ] ) kit.box( [ 0.92, 0.0, q - 0.12 ], [ 0.96, 0.012, q + 0.12 ], { mat: 'steel', bevel: 0.003, cell: 0, lod: 1 } );
		for ( const [ q, y ] of [ [ 1.4, 0.85 ], [ 2.42, 0.88 ] ] ) {

			// leg in a slim fairing, clamp on the tube, boot where it goes into the belly
			kit.foil( [ rib( [ 0.4, y, q - 0.07, 0.17 ], 0.34 ), rib( [ 0.905, 0.12, q - 0.06, 0.14 ], 0.34 ) ], { up: OUT, lens: true, cells: [ 7, 4 ], mat: 'plain', tip: true } );
			kit.tube( [ [ 0.895, 0.13, q ], [ 0.94, 0.05, q ] ], 0.026, { mat: 'plain', seg: 8, lod: 2 } ); kit.at( [ 0.94, 0.04, q ], () => kit.lathe( [ [ - 0.08, 0.036 ], [ - 0.07, 0.044 ], [ 0.07, 0.044 ], [ 0.08, 0.036 ] ], { mat: 'plain', lod: 1 } ) );

		}
		// step on the front leg
		kit.box( [ 0.76, 0.31, 1.22 ], [ 0.86, 0.33, 1.42 ], { mat: 'dark', bevel: 0.005, cell: 0, lod: 1 } );
		kit.at( [ 0.94, 0.09, 1.2 ], () => kit.lathe( [ [ - 0.02, 0.02 ], [ 0.02, 0.02 ] ], { axis: 'y', mat: 'steel', seg: 8, lod: 0 } ) );

	} ) );

}

// ---------------------------------------------------------------- planks, guns, stores

/** M134: muzzle at the origin, six barrels in a cage, housing, motor, belt feeder; 0.8 m long. */
function m134( kit ) {

	kit.with( { mat: 'dark' }, () => {

		kit.with( { heat: { barrel: 0.9 } }, () => { for ( let i = 0; i < 6; i ++ ) { const a = i / 6 * TAU; kit.at( [ Math.cos( a ) * 0.033, Math.sin( a ) * 0.033, 0 ], () => kit.stamp( 'm134 barrel', () => { kit.lathe( [ [ 0.5, 0.011 ], [ 0.03, 0.009 ], [ 0.0, 0.009 ], [ 0.0, 0.004 ] ], { mat: 'steel', seg: 8, lod: 2 } ); kit.lathe( [ [ 0.004, 0.0045 ], [ 0.004, 0 ] ], { mat: 'inside', face: - 1, seg: 8, lod: 0 } ); } ) ); } } );
		for ( const [ z, r, w ] of [ [ 0.09, 0.05, 0.016 ], [ 0.3, 0.053, 0.02 ] ] ) kit.lathe( [ [ z - w, 0 ], [ z - w, r ], [ z + w, r ], [ z + w, 0 ] ], { lod: 1 } );
		kit.lathe( [ [ 0.47, 0.02 ], [ 0.48, 0.062 ], [ 0.56, 0.066 ], [ 0.58, 0.078 ], [ 0.74, 0.078 ], [ 0.77, 0.06 ], [ 0.8, 0.05 ], [ 0.8, 0 ] ], { lod: 3 } ); kit.boltRing( [ 0, 0, 0.8 ], AFT, 0.038, 6, 0.006 );
		kit.at( [ 0.0, 0.0, 0.0 ], () => { kit.lathe( [ [ 0.6, 0 ], [ 0.6, 0.034 ], [ 0.78, 0.034 ], [ 0.8, 0.026 ], [ 0.8, 0 ] ].map( ( [ z, r ] ) => [ z, r ] ), { lod: 0 } ); } ); kit.at( [ 0.085, 0.03, 0 ], () => kit.lathe( [ [ 0.86, 0 ], [ 0.86, 0.034 ], [ 0.62, 0.036 ], [ 0.6, 0.028 ], [ 0.6, 0 ] ], { lod: 1 } ) );
		kit.box( [ - 0.14, - 0.05, 0.57 ], [ - 0.05, 0.055, 0.73 ], { bevel: 0.012, cell: 0, lod: 1 } );
		// cradle under the plank
		for ( const z of [ 0.52, 0.72 ] ) kit.box( [ - 0.05, 0.04, z - 0.02 ], [ 0.05, 0.1, z + 0.02 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ - 0.055, 0.085, 0.45 ], [ 0.055, 0.105, 0.82 ], { bevel: 0.006, cell: 0, lod: 2 } );

	} );

}
/** GAU-19: three long barrels, muzzle at the origin; 1.37 m long. */
function gau19( kit ) {

	kit.with( { mat: 'dark' }, () => {

		kit.with( { heat: { barrel: 0.9 } }, () => { for ( let i = 0; i < 3; i ++ ) { const a = i / 3 * TAU + 0.5; kit.at( [ Math.cos( a ) * 0.036, Math.sin( a ) * 0.036, 0 ], () => { kit.lathe( [ [ 0.95, 0.021 ], [ 0.5, 0.019 ], [ 0.1, 0.016 ], [ 0.095, 0.022 ], [ 0.0, 0.022 ], [ 0.0, 0.007 ] ], { mat: 'steel', seg: 10, lod: 2 } ); kit.lathe( [ [ 0.005, 0.008 ], [ 0.005, 0 ] ], { mat: 'inside', face: - 1, seg: 8, lod: 0 } ); } ); } } );
		for ( const z of [ 0.16, 0.52 ] ) kit.lathe( [ [ z - 0.02, 0 ], [ z - 0.02, 0.062 ], [ z + 0.02, 0.062 ], [ z + 0.02, 0 ] ], { lod: 1 } );
		kit.lathe( [ [ 0.88, 0.03 ], [ 0.89, 0.072 ], [ 0.97, 0.08 ], [ 0.99, 0.092 ], [ 1.26, 0.092 ], [ 1.3, 0.07 ], [ 1.37, 0.06 ], [ 1.37, 0 ] ], { lod: 3 } ); kit.box( [ - 0.17, - 0.06, 1.0 ], [ - 0.06, 0.07, 1.22 ], { bevel: 0.012, cell: 0, lod: 1 } );
		for ( const z of [ 0.84, 1.1 ] ) kit.box( [ - 0.06, 0.03, z - 0.02 ], [ 0.06, 0.1, z + 0.02 ], { bevel: 0.006, cell: 0, lod: 1 } ); kit.box( [ - 0.06, 0.09, 0.72 ], [ 0.06, 0.11, 1.2 ], { bevel: 0.006, cell: 0, lod: 2 } );

	} );

}
/** Bent chute of the belt from the gun into the rear doorway. */
const chute = ( kit, pts, w = 0.075 ) => { const P = Array.from( { length: 15 }, ( _, i ) => { const t = i / 14, k = t * ( pts.length - 1 ), j = Math.min( pts.length - 2, Math.floor( k ) ), f = k - j, q = n => pts[ clamp( n, 0, pts.length - 1 ) ]; const [ a, b, c, d ] = [ q( j - 1 ), q( j ), q( j + 1 ), q( j + 2 ) ]; return a.map( ( _, x ) => 0.5 * ( 2 * b[ x ] + ( c[ x ] - a[ x ] ) * f + ( 2 * a[ x ] - 5 * b[ x ] + 4 * c[ x ] - d[ x ] ) * f * f + ( 3 * b[ x ] - a[ x ] - 3 * c[ x ] + d[ x ] ) * f ** 3 ) ); } ); P.slice( 1 ).forEach( ( b, i ) => { const a = P[ i ], d = unit( sub( b, a ) ); kit.stand( mix( a, b, 0.5 ), d, () => { kit.box( [ - w / 2, - 0.03, - 0.016 ], [ w / 2, 0.03, 0.016 ], { mat: 'steel', bevel: 0.002, cell: 0, lod: i % 2 ? 1 : 2 } ); kit.box( [ - w / 2 - 0.004, - 0.006, - 0.02 ], [ w / 2 + 0.004, 0.006, 0.02 ], { mat: 'dark', bevel: 0.002, cell: 0, lod: 0 } ); }, AFT ); } ); };
/** Pod with seven tubes, front at the origin, 1.68 m long. */
function pod( kit ) {

	const r = 0.125, L = 1.68; kit.lathe( [ [ L, 0 ], [ L, r * 0.8 ], [ L - 0.05, r * 0.97 ], [ L - 0.12, r ], [ 0.02, r ], [ 0, r * 0.95 ], [ 0, 0 ] ], { lod: 3, crease: 40, mat: 'missile' } ); for ( const z of [ 0.06, 0.62, 0.92, 1.5 ] ) kit.lathe( [ [ z + 0.018, r ], [ z + 0.013, r + 0.005 ], [ z - 0.013, r + 0.005 ], [ z - 0.018, r ] ], { mat: 'missile', lod: 1 } );
	for ( let i = 0; i < 7; i ++ ) { const a = i / 6 * TAU, q = i ? 0.08 : 0; kit.at( [ Math.cos( a ) * q, Math.sin( a ) * q, 0 ], () => kit.stamp( 'tube 7', () => { kit.lathe( [ [ 0.0, 0.0375 ], [ - 0.014, 0.036 ], [ - 0.014, 0.031 ], [ - 0.002, 0.031 ] ], { mat: 'alu', seg: 14, lod: 1, cell: 0 } ); kit.lathe( [ [ - 0.002, 0.032 ], [ - 0.002, 0 ] ], { mat: 'inside', face: - 1, seg: 14, lod: 2, cell: 0 } ); } ) ); }
	for ( const z of [ 0.7, 1.05 ] ) kit.box( [ - 0.03, r - 0.01, z - 0.04 ], [ 0.03, r + 0.05, z + 0.04 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } );

}
/** Hellfire, 1.63 m long, middle at the origin. */
function missile( kit ) {

	const r = 0.089; kit.lathe( [ [ 0.815, 0 ], [ 0.815, r * 0.8 ], [ 0.795, r ], [ - 0.56, r ], [ - 0.68, r * 0.93 ], [ - 0.74, r * 0.78 ] ], { mat: 'missile', lod: 3, cell: 0, crease: 40 } ); kit.lathe( [ [ - 0.74, r * 0.78 ], [ - 0.795, r * 0.5 ], [ - 0.815, 0 ] ], { mat: 'glass', lod: 2, cell: 0, crease: 60 } );
	kit.lathe( [ [ - 0.42, r + 0.0008 ], [ - 0.46, r + 0.0008 ] ], { mat: 'yellow', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.54, r ], [ 0.8, r ], [ 0.8, r + 0.075 ], [ 0.72, r + 0.075 ] ], - 0.004, 0.004, { mat: 'missile', bevel: 0.001, cell: 0, lod: 1 } ); kit.prism( 'x', [ [ - 0.32, r ], [ - 0.2, r ], [ - 0.2, r + 0.04 ], [ - 0.26, r + 0.04 ] ], - 0.003, 0.003, { mat: 'missile', bevel: 0.001, cell: 0, lod: 0 } ); } );

}

function planks( kit ) {

	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => { const k = s > 0 ? 'r' : 'l'; part( kit, 'plank_' + k, () => {

		// one flat bar with holes along it, its brace to the frame of the belly, end cap
		kit.box( [ 0.5, 0.875, 1.63 ], [ 1.5, 0.922, 1.92 ], { mat: 'plain', bevel: 0.012, lod: 3 } );
		for ( const x of [ 0.78, 1.09, 1.19, 1.44 ] ) for ( const q of [ 1.7, 1.85 ] ) kit.stand( [ x, 0.922, q ], UP, () => kit.lathe( [ [ 0.001, 0.02 ], [ 0.001, 0 ] ], { axis: 'y', mat: 'inside', seg: 10, lod: 0 } ) );
		kit.tube( [ [ 0.56, 1.06, 1.77 ], [ 0.86, 0.92, 1.77 ] ], 0.017, { mat: 'steel', seg: 8, lod: 1 } );
		part( kit, 'gun_' + k, () => {

			kit.fit( 'guns', 'm134', () => kit.at( [ 0.96, 0.78, 1.13 ], () => m134( kit ) ) );
			if ( s > 0 ) kit.fit( 'guns', 'gau19', () => kit.at( [ 0.96, 0.77, 0.9 ], () => gau19( kit ) ) );
			kit.fit( 'guns', 'm134', () => chute( kit, [ [ 0.86, 0.79, 1.77 ], [ 0.79, 0.8, 1.9 ], [ 0.75, 0.93, 2.03 ], [ 0.7, 1.16, 2.08 ], [ 0.58, 1.34, 2.08 ] ] ) );
			if ( s > 0 ) kit.fit( 'guns', 'gau19', () => chute( kit, [ [ 0.82, 0.78, 2.0 ], [ 0.77, 0.86, 2.08 ], [ 0.73, 1.05, 2.13 ], [ 0.66, 1.26, 2.12 ], [ 0.56, 1.34, 2.1 ] ], 0.12 ) );

		} );
		part( kit, 'outer_' + k, () => {

			const seven = () => kit.at( [ 1.36, 0.7, 1.0 ], () => pod( kit ) );
			// they leave left, right, the outer ones first; with one side loaded outer, then inner
			const two = nth => { kit.box( [ 1.31, 0.8, 1.32 ], [ 1.41, 0.875, 2.3 ], { mat: 'dark', bevel: 0.01, cell: 0, lod: 2 } ); for ( const x of [ 1.22, 1.5 ] ) { kit.box( [ x - 0.025, 0.765, 1.2 ], [ x + 0.025, 0.8, 2.45 ], { mat: 'dark', bevel: 0.006, cell: 0, lod: 1 } ); for ( const q of [ 1.45, 2.15 ] ) kit.box( [ Math.min( x, 1.36 ), 0.795, q - 0.03 ], [ Math.max( x, 1.36 ), 0.825, q + 0.03 ], { mat: 'dark', bevel: 0.004, cell: 0, lod: 1 } ); } [ 1.5, 1.22 ].forEach( ( x, i ) => kit.store( 'hellfire', nth[ i ], () => kit.at( [ x, 0.67, 1.865 ], () => kit.stamp( 'missile', () => missile( kit ) ) ) ) ); };
			kit.box( [ 1.29, 0.82, 1.66 ], [ 1.43, 0.876, 1.9 ], { mat: 'dark', bevel: 0.008, cell: 0, lod: 2 } );
			kit.fit( 'outer', s > 0 ? [ 'hydra', 'apkws', 'both' ] : [ 'hydra', 'apkws' ], seven ); kit.fit( 'outer', 'hellfire_k', () => two( s > 0 ? [ 1, 3 ] : [ 0, 2 ] ) ); if ( s < 0 ) kit.fit( 'outer', 'both', () => two( [ 0, 1 ] ) );

		} );

	} ); } );

}

/** Small things on the skin. */
function fittings( kit ) {

	// wire cutters over and under the nose, air data probe
	kit.prism( 'x', [ [ 0.62, topAt( 0.62, 0 ) - 0.01 ], [ 0.86, topAt( 0.86, 0 ) - 0.01 ], [ 0.76, topAt( 0.76, 0 ) + 0.13 ], [ 0.72, topAt( 0.72, 0 ) + 0.13 ] ], - 0.007, 0.007, { mat: 'dark', bevel: 0.004, lod: 1 } );
	kit.prism( 'x', [ [ 0.62, 0.79 ], [ 0.84, 0.76 ], [ 0.72, 0.52 ], [ 0.67, 0.52 ] ], - 0.011, 0.011, { mat: 'dark', bevel: 0.004, lod: 1 } );
	// shelf under the nose that carries the sight
	kit.prism( 'x', [ [ 0.02, 0.76 ], [ 0.04, 0.8 ], [ 0.3, 0.9 ], [ 0.72, 0.8 ], [ 0.72, 0.755 ], [ 0.4, 0.735 ] ], - 0.15, 0.15, { mat: 'plain', bevel: 0.012, cell: 0, lod: 2 } );
	// belly: blade aerials, lamp, cargo hook; whip aerial and round ones on the roof
	kit.prism( 'x', [ [ 1.95, 0.75 ], [ 2.18, 0.76 ], [ 2.15, 0.56 ], [ 2.06, 0.56 ] ], - 0.011, 0.011, { mat: 'dark', bevel: 0.004, lod: 1 } );
	kit.at( [ 0, 0.72, 1.55 ], () => kit.lathe( [ [ 0.02, 0.05 ], [ - 0.02, 0.045 ], [ - 0.035, 0.02 ], [ - 0.036, 0 ] ], { axis: 'y', mat: 'red', seg: 14, lod: 1 } ) );
	for ( const s of [ - 1, 1 ] ) kit.at( [ s * 0.36, topAt( 1.42, 0.36 ), 1.42 ], () => kit.lathe( [ [ - 0.01, 0.05 ], [ 0.012, 0.046 ], [ 0.022, 0.03 ], [ 0.024, 0 ] ], { axis: 'y', mat: 'dark', seg: 14, lod: 1 } ) );
	// lights at the sides, green right and red left; handles by the doorways
	for ( const s of [ 1, - 1 ] ) kit.mirrored( s, () => { kit.at( on( [ 2.62, 1.5 ], 0 ), () => kit.lathe( [ [ 0, 0.024 ], [ 0.02, 0.02 ], [ 0.032, 0 ] ], { axis: 'x', mat: s > 0 ? 'lamp' : 'red', seg: 12, lod: 1 } ) ); } );
}

// ---------------------------------------------------------------- rotors, sight

function rotors( def, kit ) {

	const A = def.air, hub = H( 0, Y0 + A.hub, S0 ), end = H( ...HUB );
	kit.bone( 'hub', { kind: 'spin', axis: UP, channel: 'rotorAngle', at: hub } );
	kit.on( 'hub', () => kit.at( hub, () => kit.with( { spins: true, ao: 0.85, mat: 'dark' }, () => {

		// two plates with the straps between them, domed cap, rods from the tilting plate
		kit.lathe( [ [ - 0.045, 0.05 ], [ - 0.045, 0.16 ], [ - 0.028, 0.17 ], [ - 0.022, 0.1 ], [ 0.022, 0.1 ], [ 0.028, 0.17 ], [ 0.045, 0.16 ], [ 0.055, 0.11 ], [ 0.1, 0.1 ], [ 0.145, 0.07 ], [ 0.165, 0.03 ], [ 0.168, 0 ] ], { axis: 'y', lod: 3 } ); kit.boltRing( [ 0, 0.046, 0 ], UP, 0.135, 12, 0.008 );
		for ( let i = 0; i < 6; i ++ ) kit.at( [ 0, 0, 0 ], { yaw: i / 6 * TAU }, () => { kit.rod( [ - 0.12, - 0.08, - 0.12 ], [ - 0.11, - 0.01, - 0.3 ], 0.009, { mat: 'steel', lod: 1 } ); } );

	} ) ) );
	const grip = r => {

		const ring = ( z, w, h ) => ringAt( z, 0, 0, w, h, 0.7 ); kit.tubular( [ ring( - r - 0.05, 0.062, 0.014 ), ring( - r + 0.03, 0.06, 0.024 ), ring( - 0.28, 0.034, 0.028 ), ring( - 0.13, 0.045, 0.026 ) ], { round: 0.02, step: 0.2, arcs: [ 2, 1, 0, 0 ], mat: 'hubgrey', lod: 3 } );
		kit.box( [ - 0.115, - 0.018, - 0.34 ], [ - 0.03, 0.014, - 0.27 ], { mat: 'hubgrey', bevel: 0.008, cell: 0, lod: 1 } ); kit.rod( [ 0.05, 0, - 0.2 ], [ 0.066, 0, - 0.42 ], 0.014, { mat: 'steel', lod: 1 } ); for ( const x of [ - 0.035, 0.035 ] ) kit.at( [ x, 0, - r + 0.01 ], () => kit.lathe( [ [ - 0.032, 0 ], [ - 0.032, 0.013 ], [ 0.03, 0.013 ], [ 0.03, 0 ] ], { axis: 'y', mat: 'steel', seg: 8, lod: 0 } ) );

	};
	kit.blades( 'blade', { at: hub, count: A.blades, radius: A.radius, chord: A.chord, root: 0.5, hinge: 0.14, cone: 0.05, droop: 0.2, thick: 0.12, mat: 'blade', grip } );
	// four blades in two pairs like open scissors, on the left of the fin
	kit.bone( 'tail_hub', { kind: 'spin', axis: LEFT, channel: 'tailAngle', at: end } );
	kit.on( 'tail_hub', () => kit.at( end, () => kit.with( { spins: true, ao: 0.9 }, () => kit.lathe( [ [ - 0.075, 0 ], [ - 0.075, 0.025 ], [ - 0.045, 0.045 ], [ 0.03, 0.05 ], [ 0.06, 0.04 ] ], { axis: 'x', mat: 'dark', lod: 2 } ) ) ) );
	kit.blades( 'tail_blade', { at: end, axis: LEFT, dir: UP, channel: 'tailAngle', count: 4, pair: 75 * Math.PI / 180, radius: A.tailRadius, chord: 0.122, root: 0.14, hinge: 0.03, cone: 0.015, droop: 0, thick: 0.13, mat: 'blade', gear: A.tailRatio, grip: r => kit.box( [ - 0.022, - 0.012, - r - 0.03 ], [ 0.022, 0.012, 0 ], { mat: 'steel', bevel: 0.005, cell: 0, lod: 3 } ) } );

}

/** Ball of the thermal sight: collar that turns under the shelf, fork, ball with one large window, a lens above another beside it. */
function sight( kit ) {

	kit.on( 'tads', () => kit.with( { mat: 'plain' }, () => { kit.lathe( [ [ 0.19, 0.075 ], [ 0.15, 0.085 ], [ 0.135, 0.12 ], [ 0.1, 0.125 ], [ 0.09, 0.1 ] ], { axis: 'y', lod: 2 } ); for ( const s of [ - 1, 1 ] ) kit.prism( 'x', [ [ - 0.05, 0.12 ], [ 0.05, 0.12 ], [ 0.045, - 0.03 ], [ 0, - 0.06 ], [ - 0.045, - 0.03 ] ], s * 0.132, s * 0.158, { bevel: 0.008, cell: 0, lod: 2 } ); } ) );
	kit.on( 'tads_gun', () => {

		const r = 0.142; kit.skin( ( u, v ) => { const a = u * Math.PI, b = v * TAU, z = - Math.sin( a ) * Math.sin( b ) * r; return [ Math.sin( a ) * Math.cos( b ) * r * 0.93, Math.cos( a ) * r, Math.max( z, - 0.112 ) ]; }, [ 16, 28 ], 0.6, { wrapV: true, mat: 'plain', lod: 3 } );
		const lens = ( x, y, q, mat ) => kit.at( [ x, y, - 0.112 ], () => { kit.lathe( [ [ 0, q + 0.009 ], [ - 0.012, q + 0.007 ], [ - 0.012, q ], [ - 0.004, q - 0.002 ] ], { mat: 'dark', seg: 20, lod: 1 } ); kit.lathe( [ [ - 0.005, q ], [ - 0.008, 0 ] ], { mat, face: - 1, seg: 20, lod: 2 } ); } );
		lens( 0.032, 0.012, 0.048, 'night' ); lens( - 0.052, 0.036, 0.022, 'day' ); lens( - 0.05, - 0.024, 0.024, 'glass' ); lens( 0.012, - 0.062, 0.014, 'glass' );

	} );

}

// ---------------------------------------------------------------- what shows when something is gone

function stumps( kit ) {

	const o = { long: 0.26, width: 0.09, deep: 0.5, ribs: [ 0.05, 0.3 ], stringers: 7, cables: 5, down: DOWN }, R = boomRing( CUT ), shaft = ( z, d ) => kit.rod( [ 0, 1.66, z - d * 0.2 ], [ 0.015, 1.65, z + d * 0.14 ], 0.022, { mat: 'alu', seg: 8, lod: 1 } );
	kit.stump( 'tail', () => { kit.torn( R, AFT, { ...o, seed: 3 } ); shaft( CUT, 1 ); } ); kit.piece( 'tail', () => kit.stump( 'tail', () => { kit.torn( R, FORE, { ...o, long: 0.2, seed: 8 } ); shaft( CUT, - 1 ); } ) );
	kit.piece( 'tail', () => kit.stump( 'tail_rotor', () => { kit.rod( [ - 0.18, HUB[ 1 ], HUB[ 2 ] ], [ - 0.24, HUB[ 1 ], HUB[ 2 ] ], 0.02, { mat: 'steel', lod: 1 } ); wires( kit, [ - 0.2, HUB[ 1 ], HUB[ 2 ] ], LEFT, { n: 2, long: 0.1, seed: 4 } ); } ) );
	kit.both( s => { const k = s > 0 ? 'r' : 'l';

		kit.stump( 'plank_' + k, () => { ragged( kit, [ 0.7, 0.9, 1.64 ], [ 0.7, 0.9, 1.91 ], OUT, DOWN, { deep: 0.09, seed: 5 + s, mat: 'plain' } ); wires( kit, [ 0.69, 0.88, 1.75 ], OUT, { n: 4, long: 0.2, seed: 7 + s } ); } );
		kit.piece( 'plank_' + k, () => { kit.stump( 'gun_' + k, () => { feet( kit, [ [ 0.96, 0.874, 1.66 ], [ 0.96, 0.874, 1.88 ] ], DOWN ); wires( kit, [ 0.9, 0.87, 1.8 ], DOWN, { n: 2, long: 0.14, seed: 11 + s } ); } ); kit.stump( 'outer_' + k, () => { feet( kit, [ [ 1.33, 0.874, 1.7 ], [ 1.39, 0.874, 1.86 ] ], DOWN ); wires( kit, [ 1.3, 0.87, 1.78 ], DOWN, { n: 2, long: 0.12, seed: 13 + s } ); } ); } );
		kit.stump( 'skid_' + k, () => { for ( const [ q, y ] of [ [ 1.4, 0.85 ], [ 2.42, 0.88 ] ] ) kit.tube( [ [ 0.38, y + 0.02, q ], [ 0.52, y - 0.17, q ], [ 0.6, y - 0.24, q + 0.03 ] ], t => 0.03 - 0.012 * t, { mat: 'alu', seg: 6, lod: 2 } ); } );
		kit.piece( 'tail', () => kit.stump( 'stab_' + k, () => { ragged( kit, [ 0.03, 2.45, 6.88 ], [ 0.03, 2.45, 7.2 ], OUT, UP, { deep: 0.06, seed: 21 + s, mat: 'plain' } ); } ) );
		// behind the engine door: dark bay, burner can, pipes
		kit.stump( 'cowl_' + k, () => {

			kit.skin( ( u, v ) => { const q = 2.61 + 1.1 * u; return mix( [ 0, 1.52, q ], skinAt( q, - LOW * v ), 0.7 ); }, [ 6, 4 ], 1.2, { mat: 'inside', lod: 2 } ); kit.with( { ao: 0.5 }, () => { kit.at( [ 0.06, 1.42, 0 ], () => kit.lathe( [ [ 3.3, 0.05 ], [ 3.2, 0.16 ], [ 2.95, 0.19 ], [ 2.8, 0.15 ], [ 2.62, 0.13 ] ], { mat: 'alu', lod: 2 } ) ); } );
			kit.tube( [ [ 0.3, 1.5, 2.66 ], [ 0.33, 1.3, 2.85 ], [ 0.26, 1.2, 3.1 ] ], 0.014, { mat: 'steel', round: 0.08, seg: 6, lod: 1 } ); wires( kit, [ 0.34, 1.3, 2.9 ], OUT, { n: 3, long: 0.14, seed: 31 + s } );

		} );

	} );
	// gearbox, oil cooler and rods under the fairing
	kit.stump( 'fairing', () => { kit.at( [ 0, 0, S0 ], () => kit.lathe( [ [ 1.95, 0.17 ], [ 2.1, 0.19 ], [ 2.2, 0.15 ], [ 2.32, 0.1 ] ], { axis: 'y', mat: 'alu', lod: 3 } ) ); kit.box( [ - 0.15, 2.0, 2.4 ], [ 0.15, 2.2, 2.75 ], { mat: 'steel', bevel: 0.02, cell: 0, lod: 2 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.rod( [ x, 2.0, 1.75 ], [ x, 2.3, 1.88 ], 0.012, { mat: 'steel', lod: 1 } ); kit.tube( [ [ 0.1, 2.05, 2.75 ], [ 0.14, 2.2, 2.4 ], [ 0.1, 2.15, 2.1 ] ], 0.014, { mat: 'black', round: 0.08, seg: 6, lod: 1 } ); wires( kit, [ 0, 2.1, 2.5 ], UP, { n: 4, long: 0.16, seed: 41 } ); } );
	kit.stump( 'ball', () => { kit.at( [ 0, 0, 0.24 ], () => kit.lathe( [ [ 0.77, 0.075 ], [ 0.745, 0.078 ], [ 0.745, 0.055 ], [ 0.76, 0 ] ], { axis: 'y', mat: 'steel', seg: 14, lod: 1 } ) ); wires( kit, [ 0, 0.745, 0.24 ], DOWN, { n: 5, long: 0.16, seed: 51 } ); } );

}
`;export{e as default};