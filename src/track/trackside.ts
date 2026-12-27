import { brakeBoards, findCorners } from './corners';
import type { Track } from './track';

/**
 * Trackside furniture, placed from the track's own data: where things stand,
 * not how they look (src/render/trackside.ts draws them). No three.js here.
 *
 *  - the start gantry with its lights, over the line
 *  - chevron boards along the outside of the corners
 *  - tyre walls at the end of the run-off of those corners (open tracks)
 *  - marshal posts at intervals
 *  - footbridges over the long straights
 *  - catch fences on top of the barriers (street circuits)
 *  - a few landmark silhouettes, of the kinds named for the track
 *
 * What has a body stops a car (src/track/solids.ts builds it from this same
 * plan), so nothing may stand where a car drives: each site is checked
 * against every part of the lap (the track often runs near itself), and left out in tunnels, at bridges and on Monza's old banking.
 */

/** generic silhouettes a track can name; none copies a real building */
export type LandmarkKind = 'tower' | 'wheel' | 'hangar' | 'hotel' | 'cranes' | 'dunes' | 'mast' | 'dome' | 'turbines';

/**
 * What stands around each circuit, by track name: the data hint that makes
 * one differ from the other. A track not listed (the editor's) gets GENERIC.
 */
const LANDMARKS: Record<string, readonly LandmarkKind[]> = {
  'Albert Park': ['hotel', 'hotel', 'dome'],
  'Shanghai': ['hangar', 'hotel', 'tower'],
  'Suzuka': ['wheel', 'mast', 'hangar'],
  'Sakhir': ['tower', 'dunes', 'dunes', 'dunes', 'dunes'],
  'Jeddah': ['cranes', 'tower', 'hotel'],
  'Miami': ['dome', 'hotel', 'mast'],
  'Montréal': ['dome', 'cranes', 'mast'],
  'Monaco': [],
  'Barcellona': ['mast', 'hangar', 'turbines'],
  'Spielberg': ['mast', 'turbines', 'hangar'],
  'Silverstone': ['hangar', 'hangar', 'tower', 'mast'],
  'Spa': ['mast', 'tower'],
  'Hungaroring': ['mast', 'tower', 'hangar'],
  'Zandvoort': ['turbines', 'dunes', 'dunes', 'dunes', 'dunes'],
  'Monza': ['tower', 'mast'],
  'Baku': ['tower', 'hotel', 'cranes'],
  'Singapore': ['wheel', 'hotel', 'hotel', 'cranes'],
  'Austin': ['tower', 'mast', 'hangar'],
  'Città del Messico': ['dome', 'hotel', 'mast'],
  'Interlagos': ['hotel', 'hotel', 'mast'],
  'Las Vegas': ['hotel', 'wheel', 'hotel', 'dome'],
  'Lusail': ['tower', 'dome', 'dunes', 'dunes', 'dunes'],
  'Yas Marina': ['hotel', 'cranes', 'dunes', 'dunes'],
};
const GENERIC: readonly LandmarkKind[] = ['tower', 'hangar', 'mast'];

/** the landmark kinds of a track (the generic set when it names none) */
export function landmarkKinds(name: string): readonly LandmarkKind[] {
  return LANDMARKS[name] ?? GENERIC;
}

/** radius of the ground a landmark covers (m) */
export const LANDMARK_RADIUS: Record<LandmarkKind, number> = {
  tower: 9, wheel: 34, hangar: 34, hotel: 32, cranes: 30, dunes: 42, mast: 20, dome: 28, turbines: 46,
};

/**
 * What of a landmark stands on the ground, in its own frame (u to its right,
 * w the way it faces, m): one description for the drawing
 * (src/render/trackside.ts) and for the cars (src/track/solids.ts).
 */
