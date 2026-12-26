// Everything that runs on the audio thread: Mixer ( all voices, propagation filters, head model ) and Master ( hull filter,
// camera microphone chain, hearing loss after a blast, limiter, ducking ).
//
// This file has no imports on purpose: Vite copies it unchanged for audioWorklet.addModule() in dev and in a build, and the
// Node tests import the very same classes. Outside an AudioWorkletGlobalScope the registration at the end is skipped.
//
// Main thread -> Mixer, once per frame: { t0, f } with f a Float32Array laid out as
//   HEAD floats   [ shots, conts, kills, live ( 0 = the battle is paused: loops fade out, recorded one-shots wait ), listener right xyz, up xyz, back xyz ]
//   shots * SHOT  [ slot, sound, start ( s after t0 ), rate, gain, dir xyz, cutoff Hz, echo delay s, echo gain, send, bus, offset s, fade-in s, spread, choke ]
//   conts * CONT  [ slot, gain, dir xyz, cutoff Hz, echo delay s, echo gain, send, bus, spread, layers ] + layers * LAYER
//                 [ sound A, rate, gain, AM Hz, AM depth at 1x, 2x, 3x, sound B ( -1 none ), mix A..B ]
//   kills         [ slot ] one-shots to fade out at once
// dir: unit vector from the listener to the source, world axes. bus: 0 outside, 1 inside the vehicle or headset.
// choke: number of a gun, 0 none. A new shot fades the one before from the same gun, so that only the last of a burst rings on.
// Loops missing from a frame fade out and free their slot. The buffer is sent back for reuse.
//
// Recorded loops come with { a, b, low }: the samples between a and b, low = every eight of them averaged. They are not run round and round: after a few
// seconds the voice moves over to another place of the recording that looks the same at that moment, so nothing in it comes back at a steady beat.
// Recorded one-shots ring on for up to 8 s. When the battle is paused, or no frame comes any more ( another window in front ), they fade out within PAUSE, keep their place and go on with the battle.

export const HEAD = 16, SHOT = 17, CONT = 12, LAYER = 9, SHOTS = 112, CONTS = 34, LAYERS = 18;
const MAX = 1024, RING = 4096, MASK = RING - 1, EAR = 24;       // EAR: samples of constant delay that leave room for the interaural one

const HOP = 0.3, FIT = 600, REACH = 330;                         // s of a move inside a recorded loop; its search: window and reach in steps of eight samples ( 100 ms, +-55 ms: a whole beat of the slowest rotor )

const PAUSE = 0.3;                                               // s

const scratch = new Float32Array( MAX ), wet = new Float32Array( MAX ), hush = new Float32Array( MAX );

/** Path from a mono signal to two ears: air lowpass, ground or facade echo, interaural delay and head shadow ( Brown and Duda 1998 ). */
class Space {

	constructor() { this.ring = new Float32Array( RING ); this.dry = new Float32Array( RING ); this.reset(); }

	reset() {

		this.ring.fill( 0 ); this.dry.fill( 0 ); this.w = 0; this.fresh = true;
		this.s1 = this.s2 = 0; this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.fcNow = 0; this.fc = 16000; this.open = true;
		this.dx = 0; this.dy = 0; this.dz = - 1; this.spread = 0; this.echoT = 0; this.echoG = 0; this.eT = 0; this.eG = 0;
		this.gl = this.gr = 1; this.tl = this.tr = EAR; this.al = this.ar = 1; this.lx = this.ly = this.rx = this.ry = 0;

	}

	lowpass( fs ) {

		if ( Math.abs( this.fc - this.fcNow ) < this.fcNow * 0.01 ) return;
		this.fcNow = this.fresh ? this.fc : this.fcNow * Math.pow( this.fc / this.fcNow, 0.12 );
		this.open = this.fcNow >= 15500; if ( this.open ) return;
		const w = 2 * Math.PI * Math.max( 20, this.fcNow ) / fs, c = Math.cos( w ), al = Math.sin( w ) * Math.SQRT1_2, a0 = 1 + al;
		this.b1 = ( 1 - c ) / a0; this.b0 = this.b2 = this.b1 / 2; this.a1 = - 2 * c / a0; this.a2 = ( 1 - al ) / a0;

	}

