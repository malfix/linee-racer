// What the camera from high above shows, measured on laps driven by the autopilot: how much road there is ahead at
// the braking points, how often the next corner is in the picture, how the picture turns (and whether it does so before
// the car) and climbs, how large the car is. Tune src/render/aboveCamera.ts and run it again; ABOVE_TRY compares other settings with the ones in the file;
// "north": true is the other kind of the view, north up.
// Run: npm run camera:measure   (e.g. ABOVE_TRY='[{"angle":75},{"high":140,"place":0.25}]' npm run camera:measure)
import * as THREE from 'three';
import { it } from 'vitest';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { Car } from '../src/physics/car';
import { CARS } from '../src/realCars/catalogue';
import { ABOVE, AboveCamera, aboveHeight, aboveReach, room } from '../src/render/aboveCamera';
import { cornerSigns, SIGN_UPRIGHT } from '../src/render/aboveSigns';
import { Sim } from '../src/sim';
import { findCorners } from '../src/track/corners';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

const TRACK_KEYS = (process.env.ABOVE_TRACKS ?? 'monza,monaco,spa,suzuka').split(',');
const CAR_IDS = (process.env.ABOVE_CARS ?? 'fiat-500,ferrari-f40,ferrari-f2004').split(',');
const WINDOWS: [number, number][] = (process.env.ABOVE_WINDOWS ?? '1280x720').split(',').map((w) => w.split('x').map(Number) as [number, number]);
/** reaction before the brake (s): what is wanted at a braking point is the braking distance and the road of this long */
const REACTION = 1.5;
const FPS = 60;

interface Step { x: number; y: number; z: number; vx: number; vz: number; heading: number; v: number; brake: number; i: number }

/** a flying lap of the autopilot, sixty places a second */
function drive(params: (typeof CARS)[number]['params'], track: Track): Step[] {
  const car = new Car(params), sim = new Sim(car, track), ai = new Autopilot(track);
  sim.autoReverse = true;
  const i0 = track.indexAtS(track.length - 40);
  car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
  let ctl = ai.drive(car, i0, 0.016), hint = i0, last = track.length, laps = 0;
  const out: Step[] = [];
  for (let k = 0; k < 900_000 && laps < 3; k++) {
    if (k % AI_TICK_STEPS === 0) {
      const q = track.closest(car.x, car.z, hint);
      hint = q.index;
      if (last > 0.8 * track.length && q.s < 0.2 * track.length) laps++;
      last = q.s;
      ctl = ai.drive(car, hint, 0.016);
    }
    sim.step(0.001, ctl);
    if (laps === 2 && Math.floor((k * FPS) / 1000) !== Math.floor(((k - 1) * FPS) / 1000)) {
      const [vx, vz] = car.velocityWorld();
      out.push({ x: car.x, y: car.bodyY, z: car.z, vx, vz, heading: car.heading, v: car.speed, brake: ctl.brake, i: hint });
    }
  }
  return out;
}

const pick = (a: number[], p: number): number => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? NaN;
const show = (v: number, d = 0): string => v.toFixed(d).padStart(d ? 5 + d : 4);
const RAD = Math.PI / 180;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** other numbers to try, and which kind of the view with them */
type Try = Partial<typeof ABOVE> & { north?: boolean };
const apply = (t: Try): void => { for (const [k, v] of Object.entries(t)) if (k !== 'north') Object.assign(ABOVE, { [k]: v }); };

/** at the entry of each bend: how far the picture had already turned towards it (degrees) when the car had turned by 5 */
function turnedFirst(lap: Step[], picture: number[]): number[] {
  const out: number[] = [], way = lap.map((p) => p.heading);
  for (let k = 1; k < way.length; k++) way[k] = way[k - 1] + wrap(way[k] - way[k - 1]);
  const rate = (k: number): number => ((way[k + 6] - way[k - 6]) * FPS) / 12;
  let straight = 0;
  for (let k = 2 * FPS; k < way.length - 3 * FPS; k++) {
    if (Math.abs(rate(k)) < 8 * RAD) { straight++; continue; }
    const from = k;
    if (straight > 1.6 * FPS) { // (after a stretch as good as straight, on which the bend before has been left behind)
      let e = k;
      while (e < way.length - 1 && e - k < 3 * FPS && Math.abs(way[e] - way[from]) < 5 * RAD) e++;
      if (Math.abs(way[e] - way[from]) >= 5 * RAD) out.push((Math.sign(way[e] - way[from]) * (picture[e] - picture[from - FPS])) / RAD);
    }
    straight = 0;
  }
  return out;
}

