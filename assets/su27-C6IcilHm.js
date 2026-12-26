var e=`// Su-27SM. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the nose cone; at( .. ) moves the kit there.
// Every part lies on the plates of src/sim/vehicles/defs/su27.js. Wing, tail, nacelles and undercarriage take their stations from the definition, so they follow it when it changes.
// What is on them follows photographs of Su-27SM and SM3 and docs/reference/aircraft.md 2.1 to 2.3.
// What can come off is in src/sim/vehicles/pieces/su27.js: part() puts brackets round it, stumps() draws what is left.
import { applyScheme } from './plates.js';
import { ringAt, rib, ribBetween, foilPoint, foilShape, mix } from './geometry.js';
import { TEX } from './kit.js';
import { rip, lugs, plates, laserBomb } from './breaks.js';

/** Station and height of the origin of the hull in the drawing. */
export const S0 = 13.05, Y0 = 2.35;
const H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], TAU = Math.PI * 2, clamp = t => t < 0 ? 0 : t > 1 ? 1 : t, smooth = t => ( t = clamp( t ), t * t * ( 3 - 2 * t ) ), LENS = { lens: true }, SIDE = { lens: true, up: [ 1, 0, 0 ] };

/** Plates the model leaves on purpose: the ends of the engine tunnels are open ( fan and nozzle lie behind ), the roots of wing and tail and the front of the tail boom are inside the body. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(nac_front|nac_rear|wing_root|stab_root|fin_root|ventral_root|boom_front)/;

// ---------------------------------------------------------------- lines of the body

/** Smooth line through rows [ s, value, slope ]; straight between rows without slopes. */
const curve = rows => s => { let i = 0; while ( i < rows.length - 2 && rows[ i + 1 ][ 0 ] < s ) i ++; const [ a, p, m ] = rows[ i ], [ b, q, n ] = rows[ i + 1 ], h = b - a, t = clamp( ( s - a ) / h ), u = 1 - t; return m === undefined || n === undefined ? p + ( q - p ) * t : p * ( 1 + 2 * t ) * u * u + m * h * t * u * u + q * t * t * ( 3 - 2 * t ) - n * h * t * t * u; };
// half width, top, bottom, cut of the upper and of the lower corners at the sections of the definition; crown of canopy and spine. The cockpit is built on the same lines
export const W = curve( [ [ 0, 0, 0.365 ], [ 1.2, 0.41, 0.18 ], [ 3.55, 0.655, 0.06 ], [ 4.5, 0.71, 0.048 ], [ 5.3, 0.745, 0.038 ], [ 6.4, 0.78, 0.02 ], [ 9.8, 0.82, 0.004 ], [ 13.2, 0.82, 0 ], [ 13.2001, 0.82, - 0.0766 ], [ 21.1, 0.215, - 0.0766 ] ] );
export const TOP = curve( [ [ 0, 1.99, 0.56 ], [ 1.2, 2.62, 0.28 ], [ 3.55, 3.15, 0.14 ], [ 4.5, 3.265, 0.12 ], [ 5.3, 3.36, 0.11 ], [ 6.4, 3.47, - 0.035 ], [ 9.8, 3.2, - 0.075 ], [ 13.2, 2.95, - 0.075 ], [ 21.1, 2.515, - 0.05 ] ] );
const LOW = curve( [ [ 0, 1.99, - 0.25 ], [ 1.2, 1.77, - 0.062 ], [ 3.55, 1.8, 0.06 ], [ 4.5, 1.89, 0.105 ], [ 5.3, 1.98, 0.108 ], [ 6.4, 2.09, 0.05 ], [ 9.8, 2.21, 0.01 ], [ 13.2, 2.22, - 0.01 ], [ 21.1, 2.085, - 0.0171 ] ] );
export const CUT = curve( [ [ 0, 0 ], [ 1.2, 0.164 ], [ 3.55, 0.145 ], [ 5.3, 0.164 ], [ 6.4, 0.172 ], [ 9.8, 0.18 ], [ 13.2, 0.18 ], [ 21.1, 0 ] ] ), KEEL = curve( [ [ 0, 0 ], [ 1.2, 0.164 ], [ 3.55, 0.33 ], [ 4.5, 0.33 ], [ 5.3, 0.31 ], [ 6.4, 0.234 ], [ 9.8, 0.05 ], [ 13.2, 0.05 ], [ 21.1, 0 ] ] );
export const CROWN = curve( [ [ 3.55, 3.15, 0.66 ], [ 4.5, 3.73, 0.56 ], [ 4.5001, 3.73, 0.36 ], [ 5.3, 3.89, 0.04 ], [ 6.4, 3.77, - 0.15 ], [ 9.8, 3.47, - 0.1 ], [ 13.2, 2.95, - 0.15 ] ] ), GLASS = [ 3.55, 6.4 ], TAIL = 17.9, BACK = [ GLASS[ 1 ], TAIL, 44, 24 ], UNDERSIDE = [ GLASS[ 0 ] + 0.001, TAIL, 46, 18 ];

/** Polyline with its inner corners rounded, d( i ) metres of each neighbour at most: dense points and the index at which corner \`mark\` ends. */
function soften( pts, d, mark ) {

	const out = [ pts[ 0 ] ]; let at = 0;
	for ( let i = 1; i + 1 < pts.length; i ++ ) {

		const p = pts[ i ], a = pts[ i - 1 ], b = pts[ i + 1 ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ) || 1e-6, lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ) || 1e-6, r = Math.min( d( i ), la * 0.46, lb * 0.46 );
		if ( r < 1e-4 ) out.push( p ); else { const e = [ p[ 0 ] + ( a[ 0 ] - p[ 0 ] ) * r / la, p[ 1 ] + ( a[ 1 ] - p[ 1 ] ) * r / la ], f = [ p[ 0 ] + ( b[ 0 ] - p[ 0 ] ) * r / lb, p[ 1 ] + ( b[ 1 ] - p[ 1 ] ) * r / lb ]; for ( let k = 0; k <= 5; k ++ ) { const t = k / 5, u = 1 - t; out.push( [ e[ 0 ] * u * u + 2 * p[ 0 ] * t * u + f[ 0 ] * t * t, e[ 1 ] * u * u + 2 * p[ 1 ] * t * u + f[ 1 ] * t * t ] ); } }
		if ( i === mark ) at = out.length - 1;

	}
	out.push( pts[ pts.length - 1 ] ); return { pts: out, at };

}

// wing and tail: where flaps and rudders are cut out, as shares of span and chord, and the shares of the chord at which kit.foil() sets its points
const FLAP = [ 0.035, 0.64 ], NOSE_FLAP = 0.125, HINGE = 0.785, RUDDER = [ 0.06, 0.73 ], CAP = 0.85, row = ( from, to, n ) => Array.from( { length: n + 1 }, ( _, i ) => { const u = i / n; return from > 0 ? from + ( to - from ) * u : u < 0.5 ? 0.4 * ( 2 * u ) ** 1.6 : 0.4 + ( to - 0.4 ) * ( 2 * u - 1 ); } );
const PANEL = row( NOSE_FLAP + 0.002, HINGE - 0.003, 7 ), TIP = row( NOSE_FLAP + 0.002, 1, 8 ), FIN = row( 0, 0.7, 8 ), WHOLE = row( 0, 1, 8 );
/** Skin of a foil as it is drawn, flat between those points: lines on the exact curve would sink into it. */
const drawn = ( a, b, face, o, points ) => ( u, c ) => { let i = 0; while ( i < points.length - 2 && points[ i + 1 ] < c ) i ++; const p = points[ i ], q = points[ i + 1 ]; return mix( foilPoint( a, b, u, p, face, o ), foilPoint( a, b, u, q, face, o ), ( c - p ) / ( q - p ) ); };

/** Everything about the shape that comes from the definition. */
class Shape {

	constructor( def ) {

		const verts = re => def.armor.filter( p => re.test( p.id ) ).flatMap( p => p.verts ).map( ( [ x, y, z ] ) => [ x, y + Y0, z + S0 ] );
		// ribs of a wing, tail plane or fin: groups of points with the same x ( or height ), leading edge first
		const ribs = ( re, axis, thick, least = 0.3 ) => { const all = verts( re ), keys = [ ...new Set( all.map( v => v[ axis ].toFixed( 3 ) ) ) ], out = []; for ( const k of keys ) { const g = all.filter( v => v[ axis ].toFixed( 3 ) === k ), lead = g.reduce( ( a, b ) => b[ 2 ] < a[ 2 ] ? b : a ), end = Math.max( ...g.map( v => v[ 2 ] ) ); if ( end - lead[ 2 ] > least ) out.push( rib( [ ...lead, end - lead[ 2 ] ], thick ) ); } return out.sort( ( a, b ) => Math.abs( a.at[ axis ] ) - Math.abs( b.at[ axis ] ) ); };
		this.wing = ribs( /^wing\\d_\\d[ab]?r|^wing\\d_\\dr/, 0, 0.044 ); this.stab = ribs( /^stab\\d_\\d[ab]?r/, 0, 0.045, 0.1 ); this.fin = ribs( /^fin\\d_\\d[ab]?r/, 1, 0.045, 0.1 ); this.ventral = ribs( /^ventral_(root|tip)r/, 1, 0.04 ).reverse();
		// rings of nacelle and tail boom: middle, half width, half height by station
		const rings = re => { const all = verts( re ); return [ ...new Set( all.map( v => v[ 2 ].toFixed( 2 ) ) ) ].map( Number ).sort( ( a, b ) => a - b ).map( s => { const g = all.filter( v => Math.abs( v[ 2 ] - s ) < 0.006 ), x = g.map( v => v[ 0 ] ), y = g.map( v => v[ 1 ] ), lo = [ Math.min( ...x ), Math.min( ...y ) ], hi = [ Math.max( ...x ), Math.max( ...y ) ]; return { s, x: ( lo[ 0 ] + hi[ 0 ] ) / 2, y: ( lo[ 1 ] + hi[ 1 ] ) / 2, w: ( hi[ 0 ] - lo[ 0 ] ) / 2, h: ( hi[ 1 ] - lo[ 1 ] ) / 2 }; } ); };
		this.nac = rings( /^nac\\d_\\d[ab]?r/ ); this.boom = rings( /^boom0_\\d[ab]?r/ ); this.rail = rings( /^rail0_\\d[ab]?r/ );
		// four corners of the slanted mouth: upper outer, lower outer, lower inner, upper inner
		this.mouth = verts( /^nac_frontr/ ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] || b[ 0 ] - a[ 0 ] ); this.mouth = [ 0, 2, 3, 1 ].map( i => this.mouth[ i ] );
		const N = this.nac, B = this.boom, line = ( list, key ) => curve( list.map( r => [ r.s, r[ key ] ] ) );
		this.nacAt = { x: line( N, 'x' ), y: line( N, 'y' ), w: line( N, 'w' ), h: line( N, 'h' ), k: curve( [ [ N[ 0 ].s, 0.4 ], [ N[ 1 ].s, 0.586 ] ] ) };
		this.boomAt = { x: line( B, 'x' ), y: line( B, 'y' ), w: line( B, 'w' ), h: line( B, 'h' ) };
		// leading edge of the root extension: one ogive through its ribs up to the kink where the straight edge of the wing begins
		const [ a, b, c ] = this.wing;
		this.ogive = curve( [ [ a.at[ 2 ], a.at[ 0 ], 0.15 ], [ b.at[ 2 ], b.at[ 0 ], 0.27 ], [ c.at[ 2 ], c.at[ 0 ], 0.4 ] ] );
		this.front = a.at[ 2 ]; this.kink = c.at[ 2 ]; this.root = c.at[ 0 ]; this.end = c.at[ 2 ] + c.chord; this.plane = curve( [ [ a.at[ 0 ], a.at[ 1 ] - 0.012 ], [ 0.9, mix( a.at, b.at, ( 0.9 - a.at[ 0 ] ) / ( b.at[ 0 ] - a.at[ 0 ] ) )[ 1 ] - 0.022 ], [ b.at[ 0 ], b.at[ 1 ] ], [ c.at[ 0 ], c.at[ 1 ] ] ] ); this.trail = curve( [ a, b, c ].map( r => [ r.at[ 0 ], r.at[ 2 ] + r.chord ] ) );
		this.table = Array.from( { length: 41 }, ( _, i ) => { const s = this.front + ( this.kink - this.front ) * i / 40; return [ this.ogive( s ), s ]; } ); this.lead = curve( this.table );
		// muzzle of the gun and what hangs under the right wing, where the definition has them
		const place = id => def.weapons.find( w => w.id === id ).muzzles.filter( m => m[ 0 ] > 0 ).map( ( [ x, y, z ] ) => [ x, y + Y0, z + S0 ] ); this.gun = place( 'gsh301' )[ 0 ]; this.stores = place;
		this.cache = new Map(); this.meshes = [];

	}

	/** Edge of root extension, wing root and tail deck at station s: where upper and lower skin meet. */
	edge( s ) {

		const ridge = W( s ) + 0.004 * smooth( ( s - 3.55 ) / 0.5 ) + 0.075 * smooth( ( s - 3.55 ) / 1.6 ); if ( s < this.kink ) { const o = s > this.front ? this.ogive( s ) : 0, d = ( o - ridge ) / 0.12; return d < - 1 ? ridge : d > 1 ? o : ridge + 0.12 * ( d + 1 ) ** 2 / 4; }
		return this.root + ( this.boomAt.x( s ) - this.boomAt.w( s ) + 0.03 - this.root ) * smooth( ( s - this.end + 0.02 ) / 0.2 );

	}
	/** Height of the middle of root extension and wing at x, s: along the nose it droops with the ridge. */
	sheet( x, s ) { return this.plane( x ) - 0.055 * Math.max( 0, this.front + 0.6 - s ); }
	rim( s ) { return this.sheet( this.edge( s ), s ); }
	/** Half thickness of the wing at x, s. The root extension is a thin wedge with a sharp edge, further out it turns into the section of the wing. */
	thick( x, s ) { const q = Math.max( this.wing[ 0 ].at[ 0 ], x ), a = this.lead( q ), c = this.trail( q ) - a, f = ( s - a ) / c; if ( f <= 0 || f >= 1 ) return 0.002; const wedge = 0.5 * Math.min( f / 0.4, ( 1 - f ) / 0.6 ) + 0.004; return ( wedge + ( foilShape( f, true ) - wedge ) * smooth( ( x - 0.75 ) / 1.3 ) ) * 0.044 * c; }
	/** Top of the tail deck between body and booms, falling away where the nacelles come out of it. */
	deck( s ) { return curve( [ [ this.end - 0.1, this.plane( this.root ) - 0.012 ], [ this.end + 0.75, 2.46 ], [ 17.4, 2.325 ], [ TAIL, 2.16 ] ] )( s ); }
	nacTop( x, s ) { const n = this.nacAt, w = n.w( s ), d = Math.abs( x - n.x( s ) ), h = n.h( s ) - 0.026 * ( 1 - smooth( ( s - 15.15 ) / 0.9 ) ) * smooth( d / 0.12 ); return d >= w ? - 9 : n.y( s ) + h * Math.sqrt( 1 - Math.min( 1, d / w ) ** 3 ) ** 0.8; }
	over( x, s ) { return Math.max( s < this.end ? this.sheet( x, s ) + this.thick( x, s ) : - 9, s > this.end - 0.1 ? this.deck( s ) : - 9, s > 14 ? this.nacTop( x, s ) : - 9 ); }
	under( x, s ) { const y = this.sheet( x, s ) - this.thick( x, s ); return s > this.end - 0.02 ? y + ( 2.28 - y ) * smooth( ( s - this.end + 0.02 ) / 0.15 ) : y; }

	/** Half outline of the body at station s, from the middle ( or the sill of the canopy ) to the edge above, from the edge to the middle below: { pts, at }, at = where the body ends and the wing begins. */
	outline( s, below, open ) {

		const key = \`\${ s.toFixed( 4 ) }\${ below ? 'b' : 'a' }\${ open ? 'o' : '' }\`; let o = this.cache.get( key ); if ( o ) return o;
		const w = W( s ), top = TOP( s ), t = CUT( s ), low = LOW( s ), b = KEEL( s ), nose = s <= GLASS[ 0 ], p = [];
		if ( nose ) {

			const mid = ( top - t + low + b ) / 2; if ( below ) p.push( [ w, mid ], [ w, low + b ], [ w - b, low ], [ 0, low ] ); else p.push( [ 0, top ], [ w - t, top ], [ w, top - t ], [ w, mid ] );
			o = soften( p, () => 9, below ? 1 : 2 ); if ( ! below ) o.at = Math.min( o.at, o.pts.length - 2 );

		} else {

			const e = this.edge( s ), sx = w - t, h = CROWN( s ) - top, soft = smooth( ( s - 3.6 ) / 2.5 ), join = smooth( ( s - 3.55 ) / 0.5 ), x0 = w + 0.004 * join, x1 = x0 + 0.01 * join, aft = smooth( ( s - 13.4 ) / 2 ), nodes = [ [ 0.2, 0.045 ], [ 0.35, 0.18 ], [ 0.48, 0.38 ], [ 0.62, 0.62 ], [ 0.75, 0.76 ], [ 0.88, 0.87 ], [ 1, 1 ] ].map( ( [ a, b ] ) => a + ( b - a ) * aft );   // aft they crowd into the grooves beside the nacelle
			if ( ! below ) {

				if ( ! open ) if ( s < 13.2 && h > 0.004 ) p.push( [ 0, top + h ], [ sx - 0.475 * h, top + h ], [ sx - 0.075 * h, top + h / 2 ] ); else p.push( [ 0, top ] );
				const first = p.length; p.push( [ sx, top ], [ x0, top - t ], [ x1, this.over( w, s ) ] ); const j = p.length - 1;
				for ( const k of nodes ) { const x = x1 + ( e - x1 ) * k; p.push( [ x, k === 1 && s < this.kink ? this.rim( s ) + 0.002 : this.over( x, s ) ] ); }
				o = soften( p, i => i === j ? 0.05 + 0.2 * smooth( ( s - 5 ) / 3.2 ) * ( 1 - 0.8 * aft ) : i === j - 1 ? 0.09 : i > j ? s > 14 ? 0.05 : 0 : i < first ? 0.4 : i === first ? 0.12 * smooth( ( s - GLASS[ 1 ] ) / 0.7 ) : 0.12, j );

			} else {

				for ( const k of nodes.slice().reverse() ) { const x = x0 + ( e - x0 ) * k; p.push( [ x, k === 1 && s < this.kink ? this.rim( s ) - 0.002 : this.under( x, s ) ] ); }
				// chin and belly: the rounded corner of the nose goes on below the root extension. Where the wing is thickest its underside is as low as the belly, there the two are flush
				const j = p.length, sole = this.under( w, s ) - 0.07 * ( 1 - soft ), chin = soften( [ [ x0, ( top - t + low + b ) / 2 ], [ x0, low + b ], [ w - b, low ], [ 0, low ] ], () => 9, 0 ).pts, flat = Math.min( low, sole - 0.004 );
				p.push( [ x0, sole ], ...chin.filter( q => q[ 1 ] < sole - 0.004 && q[ 1 ] > flat + 0.001 ), [ chin[ chin.length - 2 ][ 0 ], flat ], [ 0, flat ] );
				o = soften( p, i => i === j ? ( 0.04 + 0.16 * soft ) * join : 0, j );

			}

		}
		if ( nose ) { const k = 0.008 * ( 1 - smooth( ( s - 2.6 ) / 0.9 ) ); o.pts = o.pts.map( ( [ x, y ] ) => [ x * ( 1 - k ), y - ( y - ( top + low ) / 2 ) * k ] ); }
		o.len = [ 0 ]; for ( let i = 1; i < o.pts.length; i ++ ) o.len.push( o.len[ i - 1 ] + Math.hypot( o.pts[ i ][ 0 ] - o.pts[ i - 1 ][ 0 ], o.pts[ i ][ 1 ] - o.pts[ i - 1 ][ 1 ] ) );
		this.cache.set( key, o ); return o;

	}
	/** Skin of the body between two stations as f( u, v ), for kit.skin() and kit.seam(). share: part of v that lies on the body, the rest on the wing. */
	skin( s0, s1, { below = false, open = false, share = 0.6 } = {} ) {

		return ( u, v ) => {

			const s = s0 + ( s1 - s0 ) * u, { pts, len, at } = this.outline( s, below, open ), L = len[ len.length - 1 ], m = len[ at ]; let d;
			if ( below ) d = v < 1 - share ? m * v / ( 1 - share ) : m + ( L - m ) * ( v - 1 + share ) / share; else d = v < share ? m * v / share : m + ( L - m ) * ( v - share ) / ( 1 - share );
			let i = 1; while ( i < pts.length - 1 && len[ i ] < d ) i ++; const t = clamp( ( d - len[ i - 1 ] ) / ( len[ i ] - len[ i - 1 ] || 1 ) ), a = pts[ i - 1 ], b = pts[ i ]; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, s ];

		};

	}
	/** The two large skins behind the canopy as they are drawn: their corner points once, and on top of them f( u, v ) and the height at x, s. Lines, panels and stars on the exact curve would sink into the flat facets. */
	mesh( below ) {

		const o = this.meshes[ below ? 1 : 0 ]; if ( o ) return o; const [ s0, s1, nu, nv ] = below ? UNDERSIDE : BACK, f = this.skin( s0, s1, { below } ), g = Array.from( { length: nu + 1 }, ( _, i ) => Array.from( { length: nv + 1 }, ( _, j ) => f( i / nu, j / nv ) ) );
		const at = ( u, v ) => { const a = u * nu, b = v * nv, i = Math.max( 0, Math.min( nu - 1, Math.floor( a ) ) ), j = Math.max( 0, Math.min( nv - 1, Math.floor( b ) ) ); return mix( mix( g[ i ][ j ], g[ i + 1 ][ j ], a - i ), mix( g[ i ][ j + 1 ], g[ i + 1 ][ j + 1 ], a - i ), b - j ); };
		const row = ( r, x ) => { let j = 0; if ( below ) { while ( j < nv - 1 && r[ j + 1 ][ 0 ] > x ) j ++; } else while ( j < nv - 1 && r[ j + 1 ][ 0 ] < x ) j ++; const a = r[ j ], b = r[ j + 1 ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * clamp( ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ) ); };
		return this.meshes[ below ? 1 : 0 ] = { at, y: ( x, s ) => { const a = ( s - s0 ) / ( s1 - s0 ) * nu, i = Math.max( 0, Math.min( nu - 1, Math.floor( a ) ) ); return row( g[ i ], x ) + ( row( g[ i + 1 ], x ) - row( g[ i ], x ) ) * ( a - i ); }, u: s => ( s - s0 ) / ( s1 - s0 ), rows: g, track: ( a, b ) => { const p = [ Math.round( a[ 0 ] * nu ), Math.round( a[ 1 ] * nv ) ], q = [ Math.round( b[ 0 ] * nu ), Math.round( b[ 1 ] * nv ) ], n = Math.max( Math.abs( q[ 0 ] - p[ 0 ] ), Math.abs( q[ 1 ] - p[ 1 ] ) ); return Array.from( { length: n + 1 }, ( _, i ) => [ ( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * i / n ) / nu, ( p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * i / n ) / nv ] ); } };

	}
	/** Point of the upper ( or lower ) skin at x, s, \`lift\` metres above it. */
	on( x, s, lift = 0, below = false ) { return [ x, this.mesh( below ).y( Math.abs( x ), s ) + lift, s ]; }
	/** Point of the upper skin at station s, d metres from the middle line along the skin, lifted off it. */
	arc( s, d, lift = 0 ) { const { pts, len } = this.outline( s, false, false ), q = Math.abs( d ); let i = 1; while ( i < pts.length - 1 && len[ i ] < q ) i ++; const a = pts[ i - 1 ], b = pts[ i ], l = len[ i ] - len[ i - 1 ] || 1, t = ( q - len[ i - 1 ] ) / l; return [ Math.sign( d ) * ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t + lift * ( a[ 1 ] - b[ 1 ] ) / l ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + lift * ( b[ 0 ] - a[ 0 ] ) / l, s ]; }
	/** Half width of the body at height y, below the root extension. */
	flank( s, y ) { const { rows, u } = this.mesh( true ), n = rows.length - 1, a = u( s ) * n, i = Math.max( 0, Math.min( n - 1, Math.floor( a ) ) ), x = r => { let j = 0; while ( j < r.length - 2 && ( r[ j + 1 ][ 1 ] > y || r[ j + 1 ][ 0 ] > W( r[ j ][ 2 ] ) + 0.03 ) ) j ++; const p = r[ j ], q = r[ j + 1 ]; return p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * clamp( ( y - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] || 1 ) ); }; return x( rows[ i ] ) + ( x( rows[ i + 1 ] ) - x( rows[ i ] ) ) * ( a - i ); }
	/** Half width of the nose at height y, above the root extension. */
	cheek( s, y ) { const { pts } = this.outline( s, false, true ); let i = 0; while ( i < pts.length - 2 && pts[ i + 1 ][ 1 ] > y ) i ++; const a = pts[ i ], b = pts[ i + 1 ]; return a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * clamp( ( a[ 1 ] - y ) / ( a[ 1 ] - b[ 1 ] || 1 ) ); }
	/** Height of the outer wing at x, s: face 1 the upper side, - 1 the lower. */
	wingY( x, s, face ) { const [ , , a, b ] = this.wing, t = ( x - a.at[ 0 ] ) / ( b.at[ 0 ] - a.at[ 0 ] ), r = ribBetween( a, b, t ); return drawn( a, b, face, LENS, t < FLAP[ 1 ] ? PANEL : TIP )( t, ( s - r.at[ 2 ] ) / r.chord )[ 1 ]; }
	/** The same for the fin: its x at height y. */
	finX( y, s, face ) { const [ a, b ] = this.fin, t = ( y - a.at[ 1 ] ) / ( b.at[ 1 ] - a.at[ 1 ] ), r = ribBetween( a, b, t ); return drawn( a, b, face, SIDE, FIN )( t, ( s - r.at[ 2 ] ) / r.chord )[ 0 ]; }
	/** Section of the right nacelle at station s, \`grow\` times as large. */
	nacelle( s, grow = 1 ) { const n = this.nacAt; return ringAt( s, n.x( s ), n.y( s ), n.w( s ) * grow, n.h( s ) * grow, n.k( s ) ); }

}

// ---------------------------------------------------------------- what comes off

/** The wing breaks at the inner end of the flaperon and at its outer one. */
const SPAN = [ 2.2, 7.2 ], BREAK = SPAN[ 0 ] + 5 * FLAP[ 0 ], SPLIT = SPAN[ 0 ] + 5 * FLAP[ 1 ], limit = ( x, a, b ) => Math.min( b, Math.max( a, x ) ), front = x => 10.58 + ( x - 2.2 ) * 0.904;
/** Front edge crumpled in waves: 1 at the edge, 0 half a metre behind it. */
const dent = p => 0.7 * clamp( 1 - ( p[ 2 ] - front( Math.abs( p[ 0 ] ) ) ) / 0.6 ) * ( 0.6 + 0.4 * Math.sin( p[ 0 ] * 7 ) ), hang = p => ( 2.4 - p[ 1 ] ) / 0.9;
/** How far sheet metal follows a blow, 0 where it is held. The inner wing carries other pieces: it stays where those sit. */
const GIVE = {
	nose: p => ( 2.4 - p[ 2 ] ) / 1.6, intake: p => 0.8 * ( 11.6 - p[ 2 ] ) / 2, wing: p => dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - BREAK ) * 3 ) * clamp( ( SPLIT - Math.abs( p[ 0 ] ) ) * 3 ), outer: p => Math.max( ( Math.abs( p[ 0 ] ) - 5.8 ) / 1.6, dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - SPLIT ) * 3 ) ),
	flap: p => { const x = Math.abs( p[ 0 ] ); return ( ( p[ 2 ] - front( x ) ) / ( 5.37 - ( x - 2.2 ) * 0.624 ) - 0.81 ) / 0.19; }, stab: p => ( Math.abs( p[ 0 ] ) - 2.7 ) / 2, fin: p => ( p[ 1 ] - 3.1 ) / 2.4, pylon: hang, rail: hang, pod: p => 0.5 * ( 1.2 - p[ 1 ] ) / 0.6
};
/** One piece of the list in src/sim/vehicles/pieces/su27.js, with what it gives. */
const part = ( kit, id, fn ) => kit.piece( id, () => kit.with( { flex: GIVE[ id.replace( /_[lr]$/, '' ) ] || 0 }, fn ) ), LR = s => s > 0 ? 'r' : 'l';

// ---------------------------------------------------------------- the aircraft

/** Middle of the ball of the infrared sight, where the definition puts the eye of that sight. */
const BALL = [ 0.27, 3.16, 3.33 ];
const BRAKE = [ 8.85, 11.25 ], RADOME = 2.8, NOZZLE = 1;

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'belly', { from: 'paint', color: [ 136, 158, 170 ], camo: null, dirt: 0.5, grain: 1 } ); kit.surface( 'radome', { from: 'belly', color: [ 200, 201, 194 ], rough: 0.5, chip: 0.1, tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );
	// petals of the nozzles: dull, evenly tarnished metal
	kit.surface( 'flap0', { color: [ 88, 86, 86 ], rough: 0.48, metal: 0.65 } ); kit.surface( 'flap1', { color: [ 80, 71, 62 ], rough: 0.5, metal: 0.65 } ); kit.surface( 'flap2', { color: [ 60, 56, 56 ], rough: 0.55, metal: 0.65 } );
	kit.surface( 'burnt', { from: 'flap0', color: [ 66, 62, 60 ], rough: 0.5, metal: 0.6, tex: TEX.SKIN, tile: 1.92, bump: 0.8, grain: 1.5 } ); kit.surface( 'titan', { from: 'flap0', color: [ 104, 97, 90 ], rough: 0.46, metal: 0.65, tex: TEX.SKIN, tile: 1.92, bump: 0.8, grain: 1.5 } ); kit.surface( 'cockpit', { from: 'black', color: [ 74, 92, 96 ], dirt: 0.05 } ); kit.surface( 'hub', { from: 'gear', color: [ 52, 92, 62 ] } );
	kit.surface( 'bort', { from: 'radome', color: [ 158, 26, 24 ], rough: 0.6, chip: 0.2 } ); kit.surface( 'edging', { from: 'bort', color: [ 214, 212, 204 ] } ); kit.surface( 'farbort', { from: 'bort', color: [ 142, 112, 118 ] } );
	kit.surface( 'missile', { from: 'radome', color: [ 172, 175, 174 ], rough: 0.55 } ); kit.surface( 'bomb', { from: 'black', color: [ 92, 98, 92 ], rough: 0.7, dirt: 0.3 } ); kit.surface( 'lip', { from: 'radome', color: [ 74, 78, 78 ] } );
	kit.surface( 'farpane', { color: [ 34, 38, 42 ] } ); kit.surface( 'seam', { color: [ 70, 80, 86 ] } );
	const shape = new Shape( def ), n = shape.nacAt, lip = shape.nac[ shape.nac.length - 1 ].s, hinge = lip - NOZZLE, at = fn => kit.on( 'hull', () => kit.at( [ 0, - Y0, - S0 ], fn ) );
	at( () => { body( kit, shape ); cockpit( kit ); nacelles( kit, shape, hinge ); wings( kit, shape ); tail( kit, shape ); stores( kit, shape ); markings( kit, shape ); } );
	surfaces( kit, shape ); undercarriage( kit, def, shape ); at( () => stumps( kit, shape, hinge ) );
	for ( const s of [ 1, - 1 ] ) {

		const p = [ s * n.x( hinge ), n.y( hinge ), hinge ]; kit.with( { cap: 2 }, () => kit.nozzle( \`petal_\${ s > 0 ? 'r' : 'l' }\`, { at: H( ...p ), r0: 0.55, r1: 0.5, length: NOZZLE, leaves: 16 } ) ); kit.piece( 'nozzle_' + LR( s ), { bones: [ s > 0 ? /^petal_r/ : /^petal_l/ ] } ); const far = fn => kit.on( \`petal_\${ LR( s ) }_0\`, () => kit.at( [ p[ 0 ], p[ 1 ] - Y0, p[ 2 ] - S0 ], fn ) );
		at( () => {

			// far away the leaves are one cone
			kit.at( p, () => { kit.lathe( [ [ - 0.24, 0.607 ], [ 0.02, 0.582 ] ], { mat: 'flap2', from: 3, lod: 3, seg: 24 } ); far( () => { kit.lathe( [ [ 0.02, 0.582 ], [ NOZZLE, 0.51 ] ], { mat: 'flap2', from: 3, lod: 3, seg: 24 } ); kit.lathe( [ [ NOZZLE - 0.25, 0.5 ], [ NOZZLE - 0.25, 0 ] ], { mat: 'burner', face: 1, from: 3, lod: 3, seg: 24 } ); } ); } );
			// skin of the tunnel round the engine is warm, wing, boom and tail in the cold air beside it are not
			const skin = ( [ x, y, z ] ) => 1 - smooth( ( Math.hypot( x - p[ 0 ], y - n.y( Math.min( z, lip ) ) ) - 0.66 ) / 0.1 ); kit.hot( 'exhaust', [ p[ 0 ], p[ 1 ], lip - 0.1 ], 0.55, 0.6, 1, skin ); kit.hot( 'engine', [ p[ 0 ], p[ 1 ] - 0.05, lip - 2.7 ], 0.9, 3.4, 0.4, skin );

		} );

	}
	const flat = ( s, hw, hl, y0, y1, x = 0, piece = null ) => kit.shade( [ x, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 5.6, 0.65, 4.9, 1.85, 3.3 ); flat( 14.4, 1.75, 5.5, 1.25, 2.65 ); flat( 14, 2.35, 1.6, 2.46, 2.62 ); for ( const k of [ - 1, 1 ] ) flat( 14, 1.35, 1.6, 2.46, 2.62, k * 3.7, 'wing_' + LR( k ) ); flat( 18.7, 3.8, 0.9, 2.08, 2.22 );

}

/** Outline of an access panel like kit.panel(), with a corner at least every 0.2 m, so that it can follow a curved skin. */
function hatch( kit, w, l, r = 0.03 ) { const a = w / 2, b = l / 2, c = [ [ - a + r, - b ], [ a - r, - b ], [ a, - b + r ], [ a, b - r ], [ a - r, b ], [ - a + r, b ], [ - a, b - r ], [ - a, - b + r ], [ - a + r, - b ] ]; kit.stroke( c.flatMap( ( p, i ) => { if ( ! i ) return [ p ]; const q = c[ i - 1 ], n = Math.ceil( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) / 0.2 ); return Array.from( { length: n }, ( _, k ) => [ 0, 1 ].map( d => q[ d ] + ( p[ d ] - q[ d ] ) * ( k + 1 ) / n ) ); } ), 0.007, { mat: 'seam', lift: 0.007, lod: 0 } ); }
/** Paint and lines that follow a curved skin: gap( x, y, s ) = metres from a point on the drawing plane out to the skin. */
function drape( kit, gap, fn ) { const sink = kit.sink; kit.sink = { t: sink.t, v: ( p, n, wear, grime ) => { const q = kit.where( [ p[ 0 ], 0, p[ 2 ] ] ); return sink.v( [ p[ 0 ], p[ 1 ] + gap( Math.abs( q[ 0 ] ), q[ 1 ] + Y0, q[ 2 ] + S0 ), p[ 2 ] ], n, wear, grime ); } }; fn(); kit.sink = sink; }
/** Dark seal in the gap in front of a flap, between two ribs at the shares c0 .. c1 of the chord: without it the ground shows through the wing. */
const seal = ( kit, a, b, c0, c1, o = LENS ) => { const m = ( u, c ) => mix( foilPoint( a, b, u, c, 1, o ), foilPoint( a, b, u, c, - 1, o ), 0.5 ), v = [ m( 0, c0 ), m( 1, c0 ), m( 1, c1 ), m( 0, c1 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); };
/** Joint on a wing or fin, path in shares of span and chord; back: on the side where that order would turn the line inwards. */
const trace = ( kit, g, path, back, o ) => back ? kit.seam( ( c, u ) => g( u, c ), path.map( ( [ u, c ] ) => [ c, u ] ), o ) : kit.seam( g, path, o );
/** Face across a wing or fin at rib a, seen from b, between the chord shares c0 and c1. */
const face = ( kit, a, b, c0, c1, mat, o = LENS, lod = 1 ) => { const x = [ 0, 0.15, 0.4, 0.7, 1 ].map( t => c0 + ( c1 - c0 ) * t ), v = [ ...x.map( c => foilPoint( a, b, 0, c, 1, o ) ), ...x.slice().reverse().map( c => foilPoint( a, b, 0, c, - 1, o ) ) ]; let area = [ 0, 0, 0 ]; for ( let i = 1; i + 1 < v.length; i ++ ) { const p = v[ i ].map( ( q, k ) => q - v[ 0 ][ k ] ), r = v[ i + 1 ].map( ( q, k ) => q - v[ 0 ][ k ] ); area = [ area[ 0 ] + p[ 1 ] * r[ 2 ] - p[ 2 ] * r[ 1 ], area[ 1 ] + p[ 2 ] * r[ 0 ] - p[ 0 ] * r[ 2 ], area[ 2 ] + p[ 0 ] * r[ 1 ] - p[ 1 ] * r[ 0 ] ]; } const out = area.reduce( ( q, k, i ) => q + k * ( b.at[ i ] - a.at[ i ] ), 0 ) > 0; kit.polys( [ { v: out ? v : v.reverse() } ], { mat, bevel: 0, cell: 0, lod } ); };

function body( kit, shape ) {

	const upper = ( a, b, n, o = {} ) => kit.skin( shape.skin( a, b, o ), n, 3, { mat: 'paint', lod: 3, ...o } ), lower = ( a, b, n, o = {} ) => kit.skin( shape.skin( a, b, { below: true, ...o } ), n, 3, { mat: 'belly', lod: 3, ...o } ), nose = { mat: 'radome', share: 0.75 };
	kit.both( () => {

		part( kit, 'nose', () => { upper( 0.02, RADOME, [ 12, 12 ], nose ); lower( 0.02, RADOME, [ 12, 12 ], nose ); } );
		upper( RADOME, GLASS[ 0 ], [ 3, 14 ], { share: 0.75 } ); lower( RADOME, GLASS[ 0 ], [ 3, 14 ], { share: 0.75 } );
		upper( GLASS[ 0 ] + 0.001, GLASS[ 1 ], [ 14, 12 ], { open: true } ); for ( const below of [ false, true ] ) { const [ , , nu, nv ] = below ? UNDERSIDE : BACK; kit.skin( shape.mesh( below ).at, [ nu, nv ], 3, { mat: below ? 'belly' : 'paint', lod: 3 } ); }
		// a strip behind the joint in front of the windscreen: the facets on its two sides differ by some millimetres
		for ( const below of [ false, true ] ) { const f = shape.skin( RADOME, GLASS[ 0 ], { below, share: 0.75 } ); kit.skin( ( u, v ) => { const [ x, y ] = f( 1, v ); return [ x * 0.985, 2.48 + ( y - 2.48 ) * 0.985, GLASS[ 0 ] - 0.06 + 0.12 * u ]; }, [ 1, 14 ], 3, { mat: 'seam', lod: 1 } ); }
		// the two meet at the end of the canopy with different corners: a hem under each edge closes the slits between them
		const deck = shape.skin( GLASS[ 0 ] + 0.001, GLASS[ 1 ], { open: true } ); for ( const row of [ shape.mesh( false ).rows[ 0 ].slice( 8 ), Array.from( { length: 13 }, ( _, i ) => deck( 1, i / 12 ) ).reverse() ] ) kit.with( { ao: 1 }, () => kit.polys( row.slice( 1 ).map( ( b, i ) => { const a = row[ i ], low = ( [ x, y, s ] ) => [ x - 0.02, y - 0.03, s ]; return { v: [ a, b, low( b ), low( a ) ] }; } ), { mat: 'paint', bevel: 0, cell: 0, lod: 1 } ) );
		// edge of the root extension, where upper and lower skin meet
		kit.tube( Array.from( { length: 36 }, ( _, i ) => { const s = GLASS[ 0 ] + 0.02 + ( shape.kink - GLASS[ 0 ] - 0.02 ) * i / 35; return [ shape.edge( s ) - 0.004, shape.rim( s ), s ]; } ), 0.008, { mat: 'paint', seg: 5, lod: 1 } );
		// wall under the end of the deck: down to the nacelle, beside it down to the underside
		const last = shape.mesh( false ).rows[ BACK[ 2 ] ], foot = ( [ x, y ] ) => [ x, Math.abs( x - shape.nacAt.x( TAIL ) ) < 0.56 ? y - 0.1 : Math.min( y - 0.02, 2.2 ), TAIL ]; kit.polys( last.slice( 1 ).map( ( b, i ) => { const a = last[ i ]; return { v: [ a, b, foot( b ), foot( a ) ] }; } ).filter( ( { v } ) => Math.abs( v[ 0 ][ 0 ] - v[ 1 ][ 0 ] ) > 0.002 ), { mat: 'paint', bevel: 0, cell: 0, lod: 1 } );
		// walls of the body and root of the wing where they run inside the fairing, like the plates of the definition. They stay clear of its rounded corners and of the belly
		kit.foil( [ [ 0, 0 ], [ 0.25, 0.8 ] ].map( ( [ t, d ] ) => { const r = ribBetween( shape.wing[ 0 ], shape.wing[ 1 ], t ); return { at: [ r.at[ 0 ], r.at[ 1 ] + 0.012, r.at[ 2 ] + d ], chord: r.chord - d, thick: r.thick * 0.85 * r.chord / ( r.chord - d ) }; } ), { ...LENS, mat: 'inside', to: 0.86, tip: false, cells: [ 6, 1 ], lod: 0 } );
		kit.skin( ( u, v ) => { const s = GLASS[ 1 ] + 0.02 + ( TAIL - GLASS[ 1 ] - 0.02 ) * u, w = W( s ), y = shape.sheet( w, s ), t = shape.thick( w, s ); return [ w - 0.012, y + Math.max( 0.01, Math.min( 0.2, t ) - 0.01 ) * ( 1 - v ) - Math.max( 0.01, Math.min( 0.13, t ) - 0.065 ) * v, s ]; }, [ 14, 1 ], 3, { mat: 'inside', lod: 0 } );

	} );
	// bulkhead and antenna behind the radome, seen when a crash has torn it off
	const up = shape.outline( RADOME, false, false ).pts, low = shape.outline( RADOME, true, false ).pts, half = [ ...up.filter( ( _, i ) => i % 3 === 0 ), ...low.filter( ( _, i ) => i && i % 3 === 0 ), low[ low.length - 1 ] ];
	kit.with( { ao: 0.7 }, () => {

		kit.polys( [ { v: [ ...half, ...half.slice( 1, - 1 ).reverse().map( ( [ x, y ] ) => [ - x, y ] ) ].map( ( [ x, y ] ) => [ x * 0.985, 2.37 + ( y - 2.37 ) * 0.985, RADOME ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } );
		kit.at( [ 0, 2.35, 0 ], () => { kit.lathe( [ [ RADOME - 0.02, 0.09 ], [ RADOME - 0.3, 0.08 ], [ RADOME - 0.33, 0.4 ] ], { mat: 'dark', lod: 1, cell: 0 } ); kit.lathe( [ [ RADOME - 0.33, 0.4 ], [ RADOME - 0.36, 0.4 ], [ RADOME - 0.36, 0 ] ], { mat: 'gear', lod: 1, cell: 0 } ); } );

	} );
	part( kit, 'nose', () => kit.at( [ 0, 1.995, 0 ], () => kit.lathe( [ [ - 0.78, 0 ], [ - 0.76, 0.009 ], [ - 0.42, 0.012 ], [ - 0.4, 0.019 ], [ 0.02, 0.024 ], [ 0.12, 0.046 ] ], { mat: 'radome', lod: 2, seg: 12 } ) ) );
	// infrared sight in front of the windscreen, right of the middle: a ball in a fairing that runs back against the glass, a small shield beside it
	kit.at( BALL, () => {

		const back = ( u, a, r ) => { const z = 0.01 + 0.72 * u, k = r * ( 1 - 0.25 * u * u ); return [ Math.cos( a ) * k * ( 1 - 0.35 * u ), Math.sin( a ) * k * ( 1 - 0.25 * u ) + 0.02 * u, z ]; };
		kit.skin( ( u, v ) => { const a = u * Math.PI, b = v * TAU; return [ Math.sin( a ) * Math.cos( b ) * 0.138, Math.cos( a ) * 0.138, - Math.sin( a ) * Math.sin( b ) * 0.138 ]; }, [ 10, 16 ], 0.5, { wrapV: true, mat: 'glass', lod: 1 } );
		kit.skin( ( u, v ) => back( u, Math.PI * ( 1.35 - 1.7 * v ), 0.165 ), [ 7, 14 ], 0.8, { mat: 'paint', lod: 2 } ); kit.lathe( [ [ - 0.012, 0.15 ], [ 0.01, 0.165 ] ], { mat: 'paint', lod: 1, seg: 18 } ); kit.lathe( [ [ - 0.012, 0.15 ], [ 0.01, 0.136 ] ], { mat: 'dark', face: - 1, lod: 1, seg: 18 } );
		kit.box( [ - 0.27, - 0.16, 0.03 ], [ - 0.17, 0.06, 0.24 ], { mat: 'paint', bevel: 0.02, lod: 1 } );

	} );
	// sting: the round housing of the brake chute, between two flat beams that carry the dispensers and end in small aerials
	const oct = ( s, w, top, bottom, c ) => ( { z: s, pts: [ [ w - c, top ], [ w, top - c ], [ w, bottom + c ], [ w - c, bottom ], [ - w + c, bottom ], [ - w, bottom + c ], [ - w, top - c ], [ - w + c, top ] ] } );
	kit.tubular( [ oct( TAIL - 0.02, W( TAIL ), TOP( TAIL ), LOW( TAIL ), CUT( TAIL ) ), oct( 19.5, W( 19.5 ) + 0.015, TOP( 19.5 ) + 0.015, LOW( 19.5 ) - 0.015, 0.065 ), oct( 21.1, 0.236, 2.535, 2.065, 0.1 ), oct( 21.55, 0.125, 2.405, 2.165, 0.05 ), oct( 21.86, 0.02, 2.3, 2.26, 0.008 ) ], { round: 0.14, step: 0.4 } );
	kit.at( [ 0, 2.28, 21.84 ], () => kit.lathe( [ [ 0, 0.026 ], [ 0.045, 0.02 ], [ 0.06, 0 ] ], { mat: 'lamp', lod: 1, seg: 12 } ) );
	kit.both( () => { const beam = ( s, w, h ) => ( { z: s, pts: [ [ w, 2.33 + h ], [ w, 2.33 - h ], [ 0.12, 2.33 - h ], [ 0.12, 2.33 + h ] ] } ); kit.tubular( [ beam( TAIL - 0.3, 0.58, 0.1 ), beam( 19.2, 0.52, 0.1 ), beam( 20.9, 0.36, 0.09 ) ], { round: 0.03, step: 0.8, matOf: ( b, f ) => f === 3 ? 'paint' : 'belly', lod: 2 } ); kit.box( [ 0.2, 2.25, 20.88 ], [ 0.35, 2.41, 21.04 ], { mat: 'radome', bevel: 0.02, lod: 2 } ); } );
	kit.both( () => {

		// flare and chaff dispensers in the beams
		for ( const s of [ 18.7, 19.3 ] ) kit.stand( [ 0.385, 2.43, s ], [ 0, 1, 0 ], () => { kit.panel( 0.2, 0.5 ); for ( let i = 0; i < 3; i ++ ) for ( let k = 0; k < 8; k ++ ) kit.mark( [ 0, 1, 2, 3, 4 ].map( q => [ - 0.052 + i * 0.052 + Math.cos( q / 5 * TAU ) * 0.021, - 0.2 + k * 0.057 + Math.sin( q / 5 * TAU ) * 0.021 ] ), { mat: 'dark', lift: 0.002, lod: 0 } ); } );
		// probes behind the radome
		const x = W( 3.12 ) - 0.01; kit.tube( [ [ x - 0.03, 2.02, 3.16 ], [ x + 0.05, 1.98, 3.13 ], [ x + 0.055, 1.98, 2.96 ] ], 0.0085, { mat: 'steel', round: 0.03, seg: 6, lod: 1 } ); kit.prism( 'z', [ [ x - 0.01, 2.51 ], [ x + 0.1, 2.503 ], [ x + 0.1, 2.497 ], [ x - 0.01, 2.49 ] ], 3.3, 3.4, { mat: 'steel', bevel: 0, lod: 0 } );
		// joints of the skin; lines across, then along
		const f = shape.mesh( false ), g = shape.mesh( true ), U = f.u, L = g.u, line = ( m, path ) => kit.seam( m.at, m.track( ...path ), { step: 9, lift: 0.0025 } ); // from corner to corner of the mesh
		for ( const [ s, a, b ] of [ [ 7.0, 0, 1 ], [ 9.95, 0.3, 1 ], [ 11.4, 0, 1 ], [ 12.1, 0, 0.99 ], [ 13.3, 0, 0.99 ], [ 14.4, 0, 0.9 ], [ 15.6, 0, 0.9 ], [ 16.6, 0, 0.9 ], [ 17.4, 0, 0.8 ], [ 7.8, 0.5, 1 ], [ 8.8, 0.45, 1 ] ] ) line( f, [ [ U( s ), a ], [ U( s ), b ] ] );
		for ( const [ v, a, b ] of [ [ 0.5, 7.0, 14.4 ], [ 0.8, 9.0, 14.0 ], [ 0.35, 12.1, 17.3 ], [ 0.72, 13.3, 17.3 ] ] ) line( f, [ [ U( a ), v ], [ U( b ), v ] ] );
		for ( const s of [ 3.6, 4.5, 6.9, 7.9, 9.4, 11.0, 13.0, 15.0 ] ) line( g, [ [ L( s ), s < 6 ? 0.42 : 0.3 ], [ L( s ), 1 ] ] );
		for ( const h of [ shape.skin( 0.02, RADOME, { share: 0.75 } ), shape.skin( 0.02, RADOME, { share: 0.75, below: true } ) ] ) part( kit, 'nose', () => kit.seam( h, [ [ 0.996, 0 ], [ 0.996, 1 ] ], { width: 0.012, lift: 0.002, step: 0.06, lod: 1 } ) );
		// electronics doors under the cockpit, access panels, rows of fasteners
		const side = ( s, y, fn ) => kit.stand( [ 0.7, y, s ], [ 1, 0, 0 ], () => drape( kit, ( x, h, z ) => shape.flank( z, h ) - x, fn ), UP );
		for ( const [ s, y, w, l ] of [ [ 3.8, 2.05, 0.3, 0.2 ], [ 4.55, 2.14, 0.34, 0.16 ], [ 5.4, 2.18, 0.4, 0.12 ] ] ) side( s, y, () => hatch( kit, w, l ) );
		for ( const [ s, d, w, l ] of [ [ 10.4, 0.3, 0.34, 0.5 ], [ 11.5, 0.32, 0.36, 0.7 ], [ 12.7, 0.3, 0.32, 0.6 ], [ 13.9, 0.95, 0.5, 0.7 ], [ 15.0, 1.3, 0.62, 0.8 ], [ 16.1, 1.3, 0.62, 0.7 ], [ 15.1, 0.35, 0.4, 0.6 ], [ 11.5, 1.5, 0.5, 0.5 ] ] ) kit.at( [ d, 2.6, s ], () => drape( kit, ( x, y, z ) => shape.on( x, z )[ 1 ] - y, () => hatch( kit, w, l ) ) );
		for ( const [ s, a, b, n ] of [ [ 10.05, 0.05, 1.7, 26 ], [ 12.2, 0.05, 1.9, 28 ], [ 14.5, 0.05, 1.7, 24 ], [ 16.7, 0.05, 0.5, 8 ] ] ) for ( let i = 0; i < n; i ++ ) { const x = a + ( b - a ) * i / ( n - 1 ); kit.flush( shape.on( x, s, 0.001 ), shape.on( x, s, 0.001 ), 1, UP ); }

	} );
	// antennas on the spine and under the nose
	const blade = ( y, s, h, l, up = 1 ) => kit.prism( 'x', [ [ s, y ], [ s + l * 0.45, y + up * h ], [ s + l * 0.85, y + up * h ], [ s + l, y ] ], - 0.012, 0.012, { mat: 'paint', bevel: 0.004, lod: 2 } ); blade( shape.on( 0, 8.5 )[ 1 ] - 0.02, 8.38, 0.27, 0.3 ); blade( LOW( 8.6 ) + 0.03, 8.5, 0.2, 0.28, - 1 ); blade( LOW( 4.25 ) + 0.02, 4.15, 0.1, 0.2, - 1 );
	cannon( kit, shape );

}

/** Port of the GSh-301 in the right root extension: fairing, muzzle in a trough, scorched steel panel, louvres of its cooling. */
function cannon( kit, shape ) {

	const [ x, y, s ] = shape.gun, z = s + 1.7, l = y - 0.01;
	kit.at( [ x, l, 0 ], () => { kit.lathe( [ [ s - 0.03, 0.07 ], [ s, 0.085 ], [ z, 0.085 ] ], { mat: 'titan', lod: 2, seg: 18, cell: 0.4 } ); kit.lathe( [ [ s - 0.03, 0.07 ], [ s + 0.4, 0.055 ], [ s + 0.4, 0 ] ], { mat: 'soot', face: - 1, lod: 1, seg: 18 } ); kit.lathe( [ [ s, 0.018 ], [ s - 0.01, 0.028 ], [ s + 0.02, 0.034 ], [ s + 0.4, 0.034 ] ], { mat: 'dark', lod: 1, seg: 12 } ); } );
	kit.skin( ( u, v ) => { const q = s - 1.5 + 2.1 * u, a = W( q ) + 0.03, b = Math.max( a + 0.03, shape.edge( q ) - 0.03 ); return shape.on( a + ( b - a ) * v, q, 0.003 ); }, [ 9, 3 ], 1, { mat: 'titan', lod: 2 } );
	kit.at( [ x + 0.13, 2.6, z - 0.1 ], () => drape( kit, ( q, h, c ) => shape.on( q, c )[ 1 ] - h, () => { for ( let i = 0; i < 9; i ++ ) kit.mark( [ [ - 0.13, - 0.2 + i * 0.05 ], [ 0.13, - 0.2 + i * 0.05 ], [ 0.13, - 0.18 + i * 0.05 ], [ - 0.13, - 0.18 + i * 0.05 ] ], { mat: 'dark', lift: 0.003, lod: 1 } ); kit.panel( 0.34, 0.52 ); } ) );

}

/** Right half of the canopy: u along from the windscreen to the spine, v from the crown down to the sill. */
export const bubble = ( u, v ) => { const s = GLASS[ 0 ] + ( GLASS[ 1 ] - GLASS[ 0 ] ) * u, w = W( s ), top = TOP( s ), sx = w - CUT( s ), h = Math.max( 0.002, CROWN( s ) - top ), { pts } = soften( [ [ 0, top + h ], [ sx - 0.475 * h, top + h ], [ sx - 0.075 * h, top + h / 2 ], [ sx, top ] ], () => 9, 0 ), n = pts.length - 1, i = Math.min( n - 1, Math.floor( v * n ) ), t = v * n - i; return [ pts[ i ][ 0 ] + ( pts[ i + 1 ][ 0 ] - pts[ i ][ 0 ] ) * t, pts[ i ][ 1 ] + ( pts[ i + 1 ][ 1 ] - pts[ i ][ 1 ] ) * t, s ]; };

/** The arch of the windscreen leans back: its foot stands LEAN behind its top. */
export const BOW = 4.42, LEAN = 0.2;
function cockpit( kit ) {

	// what the pilot sits in lies on a bone of its own, with the pane, the inside of the frames and the pilot himself: the view from the seat folds it away and shows the room of src/render/cockpit/su27.js instead
	const sill = s => [ W( s ) - CUT( s ), TOP( s ) ], pit = fn => kit.breakable( 'pit', 0, fn ); kit.bone( 'pit_glass', { kind: 'part' } ); kit.piece( 'canopy', { bones: [ 'pit_glass' ] } );
	/** The canopy behind the arch of the windscreen comes off: its frame outside, its glass and the inside of its frames on a bone that is folded away as well. */
	const hood = fn => part( kit, 'canopy', fn ), glass = fn => { const s = kit.flipped ? - 1 : 1; kit.on( 'pit_glass', () => kit.at( [ 0, - Y0, - S0 ], () => kit.mirrored( s, fn ) ) ); }, bare = fn => fn(), ARCH = v => ( BOW + 0.045 + LEAN * v - GLASS[ 0 ] ) / ( GLASS[ 1 ] - GLASS[ 0 ] );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		// tub: walls from the sills down, floor, bulkhead and shelf behind the seat
		kit.both( () => kit.skin( ( u, v ) => { const s = GLASS[ 0 ] + ( GLASS[ 1 ] - GLASS[ 0 ] ) * u, [ x, y ] = sill( s ); return [ x * ( 0.95 + 0.05 * v ), 2.32 + ( y - 2.32 ) * v, s ]; }, [ 10, 1 ], 2, { lod: 2 } ) );
		kit.box( [ - 0.54, 2.28, 3.58 ], [ 0.54, 2.34, 6.38 ], { bevel: 0, lod: 1 } ); kit.prism( 'x', [ [ 5.7, 2.32 ], [ 5.82, 3.28 ], [ 5.98, 3.38 ], [ 6.38, 3.42 ], [ 6.38, 2.32 ] ], - 0.56, 0.56, { bevel: 0.02, cell: 0.3, lod: 2 } ); kit.box( [ - 0.24, 3.36, 5.9 ], [ 0.24, 3.54, 6.3 ], { mat: 'black', bevel: 0.03, lod: 1 } );
		// wall behind the shelf, up to the crown of the glass
		const arch = Array.from( { length: 9 }, ( _, i ) => bubble( 0.996, i / 8 ) ).map( ( [ x, y, s ] ) => [ x * 0.99, y - 0.004, s ] ); arch.push( [ arch[ 8 ][ 0 ] * 0.99, 3.34, arch[ 8 ][ 2 ] ] ); kit.polys( [ { v: [ ...arch, ...arch.slice( 1 ).reverse().map( ( [ x, y, s ] ) => [ - x, y, s ] ) ] } ], { bevel: 0, cell: 0, lod: 2 } );
		// shield over the instruments, panel, screens, consoles
		kit.skin( ( u, v ) => { const s = GLASS[ 0 ] + 0.01 + 1.11 * u, [ x, y ] = sill( s ), a = ( v - 0.5 ) * 2; return [ a * x * 0.985, y + 0.15 * smooth( u * 1.3 ) * ( 1 - a * a * a * a ), s ]; }, [ 8, 10 ], 0.8, { mat: 'dark', lod: 2 } );
		kit.prism( 'x', [ [ 4.62, 3.36 ], [ 4.68, 3.3 ], [ 4.66, 2.34 ], [ 4.54, 2.34 ] ], - 0.46, 0.46, { bevel: 0.01, lod: 1 } ); for ( const [ a, b, y0, y1 ] of [ [ - 0.4, - 0.15, 3.0, 3.26 ], [ 0.15, 0.4, 3.0, 3.26 ], [ - 0.12, 0.12, 2.76, 2.97 ] ] ) kit.box( [ a, y0, 4.66 ], [ b, y1, 4.685 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		kit.box( [ - 0.11, 3.34, 4.34 ], [ 0.11, 3.47, 4.66 ], { mat: 'black', bevel: 0.02, lod: 1 } ); for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.31, 2.34, 4.68 ], [ s * 0.54, 2.86, 5.72 ], { bevel: 0.02, lod: 1 } ); kit.rod( [ s * 0.11, 3.42, 4.6 ], [ s * 0.105, 3.7, 4.7 ], 0.009, { mat: 'black', seg: 5, lod: 1 } ); }

	} ) );
	pit( () => kit.with( { burns: true }, () => kit.polys( [ { v: [ [ - 0.105, 3.47, 4.62 ], [ 0.105, 3.47, 4.62 ], [ 0.1, 3.71, 4.7 ], [ - 0.1, 3.71, 4.7 ] ] }, { v: [ [ - 0.1, 3.71, 4.7 ], [ 0.1, 3.71, 4.7 ], [ 0.105, 3.47, 4.62 ], [ - 0.105, 3.47, 4.62 ] ] } ], { mat: 'pane', bevel: 0, cell: 0, lod: 1 } ) ) );
	pit( () => kit.at( [ 0, 2.7, 5.14 ], () => kit.pilot( { suit: 'gsuit', helmet: 'missile', visor: 'visor', lean: 0.3, seat: 'black' } ) ) );
	const pane = ( f, n ) => kit.with( { burns: true }, () => kit.skin( f, [ n, 13 ], 2.2, { mat: 'pane', lod: 3 } ) ); kit.both( () => { pit( () => pane( ( u, v ) => bubble( u * ARCH( v ), v ), 8 ) ); glass( () => pane( ( u, v ) => { const a = ARCH( v ); return bubble( a + ( 1 - a ) * u, v ); }, 16 ) ); } );
	// painted frame of flat strips on the glass, dark inside: arch of the windscreen, a thin hoop behind the seat, rear end, sill
	const U = s => ( s - GLASS[ 0 ] ) / ( GLASS[ 1 ] - GLASS[ 0 ] ), strip = ( [ outside, inside ], s0, s1, v0, v1, n, lod = 2, lean = 0 ) => { const f = lift => ( a, b ) => { const p = bubble( U( s0 + ( s1 - s0 ) * a + lean * b ), v0 + ( v1 - v0 ) * b ), y = TOP( p[ 2 ] ) - 0.25, d = Math.hypot( p[ 0 ], p[ 1 ] - y ); return [ p[ 0 ] * ( 1 + lift / d ), p[ 1 ] + ( p[ 1 ] - y ) * lift / d, p[ 2 ] ]; }; outside( () => kit.skin( f( 0.007 ), n, 1.2, { mat: 'paint', lod } ) ); inside( () => { kit.skin( ( a, b ) => f( - 0.012 )( a, 1 - b ), n, 1.2, { mat: 'black', lod: 0 } ); for ( const g of v0 ? [ ( p, h ) => f( h )( p, 0 ) ] : [ ( p, h ) => f( h )( 0, 1 - p ), ...s1 < GLASS[ 1 ] ? [ ( p, h ) => f( h )( 1, p ) ] : [] ] ) kit.skin( ( p, q ) => g( p, q * 0.019 - 0.012 ), [ v0 ? n[ 0 ] : n[ 1 ], 1 ], 1.2, { mat: 'seam', lod: 0 } ); } ); };
	kit.both( () => {

		const fixed = [ bare, pit ], loose = [ hood, glass ], SILL = BOW + LEAN + 0.05; strip( fixed, BOW, BOW + 0.09, 0, 1, [ 1, 16 ], 2, LEAN ); strip( loose, 5.74, 5.8, 0, 1, [ 1, 16 ] ); strip( loose, 6.28, GLASS[ 1 ], 0, 1, [ 2, 14 ], 3 ); strip( fixed, GLASS[ 0 ] + 0.02, SILL, 0.945, 1, [ 9, 2 ] ); strip( loose, SILL, GLASS[ 1 ], 0.945, 1, [ 15, 2 ] );
		for ( const [ put, a, b, n ] of [ [ bare, 0.01, U( SILL ), 6 ], [ hood, U( SILL ), 0.99, 9 ] ] ) { const edge = Array.from( { length: n + 1 }, ( _, i ) => { const p = bubble( a + i / n * ( b - a ), 1 ); return [ p[ 0 ] + 0.008, p[ 1 ] - 0.002, p[ 2 ] ]; } ); put( () => kit.tube( edge, 0.006, { mat: 'seam', seg: 4, lod: 0 } ) ); }
		for ( const [ put, s, lean ] of [ [ bare, BOW, LEAN ], [ bare, BOW + 0.09, LEAN ], [ hood, 6.28, 0 ] ] ) put( () => kit.tube( Array.from( { length: 12 }, ( _, i ) => { const p = bubble( U( s + lean * i / 11 ), i / 11 ); return [ p[ 0 ] * 1.008, p[ 1 ] + 0.004, p[ 2 ] ]; } ), 0.005, { mat: 'seam', seg: 4, lod: 0 } ) );

	} );

}

function nacelles( kit, shape, hinge ) {

	const [ mid, rear ] = shape.nac, [ U, L, I, V ] = shape.mouth, end = hinge - 0.23, at = s => shape.nacelle( s ), knee = L[ 1 ] + 0.2;
	// the mouth is cut off along a slope from its upper edge down to a short upright lip and leans outwards. d: metres inside the outer skin, s: station of a section of the duct instead of the mouth itself
	const mouth = shape.duct = ( d = 0, s = null, ds = 0 ) => {

		const p = ( out, y, dx = 0 ) => { const t = ( U[ 1 ] - y ) / ( U[ 1 ] - L[ 1 ] ), k = clamp( ( U[ 1 ] - y ) / ( U[ 1 ] - knee ) ); return [ ( out ? U[ 0 ] + ( L[ 0 ] - U[ 0 ] ) * t - d : V[ 0 ] + ( I[ 0 ] - V[ 0 ] ) * t + d ) + dx, y, s ?? U[ 2 ] + ( L[ 2 ] - 0.06 - U[ 2 ] ) * k + ( y < knee ? ( knee - y ) * 0.3 : 0 ) + ds ]; }, top = U[ 1 ] - d, low = L[ 1 ] + d;
		return { z: s ?? 9.4, pts: [ p( 1, top, - 0.03 ), p( 1, top - 0.03 ), p( 1, knee ), p( 1, low ), p( 0, low ), p( 0, knee ), p( 0, top - 0.03 ), p( 0, top, 0.03 ) ] };

	};
	const list = [ mouth(), at( mid.s ), at( 14 ), at( 15.6 ), at( 16.2 ), at( 17.3 ), at( TAIL ), at( rear.s ), at( end ) ];
	kit.both( side => {

		// bare metal round the engine, burnt dark further back; above, the deck of the body covers it
		const lip = fn => part( kit, 'intake_' + LR( side ), fn ), tunnel = from => ( { round: ( i, s ) => s.z > 14 ? 0.27 : s.z < 10 ? 0.02 : 0.13, step: 0.5, arcs: [ 3, 1, 1, 0 ], matOf: ( b, f ) => { b += from; return b === 2 && f === 7 || b > 2 && b < 6 && ( f === 0 || f > 5 ) ? null : b > 4 ? 'burnt' : b > 3 ? 'titan' : 'belly'; } } );
		lip( () => kit.tubular( list.slice( 0, 2 ), tunnel( 0 ) ) ); kit.tubular( list.slice( 1 ), tunnel( 1 ) );
		const inner = { round: 0.03, step: 0.45, arcs: [ 2, 1, 0, 0 ], lod: 1 }; kit.tubular( [ mouth( 0.09, 12.95 ), mouth( 0.08, 12.2 ) ], { ...inner, matOf: () => 'inside' } ); lip( () => kit.tubular( [ mouth( 0.08, 12.2 ), mouth( 0.05, 11 ), mouth( 0.025, 10.4 ), mouth( 0.018, null, 0.01 ), mouth( 0, null, - 0.004 ) ], { ...inner, matOf: b => b > 1 ? 'belly' : 'throat' } ) ); kit.polys( [ { v: mouth( 0.085, 12.9 ).pts } ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); lip( () => kit.polys( [ { v: [ U, L, I, V ] } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 3 } ) );
		// slots of the auxiliary inlets: a grid in both side walls and a grille behind the lip below
		const A = list[ 0 ].pts, B = list[ 1 ].pts;
		for ( const [ i, j, k ] of [ [ 1, 2, 1 ], [ 6, 5, - 1 ] ] ) { const wall = ( r, s ) => { const a = mix( A[ i ], A[ j ], r ), b = mix( B[ i ], B[ j ], r ), p = mix( a, b, ( s - a[ 2 ] ) / ( b[ 2 ] - a[ 2 ] ) ); return [ p[ 0 ] + k * 0.004, p[ 1 ], p[ 2 ] ]; }, slots = []; for ( let c = 0; c < 8; c ++ ) for ( let r = 0; r < 4; r ++ ) { const s = 9.62 + c * 0.115, y = ( k > 0 ? 0.07 : 0.2 ) + r * 0.1, v = [ wall( y, s ), wall( y, s + 0.05 ), wall( y + 0.075, s + 0.05 ), wall( y + 0.075, s ) ]; slots.push( { v: k > 0 ? v.reverse() : v } ); } lip( () => kit.polys( slots, { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ) ); }
		lip( () => kit.stand( [ mix( L, I, 0.5 )[ 0 ] + 0.01, 1.247, 11.1 ], [ 0, - 1, - 0.057 ], () => { kit.panel( 0.76, 1.16 ); for ( let i = 0; i < 13; i ++ ) kit.box( [ - 0.33, 0, - 0.54 + i * 0.084 ], [ 0.33, 0.009, - 0.496 + i * 0.084 ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ); } ) );
		const wall = ( s, y, fn ) => kit.stand( [ shape.nacAt.x( s ) + shape.nacAt.w( s ), y, s ], [ 1, 0, 0 ], fn, UP );
		for ( const [ s, y, w, l ] of [ [ 12.6, 1.8, 0.8, 0.4 ], [ 15.2, 1.7, 0.9, 0.36 ] ] ) wall( s, y, () => kit.panel( w, l ) );
		const joint = ( s, from, to, r = 0.004 ) => { const p = at( s ).pts, v = []; for ( let i = from; i <= to; i ++ ) v.push( [ ...p[ i % 8 ], s ] ); kit.tube( v, r, { round: s > 14 ? 0.24 : 0.11, seg: 4, mat: 'seam', lod: 0 } ); };
		for ( const s of [ 12, 13.4, 14.8, 16.2 ] ) joint( s, 1, 5 ); joint( 17.3, 1, 5, 0.006 ); for ( const s of [ rear.s, end - 0.02 ] ) joint( s, 0, 8, 0.006 );
		for ( const x of [ - 0.28, 0.28 ] ) for ( const [ a, b ] of [ [ 13.4, 14.8 ], [ 14.8, 17.3 ] ] ) kit.tube( [ a, b ].map( s => [ shape.nacAt.x( s ) + x, shape.nacAt.y( s ) - shape.nacAt.h( s ), s ] ), 0.004, { mat: 'seam', seg: 4, lod: 0 } );
		// tail boom, forwards into the bulge of the main wheel under the wing root
		const B0 = shape.boomAt, box = ( s, x, y0, y1, w ) => ( { z: s, pts: [ [ x + w, y1 ], [ x + w, y0 ], [ x - w, y0 ], [ x - w, y1 ] ] } ), tail = shape.boom[ 1 ].s, x = B0.x( tail ), y0 = B0.y( tail ) - B0.h( tail ), y1 = B0.y( tail ) + B0.h( tail ), w = B0.w( tail ), boom = s => box( s, x, y0, y1, B0.w( s ) );
		kit.tubular( [ box( 10.8, x, 2.482, 2.49, 0.005 ), box( 11.3, x, 2.05, y1, 0.2 ), box( 12.4, x, y0, y1, 0.25 ), boom( 14.2 ), boom( 15.6 ), boom( tail - 0.1 ), box( tail - 0.02, x, y0 + 0.015, y1 - 0.015, w - 0.015 ), box( tail + 0.022, x, y0 + 0.05, y1 - 0.05, w - 0.05 ) ], { round: 0.1, step: 0.5, matOf: ( b, f ) => f === 3 ? undefined : 'belly' } ); kit.polys( [ { v: box( 0, x, y0 + 0.05, y1 - 0.05, w - 0.05 ).pts.map( p => [ ...p, tail + 0.022 ] ).reverse() } ], { mat: 'belly', bevel: 0, cell: 0, lod: 2 } );
		if ( side > 0 ) kit.at( [ x, y1 - 0.1, tail + 0.015 ], () => kit.lathe( [ [ 0, 0.05 ], [ 0.03, 0.045 ], [ 0.05, 0.025 ], [ 0.055, 0 ] ], { mat: 'lamp', lod: 0, seg: 10 } ) );

	} );

}

function wings( kit, shape ) {

	const [ , , A, B ] = shape.wing, at = t => ribBetween( A, B, t ), a = at( FLAP[ 0 ] ), b = at( FLAP[ 1 ] ), T = FLAP[ 1 ], N = NOSE_FLAP, skin = { ...LENS, mat: 'paint', under: 'belly', from: PANEL[ 0 ] }, rib1 = r => ( { ...r, at: [ r.at[ 0 ] + 1, r.at[ 1 ], r.at[ 2 ] ] } ), rib0 = r => ( { ...r, at: [ r.at[ 0 ] - 1, r.at[ 1 ], r.at[ 2 ] ] } );
	kit.both( side => {

		// the wing outside of the flaperon is a piece of its own, and so is what lies between it and the root; stumps() closes the ends
		const outer = fn => part( kit, 'outer_' + LR( side ), fn ), main = fn => part( kit, 'wing_' + LR( side ), fn ), on = t => t < T ? main : outer;
		kit.foil( [ A, a ], { ...skin, tip: false, cells: [ 8, 1 ] } ); main( () => kit.foil( [ a, b ], { ...skin, to: PANEL[ 7 ], tip: false, cells: [ 7, 5 ] } ) ); outer( () => { kit.foil( [ b, B ], { ...skin, cells: [ 8, 5 ] } ); seal( kit, b, B, N - 0.03, N + 0.03 ); } );
		seal( kit, A, a, N - 0.03, N + 0.03 ); main( () => { seal( kit, a, b, N - 0.03, N + 0.03 ); seal( kit, a, b, HINGE - 0.025, HINGE + 0.02 ); } ); face( kit, a, rib1( a ), HINGE, 1, 'belly' ); outer( () => face( kit, b, rib0( b ), HINGE, 1, 'belly' ) );
		for ( const f of [ 1, - 1 ] ) {

			const inner = drawn( A, B, f, LENS, PANEL ), far = drawn( A, B, f, LENS, TIP ), g = ( u, v ) => ( u < T ? inner : far )( u, v ), line = path => trace( kit, path[ 0 ][ 0 ] < T ? inner : far, path, f > 0, { step: 0.25 } );
			for ( const [ t0, t1 ] of [ [ FLAP[ 0 ], T ], [ T, 0.985 ] ] ) on( t0 )( () => { line( [ [ t0, 0.33 ], [ t1, 0.33 ] ] ); line( [ [ t0, 0.56 ], [ t1, 0.56 ] ] ); } ); for ( const t of [ 0.17, 0.34, 0.5, 0.66, 0.82 ] ) on( t )( () => line( [ [ t, 0.135 ], [ t, t > T ? 0.985 : 0.745 ] ] ) );
			for ( const t of [ 0.12, 0.38, 0.64, 0.9 ] ) on( t )( () => { for ( const [ c, d, n ] of [ [ 0.16, 0.32, 5 ], [ 0.34, 0.55, 7 ], [ 0.57, 0.73, 6 ] ] ) for ( let i = 0; i < n; i ++ ) kit.flush( g( t, c + ( d - c ) * i / ( n - 1 ) ), g( t, c ), 1, [ 0, f, 0 ] ); } );

		}
		outer( () => { // rail on the tip with its light, static wicks
			const [ r, q ] = shape.rail, x0 = r.x - r.w, x1 = r.x + r.w; kit.box( [ x0, r.y - r.h, r.s ], [ x1, r.y + r.h, q.s ], { mat: 'belly', bevel: 0.03, cell: 0.8, lod: 3 } ); kit.prism( 'y', [ [ x0, r.s + 0.02 ], [ r.x, r.s - 0.3 ], [ x1, r.s + 0.02 ] ], r.y - r.h + 0.01, r.y + r.h - 0.01, { mat: 'belly', bevel: 0.01, cell: 0, lod: 1 } ); kit.at( [ x1, r.y, r.s + 0.9 ], () => kit.lathe( [ [ 0, 0.028 ], [ 0.02, 0.022 ], [ 0.028, 0 ] ], { axis: 'x', mat: side > 0 ? 'hub' : 'red', seg: 10, lod: 0 } ) );
			for ( const t of [ 0.72, 0.84, 0.96 ] ) { const p = foilPoint( A, B, t, 1, 1, LENS ); kit.rod( p, [ p[ 0 ], p[ 1 ], p[ 2 ] + 0.13 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); }

		} );

	} );

}

function tail( kit, shape ) {

	const [ A, B, C ] = shape.fin, at = t => ribBetween( A, B, t ), side = { ...SIDE, mat: 'paint', cells: [ 8, 3 ] };
	kit.both( s => {

		kit.foil( shape.ventral, { ...SIDE, mat: 'belly', cells: [ 6, 2 ] } );
		part( kit, 'fin_' + LR( s ), () => {

			kit.foil( [ A, at( RUDDER[ 0 ] ) ], { ...side, tip: false, cells: [ 8, 1 ] } ); kit.foil( [ at( RUDDER[ 0 ] ), at( RUDDER[ 1 ] ) ], { ...side, to: 0.7, tip: false } ); kit.foil( [ at( RUDDER[ 1 ] ), at( CAP ) ], { ...side, tip: false, cells: [ 8, 1 ] } ); kit.foil( [ at( CAP ), B, C ], { ...side, mat: 'radome', cells: [ 8, 1 ] } );
			seal( kit, at( RUDDER[ 0 ] ), at( RUDDER[ 1 ] ), 0.68, 0.73, SIDE ); face( kit, at( RUDDER[ 0 ] ), at( RUDDER[ 1 ] ), 0.7, 1, 'paint', SIDE ); face( kit, at( RUDDER[ 1 ] ), at( RUDDER[ 0 ] ), 0.7, 1, 'paint', SIDE );
			for ( const f of [ 1, - 1 ] ) { const g = drawn( A, B, f, SIDE, FIN ), line = path => trace( kit, g, path, f < 0, { step: 0.25 } ); line( [ [ 0.02, 0.1 ], [ CAP, 0.12 ] ] ); trace( kit, drawn( A, B, f, SIDE, WHOLE ), [ [ CAP, 0.01 ], [ CAP, 0.99 ] ], f < 0, { step: 0.1 } ); line( [ [ 0.02, 0.42 ], [ 0.82, 0.42 ] ] ); for ( const t of [ 0.3, 0.55 ] ) line( [ [ t, 0.12 ], [ t, 0.69 ] ] ); for ( const t of [ 0.14, 0.43, 0.66 ] ) for ( let i = 0; i < 14; i ++ ) kit.flush( g( t, 0.14 + i * 0.04 ), g( t, 0 ), 1, [ f, 0, 0 ] ); }
			// antennas of the warning receiver on the rear edge under the cap
			const e = foilPoint( at( 0.83 ), B, 0, 0.99, 1, SIDE ); kit.at( [ 2.16, e[ 1 ], e[ 2 ] ], () => kit.lathe( [ [ - 0.12, 0.012 ], [ 0, 0.034 ], [ 0.12, 0.034 ], [ 0.16, 0.02 ], [ 0.165, 0 ] ], { mat: 'radome', lod: 1, seg: 12 } ) );

		} );
		// fairing at the foot of the fin, on top of the boom
		kit.tubular( [ [ 14.55, 0.02, 2.58 ], [ 15.2, 0.1, 2.72 ], [ 17.2, 0.12, 2.7 ], [ 18.1, 0.1, 2.64 ], [ 18.62, 0.05, 2.5 ] ].map( ( [ z, w, y ] ) => ( { z, pts: [ [ 2.16 + w * 0.6, y ], [ 2.16 + w, 2.46 ], [ 2.16 - w, 2.46 ], [ 2.16 - w * 0.6, y ] ] } ) ), { round: 0.05, step: 0.5, lod: 2, matOf: ( b, f ) => f === 1 ? null : undefined } );

	} );

}

function surfaces( kit, shape ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn ), [ , , A, B ] = shape.wing, at = t => ribBetween( A, B, t ), T = FLAP[ 1 ], [ F, G ] = shape.fin, fin = t => ribBetween( F, G, t ), share = ( r, c ) => [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] + r.chord * c ];
	for ( const s of [ 1, - 1 ] ) {

		const n = s > 0 ? 'r' : 'l', side = p => H( s * p[ 0 ], p[ 1 ], p[ 2 ] ), unit = d => { const l = Math.hypot( ...d ); return d.map( v => v / l ); }, along = ( p, q ) => unit( [ q[ 0 ] - p[ 0 ], s * ( q[ 1 ] - p[ 1 ] ), s * ( q[ 2 ] - p[ 2 ] ) ] );   // axis towards +x on both sides: a positive angle is trailing edge down
		const moves = ( name, id, spec, fn ) => { kit.bone( name, { kind: 'surface', ...spec } ); kit.piece( \`\${ id }_\${ n }\`, { bones: [ name ] } ); kit.on( name, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE[ id ] }, fn ) ) ) ); };
		// flaperon; flaps along the leading edge, that droop with it for take-off and landing
		const a = at( FLAP[ 0 ] + 0.003 ), b = at( T - 0.003 ), h = r => share( r, HINGE );
		moves( \`flap_\${ n }\`, 'flap', { at: side( h( a ) ), axis: along( h( a ), h( b ) ), channel: 'aileron', gain: s * 0.36, mix: { flaps: 0.35 } }, () => kit.foil( [ a, b ], { ...LENS, from: HINGE, mat: 'paint', under: 'belly', root: true, cells: [ 3, 4 ] } ) );
		for ( const [ k, t0, t1, id ] of [ [ 'in', 0.001, T - 0.002, 'wing' ], [ 'out', T + 0.002, 0.985, 'outer' ] ] ) { const p = at( t0 ), q = at( t1 ); moves( \`slat_\${ n }_\${ k }\`, id, { at: side( share( p, NOSE_FLAP ) ), axis: along( share( p, NOSE_FLAP ), share( q, NOSE_FLAP ) ), channel: 'flaps', gain: - 0.42 }, () => kit.foil( [ p, q ], { ...LENS, to: NOSE_FLAP - 0.001, mat: 'paint', under: 'belly', root: true, cells: [ 4, 5 ] } ) ); }
		// tail plane, all of it moves
		const [ R, E ] = shape.stab, pivot = share( R, 0.53 );
		moves( \`stab_\${ n }\`, 'stab', { at: side( pivot ), axis: [ 1, 0, 0 ], channel: 'elevator', gain: - 0.4, mix: { aileron: s * 0.1 } }, () => { kit.foil( shape.stab, { ...LENS, mat: 'paint', under: 'belly', root: true, cells: [ 8, 4 ] } ); for ( const f of [ 1, - 1 ] ) { const g = drawn( R, E, f, LENS, WHOLE ); for ( const path of [ [ [ 0.02, 0.14 ], [ 0.97, 0.16 ] ], [ [ 0.02, 0.72 ], [ 0.97, 0.74 ] ], [ [ 0.36, 0.15 ], [ 0.36, 0.73 ] ], [ [ 0.7, 0.15 ], [ 0.7, 0.73 ] ] ] ) trace( kit, g, path, f > 0, { step: 0.25 } ); for ( const t of [ 0.2, 0.55, 0.85 ] ) for ( let i = 0; i < 12; i ++ ) kit.flush( g( t, 0.18 + i * 0.047 ), g( t, 0 ), 1, [ 0, f, 0 ] ); } } );
		kit.on( 'hull', () => draw( () => kit.mirrored( s, () => kit.rod( [ 2.2, pivot[ 1 ], pivot[ 2 ] ], [ 2.45, pivot[ 1 ], pivot[ 2 ] ], 0.055, { mat: 'steel', lod: 1 } ) ) ) );
		kit.on( \`stab_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.stump( \`stab_\${ n }\`, () => rip( kit, outline( ( c, f ) => foilPoint( R, E, 0.01, c, f, LENS ), 0, 0.98, 6 ), [ - 1, 0, 0 ], { long: 0.14, width: 0.26, deep: 0.004, rib: false, stringers: 2, cables: 1, seed: s > 0 ? 34 : 54, edge: false } ), 2 ) ) ) );
		// rudder
		const p = fin( RUDDER[ 0 ] + 0.002 ), q = fin( RUDDER[ 1 ] - 0.002 ), c = share( p, 0.71 ), d = share( q, 0.71 );
		moves( \`rudder_\${ n }\`, 'fin', { at: side( c ), axis: unit( [ s * ( d[ 0 ] - c[ 0 ] ), d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ] ), channel: 'rudder', gain: - 0.44 }, () => kit.foil( [ p, q ], { ...SIDE, from: 0.7025, mat: 'paint', root: true, cells: [ 3, 3 ] } ) );

	}
	// air brake: a lid of 2.4 m on the back, hinged at its front edge; five centimetres of it lie inside the body when it is shut
	const [ s0, s1 ] = BRAKE, wide = 0.5, pivot = shape.arc( s0, 0 ), lid = lift => ( u, v ) => shape.arc( s0 + ( s1 - s0 ) * u, ( v * 2 - 1 ) * ( wide - 0.06 * u ), lift );
	kit.bone( 'brake', { kind: 'surface', at: H( 0, pivot[ 1 ] - 0.02, s0 ), axis: [ 1, 0, 0 ], channel: 'airbrake', gain: - 0.94 } );
	kit.on( 'brake', () => draw( () => {

		const top = lid( 0.012 ), under = lid( - 0.05 ), rim = ( f, g, n ) => kit.skin( ( u, v ) => mix( g( u ), f( u ), v ), [ n, 1 ], 2, { mat: 'paint', lod: 2 } );
		kit.skin( top, [ 12, 14 ], 2, { mat: 'paint', lod: 3 } );
		rim( u => top( 1 - u, 1 ), u => under( 1 - u, 1 ), 8 ); rim( u => top( u, 0 ), u => under( u, 0 ), 8 ); rim( u => top( 1, u ), u => under( 1, u ), 10 ); rim( u => top( 0, 1 - u ), u => under( 0, 1 - u ), 10 );
		// inner side: primer, ribs, the jack. It gets its light when the lid is up, not the darkness it is modelled in
		kit.with( { ao: 0.8 }, () => { kit.skin( ( u, v ) => under( u, 1 - v ), [ 8, 10 ], 2, { mat: 'gear', lod: 3 } ); for ( const u of [ 0.2, 0.4, 0.6, 0.8 ] ) kit.tube( [ 0.06, 0.3, 0.5, 0.7, 0.94 ].map( v => lid( - 0.06 )( u, v ) ), 0.02, { mat: 'gear', seg: 5, lod: 1 } ); kit.rod( lid( - 0.05 )( 0.5, 0.5 ), [ 0, 2.95, 9.3 ], 0.045, { mat: 'steel', lod: 1 } ); } );
		const rimmed = lid( 0.013 ); for ( const [ a, b, step ] of [ [ [ 0.004, 0.006 ], [ 0.004, 0.994 ], 0.04 ], [ [ 0.004, 0.994 ], [ 0.996, 0.994 ], 0.12 ], [ [ 0.996, 0.994 ], [ 0.996, 0.006 ], 0.04 ], [ [ 0.996, 0.006 ], [ 0.004, 0.006 ], 0.12 ] ] ) kit.seam( rimmed, [ a, b ], { width: 0.012, lift: 0.003, step } );

	} ) );
	kit.on( 'hull', () => draw( () => kit.skin( ( u, v ) => shape.arc( s0 + 0.02 + ( s1 - s0 - 0.04 ) * u, ( v * 2 - 1 ) * ( wide - 0.02 - 0.06 * u ), 0.003 ), [ 12, 14 ], 2, { mat: 'inside', lod: 1 } ) ) );

}

function undercarriage( kit, def, shape ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn ), X = [ 1, 0, 0 ], place = w => [ w.x, w.y + Y0, w.z + S0 ], front = def.wheels.reduce( ( a, b ) => b.z < a.z ? b : a ), main = def.wheels.find( w => w.x > 0.5 ), [ , yn, sn ] = place( front ), [ xm, ym, sm ] = place( main ), rn = front.r, rm = main.r;
	// dark wells, gone when the doors have shut
	const top = 1.895, belly = s => LOW( s );
	kit.bone( 'wells', { kind: 'fold', at: H( 0, 2, sn ), axis: X, angle: 0, from: 0.7, to: 1, hide: true } );
	kit.on( 'wells', () => draw( () => { kit.skin( ( u, v ) => { const s = sn - 2.25 + 2.4 * u, x = 0.2 - 0.4 * v; return shape.on( x, s, - 0.004, true ); }, [ 6, 2 ], 1.5, { mat: 'inside', lod: 2 } ); kit.both( () => kit.stand( [ 2.16, top, sm + 0.1 ], [ 0, - 1, 0 ], () => kit.box( [ - 0.19, - 0.01, - 0.85 ], [ 0.19, 0.006, 0.85 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ) ) ); } ) );
	// nose leg with a single wheel under a mudguard, folds forwards
	const hip = belly( sn ) + 0.06; kit.bone( 'nose_leg', { kind: 'fold', at: H( 0, hip, sn + 0.08 ), axis: X, angle: 1.5, from: 0.1, to: 0.85, hide: true } );
	kit.on( 'nose_leg', () => draw( () => {

		kit.rod( [ 0, hip, sn + 0.08 ], [ 0, 1.12, sn + 0.05 ], 0.068, { mat: 'gear', lod: 3 } ); kit.rod( [ 0, 1.14, sn + 0.05 ], [ 0, 0.74, sn + 0.03 ], 0.046, { mat: 'steel', lod: 3 } ); kit.tube( [ [ 0, 1.32, sn + 0.06 ], [ 0, hip - 0.02, sn + 0.85 ] ], 0.034, { mat: 'gear', seg: 10, lod: 1 } ); for ( const x of [ - 0.1, 0.1 ] ) kit.rod( [ x, hip, sn + 0.1 ], [ 0, 1.4, sn + 0.06 ], 0.022, { mat: 'gear', lod: 1 } );
		kit.tube( [ [ 0, 0.78, sn + 0.03 ], [ 0.15, 0.74, sn + 0.03 ], [ 0.15, yn, sn ], [ 0.03, yn, sn ] ], 0.032, { mat: 'gear', round: 0.06, seg: 9, lod: 2 } ); kit.tube( [ [ 0, 1.16, sn - 0.02 ], [ 0, 0.98, sn - 0.17 ], [ 0, 0.8, sn - 0.01 ] ], 0.018, { mat: 'gear', seg: 6, lod: 1 } );
		kit.at( [ 0, yn, sn ], () => { kit.tyre( rn, 0.2, { rim: 'hub', grooves: 2 } ); kit.skin( ( u, v ) => { const a = - 0.35 + 2.3 * u, r = rn + 0.045; return [ 0.12 - 0.24 * v, Math.sin( a ) * r, Math.cos( a ) * r ]; }, [ 10, 2 ], 0.6, { mat: 'gear', double: true, lod: 2 } ); for ( const x of [ - 0.12, 0.12 ] ) kit.rod( [ x, 0, 0 ], [ x, 0.12, rn + 0.03 ], 0.01, { mat: 'gear', seg: 5, lod: 0 } ); } );
		for ( const [ x, y ] of [ [ - 0.14, 1.42 ], [ 0.14, 1.42 ], [ 0, 1.6 ] ] ) kit.at( [ x, y, sn - 0.02 ], () => kit.lamp( 0.075, { depth: 0.08, mat: 'gear' } ) ); kit.tube( [ [ 0.05, 1.8, sn + 0.1 ], [ 0.08, 1.3, sn + 0.11 ], [ 0.07, 0.8, sn + 0.09 ] ], 0.009, { mat: 'black', round: 0.1, seg: 5, lod: 0 } );

	} ) );
	const y0 = belly( sn - 1 ) - 0.006; kit.bone( 'nose_door', { kind: 'fold', at: H( 0.22, y0, sn - 1 ), axis: [ 0, 0, 1 ], angle: - Math.PI / 2, from: 0.7, to: 1 } );
	kit.on( 'nose_door', () => draw( () => { // in five pieces along the curve of the belly it closes

		const at = ( x, v, s ) => [ 0.22 + x + y0 + 0.006 - belly( s ), y0 - 0.44 * v, s ]; for ( let i = 0; i < 5; i ++ ) { const a = sn - 2.2 + i * 0.46, b = a + 0.46, q = x => [ at( x, 0, a ), at( x, 0, b ), at( x, 1, b ), at( x, 1, a ) ]; kit.loft( q( 0.01 ), q( - 0.012 ), { mat: 'belly', bevel: 0, cell: 0, lod: 2 } ); kit.polys( [ { v: [ at( - 0.014, 0.02, a ), at( - 0.014, 0.98, a ), at( - 0.014, 0.98, b ), at( - 0.014, 0.02, b ) ] } ], { mat: 'red', bevel: 0, cell: 0, lod: 2 } ); kit.box( at( - 0.04, 0.06, a + 0.18 ), at( - 0.012, 0.92, a + 0.2 ), { mat: 'gear', bevel: 0, cell: 0, lod: 1 } ); }

	} ) );
	kit.piece( 'gear_n', { bones: [ 'nose_leg', 'nose_door' ] } );
	for ( const s of [ 1, - 1 ] ) {

		// main leg beside the engine tunnel: straight strut, wheel on its outer side, folds forwards into the wing root
		const n = s > 0 ? 'r' : 'l', xi = xm - 0.175 - 0.075; kit.bone( \`main_leg_\${ n }\`, { kind: 'fold', at: H( s * 2.13, 2.3, sm + 0.12 ), axis: X, angle: 1.55, from: 0.1, to: 0.85, hide: true } );
		kit.on( \`main_leg_\${ n }\`, () => draw( () => kit.mirrored( s, () => {

			kit.tube( [ [ 2.13, 2.32, sm + 0.12 ], [ 2.1, 1.28, sm + 0.05 ] ], 0.085, { mat: 'gear', seg: 14, lod: 3 } ); kit.tube( [ [ 2.1, 1.3, sm + 0.05 ], [ 2.085, 1.12, sm + 0.04 ], [ xi, 0.92, sm + 0.02 ], [ xi, ym, sm ] ], 0.058, { mat: 'steel', round: 0.08, seg: 12, lod: 3 } );
			kit.rod( [ 2.1, 1.5, sm + 0.1 ], [ 2.12, 2.1, sm + 0.8 ], 0.038, { mat: 'gear', lod: 1 } ); kit.rod( [ 2.1, 1.62, sm + 0.02 ], [ 2.14, 2.1, sm - 0.55 ], 0.032, { mat: 'gear', lod: 1 } ); kit.tube( [ [ 2.08, 1.36, sm + 0.14 ], [ 2.02, 1.12, sm + 0.27 ], [ xi, 0.84, sm + 0.09 ] ], 0.02, { mat: 'gear', seg: 6, lod: 1 } );
			kit.tube( [ [ 2.17, 2.1, sm + 0.2 ], [ 2.16, 1.4, sm + 0.16 ], [ 1.99, 0.95, sm + 0.12 ], [ 1.97, 0.6, sm + 0.1 ] ], 0.01, { mat: 'black', round: 0.1, seg: 5, lod: 0 } ); kit.rod( [ xi - 0.03, ym, sm ], [ xm - 0.06, ym, sm ], 0.06, { mat: 'steel', lod: 1 } );
			kit.at( [ xm, ym, sm ], () => { kit.tyre( rm, 0.35, { rim: 'hub', grooves: 3 } ); kit.lathe( [ [ - 0.1, 0.23 ], [ - 0.185, 0.22 ], [ - 0.185, 0.06 ] ], { axis: 'x', mat: 'dark', lod: 1 } ); } );
			// door on the leg
			kit.box( [ 2.36, 1.18, sm - 0.2 ], [ 2.385, 1.9, sm + 0.34 ], { mat: 'belly', bevel: 0.008, cell: 0.5, lod: 3 } ); for ( const y of [ 1.4, 1.75 ] ) kit.rod( [ 2.12, y, sm + 0.07 ], [ 2.37, y, sm + 0.07 ], 0.02, { mat: 'gear', lod: 1 } );

		} ) ) );
		// big door of the wheel, ahead of the leg: hangs outwards from the fairing under the wing root, red inside
		const D = [ 2.42, 2.02, sm - 2.05 ]; kit.bone( \`main_door_\${ n }\`, { kind: 'fold', at: H( s * D[ 0 ], D[ 1 ], D[ 2 ] ), axis: [ 0, 0, 1 ], angle: - s * 1.9, from: 0.7, to: 1 } );
		kit.on( \`main_door_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.at( D, { roll: 0.55 }, () => {

			const v = [ [ 0, - 0.68 ], [ 0, 0.72 ], [ - 0.44, 0.62 ], [ - 0.5, 0.1 ], [ - 0.42, - 0.5 ] ]; kit.prism( 'x', v.map( ( [ y, z ] ) => [ z, y ] ), - 0.008, 0.014, { mat: 'belly', bevel: 0.006, lod: 2 } );
			kit.polys( [ { v: v.map( ( [ y, z ] ) => [ - 0.012, y * 0.96 - 0.01, z * 0.97 ] ).reverse() } ], { mat: 'red', bevel: 0, cell: 0, lod: 2 } ); for ( const z of [ - 0.35, 0.02, 0.4 ] ) kit.box( [ - 0.03, - 0.4, z - 0.012 ], [ - 0.01, - 0.03, z + 0.012 ], { mat: 'red', bevel: 0, cell: 0, lod: 1 } );

		} ) ) ) ); kit.piece( 'gear_' + n, { bones: [ 'main_leg_' + n, 'main_door_' + n ] } );

	}

}

// ---------------------------------------------------------------- under the wings: shapes, nose at the origin, pointing towards -z

/** Heat-seeking missile R-73, 2.9 m. */
function archer( kit ) {

	const r = 0.085, L = 2.9; kit.lathe( [ [ L, 0 ], [ L, r * 0.8 ], [ L - 0.05, r ], [ 0.42, r ], [ 0.2, r * 0.86 ], [ 0.07, r * 0.66 ] ], { mat: 'missile', crease: 40, lod: 1, cell: 0 } ); kit.lathe( [ [ L, 0 ], [ L, r ], [ 0.35, r ], [ 0, 0 ] ], { mat: 'missile', crease: 40, seg: 6, from: 2, lod: 2, cell: 0 } ); kit.lathe( [ [ L, 0.05 ], [ 0.4, r ], [ 0, 0 ] ], { mat: 'missile', seg: 4, from: 3, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.07, r * 0.66 ], [ 0.03, r * 0.5 ], [ 0.005, r * 0.24 ], [ 0, 0 ] ], { mat: 'glass', crease: 60, lod: 1, cell: 0 } );
	for ( const z of [ 0.98, 1.24, 2.2 ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: 'dark', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { const fin = ( pts, lod, mat = 'missile' ) => kit.prism( 'x', pts.map( ( [ z, h ] ) => [ z, r * 0.96 + h ] ), - 0.005, 0.005, { mat, bevel: 0, cell: 0, lod } ); fin( [ [ 0.3, 0 ], [ 0.4, 0.06 ], [ 0.46, 0.06 ], [ 0.46, 0 ] ], 1, 'steel' ); fin( [ [ 0.62, 0 ], [ 0.78, 0.1 ], [ 0.9, 0.1 ], [ 0.92, 0 ] ], 1 ); fin( [ [ 2.24, 0 ], [ 2.46, 0.17 ], [ 2.74, 0.17 ], [ 2.8, 0 ] ], 1 ); } ); plates( kit, 'missile', true, 2, [ [ 2.24, r ], [ 2.46, 0.25 ], [ 2.74, 0.25 ], [ 2.8, r ] ] );

}
/** The same missile for a place where it hangs less often: whole up close, plain from the second level on. */
function extraArcher( kit ) {

	kit.with( { cap: 0 }, () => archer( kit ) ); const r = 0.085, L = 2.9;
	kit.lathe( [ [ L, 0.05 ], [ L - 0.05, r ], [ 0.42, r ], [ 0.07, r * 0.66 ], [ 0, 0 ] ], { mat: 'missile', crease: 40, seg: 8, from: 1, lod: 1, cell: 0 } ); kit.lathe( [ [ L, 0.05 ], [ 0.4, r ], [ 0, 0 ] ], { mat: 'missile', seg: 4, from: 2, lod: 2, cell: 0 } ); kit.with( { cap: 1 }, () => plates( kit, 'missile', true, 1, [ [ 0.62, r ], [ 0.78, 0.185 ], [ 0.9, 0.185 ], [ 0.92, r ] ], [ [ 2.24, r ], [ 2.46, 0.25 ], [ 2.74, 0.25 ], [ 2.8, r ] ] ) );

}
/** Low drag bomb of 250 kg, 2.2 m. */
function bomb( kit ) {

	const r = 0.1625; kit.lathe( [ [ 2.2, 0 ], [ 2.2, r * 0.42 ], [ 1.9, r * 0.6 ], [ 1.6, r * 0.88 ], [ 1.4, r ], [ 0.5, r ], [ 0.3, r * 0.92 ], [ 0.14, r * 0.7 ], [ 0.05, r * 0.42 ], [ 0.03, r * 0.22 ], [ 0, r * 0.2 ], [ 0, 0 ] ], { mat: 'bomb', crease: 30, lod: 1, cell: 0 } ); kit.lathe( [ [ 2.2, 0.06 ], [ 1.45, r ], [ 0.4, r ], [ 0, 0 ] ], { mat: 'bomb', crease: 40, seg: 8, from: 2, lod: 2, cell: 0 } ); kit.lathe( [ [ 2.2, 0.06 ], [ 0.6, r ], [ 0, 0 ] ], { mat: 'bomb', seg: 4, from: 3, lod: 3, cell: 0 } ); kit.lathe( [ [ 2.2, r * 1.02 ], [ 1.96, r * 1.02 ] ], { mat: 'bomb', lod: 1, cell: 0 } ); kit.lathe( [ [ 1.96, r * 0.99 ], [ 2.2, r * 0.99 ] ], { mat: 'dark', inside: true, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.62, r + 0.001 ], [ 0.58, r + 0.001 ] ], { mat: 'dark', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => kit.prism( 'x', [ [ 1.58, r * 0.84 ], [ 1.94, r * 1.36 ], [ 2.18, r * 1.36 ], [ 2.18, r * 0.4 ] ], - 0.004, 0.004, { mat: 'bomb', bevel: 0, cell: 0, lod: 1 } ) );

}
/** Pod B-8M1 with twenty tubes, 2.76 m. nth: 0 the left one. The noses of the rockets go in five steps as they leave. */
function pod( kit, nth ) {

	const r = 0.26; kit.lathe( [ [ 2.76, 0 ], [ 2.76, r * 0.42 ], [ 2.4, r * 0.8 ], [ 2.05, r ], [ 0.42, r ], [ 0.14, r * 0.94 ], [ 0.02, r * 0.86 ], [ 0, r * 0.82 ], [ 0, 0 ] ], { mat: 'missile', crease: 28, lod: 3, cell: 0 } );
	for ( const [ n, R ] of [ [ 13, 0.168 ], [ 6, 0.086 ], [ 1, 0 ] ] ) for ( let i = 0; i < n; i ++ ) { const a = i / n * TAU; kit.at( [ Math.cos( a ) * R, Math.sin( a ) * R, 0 ], () => kit.lathe( [ [ - 0.003, 0.036 ], [ - 0.003, 0 ] ], { mat: 'inside', face: - 1, seg: 10, lod: 1, cell: 0 } ) ); } 
	for ( let g = 0; g < 5; g ++ ) kit.store( 's8', g * 2 + nth, () => { for ( const [ n, R ] of [ [ 13, 0.168 ], [ 6, 0.086 ], [ 1, 0 ] ] ) for ( let i = 0; i < n; i ++ ) if ( ( i + n ) % 5 === g ) kit.at( [ Math.cos( i / n * TAU ) * R, Math.sin( i / n * TAU ) * R, 0 ], () => kit.lathe( [ [ - 0.004, 0.033 ], [ - 0.012, 0.022 ], [ - 0.03, 0 ] ], { mat: 'bomb', crease: 60, seg: 7, lod: 0, cell: 0 } ) ); } );
	for ( const z of [ 0.4, 1.0, 1.7, 2.05 ] ) kit.lathe( [ [ z + 0.004, r + 0.001 ], [ z - 0.004, r + 0.001 ] ], { mat: 'seam', lod: 0, cell: 0 } );

}

function stores( kit, shape ) {

	const pylon = ( x, s0, s1, y0, y1, w = 0.055 ) => kit.prism( 'y', [ [ x, s0 ], [ x + w, s0 + 0.35 ], [ x + w, s1 - 0.6 ], [ x + 0.01, s1 ], [ x - 0.01, s1 ], [ x - w, s1 - 0.6 ], [ x - w, s0 + 0.35 ] ], y0, y1, { mat: 'belly', bevel: 0.006, smooth: 30, lod: 2 } ), rack = ( x, s0, s1, y0, y1, w = 0.05 ) => kit.box( [ x - w, y0, s0 ], [ x + w, y1, s1 ], { mat: 'belly', bevel: 0.012, cell: 0.6, lod: 1 } );
	kit.both( side => {

		const [ tip, near ] = shape.stores( 'r73' ), [ inner, ...belly ] = shape.stores( 'fab250' ), [ tubes ] = shape.stores( 's8' ), [ x, y, s ] = near, wingAt = x => { const [ , , a, b ] = shape.wing; return ribBetween( a, b, ( x - a.at[ 0 ] ) / ( b.at[ 0 ] - a.at[ 0 ] ) ).at[ 1 ]; };
		// what hangs there is chosen in src/sim/loadouts.js; the usual load first. Everything leaves left, right, left, right: tips before pylons, front bombs before rear ones
		const k = LR( side ), turn = kit.flipped ? 0 : 1, put = ( p, key, fn ) => () => kit.at( p, () => kit.stamp( key, () => fn( kit ) ) ), late = ( [ x, y, s ], dx = 0 ) => [ x + dx, y - 0.045, s - 0.4 ];   // the longer, thicker bomb
		part( kit, 'missile_' + k, () => kit.fit( 'tips', 'r73', () => kit.store( 'r73', turn, put( tip, 'archer', archer ) ) ) );
		part( kit, 'rail_' + k, () => { kit.fit( 'tips', 'r73', () => kit.store( 'r73', 2 + turn, put( near, 'archer', archer ) ) ); rack( x, s + 0.4, s + 2.8, y + 0.09, y + 0.2 ); pylon( x, s + 0.75, s + 3, y + 0.19, wingAt( x ) ); } );
		part( kit, 'pylon_' + k, () => { kit.fit( 'inner', 'fab250', () => kit.store( 'fab250', turn, put( inner, 'bomb', bomb ) ) ); kit.fit( 'inner', 'kab500', () => kit.store( 'fab250', turn, put( late( inner ), 'laser bomb', laserBomb ) ) ); kit.fit( 'inner', 'r73', () => kit.store( 'r73', turn, put( [ inner[ 0 ], inner[ 1 ] + 0.06, inner[ 2 ] - 0.2 ], 'archer extra', extraArcher ) ) ); rack( inner[ 0 ], inner[ 2 ] + 0.4, inner[ 2 ] + 1.9, inner[ 1 ] + 0.16, inner[ 1 ] + 0.26 ); pylon( inner[ 0 ], inner[ 2 ] + 0.05, inner[ 2 ] + 2.5, inner[ 1 ] + 0.25, wingAt( inner[ 0 ] ) ); } );
		const beam = ( x, y, s ) => kit.box( [ x - 0.05, y + 0.15, s + 0.5 ], [ x + 0.05, LOW( s + 0.5 ) + 0.1, s + 1.45 ], { mat: 'belly', bevel: 0.012, cell: 0.6, lod: 2 } );
		part( kit, 'belly', () => belly.forEach( ( [ x, y, s ], i ) => {

			kit.fit( 'belly', 'fab250', () => { kit.store( 'fab250', i * 2 + turn, () => kit.with( { cap: i ? 1 : 3 }, put( [ x, y, s ], 'bomb', bomb ) ) ); beam( x, y, s ); } );
			if ( turn ) kit.fit( 'belly', 'kab500', () => { kit.store( 'fab250', i, put( late( [ 0, y, s ] ), 'laser bomb', laserBomb ) ); beam( 0, y, s ); } );

		} ) );
		part( kit, 'pod_' + k, () => { kit.at( tubes, () => pod( kit, turn ) ); pylon( tubes[ 0 ], tubes[ 2 ] + 0.5, tubes[ 2 ] + 2.55, tubes[ 1 ] + 0.24, shape.nacAt.y( tubes[ 2 ] + 2 ) - shape.nacAt.h( tubes[ 2 ] + 2 ) + 0.05, 0.07 ); } );

	} );

}

function markings( kit, shape ) {

	/** The part of a flat polygon that lies on this side of the joint in the wing. */
	const clip = ( v, side ) => { const d = v.map( ( [ a, b ] ) => side * ( Math.abs( kit.where( [ a, 0, b ] )[ 0 ] ) - SPLIT ) ), out = []; v.forEach( ( p, i ) => { const j = ( i + 1 ) % v.length, q = v[ j ], t = d[ i ] / ( d[ i ] - d[ j ] ); if ( d[ i ] >= 0 ) out.push( p ); if ( d[ i ] * d[ j ] < 0 ) out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); } ); return out; };
	const star = ( r, side = 0 ) => { const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ]; for ( const [ q, mat, lift ] of [ [ r, 'edging', 0.004 ], [ r * 0.8, 'bort', 0.007 ] ] ) for ( let i = 0; i < 5; i ++ ) { const v = [ [ 0, 0 ], p( i * 2 - 1, q * 0.382 ), p( i * 2, q ), p( i * 2 + 1, q * 0.382 ) ], w = side ? clip( v, side ) : v; if ( w.length > 2 ) kit.mark( w, { mat, lift, lod: 2 } ); } };
	const wing = shape.wing[ 2 ], t = 0.42, [ x, , s ] = foilPoint( wing, shape.wing[ 3 ], t, 0.42, 1, LENS );
	for ( const k of [ 1, - 1 ] ) {

		// stars on both sides of the wings, nose up
		part( kit, 'wing_' + LR( k ), () => kit.stand( [ k * x, 2.6, s ], UP, () => drape( kit, ( a, y, b ) => shape.wingY( a, b, 1 ) - y, () => star( 0.5 ) ) ) ); for ( const [ id, side ] of [ [ 'wing_', - 1 ], [ 'outer_', 1 ] ] ) part( kit, id + LR( k ), () => kit.stand( [ k * 5.27, 2.45, 14.95 ], [ 0, - 1, 0 ], () => drape( kit, ( a, y, b ) => y - shape.wingY( a, b, - 1 ), () => star( 0.46, side ) ) ) );
		// star, number, registration and air force on the outer side of the fin
		const fin = ( y, z, fn ) => part( kit, 'fin_' + LR( k ), () => kit.stand( [ k * 2.16, y, z ], [ k, 0, 0 ], () => drape( kit, ( a, b, c ) => shape.finX( b, c, 1 ) - a, fn ), UP ) );
		fin( 4.55, 17.02, () => star( 0.38 ) ); fin( 3.92, 16.78, () => { kit.number( 2, 0.32, { mat: 'edging', lift: 0.004, rim: 0.012, lod: 0 } ); kit.number( 2, 0.32, { mat: 'bort', lift: 0.007 } ); } );
		fin( 3.6, 16.62, () => { kit.at( [ - 0.17, 0, 0 ], () => kit.digits( 'RF-922', 0.1, { mat: 'edging', lift: 0.004, lod: 0, steps: 1 } ) ); kit.at( [ 0.13, 0, 0 ], () => kit.number( 2, 0.1, { mat: 'edging', lift: 0.004, lod: 0, steps: 1 } ) ); } ); fin( 3.42, 16.55, () => kit.digits( 'BBC POCCИИ', 0.12, { mat: 'edging', lift: 0.004, lod: 0, steps: 1 } ) );
		// number under the cockpit, above the edge of the root extension
		const cheek = ( y, z, fn ) => kit.stand( [ k * 0.7, y, z ], [ k, 0, 0 ], () => drape( kit, ( a, b, c ) => shape.cheek( c, b ) - a, fn ), UP );
		cheek( 2.83, 4.55, () => { for ( let i = 0; i < 2; i ++ ) kit.at( [ ( i - 0.5 ) * 0.45, 0, 0 ], () => kit.variant( 10, d => { kit.digits( String( d ), 0.54, { mat: 'edging', lift: 0.008, rim: 0.018, lod: 0 } ); kit.digits( String( d ), 0.54, { mat: 'bort', lift: 0.012, lod: 1 } ); }, null, \`digit_\${ i }\` ) ); kit.patch( [ [ - 0.41, 0.008, 0.25 ], [ 0.41, 0.008, 0.25 ], [ 0.41, 0.008, - 0.25 ], [ - 0.41, 0.008, - 0.25 ] ], [ 0, 1, 0 ], { mat: 'farbort' } ); } );
		const n = shape.nacAt, side = ( z, y, fn ) => kit.stand( [ k * ( n.x( z ) + n.w( z ) + 0.002 ), y, z ], [ k, 0, 0.008 ], fn, UP );
		// warnings
		side( 12.1, 1.95, () => { kit.mark( [ [ 0, - 0.09 ], [ - 0.09, 0.07 ], [ 0.09, 0.07 ] ], { mat: 'bort', lift: 0.003, lod: 1 } ); } ); cheek( 3.0, 5.3, () => kit.mark( [ [ 0, - 0.06 ], [ - 0.06, 0.045 ], [ 0.06, 0.045 ] ], { mat: 'bort', lift: 0.003, lod: 0 } ) );

	}

}

/** Outline of a section, from its rear edge below round the nose to its rear edge above, between two shares of its chord. */
const outline = ( f, from, to, n = 8 ) => Array.from( { length: 2 * n + 1 }, ( _, j ) => { const w = j / n - 1; return f( Math.max( 0.01, from ) + ( to - Math.max( 0.01, from ) ) * w * w, w < 0 ? - 1 : 1 ); } );

/** Torn ends, broken brackets: shown when the simulation says a piece hangs or is gone. */
function stumps( kit, shape, hinge ) {

	const [ , , A, B ] = shape.wing, [ F, G ] = shape.fin, n = shape.nacAt, Z = [ 0, 0, 1 ], BACKWARDS = [ 0, 0, - 1 ], X = [ 1, 0, 0 ], IN = [ - 1, 0, 0 ];
	// the ring of the radome is a clean joint: few torn rags
	const up = shape.outline( RADOME, false, false ).pts, low = shape.outline( RADOME, true, false ).pts, half = [ ...up.filter( ( _, i ) => i % 3 === 0 ), ...low.filter( ( _, i ) => i && i % 3 === 0 ), low[ low.length - 1 ] ], collar = [ ...half, ...half.slice( 1, - 1 ).reverse().map( ( [ x, y ] ) => [ - x, y ] ) ].map( ( [ x, y ] ) => [ x, y, RADOME ] );
	kit.stump( 'nose', () => rip( kit, collar, BACKWARDS, { long: 0.16, width: 0.24, hollow: true, rib: false, stringers: 2, cables: 4, seed: 23 } ) ); part( kit, 'nose', () => kit.stump( 'nose', () => rip( kit, collar, Z, { long: 0.12, width: 0.3, mat: 'radome', under: 'radome', stringers: 0, cables: 0, rib: false, inside: 'inside', seed: 24, edge: false } ) ) );
	// sill with its hooks, broken hinge behind the seat; from afar the dark of the open cockpit
	kit.stump( 'canopy', () => {

		const sill = ( s, k, y = 0 ) => [ k * ( W( s ) - CUT( s ) ), TOP( s ) + y, s ], from = BOW + LEAN + 0.1, end = GLASS[ 1 ];
		for ( const k of [ - 1, 1 ] ) { kit.tube( [ from, 5.2, 5.8, end ].map( s => sill( s, k * 0.985, 0.008 ) ), 0.013, { mat: 'alu', seg: 4, lod: 1 } ); for ( const s of [ 4.95, 5.4, 5.85 ] ) { const p = sill( s, k * 0.96 ); kit.box( [ p[ 0 ] - 0.012, p[ 1 ], s - 0.03 ], [ p[ 0 ] + 0.012, p[ 1 ] + 0.055, s + 0.03 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } ); } kit.box( [ k * 0.3 - 0.03, 3.42, 6.24 ], [ k * 0.3 + 0.03, 3.6, 6.38 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); }
		kit.polys( [ { v: [ from, end ].map( s => sill( s, 1, - 0.08 ) ).concat( [ end, from ].map( s => sill( s, - 1, - 0.08 ) ) ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } );

	} );
	kit.both( side => {

		const k = LR( side ), m = side > 0 ? 0 : 20, cut = t => { const q = ribBetween( A, B, t ), e = { ...q, at: [ q.at[ 0 ] + 1, q.at[ 1 ], q.at[ 2 ] ] }; return outline( ( c, f ) => foilPoint( q, e, 0, c, f, LENS ), NOSE_FLAP + 0.002, HINGE - 0.003 ); }, root = cut( FLAP[ 0 ] ), mid = cut( FLAP[ 1 ] );
		kit.stump( 'wing_' + k, () => rip( kit, root, X, { long: 0.5, width: 0.36, stringers: 6, cables: 4, seed: 30 + m, spars: [ [ 0.12, 0.26 ], [ 0.36, 0.5 ], [ 0.6, 0.18 ], [ 0.85, 0.4 ] ] } ), 2 );
		part( kit, 'wing_' + k, () => { kit.stump( 'wing_' + k, () => rip( kit, root, IN, { long: 0.3, width: 0.4, seed: 31 + m, spars: [ [ 0.36, 0.06 ], [ 0.85, 0.34 ] ], edge: false } ), 2 ); kit.stump( 'outer_' + k, () => rip( kit, mid, X, { long: 0.4, width: 0.27, stringers: 5, cables: 3, seed: 32 + m, spars: [ [ 0.16, 0.28 ], [ 0.42, 0.44 ], [ 0.84, 0.3 ] ] } ), 2 ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'outer_' + k, () => rip( kit, mid, IN, { long: 0.26, width: 0.3, seed: 33 + m, spars: [ [ 0.16, 0.06 ], [ 0.62, 0.26 ] ], edge: false } ), 2 ) );
		const foot = outline( ( c, f ) => foilPoint( F, G, 0.035, c, f, SIDE ), 0, 0.98, 7 ), end = { width: 0.26, stringers: 3, rib: false }; kit.stump( 'fin_' + k, () => rip( kit, foot, UP, { ...end, down: [ 0.4, - 0.2, 1 ], long: 0.3, deep: 0.05, cables: 3, seed: 35 + m, spars: [ [ 0.28, 0.3 ], [ 0.55, 0.14 ], [ 0.8, 0.22 ] ] } ), 2 ); part( kit, 'fin_' + k, () => kit.stump( 'fin_' + k, () => rip( kit, foot, [ 0, - 1, 0 ], { ...end, down: [ 1, 0, 0.3 ], long: 0.16, deep: 0.06, cables: 2, seed: 36 + m, edge: false } ), 2 ) );
		// the tailplane turns on one shaft: it snaps off with a rag of the root
		const [ R ] = shape.stab, s = R.at[ 2 ] + R.chord * 0.53, y = R.at[ 1 ]; kit.stump( 'stab_' + k, () => { kit.rod( [ 2.3, y, s ], [ 2.5, y - 0.02, s + 0.01 ], 0.085, { mat: 'steel', seg: 12, lod: 2 } ); kit.rod( [ 2.49, y - 0.02, s + 0.01 ], [ 2.57, y - 0.03, s + 0.03 ], 0.055, { mat: 'alu', seg: 7, lod: 1 } ); for ( const [ d, l ] of [ [ - 0.3, 0.26 ], [ 0.24, 0.36 ] ] ) kit.tube( [ [ 2.34, y, s + d ], [ 2.45, y - 0.03, s + d + 0.02 ], [ 2.49, y - 0.03 - l, s + d + 0.08 ] ], 0.011, { mat: 'black', seg: 4, lod: 1 } ); }, 2 );
		// intake: ragged edge round the duct, which stays; the piece that fell shows its double wall
		const s0 = shape.nac[ 0 ].s, ring = shape.nacelle( s0 ).pts.map( p => [ ...p, s0 ] ), sheet = { width: 0.32, hollow: true, rib: false, mat: 'belly' }; kit.stump( 'intake_' + k, () => { rip( kit, ring, BACKWARDS, { ...sheet, long: 0.36, stringers: 7, cables: 4, seed: 38 + m } ); kit.tubular( [ shape.duct( 0.08, 12.2 ), shape.duct( 0.012, s0 ) ], { round: 0.03, step: 0.5, arcs: [ 1, 0, 0, 0 ], lod: 1, mat: 'throat' } ); kit.polys( [ { v: shape.duct( 0.03, s0 + 0.03 ).pts } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 3 } ); } );
		part( kit, 'intake_' + k, () => kit.stump( 'intake_' + k, () => rip( kit, ring, Z, { ...sheet, long: 0.2, stringers: 3, cables: 2, seed: 39 + m, edge: false } ) ) );
		// ring of the nozzle without its flaps: broken links all round, drives hanging out
		const c = [ n.x( hinge ), n.y( hinge ) ], hoop = Array.from( { length: 20 }, ( _, i ) => [ c[ 0 ] + Math.cos( i / 20 * TAU ) * 0.55, c[ 1 ] + Math.sin( i / 20 * TAU ) * 0.55, hinge + 0.01 ] ); kit.stump( 'nozzle_' + k, () => rip( kit, hoop, Z, { long: 0.18, width: 0.12, hollow: true, rib: false, stringers: 9, cables: 3, mat: 'flap0', under: 'flap0', inside: 'burner', seed: 40 + m } ) );
		// brackets of the flaperon, lugs of the pylons, cable of the missile
		const under = ( x, s ) => shape.wingY( x, s, - 1 ), rib2 = x => ribBetween( A, B, ( x - SPAN[ 0 ] ) / 5 );
		part( kit, 'wing_' + k, () => { kit.stump( 'flap_' + k, () => { for ( const x of [ 2.8, 3.9, 5.0 ] ) { const q = rib2( x ), z = q.at[ 2 ] + q.chord * HINGE; kit.box( [ x - 0.018, q.at[ 1 ] - 0.035, z - 0.03 ], [ x + 0.018, q.at[ 1 ] + 0.035, z + 0.12 ], { mat: 'alu', bevel: 0, cell: 0, lod: 0 } ); } } ); kit.stump( 'pylon_' + k, () => lugs( kit, [ 4.35, under( 4.35, 14 ), [ 13.5, 14.5 ] ] ) ); } );
		part( kit, 'outer_' + k, () => { kit.stump( 'rail_' + k, () => lugs( kit, [ 6.15, under( 6.15, 15.4 ), [ 15, 15.9 ] ] ) ); kit.stump( 'missile_' + k, () => { for ( const z of [ 14.3, 15.2, 16.1 ] ) kit.box( [ 7.255, 2.41, z - 0.06 ], [ 7.285, 2.45, z + 0.06 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } ); kit.tube( [ [ 7.27, 2.44, 14.6 ], [ 7.29, 2.36, 14.63 ], [ 7.3, 2.22, 14.72 ] ], 0.007, { mat: 'black', seg: 4, lod: 0 } ); } ); } );
		kit.stump( 'pod_' + k, () => lugs( kit, [ 1.12, n.y( 13 ) - n.h( 13 ), [ 12.5, 13.4 ] ] ) ); if ( side > 0 ) kit.stump( 'belly', () => { for ( const z of [ 10.9, 14.7 ] ) lugs( kit, [ 0.24 * ( z > 12 ? - 1 : 1 ), LOW( z ), [ z, z + 0.7 ] ] ); } );

	} );

}
`;export{e as default};