	/** m[ 0..n ): mono input, already with its gain. Adds to outL, outR and send. R: listener rows right, up, back. */
	run( m, n, fs, R, outL, outR, send, sendGain ) {

		this.lowpass( fs );
		if ( ! this.open ) { let { s1, s2 } = this; const { b0, b1, b2, a1, a2 } = this; for ( let i = 0; i < n; i ++ ) { const x = m[ i ], y = b0 * x + s1; s1 = b1 * x - a1 * y + s2; s2 = b2 * x - a2 * y; m[ i ] = y; } this.s1 = Math.abs( s1 ) < 1e-18 ? 0 : s1; this.s2 = Math.abs( s2 ) < 1e-18 ? 0 : s2; }
		if ( sendGain > 0 ) for ( let i = 0; i < n; i ++ ) send[ i ] += m[ i ] * sendGain;

		// direction in the head frame; x > 0 is right, z > 0 behind
		const x = ( R[ 0 ] * this.dx + R[ 1 ] * this.dy + R[ 2 ] * this.dz ) * ( 1 - this.spread ), z = ( R[ 6 ] * this.dx + R[ 7 ] * this.dy + R[ 8 ] * this.dz ) * ( 1 - this.spread );
		const side = Math.asin( x > 1 ? 1 : x < - 1 ? - 1 : x ), itd = 0.000129 * ( side + x ) * fs, rear = z > 0 ? 1 - 0.38 * z : 1;
		const gr1 = Math.sqrt( 1 + 0.6 * x ), gl1 = Math.sqrt( 1 - 0.6 * x ), tr1 = EAR - itd, tl1 = EAR + itd;
		// shadow gain of each ear at high frequencies: 1 in front, 1.6 on the near side, down to 0.13 behind the head
		const ar1 = Math.min( 1.6, 1.389 + 1.2566 * Math.cos( ( Math.PI / 2 - side ) * 1.2 ) ) * rear, al1 = Math.min( 1.6, 1.389 + 1.2566 * Math.cos( ( Math.PI / 2 + side ) * 1.2 ) ) * rear;
		if ( this.fresh ) { this.gl = gl1; this.gr = gr1; this.tl = tl1; this.tr = tr1; this.al = al1; this.ar = ar1; this.eT = this.echoT * fs; this.eG = this.echoG; this.fresh = false; }
		const inv = 1 / n, dgl = ( gl1 - this.gl ) * inv, dgr = ( gr1 - this.gr ) * inv, dtl = ( tl1 - this.tl ) * inv, dtr = ( tr1 - this.tr ) * inv, eT1 = Math.min( RING - MAX - 4, this.echoT * fs ), dE = ( eT1 - this.eT ) * inv, dG = ( this.echoG - this.eG ) * inv;
		this.al += ( al1 - this.al ) * 0.3; this.ar += ( ar1 - this.ar ) * 0.3;
		const k = 2 * fs * 0.0001287, kd = 1 / ( 1 + k ), pa = ( 1 - k ) * kd, lb0 = ( 1 + this.al * k ) * kd, lb1 = ( 1 - this.al * k ) * kd, rb0 = ( 1 + this.ar * k ) * kd, rb1 = ( 1 - this.ar * k ) * kd;
		const ring = this.ring, dry = this.dry, echo = this.eG > 0.001 || this.echoG > 0.001;
		let { w, gl, gr, tl, tr, eT, eG, lx, ly, rx, ry } = this;
		for ( let i = 0; i < n; i ++ ) {

			let s = m[ i ];
			if ( echo ) { dry[ w & MASK ] = s; const p = w - eT, j = Math.floor( p ), f = p - j; s += eG * ( dry[ j & MASK ] * ( 1 - f ) + dry[ ( j + 1 ) & MASK ] * f ); eT += dE; eG += dG; }
			ring[ w & MASK ] = s;
			let p = w - tl, j = Math.floor( p ), f = p - j; const l = ring[ j & MASK ] * ( 1 - f ) + ring[ ( j + 1 ) & MASK ] * f;
			p = w - tr; j = Math.floor( p ); f = p - j; const r = ring[ j & MASK ] * ( 1 - f ) + ring[ ( j + 1 ) & MASK ] * f;
			ly = lb0 * l + lb1 * lx - pa * ly; lx = l; ry = rb0 * r + rb1 * rx - pa * ry; rx = r;
			outL[ i ] += ly * gl; outR[ i ] += ry * gr;
			gl += dgl; gr += dgr; tl += dtl; tr += dtr; w ++;

		}

		this.w = w & 0x3fffffff; this.gl = gl1; this.gr = gr1; this.tl = tl1; this.tr = tr1; this.eT = eT1; this.eG = this.echoG; this.lx = lx; this.rx = rx; this.ly = Math.abs( ly ) < 1e-18 ? 0 : ly; this.ry = Math.abs( ry ) < 1e-18 ? 0 : ry;

	}

}

class ShotVoice {

	constructor() { this.space = new Space(); this.on = false; this.start = 0; this.data = null; this.pos = 0; this.rate = 1; this.gain = 0; this.send = 0; this.bus = 0; this.fade = 0; this.fadeStep = 0; this.dying = false; this.tail = 0; this.choke = 0; this.stop = - 1; this.recorded = false; this.hush = 1; this.rest = 0; }

}

class LoopVoice {

	constructor() {

		this.space = new Space(); this.on = false; this.seen = 0; this.gain = 0; this.gainT = 0; this.send = 0; this.bus = 0; this.layers = 0; this.quiet = 0;
		const f = () => new Float64Array( LAYERS );
		this.a = new Int32Array( LAYERS ).fill( - 1 ); this.b = new Int32Array( LAYERS ).fill( - 1 ); this.pos = f(); this.rate = f(); this.rateT = f(); this.g = f(); this.gT = f(); this.mix = f(); this.mixT = f(); this.amF = f(); this.am1 = f(); this.am2 = f(); this.am3 = f(); this.amP = f(); this.amV = f();
		this.to = f(); this.hop = f().fill( - 1 ); this.next = f(); this.like = f();       // moves inside recorded loops: target, progress ( -1 none ), place of the next one, likeness of the two ends

	}

}

export class Mixer {

	constructor( fs ) {

		this.fs = fs; this.bank = []; this.loopOf = []; this.recorded = []; this.seed = 1; this.sought = false; this.shots = Array.from( { length: SHOTS }, () => new ShotVoice() ); this.loops = Array.from( { length: CONTS }, () => new LoopVoice() );
		this.R = new Float64Array( [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ] ); this.live = 1; this.stamp = 0; this.sinceFrame = 0;

	}

