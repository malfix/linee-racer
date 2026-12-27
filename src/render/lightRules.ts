/**
 * The rules behind the lights and the wet road, as plain numbers (no three.js
 * here: the shaders of src/render/nightLight.ts and the effects of
 * src/render/wetRoad.ts, carLights.ts and spray.ts follow these, and the tests
 * check them).
 *
 * Night is drawn from what lights the world: every line and the asphalt show
 * as bright as the headlights that reach them, over a faint glow of the sky.
 * Rain is drawn from what water does: the road mirrors what stands on it, the
 * wheels throw it up in a plume that grows with speed.
 */

// ---------- headlights ----------

/** tangent of the off-axis angle inside which the beam is at full strength (12°) and where it ends (29°) */
export const BEAM_TAN_IN = 0.21;
export const BEAM_TAN_OUT = 0.55;
/** distance at which the beam has lost half of its strength (m) */
export const BEAM_HALF = 50;
/** the beam fades out completely between these two distances (m): dipped beams of a racing car reach about this far */
export const BEAM_FADE = 95;
export const BEAM_END = 165;
/** light spilled all round the lamps, as far as a few metres: what shows the car's own nose and the road under it */
export const BEAM_SPILL = 0.3;
export const BEAM_SPILL_RADIUS = 6;
/** cars that can light the road at once: the player and three opponents */
export const MAX_BEAMS = 4;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Light of one car's headlights at a point: `along` metres ahead of the lamps
 * (negative = behind them), `lateral` metres off the beam's axis. 1 right in
 * front of the lamps, falling with the distance and towards the edge of the
 * cone; behind the lamps only the spill is left.
 */
export function beamLight(along: number, lateral: number): number {
  const d2 = along * along + lateral * lateral;
  const spill = BEAM_SPILL * Math.exp(-d2 / (BEAM_SPILL_RADIUS * BEAM_SPILL_RADIUS));
  if (along <= 0) return spill;
  const cone = 1 - smoothstep(BEAM_TAN_IN, BEAM_TAN_OUT, Math.abs(lateral) / Math.max(along, 0.5));
  const fall = (1 / (1 + d2 / (BEAM_HALF * BEAM_HALF))) * (1 - smoothstep(BEAM_FADE, BEAM_END, Math.sqrt(d2)));
  return cone * fall + spill;
}

/** the faint light of the night sky on everything: the shape of the land shows, nothing more */
export const NIGHT_AMBIENT = 0.085;
/**
 * What the lamps add to dry asphalt at the most, however many are on it (linear): a dark
 * grey, under what the glow picks up, so the white lines stay the brightest
 * thing on the road.
 */
export const ASPHALT_ALBEDO = 0.1;
/**
 * A wet road is a mirror: the light of your own lamps goes on ahead instead
 * of coming back, so the pool they draw on it is much fainter than in the dry.
 */
export const WET_ASPHALT_ALBEDO = 0.04;
/**
 * Brightness of the asphalt under `light` (the beams and floodlights on it):
 * it grows with the light and levels off, as an exposure does: four cars'
 * beams on the same patch make a brighter pool than one, not a white road.
 */
export function roadGlow(light: number, albedo = ASPHALT_ALBEDO): number {
  return albedo * (1 - Math.exp(-Math.max(0, light)));
}

/** road paint (edges, centre line, kerbs) answers the headlights more than bare things, and never goes quite dark */
export const PAINT_GAIN = 1.7;
export const PAINT_FLOOR = 0.13;
/** how much brighter than paint a reflective sign (brake boards, chevrons) answers the headlights */
export const SIGN_GAIN = 3;

/**
 * Brightness (0..1 and a little over) of a line under `light` (the sum of the
 * beams reaching it): never under `floor` (a car stays readable in the dark),
 * `gain` for reflective signs.
 */
export function litLevel(light: number, ambient: number, floor = 0, gain = 1): number {
  return Math.max(floor, Math.min(1.15, ambient + light * gain));
}

