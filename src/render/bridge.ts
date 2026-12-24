import * as THREE from 'three';
import type { Track, TrackCrossing } from '../track/track';
import { FILL, segments } from './vector';
import type { HeightAt } from './terrain';

type V3 = [number, number, number];

/** thickness of the deck under the asphalt (m) */
export const DECK_DEPTH = 0.9;
/** height of the parapets above the asphalt (m) */
const PARAPET = 1.0;
/** the deck starts where the ground is this far under the road (m) */
const MIN_GAP = 1.0;
/** the deck goes on this many samples into the bank at each end, so its sides meet the ground */
const INTO_BANK = 2;
/** a pier every this many samples (2 m each) */
const PIER_EVERY = 6;
/** side of a pier's square column (m) */
const PIER_SIDE = 1.1;
/** no pier closer than this to the paved edge of the road below (m) */
const PIER_CLEAR = 3;

/** A stretch of the lap that is a bridge: `count` samples from `first`, over the crossing `over`. */
export interface BridgeSpan {
  first: number;
  count: number;
  over: TrackCrossing;
}

/**
 * The bridges of a track: for each place where the lap passes over itself,
 * the stretch of the upper road that has air under it (the ground there
 * belongs to the road below, see TerrainField).
 */
export function bridgeSpans(track: Track, heightAt: HeightAt = (x, z) => track.terrain.heightAt(x, z)): BridgeSpan[] {
  const S = track.samples, n = S.length;
  const inAir = (k: number): boolean => {
    const i = ((k % n) + n) % n, s = S[i], w = track.pavedOffset(i);
    let ground = -Infinity;
    for (const lat of [-w, 0, w]) ground = Math.max(ground, heightAt(s.x + s.nx * lat, s.z + s.nz * lat));
    return s.y - ground > MIN_GAP;
  };
  const out: BridgeSpan[] = [];
  for (const c of track.crossings) {
    if (!inAir(c.upper)) continue;
    const LIMIT = 100; // 200 m either side: far more than any cutting
    let a = c.upper, b = c.upper;
    while (c.upper - a < LIMIT && inAir(a - 1)) a--;
    while (b - c.upper < LIMIT && inAir(b + 1)) b++;
    a -= INTO_BANK;
    b += INTO_BANK;
    out.push({ first: ((a % n) + n) % n, count: b - a + 1, over: c });
  }
  return out;
}

