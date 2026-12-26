var e=`// F-16C Block 50. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the probe tip; at( .. ) moves the kit there.
// Body, intake, wing and tail lie on the plates of src/sim/vehicles/defs/f16c.js; what is on them follows photographs and docs/reference/aircraft.md 2.1 to 2.3.
// What can come off is in src/sim/vehicles/pieces/f16c.js: part() puts brackets round it, stumps() draws what is left.
import { applyScheme } from './plates.js';
import { octagon, rib, ribBetween, foilPoint, mix, clamp } from './geometry.js';
import { TEX } from './kit.js';
import { rip, lugs, guidance, bigGuidance, slick } from './breaks.js';

const S0 = 8.63, Y0 = 1.95, H = ( x, y, s ) => [ x, y - Y0, s - S0 ], UP = [ 0, 1, 0 ], TAU = Math.PI * 2, smooth = t => t * t * ( 3 - 2 * t );

/** Plates the model leaves on purpose: the probe is a thin round tube, the nozzle moves and stands narrow at rest, the targeting pod is round, the tip rail is slimmer because the missile hangs beside it, roots of wing and tail are inside the body. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(probe|body_front|finbase\\d_bottom|finbase_front|body9_|body10_|body_rear|pod|rail|wing_root|stab_root|fin_root|ventral_root|intake_front|intake0_|intake_rear)/;

// sections of the definition, probe to jet pipe
const C = [ octagon( 0.6, 0.06, 2.26, 2.14, 0.5 ), octagon( 1.9, 0.38, 2.5, 1.92, 0.5 ), octagon( 2.8, 0.49, 2.62, 1.82, 0.2, 0.5 ), octagon( 3.55, 0.54, 2.67, 1.78, 0.2, 0.5 ), octagon( 4.52, 0.57, 2.72, 1.76, 0.2, 0.5 ), octagon( 5.6, 0.59, 2.76, 1.74, 0.2, 0.5 ), octagon( 6.45, 0.62, 2.8, 1.72, 0.2, 0.5 ), octagon( 10.4, 0.72, 2.84, 1.5, 0.3, 0.45 ), octagon( 13.2, 0.63, 2.66, 1.38, 0.5 ), octagon( 14.2, 0.56, 2.57, 1.45, 0.55 ) ];
/** Section of the body at station s: straight between those of the definition, but the nose, up to the instruments, is one smooth ogive through them ( within 2.5 cm of the plates ). */
export const section = s => {

	let i = 0; while ( i < C.length - 2 && C[ i + 1 ].z < s ) i ++; const a = C[ i ], b = C[ i + 1 ], h = b.z - a.z, t = ( s - a.z ) / h, rise = ( j, f ) => ( f( C[ j + 1 ] ) - f( C[ j ] ) ) / ( C[ j + 1 ].z - C[ j ].z ), slope = ( j, f ) => j ? ( rise( j - 1, f ) * ( C[ j + 1 ].z - C[ j ].z ) + rise( j, f ) * ( C[ j ].z - C[ j - 1 ].z ) ) / ( C[ j + 1 ].z - C[ j - 1 ].z ) : rise( 0, f ) * 1.25;
	const at = f => i > 2 ? f( a ) + ( f( b ) - f( a ) ) * t : f( a ) * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + slope( i, f ) * h * t * ( 1 - t ) ** 2 + f( b ) * t * t * ( 3 - 2 * t ) + ( i < 2 ? slope( i + 1, f ) : rise( i, f ) ) * h * t * t * ( t - 1 );
	return { z: s, pts: a.pts.map( ( _, k ) => [ at( q => q.pts[ k ][ 0 ] ), at( q => q.pts[ k ][ 1 ] ) ] ) };

};
// canopy and spine: station, height of the crown
const CROWN = [ [ 2.8, 2.62 ], [ 3.55, 3.12 ], [ 4.52, 3.3 ], [ 5.6, 3.16 ], [ 6.45, 2.98 ] ];
const crown = s => { let i = 0; while ( i < CROWN.length - 2 && CROWN[ i + 1 ][ 0 ] < s ) i ++; const [ a, b ] = [ CROWN[ i ], CROWN[ i + 1 ] ], h = b[ 0 ] - a[ 0 ], slope = [ 0.64, 0.25, 0.01, - 0.15, - 0.2 ], t = ( s - a[ 0 ] ) / h; return a[ 1 ] * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + slope[ i ] * h * t * ( 1 - t ) ** 2 + b[ 1 ] * t * t * ( 3 - 2 * t ) + slope[ i + 1 ] * h * t * t * ( t - 1 ); };
/** Bubble: u along from windscreen to spine, v over the top from the left sill to the right. */
export const BUBBLE = [ 2.8, 6.45 ], bubble = ( u, v ) => { const s = BUBBLE[ 0 ] + ( BUBBLE[ 1 ] - BUBBLE[ 0 ] ) * u, [ x, sill ] = section( s ).pts[ 0 ], h = Math.max( 0.002, crown( s ) - sill ), a = ( 1 - v ) * Math.PI, c = Math.cos( a ), k = 2 / ( 2.4 + 1.1 * smooth( Math.min( 1, Math.max( 0, ( s - 4.7 ) / 1.3 ) ) ) ); return [ Math.sign( c ) * Math.abs( c ) ** k * x, sill + Math.sin( a ) ** k * h, s ]; };
// wing, tail
const WING = [ rib( [ 0.5, 2.2, 4.85, 6.02 ], 0.042 ), rib( [ 1.2, 2.2, 6.85, 4.02 ], 0.042 ), rib( [ 4.72, 2.2, 9.8, 1.07 ], 0.042 ) ], LENS = { lens: true };
const wingAt = t => ribBetween( WING[ 1 ], WING[ 2 ], t ), FLAP = [ 0.02, 0.61 ], RUDDER = [ 0.05, 0.8 ], STAB = [ rib( [ 0.94, 2.0, 12.15, 2.42 ], 0.045 ), rib( [ 2.79, 1.69, 13.7, 0.89 ], 0.045 ) ];
/** Height of the upper side of the wing at x, s. */
const wingTop = ( x, s ) => { const inner = x < 1.2, r = inner ? ribBetween( WING[ 0 ], WING[ 1 ], Math.max( 0, ( x - 0.5 ) / 0.7 ) ) : wingAt( ( x - 1.2 ) / 3.52 ), c = Math.min( 1, Math.max( 0, ( s - r.at[ 2 ] ) / r.chord ) ); return foilPoint( r, { ...r, at: [ r.at[ 0 ] + 1, r.at[ 1 ], r.at[ 2 ] ] }, 0, c, 1, LENS )[ 1 ]; };

/** Dark seal in the gap in front of a flap, between two ribs at the shares c0 .. c1 of the chord: without it the ground shows through the wing. */
const gap = ( kit, a, b, c0, c1, o = LENS ) => { const m = ( u, c ) => mix( foilPoint( a, b, u, c, 1, o ), foilPoint( a, b, u, c, - 1, o ), 0.5 ), v = [ m( 0, c0 ), m( 1, c0 ), m( 1, c1 ), m( 0, c1 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); };

// ---------------------------------------------------------------- what comes off

/** The wing breaks outside the strake and at the outer end of the flaperon, the intake a metre behind its lip; the canopy ends at the hoop behind the seat ( share of BUBBLE ). */
const BREAK = 1.2 + 3.52 * FLAP[ 0 ], SPLIT = 1.2 + 3.52 * FLAP[ 1 ], LIP = 5.4, HOOP = 9 / 13;
const lead = x => wingAt( ( x - 1.2 ) / 3.52 );
/** Front edge crumpled in waves: 1 at the edge, 0 half a metre behind it. */
const dent = p => 0.7 * clamp( 1 - ( p[ 2 ] - lead( Math.abs( p[ 0 ] ) ).at[ 2 ] ) / 0.5, 0, 1 ) * ( 0.6 + 0.4 * Math.sin( p[ 0 ] * 9 ) );
/** How far sheet metal follows a blow, 0 where it is held. The inner wing carries other pieces: it stays where those sit. */
const GIVE = {
	nose: p => ( 1.6 - p[ 2 ] ) / 0.9, intake: p => 0.8 * ( LIP - 0.1 - p[ 2 ] ) / 1, wing: p => dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - BREAK ) * 4, 0, 1 ) * clamp( ( SPLIT - Math.abs( p[ 0 ] ) ) * 4, 0, 1 ), outer: p => Math.max( ( Math.abs( p[ 0 ] ) - 3.7 ) / 1.1, dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - SPLIT ) * 4, 0, 1 ) ),
	flap: p => { const q = lead( clamp( Math.abs( p[ 0 ] ), 1.2, 4.7 ) ); return ( ( p[ 2 ] - q.at[ 2 ] ) / q.chord - 0.82 ) / 0.18; }, stab: p => ( Math.abs( p[ 0 ] ) - 1.15 ) / 1.6, fin: p => ( p[ 1 ] - 3.25 ) / 1.6, ventral: p => ( 1.45 - p[ 1 ] ) / 0.45, pylon_in: p => ( 2 - p[ 1 ] ) / 0.7, pylon_out: p => ( 2 - p[ 1 ] ) / 0.7, pod: p => ( 1.3 - p[ 1 ] ) / 0.4
};
/** One piece of the list in src/sim/vehicles/pieces/f16c.js, with what it gives. */
const part = ( kit, id, fn ) => kit.piece( id, () => kit.with( { flex: GIVE[ id.replace( /_[lr]$/, '' ) ] || 0 }, fn ) ), LR = s => s > 0 ? 'r' : 'l';

/** Colours of the squadrons on the fin tip. */
const BANDS = [ [ 'band0', [ 118, 26, 24 ] ], [ 'band1', [ 30, 52, 104 ] ], [ 'band2', [ 176, 142, 40 ] ], [ 'band3', [ 34, 36, 40 ] ] ];
/** Root and tip rib of the fin and the station of the nozzle's lip, straight from the plates of the definition. */
const measure = def => { const of = test => def.armor.filter( p => test.test( p.id ) ).flatMap( p => p.verts ).map( v => [ v[ 1 ] + Y0, v[ 2 ] + S0 ] ), fin = of( /^fin\\d/ ), ys = fin.map( v => v[ 0 ] ), edge = y => { const s = fin.filter( v => Math.abs( v[ 0 ] - y ) < 0.02 ).map( v => v[ 1 ] ), lead = Math.min( ...s ); return rib( [ 0, y, lead, Math.max( ...s ) - lead ], 0.05 ); }; return { fin: [ edge( Math.min( ...ys ) ), edge( Math.max( ...ys ) ) ], lip: Math.max( ...of( /^body9_/ ).map( v => v[ 1 ] ) ) }; };

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'upper', { from: 'paint', color: [ 86, 93, 100 ] } ); kit.surface( 'belly', { from: 'paint', color: [ 146, 152, 156 ], dirt: 0.7, grain: 1 } ); kit.surface( 'radome', { from: 'paint', color: [ 116, 122, 126 ], rough: 0.5, chip: 0.1, tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );
	kit.surface( 'marking', { from: 'radome', color: [ 60, 66, 72 ], rough: 0.65, chip: 0 } ); for ( const [ name, color ] of BANDS ) kit.surface( name, { from: 'marking', color } );
	kit.surface( 'cockpit', { from: 'black', color: [ 40, 42, 44 ], dirt: 0.05 } );
	kit.surface( 'store', { from: 'radome', color: [ 116, 121, 124 ], rough: 0.6 } ); kit.surface( 'bomb', { from: 'black', color: [ 62, 66, 48 ], rough: 0.7, dirt: 0.3 } ); kit.surface( 'yellow', { from: 'white', color: [ 168, 134, 38 ] } ); kit.surface( 'mav', { from: 'black', color: [ 78, 80, 68 ], rough: 0.65, dirt: 0.2 } );
	kit.surface( 'pane', { color: [ 100, 82, 42 ], clear: 0.64 } ); kit.surface( 'farpane', { color: [ 46, 42, 33 ] } );      // a film of metal in the bubble, gold to brown on photographs
	kit.surface( 'seam', { color: [ 58, 61, 63 ] } );
	const { fin, lip } = measure( def ), at = fn => kit.on( 'hull', () => kit.at( [ 0, - Y0, - S0 ], fn ) );
	at( () => { body( kit ); cockpit( kit ); intake( kit ); wings( kit ); tail( kit, fin ); stores( kit ); markings( kit, fin ); } );
	surfaces( kit, fin ); undercarriage( kit ); at( () => stumps( kit, fin ) ); kit.nozzle( 'petal', { at: H( 0, 2.01, 14.42 ), r0: 0.5, r1: 0.36, length: lip - 14.42 } ); kit.piece( 'nozzle', { bones: [ /^petal/ ] } );
	at( () => { // skin round the engine bay, not the tail surfaces in the cold air beside it
		const skin = ( [ x, y ] ) => 1 - smooth( Math.min( 1, Math.max( 0, ( Math.hypot( x, y - 2.03 ) - 0.62 ) / 0.14 ) ) ); kit.hot( 'exhaust', [ 0, 2.01, lip - 0.11 ], 0.5, 0.45, 1, skin ); kit.hot( 'engine', [ 0, 2.05, 13.6 ], 0.6, 1.9, 0.34, skin ); } );
	const flat = ( x, s, hw, hl, y0, y1, piece ) => kit.shade( [ x, s - S0 ], [ hw, hl ], y0 - Y0, y1 - Y0, piece ); flat( 0, 8.6, 0.75, 5.6, 1.0, 2.8 ); for ( const k of [ - 1, 1 ] ) flat( k * 1.6, 9.5, 0.9, 1.0, 1.95, 2.25, 'wing_' + LR( k ) ); flat( 0, 13.5, 1.6, 0.5, 1.7, 2.1 );

}

/** Joint round the body at station s, from facet corner a to b ( indices into the section, over the top or the bottom ). */
function ringJoint( kit, s, from, to ) { const p = section( s ).pts, pts = []; for ( let i = from; i <= to; i ++ ) pts.push( [ ...p[ i % 8 ], s ] ); kit.tube( pts, 0.0035, { round: 0.12, seg: 4, mat: 'seam', lod: 0 } ); }
function body( kit ) {

	// dark grey on top from behind the pilot's head on, nose and flanks lighter, belly lightest
	const rings = [ 0.6, 0.72, 0.9, 1.15, 1.5, 1.9, 2.3, 2.8, 3.55, 4.52, 5.1, 5.6, 6.45, 9.9, 10.4, 13.2, 14.2, 14.42 ].map( section );
	const NOSE = 5, tone = from => ( bay, f ) => { bay += from; const s = ( rings[ bay ].z + rings[ bay + 1 ].z ) / 2; return s < 1.9 ? 'radome' : f === 7 ? ( s > 2.8 && s < 6.45 ? null : s > 6 ? 'upper' : undefined ) : f === 0 || f === 6 ? ( s > 5.1 ? 'upper' : undefined ) : f === 1 || f === 5 ? undefined : 'belly'; };
	// the edges the spine stands on stay sharp, or a dark notch opens under it
	const skin = ( from, to ) => kit.tubular( rings.slice( from, to ), { round: ( i, s ) => s.z < 2.8 ? 0.4 : s.z > 6 && s.z < 10 && i % 7 === 0 ? 0 : i % 4 === 0 || i % 4 === 3 ? 0.1 : 0.2, step: 0.4, arcs: [ 4, 2, 1, 0 ], matOf: tone( from ) } ); skin( NOSE );
	// bulkhead and antenna plate behind the radome: seen when a crash has torn it off
	kit.polys( [ { v: rings[ NOSE ].pts.map( ( [ x, y ] ) => [ x * 0.985, 2.2 + ( y - 2.2 ) * 0.985, 1.9 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); kit.at( [ 0, 2.2, 0 ], () => kit.lathe( [ [ 1.88, 0.05 ], [ 1.72, 0.05 ], [ 1.7, 0.27 ], [ 1.68, 0.27 ], [ 1.68, 0 ] ], { mat: 'dark', lod: 1, cell: 0 } ) );
	part( kit, 'nose', () => skin( 0, NOSE + 1 ) );
	part( kit, 'nose', () => kit.at( [ 0, 2.2, 0 ], () => kit.lathe( [ [ 0, 0 ], [ 0.03, 0.008 ], [ 0.42, 0.016 ], [ 0.5, 0.027 ], [ 0.62, 0.058 ] ], { mat: 'radome', lod: 3 } ) ) );
	// spine behind the bubble
	const line = s => { const [ x, sill ] = section( s ).pts[ 0 ], t = ( s - 6.45 ) / 3.95, top = 2.98 + ( 2.84 - 2.98 ) * t, h = Math.max( 0, top - sill ), a = x - 0.06 * h, b = a - 0.375 * h; return { z: s, pts: [ [ b, top ], [ a, sill + h / 2 ], [ x, sill ], [ - x, sill ], [ - a, sill + h / 2 ], [ - b, top ] ] }; };
	kit.tubular( [ line( 6.45 ), line( 7.6 ), line( 8.9 ), line( 10.4 ) ], { round: 0.14, step: 0.5, arcs: [ 3, 1, 0, 0 ], matOf: ( b, f ) => f === 2 ? null : 'upper' } );
	// the wall of the spine runs out into the shoulder of the body, which it would meet in a hard dark corner; the joints of the body go on over it
	kit.both( () => {

		const f = ( u, v ) => { const s = 6.47 + 3.6 * u, p = section( s ).pts, [ , a, c ] = line( s ).pts, h = 2 * ( a[ 1 ] - c[ 1 ] ), k = Math.min( 1, 0.15 + u * 6 ) * 0.42 * h, q = p[ 1 ], l = Math.hypot( q[ 0 ] - c[ 0 ], q[ 1 ] - c[ 1 ] ), up = mix( [ ...c, s ], [ ...a, s ], 2 * k / h ), out = mix( [ ...c, s ], [ ...q, s ], k * 1.3 / l ), t = 1 - v; return [ up[ 0 ] * t * t + 2 * c[ 0 ] * t * v + out[ 0 ] * v * v + 0.001, up[ 1 ] * t * t + 2 * c[ 1 ] * t * v + out[ 1 ] * v * v + 0.001, s ]; };
		kit.skin( f, [ 12, 5 ], 1, { mat: 'upper', lod: 2 } ); for ( const s of [ 7.7, 9.0 ] ) kit.seam( f, [ [ ( s - 6.47 ) / 3.6, 0 ], [ ( s - 6.47 ) / 3.6, 1 ] ], { step: 0.03 } );

	} );
	// soft change from the body into strake and wing
	kit.both( () => kit.skin( ( u, v ) => { const s = 5.1 + 5.6 * u, p = section( s ).pts, k = Math.min( 1, u * 5 ) * Math.min( 1, ( 1 - u ) * 6 ) * 0.9 + 0.1, x = p[ 1 ][ 0 ], y = wingTop( x, s ), a = [ x + 0.3 * k, wingTop( x + 0.3 * k, s ) - 0.001 ], b = [ x + 0.0015, y + 0.24 * k ], t = 1 - v; return [ b[ 0 ] * t * t + 2 * ( x + 0.004 ) * t * v + a[ 0 ] * v * v, b[ 1 ] * t * t + 2 * ( y + 0.002 ) * t * v + a[ 1 ] * v * v, s ]; }, [ 16, 6 ], 1.5, { mat: 'upper', lod: 2 } ) );
	for ( const [ s, a, b ] of [ [ 1.9, 0, 7 ], [ 2.75, 0, 7 ], [ 6.5, 0, 2 ], [ 7.7, 0, 1 ], [ 9.0, 0, 1 ], [ 10.4, - 1, 1 ], [ 11.6, - 1, 3 ], [ 12.8, - 1, 3 ], [ 13.7, - 1, 3 ] ] ) { const q = a < 0 ? 8 + a : a; ringJoint( kit, s, a < 0 ? q : a, a < 0 ? 8 + b : b ); if ( a <= 0 && b < 7 ) kit.both( side => { if ( side < 0 ) ringJoint( kit, s, a < 0 ? q : a, a < 0 ? 8 + b : b ); } ); }
	kit.both( () => {

		// electronics doors beside the cockpit, engine doors, vents
		for ( const [ s, y, w, l ] of [ [ 2.35, 2.2, 0.34, 0.5 ], [ 3.2, 2.24, 0.36, 0.62 ], [ 3.95, 2.26, 0.4, 0.64 ] ] ) { const p = section( s ).pts, t = ( s - 0.01 ), q = section( t ).pts; kit.stand( [ p[ 1 ][ 0 ], y, s ], [ 0.01, 0, - ( p[ 1 ][ 0 ] - q[ 1 ][ 0 ] ) ], () => kit.panel( l, w ), UP ); }
		for ( const s of [ 12.2, 13.2 ] ) { const p = section( s ).pts; kit.stand( [ p[ 1 ][ 0 ], 2.3, s ], [ 1, 0, 0.09 ], () => kit.panel( 0.6, 0.26 ), UP ); }
		kit.stand( [ section( 6.9 ).pts[ 1 ][ 0 ] + 0.001, 2.48, 6.9 ], [ 1, 0, - 0.02 ], () => kit.grille( 0.34, 0.1, 4, { h: 0.012, hollow: false, mat: 'dark' } ), UP );
		kit.flush( [ section( 11.7 ).pts[ 1 ][ 0 ] + 0.0005, 2.4, 11.7 ], [ section( 13.1 ).pts[ 1 ][ 0 ] + 0.0005, 2.36, 13.1 ], 22, [ 1, 0, 0.03 ] );

	} );
	// antennas, light, slot of the refuelling socket on the spine
	const blade = ( y, s, h, l, up = 1 ) => kit.prism( 'x', [ [ s, y ], [ s + l * 0.45, y + up * h ], [ s + l * 0.8, y + up * h ], [ s + l, y ] ], - 0.012, 0.012, { mat: 'paint', bevel: 0.004, lod: 2 } ); blade( 2.9, 8.55, 0.2, 0.26 ); blade( 1.03, 5.95, 0.17, 0.24, - 1 ); for ( const x of [ - 0.06, - 0.02, 0.02, 0.06 ] ) kit.prism( 'x', [ [ 3.0, 2.665 ], [ 3.03, 2.735 ], [ 3.06, 2.735 ], [ 3.075, 2.69 ] ], x - 0.003, x + 0.003, { mat: 'dark', bevel: 0, lod: 0 } );
	kit.stand( [ 0, 2.895, 9.35 ], [ 0, 1, 0.035 ], () => { kit.panel( 0.3, 0.7 ); kit.mark( [ [ - 0.06, - 0.3 ], [ 0.06, - 0.3 ], [ 0.03, 0.1 ], [ - 0.03, 0.1 ] ], { mat: 'marking', lift: 0.002 } ); } );
	// port of the cannon in the root of the left strake: steel trough, black mouth
	kit.at( [ - 0.6, 2.44, 5.95 ], () => { kit.skin( ( u, v ) => { const a = - v * TAU, k = Math.sin( Math.min( 1, u * 2.4 ) * Math.PI / 2 ) * ( 1 - smooth( Math.max( 0, u - 0.3 ) / 0.7 ) * 0.9 ); return [ Math.cos( a ) * 0.085 * k, Math.sin( a ) * 0.09 * k, 1.6 * u ]; }, [ 12, 12 ], 0.5, { wrapV: true, mat: 'upper', lod: 2 } ); kit.at( [ - 0.052, 0.02, 0.05 ], { yaw: 0.25 }, () => { kit.lathe( [ [ 0.0, 0.052 ], [ - 0.004, 0.05 ], [ 0.0, 0.04 ], [ 0.1, 0.036 ], [ 0.1, 0 ] ], { mat: 'soot', face: - 1, lod: 1 } ); kit.lathe( [ [ 0.3, 0.05 ], [ 0, 0.052 ] ], { mat: 'upper', lod: 1 } ); } ); } );

}

function cockpit( kit ) {

	// tub, pilot and glass sit on a bone of their own: the view folds it away while the player sits in here and src/render/cockpit/f16c.js draws the inside. The bubble as far as the hoop sits on "pit_glass" and goes with the canopy
	const pit = fn => kit.breakable( 'pit', 0, fn ), hood = fn => part( kit, 'canopy', fn ), stay = fn => fn(); kit.bone( 'pit_glass', { kind: 'part' } ); kit.piece( 'canopy', { bones: [ 'pit_glass' ] } );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		// tub: walls hang from the sills, floor, bulkhead behind the seat, shelf under the glass behind it
		const walls = []; for ( let i = 2; i < 6; i ++ ) for ( const s of [ - 1, 1 ] ) { const [ a, b ] = [ C[ i ], C[ i + 1 ] ], [ xa, ya ] = a.pts[ 0 ], [ xb, yb ] = b.pts[ 0 ], v = [ [ s * xa, ya, a.z ], [ s * xa * 0.96, 2.02, a.z ], [ s * xb * 0.96, 2.02, b.z ], [ s * xb, yb, b.z ] ]; walls.push( { v: s > 0 ? v : v.reverse() } ); }
		kit.polys( walls, { bevel: 0, cell: 0.4, lod: 1 } ); kit.box( [ - 0.48, 1.98, 2.82 ], [ 0.48, 2.03, 6.44 ], { bevel: 0, lod: 1 } ); kit.prism( 'x', [ [ 5.12, 2.03 ], [ 5.3, 2.84 ], [ 5.62, 2.84 ], [ 6.44, 2.83 ], [ 6.44, 2.03 ] ], - 0.47, 0.47, { bevel: 0.02, cell: 0.3, lod: 2 } );
		// glare shield over the instruments, head-up display, consoles, side stick
		kit.skin( ( u, v ) => { const s = 2.86 + 1.12 * u, x = section( s ).pts[ 0 ][ 0 ] * 0.97, a = ( v - 0.5 ) * 2, y = section( s ).pts[ 0 ][ 1 ]; return [ a * x, y + 0.13 * smooth( Math.min( 1, u * 1.4 ) ) * ( 1 - a * a * a * a ), s ]; }, [ 8, 10 ], 0.8, { lod: 2 } );
		kit.prism( 'x', [ [ 3.98, 2.76 ], [ 4.04, 2.72 ], [ 4.02, 2.1 ], [ 3.9, 2.1 ] ], - 0.36, 0.36, { bevel: 0.01, lod: 1 } ); for ( const x of [ - 0.22, 0.22 ] ) kit.box( [ x - 0.07, 2.46, 4.03 ], [ x + 0.07, 2.62, 4.045 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } );
		kit.box( [ - 0.1, 2.76, 3.72 ], [ 0.1, 2.86, 4.02 ], { bevel: 0.02, lod: 1 } ); for ( const s of [ - 1, 1 ] ) { kit.box( [ s * 0.27, 2.03, 4.05 ], [ s * 0.45, 2.42, 5.1 ], { bevel: 0.02, lod: 1 } ); kit.rod( [ s * 0.105, 2.8, 3.98 ], [ s * 0.1, 3.03, 4.06 ], 0.008, { seg: 5, lod: 1 } ); }

	} ) );
	pit( () => kit.with( { burns: true }, () => { kit.polys( [ { v: [ [ - 0.1, 2.85, 4.0 ], [ 0.1, 2.85, 4.0 ], [ 0.095, 3.04, 4.07 ], [ - 0.095, 3.04, 4.07 ] ] } ], { mat: 'pane', bevel: 0, cell: 0, lod: 1 } ); } ) );
	pit( () => kit.at( [ 0, 2.2, 4.5 ], () => kit.pilot( { suit: 'gsuit', helmet: 'store', visor: 'visor', lean: 0.5, seat: 'cockpit' } ) ) );
	// bubble in one piece, sill all round, hoop behind the seat, seal at the spine
	const glass = ( u0, u1, n ) => kit.with( { burns: true }, () => kit.skin( ( u, v ) => bubble( u0 + ( u1 - u0 ) * u, v ), [ n, 18 ], 2.2, { mat: 'pane', lod: 3 } ) ); pit( () => glass( HOOP, 1, 8 ) ); kit.on( 'pit_glass', () => kit.at( [ 0, - Y0, - S0 ], () => glass( 0, HOOP, 18 ) ) );
	// painted frame of flat strips on the plastic: all round the sill, across behind the seat, along the spine; dark inside
	const strip = ( u0, u1, v0, v1, n, mat, lod = 2 ) => { const f = lift => ( a, b ) => { const p = bubble( u0 + ( u1 - u0 ) * a, v0 + ( v1 - v0 ) * b ), sill = section( p[ 2 ] ).pts[ 0 ][ 1 ], d = Math.hypot( p[ 0 ], p[ 1 ] - sill + 0.2 ); return [ p[ 0 ] * ( 1 + lift / d ), p[ 1 ] + ( p[ 1 ] - sill + 0.2 ) * lift / d, p[ 2 ] ]; }; kit.skin( f( 0.006 ), n, 1.2, { mat, lod } ); kit.skin( ( a, b ) => f( - 0.012 )( a, 1 - b ), n, 1.2, { mat: 'cockpit', lod: 1 } ); };
	strip( 0.965, 1, 0, 1, [ 1, 20 ], 'upper' ); hood( () => { strip( 0.66, 0.685, 0, 1, [ 1, 24 ], 'paint' ); strip( 0.002, 0.016, 0, 1, [ 1, 16 ], 'paint', 1 ); } );
	for ( const [ u0, u1, n, put ] of [ [ 0, HOOP, 15, hood ], [ HOOP, 1, 7, stay ] ] ) put( () => { for ( const [ a, b ] of [ [ 0, 0.034 ], [ 0.966, 1 ] ] ) strip( u0, u1, a, b, [ n, 2 ], 'paint' ); } );
	kit.both( () => { for ( const [ u0, u1, n, put ] of [ [ 0, HOOP, 10, hood ], [ HOOP, 1, 5, stay ] ] ) { const edge = Array.from( { length: n + 1 }, ( _, i ) => { const p = bubble( u0 + ( u1 - u0 ) * i / n, 1 ); return [ p[ 0 ] + 0.008, p[ 1 ] - 0.004, p[ 2 ] ]; } ); put( () => kit.tube( edge, 0.005, { mat: 'seam', seg: 4, lod: 0 } ) ); } } );

}

/** Section of the intake: half width, top, bottom, corner cut. */
const chin = ( s, w, top, bot, c ) => ( { z: s, pts: [ [ w, top ], [ w, bot + c ], [ w - c, bot ], [ - w + c, bot ], [ - w, bot + c ], [ - w, top ] ] } );
function intake( kit ) {

	const lip = fn => part( kit, 'intake', fn ), mouth = chin( 4.29, 0.64, 1.68, 1.02, 0.3 ), inner = ( s, k, up = 0 ) => ( { z: s, pts: mouth.pts.map( ( [ x, y ] ) => [ x * k, 1.35 + ( y - 1.35 ) * k + up ] ) } );
	const wide = i => i === 0 || i === 5 ? 0.09 : 0.24;
	const skin = { round: wide, step: 0.45, arcs: [ 5, 3, 1, 0 ], matOf: () => 'belly' }, joint = chin( LIP, 0.72, 1.72, 0.98, 0.32 ); lip( () => kit.tubular( [ mouth, joint ], skin ) ); kit.tubular( [ joint, chin( 9.8, 0.74, 1.72, 1.0, 0.32 ), chin( 12.6, 0.5, 1.72, 1.36, 0.2 ) ], skin );
	// lip, then the real duct: light paint in front, bending up into the dark towards the engine
	const duct = { round: wide, step: 0.35, arcs: [ 5, 3, 1, 0 ] }; kit.tubular( [ inner( 6.6, 0.74, 0.18 ), inner( 5.7, 0.8, 0.05 ) ], { ...duct, matOf: () => 'inside' } ); lip( () => kit.tubular( [ inner( 5.7, 0.8, 0.05 ), inner( 5.0, 0.85 ), inner( 4.5, 0.92 ), inner( 4.29, 0.955 ), inner( 4.272, 0.98 ), mouth ], { ...duct, matOf: b => b > 1 ? 'belly' : 'throat' } ) );
	kit.polys( [ { v: inner( 6.58, 0.76, 0.18 ).pts.map( p => [ ...p, 6.58 ] ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 3 } );
	lip( () => kit.prism( 'x', [ [ 4.62, 1.06 ], [ 5.2, 1.02 ], [ 5.3, 1.7 ], [ 4.86, 1.68 ] ], - 0.022, 0.022, { mat: 'throat', bevel: 0.01, lod: 1 } ) );
	// the gap that lets the slow air under the nose escape, with the post that holds the intake
	kit.prism( 'y', [ [ 0, 4.75 ], [ 0.42, 6.1 ], [ 0.42, 7.4 ], [ - 0.42, 7.4 ], [ - 0.42, 6.1 ] ], 1.66, 1.8, { mat: 'paint', bevel: 0.01, lod: 2 } );
	kit.both( () => { for ( const [ s, y, w, l ] of [ [ 6.1, 1.42, 0.3, 0.55 ], [ 7.0, 1.42, 0.34, 0.6 ] ] ) kit.stand( [ 0.723 + ( s - 5.4 ) * 0.0045, y, s ], [ 1, 0, 0 ], () => kit.panel( l, w ), UP ); kit.flush( [ 0.722, 1.62, 5.5 ], [ 0.742, 1.62, 9.7 ], 34, [ 1, 0, 0 ] ); } );
	for ( const s of [ 6.35, 7.8, 9.8 ] ) { const w = s < 9 ? 0.72 + ( s - 5.4 ) * 0.0045 : 0.74, b = s < 9 ? 0.98 + ( s - 5.4 ) * 0.0045 : 1.0; kit.tube( [ [ w, 1.7, s ], [ w, b + 0.32, s ], [ w - 0.32, b, s ], [ - w + 0.32, b, s ], [ - w, b + 0.32, s ], [ - w, 1.7, s ] ], 0.0035, { round: 0.2, seg: 4, mat: 'seam', lod: 0 } ); }

}

function wings( kit ) {

	const skin = { ...LENS, mat: 'upper', under: 'belly' }, a = wingAt( FLAP[ 0 ] ), b = wingAt( FLAP[ 1 ] ), joint = ( p, q, pts, face = 1 ) => kit.seam( ( u, v ) => foilPoint( p, q, u, v, face, LENS ), pts );
	kit.both( side => {

		// the wing outside of the flaperon is a piece of its own, and so is what lies between it and the strake; stumps() closes the ends
		const outer = fn => part( kit, 'outer_' + LR( side ), fn ), inner = fn => part( kit, 'wing_' + LR( side ), fn ), T = FLAP[ 1 ];
		kit.foil( [ WING[ 0 ], WING[ 1 ], a ], { ...skin, tip: false, cells: [ 10, 3 ] } ); inner( () => kit.foil( [ a, b ], { ...skin, to: 0.785, tip: false, cells: [ 8, 5 ] } ) ); outer( () => kit.foil( [ b, WING[ 2 ] ], { ...skin, cells: [ 8, 4 ] } ) );
		// closing faces at both ends of the flaperon's gap
		inner( () => gap( kit, a, b, 0.77, 0.815 ) );
		for ( const [ r, s, put ] of [ [ a, 1, fn => fn() ], [ b, - 1, outer ] ] ) { const e = { ...r, at: [ r.at[ 0 ] + 1, r.at[ 1 ], r.at[ 2 ] ] }, x = [ 0.785, 0.9, 1 ], v = [ ...x.map( c => foilPoint( r, e, 0, c, 1, LENS ) ), ...x.slice().reverse().map( c => foilPoint( r, e, 0, c, - 1, LENS ) ) ]; put( () => kit.polys( [ { v: s > 0 ? v.reverse() : v } ], { mat: 'upper', bevel: 0, cell: 0, lod: 1 } ) ); }
		for ( const f of [ 1, - 1 ] ) { const c = t => 0.1 + 0.092 * t, d = t => 0.42 + 0.042 * t; for ( const [ t0, t1 ] of [ [ FLAP[ 0 ], T ], [ T, 0.97 ] ] ) ( t0 === T ? outer : inner )( () => { joint( WING[ 1 ], WING[ 2 ], [ [ t0, c( t0 ) ], [ t1, c( t1 ) ] ], f ); joint( WING[ 1 ], WING[ 2 ], [ [ t0, d( t0 ) ], [ t1, d( t1 ) ] ], f ); } ); for ( const t of [ 0.25, 0.5, 0.75 ] ) ( t > T ? outer : inner )( () => joint( WING[ 1 ], WING[ 2 ], [ [ t, 0.13 + t * 0.06 ], [ t, 0.76 ] ], f ) ); }
		for ( const t of [ 0.12, 0.38, 0.62, 0.88 ] ) { const p = foilPoint( WING[ 1 ], WING[ 2 ], t, 0.22, 1, LENS ), q = foilPoint( WING[ 1 ], WING[ 2 ], t, 0.74, 1, LENS ), m = foilPoint( WING[ 1 ], WING[ 2 ], t, 0.4, 1, LENS ); ( t > T ? outer : inner )( () => { kit.flush( p, m, 7, UP ); kit.flush( m, q, 9, [ 0, 1, 0.05 ] ); } ); }
		// rail on the tip with its light; static wicks on the trailing edge
		outer( () => { kit.box( [ 4.7, 2.155, 8.95 ], [ 4.855, 2.245, 11.75 ], { mat: 'paint', bevel: 0.02, cell: 0.6, lod: 3 } ); kit.at( [ 4.76, 2.25, 9.6 ], () => kit.lathe( [ [ 0, 0.02 ], [ 0.02, 0.016 ], [ 0.024, 0 ] ], { axis: 'y', mat: 'lamp', seg: 10, lod: 0 } ) ); for ( const t of [ 0.7, 0.82, 0.94 ] ) { const p = foilPoint( WING[ 1 ], WING[ 2 ], t, 1, 1, LENS ); kit.rod( p, [ p[ 0 ], p[ 1 ], p[ 2 ] + 0.12 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); }
			if ( side < 0 ) { const p = foilPoint( WING[ 1 ], WING[ 2 ], 0.8, 0.5, 1, LENS ); kit.stand( p, [ 0, 1, 0.045 ], () => kit.starbar( 0.3, { mat: 'marking' } ) ); } } );
		// wing root fairing over the tail shelf
		const shelf = s => ( { z: s, pts: [ [ 0.98, 2.12 ], [ 0.98, 1.92 ], [ 0.58, 1.92 ], [ 0.58, 2.12 ] ] } ); kit.tubular( [ shelf( 10.6 ), shelf( 14.3 ) ], { round: 0.04, step: 0.6, matOf: ( b, f ) => f === 3 ? 'upper' : 'belly' } ); kit.polys( [ { v: shelf( 10.6 ).pts.map( p => [ ...p, 10.6 ] ) }, { v: shelf( 14.3 ).pts.map( p => [ ...p, 14.3 ] ).reverse() } ], { mat: 'belly', bevel: 0, cell: 0, lod: 2 } );

	} );

}

const VENTRAL = [ rib( [ 0.4, 1.52, 11.75, 1.45 ], 0.05 ), rib( [ 0.62, 0.98, 12.25, 0.9 ], 0.05 ) ];
function tail( kit, FIN ) {

	const base = ( s, w, top ) => ( { z: s, pts: [ [ w, top ], [ w, 2.5 ], [ - w, 2.5 ], [ - w, top ] ] } ), side = { ...LENS, up: [ 1, 0, 0 ], mat: 'paint', cells: [ 8, 3 ] }, at = t => ribBetween( FIN[ 0 ], FIN[ 1 ], t );
	kit.tubular( [ base( 10.2, 0.05, 2.82 ), base( 11.75, 0.12, 3.16 ), base( 14.75, 0.12, 3.12 ) ], { round: 0.05, step: 0.5, matOf: ( b, f ) => f === 1 ? null : undefined } ); kit.polys( [ { v: base( 14.75, 0.12, 3.12 ).pts.map( p => [ ...p, 14.75 ] ).reverse() } ], { bevel: 0, cell: 0, lod: 2 } );
	// rear end of the fairing: rounded cap with the tail light and the horn of the warning receiver
	kit.tubular( [ base( 14.75, 0.12, 3.12 ), { z: 14.84, pts: [ [ 0.105, 3.1 ], [ 0.105, 2.58 ], [ - 0.105, 2.58 ], [ - 0.105, 3.1 ] ] }, { z: 14.89, pts: [ [ 0.07, 3.05 ], [ 0.07, 2.66 ], [ - 0.07, 2.66 ], [ - 0.07, 3.05 ] ] } ], { round: 0.05, step: 0.5, mat: 'radome', lod: 2 } ); kit.polys( [ { v: [ [ 0.07, 3.05, 14.89 ], [ 0.07, 2.66, 14.89 ], [ - 0.07, 2.66, 14.89 ], [ - 0.07, 3.05, 14.89 ] ].reverse() } ], { mat: 'radome', bevel: 0, cell: 0, lod: 2 } );
	kit.at( [ 0, 2.98, 14.88 ], () => kit.lathe( [ [ - 0.02, 0.045 ], [ 0.02, 0.042 ], [ 0.045, 0.025 ], [ 0.05, 0 ] ], { mat: 'lamp', lod: 1 } ) );
	part( kit, 'fin', () => {

	kit.foil( [ FIN[ 0 ], at( RUDDER[ 0 ] ) ], side ); kit.foil( [ at( RUDDER[ 0 ] ), at( RUDDER[ 1 ] ) ], { ...side, to: 0.745, tip: false } ); kit.foil( [ at( RUDDER[ 1 ] ), FIN[ 1 ] ], { ...side, root: true } ); gap( kit, at( RUDDER[ 0 ] ), at( RUDDER[ 1 ] ), 0.73, 0.775, { ...LENS, up: [ 1, 0, 0 ] } );
	for ( const f of [ 1, - 1 ] ) { const g = ( u, v ) => foilPoint( FIN[ 0 ], FIN[ 1 ], u, v, f, { ...LENS, up: [ 1, 0, 0 ] } ); kit.seam( g, [ [ 0.02, 0.1 ], [ 0.98, 0.12 ] ] ); kit.seam( g, [ [ 0.82, 0.12 ], [ 0.82, 0.98 ] ] ); kit.seam( g, [ [ 0.35, 0.12 ], [ 0.35, 0.72 ] ] ); }
	const [ , top, lead ] = FIN[ 1 ].at, end = lead + FIN[ 1 ].chord; kit.at( [ 0, top + 0.02, 0 ], () => kit.lathe( [ [ lead - 0.04, 0 ], [ lead + 0.11, 0.025 ], [ end - 0.14, 0.028 ], [ end + 0.04, 0.012 ], [ end + 0.06, 0 ] ], { mat: 'paint', lod: 2, crease: 60 } ) ); kit.at( [ 0, top + 0.055, lead + 0.46 ], () => kit.lathe( [ [ 0, 0.03 ], [ 0.03, 0.022 ], [ 0.036, 0 ] ], { axis: 'y', mat: 'red', seg: 10, lod: 0 } ) );

	} );
	kit.both( side => part( kit, 'ventral_' + LR( side ), () => kit.foil( VENTRAL, { ...LENS, up: [ 1, 0, 0 ], mat: 'paint', cells: [ 6, 2 ] } ) ) );
	// hook under the tail
	kit.tube( [ [ 0, 1.4, 12.0 ], [ 0, 1.3, 13.4 ], [ 0, 1.24, 13.75 ] ], 0.022, { mat: 'steel', seg: 8, lod: 1 } );

}

function surfaces( kit, FIN ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn );
	for ( const s of [ 1, - 1 ] ) {

		const n = s > 0 ? 'r' : 'l', side = p => H( s * p[ 0 ], p[ 1 ], p[ 2 ] ), along = ( p, q ) => { const d = [ q[ 0 ] - p[ 0 ], s * ( q[ 1 ] - p[ 1 ] ), s * ( q[ 2 ] - p[ 2 ] ) ]; const l = Math.hypot( ...d ); return d.map( v => v / l ); };   // axis towards +x on both sides: a positive angle is trailing edge down
		const a = wingAt( FLAP[ 0 ] + 0.004 ), b = wingAt( FLAP[ 1 ] - 0.004 ), h = r => [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] + r.chord * 0.79 ];
		kit.bone( \`flap_\${ n }\`, { kind: 'surface', at: side( h( a ) ), axis: along( h( a ), h( b ) ), channel: 'aileron', gain: s * 0.36, mix: { flaps: 0.35 } } ); kit.piece( 'flap_' + n, { bones: [ 'flap_' + n ] } );
		kit.on( \`flap_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE.flap }, () => kit.foil( [ a, b ], { ...LENS, from: 0.793, mat: 'upper', under: 'belly', root: true, cells: [ 3, 4 ] } ) ) ) ) );
		const pivot = [ 0.94, 2.0, 13.35 ];
		kit.bone( \`stab_\${ n }\`, { kind: 'surface', at: side( pivot ), axis: along( [ 0.94, 2.0, 0 ], [ 2.79, 1.69, 0 ] ), channel: 'elevator', gain: - 0.4, mix: { aileron: s * 0.12 } } ); kit.piece( 'stab_' + n, { bones: [ 'stab_' + n ] } );
		kit.on( \`stab_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex: GIVE.stab }, () => { kit.foil( STAB, { ...LENS, mat: 'upper', under: 'belly', root: true, cells: [ 8, 4 ] } ); for ( const f of [ 1, - 1 ] ) kit.seam( ( u, v ) => foilPoint( STAB[ 0 ], STAB[ 1 ], u, v, f, LENS ), [ [ 0.02, 0.12 ], [ 0.96, 0.2 ] ] ); } ) ) ) );
		// speedbrake: two leaves that open like a mouth beside the nozzle
		for ( const u of [ 1, - 1 ] ) { const name = \`brake_\${ n }\${ u > 0 ? 'u' : 'd' }\`; kit.bone( name, { kind: 'surface', at: H( s * 0.78, 2.02 + u * 0.03, 14.3 ), axis: [ 1, 0, 0 ], channel: 'airbrake', gain: - u * 0.85 } ); kit.on( name, () => draw( () => kit.mirrored( s, () => { kit.with( { ao: 0.85 }, () => kit.prism( 'x', [ [ 14.302, 2.02 + u * 0.004 ], [ 14.96, 2.02 + u * 0.004 ], [ 14.96, 2.02 + u * 0.014 ], [ 14.302, 2.02 + u * 0.095 ] ], 0.6, 0.965, { mat: u > 0 ? 'upper' : 'belly', bevel: 0.006, cell: 0, lod: 3 } ) ); } ) ) ); }

	}
	const r = ribBetween( FIN[ 0 ], FIN[ 1 ], RUDDER[ 0 ] + 0.005 ), t = ribBetween( FIN[ 0 ], FIN[ 1 ], RUDDER[ 1 ] - 0.005 ), p = [ 0, r.at[ 1 ], r.at[ 2 ] + r.chord * 0.75 ], q = [ 0, t.at[ 1 ], t.at[ 2 ] + t.chord * 0.75 ], d = [ 0, q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...d );
	kit.bone( 'rudder', { kind: 'surface', at: H( ...p ), axis: d.map( v => v / l ), channel: 'rudder', gain: - 0.5 } ); kit.piece( 'fin', { bones: [ 'rudder' ] } );
	kit.on( 'rudder', () => draw( () => kit.with( { flex: GIVE.fin }, () => kit.foil( [ r, t ], { ...LENS, up: [ 1, 0, 0 ], from: 0.753, mat: 'paint', root: true, cells: [ 3, 3 ] } ) ) ) );

}

function undercarriage( kit ) {

	const draw = fn => kit.at( [ 0, - Y0, - S0 ], fn ), X = [ 1, 0, 0 ];
	// dark wells: the doors cover them in flight
	draw( () => { const well = ( x0, x1, s0, s1, y, slope ) => kit.stand( [ ( x0 + x1 ) / 2, y, ( s0 + s1 ) / 2 ], [ slope, - 1, 0 ], () => kit.box( [ - Math.abs( x1 - x0 ) / 2, - 0.01, - ( s1 - s0 ) / 2 ], [ Math.abs( x1 - x0 ) / 2, 0.003, ( s1 - s0 ) / 2 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ) ); part( kit, 'intake', () => well( - 0.17, 0.17, 4.98, 6.2, 0.985, 0 ) ); kit.both( () => well( 0.1, 0.4, 8.0, 9.35, 0.994, 0 ) ); } );
	// nose leg behind the lip of the intake, folds back
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0, 1.12, 5.1 ), axis: X, angle: - 1.55, from: 0.1, to: 0.85, hide: true } );
	kit.on( 'nose_leg', () => draw( () => {

		kit.rod( [ 0, 1.14, 5.1 ], [ 0, 0.62, 5.03 ], 0.05, { mat: 'gear', lod: 3 } ); kit.rod( [ 0, 0.64, 5.03 ], [ 0, 0.36, 4.99 ], 0.034, { mat: 'steel', lod: 3 } ); kit.tube( [ [ 0, 0.82, 5.06 ], [ 0, 1.05, 5.5 ] ], 0.024, { mat: 'gear', seg: 8, lod: 1 } );
		kit.tube( [ [ 0, 0.68, 4.98 ], [ 0, 0.55, 4.86 ], [ 0, 0.4, 4.94 ] ], 0.014, { mat: 'gear', seg: 6, lod: 0 } ); kit.tube( [ [ 0, 0.38, 4.99 ], [ 0.085, 0.36, 4.98 ], [ 0.085, 0.23, 4.97 ], [ 0.02, 0.23, 4.97 ] ], 0.022, { mat: 'gear', round: 0.04, seg: 8, lod: 1 } );
		kit.at( [ 0, 0.23, 4.97 ], () => kit.tyre( 0.23, 0.135, { rim: 'gear', grooves: 2 } ) ); for ( const x of [ - 0.075, 0.075 ] ) kit.at( [ x, 0.86, 4.99 ], () => kit.lamp( 0.055, { depth: 0.07, mat: 'gear' } ) );

	} ) );
	for ( const s of [ 1, - 1 ] ) {

		// main leg: braced strut splayed outwards, folds forward and turns its wheel flat
		const n = s > 0 ? 'r' : 'l'; kit.bone( \`main_leg_\${ n }\`, { kind: 'fold', at: H( s * 0.52, 1.2, 9.0 ), axis: [ 0.94, 0, - s * 0.34 ], angle: 1.6, from: 0.1, to: 0.85, hide: true } );
		kit.on( \`main_leg_\${ n }\`, () => draw( () => kit.mirrored( s, () => {

			kit.tube( [ [ 0.5, 1.2, 8.96 ], [ 0.92, 0.5, 9.02 ], [ 1.05, 0.35, 9.04 ] ], t => 0.062 - 0.014 * t, { mat: 'gear', round: 0.1, seg: 12, lod: 3 } ); kit.rod( [ 0.46, 1.1, 9.45 ], [ 0.88, 0.53, 9.06 ], 0.032, { mat: 'gear', lod: 2 } ); kit.rod( [ 0.42, 1.08, 8.55 ], [ 0.86, 0.56, 8.98 ], 0.028, { mat: 'gear', lod: 2 } );
			kit.rod( [ 0.62, 1.24, 9.0 ], [ 0.95, 0.52, 9.03 ], 0.036, { mat: 'steel', lod: 1 } ); kit.tube( [ [ 0.6, 1.05, 9.08 ], [ 0.85, 0.72, 9.12 ], [ 0.98, 0.42, 9.1 ] ], 0.009, { mat: 'black', round: 0.1, seg: 5, lod: 0 } ); kit.rod( [ 1.0, 0.35, 9.04 ], [ 1.14, 0.35, 9.04 ], 0.05, { mat: 'steel', lod: 1 } );
			kit.at( [ 1.18, 0.35, 9.04 ], () => kit.tyre( 0.35, 0.22, { rim: 'gear' } ) ); kit.at( [ 1.07, 0.35, 9.04 ], () => kit.lathe( [ [ 0.05, 0.17 ], [ - 0.02, 0.16 ], [ - 0.02, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );

		} ) ) );
		kit.bone( \`main_door_\${ n }\`, { kind: 'fold', at: H( s * 0.42, 0.99, 8.68 ), axis: [ 0, 0, 1 ], angle: - s * 1.75, from: 0.7, to: 1 } );
		kit.on( \`main_door_\${ n }\`, () => draw( () => kit.mirrored( s, () => { kit.at( [ 0.42, 0.99, 8.68 ], { roll: 0.18 }, () => kit.box( [ - 0.008, - 0.36, - 0.69 ], [ 0.012, 0, 0.69 ], { mat: 'belly', bevel: 0.005, cell: 0.4, lod: 2 } ) ); } ) ) ); kit.piece( 'gear_' + n, { bones: [ 'main_leg_' + n, 'main_door_' + n ] } );

	}
	kit.bone( 'nose_door', { kind: 'fold', at: H( 0.18, 0.98, 5.6 ), axis: [ 0, 0, 1 ], angle: - 1.65, from: 0.7, to: 1 } );
	kit.on( 'nose_door', () => draw( () => kit.at( [ 0.18, 0.98, 5.6 ], { roll: 0.08 }, () => { kit.box( [ - 0.008, - 0.35, - 0.62 ], [ 0.012, 0, 0.62 ], { mat: 'belly', bevel: 0.005, cell: 0.4, lod: 2 } ); } ) ) ); kit.piece( 'gear_n', { bones: [ 'nose_leg', 'nose_door' ] } );

}

/** Heat-seeking missile, 2.9 m, nose at the origin, pointing towards -z. */
function sidewinder( kit ) {

	const r = 0.0635, L = 2.87; kit.lathe( [ [ L, 0 ], [ L, r * 0.8 ], [ L - 0.04, r ], [ 0.16, r ], [ 0.08, r * 0.8 ], [ 0.045, r * 0.62 ] ], { mat: 'store', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.045, r * 0.62 ], [ 0.015, r * 0.42 ], [ 0, 0 ] ], { mat: 'glass', crease: 60, lod: 2, cell: 0 } );
	for ( const [ z, m ] of [ [ 0.62, 'yellow' ], [ 1.02, 'marking' ] ] ) kit.lathe( [ [ z + 0.02, r + 0.0008 ], [ z - 0.02, r + 0.0008 ] ], { mat: m, lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.28, r ], [ 0.5, r + 0.19 ], [ 0.52, r + 0.19 ], [ 0.5, r ] ], - 0.004, 0.004, { mat: 'steel', bevel: 0.001, cell: 0, lod: 2 } ); kit.prism( 'x', [ [ 2.27, r ], [ 2.6, r + 0.255 ], [ 2.84, r + 0.255 ], [ 2.85, r ] ], - 0.005, 0.005, { mat: 'store', bevel: 0.001, cell: 0, lod: 2 } ); } );

}
/** Television or infrared guided missile, 2.49 m, nose at the origin. */
function maverick( kit ) {

	const r = 0.1525; kit.lathe( [ [ 2.49, 0 ], [ 2.49, r * 0.7 ], [ 2.44, r * 0.96 ], [ 2.3, r ], [ 0.42, r ], [ 0.2, r * 0.86 ], [ 0.09, r * 0.66 ] ], { mat: 'mav', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.09, r * 0.66 ], [ 0.03, r * 0.45 ], [ 0, 0 ] ], { mat: 'glass', crease: 70, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.98, r + 0.001 ], [ 0.94, r + 0.001 ] ], { mat: 'yellow', lod: 1, cell: 0 } );
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { kit.prism( 'x', [ [ 0.75, r ], [ 1.98, r + 0.21 ], [ 2.12, r + 0.21 ], [ 2.12, r ] ], - 0.006, 0.006, { mat: 'mav', bevel: 0.002, cell: 0, lod: 2 } ); kit.prism( 'x', [ [ 2.2, r ], [ 2.24, r + 0.2 ], [ 2.44, r + 0.2 ], [ 2.44, r ] ], - 0.006, 0.006, { mat: 'mav', bevel: 0.002, cell: 0, lod: 1 } ); } );

}
/** Low drag bomb, 2.2 m, nose at the origin. */
function bomb( kit ) {

	const r = 0.1365; kit.lathe( [ [ 2.2, 0 ], [ 2.2, r * 0.3 ], [ 1.98, r * 0.42 ], [ 1.62, r * 0.72 ], [ 1.4, r * 0.88 ], [ 1.12, r ], [ 0.78, r ], [ 0.5, r * 0.9 ], [ 0.26, r * 0.66 ], [ 0.1, r * 0.4 ], [ 0.06, r * 0.32 ], [ 0.0, r * 0.2 ], [ 0, 0 ] ], { mat: 'bomb', crease: 30, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.3, r * 0.722 ], [ 0.26, r * 0.67 ] ], { mat: 'yellow', lod: 1, cell: 0 } );

}
function bombTail( kit ) {

	const r = 0.1365; for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => kit.prism( 'x', [ [ 1.66, r * 0.68 ], [ 1.95, r * 1.35 ], [ 2.18, r * 1.35 ], [ 2.18, r * 0.35 ] ], - 0.004, 0.004, { mat: 'bomb', bevel: 0.001, cell: 0, lod: 2 } ) );

}

/** The heavy bomb, 3.3 m: with its own tail, or bare for the laser kit. */
const HEAVY = slick( 0.229, 3.28, true ), BARE = slick( 0.229, 3.28, false );

function stores( kit ) {

	const pylon = ( x, s0, s1, y0 ) => kit.prism( 'y', [ [ x, s0 ], [ x + 0.055, s0 + 0.35 ], [ x + 0.055, s1 - 0.6 ], [ x + 0.01, s1 ], [ x - 0.01, s1 ], [ x - 0.055, s1 - 0.6 ], [ x - 0.055, s0 + 0.35 ] ], y0, 2.15, { mat: 'belly', bevel: 0.006, smooth: 30, lod: 3 } );
	kit.both( side => {

		// what hangs there is chosen in src/sim/loadouts.js; the usual load first. Everything leaves left, right, left, right, the inner row of bombs before the outer one
		const k = LR( side ), turn = kit.flipped ? 0 : 1, one = ( slot, option, weapon, nth, at, ...what ) => kit.fit( slot, option, () => kit.store( weapon, nth, () => kit.at( at, () => { for ( const [ key, fn ] of what ) kit.stamp( key, () => fn( kit ) ); } ) ) ), missile = [ 'sidewinder', sidewinder ];
		part( kit, 'missile_' + k, () => one( 'tips', 'aim9', 'aim9', turn, [ 4.93, 2.2, 8.55 ], missile ) );
		part( kit, 'pylon_out_' + k, () => {

			pylon( 3.05, 8.15, 10.45, 1.8 ); kit.fit( 'outer', [ 'maverick', 'gbu12' ], () => kit.box( [ 3.0, 1.655, 8.3 ], [ 3.1, 1.82, 10.2 ], { mat: 'dark', bevel: 0.012, lod: 2 } ) ); kit.fit( 'outer', 'aim9', () => kit.box( [ 3.01, 1.72, 8.4 ], [ 3.09, 1.82, 10.3 ], { mat: 'store', bevel: 0.012, lod: 2 } ) );
			one( 'outer', 'maverick', 'maverick', turn, [ 3.05, 1.5, 7.9 ], [ 'maverick', maverick ] ); one( 'outer', 'aim9', 'aim9', turn, [ 3.05, 1.655, 7.9 ], missile ); one( 'outer', 'gbu12', 'mk82', turn, [ 3.05, 1.52, 8.2 ], [ 'bomb', bomb ], [ 'guidance', guidance ] );

		} );
		part( kit, 'pylon_in_' + k, () => { pylon( 1.81, 7.5, 10.45, 1.78 ); kit.fit( 'inner', [ 'mk82', 'gbu12' ], () => { kit.tube( [ [ 1.81, 1.72, 7.95 ], [ 1.81, 1.72, 10.1 ] ], 0.075, { mat: 'paint', seg: 10, lod: 2 } ); for ( const s of [ 8.75, 9.45 ] ) for ( const k of [ - 1, 1 ] ) kit.rod( [ 1.81, 1.7, s ], [ 1.81 + k * 0.11, 1.62, s ], 0.02, { mat: 'steel', lod: 0 } ); } ); one( 'inner', 'mk84', 'mk82', turn, [ 1.81, 1.52, 7.45 ], [ 'heavy bomb', HEAVY ] ); one( 'inner', 'gbu10', 'mk82', turn, [ 1.81, 1.52, 7.45 ], [ 'heavy bare', BARE ], [ 'heavy guidance', bigGuidance ] ); for ( const [ x, row ] of [ [ 1.668, 0 ], [ 1.952, 2 ] ] ) { const at = [ x, 1.55, 8.2 ]; one( 'inner', [ 'mk82', 'gbu12' ], 'mk82', row + turn, at, [ 'bomb', bomb ] ); one( 'inner', 'mk82', 'mk82', row + turn, at, [ 'bomb tail', bombTail ] ); one( 'inner', 'gbu12', 'mk82', row + turn, at, [ 'guidance', guidance ] ); } } );

	} );
	// targeting pod on the right cheek of the intake: faceted glass nose, round body
	part( kit, 'pod', () => kit.at( [ 0.98, 1.22, 0 ], () => { kit.lathe( [ [ 7.2, 0 ], [ 7.19, 0.09 ], [ 7.05, 0.145 ], [ 5.42, 0.152 ], [ 5.36, 0.146 ] ], { mat: 'store', lod: 3, crease: 40 } ); kit.prism( 'x', [ [ 5.37, 0.145 ], [ 5.12, 0.1 ], [ 5.0, 0.0 ], [ 5.12, - 0.1 ], [ 5.37, - 0.145 ] ], - 0.1, 0.1, { mat: 'glass', bevel: 0.02, cell: 0, lod: 2 } ); for ( const s of [ 5.9, 6.6 ] ) kit.lathe( [ [ s, 0.153 ], [ s + 0.008, 0.153 ] ], { mat: 'seam', lod: 0 } ); kit.prism( 'y', [ [ - 0.32, 5.7 ], [ - 0.05, 5.9 ], [ - 0.05, 6.7 ], [ - 0.32, 6.9 ] ], - 0.05, 0.06, { mat: 'belly', bevel: 0.01, lod: 2 } ); } ) );

}

function markings( kit, FIN ) {

	// home base, year and serial on the fin, squadron colour on its tip; the serial and the squadron differ from jet to jet
	for ( const s of [ 1, - 1 ] ) {

		const f = ( t, x, lift = 0 ) => { const q = foilPoint( FIN[ 0 ], FIN[ 1 ], t, x, s, { ...LENS, up: [ 1, 0, 0 ] } ); q[ 0 ] += s * lift; return q; }, on = ( t, x, fn ) => kit.stand( f( t, x ), [ s, 0, 0 ], () => kit.at( [ 0, 0.005, 0 ], fn ), UP );
		part( kit, 'fin', () => {

		on( 0.47, 0.41, () => kit.digits( 'SW', 0.46, { mat: 'marking' } ) );
		on( 0.23, 0.36, () => { kit.at( [ - 0.3, 0, - 0.07 ], () => kit.digits( 'AF', 0.11, { mat: 'marking' } ) ); kit.at( [ - 0.3, 0, 0.07 ], () => kit.digits( '91', 0.11, { mat: 'marking' } ) ); kit.at( [ 0.06, 0, 0 ], () => kit.number( 3, 0.24, { mat: 'marking' } ) ); } );
		kit.variant( BANDS.length, i => kit.skin( ( u, v ) => f( 0.88 + 0.08 * v, s > 0 ? 0.985 - 0.97 * u : 0.015 + 0.97 * u, 0.0025 ), [ 8, 1 ], 0.8, { mat: BANDS[ i ][ 0 ], lod: 3 } ), null, 'squadron' );

		} );
		kit.stand( [ s * ( section( 11.1 ).pts[ 1 ][ 0 ] + 0.001 ), 2.42, 11.1 ], [ s, 0, 0.032 ], () => kit.starbar( 0.15, { mat: 'marking' } ), UP );
		// stencils
		const side = ( sa, y, fn ) => { const x = section( sa ).pts[ 1 ][ 0 ], d = section( sa + 0.05 ).pts[ 1 ][ 0 ] - x; kit.stand( [ s * ( x + 0.001 ), y, sa ], [ s, 0, - d / 0.05 ], fn, UP ); }, text = ( t, h, o ) => kit.digits( t, h, { mat: 'marking', lift: 0.002, lod: 0, ...o } );
		side( 4.35, 2.52, () => { text( 'RESCUE', 0.045 ); kit.mark( [ [ s * - 0.17, 0 ], [ s * - 0.24, - 0.035 ], [ s * - 0.24, 0.035 ] ], { mat: 'yellow', lift: 0.002, lod: 0 } ); } ); side( 7.35, 2.36, () => { text( 'NO STEP', 0.03 ); kit.at( [ 0, 0, 0.07 ], () => text( 'GROUND HERE', 0.022 ) ); } ); side( 12.7, 2.12, () => text( 'HOT BRAKES', 0.026 ) );
		part( kit, 'intake', () => kit.stand( [ s * 0.665, 1.5, 4.62 ], [ s, 0, - 0.07 ], () => { kit.mark( [ [ 0, - 0.1 ], [ - 0.1, 0.07 ], [ 0.1, 0.07 ] ], { mat: 'band0', lift: 0.002, lod: 1 } ); kit.at( [ 0, 0, 0.11 ], () => text( 'DANGER', 0.035 ) ); kit.at( [ 0, 0, 0.16 ], () => text( 'JET INTAKE', 0.028 ) ); }, UP ) );
		for ( const [ x, t ] of [ [ 0.95, 7.6 ], [ 1.05, 9.4 ] ] ) kit.stand( [ s * x, wingTop( x, t ) + 0.001, t ], UP, () => text( 'NO STEP', 0.045 ) );

	}
}

/** Torn ends, broken brackets: shown when the simulation says a piece hangs or is gone. */
function stumps( kit, FIN ) {

	/** Outline of a section, from its rear edge below round the nose to its rear edge above, up to a share of its chord. */
	const ring = ( f, to, n = 8 ) => Array.from( { length: 2 * n + 1 }, ( _, j ) => { const w = j / n - 1; return f( 0.01 + ( to - 0.01 ) * w * w, w < 0 ? - 1 : 1 ); } ), Z = [ 0, 0, 1 ], BACKWARDS = [ 0, 0, - 1 ], round = ( pts, s ) => pts.map( p => [ ...p, s ] );
	const front = round( section( 1.9 ).pts, 1.9 ); kit.stump( 'nose', () => rip( kit, front, BACKWARDS, { long: 0.2, width: 0.14, hollow: true, stringers: 3, cables: 3, seed: 3 , rib: false } ) ); part( kit, 'nose', () => kit.stump( 'nose', () => rip( kit, front, Z, { long: 0.16, width: 0.16, stringers: 0, cables: 0, rib: false, inside: 'inside', seed: 4, edge: false } ) ) );
	// sill with its hooks, broken hinge behind the seat; from afar the dark of the open cockpit
	kit.stump( 'canopy', () => {

		const end = BUBBLE[ 0 ] + ( BUBBLE[ 1 ] - BUBBLE[ 0 ] ) * HOOP, sill = ( s, k, y = 0 ) => { const [ x, h ] = section( s ).pts[ 0 ]; return [ k * x, h + y, s ]; };
		for ( const k of [ - 1, 1 ] ) { kit.tube( [ 2.95, 3.6, 4.4, end ].map( s => sill( s, k * 0.985, 0.008 ) ), 0.012, { mat: 'alu', seg: 4, lod: 1 } ); for ( const s of [ 3.5, 4.1, 4.7 ] ) { const p = sill( s, k * 0.97 ); kit.box( [ p[ 0 ] - 0.012, p[ 1 ], s - 0.03 ], [ p[ 0 ] + 0.012, p[ 1 ] + 0.05, s + 0.03 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } ); } kit.box( [ k * 0.4 - 0.03, 2.74, end - 0.04 ], [ k * 0.4 + 0.03, 2.88, end + 0.08 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); }
		kit.polys( [ { v: [ 2.9, end ].map( s => sill( s, 1, - 0.08 ) ).concat( [ end, 2.9 ].map( s => sill( s, - 1, - 0.08 ) ) ) } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } );

	} );
	// intake: ragged edge round the duct; the piece that fell shows its double wall
	const mouth = round( chin( LIP, 0.72, 1.72, 0.98, 0.32 ).pts, LIP ); kit.stump( 'intake', () => rip( kit, mouth, BACKWARDS, { long: 0.3, width: 0.24, hollow: true, rib: false, stringers: 8, cables: 4, under: 'belly', mat: 'belly', seed: 5 } ) ); part( kit, 'intake', () => kit.stump( 'intake', () => rip( kit, mouth, Z, { long: 0.18, width: 0.26, hollow: true, rib: false, stringers: 4, cables: 2, mat: 'belly', seed: 6, edge: false } ) ) );
	// ring of the nozzle without its flaps: broken links all round, drives hanging out
	kit.stump( 'nozzle', () => { const c = Array.from( { length: 20 }, ( _, i ) => [ Math.cos( i / 20 * TAU ) * 0.5, 2.01 + Math.sin( i / 20 * TAU ) * 0.5, 14.43 ] ); rip( kit, c, Z, { long: 0.16, width: 0.11, hollow: true, rib: false, stringers: 10, cables: 3, mat: 'flap0', under: 'flap0', inside: 'burner', seed: 7 } ); } );
	{ const foot = ring( ( c, f ) => foilPoint( FIN[ 0 ], FIN[ 1 ], RUDDER[ 0 ], c, f, { ...LENS, up: [ 1, 0, 0 ] } ), 0.98 ), end = { width: 0.2, stringers: 4 }; kit.stump( 'fin', () => rip( kit, foot, UP, { ...end, down: [ 0.4, - 0.2, 1 ], long: 0.26, deep: 0.05, rib: false, cables: 3, seed: 8, spars: [ [ 0.25, 0.26 ], [ 0.5, 0.12 ], [ 0.75, 0.2 ] ] } ), 2 ); part( kit, 'fin', () => kit.stump( 'fin', () => rip( kit, foot, [ 0, - 1, 0 ], { ...end, down: [ 1, 0, 0.3 ], long: 0.14, deep: 0.06, rib: false, cables: 2, seed: 9, edge: false } ), 2 ) ); }
	kit.both( side => {

		const k = LR( side ), n = side > 0 ? 0 : 20, X = [ 1, 0, 0 ], IN = [ - 1, 0, 0 ], cut = t => ring( ( c, f ) => foilPoint( WING[ 1 ], WING[ 2 ], t, c, f, LENS ), 0.785 ), inner = cut( FLAP[ 0 ] ), mid = cut( FLAP[ 1 ] );
		kit.stump( 'wing_' + k, () => rip( kit, inner, X, { long: 0.4, width: 0.28, stringers: 6, cables: 4, seed: 10 + n, spars: [ [ 0.1, 0.2 ], [ 0.3, 0.42 ], [ 0.5, 0.16 ], [ 0.68, 0.36 ], [ 0.88, 0.22 ] ] } ), 2 );
		part( kit, 'wing_' + k, () => { kit.stump( 'wing_' + k, () => rip( kit, inner, IN, { long: 0.26, width: 0.3, seed: 11 + n, spars: [ [ 0.3, 0.06 ], [ 0.68, 0.3 ] ], edge: false } ), 2 ); kit.stump( 'outer_' + k, () => rip( kit, mid, X, { long: 0.34, width: 0.22, stringers: 5, cables: 3, seed: 12 + n, spars: [ [ 0.15, 0.24 ], [ 0.4, 0.4 ], [ 0.62, 0.12 ], [ 0.84, 0.26 ] ] } ), 2 ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'outer_' + k, () => rip( kit, mid, IN, { long: 0.22, width: 0.24, seed: 13 + n, spars: [ [ 0.15, 0.05 ], [ 0.62, 0.22 ] ], edge: false } ), 2 ) );
		// the tailplane turns on one shaft: it snaps off with a rag of the root
		const pivot = [ 0.94, 2.0, 13.35 ], root = ring( ( c, f ) => foilPoint( STAB[ 0 ], STAB[ 1 ], 0.01, c, f, LENS ), 0.98, 6 ); kit.stump( 'stab_' + k, () => { kit.rod( pivot, [ 1.1, 1.975, 13.36 ], 0.075, { mat: 'steel', seg: 12, lod: 2 } ); kit.rod( [ 1.09, 1.975, 13.36 ], [ 1.16, 1.96, 13.38 ], 0.05, { mat: 'alu', seg: 7, lod: 1 } ); for ( const [ s, l ] of [ [ 13.1, 0.24 ], [ 13.55, 0.32 ] ] ) kit.tube( [ [ 0.96, 2.0, s ], [ 1.06, 1.97, s + 0.02 ], [ 1.1, 1.97 - l, s + 0.08 ] ], 0.01, { mat: 'black', seg: 4, lod: 1 } ); }, 2 );
		part( kit, 'stab_' + k, () => kit.stump( 'stab_' + k, () => rip( kit, root, IN, { long: 0.12, width: 0.22, deep: 0.004, rib: false, stringers: 2, cables: 1, seed: 14 + n, edge: false } ), 2 ) );
		const fin = ring( ( c, f ) => foilPoint( ...VENTRAL, 0.04, c, f, { ...LENS, up: [ 1, 0, 0 ] } ), 0.98, 5 ); kit.stump( 'ventral_' + k, () => rip( kit, fin, [ 0.3, - 1, 0 ], { long: 0.1, width: 0.2, deep: 0.02, rib: false, stringers: 2, cables: 0, seed: 15 + n } ) );
		// brackets of the flaperon, lugs of the pylons, cable of the missile
		const low = ( x, s ) => { const r = lead( x ); return foilPoint( WING[ 1 ], WING[ 2 ], ( x - 1.2 ) / 3.52, clamp( ( s - r.at[ 2 ] ) / r.chord, 0, 1 ), - 1, LENS )[ 1 ]; };
		part( kit, 'wing_' + k, () => { kit.stump( 'flap_' + k, () => { for ( const x of [ 1.5, 2.3, 3.1 ] ) { const r = lead( x ), s = r.at[ 2 ] + r.chord * 0.785; kit.box( [ x - 0.015, 2.17, s - 0.03 ], [ x + 0.015, 2.23, s + 0.1 ], { mat: 'alu', bevel: 0, cell: 0, lod: 0 } ); } } ); for ( const [ id, x, a, b ] of [ [ 'pylon_in_', 1.81, 8.4, 9.3 ], [ 'pylon_out_', 3.05, 9.0, 9.8 ] ] ) kit.stump( id + k, () => lugs( kit, [ x, low( x, a ), [ a, b ] ] ) ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'missile_' + k, () => { for ( const s of [ 9.5, 10.4, 11.1 ] ) kit.box( [ 4.85, 2.185, s - 0.05 ], [ 4.875, 2.215, s + 0.05 ], { mat: 'steel', bevel: 0, cell: 0, lod: 0 } ); kit.tube( [ [ 4.86, 2.2, 9.3 ], [ 4.9, 2.17, 9.33 ], [ 4.91, 2.06, 9.42 ] ], 0.007, { mat: 'black', seg: 4, lod: 0 } ); } ) );

	} );
	kit.stump( 'pod', () => { for ( const s of [ 5.95, 6.55 ] ) kit.box( [ 0.7, 1.27, s - 0.05 ], [ 0.8, 1.35, s + 0.05 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); kit.tube( [ [ 0.73, 1.3, 6.2 ], [ 0.82, 1.28, 6.22 ], [ 0.84, 1.05, 6.3 ] ], 0.01, { mat: 'black', seg: 4, lod: 1 } ); } );

}
`;export{e as default};