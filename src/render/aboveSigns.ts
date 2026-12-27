import * as THREE from 'three';
import type { Track } from '../track/track';
import { findCorners } from '../track/corners';
import { DIGITS, SEG } from './brakeBoards';

/**
 * The signs of the view from high above (./aboveCamera): before a bend, how
 * far it is and which way it goes, written flat on the ground beside the road.
 * A fast road car brakes for longer than the picture reaches at any height
 * from which it can still be made out: the signs come into the picture before
 * the bend does. (The boards of the other views, seen from above, are two
 * equal strokes.) They are drawn by ./aboveView, and only in that view.
 */

/** the bends that have them turn at least this much (degrees)... */
const SIGN_ANGLE = 30;
/** ...and the signs stand so many metres before the turn-in, where the straight is that long */
export const SIGN_DISTANCES = [300, 200, 100] as const;
/** straight wanted between the bend before and a sign (m) */
const SIGN_CLEAR = 15;
/** from the paved edge, or the wall, to the sign (m) */
const SIGN_GAP = 1.5;
/** a sign is drawn from this far (m along the lap): before it can come into the picture, and never those of a stretch beside this one */
export const SIGN_AHEAD = 520;
/** ...and only while it reads upright: turned from the way the picture is by less than this (cosine; a hairpin shows the signs beyond it once the car is round) */
export const SIGN_UPRIGHT = 0.5;
/** height of the figures on the screen (px): in a window 720 px high or more, and on a phone */
const SIGN_PX = 24;
const SIGN_PX_SMALL = 17;
/** amber: neither the road, nor a car's ring, nor a kerb */
const SIGN_COLOR = 0xffb52e;
/** room a sign wants beside its road, free of any other stretch of the lap (m) */
const SIGN_ROOM = 24;

export interface CornerSign {
  /** sample of the lap it stands at */
  i: number;
  /** metres to the turn-in */
  distance: number;
  /** the way the bend goes: +1 = left, -1 = right */
  dir: number;
  /** side of the road it is on: +1 = left, -1 = right */
  side: number;
  /** its near edge, on the ground */
  x: number;
  y: number;
  z: number;
}

export function cornerSigns(track: Track): CornerSign[] {
  const S = track.samples, n = S.length, L = track.length;
  const wrap = (s: number): number => ((s % L) + L) % L;
  const bends = findCorners(track).filter((c) => c.angle >= SIGN_ANGLE);
  const out: CornerSign[] = [];
  bends.forEach((c, k) => {
    const prev = bends[(k + bends.length - 1) % bends.length];
    const straight = prev === c ? L : wrap(c.startS - prev.endS);
    for (const distance of SIGN_DISTANCES) {
      if (straight < distance + SIGN_CLEAR) continue;
      const i = track.indexAtS(wrap(c.startS - distance)), s = S[i];
      const edge = (track.hasWalls ? track.wallOffset(i) : track.pavedOffset(i)) + SIGN_GAP;
      // on the outside of the bend, as the boards are; on the other side where another stretch of the lap is in the way
      const free = (side: number): boolean => {
        const x = s.x + s.nx * side * (edge + SIGN_ROOM / 2), z = s.z + s.nz * side * (edge + SIGN_ROOM / 2);
        return S.every((q, j) => {
          const d = Math.abs(j - i);
          return Math.min(d, n - d) * (L / n) < 60 || Math.hypot(q.x - x, q.z - z) > SIGN_ROOM / 2 + track.pavedOffset(j);
        });
      };
      const side = free(-c.dir) || !free(c.dir) ? -c.dir : c.dir;
      out.push({ i, distance, dir: c.dir, side, x: s.x + s.nx * side * edge, y: s.y, z: s.z + s.nz * side * edge });
    }
  });
  return out;
}

export interface CornerSigns {
  group: THREE.Group;
  /** `tx`, `tz`: the way of the road there */
  all: { sign: CornerSign; tx: number; tz: number; board: THREE.Object3D }[];
  /** height of the figures on the screen (px) in a window this high */
  size(px: number): number;
}

/**
 * The signs as lines on the ground, figures one unit high (./aboveView scales
 * them to keep their size on the screen): an arrow, next to the road, bent the
 * way the bend goes, and the metres beyond it, on a dark plate, or the lines of
 * a stand would run through the figures. They read as one who drives
 * along the lap sees them from above, and are drawn over whatever is there.
 */
export function buildCornerSigns(track: Track): CornerSigns {
  const material = new THREE.LineBasicMaterial({ color: SIGN_COLOR, depthTest: false });
  material.userData.light = { emissive: true };
  const group = new THREE.Group();
  group.name = 'corner-signs';
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const made = new Map<string, [plate: THREE.BufferGeometry, strokes: THREE.BufferGeometry]>();
  const all = cornerSigns(track).map((sign) => {
    const key = `${sign.distance}|${sign.dir}|${sign.side}`;
    if (!made.has(key)) made.set(key, signLines(sign));
    const [plate, strokes] = made.get(key)!;
    const board = new THREE.Group(), back = new THREE.Mesh(plate, dark), lines = new THREE.LineSegments(strokes, material);
    back.renderOrder = 1;
    lines.renderOrder = 2;
    board.add(back, lines);
    board.position.set(sign.x, sign.y + 0.3, sign.z);
    board.rotation.y = track.headingAt(sign.i);
    group.add(board);
    const { tx, tz } = track.samples[sign.i];
    return { sign, tx, tz, board };
  });
  return { group, all, size: (px) => Math.max(SIGN_PX_SMALL, Math.min(SIGN_PX, (SIGN_PX * px) / 720)) };
}

/** z = along the road, x = to the left of who drives along it (as a car's own axes) */
function signLines({ distance, dir, side }: CornerSign): [plate: THREE.BufferGeometry, strokes: THREE.BufferGeometry] {
  const pos: number[] = [], W = 0.55, GAP = 0.25;
  /** a stroke, drawn twice a hair apart: a line is one pixel wide */
  const stroke = (x0: number, z0: number, x1: number, z1: number): void => {
    const d = 0.03, l = Math.hypot(x1 - x0, z1 - z0) || 1, ox = (-(z1 - z0) / l) * d, oz = ((x1 - x0) / l) * d;
    for (const k of [-1, 1]) pos.push(x0 + k * ox, 0, z0 + k * oz, x1 + k * ox, 0, z1 + k * oz);
  };
  // the arrow: up, then round to its side, with its head
  const PAD = 0.22, at = side * (PAD + W / 2), tip = dir * (W / 2);
  stroke(at - tip, 0, at - tip, 0.65);
  stroke(at - tip, 0.65, at + tip, 0.65);
  stroke(at + tip, 0.65, at + tip - dir * 0.25, 0.9);
  stroke(at + tip, 0.65, at + tip - dir * 0.25, 0.4);
  // the figures, read from left to right: x falls
  const text = String(distance), wide = text.length * W + (text.length - 1) * GAP;
  const near = side * (PAD + W + 0.45), left = side > 0 ? near + wide : near;
  [...text].forEach((ch, k) => {
    const x = left - k * (W + GAP);
    for (const seg of DIGITS[ch] ?? '') {
      const [x0, y0, x1, y1] = SEG[seg];
      stroke(x - x0 * W, y0 / 2, x - x1 * W, y1 / 2);
    }
  });
  const of = (p: number[]): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const far = near + side * (wide + PAD), z0 = -PAD, z1 = 1 + PAD;
  return [of([0, 0, z0, far, 0, z0, far, 0, z1, 0, 0, z0, far, 0, z1, 0, 0, z1]), of(pos)];
}
