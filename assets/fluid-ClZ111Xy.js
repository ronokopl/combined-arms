import{It as e,M as t,S as n,et as r,tt as i,x as a,z as o}from"./three.core-Cpep-tJX.js";var s=2300,c=e=>{let t=900+s*e;return 24*Math.exp(-23980*(1/t-1/2042))/(1+(t/1700)**7)},l=(e,t,n,r)=>{let i=(e-t)/(e<t?n:r);return Math.exp(-.5*i*i)},u=e=>[1.056*l(e,599.8,37.9,31)+.362*l(e,442,16,26.7)-.065*l(e,501.1,20.4,26.2),.821*l(e,568.8,46.9,40.5)+.286*l(e,530.9,16.3,31.1),1.217*l(e,437,11.8,36)+.681*l(e,459,26,13.8)];function d(e){let t=0,n=0,r=0;for(let i=380;i<=780;i+=10){let a=u(i),o=(i/560)**-5/(Math.exp(14388e3/(i*e))-1);t+=a[0]*o,n+=a[1]*o,r+=a[2]*o}t/=n,r/=n;let i=3.2406*t-1.5372-.4986*r,a=-.9689*t+1.8758+.0415*r,o=.0557*t-.204+1.057*r;return[Math.max(0,i),Math.max(0,a),Math.max(0,o)]}function f(){let t=new Uint16Array(1024),i=n.toHalfFloat;for(let e=0;e<256;e++){let n=e/255,r=c(n)*Math.min(1,n*12),a=d(900+s*n),o=(e,t)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};a[1]=Math.max(a[1],.17*a[0])+.22*a[0]*o(.2,.38)*(1-o(.45,.65));for(let n=0;n<3;n++)t[e*4+n]=i(a[n]*r);t[e*4+3]=i(1)}let l=new a(t,256,1,e,o);return l.minFilter=l.magFilter=r,l.needsUpdate=!0,l}var p=`// Fire and smoke, simulated on the GPU while the game loads and stored as flipbooks.
//
// A small 3D gas solver ( MacCormack advection, combustion with soot and expansion, buoyancy, vorticity confinement, two-level pressure solve ) runs one
// recipe from SIMS after the other. Every recorded moment is ray marched from four sides, so one simulation gives four different looking puffs.
//
// Result: three array textures, one layer per variant, GRID x GRID frames per layer. All light values are premultiplied with alpha.
//   A   light arriving when the puff is lit from its right, left, top, bottom
//   B   lit from the viewer's side, lit from behind, fire ( temperature number u of blackbody.js ), alpha
//   C   motion to the next frame ( xy, cell units, +-MV ), share of dust in the visible matter, spare       ( half resolution )
//
// Written in plain WGSL on the renderer's device: one command buffer per recorded frame, never more than two in flight, so the page stays alive.
import * as THREE from 'three/webgpu';
import { T0, TSPAN } from './blackbody.js';
import { keyOf, recall, keep } from './store.js';

export const GRID = 6, FRAMES = GRID * GRID, MV = 0.125, VIEWS = 4;
const MIPS = 4, SLOT = 256;

/**
 * Simulation recipes. Lengths in cells, times in steps, speeds in cells per step. \`steps( f )\` = solver steps before frame f is recorded.
 * kind: initial and boundary conditions, see source() in the shader.
 */
export const SIMS = [
	// HE detonation: violent, uneven growth, soot crust with fire in the cracks, over quickly
	{ name: 'blast', kind: 0, size: [ 96, 96, 96 ], seeds: [ 3 ], warm: 5, steps: f => f < 8 ? 1 : f < 22 ? 2 : 3, buoy: 0.05, conf: 0.15, cool: 0.05, burn: 0.09, expand: 0.2, soot: 0.5, r: 21, y: 45, push: 3.4, decay: 5, noise: 0.05, drift: 0.12, kSoot: 0.42, kDust: 0.2, fade: 0.004, glow: 1 },
	// petrol or kerosene: slower, rolls up into a ring, burns where air gets in
	{ name: 'fuel', kind: 1, size: [ 96, 96, 96 ], seeds: [ 5 ], warm: 4, steps: f => f < 10 ? 2 : 3, buoy: 0.075, conf: 0.14, cool: 0.024, burn: 0.05, expand: 0.12, soot: 0.45, r: 16, y: 36, push: 2.1, decay: 6, noise: 0.05, drift: 0.3, kSoot: 0.4, kDust: 0.2, fade: 0.002, glow: 1 },
	// thick smoke or dust, cauliflower surface
	{ name: 'billow', kind: 2, size: [ 96, 96, 96 ], seeds: [ 7, 19 ], warm: 3, steps: f => f < 10 ? 2 : 3, buoy: 0.03, conf: 0.15, cool: 0.012, burn: 0, expand: 0, soot: 0, r: 29, y: 44, push: 0.7, decay: 12, noise: 0.045, drift: 0.1, kSoot: 0.3, kDust: 0.3, fade: 0.002, glow: 0 },
	// earth thrown up in fingers
	{ name: 'dirt', kind: 3, size: [ 96, 96, 96 ], seeds: [ 11 ], warm: 3, steps: () => 1, buoy: 0, conf: 0, cool: 0, burn: 0, expand: 0, soot: 0, r: 10, y: 8, push: 0, decay: 38, noise: 0, drift: 0, kSoot: 0.3, kDust: 0.26, fade: 0, glow: 0, press: 0 },
	// thin, torn smoke
	{ name: 'wisp', kind: 4, size: [ 80, 80, 80 ], seeds: [ 13 ], warm: 10, steps: () => 2, buoy: 0.02, conf: 0.1, cool: 0.01, burn: 0, expand: 0, soot: 0, r: 34, y: 40, push: 0.25, decay: 20, noise: 0.06, drift: 0, kSoot: 0.09, kDust: 0.09, fade: 0.004, glow: 0 },
	// open flame above a burning wreck: recorded after it has settled, any stretch of it can be played
	{ name: 'flame', kind: 5, size: [ 64, 128, 64 ], seeds: [ 17 ], warm: 60, steps: () => 2, buoy: 0.22, conf: 0.16, cool: 0.035, burn: 0.1, expand: 0.1, soot: 0.25, r: 13, y: 10, push: 0.4, decay: 0, noise: 0.07, drift: 0, kSoot: 0.16, kDust: 0.2, fade: 0.02, glow: 1 },
	// propellant roaring out of a hatch
	{ name: 'jet', kind: 6, size: [ 64, 128, 64 ], seeds: [ 23 ], warm: 60, steps: () => 2, buoy: 0.12, conf: 0.1, cool: 0.014, burn: 0.12, expand: 0.08, soot: 0.12, r: 8, y: 8, push: 4.2, decay: 0, noise: 0.05, drift: 0, kSoot: 0.16, kDust: 0.2, fade: 0.012, glow: 1 }
];

/** name -> { first, count, aspect ( width / height of a cell ) } */
export const BOOKS = {};
{ let l = 0; for ( const s of SIMS ) { BOOKS[ s.name ] = { first: l, count: s.seeds.length * VIEWS, aspect: s.size[ 0 ] / s.size[ 1 ] }; l += s.seeds.length * VIEWS; } }
export const LAYERS = SIMS.reduce( ( n, s ) => n + s.seeds.length * VIEWS, 0 );

const COMMON = /* wgsl */\`
struct P {
	n: vec4f,      // grid size, seed
	t: vec4f,      // step index since start, first recorded step, kind, cool
	f: vec4f,      // buoyancy, confinement, noise, drift
	c: vec4f,      // burn, expand, soot yield, fade
	s: vec4f,      // source radius, height, push, decay
	k: vec4f,      // optical depth per cell of soot, of dust, steps per frame, cell size in pixels
	o: vec4f,      // atlas cell x, y ( pixels ), layer, view
	g: vec4f,      // glow on or off, share of the pressure force applied, drag
};
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var lin: sampler;
fn inside( p: vec3i ) -> vec3i { return clamp( p, vec3i( 0 ), vec3i( u.n.xyz ) - 1 ); }
fn h11( x: f32 ) -> f32 { return fract( sin( x * 127.1 + 311.7 ) * 43758.5453 ); }
fn h13( x: f32 ) -> vec3f { return vec3f( h11( x ), h11( x + 17.3 ), h11( x + 41.9 ) ); }
// rounded box: matter thins out before it can show a straight edge
fn wall( p: vec3f ) -> f32 { let q = abs( p / u.n.xyz * 2.0 - 1.0 ); let q4 = q * q * q * q; return 1.0 - smoothstep( 0.62, 1.0, sqrt( sqrt( q4.x + q4.y + q4.z ) ) ); }
fn glow( v: f32 ) -> f32 { let T = \${ T0 }.0 + \${ TSPAN }.0 * clamp( v, 0.0, 1.0 ); return 24.0 * exp( - 23980.0 * ( 1.0 / T - 1.0 / 2042.0 ) ) / ( 1.0 + pow( T / 1700.0, 7.0 ) ); }
\`;

const NOISE = /* wgsl */\`
@group(0) @binding(0) var dst: texture_storage_3d<rgba16float, write>;
fn hash( q: vec3i, per: i32, s: i32 ) -> vec3f {
	let p = ( ( q % per ) + per ) % per; var x = ( u32( p.x ) * 1597334677u ) ^ ( u32( p.y ) * 3812015801u ) ^ ( u32( p.z ) * 2798796415u ) ^ ( u32( s ) * 1183186591u );
	x = ( x ^ ( x >> 15u ) ) * 2246822519u; let a = x ^ ( x >> 13u ); let b = a * 3266489917u; let c = ( b ^ ( b >> 16u ) ) * 668265263u;
	return vec3f( f32( a & 0xffffu ), f32( ( b >> 8u ) & 0xffffu ), f32( ( c >> 12u ) & 0xffffu ) ) / 32767.5 - 1.0;
}
fn grad( p: vec3f, per: i32, s: i32 ) -> f32 {
	let i = vec3i( floor( p ) ); let f = fract( p ); let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); var r = array<f32, 8>();
	for ( var k = 0; k < 8; k ++ ) { let o = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 ); r[ k ] = dot( hash( i + o, per, s ), f - vec3f( o ) ); }
	let a = mix( mix( r[ 0 ], r[ 1 ], w.x ), mix( r[ 2 ], r[ 3 ], w.x ), w.y ); let b = mix( mix( r[ 4 ], r[ 5 ], w.x ), mix( r[ 6 ], r[ 7 ], w.x ), w.y ); return mix( a, b, w.z );
}
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let p = ( vec3f( id ) + 0.5 ) / 64.0; var o = vec4f( 0 );
	for ( var c = 0; c < 4; c ++ ) { var a = 1.0; var per = 4; for ( var k = 0; k < 4; k ++ ) { o[ c ] += a * grad( p * f32( per ), per, c * 7 + k ); a *= 0.5; per *= 2; } }
	textureStore( dst, id, o );
}\`;

const ADVECT = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var velO: texture_storage_3d<rgba16float, write>;
@group(0) @binding(5) var scaO: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3f( id ) + 0.5; let v = textureLoad( vel, id, 0 ).xyz - vec3f( 0, u.f.w, 0 ); let q = ( p - v ) / u.n.xyz;
	textureStore( velO, id, vec4f( textureSampleLevel( vel, lin, q, 0.0 ).xyz, 0.0 ) ); textureStore( scaO, id, textureSampleLevel( sca, lin, q, 0.0 ) );
}\`;

// second half of MacCormack, then everything that creates or destroys matter. velO.w carries the wanted divergence.
const REACT = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var velT: texture_3d<f32>;
@group(0) @binding(5) var scaT: texture_3d<f32>;
@group(0) @binding(6) var noi: texture_3d<f32>;
@group(0) @binding(7) var rep: sampler;
@group(0) @binding(8) var velO: texture_storage_3d<rgba16float, write>;
@group(0) @binding(9) var scaO: texture_storage_3d<rgba16float, write>;
fn fbm( p: vec3f ) -> vec4f { return textureSampleLevel( noi, rep, p, 0.0 ); }
// x soot, y temperature, z fuel, w dust
fn source( p: vec3f, v: ptr<function, vec3f>, s: ptr<function, vec4f>, t: f32 ) {
	let N = u.n.xyz; let c = vec3f( N.x * 0.5, u.s.y, N.z * 0.5 ); let d = p - c; let r = length( d ) + 1e-4; let dir = d / r; let seed = u.n.w; let R = u.s.x; let kind = i32( u.t.z );
	let n = fbm( p / 64.0 * 0.5 + seed * 0.137 ); let nd = fbm( dir * 0.21 + seed * 0.37 );
	if ( kind == 0 ) {
		if ( t < 1.0 ) { let k = smoothstep( R * ( 1.15 + 0.5 * n.x ), R * ( 0.75 + 0.5 * n.x ), r ); let m = fbm( p / 64.0 * 1.1 + seed * 0.43 ); * s = vec4f( 0.7, 1.3 * smoothstep( - 0.42, 0.22, m.x ) + 0.1, 1.1 * smoothstep( - 0.1, 0.5, m.y ), 0.0 ) * k; }
		let g = u.s.z * exp( - t / u.s.w ) * ( 0.75 + 1.5 * nd.x ); let now = R + u.s.z * u.s.w * ( 1.0 - exp( - t / u.s.w ) ); let e = r / now;
		if ( t < 26.0 ) { let w = select( e, 1.0 / ( e * e ), e > 1.0 ); * v = mix( * v, dir * g * w, exp( - t / 9.0 ) ); }
	} else if ( kind == 1 ) {
		if ( t < 1.0 ) { let q = d / vec3f( 1.15, 0.8, 1.15 ); let rr = length( q ); let k = smoothstep( R * ( 1.2 + 0.7 * n.x ), R * ( 0.7 + 0.7 * n.x ), rr ); * s = vec4f( 0.5, 0.95 + 0.3 * n.y, 1.9, 0.0 ) * k; }
		let g = u.s.z * exp( - t / u.s.w ) * ( 0.8 + 1.1 * nd.x ); let now = R + u.s.z * u.s.w * ( 1.0 - exp( - t / u.s.w ) ); let e = r / now;
		if ( t < 24.0 ) { let w = select( e, 1.0 / ( e * e ), e > 1.0 ); * v = mix( * v, ( dir * g + vec3f( 0, 0.7 * g, 0 ) ) * w, exp( - t / 8.0 ) ); }
	} else if ( kind == 2 ) {
		if ( t < 1.0 ) {
			var k = 0.0; var vv = vec3f( 0 );
			for ( var i = 0; i < 22; i ++ ) { let h = h13( seed * 13.0 + f32( i ) * 3.7 ) * 2.0 - 1.0; let l = max( length( h ), 0.2 ); let o = h / l * pow( h11( seed + f32( i ) * 9.1 ), 0.5 ) * R * vec3f( 0.82, 0.74, 0.82 ); let q = R * ( 0.26 + 0.24 * h11( seed * 3.0 + f32( i ) * 5.3 ) ); let e = length( d - o ) + 5.0 * n.x; let b = smoothstep( q, q * 0.72, e ); k = max( k, b ); vv += normalize( o + 1e-3 ) * b * u.s.z + cross( normalize( d - o + 1e-3 ), h ) * b * 0.8; }
			* s = vec4f( 1.0, 0.75 + 0.6 * n.y, 0.0, 0.0 ) * k; * v = vv;
		}
	} else if ( kind == 3 ) {
		// ballistic, so written down instead of solved: every direction has its own reach, noise travels with the earth, gravity bends the tips over
		let T = t / u.s.w; let g = 1.0 - exp( - T * 3.2 ); let fall = 9.0 * T * T; let e = vec3f( d.x, d.y + fall * clamp( r / ( 0.7 * N.y ), 0.0, 1.0 ), d.z ); let q = length( e ) + 1e-4; let w = e / q;
		let a = fbm( w * 0.85 + seed * 0.21 ); let spike = pow( clamp( 0.42 + 1.5 * a.x, 0.0, 1.0 ), 1.4 ); let el = smoothstep( - 0.12, 0.45, w.y );
		let L = N.y * 0.88 * ( 0.26 + 0.74 * spike ) * ( 0.35 + 0.65 * el ) * g + 2.0; let x = q / L;
		let m = fbm( vec3f( w * ( 1.4 + 0.5 * x ) + seed * 0.7 ) ) * 0.6 + fbm( e / ( 24.0 + 90.0 * g ) + seed ) * 0.5;
		let rho = clamp( 1.0 - smoothstep( 0.45, 1.0, x + 0.32 * m.y ) - ( 0.25 + 1.2 * T ) * smoothstep( 0.05, 0.9, x ) * max( 0.5 + 1.3 * m.z, 0.0 ), 0.0, 1.0 ) * smoothstep( - 0.2, 0.05, w.y );
		* s = vec4f( 0.12 * rho, 0.0, 0.0, ( 2.4 - 1.6 * g ) * rho ); * v = w * x * N.y * 0.6 * exp( - T * 3.2 ) * 3.2 / u.s.w - vec3f( 0, 18.0 * T / u.s.w * x, 0 );
	} else if ( kind == 4 ) {
		if ( t < 1.0 ) { let m = fbm( p / 64.0 * 0.42 + seed * 0.71 ); let e = r / R; let f = 1.0 - smoothstep( 0.25, 1.0, e + 0.55 * m.x ); * s = vec4f( pow( clamp( f * ( 0.55 + 1.7 * m.y ), 0.0, 1.0 ), 1.3 ) * 1.4, 0.5 * f, 0.0, 0.0 ); * v = m.xzw * 1.6 + dir * u.s.z; }
	} else {
		let w = fbm( vec3f( p.x, 0.0, p.z ) / 64.0 * 0.8 + vec3f( 0.0, t * 0.011, seed * 0.19 ) ); let l = length( d.xz ); let k = smoothstep( R, R * 0.55, l + 5.0 * w.x + max( - d.y, 0.0 ) * 2.0 ) * ( 1.0 - smoothstep( 1.0, 5.0, abs( d.y ) ) );
		let pulse = 0.75 + 0.6 * fbm( vec3f( t * 0.013, seed, 0.3 ) ).x + 0.7 * w.y;
		if ( kind == 5 ) { * s = max( * s, vec4f( 0.12, 0.75, 1.25 * clamp( pulse, 0.2, 1.4 ), 0.0 ) * k ); * v += vec3f( w.z * 0.7, u.s.z * pulse, w.w * 0.7 ) * k; }
		else { * s = max( * s, vec4f( 0.18, 1.15, 1.1, 0.0 ) * k ); * v = mix( * v, vec3f( w.z * 0.9, u.s.z * clamp( pulse, 0.6, 1.5 ), w.w * 0.9 ), k * 0.8 ); }
	}
}
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let N = u.n.xyz; let p = vec3f( id ) + 0.5; let dr = vec3f( 0, u.f.w, 0 ); let v0 = textureLoad( vel, id, 0 ).xyz; let s0 = textureLoad( sca, id, 0 ); let b = ( p + v0 - dr ) / N;
	var v = textureLoad( velT, id, 0 ).xyz; var s = textureLoad( scaT, id, 0 );
	let vb = textureSampleLevel( velT, lin, b, 0.0 ).xyz; let sb = textureSampleLevel( scaT, lin, b, 0.0 );
	// limiter: never leave the range of the cells the value came from
	let q = vec3i( floor( p - v0 + dr - 0.5 ) ); var lo = vec4f( 1e9 ); var hi = vec4f( - 1e9 ); var vl = vec3f( 1e9 ); var vh = vec3f( - 1e9 );
	for ( var k = 0; k < 8; k ++ ) { let o = inside( q + vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 ) ); let a = textureLoad( sca, o, 0 ); let w = textureLoad( vel, o, 0 ).xyz; lo = min( lo, a ); hi = max( hi, a ); vl = min( vl, w ); vh = max( vh, w ); }
	s = clamp( s + 0.5 * ( s0 - sb ), lo, hi ); v = clamp( v + 0.5 * ( v0 - vb ), vl, vh );
	source( p, & v, & s, u.t.x );
	// burning: needs heat and fuel, gives heat, soot and volume
	let rate = s.z * u.c.x * smoothstep( 0.12, 0.4, s.y ); s.z -= rate; s.y += rate * 1.15; s.x += rate * u.c.z;
	s.y -= u.t.w * s.y * ( 0.35 + s.y * s.y * 1.6 );
	s = max( s * ( 1.0 - u.c.w * vec4f( 1, 0, 0.3, 1 ) ) - vec4f( 2e-4, 0, 0, 2e-4 ), vec4f( 0 ) );
	let e = wall( p ); s *= mix( 0.86, 1.0, e ); v *= mix( 0.9, 1.0, e ) * ( 1.0 - u.g.z );
	textureStore( velO, id, vec4f( v, rate * u.c.y ) ); textureStore( scaO, id, s );
}\`;

const CURL = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let x = vec3i( 1, 0, 0 ); let y = vec3i( 0, 1, 0 ); let z = vec3i( 0, 0, 1 );
	let dx = V( p + x ) - V( p - x ); let dy = V( p + y ) - V( p - y ); let dz = V( p + z ) - V( p - z );
	let w = 0.5 * vec3f( dy.z - dz.y, dz.x - dx.z, dx.y - dy.x ); textureStore( dst, id, vec4f( w, length( w ) ) );
}\`;

const FORCE = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var crl: texture_3d<f32>;
@group(0) @binding(5) var noi: texture_3d<f32>;
@group(0) @binding(6) var rep: sampler;
@group(0) @binding(7) var velO: texture_storage_3d<rgba16float, write>;
fn W( p: vec3i ) -> f32 { return textureLoad( crl, inside( p ), 0 ).w; }
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let v = textureLoad( vel, id, 0 ); let s = textureLoad( sca, id, 0 ); let w = textureLoad( crl, id, 0 ).xyz;
	let g = vec3f( W( p + vec3i( 1, 0, 0 ) ) - W( p - vec3i( 1, 0, 0 ) ), W( p + vec3i( 0, 1, 0 ) ) - W( p - vec3i( 0, 1, 0 ) ), W( p + vec3i( 0, 0, 1 ) ) - W( p - vec3i( 0, 0, 1 ) ) );
	var a = cross( g / ( length( g ) + 1e-3 ), w ) * u.f.y; let m = clamp( s.x + s.w + s.y + s.z, 0.0, 1.0 );
	a.y += s.y * u.f.x - s.w * 0.035 - s.x * 0.004;
	// small eddies the grid would otherwise lose: curl of a drifting noise potential
	let q = ( vec3f( id ) + 0.5 ) / 64.0 * 0.36 + vec3f( u.n.w * 0.31, - u.t.x * 0.004, u.n.w * 0.17 ); let e = 1.0 / 64.0;
	let nx = textureSampleLevel( noi, rep, q + vec3f( e, 0, 0 ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( e, 0, 0 ), 0.0 ).xyz;
	let ny = textureSampleLevel( noi, rep, q + vec3f( 0, e, 0 ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( 0, e, 0 ), 0.0 ).xyz;
	let nz = textureSampleLevel( noi, rep, q + vec3f( 0, 0, e ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( 0, 0, e ), 0.0 ).xyz;
	a += vec3f( ny.z - nz.y, nz.x - nx.z, nx.y - ny.x ) * u.f.z * 4.0 * m;
	// a little viscosity against the odd-even waves of a collocated grid
	let mean = ( V( p + vec3i( 1, 0, 0 ) ) + V( p - vec3i( 1, 0, 0 ) ) + V( p + vec3i( 0, 1, 0 ) ) + V( p - vec3i( 0, 1, 0 ) ) + V( p + vec3i( 0, 0, 1 ) ) + V( p - vec3i( 0, 0, 1 ) ) ) / 6.0;
	textureStore( velO, id, vec4f( clamp( mix( v.xyz, mean, 0.12 ) + a, vec3f( - 7 ), vec3f( 7 ) ), v.w ) );
}\`;

const DIVERGE = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<r32float, write>;
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let d = V( p + vec3i( 1, 0, 0 ) ).x - V( p - vec3i( 1, 0, 0 ) ).x + V( p + vec3i( 0, 1, 0 ) ).y - V( p - vec3i( 0, 1, 0 ) ).y + V( p + vec3i( 0, 0, 1 ) ).z - V( p - vec3i( 0, 0, 1 ) ).z;
	textureStore( dst, id, vec4f( 0.5 * d - textureLoad( vel, id, 0 ).w ) );
}\`;

// average of 4^3 cells: the large scales are solved on a quarter grid first and handed down as the starting guess
const RESTRICT = COMMON + /* wgsl */\`
@group(0) @binding(2) var src: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id * 4u >= vec3u( u.n.xyz ) ) ) { return; }
	var a = 0.0; for ( var k = 0u; k < 64u; k ++ ) { a += textureLoad( src, id * 4u + vec3u( k & 3u, ( k >> 2u ) & 3u, k >> 4u ), 0 ).x; }
	textureStore( dst, id, vec4f( a / 64.0 * 16.0, 0, 0, 0 ) );
}\`;
const jacobi = ( coarse, format ) => COMMON + /* wgsl */\`
@group(0) @binding(2) var prs: texture_3d<f32>;
@group(0) @binding(3) var div: texture_3d<f32>;
@group(0) @binding(4) var dst: texture_storage_3d<\${ format }, write>;
fn S( p: vec3i, n: vec3i ) -> f32 { return select( 0.0, textureLoad( prs, p, 0 ).x, all( p >= vec3i( 0 ) ) && all( p < n ) ); }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = vec3i( u.n.xyz ) / \${ coarse }; let p = vec3i( id ); if ( any( p >= n ) ) { return; }
	let s = S( p + vec3i( 1, 0, 0 ), n ) + S( p - vec3i( 1, 0, 0 ), n ) + S( p + vec3i( 0, 1, 0 ), n ) + S( p - vec3i( 0, 1, 0 ), n ) + S( p + vec3i( 0, 0, 1 ), n ) + S( p - vec3i( 0, 0, 1 ), n );
	textureStore( dst, id, vec4f( ( s - textureLoad( div, id, 0 ).x ) / 6.0 ) );
}\`;
const PROLONG = COMMON + /* wgsl */\`
@group(0) @binding(2) var src: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<r32float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	textureStore( dst, id, vec4f( textureSampleLevel( src, lin, ( vec3f( id ) + 0.5 ) / u.n.xyz, 0.0 ).x, 0, 0, 0 ) );
}\`;
const PROJECT = COMMON + /* wgsl */\`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var prs: texture_3d<f32>;
@group(0) @binding(4) var velO: texture_storage_3d<rgba16float, write>;
fn S( p: vec3i ) -> f32 { return textureLoad( prs, inside( p ), 0 ).x; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let g = vec3f( S( p + vec3i( 1, 0, 0 ) ) - S( p - vec3i( 1, 0, 0 ) ), S( p + vec3i( 0, 1, 0 ) ) - S( p - vec3i( 0, 1, 0 ) ), S( p + vec3i( 0, 0, 1 ) ) - S( p - vec3i( 0, 0, 1 ) ) );
	textureStore( velO, id, vec4f( textureLoad( vel, id, 0 ).xyz - 0.5 * u.g.y * g, 0.0 ) );
}\`;

// optical depth from every cell to the outside, both ways along one axis: one thread walks one row
const SHADE = axis => COMMON + /* wgsl */\`
@group(0) @binding(2) var sca: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
fn at( a: u32, b: u32, i: u32 ) -> vec3u { return \${ [ 'vec3u( i, a, b )', 'vec3u( a, i, b )', 'vec3u( a, b, i )' ][ axis ] }; }
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = u32( u.n[ \${ axis } ] ); if ( any( at( id.x, id.y, 0u ) >= vec3u( u.n.xyz ) ) ) { return; }
	var d = array<f32, 128>(); var total = 0.0;
	for ( var i = 0u; i < n; i ++ ) { let s = textureLoad( sca, at( id.x, id.y, i ), 0 ); d[ i ] = s.x * u.k.x + s.w * u.k.y; total += d[ i ]; }
	var a = 0.0; for ( var i = 0u; i < n; i ++ ) { let m = a + 0.5 * d[ i ]; textureStore( dst, at( id.x, id.y, i ), vec4f( total - m, m, 0, 0 ) ); a += d[ i ]; }   // x: towards +, y: towards -
}\`;

const MARCH = COMMON + /* wgsl */\`
@group(0) @binding(2) var sca: texture_3d<f32>;
@group(0) @binding(3) var vel: texture_3d<f32>;
@group(0) @binding(4) var lx: texture_3d<f32>;
@group(0) @binding(5) var ly: texture_3d<f32>;
@group(0) @binding(6) var lz: texture_3d<f32>;
@group(0) @binding(7) var outA: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(8) var outB: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(9) var outC: texture_storage_2d_array<rgba8unorm, write>;
// single scattering plus a slowly decaying tail for light that has bounced several times
fn lit( t: f32 ) -> f32 { return 0.66 * exp( - t ) + 0.34 * exp( - 0.22 * t ); }
fn unglow( L: f32 ) -> f32 { var a = 0.0; var b = 1.0; for ( var i = 0; i < 9; i ++ ) { let m = 0.5 * ( a + b ); if ( glow( m ) < L ) { a = m; } else { b = m; } } return 0.5 * ( a + b ); }
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let C = u.k.w; if ( f32( id.x ) >= C || f32( id.y ) >= C ) { return; }
	let q = ( vec2f( id.xy ) + 0.5 ) / C; let N = u.n.xyz; let view = i32( u.o.w );
	// four sides: right and forward axes of the viewer
	var R = vec3f( 1, 0, 0 ); var F = vec3f( 0, 0, - 1 ); if ( view == 1 ) { R = vec3f( 0, 0, - 1 ); F = vec3f( - 1, 0, 0 ); } else if ( view == 2 ) { R = vec3f( - 1, 0, 0 ); F = vec3f( 0, 0, 1 ); } else if ( view == 3 ) { R = vec3f( 0, 0, 1 ); F = vec3f( 1, 0, 0 ); }
	let steps = 120; let ds = N.x / f32( steps ); let start = vec3f( 0.5 * N.x, ( 1.0 - q.y ) * N.y, 0.5 * N.z ) + R * ( q.x - 0.5 ) * N.x - F * 0.5 * N.x;
	var tr = 1.0; var side = vec4f( 0 ); var fb = vec2f( 0 ); var E = 0.0; var mv = vec2f( 0 ); var dust = 0.0; var mean = vec2f( 0 );
	for ( var i = 0; i < steps; i ++ ) {
		let p = ( start + F * ( f32( i ) + 0.5 ) * ds ) / N; let s = textureSampleLevel( sca, lin, p, 0.0 ); let v = textureSampleLevel( vel, lin, p, 0.0 ).xyz - vec3f( 0, u.f.w, 0 ); mean += vec2f( dot( v, R ), v.y ) / f32( steps );
		let so = s.x * u.k.x; let du = s.w * u.k.y; let hot = s.z * smoothstep( 0.3, 0.8, s.y ) * 0.05; let sig = so + du + hot; if ( sig < 1e-4 ) { continue; }
		let X = textureSampleLevel( lx, lin, p, 0.0 ).xy; let Y = textureSampleLevel( ly, lin, p, 0.0 ).xy; let Z = textureSampleLevel( lz, lin, p, 0.0 ).xy;
		var r = X; var f = Z; if ( view == 1 ) { r = Z.yx; f = X; } else if ( view == 2 ) { r = X.yx; f = Z.yx; } else if ( view == 3 ) { r = Z; f = X.yx; }
		let a = tr * ( 1.0 - exp( - sig * ds ) );
		side += a * vec4f( lit( r.x ), lit( r.y ), lit( Y.x ), lit( Y.y ) ); fb += a * vec2f( lit( f.x ), lit( f.y ) );
		E += a * glow( ( s.y * 1800.0 ) / \${ TSPAN }.0 ) * step( 0.02, s.y ) * u.g.x; mv += a * vec2f( dot( v, R ), v.y ); dust += a * du / sig; tr *= exp( - sig * ds );
	}
	let al = 1.0 - tr; let edge = smoothstep( 0.0, 0.05, min( min( q.x, 1.0 - q.x ), min( q.y, 1.0 - q.y ) ) );
	let at = vec2u( u.o.xy ) + id.xy; let layer = u32( u.o.z );
	textureStore( outA, at, layer, side * edge ); textureStore( outB, at, layer, vec4f( fb, unglow( E ), al ) * edge );
	if ( ( id.x & 1u ) == 0u && ( id.y & 1u ) == 0u ) {
		let m = mix( mean, mv / max( al, 1e-3 ), smoothstep( 0.0, 0.15, al ) ) * u.k.z / vec2f( N.x, N.y ) / \${ MV };
		textureStore( outC, at / 2u, layer, vec4f( clamp( vec2f( m.x, - m.y ), vec2f( - 1 ), vec2f( 1 ) ) * 0.5 + 0.5, dust / max( al, 1e-3 ), 1.0 ) );
	}
}\`;

const DOWN = /* wgsl */\`
@group(0) @binding(0) var src: texture_2d_array<f32>;
@group(0) @binding(1) var dst: texture_storage_2d_array<rgba8unorm, write>;
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = textureDimensions( dst ); if ( id.x >= n.x || id.y >= n.y ) { return; } let p = id.xy * 2u; let l = id.z;
	textureStore( dst, id.xy, l, 0.25 * ( textureLoad( src, p, l, 0 ) + textureLoad( src, p + vec2u( 1, 0 ), l, 0 ) + textureLoad( src, p + vec2u( 0, 1 ), l, 0 ) + textureLoad( src, p + vec2u( 1, 1 ), l, 0 ) ) );
}\`;

const CLEAR = /* wgsl */\`@group(0) @binding(0) var dst: texture_storage_3d<rgba16float, write>; @compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) { textureStore( dst, id, vec4f( 0 ) ); }\`;

/**
 * Run all simulations, or take the pictures of an earlier start from the browser's database ( store.js ). Returns { a, b, c } ( THREE.ExternalTexture arrays ), cell ( pixels ), ms, bytes,
 * stored ( true: nothing was simulated ), keep() ( puts new pictures away for the next start; call it when the game is up ), dispose().
 * opts: cell = frame size in pixels, only = list of sim names ( lab use ), progress( 0..1 ), cache = false: simulate in any case and store nothing.
 */
export async function bakeFluids( renderer, { cell = 128, only = null, progress = null, cache = ! only } = {} ) {

	const device = renderer.backend.device, t0 = performance.now(), W = cell * GRID, trash = [], key = cache ? keyOf( cell ) : null, kept = cache ? await recall( key ) : null;
	const pipe = async ( label, code ) => { const module = device.createShaderModule( { label: 'vfx ' + label, code } ); return device.createComputePipelineAsync( { label: 'vfx ' + label, layout: 'auto', compute: { module, entryPoint: 'main' } } ); };
	const downP = await pipe( 'mips', DOWN );
	const [ noiseP, advectP, reactP, curlP, forceP, divP, restrictP, jacCP, prolongP, jacP, projP, shX, shY, shZ, marchP, clearP ] = kept ? [] : await Promise.all( [ pipe( 'noise', NOISE ), pipe( 'advect', ADVECT ), pipe( 'react', REACT ), pipe( 'curl', CURL ), pipe( 'force', FORCE ), pipe( 'diverge', DIVERGE ), pipe( 'restrict', RESTRICT ), pipe( 'jacobi coarse', jacobi( 4, 'rgba16float' ) ), pipe( 'prolong', PROLONG ), pipe( 'jacobi', jacobi( 1, 'r32float' ) ), pipe( 'project', PROJECT ), pipe( 'shade x', SHADE( 0 ) ), pipe( 'shade y', SHADE( 1 ) ), pipe( 'shade z', SHADE( 2 ) ), pipe( 'march', MARCH ), pipe( 'clear', CLEAR ) ] );

	// ---- textures the game keeps
	const use = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;
	const book = ( label, w ) => device.createTexture( { label, size: [ w, w, LAYERS ], format: 'rgba8unorm', mipLevelCount: MIPS, usage: use } );
	const gA = book( 'vfx light', W ), gB = book( 'vfx light fire alpha', W ), gC = book( 'vfx motion', W / 2 );
	const level = ( t, m ) => t.createView( { dimension: '2d-array', baseMipLevel: m, mipLevelCount: 1 } );

	if ( kept ) for ( const { t, layer, layers, data } of kept ) { const g = [ gA, gB, gC ][ t ]; device.queue.writeTexture( { texture: g, origin: [ 0, 0, layer ] }, data, { bytesPerRow: g.width * 4, rowsPerImage: g.height }, [ g.width, g.height, layers ] ); }

	// ---- scratch
	const lin = device.createSampler( { magFilter: 'linear', minFilter: 'linear' } ), rep = device.createSampler( { magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } );
	const vol = ( size, format = 'rgba16float' ) => { const t = device.createTexture( { size, dimension: '3d', format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING } ); trash.push( t ); return t.createView(); };
	const bind = ( p, entries ) => device.createBindGroup( { layout: p.getBindGroupLayout( 0 ), entries: entries.map( ( r, binding ) => r === null ? null : { binding, resource: r } ).filter( Boolean ) } );
	/** Fill 3D textures with zeros. */
	const clear = ( encoder, views, sizes ) => { const c = encoder.beginComputePass(); c.setPipeline( clearP ); views.forEach( ( v, i ) => { c.setBindGroup( 0, bind( clearP, [ v ] ) ); c.dispatchWorkgroups( ...sizes[ i ].map( n => Math.ceil( n / 4 ) ) ); } ); c.end(); };
	const noise = kept ? null : vol( [ 64, 64, 64 ] );
	if ( ! kept ) { const e = device.createCommandEncoder(), c = e.beginComputePass(); c.setPipeline( noiseP ); c.setBindGroup( 0, bind( noiseP, [ noise ] ) ); c.dispatchWorkgroups( 16, 16, 16 ); c.end(); device.queue.submit( [ e.finish() ] ); }

	const grids = new Map(), times = {}; let flying = [];
	const jobs = kept ? [] : SIMS.filter( s => ! only || only.includes( s.name ) ), total = jobs.reduce( ( n, s ) => n + s.seeds.length, 0 ) * FRAMES; let done = 0;

	for ( const sim of jobs ) for ( let si = 0; si < sim.seeds.length; si ++ ) {

		const started = performance.now(), [ X, Y, Z ] = sim.size, key = sim.size.join(); let G = grids.get( key );
		if ( ! G ) {

			const n = [ X, Y, Z ], q = [ X / 4, Y / 4, Z / 4 ];
			grids.set( key, G = { vel: vol( n ), velT: vol( n ), velN: vol( n ), sca: [ vol( n ), vol( n ) ], scaT: vol( n ), crl: vol( n ), div: vol( n, 'r32float' ), prs: [ vol( n, 'r32float' ), vol( n, 'r32float' ) ], divC: vol( q ), prsC: [ vol( q ), vol( q ) ], l: [ vol( n ), vol( n ), vol( n ) ] } );

		}

		// one uniform slot per solver step, one per view of a recorded frame
		const frames = Array.from( { length: FRAMES }, ( _, f ) => sim.steps( f ) ), warm = sim.warm || 0, nSteps = warm + frames.reduce( ( a, b ) => a + b, 0 ), first = BOOKS[ sim.name ].first + si * VIEWS;
		const data = new Float32Array( ( nSteps + FRAMES * VIEWS ) * SLOT / 4 ), put = ( slot, t, per, ox, oy, layer, view ) => data.set( [ X, Y, Z, sim.seeds[ si ], t, warm, sim.kind, sim.cool, sim.buoy, sim.conf, sim.noise, sim.drift, sim.burn, sim.expand, sim.soot, sim.fade, sim.r, sim.y, sim.push, sim.decay, sim.kSoot, sim.kDust, per, cell, ox, oy, layer, view, sim.glow, sim.press ?? 1, sim.drag ?? 0, 0 ], slot * SLOT / 4 );
		for ( let i = 0; i < nSteps; i ++ ) put( i, i, 1, 0, 0, 0, 0 );
		for ( let f = 0; f < FRAMES; f ++ ) for ( let v = 0; v < VIEWS; v ++ ) put( nSteps + f * VIEWS + v, 0, frames[ Math.min( f + 1, FRAMES - 1 ) ], ( f % GRID ) * cell, Math.floor( f / GRID ) * cell, first + v, v );
		const ub = device.createBuffer( { size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST } ); device.queue.writeBuffer( ub, 0, data ); trash.push( ub );

		// 'auto' layouts have no dynamic offsets, so each step owns its bind groups for the passes that read time; the others share slot 0
		const U = i => ( { buffer: ub, offset: i * SLOT, size: 128 } ), u0 = U( 0 );
		const g = {
			advect: [ 0, 1 ].map( k => bind( advectP, [ u0, lin, G.vel, G.sca[ k ], G.velT, G.scaT ] ) ), curl: bind( curlP, [ u0, null, G.velN, G.crl ] ), div: bind( divP, [ u0, null, G.velT, G.div ] ),
			restrict: bind( restrictP, [ u0, null, G.div, G.divC ] ), jacC: [ 0, 1 ].map( k => bind( jacCP, [ u0, null, G.prsC[ k ], G.divC, G.prsC[ 1 - k ] ] ) ), prolong: bind( prolongP, [ u0, lin, G.prsC[ 0 ], G.prs[ 0 ] ] ),
			jac: [ 0, 1 ].map( k => bind( jacP, [ u0, null, G.prs[ k ], G.div, G.prs[ 1 - k ] ] ) ), proj: bind( projP, [ u0, null, G.velT, G.prs[ 0 ], G.vel ] ),
			shade: [ shX, shY, shZ ].map( ( p, a ) => [ 0, 1 ].map( k => bind( p, [ u0, null, G.sca[ k ], G.l[ a ] ] ) ) )
		};
		const gx = X / 4, gy = Y / 4, gz = Z / 4, out = [ level( gA, 0 ), level( gB, 0 ), level( gC, 0 ) ]; let k = 0, step = 0;

		// start from still, empty air
		{ const e = device.createCommandEncoder(); clear( e, [ G.vel, G.sca[ 0 ], G.prsC[ 0 ] ], [ [ X, Y, Z ], [ X, Y, Z ], [ gx, gy, gz ] ] ); device.queue.submit( [ e.finish() ] ); }

		for ( let f = 0; f < FRAMES; f ++ ) {

			const e = device.createCommandEncoder(), c = e.beginComputePass(), run = ( p, b, x = gx, y = gy, z = gz ) => { c.setPipeline( p ); c.setBindGroup( 0, b ); c.dispatchWorkgroups( x, y, z ); };
			const n = frames[ f ] + ( f === 0 ? warm : 0 );
			for ( let s = 0; s < n; s ++, step ++ ) {

				run( advectP, g.advect[ k ] );
				run( reactP, bind( reactP, [ U( step ), lin, G.vel, G.sca[ k ], G.velT, G.scaT, noise, rep, G.velN, G.sca[ 1 - k ] ] ) ); k = 1 - k;
				run( curlP, g.curl ); run( forceP, bind( forceP, [ U( step ), null, G.velN, G.sca[ k ], G.crl, noise, rep, G.velT ] ) );
				run( divP, g.div ); run( restrictP, g.restrict, gx / 4, gy / 4, gz / 4 );
				for ( let i = 0; i < 24; i ++ ) run( jacCP, g.jacC[ i & 1 ], gx / 4, gy / 4, gz / 4 );
				run( prolongP, g.prolong ); for ( let i = 0; i < 6; i ++ ) run( jacP, g.jac[ i & 1 ] );
				run( projP, g.proj );

			}

			run( shX, g.shade[ 0 ][ k ], Y / 8, Z / 8, 1 ); run( shY, g.shade[ 1 ][ k ], X / 8, Z / 8, 1 ); run( shZ, g.shade[ 2 ][ k ], X / 8, Y / 8, 1 );
			for ( let v = 0; v < VIEWS; v ++ ) run( marchP, bind( marchP, [ U( nSteps + f * VIEWS + v ), lin, G.sca[ k ], G.vel, G.l[ 0 ], G.l[ 1 ], G.l[ 2 ], ...out ] ), Math.ceil( cell / 8 ), Math.ceil( cell / 8 ), 1 );
			c.end(); device.queue.submit( [ e.finish() ] );
			flying.push( device.queue.onSubmittedWorkDone() ); if ( flying.length > 2 ) await flying.shift();
			if ( progress && ++ done % 12 === 0 ) progress( done / total );

		}

		times[ sim.name + si ] = Math.round( performance.now() - started );

	}

	// ---- mip chain
	{ const e = device.createCommandEncoder(), c = e.beginComputePass(); c.setPipeline( downP ); for ( const [ t, w ] of [ [ gA, W ], [ gB, W ], [ gC, W / 2 ] ] ) for ( let m = 1; m < MIPS; m ++ ) { c.setBindGroup( 0, bind( downP, [ level( t, m - 1 ), level( t, m ) ] ) ); c.dispatchWorkgroups( Math.ceil( ( w >> m ) / 8 ), Math.ceil( ( w >> m ) / 8 ), LAYERS ); } c.end(); device.queue.submit( [ e.finish() ] ); }
	await device.queue.onSubmittedWorkDone(); for ( const t of trash ) t.destroy();

	const wrap = g => { const t = new THREE.ExternalTexture( g ); t.isArrayTexture = true; t.image = { width: g.width, height: g.height, depth: LAYERS }; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
	const a = wrap( gA ), b = wrap( gB ), c = wrap( gC );
	return { a, b, c, cell, ms: performance.now() - t0, times, stored: ! ! kept, keep: async () => cache && ! kept && keep( device, key, [ gA, gB, gC ] ).catch( () => false ), bytes: Math.round( ( 2 * W * W + W * W / 4 ) * 4 * LAYERS * 1.33 ), gpu: [ gA, gB, gC ], dispose() { for ( const t of [ gA, gB, gC ] ) t.destroy(); } };

}
`,m=`// Incandescent soot: one number u ( 0..1 ) stands for a temperature of 900 + 2300 u kelvin and carries both the colour and the brightness of fire.
// Brightness follows Planck times an emissivity that drops above 1700 K, where a flash is hot but optically thin. That lands on the levels in
// docs/reference/README.md: ammunition flame 1-3 x, detonation flash 5-20 x sunlit white ( sunlit white = 1.15 in engine units ).
import * as THREE from 'three/webgpu';

export const T0 = 900, TSPAN = 2300;
/** Luminance in engine units of a thick flame at \`u\`. The WGSL twin lives in fluid.js ( glow ): keep them equal. */
export const glow = u => { const T = T0 + TSPAN * u; return 24 * Math.exp( - 23980 * ( 1 / T - 1 / 2042 ) ) / ( 1 + Math.pow( T / 1700, 7 ) ); };
/** Temperature number whose glow is \`L\`. */
export function glowInverse( L ) { let a = 0, b = 1; for ( let i = 0; i < 30; i ++ ) { const m = ( a + b ) / 2; if ( glow( m ) < L ) a = m; else b = m; } return ( a + b ) / 2; }

// CIE 1931 colour matching functions, multi-lobe fit of Wyman, Sloan and Shirley ( 2013 )
const g = ( x, m, a, b ) => { const t = ( x - m ) / ( x < m ? a : b ); return Math.exp( - 0.5 * t * t ); };
const cie = l => [ 1.056 * g( l, 599.8, 37.9, 31 ) + 0.362 * g( l, 442, 16, 26.7 ) - 0.065 * g( l, 501.1, 20.4, 26.2 ), 0.821 * g( l, 568.8, 46.9, 40.5 ) + 0.286 * g( l, 530.9, 16.3, 31.1 ), 1.217 * g( l, 437, 11.8, 36 ) + 0.681 * g( l, 459, 26, 13.8 ) ];

/** Linear Rec.709 chromaticity of a black body, luminance 1. */
export function blackbody( T ) {

	let X = 0, Y = 0, Z = 0;
	for ( let l = 380; l <= 780; l += 10 ) { const c = cie( l ), e = Math.pow( l / 560, - 5 ) / ( Math.exp( 1.4388e7 / ( l * T ) ) - 1 ); X += c[ 0 ] * e; Y += c[ 1 ] * e; Z += c[ 2 ] * e; }
	X /= Y; Z /= Y;
	const r = 3.2406 * X - 1.5372 - 0.4986 * Z, gr = - 0.9689 * X + 1.8758 + 0.0415 * Z, b = 0.0557 * X - 0.204 + 1.057 * Z;
	return [ Math.max( 0, r ), Math.max( 0, gr ), Math.max( 0, b ) ];

}

/** 256 x 1 half float texture: u -> emitted radiance, linear RGB. */
export function createGlowTexture() {

	const N = 256, d = new Uint16Array( N * 4 ), H = THREE.DataUtils.toHalfFloat;
	for ( let i = 0; i < N; i ++ ) {

		const u = i / ( N - 1 ), L = glow( u ) * Math.min( 1, u * 12 ), c = blackbody( T0 + TSPAN * u );
		// Near infrared leaks into the green pixels of a camera and sodium adds its yellow: dying flames are filmed rust brown, not crimson, and the hot parts of burning fuel yellow
		const ramp = ( a, b ) => { const t = Math.min( 1, Math.max( 0, ( u - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };
		c[ 1 ] = Math.max( c[ 1 ], 0.17 * c[ 0 ] ) + 0.22 * c[ 0 ] * ramp( 0.2, 0.38 ) * ( 1 - ramp( 0.45, 0.65 ) );
		for ( let k = 0; k < 3; k ++ ) d[ i * 4 + k ] = H( c[ k ] * L ); d[ i * 4 + 3 ] = H( 1 );

	}

	const t = new THREE.DataTexture( d, N, 1, THREE.RGBAFormat, THREE.HalfFloatType ); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;

}
`,h=`effect-books`,g=`books`,_=e=>{let t=0xdeadbeef,n=0x41c6ce57;for(let r=0;r<e.length;r++){let i=e.charCodeAt(r);t=Math.imul(t^i,0x9e3779b1),n=Math.imul(n^i,0x5f356495)}return t=Math.imul(t^t>>>16,0x85ebca6b)^Math.imul(n^n>>>13,0xc2b2ae35),n=Math.imul(n^n>>>16,0x85ebca6b)^Math.imul(t^t>>>13,0xc2b2ae35),(4294967296*(2097151&n)+(t>>>0)).toString(36)},v=e=>`${_(p+m)}-${e}`,y=null,b=()=>y??=new Promise(e=>{if(typeof indexedDB>`u`)return e(null);let t;try{t=indexedDB.open(h,1)}catch{return e(null)}t.onupgradeneeded=()=>t.result.createObjectStore(g),t.onsuccess=()=>{t.result.onversionchange=()=>{t.result.close(),y=null},e(t.result)},t.onerror=t.onblocked=()=>e(null)}),x=(e,t=3e3)=>Promise.race([S(e),new Promise(e=>setTimeout(e,t,null))]);async function S(e){try{let t=await b();if(!t)return null;let n=await new Promise(e=>{let n=t.transaction(g).objectStore(g).get(`set`);n.onsuccess=()=>e(n.result),n.onerror=()=>e(null)});return n?.key===e?await Promise.all(n.parts.map(async e=>({...e,data:await e.data.arrayBuffer()}))):null}catch{return null}}async function C(e,t,n,r=4){let i=await b();if(!i)return!1;let a=[];for(let t=0;t<n.length;t++)for(let i=0;i<n[t].depthOrArrayLayers;i+=r){let o=n[t],s=Math.min(r,o.depthOrArrayLayers-i),c=o.width*4,l=e.createBuffer({size:c*o.height*s,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),u=e.createCommandEncoder();u.copyTextureToBuffer({texture:o,origin:[0,0,i]},{buffer:l,bytesPerRow:c,rowsPerImage:o.height},[o.width,o.height,s]),e.queue.submit([u.finish()]),await l.mapAsync(GPUMapMode.READ),a.push({t,layer:i,layers:s,data:new Blob([l.getMappedRange()])}),l.unmap(),l.destroy()}return new Promise(e=>{let n=i.transaction(g,`readwrite`);n.oncomplete=()=>e(!0),n.onerror=n.onabort=()=>e(!1),n.objectStore(g).put({key:t,parts:a},`set`)})}var w=.125,T=4,E=256,D=[{name:`blast`,kind:0,size:[96,96,96],seeds:[3],warm:5,steps:e=>e<8?1:e<22?2:3,buoy:.05,conf:.15,cool:.05,burn:.09,expand:.2,soot:.5,r:21,y:45,push:3.4,decay:5,noise:.05,drift:.12,kSoot:.42,kDust:.2,fade:.004,glow:1},{name:`fuel`,kind:1,size:[96,96,96],seeds:[5],warm:4,steps:e=>e<10?2:3,buoy:.075,conf:.14,cool:.024,burn:.05,expand:.12,soot:.45,r:16,y:36,push:2.1,decay:6,noise:.05,drift:.3,kSoot:.4,kDust:.2,fade:.002,glow:1},{name:`billow`,kind:2,size:[96,96,96],seeds:[7,19],warm:3,steps:e=>e<10?2:3,buoy:.03,conf:.15,cool:.012,burn:0,expand:0,soot:0,r:29,y:44,push:.7,decay:12,noise:.045,drift:.1,kSoot:.3,kDust:.3,fade:.002,glow:0},{name:`dirt`,kind:3,size:[96,96,96],seeds:[11],warm:3,steps:()=>1,buoy:0,conf:0,cool:0,burn:0,expand:0,soot:0,r:10,y:8,push:0,decay:38,noise:0,drift:0,kSoot:.3,kDust:.26,fade:0,glow:0,press:0},{name:`wisp`,kind:4,size:[80,80,80],seeds:[13],warm:10,steps:()=>2,buoy:.02,conf:.1,cool:.01,burn:0,expand:0,soot:0,r:34,y:40,push:.25,decay:20,noise:.06,drift:0,kSoot:.09,kDust:.09,fade:.004,glow:0},{name:`flame`,kind:5,size:[64,128,64],seeds:[17],warm:60,steps:()=>2,buoy:.22,conf:.16,cool:.035,burn:.1,expand:.1,soot:.25,r:13,y:10,push:.4,decay:0,noise:.07,drift:0,kSoot:.16,kDust:.2,fade:.02,glow:1},{name:`jet`,kind:6,size:[64,128,64],seeds:[23],warm:60,steps:()=>2,buoy:.12,conf:.1,cool:.014,burn:.12,expand:.08,soot:.12,r:8,y:8,push:4.2,decay:0,noise:.05,drift:0,kSoot:.16,kDust:.2,fade:.012,glow:1}],O={};{let e=0;for(let t of D)O[t.name]={first:e,count:t.seeds.length*4,aspect:t.size[0]/t.size[1]},e+=t.seeds.length*4}var k=D.reduce((e,t)=>e+t.seeds.length*4,0),A=`
struct P {
	n: vec4f,      // grid size, seed
	t: vec4f,      // step index since start, first recorded step, kind, cool
	f: vec4f,      // buoyancy, confinement, noise, drift
	c: vec4f,      // burn, expand, soot yield, fade
	s: vec4f,      // source radius, height, push, decay
	k: vec4f,      // optical depth per cell of soot, of dust, steps per frame, cell size in pixels
	o: vec4f,      // atlas cell x, y ( pixels ), layer, view
	g: vec4f,      // glow on or off, share of the pressure force applied, drag
};
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var lin: sampler;
fn inside( p: vec3i ) -> vec3i { return clamp( p, vec3i( 0 ), vec3i( u.n.xyz ) - 1 ); }
fn h11( x: f32 ) -> f32 { return fract( sin( x * 127.1 + 311.7 ) * 43758.5453 ); }
fn h13( x: f32 ) -> vec3f { return vec3f( h11( x ), h11( x + 17.3 ), h11( x + 41.9 ) ); }
// rounded box: matter thins out before it can show a straight edge
fn wall( p: vec3f ) -> f32 { let q = abs( p / u.n.xyz * 2.0 - 1.0 ); let q4 = q * q * q * q; return 1.0 - smoothstep( 0.62, 1.0, sqrt( sqrt( q4.x + q4.y + q4.z ) ) ); }
fn glow( v: f32 ) -> f32 { let T = 900.0 + ${s}.0 * clamp( v, 0.0, 1.0 ); return 24.0 * exp( - 23980.0 * ( 1.0 / T - 1.0 / 2042.0 ) ) / ( 1.0 + pow( T / 1700.0, 7.0 ) ); }
`,j=`
@group(0) @binding(0) var dst: texture_storage_3d<rgba16float, write>;
fn hash( q: vec3i, per: i32, s: i32 ) -> vec3f {
	let p = ( ( q % per ) + per ) % per; var x = ( u32( p.x ) * 1597334677u ) ^ ( u32( p.y ) * 3812015801u ) ^ ( u32( p.z ) * 2798796415u ) ^ ( u32( s ) * 1183186591u );
	x = ( x ^ ( x >> 15u ) ) * 2246822519u; let a = x ^ ( x >> 13u ); let b = a * 3266489917u; let c = ( b ^ ( b >> 16u ) ) * 668265263u;
	return vec3f( f32( a & 0xffffu ), f32( ( b >> 8u ) & 0xffffu ), f32( ( c >> 12u ) & 0xffffu ) ) / 32767.5 - 1.0;
}
fn grad( p: vec3f, per: i32, s: i32 ) -> f32 {
	let i = vec3i( floor( p ) ); let f = fract( p ); let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); var r = array<f32, 8>();
	for ( var k = 0; k < 8; k ++ ) { let o = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 ); r[ k ] = dot( hash( i + o, per, s ), f - vec3f( o ) ); }
	let a = mix( mix( r[ 0 ], r[ 1 ], w.x ), mix( r[ 2 ], r[ 3 ], w.x ), w.y ); let b = mix( mix( r[ 4 ], r[ 5 ], w.x ), mix( r[ 6 ], r[ 7 ], w.x ), w.y ); return mix( a, b, w.z );
}
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let p = ( vec3f( id ) + 0.5 ) / 64.0; var o = vec4f( 0 );
	for ( var c = 0; c < 4; c ++ ) { var a = 1.0; var per = 4; for ( var k = 0; k < 4; k ++ ) { o[ c ] += a * grad( p * f32( per ), per, c * 7 + k ); a *= 0.5; per *= 2; } }
	textureStore( dst, id, o );
}`,M=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var velO: texture_storage_3d<rgba16float, write>;
@group(0) @binding(5) var scaO: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3f( id ) + 0.5; let v = textureLoad( vel, id, 0 ).xyz - vec3f( 0, u.f.w, 0 ); let q = ( p - v ) / u.n.xyz;
	textureStore( velO, id, vec4f( textureSampleLevel( vel, lin, q, 0.0 ).xyz, 0.0 ) ); textureStore( scaO, id, textureSampleLevel( sca, lin, q, 0.0 ) );
}`,ee=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var velT: texture_3d<f32>;
@group(0) @binding(5) var scaT: texture_3d<f32>;
@group(0) @binding(6) var noi: texture_3d<f32>;
@group(0) @binding(7) var rep: sampler;
@group(0) @binding(8) var velO: texture_storage_3d<rgba16float, write>;
@group(0) @binding(9) var scaO: texture_storage_3d<rgba16float, write>;
fn fbm( p: vec3f ) -> vec4f { return textureSampleLevel( noi, rep, p, 0.0 ); }
// x soot, y temperature, z fuel, w dust
fn source( p: vec3f, v: ptr<function, vec3f>, s: ptr<function, vec4f>, t: f32 ) {
	let N = u.n.xyz; let c = vec3f( N.x * 0.5, u.s.y, N.z * 0.5 ); let d = p - c; let r = length( d ) + 1e-4; let dir = d / r; let seed = u.n.w; let R = u.s.x; let kind = i32( u.t.z );
	let n = fbm( p / 64.0 * 0.5 + seed * 0.137 ); let nd = fbm( dir * 0.21 + seed * 0.37 );
	if ( kind == 0 ) {
		if ( t < 1.0 ) { let k = smoothstep( R * ( 1.15 + 0.5 * n.x ), R * ( 0.75 + 0.5 * n.x ), r ); let m = fbm( p / 64.0 * 1.1 + seed * 0.43 ); * s = vec4f( 0.7, 1.3 * smoothstep( - 0.42, 0.22, m.x ) + 0.1, 1.1 * smoothstep( - 0.1, 0.5, m.y ), 0.0 ) * k; }
		let g = u.s.z * exp( - t / u.s.w ) * ( 0.75 + 1.5 * nd.x ); let now = R + u.s.z * u.s.w * ( 1.0 - exp( - t / u.s.w ) ); let e = r / now;
		if ( t < 26.0 ) { let w = select( e, 1.0 / ( e * e ), e > 1.0 ); * v = mix( * v, dir * g * w, exp( - t / 9.0 ) ); }
	} else if ( kind == 1 ) {
		if ( t < 1.0 ) { let q = d / vec3f( 1.15, 0.8, 1.15 ); let rr = length( q ); let k = smoothstep( R * ( 1.2 + 0.7 * n.x ), R * ( 0.7 + 0.7 * n.x ), rr ); * s = vec4f( 0.5, 0.95 + 0.3 * n.y, 1.9, 0.0 ) * k; }
		let g = u.s.z * exp( - t / u.s.w ) * ( 0.8 + 1.1 * nd.x ); let now = R + u.s.z * u.s.w * ( 1.0 - exp( - t / u.s.w ) ); let e = r / now;
		if ( t < 24.0 ) { let w = select( e, 1.0 / ( e * e ), e > 1.0 ); * v = mix( * v, ( dir * g + vec3f( 0, 0.7 * g, 0 ) ) * w, exp( - t / 8.0 ) ); }
	} else if ( kind == 2 ) {
		if ( t < 1.0 ) {
			var k = 0.0; var vv = vec3f( 0 );
			for ( var i = 0; i < 22; i ++ ) { let h = h13( seed * 13.0 + f32( i ) * 3.7 ) * 2.0 - 1.0; let l = max( length( h ), 0.2 ); let o = h / l * pow( h11( seed + f32( i ) * 9.1 ), 0.5 ) * R * vec3f( 0.82, 0.74, 0.82 ); let q = R * ( 0.26 + 0.24 * h11( seed * 3.0 + f32( i ) * 5.3 ) ); let e = length( d - o ) + 5.0 * n.x; let b = smoothstep( q, q * 0.72, e ); k = max( k, b ); vv += normalize( o + 1e-3 ) * b * u.s.z + cross( normalize( d - o + 1e-3 ), h ) * b * 0.8; }
			* s = vec4f( 1.0, 0.75 + 0.6 * n.y, 0.0, 0.0 ) * k; * v = vv;
		}
	} else if ( kind == 3 ) {
		// ballistic, so written down instead of solved: every direction has its own reach, noise travels with the earth, gravity bends the tips over
		let T = t / u.s.w; let g = 1.0 - exp( - T * 3.2 ); let fall = 9.0 * T * T; let e = vec3f( d.x, d.y + fall * clamp( r / ( 0.7 * N.y ), 0.0, 1.0 ), d.z ); let q = length( e ) + 1e-4; let w = e / q;
		let a = fbm( w * 0.85 + seed * 0.21 ); let spike = pow( clamp( 0.42 + 1.5 * a.x, 0.0, 1.0 ), 1.4 ); let el = smoothstep( - 0.12, 0.45, w.y );
		let L = N.y * 0.88 * ( 0.26 + 0.74 * spike ) * ( 0.35 + 0.65 * el ) * g + 2.0; let x = q / L;
		let m = fbm( vec3f( w * ( 1.4 + 0.5 * x ) + seed * 0.7 ) ) * 0.6 + fbm( e / ( 24.0 + 90.0 * g ) + seed ) * 0.5;
		let rho = clamp( 1.0 - smoothstep( 0.45, 1.0, x + 0.32 * m.y ) - ( 0.25 + 1.2 * T ) * smoothstep( 0.05, 0.9, x ) * max( 0.5 + 1.3 * m.z, 0.0 ), 0.0, 1.0 ) * smoothstep( - 0.2, 0.05, w.y );
		* s = vec4f( 0.12 * rho, 0.0, 0.0, ( 2.4 - 1.6 * g ) * rho ); * v = w * x * N.y * 0.6 * exp( - T * 3.2 ) * 3.2 / u.s.w - vec3f( 0, 18.0 * T / u.s.w * x, 0 );
	} else if ( kind == 4 ) {
		if ( t < 1.0 ) { let m = fbm( p / 64.0 * 0.42 + seed * 0.71 ); let e = r / R; let f = 1.0 - smoothstep( 0.25, 1.0, e + 0.55 * m.x ); * s = vec4f( pow( clamp( f * ( 0.55 + 1.7 * m.y ), 0.0, 1.0 ), 1.3 ) * 1.4, 0.5 * f, 0.0, 0.0 ); * v = m.xzw * 1.6 + dir * u.s.z; }
	} else {
		let w = fbm( vec3f( p.x, 0.0, p.z ) / 64.0 * 0.8 + vec3f( 0.0, t * 0.011, seed * 0.19 ) ); let l = length( d.xz ); let k = smoothstep( R, R * 0.55, l + 5.0 * w.x + max( - d.y, 0.0 ) * 2.0 ) * ( 1.0 - smoothstep( 1.0, 5.0, abs( d.y ) ) );
		let pulse = 0.75 + 0.6 * fbm( vec3f( t * 0.013, seed, 0.3 ) ).x + 0.7 * w.y;
		if ( kind == 5 ) { * s = max( * s, vec4f( 0.12, 0.75, 1.25 * clamp( pulse, 0.2, 1.4 ), 0.0 ) * k ); * v += vec3f( w.z * 0.7, u.s.z * pulse, w.w * 0.7 ) * k; }
		else { * s = max( * s, vec4f( 0.18, 1.15, 1.1, 0.0 ) * k ); * v = mix( * v, vec3f( w.z * 0.9, u.s.z * clamp( pulse, 0.6, 1.5 ), w.w * 0.9 ), k * 0.8 ); }
	}
}
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let N = u.n.xyz; let p = vec3f( id ) + 0.5; let dr = vec3f( 0, u.f.w, 0 ); let v0 = textureLoad( vel, id, 0 ).xyz; let s0 = textureLoad( sca, id, 0 ); let b = ( p + v0 - dr ) / N;
	var v = textureLoad( velT, id, 0 ).xyz; var s = textureLoad( scaT, id, 0 );
	let vb = textureSampleLevel( velT, lin, b, 0.0 ).xyz; let sb = textureSampleLevel( scaT, lin, b, 0.0 );
	// limiter: never leave the range of the cells the value came from
	let q = vec3i( floor( p - v0 + dr - 0.5 ) ); var lo = vec4f( 1e9 ); var hi = vec4f( - 1e9 ); var vl = vec3f( 1e9 ); var vh = vec3f( - 1e9 );
	for ( var k = 0; k < 8; k ++ ) { let o = inside( q + vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 ) ); let a = textureLoad( sca, o, 0 ); let w = textureLoad( vel, o, 0 ).xyz; lo = min( lo, a ); hi = max( hi, a ); vl = min( vl, w ); vh = max( vh, w ); }
	s = clamp( s + 0.5 * ( s0 - sb ), lo, hi ); v = clamp( v + 0.5 * ( v0 - vb ), vl, vh );
	source( p, & v, & s, u.t.x );
	// burning: needs heat and fuel, gives heat, soot and volume
	let rate = s.z * u.c.x * smoothstep( 0.12, 0.4, s.y ); s.z -= rate; s.y += rate * 1.15; s.x += rate * u.c.z;
	s.y -= u.t.w * s.y * ( 0.35 + s.y * s.y * 1.6 );
	s = max( s * ( 1.0 - u.c.w * vec4f( 1, 0, 0.3, 1 ) ) - vec4f( 2e-4, 0, 0, 2e-4 ), vec4f( 0 ) );
	let e = wall( p ); s *= mix( 0.86, 1.0, e ); v *= mix( 0.9, 1.0, e ) * ( 1.0 - u.g.z );
	textureStore( velO, id, vec4f( v, rate * u.c.y ) ); textureStore( scaO, id, s );
}`,N=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let x = vec3i( 1, 0, 0 ); let y = vec3i( 0, 1, 0 ); let z = vec3i( 0, 0, 1 );
	let dx = V( p + x ) - V( p - x ); let dy = V( p + y ) - V( p - y ); let dz = V( p + z ) - V( p - z );
	let w = 0.5 * vec3f( dy.z - dz.y, dz.x - dx.z, dx.y - dy.x ); textureStore( dst, id, vec4f( w, length( w ) ) );
}`,P=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var sca: texture_3d<f32>;
@group(0) @binding(4) var crl: texture_3d<f32>;
@group(0) @binding(5) var noi: texture_3d<f32>;
@group(0) @binding(6) var rep: sampler;
@group(0) @binding(7) var velO: texture_storage_3d<rgba16float, write>;
fn W( p: vec3i ) -> f32 { return textureLoad( crl, inside( p ), 0 ).w; }
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let v = textureLoad( vel, id, 0 ); let s = textureLoad( sca, id, 0 ); let w = textureLoad( crl, id, 0 ).xyz;
	let g = vec3f( W( p + vec3i( 1, 0, 0 ) ) - W( p - vec3i( 1, 0, 0 ) ), W( p + vec3i( 0, 1, 0 ) ) - W( p - vec3i( 0, 1, 0 ) ), W( p + vec3i( 0, 0, 1 ) ) - W( p - vec3i( 0, 0, 1 ) ) );
	var a = cross( g / ( length( g ) + 1e-3 ), w ) * u.f.y; let m = clamp( s.x + s.w + s.y + s.z, 0.0, 1.0 );
	a.y += s.y * u.f.x - s.w * 0.035 - s.x * 0.004;
	// small eddies the grid would otherwise lose: curl of a drifting noise potential
	let q = ( vec3f( id ) + 0.5 ) / 64.0 * 0.36 + vec3f( u.n.w * 0.31, - u.t.x * 0.004, u.n.w * 0.17 ); let e = 1.0 / 64.0;
	let nx = textureSampleLevel( noi, rep, q + vec3f( e, 0, 0 ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( e, 0, 0 ), 0.0 ).xyz;
	let ny = textureSampleLevel( noi, rep, q + vec3f( 0, e, 0 ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( 0, e, 0 ), 0.0 ).xyz;
	let nz = textureSampleLevel( noi, rep, q + vec3f( 0, 0, e ), 0.0 ).xyz - textureSampleLevel( noi, rep, q - vec3f( 0, 0, e ), 0.0 ).xyz;
	a += vec3f( ny.z - nz.y, nz.x - nx.z, nx.y - ny.x ) * u.f.z * 4.0 * m;
	// a little viscosity against the odd-even waves of a collocated grid
	let mean = ( V( p + vec3i( 1, 0, 0 ) ) + V( p - vec3i( 1, 0, 0 ) ) + V( p + vec3i( 0, 1, 0 ) ) + V( p - vec3i( 0, 1, 0 ) ) + V( p + vec3i( 0, 0, 1 ) ) + V( p - vec3i( 0, 0, 1 ) ) ) / 6.0;
	textureStore( velO, id, vec4f( clamp( mix( v.xyz, mean, 0.12 ) + a, vec3f( - 7 ), vec3f( 7 ) ), v.w ) );
}`,te=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<r32float, write>;
fn V( p: vec3i ) -> vec3f { return textureLoad( vel, inside( p ), 0 ).xyz; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let d = V( p + vec3i( 1, 0, 0 ) ).x - V( p - vec3i( 1, 0, 0 ) ).x + V( p + vec3i( 0, 1, 0 ) ).y - V( p - vec3i( 0, 1, 0 ) ).y + V( p + vec3i( 0, 0, 1 ) ).z - V( p - vec3i( 0, 0, 1 ) ).z;
	textureStore( dst, id, vec4f( 0.5 * d - textureLoad( vel, id, 0 ).w ) );
}`,ne=A+`
@group(0) @binding(2) var src: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id * 4u >= vec3u( u.n.xyz ) ) ) { return; }
	var a = 0.0; for ( var k = 0u; k < 64u; k ++ ) { a += textureLoad( src, id * 4u + vec3u( k & 3u, ( k >> 2u ) & 3u, k >> 4u ), 0 ).x; }
	textureStore( dst, id, vec4f( a / 64.0 * 16.0, 0, 0, 0 ) );
}`,re=(e,t)=>A+`
@group(0) @binding(2) var prs: texture_3d<f32>;
@group(0) @binding(3) var div: texture_3d<f32>;
@group(0) @binding(4) var dst: texture_storage_3d<${t}, write>;
fn S( p: vec3i, n: vec3i ) -> f32 { return select( 0.0, textureLoad( prs, p, 0 ).x, all( p >= vec3i( 0 ) ) && all( p < n ) ); }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = vec3i( u.n.xyz ) / ${e}; let p = vec3i( id ); if ( any( p >= n ) ) { return; }
	let s = S( p + vec3i( 1, 0, 0 ), n ) + S( p - vec3i( 1, 0, 0 ), n ) + S( p + vec3i( 0, 1, 0 ), n ) + S( p - vec3i( 0, 1, 0 ), n ) + S( p + vec3i( 0, 0, 1 ), n ) + S( p - vec3i( 0, 0, 1 ), n );
	textureStore( dst, id, vec4f( ( s - textureLoad( div, id, 0 ).x ) / 6.0 ) );
}`,ie=A+`
@group(0) @binding(2) var src: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<r32float, write>;
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	textureStore( dst, id, vec4f( textureSampleLevel( src, lin, ( vec3f( id ) + 0.5 ) / u.n.xyz, 0.0 ).x, 0, 0, 0 ) );
}`,ae=A+`
@group(0) @binding(2) var vel: texture_3d<f32>;
@group(0) @binding(3) var prs: texture_3d<f32>;
@group(0) @binding(4) var velO: texture_storage_3d<rgba16float, write>;
fn S( p: vec3i ) -> f32 { return textureLoad( prs, inside( p ), 0 ).x; }
@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	if ( any( id >= vec3u( u.n.xyz ) ) ) { return; }
	let p = vec3i( id ); let g = vec3f( S( p + vec3i( 1, 0, 0 ) ) - S( p - vec3i( 1, 0, 0 ) ), S( p + vec3i( 0, 1, 0 ) ) - S( p - vec3i( 0, 1, 0 ) ), S( p + vec3i( 0, 0, 1 ) ) - S( p - vec3i( 0, 0, 1 ) ) );
	textureStore( velO, id, vec4f( textureLoad( vel, id, 0 ).xyz - 0.5 * u.g.y * g, 0.0 ) );
}`,F=e=>A+`
@group(0) @binding(2) var sca: texture_3d<f32>;
@group(0) @binding(3) var dst: texture_storage_3d<rgba16float, write>;
fn at( a: u32, b: u32, i: u32 ) -> vec3u { return ${[`vec3u( i, a, b )`,`vec3u( a, i, b )`,`vec3u( a, b, i )`][e]}; }
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = u32( u.n[ ${e} ] ); if ( any( at( id.x, id.y, 0u ) >= vec3u( u.n.xyz ) ) ) { return; }
	var d = array<f32, 128>(); var total = 0.0;
	for ( var i = 0u; i < n; i ++ ) { let s = textureLoad( sca, at( id.x, id.y, i ), 0 ); d[ i ] = s.x * u.k.x + s.w * u.k.y; total += d[ i ]; }
	var a = 0.0; for ( var i = 0u; i < n; i ++ ) { let m = a + 0.5 * d[ i ]; textureStore( dst, at( id.x, id.y, i ), vec4f( total - m, m, 0, 0 ) ); a += d[ i ]; }   // x: towards +, y: towards -
}`,oe=A+`
@group(0) @binding(2) var sca: texture_3d<f32>;
@group(0) @binding(3) var vel: texture_3d<f32>;
@group(0) @binding(4) var lx: texture_3d<f32>;
@group(0) @binding(5) var ly: texture_3d<f32>;
@group(0) @binding(6) var lz: texture_3d<f32>;
@group(0) @binding(7) var outA: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(8) var outB: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(9) var outC: texture_storage_2d_array<rgba8unorm, write>;
// single scattering plus a slowly decaying tail for light that has bounced several times
fn lit( t: f32 ) -> f32 { return 0.66 * exp( - t ) + 0.34 * exp( - 0.22 * t ); }
fn unglow( L: f32 ) -> f32 { var a = 0.0; var b = 1.0; for ( var i = 0; i < 9; i ++ ) { let m = 0.5 * ( a + b ); if ( glow( m ) < L ) { a = m; } else { b = m; } } return 0.5 * ( a + b ); }
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let C = u.k.w; if ( f32( id.x ) >= C || f32( id.y ) >= C ) { return; }
	let q = ( vec2f( id.xy ) + 0.5 ) / C; let N = u.n.xyz; let view = i32( u.o.w );
	// four sides: right and forward axes of the viewer
	var R = vec3f( 1, 0, 0 ); var F = vec3f( 0, 0, - 1 ); if ( view == 1 ) { R = vec3f( 0, 0, - 1 ); F = vec3f( - 1, 0, 0 ); } else if ( view == 2 ) { R = vec3f( - 1, 0, 0 ); F = vec3f( 0, 0, 1 ); } else if ( view == 3 ) { R = vec3f( 0, 0, 1 ); F = vec3f( 1, 0, 0 ); }
	let steps = 120; let ds = N.x / f32( steps ); let start = vec3f( 0.5 * N.x, ( 1.0 - q.y ) * N.y, 0.5 * N.z ) + R * ( q.x - 0.5 ) * N.x - F * 0.5 * N.x;
	var tr = 1.0; var side = vec4f( 0 ); var fb = vec2f( 0 ); var E = 0.0; var mv = vec2f( 0 ); var dust = 0.0; var mean = vec2f( 0 );
	for ( var i = 0; i < steps; i ++ ) {
		let p = ( start + F * ( f32( i ) + 0.5 ) * ds ) / N; let s = textureSampleLevel( sca, lin, p, 0.0 ); let v = textureSampleLevel( vel, lin, p, 0.0 ).xyz - vec3f( 0, u.f.w, 0 ); mean += vec2f( dot( v, R ), v.y ) / f32( steps );
		let so = s.x * u.k.x; let du = s.w * u.k.y; let hot = s.z * smoothstep( 0.3, 0.8, s.y ) * 0.05; let sig = so + du + hot; if ( sig < 1e-4 ) { continue; }
		let X = textureSampleLevel( lx, lin, p, 0.0 ).xy; let Y = textureSampleLevel( ly, lin, p, 0.0 ).xy; let Z = textureSampleLevel( lz, lin, p, 0.0 ).xy;
		var r = X; var f = Z; if ( view == 1 ) { r = Z.yx; f = X; } else if ( view == 2 ) { r = X.yx; f = Z.yx; } else if ( view == 3 ) { r = Z; f = X.yx; }
		let a = tr * ( 1.0 - exp( - sig * ds ) );
		side += a * vec4f( lit( r.x ), lit( r.y ), lit( Y.x ), lit( Y.y ) ); fb += a * vec2f( lit( f.x ), lit( f.y ) );
		E += a * glow( ( s.y * 1800.0 ) / ${s}.0 ) * step( 0.02, s.y ) * u.g.x; mv += a * vec2f( dot( v, R ), v.y ); dust += a * du / sig; tr *= exp( - sig * ds );
	}
	let al = 1.0 - tr; let edge = smoothstep( 0.0, 0.05, min( min( q.x, 1.0 - q.x ), min( q.y, 1.0 - q.y ) ) );
	let at = vec2u( u.o.xy ) + id.xy; let layer = u32( u.o.z );
	textureStore( outA, at, layer, side * edge ); textureStore( outB, at, layer, vec4f( fb, unglow( E ), al ) * edge );
	if ( ( id.x & 1u ) == 0u && ( id.y & 1u ) == 0u ) {
		let m = mix( mean, mv / max( al, 1e-3 ), smoothstep( 0.0, 0.15, al ) ) * u.k.z / vec2f( N.x, N.y ) / ${w};
		textureStore( outC, at / 2u, layer, vec4f( clamp( vec2f( m.x, - m.y ), vec2f( - 1 ), vec2f( 1 ) ) * 0.5 + 0.5, dust / max( al, 1e-3 ), 1.0 ) );
	}
}`,se=`
@group(0) @binding(0) var src: texture_2d_array<f32>;
@group(0) @binding(1) var dst: texture_storage_2d_array<rgba8unorm, write>;
@compute @workgroup_size( 8, 8, 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	let n = textureDimensions( dst ); if ( id.x >= n.x || id.y >= n.y ) { return; } let p = id.xy * 2u; let l = id.z;
	textureStore( dst, id.xy, l, 0.25 * ( textureLoad( src, p, l, 0 ) + textureLoad( src, p + vec2u( 1, 0 ), l, 0 ) + textureLoad( src, p + vec2u( 0, 1 ), l, 0 ) + textureLoad( src, p + vec2u( 1, 1 ), l, 0 ) ) );
}`,ce=`@group(0) @binding(0) var dst: texture_storage_3d<rgba16float, write>; @compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) { textureStore( dst, id, vec4f( 0 ) ); }`;async function I(e,{cell:n=128,only:a=null,progress:o=null,cache:s=!a}={}){let c=e.backend.device,l=performance.now(),u=n*6,d=[],f=s?v(n):null,p=s?await x(f):null,m=async(e,t)=>{let n=c.createShaderModule({label:`vfx `+e,code:t});return c.createComputePipelineAsync({label:`vfx `+e,layout:`auto`,compute:{module:n,entryPoint:`main`}})},h=await m(`mips`,se),[g,_,y,b,S,w,A,I,le,ue,de,L,R,z,B,V]=p?[]:await Promise.all([m(`noise`,j),m(`advect`,M),m(`react`,ee),m(`curl`,N),m(`force`,P),m(`diverge`,te),m(`restrict`,ne),m(`jacobi coarse`,re(4,`rgba16float`)),m(`prolong`,ie),m(`jacobi`,re(1,`r32float`)),m(`project`,ae),m(`shade x`,F(0)),m(`shade y`,F(1)),m(`shade z`,F(2)),m(`march`,oe),m(`clear`,ce)]),et=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST,H=(e,t)=>c.createTexture({label:e,size:[t,t,k],format:`rgba8unorm`,mipLevelCount:T,usage:et}),U=H(`vfx light`,u),W=H(`vfx light fire alpha`,u),G=H(`vfx motion`,u/2),K=(e,t)=>e.createView({dimension:`2d-array`,baseMipLevel:t,mipLevelCount:1});if(p)for(let{t:e,layer:t,layers:n,data:r}of p){let i=[U,W,G][e];c.queue.writeTexture({texture:i,origin:[0,0,t]},r,{bytesPerRow:i.width*4,rowsPerImage:i.height},[i.width,i.height,n])}let q=c.createSampler({magFilter:`linear`,minFilter:`linear`}),tt=c.createSampler({magFilter:`linear`,minFilter:`linear`,addressModeU:`repeat`,addressModeV:`repeat`,addressModeW:`repeat`}),J=(e,t=`rgba16float`)=>{let n=c.createTexture({size:e,dimension:`3d`,format:t,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING});return d.push(n),n.createView()},Y=(e,t)=>c.createBindGroup({layout:e.getBindGroupLayout(0),entries:t.map((e,t)=>e===null?null:{binding:t,resource:e}).filter(Boolean)}),nt=(e,t,n)=>{let r=e.beginComputePass();r.setPipeline(V),t.forEach((e,t)=>{r.setBindGroup(0,Y(V,[e])),r.dispatchWorkgroups(...n[t].map(e=>Math.ceil(e/4)))}),r.end()},X=p?null:J([64,64,64]);if(!p){let e=c.createCommandEncoder(),t=e.beginComputePass();t.setPipeline(g),t.setBindGroup(0,Y(g,[X])),t.dispatchWorkgroups(16,16,16),t.end(),c.queue.submit([e.finish()])}let rt=new Map,Z={},Q=[],it=p?[]:D.filter(e=>!a||a.includes(e.name)),at=it.reduce((e,t)=>e+t.seeds.length,0)*36,ot=0;for(let e of it)for(let t=0;t<e.seeds.length;t++){let r=performance.now(),[i,a,s]=e.size,l=e.size.join(),u=rt.get(l);if(!u){let e=[i,a,s],t=[i/4,a/4,s/4];rt.set(l,u={vel:J(e),velT:J(e),velN:J(e),sca:[J(e),J(e)],scaT:J(e),crl:J(e),div:J(e,`r32float`),prs:[J(e,`r32float`),J(e,`r32float`)],divC:J(t),prsC:[J(t),J(t)],l:[J(e),J(e),J(e)]})}let f=Array.from({length:36},(t,n)=>e.steps(n)),p=e.warm||0,m=p+f.reduce((e,t)=>e+t,0),h=O[e.name].first+t*4,g=new Float32Array((m+144)*E/4),v=(r,o,c,l,u,d,f)=>g.set([i,a,s,e.seeds[t],o,p,e.kind,e.cool,e.buoy,e.conf,e.noise,e.drift,e.burn,e.expand,e.soot,e.fade,e.r,e.y,e.push,e.decay,e.kSoot,e.kDust,c,n,l,u,d,f,e.glow,e.press??1,e.drag??0,0],r*E/4);for(let e=0;e<m;e++)v(e,e,1,0,0,0,0);for(let e=0;e<36;e++)for(let t=0;t<4;t++)v(m+e*4+t,0,f[Math.min(e+1,35)],e%6*n,Math.floor(e/6)*n,h+t,t);let x=c.createBuffer({size:g.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});c.queue.writeBuffer(x,0,g),d.push(x);let C=e=>({buffer:x,offset:e*E,size:128}),T=C(0),D={advect:[0,1].map(e=>Y(_,[T,q,u.vel,u.sca[e],u.velT,u.scaT])),curl:Y(b,[T,null,u.velN,u.crl]),div:Y(w,[T,null,u.velT,u.div]),restrict:Y(A,[T,null,u.div,u.divC]),jacC:[0,1].map(e=>Y(I,[T,null,u.prsC[e],u.divC,u.prsC[1-e]])),prolong:Y(le,[T,q,u.prsC[0],u.prs[0]]),jac:[0,1].map(e=>Y(ue,[T,null,u.prs[e],u.div,u.prs[1-e]])),proj:Y(de,[T,null,u.velT,u.prs[0],u.vel]),shade:[L,R,z].map((e,t)=>[0,1].map(n=>Y(e,[T,null,u.sca[n],u.l[t]])))},k=i/4,j=a/4,M=s/4,ee=[K(U,0),K(W,0),K(G,0)],N=0,P=0;{let e=c.createCommandEncoder();nt(e,[u.vel,u.sca[0],u.prsC[0]],[[i,a,s],[i,a,s],[k,j,M]]),c.queue.submit([e.finish()])}for(let e=0;e<36;e++){let t=c.createCommandEncoder(),r=t.beginComputePass(),l=(e,t,n=k,i=j,a=M)=>{r.setPipeline(e),r.setBindGroup(0,t),r.dispatchWorkgroups(n,i,a)},d=f[e]+(e===0?p:0);for(let e=0;e<d;e++,P++){l(_,D.advect[N]),l(y,Y(y,[C(P),q,u.vel,u.sca[N],u.velT,u.scaT,X,tt,u.velN,u.sca[1-N]])),N=1-N,l(b,D.curl),l(S,Y(S,[C(P),null,u.velN,u.sca[N],u.crl,X,tt,u.velT])),l(w,D.div),l(A,D.restrict,k/4,j/4,M/4);for(let e=0;e<24;e++)l(I,D.jacC[e&1],k/4,j/4,M/4);l(le,D.prolong);for(let e=0;e<6;e++)l(ue,D.jac[e&1]);l(de,D.proj)}l(L,D.shade[0][N],a/8,s/8,1),l(R,D.shade[1][N],i/8,s/8,1),l(z,D.shade[2][N],i/8,a/8,1);for(let t=0;t<4;t++)l(B,Y(B,[C(m+e*4+t),q,u.sca[N],u.vel,u.l[0],u.l[1],u.l[2],...ee]),Math.ceil(n/8),Math.ceil(n/8),1);r.end(),c.queue.submit([t.finish()]),Q.push(c.queue.onSubmittedWorkDone()),Q.length>2&&await Q.shift(),o&&++ot%12==0&&o(ot/at)}Z[e.name+t]=Math.round(performance.now()-r)}{let e=c.createCommandEncoder(),t=e.beginComputePass();t.setPipeline(h);for(let[e,n]of[[U,u],[W,u],[G,u/2]])for(let r=1;r<T;r++)t.setBindGroup(0,Y(h,[K(e,r-1),K(e,r)])),t.dispatchWorkgroups(Math.ceil((n>>r)/8),Math.ceil((n>>r)/8),k);t.end(),c.queue.submit([e.finish()])}await c.queue.onSubmittedWorkDone();for(let e of d)e.destroy();let $=e=>{let n=new t(e);return n.isArrayTexture=!0,n.image={width:e.width,height:e.height,depth:k},n.minFilter=i,n.magFilter=r,n.generateMipmaps=!1,n};return{a:$(U),b:$(W),c:$(G),cell:n,ms:performance.now()-l,times:Z,stored:!!p,keep:async()=>s&&!p&&C(c,f,[U,W,G]).catch(()=>!1),bytes:Math.round((2*u*u+u*u/4)*4*k*1.33),gpu:[U,W,G],dispose(){for(let e of[U,W,G])e.destroy()}}}export{I as a,D as i,k as n,s as o,w as r,f as s,O as t};