	/** data null takes a sound away. loop: { a, b, low } for a recorded one, see the top of the file. Fewer than two samples are no sound: they would be read past their end. */
	setSound( i, data, loop = null, recorded = false ) { if ( ! ( data?.length > 1 ) ) data = null; this.bank[ i ] = data; this.recorded[ i ] = recorded; this.loopOf[ i ] = data && loop && loop.b - loop.a > 0.9 * this.fs ? loop : null; }
	/** 0..1, its own row of numbers: made sounds are the same with and without recordings. */
	dice() { this.seed = ( this.seed * 1664525 + 1013904223 ) >>> 0; return this.seed / 4294967296; }

	/** Applies one frame message, see the top of the file. */
	frame( t0, f ) {

		const fs = this.fs, bank = this.bank, nS = f[ 0 ], nC = f[ 1 ], nK = f[ 2 ]; let o = HEAD; this.live = f[ 3 ]; this.stamp ++; this.sinceFrame = 0;
		for ( let i = 0; i < 9; i ++ ) this.R[ i ] = f[ 4 + i ];
		for ( let i = 0; i < nS; i ++, o += SHOT ) {

			const v = this.shots[ f[ o ] ], data = bank[ f[ o + 1 ] ]; if ( ! v || ! data ) continue;
			const s = v.space; s.reset(); v.on = true; v.data = data; v.start = Math.round( ( t0 + f[ o + 2 ] ) * fs ); v.rate = f[ o + 3 ]; v.gain = f[ o + 4 ]; s.dx = f[ o + 5 ]; s.dy = f[ o + 6 ]; s.dz = f[ o + 7 ];
			s.fc = f[ o + 8 ]; s.echoT = f[ o + 9 ]; s.echoG = f[ o + 10 ]; v.send = f[ o + 11 ]; v.bus = f[ o + 12 ]; v.pos = f[ o + 13 ] * fs; v.fade = f[ o + 14 ] > 0 ? 0 : 1; v.fadeStep = f[ o + 14 ] > 0 ? 1 / ( f[ o + 14 ] * fs ) : 0; s.spread = f[ o + 15 ]; v.dying = false; v.tail = 0; v.choke = 0; v.stop = - 1; v.recorded = this.recorded[ f[ o + 1 ] ] === true; v.hush = 1; v.rest = 0;
			const c = f[ o + 16 ]; if ( c > 0 ) { for ( const u of this.shots ) if ( u.choke === c && u.on && u.stop < 0 ) u.stop = v.start; v.choke = c; }

		}

		for ( let i = 0; i < nC; i ++ ) {

			const v = this.loops[ f[ o ] ], s = v.space, nL = f[ o + 11 ];
			if ( ! v.on ) { s.reset(); v.on = true; v.gain = 0; v.quiet = 0; v.a.fill( - 1 ); }
			v.seen = this.stamp; v.gainT = f[ o + 1 ]; s.dx = f[ o + 2 ]; s.dy = f[ o + 3 ]; s.dz = f[ o + 4 ]; s.fc = f[ o + 5 ]; s.echoT = f[ o + 6 ]; s.echoG = f[ o + 7 ]; v.send = f[ o + 8 ]; v.bus = f[ o + 9 ]; s.spread = f[ o + 10 ]; v.layers = nL; o += CONT;
			for ( let k = 0; k < nL; k ++, o += LAYER ) {

				const a = f[ o ]; if ( a !== v.a[ k ] ) { v.a[ k ] = a; const d = bank[ a ], L = this.loopOf[ a ]; v.pos[ k ] = L ? L.a + this.dice() * 0.5 * ( L.b - L.a ) : d ? ( ( i * 7919 + k * 104729 ) % d.length ) : 0; v.hop[ k ] = - 1; v.next[ k ] = - 1; v.g[ k ] = 0; v.rate[ k ] = f[ o + 1 ]; v.mix[ k ] = f[ o + 8 ]; v.amP[ k ] = 0; v.amV[ k ] = 1; }
				v.rateT[ k ] = f[ o + 1 ]; v.gT[ k ] = f[ o + 2 ]; v.amF[ k ] = f[ o + 3 ]; v.am1[ k ] = f[ o + 4 ]; v.am2[ k ] = f[ o + 5 ]; v.am3[ k ] = f[ o + 6 ]; v.b[ k ] = f[ o + 7 ]; v.mixT[ k ] = f[ o + 8 ];

			}

			for ( let k = nL; k < LAYERS; k ++ ) v.a[ k ] = - 1;

		}

		for ( let i = 0; i < nK; i ++ ) { const v = this.shots[ f[ o + i ] ]; if ( v ) v.dying = true; }

	}

