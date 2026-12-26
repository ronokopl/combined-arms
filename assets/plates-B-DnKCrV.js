var e=`// Paint schemes of all vehicles, and the model of every type that has none of its own yet: its armour plates, bevelled, on real running gear.
import { clamp } from './geometry.js';
import { TEX } from './kit.js';

const NATO = { color: [ 78, 84, 64 ], camo: { size: 1.7, a: [ 42, 42, 39 ], shareA: 0.26, b: [ 84, 66, 55 ], shareB: 0.27, hard: 1 }, under: [ 92, 84, 70 ] };
/** US desert tan over dark green primer, and the green that spare parts of US vehicles keep. */
const TAN = { color: [ 162, 145, 120 ], nir: 0.4, under: [ 82, 84, 66 ] }, SPARES = { from: 'paint', color: [ 70, 76, 58 ], nir: 0.2, dirt: 0.55, under: [ 74, 66, 58 ] };
/** Changes to the shared surfaces, by vehicle: docs/reference/ground-vehicles.md section 5, aircraft.md section 4. */
export const SCHEME = {
	m1a2: { paint: TAN, kit: SPARES },
	leo2a6: { paint: NATO }, gepard: { paint: NATO },
	m2a3: { paint: { ...TAN, chip: 0.65 }, kit: { ...SPARES, chip: 0.65 } },          // US tan like the Abrams, less worn, as in m2a3.js
	t90m: { paint: { color: [ 74, 79, 60 ], camo: { size: 1.5, a: [ 112, 104, 78 ], shareA: 0.24, hard: 0.8 } } },
	t72b3: { paint: { color: [ 72, 79, 66 ] } },
	bmp3: { paint: { color: [ 68, 75, 64 ] } },
	bmpt: { paint: { color: [ 66, 74, 55 ] } },
	cv90: { paint: { color: [ 58, 72, 50 ], camo: { size: 1.5, a: [ 106, 128, 78 ], shareA: 0.5, b: [ 38, 41, 42 ], shareB: 0.24, hard: 1, seed: 3 } } },
	tunguska: { paint: { color: [ 66, 81, 69 ] } },
	bmp2: { paint: { color: [ 74, 82, 68 ] } },
	ah64d: { paint: { color: [ 76, 75, 63 ], rough: 0.82, tex: TEX.SKIN, tile: 1.45, bump: 1, grain: 0.95, chip: 0.4, dirt: 0.6, under: [ 128, 122, 84 ] } },
	// special forces paint: matt, almost black, worn to a dull grey where the crew climbs
	ah6m: { paint: { color: [ 40, 41, 38 ], rough: 0.86, tex: TEX.SKIN, tile: 1.45, bump: 1, grain: 0.7, chip: 0.25, dirt: 0.4, under: [ 104, 106, 100 ] } },
	mi28n: { paint: { color: [ 78, 85, 67 ], rough: 0.8, tex: TEX.SKIN, tile: 1.45, bump: 1, dirt: 0.6, chip: 0.4, grain: 0.8, under: [ 128, 122, 84 ], camo: { size: 2.5, a: [ 134, 127, 97 ], shareA: 0.46, hard: 0.8, seed: 5 } } },
	mi24v: { paint: { color: [ 88, 99, 70 ], rough: 0.8, tex: TEX.SKIN, tile: 1.45, bump: 1, dirt: 0.6, chip: 0.4, grain: 0.8, under: [ 128, 122, 84 ], camo: { size: 2.6, a: [ 150, 138, 104 ], shareA: 0.45, hard: 0.8, seed: 7 } } },
	ka52: { paint: { color: [ 82, 93, 72 ], rough: 0.8, tex: TEX.SKIN, tile: 1.45, bump: 1, dirt: 0.45, chip: 0.35, grain: 0.8, under: [ 128, 122, 84 ], camo: { size: 2.7, a: [ 108, 95, 74 ], shareA: 0.38, hard: 0.85, seed: 11 } } },
	a10c: { paint: { color: [ 128, 132, 134 ], rough: 0.74, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.4, chip: 0.35, grain: 0.8, under: [ 138, 132, 96 ], camo: { size: 3, a: [ 104, 109, 113 ], shareA: 0.45, hard: 0.5 } } },
	f16c: { paint: { color: [ 122, 129, 134 ], rough: 0.76, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.22, chip: 0.25, grain: 0.75, under: [ 138, 132, 96 ] } },
	f15e: { paint: { color: [ 88, 93, 97 ], rough: 0.78, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.3, chip: 0.3, grain: 0.8, under: [ 138, 132, 96 ] } },
	su25: { paint: { color: [ 100, 110, 82 ], rough: 0.74, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.5, chip: 0.4, grain: 0.8, under: [ 120, 128, 104 ], camo: { size: 2.6, a: [ 152, 136, 114 ], shareA: 0.32, b: [ 92, 74, 60 ], shareB: 0.2, hard: 0.8 } } },
	su25sm3: { paint: { color: [ 82, 92, 74 ], rough: 0.74, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.3, chip: 0.4, grain: 0.8, under: [ 165, 178, 186 ], camo: { size: 2.6, a: [ 128, 120, 108 ], shareA: 0.32, b: [ 92, 74, 60 ], shareB: 0.2, hard: 0.8 } } },
	su27: { paint: { color: [ 122, 148, 163 ], rough: 0.68, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.3, chip: 0.3, grain: 0.8, under: [ 120, 128, 104 ], camo: { size: 3.4, a: [ 84, 113, 138 ], shareA: 0.32, b: [ 158, 169, 174 ], shareB: 0.24, stretch: [ 1, 1.6, 1 ], hard: 0.75, seed: 5 } } },
	su34: { paint: { color: [ 62, 118, 142 ], rough: 0.66, tex: TEX.SKIN, tile: 1.92, bump: 1, dirt: 0.32, chip: 0.3, grain: 0.8, under: [ 120, 128, 104 ], camo: { size: 4.6, a: [ 122, 168, 190 ], shareA: 0.42, stretch: [ 1, 1.6, 1 ], hard: 0.8, seed: 9 } } }
};

/** Give a kit the surfaces of its type. Call it first in every build(). */
export function applyScheme( def, kit ) { const s = SCHEME[ def.id ] || SCHEME.t72b3; for ( const name in s ) kit.surface( name, s[ name ] ); return kit; }

/** Teeth of the drive wheel that suit the definition's radius and link pitch. */
export const teethOf = def => Math.round( 2 * Math.PI * def.sprocket[ 0 ].r / def.dims.trackPitch );

export function build( def, kit ) {

	applyScheme( def, kit );
	const air = !! def.air, plates = def.armor.filter( p => ! p.id.startsWith( 'in_' ) && ! p.id.includes( 'port' ) );
	for ( const [ frame ] of kit.frames ) {

		const list = plates.filter( p => p.frame === frame && ! p.era ); if ( ! list.length ) continue;
		// plates are open sheets: the back is drawn as well
		kit.on( frame, () => { const o = { bevel: air ? 0 : 0.008, cell: 0.3, smooth: air ? 38 : 24, lod: 3 }; kit.polys( list.map( p => ( { v: p.verts } ) ), o ); kit.with( { mat: 'dark' }, () => kit.polys( list.map( p => ( { v: p.verts.slice().reverse() } ) ), { bevel: 0, cell: 0, lod: 2 } ) ); } );

	}
	for ( const p of plates ) if ( p.era ) kit.on( p.frame, () => kit.reactive( p.id, () => kit.plate( p.verts, 0.05, { lod: 3 } ) ) );

	if ( def.sprocket ) {

		const teeth = teethOf( def ), d = def.dims; kit.runningGear( { teeth } );
		kit.track( { teeth, thick: Math.min( 0.07, d.trackThickness ), link: () => kit.plainLink( { width: d.trackWidth, pitch: d.trackPitch, thick: Math.min( 0.07, d.trackThickness ), pad: def.side !== 'red' && d.trackWidth > 0.4 } ) } );

	} else for ( const w of def.wheels || [] ) { const name = \`gear_\${ def.wheels.indexOf( w ) }\`; kit.bone( name, { kind: 'gear', at: [ w.x, w.y, w.z ], fixed: def.class === 'heli' } ); kit.on( name, () => kit.gearLeg( [ w.x * 0.86, w.y + Math.max( 0.7, w.r * 2.4 ), w.z ], [ w.x, w.y, w.z ], w.r, w.r * 0.75, { mat: 'paint' } ) ); }

	// tubes from the trunnion to the muzzle of every weapon in a turret
	for ( const w of def.weapons || [] ) {

		const frame = w.turret && w.turret !== 'hull' ? w.turret + '_gun' : null, m = w.muzzles?.[ 0 ]; if ( ! frame || ! kit.frames.has( frame ) || ! m ) continue; const L = - m[ 2 ], r = L > 3.5 ? 0.088 : L > 1.6 ? 0.034 : 0.014; if ( L < 0.3 ) continue;
		const name = \`barrel_\${ w.id }\`; kit.bone( name, { frame, kind: 'recoil', weapon: w.id, stroke: r * 2.4 } );
		kit.on( name, () => kit.at( [ m[ 0 ], m[ 1 ], 0 ], () => kit.with( { mat: r > 0.02 ? 'paint' : 'dark', heat: { barrel: 1 } }, () => kit.barrel( [ [ - 0.2, r * 1.5 ], [ - L * 0.3, r * 1.4 ], [ - L * 0.5, r * 1.1 ], [ - L, r ] ], r * 0.7 ) ) ) );

	}

	if ( def.class === 'heli' ) {

		const a = def.air, tail = def.modules.find( m => m.id === 'tail_rotor' )?.c ?? [ 0.4, 1, a.tailArm ];
		kit.bone( 'rotor', { kind: 'spin', axis: [ 0, 1, 0 ], channel: 'rotorAngle', at: [ 0, a.hub, 0 ] } ); kit.on( 'rotor', () => kit.at( [ 0, a.hub, 0 ], () => kit.rotor( { blades: a.blades, radius: a.radius, chord: a.chord } ) ) );
		kit.bone( 'tail_rotor', { kind: 'spin', axis: [ 1, 0, 0 ], channel: 'tailAngle', at: tail } ); kit.on( 'tail_rotor', () => kit.at( tail, { roll: - Math.PI / 2 }, () => kit.rotor( { blades: 4, radius: a.tailRadius, chord: a.chord * 0.45, root: 0.22 } ) ) );

	}

	for ( const m of def.modules || [] ) if ( m.type === 'engine' ) { const c = m.c; kit.hot( 'engine', [ c[ 0 ], c[ 1 ] + 0.5, c[ 2 ] ], 0.9, 0.9, 0.5 ); kit.hot( 'exhaust', air ? [ c[ 0 ], c[ 1 ], c[ 2 ] + 1.6 ] : [ clamp( c[ 0 ], - 1, 1 ), c[ 1 ], c[ 2 ] + Math.sign( c[ 2 ] ) * 1.6 ], 0.3, 0.4 ); }

}
`;export{e as default};