/** true when sample i is on one of the spans */
export function onBridge(spans: BridgeSpan[], i: number, n: number): boolean {
  for (const sp of spans) {
    if ((((i - sp.first) % n) + n) % n < sp.count) return true;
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
    const k = (((i - sp.first) % n) + n) % n;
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
  const centre = (((span.over.upper - span.first) % n) + n) % n;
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
function pierLateral(track: Track, i: number): number {
  return track.pavedOffset(i) - 1.2;
}

/** distance from (x, z) to the paved band of the road under the bridge (m, 0 on it) */
function distanceToLowerRoad(track: Track, c: TrackCrossing, x: number, z: number): number {
  const S = track.samples, n = S.length;
  let best = Infinity;
  for (let k = c.lower - 60; k <= c.lower + 60; k++) {
    const i = ((k % n) + n) % n;
    const d = Math.hypot(S[i].x - x, S[i].z - z) - track.pavedOffset(i);
    if (d < best) best = d;
  }
  return Math.max(0, best);
}

/**
 * The bridges, in the line style: under the asphalt a deck with sides (its
 * underside is solid, so from the road below the sky does not show through),
 * a parapet with two rails on each side and piers down to the ground, clear
 * of the road below.
 */
export function buildBridges(track: Track, spans: BridgeSpan[], heightAt: HeightAt, rail: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bridges';
  const S = track.samples, n = S.length;
  const fill: number[] = [];
  const white: number[] = [];
  const grey: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3): void => { fill.push(...a, ...b, ...c, ...a, ...c, ...d); };

  for (const span of spans) {
    const at = (k: number, lat: number, up: number): V3 => {
      const s = S[(span.first + k) % n];
      return [s.x + s.nx * lat, s.y + up, s.z + s.nz * lat];
    };
    const half = (k: number): number => track.pavedOffset((span.first + k) % n);
    for (let k = 0; k < span.count - 1; k++) {
      const w0 = half(k), w1 = half(k + 1);
      for (const side of [1, -1]) {
        const a0 = at(k, w0 * side, 0), b0 = at(k + 1, w1 * side, 0);
        const a1 = at(k, w0 * side, -DECK_DEPTH), b1 = at(k + 1, w1 * side, -DECK_DEPTH);
        const a2 = at(k, w0 * side, PARAPET), b2 = at(k + 1, w1 * side, PARAPET);
        // side of the deck, with its upper and lower edge
        quad(a1, b1, b0, a0);
        white.push(...a0, ...b0, ...a1, ...b1);
        // parapet: solid, a rail on top and one half way, a post every 4 m
        quad(a0, b0, b2, a2);
        grey.push(...a2, ...b2, ...at(k, w0 * side, PARAPET / 2), ...at(k + 1, w1 * side, PARAPET / 2));
        if (k % 2 === 0) grey.push(...a0, ...a2);
      }
      // underside
      quad(at(k, -w0, -DECK_DEPTH), at(k + 1, -w1, -DECK_DEPTH), at(k + 1, w1, -DECK_DEPTH), at(k, w0, -DECK_DEPTH));
    }
    // both ends: the deck is closed, the parapet ends on a post
    for (const k of [0, span.count - 1]) {
      const w = half(k);
      quad(at(k, -w, -DECK_DEPTH), at(k, w, -DECK_DEPTH), at(k, w, 0), at(k, -w, 0));
      for (const side of [1, -1]) grey.push(...at(k, w * side, 0), ...at(k, w * side, PARAPET));
    }

    // piers: two square columns and the beam that joins them under the deck
    for (const k of pierOffsets(track, span, heightAt)) {
      const i = (span.first + k) % n, s = S[i];
      const lat = pierLateral(track, i), h = PIER_SIDE / 2;
      const top = s.y - DECK_DEPTH;
      const beam = top - 0.7;
      for (const side of [1, -1]) {
        const cx = s.x + s.nx * lat * side, cz = s.z + s.nz * lat * side;
        const corner = (u: number, v: number, y: number): V3 => [cx + s.tx * u * h + s.nx * v * h, y, cz + s.tz * u * h + s.nz * v * h];
        const C: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (let e = 0; e < 4; e++) {
          const [u0, v0] = C[e], [u1, v1] = C[(e + 1) % 4];
          // each corner goes down to its own ground (a little into it: the bank slopes)
          const f0 = heightAt(...xz(corner(u0, v0, 0))) - 0.5, f1 = heightAt(...xz(corner(u1, v1, 0))) - 0.5;
          quad(corner(u0, v0, f0), corner(u1, v1, f1), corner(u1, v1, top), corner(u0, v0, top));
          white.push(...corner(u0, v0, f0 + 0.5), ...corner(u0, v0, top));
        }
      }
      // the beam: a box across, between the outer faces of the two columns
      const reach = lat + h;
      const bx = (v: number, u: number, y: number): V3 => [s.x + s.nx * v + s.tx * u * h, y, s.z + s.nz * v + s.tz * u * h];
      for (const u of [-1, 1]) {
        quad(bx(-reach, u, beam), bx(reach, u, beam), bx(reach, u, top), bx(-reach, u, top));
        white.push(...bx(-reach, u, beam), ...bx(reach, u, beam));
      }
      quad(bx(-reach, -1, beam), bx(reach, -1, beam), bx(reach, 1, beam), bx(-reach, 1, beam));
    }
  }

  if (fill.length) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
    const railLines = segments(grey);
    railLines.material = rail;
    g.add(new THREE.Mesh(geom, FILL), segments(white), railLines);
  }
  return g;
}

function xz(p: V3): [number, number] {
  return [p[0], p[2]];
}
