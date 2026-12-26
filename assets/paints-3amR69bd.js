var e=`// Paints the player may choose on the loadout page. The first one of each type is the paint its model comes with ( SCHEME in plates.js and the model files ). The others are schemes that such
// vehicles have worn, colours estimated from what they look like in daylight; which unit wore what is not followed. One choice holds for all vehicles of the type, as in a unit.
// color: the paint; belly: underside of an aircraft; camo: patches over it, see surface() in kit.js.
const nato = { name: 'NATO three-colour', color: [ 72, 86, 63 ], camo: { size: 1.5, a: [ 42, 42, 39 ], shareA: 0.27, b: [ 84, 66, 55 ], shareB: 0.25, hard: 1, stretch: [ 0.5, 1, 1 ], seed: 2.3 } };
const tan = { name: 'Desert tan', color: [ 162, 145, 120 ] }, olive = { name: 'Olive green', color: [ 76, 80, 58 ] };
const bars = { name: 'Desert tan and brown', color: [ 160, 143, 116 ], camo: { size: 1.7, a: [ 112, 88, 66 ], shareA: 0.32, hard: 1, stretch: [ 0.6, 1, 1 ], seed: 4 } };
const russian = { name: 'Russian green', color: [ 72, 79, 66 ] }, two = { name: 'Green and sand', color: [ 74, 79, 60 ], camo: { size: 1.6, a: [ 134, 121, 88 ], shareA: 0.36, hard: 0.9, seed: 3 } };
const three = { name: 'Green, sand and black', color: [ 74, 82, 60 ], camo: { size: 1.7, a: [ 142, 126, 92 ], shareA: 0.3, b: [ 40, 41, 38 ], shareB: 0.18, hard: 1, seed: 6 } }, sand = { name: 'Desert sand', color: [ 156, 138, 104 ] };
const darkgrey = { name: 'Dark grey', color: [ 74, 80, 86 ], belly: [ 128, 146, 158 ] }, heliSand = { name: 'Desert', color: [ 158, 140, 108 ], belly: [ 134, 152, 160 ], camo: { size: 2.6, a: [ 118, 94, 66 ], shareA: 0.38, hard: 0.8, seed: 5 } };
const lizard = { name: 'European green', color: [ 62, 76, 54 ], belly: [ 66, 74, 60 ], camo: { size: 2.8, a: [ 44, 54, 44 ], shareA: 0.36, b: [ 74, 78, 78 ], shareB: 0.24, hard: 0.8, seed: 4 } };
const desertJet = { name: 'Desert', color: [ 172, 148, 112 ], belly: [ 150, 160, 166 ], camo: { size: 3, a: [ 122, 90, 62 ], shareA: 0.34, b: [ 96, 98, 68 ], shareB: 0.16, hard: 0.85, seed: 6 } };
/** The paint of the model; shown: its colours with their shares, for the menu alone. */
const own = ( name, ...shown ) => ( { id: 'own', name, shown } );
const NATO = [ [ [ 72, 86, 63 ], 0.48 ], [ [ 42, 42, 39 ], 0.27 ], [ [ 84, 66, 55 ], 0.25 ] ];
/** Splinter of the CV90, what one sees of SCHEME.cv90 in plates.js: black lies over the light green, 0.5 of which is left as 0.38. */
const SPLINTER = [ [ [ 58, 72, 50 ], 0.38 ], [ [ 106, 128, 78 ], 0.38 ], [ [ 38, 41, 42 ], 0.24 ] ];

export const PAINTS = {
	m1a2: [ own( 'Desert tan', [ [ 162, 145, 120 ], 1 ] ), { id: 'nato', ...nato }, { id: 'olive', ...olive }, { id: 'bars', ...bars } ],
	m2a3: [ own( 'Desert tan', [ [ 162, 145, 120 ], 1 ] ), { id: 'nato', ...nato }, { id: 'olive', ...olive }, { id: 'bars', ...bars } ],
	leo2a6: [ own( 'NATO three-colour', ...NATO ), { id: 'olive', ...olive }, { id: 'tan', ...tan }, { id: 'bars', ...bars } ],
	gepard: [ own( 'NATO three-colour', ...NATO ), { id: 'olive', ...olive }, { id: 'tan', ...tan } ],
	t90m: [ own( 'Green and pale sand', [ [ 74, 79, 60 ], 0.76 ], [ [ 112, 104, 78 ], 0.24 ] ), { id: 'green', ...russian }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	t72b3: [ own( 'Russian green', [ [ 72, 79, 66 ], 1 ] ), { id: 'two', ...two }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	cv90: [ own( 'Swedish splinter', ...SPLINTER ), { id: 'green', name: 'Dark green', color: [ 70, 78, 60 ] }, { id: 'sand', name: 'Desert sand', color: [ 158, 134, 100 ] }, { id: 'winter', name: 'Winter white and green', color: [ 196, 200, 198 ], camo: { size: 1.75, a: [ 58, 72, 50 ], shareA: 0.3, hard: 1, seed: 5 } } ],
	bmp2: [ own( 'Russian green', [ [ 74, 82, 68 ], 1 ] ), { id: 'two', ...two }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	bmp3: [ own( 'Russian green', [ [ 68, 75, 64 ], 1 ] ), { id: 'two', ...two }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	bmpt: [ own( 'Dark green', [ [ 66, 74, 55 ], 1 ] ), { id: 'two', ...two }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	tunguska: [ own( 'Russian green', [ [ 66, 81, 69 ], 1 ] ), { id: 'two', ...two }, { id: 'three', ...three }, { id: 'sand', ...sand } ],
	ah64d: [ own( 'Olive drab', [ [ 76, 75, 63 ], 1 ] ), { id: 'tan', ...tan }, { id: 'grey', name: 'Dark grey', color: [ 70, 74, 78 ] } ],
	ah6m: [ own( 'Black', [ [ 40, 41, 38 ], 1 ] ), { id: 'olive', ...olive }, { id: 'grey', name: 'Grey', color: [ 96, 101, 105 ] }, { id: 'tan', ...tan } ],
	mi28n: [ own( 'Green and sand', [ [ 78, 85, 67 ], 0.54 ], [ [ 134, 127, 97 ], 0.46 ] ), { id: 'grey', ...darkgrey }, { id: 'sand', ...heliSand } ],
	mi24v: [ own( 'Green and sand', [ [ 88, 99, 70 ], 0.55 ], [ [ 150, 138, 104 ], 0.45 ] ), { id: 'grey', ...darkgrey }, { id: 'sand', ...heliSand } ],
	ka52: [ own( 'Green and brown', [ [ 82, 93, 72 ], 0.62 ], [ [ 108, 95, 74 ], 0.38 ] ), { id: 'grey', name: 'Dark grey', color: [ 72, 77, 82 ], belly: [ 80, 86, 91 ] }, { id: 'sand', name: 'Sand and olive', color: [ 142, 130, 98 ], belly: [ 136, 160, 174 ], camo: { size: 2.6, a: [ 78, 82, 58 ], shareA: 0.4, hard: 0.85, seed: 9 } }, { id: 'black', name: 'Black', color: [ 38, 40, 42 ], belly: [ 40, 42, 44 ] } ],
	a10c: [ own( 'Two greys', [ [ 128, 132, 134 ], 0.55 ], [ [ 104, 109, 113 ], 0.45 ] ), { id: 'lizard', ...lizard }, { id: 'desert', ...desertJet } ],
	f16c: [ own( 'Grey', [ [ 122, 129, 134 ], 0.6 ], [ [ 86, 93, 100 ], 0.4 ] ), { id: 'blue', name: 'Aggressor blue', color: [ 112, 142, 164 ], belly: [ 150, 168, 178 ], camo: { size: 3, a: [ 62, 84, 112 ], shareA: 0.36, b: [ 156, 172, 180 ], shareB: 0.18, hard: 0.95, seed: 3 } }, { id: 'arctic', name: 'Aggressor arctic', color: [ 176, 182, 184 ], belly: [ 172, 178, 180 ], camo: { size: 2.8, a: [ 92, 98, 104 ], shareA: 0.3, b: [ 44, 48, 52 ], shareB: 0.16, hard: 1, seed: 7 } }, { id: 'desert', ...desertJet } ],
	f15e: [ own( 'Dark grey', [ [ 88, 93, 97 ], 1 ] ), { id: 'light', name: 'Two light greys', color: [ 132, 140, 146 ], belly: [ 140, 148, 153 ], camo: { size: 3.4, a: [ 104, 113, 121 ], shareA: 0.42, hard: 0.6, seed: 2 } }, { id: 'lizard', ...lizard }, { id: 'desert', ...desertJet } ],
	su25: [ own( 'Green and brown', [ [ 100, 110, 82 ], 0.48 ], [ [ 152, 136, 114 ], 0.32 ], [ [ 92, 74, 60 ], 0.2 ] ), { id: 'grey', ...darkgrey }, { id: 'desert', ...desertJet } ],
	su25sm3: [ own( 'Green, sand and brown', [ [ 82, 92, 74 ], 0.48 ], [ [ 128, 120, 108 ], 0.32 ], [ [ 92, 74, 60 ], 0.2 ] ), { id: 'grey', ...darkgrey }, { id: 'desert', ...desertJet } ],
	su27: [ own( 'Three blues', [ [ 122, 148, 163 ], 0.44 ], [ [ 84, 113, 138 ], 0.32 ], [ [ 158, 169, 174 ], 0.24 ] ), { id: 'grey', name: 'Dark grey', color: [ 78, 85, 92 ], belly: [ 138, 156, 168 ] }, { id: 'splinter', name: 'Blue and white', color: [ 178, 192, 200 ], belly: [ 170, 186, 196 ], camo: { size: 3, a: [ 66, 104, 142 ], shareA: 0.38, b: [ 112, 146, 172 ], shareB: 0.2, hard: 1, seed: 4 } }, { id: 'green', name: 'Green and grey', color: [ 96, 112, 92 ], belly: [ 138, 156, 168 ], camo: { size: 3.4, a: [ 70, 82, 70 ], shareA: 0.34, b: [ 128, 134, 124 ], shareB: 0.2, hard: 0.75, seed: 5 } } ],
	su34: [ own( 'Two blues', [ [ 62, 118, 142 ], 0.58 ], [ [ 122, 168, 190 ], 0.42 ] ), { id: 'dark', name: 'Dark blue-grey', color: [ 62, 74, 86 ], belly: [ 92, 152, 178 ] }, { id: 'grey', name: 'Grey and turquoise', color: [ 112, 122, 128 ], belly: [ 104, 160, 180 ], camo: { size: 4, a: [ 84, 94, 102 ], shareA: 0.4, hard: 0.6, seed: 6 } } ]
};

/** Colours of a paint with their shares, [ [ [ r, g, b ], share ] ]. */
export function coloursOf( p ) { if ( p.shown ) return p.shown; const c = p.camo, a = c?.shareA ?? 0, b = c?.b ? c.shareB ?? 0.2 : 0; return [ [ p.color, 1 - a - b ], ...( a ? [ [ c.a, a ] ] : [] ), ...( b ? [ [ c.b, b ] ] : [] ) ]; }

/** The paint chosen for a type. picks: { type: { paint: id } } like the setting 'loadout'. */
export const paintOf = ( type, picks ) => PAINTS[ type ]?.find( p => p.id === picks?.[ type ]?.paint ) ?? PAINTS[ type ]?.[ 0 ] ?? null;

/** The rows of the palette with the chosen paints. Only rows that carry paint change ( COAT in kit.js ), and of those only the colours: gloss, dirt and wear stay what they are at that place. */
export function repaint( rows, picks ) {

	return rows.map( r => {

		const p = r.coat && paintOf( r.coat[ 0 ], picks ); if ( ! p?.color ) return r; const [ , part, tone ] = r.coat, belly = part === 'belly';
		return { ...r, color: ( belly ? p.belly ?? p.color : p.color ).map( c => Math.round( c * tone ) ), camo: belly || r.camo === null ? null : p.camo ?? null };

	} );

}
`;export{e as default};