// ---------- floodlights ----------

/** light under a floodlight pole (as a share of daylight on a line), and how far from its foot it reaches (m) */
export const FLOOD_LEVEL = 0.62;
export const FLOOD_REACH = 75;
/** distance from the pole at which its light has halved (m) */
const FLOOD_HALF = 34;

/** light of one floodlight pole `r` metres from the point it is aimed at: 1 under it, 0 from FLOOD_REACH on */
export function floodLight(r: number): number {
  if (r >= FLOOD_REACH) return 0;
  return (1 - smoothstep(FLOOD_REACH * 0.55, FLOOD_REACH, r)) / (1 + (r * r) / (FLOOD_HALF * FLOOD_HALF));
}

export interface FloodMap {
  /** light at each cell, 0..255 (255 = right under the poles), row by row along z */
  data: Uint8Array;
  size: number;
  /** the square of ground the map covers: its corner and its side (m) */
  minX: number;
  minZ: number;
  span: number;
}

/**
 * The ground lit by a circuit's floodlights, as a square map: `poles` = x, z
 * of where each one is aimed. Where the poles stand in a row (one every 55 m)
 * their pools run together into a lit road; where a stretch has none, it is
 * dark and the headlights are all there is. The map's border is always dark.
 */
export function floodMap(poles: ArrayLike<number>, size = 256): FloodMap {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let k = 0; k + 1 < poles.length; k += 2) {
    minX = Math.min(minX, poles[k]); maxX = Math.max(maxX, poles[k]);
    minZ = Math.min(minZ, poles[k + 1]); maxZ = Math.max(maxZ, poles[k + 1]);
  }
  if (!(minX <= maxX)) return { data: new Uint8Array(1), size: 1, minX: 0, minZ: 0, span: 1 };
  const span = Math.max(maxX - minX, maxZ - minZ) + 2 * (FLOOD_REACH + 20);
  const x0 = (minX + maxX) / 2 - span / 2, z0 = (minZ + maxZ) / 2 - span / 2;
  const cell = span / size;
  const sum = new Float32Array(size * size);
  const reach = Math.ceil(FLOOD_REACH / cell);
  for (let k = 0; k + 1 < poles.length; k += 2) {
    const ci = Math.floor((poles[k] - x0) / cell), cj = Math.floor((poles[k + 1] - z0) / cell);
    for (let j = Math.max(0, cj - reach); j <= Math.min(size - 1, cj + reach); j++) {
      for (let i = Math.max(0, ci - reach); i <= Math.min(size - 1, ci + reach); i++) {
        const l = floodLight(Math.hypot(x0 + (i + 0.5) * cell - poles[k], z0 + (j + 0.5) * cell - poles[k + 1]));
        // two pools that overlap are brighter than one, but not twice as bright to the eye
        if (l > 0) sum[j * size + i] = 1 - (1 - sum[j * size + i]) * (1 - l);
      }
    }
  }
  const data = new Uint8Array(size * size);
  for (let k = 0; k < sum.length; k++) data[k] = Math.round(Math.min(1, sum[k]) * 255);
  return { data, size, minX: x0, minZ: z0, span };
}

// ---------- brake lights ----------

/** pedal travel that switches the brake lights on, and the lower one that lets them go off */
export const BRAKE_ON = 0.06;
export const BRAKE_OFF = 0.02;
/** the lamps stay on this long after the pedal is released (s): a pedal pumped by ABS or by the AI does not flicker */
export const BRAKE_HOLD = 0.12;

/**
 * State of a car's brake lights, one frame on: the value is the time (s) the
 * lamps still stay lit, 0 = off. Lit from BRAKE_ON of pedal, kept while the
 * pedal is above BRAKE_OFF, and for BRAKE_HOLD after it is released.
 */
export function brakeLamp(held: number, pedal: number, dt: number): number {
  if (pedal >= BRAKE_ON || (held > 0 && pedal > BRAKE_OFF)) return BRAKE_HOLD;
  return Math.max(0, held - dt);
}

