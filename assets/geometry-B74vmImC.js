var e=`// Geometry core of the vehicle kit. Pure JS on plain arrays: no three.js, no DOM, so node tests can measure a model.
// Every function writes through a small sink: sink.v( point, normal, wear, grime ) -> index, sink.t( a, b, c ), counter-clockwise seen from outside.
//   wear    0..1  1 on outside edges: the paint chips there first
//   grime   0..1  1 in inside corners: dirt collects there

export const add = ( a, b ) => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
export const sub = ( a, b ) => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
export const mul = ( a, s ) => [ a[ 0 ] * s, a[ 1 ] * s, a[ 2 ] * s ];
export const mad = ( a, b, s ) => [ a[ 0 ] + b[ 0 ] * s, a[ 1 ] + b[ 1 ] * s, a[ 2 ] + b[ 2 ] * s ];
export const dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const len = a => Math.sqrt( a[ 0 ] * a[ 0 ] + a[ 1 ] * a[ 1 ] + a[ 2 ] * a[ 2 ] );
export const unit = a => { const l = len( a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
export const mix = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
/** Any unit vector at right angles to n. */
export const side = n => unit( cross( Math.abs( n[ 1 ] ) < 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ], n ) );
export const clamp = ( x, a, b ) => x < a ? a : x > b ? b : x;

/** Normal of a polygon ( Newell ), not normalised: its length is twice the area. */
export function areaNormal( v ) {

	let x = 0, y = 0, z = 0;
	for ( let i = 0, n = v.length; i < n; i ++ ) { const a = v[ i ], b = v[ ( i + 1 ) % n ]; x += ( a[ 1 ] - b[ 1 ] ) * ( a[ 2 ] + b[ 2 ] ); y += ( a[ 2 ] - b[ 2 ] ) * ( a[ 0 ] + b[ 0 ] ); z += ( a[ 0 ] - b[ 0 ] ) * ( a[ 1 ] + b[ 1 ] ); }
	return [ x, y, z ];

}

/** Growable vertex and index arrays of one level of detail. Layout: position f32x3, normal snorm8x4, a / b / c four bytes each ( see kit.js ). */
export class LevelMesh {

	constructor( cap = 2048 ) { this.n = 0; this.i = 0; this.pos = new Float32Array( cap * 3 ); this.nrm = new Int8Array( cap * 4 ); this.a = new Uint8Array( cap * 4 ); this.b = new Uint8Array( cap * 4 ); this.c = new Uint8Array( cap * 4 ); this.ao = new Float32Array( cap ); this.idx = new Uint32Array( cap * 4 ); }
	grow() { const twice = a => { const b = new a.constructor( a.length * 2 ); b.set( a ); return b; }; for ( const k of [ 'pos', 'nrm', 'a', 'b', 'c', 'ao' ] ) this[ k ] = twice( this[ k ] ); }
	tri( a, b, c ) { if ( this.i + 3 > this.idx.length ) { const t = new Uint32Array( this.idx.length * 2 ); t.set( this.idx ); this.idx = t; } const x = this.idx; x[ this.i ++ ] = a; x[ this.i ++ ] = b; x[ this.i ++ ] = c; }

}

// ---------------------------------------------------------------- polygons

/** Ear clipping for a simple polygon in the plane with normal n. Returns triangles as index triples. */
function earcut( v, n ) {

	const id = v.map( ( _, i ) => i ), out = [], turn = ( a, b, c ) => dot( cross( sub( v[ b ], v[ a ] ), sub( v[ c ], v[ b ] ) ), n );
	const inside = ( p, a, b, c ) => turn3( a, b, p ) >= - 1e-12 && turn3( b, c, p ) >= - 1e-12 && turn3( c, a, p ) >= - 1e-12, turn3 = ( a, b, p ) => dot( cross( sub( b, a ), sub( p, a ) ), n );
	let guard = v.length * v.length;
	while ( id.length > 3 && guard -- > 0 ) {

		let cut = - 1, best = - Infinity;
		for ( let i = 0; i < id.length; i ++ ) {

			const a = id[ ( i + id.length - 1 ) % id.length ], b = id[ i ], c = id[ ( i + 1 ) % id.length ], area = turn( a, b, c ); if ( area < - 1e-12 ) continue;
			if ( id.some( k => k !== a && k !== b && k !== c && len( sub( v[ k ], v[ a ] ) ) > 1e-7 && len( sub( v[ k ], v[ c ] ) ) > 1e-7 && inside( v[ k ], v[ a ], v[ b ], v[ c ] ) ) ) continue;
			const q = area / ( len( sub( v[ c ], v[ a ] ) ) ** 2 + 1e-9 ); if ( q > best ) { best = q; cut = i; }

		}

		if ( cut < 0 ) break;
		out.push( [ id[ ( cut + id.length - 1 ) % id.length ], id[ cut ], id[ ( cut + 1 ) % id.length ] ] ); id.splice( cut, 1 );

	}

	if ( id.length === 3 ) out.push( id );
	return out;

}

/** Split a convex polygon by the plane p[ axis ] = at. */
function split( v, axis, at ) {

	const lo = [], hi = [];
	for ( let i = 0; i < v.length; i ++ ) {

		const a = v[ i ], b = v[ ( i + 1 ) % v.length ], da = a[ axis ] - at, db = b[ axis ] - at;
		if ( da <= 1e-7 ) lo.push( a ); if ( da >= - 1e-7 ) hi.push( a );
		if ( da < - 1e-7 && db > 1e-7 || da > 1e-7 && db < - 1e-7 ) { const p = mix( a, b, da / ( da - db ) ); lo.push( p ); hi.push( p ); }

	}

	return [ lo, hi ].filter( p => p.length > 2 && len( areaNormal( p ) ) > 1e-9 );

}

/** Grid planes of spacing \`cell\` strictly between lo and hi. */
function planes( lo, hi, cell ) { const out = []; for ( let k = Math.floor( lo / cell ) + 1; k * cell < hi - 1e-6; k ++ ) if ( k * cell > lo + 1e-6 ) out.push( k * cell ); return out; }

/**
 * Closed or open body from flat polygons that share their edges, with every outside edge bevelled and shaded round, inside edges filled like a weld.
 *   polys   [ { v: [ [ x, y, z ] .. ], ...tag } ] counter-clockwise seen from outside; concave outlines are fine. T-junctions are repaired.
 *   bevel   width in metres, reduced by itself on thin parts; 0 = sharp
 *   cell    faces are cut into squares of this size, so that per-vertex shading has something to hold on to; 0 = not at all
 *   smooth  degrees: faces that meet at less than this are shaded as one curved surface instead of bevelled
 *   begin( poly )  called before the vertices of a polygon are written ( material per face )
 */
export function shell( polys, { bevel = 0, cell = 0, smooth = 0, begin = null }, sink ) {

	const pts = [], find = p => { for ( let i = 0; i < pts.length; i ++ ) { const q = pts[ i ]; if ( Math.abs( q[ 0 ] - p[ 0 ] ) < 4e-4 && Math.abs( q[ 1 ] - p[ 1 ] ) < 4e-4 && Math.abs( q[ 2 ] - p[ 2 ] ) < 4e-4 ) return i; } return pts.push( p ) - 1; };
	const F = [];
	for ( const poly of polys ) { const id = poly.v.map( find ).filter( ( k, i, a ) => k !== a[ ( i + 1 ) % a.length ] ); if ( id.length > 2 ) F.push( { poly, id } ); }

	// corners of a neighbour that lie on an edge become corners of this face too
	if ( polys.length > 1 ) for ( const f of F ) {

		const id = [];
		for ( let i = 0; i < f.id.length; i ++ ) {

			const a = f.id[ i ], b = f.id[ ( i + 1 ) % f.id.length ], A = pts[ a ], d = sub( pts[ b ], A ), L = len( d ), on = []; id.push( a );
			const [ ax, ay, az ] = A, [ dx, dy, dz ] = d, s = 1 / ( L * L );
			for ( let k = 0; k < pts.length; k ++ ) { const p = pts[ k ], x = p[ 0 ] - ax, y = p[ 1 ] - ay, z = p[ 2 ] - az, t = ( x * dx + y * dy + z * dz ) * s; if ( t <= 0 || t >= 1 ) continue; const u = x - dx * t, v = y - dy * t, w = z - dz * t; if ( u * u + v * v + w * w < 6.4e-7 && k !== a && k !== b ) on.push( [ t, k ] ); }
			on.sort( ( x, y ) => x[ 0 ] - y[ 0 ] ); for ( const [ , k ] of on ) id.push( k );

		}

		f.id = id;

	}

	const edges = new Map(), N = pts.length, soft = Math.cos( smooth * Math.PI / 180 );
	for ( const f of F ) { f.v = f.id.map( k => pts[ k ] ); f.n = unit( areaNormal( f.v ) ); f.id.forEach( ( a, i ) => { edges.set( a * N + f.id[ ( i + 1 ) % f.id.length ], [ f, i ] ); } ); }

	// how far every edge of every face steps back
	for ( const f of F ) {

		const n = f.v.length; f.u = []; f.m = []; f.d = []; f.mate = []; f.out = []; f.round = [];
		for ( let i = 0; i < n; i ++ ) {

			const A = f.v[ i ], B = f.v[ ( i + 1 ) % n ], u = unit( sub( B, A ) ), m = cross( f.n, u ), q = edges.get( f.id[ ( i + 1 ) % n ] * N + f.id[ i ] ); f.u.push( u ); f.m.push( m );
			let d = 0, outside = true, round = false;
			if ( q && q[ 0 ] !== f ) {

				const c = dot( f.n, q[ 0 ].n ); let far = 0, low = 0; for ( const p of f.v ) far = Math.max( far, dot( sub( p, A ), m ) ); for ( const p of q[ 0 ].v ) low = Math.min( low, dot( sub( p, A ), f.n ) );
				outside = low < - 1e-5; if ( c < 0.9997 ) { if ( c > soft ) round = true; else d = Math.min( bevel, far * 0.34 ); }

			}

			f.mate.push( q && q[ 0 ] !== f ? q : null ); f.d.push( d ); f.out.push( outside ); f.round.push( round );

		}

	}

	// stepped-back corners
	for ( const f of F ) {

		const n = f.v.length; f.p = [];
		for ( let i = 0; i < n; i ++ ) {

			const j = ( i + n - 1 ) % n, m1 = f.m[ j ], m2 = f.m[ i ], d1 = f.d[ j ], d2 = f.d[ i ], k = dot( m1, m2 ), det = 1 - k * k; let x;
			if ( det < 1e-3 ) x = mul( m2, Math.max( d1, d2 ) ); else { x = add( mul( m1, ( d1 - k * d2 ) / det ), mul( m2, ( d2 - k * d1 ) / det ) ); const l = len( x ), top = 5 * Math.max( d1, d2 ); if ( l > top && l > 0 ) x = mul( x, top / l ); }
			f.p.push( add( f.v[ i ], x ) );

		}

	}

	// two faces in one plane stay joined where a bevel ends between them
	for ( let k = 0; k < 2; k ++ ) for ( const f of F ) f.mate.forEach( ( q, i ) => {

		if ( ! q || f.d[ i ] > 0 || f.round[ i ] || dot( f.n, q[ 0 ].n ) < 0.9997 ) return; const [ g, j ] = q, n = f.p.length, m = g.p.length;
		for ( const [ a, b ] of [ [ i, ( j + 1 ) % m ], [ ( i + 1 ) % n, j ] ] ) f.p[ a ] = g.p[ b ] = mix( f.p[ a ], g.p[ b ], 0.5 );

	} );

	const curved = smooth > 0 && F.some( f => f.round.includes( true ) );
	const cornerNormal = ( f, i ) => { const n = f.v.length, j = ( i + n - 1 ) % n; let s = f.n; if ( f.round[ i ] ) s = add( s, f.mate[ i ][ 0 ].n ); if ( f.round[ j ] ) s = add( s, f.mate[ j ][ 0 ].n ); return unit( s ); };
	const axesOf = n => { const x = Math.abs( n[ 0 ] ), y = Math.abs( n[ 1 ] ), z = Math.abs( n[ 2 ] ); return x >= y && x >= z ? [ 1, 2 ] : y >= z ? [ 0, 2 ] : [ 0, 1 ]; };

	for ( const f of F ) {

		if ( begin ) begin( f.poly );
		const n = f.p.length, plain = ! f.round.includes( true ); f.ax = axesOf( f.n ); f.cut = cell > 0 && plain;
		const convex = f.p.every( ( _, i ) => dot( cross( f.u[ i ], f.u[ ( i + 1 ) % n ] ), f.n ) > - 1e-4 );
		let parts = convex ? [ f.p ] : earcut( f.p, f.n ).map( t => t.map( k => f.p[ k ] ) );
		if ( f.cut ) for ( const ax of f.ax ) { let lo = Infinity, hi = - Infinity; for ( const p of f.p ) { lo = Math.min( lo, p[ ax ] ); hi = Math.max( hi, p[ ax ] ); } for ( const at of planes( lo, hi, cell ) ) { const next = []; for ( const q of parts ) next.push( ...split( q, ax, at ) ); parts = next; } }
		const seen = new Map(), inner = parts.length > 2, put = p => {

			const key = \`\${ Math.round( p[ 0 ] * 2e4 ) },\${ Math.round( p[ 1 ] * 2e4 ) },\${ Math.round( p[ 2 ] * 2e4 ) }\`; let k = seen.get( key ); if ( k !== undefined ) return k;
			let wear = 0, grime = 0; for ( let i = 0; i < n; i ++ ) if ( f.mate[ i ] && dot( f.n, f.mate[ i ][ 0 ].n ) < 0.98 && Math.abs( dot( sub( p, f.p[ i ] ), f.m[ i ] ) ) < 1e-4 ) { if ( f.out[ i ] ) wear = inner ? 0.9 : 0.35; else grime = inner ? 0.9 : 0.5; }
			let nrm = f.n; if ( curved && ! plain ) { const c = f.p.findIndex( q => len( sub( q, p ) ) < 1e-5 ); if ( c >= 0 ) nrm = cornerNormal( f, c ); }
			k = sink.v( p, nrm, wear, grime ); seen.set( key, k ); return k;

		};
		// fans start at the corner that gives the fattest triangles
		for ( const q of parts ) { const id = q.map( put ); if ( id.length === 4 && len( sub( q[ 0 ], q[ 2 ] ) ) > len( sub( q[ 1 ], q[ 3 ] ) ) ) id.push( id.shift() ); for ( let i = 1; i + 1 < id.length; i ++ ) sink.t( id[ 0 ], id[ i ], id[ i + 1 ] ); }

	}

	if ( ! ( bevel > 0 ) ) return;
	// points along the stepped-back edge i of face f, cut where the grid cuts the face
	const line = ( f, i ) => { const a = f.p[ i ], b = f.p[ ( i + 1 ) % f.p.length ], t = [ 0, 1 ]; if ( f.cut ) for ( const ax of f.ax ) if ( Math.abs( b[ ax ] - a[ ax ] ) > 1e-6 ) for ( const at of planes( Math.min( a[ ax ], b[ ax ] ), Math.max( a[ ax ], b[ ax ] ), cell ) ) t.push( ( at - a[ ax ] ) / ( b[ ax ] - a[ ax ] ) ); t.sort( ( x, y ) => x - y ); return t.filter( ( x, k ) => k === 0 || x - t[ k - 1 ] > 1e-6 ).map( x => [ x, mix( a, b, x ) ] ); };
	for ( const f of F ) for ( let i = 0; i < f.v.length; i ++ ) {

		const q = f.mate[ i ]; if ( ! q || f.d[ i ] === 0 || f.id[ i ] > f.id[ ( i + 1 ) % f.v.length ] ) continue;
		if ( begin ) begin( f.poly );
		const [ g, j ] = q, wear = f.out[ i ] ? 1 : 0, grime = f.out[ i ] ? 0 : 1, A = line( f, i ), B = line( g, j ).reverse().map( ( [ t, p ] ) => [ 1 - t, p ] );
		const a = A.map( e => sink.v( e[ 1 ], f.n, wear, grime ) ), b = B.map( e => sink.v( e[ 1 ], g.n, wear, grime ) ); let x = 0, y = 0;
		while ( x < a.length - 1 || y < b.length - 1 ) if ( y === b.length - 1 || x < a.length - 1 && A[ x + 1 ][ 0 ] < B[ y + 1 ][ 0 ] ) { sink.t( a[ x ], b[ y ], a[ x + 1 ] ); x ++; } else { sink.t( a[ x ], b[ y ], b[ y + 1 ] ); y ++; }

	}

	// the little facet left at each corner
	const at = new Map(); for ( const f of F ) f.id.forEach( ( k, i ) => { if ( ! at.has( k ) ) at.set( k, [] ); at.get( k ).push( [ f.p[ i ], f.n, f ] ); } );
	for ( const list of at.values() ) {

		const u = list.filter( ( e, i ) => list.findIndex( q => len( sub( q[ 0 ], e[ 0 ] ) ) < 2e-5 ) === i ); if ( u.length < 3 ) continue;
		let c = [ 0, 0, 0 ], n = [ 0, 0, 0 ]; for ( const e of u ) { c = mad( c, e[ 0 ], 1 / u.length ); n = add( n, e[ 1 ] ); } n = unit( n ); const s = side( n ), t = cross( n, s );
		u.sort( ( p, q ) => Math.atan2( dot( sub( p[ 0 ], c ), t ), dot( sub( p[ 0 ], c ), s ) ) - Math.atan2( dot( sub( q[ 0 ], c ), t ), dot( sub( q[ 0 ], c ), s ) ) );
		if ( begin ) begin( u[ 0 ][ 2 ].poly );
		const id = u.map( e => sink.v( e[ 0 ], e[ 1 ], 1, 0 ) ); for ( let i = 1; i + 1 < id.length; i ++ ) sink.t( id[ 0 ], id[ i ], id[ i + 1 ] );

	}

}

/** Faces of an axis-aligned box. open: names of faces to leave out ( left right bottom top front rear ). */
export function boxPolys( lo, hi, open = [] ) {

	const [ x0, y0, z0 ] = lo, [ x1, y1, z1 ] = hi, all = {
		left: [ [ x0, y0, z0 ], [ x0, y0, z1 ], [ x0, y1, z1 ], [ x0, y1, z0 ] ], right: [ [ x1, y0, z1 ], [ x1, y0, z0 ], [ x1, y1, z0 ], [ x1, y1, z1 ] ],
		bottom: [ [ x0, y0, z0 ], [ x1, y0, z0 ], [ x1, y0, z1 ], [ x0, y0, z1 ] ], top: [ [ x0, y1, z1 ], [ x1, y1, z1 ], [ x1, y1, z0 ], [ x0, y1, z0 ] ],
		front: [ [ x1, y0, z0 ], [ x0, y0, z0 ], [ x0, y1, z0 ], [ x1, y1, z0 ] ], rear: [ [ x0, y0, z1 ], [ x1, y0, z1 ], [ x1, y1, z1 ], [ x0, y1, z1 ] ]
	};
	return Object.keys( all ).filter( k => ! open.includes( k ) ).map( k => ( { v: all[ k ], face: k } ) );

}

/** Faces of a prism. axis 'x': outline points are [ z, y ], 'y': [ x, z ], 'z': [ x, y ]; it runs from a to b along the axis. */
export function prismPolys( axis, outline, a, b, open = [] ) {

	const at = axis === 'x' ? ( p, s ) => [ s, p[ 1 ], p[ 0 ] ] : axis === 'y' ? ( p, s ) => [ p[ 0 ], s, p[ 1 ] ] : ( p, s ) => [ p[ 0 ], p[ 1 ], s ];
	if ( a > b ) [ a, b ] = [ b, a ];
	let o = outline; const k = axis === 'x' ? 0 : axis === 'y' ? 1 : 2; if ( areaNormal( o.map( p => at( p, b ) ) )[ k ] < 0 ) o = o.slice().reverse();
	const out = []; if ( ! open.includes( 'hi' ) ) out.push( { v: o.map( p => at( p, b ) ), face: 'hi' } ); if ( ! open.includes( 'lo' ) ) out.push( { v: o.map( p => at( p, a ) ).reverse(), face: 'lo' } );
	for ( let i = 0; i < o.length; i ++ ) { const p = o[ i ], q = o[ ( i + 1 ) % o.length ]; out.push( { v: [ at( p, a ), at( q, a ), at( q, b ), at( p, b ) ], face: 'side' + i } ); }
	return out;

}

/** Slab: a polygon with thickness t towards its back. */
export function platePolys( v, t ) {

	const n = unit( areaNormal( v ) ), w = v.map( p => mad( p, n, - t ) ), out = [ { v, face: 'front' }, { v: w.slice().reverse(), face: 'back' } ];
	for ( let i = 0; i < v.length; i ++ ) { const j = ( i + 1 ) % v.length; out.push( { v: [ v[ j ], v[ i ], w[ i ], w[ j ] ], face: 'edge' + i } ); }
	return out;

}

// ---------------------------------------------------------------- round things

/**
 * Body of revolution about the z axis. profile: [ [ z, radius ] .. ] in the order that keeps the outside on the left hand when z grows towards the viewer:
 * simply list it from the rear ( large z ) to the front, or the other way round with \`inside\` for a bore. A disc has no such order: say with \`face\` = 1 or -1 which way along the
 * axis it looks. Corners sharper than \`crease\` degrees stay hard.
 */
export function lathe( profile, { seg = 16, crease = 32, cell = 0, inside = false, face = 0, from = 0, to = Math.PI * 2 }, sink ) {

	const P = []; for ( let i = 0; i < profile.length; i ++ ) { const a = profile[ i ], b = profile[ i + 1 ]; P.push( a ); if ( b && cell > 0 ) { const n = Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / cell ); for ( let k = 1; k < n; k ++ ) P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k / n, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k / n ] ); } }
	const grow = P[ P.length - 1 ][ 0 ] > P[ 0 ][ 0 ] || P[ P.length - 1 ][ 0 ] === P[ 0 ][ 0 ] && P[ P.length - 1 ][ 1 ] < P[ 0 ][ 1 ], s = face ? face * Math.sign( P.reduce( ( sum, p, i ) => i ? sum + P[ i - 1 ][ 1 ] ** 2 - p[ 1 ] ** 2 : 0, 0 ) || 1 ) : ( grow ? 1 : - 1 ) * ( inside ? - 1 : 1 );
	// normal of each stretch in ( z, r ): out of the body
	const N = []; for ( let i = 0; i + 1 < P.length; i ++ ) { const dz = P[ i + 1 ][ 0 ] - P[ i ][ 0 ], dr = P[ i + 1 ][ 1 ] - P[ i ][ 1 ], l = Math.hypot( dz, dr ) || 1; N.push( [ - dr / l * s, dz / l * s ] ); }
	const hard = Math.cos( crease * Math.PI / 180 ), full = Math.abs( to - from - Math.PI * 2 ) < 1e-6;
	const ring = ( [ z, r ], n, wear ) => { const id = []; for ( let k = 0; k <= seg; k ++ ) { if ( k === seg && full ) { id.push( id[ 0 ] ); break; } const t = from + ( to - from ) * k / seg, c = Math.cos( t ), q = Math.sin( t ); id.push( sink.v( [ r * c, r * q, z ], [ n[ 1 ] * c, n[ 1 ] * q, n[ 0 ] ], wear, 0 ) ); } return id; };
	const joint = i => { if ( i <= 0 || i >= N.length ) return null; const d = N[ i - 1 ][ 0 ] * N[ i ][ 0 ] + N[ i - 1 ][ 1 ] * N[ i ][ 1 ]; if ( d < hard ) return null; const x = N[ i - 1 ][ 0 ] + N[ i ][ 0 ], y = N[ i - 1 ][ 1 ] + N[ i ][ 1 ], l = Math.hypot( x, y ); return [ x / l, y / l ]; };
	const edge = i => { if ( i <= 0 || i >= N.length || joint( i ) ) return 0; return ( N[ i - 1 ][ 0 ] * N[ i ][ 1 ] - N[ i - 1 ][ 1 ] * N[ i ][ 0 ] ) * s < 0 === ! inside ? 1 : 0; };
	let last = null;
	for ( let i = 0; i < N.length; i ++ ) {

		if ( Math.hypot( P[ i + 1 ][ 0 ] - P[ i ][ 0 ], P[ i + 1 ][ 1 ] - P[ i ][ 1 ] ) < 1e-6 ) { last = null; continue; }
		const a = last && joint( i ) ? last : ring( P[ i ], joint( i ) || N[ i ], edge( i ) ), b = ring( P[ i + 1 ], joint( i + 1 ) || N[ i ], edge( i + 1 ) ); last = b;
		for ( let k = 0; k < seg; k ++ ) { const flip = s > 0; if ( P[ i ][ 1 ] > 1e-6 ) flip ? sink.t( a[ k ], a[ k + 1 ], b[ k ] ) : sink.t( a[ k ], b[ k ], a[ k + 1 ] ); if ( P[ i + 1 ][ 1 ] > 1e-6 ) flip ? sink.t( a[ k + 1 ], b[ k + 1 ], b[ k ] ) : sink.t( a[ k + 1 ], b[ k ], b[ k + 1 ] ); }

	}

}

/** Round corners of a polyline: every inner point becomes an arc of radius r in \`n\` steps. */
export function bend( pts, r, n = 4 ) {

	const out = [ pts[ 0 ] ];
	for ( let i = 1; i + 1 < pts.length; i ++ ) {

		const p = pts[ i ], a = sub( pts[ i - 1 ], p ), b = sub( pts[ i + 1 ], p ), la = len( a ), lb = len( b ), d = Math.min( r, la * 0.48, lb * 0.48 ), s = mad( p, a, d / la ), e = mad( p, b, d / lb );
		for ( let k = 0; k <= n; k ++ ) { const t = k / n; out.push( mix( mix( s, p, t ), mix( p, e, t ), t ) ); }

	}

	out.push( pts[ pts.length - 1 ] ); return out;

}

/** Round bar, hose, cable or antenna along a polyline. r: radius or radius( t ) for t = 0..1 along the points. flat: turn the section so that its faces, not its corners, look along the axes. */
export function tube( pts, r, { seg = 6, closed = false, cap = true, flat = false }, sink ) {

	const n = pts.length, R = typeof r === 'function' ? r : () => r, dir = [], ring = [], ids = []; for ( let i = 0; i < n; i ++ ) dir.push( unit( sub( pts[ closed ? ( i + 1 ) % n : Math.min( n - 1, i + 1 ) ], pts[ closed ? ( i + n - 1 ) % n : Math.max( 0, i - 1 ) ] ) ) );
	let s = side( dir[ 0 ] );
	for ( let i = 0; i < n; i ++ ) {

		const d = dir[ i ]; s = unit( mad( s, d, - dot( s, d ) ) ); const t = cross( d, s ), miter = i > 0 ? 1 / Math.max( 0.5, dot( unit( sub( pts[ i ], pts[ i - 1 ] ) ), d ) ) : 1, q = R( n > 1 ? i / ( n - 1 ) : 0 ) * miter, p = [], id = [];
		for ( let k = 0; k < seg; k ++ ) { const w = ( k + ( flat ? 0.5 : 0 ) ) / seg * Math.PI * 2, m = add( mul( s, Math.cos( w ) ), mul( t, Math.sin( w ) ) ); p.push( mad( pts[ i ], m, q ) ); id.push( sink.v( p[ k ], m, 0.25, 0 ) ); }
		ring.push( p ); ids.push( id );

	}

	for ( let i = 0; i + ( closed ? 0 : 1 ) < n; i ++ ) { const a = ids[ i ], b = ids[ ( i + 1 ) % n ]; for ( let k = 0; k < seg; k ++ ) { const l = ( k + 1 ) % seg; sink.t( a[ k ], a[ l ], b[ l ] ); sink.t( a[ k ], b[ l ], b[ k ] ); } }
	if ( cap && ! closed ) for ( const [ i, sg ] of [ [ 0, - 1 ], [ n - 1, 1 ] ] ) { const m = mul( dir[ i ], sg ), c = ring[ i ].map( p => sink.v( p, m, 0.8, 0 ) ); for ( let k = 1; k + 1 < seg; k ++ ) if ( sg > 0 ) sink.t( c[ 0 ], c[ k ], c[ k + 1 ] ); else sink.t( c[ 0 ], c[ k + 1 ], c[ k ] ); }

}

/** Smooth surface through a grid of points: g[ i ][ j ]; outside = du x dv. wrapU / wrapV close it. Normals are averaged, breaks sharper than \`crease\` degrees are kept along j only by repeating a row. */
export function sheet( g, { wrapU = false, wrapV = false, double = false }, sink ) {

	const nu = g.length, nv = g[ 0 ].length, at = ( i, j ) => g[ wrapU ? ( i + nu ) % nu : clamp( i, 0, nu - 1 ) ][ wrapV ? ( j + nv ) % nv : clamp( j, 0, nv - 1 ) ], id = [], back = [];
	for ( let i = 0; i < nu; i ++ ) { id.push( [] ); back.push( [] ); for ( let j = 0; j < nv; j ++ ) { let n = cross( sub( at( i + 1, j ), at( i - 1, j ) ), sub( at( i, j + 1 ), at( i, j - 1 ) ) ); if ( len( n ) < 1e-12 ) { const o = i < nu / 2 ? 1 : - 1; n = cross( sub( at( i + o, j ), at( i, j ) ), sub( at( i + o, j + 1 ), at( i + o, j - 1 ) ) ); if ( o < 0 ) n = mul( n, - 1 ); } n = unit( n ); id[ i ].push( sink.v( g[ i ][ j ], n, 0.1, 0 ) ); if ( double ) back[ i ].push( sink.v( mad( g[ i ][ j ], n, - 0.0015 ), mul( n, - 1 ), 0.1, 0 ) ); } }
	const quad = ( q, i, j, flip ) => { const i1 = ( i + 1 ) % nu, j1 = ( j + 1 ) % nv, a = q[ i ][ j ], b = q[ i1 ][ j ], c = q[ i1 ][ j1 ], d = q[ i ][ j1 ]; if ( flip ) { sink.t( a, c, b ); sink.t( a, d, c ); } else { sink.t( a, b, c ); sink.t( a, c, d ); } };
	for ( let i = 0; i + ( wrapU ? 0 : 1 ) < nu; i ++ ) for ( let j = 0; j + ( wrapV ? 0 : 1 ) < nv; j ++ ) { quad( id, i, j, false ); if ( double ) quad( back, i, j, true ); }

}

/** Repeatable noise for the modellers: -1..1 at an integer lattice, blended. */
export function wobble( x, y = 0, z = 0 ) {

	const h = ( i, j, k ) => { let n = i * 374761393 + j * 668265263 + k * 1274126177 | 0; n = Math.imul( n ^ n >>> 13, 1274126177 ); return ( ( n ^ n >>> 16 ) >>> 0 ) / 2147483648 - 1; };
	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z ), f = t => t * t * ( 3 - 2 * t ), u = f( x - i ), v = f( y - j ), w = f( z - k ), m = ( a, b, t ) => a + ( b - a ) * t;
	return m( m( m( h( i, j, k ), h( i + 1, j, k ), u ), m( h( i, j + 1, k ), h( i + 1, j + 1, k ), u ), v ), m( m( h( i, j, k + 1 ), h( i + 1, j, k + 1 ), u ), m( h( i, j + 1, k + 1 ), h( i + 1, j + 1, k + 1 ), u ), v ), w );

}

// ---------------------------------------------------------------- cross sections of aircraft, the same outlines src/sim/vehicles/kit-air.js makes its plates from: { z, pts } for kit.tubular()

/** On the centre line: half width w, top and bottom, corner cuts as a share of w. Facets: 0 upper right corner, 1 right side, 2 lower right corner, 3 bottom, 4 5 6 the same on the left, 7 top. */
export function octagon( z, w, top, bottom, upper = 0.45, lower = upper ) { const t = Math.min( upper * w, ( top - bottom ) * 0.48 ), b = Math.min( lower * w, ( top - bottom ) * 0.48 ), half = [ [ w - t, top ], [ w, top - t ], [ w, bottom + b ], [ w - b, bottom ] ]; return { z, pts: [ ...half, ...half.map( p => [ - p[ 0 ], p[ 1 ] ] ).reverse() ] }; }
/** Off the centre line: middle x, y, half width, half height, corner cut as a share of the smaller one. Facets as in octagon(): 0 upper right corner, 1 right side, 2 lower right corner, 3 bottom, 4 5 6 the same on the left, 7 top. */
export function ringAt( z, x, y, w, h = w, k = 0.586 ) { const c = k * Math.min( w, h ); return { z, pts: c > 0 ? [ [ x + w - c, y + h ], [ x + w, y + h - c ], [ x + w, y - h + c ], [ x + w - c, y - h ], [ x - w + c, y - h ], [ x - w, y - h + c ], [ x - w, y + h - c ], [ x - w + c, y + h ] ] : [ [ x + w, y + h ], [ x + w, y - h ], [ x - w, y - h ], [ x - w, y + h ] ] }; }

/** Half thickness of an aerofoil at the chord share x, as a share of the thickness. lens: pointed at both ends. */
export const foilShape = ( x, lens ) => lens ? 0.5 * Math.min( ( x / 0.4 ) ** 0.72, ( ( 1 - x ) / 0.6 ) ** 0.9 ) + 0.004 : 2.6 * ( 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4 );
/** Rib of a wing, fin or tail plane from a row of the definition, [ x, y, s of the leading edge, chord ] and the \`t\` that stands behind the rows. */
export const rib = ( [ x, y, s, chord ], thick ) => ( { at: [ x, y, s ], chord, thick } );
/** Root and tip of a wing, tail plane or fin of a definition ( \`id\` in its surface() call ) as ribs in the drawing frame, right side: a model that takes them follows the definition when that is corrected. */
export const ribsOf = ( def, id, y0, s0 ) => [ 'root', 'tip' ].map( end => { const v = def.armor.find( p => p.id === \`\${ id }_\${ end }\` || p.id === \`\${ id }_\${ end }r\` ).verts.slice().sort( ( a, b ) => a[ 2 ] - b[ 2 ] ), nose = v[ 0 ], chord = v[ v.length - 1 ][ 2 ] - nose[ 2 ], wide = k => Math.max( ...v.map( p => p[ k ] ) ) - Math.min( ...v.map( p => p[ k ] ) ); return rib( [ nose[ 0 ], nose[ 1 ] + y0, nose[ 2 ] + s0, chord ], Math.max( wide( 0 ), wide( 1 ) ) / chord ); } );
/** Rib between two ribs { at: leading edge, chord, thick }. */
export const ribBetween = ( a, b, t ) => ( { at: mix( a.at, b.at, t ), chord: a.chord + ( b.chord - a.chord ) * t, thick: a.thick + ( b.thick - a.thick ) * t } );
/** Point on a wing between two ribs: v 0..1 from a to b, x chord share, face 1 ( the side \`up\` points to ) or - 1. The function kit.foil() draws, for seams, lights and rivets on it. */
export function foilPoint( a, b, v, x, face, { up = [ 0, 1, 0 ], lens = false, camber = 0 } = {} ) { const d = unit( sub( b.at, a.at ) ), n = unit( mad( up, d, - dot( up, d ) ) ), r = ribBetween( a, b, v ), y = r.chord * ( foilShape( x, lens ) * r.thick * face + camber * 4 * x * ( 1 - x ) ); return [ r.at[ 0 ] + n[ 0 ] * y, r.at[ 1 ] + n[ 1 ] * y, r.at[ 2 ] + n[ 2 ] * y + x * r.chord ]; }
`;export{e as default};