	/** Renders n samples starting at context frame `now`, adding into the given Float32Arrays ( cleared by the caller ). mark: one channel for the sounds of bus 2, which go past the ears; without it they are heard inside. */
	render( now, n, shotL, shotR, bedL, bedR, inL, inR, send, mark = null ) {

		const { fs, R, bank } = this; this.sinceFrame += n; this.sought = false; const alive = this.live > 0 && this.sinceFrame < 0.4 * fs;
		for ( let q = 0; q < SHOTS; q ++ ) {

			const v = this.shots[ q ]; if ( ! v.on || v.start >= now + n ) continue;
			if ( v.recorded && ( v.hush < 1 || ! alive ) && this.wait( v, alive, n, send, v.bus ? inL : shotL, v.bus ? inR : shotR ) ) continue;
			const d = v.data, len = d.length - 1, m = scratch, rate = v.rate; let i = Math.max( 0, v.start - now ), { pos, fade, gain } = v; const done = v.stop >= 0 && now + n > v.stop, kill = v.dying ? Math.exp( - 1 / ( 0.004 * fs ) ) : done ? Math.exp( - 1 / ( 0.012 * fs ) ) : 1;
			for ( let j = 0; j < i; j ++ ) m[ j ] = 0;
			for ( ; i < n && pos < len; i ++, pos += rate ) { const j = pos | 0, f = pos - j; m[ i ] = ( d[ j ] + ( d[ j + 1 ] - d[ j ] ) * f ) * gain * fade; if ( fade < 1 ) fade = Math.min( 1, fade + v.fadeStep ); gain *= kill; }
			for ( ; i < n; i ++ ) m[ i ] = 0;
			v.pos = pos; v.fade = fade; v.gain = gain; if ( v.recorded && ( v.hush < 1 || ! alive ) ) { const step = ( alive ? 4 : - 1 ) / ( PAUSE * fs ); let h = v.hush; for ( i = 0; i < n; i ++ ) { h = Math.max( 0, Math.min( 1, h + step ) ); m[ i ] *= h; } v.hush = h; }
			if ( v.bus === 2 && mark ) for ( i = 0; i < n; i ++ ) mark[ i ] += m[ i ]; else v.space.run( m, n, fs, R, v.bus ? inL : shotL, v.bus ? inR : shotR, send, v.bus ? 0 : v.send );
			if ( pos >= len || ( ( v.dying || done ) && gain < 1e-4 ) ) { v.tail += n; if ( v.tail > v.space.echoT * fs + 1200 ) { v.on = false; v.data = null; } }

		}

		const k = 1 - Math.exp( - n / ( 0.02 * fs ) ), slow = 1 - Math.exp( - n / ( 0.12 * fs ) ), inv = 1 / n;
		for ( let q = 0; q < CONTS; q ++ ) {

			const v = this.loops[ q ]; if ( ! v.on ) continue;
			const held = alive && v.seen === this.stamp, goal = held ? v.gainT : 0, g0 = v.gain, g1 = g0 + ( goal - g0 ) * ( held ? k : Math.max( slow, k * 0.5 ) );
			v.gain = g1; if ( ! held && g1 < 2e-5 ) { v.on = false; continue; }
			const m = wet; for ( let i = 0; i < n; i ++ ) m[ i ] = 0;
			for ( let l = 0; l < v.layers; l ++ ) {

				const a = bank[ v.a[ l ] ]; if ( ! a ) continue;
				const len = a.length, b = v.b[ l ] >= 0 ? bank[ v.b[ l ] ] : null, gg = v.g[ l ], gn = gg + ( v.gT[ l ] - gg ) * k, r0 = v.rate[ l ], r1 = r0 + ( v.rateT[ l ] - r0 ) * k, mx0 = v.mix[ l ], mx1 = mx0 + ( v.mixT[ l ] - mx0 ) * k;
				v.g[ l ] = gn; v.rate[ l ] = r1; v.mix[ l ] = mx1; let pos = v.pos[ l ]; const dr = ( r1 - r0 ) * inv; let r = r0;
				if ( this.loopOf[ v.a[ l ] ] ) { if ( gg >= 1e-6 || gn >= 1e-6 ) this.roam( v, l, n, m, a, this.loopOf[ v.a[ l ] ], gg, gn, r0, r1 ); continue; }
				if ( gg < 1e-6 && gn < 1e-6 ) { pos = ( pos + r1 * n ) % len; v.pos[ l ] = pos; continue; }
				const d1 = v.am1[ l ], d2 = v.am2[ l ], d3 = v.am3[ l ], am = d1 !== 0 || d2 !== 0 || d3 !== 0; let p = v.amP[ l ], h = v.amV[ l ]; const dp = 2 * Math.PI * v.amF[ l ] / fs;
				let g = gg, dg = ( gn - gg ) * inv, mx = mx0; const dm = ( mx1 - mx0 ) * inv;
				for ( let i = 0; i < n; ) {

					const e = Math.min( n, i + 16 ); let h1 = 1, dh = 0;
					if ( am ) { p += dp * ( e - i ); if ( p > 6.283185307179586 ) p -= 6.283185307179586; const c = Math.cos( p ), c2 = 2 * c * c - 1; h1 = 1 + d1 * c + d2 * c2 + d3 * c * ( 2 * c2 - 1 ); if ( h1 < 0 ) h1 = 0; }
					dh = ( h1 - h ) / ( e - i );
					if ( b ) for ( ; i < e; i ++ ) { const j = pos | 0, f = pos - j, jj = j + 1 === len ? 0 : j + 1, x = a[ j ] + ( a[ jj ] - a[ j ] ) * f, y = b[ j ] + ( b[ jj ] - b[ j ] ) * f; m[ i ] += ( x + ( y - x ) * mx ) * g * h; h += dh; g += dg; mx += dm; pos += r; r += dr; if ( pos >= len ) pos -= len; }
					else for ( ; i < e; i ++ ) { const j = pos | 0, f = pos - j, jj = j + 1 === len ? 0 : j + 1; m[ i ] += ( a[ j ] + ( a[ jj ] - a[ j ] ) * f ) * g * h; h += dh; g += dg; pos += r; r += dr; if ( pos >= len ) pos -= len; }
					h = h1;

				}

				v.pos[ l ] = pos; v.amP[ l ] = p; v.amV[ l ] = h;

			}

			const dg = ( g1 - g0 ) * inv; let g = g0; for ( let i = 0; i < n; i ++ ) { m[ i ] *= g; g += dg; }
			v.space.run( m, n, fs, R, v.bus ? inL : bedL, v.bus ? inR : bedR, send, v.bus ? 0 : v.send );

		}

	}

