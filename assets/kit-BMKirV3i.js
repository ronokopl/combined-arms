var e=`// The modeller's toolbox: \`build( def, kit )\` in <id>.js calls these methods and never touches three.js, buffers or shaders. Guide: docs/VEHICLE-KIT.md.
//
// One call writes a part into every level of detail it is big enough for. Coordinates are those of the definition: metres in the frame
// ( 'hull', turret id, '<turret>_gun' ) chosen with kit.on(). Internally everything is stored in one rest pose, turrets straight ahead, in hull space.
// Pure JS: runs under node, see test/vehicle-view.test.js.
import { LevelMesh, shell, boxPolys, prismPolys, platePolys, lathe, tube, bend, sheet, add, sub, mul, mad, dot, cross, len, unit, side, mix, clamp, wobble } from './geometry.js';
import * as parts from './parts.js';

export const LODS = 4;
/** Per level of detail: smallest part drawn, metres; bevel factor; size of the shading grid; tolerated error of circles and of turned profiles. */
const SMALLEST = [ 0, 0.045, 0.16, 0.55 ], BEVEL = [ 1, 1, 0, 0 ], CELL = [ 0.24, 0.6, 0, 0 ], ROUND = [ 0.002, 0.008, 0.024, 0.06 ], THIN = [ 0, 0.011, 0.028, 0.08 ];
/** Per-vertex flags. BURNS: gone from a wreck ( rubber, cloth ). SPINS: turns, so dirt and shade do not follow the height. LINK: track link, \`id\` = its number. BLADE: replaced in the picture by the smear of a fast rotor, only its shadow stays. */
export const FLAG = { BURNS: 1, SPINS: 2, LINK: 4, BLADE: 8 };
const HEAT = { engine: 0, exhaust: 1, tracks: 2, barrel: 3 };

// ---------------------------------------------------------------- materials

const lin = c => c.map( v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4; } );
/** Relief textures of the shared array ( materials.js ). */
export const TEX = { PAINT: 0, GRIT: 1, CANVAS: 2, RUBBER: 3, CAST: 4, TILE: 5, SKIN: 6 };
/** Shading kinds. GLASS: coated optics, HOLE: unlit inside, LAMP: reflector behind glass, PANE: glass one can look through, drawn in a pass of its own, BURNER: inside of a jet pipe, glows with the afterburner. */
export const KIND = { PLAIN: 0, GLASS: 1, HOLE: 2, LAMP: 3, PANE: 4, BURNER: 5 };
/**
 * Shared surfaces, sRGB albedo from docs/reference/ground-vehicles.md section 5 and "Material". rough, metal; nir = reflectance the image tube sees; tex + tile = relief texture and its
 * size in metres; bump = strength of it; dirt = how much dust clings; chip = how easily the paint wears off; under = what shows then; grain = tone variation; heat = offset in degrees C / 100.
 */
export const SURFACES = {
	paint: { color: [ 74, 79, 60 ], rough: 0.85, nir: 0.2, tex: TEX.PAINT, tile: 0.5, bump: 0.13, dirt: 1, chip: 1, grain: 1.15 },
	steel: { color: [ 104, 100, 94 ], rough: 0.5, metal: 0.75, nir: 0.35, tex: TEX.CAST, tile: 0.4, bump: 0.7, dirt: 0.45, chip: 0, grain: 0.8 },
	dark: { color: [ 44, 43, 42 ], rough: 0.62, metal: 0.35, nir: 0.12, tex: TEX.CAST, tile: 0.3, bump: 0.5, dirt: 0.5, chip: 0.5, grain: 0.6 },          // gun metal, phosphated
	track: { color: [ 56, 50, 45 ], rough: 0.72, metal: 0.3, nir: 0.16, tex: TEX.CAST, tile: 0.35, bump: 1, dirt: 1.25, chip: 0, grain: 1 },
	pad: { color: [ 34, 33, 32 ], rough: 0.92, nir: 0.05, tex: TEX.RUBBER, tile: 0.3, bump: 1, dirt: 1.1, chip: 0, grain: 1 },
	rubber: { color: [ 32, 31, 30 ], rough: 0.9, nir: 0.05, tex: TEX.RUBBER, tile: 0.4, bump: 0.8, dirt: 0.38, chip: 0, grain: 0.8 },
	canvas: { color: [ 92, 90, 68 ], rough: 0.95, nir: 0.3, tex: TEX.CANVAS, tile: 0.16, bump: 1, dirt: 0.55, chip: 0, grain: 1.2 },
	coyote: { color: [ 132, 112, 82 ], rough: 0.95, nir: 0.36, tex: TEX.CANVAS, tile: 0.16, bump: 1, dirt: 0.5, chip: 0, grain: 1.2 },
	tarp: { color: [ 78, 80, 62 ], rough: 0.85, nir: 0.25, tex: TEX.CANVAS, tile: 0.24, bump: 0.8, dirt: 0.6, chip: 0, grain: 1 },
	hessian: { color: [ 176, 156, 132 ], rough: 0.98, nir: 0.4, tex: TEX.CANVAS, tile: 0.3, bump: 1.3, dirt: 0.3, chip: 0, grain: 1.4 },
	webbing: { color: [ 70, 66, 50 ], rough: 0.92, nir: 0.2, tex: TEX.CANVAS, tile: 0.08, bump: 1, dirt: 0.4, chip: 0, grain: 0.8 },
	wood: { color: [ 122, 96, 66 ], rough: 0.9, nir: 0.35, tex: TEX.CAST, tile: 0.5, bump: 0.6, dirt: 0.5, chip: 0, grain: 1.6 },
	white: { color: [ 206, 204, 196 ], rough: 0.7, nir: 0.6, tex: TEX.PAINT, tile: 0.5, bump: 0.3, dirt: 0.5, chip: 0.2, grain: 0.8 },
	black: { color: [ 30, 30, 29 ], rough: 0.85, nir: 0.06, tex: TEX.PAINT, tile: 0.5, bump: 0.3, dirt: 0.75, chip: 0.3, grain: 0.8 },
	inside: { color: [ 9, 9, 8 ], rough: 1, nir: 0.02, tex: TEX.CAST, tile: 0.5, bump: 0, dirt: 0, chip: 0, grain: 0, kind: KIND.HOLE },
	glass: { color: [ 16, 18, 20 ], rough: 0.06, nir: 0.04, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.12, chip: 0, grain: 0, kind: KIND.GLASS, heat: - 0.03 },
	lamp: { color: [ 190, 188, 178 ], rough: 0.12, nir: 0.5, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.25, chip: 0, grain: 0, kind: KIND.LAMP },
	red: { color: [ 118, 18, 14 ], rough: 0.25, nir: 0.4, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.25, chip: 0, grain: 0.3 },
	tile: { color: [ 96, 97, 95 ], rough: 0.92, nir: 0.12, tex: TEX.TILE, tile: 0.5, bump: 0.8, dirt: 0.9, chip: 0, grain: 1 },          // rubber-faced ERA of the T-90M
	alu: { color: [ 150, 152, 156 ], rough: 0.55, metal: 0.6, nir: 0.5, tex: TEX.PAINT, tile: 0.5, bump: 0.4, dirt: 0.5, chip: 0, grain: 0.7 },
	pane: { color: [ 14, 16, 17 ], rough: 0.05, nir: 0.04, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.12, chip: 0, grain: 0, kind: KIND.PANE, clear: 0.72 },          // canopy; clear = share of the light that gets through
	farpane: { color: [ 52, 58, 62 ], rough: 0.16, nir: 0.05, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.1, chip: 0, grain: 0.2 },          // what a pane becomes in the coarse levels: the mean of what one sees through it and in it
	seam: { color: [ 40, 42, 43 ], rough: 0.85, nir: 0.1, tex: TEX.PAINT, tile: 0.5, bump: 0, dirt: 0.5, chip: 0, grain: 0.6 },          // gap between two sheets of skin
	burner: { color: [ 58, 50, 44 ], rough: 0.8, metal: 0.3, nir: 0.2, tex: TEX.CAST, tile: 0.25, bump: 0.6, dirt: 0, chip: 0, grain: 1.2, kind: KIND.BURNER },
	heatsteel: { color: [ 88, 80, 74 ], rough: 0.42, metal: 0.8, nir: 0.3, tex: TEX.CAST, tile: 0.5, bump: 0.25, dirt: 0.1, chip: 0, grain: 1.5 },          // nozzle petals, stained by heat
	primer: { color: [ 118, 121, 74 ], rough: 0.8, nir: 0.35, tex: TEX.PAINT, tile: 0.5, bump: 0.3, dirt: 0.25, chip: 0.9, grain: 1.1, under: [ 150, 152, 154 ] },          // inside of an airframe, seen where something was torn off
	soot: { color: [ 24, 23, 22 ], rough: 0.95, nir: 0.04, tex: TEX.CAST, tile: 0.4, bump: 0.6, dirt: 0.3, chip: 0, grain: 1 },
	// jets, the same for all of them, so that they share the rows: leaves of a nozzle in the colours the heat gives them, from the root to the lip, and the seal between them; intake duct, undercarriage, pilot
	flap0: { color: [ 104, 106, 112 ], rough: 0.4, metal: 0.8, nir: 0.3, tex: TEX.CAST, tile: 0.5, bump: 0.25, dirt: 0.1, chip: 0, grain: 0.7 },
	flap1: { color: [ 116, 94, 72 ], rough: 0.44, metal: 0.8, nir: 0.3, tex: TEX.CAST, tile: 0.5, bump: 0.25, dirt: 0.1, chip: 0, grain: 0.7 },
	flap2: { color: [ 70, 64, 68 ], rough: 0.5, metal: 0.8, nir: 0.3, tex: TEX.CAST, tile: 0.5, bump: 0.25, dirt: 0.1, chip: 0, grain: 0.7 },
	gapseal: { color: [ 40, 37, 36 ], rough: 0.7, metal: 0.4, nir: 0.3, tex: TEX.CAST, tile: 0.5, bump: 0.25, dirt: 0.1, chip: 0, grain: 0.7 },
	throat: { color: [ 176, 178, 176 ], rough: 0.5, nir: 0.6, tex: TEX.PAINT, tile: 0.5, bump: 0.3, dirt: 0.3, chip: 0.2, grain: 0.8 },
	gear: { color: [ 186, 188, 186 ], rough: 0.5, nir: 0.6, tex: TEX.PAINT, tile: 0.5, bump: 0.3, dirt: 0.5, chip: 0.2, grain: 0.8 },
	gsuit: { color: [ 70, 76, 62 ], rough: 0.95, nir: 0.3, tex: TEX.CANVAS, tile: 0.16, bump: 1, dirt: 0.05, chip: 0, grain: 1.2 },
	visor: { color: [ 12, 12, 14 ], rough: 0.06, nir: 0.04, tex: TEX.PAINT, tile: 1, bump: 0, dirt: 0.12, chip: 0, grain: 0, kind: KIND.GLASS, heat: - 0.03 }
};

/**
 * Surfaces that carry the paint of the vehicle, so that another paint can be chosen ( paints.js ): 'skin' or 'belly', and how much darker than the paint. What is derived from one of them stays paint as long as
 * it keeps its colour. A name counts for every type, 'type/name' for one.
 */
const COAT = { paint: [ 'skin', 1 ], upper: [ 'skin', 1 ], walk: [ 'skin', 1 ], wheel: [ 'skin', 1 ], worn: [ 'skin', 0.92 ], far: [ 'skin', 0.66 ], cage: [ 'skin', 0.66 ], bars: [ 'skin', 0.92 ], 'ah64d/radome': [ 'skin', 0.97 ], belly: [ 'belly', 1 ], pylon: [ 'belly', 1 ] };

/** The surfaces of a vehicle, one row each, 0 .. 255. The shader reads those of all types from one table, each type from where its own begin. */
export class Palette {

	constructor() { this.rows = []; this.keys = new Map(); }
	/** Index of a surface; equal ones share a row. */
	add( spec ) { const key = JSON.stringify( spec ); let i = this.keys.get( key ); if ( i === undefined ) { if ( this.rows.length > 255 ) { i = this._closest( spec ); console.warn( \`vehicles: more than 256 surfaces, drawing \${ key } as row \${ i }\` ); } else i = this.rows.push( spec ) - 1; this.keys.set( key, i ); } return i; }
	/** The rows of another palette behind these: where they begin. */
	append( rows ) { const first = this.rows.length; this.rows.push( ...rows ); return first; }
	_closest( s ) { let best = 0, d = Infinity; this.rows.forEach( ( r, i ) => { const e = ( ( r.kind ?? 0 ) === ( s.kind ?? 0 ) ? 0 : 1e4 ) + ( ! r.camo === ! s.camo ? 0 : 1e3 ) + r.color.reduce( ( q, c, k ) => q + Math.abs( c - s.color[ k ] ), 0 ) + 100 * Math.abs( ( r.rough ?? 0.85 ) - ( s.rough ?? 0.85 ) ) + 100 * Math.abs( ( r.metal ?? 0 ) - ( s.metal ?? 0 ) ); if ( e < d ) { d = e; best = i; } } ); return best; }
	/** Eight vec4 per row, linear colours. The shares of a camouflage become thresholds of the noise fields. */
	pack( rows = this.rows ) {

		const out = new Float32Array( Math.max( 1, rows.length ) * 32 ), level = share => { let lo = - 4, hi = 4; for ( let i = 0; i < 30; i ++ ) { const x = ( lo + hi ) / 2, t = 1 / ( 1 + 0.33267 * Math.abs( x ) ), tail = Math.exp( - x * x / 2 ) * 0.39894 * t * ( 0.43618 + t * ( - 0.12017 + t * 0.9373 ) ); if ( ( x > 0 ? tail : 1 - tail ) > share ) lo = x; else hi = x; } return 0.5 + 0.17 * lo; };
		rows.forEach( ( r, i ) => {

			const c = r.camo, o = i * 32; out.set( [ ...lin( r.color ), r.rough ?? 0.85, r.metal ?? 0, r.nir ?? 0.2, r.tex ?? 0, 1 / ( r.tile ?? 0.5 ), r.dirt ?? 1, r.chip ?? 0, r.grain ?? 1, r.kind ?? 0, r.bump ?? 0.5, r.heat ?? 0, c ? 1 / ( c.size ?? 1.6 ) : 0, c ? c.hard ?? 1 : r.clear ?? 0 ], o );
			if ( c ) { out.set( [ ...lin( c.a ), level( c.shareA ?? 0.3 ), ...lin( c.b ?? c.a ), c.b ? level( c.shareB ?? 0.2 ) : 9, ...( c.stretch ?? [ 1, 1.6, 1 ] ), c.seed ?? 0 ], o + 16 ); }
			out.set( lin( r.under ?? [ 74, 66, 58 ] ), o + 28 );

		} ); return out;

	}

}

// ---------------------------------------------------------------- the kit

const IDENT = [ 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0 ];                                      // columns x, y, z, then the origin
const apply = ( m, p ) => [ m[ 0 ] * p[ 0 ] + m[ 3 ] * p[ 1 ] + m[ 6 ] * p[ 2 ] + m[ 9 ], m[ 1 ] * p[ 0 ] + m[ 4 ] * p[ 1 ] + m[ 7 ] * p[ 2 ] + m[ 10 ], m[ 2 ] * p[ 0 ] + m[ 5 ] * p[ 1 ] + m[ 8 ] * p[ 2 ] + m[ 11 ] ];
const turn = ( m, p ) => [ m[ 0 ] * p[ 0 ] + m[ 3 ] * p[ 1 ] + m[ 6 ] * p[ 2 ], m[ 1 ] * p[ 0 ] + m[ 4 ] * p[ 1 ] + m[ 7 ] * p[ 2 ], m[ 2 ] * p[ 0 ] + m[ 5 ] * p[ 1 ] + m[ 8 ] * p[ 2 ] ];
const frameOf = ( x, y, z, o ) => [ ...x, ...y, ...z, ...o ];
const times = ( a, b ) => frameOf( turn( a, b.slice( 0, 3 ) ), turn( a, b.slice( 3, 6 ) ), turn( a, b.slice( 6, 9 ) ), apply( a, b.slice( 9, 12 ) ) );

export class ModelKit {

	constructor( def, palette = new Palette() ) {

		this.def = def; this.palette = palette; this.lods = Array.from( { length: LODS }, () => new LevelMesh() ); this.bones = []; this.boneId = new Map(); this.frames = new Map(); this.surfaces = new Map(); this.era = new Map(); this.options = []; this.guests = new Set(); this.ids = 0; this.tracks = null; this.sources = []; this.stamps = new Map(); this.fans = []; this.shades = []; this.flames = []; this.panes = new Map(); this.stumps = []; this.fits = []; this.stores = [];
		this.M = IDENT; this.flipped = false; this.st = { bone: 0, mat: 0, id: 0, flags: 0, soot: 0, flex: 0, ao: - 1, heat: [ 0, 0, 0, 0 ], keep: 1, cap: LODS - 1 }; this.level = 0; this.mesh = this.lods[ 0 ];
		this._frame( 'hull', [ 0, 0, 0 ] );
		for ( const t of def.turrets || [] ) { const p = this.frames.get( t.parent || 'hull' ), o = add( p, t.pos ); this._frame( t.id, o ); this._frame( t.id + '_gun', add( o, t.trunnion ) ); }
		const kit = this;
		this.sink = { v( p, n, wear, grime ) { return kit._vertex( p, n, wear, grime ); }, t( a, b, c ) { if ( kit.flipped ) kit.mesh.tri( a, c, b ); else kit.mesh.tri( a, b, c ); } };
		this.use( 'paint' );

	}

	_frame( name, origin ) { this.frames.set( name, origin ); this._bone( name, { frame: name, kind: 'frame' } ); }
	_bone( name, spec ) { if ( this.boneId.has( name ) ) throw new Error( \`\${ this.def.id }: bone "\${ name }" exists\` ); const i = this.bones.push( { name, ...spec } ) - 1; if ( i > 250 ) throw new Error( \`\${ this.def.id }: too many bones\` ); this.boneId.set( name, i ); return name; }

	_vertex( p, n, wear, grime ) {

		const m = this.mesh; if ( m.n * 3 + 3 > m.pos.length ) m.grow();
		const i = m.n ++, q = apply( this.M, p ), s = this.st; let u = turn( this.M, n ); const l = len( u ) || 1;
		m.pos[ i * 3 ] = q[ 0 ]; m.pos[ i * 3 + 1 ] = q[ 1 ]; m.pos[ i * 3 + 2 ] = q[ 2 ]; const o = i * 4;
		m.nrm[ o ] = Math.round( u[ 0 ] / l * 127 ); m.nrm[ o + 1 ] = Math.round( u[ 1 ] / l * 127 ); m.nrm[ o + 2 ] = Math.round( u[ 2 ] / l * 127 );
		m.a[ o ] = s.bone; m.a[ o + 1 ] = this.level > 1 ? this.panes.get( s.mat ) ?? s.mat : s.mat; m.a[ o + 2 ] = s.id; m.a[ o + 3 ] = s.flags;
		m.b[ o ] = wear * 255; m.b[ o + 1 ] = grime * 255; m.b[ o + 2 ] = clamp( typeof s.soot === 'function' ? s.soot( p ) : s.soot, 0, 1 ) * 255; m.b[ o + 3 ] = this._give( q );
		const h = s.heat; for ( let k = 0; k < 4; k ++ ) m.c[ o + k ] = clamp( typeof h[ k ] === 'function' ? h[ k ]( p ) : h[ k ], 0, 1 ) * 255;
		m.ao[ i ] = s.ao; return i;

	}

	/** Flex value 0..255 of a point of the rest pose. A function gets the point in the coordinates in which with( { flex } ) was called, whatever bolts and handles in there do with at() and stand(). */
	_give( q ) { const s = this.st; let f = s.flex; if ( typeof f === 'function' ) { const M = s.flexM, x = q[ 0 ] - M[ 9 ], y = q[ 1 ] - M[ 10 ], z = q[ 2 ] - M[ 11 ]; f = f( [ M[ 0 ] * x + M[ 1 ] * y + M[ 2 ] * z, M[ 3 ] * x + M[ 4 ] * y + M[ 5 ] * z, M[ 6 ] * x + M[ 7 ] * y + M[ 8 ] * z ] ); } f = clamp( f, 0, 1 ) * 255; if ( f > 0.5 && ! ( s.flags & FLAG.BLADE ) ) this.bones[ s.bone ].soft = true; return f; }

	// ---- state

	/** Work on a frame ( 'hull', 'turret', 'turret_gun' .. ) or on a moving part made with bone(). */
	on( name, fn ) {

		const i = this.boneId.get( name ); if ( i === undefined ) throw new Error( \`\${ this.def.id }: no frame or bone "\${ name }"\` );
		const o = this.frames.get( this.bones[ i ].frame ), M = this.M, f = this.flipped, b = this.st.bone; this.M = [ ...IDENT.slice( 0, 9 ), ...o ]; this.flipped = false; this.st.bone = i;
		fn( this ); this.M = M; this.flipped = f; this.st.bone = b; return this;

	}
	/** Temporary state: mat, soot 0..1 or fn( point ), burns ( gone from a wreck ), spins, flex ( 0..1 or fn( point ) ), ao ( fixed shade ), heat { engine, exhaust, tracks, barrel }, each 0..1 or fn( point ), keep ( size factor for the levels of detail ), cap ( coarsest level allowed ). */
	with( o, fn ) {

		const old = this.st, s = this.st = { ...old };
		if ( o.mat !== undefined ) s.mat = this._mat( o.mat ); if ( o.soot !== undefined ) s.soot = o.soot; if ( o.flex !== undefined ) { s.flex = o.flex; s.flexM = this.M; } if ( o.ao !== undefined ) s.ao = o.ao; if ( o.keep !== undefined ) s.keep = o.keep; if ( o.cap !== undefined ) s.cap = o.cap;
		if ( o.burns !== undefined ) s.flags = o.burns ? s.flags | FLAG.BURNS : s.flags & ~ FLAG.BURNS; if ( o.spins ) s.flags |= FLAG.SPINS; if ( o.blade ) s.flags |= FLAG.BLADE; if ( o.link !== undefined ) { s.flags |= FLAG.LINK; s.id = o.link; }
		if ( o.heat ) { s.heat = s.heat.slice(); for ( const k in o.heat ) s.heat[ HEAT[ k ] ] = o.heat[ k ]; }
		fn( this ); this.st = old; return this;

	}
	/** Surface for everything that follows: a name from SURFACES or from surface(). */
	use( name ) { this.st.mat = this._mat( name ); return this; }
	mat( name, fn ) { return this.with( { mat: name }, fn ); }
	_mat( name ) { let i = this.surfaces.get( name ); if ( i === undefined ) { if ( ! SURFACES[ name ] ) throw new Error( \`\${ this.def.id }: unknown surface "\${ name }"\` ); i = this.palette.add( SURFACES[ name ] ); this._own( name, i ); } return i; }
	/** From level 2 on panes are plain dark glass: nobody sees through them at that size. */
	_own( name, i ) { this.surfaces.set( name, i ); if ( this.palette.rows[ i ].kind === KIND.PANE ) this.panes.set( i, this._mat( 'farpane' ) ); }
	/**
	 * Define or change a surface of this vehicle: surface( 'paint', { color: [ 162, 145, 120 ] } ), surface( 'skirt', { from: 'paint', dirt: 1.8 } ). \`from\` takes the surface as this vehicle has it by now,
	 * camouflage included ( camo: null drops it ). camo: { size m, a, shareA, b, shareB, hard, seed }.
	 */
	surface( name, { from = this.surfaces.has( name ) || SURFACES[ name ] ? name : 'paint', ...spec } ) {

		const row = { ...this.palette.rows[ this._mat( from ) ], ...spec }, coat = COAT[ \`\${ this.def.id }/\${ name }\` ] ?? COAT[ name ];
		if ( coat ) row.coat = [ this.def.id, ...coat ]; else if ( spec.color ) delete row.coat; this._own( name, this.palette.add( row ) ); if ( name === 'paint' ) this.use( 'paint' ); return this;

	}

	/**
	 * Stand on the middle of a plate of the definition, in the plate's own frame: fn( w, l ) gets its extent along local x and z, local +y points out of it. ahead = where local -z goes
	 * ( default: up along the plate, or forwards if it lies flat ). For ERA blocks, covers, cages: kit.onPlate( id, ( w, l ) => kit.brick( w, 0.06, l ) ).
	 */
	onPlate( id, fn, ahead ) {

		const p = this.def.armor.find( q => q.id === id ); if ( ! p ) throw new Error( \`\${ this.def.id }: no plate "\${ id }"\` );
		let n = [ 0, 0, 0 ]; const v = p.verts; for ( let i = 1; i + 1 < v.length; i ++ ) n = add( n, cross( sub( v[ i ], v[ 0 ] ), sub( v[ i + 1 ], v[ 0 ] ) ) ); n = unit( n );
		const f = ahead ?? ( Math.abs( n[ 1 ] ) > 0.8 ? [ 0, 0, - 1 ] : [ 0, 1, 0 ] ), z = unit( mad( mul( f, - 1 ), n, dot( f, n ) ) ), x = cross( n, z ), span = a => { const d = v.map( q => dot( q, a ) ); return [ Math.min( ...d ), Math.max( ...d ) ]; }, [ x0, x1 ] = span( x ), [ z0, z1 ] = span( z );
		return this.on( p.frame, () => this.stand( add( add( mul( x, ( x0 + x1 ) / 2 ), mul( z, ( z0 + z1 ) / 2 ) ), mul( n, dot( v[ 0 ], n ) ) ), n, () => fn( x1 - x0, z1 - z0 ), f ) );

	}
	/** Shifted and turned coordinates: yaw about y ( + = left ), then pitch about x ( + = up ), then roll about z. */
	at( pos, rot, fn ) {

		if ( typeof rot === 'function' ) { fn = rot; rot = {}; }
		const { yaw = 0, pitch = 0, roll = 0 } = rot, cy = Math.cos( yaw ), sy = Math.sin( yaw ), cx = Math.cos( pitch ), sx = Math.sin( pitch ), cz = Math.cos( roll ), sz = Math.sin( roll );
		const Y = [ cy, 0, - sy, 0, 1, 0, sy, 0, cy, 0, 0, 0 ], X = [ 1, 0, 0, 0, cx, sx, 0, - sx, cx, 0, 0, 0 ], Z = [ cz, sz, 0, - sz, cz, 0, 0, 0, 1, 0, 0, 0 ], m = times( times( Y, X ), Z ); m[ 9 ] = pos[ 0 ]; m[ 10 ] = pos[ 1 ]; m[ 11 ] = pos[ 2 ];
		return this._under( m, false, fn );

	}
	/** Stand on a surface: local +y = out of it along \`normal\`, local -z as close to \`ahead\` as possible. */
	stand( pos, normal, fn, ahead = [ 0, 0, - 1 ] ) { const y = unit( normal ); let z = mad( mul( ahead, - 1 ), y, dot( ahead, y ) ); z = len( z ) < 1e-3 ? side( y ) : unit( z ); return this._under( frameOf( cross( y, z ), y, z, pos ), false, fn ); }
	_under( m, flip, fn ) { const M = this.M, f = this.flipped; this.M = times( M, m ); if ( flip ) this.flipped = ! f; fn( this ); this.M = M; this.flipped = f; return this; }
	/** mirrored: one side only, as written for s = 1, mirrored for s = -1; for parts whose two sides move by themselves and so need a bone each. both: everything twice, as written ( right side, x > 0 ) and mirrored; fn gets +1 for the right side, -1 for the left. */
	mirrored( s, fn ) { return s > 0 ? ( fn( this ), this ) : this._under( [ - 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0 ], true, fn ); }
	both( fn ) { fn( 1 ); return this._under( [ - 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0 ], true, () => fn( - 1 ) ); }
	/**
	 * Repeated part: fn is drawn once, later calls with the same key copy it to the current coordinates, bone and number. The key must name everything that changes the shape or the surface.
	 * Saves most of the load time for bolts, wheels and track links.
	 */
	stamp( key, fn ) {

		const old = this.stamps.get( key ), s = this.st;
		if ( ! old ) { const from = this.lods.map( m => [ m.n, m.i ] ), M = this.M, bone = s.bone, id = s.id, flipped = this.flipped; fn( this ); this.stamps.set( key, { M, bone, id, flipped, flex: s.flex, span: this.lods.map( ( m, l ) => [ ...from[ l ], m.n, m.i ] ) } ); return this; }
		const A = old.M, R = times( this.M, frameOf( [ A[ 0 ], A[ 3 ], A[ 6 ] ], [ A[ 1 ], A[ 4 ], A[ 7 ] ], [ A[ 2 ], A[ 5 ], A[ 8 ] ], [ 0, 1, 2 ].map( k => - ( A[ k * 3 ] * A[ 9 ] + A[ k * 3 + 1 ] * A[ 10 ] + A[ k * 3 + 2 ] * A[ 11 ] ) ) ) ), flip = old.flipped !== this.flipped;
		this.lods.forEach( ( m, l ) => {

			const [ n0, i0, n1, i1 ] = old.span[ l ], count = n1 - n0, to = m.n; if ( ! count ) return; while ( ( to + count ) * 3 > m.pos.length ) m.grow(); const { pos, nrm, a, b, c, ao } = m; m.n += count;
			for ( let v = 0; v < count; v ++ ) {

				const f = ( n0 + v ) * 3, t = ( to + v ) * 3, g = ( n0 + v ) * 4, u = ( to + v ) * 4, x = pos[ f ], y = pos[ f + 1 ], z = pos[ f + 2 ], nx = nrm[ g ], ny = nrm[ g + 1 ], nz = nrm[ g + 2 ];
				for ( let k = 0; k < 3; k ++ ) { pos[ t + k ] = R[ k ] * x + R[ 3 + k ] * y + R[ 6 + k ] * z + R[ 9 + k ]; nrm[ u + k ] = Math.round( R[ k ] * nx + R[ 3 + k ] * ny + R[ 6 + k ] * nz ); }
				a[ u ] = a[ g ] === old.bone ? s.bone : a[ g ]; a[ u + 1 ] = a[ g + 1 ]; a[ u + 2 ] = a[ g + 2 ] === old.id ? s.id : a[ g + 2 ]; a[ u + 3 ] = a[ g + 3 ]; for ( let k = 0; k < 4; k ++ ) { b[ u + k ] = b[ g + k ]; c[ u + k ] = c[ g + k ]; } ao[ to + v ] = ao[ n0 + v ]; if ( s.flex !== old.flex ) b[ u + 3 ] = this._give( [ pos[ t ], pos[ t + 1 ], pos[ t + 2 ] ] );

			}
			const d = to - n0; for ( let i = i0; i < i1; i += 3 ) { const p = m.idx[ i ] + d, q = m.idx[ i + 1 ] + d, r = m.idx[ i + 2 ] + d; if ( flip ) m.tri( p, r, q ); else m.tri( p, q, r ); }

		} );
		return this;

	}
	/** A point of the current coordinates in the rest pose. */
	where( p ) { return apply( this.M, p ); }

	// ---- moving parts

	/**
	 * A part that moves by itself. frame: what it sits on; at: pivot in that frame. kind and what the view does with it:
	 *   'recoil'  { weapon }          slides back along +z when that weapon fires          'hatch'   { axis, open }   swings by \`open\` rad in a wreck
	 *   'wheel'   { wheel: index }    follows phys.wheels and rolls                             'arm'     { wheel, reach }  suspension arm behind that wheel
	 *   'roll'    { side, r }         rolls with a track ( return rollers, idler )             'sprocket' { side }        in mesh with the track
	 *   'sway'    { length, stiff }   antenna: bends by its flex values with speed and wind   'spin'    { axis, channel }  rotors: phys.rotorAngle / tailAngle, or { rpm }
	 *   'surface' { axis, channel, gain }  control surface: angle = gain * phys.surfaces[ channel ]      'slide' { by, channel }  moves along \`by\` with a channel
	 *             mix: { channel: gain, .. } adds further channels to a surface ( flaperons )
	 *   'door'    { axis, open, by, wreck, from, to }   ramp or door for the squad: modelled shut, turned by \`open\` rad and shifted by \`by\` at vehicle.squad.door = 1; wreck 0..1 = how far it falls open in a fire
	 *   'fold'    { axis, angle, by, from, to, hide }   undercarriage leg or its door: modelled as it is with the wheels down, turned by \`angle\` and shifted by \`by\` when they are up; hide = gone once they are up; shut: true = modelled as it is with the wheels up, for a door whose paint has to meet that of the skin
	 *             from .. to ( both kinds ): the part of the whole movement, 0..1, in which this piece moves; default all of it
	 *   'petal'   { axis, open }      flap of a jet nozzle, modelled narrow: turned by \`open\` rad when the nozzle is wide ( idling on the ground, afterburner )
	 *   'blade'   { axis, channel, turn, hinge, cone, droop }   rotor blade, made by kit.blades()
	 *   'part'    { }                 does not move, made by kit.breakable() and kit.piece()
	 * any kind: snaps: [ group, odds ]   gone after the crash of an aircraft, all of a group together
	 */
	bone( name, { frame = 'hull', at = [ 0, 0, 0 ], ...spec } ) { if ( ! this.frames.has( frame ) ) throw new Error( \`\${ this.def.id }: bone "\${ name }" on unknown frame "\${ frame }"\` ); return this._bone( name, { frame, at, ...spec } ); }

	/**
	 * Piece of an aircraft that may be missing after a crash: outer wing, fin, nose cone. fn builds it in the current coordinates; odds 0..1 for a fast impact. Other moving parts share its fate with
	 * \`snaps: [ name, odds ]\` in bone(): the rudder goes with the fin. Close the hole behind it with a dark face. The same name again adds to the piece. Uses one bone.
	 */
	breakable( name, odds, fn ) { const old = this.st.bone; if ( ! this.boneId.has( name ) ) this.bone( name, { frame: this.bones[ old ].frame, kind: 'part', snaps: [ name, odds ] } ); this.st.bone = this.boneId.get( name ); fn( this ); this.st.bone = old; return this; }

	/**
	 * Something the simulation can shoot off: id from def.pieces ( src/sim/vehicles/pieces/<id>.js ). fn builds it in the current coordinates on a bone of its own, as breakable() does; the same id again adds to it.
	 * While it is whole it costs nothing but this bone. o.bones / o.frames hand over what exists already, by name or pattern: moving parts, or a whole frame of the definition with everything on it; then no bone is
	 * needed: kit.piece( 'tail_rotor', { bones: [ 'tail_hub', /^tail_blade/ ] } ). Pieces on other pieces ( \`on\` in the list ) go with them by themselves.
	 */
	piece( id, o, fn ) {

		if ( typeof o === 'function' ) { fn = o; o = {}; } const index = ( this.def.pieces || [] ).findIndex( p => p.id === id ); if ( index < 0 ) throw new Error( \`\${ this.def.id }: no piece "\${ id }" in def.pieces\` );
		const hit = ( list, name ) => ( list || [] ).some( q => q instanceof RegExp ? q.test( name ) : q === name ), take = b => { if ( b.piece !== undefined && b.piece !== index ) throw new Error( \`\${ this.def.id }: bone "\${ b.name }" belongs to two pieces\` ); b.piece = index; };
		for ( const b of this.bones ) if ( hit( o.bones, b.name ) || hit( o.frames, b.frame ) ) take( b );
		if ( ! fn ) return this;
		const old = this.st.bone, name = 'piece:' + id; if ( ! this.boneId.has( name ) ) { this.bone( name, { frame: this.bones[ old ].frame, kind: 'part' } ); take( this.bones[ this.boneId.get( name ) ] ); }
		this.st.bone = this.boneId.get( name ); fn( this ); this.st.bone = old; return this;

	}
	/**
	 * What only shows once a piece is gone ( from = 3 ) or hangs loose ( from = 2 ): the torn end of the skin, ribs, cables, broken brackets. Drawn on the bone that is current: outside piece() it stays on the vehicle, inside
	 * it goes with the piece. Uses one of the 250 removable numbers and no bone. Its shade is fixed, the baked one would be that of the closed skin. See torn().
	 */
	stump( id, fn, from = 3 ) { const index = ( this.def.pieces || [] ).findIndex( p => p.id === id ); if ( index < 0 ) throw new Error( \`\${ this.def.id }: no piece "\${ id }" in def.pieces\` ); const n = this._id(); this.stumps.push( { id: n, piece: index, from } ); this.guests.add( n ); return this.with( { ao: this.st.ao < 0 ? 0.72 : this.st.ao }, () => this._only( n, fn ) ); }
	/** Drawn only if the vehicle carries this option of this slot ( vehicle.loadout, src/sim/loadouts.js ); without a loadout the first option named here for the slot. Several options that look the same: [ 'hellfire_k', 'hellfire_l' ]. Pods, racks, tanks. */
	fit( slot, option, fn ) { const id = this._id(), any = [ option ].flat(); if ( this.fits.some( f => f.slot === slot && f.any[ 0 ] !== any[ 0 ] ) ) this.guests.add( id ); this.fits.push( { id, slot, any } ); const old = this.fitted; this.fitted = [ slot, any ]; this._only( id, fn ); this.fitted = old; return this; }
	/**
	 * One missile or bomb that vanishes when it has been fired. nth: its turn among those of the same weapon in the same option, 0 first, in the order of the muzzles in loadouts.js or, without a slot, in the
	 * definition. Inside fit() it also needs the option; it does not take over the number of the fit, so calls may be nested as they come.
	 */
	store( weapon, nth, fn ) { if ( ! ( this.def.weapons || [] ).some( w => w.id === weapon ) ) throw new Error( \`\${ this.def.id }: no weapon "\${ weapon }"\` ); const id = this._id(), [ slot, any ] = this.fitted || [ null, null ]; if ( slot !== null && this.fits.find( f => f.slot === slot ).any[ 0 ] !== any[ 0 ] ) this.guests.add( id ); this.stores.push( { id, weapon, nth, slot, any, piece: this.bones[ this.st.bone ].piece ?? - 1 } ); return this._only( id, fn ); }

	/**
	 * Shape that keeps the sky off the ground under and beside a vehicle: box of half width hw and half length hl round ( x, z ), from y0 to y1 above the origin of the hull. Without any call the hull of the
	 * definition is taken. For aircraft give fuselage and wings apart. piece: it goes when that piece is gone.
	 */
	shade( [ x, z ], [ hw, hl ], y0, y1, piece = null ) { this.shades.push( { x, z, hw, hl, y0, y1, piece: piece === null ? - 1 : this.def.pieces.findIndex( p => p.id === piece ) } ); return this; }

	/** Afterburner: the view draws its flame from this point aft ( +z ) while phys.afterburner is above 0. at: middle of the lip of the nozzle, d: its inner diameter in m. One call per engine. */
	flame( at, d ) { this.flames.push( { at: apply( this.M, at ), d } ); return this; }

	/** ERA block: disappears when the plate with this id is used up. */
	reactive( plateId, fn ) { if ( ! this.def.armor.some( p => p.id === plateId ) ) throw new Error( \`\${ this.def.id }: no plate "\${ plateId }"\` ); const id = this._id(); this.era.set( plateId, id ); return this._only( id, fn ); }
	/** One of n variants per vehicle, chosen at random: fn( i ) builds variant i; give fewer than n parts to leave some vehicles without. weights are optional; variants with the same key make the same choice ( the number on both sides ). */
	variant( n, fn, weights = null, key = null ) { const first = this.ids + 1; this.options.push( { first, n, weights, key } ); for ( let i = 0; i < n; i ++ ) this._only( this._id(), () => fn( i ) ); return this; }
	/** Part that only a share of the vehicles carries. It throws no baked shade: that would stay behind on the vehicles without it. */
	maybe( share, fn ) { this.guests.add( this.ids + 1 ); return this.variant( 2, i => { if ( i === 0 ) fn( this ); }, [ share, 1 - share ] ); }
	_id() { if ( this.ids >= 250 ) throw new Error( \`\${ this.def.id }: more than 250 removable parts\` ); return ++ this.ids; }
	_only( id, fn ) { const old = this.st; this.st = { ...old, id }; fn( this ); this.st = old; return this; }

	/** Warm spot: vertices within \`r\` of \`at\` ( falling off to nothing over \`fade\` ) take part in the temperature of engine, exhaust, tracks or barrel. Applies to everything in the same frame, also what is built later; \`only( [ x, y, z ] )\`, a share 0..1 of a point in the same coordinates as \`at\`, keeps wings and tails cold that stand near an engine. */
	hot( kind, at, r, fade = 0.4, strength = 1, only = null ) { const M = this.M; this.sources.push( { k: HEAT[ kind ], frame: this.bones[ this.st.bone ].frame, at: apply( M, at ), r, fade, strength, only: only && ( p => { const d = sub( p, [ M[ 9 ], M[ 10 ], M[ 11 ] ] ); return only( [ dot( d, M.slice( 0, 3 ) ), dot( d, M.slice( 3, 6 ) ), dot( d, M.slice( 6, 9 ) ) ] ); } ) } ); return this; }

	// ---- shapes. Common options: mat, bevel ( m ), cell ( m ), smooth ( degrees ), open ( faces left out ), lod ( coarsest level that still has it ), from ( finest )

	/** Calls fn( level ) for every level of detail a part of this size appears in. */
	levels( size, o, fn ) {

		const top = Math.min( o.lod ?? this._lod( size ), this.st.cap ), mesh = this.mesh, level = this.level, st = this.st; if ( o.mat !== undefined ) this.st = { ...st, mat: this._mat( o.mat ) };
		for ( let l = o.from ?? 0; l <= top; l ++ ) { this.level = l; this.mesh = this.lods[ l ]; fn( l ); }
		this.mesh = mesh; this.level = level; this.st = st; return this;

	}
	_lod( size ) { let l = 0; const s = size * this.st.keep; while ( l + 1 < LODS && s >= SMALLEST[ l + 1 ] ) l ++; return l; }
	/** Segments of a circle of radius r at a level of detail. */
	seg( r, l = this.level, least = l > 1 ? 5 : 8 ) { return clamp( Math.ceil( Math.PI / Math.acos( 1 - Math.min( 0.6, ROUND[ l ] / Math.max( r, 1e-4 ) ) ) / 2 ) * 2, least, 48 ); }

	/** Body from polygons [ { v: [ p, .. ], mat? } ]. The base of most others. */
	polys( list, o = {} ) {

		let lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ]; for ( const q of list ) for ( const p of q.v ) { lo = lo.map( ( x, k ) => Math.min( x, p[ k ] ) ); hi = hi.map( ( x, k ) => Math.max( x, p[ k ] ) ); }
		const ext = sub( hi, lo ).sort( ( a, b ) => b - a ), size = Math.sqrt( ext[ 0 ] * ext[ 1 ] ), bevel = o.bevel ?? clamp( ext[ 1 ] * 0.03, 0.002, 0.008 );
		return this.levels( size, o, l => { const st = this.st; shell( list, { bevel: l === 1 && size < 0.6 ? 0 : bevel * BEVEL[ l ], cell: CELL[ l ] * ( o.cell ?? CELL[ 0 ] ) / CELL[ 0 ], smooth: o.smooth ?? 0, begin: list.some( q => q.mat !== undefined ) ? q => { this.st = q.mat !== undefined ? { ...st, mat: this._mat( q.mat ) } : st; } : null }, this.sink ); this.st = st; } );

	}
	/** Bevelled box from corner lo to corner hi. */
	box( lo, hi, o = {} ) { const a = lo.map( ( x, k ) => Math.min( x, hi[ k ] ) ), b = lo.map( ( x, k ) => Math.max( x, hi[ k ] ) ); return this.polys( boxPolys( a, b, o.open ), o ); }
	/** Box given by its middle and its size. */
	block( c, s, o ) { return this.box( mad( c, s, - 0.5 ), mad( c, s, 0.5 ), o ); }
	/** Outline drawn in a plane, pulled along an axis: 'x' outline [ z, y ], 'y' outline [ x, z ], 'z' outline [ x, y ]. */
	prism( axis, outline, a, b, o = {} ) { return this.polys( prismPolys( axis, outline, a, b, o.open ), o ); }
	/** Sheet of thickness t behind a flat polygon ( corners counter-clockwise seen from its front ). */
	plate( v, t, o = {} ) { return this.polys( platePolys( v, t ), o ); }
	/** Two outlines with the same number of corners joined to a body. a and b counter-clockwise seen from outside a. */
	loft( a, b, o = {} ) { const out = [ { v: a }, { v: b.slice().reverse() } ]; for ( let i = 0; i < a.length; i ++ ) { const j = ( i + 1 ) % a.length; out.push( { v: [ a[ j ], a[ i ], b[ i ], b[ j ] ] } ); } return this.polys( flat( out ), o ); }
	/** Bodies straight from the armour plates of the definition that pass test( plate ), in the current frame: what you see is what you hit. */
	armour( test, o = {} ) { const frame = this.bones[ this.st.bone ].frame, list = this.def.armor.filter( p => p.frame === frame && ! p.id.startsWith( 'in_' ) && test( p ) ); if ( ! list.length ) throw new Error( \`\${ this.def.id }: no plates selected in frame \${ frame }\` ); return this.polys( list.map( p => ( { v: p.verts, id: p.id, mat: o.matOf ? o.matOf( p ) : undefined } ) ), { bevel: 0.01, ...o } ); }
	/** Turned part. profile [ [ along, radius ] .. ]; axis 'x' 'y' 'z'. Discs and dishes need face: 1 or -1, the way they look along the axis. */
	lathe( profile, o = {} ) {

		const axis = o.axis ?? 'z', R = Math.max( ...profile.map( p => p[ 1 ] ) ), z = profile.map( p => p[ 0 ] ), L = Math.max( ...z ) - Math.min( ...z ), put = axis === 'z' ? p => p : axis === 'x' ? p => [ p[ 2 ], p[ 0 ], p[ 1 ] ] : p => [ p[ 1 ], p[ 2 ], p[ 0 ] ], S = this.sink;
		return this.levels( Math.max( R * 2, Math.min( L, R * 12 ) * 0.7 ), o, l => lathe( thin( profile, THIN[ l ] ), { seg: o.seg ? Math.max( 4, Math.round( o.seg / [ 1, 1.6, 2.6, 4 ][ l ] ) ) : this.seg( R, l ), crease: o.crease, face: o.face, cell: CELL[ l ] * ( o.cell ?? CELL[ 0 ] * 1.5 ) / CELL[ 0 ], inside: o.inside, from: o.arc?.[ 0 ], to: o.arc?.[ 1 ] }, { v: ( p, n, w, g ) => S.v( put( p ), put( n ), w, g ), t: S.t } ) );

	}
	/** Plain cylinder between two points. */
	rod( a, b, r, o = {} ) { return this.tube( [ a, b ], r, o ); }
	/** Bar, pipe, hose or cable along points; \`round\` rounds the corners with that radius. r may be a function of 0..1. */
	tube( pts, r, o = {} ) {

		const R = typeof r === 'function' ? Math.max( r( 0 ), r( 1 ) ) : r; let L = 0; for ( let i = 1; i < pts.length; i ++ ) L += len( sub( pts[ i ], pts[ i - 1 ] ) );
		return this.levels( Math.sqrt( R * 2 * Math.min( L, 1.2 ) ) * 0.55, o, l => tube( o.round ? bend( pts, o.round, l ? 1 : 3 ) : pts, r, { seg: o.seg ? Math.max( 3, Math.round( o.seg / ( l + 1 ) ) ) : l === 0 ? clamp( this.seg( R, 0 ), 5, 20 ) : l === 1 ? 4 : 3, closed: o.closed, cap: o.cap ?? l < 2, flat: o.flat }, this.sink ) );

	}
	/** Smooth skin through a grid of points given by f( i, j, nu, nv ); outside = along( i ) x along( j ). n: [ nu, nv ] cells at the finest level. */
	skin( f, n, size, o = {} ) { return this.levels( size, o, l => { const k = [ 1, 0.55, 0.32, 0.2 ][ l ], nu = Math.max( o.wrapU ? 3 : 1, Math.round( n[ 0 ] * k ) ), nv = Math.max( o.wrapV ? 4 : 1, Math.round( n[ 1 ] * k ) ), g = []; for ( let i = 0; i < nu + ( o.wrapU ? 0 : 1 ); i ++ ) { g.push( [] ); for ( let j = 0; j < nv + ( o.wrapV ? 0 : 1 ); j ++ ) g[ i ].push( f( i / nu, j / nv ) ); } sheet( g, o, this.sink ); } ); }

	// ---- result

	/** Outermost points of every piece in the rest pose, from level 1, and how far each gives way when it is bent: what it lies on when it has come off. By index of def.pieces, null where the model has nothing of it. */
	_measure() {

		const list = this.def.pieces || []; if ( ! list.length ) return []; const { a, b, pos, n } = this.lods[ 1 ], owner = this.bones.map( b => b.piece ?? - 1 ), torn = new Set( this.stumps.map( s => s.id ) ), dirs = [];
		for ( let k = 0; k < 27; k ++ ) { const d = [ k % 3 - 1, Math.floor( k / 3 ) % 3 - 1, Math.floor( k / 9 ) - 1 ]; if ( d.filter( x => x ).length & 1 ) dirs.push( d ); }          // six faces and eight corners
		const best = list.map( () => [ ...dirs, ...dirs ].map( () => [ - Infinity, null ] ) ), D = dirs.length;          // the second set: the middle of what may bend, a curved sheet lies on that
		for ( let v = 0; v < n; v ++ ) { const p = owner[ a[ v * 4 ] ]; if ( p < 0 || torn.has( a[ v * 4 + 2 ] ) ) continue; const x = pos[ v * 3 ], y = pos[ v * 3 + 1 ], z = pos[ v * 3 + 2 ]; const f = b[ v * 4 + 3 ] / 255, half = f > 0.3 && f < 0.75; dirs.forEach( ( d, i ) => { const s = x * d[ 0 ] + y * d[ 1 ] + z * d[ 2 ], e = [ x, y, z, f * f ]; if ( s > best[ p ][ i ][ 0 ] ) best[ p ][ i ] = [ s, e ]; if ( half && s > best[ p ][ D + i ][ 0 ] ) best[ p ][ D + i ] = [ s, e ]; } ); }
		return best.map( e => e[ 0 ][ 1 ] ? [ ...new Map( e.filter( q => q[ 1 ] ).map( q => [ q[ 1 ].map( x => x.toFixed( 2 ) ).join(), q[ 1 ] ] ) ).values() ] : null );

	}

	/** Applies the warm spots and returns plain data for the view. */
	finish() {

		for ( const m of this.lods ) for ( const s of this.sources ) for ( let i = 0; i < m.n; i ++ ) { const x = m.pos[ i * 3 ] - s.at[ 0 ], y = m.pos[ i * 3 + 1 ] - s.at[ 1 ], z = m.pos[ i * 3 + 2 ] - s.at[ 2 ], d = Math.sqrt( x * x + y * y + z * z ); if ( d > s.r + s.fade || this.bones[ m.a[ i * 4 ] ].frame !== s.frame || m.a[ i * 4 + 3 ] & FLAG.LINK ) continue; const t = clamp( 1 - ( d - s.r ) / s.fade, 0, 1 ), o = i * 4 + s.k; m.c[ o ] = Math.max( m.c[ o ], 255 * s.strength * t * t * ( 3 - 2 * t ) * ( s.only ? s.only( [ m.pos[ i * 3 ], m.pos[ i * 3 + 1 ], m.pos[ i * 3 + 2 ] ] ) : 1 ) ); }
		// a disc belongs to the piece its blades belong to
		for ( const f of this.fans ) f.piece = this.bones[ this.boneId.get( f.name + '_0' ) ]?.piece ?? - 1;
		return { def: this.def, lods: this.lods, bones: this.bones, frames: this.frames, era: this.era, options: this.options, guests: this.guests, tracks: this.tracks, fans: this.fans, shades: this.shades, flames: this.flames, stumps: this.stumps, fits: this.fits, stores: this.stores, parts: this._measure(), triangles: this.lods.map( m => m.i / 3 ) };

	}

}
for ( const k in parts ) ModelKit.prototype[ k ] = function ( ...a ) { parts[ k ]( this, ...a ); return this; };

/** Profile without the points that stick out less than \`tol\`. */
function thin( p, tol ) {

	if ( ! tol || p.length < 3 ) return p; const a = p[ 0 ], b = p[ p.length - 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); let far = tol, at = 0;
	for ( let i = 1; i + 1 < p.length; i ++ ) { const x = p[ i ][ 0 ] - a[ 0 ], y = p[ i ][ 1 ] - a[ 1 ], d = L < 1e-6 ? Math.hypot( x, y ) : Math.abs( x * ( b[ 1 ] - a[ 1 ] ) - y * ( b[ 0 ] - a[ 0 ] ) ) / L; if ( d > far ) { far = d; at = i; } }
	return at ? [ ...thin( p.slice( 0, at + 1 ), tol ), ...thin( p.slice( at ), tol ).slice( 1 ) ] : [ a, b ];

}

/** Quads that are not flat become two triangles. */
function flat( list ) { return list.flatMap( q => { if ( q.v.length !== 4 ) return [ q ]; const n = unit( cross( sub( q.v[ 1 ], q.v[ 0 ] ), sub( q.v[ 2 ], q.v[ 0 ] ) ) ); return Math.abs( dot( n, sub( q.v[ 3 ], q.v[ 0 ] ) ) ) < 1e-4 ? [ q ] : [ { ...q, v: [ q.v[ 0 ], q.v[ 1 ], q.v[ 2 ] ] }, { ...q, v: [ q.v[ 0 ], q.v[ 2 ], q.v[ 3 ] ] } ]; } ); }

export { add, sub, mul, mad, dot, cross, len, unit, side, mix, clamp, wobble };
`;export{e as default};