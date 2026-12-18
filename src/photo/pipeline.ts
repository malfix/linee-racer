/**
 * Photo of a hand-drawn track → closed centerline. Pure functions on pixel
 * arrays (no DOM, no OpenCV) so they can be unit-tested.
 *
 *  grayscale → (perspective warp) → adaptive threshold → close gaps →
 *  largest region enclosed by the drawn loop → trace its boundary →
 *  simplify → resample → smooth → scale to the wanted lap length
 */

export interface Gray { w: number; h: number; data: Float32Array }
export type Pt = [number, number];

export function toGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const data = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return { w, h, data };
}

/** 3×3 homography H mapping src[i] → dst[i] (4 point pairs), row-major, h33 = 1 */
export function homography(src: Pt[], dst: Pt[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // Gaussian elimination with partial pivoting
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < 8; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const h = new Array(8).fill(0);
  for (let r = 7; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < 8; k++) s -= A[r][k] * h[k];
    h[r] = s / A[r][r];
  }
  return [...h, 1];
}

export function applyH(H: number[], x: number, y: number): Pt {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/** warp: for each output pixel, sample the source through H (output → source), bilinear */
export function warp(g: Gray, Hout2src: number[], outW: number, outH: number): Gray {
  const data = new Float32Array(outW * outH).fill(255);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const [sx, sy] = applyH(Hout2src, x + 0.5, y + 0.5);
      const x0 = Math.floor(sx - 0.5), y0 = Math.floor(sy - 0.5);
      if (x0 < 0 || y0 < 0 || x0 + 1 >= g.w || y0 + 1 >= g.h) continue;
      const fx = sx - 0.5 - x0, fy = sy - 0.5 - y0;
      const i = y0 * g.w + x0;
      data[y * outW + x] =
        g.data[i] * (1 - fx) * (1 - fy) + g.data[i + 1] * fx * (1 - fy) +
        g.data[i + g.w] * (1 - fx) * fy + g.data[i + g.w + 1] * fx * fy;
    }
  }
  return { w: outW, h: outH, data };
}

/** ink = pixel darker than its local mean by C (robust to shadows / uneven light) */
export function adaptiveThreshold(g: Gray, win = 31, C = 14): Uint8Array {
  const { w, h } = g;
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += g.data[y * w + x];
      I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row;
    }
  }
  const r = win >> 1;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      mask[y * w + x] = g.data[y * w + x] < mean - C ? 1 : 0;
    }
  }
  return mask;
}

function morph(mask: Uint8Array, w: number, h: number, dilate: boolean): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = dilate ? 0 : 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          const m = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : mask[yy * w + xx];
          if (dilate && m) v = 1;
          if (!dilate && !m) v = 0;
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

/** morphological closing with radius r: joins small gaps in the pen line */
export function closeMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let m = mask;
  for (let i = 0; i < r; i++) m = morph(m, w, h, true);
  for (let i = 0; i < r; i++) m = morph(m, w, h, false);
  return m;
}

/**
 * The largest background region NOT connected to the image border: the
 * inside of the drawn loop. Returns its mask and area (pixels).
 */
export function largestHole(mask: Uint8Array, w: number, h: number): { region: Uint8Array; area: number } {
  const label = new Int32Array(w * h).fill(-1);
  const stack: number[] = [];
  let best = -1, bestArea = 0, id = 0;
  for (let start = 0; start < w * h; start++) {
    if (mask[start] || label[start] !== -1) continue;
    let area = 0, touchesBorder = false;
    stack.push(start);
    label[start] = id;
    while (stack.length) {
      const p = stack.pop()!;
      area++;
      const x = p % w, y = (p / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesBorder = true;
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= w * h) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === w - 1)) continue;
        if (mask[q] || label[q] !== -1) continue;
        label[q] = id;
        stack.push(q);
      }
    }
    if (!touchesBorder && area > bestArea) { bestArea = area; best = id; }
    id++;
  }
  const region = new Uint8Array(w * h);
  if (best >= 0) for (let i = 0; i < w * h; i++) if (label[i] === best) region[i] = 1;
  return { region, area: bestArea };
}

/** Moore-neighbour tracing of the outer boundary of a binary region (ordered, closed) */
export function traceBoundary(region: Uint8Array, w: number, h: number): Pt[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && region[y * w + x] === 1;
  let sx = -1, sy = -1;
  outer: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) { sx = x; sy = y; break outer; }
  if (sx < 0) return [];
  // 8 neighbours clockwise starting west
  const N: Pt[] = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
  const out: Pt[] = [[sx, sy]];
  let cx = sx, cy = sy, dir = 0; // came from the west (outside)
  for (let guard = 0; guard < w * h * 2; guard++) {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const d = (dir + k) % 8;
      const nx = cx + N[d][0], ny = cy + N[d][1];
      if (at(nx, ny)) {
        cx = nx; cy = ny;
        dir = (d + 6) % 8; // backtrack: start the next search from the previous neighbour
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy) break;
    out.push([cx, cy]);
  }
  return out;
}

