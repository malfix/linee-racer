import type { Track } from './track';

/**
 * Geometry of Monza's old high-speed banking (pure data, no three.js).
 *
 * The OSM lines are the oval minus the stretch it shares with the road course
 * (the main straight). Drawn naively on the ground, the oval would cover the
 * asphalt in two kinds of places:
 * - junctions: where the oval merges into / leaves the main straight, at grade.
 *   There the oval *is* the road course, so the banking is trimmed back until
 *   it is clear of the paved area;
 * - crossings: the road course passes under the oval (Serraglio underpass,
 *   before Ascari). There the oval is raised on a bridge with gentle ramps,
 *   with pillars only away from the road.
 * Elsewhere the sloped strip is narrowed where its high outer edge would reach
 * over the road.
 */

type V3 = [number, number, number];

export interface BankingQuad {
  /** inner (low) edge, from a to b */
  a0: V3;
  b0: V3;
  /** outer (high) edge */
  a1: V3;
  b1: V3;
}

export interface BankingGeometry {
  quads: BankingQuad[];
  /** vertical supports under raised sections: base (ground) → top (deck) */
  pillars: { base: V3; top: V3 }[];
}

/** full width of the strip and how much it climbs over it */
export const BANK_W = 12;
export const BANK_H = 6;
/** horizontal gap kept from the road edge (beyond kerbs / run-off) */
export const BANK_MARGIN = 4;
/** vertical clearance over the asphalt where the oval crosses the road */
export const BANK_CLEARANCE = 6.5;
/** ramp grade up to a bridge */
const RAMP = 0.05;
const STEP = 4;

/** join polylines that share endpoints into continuous chains */
export function joinPolylines(lines: [number, number][][], tol = 1.5): [number, number][][] {
  const rest = lines.filter((l) => l.length >= 2).map((l) => l.slice());
  const out: [number, number][][] = [];
  const near = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
  while (rest.length) {
    let chain = rest.shift()!;
    for (let grown = true; grown; ) {
      grown = false;
      for (let i = 0; i < rest.length; i++) {
        const l = rest[i];
        const head = chain[0], tail = chain[chain.length - 1];
        if (near(tail, l[0])) chain = chain.concat(l.slice(1));
        else if (near(tail, l[l.length - 1])) chain = chain.concat(l.slice(0, -1).reverse());
        else if (near(head, l[l.length - 1])) chain = l.slice(0, -1).concat(chain);
        else if (near(head, l[0])) chain = l.slice(1).reverse().concat(chain);
        else continue;
        rest.splice(i, 1);
        grown = true;
        break;
      }
    }
    out.push(chain);
  }
  return out;
}

function densify(line: [number, number][], step: number): { x: number; z: number; s: number }[] {
  const out = [{ x: line[0][0], z: line[0][1], s: 0 }];
  let s = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / step));
    for (let k = 1; k <= n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, s: s + (l * k) / n });
    s += l;
  }
  return out;
}

/** nearest road point: horizontal distance from centreline, road surface height, clear distance */
export function roadNear(track: Track, x: number, z: number): { d: number; roadY: number; clear: number } {
  const q = track.closestFar(x, z, track.lastFarDistance + 2 * STEP);
  const smp = track.samples[q.index];
  return { d: Math.hypot(x - smp.x, z - smp.z), roadY: smp.y, clear: track.pavedOffset(q.index) };
}

export function buildBankingGeometry(track: Track, lines: [number, number][][]): BankingGeometry {
  const quads: BankingQuad[] = [];
  const pillars: { base: V3; top: V3 }[] = [];
  const chains = joinPolylines(lines);
  // outward = away from the centre of the whole oval: the banking climbs towards the outside
  let cx = 0, cz = 0, cn = 0;
  for (const c of chains) for (const [x, z] of c) { cx += x; cz += z; cn++; }
  cx /= cn || 1; cz /= cn || 1;
  const hint = [-1];
  const ground = (x: number, z: number) => track.heightAt(x, z, hint);
  const clearAt = (x: number, z: number, y: number) => {
    const r = roadNear(track, x, z);
    return r.d >= r.clear + BANK_MARGIN || y - r.roadY >= BANK_CLEARANCE;
  };

  for (const chain of chains) {
    const P = densify(chain, STEP);
    const n = P.length;
    if (n < 2) continue;
    const info = P.map((p) => {
      const r = roadNear(track, p.x, p.z);
      return { ...r, g: ground(p.x, p.z), conflict: r.d < r.clear + BANK_MARGIN };
    });

    // runs of centreline samples on / next to the road
    const drop = new Array<boolean>(n).fill(false);
    const lift = new Array<number>(n).fill(0);
    for (let i = 0; i < n; ) {
      if (!info[i].conflict) { i++; continue; }
      let j = i;
      while (j + 1 < n && info[j + 1].conflict) j++;
      if (i === 0 || j === n - 1) {
        // junction with the shared main straight: the oval is the road here
        for (let k = i; k <= j; k++) drop[k] = true;
      } else {
        // crossing: raise the oval over the road, ramps on both sides
        for (let k = i; k <= j; k++) {
          const need = info[k].roadY + BANK_CLEARANCE - info[k].g;
          for (let m = 0; m < n; m++) lift[m] = Math.max(lift[m], need - Math.abs(P[m].s - P[k].s) * RAMP);
        }
      }
      i = j + 1;
    }

    // per sample: inner point, outward normal and usable width
    const inner: V3[] = [], outer: V3[] = [], ok: boolean[] = [];
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
      const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
      let nx = tz / tl, nz = -tx / tl;
      if ((p.x - cx) * nx + (p.z - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const y0 = info[i].g + lift[i];
      let w = 0;
      if (!drop[i]) {
        for (let k = 0; k <= BANK_W; k++) {
          if (!clearAt(p.x + nx * k, p.z + nz * k, y0 + (BANK_H * k) / BANK_W)) break;
          w = k;
        }
      }
      inner.push([p.x, y0, p.z]);
      outer.push([p.x + nx * w, y0 + (BANK_H * w) / BANK_W, p.z + nz * w]);
      ok.push(!drop[i] && w >= 2);

      // supports under the raised part, never on the road
      if (ok[i] && lift[i] > 1 && i % 3 === 0) {
        for (const top of [inner[i], outer[i]]) {
          const gy = ground(top[0], top[2]);
          if (clearAt(top[0], top[2], gy)) pillars.push({ base: [top[0], gy, top[2]], top: [top[0], top[1], top[2]] });
        }
      }
    }
    for (let i = 0; i + 1 < n; i++) {
      if (ok[i] && ok[i + 1]) quads.push({ a0: inner[i], b0: inner[i + 1], a1: outer[i], b1: outer[i + 1] });
    }
  }
  return { quads, pillars };
}
