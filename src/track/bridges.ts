import type { Track, TrackCrossing } from './track';

/**
 * Bridges: where the lap passes over itself, the upper road is a deck over
 * the cutting of the lower one. This is the one description of a bridge that
 * the picture (render/bridge.ts) and the physics (Sim) both read: where the
 * deck is, where its parapets and their approach rails run, where the piers
 * stand. Derived from the track alone, for any track that crosses itself.
 */

type HeightAt = (x: number, z: number) => number;

/** thickness of the deck under the asphalt (m) */
export const DECK_DEPTH = 0.9;
/** height of the parapets above the asphalt (m) */
export const PARAPET = 1.0;
/** the deck starts where the ground is this far under the road (m) */
const MIN_GAP = 1.0;
/** the deck goes on this many samples into the bank at each end, so its sides meet the ground */
export const INTO_BANK = 2;
/** the parapets go on as rails along the road for this many samples (2 m each) past each end of the deck */
export const APPROACH = 12;
/** a pier every this many samples (2 m each) */
const PIER_EVERY = 6;
/** side of a pier's square column (m) */
export const PIER_SIDE = 1.1;
/** no pier closer than this to the paved edge of the road below (m) */
const PIER_CLEAR = 3;
/** a car is this high at most (m): under a deck lower than this there is no way through */
export const CAR_HEIGHT = 1.3;
/** what a car's body meets of a pier: a round column of about the square's size (m) */
const PIER_RADIUS = 0.62;
/** the post a rail ends on (m) */
const POST_RADIUS = 0.25;

/** A stretch of the lap that is a bridge: `count` samples from `first`, over the crossing `over`. */
export interface BridgeSpan {
  first: number;
  count: number;
  over: TrackCrossing;
}

/** something round standing on the ground that a car's body cannot pass through */
export interface BridgePost {
  x: number;
  z: number;
  /** radius (m) */
  r: number;
  /** it stands between these heights (m) */
  bottom: number;
  top: number;
}

/** A bridge as the physics meets it. */
export interface Bridge {
  span: BridgeSpan;
  /** the parapets and their approach rails: `railCount` samples from `railFirst`, on both sides at pavedOffset() */
  railFirst: number;
  railCount: number;
  /**
   * Offsets along the span (samples from span.first) between which a car
   * fits under the deck; outside them the bank comes up to it.
   */
  openFirst: number;
  openLast: number;
  /** the columns of the piers, under the deck */
  piers: BridgePost[];
  /** the four posts the rails end on */
  posts: BridgePost[];
  /** a circle that holds all of the above (m) */
  cx: number;
  cz: number;
  radius: number;
}

const wrap = (k: number, n: number): number => ((k % n) + n) % n;

/** how far the ground is under the road at sample k, at its highest across the paved width (m) */
function gapUnder(track: Track, k: number, heightAt: HeightAt): number {
  const S = track.samples, n = S.length;
  const i = wrap(k, n), s = S[i], w = track.pavedOffset(i);
  let ground = -Infinity;
  for (const lat of [-w, 0, w]) ground = Math.max(ground, heightAt(s.x + s.nx * lat, s.z + s.nz * lat));
  return s.y - ground;
}

/**
 * The bridges of a track: for each place where the lap passes over itself,
 * the stretch of the upper road that has air under it (the ground there
 * belongs to the road below, see TerrainField).
 */
export function bridgeSpans(track: Track, heightAt: HeightAt = (x, z) => track.terrain.heightAt(x, z)): BridgeSpan[] {
  const n = track.samples.length;
  const inAir = (k: number): boolean => gapUnder(track, k, heightAt) > MIN_GAP;
  const out: BridgeSpan[] = [];
  for (const c of track.crossings) {
    if (!inAir(c.upper)) continue;
    const LIMIT = 100; // 200 m either side: far more than any cutting
    let a = c.upper, b = c.upper;
    while (c.upper - a < LIMIT && inAir(a - 1)) a--;
    while (b - c.upper < LIMIT && inAir(b + 1)) b++;
    a -= INTO_BANK;
    b += INTO_BANK;
    out.push({ first: wrap(a, n), count: b - a + 1, over: c });
  }
  return out;
}

/** true when sample i is on one of the spans */
export function onBridge(spans: BridgeSpan[], i: number, n: number): boolean {
  for (const sp of spans) {
    if (wrap(i - sp.first, n) < sp.count) return true;
  }
  return false;
}

