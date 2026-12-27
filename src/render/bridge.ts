import * as THREE from 'three';
import type { Track } from '../track/track';
import { APPROACH, type BridgeSpan, DECK_DEPTH, PARAPET, PIER_SIDE, pierLateral, pierOffsets } from '../track/bridges';
import { RAIL_LINES, railFaces } from './rails';
import { FILL, segments } from './vector';
import type { HeightAt } from './terrain';
import type { Conditions } from './weather';

// where a bridge is, is the track's business (the physics reads it too): this file draws it
export { type BridgeSpan, besideRail, bridgeSpans, DECK_DEPTH, onBridge, overAir, pierOffsets } from '../track/bridges';

type V3 = [number, number, number];

/** the rails of the approaches go this far into the ground: the shoulder sits a little under the asphalt (m) */
const RAIL_FOOT = 0.5;
/** the ends of the deck stop this far under the road (m) */
const END_GAP = 0.1;

/**
 * The bridges, in the line style: under the asphalt a deck with sides (its
 * underside is solid, so from the road below the sky does not show through),
 * a parapet with two rails on each side, which goes on along the road past
 * both ends of the deck, and piers down to the ground, clear of the road
 * below. Parapets, rails and piers are where the physics has them (Sim).
 */
export function buildBridges(track: Track, spans: BridgeSpan[], heightAt: HeightAt, conditions: Conditions = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bridges';
  const S = track.samples, n = S.length;
  const fill: number[] = [];
  /** the parapets' faces */
  const faces: number[] = [];
  const feet: number[] = [];
  const white: number[] = [];
  const grey: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3): void => { fill.push(...a, ...b, ...c, ...a, ...c, ...d); };

  for (const span of spans) {
    const at = (k: number, lat: number, up: number): V3 => {
      const s = S[(((span.first + k) % n) + n) % n];
      return [s.x + s.nx * lat, s.y + up, s.z + s.nz * lat];
    };
    const half = (k: number): number => track.pavedOffset((((span.first + k) % n) + n) % n);
    /** the parapet between samples k and k + 1 on one side: solid, a rail on top and one half way, a post every 4 m */
    const parapet = (k: number, side: number, foot: number): void => {
      const w0 = half(k) * side, w1 = half(k + 1) * side;
      const a2 = at(k, w0, PARAPET), b2 = at(k + 1, w1, PARAPET);
      const a0 = at(k, w0, foot), b0 = at(k + 1, w1, foot);
      feet.push(-foot / PARAPET);
      faces.push(...a0, ...b0, ...b2, ...a0, ...b2, ...a2);
      grey.push(...a2, ...b2, ...at(k, w0, PARAPET / 2), ...at(k + 1, w1, PARAPET / 2));
      if (((k % 2) + 2) % 2 === 0) grey.push(...at(k, w0, 0), ...a2);
    };
    for (let k = 0; k < span.count - 1; k++) {
      const w0 = half(k), w1 = half(k + 1);
      for (const side of [1, -1]) {
        const a0 = at(k, w0 * side, 0), b0 = at(k + 1, w1 * side, 0);
        const a1 = at(k, w0 * side, -DECK_DEPTH), b1 = at(k + 1, w1 * side, -DECK_DEPTH);
        // side of the deck, with its upper and lower edge
        quad(a1, b1, b0, a0);
        white.push(...a0, ...b0, ...a1, ...b1);
        parapet(k, side, 0);
      }
      // underside
      quad(at(k, -w0, -DECK_DEPTH), at(k + 1, -w1, -DECK_DEPTH), at(k + 1, w1, -DECK_DEPTH), at(k, w0, -DECK_DEPTH));
    }
    // both ends: the deck is closed, up to just under the asphalt (level with it, the black would show as a line across the road)
    for (const k of [0, span.count - 1]) {
      const w = half(k);
      quad(at(k, -w, -DECK_DEPTH), at(k, w, -DECK_DEPTH), at(k, w, -END_GAP), at(k, -w, -END_GAP));
    }
    // the approaches: the parapet goes on as a rail beside the road, and ends on a post
    for (const side of [1, -1]) {
      for (let k = -APPROACH; k < 0; k++) parapet(k, side, -RAIL_FOOT);
      for (let k = span.count - 1; k < span.count - 1 + APPROACH; k++) parapet(k, side, -RAIL_FOOT);
      for (const k of [-APPROACH, span.count - 1 + APPROACH]) grey.push(...at(k, half(k) * side, -RAIL_FOOT), ...at(k, half(k) * side, PARAPET));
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
    railLines.material = RAIL_LINES;
    g.add(new THREE.Mesh(geom, FILL), segments(white), railFaces(faces, conditions, feet), railLines);
  }
  return g;
}

function xz(p: V3): [number, number] {
  return [p[0], p[2]];
}