export const LANDMARK_BODY = {
  /** half side of the shaft */
  tower: 3,
  /** half length and half depth of the podium */
  hotel: [27, 11],
  /** half width of an arch, half depth; one every `pitch` */
  hangar: { half: 10, depth: 13, pitch: 21 },
  dome: 22,
  /** the feet of the A-frames: ±u, ±w */
  wheel: [13, 2.5],
  /** the portals: where along u, half length, half depth */
  cranes: { at: [-19, 0, 19], half: 5, depth: 4 },
  /** the foot of a lattice mast, from its axis */
  mast: 2.6,
  /** the towers of the turbines: u, w; half width at the foot */
  turbines: { at: [[-34, -9], [0, 0], [34, 9]], half: 1.3 },
  /** each dune: centre u, w, half length, height without the part that varies */
  dunes: [[-16, -14, 30, 9], [8, 4, 34, 12], [20, 20, 22, 7]],
} as const;
/** hangars stand side by side: three, or two */
export const hangarCount = (vary: number): number => (vary > 0.5 ? 3 : 2);

/** a dune across its length, `t` from 0 to 1: how high it is there (share of its height), and its crest and its two feet (w, m) */
export function duneSection(t: number): { bell: number; crest: number; front: number; back: number } {
  const arch = Math.sin(t * Math.PI), bell = Math.max(0, arch) ** 1.5, bend = arch * 6; // the crest is a crescent
  return { bell, crest: bend, front: bend + 4 + bell * 6, back: bend - 6 - bell * 16 };
}

/** a place beside the road: `lat` m from the centreline of sample `i`, on `side` (+1 left, −1 right) */
export interface Site {
  i: number;
  side: number;
  lat: number;
}

/** a run of consecutive samples (every `step`-th) along one side */
export interface Run {
  side: number;
  from: number;
  count: number;
  /** samples between two points of the run */
  step: number;
}

export interface Landmark {
  kind: LandmarkKind;
  x: number;
  z: number;
  /** height of the road it stands beside (m): where it stands when the ground is not known */
  y: number;
  /** direction it faces, towards the road (rad, as Math.atan2(x, z)) */
  yaw: number;
  /** 0..1, for the small differences between two of a kind */
  vary: number;
}

/** the start gantry over sample 0; lateral places from the centreline, + to the left (m) */
export interface Gantry {
  /** its legs: one on each side, or one alone that holds the beam from its side */
  legs: number[];
  /** the ends of the beam: over a leg, or in the air just past the edge of the road */
  from: number;
  to: number;
}

export interface TracksidePlan {
  /** null where there is no place for a leg on either side */
  gantry: Gantry | null;
  /** footbridges over the long straights (legs at ±lat) */
  spans: { i: number; lat: number }[];
  chevrons: Site[];
  /** tyre walls: runs of samples on the outside of a corner, `TYRE_LAT` beyond the road edge */
  tyres: Run[];
  marshals: Site[];
  /** catch fences: runs of samples along the barrier, `FENCE_LAT` behind its face */
  fences: Run[];
  landmarks: Landmark[];
}

/** open tracks: nothing closer to the white line than this (m); the marker posts stand at 5 */
export const CLEAR_OPEN = 6;
/** street circuits: everything behind the face of the barrier (0.6 m from the road edge) by at least this (m) */
export const CLEAR_WALLED = 0.12;
/** landmarks keep this far from every road (m), beyond their own radius */
export const LANDMARK_CLEAR = 45;
/** nothing within this distance of a bridge, in plan (m) */
export const BRIDGE_CLEAR = 45;

/** tyre walls: their face, beyond the road edge (m); two rows of tyres bolted together, about 0.6 m each, five tyres high */
export const TYRE_LAT = 16;
export const TYRE_DEPTH = 1.2;
export const TYRE_HEIGHT = 1.1;
/**
 * No tyre wall on ground that falls or rises across it more than this (m per
 * metre): stacks do not stand there, the bank itself is what a car meets, and
 * on grass (grip about a half) a car lying against the stacks could never
 * climb away from them.
 */