	/** A recorded shot in a pause: true once it is silent and stands still. What is still on its way to the ears runs out first, or it would click when the battle goes on. */
	wait( v, alive, n, send, outL, outR ) {

		if ( alive || v.hush > 0 ) { v.rest = 0; return false; }
		if ( v.rest < v.space.echoT * this.fs + 1200 ) { v.rest += n; scratch.fill( 0, 0, n ); v.space.run( scratch, n, this.fs, this.R, outL, outR, send, v.bus ? 0 : v.send ); } return true;

	}

	/** One layer that plays a recorded loop: straight on for some seconds, then a soft change to another place of it. */
	roam( v, l, n, m, d, L, g0, g1, r0, r1 ) {

		const inv = 1 / n, long = Math.min( HOP * this.fs, ( L.b - L.a ) / 5 ), dr = ( r1 - r0 ) * inv, dg = ( g1 - g0 ) * inv; let pos = v.pos[ l ], to = v.to[ l ], hop = v.hop[ l ], r = r0, g = g0;
		if ( hop < 0 ) {

			const room = L.b - long * 1.4 - pos; if ( v.next[ l ] < 0 ) v.next[ l ] = pos + Math.max( 0, room ) * ( 0.4 + 0.6 * this.dice() );
			if ( pos >= v.next[ l ] && ! this.sought ) { this.sought = true; to = v.to[ l ] = this.seek( v, l, L, pos, long ); hop = 0; }
			else if ( pos >= L.b - 2 * n ) pos -= L.b - L.a;                                           // somebody else searched in this block: the seam of the file has to do

		}

		let a0 = 1, b0 = 0, da = 0, db = 0;
		if ( hop >= 0 ) {

			// two takes that are alike add up in step, others do not: the level stays the same either way
			const like = v.like[ l ], w0 = hop / long * Math.PI / 2, w1 = Math.min( 1, ( hop + r1 * n ) / long ) * Math.PI / 2, n0 = 1 / Math.sqrt( 1 + like * Math.sin( 2 * w0 ) ), n1 = 1 / Math.sqrt( 1 + like * Math.sin( 2 * w1 ) );
			a0 = Math.cos( w0 ) * n0; b0 = Math.sin( w0 ) * n0; da = ( Math.cos( w1 ) * n1 - a0 ) * inv; db = ( Math.sin( w1 ) * n1 - b0 ) * inv;

		}

		const top = d.length - 1;
		for ( let i = 0; i < n; i ++ ) {

			let j = pos | 0, f = pos - j; if ( j >= top ) { j = top - 1; f = 0; } let x = d[ j ] + ( d[ j + 1 ] - d[ j ] ) * f;
			if ( hop >= 0 ) { j = to | 0; f = to - j; if ( j >= top ) { j = top - 1; f = 0; } x = x * a0 + ( d[ j ] + ( d[ j + 1 ] - d[ j ] ) * f ) * b0; a0 += da; b0 += db; to += r; hop += r; }
			m[ i ] += x * g; g += dg; pos += r; r += dr;

		}

		if ( hop >= long ) { pos = to; hop = - 1; v.next[ l ] = - 1; }
		v.pos[ l ] = pos; v.to[ l ] = to; v.hop[ l ] = hop;

	}

	/** Another place of the loop, moved by up to 55 ms until its wave runs in step with the one at `pos`. */
	seek( v, l, L, pos, long ) {

		const { low, a, b } = L, free = b - a - long * 1.4, away = Math.min( this.fs, free * 0.3 ); let t = a; for ( let i = 0; i < 6; i ++ ) { t = a + this.dice() * Math.max( 0, free * 0.75 ); if ( Math.abs( t - pos ) > away ) break; }
		const p = pos / 8 | 0, q = t / 8 | 0, w = Math.min( FIT, ( long / 8 | 0 ) + 200, low.length - p - 1 ), lo = Math.max( a / 8 | 0, q - REACH ), hi = Math.min( low.length - w - 1, q + REACH, ( b - long * 1.4 ) / 8 | 0 ); let best = - 2, at = q, ea = 1e-20; if ( w < 100 || hi <= lo ) { v.like[ l ] = 0; return t; }
		for ( let i = 0; i < w; i += 2 ) ea += low[ p + i ] * low[ p + i ];
		for ( let k = lo; k <= hi; k ++ ) { let s = 0, e = 1e-20; for ( let i = 0; i < w; i += 2 ) { const y = low[ k + i ]; s += low[ p + i ] * y; e += y * y; } const c = s / Math.sqrt( e * ea ); if ( c > best ) { best = c; at = k; } }
		v.like[ l ] = Math.max( 0, Math.min( 1, best ) ); return at * 8 + ( pos - p * 8 );

	}

	counts() { let s = 0, c = 0; for ( const v of this.shots ) if ( v.on ) s ++; for ( const v of this.loops ) if ( v.on ) c ++; return { shots: s, loops: c }; }

