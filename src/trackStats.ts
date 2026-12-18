import type { Track } from './track/track';

export interface TrackGeometryStats {
  length: number;
  minY: number;
  maxY: number;
  /** elevation difference (m) */
  climb: number;
  /** total metres climbed over a lap */
  totalAscent: number;
  /** steepest up / down grade (%) */
  maxGradeUp: number;
  maxGradeDown: number;
  minWidth: number;
  maxWidth: number;
  avgWidth: number;
  corners: number;
  /** tightest corner radius (m) */
  tightestRadius: number;
  /** longest stretch with radius > 400 m (m) */
  longestStraight: number;
  tunnelLength: number;
  walls: boolean;
}

/** Geometry facts about a track, all derived from its samples. */
export function trackStats(track: Track): TrackGeometryStats {
  const S = track.samples;
  const n = S.length;
  const step = track.length / n;
  let minY = Infinity, maxY = -Infinity, ascent = 0, gUp = 0, gDown = 0;
  let minW = Infinity, maxW = 0, sumW = 0, maxK = 0;
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[(i + 1) % n];
    minY = Math.min(minY, a.y); maxY = Math.max(maxY, a.y);
    if (b.y > a.y) ascent += b.y - a.y;
    // grade over 20 m to ignore sample noise
    const c = S[(i + 10) % n];
    const g = ((c.y - a.y) / (10 * step)) * 100;
    gUp = Math.max(gUp, g); gDown = Math.min(gDown, g);
    const w = a.hw * 2;
    minW = Math.min(minW, w); maxW = Math.max(maxW, w); sumW += w;
    maxK = Math.max(maxK, Math.abs(a.k));
  }

  // corners: runs with radius < 120 m lasting ≥ 8 m; a new corner starts after
  // 15 m of straighter road or when the direction flips (chicanes = 2 corners)
  let corners = 0, inCorner = false, run = 0, gap = 1e9, dir = 0;
  // straights: runs with radius > 250 m (gentle bends count as straight)
  let straight = 0, longest = 0;
  for (let k = 0; k < 2 * n; k++) {
    const i = k % n;
    const curv = Math.abs(S[i].k);
    const sign = Math.sign(S[i].k);
    if (curv > 1 / 120) {
      if (inCorner && sign !== dir) { inCorner = false; run = 0; } // direction flip
      run += step; gap = 0;
      if (!inCorner && run >= 8) { inCorner = true; dir = sign; if (k >= n) corners++; }
    } else {
      gap += step;
      if (gap > 15) { inCorner = false; run = 0; }
    }
    if (curv < 1 / 250) { straight += step; longest = Math.max(longest, straight); } else straight = 0;
  }

  const tunnelLength = (track.data.tunnels ?? []).reduce((sum, [a, b]) => sum + (b - a), 0);

  return {
    length: track.length,
    minY, maxY, climb: maxY - minY, totalAscent: ascent,
    maxGradeUp: gUp, maxGradeDown: -gDown,
    minWidth: minW, maxWidth: maxW, avgWidth: sumW / n,
    corners, tightestRadius: maxK > 0 ? 1 / maxK : Infinity,
    longestStraight: Math.min(longest, track.length),
    tunnelLength,
    walls: track.hasWalls,
  };
}
