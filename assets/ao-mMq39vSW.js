var e=`// Baked ambient occlusion for every vertex of every level of detail. One instanced draw puts the vehicle, seen from 64 directions, into the tiles of a
// depth atlas; one kernel then counts for every vertex how much of the sky, and of the lit ground beside the vehicle, it sees.
// Types with pieces that can come off are looked at twice, the second time without them. What is stored is one whole number: shade with everything on, 0..255; + 256 x the shade without the pieces;
// + 65536 x the piece that takes most of the light away, NONE if there is none. So the place where a box sat is not dark any more once the box has gone.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, instanceIndex, vertexIndex, unpackSnorm4x8, storage, textureLoad, uniform, uniformArray, varyingProperty, float, int, ivec2, vec2, vec4, max, min, abs, dot, floor, mix, mod, smoothstep, step } from 'three/tsl';

const TILE = 320, SIDE = 8, RAYS = SIDE * SIDE;
/** Number of no piece. A type has 30 at most, and the shader looks this one up in a mask of 32 bits where it is never set. */
export const NONE = 31;

/**
 * out: read-write storage node of floats, one per vertex. all: result of buildAll(), index: the index attribute of the vehicles. For each model call
 * run( model, half ), half = [ half width, half length ] of its shadow on the ground, 0 for aircraft.
 */
export function createOcclusion( renderer, out, all, index ) {

	const places = new THREE.StorageBufferAttribute( all.at, 4 ), facing = new THREE.StorageBufferAttribute( new Uint32Array( all.up.buffer ), 1 ), at = storage( places, 'vec4', all.vertices ).toReadOnly(), up = storage( facing, 'uint', all.vertices ).toReadOnly();
	const atlas = () => new THREE.RenderTarget( TILE * SIDE, TILE * SIDE, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false } ), target = atlas(), stripped = atlas();
	const dirs = [], rights = [], ups = [], d = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3();
	for ( let i = 0; i < RAYS; i ++ ) { const y = 1 - ( i + 0.5 ) / RAYS * 1.85, a = i * 2.39996323, k = Math.sqrt( Math.max( 0, 1 - y * y ) ); d.set( Math.cos( a ) * k, y, Math.sin( a ) * k ); r.set( 0, Math.abs( y ) > 0.95 ? 0 : 1, Math.abs( y ) > 0.95 ? 1 : 0 ).cross( d ).normalize(); u.crossVectors( d, r ); dirs.push( new THREE.Vector4( ...d, 0 ) ); rights.push( new THREE.Vector4( ...r, 0 ) ); ups.push( new THREE.Vector4( ...u, 0 ) ); }
	const D = uniformArray( dirs, 'vec4' ), R = uniformArray( rights, 'vec4' ), U = uniformArray( ups, 'vec4' ), ball = uniform( new THREE.Vector4() ), first = uniform( 0, 'uint' ), half = uniform( new THREE.Vector2() ), bare = uniform( 0 ), comes = uniform( 0 ), plain = uniform( 0 );          // bare: draw without the pieces; comes: this type has some; plain: an interior ( src/render/cockpit ), it has no bones and reads the share itself, 0..1
	/** Position in the picture of ray i: -1..1 across, 0..1 towards the light. */
	const seen = ( p, i ) => { const q = p.sub( ball.xyz ).div( ball.w ); return vec4( dot( q, R.element( i ).xyz ), dot( q, U.element( i ).xyz ), dot( q, D.element( i ).xyz ).mul( 0.49 ).add( 0.5 ), 1 ); };
	const near = varyingProperty( 'float', 'vAoNear' ), mat = new THREE.MeshBasicNodeMaterial( { side: THREE.DoubleSide } );
	mat.vertexNode = Fn( () => { const i = int( instanceIndex ), q = at.element( vertexIndex ).toVar(), s = seen( q.xyz, i ).toVar(), t = vec2( mod( float( i ), SIDE ), floor( float( i ).div( SIDE ) ) ); const piece = step( q.w, - 2.5 ); near.assign( s.z.add( piece.mul( q.w.add( 2 ).negate() ).mul( 2 ) ) ); const on = step( - 1.5, q.w ).max( piece.mul( bare.oneMinus() ) ); return vec4( s.xy.mul( 0.5 ).add( 0.5 ).add( t ).div( SIDE ).mul( 2 ).sub( 1 ).mul( on ), s.z.mul( on ), 1 ); } )();   // depth is reversed: larger = nearer to the light. Parts that throw no shade shrink to nothing. The number of the piece goes along in front of the point, in steps of 2
	mat.fragmentNode = vec4( near, 0, 0, 1 );
	// one geometry over all models, the draw range picks one
	const g = new THREE.InstancedBufferGeometry(); g.setIndex( index ); g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( 3 ), 3 ) ); g.instanceCount = RAYS; g.boundingSphere = new THREE.Sphere( new THREE.Vector3(), 1e4 );
	const mesh = new THREE.Mesh( g, mat ); mesh.frustumCulled = false; const scene = new THREE.Scene().add( mesh ), cam = new THREE.OrthographicCamera(), c = new THREE.Vector3(), size = new THREE.Vector3();

	const count = Fn( () => {

		const id = first.add( instanceIndex ).toVar(), q = at.element( id ).toVar(), m = unpackSnorm4x8( up.element( id ) ).xyz.normalize().toVar(), open = float( 0 ).toVar(), sum = float( 1e-3 ).toVar(), open2 = float( 0 ).toVar(), who = float( NONE ).toVar(), lead = float( 0 ).toVar();
		If( q.w.lessThan( 0 ), () => {

			Loop( RAYS, ( { i } ) => {

				const dir = D.element( i ).xyz.toVar(), w = dot( m, dir ).toVar();
				If( w.greaterThan( 0.02 ), () => {

					const s = seen( q.xyz.add( m.mul( 0.02 ) ).add( dir.mul( 0.012 ) ), i ).toVar(), at = ivec2( int( mod( float( i ), SIDE ).add( s.x.mul( 0.5 ).add( 0.5 ) ).mul( TILE ) ), int( float( SIDE ).sub( floor( float( i ).div( SIDE ) ).add( s.y.mul( 0.5 ).add( 0.5 ) ) ).mul( TILE ) ) );
					const far = s.z.add( float( 0.012 ).div( ball.w ) ).toVar(), raw = textureLoad( target.texture, at ).x.toVar(), number = floor( raw.mul( 0.5 ) ).toVar(), v = step( raw.sub( number.mul( 2 ) ), far ).toVar(), v2 = v.toVar(); If( comes.greaterThan( 0.5 ), () => { v2.assign( step( textureLoad( stripped.texture, at ).x, far ) ); } );
					// looking down: the ground in the shadow of the hull gives no light
					If( dir.y.lessThan( - 0.01 ).and( half.x.greaterThan( 0 ) ), () => { const g = q.xyz.add( dir.mul( max( q.y, 0.02 ).div( dir.y.negate() ) ) ), off = max( abs( g.x ).sub( half.x ), abs( g.z ).sub( half.y ) ); const lit = mix( float( 0.25 ), float( 1 ), smoothstep( - 0.3, 1, off ) ).toVar(); v.mulAssign( lit ); v2.mulAssign( lit ); } );
					open.addAssign( w.mul( v ) ); open2.addAssign( w.mul( v2 ) ); sum.addAssign( w );
					// which piece stands in the way most: a running majority, weighed by the light it takes
					const takes = w.mul( v2.sub( v ) ).toVar(); If( takes.greaterThan( 0.001 ).and( number.greaterThan( 0.5 ) ), () => { If( number.sub( 1 ).equal( who ), () => { lead.addAssign( takes ); } ).Else( () => { lead.subAssign( takes ); If( lead.lessThan( 0 ), () => { who.assign( number.sub( 1 ) ); lead.assign( lead.negate() ); } ); } ); } );

				} );

			} );

		} );
		const byte = x => floor( min( x, 1 ).mul( 255 ).add( 0.5 ) ), on = q.w.lessThan( 0 ), fixed = byte( q.w.max( 0 ) );
		out.element( id ).assign( plain.greaterThan( 0.5 ).select( on.select( min( open.div( sum ), 1 ), q.w ), on.select( byte( open.div( sum ) ), fixed ).add( on.select( byte( open2.div( sum ) ), fixed ).mul( 256 ) ).add( who.mul( 65536 ) ) ) );

	} )().computeKernel( [ 64 ] );

	return {

		/** Another set of corners in place of the last one ( at most as many as all.vertices ): the kernels stay, nothing is built in play. */
		load( { at, up, count }, index ) {

			all.at.set( at ); all.up.set( up ); for ( const [ a, size ] of [ [ places, 4 ], [ facing, 1 ] ] ) { a.clearUpdateRanges(); a.addUpdateRange( 0, count * size ); a.needsUpdate = true; } g.setIndex( index );

		},
		/** Gives the pictures back until the next run. */
		rest() { g.setIndex( index ); target.dispose(); stripped.dispose(); },
		run( model, [ hw, hl ] ) {

			c.fromArray( model.hi ).add( size.fromArray( model.lo ) ).multiplyScalar( 0.5 ); size.fromArray( model.hi ).sub( c ); ball.value.set( c.x, c.y, c.z, size.length() + 0.05 ); first.value = model.first; half.value.set( hw, hl ); g.setDrawRange( model.draw[ 1 ].start, model.draw[ 1 ].count );
			const before = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), color: renderer.getClearColor( new THREE.Color() ).clone(), alpha: renderer.getClearAlpha() }; renderer.setMRT( null ); renderer.setClearColor( 0x000000, 0 );
			plain.value = model.bones ? 0 : 1; comes.value = model.bones?.some( b => b.piece >= 0 ) ? 1 : 0; for ( const [ to, k ] of comes.value ? [ [ target, 0 ], [ stripped, 1 ] ] : [ [ target, 0 ] ] ) { bare.value = k; renderer.setRenderTarget( to ); renderer.clear(); renderer.render( scene, cam ); } renderer.setRenderTarget( before.target ); renderer.setMRT( before.mrt ); renderer.setClearColor( before.color, before.alpha );
			renderer.compute( count, model.count );

		},
		dispose() { g.setIndex( null ); g.dispose(); target.dispose(); stripped.dispose(); mat.dispose(); count.dispose(); places.dispose(); facing.dispose(); }

	};

}
`;export{e as default};