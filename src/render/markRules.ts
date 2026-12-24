/**
 * What a tyre leaves behind, as numbers: the rules shared by the marks on the
 * road (src/render/tyreMarks.ts), the smoke and the dust (src/render/particles.ts)
 * and their tests. Everything here is read from the physics as it is: the
 * combined slip of each wheel (1 = the peak of its grip), its load and the
 * surface under it (src/physics/car.ts, Track.terrainAt). Nothing is fed back:
 * a road with rubber on it grips as it did.
 */

/** the surface under a wheel, as the physics tells them apart */
export type Surface = 0 | 1 | 2;
export const ASPHALT: Surface = 0;
export const KERB: Surface = 1;
export const GRASS: Surface = 2;

/** a wheel whose surface grips less than this share of asphalt is on the grass (Track.terrainAt: 0.6 there, 0.9 on a kerb) */
const GRASS_MU = 0.75;

/** the surface under a wheel, from what the physics gave it: `surfMu` its grip share, `kerb` 1 on a kerb */
export function surfaceOf(surfMu: number, kerb: number): Surface {
  return kerb > 0.5 ? KERB : surfMu < GRASS_MU ? GRASS : ASPHALT;
}

/** rubber starts to stay on the road at the peak of the grip (combined slip 1) and is at its darkest at this slip */
export const MARK_SLIP_FULL = 2.4;
/** the tread must rub over the road at least this fast for the darkest mark (m/s): a wheel locked at a standstill leaves none */
const RUB_FULL = 3;
/** a mark fainter than this is not laid: the pen is up */
export const MARK_MIN = 0.05;
/** share of the rubber that stays on a wet road: the water is in the way */
const WET_MARK = 0.5;
/** the heaviest a wheel counts, in static corner weights: past this the mark is no darker */
const LOAD_MAX = 1.5;

const clamp01 = (v: number): number => (v > 0 ? (v < 1 ? v : 1) : 0);

/**
 * How fast the tread rubs over the road (m/s), from the slip the tyre model
 * works with: `kappa` the slip ratio, `alpha` the slip angle (rad), `rolling`
 * the speed of the wheel along its own plane (m/s), `lowSpeed` the floor the
 * model divides by (CarParams.lowSpeed).
 */
export function rubSpeed(kappa: number, alpha: number, rolling: number, lowSpeed: number): number {
  return Math.hypot(kappa, Math.tan(alpha)) * Math.max(Math.abs(rolling), lowSpeed);
}

/**
 * How dark a mark the tyre lays on asphalt or on a kerb, 0..1: slip past the
 * peak × load × how fast the tread rubs. `slip` is the combined slip (1 = peak
 * grip), `load` the wheel's load in static corner weights, `rub` from rubSpeed.
 * Rolling, or sliding without weight on it (a wheel in the air), leaves nothing.
 */
export function markIntensity(slip: number, load: number, rub: number, wet = false): number {
  if (!(slip > 1) || !(load > 0) || !(rub > 0)) return 0;
  const past = clamp01((slip - 1) / (MARK_SLIP_FULL - 1));
  return clamp01(past * Math.min(load, LOAD_MAX)) * clamp01(rub / RUB_FULL) * (wet ? WET_MARK : 1);
}

/** under this speed a wheel rolling over the grass leaves no rut (m/s), and at this one the rut is at its plainest */
const RUT_FROM = 2;
const RUT_FULL = 12;
/** the rut of a wheel that only rolls, and of one that slides (it tears the grass) */
const RUT_ROLLING = 0.4;

/**
 * The rut a wheel leaves in the grass, 0..1. A wheel that rolls presses a
 * faint one, and only the rear wheels are asked for it (`rear`): going
 * straight they run in the tracks of the front ones, so a car leaves two
 * ruts. A wheel that slides tears its own, whichever it is.
 */
export function rutIntensity(speed: number, slip: number, load: number, rear: boolean): number {
  if (!(load > 0)) return 0;
  const moving = clamp01((Math.abs(speed) - RUT_FROM) / (RUT_FULL - RUT_FROM));
  const torn = clamp01((slip - 1) / (MARK_SLIP_FULL - 1));
  return clamp01(moving * Math.min(1, load) * Math.max(rear ? RUT_ROLLING : 0, torn));
}

/** smoke starts at this slip: well past the peak (a tyre at its limit squeals, it does not smoke) */
const SMOKE_SLIP = 1.3;
/** the tread must rub this fast for the thickest smoke (m/s) */
const SMOKE_RUB = 6;
/** share of the smoke left on a wet road: the water cools the tread */
const WET_SMOKE = 0.25;

/** how much smoke a wheel on asphalt or on a kerb makes, 0..1: slip well past the peak × load × rubbing speed */
export function smokeAmount(slip: number, load: number, rub: number, wet = false): number {
  if (!(slip > SMOKE_SLIP) || !(load > 0)) return 0;
  return clamp01((slip - SMOKE_SLIP) * 1.5) * Math.min(1, load) * clamp01(rub / SMOKE_RUB) * (wet ? WET_SMOKE : 1);
}

/** under this speed a wheel on the grass throws nothing up (m/s), and at this one as much as it can */
const TUFT_FROM = 6;
const TUFT_FULL = 40;

/** how much grass and earth a wheel on the grass throws up, 0..1: its speed, and more when it slides */
export function tuftAmount(speed: number, slip: number, load: number): number {
  if (!(load > 0)) return 0;
  const moving = clamp01((Math.abs(speed) - TUFT_FROM) / (TUFT_FULL - TUFT_FROM));
  if (moving <= 0) return 0;
  return clamp01((0.25 + 0.75 * moving) * (0.45 + 0.55 * clamp01(slip - 1))) * Math.min(1, load);
}

/** a wheel that climbs a kerb slower than this strikes nothing off it (m/s) */
const FLICK_FROM = 12;
/** the most streaks one strike throws */
export const FLICK_MAX = 6;

/** how many streaks a wheel strikes off a kerb as it climbs onto it at `speed` (m/s): none at parking pace */
export function kerbFlick(speed: number): number {
  const v = Math.abs(speed);
  return v < FLICK_FROM ? 0 : Math.min(FLICK_MAX, 2 + Math.floor((v - FLICK_FROM) / 12));
}
