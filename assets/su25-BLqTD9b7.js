var e=`// Su-25SM. Written in the drawing frame of its definition: x right, y above the ground, s metres aft of the nose cone ( the probes reach ahead of it ); at( .. ) moves the kit there.
// Body, canopy, wing, engines and tail lie on the plates of src/sim/vehicles/defs/su25.js; what is on them follows photographs and docs/reference/aircraft.md 2.2.
// What can come off is in src/sim/vehicles/pieces/su25.js: part() puts brackets round it, stumps() draws what is left.
import { applyScheme } from './plates.js';
import { octagon, rib, ribsOf, ribBetween, foilPoint, mix, clamp, sub, cross, unit } from './geometry.js';
import { TEX } from './kit.js';
import { rip, lugs, plates, laserBomb } from './breaks.js';
import DEF, { STANCE } from '../../sim/vehicles/defs/su25.js';

// two frames, as in the definition: the drawing with the body level ( drawn(), L() ), and the aircraft on its wheels, nose up, for gear and fin ( stood(), H() )
const S0 = 7.1, Y0 = 2.05, COS = Math.cos( STANCE.pitch ), SIN = Math.sin( STANCE.pitch ), [ [ FY, FS ], [ TY, TS ] ] = [ STANCE.from, STANCE.to ];
const H = ( x, y, s ) => [ x, y - Y0, s - S0 ], turn = ( [ x, y, s ] ) => [ x, y * COS - s * SIN, s * COS + y * SIN ], L = ( x, y, s ) => { const [ , a, b ] = turn( [ x, y - FY, s - FS ] ); return H( x, TY + a, TS + b ); };
/** Runs fn in the drawing with the body level. Also the frame of the room in src/render/cockpit/su25.js. */
export const drawn = ( kit, fn ) => kit.at( L( 0, 0, 0 ), { pitch: STANCE.pitch }, fn );
const stood = ( kit, fn ) => kit.at( H( 0, 0, 0 ), fn );
/** The plates of the definition turned back into the drawing. */
const PLAN = { ...DEF, armor: DEF.armor.map( p => ( { ...p, verts: p.verts.map( ( [ x, y, z ] ) => { const a = y + Y0 - TY, b = z + S0 - TS; return H( x, FY + a * COS + b * SIN, FS + b * COS - a * SIN ); } ) } ) ) };
const UP = [ 0, 1, 0 ], TAU = Math.PI * 2, smooth = t => t * t * ( 3 - 2 * t );

/** Plates the model leaves on purpose: the tail ends in a round parachute box, the boom over it is round; the lip of the intakes is thick and round, the jet pipes are open; the pods on the tips have pointed noses and tails; roots, the tips of the wing and the rear end of the probe are inside other parts; the ends of tailplane and fin are round. Checked by test/vehicle-view.test.js. */
export const OFF_PLATES = /^(body_rear|probe_rear|boom|nac0_|nac_|tip_|wing_root|wing_tip|stab_root|stab_tip|fin_root|fin_tip)/;

/** Smooth curve through [ x, y, slope? ] that does not swing past its points. */
function curve( pts ) {

	const n = pts.length, d = []; for ( let i = 0; i + 1 < n; i ++ ) d.push( ( pts[ i + 1 ][ 1 ] - pts[ i ][ 1 ] ) / ( pts[ i + 1 ][ 0 ] - pts[ i ][ 0 ] ) );
	const m = pts.map( ( p, i ) => p[ 2 ] ?? ( i === 0 ? d[ 0 ] : i === n - 1 ? d[ n - 2 ] : d[ i - 1 ] * d[ i ] <= 0 ? 0 : 2 * d[ i - 1 ] * d[ i ] / ( d[ i - 1 ] + d[ i ] ) ) );
	return x => { let i = 0; while ( i < n - 2 && pts[ i + 1 ][ 0 ] < x ) i ++; const a = pts[ i ], b = pts[ i + 1 ], h = b[ 0 ] - a[ 0 ], t = clamp( ( x - a[ 0 ] ) / h, 0, 1 ); return a[ 1 ] * ( 1 + 2 * t ) * ( 1 - t ) ** 2 + m[ i ] * h * t * ( 1 - t ) ** 2 + b[ 1 ] * t * t * ( 3 - 2 * t ) + m[ i + 1 ] * h * t * t * ( t - 1 ); };

}
/** Straight lines through the points. */
const line = pts => x => { let i = 0; while ( i < pts.length - 2 && pts[ i + 1 ][ 0 ] < x ) i ++; const a = pts[ i ], b = pts[ i + 1 ], t = clamp( ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ), 0, 1 ); return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t; };

// ---------------------------------------------------------------- body

// the sections of the definition as curves: half width, top, bottom, corner cuts above and below
export const WIDE = curve( [ [ 0, 0.16 ], [ 1.0, 0.37 ], [ 1.97, 0.54 ], [ 2.86, 0.59 ], [ 3.3, 0.61 ], [ 3.8, 0.62 ], [ 7.04, 0.62 ], [ 9.9, 0.56 ], [ 12.2, 0.4 ], [ 14.2, 0.19 ] ] ), TOP = curve( [ [ 0, 1.9 ], [ 1.0, 2.23 ], [ 1.97, 2.53 ], [ 2.86, 2.62 ], [ 3.3, 2.67 ], [ 3.8, 2.72 ], [ 7.04, 3.03 ], [ 9.9, 2.95 ], [ 12.2, 2.87 ], [ 14.2, 2.72 ] ] );
const BOTTOM = curve( [ [ 0, 1.68 ], [ 1.0, 1.5 ], [ 1.97, 1.37 ], [ 2.86, 1.34 ], [ 3.3, 1.33 ], [ 3.8, 1.32 ], [ 7.04, 1.29 ], [ 8.95, 1.43 ], [ 9.9, 1.5 ], [ 10.82, 1.72 ], [ 12.2, 2.05 ], [ 14.2, 2.32 ] ] ), SHOULDER = line( [ [ 0, 0.3 ], [ 1.0, 0.25 ], [ 1.97, 0.2 ], [ 9.9, 0.2 ], [ 12.2, 0.45 ] ] ), BILGE = line( [ [ 0, 0.3 ], [ 1.0, 0.42 ], [ 9.9, 0.42 ], [ 12.2, 0.45 ] ] );
/** Height of the wavy line where the camouflage ends and the light blue of the belly begins; k = 1 right, - 1 left. */
const TIDE = curve( [ [ 0, 1.8 ], [ 1.0, 1.84 ], [ 1.97, 1.82 ], [ 3.8, 1.86 ], [ 7.04, 1.92 ], [ 9.9, 2.12 ], [ 12.2, 2.38 ], [ 14.2, 2.5 ] ] ), tide = ( s, k ) => TIDE( s ) + Math.min( 1, 0.25 + s * 0.4 ) * ( 0.1 * Math.sin( 2.3 * s + 1.1 * k ) + 0.06 * Math.sin( 4.9 * s + 2.3 * k + 1 ) );
const GUN = { x0: - 0.262, x1: - 0.138, s0: 1.24, s1: 1.78, y: 1.5, roof: 1.62 };
/** Section of the body: the octagon of the definition with a point on each side at the edge of the camouflage, and ( port ) two at the sides of the opening for the gun. r: radius of every corner. */
const cutAt = ( s, port ) => {

	const [ a, b, c, d, e, f, g, h ] = octagon( s, WIDE( s ), TOP( s ), BOTTOM( s ), SHOULDER( s ), BILGE( s ) ).pts, side = ( p, q, k ) => [ p[ 0 ], clamp( tide( s, k ), q[ 1 ] + 0.015, p[ 1 ] - 0.015 ) ], open = s >= 1.97 && s <= 7.04 ? 0 : 0.14, gap = port ? [ Math.min( - GUN.x1, d[ 0 ] * 0.5 ), Math.min( - GUN.x0, d[ 0 ] * 0.97 ) ].map( x => [ - x, d[ 1 ] ] ) : [];
	const end = clamp( ( s - 13.89 ) / 0.31, 0, 1 ), k = s < 0.06 ? 0.8 + 0.2 * Math.sqrt( 1 - ( 1 - s / 0.06 ) ** 2 ) : 1 - 0.72 * ( 1 - Math.sqrt( 1 - end * end ) ), y = s < 1 ? 1.79 : 2.52;
	return { z: s, pts: [ a, b, side( b, c, 1 ), c, d, ...gap, e, f, side( g, f, - 1 ), g, h ].map( p => [ p[ 0 ] * k, y + ( p[ 1 ] - y ) * k ] ), r: [ open, 0.14, 0, 0.2, 0.2, ...gap.map( () => 0 ), 0.2, 0.2, 0, 0.14, open ] };

};
const NOSE = [ 0, 0.015, 0.06, 0.5, 1.0, GUN.s0, 1.62, GUN.s1, 1.97 ].map( s => cutAt( s, true ) ), TRUNK = [ 1.97, 2.4, 2.86, 3.08, 3.3, 3.55, 3.8, 4.3, 4.75, 5.2, 5.8, 7.04, 8.6, 9.9, 11.0, 11.6, 12.2, 12.75, 13.3, 13.89, 14.06, 14.16, 14.2 ].map( s => cutAt( s, false ) );
/** Corners rounded the way kit.tubular() does it, from the upper right one down, round the belly and up the left side, 5 points each. */
const rounded = q => q.pts.flatMap( ( p, i ) => { const n = q.pts.length, a = q.pts[ ( i + n - 1 ) % n ], b = q.pts[ ( i + 1 ) % n ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ), lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ), r = Math.min( q.r[ i ], la * 0.45, lb * 0.45 ), o = [ ...p, q.z ], f = mix( o, [ ...a, q.z ], r / la ), e = mix( o, [ ...b, q.z ], r / lb ); return [ 0, 0.25, 0.5, 0.75, 1 ].map( t => mix( mix( f, o, t ), mix( o, e, t ), t ) ); } );
const ROUND = new Map( [ NOSE, TRUNK ].map( set => [ set, set.map( rounded ) ] ) ), OUTLINES = new Map();
/** Outline of the skin at station s, straight between the sections as it is drawn: 60 points in front of the windscreen, 50 behind it. */
const outline = s => { let o = OUTLINES.get( s ); if ( ! o ) { const set = s < 1.97 ? NOSE : TRUNK, R = ROUND.get( set ); let i = 0; while ( i < set.length - 2 && set[ i + 1 ].z < s ) i ++; const t = clamp( ( s - set[ i ].z ) / ( set[ i + 1 ].z - set[ i ].z ), 0, 1 ); OUTLINES.set( s, o = R[ i ].map( ( p, k ) => mix( p, R[ i + 1 ][ k ], t ) ) ); } return o; };
/** Half width of the skin at station s and height y. */
const sideX = ( s, y ) => { const p = outline( s ); let x = 0; for ( let i = 0; i + 1 < 25; i ++ ) { const [ a, b ] = [ p[ i ], p[ i + 1 ] ]; if ( ( a[ 1 ] - y ) * ( b[ 1 ] - y ) <= 0 && a[ 1 ] !== b[ 1 ] ) x = Math.max( x, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( y - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ); } return x; };

// ---------------------------------------------------------------- canopy

export const CROWN = line( [ [ 1.97, 2.53 ], [ 2.86, 3.04 ], [ 3.3, 3.16 ], [ 3.8, 3.16 ], [ 7.04, 3.03 ] ] );
/** Corners of the right half of the canopy at station s, flat facets between them: middle, upper corner, corner on the side, sill. */
export const arch = s => { const w = WIDE( s ), x = w - 0.2 * w, sill = TOP( s ), h = Math.max( 0, CROWN( s ) - sill ); return [ [ 0, sill + h ], [ x - 0.4425 * h, sill + h ], [ x - 0.0825 * h, sill + 0.55 * h ], [ x, sill ] ]; };
/** Point of the canopy: q = 0 in the middle, 1 and 2 on the corners, 3 on the sill, negative on the left; lift = metres off the glass. */
export const crown = ( s, q, lift = 0 ) => { const p = arch( s ), a = Math.abs( q ), i = Math.min( 2, Math.floor( a ) ), t = a - i, x = p[ i ][ 0 ] + ( p[ i + 1 ][ 0 ] - p[ i ][ 0 ] ) * t, y = p[ i ][ 1 ] + ( p[ i + 1 ][ 1 ] - p[ i ][ 1 ] ) * t, c = p[ 3 ][ 1 ] - 0.25, d = Math.hypot( x, y - c ); return [ ( x + x / d * lift ) * Math.sign( q || 1 ), y + ( y - c ) / d * lift, s ]; };

// ---------------------------------------------------------------- engines, wing, tail

// stations of the engines count from an intake lip at 5.76; BACK moves them to where the definition has it
const BACK = Math.min( ...PLAN.armor.find( p => p.id === 'nac1_0r' ).verts.map( p => p[ 2 ] ) ) + S0 - 5.76, moved = rows => rows.map( ( [ s, ...r ] ) => [ s + BACK, ...r ] );
const LIP = 5.76 + BACK, PATH = { duct: moved( [ [ 7.3, 0.36, 0.36 ], [ 6.5, 0.35, 0.385 ], [ 5.98, 0.352, 0.405 ] ] ), lip: moved( [ [ 5.98, 0.352, 0.405 ], [ 5.86, 0.362, 0.418 ], [ 5.79, 0.378, 0.436 ], [ 5.76, 0.405, 0.464 ], [ 5.775, 0.425, 0.486 ], [ 5.84, 0.44, 0.502 ] ] ), skin: moved( [ [ 5.84, 0.44, 0.502 ], [ 6.2, 0.46, 0.528 ], [ 6.7, 0.48, 0.553 ], [ 8.4, 0.481, 0.553 ], [ 10.11, 0.48, 0.553 ], [ 10.5, 0.452, 0.512 ], [ 11.08, 0.398, 0.442 ], [ 11.65, 0.336, 0.366 ] ] ) };
const NACX = line( moved( [ [ 10.02, 0.95 ], [ 11.65, 0.84 ] ] ) ), NACY = line( moved( [ [ 5.76, 2.0 ], [ 6.7, 1.98 ], [ 10.11, 1.98 ], [ 11.65, 2.0 ] ] ) ), SQUARE = curve( moved( [ [ 5.8, 2.2 ], [ 6.3, 2.45 ], [ 7, 2.62 ], [ 10.11, 2.62 ], [ 11.65, 2.0 ] ] ) );
/** Point on an engine: t along a path of [ station, half width, half height ], angle a from the outer side downwards. Round lip, raked so that its upper edge leads, squarer in the middle. */
const nacelle = ( path, t, a, lift = 0 ) => { const q = t * ( path.length - 1 ), i = Math.min( path.length - 2, Math.floor( q ) ), [ s, w, h ] = mix( path[ i ], path[ i + 1 ], q - i ), e = 2 / SQUARE( s ), c = Math.cos( a ), d = - Math.sin( a ), up = Math.sign( d ) * Math.abs( d ) ** e; return [ NACX( s ) + Math.sign( c ) * Math.abs( c ) ** e * ( w + lift ), NACY( s ) + up * ( h + lift ), s - 0.09 * up * clamp( 1 - ( s - LIP ) / 0.6, 0, 1 ) ]; };
const along = ( path, s ) => { let i = 0; while ( i < path.length - 2 && path[ i + 1 ][ 0 ] < s ) i ++; return ( i + ( s - path[ i ][ 0 ] ) / ( path[ i + 1 ][ 0 ] - path[ i ][ 0 ] ) ) / ( path.length - 1 ); };

const LENS = { lens: true }, SIDE = { lens: true, up: [ 1, 0, 0 ] }, [ ROOT, TIP ] = ribsOf( PLAN, 'wing', Y0, S0 ), TOOTH = 3.85, LEAD = 0.06;
/** Rib of the wing at x. Outside the saw tooth the nose of the wing stands 6 cm further forward. */
const wingRib = ( x, out = x > TOOTH ) => { const r = ribBetween( ROOT, TIP, ( x - 0.5 ) / 6.45 ); return out ? { at: [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] - LEAD ], chord: r.chord + LEAD, thick: r.thick * r.chord / ( r.chord + LEAD ) } : r; };
const wing = ( x, c, face ) => { const a = wingRib( x ), b = { ...a, at: [ a.at[ 0 ] + 1, a.at[ 1 ], a.at[ 2 ] ] }; return face ? foilPoint( a, b, 0, c, face, LENS ) : mix( foilPoint( a, b, 0, c, 1, LENS ), foilPoint( a, b, 0, c, - 1, LENS ), 0.5 ); }, below = ( x, s ) => { const r = wingRib( x ); return wing( x, clamp( ( s - r.at[ 2 ] ) / r.chord, 0, 1 ), - 1 )[ 1 ]; };
const FLAPS = [ [ 1.5, 2.7 ], [ 2.7, 3.9 ] ], FLAP = 0.7, AILERON = 0.72, AILERONS = [ 4.05, 6.6 ];
const STAB = ribsOf( PLAN, 'stab', Y0, S0 ), ELEVATOR = 0.66, FIN = ribsOf( DEF, 'fin', Y0, S0 ), RUDDER = 0.72, finShare = y => ( y - FIN[ 0 ].at[ 1 ] ) / ( FIN[ 1 ].at[ 1 ] - FIN[ 0 ].at[ 1 ] ), finRib = y => ribBetween( ...FIN, finShare( y ) );
const onFin = ( y, c, face ) => foilPoint( ...FIN, finShare( y ), c, face, SIDE );
/** Heights on the fin above the ground: rudder in two pieces, lower edge of the radome in the tip. */
const RUDDERS = [ [ 2.47, 3.5 ], [ 3.515, 3.98 ] ], CAP = 4.23;
const POD = { x: 6.95, y: 2.42, w: curve( [ [ 7.53, 0 ], [ 7.55, 0.04 ], [ 7.62, 0.105 ], [ 7.8, 0.18 ], [ 8.05, 0.232, 0.02 ], [ 9.04, 0.232, - 0.03 ], [ 9.65, 0.18 ] ] ), h: curve( [ [ 7.53, 0 ], [ 7.55, 0.028 ], [ 7.62, 0.075 ], [ 7.8, 0.135 ], [ 8.05, 0.172, 0.02 ], [ 9.04, 0.172, - 0.06 ], [ 9.65, 0.035 ] ] ), hinge: 9.04 };
/** Point on the pod at the tip of the wing: a rounded box in section, pointed in front, with a flat edge behind. */
const pod = ( s, a, lift = 0 ) => { const e = 2 / ( 2 + 1.7 * clamp( ( s - 7.6 ) / 0.45, 0, 1 ) ), c = Math.cos( a ), d = Math.sin( a ); return [ POD.x + Math.sign( c ) * Math.abs( c ) ** e * ( POD.w( s ) + lift ), POD.y + Math.sign( d ) * Math.abs( d ) ** e * ( POD.h( s ) + lift ), s ]; };
// ---------------------------------------------------------------- what comes off

/** The wing breaks beside the engine, where the flaps begin, and where the aileron begins; the tailplane at the skin of the body; the cowlings along their joints ( u along PATH.skin ). */
const BREAK = FLAPS[ 0 ][ 0 ], SPLIT = AILERONS[ 0 ], STUB = 0.13, FRONT = 2 / 7, REAR = 4 / 7, JOINT = [ 6.7 + BACK, 10.11 + BACK ];
/** Front edge crumpled in waves: 1 at the edge, 0 half a metre behind it. */
const crumple = ( x, s, lead ) => 0.7 * clamp( 1 - ( s - lead ) / 0.5, 0, 1 ) * ( 0.6 + 0.4 * Math.sin( x * 9 ) ), dent = p => crumple( p[ 0 ], p[ 2 ], wingRib( Math.abs( p[ 0 ] ) ).at[ 2 ] );
/** How far sheet metal follows a blow, 0 where it is held. The inner wing carries other pieces: it stays where those sit. */
const GIVE = {
	nose: p => ( 1.5 - p[ 2 ] ) / 1.1, wing: p => dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - BREAK ) * 4, 0, 1 ) * clamp( ( SPLIT - Math.abs( p[ 0 ] ) ) * 4, 0, 1 ), outer: p => Math.max( ( Math.abs( p[ 0 ] ) - 5.9 ) / 1.2, dent( p ) * clamp( ( Math.abs( p[ 0 ] ) - SPLIT ) * 4, 0, 1 ) ),
	flap_in: p => ( p[ 2 ] - 8.4 ) / 0.8, flap_out: p => ( p[ 2 ] - 8.5 ) / 0.7, intake: p => 0.7 * ( JOINT[ 0 ] - p[ 2 ] ) / 0.6, cowl: p => 0.7 * ( p[ 2 ] - JOINT[ 1 ] - 0.1 ) / 1.2, stab: p => ( Math.abs( p[ 0 ] ) - 0.5 ) / 1.7, fin: p => ( p[ 1 ] - 2.7 ) / 1.9,
	pylon_in: p => ( 2.2 - p[ 1 ] ) / 0.8, pylon_mid: p => ( 2.2 - p[ 1 ] ) / 0.8, pylon_out: p => ( 2.2 - p[ 1 ] ) / 0.8, pylon_tip: p => ( 2.2 - p[ 1 ] ) / 0.8, rail: p => ( 2.25 - p[ 1 ] ) / 0.8
};
/** One piece of the list in src/sim/vehicles/pieces/su25.js, with what it gives. */
const part = ( kit, id, fn ) => kit.piece( id, () => kit.with( { flex: GIVE[ id.replace( /_[lr]$/, '' ) ] || 0 }, fn ) ), LR = s => s > 0 ? 'r' : 'l';
/** Closes the end of a wing or fin only behind the slot of the flap: in front of it stumps() shows the torn end. f( chord share, face ), side: 1 looks outwards. */
const cap = ( kit, f, from, side = 1 ) => { const c = [ from, ( from + 1 ) / 2, 1 ], v = [ ...c.map( q => f( q, 1 ) ), ...c.slice( 0, 2 ).reverse().map( q => f( q, - 1 ) ) ]; kit.polys( [ { v: side > 0 ? v : v.reverse() } ], { mat: 'belly', bevel: 0, cell: 0, lod: 2 } ); };

/** Radomes: the bright green of most aircraft, a duller one, light grey after an overhaul. */
const RADOMES = [ [ 'radome0', [ 34, 132, 70 ] ], [ 'radome1', [ 46, 112, 62 ] ], [ 'radome2', [ 142, 148, 146 ] ] ];

export function build( def, kit ) {

	applyScheme( def, kit );
	kit.surface( 'belly', { from: 'paint', color: [ 134, 166, 176 ], camo: null, dirt: 0.6, grain: 1 } ); kit.surface( 'pylon', { from: 'belly', color: [ 132, 160, 170 ], tex: TEX.PAINT, tile: 0.5, bump: 0.13 } );
	for ( const [ name, color ] of RADOMES ) kit.surface( name, { from: 'pylon', color, rough: 0.55, dirt: 0.4 } );
	kit.surface( 'cockpit', { from: 'black', color: [ 58, 84, 84 ], rough: 0.8, dirt: 0.1 } ); kit.surface( 'gear', { color: [ 126, 146, 146 ] } ); kit.surface( 'hub', { from: 'gear', color: [ 40, 104, 58 ] } ); kit.surface( 'lip', { from: 'pylon', color: [ 74, 78, 78 ] } ); kit.surface( 'duct', { from: 'throat', color: [ 118, 126, 130 ] } );
	kit.surface( 'plate', { from: 'dark', color: [ 72, 64, 55 ], rough: 0.5, metal: 0.55 } ); kit.surface( 'frame', { from: 'belly', color: [ 98, 104, 66 ], dirt: 1.2 } ); kit.surface( 'gun', { from: 'dark', color: [ 46, 45, 44 ], rough: 0.45 } ); kit.surface( 'laser', { from: 'glass', color: [ 34, 36, 24 ] } ); kit.surface( 'number', { from: 'red', color: [ 150, 26, 22 ] } );
	kit.surface( 'pods', { from: 'pylon', color: [ 128, 134, 130 ] } ); kit.surface( 'bomb', { from: 'pylon', color: [ 88, 94, 84 ], rough: 0.7 } ); kit.surface( 'missile', { from: 'pylon', color: [ 166, 170, 168 ] } ); kit.surface( 'green', { from: 'red', color: [ 16, 92, 52 ] } ); kit.surface( 'seam', { color: [ 58, 60, 52 ] } ); kit.surface( 'farpane', { color: [ 34, 40, 42 ] } );
	const at = fn => kit.on( 'hull', () => drawn( kit, fn ) );
	at( () => { body( kit ); cockpit( kit ); gun( kit ); wings( kit ); engines( kit ); tail( kit ); stores( kit ); markings( kit ); } );
	kit.on( 'hull', () => stood( kit, () => fin( kit ) ) ); surfaces( kit ); undercarriage( kit ); at( () => stumps( kit ) ); kit.on( 'hull', () => stood( kit, () => finStump( kit ) ) );
	at( () => kit.both( () => { const near = ( [ x, y ] ) => 1 - smooth( clamp( ( Math.hypot( Math.abs( x ) - 0.9, y - 1.98 ) - 0.56 ) / 0.1, 0, 1 ) ); kit.hot( 'exhaust', [ 0.84, 2.0, 11.75 + BACK ], 0.36, 0.5, 1, near ); kit.hot( 'engine', [ 0.9, 1.98, 10.1 + BACK ], 0.7, 1.6, 0.3, near ); } ) );   // jet pipes hot, the engine bays ahead of them warm
	const flat = ( x, s, hw, hl, y0, y1, piece ) => { const a = L( x, y0, s ), b = L( x, y1, s ); kit.shade( [ x, a[ 2 ] ], [ hw, hl ], a[ 1 ], b[ 1 ], piece ); }; flat( 0, 6.9, 0.55, 6.4, 1.15, 2.8 ); for ( const k of [ - 1, 1 ] ) { flat( k * 0.95, 8.8 + BACK, 0.48, 3, 1.45, 2.5 ); flat( k * 2.6, 7.75, 1.4, 1.35, 2.45, 2.7, 'wing_' + LR( k ) ); flat( k * 5.4, 8.25, 1.6, 0.8, 2.35, 2.6, 'outer_' + LR( k ) ); } flat( 0, 12.6, 2.2, 0.8, 2.55, 2.8 );

}

const rivet = ( kit, at, normal ) => kit.stand( at, normal, () => kit.stamp( 'rivet', () => kit.lathe( [ [ 0, 0.0055 ], [ 0.0028, 0 ] ], { axis: 'y', face: 1, seg: 6, lod: 0, cell: 0, crease: 90 } ) ) );
/** Joint round the body at station s between two points of its outline. */
const ringJoint = ( kit, s, a, b ) => { const p = outline( s ), v = []; for ( let i = a; i <= b; i ++ ) { const q = p[ i % p.length ], o = v[ v.length - 1 ]; if ( ! o || Math.hypot( q[ 0 ] - o[ 0 ], q[ 1 ] - o[ 1 ] ) > 0.01 ) v.push( q ); } kit.tube( v, 0.0035, { seg: 4, mat: 'seam', lod: 0 } ); };
/** Stand on the side of the body at station s and height y; w = 1 right, - 1 left. */
const onSide = ( kit, s, y, fn, w = 1 ) => { const x = sideX( s, y ), n = unit( cross( [ sideX( s, y + 0.02 ) - x, 0.02, 0 ], [ sideX( s + 0.05, y ) - x, 0, 0.05 ] ) ), k = Math.sign( n[ 0 ] || 1 ); kit.stand( [ w * ( x + 0.001 ), y, s ], [ w * Math.abs( n[ 0 ] ), n[ 1 ] * k, n[ 2 ] * k ], fn, UP ); };
/** Streamlined blister lying along the airflow, front end at the given point. */
const blister = ( kit, at, length, r, o = {} ) => kit.at( at, () => kit.lathe( [ [ length, 0 ], [ length * 0.7, r * 0.55 ], [ length * 0.35, r ], [ length * 0.12, r * 0.8 ], [ 0, 0 ] ], { crease: 80, lod: 1, ...o } ) );
/** Small scoop, open to the front: standing, width, height, length. */
const scoop = ( kit, w, h, l, mat ) => { kit.prism( 'x', [ [ - l / 2, 0 ], [ - l / 2, h ], [ - l * 0.1, h ], [ l / 2, 0 ] ], - w / 2, w / 2, { mat, bevel: h * 0.2, cell: 0, lod: 2 } ); kit.box( [ - w * 0.4, h * 0.12, - l / 2 - 0.002 ], [ w * 0.4, h * 0.85, - l / 2 + 0.02 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); };

/** Dirt of the engines on the skin: oil on the bellies of the engine bays, a grey fan on the sides of the tail behind the jet pipes. */
const stain = p => {

	const oil = 0.6 * clamp( ( p[ 2 ] - 7.6 ) / 1.2, 0, 1 ) * clamp( ( 11.8 - p[ 2 ] ) / 1.6, 0, 1 ) * clamp( ( 1.68 - p[ 1 ] ) / 0.3, 0, 1 );
	const jet = 0.55 * clamp( ( p[ 2 ] - 10.3 ) / 0.6, 0, 1 ) * clamp( ( 13.4 - p[ 2 ] ) / 2, 0, 1 ) * smooth( clamp( 1.1 - Math.abs( p[ 1 ] - 2.05 ) / 0.6, 0, 1 ) );
	return Math.max( oil, jet );

};

function body( kit ) {

	// camouflage above the wavy line, light blue below it; bottom facet open for the gun
	const skin = ( set, o ) => kit.tubular( set, { round: ( i, q ) => q.r[ i ], step: 0.4, arcs: [ 4, 2, 1, 0 ], ...o } ), smoke = p => 0.6 * smooth( clamp( 1 - Math.hypot( p[ 0 ] + 0.2, ( p[ 1 ] - GUN.y ) * 1.2, Math.max( 0, 0.84 - p[ 2 ] ) * 0.8, Math.max( 0, p[ 2 ] - 1.14 ) * 0.35 ) / 0.5, 0, 1 ) );
	kit.with( { soot: smoke }, () => part( kit, 'nose', () => { skin( NOSE, { matOf: ( bay, f ) => f === 5 && NOSE[ bay ].z >= GUN.s0 && NOSE[ bay ].z < GUN.s1 ? null : f >= 2 && f <= 8 ? 'belly' : undefined } ); kit.polys( [ { v: NOSE[ 0 ].pts.map( p => [ ...p, 0 ] ) } ], { mat: 'paint', bevel: 0, cell: 0, lod: 2 } ); } ) );
	kit.with( { soot: stain }, () => skin( TRUNK, { matOf: ( bay, f ) => f === 9 ? ( TRUNK[ bay ].z >= 1.97 && TRUNK[ bay ].z < 7.04 ? null : undefined ) : f >= 2 && f <= 6 ? 'belly' : undefined } ) ); { const e = TRUNK[ TRUNK.length - 1 ]; kit.polys( [ { v: e.pts.map( p => [ ...p, e.z ] ).reverse() } ], { mat: 'dark', bevel: 0, cell: 0, lod: 2 } ); }
	// what is left when the nose is gone: bulkhead and torn stringers, hidden in it before
	kit.polys( [ { v: cutAt( 1.97, false ).pts.map( ( [ x, y ] ) => [ x * 0.985, 1.85 + ( y - 1.85 ) * 0.985, 1.965 ] ) } ], { mat: 'frame', bevel: 0, cell: 0.2, lod: 2 } ); kit.box( [ - 0.3, 1.86, 1.84 ], [ 0.12, 2.26, 1.97 ], { mat: 'lip', bevel: 0.01, cell: 0, lod: 1 } ); kit.box( [ 0.18, 1.5, 1.89 ], [ 0.44, 1.94, 1.97 ], { mat: 'inside', bevel: 0, cell: 0, lod: 1 } ); for ( const y of [ 1.76, 2.36 ] ) kit.box( [ - 0.5, y, 1.93 ], [ 0.5, y + 0.05, 1.97 ], { mat: 'alu', bevel: 0.004, cell: 0, lod: 1 } ); for ( const [ x, y ] of [ [ 0.42, 2.2 ], [ - 0.4, 2.1 ], [ 0.36, 1.62 ], [ 0.05, 1.5 ] ] ) kit.rod( [ x, y, 1.97 ], [ x * 0.92, y, 1.64 ], 0.018, { mat: 'alu', seg: 5, lod: 1 } );
	part( kit, 'nose', () => {

		// window of the laser in the chisel nose, two probes on it, small ones at its sides
		kit.box( [ - 0.115, 1.705, - 0.012 ], [ 0.115, 1.87, 0.02 ], { mat: 'lip', bevel: 0.008, cell: 0, lod: 2 } ); kit.polys( [ { v: [ [ - 0.095, 1.72, - 0.0135 ], [ - 0.078, 1.855, - 0.0135 ], [ 0.078, 1.855, - 0.0135 ], [ 0.095, 1.72, - 0.0135 ] ] } ], { mat: 'laser', bevel: 0, cell: 0, lod: 2 } ); if ( kit.def.id === 'su25sm3' ) { kit.at( [ - 0.036, 1.79, - 0.016 ], () => kit.lathe( [ [ 0.002, 0.052 ], [ - 0.006, 0.05 ], [ - 0.006, 0.042 ], [ 0, 0 ] ], { mat: 'glass', face: - 1, seg: 16, crease: 50, cell: 0, lod: 1 } ) ); kit.at( [ 0.05, 1.775, - 0.016 ], () => kit.lathe( [ [ 0.002, 0.03 ], [ - 0.006, 0.028 ], [ 0, 0 ] ], { mat: 'glass', face: - 1, seg: 12, crease: 50, cell: 0, lod: 0 } ) ); }     // two eyes of the SOLT-25 behind it
		kit.at( [ 0.12, 1.98, 0 ], () => { kit.lathe( [ [ 0.42, 0.012 ], [ 0.33, 0.03 ], [ 0, 0.029 ], [ - 0.12, 0.022 ], [ - 0.5, 0.0155 ], [ - 0.75, 0.0125 ], [ - 0.93, 0.0085 ], [ - 0.94, 0 ] ], { mat: 'pylon', lod: 3, cell: 0 } ); for ( const [ a, l ] of [ [ 0, 0.06 ], [ Math.PI / 2, 0.06 ], [ Math.PI, 0.06 ], [ - Math.PI / 2, 0.06 ] ] ) kit.at( [ 0, 0, - 0.46 ], { roll: a }, () => kit.prism( 'x', [ [ - 0.05, 0.012 ], [ 0, l + 0.012 ], [ 0.05, l + 0.012 ], [ 0.05, 0.012 ] ], - 0.002, 0.002, { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ) ); } );
		kit.at( [ - 0.12, 1.98, 0 ], () => kit.lathe( [ [ 0.38, 0.012 ], [ 0.3, 0.026 ], [ 0, 0.025 ], [ - 0.1, 0.017 ], [ - 0.42, 0.012 ], [ - 0.43, 0 ] ], { mat: 'pylon', lod: 2, cell: 0 } ) );
		kit.both( () => { const x = sideX( 1.16, 1.98 ); kit.tube( [ [ x - 0.01, 1.98, 1.22 ], [ x + 0.09, 1.975, 1.16 ], [ x + 0.1, 1.975, 0.92 ] ], t => 0.013 - 0.005 * t, { round: 0.04, mat: 'steel', seg: 7, lod: 1 } ); } );
		for ( const s of [ 0.42, 0.98 ] ) ringJoint( kit, s, 0, 60 ); ringJoint( kit, 1.94, 0, 60 );

	} );
	for ( const s of [ 2.64, 3.4, 4.1, 4.94 ] ) ringJoint( kit, s, 0, 49 ); for ( const s of [ 12.0, 12.55, 13.0, 13.5, 13.88 ] ) ringJoint( kit, s, 0, 50 );
	kit.both( () => {

		for ( const [ y0, y1, a, b ] of [ [ 2.46, 2.62, 2.04, 5.84 ], [ 1.68, 1.62, 2.04, 5.34 ], [ 2.46, 2.6, 12.05, 13.8 ] ] ) kit.tube( Array.from( { length: Math.ceil( ( b - a ) / 0.6 ) + 1 }, ( _, i, q ) => { const s = Math.min( b, a + i * 0.6 ), y = y0 + ( y1 - y0 ) * ( s - a ) / ( b - a ); return [ sideX( s, y ), y, s ]; } ), 0.003, { seg: 4, mat: 'seam', lod: 0 } );
		const row = ( s0, s1, y0, y1, n ) => { for ( let i = 0; i < n; i ++ ) { const t = i / ( n - 1 ), s = s0 + ( s1 - s0 ) * t, y = y0 + ( y1 - y0 ) * t; rivet( kit, [ sideX( s, y ), y, s ], [ 1, 0, 0 ] ); } };
		for ( const s of [ 2.58, 2.7, 3.34, 3.46, 4.04, 4.88, 5.0, 12.06, 12.5, 12.61, 13.06 ] ) row( s, s, BOTTOM( s ) + 0.34, TOP( s ) - 0.2, 13 ); row( 2.04, 5.24, 2.42, 2.56, 56 ); row( 12.1, 13.7, 2.5, 2.56, 24 );
		// doors, drains and slots; cooling scoops behind the canopy and at the tail
		for ( const [ s, y, l, h ] of [ [ 2.36, 1.8, 0.3, 0.26 ], [ 3.04, 1.84, 0.62, 0.3 ], [ 3.78, 1.86, 0.4, 0.34 ], [ 4.4, 1.95, 0.56, 0.55 ], [ 4.96, 2.42, 0.34, 0.26 ], [ 12.3, 2.6, 0.4, 0.2 ], [ 12.9, 2.58, 0.4, 0.2 ] ] ) onSide( kit, s, y, () => kit.panel( l, h ) );
		for ( const [ s, y, l, h ] of [ [ 2.26, 2.36, 0.22, 0.07 ], [ 4.4, 1.7, 0.14, 0.16 ], [ 12.74, 2.36, 0.24, 0.08 ] ] ) onSide( kit, s, y, () => kit.grille( l, h, Math.max( 2, Math.round( h / 0.03 ) ), { h: 0.008, rim: 0.008, hollow: false, mat: 'dark' } ) );
		onSide( kit, 4.74, 2.56, () => scoop( kit, 0.08, 0.05, 0.24 ) ); kit.at( [ 0.2, TOP( 9.0 ), 9.0 ], () => scoop( kit, 0.12, 0.09, 0.4 ) );
		// thrower blocks for flares in the back beside the fin
		for ( const s of [ 10.75, 11.27 ] ) kit.stand( [ 0.3, TOP( s ) - 0.005, s ], unit( [ 0.35, 1, 0 ] ), () => { kit.box( [ - 0.085, - 0.03, - 0.2 ], [ 0.085, 0.022, 0.2 ], { mat: 'lip', bevel: 0.006, cell: 0, lod: 2 } ); for ( let i = 0; i < 8; i ++ ) for ( let j = 0; j < 3; j ++ ) kit.mark( Array.from( { length: 6 }, ( _, k ) => [ ( j - 1 ) * 0.05 + Math.cos( k / 6 * TAU ) * 0.018, ( i - 3.5 ) * 0.046 + Math.sin( k / 6 * TAU ) * 0.018 ] ), { mat: 'dark', lift: 0.0235, lod: 0 } ); } );

	} );
	// raked blade on the spine, beacon, strake aerials below; fairing with the tail light over the parachute box
	const blade = ( s, y, h, l, rake, up = 1 ) => kit.prism( 'x', [ [ s, y ], [ s + rake, y + up * h ], [ s + rake + l * 0.6, y + up * h ], [ s + l, y ] ], - 0.012, 0.012, { mat: 'pylon', bevel: 0.004, lod: 2 } );
	blade( 6.15, CROWN( 6.45 ) - 0.02, 0.36, 0.34, 0.26 ); blade( 4.54, BOTTOM( 4.6 ) + 0.02, 0.24, 0.3, 0.16, - 1 ); blade( 9.2, BOTTOM( 9.3 ) + 0.02, 0.2, 0.26, 0.12, - 1 ); kit.at( [ 0, CROWN( 4.94 ) - 0.02, 4.94 ], () => { kit.lathe( [ [ 0, 0.05 ], [ 0.035, 0.045 ] ], { axis: 'y', mat: 'dark', lod: 1 } ); kit.lathe( [ [ 0.035, 0.04 ], [ 0.08, 0.032 ], [ 0.095, 0 ] ], { axis: 'y', mat: 'red', lod: 1 } ); } );
	kit.at( [ 0, 2.89, 0 ], () => { kit.lathe( [ [ 14.5, 0.045 ], [ 14.4, 0.065 ], [ 14.0, 0.11 ], [ 13.0, 0.115 ], [ 12.5, 0.06 ], [ 12.2, 0 ] ], { mat: 'paint', crease: 60, lod: 2 } ); kit.lathe( [ [ 14.55, 0.05 ], [ 13.2, 0.13 ] ], { mat: 'paint', seg: 16, from: 3, lod: 3, cell: 0 } ); kit.lathe( [ [ 14.56, 0 ], [ 14.545, 0.028 ], [ 14.5, 0.04 ] ], { mat: 'lamp', crease: 80, lod: 1, cell: 0 } ); } );

}

function cockpit( kit ) {

	// armoured back of the canopy, falling slowly to the wing
	kit.tubular( [ 3.8, 4.5, 5.8, 7.0 ].map( s => { const [ , a, b, c ] = arch( s ), v = [ a, b, c ]; return { z: s, pts: [ ...v, ...v.map( p => [ - p[ 0 ], p[ 1 ] ] ).reverse() ] }; } ), { round: 0.09, step: 0.5, arcs: [ 3, 2, 1, 0 ], matOf: ( bay, f ) => f === 2 ? null : undefined } );
	for ( const s of [ 4.88, 5.82 ] ) kit.tube( [ - 3, - 2, - 1, 1, 2, 3 ].map( q => crown( s, q, - 0.004 ) ), 0.006, { seg: 4, round: 0.05, mat: 'seam', lod: 0 } );
	// tub, pilot and glass sit on a bone of their own, with the inside of the frames and the edges between the panes: the view folds it away while the player sits in here and src/render/cockpit/su25.js draws the inside. What belongs to the hinged part sits on "pit_glass" and goes with the canopy
	const pit = fn => kit.breakable( 'pit', 0, fn ), hood = fn => part( kit, 'canopy', fn ), bubble = fn => kit.on( 'pit_glass', () => drawn( kit, fn ) ), here = fn => fn(); kit.bone( 'pit_glass', { kind: 'part' } ); kit.piece( 'canopy', { bones: [ 'pit_glass' ] } );
	pit( () => kit.with( { mat: 'cockpit' }, () => {

		// tub: walls from the sills down, floor, wall with the head armour behind the seat
		const S = [ 1.99, 2.86, 3.3, 3.8 ], walls = []; for ( let i = 0; i < 3; i ++ ) for ( const k of [ - 1, 1 ] ) { const xa = WIDE( S[ i ] ) * 0.8, xb = WIDE( S[ i + 1 ] ) * 0.8, v = [ [ k * xa, TOP( S[ i ] ), S[ i ] ], [ k * xa * 0.97, 1.66, S[ i ] ], [ k * xb * 0.97, 1.66, S[ i + 1 ] ], [ k * xb, TOP( S[ i + 1 ] ), S[ i + 1 ] ] ]; walls.push( { v: k > 0 ? v : v.reverse() } ); }
		kit.polys( walls, { bevel: 0, cell: 0.4, lod: 1 } ); kit.box( [ - 0.46, 1.6, 2.0 ], [ 0.46, 1.66, 3.78 ], { bevel: 0, lod: 1 } ); kit.polys( [ { v: [ ...[ 1, 2, 3 ].map( q => crown( 3.75, q, - 0.012 ) ), [ 0.46, 1.66, 3.75 ], [ - 0.46, 1.66, 3.75 ], ...[ 3, 2, 1 ].map( q => crown( 3.75, - q, - 0.012 ) ) ] } ], { bevel: 0, cell: 0, lod: 2 } );
		kit.box( [ - 0.24, 2.68, 3.56 ], [ 0.24, 3.07, 3.73 ], { mat: 'pylon', bevel: 0.05, lod: 2 } );
		// glare shield with the sight, panel, consoles, stick
		kit.skin( ( u, v ) => { const s = 2.02 + 0.68 * u, a = ( v - 0.5 ) * 2; return [ a * WIDE( s ) * 0.78, TOP( s ) - 0.01 + 0.15 * smooth( Math.min( 1, u * 1.3 ) ) * ( 1 - a ** 4 ), s ]; }, [ 6, 10 ], 0.9, { mat: 'black', lod: 2 } );
		kit.prism( 'x', [ [ 2.68, 2.7 ], [ 2.74, 2.67 ], [ 2.7, 1.75 ], [ 2.58, 1.75 ] ], - 0.42, 0.42, { bevel: 0.01, lod: 1 } ); kit.box( [ 0.06, 2.46, 2.725 ], [ 0.26, 2.62, 2.75 ], { mat: 'glass', bevel: 0.004, cell: 0, lod: 0 } ); for ( let i = 0; i < 6; i ++ ) kit.at( [ - 0.3 + ( i % 3 ) * 0.12, 2.58 - Math.floor( i / 3 ) * 0.12, 2.735 ], () => kit.lathe( [ [ 0.008, 0.045 ], [ 0.008, 0 ] ], { mat: 'glass', face: 1, seg: 12, lod: 0, cell: 0 } ) );
		for ( const k of [ - 1, 1 ] ) kit.box( [ k * 0.28, 1.66, 2.68 ], [ k * 0.46, 2.3, 3.56 ], { bevel: 0.02, lod: 1 } ); kit.box( [ - 0.1, 2.62, 2.42 ], [ 0.1, 2.75, 2.68 ], { mat: 'black', bevel: 0.02, lod: 1 } ); kit.rod( [ 0, 1.68, 2.9 ], [ 0, 2.12, 2.84 ], 0.018, { mat: 'black', seg: 6, lod: 0 } );

	} ) );
	pit( () => kit.with( { burns: true }, () => kit.polys( [ { v: [ [ - 0.09, 2.74, 2.58 ], [ 0.09, 2.74, 2.58 ], [ 0.09, 2.88, 2.68 ], [ - 0.09, 2.88, 2.68 ] ] } ], { mat: 'pane', bevel: 0, cell: 0, lod: 1 } ) ) );
	pit( () => kit.at( [ 0, 2.01, 3.12 ], () => kit.pilot( { suit: 'canvas', helmet: 'white', visor: 'visor', lean: 0.28, seat: 'black' } ) ) );
	// flat armoured windscreen, two side panes; hinged part with one pane on each side
	for ( const [ put, bays ] of [ [ pit, [ [ 1.98, 2.86, 4 ] ] ], [ bubble, [ [ 2.86, 3.3, 3 ], [ 3.3, 3.8, 3 ] ] ] ] ) put( () => kit.with( { burns: true }, () => { for ( const [ a, b, n ] of bays ) for ( const [ q0, q1, m ] of [ [ - 1, 1, 6 ], [ 1, 2, 2 ], [ 2, 3, 2 ], [ - 2, - 1, 2 ], [ - 3, - 2, 2 ] ] ) kit.skin( ( u, v ) => crown( a + ( b - a ) * u, q0 + ( q1 - q0 ) * v ), [ n, m ], 1.6, { mat: 'pane', lod: 3 } ); } ) );
	// painted frames 8 mm proud of the glass, dark inside: f( a, b ) gives station and q
	const strip = ( f, n, lod = 2, lift = 0.008, out = here, inn = pit ) => { out( () => kit.skin( ( a, b ) => crown( ...f( a, b ), lift ), n, 1.2, { mat: 'paint', lod } ) ); inn( () => kit.skin( ( a, b ) => crown( ...f( a, 1 - b ), - 0.012 ), n, 1.2, { mat: 'cockpit', lod: 0 } ) ); };
	const all = b => b * 6 - 3, band = ( s, q, d ) => { const p = arch( s ), i = Math.floor( q ), l = Math.hypot( p[ i ][ 0 ] - p[ i + 1 ][ 0 ], p[ i ][ 1 ] - p[ i + 1 ][ 1 ] ); return Math.min( 1, d / Math.max( l, 1e-3 ) ); };
	strip( ( a, b ) => [ 1.97 + 0.07 * a, all( b ) ], [ 1, 6 ] ); strip( ( a, b ) => [ 2.78 + 0.08 * a, all( b ) ], [ 1, 6 ], 3 ); strip( ( a, b ) => [ 2.86 + 0.07 * a, all( b ) ], [ 1, 6 ], 3, 0.012, hood, bubble ); strip( ( a, b ) => [ 3.66 + 0.145 * a, all( b ) ], [ 1, 6 ], 3, 0.008, hood, bubble );
	for ( const k of [ - 1, 1 ] ) for ( const [ s0, s1, n ] of [ [ 2.0, 2.82, 3 ], [ 2.88, 3.3, 2 ], [ 3.3, 3.72, 2 ] ] ) {

		// edge between the front or top pane and the side pane, rail on the sill
		const edge = () => strip( ( a, b ) => { const s = s0 + ( s1 - s0 ) * a, t = k > 0 ? b * 2 - 1 : 1 - b * 2; return [ s, k * ( t < 0 ? 1 + t * band( s, 0.5, 0.055 ) : 1 + t * band( s, 1.5, 0.05 ) ) ]; }, [ n, 2 ], 2, 0.008, here, here ); ( s0 > 2.85 ? bubble : pit )( edge );
		strip( ( a, b ) => { const s = s0 + ( s1 - s0 ) * a, t = k > 0 ? 1 - b : b; return [ s, k * ( 3 - t * band( s, 2.5, 0.07 ) ) ]; }, [ n, 1 ], 2, 0.008, s0 > 2.85 ? hood : here, s0 > 2.85 ? bubble : pit );

	}
	pit( () => { for ( const k of [ - 1, 1 ] ) for ( let i = 0; i < 9; i ++ ) { const s = 2.12 + i * 0.075, q = 1 - band( s, 0.5, 0.03 ), p = crown( s, k * q, 0.008 ), o = crown( s, k * q, 0.05 ); kit.bolt( p, sub( o, p ), 0.006, { mat: 'steel' } ); } } );
	// periscope on the bow, handle and hinge of the canopy
	hood( () => { kit.at( [ 0, CROWN( 2.9 ) + 0.005, 2.9 ], () => { kit.prism( 'x', [ [ - 0.12, 0 ], [ - 0.07, 0.085 ], [ 0.05, 0.085 ], [ 0.1, 0 ] ], - 0.1, 0.1, { bevel: 0.015, cell: 0, lod: 2 } ); kit.box( [ - 0.08, 0.015, - 0.1 ], [ 0.08, 0.065, - 0.085 ], { mat: 'glass', bevel: 0, cell: 0, lod: 0 } ); } ); for ( const s of [ 3.1, 3.5 ] ) kit.at( crown( s, 3, 0.01 ), () => kit.lathe( [ [ - 0.07, 0.014 ], [ 0.07, 0.014 ] ], { mat: 'steel', seg: 8, lod: 0 } ) ); } );

}

function gun( kit ) {

	const { x0, x1, s0, s1, y, roof } = GUN, low = s => outline( s )[ 30 ][ 1 ], m = 1.62, mid = ( x0 + x1 ) / 2;
	part( kit, 'nose', () => {

		// trough with the two muzzles, lined and framed by a plate of burnt steel
		const q = ( ...v ) => ( { v } ); kit.with( { mat: 'plate', ao: 0.4 }, () => { kit.polys( [ q( [ x0, roof, s0 ], [ x1, roof, s0 ], [ x1, roof, s1 ], [ x0, roof, s1 ] ), q( [ x1, roof, s0 ], [ x1, low( s0 ), s0 ], [ x1, low( m ), m ], [ x1, low( s1 ), s1 ], [ x1, roof, s1 ] ), q( [ x0, roof, s1 ], [ x0, low( s1 ), s1 ], [ x0, low( m ), m ], [ x0, low( s0 ), s0 ], [ x0, roof, s0 ] ), q( [ x0, roof, s0 ], [ x0, low( s0 ), s0 ], [ x1, low( s0 ), s0 ], [ x1, roof, s0 ] ) ], { bevel: 0, cell: 0.2, lod: 2 } ); kit.polys( [ q( [ x1, roof, s1 ], [ x1, low( s1 ), s1 ], [ x0, low( s1 ), s1 ], [ x0, roof, s1 ] ) ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); } );
		const around = ( s, k ) => { const p = outline( s ), i = Math.min( p.length - 2, Math.floor( k ) ), v = mix( p[ i ], p[ i + 1 ], k - i ), d = Math.hypot( v[ 0 ], v[ 1 ] - 1.95 ); return [ v[ 0 ] + v[ 0 ] / d * 0.003, v[ 1 ] + ( v[ 1 ] - 1.95 ) / d * 0.003, s ]; }, sheet = ( a, b, K, n ) => kit.skin( ( u, v ) => { const t = v * ( K.length - 1 ), i = Math.min( K.length - 2, Math.floor( t ) ); return around( a + ( b - a ) * u, K[ i ] + ( K[ i + 1 ] - K[ i ] ) * ( t - i ) ); }, [ n, K.length - 1 ], 0.7, { mat: 'plate', lod: 2 } );
		const corner = [ 34, 35, 36, 37, 38, 39, 40, 41, 42 ]; sheet( 0.94, s0, [ 24.8, 29, ...corner ], 2 ); for ( const [ a, b ] of [ [ s0, m ], [ m, s1 ] ] ) { sheet( a, b, [ 24.8, 29 ], 1 ); sheet( a, b, corner, 1 ); }
		for ( const s of [ 0.98, 1.2, 1.54, 1.74 ] ) for ( const k of [ 24.95, 29, 34, 41.6 ] ) { const p = around( s, k ); kit.bolt( p, [ p[ 0 ] * 0.6, p[ 1 ] - 1.95, 0 ], 0.007, { mat: 'steel' } ); }

	} );
	for ( const x of [ mid - 0.035, mid + 0.035 ] ) kit.at( [ x, y, 1.62 ], () => kit.with( { mat: 'gun', heat: { barrel: 1 } }, () => { kit.lathe( [ [ 0.9, 0.028 ], [ 0.12, 0.026 ], [ 0.1, 0.031 ], [ 0.01, 0.031 ], [ 0, 0.028 ], [ 0, 0.0155 ] ], { seg: 12, lod: 2, cell: 0 } ); kit.lathe( [ [ 0, 0.0155 ], [ 0.18, 0.0155 ], [ 0.18, 0 ] ], { inside: true, seg: 10, mat: 'inside', lod: 1, cell: 0 } ); } ) );

}

function wings( kit ) {

	const O = { ...LENS, under: 'belly' }, piece = ( a, b, o ) => kit.foil( [ wingRib( a, o.out ), wingRib( b, o.out ) ], { ...O, tip: false, cells: [ 9, 3 ], ...o } );
	const joint = ( pts, f = 1 ) => kit.seam( ( u, v ) => f > 0 ? wing( v, u, 1 ) : wing( u, v, - 1 ), f > 0 ? pts.map( ( [ x, c ] ) => [ c, x ] ) : pts );
	kit.both( side => {

		const outer = fn => part( kit, 'outer_' + LR( side ), fn ), inner = fn => part( kit, 'wing_' + LR( side ), fn );
		piece( 0.5, BREAK, {} ); cap( kit, ( c, f ) => wing( BREAK, c, f ), FLAP ); inner( () => { piece( FLAPS[ 0 ][ 0 ], FLAPS[ 1 ][ 1 ], { to: FLAP - 0.006, cells: [ 9, 4 ] } ); piece( FLAPS[ 1 ][ 1 ], TOOTH, { root: true, tip: true, cells: [ 9, 1 ] } ); piece( TOOTH, SPLIT, { out: true, root: true, cells: [ 9, 1 ] } ); cap( kit, ( c, f ) => wing( SPLIT, c, f ), AILERON ); } );
		outer( () => { piece( ...AILERONS, { out: true, to: AILERON - 0.006, cells: [ 9, 4 ] } ); piece( AILERONS[ 1 ], 6.95, { out: true, root: true, cells: [ 9, 1 ] } ); } );
		// dark seal in the gaps
		for ( const [ a, b, c, put ] of [ [ FLAPS[ 0 ][ 0 ], FLAPS[ 1 ][ 1 ], FLAP, inner ], [ AILERONS[ 0 ], AILERONS[ 1 ], AILERON, outer ] ] ) put( () => { const v = [ wing( a, c - 0.01, 0 ), wing( b, c - 0.01, 0 ), wing( b, c + 0.05, 0 ), wing( a, c + 0.05, 0 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); } );
		// slats in five pieces, spars, sheets; rivets along them
		for ( const f of [ 1, - 1 ] ) { joint( [ [ 0.8, 0.46 ], [ BREAK, 0.46 ] ], f ); inner( () => { joint( [ [ BREAK, 0.14 ], [ 3.9, 0.15 ] ], f ); joint( [ [ BREAK, 0.46 ], [ 3.9, 0.46 ] ], f ); for ( const x of [ 1.505, 2.3, 3.1 ] ) joint( [ [ x, 0.01 ], [ x, 0.68 ] ], f ); } ); outer( () => { joint( [ [ SPLIT, 0.16 ], [ 6.8, 0.18 ] ], f ); joint( [ [ SPLIT, 0.46 ], [ 6.8, 0.46 ] ], f ); for ( const x of [ 4.8, 5.7, 6.6 ] ) joint( [ [ x, 0.01 ], [ x, 0.7 ] ], f ); } ); }
		const rivets = ( x, n ) => { for ( let i = 0; i < n; i ++ ) rivet( kit, wing( x, 0.18 + 0.5 * i / ( n - 1 ), 1 ), UP ); }; rivets( 1.44, 16 ); inner( () => { for ( const x of [ 1.56, 2.24, 2.36, 3.04, 3.16 ] ) rivets( x, 16 ); } ); outer( () => { for ( const x of [ 4.74, 4.86, 5.64, 5.76 ] ) rivets( x, 13 ); } );
		// fairings over the flap tracks, static wicks
		inner( () => { for ( const x of [ 1.56, 2.7, 3.84 ] ) { const p = wing( x, 0.56, - 1 ); kit.at( [ p[ 0 ], p[ 1 ] - 0.005, p[ 2 ] ], { pitch: 0.045 }, () => kit.lathe( [ [ 0.62, 0 ], [ 0.4, 0.024 ], [ 0.2, 0.04 ], [ 0.05, 0.028 ], [ 0, 0 ] ], { mat: 'belly', crease: 70, lod: 1 } ) ); } } );
		outer( () => { for ( const x of [ 4.6, 5.3, 6.0 ] ) { const q = wing( x, 1, 0 ); kit.rod( q, [ q[ 0 ], q[ 1 ], q[ 2 ] + 0.12 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); } } );
		// pod on the tip: radome, body as far as the hinge of the airbrakes, plate under it, navigation light; the frame behind the hinge shows when they are open
		outer( () => {

			const S = [ 7.53, 7.55, 7.62, 7.75, 7.9, 8.05, 8.55, POD.hinge ], hinge = s => s; kit.skin( ( u, v ) => { const t = u * 4, i = Math.min( 3, Math.floor( t ) ); return pod( hinge( S[ i + 3 ] + ( S[ i + 4 ] - S[ i + 3 ] ) * ( t - i ) ), - v * TAU ); }, [ 4, 20 ], 1.6, { wrapV: true, mat: 'paint', lod: 3 } );
			kit.variant( RADOMES.length, i => kit.skin( ( u, v ) => { const t = u * 3, k = Math.min( 2, Math.floor( t ) ); return pod( S[ k ] + ( S[ k + 1 ] - S[ k ] ) * ( t - k ), - v * TAU ); }, [ 3, 16 ], 1.6, { wrapV: true, mat: RADOMES[ i ][ 0 ], lod: 3 } ), null, 'radome' );
			kit.polys( [ { v: Array.from( { length: 20 }, ( _, i ) => pod( POD.hinge, i / 20 * TAU ) ) } ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ); kit.box( [ POD.x - 0.15, POD.y - 0.02, 8.99 ], [ POD.x + 0.15, POD.y + 0.02, 9.45 ], { mat: 'gear', bevel: 0.01, cell: 0, lod: 1 } );
			kit.prism( 'x', [ [ 7.92, 2.3 ], [ 8.08, 2.02 ], [ 8.42, 2.02 ], [ 8.52, 2.26 ] ], POD.x - 0.008, POD.x + 0.008, { mat: 'pylon', bevel: 0.003, cell: 0, lod: 2 } ); kit.at( [ POD.x + 0.225, POD.y + 0.02, 8.15 ], () => kit.lathe( [ [ 0.2, 0.01 ], [ 0.12, 0.034 ], [ 0.03, 0.032 ], [ 0, 0 ] ], { mat: side > 0 ? 'green' : 'red', crease: 70, lod: 1 } ) );
			for ( const s of [ 8.07, 8.8 ] ) kit.seam( ( u, v ) => pod( s + u - 0.5, - v * TAU ), [ [ 0.5, 0 ], [ 0.5, 1 ] ], { step: 0.07 } );

		} );

	} );

}

function engines( kit ) {

	const { duct, lip, skin } = PATH;
	kit.both( side => {

		// the light blue of the belly runs up to a wavy line on the outer side
		const edge = s => 0.18 * Math.sin( 1.9 * s + side ) + 0.1 * Math.sin( 4.3 * s + 2 * side ) - 0.05, S = t => { const q = t * ( skin.length - 1 ), i = Math.min( skin.length - 2, Math.floor( q ) ); return skin[ i ][ 0 ] + ( skin[ i + 1 ][ 0 ] - skin[ i ][ 0 ] ) * ( q - i ); }, all = ( path, lift = 0 ) => ( u, v ) => nacelle( path, u, v * TAU, lift );
		// three lengths of sheet: lip of the intake, the middle that stays, the cowling behind the wing
		const front = fn => part( kit, 'intake_' + LR( side ), fn ), rear = fn => part( kit, 'cowl_' + LR( side ), fn ), bays = [ [ 0, FRONT, 4, front ], [ FRONT, REAR, 4, fn => fn() ], [ REAR, 1, 6, rear ] ];
		front( () => { kit.skin( all( duct ), [ 2, 28 ], 1.2, { wrapV: true, mat: 'duct', lod: 2 } ); const e = edge( LIP ); for ( const [ a, b, mat ] of [ [ e, Math.PI, 'belly' ], [ Math.PI, TAU + e, 'paint' ] ] ) kit.skin( ( u, v ) => nacelle( lip, u, a + ( b - a ) * v ), [ 5, 14 ], 1.8, { mat, lod: 3 } ); } );
		for ( const [ a, b, n, put ] of bays ) put( () => { const w = t => a + ( b - a ) * t; kit.with( { soot: stain }, () => kit.skin( ( t, v ) => { const u = w( t ), e = edge( S( u ) ); return nacelle( skin, u, e + ( Math.PI - e ) * v ); }, [ n, 14 ], 2.4, { mat: 'belly', lod: 3 } ) ); kit.skin( ( t, v ) => { const u = w( t ), e = edge( S( u ) ); return nacelle( skin, u, - Math.PI + ( Math.PI + e ) * v ); }, [ n, 14 ], 2.4, { mat: 'paint', lod: 3 } ); for ( const k of [ - 0.1, 0.13 ] ) kit.seam( all( skin ), [ Math.max( a, along( skin, 6.14 + BACK ) ), Math.min( b, along( skin, 10.98 + BACK ) ) ].map( u => [ u, k ] ) ); } );
		for ( const s of [ 6.14, 6.9, 8.2, 9.4, 10.22, 10.98 ] ) ( s < 6.7 ? front : s > 10.11 ? rear : fn => fn() )( () => kit.seam( all( skin ), [ [ along( skin, s + BACK ), - 0.36 ], [ along( skin, s + BACK ), 0.4 ] ], { step: 0.16 } ) );
		// compressor deep in the dark
		kit.at( [ 0.95, 1.98, BACK ], () => { kit.lathe( [ [ 7.3, 0.37 ], [ 7.3, 0 ] ], { mat: 'inside', face: - 1, lod: 3, cell: 0 } ); kit.lathe( [ [ 7.29, 0.11 ], [ 7.16, 0.08 ], [ 7.08, 0 ] ], { mat: 'flap0', crease: 60, lod: 1, cell: 0 } ); kit.with( { mat: 'flap0', ao: 0.3 }, () => { for ( let i = 0; i < 18; i ++ ) kit.at( [ 0, 0, 7.24 ], { roll: i / 18 * TAU }, () => kit.stamp( 'vane', () => kit.skin( ( u, v ) => { const w = ( v - 0.5 ) * 0.08; return [ w * 0.8, 0.1 + 0.25 * u, w * 0.6 ]; }, [ 1, 1 ], 0.3, { double: true, lod: 1 } ) ) ); } ); } );
		// open jet pipe with its cone; no afterburner, no flame
		kit.at( [ 0.84, 2.0, BACK ], () => { kit.lathe( [ [ 11.79, 0.288 ], [ 11.79, 0.304 ], [ 11.55, 0.322 ], [ 11.3, 0.33 ] ], { mat: 'flap2', lod: 3, cell: 0 } ); kit.lathe( [ [ 11.79, 0.288 ], [ 10.75, 0.3 ] ], { mat: 'burner', inside: true, lod: 2, cell: 0 } ); kit.lathe( [ [ 10.75, 0.3 ], [ 10.75, 0 ] ], { mat: 'inside', face: 1, lod: 2, cell: 0 } ); kit.lathe( [ [ 11.7, 0.29 ], [ 11.7, 0 ] ], { mat: 'inside', face: 1, from: 3, lod: 3, cell: 0 } ); kit.lathe( [ [ 11.45, 0 ], [ 11.37, 0.04 ], [ 10.77, 0.14 ] ], { mat: 'flap2', crease: 60, lod: 1, cell: 0 } ); } );
		rear( () => kit.skin( ( u, v ) => { const a = v * TAU; return mix( nacelle( skin, 1, a ), [ 0.84 + Math.cos( a ) * 0.324, 2.0 - Math.sin( a ) * 0.324, 11.65 + BACK ], u ); }, [ 1, 28 ], 0.7, { wrapV: true, mat: 'flap2', lod: 1 } ) );
		// light grey cooling duct on the upper edge, scoops, latches, flare throwers behind the wing
		rear( () => kit.prism( 'x', moved( [ [ 9.36, 2.5 ], [ 9.53, 2.585 ], [ 10.16, 2.575 ], [ 11.22, 2.47 ], [ 11.22, 2.36 ], [ 10.11, 2.46 ] ] ), 0.86, 1.04, { mat: 'pods', bevel: 0.02, cell: 0.4, lod: 2 } ) ); for ( const [ s, a ] of [ [ 7.2, 0.02 ], [ 9.0, 0.03 ] ] ) { const p = nacelle( skin, along( skin, s + BACK ), a ), q = nacelle( skin, along( skin, s + BACK ), a, 0.1 ); kit.stand( p, sub( q, p ), () => scoop( kit, 0.1, 0.05, 0.22 ) ); }
		for ( const s of [ 7.4, 8.0, 8.6, 9.2, 9.9, 10.8 ] ) { const p = nacelle( skin, along( skin, s + BACK ), 0.13 * TAU, 0.001 ), q = nacelle( skin, along( skin, s + BACK ), 0.13 * TAU, 0.05 ); ( s > 10.11 ? rear : fn => fn() )( () => kit.stand( p, sub( q, p ), () => kit.box( [ - 0.025, 0, - 0.05 ], [ 0.025, 0.006, 0.05 ], { mat: 'seam', bevel: 0.002, cell: 0, lod: 0 } ) ) ); }
		const v = [ 6.55, 6.95 ].flatMap( ( s, i ) => ( i ? [ - 0.03, 0.03 ] : [ 0.03, - 0.03 ] ).map( a => nacelle( skin, along( skin, s + BACK ), a, 0.003 ) ) ); front( () => kit.polys( [ { v } ], { mat: 'dark', bevel: 0, cell: 0, lod: 1 } ) );

	} );

}

function tail( kit ) {

	const at = t => ribBetween( ...STAB, t ), O = { ...LENS, under: 'belly' };
	kit.both( side => {

		kit.foil( [ STAB[ 0 ], at( STUB ) ], { ...O, tip: false, cells: [ 8, 1 ] } ); cap( kit, ( c, f ) => foilPoint( ...STAB, STUB, c, f, LENS ), ELEVATOR );
		part( kit, 'stab_' + LR( side ), () => { kit.foil( [ at( 0.13 ), at( 0.94 ) ], { ...O, to: ELEVATOR - 0.008, tip: false, cells: [ 8, 3 ] } ); kit.foil( [ at( 0.94 ), STAB[ 1 ], rib( [ STAB[ 1 ].at[ 0 ] + 0.045, STAB[ 1 ].at[ 1 ] + 0.004, STAB[ 1 ].at[ 2 ] + 0.13, STAB[ 1 ].chord - 0.16 ], 0.05 ) ], { ...O, root: true, cells: [ 8, 1 ] } );
		{ const m = ( u, c ) => mix( foilPoint( ...STAB, u, c, 1, LENS ), foilPoint( ...STAB, u, c, - 1, LENS ), 0.5 ), v = [ m( 0.13, 0.64 ), m( 0.94, 0.64 ), m( 0.94, 0.7 ), m( 0.13, 0.7 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } ); }
		for ( const f of [ 1, - 1 ] ) for ( const p of [ [ [ 0.16, 0.14 ], [ 0.97, 0.14 ] ], [ [ 0.4, 0.02 ], [ 0.4, 0.64 ] ], [ [ 0.7, 0.02 ], [ 0.7, 0.64 ] ] ] ) kit.seam( ( u, v ) => f > 0 ? foilPoint( ...STAB, v, u, 1, LENS ) : foilPoint( ...STAB, u, v, - 1, LENS ), f > 0 ? p.map( ( [ a, b ] ) => [ b, a ] ) : p ); } );

	} );
	kit.at( [ 0, TOP( 10.1 ) - 0.01, 10.1 ], () => scoop( kit, 0.13, 0.13, 0.62 ) );
	for ( const [ x, y ] of [ [ 0.05, 2.95 ], [ - 0.06, 2.92 ] ] ) kit.rod( [ x, 2.85, 11.5 ], [ x * 0.6, y + 0.12, 11.52 ], 0.012, { mat: 'alu', seg: 5, lod: 1 } );

}

/** Fin with its radome, drawn on the ground frame. */
function fin( kit ) {

	const low = RUDDERS[ 0 ][ 0 ] - 0.01, high = RUDDERS[ 1 ][ 1 ] + 0.01; kit.foil( [ FIN[ 0 ], finRib( low ) ], { ...SIDE, tip: false, cells: [ 8, 1 ] } ); cap( kit, ( c, f ) => onFin( low, c, f ), RUDDER, - 1 );
	part( kit, 'fin', () => {

		kit.foil( [ finRib( low ), finRib( high ) ], { ...SIDE, to: RUDDER - 0.008, tip: false, cells: [ 8, 4 ] } ); kit.foil( [ finRib( high ), finRib( CAP ) ], { ...SIDE, root: true, cells: [ 8, 1 ] } );
		kit.variant( RADOMES.length, i => kit.foil( [ finRib( CAP ), finRib( 4.77 ), rib( [ 0, 4.82, FIN[ 1 ].at[ 2 ] + 0.09, FIN[ 1 ].chord - 0.11 ], 0.05 ) ], { ...SIDE, mat: RADOMES[ i ][ 0 ], cells: [ 8, 1 ] } ), null, 'radome' );
		const seal = ( y, c ) => mix( onFin( y, c, 1 ), onFin( y, c, - 1 ), 0.5 ), v = [ seal( low, 0.7 ), seal( low, 0.75 ), seal( high, 0.75 ), seal( high, 0.7 ) ]; kit.polys( [ { v }, { v: v.slice().reverse() } ], { mat: 'gapseal', bevel: 0, cell: 0, lod: 1 } );
		for ( const f of [ 1, - 1 ] ) {

			for ( const p of [ [ [ 2.55, 0.12 ], [ 4.2, 0.12 ] ], [ [ 3.0, 0.02 ], [ 3.0, 0.7 ] ], [ [ 3.51, 0.02 ], [ 3.51, 0.7 ] ], [ [ 4.0, 0.02 ], [ 4.0, 0.98 ] ], [ [ 2.55, 0.45 ], [ 4.2, 0.45 ] ] ] ) kit.seam( ( u, w ) => f > 0 ? onFin( u, w, 1 ) : onFin( w, u, - 1 ), f > 0 ? p : p.map( ( [ a, b ] ) => [ b, a ] ) );
			for ( const y of [ 2.6, 3.0, 3.38, 3.62, 3.9 ] ) { const p = onFin( y, 0.67, f ); blister( kit, [ p[ 0 ], y, p[ 2 ] ], 0.24, 0.022, { lod: 1 } ); }   // fairings of the hinges
			const p = onFin( 4.05, 0.14, f ); kit.stand( p, [ f, 0, 0 ], () => kit.lathe( [ [ - 0.01, 0.06 ], [ 0.025, 0.05 ], [ 0.04, 0.02 ], [ 0.042, 0 ] ], { axis: 'y', mat: 'lip', crease: 70, lod: 1 } ), UP );

		}

	} );
	finMarks( kit );

}

function surfaces( kit ) {

	const draw = fn => drawn( kit, fn ), hinge = ( r, c ) => [ r.at[ 0 ], r.at[ 1 ], r.at[ 2 ] + r.chord * c ];
	for ( const s of [ 1, - 1 ] ) {

		const n = s > 0 ? 'r' : 'l', side = p => L( s * p[ 0 ], p[ 1 ], p[ 2 ] ), axis = ( p, q ) => turn( unit( [ q[ 0 ] - p[ 0 ], s * ( q[ 1 ] - p[ 1 ] ), s * ( q[ 2 ] - p[ 2 ] ) ] ) );   // towards +x on both sides: a positive angle is trailing edge down
		const panel = ( name, a, b, c, spec, flex ) => { const p = hinge( a, c + 0.01 ), q = hinge( b, c + 0.01 ); kit.bone( \`\${ name }_\${ n }\`, { kind: 'surface', at: side( p ), axis: axis( p, q ), ...spec } ); kit.on( \`\${ name }_\${ n }\`, () => draw( () => kit.mirrored( s, () => kit.with( { flex }, () => kit.foil( [ a, b ], { ...LENS, under: 'belly', from: c, root: true, cells: [ 3, 4 ] } ) ) ) ) ); };
		const own = ( id, ...bones ) => kit.piece( \`\${ id }_\${ n }\`, { bones: bones.map( b => \`\${ b }_\${ n }\` ) } );
		FLAPS.forEach( ( [ a, b ], i ) => panel( \`flap\${ i }\`, wingRib( a + 0.01 ), wingRib( b - 0.01 ), FLAP, { channel: 'flaps', gain: 0.6 }, GIVE.flap_in ) ); own( 'flap_in', 'flap0' ); own( 'flap_out', 'flap1' );
		panel( 'aileron', wingRib( AILERONS[ 0 ] + 0.01 ), wingRib( AILERONS[ 1 ] - 0.01 ), AILERON, { channel: 'aileron', gain: s * 0.33 }, GIVE.outer );
		panel( 'elevator', ribBetween( ...STAB, 0.136 ), ribBetween( ...STAB, 0.934 ), ELEVATOR, { channel: 'elevator', gain: - 0.4 }, GIVE.stab ); own( 'stab', 'elevator' );
		// airbrakes: the rear half of the pod splits into an upper and a lower jaw
		for ( const k of [ 1, - 1 ] ) {

			const name = \`brake_\${ k > 0 ? 'up' : 'low' }_\${ n }\`, END = 9.65, S = [ POD.hinge + 0.008, 9.3, 9.5, END ], out = ( u, v ) => { const t = u * 3, i = Math.min( 2, Math.floor( t ) ); return pod( S[ i ] + ( S[ i + 1 ] - S[ i ] ) * ( t - i ), k > 0 ? Math.PI * ( 1 - v ) : - Math.PI * v ); }, flat = ( u, x ) => [ POD.x + x * 0.96 * POD.w( S[ 0 ] + ( END - S[ 0 ] ) * u ), POD.y + k * ( 0.004 + 0.045 * ( 1 - x * x ) * ( 1 - u ) ), S[ 0 ] + ( END - S[ 0 ] ) * u ];
			kit.bone( name, { kind: 'surface', at: L( s * POD.x, POD.y + k * 0.1, S[ 0 ] ), axis: [ 1, 0, 0 ], channel: 'airbrake', gain: - k * 0.96 } );
			kit.on( name, () => draw( () => kit.mirrored( s, () => { kit.skin( out, [ 3, 12 ], 1.6, { mat: 'paint', lod: 3 } ); kit.skin( ( u, v ) => flat( u, k > 0 ? 1 - v * 2 : v * 2 - 1 ), [ 3, 6 ], 1.0, { mat: 'duct', lod: 2 } ); for ( const e of [ 0, 1 ] ) kit.skin( ( u, v ) => mix( out( e, v ), flat( e, k > 0 ? v * 2 - 1 : 1 - v * 2 ), e ? u : 1 - u ), [ 1, 12 ], 0.3, { mat: 'inside', lod: 1 } ); for ( const u of [ 0.25, 0.5, 0.75 ] ) { const a = flat( u, - 0.8 ), b = flat( u, 0.8 ); kit.rod( a, b, 0.008, { mat: 'duct', seg: 4, lod: 0 } ); } } ) ) );

		}
		own( 'outer', 'aileron', 'brake_up', 'brake_low' );

	}
	// rudder in two pieces
	for ( const [ name, a, b, gain ] of [ [ 'rudder_low', ...RUDDERS[ 0 ], - 0.42 ], [ 'rudder_up', ...RUDDERS[ 1 ], - 0.42 ] ] ) { const p = hinge( finRib( a ), RUDDER + 0.01 ), q = hinge( finRib( b ), RUDDER + 0.01 ); kit.bone( name, { kind: 'surface', at: H( ...p ), axis: unit( sub( q, p ) ), channel: 'rudder', gain } ); kit.piece( 'fin', { bones: [ name ] } ); kit.on( name, () => stood( kit, () => kit.with( { flex: GIVE.fin }, () => { kit.foil( [ finRib( a ), finRib( b ) ], { ...SIDE, from: RUDDER, root: true, cells: [ 3, 3 ] } ); const w = onFin( ( a + b ) / 2, 1, 0 ); kit.rod( w, [ 0, w[ 1 ], w[ 2 ] + 0.12 ], 0.003, { mat: 'black', seg: 4, lod: 0 } ); } ) ) ); }

}

function undercarriage( kit ) {

	const draw = fn => stood( kit, fn ), X = [ 1, 0, 0 ], Z = turn( [ 0, 0, 1 ] );
	// nose leg right of the middle, beside the gun: trailing arm, guard over the wheel, folds aft
	drawn( kit, () => kit.box( [ 0.02, 1.302, 3.53 ], [ 0.355, 1.33, 4.97 ], { mat: 'inside', bevel: 0, cell: 0, lod: 2 } ) );
	kit.bone( 'nose_leg', { kind: 'fold', at: H( 0.22, 1.28, 3.71 ), axis: X, angle: - 1.6, from: 0.1, to: 0.85, hide: true } );
	kit.on( 'nose_leg', () => draw( () => {

		kit.rod( [ 0.22, 1.32, 3.71 ], [ 0.22, 0.74, 3.75 ], 0.055, { mat: 'gear', seg: 14, lod: 3 } ); kit.rod( [ 0.22, 0.76, 3.75 ], [ 0.22, 0.6, 3.76 ], 0.036, { mat: 'steel', seg: 12, lod: 3 } ); kit.tube( [ [ 0.22, 0.62, 3.76 ], [ 0.33, 0.56, 3.79 ], [ 0.33, 0.34, 3.95 ], [ 0.22, 0.33, 3.95 ] ], 0.028, { mat: 'gear', round: 0.05, seg: 8, lod: 1 } ); kit.tube( [ [ 0.22, 0.62, 3.76 ], [ 0.11, 0.56, 3.79 ], [ 0.11, 0.34, 3.95 ], [ 0.22, 0.33, 3.95 ] ], 0.028, { mat: 'gear', round: 0.05, seg: 8, lod: 1 } ); kit.tube( [ [ 0.22, 0.98, 3.73 ], [ 0.22, 1.18, 4.3 ] ], 0.026, { mat: 'gear', seg: 8, lod: 1 } );
		kit.at( [ 0.22, 0.33, 3.95 ], () => { kit.tyre( 0.33, 0.2, { rim: 'hub', grooves: 2 } ); kit.skin( ( u, v ) => { const a = - 0.5 + 1.9 * u, x = ( 0.5 - v ) * 0.24, r = 0.365 - 0.05 * ( v * 2 - 1 ) ** 4; return [ x, r * Math.sin( a ), r * Math.cos( a ) ]; }, [ 8, 6 ], 0.4, { mat: 'gear', double: true, lod: 2 } ); } ); kit.tube( [ [ 0.27, 1.1, 3.74 ], [ 0.29, 0.8, 3.77 ], [ 0.31, 0.6, 3.81 ] ], 0.008, { mat: 'black', seg: 5, round: 0.1, lod: 0 } ); kit.at( [ 0.22, 0.86, 3.67 ], () => kit.lamp( 0.065, { depth: 0.08, mat: 'gear' } ) );

	} ) );
	for ( const [ n, x, k ] of [ [ 'l', 0.02, 1 ], [ 'r', 0.36, - 1 ] ] ) { kit.bone( \`nose_door_\${ n }\`, { kind: 'fold', at: L( x, 1.302, 4.25 ), axis: Z, angle: k * Math.PI / 2, from: 0.7, to: 1 } ); kit.on( \`nose_door_\${ n }\`, () => drawn( kit, () => kit.box( [ x - 0.008, 1.127, 3.55 ], [ x + 0.008, 1.302, 4.95 ], { mat: 'belly', bevel: 0.004, cell: 0.4, lod: 2 } ) ) ); }
	kit.piece( 'gear_n', { bones: [ 'nose_leg', 'nose_door_l', 'nose_door_r' ] } );
	for ( const s of [ 1, - 1 ] ) {

		// main leg under the engine: strut, lever with the big wheel outside it; folds forward into the floor of the intake
		const n = s > 0 ? 'r' : 'l'; drawn( kit, () => kit.mirrored( s, () => kit.skin( ( u, v ) => { const q = nacelle( PATH.skin, along( PATH.skin, 6.13 + 1.69 * u ), TAU * ( 0.172 + 0.166 * v ), 0.004 ); return q; }, [ 4, 6 ], 0.8, { mat: 'inside', lod: 2 } ) ) );
		kit.bone( \`main_leg_\${ n }\`, { kind: 'fold', at: H( s * 1.0, 1.36, 7.37 ), axis: X, angle: 1.5, from: 0, to: 0.8, hide: true } );
		kit.on( \`main_leg_\${ n }\`, () => draw( () => kit.mirrored( s, () => {

			kit.rod( [ 0.98, 1.4, 7.35 ], [ 1.0, 0.86, 7.37 ], 0.075, { mat: 'gear', seg: 16, lod: 2 } ); kit.rod( [ 0.98, 1.4, 7.35 ], [ 1.02, 0.42, 7.5 ], 0.065, { mat: 'gear', seg: 16, from: 3, lod: 3 } ); kit.rod( [ 1.0, 0.88, 7.37 ], [ 1.0, 0.5, 7.39 ], 0.05, { mat: 'steel', seg: 14, lod: 2 } ); kit.tube( [ [ 1.0, 0.52, 7.27 ], [ 1.0, 0.42, 7.53 ] ], 0.055, { mat: 'gear', seg: 10, lod: 2 } ); kit.rod( [ 0.96, 0.42, 7.53 ], [ 1.2, 0.42, 7.53 ], 0.05, { mat: 'gear', lod: 2 } );
			kit.tube( [ [ 1.0, 1.02, 7.35 ], [ 0.98, 1.2, 6.65 ] ], 0.035, { mat: 'gear', seg: 8, lod: 2 } ); kit.tube( [ [ 1.0, 0.95, 7.45 ], [ 1.0, 0.75, 7.63 ], [ 1.0, 0.5, 7.49 ] ], 0.018, { mat: 'gear', seg: 6, lod: 1 } ); kit.tube( [ [ 1.06, 1.2, 7.43 ], [ 1.08, 0.95, 7.47 ], [ 1.06, 0.55, 7.47 ] ], 0.009, { mat: 'black', round: 0.08, seg: 5, lod: 0 } );
			kit.at( [ 1.25, 0.42, 7.53 ], () => kit.tyre( 0.42, 0.36, { rim: 'hub', grooves: 4 } ) ); kit.at( [ 1.1, 0.42, 7.53 ], () => kit.lathe( [ [ 0.03, 0.2 ], [ - 0.02, 0.19 ], [ - 0.02, 0.05 ] ], { axis: 'x', mat: 'dark', lod: 1 } ) );

		} ) ) );
		// doors of the well: pieces of the skin, drawn the way they hang from their hinges on both sides of it
		for ( const [ m, a, k ] of [ [ 'out', 0.168, 1 ], [ 'in', 0.342, - 1 ] ] ) {

			const turn = k * 1.42, hinge = nacelle( PATH.skin, along( PATH.skin, 6.95 ), a * TAU, 0.008 ), c = Math.cos( turn ), d = Math.sin( turn ), door = ( u, v ) => { const q = nacelle( PATH.skin, along( PATH.skin, 6.11 + 1.73 * u ), TAU * ( a + ( 0.253 - a ) * ( k > 0 ? v : 1 - v ) ), 0.008 ), x = q[ 0 ] - hinge[ 0 ], y = q[ 1 ] - hinge[ 1 ]; return [ hinge[ 0 ] + x * c - y * d, hinge[ 1 ] + x * d + y * c, q[ 2 ] ]; };
			kit.bone( \`main_door_\${ m }_\${ n }\`, { kind: 'fold', at: L( s * hinge[ 0 ], hinge[ 1 ], 6.95 ), axis: Z, angle: - s * turn, from: 0.7, to: 1 } ); kit.on( \`main_door_\${ m }_\${ n }\`, () => drawn( kit, () => kit.mirrored( s, () => kit.skin( door, [ 3, 4 ], 0.9, { mat: 'belly', double: true, lod: 2 } ) ) ) );

		}
		// landing light, swings out of the pod with the gear
		kit.bone( \`tip_light_\${ n }\`, { kind: 'fold', at: L( s * POD.x, 2.26, 8.62 ), axis: X, angle: 1.4, from: 0, to: 0.4, hide: true } ); kit.on( \`tip_light_\${ n }\`, () => drawn( kit, () => kit.at( [ s * POD.x, 2.15, 8.6 ], () => kit.lamp( 0.085, { depth: 0.06, mat: 'pylon' } ) ) ) );
		kit.piece( 'gear_' + n, { bones: [ \`main_leg_\${ n }\`, \`main_door_in_\${ n }\`, \`main_door_out_\${ n }\` ] } ); kit.piece( 'outer_' + n, { bones: [ \`tip_light_\${ n }\` ] } );

	}

}

/** Pod with twenty rocket tubes, 2.76 m, front face at the origin, pointing towards -z. nth: which of the two pods; the noses go in five groups as the rockets leave. */
function rockets( kit, nth ) {

	const r = 0.26; kit.lathe( [ [ 2.76, 0.14 ], [ 2.4, 0.215 ], [ 1.95, r ], [ 0.12, r ], [ 0.03, r * 0.95 ], [ 0, r * 0.88 ] ], { mat: 'pods', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0, r * 0.88 ], [ 0.004, 0 ] ], { mat: 'lip', face: - 1, lod: 3, cell: 0 } ); kit.lathe( [ [ 2.76, 0.14 ], [ 2.74, 0 ] ], { mat: 'dark', face: 1, lod: 2, cell: 0 } ); for ( let i = 0; i < 7; i ++ ) kit.at( [ i < 6 ? Math.cos( i / 6 * TAU ) * 0.085 : 0, i < 6 ? Math.sin( i / 6 * TAU ) * 0.085 : 0, 2.762 ], () => kit.lathe( [ [ 0, 0.034 ], [ 0, 0 ] ], { mat: 'inside', face: 1, seg: 10, lod: 0, cell: 0 } ) );
	const noses = []; for ( const [ n, q ] of [ [ 13, 0.185 ], [ 6, 0.092 ], [ 1, 0 ] ] ) for ( let i = 0; i < n; i ++ ) { const a = i / n * TAU, p = [ Math.cos( a ) * q, Math.sin( a ) * q, - 0.002 ]; kit.at( p, () => kit.lathe( [ [ 0, 0.0385 ], [ 0, 0 ] ], { mat: 'inside', face: - 1, seg: 12, lod: 1, cell: 0 } ) ); if ( ( i * 5 + n ) % 7 ) noses.push( p ); }
	for ( let g = 0; g < 5; g ++ ) kit.store( 's8', g * 2 + nth, () => noses.forEach( ( p, i ) => { if ( i % 5 === g ) kit.at( p, () => kit.lathe( [ [ 0.004, 0.034 ], [ - 0.004, 0.02 ], [ - 0.02, 0.006 ], [ - 0.022, 0 ] ], { mat: 'bomb', crease: 60, seg: 8, lod: 0, cell: 0 } ) ); } ) );
	for ( const s of [ 0.4, 0.9, 1.6, 1.95 ] ) kit.lathe( [ [ s + 0.012, r + 0.002 ], [ s, r + 0.002 ] ], { mat: 'seam', lod: 0, cell: 0 } );

}
/** Pod with five heavy rockets, 3.56 m, front face at the origin; their long noses stand out of it. */
function heavyRockets( kit, nth ) {

	const r = 0.205; kit.lathe( [ [ 3.56, 0.13 ], [ 3.1, 0.18 ], [ 2.7, r ], [ 0.1, r ], [ 0, r * 0.93 ] ], { mat: 'pods', crease: 40, seg: 18, lod: 2, cell: 0 } ); kit.lathe( [ [ 0, r * 0.93 ], [ 0.004, 0 ] ], { mat: 'lip', face: - 1, seg: 14, lod: 2, cell: 0 } ); kit.lathe( [ [ 3.56, 0.13 ], [ 3.55, 0 ] ], { mat: 'dark', face: 1, seg: 10, lod: 1, cell: 0 } );
	for ( let i = 0; i < 5; i ++ ) { const a = ( i / 5 + 0.25 ) * TAU, p = [ Math.cos( a ) * 0.118, Math.sin( a ) * 0.118, - 0.002 ]; kit.at( p, () => kit.lathe( [ [ 0, 0.066 ], [ 0, 0 ] ], { mat: 'inside', face: - 1, seg: 12, lod: 1, cell: 0 } ) ); kit.store( 's8', i * 2 + nth, () => kit.at( p, () => kit.lathe( [ [ 0.01, 0.056 ], [ - 0.1, 0.05 ], [ - 0.24, 0.028 ], [ - 0.3, 0 ] ], { mat: 'bomb', crease: 50, seg: 10, lod: 1, cell: 0 } ) ) ); }
	for ( const s of [ 0.5, 1.2, 2.0, 2.68 ] ) kit.lathe( [ [ s + 0.012, r + 0.002 ], [ s, r + 0.002 ] ], { mat: 'seam', seg: 18, lod: 0, cell: 0 } );

}
/** Laser guided missile for the ground, 3.7 m, nose at the origin: seeker head, small fins, wings with broad roots along the rear half. */
function guided( kit ) {

	const r = 0.138; kit.lathe( [ [ 3.7, 0 ], [ 3.7, r * 0.8 ], [ 3.6, r ], [ 0.95, r ], [ 0.72, r * 0.8 ], [ 0.42, r * 0.78 ], [ 0.14, r * 0.62 ] ], { mat: 'missile', crease: 40, seg: 14, lod: 2, cell: 0 } ); kit.lathe( [ [ 0.14, r * 0.62 ], [ 0.05, r * 0.42 ], [ 0, 0 ] ], { mat: 'glass', crease: 70, seg: 12, lod: 1, cell: 0 } ); for ( const s of [ 0.95, 1.5 ] ) kit.lathe( [ [ s + 0.03, r + 0.0015 ], [ s, r + 0.0015 ] ], { mat: 'dark', seg: 14, lod: 0, cell: 0 } );
	plates( kit, 'missile', true, 0, [ [ 0.5, 0.1 ], [ 0.62, 0.21 ], [ 0.74, 0.21 ], [ 0.76, 0.1 ] ], [ [ 1.75, r ], [ 2.75, 0.378 ], [ 3.42, 0.378 ], [ 3.42, r ] ] ); for ( const k of [ - 1, 1 ] ) kit.at( [ k * 0.1, 0.09, 3.3 ], () => kit.lathe( [ [ 0.35, 0.03 ], [ 0, 0.03 ], [ - 0.2, 0 ] ], { mat: 'missile', seg: 8, lod: 0, cell: 0 } ) );

}
/** Heavy laser guided missile, 3.9 m, nose at the origin: thick body, long narrow neck, four large wings far back. */
function heavyGuided( kit ) {

	const r = 0.19; kit.lathe( [ [ 3.9, 0 ], [ 3.9, r * 0.7 ], [ 3.75, r * 0.95 ], [ 3.5, r ], [ 1.3, r ], [ 0.95, r * 0.86 ], [ 0.5, r * 0.62 ], [ 0.16, r * 0.5 ] ], { mat: 'missile', crease: 40, seg: 12, lod: 1, cell: 0 } ); kit.lathe( [ [ 0.16, r * 0.5 ], [ 0.05, r * 0.36 ], [ 0, 0 ] ], { mat: 'glass', crease: 70, seg: 12, lod: 1, cell: 0 } ); for ( const s of [ 1.3, 2.1 ] ) kit.lathe( [ [ s + 0.035, r + 0.0015 ], [ s, r + 0.0015 ] ], { mat: 'dark', seg: 16, lod: 0, cell: 0 } );
	plates( kit, 'missile', true, 0, [ [ 0.55, 0.11 ], [ 0.72, 0.27 ], [ 0.86, 0.27 ], [ 0.88, 0.13 ] ], [ [ 1.85, r ], [ 3.0, 0.5 ], [ 3.55, 0.5 ], [ 3.55, r ] ] );

}
/** General purpose bomb of 250 kg, 1.95 m, nose at the origin. */
function bomb( kit ) {

	const r = 0.15; kit.lathe( [ [ 1.95, 0 ], [ 1.95, 0.05 ], [ 1.72, 0.075 ], [ 1.38, 0.125 ], [ 1.18, r ], [ 0.42, r ], [ 0.2, r * 0.86 ], [ 0.07, r * 0.55 ], [ 0.05, r * 0.36 ], [ 0.0, r * 0.24 ], [ 0, 0 ] ], { mat: 'bomb', crease: 30, lod: 3, cell: 0 } ); for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => kit.prism( 'x', [ [ 1.4, 0.11 ], [ 1.62, 0.205 ], [ 1.93, 0.205 ], [ 1.93, 0.05 ] ], - 0.004, 0.004, { mat: 'bomb', bevel: 0.001, cell: 0, lod: 1 } ) ); plates( kit, 'bomb', true, 2, [ [ 1.4, 0.11 ], [ 1.62, 0.205 ], [ 1.93, 0.205 ], [ 1.93, 0.05 ] ] );
	kit.lathe( [ [ 1.92, 0.192 ], [ 1.74, 0.192 ] ], { mat: 'bomb', lod: 2, cell: 0 } ); kit.lathe( [ [ 1.92, 0.188 ], [ 1.74, 0.188 ] ], { mat: 'bomb', inside: true, lod: 1, cell: 0 } );

}
/** Short range heat-seeking missile, 2.93 m, nose at the origin. */
function dogfight( kit ) {

	const r = 0.085; kit.lathe( [ [ 2.93, 0 ], [ 2.93, r * 0.85 ], [ 2.9, r ], [ 0.42, r ], [ 0.2, r * 0.82 ], [ 0.1, r * 0.62 ] ], { mat: 'missile', crease: 40, lod: 3, cell: 0 } ); kit.lathe( [ [ 0.1, r * 0.62 ], [ 0.04, r * 0.48 ], [ 0, 0 ] ], { mat: 'glass', crease: 70, lod: 2, cell: 0 } ); kit.lathe( [ [ 1.05, r + 0.001 ], [ 0.98, r + 0.001 ] ], { mat: 'dark', lod: 1, cell: 0 } );
	const fins = [ [ [ 0.3, r * 0.9 ], [ 0.42, 0.13 ], [ 0.47, 0.13 ], [ 0.47, r ] ], [ [ 0.6, r ], [ 0.8, 0.19 ], [ 0.88, 0.19 ], [ 0.86, r ] ], [ [ 2.3, r ], [ 2.62, 0.255 ], [ 2.86, 0.255 ], [ 2.88, r ] ] ];
	for ( let i = 0; i < 4; i ++ ) kit.at( [ 0, 0, 0 ], { roll: ( i + 0.5 ) / 4 * TAU }, () => { for ( const v of fins ) kit.prism( 'x', v, - 0.004, 0.004, { mat: 'missile', bevel: 0.001, cell: 0, lod: 1 } ); } ); plates( kit, 'missile', true, 2, ...fins );

}

function stores( kit ) {

	// ten stations, five on each side, light blue like the belly
	const pylon = ( x, s0, s1, low ) => { const y = below( x, s0 + ( s1 - s0 ) * 0.45 ) + 0.05; kit.prism( 'x', [ [ s0 + 0.18, low ], [ s0, y - 0.12 ], [ s0 + 0.16, y ], [ s1, y ], [ s1 - 0.22, low ] ], x - 0.05, x + 0.05, { bevel: 0.022, cell: 0.5, lod: 2, mat: 'pylon' } ); { const a = [ [ s0 + 0.18, low ], [ s0, y ], [ s1, y ], [ s1 - 0.22, low ] ].map( ( [ s, h ] ) => [ x - 0.05, h, s ] ), b = a.map( p => [ x + 0.05, p[ 1 ], p[ 2 ] ] ); kit.polys( [ { v: a.slice().reverse() }, { v: b }, { v: [ a[ 0 ], b[ 0 ], b[ 1 ], a[ 1 ] ].reverse() }, { v: [ a[ 3 ], b[ 3 ], b[ 0 ], a[ 0 ] ].reverse() }, { v: [ a[ 2 ], b[ 2 ], b[ 3 ], a[ 3 ] ].reverse() } ], { mat: 'pylon', bevel: 0, cell: 0, from: 3, lod: 3 } ); } for ( const s of [ s0 + 0.55, s1 - 0.55 ] ) for ( const k of [ - 1, 1 ] ) kit.tube( [ [ x + k * 0.03, low + 0.04, s ], [ x + k * 0.12, low + 0.02, s ], [ x + k * 0.13, low - 0.06, s ] ], 0.014, { mat: 'steel', seg: 5, lod: 0 } ); }, put = ( at, name, fn ) => kit.at( at, () => kit.stamp( name, () => fn( kit ) ) );
	kit.both( side => {

		// what hangs there is chosen in src/sim/loadouts.js; the usual load first. Bombs and missiles leave left, right, left, right from the inner pylons outwards
		const k = LR( side ), turn = kit.flipped ? 0 : 1, one = ( slot, option, weapon, nth, ...what ) => kit.fit( slot, option, () => kit.store( weapon, nth, () => put( ...what ) ) );
		part( kit, 'pylon_in_' + k, () => { pylon( 2.3, 6.34, 8.14, 1.94 ); one( 'bombs', 'fab250', 'fab250', turn, [ 2.3, 1.8, 6.24 ], 'bomb', bomb ); one( 'bombs', 'kab500', 'fab250', turn, [ 2.3, 1.75, 5.74 ], 'laser bomb', laserBomb ); one( 'bombs', 'kh29', 'kh25', turn, [ 2.3, 1.7, 5.3 ], 'heavy guided', heavyGuided ); } );
		part( kit, 'pylon_mid_' + k, () => { pylon( 3.1, 6.59, 8.39, 2.1 ); kit.fit( 'middle', 's8', () => kit.at( [ 3.1, 1.85, 6.34 ], () => rockets( kit, turn ) ) ); one( 'middle', 'kh25', 'kh25', turn, [ 3.1, 1.92, 5.54 ], 'guided', guided ); } );
		part( kit, 'pylon_out_' + k, () => { pylon( 3.9, 6.84, 8.59, 2.1 ); kit.fit( 'outer', 's8', () => kit.at( [ 3.9, 1.85, 6.64 ], () => rockets( kit, turn ) ) ); kit.fit( 'outer', 's13', () => kit.at( [ 3.9, 1.87, 6.14 ], () => heavyRockets( kit, turn ) ) ); } );
		part( kit, 'pylon_tip_' + k, () => { pylon( 4.7, 7.14, 8.74, 2.04 ); if ( kit.def.id !== 'su25sm3' ) return one( 'bombs', 'fab250', 'fab250', 2 + turn, [ 4.7, 1.9, 6.94 ], 'bomb', bomb ); one( 'far', 'fab250', 'fab250', turn, [ 4.7, 1.9, 6.94 ], 'bomb', bomb ); kit.fit( 'far', 's8', () => kit.with( { cap: 1 }, () => kit.at( [ 4.7, 1.85, 6.94 ], () => rockets( kit, turn ) ) ) ); } );
		part( kit, 'rail_' + k, () => { pylon( 5.5, 7.44, 8.84, 2.17 ); kit.box( [ 5.46, 2.08, 7.04 ], [ 5.54, 2.19, 8.94 ], { mat: 'pylon', bevel: 0.014, cell: 0, lod: 2 } ); kit.store( 'r73', turn, () => put( [ 5.5, 2.0, 6.24 ], 'dogfight', dogfight ) ); } );

	} );

}

/** Red star with its white edge. */
const signs = kit => { const star = ( r, mat, lift, lod ) => { const p = ( i, k ) => [ Math.sin( i / 10 * TAU ) * k, - Math.cos( i / 10 * TAU ) * k ]; for ( let i = 0; i < 5; i ++ ) kit.mark( [ [ 0, 0 ], p( i * 2 - 1, r * 0.382 ), p( i * 2, r ), p( i * 2 + 1, r * 0.382 ) ], { mat, lift, lod } ); }; return { star, emblem: ( r, lod ) => { star( r, 'white', 0.002, 2 ); star( r * 0.8, 'number', 0.0045, lod ); } }; };

function finMarks( kit ) {

	const { emblem } = signs( kit ), text = ( t, h ) => kit.digits( t, h, { mat: 'white', lift: 0.002, lod: 0, steps: 1 } );
	for ( const s of [ 1, - 1 ] ) {

		part( kit, 'fin', () => { const p = onFin( 3.68, 0.42, s ); kit.stand( [ p[ 0 ] + s * 0.001, p[ 1 ], p[ 2 ] ], [ s, 0, 0 ], () => emblem( 0.31, 3 ), UP );
			// air force and registration under the star, the number once more under the green tip
			// every letter lies on the curved skin by itself: n places, the middle at chord share c, w from letter to letter
			const letters = ( y, c, n, w, fn ) => { const { chord } = finRib( y ); for ( let i = 0; i < n; i ++ ) { const k = c - s * ( i - ( n - 1 ) / 2 ) * w / chord, p = onFin( y, k - 0.01, s ), q = onFin( y, k + 0.01, s ), up = sub( onFin( y + 0.08, k, s ), onFin( y - 0.08, k, s ) ), m = unit( cross( sub( q, p ), up ).map( v => - s * v ) ); kit.stand( mix( p, q, 0.5 ), m, () => fn( i ), UP ); } };
			const line = ( y, c, t, h ) => letters( y, c, t.length, h * 0.74, i => t[ i ] === ' ' || ( t[ i ] === '*' ? kit.variant( 10, d => text( String( d ), h ), null, \`digit_\${ i - t.indexOf( '*' ) }\` ) : text( t[ i ], h ) ) );
			line( 2.82, 0.47, 'BBC POCCИИ', 0.13 ); line( 3.04, 0.45, 'RF-919**', 0.1 );
			letters( 4.1, 0.42, 2, 0.17, i => kit.variant( 10, d => { kit.digits( String( d ), 0.21, { mat: 'white', lift: 0.002, rim: 0.01, lod: 0 } ); kit.digits( String( d ), 0.21, { mat: 'number', lift: 0.0045 } ); }, null, \`digit_\${ i }\` ) );

		} );

	}

}

function markings( kit ) {

	const { star, emblem } = signs( kit );
	// rows of small white stars for missions flown, on some of them, left side only
	kit.maybe( 0.5, () => { for ( let i = 0; i < 14; i ++ ) onSide( kit, 3.86 + ( i % 7 ) * 0.1, 2.5 - Math.floor( i / 7 ) * 0.1, () => star( 0.036, 'white', 0.002, 1 ), - 1 ); } );
	for ( const s of [ 1, - 1 ] ) {

		const side = ( a, y, fn ) => onSide( kit, a, y, fn, s ), text = ( t, h ) => kit.digits( t, h, { mat: 'white', lift: 0.002, lod: 0, steps: 1 } );
		// tactical number, red with a white edge, different on every aircraft
		side( 2.62, 2.13, () => { const h = 0.46; for ( const i of [ 0, 1 ] ) kit.at( [ ( i - 0.5 ) * h * 0.8, 0, 0 ], () => kit.variant( 10, d => { kit.digits( String( d ), h, { mat: 'white', lift: 0.002, rim: 0.016, lod: 1 } ); kit.digits( String( d ), h, { mat: 'number', lift: 0.0045, lod: 2 } ); }, null, \`digit_\${ i }\` ) ); } );
		part( kit, 'outer_' + LR( s ), () => { for ( const f of [ 1, - 1 ] ) { const p = wing( 5.2, 0.42, f ); kit.stand( [ s * 5.2, p[ 1 ] + f * 0.002, p[ 2 ] ], [ 0, f, 0 ], () => emblem( 0.3, 2 ) ); } } );
		// small stencils: warnings in red and white, the arrow for the rescuers
		for ( const [ a, y, w ] of [ [ 2.19, 2.2, 0.1 ], [ 3.54, 2.02, 0.14 ], [ 4.54, 2.36, 0.12 ], [ 3.94, 1.74, 0.1 ], [ 12.2, 2.4, 0.1 ] ] ) side( a, y, () => { for ( const z of [ - 0.018, 0, 0.018 ] ) kit.mark( [ [ - w / 2, z - 0.005 ], [ w / 2 * ( z ? 1 : 0.7 ), z - 0.005 ], [ w / 2 * ( z ? 1 : 0.7 ), z + 0.005 ], [ - w / 2, z + 0.005 ] ], { mat: a > 12 || y < 1.8 ? 'number' : 'white', lift: 0.002, lod: 0 } ); } );
		side( 3.5, 2.42, () => { kit.mark( [ [ 0, 0.055 ], [ - 0.06, - 0.05 ], [ 0.06, - 0.05 ] ], { mat: 'number', lift: 0.002, lod: 1 } ); } ); side( 4.34, 1.8, () => text( '220', 0.05 ) );
		{ const p = nacelle( PATH.skin, along( PATH.skin, 6.3 + BACK ), 0, 0.002 ); part( kit, 'intake_' + LR( s ), () => kit.stand( [ s * p[ 0 ], p[ 1 ] + 0.22, p[ 2 ] ], [ s, 0.35, - 0.05 ], () => { kit.mark( [ [ 0, - 0.08 ], [ - 0.08, 0.06 ], [ 0.08, 0.06 ] ], { mat: 'number', lift: 0.02, lod: 1 } ); }, UP ) ); }

	}

}

/** Torn ends, broken brackets: shown when the simulation says a piece hangs or is gone. */
function stumps( kit ) {

	/** Outline of a section, from its rear edge below round the nose to its rear edge above, up to a share of its chord. */
	const ring = ( f, to, n = 9 ) => Array.from( { length: 2 * n + 1 }, ( _, j ) => { const w = j / n - 1; return f( 0.01 + ( to - 0.01 ) * w * w, w < 0 ? - 1 : 1 ); } ), Z = [ 0, 0, 1 ], BACKWARDS = [ 0, 0, - 1 ];
	const front = outline( 1.97 ).filter( ( _, i ) => i % 2 === 0 ); kit.stump( 'nose', () => rip( kit, front, BACKWARDS, { long: 0.32, width: 0.18, deep: 0.004, rib: false, seed: 3 } ) ); part( kit, 'nose', () => kit.stump( 'nose', () => rip( kit, front, Z, { long: 0.2, width: 0.18, seed: 4, edge: false } ) ) );
	// rail of the canopy with its broken hinges; from afar the dark of the open cockpit
	kit.stump( 'canopy', () => { for ( const s of [ 3.0, 3.55 ] ) { const p = crown( s, 3, 0.01 ); kit.box( [ p[ 0 ] - 0.03, p[ 1 ] - 0.02, s - 0.06 ], [ p[ 0 ] + 0.02, p[ 1 ] + 0.07, s + 0.06 ], { mat: 'steel', bevel: 0, cell: 0, lod: 1 } ); } for ( const k of [ - 1, 1 ] ) kit.tube( [ 2.88, 3.3, 3.76 ].map( s => { const p = crown( s, k * 3, 0.006 ); return [ p[ 0 ], p[ 1 ] + 0.012, s ]; } ), 0.012, { mat: 'alu', seg: 4, lod: 1 } ); const sill = ( s, k ) => { const p = crown( s, k * 3 ); return [ p[ 0 ], p[ 1 ] - 0.1, s ]; }; kit.polys( [ { v: [ sill( 2.88, 1 ), sill( 3.78, 1 ), sill( 3.78, - 1 ), sill( 2.88, - 1 ) ] } ], { mat: 'inside', bevel: 0, cell: 0, from: 2, lod: 2 } ); } );
	kit.both( side => {

		const k = LR( side ), n = side > 0 ? 0 : 20, X = [ 1, 0, 0 ], IN = [ - 1, 0, 0 ], inner = ring( ( c, f ) => wing( BREAK, c, f ), FLAP ), mid = ring( ( c, f ) => wing( SPLIT, c, f ), AILERON );
		kit.stump( 'wing_' + k, () => rip( kit, inner, X, { long: 0.45, width: 0.28, stringers: 6, cables: 4, seed: 5 + n, spars: [ [ 0.12, 0.28 ], [ 0.36, 0.5 ], [ 0.6, 0.18 ], [ 0.84, 0.36 ] ] } ), 2 );
		part( kit, 'wing_' + k, () => { kit.stump( 'wing_' + k, () => rip( kit, inner, IN, { long: 0.3, width: 0.3, seed: 6 + n, spars: [ [ 0.12, 0.08 ], [ 0.6, 0.35 ], [ 0.84, 0.1 ] ], edge: false } ), 2 ); kit.stump( 'outer_' + k, () => rip( kit, mid, X, { long: 0.4, width: 0.26, stringers: 5, cables: 4, seed: 7 + n, spars: [ [ 0.15, 0.34 ], [ 0.4, 0.48 ], [ 0.62, 0.14 ], [ 0.84, 0.28 ] ] } ), 2 ); } );
		part( kit, 'outer_' + k, () => kit.stump( 'outer_' + k, () => rip( kit, mid, IN, { long: 0.26, width: 0.28, seed: 8 + n, spars: [ [ 0.15, 0.06 ], [ 0.62, 0.28 ] ], edge: false } ), 2 ) );
		// rim of the cowling and what it covered: black casing of the turbine with its flanges, pipes and the box of the gears
		const round = ( u, m = 20 ) => Array.from( { length: m }, ( _, i ) => nacelle( PATH.skin, u, i / m * TAU ) );
		kit.stump( 'cowl_' + k, () => {

			rip( kit, round( REAR ), Z, { long: 0.26, width: 0.26, deep: 0.35, rib: false, stringers: 5, cables: 4, seed: 9 + n } );
			kit.at( [ 0.89, 1.99, BACK ], () => { kit.lathe( [ [ 11.32, 0.335 ], [ 10.95, 0.345 ], [ 10.5, 0.365 ], [ 9.75, 0.375 ] ], { mat: 'dark', crease: 40, seg: 18, lod: 1, cell: 0 } ); kit.lathe( [ [ 11.32, 0.335 ], [ 9.95, 0.37 ] ], { mat: 'dark', seg: 8, from: 2, lod: 2, cell: 0 } ); for ( const [ s, a, m ] of [ [ 10.2, 0.392, 'steel' ], [ 10.52, 0.388, 'flap2' ], [ 10.96, 0.368, 'steel' ] ] ) kit.lathe( [ [ s + 0.035, a - 0.02 ], [ s + 0.03, a ], [ s, a ], [ s - 0.005, a - 0.02 ] ], { mat: m, crease: 30, seg: 18, lod: 0, cell: 0 } ); for ( const [ a, m, w ] of [ [ - 0.5, 'steel', 0.014 ], [ - 0.2, 'alu', 0.02 ], [ 0.35, 'black', 0.012 ], [ 0.8, 'steel', 0.017 ], [ 1.5, 'alu', 0.013 ] ] ) kit.tube( [ [ 10.0, 0.4 ], [ 10.4, 0.405 ], [ 10.7, 0.385 ], [ 11.1, 0.36 ] ].map( ( [ s, q ], i ) => [ Math.cos( a + i * 0.05 ) * q, - Math.sin( a + i * 0.05 ) * q, s ] ), w, { mat: m, seg: 5, lod: 0 } ); kit.box( [ 0.2, - 0.42, 10.1 ], [ 0.36, - 0.22, 10.42 ], { mat: 'alu', bevel: 0.01, cell: 0, lod: 1 } ); } );

		}, 2 );
		part( kit, 'cowl_' + k, () => kit.stump( 'cowl_' + k, () => rip( kit, round( REAR ), BACKWARDS, { long: 0.18, width: 0.3, deep: 0.3, rib: false, stringers: 0, cables: 1, seed: 10 + n, edge: false, far: 1 } ), 2 ) );
		kit.stump( 'intake_' + k, () => rip( kit, round( FRONT ), BACKWARDS, { long: 0.28, width: 0.26, deep: 0.5, stringers: 5, cables: 2, seed: 11 + n } ) );
		part( kit, 'intake_' + k, () => kit.stump( 'intake_' + k, () => rip( kit, round( FRONT ), Z, { long: 0.18, width: 0.3, deep: 0.3, rib: false, stringers: 3, cables: 1, seed: 12 + n, edge: false, far: 1 } ) ) );
		const tail = ring( ( c, f ) => foilPoint( ...STAB, STUB, c, f, LENS ), ELEVATOR, 7 ), end = { width: 0.17, stringers: 3, cables: 2 }; kit.stump( 'stab_' + k, () => rip( kit, tail, X, { ...end, long: 0.28, seed: 13 + n, spars: [ [ 0.3, 0.24 ], [ 0.7, 0.12 ] ] } ), 2 );
		part( kit, 'stab_' + k, () => kit.stump( 'stab_' + k, () => rip( kit, tail, IN, { ...end, long: 0.18, seed: 14 + n, edge: false } ), 2 ) );
		// brackets of the flaps, lugs of the pylons
		const hinges = xs => { for ( const x of xs ) { const p = wing( x, FLAP - 0.01, - 1 ); kit.box( [ x - 0.018, p[ 1 ] - 0.02, p[ 2 ] - 0.02 ], [ x + 0.018, p[ 1 ] + 0.06, p[ 2 ] + 0.12 ], { mat: 'alu', bevel: 0, cell: 0, lod: 0 } ); } }, under = ( x, a, b ) => [ x, below( x, a ), [ a, b ] ];
		part( kit, 'wing_' + k, () => { kit.stump( 'flap_in_' + k, () => hinges( [ 1.6, 2.1, 2.62 ] ) ); kit.stump( 'flap_out_' + k, () => hinges( [ 2.8, 3.3, 3.8 ] ) ); for ( const [ id, ...at ] of [ [ 'pylon_in_', 2.3, 6.9, 7.8 ], [ 'pylon_mid_', 3.1, 7.1, 8.0 ], [ 'pylon_out_', 3.9, 7.35, 8.2 ] ] ) kit.stump( id + k, () => lugs( kit, under( ...at ) ) ); } );
		part( kit, 'outer_' + k, () => { for ( const [ id, ...at ] of [ [ 'pylon_tip_', 4.7, 7.6, 8.4 ], [ 'rail_', 5.5, 7.8, 8.5 ] ] ) kit.stump( id + k, () => lugs( kit, under( ...at ) ) ); } );

	} );

}
function finStump( kit ) {

	const y = RUDDERS[ 0 ][ 0 ] - 0.01, foot = Array.from( { length: 15 }, ( _, j ) => { const w = j / 7 - 1; return onFin( y, 0.01 + ( RUDDER - 0.01 ) * w * w, w < 0 ? - 1 : 1 ); } ), end = { width: 0.34, stringers: 4, cables: 3 };
	kit.stump( 'fin', () => rip( kit, foot, [ 0, 1, 0 ], { ...end, down: [ 0.4, - 0.2, 1 ], long: 0.34, seed: 40, spars: [ [ 0.25, 0.32 ], [ 0.55, 0.14 ], [ 0.85, 0.26 ] ] } ), 2 ); part( kit, 'fin', () => kit.stump( 'fin', () => rip( kit, foot, [ 0, - 1, 0 ], { ...end, down: [ 1, 0, 0.3 ], long: 0.2, seed: 41, edge: false } ), 2 ) );

}
`;export{e as default};