const BANK = 0.35;
/** chevron boards on open tracks: just behind the tyre wall (m beyond the road edge) */
const CHEVRON_LAT = 17.6;
/** chevron boards on street circuits: behind the barrier face (m) */
const CHEVRON_WALL_LAT = 0.35;
/** fence: behind the face of the barrier (m) */
export const FENCE_LAT = 0.25;
/** half length of a chevron board (m) */
export const CHEVRON_HALF = 1.5;
/** marshal posts on open tracks: behind the line of the tyre walls and the chevrons, not on the run-off (m beyond the road edge) */
const MARSHAL_LAT = 19.6;
/** marshal post: radius of its footprint (m) */
export const MARSHAL_RADIUS = 1.4;
/** the cabin: half its length along the road, half its depth (m) */
export const MARSHAL_HALF = [1.0, 0.9] as const;
/** the uprights of a leg of the start gantry stand this far along the road from its middle (m) */
export const GANTRY_HALF = 0.32;
/** the beam of a gantry on one leg ends this far past the edge of the road (m); a leg is not looked for further out than this from its usual place (m) */
const GANTRY_TIP = 0.5;
const GANTRY_REACH = 25;
/** a footbridge is this wide: its columns stand this far along the road from its middle (m) */
export const SPAN_HALF = 1.2;
/** leg of a gantry or footbridge: radius of its footprint (m) */
export const LEG_RADIUS = 0.45;

/** corners that get chevrons and a tyre wall: at least this angle (degrees), no wider than this radius (m) */
const CORNER_MIN_ANGLE = 45;
const CORNER_MAX_RADIUS = 130;
/** a straight this long gets a footbridge (m); twice as long, two */
const SPAN_MIN_STRAIGHT = 520;
const SPAN_MAX = 3;
/** distance between marshal posts (m), about */
const MARSHAL_EVERY = 380;
/** floodlight poles stand every 55 m (src/render/circuitScenery.ts): posts and legs keep off them */
const POLE_EVERY = 55;

const wrap = (s: number, len: number): number => ((s % len) + len) % len;

/**
 * Distance from (x, z) to the edge of the nearest road (m), whichever part of
 * the lap that is; negative on the road. Looks no further than `reach`, and
 * returns `reach` when no road is that near.
 */
export function roadGap(track: Track, x: number, z: number, reach = 40): number {
  const S = track.samples;
  let best = reach;
  track.forEachNear(x, z, reach + 12, (k) => {
    const s = S[k];
    const d = Math.hypot(s.x - x, s.z - z) - s.hw;
    if (d < best) best = d;
  });
  return best;
}

/** position of a site in plan */
export function sitePoint(track: Track, site: Site): [number, number] {
  const s = track.samples[site.i];
  return [s.x + s.nx * site.side * site.lat, s.z + s.nz * site.side * site.lat];
}

/** distance from the road edge (m) of what stands `beyond` its barrier face or, on an open track, the edge itself */
const beyondEdge = (track: Track, i: number, beyond: number): number => track.halfWidth(i) + beyond;

const plans = new WeakMap<Track, TracksidePlan>();

/** the plan of a track, worked out once: what is drawn and what a car meets are the same things */
export function tracksideOf(track: Track): TracksidePlan {
  let plan = plans.get(track);
  if (!plan) plans.set(track, (plan = tracksidePlan(track)));
  return plan;
}