/**
 * The pedal that works the brake lights: with the automatic gearbox in
 * reverse the pedals swap (src/physics/car.ts), so there the throttle brakes.
 */
export function brakePedal(input: { throttle: number; brake: number; handbrake?: number }, gear: number, manual: boolean): number {
  return gear < 0 && !manual ? input.throttle : input.brake;
}

/**
 * Without a pedal to read (a recording that only has speeds): the lamps are
 * on when the car slows down harder than lifting off alone would (m/s²).
 */
export const BRAKE_DECEL = 3.5;
export function brakingByDecel(speedBefore: number, speedNow: number, dt: number): boolean {
  return dt > 0 && (speedBefore - speedNow) / dt > BRAKE_DECEL;
}

/** what a recorded frame keeps of the lamps: bit 0 the player's brake lights, bit 1 reverse, bit 2 + k opponent k's brake lights */
export function packLamps(playerBrake: boolean, reverse: boolean, rivalsBrake: readonly boolean[]): number {
  let bits = (playerBrake ? 1 : 0) | (reverse ? 2 : 0);
  for (let k = 0; k < rivalsBrake.length && k < 24; k++) if (rivalsBrake[k]) bits |= 4 << k;
  return bits;
}
export const lampsPlayerBrake = (bits: number): boolean => (bits & 1) !== 0;
export const lampsReverse = (bits: number): boolean => (bits & 2) !== 0;
export const lampsRivalBrake = (bits: number, k: number): boolean => (bits & (4 << k)) !== 0;

// ---------- spray ----------

/** under this speed the tyres lift no spray (m/s), and at this one the plume is at its fullest */
export const SPRAY_FROM = 8;
export const SPRAY_FULL = 62;

/**
 * How much water a car throws up, 0..1: nothing on a dry road or at walking
 * pace, then growing a little faster than the speed (the water a tyre
 * displaces grows with speed, and so does the air that tears it into mist).
 */
export function sprayAmount(speed: number, wet: boolean): number {
  if (!wet) return 0;
  const t = Math.max(0, Math.min(1, (Math.abs(speed) - SPRAY_FROM) / (SPRAY_FULL - SPRAY_FROM)));
  return Math.pow(t, 1.3) * 0.85 + t * 0.15;
}

/** the plume trails this far behind a car at full spray (m) */
export const SPRAY_LENGTH = 45;
/** the most the spray of the cars ahead hides: the road must still read through it */
export const SPRAY_VEIL_MAX = 0.42;

/**
 * How much the spray of a car hides the view of whoever follows it, 0..SPRAY_VEIL_MAX:
 * `behind` metres behind its tail (along its heading), `lateral` metres off its
 * line, `amount` its sprayAmount. Densest right behind, thinning with the
 * distance and to the sides (the plume widens as it trails).
 */
export function sprayVeil(behind: number, lateral: number, amount: number): number {
  if (amount <= 0 || behind <= 0) return 0;
  const length = SPRAY_LENGTH * (0.35 + 0.65 * amount);
  if (behind >= length) return 0;
  const width = 1.6 + 0.09 * behind;
  const side = Math.exp(-(lateral * lateral) / (width * width));
  // thin right at the tail (the plume has not risen yet), full a car length behind
  const rise = Math.min(1, behind / 4);
  const fade = 1 - behind / length;
  return SPRAY_VEIL_MAX * amount * side * rise * fade;
}

// ---------- wet road ----------

/**
 * Share of the sky a wet road mirrors towards the eye (Schlick's approximation
 * for water, n = 1.33): next to nothing looking down at it, nearly all of it
 * at a grazing angle, far ahead. `cos` = cosine between the view and the
 * vertical.
 */
export function wetMirror(cos: number): number {
  const c = Math.max(0, Math.min(1, cos));
  return 0.02 + 0.98 * Math.pow(1 - c, 5);
}
