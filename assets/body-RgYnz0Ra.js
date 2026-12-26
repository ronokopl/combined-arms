var e=`// Everything the picture knows about one vehicle: interpolated pose, moving parts, dirt, fire, flying turret, thrown track. Reads the simulation, never writes to it.
import { Vector3, Quaternion, Matrix4, clamp, lerp, smoothstep, wrapPi } from '../../core/math.js';
import { SURF, HEAT } from '../../core/constants.js';
import { vehicleFrameMatrix } from '../../sim/penetration.js';
import { LOADOUTS } from '../../sim/loadouts.js';
import { HOLES, WORDS } from './layout.js';
import { LooseBelt } from './tracks.js';

/** Dust, mud ( linear albedo, docs/reference/README.md ) and how much of either a ground type leaves on a vehicle. */
const SOIL = [ [ 0.33, 0.255, 0.165 ], [ 0.125, 0.08, 0.05 ], 0.85, 0.6 ], GROUND = {
	[ SURF.SAND ]: [ [ 0.42, 0.33, 0.21 ], [ 0.24, 0.17, 0.1 ], 1, 0.3 ], [ SURF.ROAD ]: [ [ 0.3, 0.26, 0.2 ], [ 0.12, 0.09, 0.065 ], 0.7, 0.35 ], [ SURF.ROCK ]: [ [ 0.36, 0.29, 0.21 ], [ 0.16, 0.12, 0.08 ], 0.8, 0.3 ],
	[ SURF.MUD ]: [ [ 0.27, 0.2, 0.13 ], [ 0.08, 0.055, 0.035 ], 0.7, 1 ], [ SURF.FIELD ]: [ [ 0.34, 0.245, 0.15 ], [ 0.12, 0.075, 0.045 ], 0.95, 0.8 ] };
const HOLE_KIND = { pen: 0, dent: 1, graze: 2, scorch: 3 }, SOFT = { m2a3: 1, bmp3: 1 };
const _ball = { center: new Vector3(), radius: 1 }, _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _r = new Vector3();
const L = new Float64Array( 12 ), K = new Float64Array( 12 ), Q = new Float64Array( 12 );
/** Share 0..1 of a piece that moves only while t runs from \`from\` to \`to\`, starting and stopping softly. */
const part = ( t, b ) => { const a = b.from ?? 0, k = clamp( ( t - a ) / ( ( b.to ?? 1 ) - a ), 0, 1 ); return k * k * ( 3 - 2 * k ); };

/** Loose bodies of the whole battle that still move and are worked out properly; the least important of more than this many come down the cheap way, see _drop() ( docs/NEXT.md ). LYING: those at rest. */
const CLEAR = 0.3;          // m between the eyes of a man who climbs out and what stands on the roof before the hatch
const MOVING = [], LYING = [], MOST = 24;
/** s: a piece on the ground is taken away after LIE seconds as soon as nobody sees it, and sinks in before their eyes only after LAST. FAR: m from which nobody sees it. */
const LIE = 60, LAST = 300, FAR = 150, SAG = 0.13;          // SAG: metres the loose end of a bent piece sinks
/** Where the picture is taken from, set by view.js. Without one ( tests ) nobody looks. */
export const EYE = { pos: new Vector3(), frustum: null };
const take = ( list, f ) => { const k = list.indexOf( f ); if ( k >= 0 ) list.splice( k, 1 ); };
/** Inverse of a frame without scale. */
function inverse( a, out ) { for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) out[ c * 3 + r ] = a[ r * 3 + c ]; for ( let r = 0; r < 3; r ++ ) out[ 9 + r ] = - ( a[ r * 3 ] * a[ 9 ] + a[ r * 3 + 1 ] * a[ 10 ] + a[ r * 3 + 2 ] * a[ 11 ] ); return out; }

/** a * b for frames stored as [ x axis, y axis, z axis, origin ]. */
function mul( a, b, out, o = 0 ) { for ( let c = 0; c < 4; c ++ ) { const x = b[ c * 3 ], y = b[ c * 3 + 1 ], z = b[ c * 3 + 2 ], t = c === 3 ? 1 : 0; for ( let k = 0; k < 3; k ++ ) out[ o + c * 3 + k ] = a[ k ] * x + a[ 3 + k ] * y + a[ 6 + k ] * z + a[ 9 + k ] * t; } return out; }
function fromQuat( p, q, out ) { const { x, y, z, w } = q; out[ 0 ] = 1 - 2 * ( y * y + z * z ); out[ 1 ] = 2 * ( x * y + z * w ); out[ 2 ] = 2 * ( x * z - y * w ); out[ 3 ] = 2 * ( x * y - z * w ); out[ 4 ] = 1 - 2 * ( x * x + z * z ); out[ 5 ] = 2 * ( y * z + x * w ); out[ 6 ] = 2 * ( x * z + y * w ); out[ 7 ] = 2 * ( y * z - x * w ); out[ 8 ] = 1 - 2 * ( x * x + y * y ); out[ 9 ] = p.x; out[ 10 ] = p.y; out[ 11 ] = p.z; return out; }
/** Turn by \`a\` about a unit axis, origin at ( x, y, z ). */
function spin( ax, ay, az, a, x, y, z, out ) { const c = Math.cos( a ), s = Math.sin( a ), t = 1 - c; out[ 0 ] = t * ax * ax + c; out[ 1 ] = t * ax * ay + s * az; out[ 2 ] = t * ax * az - s * ay; out[ 3 ] = t * ax * ay - s * az; out[ 4 ] = t * ay * ay + c; out[ 5 ] = t * ay * az + s * ax; out[ 6 ] = t * ax * az + s * ay; out[ 7 ] = t * ay * az - s * ax; out[ 8 ] = t * az * az + c; out[ 9 ] = x; out[ 10 ] = y; out[ 11 ] = z; return out; }

const watched = f => { if ( ! EYE.frustum || f.at.distanceToSquared( EYE.pos ) > FAR * FAR ) return false; _ball.center.copy( f.at ); _ball.radius = f.reach + 3; return EYE.frustum.intersectsSphere( _ball ); };          // 3 m more: its shadow
/** Is a piece at rest a sheet that others can lie on? Its two broad sides and the height of its top, or null. */
function laid( f ) { const k = f.size.indexOf( Math.min( ...f.size ) ); if ( f.size[ k ] > 0.35 ) return null; const n = _a.set( + ( k === 0 ), + ( k === 1 ), + ( k === 2 ) ).applyQuaternion( f.quat ); return Math.abs( n.y ) < 0.85 ? null : { k, turn: f.quat.clone().invert(), top: f.at.y + f.size[ k ] / 2, n: n.clone() }; }
/** Height of a lying sheet at this place, far below everything beside it. */
function onto( q, x, z ) { const l = q.flat, dx = x - q.at.x, dz = z - q.at.z, dy = - ( l.n.x * dx + l.n.z * dz ) / l.n.y; _r.set( dx, dy, dz ).applyQuaternion( l.turn ); for ( let i = 0; i < 3; i ++ ) if ( i !== l.k && Math.abs( _r.getComponent( i ) ) > q.size[ i ] / 2 ) return - 1e9; return l.top + dy; }

const SHAPES = new WeakMap();
/** The hull as a relief: heights of its upper side on a grid between its outermost plates, in its own frame. What the plates leave open ( the hole under the turret ) is closed from beside it. */
function hullShape( def ) {

	let s = SHAPES.get( def ); if ( s ) return s; const N = 12, M = 28, plates = def.armor.filter( p => p.frame === 'hull' && ! p.id.startsWith( 'in_' ) ), end = ( k, f ) => f( ...plates.flatMap( p => p.verts.map( q => q[ k ] ) ) );
	s = { N, M, x0: end( 0, Math.min ), x1: end( 0, Math.max ), z0: end( 2, Math.min ), z1: end( 2, Math.max ), low: end( 1, Math.min ), top: new Float32Array( ( N + 1 ) * ( M + 1 ) ).fill( - 9 ) };
	for ( let j = 0; j <= M; j ++ ) for ( let i = 0; i <= N; i ++ ) {

		const x = s.x0 + ( s.x1 - s.x0 ) * ( 0.02 + 0.96 * i / N ), z = s.z0 + ( s.z1 - s.z0 ) * ( 0.005 + 0.99 * j / M );
		for ( const { verts: v } of plates ) {

			let inside = false; for ( let a = 0, b = v.length - 1; a < v.length; b = a ++ ) if ( v[ a ][ 2 ] > z !== v[ b ][ 2 ] > z && x < v[ a ][ 0 ] + ( z - v[ a ][ 2 ] ) * ( v[ b ][ 0 ] - v[ a ][ 0 ] ) / ( v[ b ][ 2 ] - v[ a ][ 2 ] ) ) inside = ! inside;
			// seen from above only: under the hole of the turret lies the floor
			if ( ! inside ) continue; _a.set( ...v[ 1 ] ).sub( _c.set( ...v[ 0 ] ) ); _b.set( ...v[ 2 ] ).sub( _c ); _a.cross( _b ); if ( _a.y > 1e-6 ) s.top[ j * ( N + 1 ) + i ] = Math.max( s.top[ j * ( N + 1 ) + i ], v[ 0 ][ 1 ] - ( _a.x * ( x - v[ 0 ][ 0 ] ) + _a.z * ( z - v[ 0 ][ 2 ] ) ) / _a.y );

		}

	}
	for ( let again = true; again; ) { again = false; const was = s.top.slice(); was.forEach( ( h, k ) => { if ( h > - 9 ) return; const i = k % ( N + 1 ), l = [ i > 0 ? was[ k - 1 ] : - 9, i < N ? was[ k + 1 ] : - 9, was[ k - N - 1 ] ?? - 9, was[ k + N + 1 ] ?? - 9 ].filter( q => q > - 9 ); if ( l.length ) s.top[ k ] = Math.max( ...l ); else again = true; } ); }
	SHAPES.set( def, s ); return s;

}
/** How deep a place in the frame of the hull is in it, and in out the way out: up through its upper side or sideways, whichever is shorter. Outside: how far above it, as a negative number; - 9 beside it. */
function intoHull( s, x, y, z, out ) {

	const side = Math.min( x - s.x0, s.x1 - x ), end = Math.min( z - s.z0, s.z1 - z ); if ( side <= 0 || end <= 0 || y < s.low ) return - 9;
	const u = clamp( ( x - s.x0 ) / ( s.x1 - s.x0 ), 0, 0.9999 ) * s.N, v = clamp( ( z - s.z0 ) / ( s.z1 - s.z0 ), 0, 0.9999 ) * s.M, i = u | 0, j = v | 0, k = j * ( s.N + 1 ) + i, a = u - i, b = v - j, h0 = s.top[ k ], h1 = s.top[ k + 1 ], h2 = s.top[ k + s.N + 1 ], h3 = s.top[ k + s.N + 2 ];
	out.set( - ( ( h1 - h0 ) * ( 1 - b ) + ( h3 - h2 ) * b ) * s.N / ( s.x1 - s.x0 ), 1, - ( ( h2 - h0 ) * ( 1 - a ) + ( h3 - h1 ) * a ) * s.M / ( s.z1 - s.z0 ) ).normalize();
	const deep = ( ( h0 * ( 1 - a ) + h1 * a ) * ( 1 - b ) + ( h2 * ( 1 - a ) + h3 * a ) * b - y ) * out.y; if ( deep <= 0 || deep <= Math.min( side, end ) ) return deep;
	if ( side < end ) { out.set( x - s.x0 < s.x1 - x ? - 1 : 1, 0, 0 ); return side; } out.set( 0, 0, z - s.z0 < s.z1 - z ? - 1 : 1 ); return end;

}

export class Body {

	constructor( v, model, slot, world ) {

		this.id = v.id; this.v = v; this.model = model; this.slot = slot; this.world = world; this.lod = 3; this.base = this.linkBase = - 1; this.stamp = 0;
		let h = Math.imul( Number( String( v.id ).replace( /\\D/g, '' ) || 1 ) + 1, 2654435761 ) >>> 0; this.rand = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul( h ^ h >>> 15, 1 | h ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; }; this.seed = this.rand();
		this.pos = new Vector3(); this.quat = new Quaternion(); this.simPose = { def: v.def, pos: new Vector3(), quat: new Quaternion(), turrets: v.turrets.map( () => ( { yaw: 0, pitch: 0 } ) ) };
		// frames in the order of the definition, parents first
		this.frames = [ ...model.frames.keys() ]; this.index = new Map( this.frames.map( ( n, i ) => [ n, i ] ) ); this.F = this.frames.map( () => new Float64Array( 12 ) ); this.rest = this.frames.map( n => model.frames.get( n ) );
		this.bones = model.bones.map( b => ( { ...b, f: this.index.get( b.frame ), o: model.frames.get( b.frame ), at: b.at || [ 0, 0, 0 ] } ) );
		this._pieces( v, model );
		this.guns = this.bones.filter( b => b.kind === 'recoil' ).map( b => ( { b, t: 9 } ) ); for ( const g of this.guns ) g.b.gun = g;
		this.whips = this.bones.filter( b => b.kind === 'sway' ); for ( const b of this.whips ) b.s = { x: 0, z: 0, vx: 0, vz: 0, phase: this.rand() * 6 };
		// values that change with the simulation tick: now and one tick ago
		const p = v.phys || {}, n = ( p.wheels || [] ).length; this.nWheels = n; this.now = new Float64Array( 6 + n + v.turrets.length * 2 ); this.was = new Float64Array( this.now.length ); this.mid = new Float64Array( this.now.length ); this.wheels = Array.from( { length: n }, () => ( { y: 0 } ) ); this.tick = - 1; this._read( this.now ); this.was.set( this.now );
		this.vel = new Vector3(); this.acc = new Vector3(); this.last = new Vector3().copy( v.pos ); this.travel = [ 0, 0 ];
		this.hidden = new Uint32Array( WORDS ); this.only = false; this.maskDirty = true; this.used = 0; this._options(); this._outfit(); this._regroup();
		this.holeStamp = 0; this.holeCount = 0; this.holesDirty = true; this.lastHole = null;
		this.air = !! v.def.air; this.tracked = !! model.tracks; this.dust = [ 0.33, 0.25, 0.16 ]; this.mud = [ 0.12, 0.08, 0.05 ]; this.dustLevel = 0; this.mudLevel = 0; this.soilT = 0; this._soil( 1 );
		this.burn = { on: false, at: null, r: 0, level: 0, glow: 0, all: false, age: 0 }; this.drop = 0; this.gone = 0; this.open = 0; this.lean = [ ( this.rand() - 0.5 ) * 0.07, ( this.rand() - 0.5 ) * 0.09 ];
		this.fly = null; this.loose = [ null, null ]; this.broken = false; this.nozzle = 0.75; this.burner = 0; this.spinning = false; this.jet = !! v.def.air?.thrust; this.turning = 0; this.smashed = false;
		if ( v.destroyed && ( world.time ?? 0 ) - ( v.destroyed.time ?? 0 ) > 5 ) this._old(); if ( this.air && v.destroyed?.impact ) this.smash();

	}

	/** Choice of optional parts and numbers. */
	_options() { const luck = new Map(); for ( const o of this.model.options ) { let pick = 0, w = o.key ? luck.get( o.key ) ?? luck.set( o.key, this.rand() ).get( o.key ) : this.rand(); if ( o.weights ) { let sum = 0; for ( const x of o.weights ) sum += x; w *= sum; while ( pick < o.n - 1 && w > o.weights[ pick ] ) w -= o.weights[ pick ++ ]; } else pick = Math.min( o.n - 1, w * o.n | 0 ); for ( let i = 0; i < o.n; i ++ ) if ( i !== pick ) this._hide( o.first + i ); } }
	_hide( id, off = true ) { const w = id >> 5, b = 1 << ( id & 31 ), old = this.hidden[ w ]; this.hidden[ w ] = off ? old | b : old & ~ b; if ( this.hidden[ w ] !== old ) this.maskDirty = true; }

	_read( out ) { const p = this.v.phys || {}, t = this.v.turrets; out[ 0 ] = p.trackL || 0; out[ 1 ] = p.trackR || 0; out[ 2 ] = p.rotorAngle || 0; out[ 3 ] = p.tailAngle || 0; out[ 4 ] = typeof p.gear === 'number' ? p.gear : 1; out[ 5 ] = this.v.squad?.door || 0; for ( let i = 0; i < this.nWheels; i ++ ) out[ 6 + i ] = p.wheels[ i ].y; for ( let i = 0, o = 6 + this.nWheels; i < t.length; i ++ ) { out[ o ++ ] = t[ i ].yaw; out[ o ++ ] = t[ i ].pitch; } }
	/** Take over a new simulation step. */
	_sync() { const tick = this.world.tick ?? 0; if ( tick !== this.tick ) { const k = this.tick < 0 ? 0 : 1 / Math.max( 1, tick - this.tick ); this.was.set( this.now ); this._read( this.now ); const n = this.now.length, ang = 6 + this.nWheels; for ( let i = 0; i < n; i ++ ) { let d = this.now[ i ] - this.was[ i ]; if ( i >= ang || i === 2 || i === 3 ) d = wrapPi( d ); this.was[ i ] = this.now[ i ] - d * k; } this.tick = tick; } else this._read( this.now ); }

	_at( a ) {

		const { v, simPose: s } = this; this._sync(); s.pos.lerpVectors( v.prevPos, v.pos, a ); s.quat.slerpQuaternions( v.prevQuat, v.quat, a ); for ( let i = 0; i < this.mid.length; i ++ ) this.mid[ i ] = lerp( this.was[ i ], this.now[ i ], a );
		for ( let i = 0, o = 6 + this.nWheels; i < s.turrets.length; i ++ ) { s.turrets[ i ].yaw = this.mid[ o ++ ]; s.turrets[ i ].pitch = this.mid[ o ++ ]; } return s;

	}
	/** Where the simulation has this frame: gunner's eye, muzzle, smoke. Recoil, sag and a flying turret do not move it. */
	frameMatrix( frame, out, a ) { return vehicleFrameMatrix( this._at( a ), frame, out ); }

	/** Interpolate to \`a\` and work out the drawn frames. */
	pose( a ) {

		const s = this._at( a ), { F, v } = this, defs = v.def.turrets || []; this.between = a; this.pos.copy( s.pos ); this.quat.copy( s.quat );
		if ( this.drop > 0 ) { this.pos.addScaledVector( _a.set( 0, 1, 0 ).applyQuaternion( this.quat ), - 0.08 * this.drop ); this.quat.multiply( _q.set( this.lean[ 0 ] * 0.5 * this.drop, 0, this.lean[ 1 ] * 0.5 * this.drop, 1 ).normalize() ); }
		// a burnt-out hull settles on its springs, the wheels stay where they stood
		if ( this.drop > 0 ) for ( let i = 0; i < this.nWheels; i ++ ) { const w = v.def.wheels[ i ]; this.mid[ 6 + i ] += this.drop * ( 0.08 - this.lean[ 1 ] * w.x + this.lean[ 0 ] * w.z ); }
		fromQuat( this.pos, this.quat, F[ 0 ] );
		for ( let i = 0; i < defs.length; i ++ ) {

			const t = defs[ i ], k = this.index.get( t.id ), p = this.index.get( t.parent || 'hull' ), q = s.turrets[ i ];
			if ( i === 0 && this.fly ) { const f = this.fly; fromQuat( _a.lerpVectors( f.prevPos, f.pos, f.frac ), _q.slerpQuaternions( f.prevQuat, f.quat, f.frac ), F[ k ] ); } else mul( F[ p ], spin( 0, 1, 0, q.yaw, t.pos[ 0 ], t.pos[ 1 ], t.pos[ 2 ], L ), F[ k ] );
			mul( F[ k ], spin( 1, 0, 0, q.pitch - ( i === 0 ? this.drop * 0.05 : 0 ), t.trunnion[ 0 ], t.trunnion[ 1 ], t.trunnion[ 2 ], L ), F[ k + 1 ] );

		}
		if ( this.apart ) for ( const c of this.combos ) if ( c.way ) this._carry( c, F[ c.slot ] );

	}

	/** Parts that move on their own. */
	animate( dt ) {

		const { v, model, mid } = this;
		if ( dt > 0 ) {

			_a.subVectors( this.pos, this.last ).divideScalar( dt ); if ( _a.lengthSq() > 160000 ) _a.set( 0, 0, 0 ); this.acc.lerp( _b.subVectors( _a, this.vel ).divideScalar( dt ).clampLength( 0, 60 ), 0.35 ); this.vel.copy( _a ); this.last.copy( this.pos );
			for ( const g of this.guns ) g.t += dt;
			if ( this.air ) this._engines( dt );
			this._sway( dt ); this._fire( dt ); if ( this.fly ) this._flight( this.fly, dt ); if ( this.apart ) this._loosePieces( dt ); if ( this.model.stores?.length ) this._rounds();
			this.soilT -= dt; if ( this.soilT < 0 ) { this.soilT = 0.7 + this.rand() * 0.3; this._soil( Math.min( 0.05, this.vel.length() * 0.004 ) ); }

		}

		if ( v.eraUsed && v.eraUsed.size !== this.used ) { this.used = v.eraUsed.size; for ( const id of v.eraUsed ) { const k = model.era.get( id ); if ( k ) this._hide( k ); } }
		const hs = v.holes, top = hs && hs.length ? hs[ hs.length - 1 ] : null; if ( hs && ( hs.length !== this.holeCount || top !== this.lastHole ) ) { this.holeCount = hs.length; this.lastHole = top; this.holesDirty = true; }
		if ( this.tracked ) { for ( let i = 0; i < this.nWheels; i ++ ) this.wheels[ i ].y = mid[ 6 + i ]; for ( let i = 0; i < 2; i ++ ) { const m = v.modules && v.modules[ i ? 'track_r' : 'track_l' ], off = m && m.state === 'destroyed'; if ( off && ! this.loose[ i ] ) this._throw( i ); else if ( ! off && this.loose[ i ] ) this.loose[ i ] = null; if ( this.loose[ i ] ) this.loose[ i ].step( dt, this._groundAt( i ) ); } this.broken = !! ( this.loose[ 0 ] || this.loose[ 1 ] ); }

	}

	/** Jet nozzle and rotor speed. The nozzle stands wide open at idle, nearly shut at full dry thrust and opens again with the afterburner. */
	_engines( dt ) {

		const p = this.v.phys || {}, air = this.v.def.air, ab = this.v.destroyed ? 0 : p.afterburner || 0, want = Math.max( ab > 0.02 ? 0.5 + 0.5 * ab : 0, this.v.destroyed ? 0.75 : 0.75 * ( 1 - smoothstep( 0.7, 0.85, p.rpm ?? 0.7 ) ) );
		this.nozzle += ( want - this.nozzle ) * ( 1 - Math.exp( - 3 * dt ) ); this.burner += ( ab - this.burner ) * ( 1 - Math.exp( - 7 * dt ) ); this.turning = air.rpm && ! p.rotorLost ? clamp( ( p.rotorRpm || 0 ) / air.rpm, 0, 1.3 ) : 0;
		// a tail rotor without its shaft runs down by itself
		if ( p.tailLost && ! this.tailTurn && this.combos.length ) this.tailTurn = { a: this.mid[ 3 ], w: 30 * this.turning }; if ( this.tailTurn ) { this.tailTurn.a += this.tailTurn.w * dt; this.tailTurn.w *= Math.exp( - 0.7 * dt ); }

	}

	_soil( k ) {

		const t = this.world.terrain, s = t && t.surface ? GROUND[ t.surface( this.v.pos.x, this.v.pos.z ) ] || SOIL : SOIL, scale = this.air ? 0.12 : 0.55 + 0.4 * this.seed;
		for ( let i = 0; i < 3; i ++ ) { this.dust[ i ] = lerp( this.dust[ i ], s[ 0 ][ i ], k ); this.mud[ i ] = lerp( this.mud[ i ], s[ 1 ][ i ], k ); } this.dustLevel = lerp( this.dustLevel, s[ 2 ] * scale, k ); this.mudLevel = lerp( this.mudLevel, this.air ? 0 : s[ 3 ] * ( 0.45 + 0.5 * this.seed ), k );

	}

	/** Whip antennas: a damped spring that feels the acceleration of the hull, its rolling and the wind. */
	_sway( dt ) {

		if ( ! this.whips.length ) return; const wind = this.world.wind || _r.set( 0, 0, 0 );
		_a.copy( this.acc ).negate().multiplyScalar( 0.9 ); _b.set( wind.x || 0, 0, wind.z || 0 ).sub( this.vel ); _a.addScaledVector( _b, 0.05 * _b.length() ); const time = this.world.time || 0;
		for ( const b of this.whips ) { const s = b.s, w2 = ( b.stiff ?? 7 ) ** 2, steps = Math.min( 4, Math.ceil( dt / 0.017 ) ), h = Math.min( dt, 0.066 ) / steps, gust = 1 + 0.4 * Math.sin( time * 2.1 + s.phase ) + 0.25 * Math.sin( time * 5.3 + s.phase * 2 ); for ( let i = 0; i < steps; i ++ ) { s.vx += ( _a.x * gust * 1.6 - s.x * w2 - s.vx * 1.5 ) * h; s.vz += ( _a.z * gust * 1.6 - s.z * w2 - s.vz * 1.5 ) * h; s.x += s.vx * h; s.z += s.vz * h; } const l = Math.hypot( s.x, s.z ), top = ( b.length ?? 2.5 ) * 0.55; if ( l > top ) { s.x *= top / l; s.z *= top / l; } }

	}

	// ---- events

	/** The gun of this weapon jumps back; of a pair on two bones ( \`muzzle\` ) only the one that fired. */
	fired( e ) { const id = e.weapon && ( e.weapon.id ?? e.weapon.def?.id ?? e.weapon ); for ( const g of this.guns ) if ( g.b.weapon === id && ( g.b.muzzle ?? e.muzzle ) === e.muzzle ) g.t = 0; }

	/** World position of the start of a fire, kept in the rest pose. */
	lit( pos ) { if ( ! this.burn.at ) this.burn.at = this._toRest( pos ); }
	_toRest( pos ) { const f = this.F[ 0 ]; _a.copy( pos ).sub( _b.set( f[ 9 ], f[ 10 ], f[ 11 ] ) ); return [ _a.x * f[ 0 ] + _a.y * f[ 1 ] + _a.z * f[ 2 ], _a.x * f[ 3 ] + _a.y * f[ 4 ] + _a.z * f[ 5 ], _a.x * f[ 6 ] + _a.y * f[ 7 ] + _a.z * f[ 8 ] ]; }

	/** The turret leaves the hull with the speed and spin of the event. What stands on it on a thin neck ( tears: true in the list of pieces, a search radar ) does not survive the jolt: it goes a way of its own, and the turret does not come to rest on it. */
	blow( e ) {

		const t = this.v.def.turrets?.[ 0 ]; if ( ! t || this.fly ) return; const f = this.F[ this.index.get( t.id ) ]; this.pose( 1 );
		_m.makeBasis( _a.set( f[ 0 ], f[ 1 ], f[ 2 ] ), _b.set( f[ 3 ], f[ 4 ], f[ 5 ] ), _c.set( f[ 6 ], f[ 7 ], f[ 8 ] ) );
		const pos = new Vector3( f[ 9 ], f[ 10 ], f[ 11 ] ), quat = new Quaternion().setFromRotationMatrix( _m ), thin = new Set( this.parts.flatMap( p => p.tears && p.plates || [] ) ), plates = this.v.def.armor.filter( p => p.frame === t.id && ! p.id.startsWith( 'in_' ) && ! thin.has( p.id ) ), lo = [ 9, 9, 9 ], hi = [ - 9, - 9, - 9 ]; for ( const p of plates ) for ( const q of p.verts ) for ( let k = 0; k < 3; k ++ ) { lo[ k ] = Math.min( lo[ k ], q[ k ] ); hi[ k ] = Math.max( hi[ k ], q[ k ] ); }
		const pts = [], mid = ( lo[ 1 ] + hi[ 1 ] ) * 0.45; for ( const x of [ lo[ 0 ], hi[ 0 ] ] ) for ( const z of [ lo[ 2 ] * 0.6, hi[ 2 ] * 0.6 ] ) pts.push( new Vector3( x, mid, z ) );   // rounded sides: it never stays on edge
		for ( const x of [ lo[ 0 ] * 0.8, hi[ 0 ] * 0.8 ] ) for ( const y of [ lo[ 1 ], hi[ 1 ] * 0.8 ] ) for ( const z of [ lo[ 2 ] * 0.85, hi[ 2 ] * 0.9 ] ) pts.push( new Vector3( x, y, z ) );
		const gun = this.guns.find( g => g.b.frame === t.id + '_gun' ), tip = this.v.def.weapons?.find( w => gun && w.id === gun.b.weapon )?.muzzles?.[ 0 ]; if ( tip ) pts.push( new Vector3( t.trunnion[ 0 ] + tip[ 0 ], t.trunnion[ 1 ] + tip[ 1 ], t.trunnion[ 2 ] + tip[ 2 ] ) );
		const com = new Vector3( 0, ( lo[ 1 ] + hi[ 1 ] ) * 0.45, ( lo[ 2 ] + hi[ 2 ] ) * 0.5 - 0.3 );
		this.parts.forEach( ( p, i ) => { if ( p.tears && ! this.out.has( i ) && this.combos.some( c => c.piece === i ) ) this._leave( i, { vel: new Vector3( this.rand() - 0.5, 0, this.rand() - 0.5 ).multiplyScalar( 6 ).addScaledVector( e.vel || _a.set( 0, 14, 0 ), 0.8 ), spin: new Vector3( this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5 ).multiplyScalar( 9 ) } ); } ); this._regroup();
		// for its own hull: corners, edges and middles of the plates and the barrels, one of each handful that lies close together
		const skin = [], near = new Set(), add = ( x, y, z ) => { const k = [ x, y, z ].map( q => Math.round( q / 0.3 ) ).join(); if ( ! near.has( k ) ) { near.add( k ); skin.push( new Vector3( x, y, z ) ); } };
		for ( const p of plates ) { const n = p.verts.length, c = [ 0, 1, 2 ].map( k => p.verts.reduce( ( s, q ) => s + q[ k ] / n, 0 ) ); add( ...c ); p.verts.forEach( ( q, i ) => { const o = p.verts[ ( i + 1 ) % n ]; add( ...q ); for ( const t of [ 0.33, 0.67 ] ) add( ...q.map( ( s, k ) => s + ( o[ k ] - s ) * t ) ); add( ...q.map( ( s, k ) => ( s + c[ k ] ) / 2 ) ); } ); }
		for ( const m of this.v.def.weapons?.find( w => gun && w.id === gun.b.weapon )?.muzzles?.slice( 0, 2 ) || [] ) for ( const far of [ 0.25, 0.5, 0.75, 1 ] ) add( ...m.map( ( q, k ) => t.trunnion[ k ] + q * ( k === 2 ? far : 1 ) ) );
		this.fly = { pos, quat, prevPos: pos.clone(), prevQuat: quat.clone(), vel: new Vector3().copy( e.vel || _a.set( 0, 14, 0 ) ), w: new Vector3().copy( e.spin || _a.set( 1, 0, 0 ) ), pts, skin, hull: hullShape( this.v.def ), free: false, on: null, age: 0, com, r2: ( ( hi[ 0 ] - lo[ 0 ] ) ** 2 + ( hi[ 2 ] - lo[ 2 ] ) ** 2 ) / 14, acc: 0, frac: 1, rest: false, still: 0 };
		const b = this.burn; b.all = true; b.at ??= [ 0, 1.5, 0 ];

	}

	/**
	 * Rigid body with a handful of contact points; the ground is soft, so it thuds and stays. sink: how deep it lies in it, drag: per metre of way through the air, reach: farthest point from its middle.
	 * hull: a thrown turret falls onto its own hull and leans against it or slides off, with the points of its skin, as soon as it has left it ( free ). on: where the hull was when it came to rest there; when that moves, it falls again.
	 */
	_flight( f, dt ) {

		const H = f.hull, m = this.F[ 0 ]; if ( f.rest ) { if ( ! f.on || Math.hypot( m[ 9 ] - f.on[ 0 ], m[ 10 ] - f.on[ 1 ], m[ 11 ] - f.on[ 2 ] ) < 0.05 ) return; f.rest = false; f.still = f.age = 0; } if ( H ) f.age += dt;
		const { sink = 0.05, drag = 0, reach = 0 } = f; f.acc += Math.min( dt, 0.1 ); const h = 1 / 120, T = this.world.terrain; let level = Infinity;          // level: how high it is, or a piece that falls into the river beside a bridge lands on the deck
		const ground = ( x, z ) => T && T.height ? T.height( x, z, level ) : 0, up = ( x, z, out ) => out.set( ground( x - 0.5, z ) - ground( x + 0.5, z ), 1, ground( x, z - 0.5 ) - ground( x, z + 0.5 ) ).normalize();
		// flat pieces that lie here already carry it, and its own hull turns it away
		let under = null; if ( f.piece >= 0 ) { this._shoulder( f, dt ); for ( const q of LYING ) if ( q.flat && Math.abs( q.at.x - f.at.x ) < q.reach + reach && Math.abs( q.at.z - f.at.z ) < q.reach + reach ) ( under ??= [] ).push( q ); }
		const height = under ? ( x, z ) => { let y = ground( x, z ); for ( const q of under ) y = Math.max( y, onto( q, x, z ) ); return y; } : ground;
		while ( f.acc >= h ) {

			f.acc -= h; f.prevPos.copy( f.pos ); f.prevQuat.copy( f.quat ); _r.copy( f.com ).applyQuaternion( f.quat ); const cx = f.pos.x + _r.x, cy = f.pos.y + _r.y, cz = f.pos.z + _r.z; level = cy; f.vel.y -= 9.81 * h; if ( drag ) { f.vel.multiplyScalar( 1 - Math.min( 0.2, drag * f.vel.length() * h ) ); f.w.multiplyScalar( 1 - 0.12 * h ); } let hits = 0, near = 0, mx = 0, mz = 0;   // three points on the ground carry it, on two it is still tipping over
			if ( ! reach || cy - reach < height( cx, cz ) + 1.5 ) for ( const p of f.pts ) {

				_a.copy( p ).sub( f.com ).applyQuaternion( f.quat ); const x = cx + _a.x, y = cy + _a.y, z = cz + _a.z, g = height( x, z ) - sink, deep = g - y; if ( deep > - 0.04 ) { near ++; mx += _a.x; mz += _a.z; } if ( deep <= 0 ) continue; hits ++;
				up( x, z, _b ); _c.crossVectors( f.w, _a ).add( f.vel ); const vn = _c.dot( _b ), rn = _r.crossVectors( _a, _b ), k = 1 + rn.lengthSq() / f.r2, j = Math.max( 0, - vn * 1.12 + deep * 9 ) / k * 0.5; f.vel.addScaledVector( _b, j ); f.w.addScaledVector( rn, j / f.r2 );
				_c.addScaledVector( _b, - vn ); const vt = _c.length(); if ( vt > 1e-3 ) { _c.divideScalar( vt ); const rt = _r.crossVectors( _a, _c ), kt = 1 + rt.lengthSq() / f.r2, jt = Math.min( vt / kt, 0.75 * j + 0.05 ); f.vel.addScaledVector( _c, - jt ); f.w.addScaledVector( rt, - jt / f.r2 ); }

			}
			if ( H && Math.abs( cx - m[ 9 ] ) + Math.abs( cz - m[ 11 ] ) < 14 ) {

				let deepest = 0, touch = 0; for ( const p of f.skin ) {

					_a.copy( p ).sub( f.com ).applyQuaternion( f.quat ); const x = cx + _a.x - m[ 9 ], y = cy + _a.y - m[ 10 ], z = cz + _a.z - m[ 11 ], deep = intoHull( H, x * m[ 0 ] + y * m[ 1 ] + z * m[ 2 ], x * m[ 3 ] + y * m[ 4 ] + z * m[ 5 ], x * m[ 6 ] + y * m[ 7 ] + z * m[ 8 ], _r ); deepest = Math.max( deepest, deep );
					if ( ! f.free || deep < - 0.04 ) continue; near ++; touch ++; if ( deep <= 0 ) continue; hits ++;
					_b.set( _r.x * m[ 0 ] + _r.y * m[ 3 ] + _r.z * m[ 6 ], _r.x * m[ 1 ] + _r.y * m[ 4 ] + _r.z * m[ 7 ], _r.x * m[ 2 ] + _r.y * m[ 5 ] + _r.z * m[ 8 ] ); _c.crossVectors( f.w, _a ).add( f.vel ); const vn = _c.dot( _b ), rn = _r.crossVectors( _a, _b ), k = 1 + rn.lengthSq() / f.r2, j = Math.max( 0, - vn * 1.12 + Math.min( deep, 0.25 ) * 9 ) / k * 0.5; f.vel.addScaledVector( _b, j ); f.w.addScaledVector( rn, j / f.r2 );
					_c.addScaledVector( _b, - vn ); const vt = _c.length(); if ( vt > 1e-3 ) { _c.divideScalar( vt ); const rt = _r.crossVectors( _a, _c ), kt = 1 + rt.lengthSq() / f.r2, jt = Math.min( vt / kt, 0.4 * j ); f.vel.addScaledVector( _c, - jt ); f.w.addScaledVector( rt, - jt / f.r2 ); }

				}
				if ( deepest <= 0 ) f.free = true; f.on = touch ? [ m[ 9 ], m[ 10 ], m[ 11 ] ] : null;

			} else if ( H ) f.on = null;
			if ( hits ) { const slow = near > 2 && ! f.edge && f.vel.length() + f.w.length() < 1.2 || H && f.age > 9 ? 4 : 1; f.w.multiplyScalar( Math.max( 0, 1 - 1.6 * slow * h * Math.min( hits, 4 ) ) ); f.vel.multiplyScalar( Math.max( 0, 1 - 0.5 * slow * h * Math.min( hits, 4 ) ) ); } const a = f.w.length() * h; if ( a > 1e-7 ) f.quat.premultiply( _q.setFromAxisAngle( _b.copy( f.w ).normalize(), a ) ).normalize();
			_r.copy( f.com ).applyQuaternion( f.quat ); f.pos.set( cx + f.vel.x * h - _r.x, cy + f.vel.y * h - _r.y, cz + f.vel.z * h - _r.z );
			// what stands upright on its fins or on an edge leans over until it falls, to the side where its weight already is
			const tall = reach > 0.4 && near > 0 && cy - height( cx, cz ) > 0.55 * reach && f.age < 20; if ( tall && f.vel.length() < 1 ) { const l = Math.hypot( mx, mz ) || 1; f.w.x -= mz / l * 2.2 * h; f.w.z += mx / l * 2.2 * h; }
			// and a sheet does not stay on its edge: it tips on the way it is going, harder and harder, until its thin side is up. What still stands after three seconds really stands, a wing on its pylons or a leg on its wheel
			f.edge = false; if ( f.sheet >= 0 && near > 0 && f.tip < 3 ) { _a.set( 0, 0, 0 ).setComponent( f.sheet, 1 ).applyQuaternion( f.quat ); f.edge = Math.abs( _a.y ) < 0.64; if ( f.edge && f.vel.length() < 1 ) { f.tip += h; const by = f.w.z * _a.x - f.w.x * _a.z, s = Math.sign( Math.abs( by ) > 0.2 ? by : _a.y || 1 ) * ( 2.2 + 5 * f.tip ); f.w.x -= _a.z * s * h; f.w.z += _a.x * s * h; } }
			f.still = near > 2 && ! tall && ! f.edge && f.vel.length() < 0.3 && f.w.length() < 0.25 ? f.still + h : Math.max( 0, f.still - h * 3 ); if ( f.still > 0.3 ) { f.rest = true; f.prevPos.copy( f.pos ); f.prevQuat.copy( f.quat ); break; }

		}
		f.frac = f.rest ? 1 : f.acc / h;

	}

	// ---- pieces that come off: def.pieces in the simulation, kit.piece() in the model

	/**
	 * A bone stays on its frame as long as everything it sits on is whole. What hangs or has left gets a frame of its own behind the real ones, one for every pair of piece and frame that has bones ( combos ), so
	 * blades, barrels and marks go along by themselves and a whole vehicle costs nothing. this.out: piece -> its body, null once it is not drawn any more. this.hinges: piece -> angles of what hangs or is bent.
	 */
	_pieces( v, model ) {

		const parts = this.parts = v.def.pieces || [], at = new Map( parts.map( ( p, i ) => [ p.id, i ] ) ); this.carrier = parts.map( p => p.on ? at.get( p.on ) : - 1 ); this.combos = []; this.out = new Map(); this.hinges = new Map(); this.flying = []; this.apart = false; this.tailTurn = null;
		// what writeBones() asks of every bone in every frame, all of one shape: the bones themselves carry whatever their kind needs, and looking into those costs three times as much
		this.quick = this.bones.map( b => ( { b, still: b.kind === 'frame' || b.kind === 'track' || b.kind === 'part', f: b.f, o: b.o, combo: null, bends: - 1 } ) );
		if ( ! parts.length || ! v.pieces ) return;
		for ( const b of this.bones ) { b.home = b.f; if ( ! ( b.piece >= 0 ) ) continue; let c = this.combos.find( q => q.piece === b.piece && q.home === b.f ); if ( ! c ) { this.combos.push( c = { piece: b.piece, home: b.f, slot: this.F.length, way: null, body: null, gone: false } ); this.F.push( new Float64Array( 12 ) ); } b.combo = c; }
		for ( const q of this.quick ) if ( q.b.combo ) { q.combo = q.b.combo; if ( q.b.soft && q.b.kind !== 'blade' ) q.bends = q.b.piece; }
		v.pieces.forEach( ( p, i ) => { if ( p.state === 2 ) this._hang( i ); else if ( p.state === 1 ) this._askew( i, true ); } );

	}
	/**
	 * The player climbs out of it ( o = world.you.out ): the lid over him stands open, and a machine gun or a light that reaches over the hatch is pushed aside so far that his eyes come up beside it. When he is
	 * down beside the vehicle and looks away from it, it goes back to its place. Only drawn so, the simulation knows nothing of it.
	 */
	_wayOut( o ) {

		if ( ! o || o.how === 'under' ) { this.aside = null; return; }
		if ( this.wayOf !== o ) {

			this.wayOf = o; this.aside = null; const here = ( frame, out ) => { const f = this.F[ this.index.get( frame ) ], x = o.x - f[ 9 ], y = o.y - f[ 10 ], z = o.z - f[ 11 ]; for ( let k = 0; k < 3; k ++ ) out[ k ] = x * f[ k * 3 ] + y * f[ k * 3 + 1 ] + z * f[ k * 3 + 2 ]; return out; };
			let lid = null, near = 0.8; const p = [ 0, 0, 0 ]; for ( const b of this.bones ) if ( b.kind === 'hatch' ) { here( b.frame, p ); const d = Math.hypot( p[ 0 ] - b.at[ 0 ], p[ 2 ] - b.at[ 2 ] ); if ( d < near ) { near = d; lid = b; } } if ( lid ) lid.hand = 1;
			if ( o.how === 'up' ) this.parts.forEach( ( q, i ) => {

				if ( lid && lid.piece === i || ( this.v.pieces?.[ i ]?.state ?? 0 ) >= 2 || ! this.index.has( q.frame ) ) return; const { c, s } = q.box; here( q.frame, p ); const x = p[ 0 ] - c[ 0 ], z = p[ 2 ] - c[ 2 ], r = CLEAR;          // what only reaches a hand's breadth into that round may stay
				if ( Math.abs( x ) > s[ 0 ] / 2 + r - 0.1 || Math.abs( z ) > s[ 2 ] / 2 + r - 0.1 || c[ 1 ] + s[ 1 ] / 2 < p[ 1 ] - 0.3 || c[ 1 ] - s[ 1 ] / 2 > p[ 1 ] + 1.2 || Math.max( s[ 0 ], s[ 2 ] ) > 2.4 ) return;
				const long = Math.abs( z ) >= Math.abs( x ), by = long ? - Math.sign( z || 1 ) * ( s[ 2 ] / 2 + r - Math.abs( z ) ) : - Math.sign( x ) * ( s[ 0 ] / 2 + r - Math.abs( x ) ); ( this.aside ??= [] ).push( { piece: i, f: this.index.get( q.frame ), long, by } );

			} );

		}
		this.asideBy = 1 - smoothstep( o.jump + 0.4, o.run, o.t );

	}
	/** Who moves which bones, and which stumps show. After every change of a state. */
	_regroup() {

		const { v, carrier, out, hinges } = this, state = i => out.has( i ) ? 3 : v.pieces?.[ i ]?.state ?? 0; this.apart = false; this.flying = [ ...out.values() ].filter( f => f );
		for ( const c of this.combos ) {

			let way = null, body; for ( let q = c.piece; q >= 0; q = carrier[ q ] ) { if ( out.has( q ) ) { body = out.get( q ); break; } if ( hinges.has( q ) ) ( way ??= [] ).push( q ); }
			c.body = body !== undefined ? body : null; c.gone = body === null || body === undefined && state( c.piece ) === 3 || !! body && ! body.rel.has( c ); c.way = c.gone || c.body ? [] : way; c.hangs = ! c.gone && ! c.body && !! way && way.some( q => state( q ) === 2 ); if ( c.way ) this.apart = true;

		}
		for ( const q of this.quick ) if ( q.combo ) q.f = q.b.f = q.combo.way ? q.combo.slot : q.b.home;
		for ( const s of this.model.stumps || [] ) this._hide( s.id, state( s.piece ) < s.from );
		// for the shade of what lay behind it, see ao.js
		let gone = 0; if ( v.pieces ) for ( let i = 0; i < v.pieces.length; i ++ ) if ( state( i ) === 3 ) gone |= 1 << i; if ( this.hidden[ 8 ] !== gone >>> 0 ) { this.hidden[ 8 ] = gone; this.maskDirty = true; }

	}
	/** Matrix of a frame as a piece carries it now. */
	_carry( c, out ) {

		if ( c.gone ) return out.fill( 0 ); const { F } = this;
		if ( c.body ) { const f = c.body; fromQuat( _a.lerpVectors( f.prevPos, f.pos, f.frac ), _q.slerpQuaternions( f.prevQuat, f.quat, f.frac ), L ); return mul( L, c.body.rel.get( c ), out ); }
		out.set( F[ c.home ] );
		for ( const q of c.way ) {

			const h = this.hinges.get( q ), f = F[ h.f ], [ ax, ay, az ] = h.axis, [ x, y, z ] = h.at;
			// about the hinge, and a sheet also swings out sideways from the hull
			mul( spin( 0, 0, 1, h.b, x, y, z, Q ), spin( ax, ay, az, h.a, 0, 0, 0, K ), L ); for ( let k = 0; k < 3; k ++ ) L[ 9 + k ] -= L[ k ] * x + L[ 3 + k ] * y + L[ 6 + k ] * z;
			mul( f, L, Q ); mul( Q, inverse( f, K ), L ); K.set( out ); mul( L, K, out );

		}
		return out;

	}
	/** Matrix of the frame a piece is written in, as it is carried now. */
	_whole( i ) { const f = this.index.get( this.parts[ i ].frame ), c = this.combos.find( q => q.piece === i && q.home === f ) || { piece: i, home: f, body: null, gone: false, way: this.combos.find( q => q.piece === i )?.way || [] }, out = new Float64Array( 12 ); return this._carry( { ...c, way: c.way || [], gone: false }, out ); }

	/** Event 'piece': something bends, starts to hang or leaves. */
	piece( e ) {

		const i = e.index; if ( ! this.combos.some( c => c.piece === i ) || this.out.has( i ) ) return;
		if ( e.state === 1 ) this._askew( i ); else if ( e.state === 2 ) this._hang( i, e ); else if ( e.state === 3 ) this._leave( i, e ); this._regroup(); if ( this.apart ) for ( const c of this.combos ) if ( c.way ) this._carry( c, this.F[ c.slot ] );

	}
	/** Angle of a radar that goes round. It stands still on a wreck, once it is bent or off, and when one of the modules in \`stops\` is gone. */
	_sweep( b ) { const { v } = this; if ( ! v.destroyed && ! v.pieces?.[ b.piece ]?.state && ! b.stops?.some( id => v.modules?.[ id ]?.state === 'destroyed' ) ) b.angle = ( this.world.time || 0 ) * ( b.rpm ?? 60 ) * Math.PI / 30; return b.angle ?? 0; }
	/** How far a door or lid stands open, 0 to 1. One that hangs or came off keeps what it had: neither the crew nor the fire moves it any more. */
	_ajar( b ) { return b.stuck ?? ( b.kind === 'hatch' ? Math.max( this.open || 0, b.hand || 0 ) : Math.max( part( this.mid?.[ 5 ] || 0, b ), ( b.wreck ?? 0 ) * ( this.open || 0 ) ) ); }
	/** From now on. If it hangs on the very axis it opens about, the pendulum goes on from the angle it had. */
	_keep( mine, h = null ) { for ( const b of this.bones ) if ( ( b.kind === 'door' || b.kind === 'hatch' ) && b.stuck === undefined && mine( b ) ) { const s = this._ajar( b ), k = h && b.axis ? b.axis[ 0 ] * h.axis[ 0 ] + b.axis[ 1 ] * h.axis[ 1 ] + b.axis[ 2 ] * h.axis[ 2 ] : 0; if ( Math.abs( k ) > 0.9 ) { h.a = ( b.open ?? 1.9 ) * s * Math.sign( k ); b.stuck = 0; } else b.stuck = s; } }
	/** How far, in metres, the softest edge of a piece is pushed over by the blows it took. The first real blow shows most: a skirt that is bent stands 10 to 15 cm off its line. */
	_dent( i ) { const s = this.parts[ i ].box.s, b = this.v.pieces[ i ].bend; return Math.sqrt( b * Math.min( 1, b * 5 ) ) * clamp( 0.32 * ( s[ 0 ] + s[ 1 ] + s[ 2 ] - Math.max( s[ 0 ], s[ 1 ], s[ 2 ] ) - Math.min( s[ 0 ], s[ 1 ], s[ 2 ] ) ), 0.03, 0.26 ); }
	/**
	 * What is only bent has given way at its fixings too and sits askew: the end that was hit sags by a hand's breadth, a box tips the way it would hang, what stands on a foot leans away from the blow, a lid no longer shuts, a machine gun points up
	 * and aside. Its outline steps out of the row and a dark gap opens: that can be seen at 150 m, the dent in the sheet alone cannot. Not on aircraft, their skin would gape at the joint. A hinge that does not swing, see _loosePieces().
	 */
	_askew( i, now = false ) {

		if ( this.v.def.air ) return; const p = this.parts[ i ], s = this.v.pieces[ i ], { c, s: d } = p.box, h = p.hinge, lid = this.bones.find( b => b.piece === i && b.kind === 'hatch' ), long = d.indexOf( Math.max( ...d ) ), g = Math.hypot( s.push.x, s.push.z ); let f = p.frame, at, axis, a, b = 0;
		if ( h ) {

			at = [ ...h.at ]; if ( s.flip ) at[ 2 ] = 2 * c[ 2 ] - at[ 2 ]; axis = h.axis; const x = c[ 0 ] - at[ 0 ], z = c[ 2 ] - at[ 2 ], room = k => k > 0 ? h.swing[ 1 ] : - h.swing[ 0 ]; let way = Math.sign( z * axis[ 0 ] - x * axis[ 2 ] ) || 1; if ( room( way ) < 0.05 ) way = - way;          // the way its weight pulls
			a = way * Math.min( SAG / 2 / Math.max( 0.05, Math.hypot( x, c[ 1 ] - at[ 1 ], z ) ), 0.17, 0.45 * room( way ) ); if ( Math.abs( axis[ 0 ] ) > 0.9 && d[ 0 ] < 0.3 ) b = Math.sign( c[ 0 ] ) * 0.05;          // a sheet also stands off a little, or it would lie in one plane with its neighbour

		} else if ( lid ) { f = lid.frame; at = lid.at; axis = lid.axis; a = 0.1 * Math.sign( lid.open ?? 1 ); }
		else if ( p.kind === 'mg' ) { at = c.map( ( q, k ) => clamp( 0, q - d[ k ] / 2, q + d[ k ] / 2 ) ); axis = [ 0.8, s.push.x > 0 ? - 0.6 : 0.6, 0 ]; a = 0.2; }          // about its mount, the point of its box next to the axis of the frame
		else if ( long !== 1 && d[ long ] > 3 * d[ 1 ] ) { const e = i & 1 ? 1 : - 1; at = c.slice(); at[ long ] -= e * 0.25 * d[ long ]; axis = long ? [ 1, 0, 0 ] : [ 0, 0, 1 ]; a = SAG / ( 0.75 * d[ long ] ) * ( long ? e : - e ); }          // a tube in its straps: one end is down
		else { const x = g > 0.2 ? s.push.x / g : Math.sign( c[ 0 ] ) || 1, z = g > 0.2 ? s.push.z / g : 0; at = [ c[ 0 ] - x * d[ 0 ] / 2, c[ 1 ] - d[ 1 ] / 2, c[ 2 ] - z * d[ 2 ] / 2 ]; axis = [ z, 0, - x ]; a = 0.16; }
		this.hinges.set( i, { f: this.index.get( f ), at, axis, a: now ? a : 0, b: now ? b : 0, w: 0, u: 0, stiff: { a, b, s } } );

	}
	_hang( i, e = null ) {

		const p = this.parts[ i ], h = p.hinge, s = this.v.pieces[ i ]; if ( ! h ) return; const at = [ ...h.at ], c = p.box.c; if ( s.flip ) at[ 2 ] = 2 * c[ 2 ] - at[ 2 ]; const old = this.hinges.get( i ), was = old && old.at[ 2 ] === at[ 2 ] ? old : null;          // it goes on from where it sagged
		const kick = e ? 1 + 3 * e.power : 0, flat = Math.abs( h.axis[ 0 ] ) > 0.9 && p.box.s[ 0 ] < 0.3, swing = s.flip && this.air ? [ - h.swing[ 1 ], - h.swing[ 0 ] ] : h.swing;          // a pylon by its rear bolt: what was tail down is nose down
		this.hinges.set( i, { f: this.index.get( p.frame ), at, axis: h.axis, swing, r: [ 0, 1, 2 ].map( k => c[ k ] - at[ k ] ), size: ( p.box.s[ 0 ] ** 2 + p.box.s[ 1 ] ** 2 + p.box.s[ 2 ] ** 2 ) / 14, a: was ? was.a : 0, w: kick * 0.4 * ( this.rand() - 0.5 ), side: flat ? Math.sign( c[ 0 ] ) : 0, b: was ? was.b : 0, u: flat ? kick * Math.sign( c[ 0 ] ) : 0 } ); this._keep( b => b.piece === i, this.hinges.get( i ) );

	}
	/** It becomes a body of its own, with everything that still sits on it. */
	_leave( i, e ) {

		this.pose( 1 ); const p = this.parts[ i ], { model, F, carrier } = this, P = this._whole( i ), inv = inverse( P, new Float64Array( 12 ) ), rel = new Map(), pts = [], rest = this.rest[ this.index.get( p.frame ) ], with_ = q => { for ( ; q >= 0; q = carrier[ q ] ) { if ( q === i ) return true; if ( this.out.has( q ) ) return false; } return false; };
		for ( const c of this.combos ) if ( with_( c.piece ) ) rel.set( c, mul( inv, F[ c.way ? c.slot : c.home ], new Float64Array( 12 ) ) );
		for ( let q = 0; q < this.parts.length; q ++ ) if ( with_( q ) ) for ( const a of model.parts?.[ q ] || [] ) { const g = this.v.pieces[ q ].push, k = this._dent( q ) * a[ 3 ]; pts.push( new Vector3( a[ 0 ] - rest[ 0 ] + g.x * k, a[ 1 ] - rest[ 1 ] + g.y * k, a[ 2 ] - rest[ 2 ] + g.z * k ) ); }          // a bent sheet lies on its bent edge
		if ( ! pts.length ) for ( const x of [ - 0.5, 0.5 ] ) for ( const y of [ - 0.5, 0.5 ] ) for ( const z of [ - 0.5, 0.5 ] ) pts.push( new Vector3( p.box.c[ 0 ] + x * p.box.s[ 0 ], p.box.c[ 1 ] + y * p.box.s[ 1 ], p.box.c[ 2 ] + z * p.box.s[ 2 ] ) );
		const lo = pts[ 0 ].clone(), hi = pts[ 0 ].clone(); for ( const q of pts ) { lo.min( q ); hi.max( q ); } const s = p.box.s, com = new Vector3( ...p.box.c ).clamp( lo, hi ), own = s.slice().sort( ( a, b ) => b - a ); let reach = 0; for ( const q of pts ) reach = Math.max( reach, q.distanceTo( com ) );
		_m.makeBasis( _a.set( P[ 0 ], P[ 1 ], P[ 2 ] ), _b.set( P[ 3 ], P[ 4 ], P[ 5 ] ), _c.set( P[ 6 ], P[ 7 ], P[ 8 ] ) ); const pos = new Vector3( P[ 9 ], P[ 10 ], P[ 11 ] ), quat = new Quaternion().setFromRotationMatrix( _m );
		const f = { pos, quat, prevPos: pos.clone(), prevQuat: quat.clone(), vel: new Vector3().copy( e.vel ), w: new Vector3().copy( e.spin ), pts, com, r2: Math.max( 0.004, ( s[ 0 ] ** 2 + s[ 1 ] ** 2 + s[ 2 ] ** 2 ) / 15 ), acc: 0, frac: 1, rest: false, still: 0, rel, reach, at: com.clone().applyQuaternion( quat ).add( pos ), age: 0, lie: 0, sunk: 0, piece: i, clean: this.burn.on && this.burn.r > 1 ? 0 : 8, cheap: false, lay: null, flat: null, born: this.world.time ?? 0, thin: [ hi.x - lo.x, hi.y - lo.y, hi.z - lo.z ], size: s, weight: reach * ( p.kind === 'tail' || p.kind === 'wing' || p.kind === 'nose' ? 10 : 1 ),
			sink: clamp( Math.min( hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, own[ 2 ] * 1.5 ) * 0.12 - 0.012, - 0.012, 0.05 ), drag: 0.3 * own[ 0 ] * own[ 1 ] / p.mass };
		const side = f.thin.slice().sort( ( a, b ) => a - b ), slim = side[ 0 ] / side[ 1 ]; f.sheet = slim < 0.4 || slim < 0.6 && own[ 2 ] < 0.4 * own[ 1 ] ? f.thin.indexOf( side[ 0 ] ) : - 1; f.tip = 0; f.edge = false;          // which of its sides is the thin one, also when a blow has bent it, -1: it is no sheet; tip: s it has stood on its edge
		this.hinges.delete( i ); this.out.set( i, f ); MOVING.push( f ); this._keep( b => rel.has( b.combo ) );
		// too many at a time: the smallest one, far off or out of the picture, comes down the cheap way
		if ( MOVING.length > MOST ) { let least = MOVING[ 0 ], w = 1e9; for ( const q of MOVING ) { const k = q.weight * ( watched( q ) ? 3 : 1 ) / ( 1 + 0.03 * q.at.distanceTo( EYE.pos ) ); if ( k < w ) { w = k; least = q; } } take( MOVING, least ); least.cheap = true; }
		if ( this.combos.some( c => rel.has( c ) && this.bones.some( b => b.combo === c && b.channel === 'tailAngle' ) ) && ! this.tailTurn ) this.tailTurn = { a: this.mid[ 3 ], w: 30 * this.turning * ( this.v.phys?.tailLost ? 0.8 : 1 ) };

	}
	/** The cheap way down: only its middle falls, turning as before, and once that is near the ground the piece lies down on its broad side within a third of a second. */
	_drop( f, dt ) {

		const T = this.world.terrain, h = Math.min( dt, 0.1 ), c = _c.copy( f.com ).applyQuaternion( f.quat ).add( f.pos ), ground = y => T && T.height ? T.height( c.x, c.z, y ) : 0;
		if ( ! f.lay ) {

			f.vel.y -= 9.81 * h; f.vel.multiplyScalar( 1 - Math.min( 0.2, f.drag * f.vel.length() * h ) ); const g = ground( c.y ); c.addScaledVector( f.vel, h ); const a = f.w.length() * h; if ( a > 1e-7 ) f.quat.premultiply( _q.setFromAxisAngle( _b.copy( f.w ).normalize(), a ) ).normalize();
			const k = f.thin.indexOf( Math.min( ...f.thin ) ), half = f.thin[ k ] / 2; if ( c.y < g + half + 0.25 ) {

				// its thinnest side up, the short way round, and as low as its own points allow
				const e = 0.5, n = T && T.height ? _b.set( ground( c.y ) - T.height( c.x + e, c.z, c.y ), e, ground( c.y ) - T.height( c.x, c.z + e, c.y ) ).normalize() : _b.set( 0, 1, 0 ), axis = _a.set( + ( k === 0 ), + ( k === 1 ), + ( k === 2 ) ), up = axis.clone().applyQuaternion( f.quat ), s = up.dot( n ) < 0 ? - 1 : 1; let low = 0; for ( const p of f.pts ) low = Math.min( low, s * _r.copy( p ).sub( f.com ).dot( axis ) );
				f.lay = { t: 0, from: f.quat.clone(), to: new Quaternion().setFromUnitVectors( up.multiplyScalar( s ), n ).multiply( f.quat ), above: Math.max( c.y - g, half ), low: - f.sink - low };

			}

		} else {

			const l = f.lay, t = l.t = Math.min( 1, l.t + h / 0.35 ), k = t * t * ( 3 - 2 * t ); f.vel.multiplyScalar( Math.exp( - 6 * h ) ); f.quat.slerpQuaternions( l.from, l.to, k ); c.x += f.vel.x * h; c.z += f.vel.z * h; c.y = ground( c.y + 0.5 ) + lerp( l.above, l.low, k ); f.rest = t === 1;

		}
		f.pos.copy( c ).sub( _r.copy( f.com ).applyQuaternion( f.quat ) ); f.prevPos.copy( f.pos ); f.prevQuat.copy( f.quat ); f.frac = 1;

	}
	/** The hull of its own vehicle is a box for a loose piece: what flies into it is pushed out at the nearest side, what comes down on the deck slides off. In flight nothing is pushed out ahead: a lost nose goes over, under or past the body, the air takes it back. */
	_shoulder( f, dt ) {

		const d = this.v.def.dims; if ( ! d || dt <= 0 ) return; const m = this.F[ 0 ], air = this.air, t = this.v.def.turrets?.[ 0 ], x0 = f.at.x - m[ 9 ], y0 = f.at.y - m[ 10 ], z0 = f.at.z - m[ 11 ], x = x0 * m[ 0 ] + y0 * m[ 1 ] + z0 * m[ 2 ], y = x0 * m[ 3 ] + y0 * m[ 4 ] + z0 * m[ 5 ], z = x0 * m[ 6 ] + y0 * m[ 7 ] + z0 * m[ 8 ];
		const w = air ? 0.75 : d.width / 2 - 0.12, l = ( d.hullLength || d.length ) / 2 * ( air ? 0.72 : 1 ), low = air ? - d.hullHeight / 2 : 0, top = air ? d.hullHeight / 2 : t && ! this.fly && Math.hypot( x - t.pos[ 0 ], z - t.pos[ 2 ] ) < 1.5 ? d.height : d.hullHeight;
		const outX = w - Math.abs( x ), outZ = l - Math.abs( z ), above = top - y, below = y - low; if ( outX <= 0 || outZ <= 0 || above <= 0 || below <= 0 ) return;
		const sx = Math.sign( x ) || 1, sz = Math.sign( z ) || 1, side = outX <= outZ || air && z < 0 && - ( this.vel.x * m[ 6 ] + this.vel.y * m[ 7 ] + this.vel.z * m[ 8 ] ) > 25 ? 0 : 6, sign = side ? sz : sx, deep = side ? outZ : outX, push = ( k, s, want ) => { const v = this.vel.x * m[ k ] + this.vel.y * m[ k + 1 ] + this.vel.z * m[ k + 2 ], have = ( f.vel.x * m[ k ] + f.vel.y * m[ k + 1 ] + f.vel.z * m[ k + 2 ] - v ) * s, a = Math.max( 0, want - have ) * s; f.vel.x += a * m[ k ]; f.vel.y += a * m[ k + 1 ]; f.vel.z += a * m[ k + 2 ]; }, shift = ( k, a ) => { for ( const p of [ f.pos, f.prevPos ] ) { p.x += a * m[ k ]; p.y += a * m[ k + 1 ]; p.z += a * m[ k + 2 ]; } };
		if ( above < 0.4 && above < deep ) { push( 3, 1, 0.6 ); shift( 3, Math.min( above, 4 * dt ) ); push( side, sign, 1.6 ); }
		else if ( air && below < deep ) push( 3, - 1, 1.5 );
		else { push( side, sign, 1.2 ); shift( side, sign * Math.min( deep, 5 * dt ) ); }

	}
	/** This vehicle is not drawn any more: its pieces no longer count. */
	release() { for ( const f of this.out.values() ) if ( f ) { take( MOVING, f ); take( LYING, f ); } }

	_loosePieces( dt ) {

		let change = false; const wind = this.world.wind;
		for ( const [ i, f ] of this.out ) {

			if ( ! f ) continue; f.age += dt;
			if ( f.born >= 0 ) { f.pos.addScaledVector( f.vel, Math.min( 0.1, ( this.world.time ?? 0 ) - f.born ) + ( this.between - 1 ) / 60 - Math.min( dt, 0.1 ) + 1 / 120 ); f.prevPos.copy( f.pos ); f.born = - 1; }          // it leaves from where its vehicle is drawn, between two steps: at 250 m/s a whole picture ahead is four metres
			if ( ! f.rest ) {

				if ( ! f.cheap ) { this._flight( f, dt ); if ( f.age > 25 ) f.cheap = true; if ( f.rest || f.cheap ) take( MOVING, f ); } else this._drop( f, dt );

			} else if ( ( f.lie += dt ) > LIE ) {

				// nobody looks: gone. In plain view it stays, up to a few minutes, and then goes into the ground slowly
				const seen = watched( f ); if ( seen && f.lie > LAST ) { f.pos.y -= dt * 0.3; f.prevPos.copy( f.pos ); f.sunk += dt * 0.3; } if ( ! seen || f.sunk > 2 * f.reach + 0.5 ) { this.out.set( i, null ); take( LYING, f ); change = true; }

			}
			f.at.copy( f.com ).applyQuaternion( f.quat ).add( f.pos ); if ( f.rest && f.lie === 0 && ! LYING.includes( f ) ) { f.flat = laid( f ); LYING.push( f ); }

		}
		const h = Math.min( dt, 0.05 );
		for ( const g of this.hinges.values() ) {

			if ( g.stiff ) { const { a, b, s } = g.stiff, m = 0.75 + 0.25 * clamp( ( s.hurt - 0.25 ) / 0.35, 0, 1 ), k = 1 - Math.exp( - 18 * h ); g.a += ( a * m - g.a ) * k; g.b += ( b * m - g.b ) * k; continue; }          // bent: it gives way at once and a little more with every blow
			// a pendulum in the frame of the vehicle: weight, its own inertia when the hull jerks, the wind of the drive
			const f = this.F[ g.f ], [ ax, ay, az ] = g.axis, air = Math.min( 40, this.vel.length() ); _a.copy( this.acc ).clampLength( 0, 25 ).multiplyScalar( - 0.8 ).addScaledVector( this.vel, - 0.012 * air ); _a.y -= 9.81; if ( wind ) _a.addScaledVector( wind, 0.03 );
			_b.set( _a.x * f[ 0 ] + _a.y * f[ 1 ] + _a.z * f[ 2 ], _a.x * f[ 3 ] + _a.y * f[ 4 ] + _a.z * f[ 5 ], _a.x * f[ 6 ] + _a.y * f[ 7 ] + _a.z * f[ 8 ] ); spin( ax, ay, az, g.a, 0, 0, 0, L ); const [ x, y, z ] = g.r; _c.set( L[ 0 ] * x + L[ 3 ] * y + L[ 6 ] * z, L[ 1 ] * x + L[ 4 ] * y + L[ 7 ] * z, L[ 2 ] * x + L[ 5 ] * y + L[ 8 ] * z );
			const r2 = _c.lengthSq() + g.size, side = _b.x; _r.crossVectors( _c, _b ); const pull = ( _r.x * ax + _r.y * ay + _r.z * az ) / r2; g.w += ( pull - 1.3 * g.w ) * h; g.a += g.w * h; if ( g.a < g.swing[ 0 ] ) { g.a = g.swing[ 0 ]; g.w = Math.abs( g.w ) * 0.3; } else if ( g.a > g.swing[ 1 ] ) { g.a = g.swing[ 1 ]; g.w = - Math.abs( g.w ) * 0.3; }
			if ( g.side ) { const s = g.side, rest = 0.1 + 0.006 * air; g.u += ( side * 0.9 - 26 * ( g.b - s * rest ) - 1.7 * g.u ) * h; g.b += g.u * h; const o = g.b * s; if ( o < 0.04 ) { g.b = 0.04 * s; g.u = Math.abs( g.u ) * 0.4 * s; } else if ( o > 0.75 ) { g.b = 0.75 * s; g.u = - Math.abs( g.u ) * 0.3 * s; } }

		}
		if ( change ) this._regroup();

	}

	/** Shows what the vehicle took along, kit.fit(); without a choice the first option of each slot. */
	_outfit() { const first = new Map(); for ( const f of this.model.fits || [] ) if ( ! first.has( f.slot ) ) first.set( f.slot, f.any[ 0 ] ); this.fitted = slot => this.v.loadout?.[ slot ] ?? first.get( slot ); for ( const f of this.model.fits || [] ) this._hide( f.id, ! f.any.includes( this.fitted( f.slot ) ) ); this.shown = - 1; if ( this.model.stores?.length ) this._rounds(); }
	/** Missiles and bombs that were fired are gone from their rails, kit.store(). */
	_rounds() {

		const { v, model } = this; let sum = this.out.size * 1e6; for ( const w of v.weapons || [] ) for ( const a in w.ammo ) sum += w.ammo[ a ]; if ( sum === this.shown ) return; this.shown = sum;
		const groups = new Map(), slots = LOADOUTS[ v.def.id ] || [];
		for ( const s of model.stores ) {

			const choice = s.slot === null ? null : this.fitted( s.slot ); if ( choice !== null && ! s.any.includes( choice ) ) { this._hide( s.id ); continue; }
			const k = slots.findIndex( q => q.slot === s.slot ), gives = slots[ k ]?.options.find( o => o.id === choice )?.gives.find( g => g[ 0 ] === s.weapon ), ammo = gives ? gives[ 1 ] : '*', key = \`\${ s.weapon } \${ ammo }\`; ( groups.get( key ) || groups.set( key, { weapon: s.weapon, ammo, list: [] } ).get( key ) ).list.push( { s, turn: Math.max( 0, k ) * 100 + s.nth } );

		}
		// the rounds of a kind leave in the order of the slots; those on a lost pylon went with it, those on one that hangs can no longer be fired and stay as they are
		for ( const { weapon, ammo, list } of groups.values() ) { const w = ( v.weapons || [] ).find( q => q.def.id === weapon ), count = o => ammo === '*' ? Object.values( o || {} ).reduce( ( a, b ) => a + b, 0 ) : o?.[ ammo ] ?? 0, left = w ? count( w.ammo ) : Infinity, turns = l => [ ...new Set( l.map( q => q.turn ) ) ], per = w && w.full ? Math.max( 1, count( w.full ) / turns( list ).length ) : 1, on = list.filter( q => ! ( q.s.piece >= 0 && ( v.pieces?.[ q.s.piece ]?.state ?? 0 ) >= 2 ) ).sort( ( a, b ) => a.turn - b.turn ), row = turns( on ), off = row.length - Math.ceil( left / per ); on.forEach( q => this._hide( q.s.id, row.indexOf( q.turn ) < off ) ); }          // a bomb may be drawn in two parts, one of them the same for both kinds: same turn, one round

	}

	_groundAt( i ) { const T = this.world.terrain, f = this.F[ 0 ], x = ( i ? 1 : - 1 ) * this.model.tracks.gauge / 2; return z => { if ( ! T || ! T.height ) return 0; const wx = f[ 0 ] * x + f[ 6 ] * z + f[ 9 ], wy = f[ 1 ] * x + f[ 7 ] * z + f[ 10 ], wz = f[ 2 ] * x + f[ 8 ] * z + f[ 11 ]; return ( T.height( wx, wz ) - wy ) / Math.max( 0.3, f[ 4 ] ); }; }
	_throw( i ) { const n = this.model.tracks.count, links = this._links ??= new Float32Array( n * 8 ), b = this.model.belts[ i ]; b.solve( this.wheels, this.mid[ i ], links, i * n * 4 ); let cut = 0, best = 9; for ( let k = 0; k < n; k ++ ) { const o = ( i * n + k ) * 4, d = Math.hypot( links[ o + 1 ] - b.gear[ 0 ].z * - 0.98, links[ o ] - 0.75 ); if ( d < best ) { best = d; cut = k; } } this.loose[ i ] = new LooseBelt( b.gear.map( g => ( { ...g } ) ), this.model.tracks, links, i * n * 4, cut, 1.6 + this.rand() ); }

	/** Fire eats its way out from where it started. */
	_fire( dt ) {

		const v = this.v, b = this.burn, f = v.fire || 0;
		if ( f > 0.02 && ! b.on ) { b.on = true; if ( ! b.at ) { let h = null; for ( const q of v.holes || [] ) if ( q.kind === 'pen' ) h = q; const e = v.def.modules?.find( m => m.type === 'engine' ); if ( h ) { const o = this.model.frames.get( h.frame ) || [ 0, 0, 0 ]; b.at = [ h.pos.x + o[ 0 ], h.pos.y + o[ 1 ], h.pos.z + o[ 2 ] ]; } else b.at = e ? [ ...e.c ] : [ 0, 1, 1 ]; } }
		if ( ! b.at ) return;
		if ( f > 0.02 || b.all ) { b.age += dt; const reach = b.all ? 9 : v.destroyed ? 5.2 : 2.2, speed = b.all && ! this.fly ? 0.8 : b.all ? 1.6 : 0.05 + 0.22 * f; b.r = Math.min( reach, Math.max( b.r, 0.25 ) + speed * dt ); b.level = Math.min( 1, b.level + dt * 0.35 ); }
		b.glow = f > 0.02 ? Math.min( 1, f * 1.6 ) : Math.max( 0, b.glow - dt / 25 );
		const wreck = v.destroyed && b.r > 3.4; this.gone = wreck && b.age > 9 ? 1 : 0; if ( wreck ) { this.drop = Math.min( 1, this.drop + dt / 6 ); this.open = Math.min( 1, this.open + dt / 0.5 ); }

	}
	/** An aircraft hits the ground or a tree: weak parts are torn off, what is left of the rotor hangs. Only the vehicle's number decides what goes, so a wreck that leaves the picture for a while comes back the same. */
	smash() {

		if ( this.smashed ) return; this.smashed = true;
		const luck = name => { let h = 2166136261 ^ Math.floor( this.seed * 4294967296 ); for ( const c of name ) h = Math.imul( h ^ c.charCodeAt( 0 ), 16777619 ); h = Math.imul( h ^ h >>> 15, 2246822519 ); h = Math.imul( h ^ h >>> 13, 3266489917 ); return ( ( h ^ h >>> 16 ) >>> 0 ) / 4294967296; };
		// what came off before the crash is not broken by it: only blades that leave in the crash itself lose their tips
		for ( const b of this.bones ) { if ( b.snaps && ! ( b.combo && b.combo.body && b.combo.body.clean ) ) b.lost = luck( b.snaps[ 0 ] ) < b.snaps[ 1 ]; if ( b.kind === 'blade' ) b.sag = 0.02 + 0.09 * luck( b.name.replace( '_tip', '' ) + '~' ); } for ( const q of this.quick ) if ( q.b.lost ) q.still = false;

	}
	/** A wreck that was there before we looked: burnt out and cold. */
	_old() { const b = this.burn, f = ( this.v.fire || 0 ) > 0.02 || this.v.destroyed.turretBlown || this.v.cookoff; if ( ! f ) return; b.on = true; b.at ??= [ 0, 1.3, 0.6 ]; b.r = this.v.destroyed.turretBlown ? 9 : 5; b.level = 1; b.age = 60; this.gone = this.drop = this.open = 1; }

	// ---- output

	/** Four rows of four per bone: matrix from the rest pose to the world, then the bend of a flexible part. */
	writeBones( out, o, lod ) {

		const { F, mid, model } = this;
		if ( this.tracked && lod < 3 ) { const T = model.belts; for ( let i = 0; i < 2; i ++ ) if ( ! this.loose[ i ] && lod > 1 ) T[ i ].roll = - mid[ i ] / ( model.tracks.teeth * model.tracks.pitch / ( Math.PI * 2 ) ); }
		const hurt = this.v.pieces, tail = this.tailTurn;
		for ( let k = 0; k < this.bones.length; k ++, o += 16 ) {

			const j = this.quick[ k ], b = j.b, m = F[ j.f ], r = j.o; let bx = 0, by = 0, bz = 0, bw = 0;
			if ( j.still || b.kind === 'sway' ) {          // a piece moves with its matrix, not by itself

				for ( let q = 0; q < 3; q ++ ) { out[ o + q * 4 ] = m[ q ]; out[ o + q * 4 + 1 ] = m[ 3 + q ]; out[ o + q * 4 + 2 ] = m[ 6 + q ]; out[ o + q * 4 + 3 ] = m[ 9 + q ] - m[ q ] * r[ 0 ] - m[ 3 + q ] * r[ 1 ] - m[ 6 + q ] * r[ 2 ]; }
				if ( ! j.still ) { bx = b.s.x; bz = b.s.z; by = - ( bx * bx + bz * bz ) * 0.18; }

			} else {

				const p = b.at; let ax = 1, ay = 0, az = 0, a = 0, sx = 0, sy = 0, sz = 0, scale = 1;
				switch ( b.kind ) {

					case 'recoil': { const t = b.gun.t, s = b.stroke ?? 0.1, up = b.rise ?? 0.07, home = b.home ?? 0.4; if ( t < home ) sz = s * ( t < up ? Math.sin( t / up * Math.PI / 2 ) : 1 - smoothstep( up, home, t ) ); break; }
					case 'wheel': sy = mid[ 6 + b.wheel ] - p[ 1 ] - this.gone * ( b.rubber || 0 ); a = - mid[ b.side < 0 ? 0 : 1 ] / b.r; break;
					case 'arm': a = - Math.asin( clamp( ( mid[ 6 + b.wheel ] - this.v.def.wheels[ b.wheel ].y ) / b.reach, - 0.9, 0.9 ) ); break;
					case 'roll': a = - mid[ b.side < 0 ? 0 : 1 ] / b.r; break;
					case 'sprocket': a = model.belts[ b.side < 0 ? 0 : 1 ].roll; if ( this.loose[ b.side < 0 ? 0 : 1 ] ) a = 0; break;
					case 'spin': [ ax, ay, az ] = b.axis; a = b.channel === 'rotorAngle' ? mid[ 2 ] : b.channel === 'tailAngle' ? tail && b.combo ? tail.a : mid[ 3 ] : this._sweep( b ); break;
					case 'hatch': [ ax, ay, az ] = b.axis; a = ( b.open ?? 1.9 ) * this._ajar( b ); break;
					case 'gear': { const g = this.out.has( b.piece ) ? 1 : mid[ 4 ]; scale = b.fixed ? 1 : Math.max( 1e-4, g ); sy = b.fixed ? 0 : ( 1 - g ) * 0.7; break; }          // a leg torn out of its bay lies there unfolded
					case 'surface': [ ax, ay, az ] = b.axis; { const s = this.v.phys?.surfaces || {}; a = ( b.gain ?? 1 ) * ( s[ b.channel ] || 0 ); for ( const c in b.mix ) a += b.mix[ c ] * ( s[ c ] || 0 ); break; }
					case 'slide': { const s = this.v.phys?.surfaces?.[ b.channel ] || 0; sx = b.by[ 0 ] * s; sy = b.by[ 1 ] * s; sz = b.by[ 2 ] * s; break; }
					case 'door': { const s = this._ajar( b ); [ ax, ay, az ] = b.axis; a = ( b.open ?? 0 ) * s; if ( b.by ) { sx = b.by[ 0 ] * s; sy = b.by[ 1 ] * s; sz = b.by[ 2 ] * s; } break; }
					case 'fold': { const s = this.out.has( b.piece ) ? 0 : part( 1 - mid[ 4 ], b ), t = b.shut ? s - 1 : s; [ ax, ay, az ] = b.axis; a = ( b.angle ?? 0 ) * t; if ( b.by ) { sx = b.by[ 0 ] * t; sy = b.by[ 1 ] * t; sz = b.by[ 2 ] * t; } if ( b.hide && s > 0.999 ) scale = 1e-4; break; }
					case 'petal': [ ax, ay, az ] = b.axis; a = b.open * this.nozzle; break;
					case 'blade': { const w = Math.min( 1, this.turning * this.turning ), h = b.hinge, bend = - b.droop * ( 1 - w ), [ kx, ky, kz ] = b.flap; [ ax, ay, az ] = b.axis; const own = tail && b.combo && b.channel === 'tailAngle'; a = own ? tail.a : mid[ b.channel === 'tailAngle' ? 3 : 2 ] * ( b.back ?? 1 ); if ( own ) bw = 1; spin( ax, ay, az, a, 0, 0, 0, Q ); let tilt = 0;
						if ( b.channel === 'rotorAngle' ) { const dx = ay * kz - az * ky, dy = az * kx - ax * kz, dz = ax * ky - ay * kx, t = this.v.phys || {}; tilt = w * ( ( t.tiltRoll || 0 ) * ( Q[ 0 ] * dx + Q[ 3 ] * dy + Q[ 6 ] * dz ) - ( t.tiltPitch || 0 ) * ( Q[ 2 ] * dx + Q[ 5 ] * dy + Q[ 8 ] * dz ) ); }          // rises and falls with the tilted disc, once per turn: the same plane as in writeFans()
						spin( kx, ky, kz, b.cone * w + tilt - ( b.sag || 0 ) * ( 1 - w ), 0, 0, 0, K );
						const u = h[ 0 ] - K[ 0 ] * h[ 0 ] - K[ 3 ] * h[ 1 ] - K[ 6 ] * h[ 2 ], g = h[ 1 ] - K[ 1 ] * h[ 0 ] - K[ 4 ] * h[ 1 ] - K[ 7 ] * h[ 2 ], e = h[ 2 ] - K[ 2 ] * h[ 0 ] - K[ 5 ] * h[ 1 ] - K[ 8 ] * h[ 2 ]; K[ 9 ] = u; K[ 10 ] = g; K[ 11 ] = e; Q[ 9 ] = p[ 0 ]; Q[ 10 ] = p[ 1 ]; Q[ 11 ] = p[ 2 ]; mul( Q, K, L ); if ( ! own && this.v.phys?.[ b.channel === 'tailAngle' ? 'tailLost' : 'rotorLost' ] ) scale = 1e-4;
						bx = ( m[ 0 ] * ax + m[ 3 ] * ay + m[ 6 ] * az ) * bend; by = ( m[ 1 ] * ax + m[ 4 ] * ay + m[ 7 ] * az ) * bend; bz = ( m[ 2 ] * ax + m[ 5 ] * ay + m[ 8 ] * az ) * bend; break; }

				}
				if ( b.lost ) scale = 1e-4;
				if ( b.kind !== 'blade' ) spin( ax, ay, az, a, p[ 0 ] + sx, p[ 1 ] + sy, p[ 2 ] + sz, L ); if ( scale !== 1 ) for ( let q = 0; q < 9; q ++ ) L[ q ] *= scale;
				const x = r[ 0 ] + p[ 0 ], y = r[ 1 ] + p[ 1 ], z = r[ 2 ] + p[ 2 ];
				for ( let q = 0; q < 3; q ++ ) { const c0 = m[ q ] * L[ 0 ] + m[ 3 + q ] * L[ 1 ] + m[ 6 + q ] * L[ 2 ], c1 = m[ q ] * L[ 3 ] + m[ 3 + q ] * L[ 4 ] + m[ 6 + q ] * L[ 5 ], c2 = m[ q ] * L[ 6 ] + m[ 3 + q ] * L[ 7 ] + m[ 6 + q ] * L[ 8 ]; out[ o + q * 4 ] = c0; out[ o + q * 4 + 1 ] = c1; out[ o + q * 4 + 2 ] = c2; out[ o + q * 4 + 3 ] = m[ q ] * L[ 9 ] + m[ 3 + q ] * L[ 10 ] + m[ 6 + q ] * L[ 11 ] + m[ 9 + q ] - c0 * x - c1 * y - c2 * z; }

			}
			// dented and pushed over by the blows it took
			if ( j.bends >= 0 && hurt[ j.bends ].bend > 0.01 ) { const h = hurt[ j.bends ], g = h.push, k = this._dent( j.bends ); bx = ( m[ 0 ] * g.x + m[ 3 ] * g.y + m[ 6 ] * g.z ) * k; by = ( m[ 1 ] * g.x + m[ 4 ] * g.y + m[ 7 ] * g.z ) * k; bz = ( m[ 2 ] * g.x + m[ 5 ] * g.y + m[ 8 ] * g.z ) * k; bw = 0.02 + 0.45 * h.bend; }
			out[ o + 12 ] = bx; out[ o + 13 ] = by; out[ o + 14 ] = bz; out[ o + 15 ] = j.combo !== null && j.combo.body !== null ? bw + ( b.kind === 'blade' ? 0 : Math.min( 7, Math.floor( j.combo.body.age * 0.22 ) ) ) + j.combo.body.clean + 16 : j.combo !== null && j.combo.hangs && b.kind !== 'blade' ? bw + 4 : bw;          // 4: it hangs, light reaches its inner side

		}
		if ( this.aside && this.asideBy > 0 ) for ( const q of this.aside ) { const m = F[ q.f ], r = q.long ? 6 : 0, by = q.by * this.asideBy; for ( let k = 0, i = o - this.bones.length * 16; k < this.bones.length; k ++, i += 16 ) if ( this.bones[ k ].piece === q.piece ) { out[ i + 3 ] += m[ r ] * by; out[ i + 7 ] += m[ r + 1 ] * by; out[ i + 11 ] += m[ r + 2 ] * by; } }

	}

	/** Track links of both sides. Call before writeBones(): it also finds the turn of the sprockets. */
	writeLinks( out, o ) { const n = this.model.tracks.count; for ( let i = 0; i < 2; i ++ ) if ( this.loose[ i ] ) this.loose[ i ].write( out, o + i * n * 4 ); else this.model.belts[ i ].solve( this.wheels, this.mid[ i ], out, o + i * n * 4 ); }

	/** Parameters of the shader, see materials.js. air = temperature of the surroundings in the picture: the simulation counts from its own fixed day and night values. */
	writeSlot( x, o, base, link, lod, air ) {

		const v = this.v, h = v.heat || {}, b = this.burn, d = this.dust, m = this.mud; let gun = 0; if ( h.barrel ) for ( const t of h.barrel ) gun = Math.max( gun, t );
		x[ o ] = base; x[ o + 1 ] = this.base < 0 ? base : this.base; x[ o + 2 ] = Math.max( 0, link ); x[ o + 3 ] = this.linkBase < 0 ? Math.max( 0, link ) : this.linkBase;
		x[ o + 4 ] = this.seed; x[ o + 5 ] = this.gone; x[ o + 6 ] = 0.02 + 0.1 * this.seed; x[ o + 7 ] = lod < 3 ? Math.min( HOLES, this.holeCount ) : 0;
		x[ o + 8 ] = d[ 0 ]; x[ o + 9 ] = d[ 1 ]; x[ o + 10 ] = d[ 2 ]; x[ o + 11 ] = this.dustLevel; x[ o + 12 ] = m[ 0 ]; x[ o + 13 ] = m[ 1 ]; x[ o + 14 ] = m[ 2 ]; x[ o + 15 ] = this.mudLevel;
		const c = b.at || SOIL[ 0 ]; x[ o + 16 ] = c[ 0 ]; x[ o + 17 ] = c[ 1 ]; x[ o + 18 ] = c[ 2 ]; x[ o + 19 ] = b.at ? b.r : 0; x[ o + 20 ] = b.level; x[ o + 21 ] = b.glow; x[ o + 22 ] = this.model.surfaces ?? 0; x[ o + 23 ] = v.destroyed ? 1 : 0.3;
		const from = this.world.night ? HEAT.AMBIENT_NIGHT : HEAT.AMBIENT_DAY, up = air - from; x[ o + 24 ] = ( h.engine ?? from ) + up; x[ o + 25 ] = ( h.exhaust ?? from ) + up; x[ o + 26 ] = ( h.tracks ?? from ) + up; x[ o + 27 ] = ( gun || from ) + up; x[ o + 28 ] = ( h.hull ?? from ) + up;
		x[ o + 29 ] = this.burner; x[ o + 30 ] = ( this.spinning ? 1 : 0 ) + ( this.only ? 2 : 0 );
		// thermal: 0 = tank, crew and electronics warm its upper part; 1 = aircraft on the ground, one thin skin; 2 = aircraft in the wind of its flight or of its rotor, as cool as the air
		x[ o + 31 ] = this.air ? 1 + clamp( this.vel.length() / 40 + this.turning * 0.8, 0, 1 ) : 0;

	}

	/**
	 * Fast rotors, FAN rows of four each: hub and radius; axis ( tilted with the disc ) and start of the blades; direction of the first blade and the angle it swept during the exposure, signed; blades per turn, second
	 * blade of a crossed pair, chord, thickness; coning, hinge, brightness of the paint, where red tips begin. exposure in seconds. Returns how many. Rule: docs/reference/aircraft.md, 2.3 and section 4.
	 */
	writeFans( x, o, exposure ) {

		const { model, mid } = this, p = this.v.phys || {}, air = this.v.def.air; let n = 0; if ( ! model.fans?.length ) return 0;
		const rate = ( p.rotorRpm || 0 ) * Math.PI / 30, smear = rate * exposure; this.spinning = ! this.v.destroyed && smear > ( this.spinning ? 0.012 : 0.016 ); if ( ! this.spinning ) return 0;
		for ( const f of model.fans ) {

			const tail = f.channel === 'tailAngle'; if ( p[ tail ? 'tailLost' : 'rotorLost' ] || f.piece >= 0 && ( this.v.pieces?.[ f.piece ]?.state ?? 0 ) === 3 ) continue;
			const m = this.F[ this.index.get( f.frame ) ], [ ax, ay, az ] = f.axis, a = mid[ tail ? 3 : 2 ] * ( f.back ?? 1 ), sweep = tail ? smear * ( f.gear ?? 4.85 ) : smear * ( air.dir ?? 1 ) * ( f.back ?? 1 );          // back - 1: the second rotor on a mast, it turns the other way
			_a.set( ax, ay, az ); if ( ! tail ) { const w = Math.min( 1, this.turning * this.turning ); _a.x -= w * ( p.tiltRoll || 0 ); _a.z += w * ( p.tiltPitch || 0 ); _a.normalize(); }
			spin( ax, ay, az, a, 0, 0, 0, L ); const [ dx, dy, dz ] = f.dir; _b.set( L[ 0 ] * dx + L[ 3 ] * dy + L[ 6 ] * dz, L[ 1 ] * dx + L[ 4 ] * dy + L[ 7 ] * dz, L[ 2 ] * dx + L[ 5 ] * dy + L[ 8 ] * dz ); _b.addScaledVector( _a, - _b.dot( _a ) ).normalize();
			const put = ( v, k, w ) => { x[ k ] = m[ 0 ] * v.x + m[ 3 ] * v.y + m[ 6 ] * v.z; x[ k + 1 ] = m[ 1 ] * v.x + m[ 4 ] * v.y + m[ 7 ] * v.z; x[ k + 2 ] = m[ 2 ] * v.x + m[ 5 ] * v.y + m[ 8 ] * v.z; x[ k + 3 ] = w; };
			put( _c.set( ...f.at ), o, f.radius ); x[ o ] += m[ 9 ]; x[ o + 1 ] += m[ 10 ]; x[ o + 2 ] += m[ 11 ]; put( _a, o + 4, f.root ); put( _b, o + 8, sweep );
			x[ o + 12 ] = f.per; x[ o + 13 ] = f.pair || 0; x[ o + 14 ] = f.chord; x[ o + 15 ] = f.thick * f.chord; x[ o + 16 ] = Math.tan( f.cone ) * Math.min( 1, this.turning * this.turning ); x[ o + 17 ] = f.hinge; x[ o + 18 ] = f.tone ?? 0.05; x[ o + 19 ] = f.tip || 9; o += 20; n ++;

		}
		return n;

	}

	/** Flames of burning afterburners, FLAME rows of four each: middle of the nozzle and its diameter; direction of the jet and power 0..1. Returns how many. */
	writeFlames( x, o ) {

		if ( this.burner < 0.02 ) return 0; const m = this.F[ 0 ];
		for ( const { at: [ px, py, pz ], d } of this.model.flames ) { for ( let k = 0; k < 3; k ++ ) { x[ o + k ] = m[ k ] * px + m[ 3 + k ] * py + m[ 6 + k ] * pz + m[ 9 + k ]; x[ o + 4 + k ] = m[ 6 + k ]; } x[ o + 3 ] = d; x[ o + 7 ] = Math.min( 1, this.burner ); o += 8; }
		return this.model.flames.length;

	}

	/** Shapes that keep the sky off the ground, SHADE rows of four each: middle on the ground and strength; two axes in the plane of the ground with the half sizes; height of underside and top above it. Returns how many. */
	writeShades( x, o ) {

		const T = this.world.terrain, f = this.F[ 0 ], list = this.model.shades; let n = 0;
		for ( const s of list ) {

			if ( s.piece >= 0 && ( this.v.pieces?.[ s.piece ]?.state ?? 0 ) === 3 ) continue;
			const wx = f[ 0 ] * s.x + f[ 6 ] * s.z + f[ 9 ], wy = f[ 1 ] * s.x + f[ 7 ] * s.z + f[ 10 ], wz = f[ 2 ] * s.x + f[ 8 ] * s.z + f[ 11 ], ground = T && T.height ? T.height( wx, wz ) : wy, size = Math.min( s.hw, s.hl ), low = wy + s.y0 * f[ 4 ] - ground; if ( low > size * 5 + 1 || f[ 4 ] < 0.3 ) continue;
			// axes of the hull laid down on the slope
			const e = 1.5, gx = T && T.height ? ( T.height( wx + e, wz ) - T.height( wx - e, wz ) ) / ( 2 * e ) : 0, gz = T && T.height ? ( T.height( wx, wz + e ) - T.height( wx, wz - e ) ) / ( 2 * e ) : 0, lay = ( a, k, h ) => { const y = a.x * gx + a.z * gz, l = 1 / Math.hypot( a.x, y, a.z ); x[ k ] = a.x * l; x[ k + 1 ] = y * l; x[ k + 2 ] = a.z * l; x[ k + 3 ] = h; };
			x[ o ] = wx; x[ o + 1 ] = ground; x[ o + 2 ] = wz; x[ o + 3 ] = 1; lay( _a.set( f[ 0 ], 0, f[ 2 ] ), o + 4, s.hw ); lay( _b.set( f[ 6 ], 0, f[ 8 ] ), o + 8, s.hl ); x[ o + 12 ] = Math.max( 0.02, low ); x[ o + 13 ] = Math.max( 0.1, wy + s.y1 * f[ 4 ] - ground ); o += 16; n ++;

		}
		return n;

	}

	/** Marks in the rest pose, two rows of four each. Returns how many. */
	writeHoles( x, o ) { const hs = this.v.holes || [], n = Math.min( HOLES, hs.length ), soft = this.air || SOFT[ this.v.def.id ] ? 4 : 0; for ( let i = 0; i < n; i ++, o += 8 ) { const h = hs[ i ], f = this.model.frames.get( h.frame ) || [ 0, 0, 0 ]; x[ o ] = h.pos.x + f[ 0 ]; x[ o + 1 ] = h.pos.y + f[ 1 ]; x[ o + 2 ] = h.pos.z + f[ 2 ]; x[ o + 3 ] = Math.max( 0.008, h.size / 2 ); x[ o + 4 ] = h.normal.x; x[ o + 5 ] = h.normal.y; x[ o + 6 ] = h.normal.z; x[ o + 7 ] = ( HOLE_KIND[ h.kind ] ?? 1 ) + soft + 0.02 + 0.9 * ( Math.abs( h.pos.x * 13.7 + h.pos.z * 7.1 ) % 1 ); } return n; }

	/** A turret in the air or a piece on the ground may be in the picture while the hull is not. */
	reachesInto( frustum ) { if ( this.fly && ! this.only && frustum.containsPoint( this.fly.pos ) ) return true; for ( const f of this.flying ) { _ball.center.copy( f.at ); _ball.radius = f.reach; if ( frustum.intersectsSphere( _ball ) ) return true; } return false; }

}
`;export{e as default};