export function tracksidePlan(track: Track): TracksidePlan {
  const S = track.samples;
  const n = S.length;
  const L = track.length;
  const ds = L / n;
  const walled = track.hasWalls;
  const idx = (i: number): number => ((i % n) + n) % n;
  let seed = 19;
  for (const ch of track.name) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- where nothing may stand ----
  const crossings = track.crossings;
  const banking = track.data.features?.banking ?? [];
  const barred = (x: number, z: number, r: number): boolean => {
    for (const c of crossings) if (Math.hypot(c.x - x, c.z - z) < BRIDGE_CLEAR + r) return true;
    for (const line of banking) for (const [px, pz] of line) if (Math.hypot(px - x, pz - z) < 25 + r) return true;
    return false;
  };
  /** a disc of radius r at `site` is clear of every road by `clear` m (from the road edge), and of tunnels and bridges */
  const free = (site: Site, r: number, clear: number): boolean => {
    if (track.inTunnel(S[site.i].s)) return false;
    const [x, z] = sitePoint(track, site);
    if (barred(x, z, r)) return false;
    return roadGap(track, x, z) - r >= clear;
  };
  /** the margin a prop keeps from the road edge here */
  const clear = walled ? 0.6 + CLEAR_WALLED : CLEAR_OPEN;
  /** s of the brake boards and, when there are any, of the floodlight poles: kept off */
  const boards = brakeBoards(track).map((b) => b.s);
  const offBoards = (s: number, by: number): boolean => boards.every((b) => Math.min(wrap(s - b, L), wrap(b - s, L)) > by);
  const offPoles = (s: number): number => {
    const m = s % POLE_EVERY;
    return m < 9 || m > POLE_EVERY - 9 ? s + 18 : s;
  };

  // ---- start gantry: a leg on each side; where another stretch runs there, the other leg alone; else the first room further out ----
  const legLat = walled ? track.wallOffset(0) + 0.3 + LEG_RADIUS : beyondEdge(track, 0, CLEAR_OPEN + LEG_RADIUS + 0.2);
  const room = (lat: number): boolean => [-GANTRY_HALF, GANTRY_HALF].every((u) => {
    const [x, z] = sitePoint(track, { i: 0, side: 1, lat });
    return roadGap(track, x + S[0].tx * u, z + S[0].tz * u) - LEG_RADIUS >= clear;
  });
  let legs = [-legLat, legLat].filter(room);
  for (let lat = legLat + 1; !legs.length && lat < legLat + GANTRY_REACH; lat++) legs = [-lat, lat].filter(room).slice(0, 1);
  const tip = S[0].hw + GANTRY_TIP;
  const gantry = legs.length ? { legs, from: Math.min(-tip, ...legs), to: Math.max(tip, ...legs) } : null;

  // ---- corners: chevron boards, tyre walls ----
  /** the ground is fit for a tyre wall at sample i: not the side of a bank (see BANK) */
  const level = (i: number, side: number): boolean => {
    const at = (off: number): number => track.terrain.heightAt(...sitePoint(track, { i, side, lat: beyondEdge(track, i, off) }));
    return Math.abs(at(TYRE_LAT + 3) - at(TYRE_LAT - 2)) < BANK * 5;
  };
  /** the tyre wall from sample i to sample j is clear of every road all along, on both faces */
  const tyrePieceFree = (i: number, j: number, side: number): boolean => [TYRE_LAT, TYRE_LAT + TYRE_DEPTH].every((off) => {
    const [ax, az] = sitePoint(track, { i, side, lat: beyondEdge(track, i, off) });
    const [bx, bz] = sitePoint(track, { i: j, side, lat: beyondEdge(track, j, off) });
    const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let m = 0; m <= parts; m++) if (roadGap(track, ax + ((bx - ax) * m) / parts, az + ((bz - az) * m) / parts) < CLEAR_OPEN) return false;
    return true;
  });
  const corners = findCorners(track);
  const chevrons: Site[] = [];
  const tyres: Run[] = [];
  for (const c of corners) {
    if (c.angle < CORNER_MIN_ANGLE || c.minRadius > CORNER_MAX_RADIUS) continue;
    const arc = wrap(c.endS - c.startS, L);
    const side = -c.dir;
    // boards: from just after the turn-in to past the apex, where the eye goes
    const from = c.startS + arc * 0.12, to = c.startS + arc * 0.72;
    const count = Math.max(2, Math.min(6, Math.round((to - from) / 9) + 1));
    for (let k = 0; k < count; k++) {
      const i = track.indexAtS(wrap(from + ((to - from) * k) / (count - 1), L));
      const site: Site = { i, side, lat: walled ? track.wallOffset(i) + CHEVRON_WALL_LAT : beyondEdge(track, i, CHEVRON_LAT) };
      // both ends of the board, not only its middle
      const ends = [-CHEVRON_HALF, CHEVRON_HALF].every((u) => {
        const [x, z] = sitePoint(track, site);
        return roadGap(track, x + S[i].tx * u, z + S[i].tz * u) - 0.1 >= clear;
      });
      if (ends && free(site, 0.1, clear)) chevrons.push(site);
    }
    if (walled) continue;
    // tyre wall: from a little before the turn-in round to the exit, broken where it would come near a road
    const i0 = track.indexAtS(wrap(c.startS - 12, L));
    const steps = Math.min(48, Math.floor((arc * 0.85 + 12) / (2 * ds)));
    let run: Run | null = null;
    for (let k = 0; k <= steps; k++) {
      const i = idx(i0 + 2 * k);
      const ok = free({ i, side, lat: beyondEdge(track, i, TYRE_LAT) }, 0.7, CLEAR_OPEN + 2) && level(i, side);
      // the piece from the point before to this one: round a tight bend it is long, and a road can pass between its ends
      const joined = ok && run && tyrePieceFree(idx(i - 2), i, side);
      if (run && ok && !joined) {
        if (run.count >= 4) tyres.push(run);
        run = null;
      }
      if (ok) {
        if (run) run.count++;
        else run = { side, from: i, count: 1, step: 2 };
      } else if (run) {
        if (run.count >= 4) tyres.push(run);
        run = null;
      }
    }
    if (run && run.count >= 4) tyres.push(run);
  }

  // ---- footbridges over the long straights ----
  const real = corners.filter((c) => c.angle >= 30);
  const straights: { s: number; len: number }[] = [];
  real.forEach((c, k) => {
    const prev = real[(k - 1 + real.length) % real.length];
    const len = prev === c ? L : wrap(c.startS - prev.endS, L);
    if (len < SPAN_MIN_STRAIGHT) return;
    const at = len >= 2 * SPAN_MIN_STRAIGHT ? [1 / 3, 2 / 3] : [0.5];
    for (const f of at) straights.push({ s: wrap(prev.endS + len * f, L), len });
  });
  const spans: { i: number; lat: number }[] = [];
  for (const st of straights.sort((a, b) => b.len - a.len)) {
    if (spans.length >= SPAN_MAX) break;
    // a few tries along the straight: a kink of a few degrees is not a place for a bridge
    for (const off of [0, 40, -40, 80, -80]) {
      const s = wrap(offPoles(st.s + off), L);
      // not on the start line's own stretch: the gantry, the pits and the stands are there
      if (Math.min(s, L - s) < 360 || !offBoards(s, 30)) continue;
      const i = track.indexAtS(s);
      let bend = 0;
      for (let k = -8; k <= 8; k++) bend = Math.max(bend, Math.abs(S[idx(i + k)].k));
      if (bend > 1 / 300) continue;
      const lat = walled ? track.wallOffset(i) + 0.3 + LEG_RADIUS : beyondEdge(track, i, CLEAR_OPEN + LEG_RADIUS + 0.6);
      if (![1, -1].every((side) => free({ i, side, lat }, LEG_RADIUS, clear))) continue;
      // each column too, not only the middle between them
      if (![1, -1].every((side) => [-SPAN_HALF, SPAN_HALF].every((u) => {
        const [x, z] = sitePoint(track, { i, side, lat });
        return roadGap(track, x + S[i].tx * u, z + S[i].tz * u) - LEG_RADIUS >= clear - 0.1;
      }))) continue;
      spans.push({ i, lat });
      break;
    }
  }

  // ---- marshal posts ----
  const marshals: Site[] = [];
  const posts = Math.max(2, Math.round(L / MARSHAL_EVERY));
  for (let k = 0; k < posts; k++) {
    const first = k % 2 ? 1 : -1;
    // a few tries along the road, on either side
    search: for (const off of [0, 24, -24, 48]) {
      const s = wrap(offPoles(((k + 0.5) * L) / posts + off), L);
      // not along the pits and the main grandstand (the 350 m before the line), nor in front of a brake board
      if (s < 60 || s > L - 350 || !offBoards(s, 14)) continue;
      const i = track.indexAtS(s);
      for (const side of [first, -first]) {
        const site: Site = { i, side, lat: walled ? track.wallOffset(i) + 0.3 + MARSHAL_RADIUS : beyondEdge(track, i, MARSHAL_LAT) };
        if (!free(site, MARSHAL_RADIUS, clear)) continue;
        marshals.push(site);
        break search;
      }
    }
  }

  // ---- catch fences: on the barriers of a street circuit ----
  const fences: Run[] = [];
  if (walled) {
    for (const side of [1, -1]) {
      const ok = new Uint8Array(n);
      for (let i = 0; i < n; i += 2) ok[i] = free({ i, side, lat: track.wallOffset(i) + FENCE_LAT }, 0, 0.6 + CLEAR_WALLED) ? 1 : 0;
      // runs of good samples, started after a gap so that none wraps unnoticed
      let start = 0;
      while (start < n && ok[start]) start += 2;
      if (start >= n) { fences.push({ side, from: 0, count: Math.floor(n / 2) + 1, step: 2 }); continue; }
      let run: Run | null = null;
      for (let m = 0; m < n; m += 2) {
        const i = idx(start + m);
        if (ok[i]) {
          if (run) run.count++;
          else run = { side, from: i, count: 1, step: 2 };
        } else if (run) {
          if (run.count >= 4) fences.push(run);
          run = null;
        }
      }
      if (run && run.count >= 4) fences.push(run);
    }
  }

  // ---- landmarks: far enough to be clear of every road, near enough to be seen from it ----
  const landmarks: Landmark[] = [];
  const kinds = landmarkKinds(track.name);
  kinds.forEach((kind, m) => {
    const r = LANDMARK_RADIUS[kind];
    const base = ((m + 0.2 + rnd() * 0.6) * L) / kinds.length;
    const first = rnd() < 0.5 ? 1 : -1;
    for (let attempt = 0; attempt < 14; attempt++) {
      const i = track.indexAtS(wrap(base + attempt * 70, L));
      const smp = S[i];
      for (const side of [first, -first]) {
        for (const d of [r + 70, r + 110, r + 160, r + 230]) {
          const x = smp.x + smp.nx * side * d, z = smp.z + smp.nz * side * d;
          if (barred(x, z, r)) continue;
          if (roadGap(track, x, z, r + LANDMARK_CLEAR + 1) - r < LANDMARK_CLEAR) continue;
          if (landmarks.some((o) => Math.hypot(o.x - x, o.z - z) < r + LANDMARK_RADIUS[o.kind] + 25)) continue;
          // it faces the cars coming towards it, half turned to the road
          const fx = -smp.nx * side - smp.tx * 0.6, fz = -smp.nz * side - smp.tz * 0.6;
          landmarks.push({ kind, x, z, y: smp.y, yaw: Math.atan2(fx, fz), vary: rnd() });
          return;
        }
      }
    }
  });

  return { gantry, spans, chevrons, tyres, marshals, fences, landmarks };
}