	/** Runs every code path with real sounds until the JIT has compiled it, then forgets everything. Called while the context is still silent. */
	warm( blocks = 260 ) {

		const f = new Float32Array( HEAD + 24 * SHOT + 8 * ( CONT + 4 * LAYER ) ), out = Array.from( { length: 7 }, () => new Float32Array( 128 ) ), ids = []; this.bank.forEach( ( d, i ) => { if ( d && d.length > 4096 ) ids.push( i ); } ); if ( ! ids.length ) return;
		f.set( [ 24, 8, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1 ] ); let o = HEAD;
		for ( let i = 0; i < 24; i ++, o += SHOT ) f.set( [ i, ids[ i % ids.length ], 0, i % 2 ? 1 : 0.9, 0.1, 0.6, 0, 0.8, 1000 + 600 * i, 0.002, i % 3 ? 0.4 : 0, 0.1, i % 5 ? 0 : 1, 0, 0, 0 ], o );
		for ( let i = 0; i < 8; i ++ ) { f.set( [ i, 0.1, 0.6, 0, 0.8, 4000, 0.002, 0.4, 0.1, 0, 0, 4 ], o ); o += CONT; for ( let l = 0; l < 4; l ++, o += LAYER ) f.set( [ ids[ ( i + l ) % ids.length ], 0.7, 0.2, 20, l ? 0.2 : 0, 0.1, 0, - 1, 0 ], o ); }
		for ( let b = 0; b < blocks; b ++ ) { if ( b % 8 === 0 ) this.frame( 0, f ); this.render( b * 128, 128, ...out ); }
		for ( const v of this.shots ) { v.on = false; v.data = null; } for ( const v of this.loops ) v.on = false; this.live = 1; this.stamp = 0;

	}

}

// ---------------------------------------------------------------- master chain

/** Levels of audio.md: threshold 23 dB under the clean peak of a tank shot at 93 m, instant attack, 24 ms release; the bed ducks 6 dB for 0.4 s. */
export const CEILING = 0.7079;                                   // limiter threshold and highest possible output, -3 dBFS
/** dB of high tones that shooting can take away. */
export const DULLEST = 9;

export class Master {

	constructor( fs ) {

		this.fs = fs; this.interior = 0; this.camera = 1; this.volume = 1; this.interiorT = 0; this.cameraT = 1; this.volumeT = 1;
		this.env = 0; this.duck = 1; this.hold = 0; this.deaf = 0; this.ring = 0; this.phase = 0; this.wait = - 1; this.nextDeaf = 0; this.giveAt = - 1;
		this.st = new Float64Array( 16 ); this.reduction = 1; this.film = false;             // film: Sounds V2. After a great bang the rest of the battle steps back further and comes up again more slowly
		// dull ears of a man on foot, two kinds: [ dB missing now, dB they come back by in a second ], and what is on its way: [ way, dB, seconds, frame ]
		this.dim = [ [ 0, 0 ], [ 0, 0 ] ]; this.due = Array.from( { length: 12 }, () => [ 0, 0, 0, - 1 ] ); this.dimmed = 0;
		// the bang of his own launcher: ringing ears that are over after a given time. at: frame it begins, - 1 none on its way
		this.bang = { at: - 1, amount: 0, secs: 1, left: 0, now: 0, peak: 0 };

	}

	/** High tones ( from 1 kHz on ) that are missing from context frame `at` on and come back evenly within `secs`. way 0: shots, each adds its dB, to DULLEST at most. way 1: blows, the strongest counts. */
	dull( way, dB, secs, at ) { let q = this.due[ 0 ]; for ( const d of this.due ) if ( d[ 3 ] < 0 ) { q = d; break; } q[ 0 ] = way ? 1 : 0; q[ 1 ] = dB; q[ 2 ] = Math.max( 0.05, secs ); q[ 3 ] = Math.max( 0, at ); }

	/** dB missing at the end of this block. */
	dimNow( now, n ) {

		let sum = 0; for ( const d of this.dim ) if ( d[ 0 ] > 0 ) d[ 0 ] = Math.max( 0, d[ 0 ] - d[ 1 ] * n / this.fs );
		for ( const q of this.due ) if ( q[ 3 ] >= 0 && now + n > q[ 3 ] ) { const d = this.dim[ q[ 0 ] ]; q[ 3 ] = - 1; d[ 0 ] = q[ 0 ] ? Math.max( d[ 0 ], q[ 1 ] ) : Math.min( DULLEST, d[ 0 ] + q[ 1 ] ); d[ 1 ] = d[ 0 ] / q[ 2 ]; }
		for ( const d of this.dim ) sum += d[ 0 ]; return sum;

	}

	/** Threshold shift after a close blast: amount 0..1, from context frame `at` on. secs: one that is over after that time ( his own launcher ), without it the ears come back slowly by themselves. */
	stun( amount, at, secs = 0 ) { if ( secs > 0 ) { const b = this.bang; b.at = at; b.amount = amount; b.secs = secs; return; } if ( amount > this.nextDeaf || this.wait < 0 ) { this.nextDeaf = Math.max( amount, this.wait < 0 ? 0 : this.nextDeaf ); this.wait = at; } }

	/** Course of the ringing with an end, at the end of this block: all of it for the first quarter of the time, then even to nothing. It never adds to the ringing of a blast, the stronger of the two counts. */
	ringing( now, n ) { const b = this.bang; if ( b.at >= 0 && now + n > b.at ) { b.peak = Math.max( b.amount, b.now ); b.left = b.now = 1; b.at = - 1; } if ( b.left <= 0 ) return b.now = 0; b.left = Math.max( 0, b.left - n / ( b.secs * this.fs ) ); return b.now = b.peak * Math.min( 1, b.left / 0.75 ); }