function measure(track: Track, lap: Step[], [w, h]: [number, number], north = false) {
  const camera = new THREE.PerspectiveCamera(ABOVE.fov, w / h, 2, 8000), up = new AboveCamera();
  up.north = north;
  const S = track.samples, n = S.length, ds = track.length / n;
  const corners = findCorners(track).filter((c) => c.angle > 25);
  const v = new THREE.Vector3();
  const inside = (i: number): boolean => {
    const s = S[((i % n) + n) % n];
    v.set(s.x, s.y, s.z).project(camera);
    return v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1;
  };
  const signs = cornerSigns(track), signSeen: Set<number>[] = [], shot: THREE.Matrix4[] = [];
  const seen: number[] = [], turn: number[] = [], jerk: number[] = [], climb: number[] = [], off: number[] = [], slides: number[] = [], picture: number[] = [];
  let corner = 0, yaw = 0, rate = 0, high = 0, px = 0, py = 0;
  for (const [k, p] of lap.entries()) {
    up.place(camera, { ...p, reversing: false }, 1 / FPS, k === 0, h);
    camera.updateMatrixWorld();
    v.set(p.x, p.y, p.z).project(camera);
    if (k > 0) slides.push(Math.hypot((v.x - px) * w, (v.y - py) * h) / 2 * FPS);
    else picture.push(up.direction);
    px = v.x; py = v.y;
    let far = 0;
    while (far < 400 && inside(p.i + far + 1)) far++;
    seen.push(far * ds);
    signSeen.push(new Set(signs.flatMap((s, j) => { v.set(s.x, s.y, s.z).project(camera); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.97 && (north || Math.cos(up.direction - track.headingAt(s.i)) > SIGN_UPRIGHT) ? [j] : []; })));
    shot.push(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const next = corners.reduce((best, c) => { const d = (c.startS - S[p.i].s + track.length) % track.length; return d < best ? d : best; }, Infinity);
    if (inside(p.i + Math.round(next / ds))) corner++;
    if (k > 0) {
      const r = wrap(up.direction - yaw) * FPS;
      turn.push(Math.abs(r)); jerk.push(Math.abs(r - rate) * FPS); climb.push(Math.abs(up.altitude - high) * FPS);
      rate = r;
      picture.push(picture[k - 1] + wrap(up.direction - yaw));
    }
    off.push(Math.abs(wrap(up.direction - p.heading)));
    yaw = up.direction; high = up.altitude;
  }
  // the braking points: from the first touch of the brake to its release, where they take off 30 km/h or more
  const brakes: { m: number; s: number; brake: number; ok: boolean; before: number; bend: number; told: number }[] = [];
  for (let k = 1; k < lap.length; k++) {
    if (!(lap[k].brake > 0.3 && lap[k - 1].brake <= 0.3)) continue;
    let e = k;
    while (e < lap.length - 1 && lap[e].brake > 0.1) e++;
    if (lap[k].v - lap[e].v < 30 / 3.6) continue;
    const dist = (a: number, b: number): number => ((S[lap[b].i].s - S[lap[a].i].s + track.length) % track.length);
    // how long before the braking point its end came on the screen (negative: after it)
    let first = k;
    if (seen[k] >= dist(k, e)) while (first > 0 && k - first < 5 * FPS && seen[first - 1] >= dist(first - 1, e)) first--;
    else while (first < e && seen[first] < dist(first, e)) first++;
    // the bend it brakes for: where the road has turned ten degrees from here. How long before the braking point that
    // place came into the picture (negative: after it), and how long before it that, or a sign that tells of it, did
    let b = 0;
    while (b < 600 / ds && Math.abs(wrap(track.headingAt((lap[k].i + b) % n) - track.headingAt(lap[k].i))) < 10 * RAD) b++;
    const bendAt = S[(lap[k].i + b) % n];
    const since = (shown: (j: number) => boolean): number => {
      let j = k;
      if (shown(k)) while (j > 0 && k - j < 5 * FPS && shown(j - 1)) j--;
      else while (j < lap.length - 1 && !shown(j)) j++;
      return (k - j) / FPS;
    };
    const bendIn = (j: number): boolean => { v.set(bendAt.x, bendAt.y, bendAt.z).applyMatrix4(shot[j]); return Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1; };
    const bend = since(bendIn);
    const mine = signs.flatMap((s, j) => (((s.i - lap[k].i + n + n / 2) % n) - n / 2) * ds + s.distance > -20 && (((s.i - lap[k].i + n + n / 2) % n) - n / 2) * ds < b * ds ? [j] : []);
    // (once read, a sign has told what it had to: it may have gone by)
    const told = Math.max(bend, ...mine.map((m) => { for (let j = Math.max(0, k - 5 * FPS); j < lap.length && j < k + 5 * FPS; j++) if (signSeen[j].has(m)) return (k - j) / FPS; return -9; }));
    if (process.env.ABOVE_LIST && told < 0.5) console.log(`  told late: at ${show(S[lap[k].i].s)} m, ${show(lap[k].v * 3.6)} km/h, brakes ${show(dist(k, e))} m, sees ${show(seen[k])} m, the road turns after ${show(b * ds)} m; bend ${show(bend, 1)} s, told ${show(told, 1)} s`);
    brakes.push({ bend, told, m: seen[k], s: seen[k] / lap[k].v, brake: dist(k, e), ok: seen[k] >= dist(k, e) + REACTION * lap[k].v, before: (k - first) / FPS });
    k = e;
  }
  const deg = 180 / Math.PI;
  const secs = lap.map((p, k) => seen[k] / Math.max(5, p.v));
  return {
    brakes,
    text: `seen ahead ${show(pick(seen, 0.5))} m / ${show(pick(secs, 0.5), 1)} s (worst tenth ${show(pick(secs, 0.1), 1)} s)` +
      ` | ${brakes.length} braking points: ${show(pick(brakes.map((b) => b.m), 0.5))} m ${show(pick(brakes.map((b) => b.s), 0.5), 1)} s, least ${show(Math.min(...brakes.map((b) => b.s)), 1)} s, brakes for ${show(pick(brakes.map((b) => b.brake), 0.5))} m, whose end is on the screen ${show(pick(brakes.map((b) => b.before), 0.5), 1)} s before (least ${show(Math.min(...brakes.map((b) => b.before)), 1)}), with ${REACTION} s to spare ${brakes.filter((b) => b.ok).length}/${brakes.length}` +
      ` | next corner in picture ${show((100 * corner) / lap.length)}%` +
      ` | turns ${show(pick(turn, 0.99) * deg)}/s max ${show(Math.max(...turn) * deg)}, change ${show(pick(jerk, 0.99) * deg)}/s2, car askew by ${show(pick(off, 0.5) * deg)} (p95 ${show(pick(off, 0.95) * deg)}, most ${show(Math.max(...off) * deg)}) deg, when it has turned 5 deg into a bend the picture has ${show(pick(turnedFirst(lap, picture), 0.5), 1)} (p90 ${show(pick(turnedFirst(lap, picture), 0.9), 1)}); it moves over the screen ${show(pick(slides, 0.95))} px/s (p95)` +
      ` | climbs ${show(Math.max(...climb), 0)} m/s at most`,
  };
}

it.runIf(process.env.ABOVE)('measures the view from high above', () => {
  const mine = { ...ABOVE };
  const tries: Try[] = [{}, ...(process.env.ABOVE_TRY ? JSON.parse(process.env.ABOVE_TRY) as Try[] : [{ north: true }])];
  for (const t of tries) {
    Object.assign(ABOVE, mine); apply(t);
    console.log(`\n== ${JSON.stringify(t)}`);
    for (const [w, h] of WINDOWS) {
      const row = [0, 60, 100, 150, 200, 250, 330].map((kmh) => {
        const r = aboveReach(aboveHeight(kmh / 3.6, room(h, w / h)), h);
        return `${kmh}: ${show(r.ahead)} m ${kmh ? `${show(r.ahead / (kmh / 3.6), 1)} s` : ''} ${show(r.pxPerMetre, 1)} px/m, car of 4.5 m ${show(r.pxPerMetre * 4.5)} px`;
      });
      console.log(`${w}x${h}  ${row.join('\n          ')}`);
    }
  }
  const sum = new Map<string, { bend: number; told: number }[]>();
  for (const key of TRACK_KEYS) {
    const track = new Track(TRACKS.find((t) => t.key === key)!.data);
    for (const id of CAR_IDS) {
      const lap = drive(CARS.find((c) => c.id === id)!.params, track);
      for (const t of tries) {
        Object.assign(ABOVE, mine); apply(t);
        for (const win of WINDOWS) {
          const m = measure(track, lap, win, t.north), who = `${id.padEnd(14)} ${win.join('x').padEnd(9)} ${JSON.stringify(t)}`;
          sum.set(who, [...(sum.get(who) ?? []), ...m.brakes]);
          console.log(`${key.padEnd(7)} ${id.padEnd(14)} ${win.join('x').padEnd(9)} ${JSON.stringify(t).padEnd(28)} ${m.text}`);
        }
      }
    }
  }
  console.log('\n== warning at the braking points of these circuits: the bend in the picture | the bend or a sign');
  for (const [who, b] of sum) {
    const row = (get: (x: { bend: number; told: number }) => number): string => `after it ${b.filter((x) => get(x) < 0).length}, under 0.5 s ${b.filter((x) => get(x) < 0.5).length}, median ${show(pick(b.map(get), 0.5), 1)} s, least ${show(Math.min(...b.map(get)), 1)} s`;
    console.log(`${who}  of ${b.length}: ${row((x) => x.bend)} | ${row((x) => x.told)}`);
  }
  Object.assign(ABOVE, mine);
}, 900_000);
