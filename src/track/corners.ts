import type { Track } from './track';

/** A corner found on the racing line. */
export interface Corner {
  /** arc length where the corner begins (turn-in), m */
  startS: number;
  /** arc length where it ends, m */
  endS: number;
  /** total change of direction, degrees (always positive) */
  angle: number;
  /** +1 = left-hander, -1 = right-hander */
  dir: number;
  /** tightest radius in the corner, m */
  minRadius: number;
}

/** a bend counts from this radius down (m) */
const CURVED_RADIUS = 200;
/** curvature is averaged over ± this distance (m) to iron out survey noise */
const SMOOTH = 10;
/** two bends the same way with less straight road than this between them are one corner (m) */
const MERGE_GAP = 25;

function wrap(s: number, len: number): number {
  return ((s % len) + len) % len;
}

/**
 * Corners of a closed track: runs of curved road (radius under 200 m),
 * merged when they bend the same way with a short gap between them,
 * with the total angle turned. Sorted by start, start in [0, length).
 */
export function findCorners(track: Track): Corner[] {
  const S = track.samples;
  const n = S.length;
  const ds = track.length / n;
  const w = Math.max(1, Math.round(SMOOTH / ds));
  // smoothed curvature
  const ks = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = -w; j <= w; j++) sum += S[(i + j + n) % n].k;
    ks[i] = sum / (2 * w + 1);
  }
  const curved = (i: number) => Math.abs(ks[i]) > 1 / CURVED_RADIUS;

  // start the scan on a straight sample so no run wraps around index 0 unnoticed
  let i0 = 0;
  while (i0 < n && curved(i0)) i0++;
  if (i0 === n) return []; // a circle: no corners to brake for

  type Run = { a: number; b: number; dir: number; turn: number; kMax: number };
  const runs: Run[] = [];
  let cur: Run | null = null;
  for (let m = 0; m < n; m++) {
    const i = (i0 + m) % n;
    const dir = Math.sign(ks[i]);
    if (curved(i)) {
      if (cur && cur.dir === dir) {
        cur.b = m; cur.turn += ks[i] * ds; cur.kMax = Math.max(cur.kMax, Math.abs(ks[i]));
      } else {
        if (cur) runs.push(cur);
        cur = { a: m, b: m, dir, turn: ks[i] * ds, kMax: Math.abs(ks[i]) };
      }
    } else if (cur) {
      runs.push(cur);
      cur = null;
    }
  }
  if (cur) runs.push(cur);

  // merge same-direction runs separated by a short straight (a double-apex corner)
  const merged: Run[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.dir === r.dir && (r.a - last.b) * ds < MERGE_GAP) {
      last.b = r.b; last.turn += r.turn; last.kMax = Math.max(last.kMax, r.kMax);
    } else merged.push({ ...r });
  }

  return merged
    .map((r) => ({
      startS: wrap(S[(i0 + r.a) % n].s, track.length),
      endS: wrap(S[(i0 + r.b) % n].s, track.length),
      angle: Math.abs(r.turn) * 180 / Math.PI,
      dir: r.dir,
      minRadius: 1 / r.kMax,
    }))
    .sort((a, b) => a.startS - b.startS);
}

/** corners turning at least this much get brake boards (degrees) */
export const BOARD_MIN_ANGLE = 60;
/** bends under this angle are kinks: boards may stand on them (degrees) */
const KINK_ANGLE = 30;
/** the boards: metres before the turn-in */
export const BOARD_DISTANCES = [200, 100] as const;

export interface BrakeBoard {
  /** arc length of the board, m */
  s: number;
  /** distance it announces (100 or 200), m */
  distance: number;
  /** side of the road: +1 = left, -1 = right (the outside of the corner) */
  side: number;
}

/**
 * Brake boards at 200 m and 100 m before each corner of at least
 * `minAngle` degrees. A board is left out when it would stand in or before
 * the previous corner (not enough straight to count down on).
 */
export function brakeBoards(track: Track, minAngle = BOARD_MIN_ANGLE): BrakeBoard[] {
  // kinks of a few degrees don't use up the straight before a corner
  const all = findCorners(track).filter((c) => c.angle >= KINK_ANGLE);
  if (!all.length) return [];
  const L = track.length;
  const out: BrakeBoard[] = [];
  all.forEach((c, idx) => {
    if (c.angle < minAngle) return;
    const prev = all[(idx - 1 + all.length) % all.length];
    // straight available before the turn-in (from the end of the previous corner)
    const straight = prev === c ? L : wrap(c.startS - prev.endS, L);
    for (const d of BOARD_DISTANCES) {
      if (straight < d + 15) continue;
      if (track.inTunnel(wrap(c.startS - d, L))) continue; // no boards inside a tunnel
      out.push({ s: wrap(c.startS - d, L), distance: d, side: -c.dir });
    }
  });
  return out;
}
