import { deflateSync } from 'node:zlib';
import { EMPTY, type View } from './views';

/** a grey picture as a PNG */
export function png(w: number, h: number, grey: (x: number, y: number) => number): Uint8Array {
  const raw = new Uint8Array((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = Math.max(0, Math.min(255, grey(x, y)));
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
    v.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    let c = 0xffffffff;
    for (let i = 4; i < 8 + data.length; i++) { c ^= out[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; }
    v.setUint32(8 + data.length, ~c >>> 0);
    return out;
  };
  const head = new Uint8Array(13), hv = new DataView(head.buffer);
  hv.setUint32(0, w); hv.setUint32(4, h); head[8] = 8;
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((o, p) => { out.set(p, o); return o + p.length; }, 0);
  return out;
}

/** what the tool sees from one side, with a ruler every 10 cm: to read the points of a recipe from */
export function viewSheet(v: View, edges: Float32Array): Uint8Array {
  const onGrid = (m: number): number => { const k = Math.round(m * 10); return Math.abs(m - k / 10) < v.res / 2 ? (k % 5 ? 45 : 110) : 0; };
  return png(v.w, v.height, (x, py) => {
    const y = v.height - 1 - py, k = y * v.w + x;
    const g = Math.max(onGrid(v.h0 + x * v.res), onGrid(v.v0 + y * v.res));
    return Math.max(g, v.depth[k] === EMPTY ? 0 : 25 + 230 * edges[k]);
  });
}
