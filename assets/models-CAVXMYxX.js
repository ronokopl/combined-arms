var e=`// Builds the model of every vehicle type and packs all of them into one vertex and one index buffer. The modelling is plain JS, so it runs in workers: the page stays alive and
// thirteen types take the time of the slowest few. Finished models stay in the browser's database and are only built again when their code or their definition has changed.
import { ModelKit, Palette, LODS, FLAG, KIND } from './kit.js';
import { Belt } from './tracks.js';
import * as plates from './plates.js';

/** <id>.js next to this file is the model of that vehicle; types without one are drawn from their armour plates. */
const OWN = import.meta.glob( [ './m1a2.js', './leo2a6.js', './m2a3.js', './gepard.js', './ah64d.js', './ah6m.js', './a10c.js', './f16c.js', './f15e.js', './t90m.js', './t72b3.js', './bmp2.js', './bmp3.js', './bmpt.js', './tunguska.js', './cv90.js', './mi28n.js', './mi24v.js', './ka52.js', './su25.js', './su25sm3.js', './su27.js', './su34.js' ] );
/** Every file of this folder as text: what a stored model is checked against. A glob leaves out the file it stands in. */
const SOURCE = { ...import.meta.glob( './*.js', { query: '?raw', import: 'default' } ), './models.js': async () => ( await import( './models.js?raw' ) ).default };
const WORKERS = 8, IMPORT = /(?:^(?:import|export|\\})[^'"\\n]*?\\bfrom\\s*|^import\\s*|\\bimport\\s*\\(\\s*)['"]([^'"\\n]+)['"]/gm;

/** Model of one definition as plain data. A model file that fails is reported and replaced by the plates, so a broken file never stops the game. def.build, if present, goes before the file. */
export async function buildModel( def, own = def.build ? async () => def : OWN[ \`./\${ def.id }.js\` ] ) {

	const palette = new Palette(), make = build => { const kit = new ModelKit( def, palette ); build( def, kit ); return kit.finish(); };
	let k = null, failed = false; if ( own ) try { k = make( ( await own() ).build ); } catch ( e ) { failed = true; console.error( \`vehicles: \${ def.id }.js failed, drawing its plates.\`, e ); }
	return Object.assign( pack( def, k ?? make( plates.build ), palette ), { failed } );

}

/** Hull box of a ground vehicle over its running gear; a plain guess for an aircraft without shapes of its own. */
function shadesOf( def ) { const d = def.dims || {}, w = d.width, l = d.hullLength || d.length; if ( ! w || ! l ) return []; if ( ! def.air ) return [ { x: 0, z: 0, hw: w / 2 - 0.05, hl: l / 2 - 0.15, y0: d.clearance ?? 0.45, y1: d.hullHeight ?? 1.5 } ]; const low = Math.min( 0, ...( def.wheels || [] ).map( q => q.y - q.r ) ); return [ { x: 0, z: 0, hw: l * 0.055, hl: l * 0.42, y0: low + 1, y1: low + 2.4 } ]; }
/** Moves the triangles of clear glass behind all others and returns the number of indices before them. */
function panesLast( idx, count, a, pane ) { if ( ! pane.includes( true ) ) return count; const solid = [], clear = []; for ( let t = 0; t < count; t += 3 ) ( pane[ a[ idx[ t ] * 4 + 1 ] ] ? clear : solid ).push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] ); idx.set( solid ); idx.set( clear, solid.length ); return solid.length; }

/** Trims the arrays, puts the track links in their places and measures the body. */
export function pack( def, k, palette ) {

	const m = { id: def.id, bones: k.bones, frames: k.frames, era: k.era, options: k.options, tracks: k.tracks, fans: k.fans, flames: k.flames, shades: k.shades.length ? k.shades : shadesOf( def ), stumps: k.stumps || [], fits: k.fits || [], stores: k.stores || [], parts: k.parts || [], triangles: k.triangles, rows: palette.rows, rest: null }, pane = palette.rows.map( r => r.kind === KIND.PANE );
	if ( k.tracks ) { m.rest = new Float32Array( k.tracks.count * 8 ); for ( const s of [ 0, 1 ] ) new Belt( def, s ? 1 : - 1, k.tracks ).solve( null, 0, m.rest, s * k.tracks.count * 4 ); }
	const lo = [ 1e9, 1e9, 1e9 ], hi = [ - 1e9, - 1e9, - 1e9 ]; let radius = 0;
	m.lods = k.lods.map( ( { n, i, pos, nrm, a, b, c, ao, idx }, level ) => {

		// pose for the occlusion bake: xyz and the fixed shade, -1 = to be worked out, -2 = the same for parts that throw none, -3 - n = the same for piece n, which can come off
		const at = new Float32Array( n * 4 ), up = new Int8Array( n * 4 ), { rest } = m;
		for ( let v = 0; v < n; v ++ ) {

			const v3 = v * 3, v4 = v * 4, x = pos[ v3 ]; let y = pos[ v3 + 1 ], z = pos[ v3 + 2 ], ny = nrm[ v4 + 1 ], nz = nrm[ v4 + 2 ];
			if ( a[ v4 + 3 ] & FLAG.LINK ) { const q = a[ v4 + 2 ] * 4, C = rest[ q + 2 ], S = rest[ q + 3 ], ly = y, lz = z, my = ny, mz = nz; y = rest[ q ] + ly * C + lz * S; z = rest[ q + 1 ] - ly * S + lz * C; ny = my * C + mz * S; nz = mz * C - my * S; }
			else if ( level === 1 ) { if ( x < lo[ 0 ] ) lo[ 0 ] = x; if ( y < lo[ 1 ] ) lo[ 1 ] = y; if ( z < lo[ 2 ] ) lo[ 2 ] = z; if ( x > hi[ 0 ] ) hi[ 0 ] = x; if ( y > hi[ 1 ] ) hi[ 1 ] = y; if ( z > hi[ 2 ] ) hi[ 2 ] = z; radius = Math.max( radius, Math.sqrt( x * x + ( y - 1 ) * ( y - 1 ) + z * z ) ); }
			at[ v4 ] = x; at[ v4 + 1 ] = y; at[ v4 + 2 ] = z; at[ v4 + 3 ] = ao[ v ] < 0 && k.guests.has( a[ v4 + 2 ] ) && ! ( a[ v4 + 3 ] & FLAG.LINK ) ? - 2 : ao[ v ] < 0 && ! ( a[ v4 + 3 ] & FLAG.LINK ) && m.bones[ a[ v4 ] ]?.piece >= 0 ? - 3 - m.bones[ a[ v4 ] ].piece : ao[ v ]; up[ v4 ] = nrm[ v4 ]; up[ v4 + 1 ] = ny; up[ v4 + 2 ] = nz;

		}
		return { n, i, solid: panesLast( idx, i, a, pane ), pos: pos.slice( 0, n * 3 ), nrm: nrm.slice( 0, n * 4 ), a: a.slice( 0, n * 4 ), b: b.slice( 0, n * 4 ), c: c.slice( 0, n * 4 ), idx: idx.slice( 0, i ), at, up };

	} );
	m.lo = lo; m.hi = hi; m.radius = radius; return m;

}

// ---------------------------------------------------------------- finished models in the browser's database

/**
 * Fingerprint of everything a model is made from: the text of this file, of the model file and of whatever they import from this folder, and the definition. So any edit leads to a new
 * build without anybody raising a version number. null = not to be stored: the code reaches outside the folder, where it cannot be followed. A model may import its own
 * definition, or that of the type it is a version of ( def.kin, whose plates and modules it carries ): that is part of the fingerprint anyway.
 */
export async function keyOf( def ) {

	const seen = new Map(), todo = [ 'models' ]; if ( OWN[ \`./\${ def.id }.js\` ] ) todo.push( def.id );
	while ( todo.length ) {

		const name = todo.pop(); if ( seen.has( name ) ) continue; const get = SOURCE[ \`./\${ name }.js\` ]; if ( ! get ) return null; const text = await get(); seen.set( name, text );
		for ( const [ , path ] of text.matchAll( IMPORT ) ) { if ( path === \`../../sim/vehicles/defs/\${ def.id }.js\` || def.kin && path === \`../../sim/vehicles/defs/\${ def.kin }.js\` ) continue; const near = /^\\.\\/([\\w-]+)\\.js(?:\\?raw)?$/.exec( path ); if ( ! near ) return null; todo.push( near[ 1 ] ); }

	}
	let a = 0xdeadbeef, b = 0x41c6ce57; const eat = s => { for ( let i = 0; i < s.length; i ++ ) { const c = s.charCodeAt( i ); a = Math.imul( a ^ c, 2654435761 ); b = Math.imul( b ^ c, 1597334677 ) + ( a >>> 15 ) | 0; } };
	for ( const name of [ ...seen.keys() ].sort() ) eat( name + seen.get( name ) ); eat( JSON.stringify( def ) ); return \`\${ ( a >>> 0 ).toString( 36 ) }-\${ ( b >>> 0 ).toString( 36 ) }\`;

}

let base = null;
/** The database, or null where there is none ( private windows, full disk ): then everything is built every time. */
const open = () => base ??= new Promise( resolve => {

	if ( typeof indexedDB === 'undefined' ) return resolve( null ); const r = indexedDB.open( 'vehicle-models', 2 );
	r.onupgradeneeded = () => { for ( const t of [ ...r.result.objectStoreNames ] ) r.result.deleteObjectStore( t ); r.result.createObjectStore( 'keys' ); r.result.createObjectStore( 'models' ); }; r.onsuccess = () => resolve( r.result ); r.onerror = r.onblocked = () => resolve( null );

} );
const read = ( db, table, id ) => new Promise( resolve => { const r = db.transaction( table ).objectStore( table ).get( id ); r.onsuccess = () => resolve( r.result ); r.onerror = () => resolve( null ); } );
const isStored = async def => { const key = def.build ? null : await keyOf( def ), db = key && await open(); return { key, db: db && await read( db, 'keys', def.id ) === key ? db : null }; };
/** Puts a model in the place of the older one of its type. The arrays may be handed on as soon as the promise is there; \`written\` in it settles when the disk is done. */
export async function save( id, key, model ) {

	const db = await open(); if ( ! db ) return { written: null };
	return { written: new Promise( resolve => { const t = db.transaction( [ 'keys', 'models' ], 'readwrite' ); t.oncomplete = t.onerror = t.onabort = () => resolve(); t.objectStore( 'models' ).put( model, id ); t.objectStore( 'keys' ).put( key, id ); } ) };

}

// ---------------------------------------------------------------- all of them

const idle = [], hands = n => Math.min( WORKERS, n, Math.max( 2, ( navigator.hardwareConcurrency || 4 ) - 2 ) );
const hire = n => { while ( idle.length < n ) idle.push( new Worker( new URL( './build-worker.js', import.meta.url ), { type: 'module' } ) ); };
/** Workers take longest to start while the page is still loading its own modules. Called as early as possible, this starts them in time if any of these types will have to be built. */
export async function prepare( defs ) { if ( typeof Worker === 'undefined' ) return; const stale = ( await Promise.all( defs.map( isStored ) ) ).filter( s => ! s.db ).length; if ( stale > 1 ) hire( hands( stale ) ); }

/** Models of all definitions, in their order. */
async function buildEach( defs, progress, cache, stats ) {

	const out = new Array( defs.length ), keys = new Array( defs.length ), order = i => ( OWN[ \`./\${ defs[ i ].id }.js\` ] ? 2 : 0 ) + ( defs[ i ].sprocket ? 1 : 0 ); let done = 0;
	const finish = ( i, m ) => { out[ i ] = m; done ++; if ( progress ) progress( done / defs.length ); };
	if ( cache ) await Promise.all( defs.map( async ( d, i ) => { const { key, db } = await isStored( d ); keys[ i ] = key; const m = db && await read( db, 'models', d.id ); if ( m ) finish( i, m ); } ) ); stats.stored = done;
	// a definition that brings its own build function cannot be sent to a worker
	const left = defs.map( ( _, i ) => i ).filter( i => ! out[ i ] ).sort( ( a, b ) => order( b ) - order( a ) ), local = left.filter( i => defs[ i ].build ), away = left.filter( i => ! defs[ i ].build );
	const here = async list => { while ( list.length ) { const i = list.shift(); finish( i, await buildModel( defs[ i ] ) ); } };
	if ( typeof Worker === 'undefined' || away.length + idle.length < 2 ) { await here( left ); return out; }
	hire( hands( away.length ) );
	await Promise.all( [ here( local ), ...idle.splice( 0 ).map( w => new Promise( resolve => {

		let at = - 1; const next = () => { if ( away.length ) { at = away.shift(); w.postMessage( { def: defs[ at ], key: keys[ at ] } ); } else { w.postMessage( null ); resolve(); } };   // null: finish writing, then stop
		w.onmessage = ( { data } ) => { finish( at, data ); next(); };
		w.onerror = async e => { console.error( 'vehicles: build worker failed, building in the page.', e.message ); w.terminate(); if ( at >= 0 && ! out[ at ] ) away.unshift( at ); await here( away ); resolve(); };
		next();

	} ) ) ] );
	return out;

}

/** All types: { types: Map id -> model, palette, geometry arrays, at / up = rest pose for the occlusion bake }. progress( 0..1 ) is called after every type. cache = false builds everything anew and stores nothing. */
export async function buildAll( defs, progress = null, cache = true ) {

	const stats = {}, models = await buildEach( defs, progress, cache, stats ), palette = new Palette(), types = new Map(); let nv = 0, ni = 0; for ( const m of models ) for ( const l of m.lods ) { nv += l.n; ni += l.i; }
	const out = { types, palette, stored: stats.stored, vertices: nv, indices: ni, position: new Float32Array( nv * 3 ), normal: new Int8Array( nv * 4 ), a: new Uint8Array( nv * 4 ), b: new Uint8Array( nv * 4 ), c: new Uint8Array( nv * 4 ), index: new Uint32Array( ni ), at: new Float32Array( nv * 4 ), up: new Int8Array( nv * 4 ) }; let v = 0, i = 0;
	models.forEach( ( m, index ) => {

		const def = m.def = defs[ index ], first = palette.append( m.rows ); types.set( def.id, m ); m.index = index; m.surfaces = first; m.first = v; m.draw = []; m.belts = m.tracks ? [ new Belt( def, - 1, m.tracks ), new Belt( def, 1, m.tracks ) ] : null;
		for ( let l = 0; l < LODS; l ++ ) {

			const s = m.lods[ l ], a = s.a, x = out.index, y = s.idx; m.draw.push( { start: i, count: s.solid, clear: s.i - s.solid, tris: s.i / 3 } );
			out.position.set( s.pos, v * 3 ); out.normal.set( s.nrm, v * 4 ); out.a.set( a, v * 4 ); out.b.set( s.b, v * 4 ); out.c.set( s.c, v * 4 ); out.at.set( s.at, v * 4 ); out.up.set( s.up, v * 4 );
			for ( let k = 0; k < y.length; k ++ ) x[ i + k ] = y[ k ] + v; v += s.n; i += s.i;

		}
		m.count = v - m.first; m.lods = m.rows = null;

	} );
	return out;

}
`;export{e as default};