/** a disc of ground a prop stands on */
export interface Footprint {
  what: string;
  x: number;
  z: number;
  r: number;
}

/** every piece of ground the plan's props stand on (the gantry and the footbridges: their legs) */
export function footprints(track: Track, plan: TracksidePlan): Footprint[] {
  const S = track.samples;
  const n = S.length;
  const out: Footprint[] = [];
  const add = (what: string, site: Site, r: number, along = 0): void => {
    const [x, z] = sitePoint(track, site);
    out.push({ what, x: x + S[site.i].tx * along, z: z + S[site.i].tz * along, r });
  };
  for (const lat of plan.gantry?.legs ?? []) add('gantry', { i: 0, side: 1, lat }, LEG_RADIUS);
  for (const sp of plan.spans) for (const side of [1, -1]) for (const u of [-SPAN_HALF, SPAN_HALF]) add('span', { i: sp.i, side, lat: sp.lat }, 0.2, u);
  for (const c of plan.chevrons) for (const u of [-CHEVRON_HALF, 0, CHEVRON_HALF]) add('chevron', c, 0.1, u);
  for (const m of plan.marshals) add('marshal', m, MARSHAL_RADIUS);
  for (const run of plan.tyres) {
    for (let k = 0; k < run.count; k++) {
      const i = (run.from + k * run.step) % n;
      // (as wide as the 4 m from one point to the next)
      add('tyres', { i, side: run.side, lat: track.halfWidth(i) + TYRE_LAT + TYRE_DEPTH / 2 }, 2.1);
    }
  }
  for (const run of plan.fences) {
    for (let k = 0; k < run.count; k++) {
      const i = (run.from + k * run.step) % n;
      add('fence', { i, side: run.side, lat: track.wallOffset(i) + FENCE_LAT }, 0);
    }
  }
  for (const l of plan.landmarks) out.push({ what: l.kind, x: l.x, z: l.z, r: LANDMARK_RADIUS[l.kind] });
  return out;
}