/** Douglas–Peucker on a closed polyline */
export function simplify(pts: Pt[], eps: number): Pt[] {
  const dp = (a: number, b: number, keep: boolean[]) => {
    let maxD = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx > 0) { keep[idx] = true; dp(a, idx, keep); dp(idx, b, keep); }
  };
  if (pts.length < 4) return pts;
  // split the loop at the point farthest from the first one
  let far = 0, fd = 0;
  pts.forEach((p, i) => { const d = (p[0] - pts[0][0]) ** 2 + (p[1] - pts[0][1]) ** 2; if (d > fd) { fd = d; far = i; } });
  const keep = pts.map(() => false);
  keep[0] = keep[far] = true;
  dp(0, far, keep);
  const tail = [...pts.slice(far), pts[0]];
  const keepTail = tail.map(() => false);
  const sub = (a: number, b: number) => {
    let maxD = 0, idx = -1;
    const [ax, ay] = tail[a], [bx, by] = tail[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - tail[i][1]) - (ax - tail[i][0]) * (by - ay)) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx > 0) { keepTail[idx] = true; sub(a, idx); sub(idx, b); }
  };
  sub(0, tail.length - 1);
  return [...pts.filter((_, i) => keep[i] && i <= far), ...tail.filter((_, i) => keepTail[i] && i > 0 && i < tail.length - 1)];
}

export function perimeter(pts: Pt[]): number {
  let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    L += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return L;
}

export function resampleClosed(pts: Pt[], n: number): Pt[] {
  const L = perimeter(pts);
  const out: Pt[] = [];
  let i = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const target = (k * L) / n;
    while (true) {
      const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + seg >= target || seg === 0 && i > pts.length * 2) {
        const u = seg ? (target - acc) / seg : 0;
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
        break;
      }
      acc += seg;
      i++;
    }
  }
  return out;
}

export function smoothClosed(pts: Pt[], passes: number): Pt[] {
  let p = pts;
  for (let k = 0; k < passes; k++) {
    p = p.map((q, i) => {
      const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
      return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
    });
  }
  return p;
}

/** signed area in image coordinates (y down): > 0 = clockwise on paper */
export function signedArea(pts: Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

export interface Detection {
  ok: boolean;
  reason?: string;
  /** closed loop in image pixels, clockwise on paper, starting at the topmost point */
  loop: Pt[];
  /** ink mask (for the preview) */
  mask: Uint8Array;
  closeRadius: number;
}

/**
 * Find the drawn loop. Tries growing closing radii until the line forms a
 * closed region big enough to be a track (≥ 3% of the sheet).
 */
export function detectLoop(g: Gray, sensitivity = 14): Detection {
  const { w, h } = g;
  const ink = adaptiveThreshold(g, Math.max(15, Math.round(Math.min(w, h) / 20) | 1), sensitivity);
  for (const r of [1, 2, 3, 5, 8, 11]) {
    // dilate only: closing (dilate+erode) does not bridge diagonally offset pen ends
    let mask = ink;
    for (let i = 0; i < r; i++) mask = morph(mask, w, h, true);
    const { region, area } = largestHole(mask, w, h);
    if (area < 0.03 * w * h) continue;
    let loop = traceBoundary(region, w, h);
    if (loop.length < 20) continue;
    loop = simplify(loop, 1.5);
    loop = resampleClosed(loop, 120);
    loop = smoothClosed(loop, 3);
    if (signedArea(loop) < 0) loop.reverse();
    // start at the topmost point
    let top = 0;
    loop.forEach((p, i) => { if (p[1] < loop[top][1]) top = i; });
    loop = [...loop.slice(top), ...loop.slice(0, top)];
    return { ok: true, loop, mask, closeRadius: r };
  }
  return { ok: false, reason: 'nessun tracciato chiuso trovato: ripassa la linea o chiudi i buchi', loop: [], mask: ink, closeRadius: 0 };
}

/**
 * Loop in pixels → track control points in metres with the wanted lap length.
 * North up: image x → east (game x = −east), image y down → south.
 */
export function loopToPoints(loop: Pt[], lapKm: number, reverse = false): { x: number; z: number }[] {
  const pts = reverse ? [loop[0], ...loop.slice(1).reverse()] : loop;
  const s = (lapKm * 1000) / perimeter(pts);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  // ~40 control points are plenty for the spline (the editor works with them)
  const ctrl = resampleClosed(pts, Math.max(16, Math.min(60, Math.round(lapKm * 14))));
  return ctrl.map(([x, y]) => ({ x: Math.round(-(x - cx) * s), z: Math.round(-(y - cy) * s) }));
}
