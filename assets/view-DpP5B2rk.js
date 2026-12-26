var e=`// All vehicles in one draw list. Every frame the CPU poses the vehicles, picks a level of detail by size on screen and fills one table of indirect draws:
// a row per type and level for the picture and for each shadow cascade. One mesh, one material, one vertex buffer.
import { repaint } from './paints.js';
import * as THREE from 'three/webgpu';
import { storage } from 'three/tsl';
import { env } from '../env.js';
import { uAmbientHeat } from '../heat.js';
import { VEHICLES } from '../../sim/vehicles/index.js';
import { LODS } from './kit.js';
import { buildAll, prepare } from './models.js';
import { bakeSurfaces, createVehicleMaterial, createFanMaterial, createPaneMaterial, createShadeMaterial, createFlameMaterial } from './materials.js';
import { SLOT, SLOTS, HOLES, FAN, SHADE, FLAME, WORDS } from './layout.js';
import { createOcclusion, NONE } from './ao.js';
import { Body, EYE } from './body.js';
import { shadeHulls } from '../hull-shade.js';

prepare( Object.values( VEHICLES ) );

const CASCADES = 4, ROW = 5, LINKS = 250, FANS = 48, SHADES = 128, FLAMES = 32;
/** Height in pixels at 1080p below which the next coarser level takes over. */
const SWITCH = [ 520, 190, 62 ], KEEP = 1.12;
const _w = new THREE.Vector3(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();

/** Draws every vehicle of \`world\`. progress( 0..1 ) reports loading; cache = false builds all models anew. Interface: docs/VEHICLE-KIT.md, last section. */
export async function createVehicleViews( core, world, { progress = null, defs = Object.values( VEHICLES ), cache = true } = {} ) {

	const { renderer, scene, camera } = core, t0 = performance.now(), all = await buildAll( defs, progress, cache ), built = performance.now() - t0, T = all.types.size;

	// ---- buffers
	const make = ( n, size, type, Array = Float32Array ) => { const a = new THREE.StorageBufferAttribute( new Array( n * size ), size ); return { a, x: a.array, ro: storage( a, type, n ).toReadOnly(), n }; };
	let boneCount = 0; for ( const m of all.types.values() ) boneCount = Math.max( boneCount, m.bones.length );
	const BONES = SLOTS * Math.min( boneCount, 72 ), STATIC = SLOTS * LINKS * 2;
	const vis = make( SLOTS * ( 1 + CASCADES ), 1, 'uint', Uint32Array ), bones = make( BONES * 2 * 4, 4, 'vec4' ), slots = make( SLOTS * SLOT, 4, 'vec4' ), masks = make( SLOTS * WORDS, 1, 'uint', Uint32Array ), links = make( STATIC + T * LINKS, 4, 'vec4' ), holes = make( SLOTS * HOLES * 2, 4, 'vec4' );
	const paletteAttr = new THREE.StorageBufferAttribute( all.palette.pack(), 4 ), aoAttr = new THREE.StorageBufferAttribute( new Float32Array( all.vertices ).fill( 65535 + 65536 * NONE ), 1 );
	for ( const m of all.types.values() ) if ( m.rest ) { m.restBase = STATIC + m.index * LINKS; links.x.set( m.rest, m.restBase * 4 ); }

	const tex = bakeSurfaces( renderer ), baked = performance.now() - t0 - built;
	const material = createVehicleMaterial( tex, { vis: vis.ro, bones: bones.ro, slots: slots.ro, masks: masks.ro, links: links.ro, holes: holes.ro, palette: storage( paletteAttr, 'vec4', paletteAttr.count ).toReadOnly(), ao: storage( aoAttr, 'float', all.vertices ).toReadOnly() } );

	const geometry = new THREE.InstancedBufferGeometry(), attr = ( name, array, size, norm ) => geometry.setAttribute( name, new THREE.BufferAttribute( array, size, norm ) );
	attr( 'position', all.position, 3, false ); attr( 'normal', all.normal, 4, true ); attr( 'aA', all.a, 4, true ); attr( 'aB', all.b, 4, true ); attr( 'aC', all.c, 4, true ); geometry.setIndex( new THREE.BufferAttribute( all.index, 1 ) ); geometry.instanceCount = 1; geometry.boundingSphere = new THREE.Sphere( new THREE.Vector3(), 1e6 );
	const rows = T * LODS, table = new THREE.IndirectStorageBufferAttribute( new Uint32Array( rows * ( 1 + CASCADES ) * ROW ), ROW );
	for ( let c = 0; c <= CASCADES; c ++ ) for ( const m of all.types.values() ) for ( let l = 0; l < LODS; l ++ ) table.array.set( [ m.draw[ l ].count, 0, m.draw[ l ].start, 0, 0 ], ( c * rows + m.index * LODS + l ) * ROW );
	const lists = Array.from( { length: 1 + CASCADES }, () => [] ); geometry.setIndirect( table, lists[ 0 ] );
	const mesh = new THREE.Mesh( geometry, material ); mesh.name = 'vehicles'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = true; scene.add( mesh );
	mesh.onBeforeShadow = ( r, o, cam, shadowCamera ) => { const i = core.csm.lights.findIndex( l => l.shadow.camera === shadowCamera ); geometry.indirectOffset = lists[ 1 + Math.max( 0, i ) ]; };
	mesh.onAfterShadow = () => { geometry.indirectOffset = lists[ 0 ]; };

	// ---- what one can see through, in the effects pass: ground shade, canopies, rotors at speed
	const fans = make( FANS * FAN, 4, 'vec4' ), shades = make( SHADES * SHADE, 4, 'vec4' ), over = ( name, g, mat, order ) => { const o = new THREE.Mesh( g, mat ); o.name = name; o.frustumCulled = o.matrixAutoUpdate = o.castShadow = o.receiveShadow = o.visible = false; o.renderOrder = order; core.vfxScene.add( o ); return o; };
	const instanced = g => { const i = new THREE.InstancedBufferGeometry().copy( g ); i.instanceCount = 0; return i; }, shadeMesh = over( 'vehicle ground shade', instanced( new THREE.BoxGeometry( 1, 1, 1 ) ), createShadeMaterial( core, shades.ro ), 1 );
	const disc = new THREE.BufferGeometry(), AROUND = 48, OUT = 3; { const p = [], x = []; for ( let i = 0; i <= OUT; i ++ ) for ( let k = 0; k <= AROUND; k ++ ) p.push( i / OUT, k / AROUND, i === OUT ? 1 / Math.cos( Math.PI / AROUND ) : 1 ); for ( let i = 0; i < OUT; i ++ ) for ( let k = 0; k < AROUND; k ++ ) { const a = i * ( AROUND + 1 ) + k, b = a + AROUND + 1; x.push( a, b, a + 1, a + 1, b, b + 1 ); } disc.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); disc.setIndex( x ); }
	const fanMesh = over( 'rotor discs', instanced( disc ), createFanMaterial( core, fans.ro ), 3 );
	const flames = make( FLAMES * FLAME, 4, 'vec4' ), burning = [ ...all.types.values() ].some( m => m.flames.length ), flameMesh = burning ? over( 'burner flames', instanced( new THREE.BoxGeometry( 1, 1, 1 ) ), createFlameMaterial( core, flames.ro ), 4 ) : null; let early = 4;          // the first pictures ( behind the loading bar ) draw one flame of no size: its shader is there before the first afterburner
	const glazed = [ ...all.types.values() ].some( m => m.draw.some( d => d.clear ) ), paneList = []; let paneMesh = null, paneTable = null;
	if ( glazed ) {

		const g = new THREE.InstancedBufferGeometry(); for ( const k of [ 'position', 'normal', 'aA' ] ) g.setAttribute( k, geometry.getAttribute( k ) ); g.setIndex( geometry.index ); g.instanceCount = 1; paneTable = new THREE.IndirectStorageBufferAttribute( new Uint32Array( rows * ROW ), ROW );
		for ( const m of all.types.values() ) for ( let l = 0; l < LODS; l ++ ) paneTable.array.set( [ m.draw[ l ].clear, 0, m.draw[ l ].start + m.draw[ l ].count, 0, 0 ], ( m.index * LODS + l ) * ROW );
		g.setIndirect( paneTable, paneList ); paneMesh = over( 'canopies', g, createPaneMaterial( core, { vis: vis.ro, bones: bones.ro, slots: slots.ro, masks: masks.ro, palette: storage( paletteAttr, 'vec4', paletteAttr.count ).toReadOnly() } ), 2 );

	}
	/** Exposure of a film camera in this light, seconds ( aircraft.md: 1/1000 in the sun, 1/100 under clouds, 1/50 at dusk ); in the shade of a cloud it stays open longer by what the ground there loses, up to 1/100. It follows the light within half a second, so nothing jumps when a cloud passes. */
	let shutter = 0; const luma = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, exposureOf = dt => { const direct = luma( env.u.sunColor.value ) * Math.max( 0, env.u.sunDir.value.y ), open = Math.max( luma( env.u.skyColor.value ), 1e-3 ), sun = THREE.MathUtils.smoothstep( direct, 0.05, 0.8 ), grey = 0.01 * Math.min( 2, Math.max( 1, ( 1.6 / open ) ** 0.3 ) ), clear = 0.001 ** sun * grey ** ( 1 - sun ), want = Math.min( clear * ( direct + open ) / ( direct * env.sunShare + open ), Math.max( clear, 0.01 ) ); shutter = shutter ? shutter * ( want / shutter ) ** ( 1 - Math.exp( - 2 * dt ) ) : want; return shutter; };

	// ---- ambient occlusion
	const t1 = performance.now(), occlusion = createOcclusion( renderer, storage( aoAttr, 'float', all.vertices ), all, geometry.index );
	for ( const m of all.types.values() ) occlusion.run( m, m.def.sprocket ? [ m.def.dims.width / 2 - 0.1, m.def.dims.hullLength / 2 ] : [ 0, 0 ] );
	occlusion.dispose(); const shaded = performance.now() - t1;

	// ---- vehicles
	const bodies = new Map(), free = Array.from( { length: SLOTS }, ( _, i ) => SLOTS - 1 - i ), counts = new Uint32Array( rows * ( 1 + CASCADES ) ), picks = [], stats = { drawn: 0, shadows: 0, draws: 0, lod: [ 0, 0, 0, 0 ], tris: 0, shutter: 0, loadMs: 0, buildMs: built, cpu: 0 };
	let hidden = null, seated = false, half = 0, alpha = 1, seen = - 1;
	const told = new Set(), tell = ( key, text ) => { if ( ! told.has( key ) ) { told.add( key ); console.warn( 'vehicles: ' + text ); } return null; };
	// more vehicles than slots: the nearest one without a slot gets that of the farthest, see the end of update()
	let waiting = null, next = null;
	function get( v ) {

		let b = bodies.get( v.id ); if ( b ) return b; const model = all.types.get( v.def.id ); if ( ! model ) return tell( v.def.id, \`type "\${ v.def.id }" was not loaded, it is not drawn.\` );
		if ( ! free.length || next !== null && next !== v.id && free.length < 2 ) { tell( 'full', \`more than \${ SLOTS }, the farthest are not drawn.\` ); if ( ! waiting || v.pos.distanceToSquared( camera.position ) < waiting.pos.distanceToSquared( camera.position ) ) waiting = v; return null; }
		if ( next === v.id ) next = null; b = new Body( v, model, free.pop(), world ); bodies.set( v.id, b ); return b;

	}
	const drop = b => { b.release(); free.push( b.slot ); bodies.delete( b.id ); };

	const off = [];
	const on = ( name, f ) => { if ( world.bus ) off.push( world.bus.on( name, f ) ); };
	on( 'fire', e => { const v = e.shooter, b = v && bodies.get( v.id ?? v ); if ( b ) b.fired( e ); } );
	on( 'turretBlown', e => { const v = e.vehicle, b = v && get( v ); if ( b ) b.blow( e ); } );
	on( 'crash', e => { const v = e.vehicle, b = v && v.def.air && ( e.speed > 9 || v.destroyed ) && get( v ); if ( b ) b.smash(); } );
	on( 'piece', e => { const v = e.vehicle, b = v && e.state > 0 && get( v ); if ( b ) b.piece( e ); } );
	on( 'cookoff', e => { const v = e.vehicle, b = v && get( v ); if ( b && e.pos ) b.lit( e.pos ); } );

	// ---- culling
	const cen = Array.from( { length: CASCADES }, () => new THREE.Vector4( 0, 0, 0, - 1 ) );
	function cascades() {

		const csm = core.csm, q = core.quality, n = q.cascades, far = Math.min( camera.far, q.shadowFar ), t = Math.tan( camera.fov * Math.PI / 360 ), k = t * t * ( 1 + camera.aspect * camera.aspect ); camera.getWorldDirection( _w );
		for ( let i = 0; i < CASCADES; i ++ ) { if ( i >= n || ! csm.breaks || csm.breaks.length < n ) { cen[ i ].w = - 1; continue; } let a = i ? csm.breaks[ i - 1 ] * far : camera.near, b = csm.breaks[ i ] * far; a *= 0.86; b *= 1.12; const m = Math.min( b, ( a + b ) * 0.5 * ( 1 + k ) ), r = Math.sqrt( ( b - m ) * ( b - m ) + b * b * k ); cen[ i ].set( camera.position.x + _w.x * m, camera.position.y + _w.y * m, camera.position.z + _w.z * m, r ); }

	}
	/** Can the shadow of this sphere fall into cascade i? */
	const casts = ( i, p, r, high ) => { const s = cen[ i ]; if ( s.w < 0 ) return false; const L = env.u.sunDir.value, x = p.x - s.x, y = p.y - s.y, z = p.z - s.z, al = x * L.x + y * L.y + z * L.z, R = s.w + r; if ( al < - R || al > R + ( r * 2 + high ) / Math.max( 0.04, L.y ) ) return false; const u = x - L.x * al, v = y - L.y * al, w = z - L.z * al; return u * u + v * v + w * w < R * R; };

	const views = {
		stats, mesh, material, overlays: { fans: fanMesh, shades: shadeMesh, canopies: paneMesh, flames: flameMesh }, types: all.types, bodies, switches: SWITCH,

		update( dt, w = world, a = 1 ) {

			const start = performance.now(); alpha = a; half ^= 1; seen ++;
			camera.updateMatrixWorld(); _f.setFromProjectionMatrix( _m.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ), renderer.coordinateSystem, camera.reversedDepth );
			EYE.pos.copy( camera.position ); EYE.frustum = _f; cascades(); counts.fill( 0 ); picks.length = 0;
			const px = 540 / Math.tan( camera.fov * Math.PI / 360 ); let bone = half * BONES * 4, link = half * SLOTS * LINKS, boneEnd = bone, linkEnd = link; const boneTop = ( half + 1 ) * BONES * 4;
			const open = stats.shutter = exposureOf( dt ); let nFans = 0, nShades = 0, nFlames = 0;
			stats.drawn = stats.shadows = stats.tris = 0; stats.lod.fill( 0 );

			for ( const v of w.vehicles ) {

				const b = get( v ); if ( ! b ) continue; b.stamp = seen; b.pose( a ); b.animate( dt ); if ( w.you?.out?.vehicle === v.id ) b._wayOut( w.you.out ); else if ( b.aside ) b._wayOut( null );
				_s.center.copy( b.pos ); _s.center.y += 1; _s.radius = b.model.radius + 0.4; let dist = Math.max( 0.5, camera.position.distanceTo( _s.center ) );
				// a piece that lies nearer than its vehicle decides how finely both are drawn
				for ( const f of b.flying ) dist = Math.min( dist, Math.max( 0.5, camera.position.distanceTo( f.at ) ) );
				// the camera sits in its sight: of the vehicle itself nothing is drawn, but what was shot off it lies about like anything else
				b.only = v.id === hidden && ! seated; const size = b.model.radius * 1.1 * px / dist, inside = ( ! b.only && _f.intersectsSphere( _s ) || b.reachesInto( _f ) ) && size > 0.7;
				let lod = b.lod; while ( lod > 0 && size > SWITCH[ lod - 1 ] * KEEP ) lod --; while ( lod < LODS - 1 && size < SWITCH[ lod ] ) lod ++; b.lod = lod;
				let mask = 0; for ( let i = 0; i < CASCADES; i ++ ) if ( size > 2.2 && ( casts( i, _s.center, _s.radius, 8 ) || b.flying.some( f => casts( i, f.at, f.reach, 4 ) ) ) ) mask |= 1 << i;
				// a flame is as long as the aircraft and may be in the picture without it
				if ( b.burner > 0.02 && b.model.flames.length && nFlames + b.model.flames.length <= FLAMES && size > 1.5 ) { _s.radius *= 3; if ( _f.intersectsSphere( _s ) ) nFlames += b.writeFlames( flames.x, nFlames * FLAME * 4 ); _s.radius /= 3; }
				if ( ! inside && ! mask ) { b.base = - 1; b.linkBase = - 1; continue; }

				if ( inside && ! b.only && b.model.fans.length && nFans + b.model.fans.length <= FANS && size > 6 ) nFans += b.writeFans( fans.x, nFans * FAN * 4, open ); else b.spinning = false;
				if ( inside && ! b.only && size > 24 && nShades + b.model.shades.length <= SHADES ) nShades += b.writeShades( shades.x, nShades * SHADE * 4 );
				// pose of all moving parts
				const base = bone / 4, n = b.model.bones.length; if ( bone + n * 4 > boneTop ) continue; b.writeBones( bones.x, bone * 4, lod );
				// the player sits in it: its own tub, pilot and canopy fold to nothing, src/render/cockpit draws the inside
				if ( seated && v.id === hidden ) for ( let i = 0; i < n; i ++ ) { const q = b.model.bones[ i ]; if ( q.name.startsWith( 'pit' ) && ! ( q.piece >= 0 && v.pieces?.[ q.piece ]?.state >= 2 ) ) bones.x.fill( 0, ( bone + i * 4 ) * 4, ( bone + i * 4 + 3 ) * 4 ); } bone += n * 4;          // a canopy that hangs or was shot off is seen outside
				let lb = - 1; if ( b.model.tracks ) { if ( lod < 2 || b.broken ) { lb = link; b.writeLinks( links.x, link * 4, a ); link += b.model.tracks.count * 2; } else lb = b.model.restBase; }
				b.writeSlot( slots.x, b.slot * SLOT * 4, base, lb, lod, uAmbientHeat.value ); b.base = base; b.linkBase = lb; picks.push( b );
				const m = b.model.index * LODS; b.row = inside ? m + lod : - 1; if ( inside ) { counts[ b.row ] ++; stats.lod[ lod ] ++; stats.drawn ++; stats.tris += b.model.draw[ lod ].tris; }
				b.mask = mask; b.shadowRow = m; b.shadowLod = Math.min( LODS - 1, Math.max( 1, lod + ( dist > 60 ? 1 : 0 ) ) );
				for ( let i = 0; i < CASCADES; i ++ ) if ( mask & 1 << i ) { counts[ ( i + 1 ) * rows + m + Math.min( LODS - 1, b.shadowLod + ( i > 1 ? 1 : 0 ) ) ] ++; stats.shadows ++; }

				if ( b.maskDirty ) { b.maskDirty = false; masks.x.set( b.hidden, b.slot * WORDS ); masks.a.addUpdateRange( b.slot * WORDS, WORDS ); masks.a.needsUpdate = true; }
				if ( b.holesDirty ) { b.holesDirty = false; const o = b.slot * HOLES * 8, k = b.writeHoles( holes.x, o ); if ( k ) { holes.a.addUpdateRange( o, k * 8 ); holes.a.needsUpdate = true; } }

			}
			for ( const b of bodies.values() ) if ( b.stamp !== seen ) drop( b ); shadeHulls( bodies, camera, w.terrain );
			if ( waiting && ! free.length ) { let far = null, d = waiting.pos.distanceToSquared( camera.position ) * 1.5; for ( const b of bodies.values() ) { const e = b.pos.distanceToSquared( camera.position ); if ( e > d ) { d = e; far = b; } } if ( far ) { drop( far ); next = waiting.id; } }
			waiting = null;
			boneEnd = bone; linkEnd = link;

			// lists: rows in order, instances of a row next to each other
			for ( let c = 0, o = 0; c <= CASCADES; c ++ ) { const list = lists[ c ]; list.length = 0; o = c * SLOTS; for ( let r = 0; r < rows; r ++ ) { const k = c * rows + r, n = counts[ k ], t = k * ROW; table.array[ t + 1 ] = n; table.array[ t + 4 ] = o; if ( n ) list.push( t * 4 ); counts[ k ] = o; o += n; } }
				stats.draws = 0; for ( const list of lists ) stats.draws += list.length;
			if ( glazed ) { paneList.length = 0; for ( let r = 0; r < rows; r ++ ) { const t = r * ROW, n = paneTable.array[ t ] ? table.array[ t + 1 ] : 0; paneTable.array[ t + 1 ] = n; paneTable.array[ t + 4 ] = table.array[ t + 4 ]; if ( n ) paneList.push( t * 4 ); } paneTable.needsUpdate = true; paneMesh.geometry.indirectOffset = paneList; paneMesh.visible = paneList.length > 0; stats.draws += paneList.length; }
			fanMesh.visible = nFans > 0; fanMesh.geometry.instanceCount = nFans; if ( nFans ) { fans.a.needsUpdate = true; stats.draws ++; } shadeMesh.visible = nShades > 0; shadeMesh.geometry.instanceCount = nShades; if ( nShades ) { shades.a.needsUpdate = true; stats.draws ++; }
			if ( burning ) { const n = nFlames || ( early > 0 ? 1 : 0 ); early --; flameMesh.visible = n > 0; flameMesh.geometry.instanceCount = n; if ( nFlames ) { flames.a.needsUpdate = true; stats.draws ++; } }
			for ( const b of picks ) { if ( b.row >= 0 ) vis.x[ counts[ b.row ] ++ ] = b.slot; for ( let i = 0; i < CASCADES; i ++ ) if ( b.mask & 1 << i ) vis.x[ counts[ ( i + 1 ) * rows + b.shadowRow + Math.min( LODS - 1, b.shadowLod + ( i > 1 ? 1 : 0 ) ) ] ++ ] = b.slot; }
			geometry.indirectOffset = lists[ 0 ]; table.needsUpdate = true; vis.a.needsUpdate = true; slots.a.needsUpdate = true;
			const b0 = half * BONES * 4; if ( boneEnd > b0 ) { bones.a.clearUpdateRanges(); bones.a.addUpdateRange( b0 * 4, ( boneEnd - b0 ) * 4 ); bones.a.needsUpdate = true; }
			const l0 = half * SLOTS * LINKS; if ( linkEnd > l0 ) { links.a.clearUpdateRanges(); links.a.addUpdateRange( l0 * 4, ( linkEnd - l0 ) * 4 ); links.a.needsUpdate = true; }
			mesh.visible = picks.length > 0; stats.cpu += ( performance.now() - start - stats.cpu ) * 0.05;

		},

		/** World matrix of a vehicle frame: 'hull', a turret id or '<turret>_gun', interpolated by \`a\` ( default: that of the last update ). Same result as vehicleFrameMatrix() of the simulation for the interpolated pose. */
		frameMatrix( id, frame, out, a = alpha ) { const v = world.getEntity ? world.getEntity( id ) : null, b = v && get( v ); return b ? b.frameMatrix( frame, out, a ) : out.identity(); },
		/** Do not draw this vehicle in the picture: the camera sits in its sight. Its shadow stays, and so do pieces that were shot off it. null = draw all. seat: draw it, but without the parts on its bone 'pit', because the camera sits in a cockpit of its own. */
		setHidden( id, seat = false ) { hidden = id; seated = seat; },
		/** The paints chosen, as in the setting 'loadout' ( paints.js ). All vehicles of a type wear the same. */
		setPaints( picks ) { paletteAttr.array.set( all.palette.pack( repaint( all.palette.rows, picks ) ) ); paletteAttr.needsUpdate = true; },
		/** After the first pictures: the geometry lies on the graphics card and nobody changes it, so the copy in the page can go, 260 MB. For phones. */
		slim() { for ( const a of [ ...Object.values( geometry.attributes ), geometry.index ] ) a.array = new a.array.constructor( 0 ); for ( const k of [ 'position', 'normal', 'a', 'b', 'c', 'index', 'at', 'up' ] ) all[ k ] = null; },
		/** Baked surfaces { relief, fields, camo }, for materials that want the same ones. */
		textures: tex,
		dispose() { for ( const f of off ) if ( typeof f === 'function' ) f(); for ( const o of [ mesh, fanMesh, shadeMesh, paneMesh, flameMesh ] ) if ( o ) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } tex.dispose(); for ( const b of bodies.values() ) b.release(); bodies.clear(); EYE.frustum = null; }
	};
	stats.loadMs = performance.now() - t0; stats.bakeMs = baked; stats.stored = all.stored; stats.aoMs = shaded; stats.vertices = all.vertices; stats.bytes = all.vertices * 32 + all.indices * 4;
	return views;

}
`;export{e as default};