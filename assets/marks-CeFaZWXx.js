import{Kn as e,M as t,_ as n,ft as r,jn as i,jt as a,lr as o,pt as s,qn as c,ur as l,y as u}from"./three.webgpu-B47Lllad.js";import{S as d}from"./three.core-Cpep-tJX.js";import{a as f,s as p}from"./constants-CWaKBDrf.js";import{d as m,f as h,h as g,p as _,u as v,w as y}from"./heat-BJi6sMg1.js";var b=o(`
fn tvH( x: u32 ) -> u32 { let v = x * 747796405u + 2891336453u; let w = ( ( v >> ( ( v >> 28u ) + 4u ) ) ^ v ) * 277803737u; return ( w >> 22u ) ^ w; }
fn tvR1( i: i32, s: u32 ) -> f32 { return f32( tvH( bitcast<u32>( i ) + s * 1597334677u ) ) * 2.3283064e-10; }
fn tvR2( p: vec2i, s: u32 ) -> f32 { return f32( tvH( bitcast<u32>( p.x ) + tvH( bitcast<u32>( p.y ) + s ) ) ) * 2.3283064e-10; }
fn tvR22( p: vec2i, s: u32 ) -> vec2f { let a = tvH( bitcast<u32>( p.x ) + tvH( bitcast<u32>( p.y ) + s ) ); return vec2f( f32( a & 0xffffu ), f32( a >> 16u ) ) / 65535.0; }
fn tvN1( x: f32, s: u32 ) -> f32 { let i = floor( x ); let f = x - i; let k = i32( i ); return mix( tvR1( k, s ), tvR1( k + 1, s ), f * f * ( 3.0 - 2.0 * f ) ); }
fn tvN2( p: vec2f, s: u32 ) -> f32 {
	let i = floor( p ); let f = p - i; let u = f * f * ( 3.0 - 2.0 * f ); let k = vec2i( i );
	return mix( mix( tvR2( k, s ), tvR2( k + vec2i( 1, 0 ), s ), u.x ), mix( tvR2( k + vec2i( 0, 1 ), s ), tvR2( k + vec2i( 1, 1 ), s ), u.x ), u.y );
}

/** Heath from its dryness: x share of heather, y share of bare sand in the thin grass between, z grain. Heather is densest in the middle of its patches and gets thinner outwards, tuft by tuft; the patches are drawn out along the land. */
fn tvHeath( p: vec2f, dry: f32, wm: f32 ) -> vec3f {
	let q = p + 24.0 * ( vec2f( tvN2( p / 41.0, 501u ), tvN2( p / 41.0, 502u ) ) - 0.5 ); let r = vec2f( 0.47 * q.x + 0.17 * q.y, 0.94 * q.y - 0.34 * q.x );
	let u = 1.0 / ( 1.0 + exp( - 13.6 * ( tvN2( r / 53.0, 503u ) * 0.42 + tvN2( r / 19.0, 504u ) * 0.34 + tvN2( q / 7.3, 505u ) * 0.24 - 0.5 ) ) );
	let g = 1.0 / ( 1.0 + exp( - 11.0 * ( tvN2( vec2f( p.x + 0.3 * p.y, p.y - 0.3 * p.x ) / 2.9, 506u ) * 0.6 + tvN2( p / 1.1, 507u ) * 0.4 - 0.5 ) ) );
	let share = 0.24 + 0.72 * smoothstep( 0.4, 0.95, dry ); let soft = 0.34 + 0.08 * min( wm, 3.0 ); let dense = smoothstep( - 0.45, 0.45, share - u ) * 0.78 + 0.03;
	return vec3f( smoothstep( g - soft, g + soft, dense * ( 1.0 + 2.0 * soft ) - soft ), 0.03 + 0.4 * smoothstep( 0.55, 1.0, u ) * ( 1.0 - smoothstep( 0.5, 0.9, share ) ), g );
}

// periodic versions for tiling textures: per = lattice cells per tile
fn tvW( p: vec2i, per: i32 ) -> vec2i { return ( ( p % per ) + per ) % per; }
fn tvPN( p: vec2f, per: i32, s: u32 ) -> f32 {
	let i = floor( p ); let f = p - i; let u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); let k = vec2i( i );
	return mix( mix( tvR2( tvW( k, per ), s ), tvR2( tvW( k + vec2i( 1, 0 ), per ), s ), u.x ), mix( tvR2( tvW( k + vec2i( 0, 1 ), per ), s ), tvR2( tvW( k + vec2i( 1, 1 ), per ), s ), u.x ), u.y );
}
fn tvPF( uv: vec2f, per: i32, oct: i32, gain: f32, s: u32 ) -> f32 { var a = 1.0; var v = 0.0; var n = 0.0; var q = per; for ( var o = 0; o < oct; o ++ ) { v += a * tvPN( uv * f32( q ), q, s + u32( o ) * 7u ); n += a; a *= gain; q *= 2; } return v / n; }
// nearest and second nearest feature point, id of the nearest ( in cells )
fn tvWorley( uv: vec2f, per: i32, jit: f32, s: u32 ) -> vec4f {
	let p = uv * f32( per ); let c = vec2i( floor( p ) ); var a = 9.0; var b = 9.0; var id = 0.0; var ang = 0.0;
	for ( var y = - 1; y <= 1; y ++ ) { for ( var x = - 1; x <= 1; x ++ ) {
		let k = c + vec2i( x, y ); let h = tvR22( tvW( k, per ), s ); let d = vec2f( k ) + 0.5 + ( h - 0.5 ) * jit - p; let l = length( d );
		if ( l < a ) { b = a; a = l; id = fract( h.x * 57.31 + h.y * 91.7 ); ang = atan2( d.y, d.x ); } else if ( l < b ) { b = l; }
	} }
	return vec4f( a, b, id, ang );
}
`),x=e=>{let t=Math.imul(e,747796405)+0xac564b05>>>0,n=Math.imul(t>>>(t>>>28)+4^t,277803737)>>>0;return(n>>>22^n)>>>0},S=(e,t,n)=>x(e+x(t+n|0)|0)*23283064e-17,[C,w,ee,T,E,te,ne]=[501,502,503,504,505,506,507].map(e=>{let t=NaN,n=NaN,r,i,a,o;return(s,c)=>{let l=Math.floor(s),u=Math.floor(c),d=s-l,f=c-u,p=d*d*(3-2*d),m=f*f*(3-2*f);return(l!==t||u!==n)&&(r=S(l,u,e),i=S(l+1,u,e),a=S(l,u+1,e),o=S(l+1,u+1,e),t=l,n=u),r+(i-r)*p+(a-r+(r-i-a+o)*p)*m}}),D=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function re(e,t,n){let r=e+24*(C(e/41,t/41)-.5),i=t+24*(w(e/41,t/41)-.5),a=.47*r+.17*i,o=.94*i-.34*r,s=1/(1+Math.exp(-13.6*(ee(a/53,o/53)*.42+T(a/19,o/19)*.34+E(r/7.3,i/7.3)*.24-.5))),c=1/(1+Math.exp(-11*(te((e+.3*t)/2.9,(t-.3*e)/2.9)*.6+ne(e/1.1,t/1.1)*.4-.5))),l=.24+.72*D(.4,.95,n),u=D(-.45,.45,l-s)*.78+.03;return[D(c-.34,c+.34,u*1.68-.34),.03+.4*D(.55,1,s)*(1-D(.5,.9,l))]}var O=null;function ie(){let e=new Float32Array(524288);for(let t=0;t<2;t++)for(let n=0,r=1,i=6;n<6;n++,r*=.6,i*=2){let a=(t?331:301)+n*7,o=new Float32Array(i*i),s=r/2.38336;for(let e=0;e<i;e++)for(let t=0;t<i;t++)o[e*i+t]=S(t,e,a);let c=new Int32Array(512),l=new Float32Array(512);for(let e=0;e<512;e++){let t=(e+.5)/512*i,n=t-Math.floor(t);c[e]=Math.floor(t),l[e]=n*n*n*(n*(n*6-15)+10)}for(let n=0;n<512;n++){let r=c[n]*i,a=(c[n]+1)%i*i,u=l[n];for(let d=0;d<512;d++){let f=c[d],p=(f+1)%i,m=l[d],h=o[r+f],g=o[a+f],_=h+(o[r+p]-h)*m;e[(n*512+d)*2+t]+=s*(_+(g+(o[a+p]-g)*m-_)*u)}}}for(let t=0;t<e.length;t++)e[t]=1/(1+Math.exp(-1.702*(e[t]-.5)/.118));return e}var k=(e,t,n)=>{e=e*512-.5,t=t*512-.5;let r=Math.floor(e),i=Math.floor(t),a=e-r,o=t-i,s=r&511,c=r+1&511,l=(i&511)<<9,u=(i+1&511)<<9,d=O[(l+s)*2+n],f=O[(u+s)*2+n],p=d+(O[(l+c)*2+n]-d)*a;return p+(f+(O[(u+c)*2+n]-f)*a-p)*o},A=Math.cos(.93)/26.3,j=Math.sin(.93)/26.3,M=Math.cos(.61)/6.1,N=Math.sin(.61)/6.1;function ae(e,t,n,r,i){O||=ie();let a=e/97+.31,o=t/97+.74,s=D(.42,.58,k(a,o,1)),c=(s<1?k(e/22,t/22,1)*(1-s):0)+(s>0?k(e*A-t*j+.41,e*j+t*A+.23,1)*s:0),l=(k(e/5.1+.13,t/5.1+.57,0)+k(e*M-t*N+.77,e*N+t*M+.29,0)-1)*.71+.5;return n*c+r*k(a,o,0)+i*Math.min(1,Math.max(0,l))}var P=(e,t,n)=>D(t-n,t+n,e*(1+2*n)-n),F={PAVED:0,GRAVEL:1,TRACK:2,TANK:3,PERIMETER:4,RIDE:5,TRENCH:6,DITCH:7,STREAM:8,BERM:9,PIT:10,CRATER:11,SCORCH:12,TREAD:13,PIVOT:14},I={FIRST:1,LAST:2,HARD:4,BAR:8},L=o(`
var<private> mH: f32; var<private> mG: vec2f;                  // displacement and its gradient
var<private> mPave: f32; var<private> mGrav: f32; var<private> mSand: f32; var<private> mSoil: f32; var<private> mMud: f32; var<private> mTurf: f32;
var<private> mPale: f32; var<private> mSoot: f32; var<private> mHot: f32; var<private> mAo: f32; var<private> mSun: f32; var<private> mTone: f32; var<private> mFlat: f32; var<private> mPaint: f32; var<private> mClear: f32;
var<private> mRaw: vec2f;                                      // soil just laid open: x how much of it still has the temperature of the depth, y how shallow it lay ( soil.js )
var<private> mTread: f32; var<private> mTorn: f32; var<private> mCarry: f32;   // track prints: pressed ground, cover torn off it, soil carried onto a hard surface
var<private> mSunDir: vec3f; var<private> mTime: f32; var<private> mCell: f32;   // mCell: vertex spacing while displacing geometry, 0 when shading
var<private> mShift: vec2f;                                    // sideways move that puts a vertex exactly on a trench edge
var<private> sD: f32; var<private> sS: f32; var<private> sW: f32; var<private> sL: f32; var<private> sE: f32; var<private> sN: vec2f; var<private> sT: vec2f;

${m}
fn tvRaw( share: f32, shallow: f32 ) { if ( share > mRaw.x ) { mRaw = vec2f( share, shallow ); } }
// steel splinters round a burst: hot specks of a few centimetres, white at first, gone after one to three minutes. One in some of the cells of 0.3 m, fewer the farther out
fn tvSplinters( p: vec2f, u: f32, age: f32, w: f32, sd: u32 ) -> f32 {
	let g = p / 0.3; let c = floor( g ); let i = vec2i( c ); let r = tvR22( i, sd + 21u ); if ( tvR2( i, sd + 22u ) > 0.42 * exp( - 0.55 * u ) ) { return 0.0; }
	let q = ( g - c - 0.25 - 0.5 * r ) * 0.3; let size = 0.013 + 0.02 * r.x * r.x; let wide = max( size, 0.6 * w ); let thin = size / wide;
	return ( 1.6 + 2.6 * r.y ) * exp( - age / ( 25.0 + 80.0 * r.x ) ) * smoothstep( wide, 0.35 * wide, length( q ) ) * thin * thin;
}

// share of a pixel of width w ( centred at x ) covered by the band c - hw .. c + hw
fn tvBand( x: f32, c: f32, hw: f32, w: f32 ) -> f32 { let q = x - c; return clamp( ( q + hw ) / w + 0.5, 0.0, 1.0 ) - clamp( ( q - hw ) / w + 0.5, 0.0, 1.0 ); }
// wheel track: flat floor of half width a, depth D, soft ridges R beside it. returns height and slope
fn tvRut( x: f32, a: f32, D: f32, R: f32 ) -> vec2f { let q = x / a; let q3 = q * q * q; let g = D * exp( - q3 * q ); let b = 0.46 * a; let z = ( abs( x ) - 1.6 * a ) / b; let r = R * exp( - z * z ); return vec2f( ( r - g ) * ( 1.0 - smoothstep( 0.48, 0.74, mCell / a ) ), g * 4.0 * q3 / a - r * 2.0 * z / b * sign( x ) ); }

// sideways move that puts a vertex on the nearest edge of a rut ( foot or top of its wall ): without it a coarse grid cuts the wall into saw teeth
fn tvSnap( x: f32, a: f32 ) -> f32 { if ( mCell <= 0.0 || mCell > 0.74 * a ) { return 0.0; } let q = abs( x ); let t = select( 1.24 * a, 0.68 * a, q < 0.96 * a ); return select( 0.0, ( t - q ) * sign( x ), abs( t - q ) < 0.72 * mCell ); }

fn tvSeg( A: vec4u, B: vec4u, C: vec4u, p: vec2f, dx: vec2f, dy: vec2f ) -> bool {
	let a = bitcast<vec2f>( A.xy ); let b = bitcast<vec2f>( A.zw ); let e0 = dot( p - a, unpack2x16snorm( B.x ) ); let e1 = dot( b - p, unpack2x16snorm( B.y ) );
	if ( e0 < 0.0 || e1 <= 0.0 ) { return false; }
	let d = b - a; sT = d / max( length( d ), 1e-4 ); sN = vec2f( - sT.y, sT.x ); sD = dot( p - a, sN ); let u = e0 / ( e0 + e1 );
	sS = mix( bitcast<f32>( B.z ), bitcast<f32>( B.w ), u ); sW = abs( dot( dx, sN ) ) + abs( dot( dy, sN ) ); sL = abs( dot( dx, sT ) ) + abs( dot( dy, sT ) );
	let f = C.x >> 8u; sE = 1.0; if ( ( f & 1u ) != 0u ) { sE *= smoothstep( 0.0, 1.0, u ); } if ( ( f & 2u ) != 0u ) { sE *= smoothstep( 1.0, 0.0, u ); }
	return true;
}
fn tvAddH( h: f32, dn: f32, dt: f32 ) { mH += h; mG += sN * dn + sT * dt; }

fn tvPaved( C: vec4u ) {
	let hw = bitcast<f32>( C.y ); let sd = C.x >> 16u; let side = select( 0.0, 71.3, sD > 0.0 ); let a = abs( sD );
	let bite = tvN1( sS * 0.9 + side, sd ); let edge = hw - 0.06 + 0.12 * ( tvN1( sS * 0.09 + side, sd + 3u ) - 0.5 ) - 0.24 * smoothstep( 0.66, 0.95, bite ) * tvN1( sS * 0.05 + side, sd + 4u ) + 0.07 * ( tvN1( sS * 4.3 + side, sd + 1u ) - 0.5 ) + 0.03 * ( tvN1( sS * 17.0 + side, sd + 1u ) - 0.5 ); let pave = tvBand( sD, 0.0, edge, max( sW, 0.03 ) );
	mGrav = max( mGrav, tvBand( sD, 0.0, hw + 0.55 + 0.5 * ( tvN1( sS * 0.33 + side, sd + 2u ) - 0.5 ) + 0.3 * ( tvN1( sS * 2.1 + side, sd + 2u ) - 0.5 ), max( sW, 0.7 ) ) ); mTurf = max( mTurf, tvBand( sD, 0.0, hw + 2.7, max( sW, 0.8 ) ) ); mClear = max( mClear, tvBand( sD, 0.0, hw + 2.6, max( sW, 0.5 ) ) );
	if ( pave <= 0.0 ) { return; }
	// polished wheel paths, repair patches with a dark seal, cracks along the wheel paths and across
	var tone = 1.0 + 0.09 * tvBand( a, 0.7, 0.28, max( sW, 0.35 ) ) + 0.09 * tvBand( a, 2.15, 0.28, max( sW, 0.35 ) ) - 0.1 * tvBand( a, 1.42, 0.25, max( sW, 0.4 ) ) - 0.14 * smoothstep( hw - 0.7, hw, a );
	let cl = floor( sS / 13.0 ); let q = tvR1( i32( cl ), sd + 5u );
	if ( q < 0.36 ) { let cx = ( cl + 0.35 + 0.3 * fract( q * 31.0 ) ) * 13.0; let lx = 0.8 + 3.2 * fract( q * 77.0 ); let cd = select( - 1.0, 1.0, fract( q * 53.0 ) > 0.5 ) * hw * 0.5; let wd = 0.35 + 0.95 * fract( q * 19.0 ); let u = abs( sS - cx ) - lx; let v = abs( sD - cd ) - wd; let e = max( u, v ); let ft = max( sW, 0.02 ); let m = clamp( 0.5 - e / ft, 0.0, 1.0 ); tone = mix( tone, 0.72 + 0.16 * fract( q * 11.0 ), m ); tone *= 1.0 - 0.45 * tvBand( e, 0.0, 0.03, max( ft, 0.02 ) ); }
	if ( sW < 0.3 ) {
		let c1 = sD - ( 1.05 + 0.3 * ( tvN1( sS * 0.9, sd + 7u ) - 0.5 ) + 0.08 * ( tvN1( sS * 7.0, sd + 8u ) - 0.5 ) ); let on1 = smoothstep( 0.52, 0.6, tvN1( sS / 9.0, sd + 9u ) );
		let c2 = sD + ( 2.3 + 0.35 * ( tvN1( sS * 0.8, sd + 10u ) - 0.5 ) + 0.1 * ( tvN1( sS * 6.0, sd + 11u ) - 0.5 ) ); let on2 = smoothstep( 0.45, 0.55, tvN1( sS / 11.0, sd + 12u ) );
		let t = sS / 8.5; let k = floor( t ); let r = tvR1( i32( k ), sd + 13u ); let c3 = ( t - k - 0.2 - 0.6 * r ) * 8.5 + 0.35 * ( tvN1( sD * 1.6 + r * 90.0, sd + 14u ) - 0.5 ) + 0.07 * ( tvN1( sD * 9.0, sd + 15u ) - 0.5 );
		let w = max( sW, 0.012 ); tone *= 1.0 - 0.6 * min( 1.0, on1 * tvBand( c1, 0.0, 0.008, w ) + on2 * tvBand( c2, 0.0, 0.01, w ) + step( r, 0.6 ) * tvBand( c3, 0.0, 0.007, max( sL, 0.012 ) ) );
	}
	mTone = tone; mPave = max( mPave, pave );
	let ds = fract( sS / 12.0 ) * 12.0; mPaint = max( mPaint, tvBand( sD, 0.0, 0.06, max( sW, 0.012 ) ) * tvBand( ds, 6.0, 2.0, max( sL, 0.03 ) ) * smoothstep( 0.2, 0.55, tvN2( vec2f( sS * 1.7, sD * 14.0 ), sd + 16u ) + 0.12 ) );
	let c = sD / hw; tvAddH( 0.03 + 0.05 * ( 1.0 - c * c ), - 0.1 * c / hw, 0.0 );
}

fn tvGravel( C: vec4u ) {
	let hw = bitcast<f32>( C.y ); let sd = C.x >> 16u; let side = select( 0.0, 71.3, sD > 0.0 ); let a = abs( sD );
	let core = tvBand( sD, 0.0, hw - 0.1 + 0.7 * ( tvN1( sS * 0.31 + side, sd ) - 0.5 ) + 0.3 * ( tvN1( sS * 1.9 + side, sd + 1u ) - 0.5 ), max( sW, 0.35 ) );
	mTurf = max( mTurf, tvBand( sD, 0.0, hw + 2.2, max( sW, 0.8 ) ) ); mClear = max( mClear, tvBand( sD, 0.0, hw + 2.4, max( sW, 0.5 ) ) ); if ( core <= 0.0 ) { return; }
	mGrav = max( mGrav, core );
	// wheel lines packed hard and pale, loose stone heaped between them and along the edges
	let x = a - 0.95; let wl = tvBand( x, 0.0, 0.36, max( sW, 0.3 ) ); mPale = max( mPale, 0.75 * wl * core * ( 0.6 + 0.6 * tvN1( sS * 0.4 + side, sd + 6u ) ) ); mSand = max( mSand, 0.46 * wl * core );
	let f = 1.0 - smoothstep( 0.3, 1.0, sW ); let r = tvRut( x, 0.4, 0.045 * core, 0.035 * core ); tvAddH( r.x, r.y * sign( sD ) * f, 0.0 );
	let c = sD / hw; tvAddH( 0.07 * ( 1.0 - c * c ) * core, - 0.14 * c / hw * core, 0.0 );
	let t = sS / 3.4; let k = floor( t ); let q = tvR1( i32( k ) * 2 + select( 0, 1, sD > 0.0 ), sd + 3u );   // potholes sit on the wheel lines
	if ( q < 0.2 ) { let rr = 0.18 + 0.24 * fract( q * 41.0 ); let v = vec2f( ( t - k - 0.25 - 0.5 * fract( q * 97.0 ) ) * 3.4, x + 0.3 * ( fract( q * 63.0 ) - 0.5 ) ); let l = length( v ) / rr * ( 1.0 + 0.25 * ( tvN1( atan2( v.y, v.x ) * 2.0 + q * 50.0, sd ) - 0.5 ) ); let g = 0.055 * exp( - l * l * l ) * core; tvAddH( - g, g * 3.0 * l * v.y / ( rr * rr ) * sign( sD ) * f, g * 3.0 * l * v.x / ( rr * rr ) * f ); mSoil = max( mSoil, 0.5 * smoothstep( 1.1, 0.6, l ) * core ); }
}

// farm track and forest ride: two bare strips, grass between them
fn tvTwin( C: vec4u, bare: f32 ) {
	let hw = bitcast<f32>( C.y ); let sd = C.x >> 16u; let g = 0.92 + 0.1 * ( tvN1( sS / 9.0, sd ) - 0.5 ); let a = abs( sD ); let x = a - g; let side = select( 0.0, 71.3, sD > 0.0 );
	let w = 0.34 + 0.14 * ( tvN1( sS * 0.7 + side, sd + 1u ) - 0.5 ) + 0.08 * ( tvN1( sS * 3.3 + side, sd + 2u ) - 0.5 ); let gap = smoothstep( 0.14, 0.34, tvN1( sS / 6.0 + side, sd + 3u ) + bare * 0.35 ) * ( 1.0 - max( mPave, mGrav * 0.8 ) );
	let b = tvBand( x, 0.0, w, max( sW, 0.12 ) ) * gap * sE; mSand = max( mSand, b * 0.66 * bare ); mSoil = max( mSoil, b * mix( 0.95, 0.5, bare ) ); mClear = max( mClear, tvBand( sD, 0.0, hw + 0.4, max( sW, 0.6 ) ) * sE );
	mTurf = max( mTurf, 0.8 * tvBand( sD, 0.0, hw + 0.9, max( sW, 0.8 ) ) * sE * bare );
	let f = 1.0 - smoothstep( 0.25, 0.9, sW ); let mv = tvSnap( x, 0.3 ); if ( mv != 0.0 && gap * sE > 0.3 ) { mShift = sN * mv * sign( sD ); } let r = tvRut( x + mv, 0.3, 0.09 * gap * sE, 0.03 * sE ); tvAddH( r.x, r.y * sign( sD ) * f, 0.0 );
}

// braided tank lane: 4 to 9 overlapping passes, each a pair of ruts 0.6 m wide that wanders across the lane ( reference A3 )
fn tvLane( C: vec4u ) {
	let w = bitcast<f32>( C.y ); let hw = w * 0.5; let sd = C.x >> 16u; let side = select( 0.0, 71.3, sD > 0.0 );
	let lane = tvBand( sD, 0.0, hw + 1.7 * ( tvN1( sS * 0.16 + side, sd ) - 0.5 ) + 0.7 * ( tvN1( sS * 0.9 + side, sd + 1u ) - 0.5 ), max( sW, 1.3 ) ) * sE * ( 1.0 - max( mPave, mGrav * 0.8 ) ); if ( lane <= 0.0 && abs( sD ) > hw + 1.6 ) { return; }
	mSand = max( mSand, lane * 0.9 ); mClear = max( mClear, lane );
	let n = i32( clamp( w / 1.2 + 1.0, 4.0, 9.0 ) ); let room = max( hw - 1.35, 0.45 ); let f = 1.0 - smoothstep( 0.25, 1.0, sW ); let crumble = 0.13 * ( tvN2( vec2f( sS * 3.1, sD * 3.7 ), sd + 5u ) - 0.5 ) + 0.07 * ( tvN2( vec2f( sS * 9.0, sD * 11.0 ), sd + 6u ) - 0.5 ); var low = vec2f( 0.0 ); var top = vec2f( 0.0 ); var deep = 0.0; var fresh = 0.0;   // deepest groove plus highest ridge: stays continuous where ruts cross
	for ( var k = 0; k < n; k ++ ) {
		let s = sd + u32( k ) * 13u; let age = tvR1( k, sd + 77u ); let c = ( tvN1( sS / 44.0 + age * 91.0, s ) * 2.0 - 1.0 ) * room + 0.5 * ( tvN1( sS / 8.5, s + 1u ) - 0.5 ); let y = abs( sD - c ) - 1.42;
		if ( abs( y ) > 0.95 ) { continue; }
		let wear = smoothstep( 0.18, 0.5, tvN1( sS / 14.0 + 33.0 * age, s + 2u ) ) * lane; let D = ( 0.035 + 0.15 * age * age ) * wear; let mv = tvSnap( y, 0.31 ); let r = tvRut( y + mv, 0.31, D, D * 0.42 );
		let ar = abs( r.x ) + 0.014; let v = vec2f( r.x * abs( r.x ) / ar, r.y * sign( sD - c ) * ( 1.0 - 0.000196 / ( ar * ar ) ) ); if ( v.x < low.x ) { low = v; } if ( v.x > top.x ) { top = v; }   // eased in at zero height, or a ridge would start with a crease
		if ( mCell > 0.0 && D > deep && mv != 0.0 ) { deep = D; mShift = sN * mv * sign( sD - c ); }
		fresh = max( fresh, tvBand( y + crumble, 0.0, 0.29, max( sW, 0.08 ) ) * wear * ( 0.22 + 0.78 * age * age ) );
	}
	mSoil = max( mSoil, fresh * 0.92 ); tvAddH( low.x + top.x, ( low.y + top.y ) * f, 0.0 );
}

// low sun: does the lip at height dh above this point, dist metres away toward the sun, block it
fn tvLip( dh: f32, dist: f32, cosA: f32 ) -> f32 { let t = mSunDir.y / max( length( mSunDir.xz ), 1e-3 ); return 1.0 - smoothstep( - 0.04, 0.05, dh - max( dist, 0.0 ) / max( cosA, 0.02 ) * t ); }

fn tvTrench( C: vec4u ) {
	let hw = bitcast<f32>( C.y ); let dep = bitcast<f32>( C.z ); let sd = C.x >> 16u; let side = select( 0.0, 71.3, sD > 0.0 );
	var a = abs( sD ) + 0.1 * ( tvN1( sS * 1.1 + side, sd ) - 0.5 ) + 0.05 * ( tvN1( sS * 4.7 + side, sd + 1u ) - 0.5 ); if ( a > 4.2 ) { return; }
	let cutH = 1.0 - smoothstep( 0.55, 1.1, mCell ); let ramp = min( 1.0, sE * 3.0 ); let e = 0.07 + 0.35 * ( 1.0 - ramp );
	if ( mCell > 0.0 && abs( a - hw ) < 1.45 * mCell && mCell < 0.9 && ramp > 0.6 ) { let to = select( hw - e, hw + e, a > hw ); mShift = sN * ( to - a ) * sign( sD ); a = to; } let v = clamp( ( a - hw + e ) / ( 2.0 * e ), 0.0, 1.0 ); let wall = v * v * ( 3.0 - 2.0 * v ); let hin = - dep * ramp * ( 1.0 - wall );
	let bank = ( 0.42 + 0.34 * tvN1( sS / 1.7 + side, sd + 3u ) + 0.16 * ( tvN1( sS * 2.3 + side, sd + 4u ) - 0.5 ) ) * ramp; let bw = 0.62 + 0.3 * tvN1( sS / 2.6 + side, sd + 5u ); let z = ( a - hw - 0.95 ) / bw; let up = smoothstep( 0.0, 0.3, a - hw ); let g = bank * exp( - z * z ) * up;
	tvAddH( ( hin + g ) * cutH, ( dep * ramp * 6.0 * v * ( 1.0 - v ) / ( 2.0 * e ) - g * 2.0 * z / bw ) * sign( sD ) * ( 1.0 - smoothstep( 0.4, 1.6, sW ) ), 0.0 );
	let rag = tvN2( vec2f( sS * 0.55 + side, sD * 0.7 ), sd + 6u ) * 0.65 + tvN2( vec2f( sS * 2.3, sD * 2.6 ), sd + 7u ) * 0.35; let near = smoothstep( hw + 1.2 + 2.6 * rag, hw + 0.8 + 1.7 * rag, a ); mSoil = max( mSoil, near * mix( 0.62, 1.0, 1.0 - up ) ); mSand = max( mSand, near * up * 0.5 ); mPale = max( mPale, 0.4 * near * up * smoothstep( 0.4, 0.7, rag ) ); mClear = max( mClear, near );
	mAo = min( mAo, mix( 1.0, mix( 0.24, 0.62, smoothstep( 0.0, hw, a ) ), ( 1.0 - wall ) * ramp * tvBand( sD, 0.0, hw, max( sW, 0.05 ) ) + 1e-4 ) );
	let sx = dot( mSunDir.xz, sN ); let q = sD * sign( sx ); let ca = abs( sx ) / max( length( mSunDir.xz ), 1e-3 ); mSun = min( mSun, mix( 1.0, min( tvLip( bank * 0.95 - hin - g, hw + 0.9 - q, ca ), mix( 1.0, tvLip( - hin, hw - q, ca ), step( q, hw ) ) ), step( q, hw + 0.4 ) * ramp ) );
}

fn tvDitch( C: vec4u, wet: f32 ) {
	let sd = C.x >> 16u; let a = abs( sD + 0.3 * ( tvN1( sS / 3.0, sd ) - 0.5 ) ); if ( a > 3.6 ) { return; }
	let D = bitcast<f32>( C.z ) * sE; let b = bitcast<f32>( C.y ); let q = a / b; let g = D * exp( - q * q * q ); tvAddH( - g, g * 3.0 * q * q / b * sign( sD ) * ( 1.0 - smoothstep( 0.4, 1.6, sW ) ), 0.0 );
	mTurf = max( mTurf, tvBand( sD, 0.0, 2.6, max( sW, 1.4 ) ) * sE ); mClear = max( mClear, tvBand( sD, 0.0, 2.2, max( sW, 0.8 ) ) * sE );
	let bed = tvBand( sD, 0.0, ( 0.26 + 0.3 * wet ) * ( 0.7 + 0.6 * tvN1( sS * 0.8, sd + 2u ) ), max( sW, 0.14 ) ) * sE; mMud = max( mMud, bed * mix( 0.75, 1.0, wet ) ); mAo = min( mAo, 1.0 - 0.45 * exp( - q * q * 2.0 ) * sE );
}

fn tvBerm( C: vec4u ) {
	let hw = bitcast<f32>( C.y ); let sd = C.x >> 16u; let b = smoothstep( hw + 1.6, hw - 1.8, abs( sD ) + 2.4 * ( tvN2( vec2f( sS * 0.4, sD * 0.4 ), sd ) - 0.5 ) ) * min( 1.0, sE * 4.0 ); if ( b <= 0.0 ) { return; }
	mSand = max( mSand, b * 0.85 ); mSoil = max( mSoil, b * smoothstep( 0.5, 0.8, tvN2( vec2f( sS * 0.7, sD * 0.25 ), sd + 1u ) ) ); mClear = max( mClear, b * 0.8 );
	let q = sS * 1.5 + 0.5 * tvN1( sD, sd + 3u ); let r = tvN1( q, sd + 2u ); let amp = 0.16 * b * smoothstep( 1.0, 3.0, abs( sD ) ); tvAddH( - amp * r, 0.0, - amp * ( tvN1( q + 0.1, sd + 2u ) - r ) * 15.0 * ( 1.0 - smoothstep( 0.2, 0.7, sL ) ) );   // rain rills down the face
}

// vehicle fighting position: the slot itself is in the height grid, here come soil, spoil banks and the ruts of the tank that uses it
fn tvPit( A: vec4u, B: vec4u, C: vec4u, p: vec2f, dx: vec2f, dy: vec2f ) {
	let q = p - bitcast<vec2f>( A.xy ); let cs = bitcast<vec2f>( A.zw ); let hw = bitcast<f32>( B.x ); let hl = bitcast<f32>( B.y ); let sd = C.x >> 16u;
	sN = vec2f( cs.x, - cs.y ); sT = vec2f( cs.y, cs.x ); let x = dot( q, sN ); let y = dot( q, sT ); let ax = abs( x ); let n = tvN2( p * 0.55, sd ); let m = tvN2( p * 1.9, sd + 1u );   // y: + = rear
	let reach = max( ax - hw - 5.2, max( - y - hl - 8.4, y - hl - 11.0 ) ) + 3.4 * ( n - 0.5 ) + 1.4 * ( m - 0.5 ); let on = smoothstep( 0.9, - 0.9, reach ); if ( on <= 0.0 ) { return; }
	let floorM = smoothstep( hw + 0.7, hw - 0.5, ax ) * smoothstep( - hl - 1.6, - hl + 0.2, y ); mSoil = max( mSoil, on * mix( 0.72 + 0.28 * m, 0.95, floorM ) ); mSand = max( mSand, on * 0.6 * smoothstep( 0.35, 0.7, n ) * ( 1.0 - floorM ) ); mClear = max( mClear, on );
	let front = smoothstep( - hl - 0.6, - hl - 2.4, y ) * smoothstep( hw + 5.0, hw + 2.0, ax ); let flank = exp( - pow( ( ax - hw - 2.6 ) / 1.0, 2.0 ) ) * smoothstep( hl + 1.0, hl - 4.0, y ) * ( 1.0 - front );
	let e = 0.12; let n1 = tvN2( ( p + sN * e ) * 1.9, sd + 1u ) - m; let n2 = tvN2( ( p + sT * e ) * 1.9, sd + 1u ) - m; let k = 0.32 * ( front + 0.6 * flank ) * on; mH += k * ( m - 0.25 ) + 0.34 * flank * on; mG += ( sN * n1 + sT * n2 ) * k / e; mG += sN * sign( x ) * ( - 2.0 * ( ax - hw - 2.6 ) ) * 0.34 * flank * on;
	let w = abs( dot( dx, sN ) ) + abs( dot( dy, sN ) ); let z = ax - 1.42; let inr = smoothstep( - hl + 0.4, - hl + 2.0, y ) * smoothstep( hl + 11.0, hl + 5.0, y ); let mv = tvSnap( z, 0.31 ); if ( mv != 0.0 && inr > 0.3 ) { mShift = sN * mv * sign( x ); } let r = tvRut( z + mv, 0.31, 0.1 * inr, 0.04 * inr ); tvAddH( r.x, r.y * sign( x ) * ( 1.0 - smoothstep( 0.25, 1.0, w ) ), 0.0 );
	mAo = min( mAo, 1.0 - 0.3 * floorM );
}

fn tvCraterH( u: f32, th: f32, D: f32, s: f32 ) -> f32 {
	let bowl = select( 0.0, 1.0 - smoothstep( 0.3, 1.04, u ), u < 1.04 ); let v = ( u - 1.1 ) / 0.2; let lip = ( 0.1 + 0.2 * tvN1( ( th + 3.1416 ) * 2.6, u32( s ) + 9u ) ) * exp( - v * v ); let skirt = 0.055 * clamp( ( 2.4 - u ) / 1.3, 0.0, 1.0 ) * step( 1.0, u );
	return D * ( - bowl * ( 1.0 + 0.16 * cos( th - s ) * u ) + lip + skirt );
}
// A: x z rim-radius depth   B: ejecta reach ( rim radii ), soot 0..1, pale subsoil 0..1, -
fn tvCrater( A: vec4u, B: vec4u, C: vec4u, p: vec2f, dx: vec2f, dy: vec2f ) {
	let q = p - bitcast<vec2f>( A.xy ); let R = bitcast<f32>( A.z ); let D = bitcast<f32>( A.w ); let l = length( q ); let u0 = l / R; let reach = bitcast<f32>( B.x ); if ( u0 > reach ) { return; }
	let sd = C.x >> 16u; let s = f32( sd % 97u ) * 0.0648; let th = atan2( q.y, q.x ); let hard = ( C.x & 1024u ) != 0u; let W = max( length( dx ), length( dy ) ) / R;
	let w = 1.0 + 0.09 * sin( th * 2.0 + s ) + 0.07 * sin( th * 3.0 + s * 2.3 ) + 0.05 * sin( th * 7.0 + s * 5.1 ); let u = u0 / w; let nz = tvN2( p * 1.3 / max( R * 0.4, 0.35 ), sd ); let nf = tvN2( p * 5.3 / max( R * 0.4, 0.35 ), sd + 3u );
	let e = 0.02; let h = tvCraterH( u, th, D, s ); let dir = q / max( l, 1e-3 ); let f = 1.0 - smoothstep( 0.35, 1.2, W ); mH += h; mG += dir * ( tvCraterH( u + e, th, D, s ) - tvCraterH( u - e, th, D, s ) ) / ( 2.0 * e * R * w ) * f;
	let lump = 0.11 * D * smoothstep( 2.3, 1.0, u ) * smoothstep( 0.5, 0.9, u ); mH += lump * ( nf - 0.5 );
	// thrown soil: closed blanket to about 1.7 radii, then uneven rays out to 4-6 radii, no two alike
	let blanket = smoothstep( 1.95, 1.25, u + 0.9 * ( nz - 0.5 ) + 0.4 * ( nf - 0.5 ) ); let a = th / 6.2832 + 0.5; let nr = 17.0 + f32( sd % 8u );
	let c = a * nr; let k = floor( c ); let r0 = tvR1( i32( k ) % i32( nr ), sd + 5u ); let r1 = tvR1( ( i32( k ) + 7 ) % i32( nr ), sd + 6u ); let mid = abs( c - k - 0.5 - 0.3 * ( r1 - 0.5 ) ) * 2.0; let far = 2.2 + ( reach - 2.2 ) * r0;
	let clod = 0.5 * nf + 0.5 * tvN2( p * 15.0 / max( R * 0.4, 0.35 ), sd + 8u ); let v = clamp( ( u - 1.0 ) / ( far - 1.0 ), 0.0, 1.2 ); let ray = smoothstep( 0.45 + 0.5 * r1, 0.05, mid + 0.7 * ( nf - 0.5 ) ) * smoothstep( 1.0, 0.75, v + 0.3 * ( nz - 0.5 ) ) * smoothstep( 0.95, 1.2, u ) * smoothstep( 0.18 + 0.4 * v, 0.36 + 0.4 * v, clod ) * step( 0.14, r0 );
	let soil = max( blanket, 0.72 * ray ); mSoil = max( mSoil, soil * select( 1.0, 0.7, hard ) ); mClear = max( mClear, blanket ); mPave *= 1.0 - smoothstep( 1.25, 1.05, u );
	let pale = bitcast<f32>( B.z ); mPale = max( mPale, pale * ( smoothstep( 0.62, 0.36, u + 0.24 * ( nf - 0.5 ) ) * 0.85 + step( 0.62, r1 ) * ray * 0.8 ) );
	let soot = bitcast<f32>( B.y ); mSoot = max( mSoot, soot * ( 0.7 * smoothstep( 2.7, 0.7, u + 1.1 * ( nz - 0.5 ) ) * ( 0.45 + 0.75 * nf ) * ( 1.0 - 0.75 * smoothstep( 0.6, 0.35, u ) ) + 0.42 * ray * step( r1, 0.6 ) ) );
	mAo = min( mAo, 1.0 - 0.42 * smoothstep( 1.0, 0.3, u ) );
	if ( u < 1.05 ) { let sx = mSunDir.xz / max( length( mSunDir.xz ), 1e-3 ); let b = dot( q, sx ); let rr = R * w * 1.08; mSun = min( mSun, tvLip( 0.2 * D - h, - b + sqrt( max( b * b + rr * rr - l * l, 0.0 ) ), 1.0 ) ); }
	// what the hole laid open and threw out has the temperature of the depth; where the fire touched it, the middle, a little of the blanket and the root of some rays, it is hot
	let age = max( mTime - bitcast<f32>( C.w ), 0.0 ); if ( mCell > 0.0 || age > 2.0e4 ) { return; }
	if ( ! hard ) { tvRaw( 0.75 * smoothstep( 3.2, 1.5, u + nz - 0.5 ) * tvKeep( age, ${v.bowl.toFixed(1)} ), 1.0 ); }      // the blast tore the grass away: this ground lay in its shade until now
	tvRaw( max( smoothstep( 1.9, 1.4, u ) * tvKeep( age, ${v.bowl.toFixed(1)} ), min( 1.0, 1.15 * soil ) * 0.7 * tvKeep( age, ${v.crumbs.toFixed(1)} ) ), 0.0 );
	let heat = bitcast<f32>( B.w ); if ( heat <= 0.0 || age > 2400.0 ) { return; }
	let wide = max( 1.0, 0.6 * W ); let fire = smoothstep( 1.1, 0.1, u / wide * select( 1.0, 0.5, hard ) + 0.5 * ( nz - 0.5 ) + 0.35 * ( nf - 0.5 ) ) / ( wide * wide );
	mHot = max( mHot, heat / sqrt( age + ${2 .toFixed(1)} ) * ( fire + 0.06 * blanket + 0.2 * ray * step( r1, 0.3 ) * ( 1.0 - v ) ) );
	if ( age < 400.0 && R > 0.18 ) { mHot = max( mHot, tvSplinters( p, u, age, max( length( dx ), length( dy ) ), sd ) ); }
}

fn tvScorch( A: vec4u, C: vec4u, p: vec2f ) {
	let q = p - bitcast<vec2f>( A.xy ); let R = bitcast<f32>( A.z ); let u = length( q ) / R; if ( u > 1.5 ) { return; } let sd = C.x >> 16u; let n = tvN2( p * 2.2 / max( R * 0.3, 0.3 ), sd ); let m = tvN2( p * 7.0 / max( R * 0.3, 0.3 ), sd + 1u );
	let v = u + 0.5 * ( n - 0.5 ) + 0.28 * ( m - 0.5 ); let b = smoothstep( 1.05, 0.55, v ); mSoot = max( mSoot, b * ( 0.72 + 0.28 * n ) ); mPale = max( mPale, 0.25 * smoothstep( 0.45, 0.2, v ) * step( 0.6, m ) ); mClear = max( mClear, b * 0.9 );
	let age = max( mTime - bitcast<f32>( C.w ), 0.0 ); if ( age < 600.0 ) { mHot = max( mHot, b * ( 0.5 * exp( - age / 40.0 ) + 0.1 * exp( - age / 200.0 ) ) ); }
}

// pads at 50 to 70 degrees leave their warmth where they stood for a tenth of a second: 10 degrees at first, 2 after ten seconds. Seen on roads at night
fn tvRub( c: f32, age: f32 ) -> f32 { return 0.1 * c / sqrt( 1.0 + 2.0 * age ); }

// twin prints of a tracked vehicle. p0 = half gauge, half track width ( half floats ), p1 = depth, phase of the right track minus the left, link pitch from the seed byte
fn tvTread( C: vec4u ) {
	let g = unpack2x16float( C.y ); let x = abs( sD ) - g.x; if ( abs( x ) > g.y * 2.6 ) { return; }
	let d = unpack2x16float( C.z ); let fl = C.x >> 8u; let hard = ( fl & 4u ) != 0u; let pitch = f32( C.x >> 24u ) * 0.001 + 0.05; let sd = ( C.x >> 16u ) & 255u; let nz = tvN2( vec2f( sS * 1.6, sD * 2.2 ), sd ); let nf = tvN2( vec2f( sS * 6.0, sD * 7.0 ), sd + 1u );
	// a print begins and ends in patches, each side on its own, not at a ruled line
	let ends = sE * ( 1.0 - smoothstep( 0.0, 0.35, tvN2( vec2f( sS * 0.8 + select( 0.0, 37.0, sD > 0.0 ), sD * 1.4 ), sd + 4u ) * 0.8 + 0.2 * nf + 0.1 - 1.45 * sE ) ); let c = tvBand( x + 0.05 * ( nf - 0.5 ), 0.0, g.y, max( sW, 0.03 ) ) * ends;
	// one link: two rubber pads side by side with bare steel between them ( BAR: single narrow ribs of a dry-pin track )
	let bar = ( fl & 8u ) != 0u; let ph = fract( ( sS + select( 0.0, d.y, sD > 0.0 ) ) / pitch ); let gap = select( 0.13, 0.3, bar ); let e = max( sL / pitch, 0.13 ); let crisp = 1.0 - smoothstep( 0.3, 0.9, sL / pitch );
	let pad = tvBand( ph, 0.5, 0.5 - gap, e ) * ( 1.0 - 0.8 * tvBand( x, 0.0, select( 0.035, 0.02, bar ), max( sW, 0.015 ) ) ); let ed = ( tvBand( ph + 0.03, 0.5, 0.5 - gap, e ) - tvBand( ph - 0.03, 0.5, 0.5 - gap, e ) ) / ( 0.06 * pitch ); let rel = crisp * c * smoothstep( 0.9, 0.45, nz );
	if ( hard ) { mTone *= 1.0 - 0.16 * c * ( 0.4 + 0.6 * pad * crisp ); mSand = max( mSand, 0.32 * c * smoothstep( 0.4, 0.8, nz ) ); mCarry = max( mCarry, d.x * c * mix( 0.35, 1.0, pad * crisp ) * smoothstep( 0.75 - 0.6 * d.x, 0.95 - 0.5 * d.x, 0.6 * nz + 0.4 * nf ) ); let was = max( mTime - bitcast<f32>( C.w ), 0.0 ); mHot = max( mHot, tvRub( c, was ) ); tvRaw( 0.8 * mCarry * tvKeep( was, 200.0 ), ${h.toFixed(2)} ); return; }
	let D = d.x * ( 0.7 + 0.6 * nz ) * ends; let mv = tvSnap( x, g.y * 1.04 ); if ( mv != 0.0 ) { mShift = sN * mv * sign( sD ); } let r = tvRut( x + mv, g.y * 1.04, D, D * 0.5 ); let f = 1.0 - smoothstep( 0.25, 1.0, sW ); let grip = 0.015 * rel; mFlat = max( mFlat, c * smoothstep( 0.8, 0.4, nz ) ); tvAddH( r.x - grip * pad, r.y * sign( sD ) * f, - grip * ed );
	let torn = 0.42 + 0.58 * smoothstep( 0.28, 0.6, tvN2( vec2f( sS * 0.31, sD * 0.9 ), sd + 9u ) * 0.7 + 0.3 * nz ); let press = c * mix( 0.72, 1.0, pad * crisp ) * ( 0.75 + 0.25 * nf ); mTread = max( mTread, press ); mTorn = max( mTorn, press * torn ); let ridge = exp( - pow( ( abs( x ) - g.y * 1.55 ) / ( g.y * 0.45 ), 2.0 ) ) * ends; mTorn = max( mTorn, ridge * 0.6 * smoothstep( 0.3, 0.8, tvN2( vec2f( sS * 2.3, sD * 3.0 ), sd + 3u ) ) ); mAo = min( mAo, 1.0 - 0.3 * c * ( 1.0 - 0.6 * pad * crisp ) );
	// turned up from a few centimetres: cool lines by day, warm ones at night, until the skin of the ground is the same again after some minutes
	let age = max( mTime - bitcast<f32>( C.w ), 0.0 ); if ( age < 2.0e4 ) { tvRaw( mTorn * tvKeep( age, ${v.crumbs.toFixed(1)} ), ${h.toFixed(2)} ); } mHot = max( mHot, tvRub( c, age ) );
}

// turning on the spot: both tracks scrub a ring of torn ground
fn tvPivot( A: vec4u, C: vec4u, p: vec2f ) {
	let age = max( mTime - bitcast<f32>( C.w ), 0.0 );
	let q = p - bitcast<vec2f>( A.xy ); let R = bitcast<f32>( A.z ); let l = length( q ); if ( l > R * 1.25 ) { return; } let sd = C.x >> 16u; let th = atan2( q.y, q.x ); let n = tvN2( vec2f( th * 3.0, l * 2.0 ), sd ); let hard = ( C.x & 1024u ) != 0u;
	let g = bitcast<f32>( A.w ); let on = smoothstep( g * 0.55, g * 0.8, l + 0.3 * ( n - 0.5 ) ) * smoothstep( R * 1.08, R * 0.94, l + 0.3 * ( n - 0.5 ) ); mHot = max( mHot, 1.6 * tvRub( on, age ) ); if ( hard ) { mTone *= 1.0 - 0.18 * on; return; }
	let m = tvN1( l * 5.0, sd + 2u ); mTread = max( mTread, on * 0.8 ); mTorn = max( mTorn, on * ( 0.75 + 0.25 * m ) ); tvRaw( on * tvKeep( age, ${v.crumbs.toFixed(1)} ), ${h.toFixed(2)} ); let z = ( l - R * 1.06 ) / 0.2; let ridge = 0.13 * exp( - z * z ) * ( 0.5 + n ); let dir = q / max( l, 1e-3 );
	mH += ridge - 0.07 * on + 0.05 * on * ( m - 0.5 ); mG += dir * ( - 2.0 * z / 0.2 * ridge + 0.05 * on * ( tvN1( l * 5.0 + 0.1, sd + 2u ) - m ) * 50.0 );
}
`,[b]),oe=l(`
fn tvMarkInit( sun: vec3f, time: f32, cell: f32 ) -> f32 { mH = 0.0; mG = vec2f( 0.0 ); mPave = 0.0; mGrav = 0.0; mSand = 0.0; mSoil = 0.0; mMud = 0.0; mTurf = 0.0; mPale = 0.0; mSoot = 0.0; mHot = 0.0; mAo = 1.0; mSun = 1.0; mTone = 1.0; mFlat = 0.0; mPaint = 0.0; mClear = 0.0; mTread = 0.0; mTorn = 0.0; mCarry = 0.0; mRaw = vec2f( 0.0 ); mSunDir = sun; mTime = time; mCell = cell; mShift = vec2f( 0.0 ); return 0.0; }`,[L]),se=l(`
fn tvMarkAdd( A: vec4u, B: vec4u, C: vec4u, p: vec2f, dx: vec2f, dy: vec2f ) -> f32 {
	let t = C.x & 255u;
	if ( t <= 9u || t == 13u ) {
		if ( ! tvSeg( A, B, C, p, dx, dy ) ) { return mH; }
		switch ( t ) {
			case 0u: { tvPaved( C ); } case 1u: { tvGravel( C ); } case 2u: { tvTwin( C, 1.0 ); } case 5u: { tvTwin( C, 0.25 ); }
			case 3u, 4u: { tvLane( C ); } case 6u: { tvTrench( C ); } case 7u: { tvDitch( C, 0.0 ); } case 8u: { tvDitch( C, 1.0 ); } case 9u: { tvBerm( C ); }
			default: { tvTread( C ); }
		}
		return mH;
	}
	switch ( t ) { case 10u: { tvPit( A, B, C, p, dx, dy ); } case 11u: { tvCrater( A, B, C, p, dx, dy ); } case 12u: { tvScorch( A, C, p ); } default: { tvPivot( A, C, p ); } }
	return mH;
}`,[L]),ce=l(`
fn tvMarkShift( last: f32 ) -> vec2f { return mShift + vec2f( 0.0 * last ); }`,[L]),le=l(`
fn tvMarkResult( last: f32 ) -> vec4f { return vec4f( mH + 0.0 * last, mG, mHot ); }`,[L]),ue=l(`
fn tvMarkRaw( last: f32 ) -> vec2f { return mRaw + vec2f( 0.0 * last ); }`,[L]),R=p/2,z=1024,B=p/z,V=12,H=2048,U=16384,W=24,G=12288,K=2.5,q=d.toHalfFloat,J=(e,t)=>(q(e)|q(t)<<16)>>>0,Y=e=>Math.round(Math.max(-1,Math.min(1,e))*32767)&65535,X=(e,t)=>(Y(e)|Y(t)<<16)>>>0,de=[[/m1a|abrams/,.194,!1],[/leo/,.183,!1],[/t-?90/,.164,!0],[/t-?72/,.137,!0],[/bmp-?3/,.15,!0],[/bmp/,.137,!0],[/m2|bradley/,.152,!1],[/m109|m113/,.152,!1]],et=e=>de.find(t=>t[0].test(e))??[null,.16,!0],Z=e=>e===f.ROAD||e===f.CONCRETE||e===f.ROCK||e===f.METAL,Q=(e,t=!1,n=f.DIRT)=>Math.cbrt(e)*(t?1:.6)*(Z(n)?.5:1),tt=class{constructor(o,l){this.terrain=l,this.pairs=[],this.list=[],this._static();let d=this.staticCount=this.list.length/V;this.capacity=d+H+U,this.u=new Uint32Array(this.capacity*V),this.f=new Float32Array(this.u.buffer),this.u.set(this.list),this.list=null;let f=this.cells=new Uint32Array(z*z*2),p=this.pairs.length/2,m=this.items=new Uint32Array(p+G*W),h=new Uint32Array(1048577);for(let e=0;e<p;e++)h[this.pairs[e*2]+1]++;for(let e=0;e<z*z;e++)h[e+1]+=h[e];for(let e=0;e<z*z;e++)f[e*2]=h[e]<<8|Math.min(255,h[e+1]-h[e]);let g=h.slice();for(let e=0;e<p;e++)m[g[this.pairs[e*2]]++]=this.pairs[e*2+1];this.pairs=null,this.base=p,this.freeBlocks=Uint32Array.from({length:G},(e,t)=>12287-t),this.nFree=G,this.reach=new Float32Array(this.capacity),this.live=new Uint8Array(this.capacity),this.nextCrater=this.nextTread=0,this.count={craters:0,treads:0},this.runs=new Map,this.changed=[];let _=(e,n)=>new t(e,n);this.aPrim=_(this.u,4),this.aCell=_(f,2),this.aItem=_(m,1);let v=i(this.aPrim,`uvec4`,this.capacity*3).toReadOnly(),b=i(this.aCell,`uvec2`,z*z).toReadOnly(),x=i(this.aItem,`uint`,m.length).toReadOnly();this.uTime=c(0),this.evaluate=(t,i,o,c=r(0))=>{let l=oe(y.u.sunDir,this.uTime,c).toVar(),d=a(s(t.add(R).div(B))).toVar();return n(d.x.greaterThanEqual(0).and(d.y.greaterThanEqual(0)).and(d.x.lessThan(z)).and(d.y.lessThan(z)),()=>{let n=b.element(d.y.mul(z).add(d.x)).toVar(),r=(n,r)=>u({start:e(0),end:r,type:`uint`,condition:`<`},({i:e})=>{let r=x.element(n.add(e)).mul(3).toVar();l.assign(se(v.element(r),v.element(r.add(1)),v.element(r.add(2)),t,i,o))});r(n.x.shiftRight(8),n.x.bitAnd(255)),r(n.y.shiftRight(8),n.y.bitAnd(255))}),le(l).toVar()}}_line(e,t,n,r,i,{fade:a=!1,closed:o=!1}={}){let s=t.length;if(s<2)return;let c=0,l=0,u=0,d=Math.abs(t[0][0]*12.9898+t[0][1]*78.233)*43.758&65535,f=new Float32Array(1),p=new Uint32Array(f.buffer),m=e=>(f[0]=e,p[0]),h=e=>{let n=t[e],r=t[e+1],i=r[0]-n[0],a=r[1]-n[1],o=Math.hypot(i,a)||1e-6;return[i/o,a/o,o]},g=h(0);if(l=g[0],u=g[1],o){let e=h(s-2);l+=e[0],u+=e[1]}for(let f=0;f<s-1;f++){let p=f<s-2?h(f+1):o?h(0):g,_=g[0]+p[0],v=g[1]+p[1],y=Math.hypot(l,u)||1,b=Math.hypot(_,v)||1;b<.2&&(_=g[0],v=g[1]);let x=t[f],S=t[f+1],C=this.list.length/V,w=a?(f===0?I.FIRST:0)|(f===s-2?I.LAST:0):0;this.list.push(m(x[0]),m(x[1]),m(S[0]),m(S[1]),X(l/y,u/y),X(_/b,v/b),m(c),m(c+g[2]),e|w<<8|d<<16,m(n),m(r),0),$(x[0],x[1],S[0],S[1],i,e=>{this.pairs.push(e,C)}),c+=g[2],l=_,u=v,g=p}}_round(e,t,n,r,i,a,o,s,c,l=0){let u=new Float32Array([t,n,r,i,...a]),d=new Uint32Array(u.buffer),f=new Uint32Array(new Float32Array([...o,-1e6]).buffer),p=this.list.length/V;this.list.push(...d,(e|l<<8|(c&65535)<<16)>>>0,...f),$(t,n,t,n,s,e=>{this.pairs.push(e,p)})}_static(){let e=this.terrain,t=t=>e.features.filter(e=>e.type===t),n={paved:F.PAVED,gravel:F.GRAVEL,track:F.TRACK},r={paved:3.8,gravel:3.4,track:1.6};for(let t of[`paved`,`gravel`,`track`])for(let i of e.roads)i.kind===t&&this._line(n[t],i.pts,i.width/2,0,i.width/2+r[t],{fade:t===`track`});for(let t of e.trails)t.kind===`ride`?this._line(F.RIDE,t.pts,t.width/2,0,t.width/2+1.4,{fade:!0}):this._line(t.kind===`tank`?F.TANK:F.PERIMETER,t.pts,t.width,0,t.width/2+2.6,{fade:!0});for(let e of t(`ditch`))this._line(F.DITCH,e.pts,e.width*.62,e.depth,3.8,{fade:!0});for(let e of t(`stream`))this._line(F.STREAM,e.pts,e.width*.62,.3,3.8,{fade:!0});for(let e of t(`berm`))this._line(F.BERM,e.pts,e.width/2,e.height,e.width/2+3,{fade:!0});for(let e of t(`fighting_position`))this._round(F.PIT,e.pos[0],e.pos[2],Math.cos(e.yaw),Math.sin(e.yaw),[e.width/2,e.length/2,0,0],[e.depth,e.crest],21,e.pos[0]*91+e.pos[2]*17|0);for(let e of t(`trench`))this._line(F.TRENCH,e.pts,e.width/2,e.depth-.3,4.6,{fade:!0});for(let n of t(`crater`)){let t=n.width/2,r=Math.max(n.depth*.35,n.depth-Math.max(0,n.pos[1]-e.bedHeight(n.pos[0],n.pos[2])));this._round(F.CRATER,n.pos[0],n.pos[2],t,r,[4.6,.22,.45,0],[0,0],t*4.8,n.pos[0]*91+n.pos[2]*17|0)}}_small(e){return e>=this.staticCount+H&&(this.u[e*V+8]&255)===F.CRATER}_cellAdd(e,t){let n=this.cells,r=n[e*2+1],i=r&255,a=r>>>8;if(i===0){if(this.nFree===0)return!1;a=this.base+this.freeBlocks[--this.nFree]*W}for(let e=0;e<i;e++)if(this.items[a+e]===t)return!0;let o=i;if(i===W){let n=1/0;o=-1;for(let e=0;e<i;e++){let r=this.items[a+e],i=this.f[r*V+11]+(this._small(r)?0:this._small(t)?1/0:r<this.staticCount+H?2e5:1e5);i<n&&(n=i,o=e)}if(o<0)return!1;if(n<1e5){let n=this.items[a+o];return this._drop(n),this._cellRemove(e,n),this._cellAdd(e,t)}}return this.items[a+o]=t,this.aItem.addUpdateRange(a+o,1),this.aItem.needsUpdate=!0,i<W&&(n[e*2+1]=(a<<8|i+1)>>>0,this._touchCell(e)),!0}_cellRemove(e,t){let n=this.cells,r=n[e*2+1],i=r&255,a=r>>>8;for(let r=0;r<i;r++)if(this.items[a+r]===t){this.items[a+r]=this.items[a+i-1],this.aItem.addUpdateRange(a+r,1),this.aItem.needsUpdate=!0,i===1?(this.freeBlocks[this.nFree++]=(a-this.base)/W,n[e*2+1]=0):n[e*2+1]=(a<<8|i-1)>>>0,this._touchCell(e);return}}_touchCell(e){this.aCell.addUpdateRange(e*2,2),this.aCell.needsUpdate=!0}_upload(e){this.aPrim.addUpdateRange(e*V,V),this.aPrim.needsUpdate=!0}_drop(e){if(!this.live[e])return;let t=this.f,n=e*V,r=(this.u[n+8]&255)===F.TREAD;$(t[n],t[n+1],r?t[n+2]:t[n],r?t[n+3]:t[n+1],this.reach[e],t=>this._cellRemove(t,e)),this.live[e]=0}_place(e,t){let n=this.f,r=e*V,i=(this.u[r+8]&255)===F.TREAD,a=!0;this.reach[e]=t,this.live[e]=1,$(n[r],n[r+1],i?n[r+2]:n[r],i?n[r+3]:n[r+1],t,t=>{this._cellAdd(t,e)||(a=!1)}),this._upload(e),!a&&this._small(e)&&this._drop(e)}_craterSlot(){let e=this.staticCount+this.nextCrater;return this.nextCrater=(this.nextCrater+1)%H,this._drop(e),this.count.craters++,e}_treadSlot(){let e=this.staticCount+H+this.nextTread;return this.nextTread=(this.nextTread+1)%U,this._drop(e),this.count.treads++,e}addCrater(e,t,n,{delay:r=!1}={}){if(n===f.WATER||!(t>.02))return-1;let i=this.terrain,a=Z(n),o=Q(t,r,n),s=o*2*(a?.17:.28),c=Math.max(0,e.y-i.bedHeight(e.x,e.z)),l=Math.max(s*.3,s-c),u=t<.1?this._treadSlot():this._craterSlot(),d=this.f,p=this.u,m=u*V,h=n===f.SAND;return d[m]=e.x,d[m+1]=e.z,d[m+2]=o,d[m+3]=l,d[m+4]=r?4.8:5.8,d[m+5]=r?.45:.85,d[m+6]=a?.3:h?.9:.6,d[m+7]=_(t),p[m+8]=(F.CRATER|(a?I.HARD:0)<<8|Math.random()*65536<<16)>>>0,d[m+9]=0,d[m+10]=0,d[m+11]=this.uTime.value,this._place(u,o*d[m+4]),this.changed.push(e.x,e.z,o*d[m+4]),u}addHit(e,t,n,r){if(r===f.WATER)return-1;let i=Z(r),a=Math.min(.22,.0028*t+.012)*(i?.6:1),o=this._treadSlot(),s=this.f,c=this.u,l=o*V;return s[l]=e.x,s[l+1]=e.z,s[l+2]=a,s[l+3]=a*(i?.4:.8),s[l+4]=5,s[l+5]=i?.35:.1,s[l+6]=i?.3:.5,s[l+7]=g(n,a),c[l+8]=(F.CRATER|(i?I.HARD:0)<<8|Math.random()*65536<<16)>>>0,s[l+9]=0,s[l+10]=0,s[l+11]=this.uTime.value,this._place(o,a*5),o}addScorch(e,t){let n=this._craterSlot(),r=this.f,i=this.u,a=n*V;return i.fill(0,a,a+V),r[a]=e.x,r[a+1]=e.z,r[a+2]=t,i[a+8]=(F.SCORCH|Math.random()*65536<<16)>>>0,r[a+11]=this.uTime.value,this._place(n,t*1.5),this.changed.push(e.x,e.z,t*1.5),n}addTrackMark(e,t,n,r,{gauge:i=2.8,width:a=.6,pitch:o=.16,bar:s=!1,depth:c=.05,hard:l=!1,s:u=0,phase:d=0,first:f=!1,last:p=!1,id:m=-1,seed:h=0}={}){m<0?m=this._treadSlot():this._drop(m);let g=this.f,_=this.u,v=m*V;return g[v]=e.x,g[v+1]=e.z,g[v+2]=t.x,g[v+3]=t.z,_[v+4]=X(n.x,n.z),_[v+5]=X(r.x,r.z),g[v+6]=u,g[v+7]=u+Math.hypot(t.x-e.x,t.z-e.z),_[v+8]=(F.TREAD|((f?I.FIRST:0)|(p?I.LAST:0)|(l?I.HARD:0)|(s?I.BAR:0))<<8|(h&255)<<16|Math.round((o-.05)*1e3)<<24)>>>0,_[v+9]=J(i/2,a/2),_[v+10]=J(c,(d%o+o)%o),g[v+11]=this.uTime.value,this._place(m,i/2+a*1.35),m}addPivot(e,t,n,r){let i=this._treadSlot(),a=this.f,o=this.u,s=i*V;return o.fill(0,s,s+V),a[s]=e.x,a[s+1]=e.z,a[s+2]=t,a[s+3]=n,o[s+8]=(F.PIVOT|(r?I.HARD:0)<<8|Math.random()*65536<<16)>>>0,a[s+11]=this.uTime.value,this._place(i,t*1.25),this.changed.push(e.x,e.z,t*1.25),i}_end(e){e.on&&e.tail>=0&&this.live[e.tail]&&(this.u[e.tail*V+8]=(this.u[e.tail*V+8]|I.LAST<<8)>>>0,this._upload(e.tail)),e.on=!1,e.id=e.tail=-1}follow(e){let t=e.phys;if(!t||t.model!==`tracked`)return;let n=this.runs.get(e.id),r=e.quat,i=-2*(r.x*r.z+r.w*r.y),a=-(1-2*(r.x*r.x+r.y*r.y)),o=Math.hypot(i,a)||1,s=e.pos.x,c=e.pos.z,l=0;for(let e=0;e<t.wheels.length;e++)t.wheels[e].onGround&&l++;let u=l>1&&!t.afloat;if(!n){let t=e.def.dims,r=et(e.def.id),l=e.def.wheels,u=l&&l.length?l.reduce((e,t)=>Math.max(e,t.z),-9)-l.reduce((e,t)=>Math.min(e,t.z),9):4;n={a:{x:s,z:c},fa:{x:i/o,z:a/o},fb:{x:0,z:0},fs:{x:0,z:0},on:!1,id:-1,tail:-1,s:0,soil:0,px:s,pz:c,o:{gauge:t.trackGauge,width:t.trackWidth,pitch:r[1],bar:r[2],depth:0,hard:!1,s:0,phase:0,first:!0,last:!1,id:-1,seed:e.id*37},len:u,press:Math.min(1.3,(e.def.mass||45e3)/(2*t.trackWidth*u)/9500)},this.runs.set(e.id,n)}if(!u){this._end(n),n.a.x=s,n.a.z=c,n.fa.x=i/o,n.fa.z=a/o;return}let d=s-n.a.x,p=c-n.a.z,m=Math.hypot(d,p);if(m>30){this._end(n),n.a.x=s,n.a.z=c,n.fa.x=i/o,n.fa.z=a/o,n.px=s,n.pz=c;return}let h=Math.acos(Math.max(-1,Math.min(1,n.fa.x*i/o+n.fa.z*a/o)));if(m<.7&&h>.5){let t=this.terrain.surface(s,c);this.addPivot(e.pos,Math.hypot(n.o.gauge/2+n.o.width/2,n.len/2),n.o.gauge/2,Z(t)),this._end(n),n.a.x=s,n.a.z=c,n.fa.x=i/o,n.fa.z=a/o;return}if(Math.hypot(s-n.px,c-n.pz)<.25&&m<K)return;n.px=s,n.pz=c;let g=(d*i+p*a)/(o*(m||1));if(m<.25||Math.abs(g)<.35)return;let _=Math.sign(g),v=n.o;if(n.fb.x=i/o*_,n.fb.z=a/o*_,n.fs.x=n.fa.x*_,n.fs.z=n.fa.z*_,n.id<0){let e=this.terrain.surface(s,c),r=e===f.MUD?.13:e===f.SAND||e===f.FIELD?.07:e===f.DIRT?.05:.04;v.hard=Z(e),n.soil=v.hard?n.soil*.84:Math.min(1,n.soil+.12+y.u.wetness.value),v.depth=v.hard?n.soil:r*n.press*(1+.5*y.u.wetness.value)*(1+Math.min(1,Math.abs(t.slipL||0)+Math.abs(t.slipR||0))),v.s=n.s,v.phase=t.trackR-t.trackL,v.first=!n.on}v.id=n.id,n.id=n.tail=this.addTrackMark(n.a,e.pos,n.fs,n.fb,v),n.on=!0,m>=K&&(this.changed.push((n.a.x+s)/2,(n.a.z+c)/2,4),n.s+=m,n.a.x=s,n.a.z=c,n.fa.x=i/o,n.fa.z=a/o,n.id=-1)}forget(e){let t=this.runs.get(e.id);t&&this._end(t),this.runs.delete(e.id)}};function $(e,t,n,r,i,a){let o=i+B*.7072,s=e=>Math.min(1023,Math.max(0,Math.floor((e+R)/B))),c=n-e,l=r-t,u=c*c+l*l||1e-9;if(Math.max(e,n)+i<-R||Math.min(e,n)-i>R||Math.max(t,r)+i<-R||Math.min(t,r)-i>R)return;let d=s(Math.min(e,n)-i),f=s(Math.max(e,n)+i),p=s(Math.min(t,r)-i),m=s(Math.max(t,r)+i);for(let n=p;n<=m;n++)for(let r=d;r<=f;r++){let i=(r+.5)*B-R,s=(n+.5)*B-R,d=Math.min(1,Math.max(0,((i-e)*c+(s-t)*l)/u)),f=i-e-c*d,p=s-t-l*d;f*f+p*p<=o*o&&a(n*z+r)}}export{ce as a,P as c,ue as i,ae as l,Q as n,re as o,L as r,b as s,tt as t};