	/** A loud recorded shot does not push the limiter as a made one does, so the soundscape says when the bed has to give way. */
	give( at ) { this.giveAt = at; }

	/** Mixes outside ( oL oR ), bed ( bL bR ) and inside ( iL iR ) into L, R. mark, if given: one channel that belongs to the screen and not to the world ( the marks of his hits ): ringing or dull ears do not touch it. */
	render( now, n, oL, oR, bL, bR, iL, iR, L, R, mark = null ) {

		const fs = this.fs, s = this.st, k = 1 - Math.exp( - n / ( 0.05 * fs ) ), inv = 1 / n;
		if ( this.wait >= 0 && now + n > this.wait ) { this.deaf = Math.max( this.deaf, this.nextDeaf ); this.ring = Math.max( this.ring, this.nextDeaf ); this.wait = - 1; this.nextDeaf = 0; }
		if ( this.giveAt >= 0 && now + n > this.giveAt ) { this.hold = 0.4 * fs; this.giveAt = - 1; }
		const h0 = this.interior, h1 = h0 + ( this.interiorT - h0 ) * k, c0 = this.camera, c1 = c0 + ( this.cameraT - c0 ) * k, v0 = this.volume, v1 = v0 + ( this.volumeT - v0 ) * k; this.interior = h1; this.camera = c1; this.volume = v1;
		this.deaf *= Math.exp( - n / ( 2.2 * fs ) ); this.ring *= Math.exp( - n / ( 1.7 * fs ) ); if ( this.deaf < 0.002 ) this.deaf = 0; if ( this.ring < 0.004 ) this.ring = 0;
		const bang = this.ringing( now, n ), deafest = Math.max( this.deaf, bang );
		const kHull = 1 - Math.exp( - 2 * Math.PI * 95 / fs ), kHp = 1 - Math.exp( - 2 * Math.PI * 90 / fs ), kDc = 1 - Math.exp( - 2 * Math.PI * 12 / fs ), kDeaf = 1 - Math.exp( - 2 * Math.PI * ( 900 + 9000 * ( 1 - deafest ) ** 2 ) / fs );
		const film = this.film, bed = film ? 0.36 : 0.5, stay = ( film ? 0.55 : 0.4 ) * fs, rel = Math.exp( - 1 / ( ( film ? 0.04 : 0.024 ) * fs ) ), down = 1 - Math.exp( - 1 / ( 0.006 * fs ) ), up = 1 - Math.exp( - 1 / ( 0.16 * fs ) ), deaf = Math.min( 1, deafest * 1.4 ), tone = Math.max( this.ring, bang ) * 0.035, dw = 2 * Math.PI * 5200 / fs;
		const d0 = this.dimmed, d1 = this.dimmed = this.dimNow( now, n ), dim = d0 > 0 || d1 > 0, m0 = dim ? 10 ** ( - d0 / 20 ) : 1, m1 = dim ? 10 ** ( - d1 / 20 ) : 1, kDim = 1 - Math.exp( - 2 * Math.PI * 1000 / fs ); if ( ! dim ) s[ 10 ] = s[ 11 ] = s[ 14 ] = s[ 15 ] = 0;
		let { env, duck, hold, phase } = this, low = 1;
		for ( let i = 0; i < n; i ++ ) {

			const h = h0 + ( h1 - h0 ) * i * inv, cam = c0 + ( c1 - c0 ) * i * inv; let l = oL[ i ] + bL[ i ] * duck, r = oR[ i ] + bR[ i ] * duck;
			if ( h > 0.0005 ) {

				// steel and closed hatches: -8 dB at 31 Hz falling to -42 dB at 8 kHz, and most of the direction is lost
				s[ 0 ] += ( l - s[ 0 ] ) * kHull; s[ 1 ] += ( r - s[ 1 ] ) * kHull; const a = s[ 0 ] * 0.42 + l * 0.0035, b = s[ 1 ] * 0.42 + r * 0.0035, mid = ( a + b ) * 0.5;
				l += ( a * 0.45 + mid * 0.55 - l ) * h; r += ( b * 0.45 + mid * 0.55 - r ) * h;

			}

			l += iL[ i ]; r += iR[ i ];
			s[ 12 ] += ( l - s[ 12 ] ) * kDc; s[ 13 ] += ( r - s[ 13 ] ) * kDc; l -= s[ 12 ]; r -= s[ 13 ];
			// two one-pole highpasses at 90 Hz: the low cut of a camera microphone
			s[ 2 ] += ( l - s[ 2 ] ) * kHp; s[ 3 ] += ( r - s[ 3 ] ) * kHp; let hl = l - s[ 2 ], hr = r - s[ 3 ]; s[ 4 ] += ( hl - s[ 4 ] ) * kHp; s[ 5 ] += ( hr - s[ 5 ] ) * kHp; hl -= s[ 4 ]; hr -= s[ 5 ]; l += ( hl - l ) * cam; r += ( hr - r ) * cam;
			if ( deaf > 0 ) { s[ 6 ] += ( l - s[ 6 ] ) * kDeaf; s[ 7 ] += ( r - s[ 7 ] ) * kDeaf; s[ 8 ] += ( s[ 6 ] - s[ 8 ] ) * kDeaf; s[ 9 ] += ( s[ 7 ] - s[ 9 ] ) * kDeaf; l += ( s[ 8 ] * 0.7 - l ) * deaf; r += ( s[ 9 ] * 0.7 - r ) * deaf; }
			if ( dim ) { const m = m0 + ( m1 - m0 ) * i * inv; s[ 10 ] += ( l - s[ 10 ] ) * kDim; s[ 11 ] += ( r - s[ 11 ] ) * kDim; s[ 14 ] += ( s[ 10 ] - s[ 14 ] ) * kDim; s[ 15 ] += ( s[ 11 ] - s[ 15 ] ) * kDim; l = s[ 14 ] + ( l - s[ 14 ] ) * m; r = s[ 15 ] + ( r - s[ 15 ] ) * m; }
			if ( mark ) { l += mark[ i ]; r += mark[ i ]; }
			const a = l < 0 ? - l : l, b = r < 0 ? - r : r, p = a > b ? a : b; env *= rel; if ( p > env ) env = p;
			const g = env > CEILING ? CEILING / env : 1; if ( g < low ) low = g;
			if ( g < 0.32 ) hold = stay; else if ( hold > 0 ) hold --;
			duck += ( ( hold > 0 ? bed : 1 ) - duck ) * ( hold > 0 ? down : up );
			l *= g; r *= g;
			if ( l > CEILING ) l = CEILING; else if ( l < - CEILING ) l = - CEILING; if ( r > CEILING ) r = CEILING; else if ( r < - CEILING ) r = - CEILING;       // rounding only
			if ( tone > 0 ) { phase += dw; const t = tone * CEILING * Math.sin( phase ); l = l * ( 1 - tone ) + t; r = r * ( 1 - tone ) + t; }
			const v = v0 + ( v1 - v0 ) * i * inv; L[ i ] = l * v; R[ i ] = r * v;

		}

		for ( let i = 0; i < 16; i ++ ) if ( Math.abs( s[ i ] ) < 1e-18 ) s[ i ] = 0;
		this.env = env < 1e-12 ? 0 : env; this.duck = duck; this.hold = hold; this.phase = phase % ( 2 * Math.PI ); this.reduction = low;

	}

}

