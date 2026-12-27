var e=`// How vehicles look: one node material for every part of every vehicle, plus the relief textures it needs, synthesised once on the GPU.
//
// Everything is painted in the REST POSE ( hull space, turret ahead ): dirt follows the height above the ground, camouflage runs on across
// gaps, and nothing swims when a turret turns. The colour node works out the whole surface and leaves the rest of it in properties for the later nodes.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, attribute, instanceIndex, vertexIndex, varyingProperty, property, positionPrevious, normalLocal, positionWorld, cameraPosition, cameraViewMatrix, uniform, float, int, uint, vec2, vec3, vec4, uvec2, storageTexture, textureStore, textureLoad, texture, hash, floor, fract, mod, mix, smoothstep, saturate, abs, min, max, sin, cos, pow, exp, clamp, length, dot, cross, step, sign, normalize, reflect, select, dFdx, dFdy, atan, round, sqrt, mrt, varying, Discard, screenUV, cameraNear, cameraFar, cameraProjectionMatrix, depthToViewZ, positionGeometry } from 'three/tsl';
import { env } from '../env.js';
import { setHeat, sunHeat, uAmbientHeat, uStoredHeat, uSkyChill } from '../heat.js';
import { applyAtmosphere, atmosphereAt } from '../atmosphere.js';
import { nir } from '../nir.js';
import { cloudShadowNode } from '../sky.js';
import { TEX, FLAG } from './kit.js';
import { SLOT, SLOTS, HOLES, FAN, SHADE, FLAME, WORDS } from './layout.js';

const SIZE = 512, LAYERS = 7;

// ---------------------------------------------------------------- textures

const cellHash = Fn( ( [ c, per, s ] ) => { const q = mod( c, per ).add( 0.5 ); return hash( uint( q.x ).add( uint( q.y ).mul( 2048 ) ).add( uint( s ).mul( 4194304 ) ) ); } ).setLayout( { name: 'vehCellHash', type: 'float', inputs: [ { name: 'c', type: 'vec2' }, { name: 'per', type: 'vec2' }, { name: 's', type: 'float' } ] } );
const gnoise = Fn( ( [ p, per, s ] ) => {

	const i = floor( p ).toVar(), f = p.sub( i ).toVar(), u = f.mul( f ).mul( f ).mul( f.mul( f.mul( 6 ).sub( 15 ) ).add( 10 ) ).toVar();
	const g = ( ox, oy ) => { const a = cellHash( i.add( vec2( ox, oy ) ), per, s ).mul( 6.2831853 ); return dot( vec2( cos( a ), sin( a ) ), f.sub( vec2( ox, oy ) ) ); };
	return mix( mix( g( 0, 0 ), g( 1, 0 ), u.x ), mix( g( 0, 1 ), g( 1, 1 ), u.x ), u.y ).mul( 1.5 );

} ).setLayout( { name: 'vehNoise', type: 'float', inputs: [ { name: 'p', type: 'vec2' }, { name: 'per', type: 'vec2' }, { name: 's', type: 'float' } ] } );
/** Periodic octaves over the tile, about -1..1. */
const fbm = ( p, n, s, oct = 4, gain = 0.5 ) => { let v = float( 0 ), a = 1, sum = 0; for ( let o = 0; o < oct; o ++ ) { const f = n * 2 ** o; v = v.add( gnoise( p.mul( f ), vec2( f, f ), float( s + o * 7 ) ).mul( a ) ); sum += a; a *= gain; } return v.div( sum * 0.62 ); };
/** Nearest and second nearest distance to scattered points, cell units. */
const cells = Fn( ( [ p, per, s ] ) => {

	const i = floor( p ).toVar(), f = p.sub( i ).toVar(), r = vec3( 9, 9, 0 ).toVar();
	for ( let y = - 1; y <= 1; y ++ ) for ( let x = - 1; x <= 1; x ++ ) { const c = i.add( vec2( x, y ) ), h1 = cellHash( c, per, s ).toVar(), h2 = cellHash( c, per, s.add( 1 ) ), d = length( vec2( x, y ).add( vec2( h1, h2 ) ).sub( f ) ).toVar(); If( d.lessThan( r.x ), () => { r.y.assign( r.x ); r.x.assign( d ); r.z.assign( h1 ); } ).ElseIf( d.lessThan( r.y ), () => { r.y.assign( d ); } ); }
	return r;

} ).setLayout( { name: 'vehCells', type: 'vec3', inputs: [ { name: 'p', type: 'vec2' }, { name: 'per', type: 'vec2' }, { name: 's', type: 'float' } ] } );
const spots = ( p, n, s ) => cells( p.mul( n ), vec2( n, n ), float( s ) );

/**
 * Riveted sheet metal of an aircraft: rows [ y, .. ] of panels, each row with its own joints [ x, .. ] in shares of the tile. Joints 6 mm wide, a line of flush rivets on both sides of them, sheets that bulge a
 * little between the frames and never quite match in tone.
 */
const SHEETS = [ [ 0, [ 0.08, 0.37, 0.71 ] ], [ 0.19, [ 0.22, 0.55, 0.9 ] ], [ 0.31, [ 0.02, 0.46 ] ], [ 0.56, [ 0.3, 0.62, 0.84 ] ], [ 0.79, [ 0.12, 0.5, 0.73 ] ] ], SHEET = 1.92;
const sheets = p => {

	const pitch = 1 / 64, off = ( v, to ) => abs( fract( v.sub( to ).add( 0.5 ) ).sub( 0.5 ) ).mul( SHEET ), beat = v => fract( v.div( pitch ) ).sub( 0.5 ).mul( pitch * SHEET ); let d = float( 9 ), rivet = float( 9 ), id = float( 0 );
	SHEETS.forEach( ( [ y0, xs ], j ) => {

		const inside = step( y0, p.y ).mul( step( p.y, SHEETS[ j + 1 ]?.[ 0 ] ?? 2 ) ), dy = off( p.y, y0 ); let n = float( 0 );
		d = min( d, dy ); rivet = min( rivet, length( vec2( beat( p.x ), dy.sub( 0.016 ) ) ) );
		for ( const x of xs ) { const dx = off( p.x, x ); d = min( d, mix( 9, dx, inside ) ); rivet = min( rivet, mix( 9, length( vec2( beat( p.y ), dx.sub( 0.016 ) ) ), inside ) ); n = n.add( step( x, p.x ) ); }
		id = id.add( inside.mul( mod( n, xs.length ).add( j * 8 + 1 ) ) );

	} );
	const gap = smoothstep( 0.0045, 0.0012, d ), head = smoothstep( 0.0046, 0.0026, rivet ), sheet = hash( uint( id.add( 0.5 ) ).add( 77 ) ).sub( 0.5 ), stain = fbm( p, 14, 101, 4 );
	return { h: fbm( p, 5, 103, 2 ).mul( 0.5 ).add( smoothstep( 0, 0.1, d ).mul( 0.35 ) ).sub( gap.mul( 0.55 ) ).sub( head.mul( 0.13 ) ), r: sheet.mul( 0.8 ).add( stain.mul( 0.35 ) ).add( gap.mul( 0.5 ) ), t: sheet.mul( 0.75 ).add( stain.mul( 0.4 ) ).sub( gap.mul( 1.1 ) ).sub( head.mul( 0.4 ) ).add( 0.03 ) };

};

/** One recipe per relief layer: height in millimetres, roughness offset and tone offset ( both -1..1 ), tile width in metres. */
const RECIPES = {
	[ TEX.PAINT ]: { tile: 0.5, make: p => { const peel = fbm( p, 80, 1, 2 ), wave = fbm( p, 3, 3, 3 ), nib = smoothstep( 0.22, 0.05, spots( p, 38, 5 ).x ).mul( step( 0.72, spots( p, 38, 5 ).z ) ), scr = smoothstep( 0.985, 1, gnoise( p.mul( vec2( 6, 160 ) ).add( fbm( p, 4, 9, 2 ).mul( 1.4 ) ), vec2( 6, 160 ), float( 8 ) ).add( 0.42 ) ); return { h: peel.mul( 0.05 ).add( wave.mul( 0.55 ) ).add( nib.mul( 0.22 ) ).sub( scr.mul( 0.08 ) ), r: peel.mul( 0.4 ).sub( scr.mul( 0.5 ) ), t: fbm( p, 12, 11, 4 ).mul( 0.6 ).add( peel.mul( 0.25 ) ).add( scr.mul( 0.6 ) ) }; } },
	[ TEX.GRIT ]: { tile: 0.3, make: p => { const a = spots( p, 110, 21 ), b = spots( p, 63, 25 ), g = smoothstep( 0.55, 0.12, a.x ).mul( a.z.mul( 0.7 ).add( 0.3 ) ).max( smoothstep( 0.4, 0.1, b.x ).mul( b.z ) ), worn = fbm( p, 3, 27, 3 ); return { h: g.mul( 0.85 ).add( worn.mul( 0.2 ) ), r: g.mul( 0.4 ), t: g.mul( 0.5 ).sub( 0.3 ).add( worn.mul( 0.4 ) ) }; } },
	[ TEX.CANVAS ]: { tile: 0.16, make: p => { const q = p.mul( 72 * Math.PI ), u = sin( q.x ), v = sin( q.y ), weave = abs( u ).mul( step( 0, u.mul( v ) ) ).max( abs( v ).mul( step( u.mul( v ), 0 ) ) ), fold = fbm( p, 3, 31, 4 ); return { h: weave.mul( 0.22 ).add( fold.mul( 0.9 ) ), r: weave.mul( 0.2 ), t: weave.mul( 0.5 ).sub( 0.3 ).add( fbm( p, 7, 33, 3 ).mul( 0.6 ) ) }; } },
	[ TEX.RUBBER ]: { tile: 0.35, make: p => { const pit = smoothstep( 0.3, 0.08, spots( p, 44, 41 ).x ).mul( step( 0.6, spots( p, 44, 41 ).z ) ), k = spots( p.add( vec2( fbm( p, 6, 43, 2 ), fbm( p, 6, 44, 2 ) ).mul( 0.03 ) ), 9, 45 ), cut = smoothstep( 0.05, 0, k.y.sub( k.x ) ).mul( smoothstep( 0, 0.5, fbm( p, 5, 46, 2 ) ) ), g = fbm( p, 30, 47, 3 ); return { h: g.mul( 0.22 ).sub( pit.mul( 0.7 ) ).sub( cut.mul( 0.8 ) ), r: g.mul( 0.5 ), t: g.mul( 0.5 ).sub( pit.mul( 0.4 ) ) }; } },
	[ TEX.CAST ]: { tile: 0.35, make: p => { const g = fbm( p, 26, 51, 4, 0.6 ), pit = smoothstep( 0.35, 0.1, spots( p, 52, 53 ).x ).mul( step( 0.7, spots( p, 52, 53 ).z ) ), lump = fbm( p, 5, 55, 3 ); return { h: g.mul( 0.3 ).add( lump.mul( 0.5 ) ).sub( pit.mul( 0.4 ) ), r: g.mul( 0.7 ), t: fbm( p, 9, 57, 4 ).mul( 0.9 ).add( g.mul( 0.3 ) ) }; } },
	[ TEX.TILE ]: { tile: 0.5, make: p => { const g = fbm( p, 60, 61, 3 ), w = fbm( p, 4, 63, 3 ), e = min( min( fract( p.x.mul( 4 ) ), fract( p.x.mul( 4 ) ).oneMinus() ), min( fract( p.y.mul( 4 ) ), fract( p.y.mul( 4 ) ).oneMinus() ) ), groove = smoothstep( 0.035, 0.012, e ); return { h: g.mul( 0.08 ).add( w.mul( 0.35 ) ).sub( groove.mul( 1.6 ) ), r: g.mul( 0.4 ), t: w.mul( 0.6 ).sub( groove.mul( 0.9 ) ) }; } },
	[ TEX.SKIN ]: { tile: SHEET, make: sheets }
};

/** relief ( array ): rg normal, b roughness, a tone. fields: broad, medium, blobs, fine. camo: two smooth fields and one rough one, x shares below. */
export const bakeSurfaces = renderer => { if ( early?.done ) { const t = early.maps; early = null; return t; } const t = recipes( renderer ); t.run(); return t.maps; };
let early = null;
/** Builds the kernels on the side while the page does other work, then fills the pictures: wait for the promise, then bakeSurfaces() hands them out. */
export const prepareSurfaces = renderer => { const t = recipes( renderer ); early = t; return Promise.all( t.all.map( k => renderer.compileComputeAsync( k ) ) ).then( t.run, e => { if ( early === t ) early = null; throw e; } ); };

function recipes( renderer ) {

	const relief = new THREE.StorageArrayTexture( SIZE, SIZE, LAYERS ), fields = new THREE.StorageTexture( SIZE, SIZE ), camo = new THREE.StorageTexture( 256, 256 );
	for ( const t of [ relief, fields, camo ] ) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.mipmapsAutoUpdate = true; t.anisotropy = 8; }
	const tmp = new THREE.StorageTexture( SIZE, SIZE ); tmp.type = THREE.HalfFloatType; tmp.minFilter = tmp.magFilter = THREE.NearestFilter; tmp.generateMipmaps = false;
	const layer = uniform( 0, 'int' ), mm = uniform( 1 ), px = n => uvec2( instanceIndex.mod( n ), instanceIndex.div( n ) ), n01 = v => clamp( v.mul( 0.5 ).add( 0.5 ), 0, 1 );

	const kernels = Object.keys( RECIPES ).map( k => Fn( () => { const c = px( SIZE ).toVar(), p = vec2( c ).add( 0.5 ).div( SIZE ).toVar(), o = RECIPES[ k ].make( p ); textureStore( tmp, c, vec4( o.h, o.r, o.t, 0 ) ); } )().compute( SIZE * SIZE, [ 64 ] ) );
	const slope = Fn( () => {

		const c = px( SIZE ).toVar(), at = ( x, y ) => textureLoad( tmp, uvec2( c.x.add( SIZE + x ).mod( SIZE ), c.y.add( SIZE + y ).mod( SIZE ) ) ), s = at( 0, 0 ).toVar(), dx = at( 1, 0 ).x.sub( at( - 1, 0 ).x ).div( mm.mul( 2 ) ), dy = at( 0, 1 ).x.sub( at( 0, - 1 ).x ).div( mm.mul( 2 ) );
		storageTexture( relief, c, vec4( normalize( vec3( dx.negate(), dy.negate(), 1 ) ).xy.mul( 0.5 ).add( 0.5 ), n01( s.y ), n01( s.z ) ) ).depth( layer ).toStack();

	} )().compute( SIZE * SIZE, [ 64 ] );
	const broad = Fn( () => {

		const c = px( SIZE ).toVar(), p = vec2( c ).add( 0.5 ).div( SIZE ).toVar(), w = p.add( vec2( fbm( p, 8, 71, 3 ), fbm( p, 8, 73, 3 ) ).mul( 0.035 ) ).toVar(), k = spots( w, 26, 75 ), l = spots( w, 11, 77 );
		textureStore( fields, c, vec4( n01( fbm( p, 4, 81, 5 ) ), n01( fbm( p, 14, 83, 4 ) ), max( smoothstep( 0.62, 0.08, k.x ).mul( k.z ), smoothstep( 0.5, 0.1, l.x ).mul( l.z ) ), n01( fbm( p, 56, 85, 3, 0.65 ) ) ) );

	} )().compute( SIZE * SIZE, [ 64 ] );
	const blots = Fn( () => { const c = px( 256 ).toVar(), p = vec2( c ).add( 0.5 ).div( 256 ).toVar(); textureStore( camo, c, vec4( n01( fbm( p, 4, 91, 2, 0.35 ) ), n01( fbm( p, 4, 95, 2, 0.35 ) ), n01( fbm( p, 5, 97, 5, 0.6 ) ), 1 ) ); } )().compute( 256 * 256, [ 64 ] );
	const own = { all: [ ...kernels, slope, broad, blots ], done: false, maps: null, run() {

		Object.keys( RECIPES ).forEach( ( k, i ) => { layer.value = Number( k ); mm.value = RECIPES[ k ].tile * 1000 / SIZE; renderer.compute( kernels[ i ] ); renderer.compute( slope ); } );
		renderer.compute( broad ); renderer.compute( blots ); tmp.dispose(); for ( const k of kernels ) k.dispose(); slope.dispose(); own.done = true;

	} };
	own.maps = { relief, fields, camo, bytes: ( SIZE * SIZE * LAYERS + SIZE * SIZE + 256 * 256 ) * 4 * 4 / 3, dispose() { relief.dispose(); fields.dispose(); camo.dispose(); } }; return own;

}

// ---------------------------------------------------------------- the material

const lum = c => dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
/** Sunlit ground lights the undersides and the faces turned away from the sun with about three times what the hemisphere light carries ( ground albedo 0.3 under full sun ); this is the missing part. */
const BOUNCE = 2.6 / Math.PI;
/** Light of the surroundings along r: ground, horizon, sky. The scene has no environment map; metal, glass and wet paint need one. */
const around = r => mix( env.u.groundColor.mul( 0.3 ), mix( env.u.horizonColor.mul( 0.55 ).min( env.u.skyColor.mul( 1.4 ) ), env.u.skyColor.mul( 0.36 ), smoothstep( 0, 0.55, r.y ) ), smoothstep( - 0.12, 0.06, r.y ) );

/**
 * buffers ( read-only storage nodes ): vis instance -> vehicle slot, bones four vec4 per bone ( three rows of the matrix, bend of a flexible part ), slots SLOT rows per vehicle
 * ( see view.js ), masks WORDS words per vehicle: hidden parts and pieces that are gone, links middle and direction of every track link, palette eight rows per surface, holes two rows per mark, ao per vertex ( three numbers in one, see ao.js ).
 */
export function createVehicleMaterial( tex, buffers ) {

	const { vis, bones, slots, masks, links, palette, holes, ao } = buffers, m = new THREE.MeshStandardNodeMaterial( { roughness: 1, metalness: 0 } ); m.name = 'vehicles';
	const vRest = varyingProperty( 'vec4', 'vvRest' ), vN = varyingProperty( 'vec4', 'vvN' ), vX = varyingProperty( 'vec4', 'vvX' ), vZ = varyingProperty( 'vec4', 'vvZ' ), vB = varyingProperty( 'vec4', 'vvB' ), vC = varyingProperty( 'vec4', 'vvC' );
	const row = ( s, k ) => slots.element( s.mul( SLOT ).add( k ) ), bit = ( f, b ) => step( 0.5, mod( floor( f.div( b ) ), 2 ) ), BENT = 16, COOL = 32, LOOSE = 15.5;   // made here, not by the kit: this part is out of shape; from 32 up in 8 steps how far a loose piece has cooled, + 256 if it left before the fire. give.w from 16 up: a piece that has left

	m.positionNode = Fn( builder => {

		const slot = vis.element( instanceIndex ).toVar(), a = floor( attribute( 'aA', 'vec4' ).mul( 255 ).add( 0.5 ) ).toVar(), b = attribute( 'aB', 'vec4' ).toVar(), p0 = attribute( 'position', 'vec3' ).toVar(), n0 = attribute( 'normal', 'vec4' ).xyz.toVar();
		const s0 = row( slot, 0 ).toVar(), s1 = row( slot, 1 ).toVar(), id = uint( a.z ).toVar(), link = bit( a.w, FLAG.LINK ).toVar(), burns = bit( a.w, FLAG.BURNS );
		const B = uint( s0.x.add( a.x ) ).mul( 4 ).toVar(), give = bones.element( B.add( 3 ) ).toVar(), blade = bit( a.w, FLAG.BLADE ).toVar(), loose = step( LOOSE, give.w ).toVar(), hangs = step( 3.5, give.w ).mul( loose.oneMinus() ).mul( blade.oneMinus() ).toVar(), age = give.w.sub( loose.mul( 16 ) ).toVar(), away = step( 7.5, age ).toVar(), cool = mix( floor( age ).mul( hangs.oneMinus() ), away.mul( 8 ), blade ).toVar(); give.w.assign( select( blade.greaterThan( 0.5 ), give.w, fract( give.w ) ) );          // whole part, for loose pieces: 16, + how far it has cooled, 0..7, + 8 if it left before the fire: that one keeps its paint and its rubber. 4 to 5: it hangs
		// shade with everything on it, and without the pieces for where one is missing. On a piece that lies in the open nothing is dark any more, and one that hangs has light on its inner side: the shade was baked with it shut
		const baked = uint( ao.element( vertexIndex ).add( 0.5 ) ).toVar(), part = k => float( baked.shiftRight( uint( k ) ).bitAnd( uint( 255 ) ) ).div( 255 ), missing = float( masks.element( slot.mul( WORDS ).add( 8 ) ).shiftRight( baked.shiftRight( uint( 16 ) ) ).bitAnd( uint( 1 ) ) );
		const p = p0.toVar(), q = p0.toVar(), n = n0.toVar(), x = vec3( 1, 0, 0 ).toVar(), z = vec3( 0, 0, 1 ).toVar(), rest = p0.toVar(), hide = burns.mul( s1.y ).mul( away.oneMinus() ).toVar(), shade = mix( part( 0 ), part( 8 ), missing ).max( loose.mul( 0.85 ) ).max( hangs.mul( 0.5 ) ).toVar(), prev = builder.needsPreviousData();
		If( link.greaterThan( 0.5 ), () => {

			const L = links.element( uint( s0.z ).add( id ) ).toVar(); p.assign( vec3( p0.x, L.x.add( p0.y.mul( L.z ) ).add( p0.z.mul( L.w ) ), L.y.sub( p0.y.mul( L.w ) ).add( p0.z.mul( L.z ) ) ) );
			n.assign( vec3( n0.x, n0.y.mul( L.z ).add( n0.z.mul( L.w ) ), n0.z.mul( L.z ).sub( n0.y.mul( L.w ) ) ) ); z.assign( vec3( 0, L.w, L.z ) );
			rest.assign( vec3( p0.x, p0.y.add( 0.3 ), p0.z.add( float( id ).mul( 0.194 ) ) ) );
			// links under the sponson and behind the skirts see little sky
			shade.mulAssign( mix( float( 1 ), float( 0.42 ), smoothstep( 0.45, 0.8, L.x ).mul( smoothstep( - 0.1, 0.35, L.z ) ) ) );
			if ( prev ) { const K = links.element( uint( s0.w ).add( id ) ).toVar(); q.assign( vec3( p0.x, K.x.add( p0.y.mul( K.z ) ).add( p0.z.mul( K.w ) ), K.y.sub( p0.y.mul( K.w ) ).add( p0.z.mul( K.z ) ) ) ); }

		} ).Else( () => { hide.assign( hide.max( float( masks.element( slot.mul( WORDS ).add( id.shiftRight( uint( 5 ) ) ) ).shiftRight( id.bitAnd( uint( 31 ) ) ).bitAnd( uint( 1 ) ) ) ) ); } );
		// the first list is the picture, the others are shadows. Blades with 1 in give.w turn too slowly for a disc: those on a tail that was shot off
		// row 7 z: 1 = the rotors are discs, 2 = the camera sits in the sight of this vehicle: of it only what lies about shows
		const shown = row( slot, 7 ).z.toVar(), picture = step( float( instanceIndex ), SLOTS - 0.5 ).toVar(); hide.assign( hide.max( blade.mul( bit( shown, 1 ) ).mul( picture ).mul( step( give.w, 0.5 ) ) ).max( step( 1.5, shown ).mul( picture ).mul( loose.oneMinus() ) ) );
		// sheet metal: give.xyz pushes it over by the square of its flex value, give.w lays folds across it
		const fold = sin( p0.z.mul( 7.3 ).add( p0.y.mul( 3.1 ) ).add( s1.x.mul( 40 ) ) ).mul( sin( p0.y.mul( 9.7 ).sub( p0.z.mul( 4.3 ) ).add( p0.x.mul( 3.7 ) ).add( s1.x.mul( 90 ) ) ) ).mul( b.w ).mul( blade.oneMinus() ).toVar();

		const r0 = bones.element( B ).toVar(), r1 = bones.element( B.add( 1 ) ).toVar(), r2 = bones.element( B.add( 2 ) ).toVar(), by = ( u, w ) => vec3( dot( r0, vec4( u, w ) ), dot( r1, vec4( u, w ) ), dot( r2, vec4( u, w ) ) );
		const flex = b.w.mul( b.w ).toVar(), seen = step( hide, 0.5 ).toVar(), out = by( p.mul( seen ), 1 ).add( give.xyz.mul( flex.add( fold.mul( give.w ) ) ) ).toVar(), nw = by( n, 0 ).toVar();
		normalLocal.assign( nw ); vRest.assign( vec4( rest, float( slot ) ) ); vN.assign( vec4( nw, a.y.add( row( slot, 5 ).z ) ) ); vX.assign( vec4( by( x, 0 ), a.w.add( step( 0.01, give.w ).mul( blade.oneMinus() ).mul( BENT ) ).add( cool.mul( COOL ) ) ) ); vZ.assign( vec4( by( z, 0 ), shade ) ); vB.assign( vec4( b.xyz, id ) ); vC.assign( attribute( 'aC', 'vec4' ) );
		if ( prev ) { const A = uint( s0.y.add( a.x ) ).mul( 4 ).toVar(), u = vec4( q.mul( seen ), 1 ).toVar(); positionPrevious.assign( vec3( dot( bones.element( A ), u ), dot( bones.element( A.add( 1 ) ), u ), dot( bones.element( A.add( 2 ) ), u ) ).add( bones.element( A.add( 3 ) ).xyz.mul( flex.add( fold.mul( fract( bones.element( A.add( 3 ) ).w ) ) ) ) ) ); }
		return out;

	} )();

	const rough = property( 'float', 'vehRough' ), metal = property( 'float', 'vehMetal' ), nView = property( 'vec3', 'vehNormal' ), glow = property( 'vec3', 'vehGlow' ), warm = property( 'float', 'vehHeat' ), open = property( 'float', 'vehOpen' );

	m.colorNode = Fn( () => {

		const slot = uint( vRest.w.add( 0.5 ) ).toVar(), P = uint( vN.w.add( 0.5 ) ).mul( 8 ).toVar(), pal = k => palette.element( P.add( k ) ), p = vRest.xyz.toVar();
		const base = pal( 0 ).toVar(), p1 = pal( 1 ).toVar(), p2 = pal( 2 ).toVar(), p3 = pal( 3 ).toVar(), s1 = row( slot, 1 ).toVar(), dust = row( slot, 2 ).toVar(), mud = row( slot, 3 ).toVar(), fire = row( slot, 4 ).toVar(), s5 = row( slot, 5 ).toVar(), temp = row( slot, 6 ).toVar(), s7 = row( slot, 7 ).toVar();
		// a bent sheet has creases: its normal turns by as much as the triangle did, so what is round and not bent there stays round
		const smooth0 = normalize( vN.xyz ).toVar(), facet = cross( dFdx( positionWorld ), dFdy( positionWorld ) ).toVar(); facet.divAssign( length( facet ).max( 1e-12 ) );
		const X = normalize( vX.xyz ).toVar(), Z = normalize( vZ.xyz ).toVar(), Y = cross( Z, X ).toVar(), flat = cross( dFdx( p ), dFdy( p ) ).toVar(), was = X.mul( flat.x ).add( Y.mul( flat.y ) ).add( Z.mul( flat.z ) ).div( length( flat ).max( 1e-12 ) ).toVar();
		const N = normalize( smooth0.add( facet.sub( was ).mul( sign( dot( was, smooth0 ) ) ).mul( bit( floor( vX.w.add( 0.5 ) ), BENT ) ) ) ).toVar(), nr = vec3( dot( N, X ), dot( N, Y ), dot( N, Z ) ).toVar(), an = abs( nr ).toVar(), V = normalize( cameraPosition.sub( positionWorld ) ).toVar();
		const flags = floor( vX.w.add( 0.5 ) ).toVar();   // interpolated: 1 may arrive as 0.99999
		const spins = bit( flags, FLAG.SPINS ), link = bit( flags, FLAG.LINK ), wear = vB.x, grime = vB.y, soot = vB.z.toVar(), shade = saturate( vZ.w ).toVar(), kind = p2.w, hole = step( 1.5, kind ).mul( step( kind, 2.5 ) );

		// relief by box projection; the gradients come from the position, so the seams between projections stay sharp
		const px = dFdx( p ).toVar(), py = dFdy( p ).toVar(), side = an.x.greaterThan( an.y ).and( an.x.greaterThan( an.z ) ), top = an.y.greaterThanEqual( an.z ), pick = v => select( side, v.zy, select( top, v.xz, v.xy ) );
		const t = texture( tex.relief, pick( p ).mul( p1.w ) ).depth( int( p1.z.add( 0.5 ) ) ).grad( pick( px ).mul( p1.w ), pick( py ).mul( p1.w ) ).toVar(), U = select( side, Z, X ), W = select( side, Y, select( top, Z, Y ) );
		// large patterns: a skewed projection that is continuous over all sides of the vehicle
		const lean = clamp( p.x.div( 0.3 ), - 1, 1 ), uv = vec2( p.x.sub( p.y.mul( 0.6 ).mul( lean ) ), p.z.add( p.y.mul( 0.7 ) ) ).add( vec2( s1.x.mul( 3.7 ), s1.x.mul( 9.1 ) ) ).toVar();
		const spot = pick( p ).add( vec2( s1.x.mul( 3.7 ), s1.x.mul( 9.1 ) ) ).toVar(), noiseAt = k => texture( tex.fields, spot.mul( k ) ).grad( pick( px ).mul( k ), pick( py ).mul( k ) ).toVar();
		const f1 = noiseAt( 0.21 ), f2 = noiseAt( 0.93 ), upN = nr.y.mul( spins.oneMinus() ), flank = smoothstep( 0.75, 0.35, an.y ).toVar(), winged = step( 0.5, s7.w ).toVar(), run = texture( tex.fields, mix( vec2( p.z.add( p.x ).mul( 1.35 ).add( s1.x.mul( 5 ) ), p.y.mul( 0.13 ) ), vec2( uv.x.mul( 1.9 ), p.z.mul( 0.16 ) ), winged ) ).toVar();   // rain runs down a tank, the wind of flight draws oil and dirt back along an aircraft

		const col = base.rgb.toVar(), ro = base.w.add( t.b.sub( 0.5 ).mul( 0.22 ) ).toVar(), me = p1.x.toVar(), bump = p3.x.toVar(), ir = p1.y.toVar(), nm = t.rg.sub( 0.5 ).mul( 2 ).toVar(), paint = step( 0.001, p2.y ).toVar();

		// camouflage. Sampled for every surface: texture reads must not depend on a branch
		const c1 = pal( 4 ), c2 = pal( 5 ), cs = pal( 6 ), cm = texture( tex.camo, uv.add( vec2( cs.w, cs.w.mul( 1.7 ) ) ).mul( p3.z ).mul( 0.25 ).div( max( cs.xz, vec2( 0.01 ) ) ) ).toVar();
		If( p3.z.greaterThan( 0 ), () => {

			const ragged = f2.a.sub( 0.5 ).mul( mix( 0.16, 0.012, p3.w ) ), w = mix( 0.09, 0.006, p3.w );
			col.assign( mix( mix( col, c1.rgb, smoothstep( c1.w.sub( w ), c1.w.add( w ), cm.r.add( ragged ) ) ), c2.rgb, smoothstep( c2.w.sub( w ), c2.w.add( w ), cm.g.add( ragged ) ) ) );

		} );

		// uneven paint, sun-bleached tops, rubbed edges, dirt in corners, rain marks
		const grain = p2.z.toVar(), tone = f1.r.sub( 0.5 ).mul( 0.26 ).add( f2.g.sub( 0.5 ).mul( 0.16 ) ).add( f2.a.sub( 0.5 ).mul( 0.16 ) ).add( t.a.sub( 0.5 ).mul( 0.46 ) ).mul( grain ).add( 1 ).toVar();
		col.mulAssign( tone.mul( mix( 1.07, 1.14, saturate( upN ).mul( paint ) ) ) );
		col.assign( mix( col, col.mul( 1.32 ).add( 0.006 ), pow( wear, 4 ).mul( f2.g.mul( 0.6 ).add( 0.25 ) ).mul( 0.55 ).mul( paint ) ) );
		col.mulAssign( mix( 1, 0.62, grime.mul( f2.a.mul( 0.7 ).add( 0.3 ) ) ) );
		const streak = smoothstep( 0.5, 0.78, run.g ).mul( mix( flank.mul( smoothstep( 0.4, 0.9, p.y ) ), 0.5, winged ) ).mul( smoothstep( 0.3, 0.68, f1.g.mul( 0.7 ).add( f1.a.mul( 0.3 ) ) ) ).mul( paint ).toVar(); col.mulAssign( mix( 1, 0.72, streak.mul( 0.8 ) ) );

		// chipped paint: primer first, bare steel in the middle of a chip
		const chipN = f2.a.mul( 0.55 ).add( f2.b.mul( 0.3 ) ).add( t.a.mul( 0.25 ) ), reach = pow( wear, 4 ).mul( 0.3 ).add( s1.z.mul( wear.mul( wear ).mul( 1.1 ).add( 0.12 ) ) ).toVar(), chip = smoothstep( 0.88, 0.91, chipN.add( reach ) ).mul( p2.y ).toVar(), bare = smoothstep( 0.95, 1.0, chipN.add( reach ) ).mul( chip ).toVar();
		col.assign( mix( col, pal( 7 ).rgb, chip ) ); col.assign( mix( col, mix( vec3( 0.105, 0.085, 0.07 ), vec3( 0.3, 0.3, 0.29 ), winged ), bare.mul( 0.85 ) ) ); ro.assign( mix( ro, 0.55, bare ) ); me.assign( mix( me, 0.45, bare ) );
		// rust weeping out of chips and corners; aluminium has none
		const rust = smoothstep( 0.62, 0.86, run.b.mul( 0.5 ).add( run.a.mul( 0.5 ) ) ).mul( flank ).mul( max( grime, wear ).mul( 0.5 ).add( 0.05 ) ).mul( paint ).mul( winged.oneMinus() ).toVar(); col.assign( mix( col, vec3( 0.13, 0.055, 0.025 ), rust.mul( 0.45 ) ) );

		// dust: low down and on everything that faces up ( ground-vehicles.md: max( 1 - smoothstep( 0.4, 1.6, y ), 0.6 up ) x noise at 5 cm, 40 cm, 2 m )
		const low = smoothstep( 0.4, 1.6, p.y ).oneMinus().mul( 1.5 ), lie = saturate( upN ).mul( 0.6 ), noise = f2.a.mul( 0.4 ).add( f2.g.mul( 0.5 ) ).add( f1.r.mul( 0.7 ) ).add( 0.05 ).toVar();
		const film = saturate( max( low, lie ).mul( noise ).mul( 1.25 ).add( grime.mul( 0.3 ) ).mul( t.a.mul( 0.7 ).add( 0.65 ) ).sub( wear.mul( 0.16 ) ) ).mul( p2.x ).mul( dust.w ).mul( 1.3 ).toVar(); film.assign( saturate( film ).mul( mix( 1, 0.55, streak ) ) );
		// caked and darker at the bottom, a light film higher up
		col.assign( mix( col, dust.rgb.mul( tone ).mul( mix( 0.62, 1, smoothstep( 0.35, 1.25, p.y ) ) ), film ) );
		// boots, spilt fuel and oil on everything the crew walks on
		const spill = smoothstep( 0.58, 0.8, f1.g.mul( 0.7 ).add( f2.a.mul( 0.3 ) ) ).mul( smoothstep( 0.75, 0.95, upN ) ).mul( paint ).mul( smoothstep( 1.1, 1.4, p.y ) ).toVar(); col.mulAssign( mix( 1, 0.6, spill ) ); ro.subAssign( spill.mul( 0.18 ) ); ro.assign( mix( ro, 0.95, film ) ); me.mulAssign( film.oneMinus() ); ir.assign( mix( ir, 0.42, film ) ); bump.mulAssign( film.mul( 0.45 ).oneMinus() );
		// mud: blobs thrown up by the tracks
		const splash = smoothstep( 1.25, 0.25, p.y ).max( link.mul( 0.55 ) ), blob = f2.b.mul( 0.6 ).add( f1.b.mul( 0.35 ) ).add( f2.a.mul( 0.25 ) ).toVar(), clod = smoothstep( 0.0, 0.05, blob.sub( mix( 1.02, 0.52, splash.mul( mud.w ).mul( min( p2.x, 1 ) ) ) ) ).toVar();
		col.assign( mix( col, mud.rgb.mul( f2.a.mul( 0.5 ).add( 0.72 ) ), clod ) ); ro.assign( mix( ro, 0.95, clod ) ); me.mulAssign( clod.oneMinus() ); ir.assign( mix( ir, 0.2, clod ) );

		// soot at exhaust and muzzle
		const black = saturate( soot.mul( run.r.mul( 0.8 ).add( f2.g.mul( 0.25 ) ).add( 0.62 ) ) ).toVar(); col.assign( mix( col, vec3( 0.013, 0.012, 0.011 ), black.mul( 0.92 ) ) ); ro.assign( mix( ro, 0.96, black ) ); ir.assign( mix( ir, 0.04, black ) );
		// rain: darker and smoother
		const wet = env.u.wetness.mul( mix( 0.5, 1, saturate( upN ) ) ); col.mulAssign( mix( 1, 0.62, wet.mul( mix( paint.mul( 0.35 ), 1, film ) ) ) ); ro.assign( mix( ro, 0.22, wet.mul( 0.75 ) ) );

		// ---- marks of hits, in the rest pose
		const light = vec3( 0 ).toVar(), hot = float( 0 ).toVar(), dent = vec3( 0 ).toVar(), deep = float( 1 ).toVar(), scorch = float( 0 ).toVar(), vr = vec3( dot( V, X ), dot( V, Y ), dot( V, Z ) ).toVar();
		If( s1.w.greaterThan( 0.5 ), () => { Loop( { start: int( 0 ), end: int( s1.w.add( 0.5 ) ), type: 'int', condition: '<', name: 'hi' }, ( { hi } ) => {

			const at = slot.mul( HOLES * 2 ).add( uint( hi ).mul( 2 ) ), h0 = holes.element( at ).toVar(), d = p.sub( h0.xyz ).toVar(), r = h0.w.toVar();
			If( dot( d, d ).lessThan( r.mul( r ).mul( 16 ).add( 0.0004 ) ), () => {

				const h1 = holes.element( at.add( 1 ) ).toVar(), hn = normalize( h1.xyz ).toVar(), h = dot( d, hn ).toVar(), face = smoothstep( 0.1, 0.45, dot( nr, hn ) ).mul( smoothstep( r.mul( 0.6 ).add( 0.14 ), r.mul( 0.5 ).add( 0.07 ), abs( h ) ) ).toVar(), e = d.sub( hn.mul( h ) ).toVar(), l = length( e ).toVar(), out = e.div( l.max( 1e-4 ) ).toVar();
				const code = floor( h1.w.add( 0.01 ) ), what = mod( code, 4 ).toVar(), alu = step( 3.5, code ).toVar(), rnd = fract( h1.w ).mul( 100 ), ragged = f2.a.sub( 0.5 ).mul( mix( 0.1, 1.1, alu ) ).add( t.a.sub( 0.5 ).mul( mix( 0.12, 0.5, alu ) ) ).add( sin( out.x.mul( 5 ).add( out.y.mul( 7 ) ).add( out.z.mul( 6 ) ).add( rnd ) ).mul( mix( 0.05, 0.16, alu ) ) ), k = l.div( r ).add( ragged.mul( smoothstep( 0.3, 1, l.div( r ) ) ) ).toVar();
				const pen = step( what, 0.5 ), scar = step( 0.5, what ).mul( step( what, 2.5 ) ), burn = step( 2.5, what );
				// bare metal round the hole: brown-grey on steel, bright on aluminium; the lip stands up
				const metalC = mix( vec3( 0.085, 0.066, 0.055 ), vec3( 0.42, 0.42, 0.43 ), alu ).mul( f2.a.add( 0.5 ) ), lip = smoothstep( 1.62, 1.25, k ).mul( face ).mul( pen ).toVar(), flake = smoothstep( 2.1, 1.7, k.add( f2.b.mul( 0.5 ) ) ).mul( face ).mul( pen ).toVar();
				scorch.assign( max( scorch, smoothstep( 3.6, 0.9, k ).mul( face ).mul( mix( 0.7, 0.34, alu ) ).mul( pen ).mul( lip.mul( 0.75 ).oneMinus() ).add( smoothstep( 1.5, 0.2, k ).mul( burn ).mul( face ).mul( 0.95 ) ) ) );
				col.assign( mix( col, mix( pal( 7 ).rgb.mul( 0.7 ), vec3( 0.2, 0.09, 0.07 ), alu.mul( 0.6 ) ), flake.mul( 0.8 ) ) ); col.assign( mix( col, metalC, lip ) ); me.assign( mix( me, 0.6, lip ) ); ro.assign( mix( ro, 0.55, lip ) );
				dent.addAssign( out.mul( smoothstep( 0.95, 1.12, k ).mul( smoothstep( 1.7, 1.3, k ) ).mul( 0.8 ).sub( smoothstep( 1.12, 0.95, k ).mul( 0.9 ) ) ).mul( face ).mul( pen ) );
				// the bore, seen at an angle: the far wall shows
				const inside = smoothstep( 1.04, 0.96, k ).mul( face ).mul( pen ).toVar(), q = e.sub( vr.sub( hn.mul( dot( vr, hn ) ) ).div( dot( vr, hn ).max( 0.2 ) ).mul( r.mul( 1.5 ) ) ), wall = smoothstep( 0.9, 1.2, length( q ).div( r ) );
				col.assign( mix( col, mix( vec3( 0.0015 ), metalC.mul( 0.22 ), wall ), inside ) ); deep.mulAssign( mix( 1, wall.mul( 0.35 ).add( 0.04 ), inside ) ); me.mulAssign( inside.oneMinus() );
				// shallow marks: paint gone, scraped steel, a dish with a raised rim
				const mark = smoothstep( 1.1, 0.8, k ).mul( face ).mul( scar ).toVar(); col.assign( mix( col, mix( pal( 7 ).rgb, metalC.mul( 1.5 ), smoothstep( 0.9, 0.45, k ) ), mark.mul( 0.9 ) ) ); me.assign( mix( me, 0.65, mark ) ); ro.assign( mix( ro, 0.42, mark ) ); dent.subAssign( out.mul( smoothstep( 1.1, 0.75, k ) ).mul( smoothstep( 0.05, 0.6, k ) ).mul( face ).mul( scar ).mul( 0.5 ) );

			} );

		} ); } );
		scorch.assign( saturate( scorch.mul( f2.g.mul( 0.9 ).add( 0.6 ) ) ) ); col.assign( mix( col, vec3( 0.014, 0.0115, 0.0105 ), scorch ) ); ro.assign( mix( ro, 0.96, scorch ) ); ir.assign( mix( ir, 0.05, scorch ) );

		// ---- fire: the paint goes brown, blisters and burns off outwards from where it started; ash settles on edges and tops
		const far = mix( length( p.sub( fire.xyz ).mul( vec3( 0.8, 0.9, 1 ) ) ), float( 2.4 ), link ).add( f1.r.sub( 0.5 ).mul( 2.6 ) ).add( f2.g.sub( 0.5 ).mul( 0.9 ) ).toVar(), there = bit( flags, COOL * 8 ).oneMinus().toVar(), burnt = smoothstep( 0, 0.7, fire.w.sub( far ) ).mul( step( 0.01, s5.x ) ).mul( there ).toVar();          // there: not a piece that left before it burned
		If( burnt.greaterThan( 0.001 ).or( fire.w.greaterThan( 0.01 ) ), () => {

			const brown = smoothstep( - 0.7, 0.1, fire.w.sub( far ) ).mul( s5.x ).mul( there ); col.assign( mix( col, col.mul( vec3( 0.42, 0.33, 0.26 ) ), brown ) );
			const char = mix( vec3( 0.0075, 0.0062, 0.0055 ), vec3( 0.021, 0.0165, 0.0135 ), f2.a.mul( 0.7 ).add( t.a.mul( 0.4 ) ) ).toVar(), ash = smoothstep( 0.38, 0.95, f1.g.mul( 0.75 ).add( f1.r.mul( 0.35 ) ) ).mul( saturate( upN ).mul( 0.8 ).add( 0.12 ) ).add( pow( wear, 3 ).mul( 0.25 ) ).mul( f2.a.mul( 0.5 ).add( t.a.mul( 0.5 ) ).add( 0.1 ) ).mul( 0.42 ).mul( hole.oneMinus() ).toVar();
			char.assign( mix( char, vec3( 0.03, 0.02, 0.014 ), smoothstep( 0.55, 0.8, f1.g ).mul( 0.6 ) ) ); char.assign( mix( char, vec3( 0.2, 0.17, 0.14 ), ash.mul( s5.w ) ) );
			col.assign( mix( col, char, burnt.mul( s5.x ) ) ); ro.assign( mix( ro, 0.97, burnt ) ); me.mulAssign( burnt.oneMinus() ); ir.assign( mix( ir, lum( char ).mul( 1.4 ), burnt ) );
			// embers along the edge of the burning paint and in the cracks behind it
			const front = exp( pow( fire.w.sub( far ).sub( 0.15 ).mul( 2.2 ), 2 ).negate() ).mul( there ), flicker = sin( env.u.time.mul( 7 ).add( f2.r.mul( 40 ) ) ).mul( 0.25 ).add( 0.75 ), ember = smoothstep( 0.72, 0.98, f2.a.mul( 0.75 ).add( f2.b.mul( 0.4 ) ).add( t.a.sub( 0.5 ).mul( 0.3 ) ) ).mul( front ).mul( s5.y ).mul( flicker ).toVar();
			light.addAssign( vec3( 1, 0.2, 0.03 ).mul( ember ).mul( 1.1 ) ); hot.assign( ember.mul( 2 ).add( burnt.mul( s5.y ).mul( f1.g.mul( 0.5 ).add( 0.45 ) ) ) );

		} );

		col.mulAssign( hole.mul( 0.65 ).oneMinus() );   // the sun shadow is too coarse to darken a room behind a hatch

		// ---- normal, light from the surroundings, temperature
		const T = pick( vec3( 0 ) ).toVar(); T.assign( nm.mul( bump ) ); const dW = X.mul( dent.x ).add( Y.mul( dent.y ) ).add( Z.mul( dent.z ) ), nw = normalize( N.add( U.mul( T.x ) ).add( W.mul( T.y ) ).add( dW ) ).toVar();
		const glassy = step( 0.5, kind ).mul( step( kind, 1.5 ) ).mul( burnt.oneMinus() ).toVar(), lens = step( 2.5, kind ).mul( step( kind, 3.5 ) ), jet = step( 4.5, kind );
		ro.assign( clamp( ro, 0.05, 1 ) ); open.assign( shade.mul( deep ).mul( hole.mul( 0.85 ).oneMinus() ) );
		const nv = saturate( dot( nw, V ) ).max( 1e-3 ), R = reflect( V.negate(), nw ).toVar(), f0 = mix( mix( vec3( 0.04 ), vec3( 0.075, 0.055, 0.085 ), glassy ), col, me ), fr = f0.add( max( vec3( ro.oneMinus() ), f0 ).sub( f0 ).mul( pow( nv.oneMinus(), 5 ) ) );
		const mirror = mix( around( R ), mix( env.u.groundColor, env.u.skyColor, nw.y.mul( 0.5 ).add( 0.5 ) ).mul( 0.32 ), ro.mul( ro ) ); light.addAssign( mirror.mul( fr ).mul( open ).mul( lens.mul( 0.5 ).add( 1 ) ) );
		light.addAssign( env.u.groundColor.mul( col ).mul( me.oneMinus() ).mul( nw.y.mul( - 0.5 ).add( 0.5 ) ).mul( open ).mul( cloudShadowNode( positionWorld ) ).mul( saturate( s7.w.sub( 1.8 ).mul( 5 ) ).mul( 0.7 ).oneMinus() ).mul( BOUNCE ) );   // in flight no lit soil beside it; a rotor turning on the ground alone gives 1.8
		// flame holder and liner behind the turbine: orange by day, a little uneven ( aircraft.md: 211,140,53 ), darker towards the rim: soot dims it
		light.addAssign( mix( vec3( 0.7, 0.19, 0.012 ), vec3( 1.0, 0.29, 0.02 ), smoothstep( 0.2, 0.85, f2.g.mul( 0.6 ).add( f2.a.mul( 0.4 ) ) ) ).mul( jet ).mul( s7.y ).mul( mix( 1, 0.1, vB.z ) ).mul( mix( 0.25, 1, shade.oneMinus() ) ) );
		nView.assign( normalize( cameraViewMatrix.mul( vec4( nw, 0 ) ).xyz ) ); rough.assign( ro ); metal.assign( me ); glow.assign( light );

		// hull, then whatever warms this spot; shaded undersides stay at the temperature of the air. The thin skin of an aircraft is even, and in the air stream it has no patches left
		const air = uAmbientHeat, warmth = mod( floor( vX.w.add( 0.5 ).div( COOL ) ), 8 ).div( 7 ).oneMinus().toVar(), w = vC.mul( warmth ).toVar(), body = mix( air, s7.x, warmth ).toVar(), cover = smoothstep( - 0.25, 0.55, shade );
		// heat.hull is the mean of the skin: turret and glacis, with crew and electronics under them and the sun of the day in them, lie well above it, skirts and lower hull below; cloth, rubber flaps and antennas stay close to the air
		const over = body.sub( air ).toVar(), T0 = mix( air, air.add( over.mul( mix( 0.6, mix( 2.2, 1, smoothstep( 0.05, 0.14, over ) ), smoothstep( 0.8, 1.6, p.y ) ).mul( bit( flags, FLAG.BURNS ).mul( spins.oneMinus() ).mul( 0.75 ).oneMinus() ) ) ), cover.mul( smoothstep( 0.35, 0.9, p.y ).mul( 0.7 ).add( 0.3 ) ).mul( link.oneMinus() ) ).toVar();
		const plane = saturate( s7.w ), flow = saturate( s7.w.sub( 1 ) ); T0.assign( mix( T0, air.add( over.mul( cover.mul( 0.4 ).add( 0.1 ) ).mul( flow.mul( 0.7 ).oneMinus() ) ), plane ) );
		// rubber rims flex and heat up, the discs inside them hardly: 222 against 177 on film. temp.w is the bore: a gun of 100 to 125 mm wears a sleeve that shows a quarter of it, bare steel ( autocannon ) shows all; the tube is hottest at the breech
		const add = max( w.x.mul( temp.x.sub( T0 ) ), max( w.y.mul( temp.y.sub( T0 ) ), max( w.z.mul( 0.3 ).add( w.z.pow( 6 ).mul( 0.7 ) ).mul( temp.z.sub( T0 ) ), w.w.mul( w.w ).mul( mix( 0.25, w.w, step( 0.2, p1.x ) ) ).mul( temp.w.sub( T0 ) ) ) ) ).max( 0 ).toVar();
		// a clear night sky draws 1.5 to 4.5 degrees out of cold steel: a parked vehicle is darker than the ground it stands on. What the engine warms hardly shows it
		const chill = uSkyChill.mul( N.y.mul( 0.015 ).add( 0.03 ) ).mul( cover ).mul( smoothstep( 0, 0.05, T0.add( add ).sub( air ) ).mul( 0.75 ).oneMinus() );
		warm.assign( T0.add( add.mul( t.a.sub( 0.5 ).mul( 0.16 ).add( 1 ) ) ).add( sunHeat( N ).mul( 0.185 ).mul( flow.mul( 0.85 ).oneMinus() ).mul( p1.x.mul( 0.4 ).add( 1 ) ) ).sub( chill ).add( uStoredHeat.mul( cover.mul( 0.012 ) ) ).add( f1.g.sub( 0.5 ).mul( 0.03 ).mul( saturate( body.sub( air ).mul( 6 ) ) ).mul( plane.mul( 0.6 ).oneMinus() ).mul( flow.mul( 0.8 ).oneMinus() ) ).add( p3.y ).add( hot ).sub( film.mul( add ).mul( 0.25 ) ) );
		const tint = saturate( lum( col ).div( lum( base.rgb ).max( 0.004 ) ).mul( 0.5 ).add( 0.5 ) );
		return nir( clamp( col, 0.0008, 0.9 ), ir.mul( tint ).mul( deep ) );

	} )();
	m.roughnessNode = rough; m.metalnessNode = metal; m.normalNode = nView; m.emissiveNode = glow; m.aoNode = open;
	return setHeat( m, warm );

}

// ---------------------------------------------------------------- what cannot be drawn solid: rotors at speed, canopy glass, the ground in the lee of the sky. All in the effects pass

const flat = ( name, side ) => { const m = new THREE.NodeMaterial(); m.name = name; m.transparent = true; m.depthWrite = m.depthTest = m.lights = m.fog = false; m.side = side; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };
const sceneZ = core => depthToViewZ( core.nodes.depth.sample( screenUV ).r, cameraNear, cameraFar, core.camera );
/** 1 in front of the solid scene, 0 behind it. */
const inFront = ( core, z, soft ) => smoothstep( - soft, 0, z.sub( sceneZ( core ) ) );

/**
 * Flame behind the nozzle of a burning afterburner: a core that narrows to a point, six or seven brighter cells, cream, salmon and mauve along its way, a violet rim near the nozzle ( aircraft.md, section 4 ).
 * Its light only fades with the distance, so the exposure of the camera decides how long it looks: a faint cone of two to four metres by day, a white spear of fifteen at night. Marched through a box round it,
 * lengths in nozzle diameters. jets: FLAME rows per nozzle, see Body.writeFlames().
 */
export function createFlameMaterial( core, jets ) {

	const LONG = 15, WIDE = 0.85, STEPS = 18, m = flat( 'burner flames', THREE.BackSide ), vW = varying( vec4( 0 ), 'flameW' ), vA = varying( vec4( 0 ), 'flameA' ), vD = varying( vec4( 0 ), 'flameD' );
	m.vertexNode = Fn( () => {

		const at = instanceIndex.mul( FLAME ), a = jets.element( at ).toVar(), d = jets.element( at.add( 1 ) ).toVar(), S = normalize( cross( d.xyz, select( abs( d.y ).lessThan( 0.8 ), vec3( 0, 1, 0 ), vec3( 1, 0, 0 ) ) ) ).toVar(), q = positionGeometry;
		const w = a.xyz.add( d.xyz.mul( q.z.add( 0.5 ).mul( LONG ) ).add( S.mul( q.x.mul( WIDE * 2 ) ) ).add( cross( d.xyz, S ).mul( q.y.mul( WIDE * 2 ) ) ).mul( a.w ) ).toVar(), v = cameraViewMatrix.mul( vec4( w, 1 ) ).toVar(); vW.assign( vec4( w, v.z ) ); vA.assign( a ); vD.assign( d ); return cameraProjectionMatrix.mul( v );

	} )();
	const heat = property( 'vec4', 'flameHeat' );
	m.outputNode = Fn( () => {

		const A = normalize( vD.xyz ).toVar(), D = vA.w, ray = vW.xyz.sub( cameraPosition ).toVar(), far = length( ray ).toVar(), d = ray.div( far ).toVar(), o = cameraPosition.sub( vA.xyz ).div( D ).toVar(), oz = dot( o, A ).toVar(), dz = dot( d, A ).toVar(), op = o.sub( A.mul( oz ) ).toVar(), dp = d.sub( A.mul( dz ) ).toVar();
		// part of the ray inside a cylinder round the flame, in front of the solid scene
		const a = dot( dp, dp ).max( 1e-5 ).toVar(), b = dot( op, dp ).toVar(), root = b.mul( b ).sub( a.mul( dot( op, op ).sub( WIDE * WIDE ) ) ).toVar(); If( root.lessThanEqual( 0 ), () => { Discard(); } );
		const s = sqrt( root.max( 0 ) ), z0 = oz.negate().div( select( abs( dz ).lessThan( 1e-4 ), 1e-4, dz ) ).toVar(), z1 = float( LONG ).sub( oz ).div( select( abs( dz ).lessThan( 1e-4 ), 1e-4, dz ) ).toVar();
		const t0 = max( max( b.negate().sub( s ).div( a ), min( z0, z1 ) ), 0 ).toVar(), t1 = min( min( b.negate().add( s ).div( a ), max( z0, z1 ) ), far.mul( sceneZ( core ).div( vW.w.min( - 0.05 ) ) ).div( D ) ).toVar(); If( t1.lessThanEqual( t0 ), () => { Discard(); } );
		const dt = t1.sub( t0 ).div( STEPS ).toVar(), sum = vec3( 0 ).toVar(), t = t0.add( dt.mul( fract( sin( dot( screenUV, vec2( 1271.7, 3117.3 ) ) ).mul( 4375.85 ) ) ) ).toVar();
		Loop( STEPS, () => {

			const z = oz.add( dz.mul( t ) ).toVar(), beat = cos( z.sub( 1.5 ).mul( Math.PI * 2 / 1.55 ) ).toVar(), x = length( op.add( dp.mul( t ) ) ).div( pow( saturate( z.div( LONG ).oneMinus() ), 0.65 ).mul( 0.47 ).mul( beat.mul( - 0.07 ).add( 1 ) ).max( 0.01 ) ).toVar();
			const glow = exp( x.mul( x ).mul( - 2.6 ).sub( z.div( 2.6 ) ) ).mul( beat.mul( mix( 0.2, 0.5, saturate( z.div( 6 ) ) ) ).add( 1 ) ), hue = mix( mix( vec3( 1, 0.72, 0.34 ), vec3( 1, 0.45, 0.25 ), smoothstep( 0, 4, z ) ), vec3( 0.95, 0.46, 0.5 ), smoothstep( 5, 11, z ) );
			sum.addAssign( hue.mul( glow ).add( vec3( 0.3, 0.26, 1 ).mul( exp( pow( x.sub( 1.3 ).div( 0.4 ), 2 ).negate().sub( z.div( 1.6 ) ) ).mul( 0.12 ) ) ).mul( dt ) ); t.addAssign( dt );

		} );
		// a look along the flame adds up many times its width; cameras behind a jet still see the disc in the nozzle and hardly a streak by day
		sum.mulAssign( vD.w.mul( 0.34 ).mul( pow( a.min( 1 ).max( 0.01 ), 0.4 ) ).mul( sin( env.u.time.mul( 71 ).add( vA.x ) ).mul( 0.05 ).add( 1 ) ) ); const gas = saturate( sum.r.mul( 6 ) ).toVar(); heat.assign( vec4( uAmbientHeat.add( 1.8 ).mul( gas ), 0, 0, gas ) );
		return vec4( applyAtmosphere( nir( sum, sum.r.mul( 1.4 ) ), vW.xyz, 0 ), 0 );

	} )();
	m.mrtNode = mrt( { vheat: heat } ); return m;

}

/**
 * Blades of a fast rotor as the camera records them: every blade spread over the angle it turns during the exposure. Short exposure in the sun: four hard dark blades. Long exposure in poor light: grey fans, but
 * a blade lying across the view stays thin and dark, because its thickness hides what its width does not. discs: FAN rows per rotor, see Body.writeFans(). Position of the mesh: share of the radius, share of the turn.
 */
export function createFanMaterial( core, discs ) {

	const m = flat( 'rotor discs', THREE.DoubleSide ), vQ = varying( vec4( 0 ), 'fanQ' ), vW = varying( vec4( 0 ), 'fanW' ), vN = varying( vec4( 0 ), 'fanN' ), vX = varying( vec4( 0 ), 'fanX' ), vB = varying( vec4( 0 ), 'fanB' ), vC = varying( vec2( 0 ), 'fanC' );
	m.vertexNode = Fn( () => {

		const at = instanceIndex.mul( FAN ), d = k => discs.element( at.add( k ) ).toVar(), hub = d( 0 ), up = d( 1 ), first = d( 2 ), b = d( 3 ), c = d( 4 ), r = mix( up.w, hub.w, positionGeometry.x ).toVar(), t = positionGeometry.y.mul( Math.PI * 2 );
		const q = vec2( cos( t ), sin( t ) ).mul( r ).mul( positionGeometry.z ).toVar(), w = hub.xyz.add( first.xyz.mul( q.x ) ).add( cross( up.xyz, first.xyz ).mul( q.y ) ).add( up.xyz.mul( c.x.mul( r.sub( c.y ).max( 0 ) ) ) ).toVar(), v = cameraViewMatrix.mul( vec4( w, 1 ) ).toVar();
		vQ.assign( vec4( q, hub.w, up.w ) ); vW.assign( vec4( w, v.z ) ); vN.assign( vec4( up.xyz, c.x ) ); vX.assign( first ); vB.assign( b ); vC.assign( c.zw ); return cameraProjectionMatrix.mul( v );

	} )();
	const heat = property( 'vec4', 'fanHeat' );
	m.outputNode = Fn( () => {

		const q = vQ.xy.toVar(), r = length( q ).toVar(), R = vQ.z, front = inFront( core, vW.w, 0.03 ).toVar(); If( r.greaterThan( R ).or( r.lessThan( vQ.w ) ).or( front.lessThan( 0.01 ) ), () => { Discard(); } );
		const X = normalize( vX.xyz ).toVar(), U = normalize( vN.xyz ).toVar(), Z = cross( U, X ).toVar(), e = q.div( r ).toVar(), out = X.mul( e.x ).add( Z.mul( e.y ) ).toVar(), along = Z.mul( e.x ).sub( X.mul( e.y ) ).toVar(), N = normalize( U.sub( out.mul( vN.w ) ) ).toVar(), V = normalize( cameraPosition.sub( vW.xyz ) ).toVar();
		// width of the blade as it covers the plane of the disc: its chord and, seen at a low angle, its thickness. Narrow cuff near the hub, swept tip
		const chord = vB.z.mul( mix( 0.45, 1, smoothstep( 0.13, 0.2, r.div( R ) ) ) ).mul( smoothstep( 1, 0.985, r.div( R ) ).mul( 0.35 ).add( 0.65 ) ), wide = chord.add( vB.w.mul( abs( dot( V, along ) ) ).div( abs( dot( V, N ) ).max( 0.012 ) ) ).mul( 0.5 ).toVar();
		// one pixel is an exposure of its own: thin blades keep their strength when they get narrower than that
		const pixel = length( vec2( dot( dFdx( q ), vec2( e.y.negate(), e.x ) ), dot( dFdy( q ), vec2( e.y.negate(), e.x ) ) ) ), sweep = vX.w, s = sqrt( sweep.mul( r ).pow( 2 ).add( pixel.mul( pixel ) ) ).max( 1e-4 ).toVar(), turn = float( Math.PI * 2 ).div( vB.x ).toVar(), theta = atan( e.y, e.x ).add( sweep.mul( 0.5 ) ).toVar(), sum = float( 0 ).toVar();
		const add = off => { const f = theta.sub( off ).toVar(), k = f.sub( turn.mul( round( f.div( turn ) ) ) ).toVar(); for ( const j of [ - 1, 0, 1 ] ) { const d = k.add( turn.mul( j ) ).mul( r ).toVar(); sum.addAssign( min( d.add( s.mul( 0.5 ) ), wide ).sub( max( d.sub( s.mul( 0.5 ) ), wide.negate() ) ).max( 0 ).div( s ) ); } };
		add( float( 0 ) ); If( vB.y.greaterThan( 0 ), () => { add( vB.y ); } );
		const a = saturate( sum ).mul( front ).toVar(); If( a.lessThan( 0.004 ), () => { Discard(); } );
		const n = N.mul( select( dot( N, V ).lessThan( 0 ), - 1, 1 ) ).toVar(), lit = cloudShadowNode( vW.xyz ).toVar(), up = n.y.mul( 0.5 ).add( 0.5 ).toVar(), bounce = env.u.groundColor.mul( up.oneMinus() ).mul( lit ).mul( 2.6 ), E = env.u.sunColor.mul( lit ).mul( max( dot( n, env.u.sunDir ), 0 ) ).add( mix( env.u.groundColor, env.u.skyColor, up ) ).add( bounce ), shine = pow( saturate( dot( n, V ) ).oneMinus(), 5 ).mul( 0.1 ).add( 0.012 );          // matt black, worn: hardly a mirror even at a low angle
		const paint = mix( vec3( 1, 0.99, 0.9 ).mul( vC.x ), vec3( 0.32, 0.018, 0.014 ), step( vC.y, r.div( R ) ) );
		const c = nir( paint, vC.x.add( 0.03 ) ).mul( E ).div( Math.PI ).add( around( reflect( V.negate(), n ) ).mul( shine ) ); heat.assign( vec4( uAmbientHeat.add( 0.015 ).mul( a ), 0, 0, a ) );
		return vec4( applyAtmosphere( c.mul( a ), vW.xyz, a ), a );

	} )();
	m.mrtNode = mrt( { vheat: heat } ); return m;

}

/**
 * Sunlight past everything that throws a shadow, 0..1, for a material of the effects pass: the shadow maps the lit materials use, one filtered tap instead of their soft edge. world, normal: varyings of the material,
 * depth: view z, negative. Maps and cascades exist only once a lit material has been compiled, so they are looked up on every frame; until then everything is lit.
 */
function sunShadow( core, world, normal, depth ) {

	const n = core.quality.cascades, ends = uniform( new THREE.Vector4( 0, 0, 0, 0 ) ).onRenderUpdate( ( frame, self ) => { const c = core.csm; for ( let i = 0; i < 4; i ++ ) self.value.setComponent( i, i < n && c.lights[ i ]?.shadow.map ? ( c.breaks[ i ] ?? 0 ) * Math.min( core.camera.far, c.maxFar ) : 0 ); } );
	let lit = float( 1 );
	for ( let i = n - 1; i >= 0; i -- ) {

		const blank = new THREE.DepthTexture( 1, 1 ); blank.compareFunction = THREE.GreaterEqualCompare; blank.minFilter = blank.magFilter = THREE.LinearFilter;
		const map = texture( blank ), bias = uniform( new THREE.Vector2() ), matrix = uniform( new THREE.Matrix4() ).onRenderUpdate( ( frame, self ) => { const s = core.csm.lights[ i ]?.shadow; if ( s?.map ) { self.value.copy( s.matrix ); bias.value.set( s.bias, s.normalBias ); map.value = s.map.depthTexture; } } );
		const at = matrix.mul( vec4( world.add( normal.mul( bias.y ) ), 1 ) ).xyz.toVar(), inside = step( 0, at.x ).mul( step( at.x, 1 ) ).mul( step( 0, at.y ) ).mul( step( at.y, 1 ) );
		const tap = map.sample( vec2( at.x, at.y.oneMinus() ) ).compare( at.z.sub( bias.x ) ).toVar();      // outside of any branch, the comparison needs derivatives
		lit = select( depth.negate().lessThan( ends[ 'xyzw'[ i ] ] ), mix( float( 1 ), tap, inside ), lit );

	}
	return lit;

}

/** Clear glass over the crew: reflections of the sky, the sun in it, a little tint. Same buffers as the vehicle material. Opaque to a thermal sight, as glass is. */
export function createPaneMaterial( core, { vis, bones, slots, masks, palette } ) {

	const m = flat( 'canopies', THREE.FrontSide ), vW = varying( vec4( 0 ), 'paneW' ), vN = varying( vec4( 0 ), 'paneN' ), row = ( s, k ) => slots.element( s.mul( SLOT ).add( k ) );
	m.vertexNode = Fn( () => {

		const slot = vis.element( instanceIndex ).toVar(), a = floor( attribute( 'aA', 'vec4' ).mul( 255 ).add( 0.5 ) ).toVar(), id = uint( a.z ).toVar(), B = uint( row( slot, 0 ).x.add( a.x ) ).mul( 4 ).toVar(), r0 = bones.element( B ).toVar(), r1 = bones.element( B.add( 1 ) ).toVar(), r2 = bones.element( B.add( 2 ) ).toVar(), by = p => vec3( dot( r0, p ), dot( r1, p ), dot( r2, p ) );
		const gone = float( masks.element( slot.mul( WORDS ).add( id.shiftRight( uint( 5 ) ) ) ).shiftRight( id.bitAnd( uint( 31 ) ) ).bitAnd( uint( 1 ) ) ).max( step( 0.5, row( slot, 1 ).y ) ).max( step( 1.5, row( slot, 7 ).z ).mul( step( bones.element( B.add( 3 ) ).w, 15.5 ) ) ), w = by( vec4( attribute( 'position', 'vec3' ), 1 ) ).toVar(), v = cameraViewMatrix.mul( vec4( w, 1 ) ).toVar();
		vW.assign( vec4( w, v.z ) ); vN.assign( vec4( by( vec4( attribute( 'normal', 'vec4' ).xyz, 0 ) ), a.y.add( row( slot, 5 ).z ) ) ); return select( gone.greaterThan( 0.5 ), vec4( 2, 2, 2, 1 ), cameraProjectionMatrix.mul( v ) );

	} )();
	const heat = property( 'vec4', 'paneHeat' );
	m.outputNode = Fn( () => {

		const beam = sunShadow( core, vW.xyz, normalize( vN.xyz ), vW.w ).toVar(), front = inFront( core, vW.w, 0.003 ).toVar(); If( front.lessThan( 0.01 ), () => { Discard(); } );
		const P = uint( vN.w.add( 0.5 ) ).mul( 8 ).toVar(), base = palette.element( P ).toVar(), clear = palette.element( P.add( 3 ) ).w, N = normalize( vN.xyz ).toVar(), V = normalize( cameraPosition.sub( vW.xyz ) ).toVar(), nv = saturate( dot( N, V ) ).max( 0.05 ).toVar(), R = reflect( V.negate(), N ).toVar();
		// both faces of the pane reflect
		const F = pow( nv.oneMinus(), 5 ).mul( 0.9 ).add( 0.085 ).toVar(), through = pow( clear, mix( float( 1.6 ), 1, nv ) ).mul( F.oneMinus() ).toVar(), cloud = cloudShadowNode( vW.xyz ).toVar(), sun = env.u.sunColor.mul( beam ).toVar(), glint = saturate( dot( R, env.u.sunDir ) ).toVar();
		// the last 3 % of sun under a cloud are light the cloud scatters: they tint the pane, but there is no disc of the sun to mirror
		const film = base.rgb.mul( sun.mul( cloud ).mul( max( dot( N, env.u.sunDir ), 0 ) ).add( env.u.skyColor ) ).div( Math.PI ).mul( through.oneMinus() ), c = around( R ).mul( F ).add( film ).add( sun.mul( saturate( cloud.sub( 0.03 ).div( 0.97 ) ) ).mul( pow( glint, 1800 ).mul( 18 ).add( pow( glint, 60 ).mul( 0.02 ) ) ) ).toVar(), a = through.oneMinus().mul( front ).toVar();
		heat.assign( vec4( uAmbientHeat.sub( 0.015 ).mul( front ), 0, 0, front ) ); return vec4( applyAtmosphere( c.mul( front ), vW.xyz, a ), a );

	} )();
	m.mrtNode = mrt( { vheat: heat } ); return m;

}

/**
 * Ground under and close beside a vehicle, where the body hides most of the sky. boxes: SHADE rows each, see Body.writeShades(). A box that hangs over the ground takes this share of the light of the sky from a point:
 * exact for a long box, multiplied for both directions. Sunlight is left alone, the shadow map has it: so the shade is strong under clouds and in the shadow of the vehicle and faint beside it in the sun.
 */
export function createShadeMaterial( core, boxes ) {

	const m = flat( 'ground shade', THREE.BackSide ), vW = varying( vec4( 0 ), 'shadeW' ), vI = varying( float( 0 ), 'shadeI' ), reach = ( h, top ) => h.add( top.mul( 2.2 ) ).add( 0.4 );
	m.vertexNode = Fn( () => {

		const at = instanceIndex.mul( SHADE ), c = boxes.element( at ).toVar(), x = boxes.element( at.add( 1 ) ).toVar(), z = boxes.element( at.add( 2 ) ).toVar(), h = boxes.element( at.add( 3 ) ).toVar(), q = positionGeometry.mul( 2 );
		const w = c.xyz.add( x.xyz.mul( q.x.mul( reach( x.w, h.y ) ) ) ).add( z.xyz.mul( q.z.mul( reach( z.w, h.y ) ) ) ).add( cross( z.xyz, x.xyz ).mul( q.y.mul( 0.7 ) ) ).toVar(), v = cameraViewMatrix.mul( vec4( w, 1 ) ).toVar(); vW.assign( vec4( w, v.z ) ); vI.assign( float( instanceIndex ) ); return cameraProjectionMatrix.mul( v );

	} )();
	m.outputNode = Fn( () => {

		const at = uint( vI.add( 0.5 ) ).mul( SHADE ).toVar(), c = boxes.element( at ).toVar(), x = boxes.element( at.add( 1 ) ).toVar(), z = boxes.element( at.add( 2 ) ).toVar(), h = boxes.element( at.add( 3 ) ).toVar(), Y = cross( z.xyz, x.xyz ).toVar();
		const p = cameraPosition.add( vW.xyz.sub( cameraPosition ).mul( sceneZ( core ).div( vW.w.min( - 0.05 ) ) ) ).toVar(), d = p.sub( c.xyz ).toVar(), u = abs( vec2( dot( d, x.xyz ), dot( d, z.xyz ) ) ).toVar(), y = dot( d, Y ).toVar(), onGround = smoothstep( 0.5, 0.12, abs( y ) ).mul( step( u.x, reach( x.w, h.y ) ) ).mul( step( u.y, reach( z.w, h.y ) ) ).toVar();
		If( onGround.lessThan( 0.01 ), () => { Discard(); } );
		const g = ( e, H ) => e.div( sqrt( e.mul( e ).add( H.mul( H ) ) ) ), one = ( e, half ) => g( e.add( half ), h.x ).sub( select( e.greaterThan( half ), g( e.sub( half ), h.y ), g( half.sub( e ), h.x ).negate() ) ).mul( 0.5 ), hidden = one( u.x, x.w ).mul( one( u.y, z.w ) ).toVar();
		// is the sun behind the box, seen from here? Then only the sky was lighting this spot
		const L = env.u.sunDir, l = vec3( dot( L, x.xyz ), dot( L, Y ), dot( L, z.xyz ) ).toVar(), s = vec2( dot( d, x.xyz ), dot( d, z.xyz ) ).add( l.xz.mul( h.x.add( h.y ).mul( 0.5 ).div( l.y.max( 0.03 ) ) ) ).toVar(), k = max( abs( s.x ).sub( x.w ), abs( s.y ).sub( z.w ) ), shadow = max( smoothstep( 0.35, - 0.1, k ), smoothstep( 0.1, - 0.2, max( u.x.sub( x.w ), u.y.sub( z.w ) ) ) );
		const sky = lum( env.u.skyColor ), sun = lum( env.u.sunColor ).mul( max( L.y, 0 ) ).mul( cloudShadowNode( p ) ).mul( shadow.oneMinus() ), a = hidden.mul( 0.8 ).mul( sky.div( sky.add( sun ).max( 1e-6 ) ) ).mul( onGround ).mul( c.w ).toVar(); If( a.lessThan( 0.004 ), () => { Discard(); } );
		return vec4( vec3( 0 ), a.mul( atmosphereAt( p ).w ) );

	} )();
	m.mrtNode = mrt( { vheat: vec4( 0 ) } ); return m;

}
`;export{e as default};