/** true when sample i is beside a parapet or one of its approach rails */
export function besideRail(spans: BridgeSpan[], i: number, n: number): boolean {
  for (const sp of spans) {
    if (wrap(i - sp.first + APPROACH, n) < sp.count + 2 * APPROACH) return true;
  }
  return false;
}

/**
 * True when the road from sample i to i + 1 has air under it: on a span, clear
 * of the stretches at its ends that go into the bank. There the ground is the
 * one of the cutting below, and the road is not cut out of it (see groundCut).
 */
export function overAir(spans: BridgeSpan[], i: number, n: number): boolean {
  for (const sp of spans) {
    const k = wrap(i - sp.first, n);
    if (k >= INTO_BANK && k + 1 <= sp.count - 1 - INTO_BANK) return true;
  }
  return false;
}

/**
 * Where the piers of a span stand: the offset along the span (in samples) of
 * each pair of columns. None where a column would stand on the road below or
 * where the deck is too close to the ground to need one.
 */
export function pierOffsets(track: Track, span: BridgeSpan, heightAt: HeightAt): number[] {
  const S = track.samples, n = S.length;
  const out: number[] = [];
  const centre = wrap(span.over.upper - span.first, n);
  for (let k = centre % PIER_EVERY; k < span.count; k += PIER_EVERY) {
    const i = (span.first + k) % n, s = S[i];
    const lat = pierLateral(track, i);
    let ok = true;
    for (const side of [1, -1]) {
      const x = s.x + s.nx * lat * side, z = s.z + s.nz * lat * side;
      if (s.y - DECK_DEPTH - heightAt(x, z) < 2) ok = false;
      if (distanceToLowerRoad(track, span.over, x, z) < PIER_CLEAR + PIER_SIDE) ok = false;
    }
    if (ok) out.push(k);
  }
  return out;
}

/** how far from the centre of the deck the columns of a pier stand (m) */
export function pierLateral(track: Track, i: number): number {
  return track.pavedOffset(i) - 1.2;
}

/** distance from (x, z) to the paved band of the road under the bridge (m, 0 on it) */
function distanceToLowerRoad(track: Track, c: TrackCrossing, x: number, z: number): number {
  const S = track.samples, n = S.length;
  let best = Infinity;
  for (let k = c.lower - 60; k <= c.lower + 60; k++) {
    const i = wrap(k, n);
    const d = Math.hypot(S[i].x - x, S[i].z - z) - track.pavedOffset(i);
    if (d < best) best = d;
  }
  return Math.max(0, best);
}

/** The bridges of a track with what a car can run into: see Bridge. */
export function buildBridges(track: Track): Bridge[] {
  const S = track.samples, n = S.length;
  const heightAt: HeightAt = (x, z) => track.terrain.heightAt(x, z);
  return bridgeSpans(track, heightAt).map((span) => {
    // a car fits under the deck where the ground is a car's height below its underside
    let openFirst = span.count, openLast = -1;
    for (let k = 0; k < span.count; k++) {
      if (gapUnder(track, span.first + k, heightAt) <= DECK_DEPTH + CAR_HEIGHT) continue;
      if (openLast < 0) openFirst = k;
      openLast = k;
    }
    const piers: BridgePost[] = [];
    for (const k of pierOffsets(track, span, heightAt)) {
      const i = (span.first + k) % n, s = S[i], lat = pierLateral(track, i);
      for (const side of [1, -1]) {
        piers.push({ x: s.x + s.nx * lat * side, z: s.z + s.nz * lat * side, r: PIER_RADIUS, bottom: -Infinity, top: s.y - DECK_DEPTH });
      }
    }
    const railFirst = wrap(span.first - APPROACH, n), railCount = span.count + 2 * APPROACH;
    const posts: BridgePost[] = [];
    for (const k of [0, railCount - 1]) {
      const i = (railFirst + k) % n, s = S[i], w = track.pavedOffset(i);
      for (const side of [1, -1]) {
        posts.push({ x: s.x + s.nx * w * side, z: s.z + s.nz * w * side, r: POST_RADIUS, bottom: s.y - DECK_DEPTH - CAR_HEIGHT, top: s.y + PARAPET });
      }
    }
    const mid = S[(railFirst + (railCount >> 1)) % n];
    let radius = 0;
    for (let k = 0; k < railCount; k++) {
      const i = (railFirst + k) % n;
      radius = Math.max(radius, Math.hypot(S[i].x - mid.x, S[i].z - mid.z) + track.pavedOffset(i));
    }
    return { span, railFirst, railCount, openFirst, openLast, piers, posts, cx: mid.x, cz: mid.z, radius: radius + 1 };
  });
}
