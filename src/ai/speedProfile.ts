import type { Track } from '../track/track';
import { at, driveAt, trailAt, type Envelope } from './envelope';
import type { RacingLine } from './racingLine';

const G = 9.81;

/**
 * The speed a car can hold at every sample of a path, given its envelope: no
 * faster than the bend allows, than braking for what comes next allows (going
 * backwards round the lap), than the engine and the driven tyres got it there
 * (going forwards). Braking and cornering share the tyres (friction ellipse),
 * so the car is still slowing as it turns in and already accelerating as it
 * unwinds. `share` is the fraction of the cornering and traction limit used,
 * `brakeShare` of the braking limit: 1 and 1 is the fastest lap a point mass
 * with this car's grip and power can do on that path.
 */
export function speedProfile(
  track: Track,
  line: RacingLine,
  curvature: Float32Array,
  env: Envelope,
  share: number,
  brakeShare: number,
): Float32Array {
  const S = track.samples, n = S.length;
  const v = new Float32Array(n);
  const ds = line.ds, crest = line.crest;
  /** how much of the load on the tyres (weight, downforce, suction) is left over a crest (the dips are not counted on) */
  const load = (i: number, speed: number) => (crest[i] === 0 ? 1 : Math.max(0.3, 1 + (speed * speed * crest[i]) / (G + at(env.down, speed))));
  for (let i = 0; i < n; i++) {
    const k = Math.abs(curvature[i]);
    let s = env.vMax;
    if (k > 1e-5) {
      // the grip grows with speed where there is downforce: a few rounds settle it
      s = Math.min(env.vMax, 60);
      for (let it = 0; it < 6; it++) s = Math.min(env.vMax, Math.sqrt((share * at(env.lat, s) * load(i, s)) / k));
    }
    v[i] = s;
  }
  /** share of the cornering planned with that a speed takes in the bend at a sample */
  const used = (i: number, speed: number) =>
    Math.min(1, (speed * speed * Math.abs(curvature[i])) / (share * at(env.lat, speed) * load(i, speed) || 1));
  // braking: twice round, so the end of the lap knows about its beginning
  for (let lap = 0; lap < 2; lap++) {
    for (let i = n - 1; i >= 0; i--) {
      const j = i + 1 === n ? 0 : i + 1;
      const s = v[j];
      const d = brakeShare * trailAt(env, s, used(j, s)) * load(j, s) + at(env.drag, s) + G * S[i].grade;
      const reach = Math.sqrt(Math.max(0, s * s + 2 * d * ds[i]));
      if (reach < v[i]) v[i] = reach;
    }
  }
  // accelerating
  for (let lap = 0; lap < 2; lap++) {
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const s = v[i];
      const a = Math.min(at(env.engine, s), share * driveAt(env, s, used(i, s)) * load(i, s)) - at(env.drag, s) - G * S[i].grade;
      const reach = Math.sqrt(Math.max(0, s * s + 2 * a * ds[i]));
      if (reach < v[j]) v[j] = Math.max(reach, Math.min(v[j], 3));
    }
  }
  return v;
}

/** time of a lap driven at the speeds of a profile (s) */
export function profileLap(line: RacingLine, v: Float32Array): number {
  let t = 0;
  for (let i = 0; i < v.length; i++) {
    const j = i + 1 === v.length ? 0 : i + 1;
    t += line.ds[i] / Math.max(1, (v[i] + v[j]) / 2);
  }
  return t;
}
