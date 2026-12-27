import type { Track } from './track';

/**
 * Two stretches of a street circuit so close that the barrier of each would
 * stand on the asphalt of the other: at Baku the two ways of the avenue by
 * the sea run 9.6 m apart, centre to centre, on roads estimated at 12 m. A
 * drawn track can also cross itself on the flat.
 *
 * A car is held by the barriers of the stretch it is on (src/sim.ts), whose
 * place cannot be drawn on the other road too: whoever came the other way
 * would drive through it. So each stretch is seen whole, between its own
 * barriers, by who drives on it, and the other one ends behind that barrier.
 * What is drawn is then what is there, on both of them.
 */
export interface TwinRoads {
  /** per sample: 0 = a road by itself, 1 and 2 = one and the other of two twins */
  of: Uint8Array;
  /** per sample, left then right: how far from its centreline it goes when it is seen from its twin (m): to the barrier there */
  room: Float32Array;
}

/** stretches nearer than this along the lap are the same road going round a bend (m) */
const APART = 60;
/** a road goes under another one when it is this far below (m): no twin */
const LEVEL = 3;
const STEP = 0.1;

/** null when no barrier of this track stands on another stretch */
export function twinRoads(track: Track): TwinRoads | null {
  if (!track.hasWalls) return null;
  const S = track.samples, n = S.length;
  const apart = Math.ceil((APART * n) / track.length);
  const of = new Uint8Array(n), room = new Float32Array(2 * n).fill(Infinity);
  let any = false;
  /** the other stretch between whose barriers (x, z) is, seen from sample i: its nearest sample, or -1 */
  const inside = (i: number, x: number, z: number): number => {
    let best = 20, k = -1;
    track.forEachNear(x, z, 20, (j) => {
      if (Math.min((j - i + n) % n, (i - j + n) % n) < apart || Math.abs(S[j].y - S[i].y) > LEVEL) return;
      const d = Math.hypot(S[j].x - x, S[j].z - z);
      if (d < best) { best = d; k = j; }
    });
    return k >= 0 && best < track.wallOffset(k) + STEP / 2 ? k : -1;
  };
  for (let i = 0; i < n; i++) {
    const s = S[i], w = track.wallOffset(i);
    for (const side of [1, -1]) {
      const at = (lat: number): number => inside(i, s.x + s.nx * side * lat, s.z + s.nz * side * lat);
      // the barrier itself first: nearly always it stands on nobody's road
      const twin = at(w);
      if (twin < 0) continue;
      any = true;
      of[i] ||= of[twin] ? 3 - of[twin] : 1;
      of[twin] ||= 3 - of[i];
      let lat = 0;
      while (lat < w && at(lat) < 0) lat += STEP;
      room[2 * i + (side > 0 ? 0 : 1)] = Math.max(0, lat - STEP);
    }
  }
  return any ? { of, room } : null;
}