// ---------------------------------------------------------------- registration

if ( typeof registerProcessor === 'function' ) {

	/* global AudioWorkletProcessor, currentFrame, sampleRate */
	registerProcessor( 'battle-mixer', class extends AudioWorkletProcessor {

		constructor() {

			super(); const mixer = this.mixer = new Mixer( sampleRate ), port = this.port; this.alive = true;
			port.onmessage = ( { data } ) => {

				if ( data.f ) { mixer.frame( data.t0, data.f ); port.postMessage( data.f, [ data.f.buffer ] ); }
				else if ( data.sound !== undefined ) mixer.setSound( data.sound, data.data, data.loop, data.recorded );
				else if ( data.warm ) { mixer.warm(); port.postMessage( { warm: true } ); }
				else if ( data.counts ) port.postMessage( { counts: mixer.counts() } );
				else if ( data.close ) this.alive = false;

			};

		}

		// outputs: 0 outside one-shots, 1 bed ( engines, fire, ambience ), 2 inside, all stereo; 3 mono reverb send; 4 mono: the marks of his hits, straight to the ear
		process( inputs, out ) { this.mixer.render( currentFrame, out[ 0 ][ 0 ].length, out[ 0 ][ 0 ], out[ 0 ][ 1 ], out[ 1 ][ 0 ], out[ 1 ][ 1 ], out[ 2 ][ 0 ], out[ 2 ][ 1 ], out[ 3 ][ 0 ], out[ 4 ]?.[ 0 ] ); return this.alive; }

	} );

	registerProcessor( 'battle-master', class extends AudioWorkletProcessor {

		constructor() {

			super(); const m = this.master = new Master( sampleRate ); this.alive = true;
			this.port.onmessage = ( { data } ) => { if ( data.interior !== undefined ) m.interiorT = data.interior; if ( data.camera !== undefined ) m.cameraT = data.camera; if ( data.volume !== undefined ) m.volumeT = data.volume; if ( data.snap ) { m.interior = m.interiorT; m.camera = m.cameraT; m.volume = m.volumeT; } if ( data.stun ) m.stun( data.stun, Math.round( data.at * sampleRate ), data.secs ); if ( data.film !== undefined ) m.film = data.film; if ( data.give ) m.give( Math.round( data.at * sampleRate ) ); if ( data.dull ) m.dull( data.way, data.dull, data.secs, Math.round( data.at * sampleRate ) ); if ( data.close ) this.alive = false; };
			const z = () => new Float32Array( 128 ).fill( 0.1 ), w = new Master( sampleRate ); w.stun( 1, 0 ); w.stun( 0.5, 0, 0.8 ); w.dull( 0, 3, 1.5, 0 ); w.dull( 1, 20, 0.6, 6400 ); w.interiorT = 1; for ( let i = 0; i < 400; i ++ ) w.render( i * 128, 128, z(), z(), z(), z(), z(), z(), z(), z(), z() );   // compile before the first real block

		}

		process( inputs, [ out ] ) {

			const o = inputs[ 0 ], b = inputs[ 1 ], i = inputs[ 2 ], m = inputs[ 3 ];
			this.master.render( currentFrame, out[ 0 ].length, o[ 0 ] || hush, o[ 1 ] || o[ 0 ] || hush, b[ 0 ] || hush, b[ 1 ] || b[ 0 ] || hush, i[ 0 ] || hush, i[ 1 ] || i[ 0 ] || hush, out[ 0 ], out[ 1 ] || out[ 0 ], m?.[ 0 ] || null ); return this.alive;

		}

	} );

}
