import world from '../data/world.json';

/**
 * A globe in the vector style, turned so a place sits in the middle:
 * orthographic projection, coastlines and land borders (Natural Earth 110m,
 * public domain), a graticule every 30°, and a pulsing marker on the place.
 */
const PACKED = world as { land: number[]; borders: number[] };

/**
 * The polylines of world.json as flat [lon, lat, ...] in degrees. The file
 * stores them in tenths of a degree (the precision of the source), each point
 * as the change from the one before: half the download of the degrees written
 * out, and the same numbers (a whole number of tenths divided by 10 is the
 * decimal it stands for).
 */
export function unpackLines(packed: readonly number[]): number[][] {
  const out: number[][] = [];
  for (let k = 0; k < packed.length;) {
    const n = packed[k++];
    const line: number[] = [];
    let lon = 0, lat = 0;
    for (let i = 0; i < n; i++) {
      lon += packed[k++];
      lat += packed[k++];
      line.push(lon / 10, lat / 10);
    }
    out.push(line);
  }
  return out;
}

let W: { land: number[][]; borders: number[][] } | null = null;
/** the map, unpacked the first time a globe is drawn */
export function worldLines(): { land: number[][]; borders: number[][] } {
  return (W ??= { land: unpackLines(PACKED.land), borders: unpackLines(PACKED.borders) });
}
const RAD = Math.PI / 180;
const cache = new Map<string, string>();

export function globeSvg(lat: number, lon: number): string {
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit) return hit;

  // tilt the view a little less than the place's latitude: a hint of the pole, the place near the middle
  const phi0 = lat * 0.8 * RAD, lam0 = lon * RAD;
  const sin0 = Math.sin(phi0), cos0 = Math.cos(phi0);
  const R = 50;
  /** projected point, or null on the far side */
  const proj = (lo: number, la: number): [number, number] | null => {
    const phi = la * RAD, dl = lo * RAD - lam0;
    const cosc = sin0 * Math.sin(phi) + cos0 * Math.cos(phi) * Math.cos(dl);
    if (cosc < 0) return null;
    const x = Math.cos(phi) * Math.sin(dl);
    const y = cos0 * Math.sin(phi) - sin0 * Math.cos(phi) * Math.cos(dl);
    return [R * x, -R * y];
  };
  /** SVG path of polylines given as flat [lon, lat, ...], broken where they go round the back */
  const path = (lines: number[][]): string => {
    let d = '';
    for (const flat of lines) {
      let pen = false, lx = 0, ly = 0;
      for (let k = 0; k < flat.length; k += 2) {
        const p = proj(flat[k], flat[k + 1]);
        if (!p) { pen = false; continue; }
        const last = k + 2 >= flat.length;
        // skip points too close to the last one drawn: invisible at the size of the card
        if (pen && !last && Math.hypot(p[0] - lx, p[1] - ly) < 0.8) continue;
        d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
        pen = true; lx = p[0]; ly = p[1];
      }
    }
    return d;
  };
  const grid: number[][] = [];
  for (let lo = -180; lo < 180; lo += 30) {
    const m: number[] = [];
    for (let la = -90; la <= 90; la += 5) m.push(lo, la);
    grid.push(m);
  }
  for (let la = -60; la <= 60; la += 30) {
    const p: number[] = [];
    for (let lo = -180; lo <= 180; lo += 5) p.push(lo, la);
    grid.push(p);
  }
  const m = proj(lon, lat) ?? [0, 0];
  const svg = `<svg class="globe" viewBox="-56 -56 112 112" aria-label="posizione sul mappamondo">
    <circle r="${R}" class="g-sphere"/>
    <path class="g-grid" d="${path(grid)}"/>
    <path class="g-borders" d="${path(worldLines().borders)}"/>
    <path class="g-land" d="${path(worldLines().land)}"/>
    <circle class="g-ring" cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="7"/>
    <circle class="g-dot" cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="2.4"/>
  </svg>`;
  cache.set(key, svg);
  return svg;
}
