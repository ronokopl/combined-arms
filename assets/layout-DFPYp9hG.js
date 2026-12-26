var e=`/** Sizes shared by the view, the shader and the per-vehicle state: vec4 rows per vehicle in the \`slots\` buffer, marks of hits kept per vehicle ( the simulation keeps 48 ). */
export const SLOT = 8, HOLES = 48;
/** Words of the mask buffer per vehicle: eight for the parts that can be hidden, one for the pieces that are gone, a bit each. */
export const WORDS = 9;
/** Vehicles that can be drawn at once. */
export const SLOTS = 96;
/** vec4 rows per rotor disc and per ground shade, see Body.writeFans() and Body.writeShades(). */
export const FAN = 5, SHADE = 4;
/** vec4 rows per burning afterburner, see Body.writeFlames(). */
export const FLAME = 2;
`;export{e as default};