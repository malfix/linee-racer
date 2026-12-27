/**
 * The greys of the road and of what stands along it, in one place (sRGB, as
 * seen on the screen; no three.js here). What else is solid is black.
 *
 * The order they must keep, from dark to light: a tyre mark, the wet road, the
 * dry road, the rails, the white of the lines. The asphalt stays under what
 * the glow picks up (0.1 linear, 0x59), and so do the faces of the rails
 * where the sky is black; with a daytime sky only what is nearly white glows
 * (src/race/world.ts), and they can be the light grey they are.
 */

/** the asphalt by day: dry, and wet before what it mirrors */
export const ASPHALT_DRY = 0x404040;
export const ASPHALT_WET = 0x202020;

/** the guard rails: their lines, the face of the beam under a daytime sky and under a black one, the shade under the beam */
export const RAIL_LINE = 0xd0d0d0;
export const RAIL_FACE = 0xa0a0a0;
export const RAIL_FACE_DARK_SKY = 0x525252;
export const RAIL_FOOT = 0x141414;

/** marker posts: thin, a shade under the rails */
export const POST_LINE = 0x8c8c8c;

/** a grey as linear light, 0..1 */
export function linearGrey(hex: number): number {
  const c = (hex & 255) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
