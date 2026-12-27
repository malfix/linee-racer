import * as THREE from 'three';
import type { Track } from '../track/track';
import { brakeBoards } from '../track/corners';
import { roadGap } from '../track/trackside';
import { FILL, segments } from './vector';
import { SIGN_GAIN } from './lightRules';

/** the strokes of a board: reflective, they answer the headlights from further away than paint (src/render/nightLight.ts) */
const SIGN_LINE = new THREE.LineBasicMaterial({ color: 0xffffff });
SIGN_LINE.userData.light = { gain: SIGN_GAIN };

/**
 * Seven-segment strokes, in a cell 1 wide and 2 tall (origin bottom-left):
 * a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle.
 */
export const SEG: Record<string, [number, number, number, number]> = {
  a: [0, 2, 1, 2], b: [1, 2, 1, 1], c: [1, 1, 1, 0], d: [0, 0, 1, 0],
  e: [0, 0, 0, 1], f: [0, 1, 0, 2], g: [0, 1, 1, 1],
};
export const DIGITS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
  '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
};

/** panel size and height above the road (m) */
const W = 3.6, H = 2.0, BOTTOM = 1.2;
/** digit cell (m) */
const DW = 0.7, DH = 1.3, GAP = 0.3;

/**
 * Brake boards ("200", "100") before the corners that need braking:
 * a black panel on two posts facing the oncoming cars, white border and
 * seven-segment figures, on the outside of the corner beyond the barrier
 * (street circuits) or the marker posts (open tracks).
 */
export function buildBrakeBoards(track: Track): THREE.Group {
  const g = new THREE.Group();
  const lines: number[] = [];
  const fill: number[] = [];
  const S = track.samples;

  for (const b of brakeBoards(track)) {
    const i = track.indexAtS(b.s);
    const s = S[i];
    const near = track.hasWalls ? 1 : 3;
    const lat = b.side * (track.halfWidth(i) + near + W / 2);
    const cx = s.x + s.nx * lat, cz = s.z + s.nz * lat;
    // no board where it would stand on another stretch of the lap, or on its verge
    if ([-1, 0, 1].some((u) => roadGap(track, cx + (s.nx * u * W) / 2, cz + (s.nz * u * W) / 2) < near - 0.1)) continue;
    // the driver looks along +t: their right is −n
    const rx = -s.nx, rz = -s.nz;
    const fx = -s.tx * 0.04, fz = -s.tz * 0.04; // a hair towards the viewer, for the strokes
    const P = (u: number, v: number, front = 0): number[] =>
      [cx + rx * u + fx * front, s.y + v, cz + rz * u + fz * front];

    // panel fill (hides what is behind it)
    const p00 = P(-W / 2, BOTTOM), p10 = P(W / 2, BOTTOM), p11 = P(W / 2, BOTTOM + H), p01 = P(-W / 2, BOTTOM + H);
    fill.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);

    // border, inner frame and posts
    const rect = (u0: number, v0: number, u1: number, v1: number) => {
      const c = [P(u0, v0, 1), P(u1, v0, 1), P(u1, v1, 1), P(u0, v1, 1)];
      for (let k = 0; k < 4; k++) lines.push(...c[k], ...c[(k + 1) % 4]);
    };
    rect(-W / 2, BOTTOM, W / 2, BOTTOM + H);
    rect(-W / 2 + 0.14, BOTTOM + 0.14, W / 2 - 0.14, BOTTOM + H - 0.14);
    for (const u of [-W / 2 + 0.5, W / 2 - 0.5]) lines.push(...P(u, 0), ...P(u, BOTTOM));

    // figures, centred
    const text = String(b.distance);
    const tw = text.length * DW + (text.length - 1) * GAP;
    const v0 = BOTTOM + (H - DH) / 2;
    [...text].forEach((ch, k) => {
      // a lone vertical stroke reads better in the middle of its cell
      const u0 = -tw / 2 + k * (DW + GAP) - (ch === '1' ? DW / 2 : 0);
      for (const seg of DIGITS[ch] ?? '') {
        const [x0, y0, x1, y1] = SEG[seg];
        lines.push(...P(u0 + x0 * DW, v0 + (y0 * DH) / 2, 1), ...P(u0 + x1 * DW, v0 + (y1 * DH) / 2, 1));
      }
    });
  }

  if (fill.length) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
    g.add(new THREE.Mesh(geom, FILL));
    const strokes = segments(lines);
    strokes.material = SIGN_LINE;
    g.add(strokes);
  }
  return g;
}
