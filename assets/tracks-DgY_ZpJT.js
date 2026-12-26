var e=`// Track belts. Pure JS, two-dimensional: every belt lives in the vertical plane of its road wheels, y up and z to the rear, hull frame.
//
// The belt runs in link order along the ground towards the front ( -z ), up round the front wheel, back over the rollers and down round the rear one,
// so "outside" is always on the left hand of the running direction. A link is written as [ y, z, c, s ]: its middle and
// the direction of its local +z axis ( z = c, y = s ); its local +y axis then points out of the loop.

const TAU = Math.PI * 2;

/** Circles a belt runs round, in running order, taken from the definition. R = distance of the pins from the centre. */
export function gearOf( def, side, spec ) {

	const own = list => ( list || [] ).map( ( w, i ) => ( { ...w, i } ) ).filter( w => Math.sign( w.x ) === side ), h = spec.thick / 2, pitchR = spec.teeth * spec.pitch / TAU;
	const wheels = own( def.wheels ).sort( ( a, b ) => b.z - a.z ).map( w => ( { kind: 'wheel', i: w.i, y: w.y, z: w.z, R: ( w.tyre ?? w.r ) + h } ) );
	const sprocket = own( def.sprocket ).map( w => ( { kind: 'sprocket', y: w.y, z: w.z, R: pitchR } ) )[ 0 ], idler = own( def.idler ).map( w => ( { kind: 'idler', y: w.y, z: w.z, R: w.r + h } ) )[ 0 ];
	const [ rear, front ] = sprocket.z > idler.z ? [ sprocket, idler ] : [ idler, sprocket ], rollers = own( def.returnRollers ).sort( ( a, b ) => a.z - b.z ).map( w => ( { kind: 'roller', y: w.y, z: w.z, R: w.r + h } ) );
	return [ rear, ...wheels, front, ...rollers ];

}

/** One belt that follows its wheels. */
export class Belt {

	constructor( def, side, spec ) {

		this.spec = spec; this.gear = gearOf( def, side, spec ); this.pz = new Float64Array( 512 ); this.py = new Float64Array( 512 ); this.ps = new Float64Array( 512 ); this.n = 0; this.arc = 0; this.angle = 0; this.rest = this.gear.map( g => g.y );
		if ( ! spec.count ) { this._path( 0 ); spec.count = Math.ceil( this.total / spec.pitch ); }

	}

	_put( z, y ) { const n = this.n ++; this.pz[ n ] = z; this.py[ n ] = y; this.ps[ n ] = n ? this.ps[ n - 1 ] + Math.hypot( z - this.pz[ n - 1 ], y - this.py[ n - 1 ] ) : 0; }

	/** Polyline round the gear. sag: droop of a span = sag * length^2. */
	_path( sag ) {

		const G = this.gear, m = G.length; this.n = 0; this.cubes = 0;
		const dir = this._dir ??= new Float64Array( m );
		for ( let i = 0; i < m; i ++ ) { const a = G[ i ], b = G[ ( i + 1 ) % m ], dz = b.z - a.z, dy = b.y - a.y, L = Math.hypot( dz, dy ); dir[ i ] = Math.atan2( dy, dz ) + Math.asin( Math.max( - 1, Math.min( 1, ( b.R - a.R ) / L ) ) ); }
		for ( let i = 0; i < m; i ++ ) {

			const g = G[ i ], from = dir[ ( i + m - 1 ) % m ]; let turn = ( from - dir[ i ] ) % TAU; if ( turn < 0 ) turn += TAU; const concave = turn > 4.4; if ( concave ) turn -= TAU;
			if ( g.kind === 'sprocket' ) { this.arc = this.n ? this.ps[ this.n - 1 ] + Math.hypot( g.z + Math.cos( from + Math.PI / 2 ) * g.R - this.pz[ this.n - 1 ], g.y + Math.sin( from + Math.PI / 2 ) * g.R - this.py[ this.n - 1 ] ) : 0; this.angle = from + Math.PI / 2; this.pitchR = g.R; }
			if ( concave || turn < 0.02 ) { const t = from - turn / 2 + Math.PI / 2; this._put( g.z + Math.cos( t ) * g.R, g.y + Math.sin( t ) * g.R ); } else { const k = Math.max( 1, Math.ceil( turn / 0.2 ) ); for ( let j = 0; j <= k; j ++ ) { const t = from - turn * j / k + Math.PI / 2; this._put( g.z + Math.cos( t ) * g.R, g.y + Math.sin( t ) * g.R ); } }
			// the way to the next circle: upper spans hang
			if ( Math.cos( dir[ i ] ) > 0.5 ) { const b = G[ ( i + 1 ) % m ], t = dir[ i ] + Math.PI / 2, z0 = this.pz[ this.n - 1 ], y0 = this.py[ this.n - 1 ], z1 = b.z + Math.cos( t ) * b.R, y1 = b.y + Math.sin( t ) * b.R, L = Math.hypot( z1 - z0, y1 - y0 ), h = Math.min( 0.3, sag * L * L ); this.cubes += L * L * L; for ( let j = 1; j < 8; j ++ ) { const u = j / 8; this._put( z0 + ( z1 - z0 ) * u, y0 + ( y1 - y0 ) * u - 4 * h * u * ( 1 - u ) ); } }

		}

		this._put( this.pz[ 0 ], this.py[ 0 ] ); this.total = this.ps[ this.n - 1 ]; return this.total;

	}

	/** Place all links. wheels: phys.wheels or null for the rest pose; travel: distance the belt has run, + = forwards. Writes 4 floats per link from \`o\`. */
	solve( wheels, travel, out, o ) {

		const G = this.gear, { count, pitch } = this.spec; for ( let i = 0; i < G.length; i ++ ) if ( G[ i ].kind === 'wheel' ) G[ i ].y = wheels && wheels[ G[ i ].i ] ? wheels[ G[ i ].i ].y : this.rest[ i ];
		const spare = count * pitch - this._path( 0 ); if ( spare > 0.002 ) this._path( Math.sqrt( 3 * spare / ( 8 * Math.max( 1e-3, this.cubes ) ) ) );
		const q = this.total / count, N = this.n, { pz, py, ps } = this; let s = ( - travel % this.total + this.total ) % this.total, k = 1; while ( ps[ k ] < s ) k ++;
		const at = () => { while ( ps[ k ] < s && k < N - 1 ) k ++; const l = ps[ k ] - ps[ k - 1 ], t = l > 0 ? ( s - ps[ k - 1 ] ) / l : 0; this._z = pz[ k - 1 ] + ( pz[ k ] - pz[ k - 1 ] ) * t; this._y = py[ k - 1 ] + ( py[ k ] - py[ k - 1 ] ) * t; };
		at(); let z0 = this._z, y0 = this._y;
		for ( let i = 0; i < count; i ++, o += 4 ) { s += q; if ( s >= this.total ) { s -= this.total; k = 1; } at(); const z1 = this._z, y1 = this._y, dz = z1 - z0, dy = y1 - y0, l = Math.hypot( dz, dy ) || 1; out[ o ] = ( y0 + y1 ) / 2; out[ o + 1 ] = ( z0 + z1 ) / 2; out[ o + 2 ] = dz / l; out[ o + 3 ] = dy / l; z0 = z1; y0 = y1; }
		// turn of the sprocket ( about +x ) that puts its gaps under the pins, continuous with the distance run
		const first = Math.ceil( ( this.arc + travel ) / q ) * q - travel - this.arc, pin = this.angle - first / this.pitchR, step = TAU / this.spec.teeth, roll = - travel / this.pitchR; let d = ( - pin + step / 2 - roll ) % step; if ( d > step / 2 ) d -= step; if ( d < - step / 2 ) d += step;
		this.roll = roll + d; return this;

	}

}

/** A belt that came off: a chain of pins falling on the ground, over the wheels it still touches. Freezes when it lies still. */
export class LooseBelt {

	/** links: 4 floats per link as written by Belt.solve(); cut: index of the link that failed; drag: speed ( m/s, + = rearwards ) the upper run still has. */
	constructor( gear, spec, links, o, cut, drag = 2.2 ) {

		const n = this.n = spec.count; this.gear = gear; this.pitch = spec.pitch; this.first = cut; this.z = new Float64Array( n + 1 ); this.y = new Float64Array( n + 1 ); this.oz = new Float64Array( n + 1 ); this.oy = new Float64Array( n + 1 ); this.age = 0; this.still = false; this.drag = drag;
		const h = spec.pitch / 2, axle = gear[ 0 ].y; for ( let i = 0; i <= n; i ++ ) { const k = o + ( ( cut + Math.min( i, n - 1 ) ) % n ) * 4, e = i === n ? 1 : - 1; this.y[ i ] = links[ k ] + links[ k + 3 ] * h * e; this.z[ i ] = links[ k + 1 ] + links[ k + 2 ] * h * e; }
		for ( let i = 0; i <= n; i ++ ) { this.oz[ i ] = this.z[ i ] - ( this.y[ i ] > axle ? drag / 60 : 0 ); this.oy[ i ] = this.y[ i ]; }

	}

	/** ground( z ) = height of the ground in the hull frame. */
	step( dt, ground ) {

		if ( this.still || dt <= 0 ) return; const { n, z, y, oz, oy, pitch, gear } = this; this.age += dt; const h = 1 / 60, steps = Math.min( 4, Math.max( 1, Math.round( dt / h ) ) );
		for ( let k = 0; k < steps; k ++ ) {

			for ( let i = 0; i <= n; i ++ ) { const vz = ( z[ i ] - oz[ i ] ) * 0.992, vy = ( y[ i ] - oy[ i ] ) * 0.992; oz[ i ] = z[ i ]; oy[ i ] = y[ i ]; z[ i ] += vz; y[ i ] += vy - 9.81 * h * h; }
			for ( let it = 0; it < 14; it ++ ) {

				for ( let i = 0; i < n; i ++ ) { const j = it & 1 ? n - 1 - i : i, dz = z[ j + 1 ] - z[ j ], dy = y[ j + 1 ] - y[ j ], l = Math.hypot( dz, dy ) || 1e-6, c = ( l - pitch ) / l * 0.5; z[ j ] += dz * c; y[ j ] += dy * c; z[ j + 1 ] -= dz * c; y[ j + 1 ] -= dy * c; }
				for ( let i = 0; i <= n; i ++ ) {

					for ( const g of gear ) { const dz = z[ i ] - g.z, dy = y[ i ] - g.y, d2 = dz * dz + dy * dy; if ( d2 < g.R * g.R && d2 > 1e-8 ) { const d = Math.sqrt( d2 ), c = ( g.R - d ) / d; z[ i ] += dz * c; y[ i ] += dy * c; } }
					const f = ground( z[ i ] ) + 0.03; if ( y[ i ] < f ) { y[ i ] = f; oz[ i ] += ( z[ i ] - oz[ i ] ) * 0.35; }

				}

			}

		}

		let move = 0; for ( let i = 0; i <= n; i ++ ) move = Math.max( move, Math.abs( z[ i ] - oz[ i ] ), Math.abs( y[ i ] - oy[ i ] ) ); if ( this.age > 2.5 && move < 0.0012 || this.age > 9 ) this.still = true;

	}

	/** Same layout as Belt.solve(). */
	write( out, o ) { for ( let i = 0; i < this.n; i ++ ) { const k = o + ( ( this.first + i ) % this.n ) * 4, dz = this.z[ i + 1 ] - this.z[ i ], dy = this.y[ i + 1 ] - this.y[ i ], l = Math.hypot( dz, dy ) || 1; out[ k ] = ( this.y[ i ] + this.y[ i + 1 ] ) / 2; out[ k + 1 ] = ( this.z[ i ] + this.z[ i + 1 ] ) / 2; out[ k + 2 ] = dz / l; out[ k + 3 ] = dy / l; } }

}
`;export{e as default};