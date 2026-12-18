import type { CarParams } from '../physics/car';
import type { Track } from '../track/track';
import { SHAPE_GT, bodyOffset, type CarShape } from '../render/carShape';

const NS = 'http://www.w3.org/2000/svg';
const f = (v: number) => v.toFixed(2);

/** Car side view: body profile, octagonal wheels, rear wing — same shape as in 3D. */
export function carSideSvg(p: CarParams, shape: CarShape = SHAPE_GT): string {
  // u forward → screen x (nose on the right), v up → screen -y
  const off = bodyOffset(p.a, p.b);
  const prof = shape.profile.map(([u, v]) => [u + off, v] as [number, number]);
  const pts = prof.map(([u, v]) => `${f(u)},${f(-v)}`).join(' ');
  const r = p.wheelRadius;
  const octagon = (cx: number) => {
    const o: string[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      o.push(`${f(cx + Math.cos(a) * r)},${f(-r + Math.sin(a) * r)}`);
    }
    return `<polygon points="${o.join(' ')}" /><polygon points="${o.map((s) => {
      const [x, y] = s.split(',').map(Number);
      return `${f(cx + (x - cx) * 0.55)},${f(-r + (y + r) * 0.55)}`;
    }).join(' ')}" />`;
  };
  const w = shape.wing ? { ...shape.wing, z: shape.wing.z + off } : null;
  // B-pillar between the roof points, down to the bonnet line
  const roofA = prof[4], roofB = prof[5], bonnet = prof[3];
  const bx = (roofA[0] + roofB[0]) / 2;
  const wing = w
    ? `<line x1="${f(w.z - w.chord / 2)}" y1="${f(-w.y)}" x2="${f(w.z + w.chord / 2)}" y2="${f(-w.y)}" />
       <line x1="${f(w.z)}" y1="${f(-w.y)}" x2="${f(w.z)}" y2="${f(-(prof[prof.length - 1][1] + 0.02))}" />`
    : '';
  return `<svg xmlns="${NS}" viewBox="-2.6 -1.6 5.2 1.8" class="draw">
    <polygon points="${pts}" fill="#000" />
    <line x1="${f(bx)}" y1="${f(-(roofA[1] - 0.02))}" x2="${f(bx)}" y2="${f(-(bonnet[1] + 0.02))}" />
    ${wing}
    ${octagon(p.a)}${octagon(-p.b)}
    <line x1="-2.6" y1="0" x2="2.6" y2="0" class="ground" />
  </svg>`;
}

/**
 * Track seen from above, north up. Game coords: x = −east, z = north →
 * screen x = −x, screen y = −z. Start line, direction arrow, tunnels dashed.
 */
export function trackMapSvg(track: Track): string {
  const S = track.samples;
  const xs = S.map((s) => -s.x), ys = S.map((s) => -s.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const size = Math.max(maxX - minX, maxY - minY);
  const pad = size * 0.08;
  const stroke = size / 140;
  const step = Math.max(1, Math.floor(S.length / 400));
  const line: string[] = [];
  for (let i = 0; i < S.length; i += step) line.push(`${f(xs[i])},${f(ys[i])}`);

  // tunnels: dashed overlay drawn wider in black then dashed white
  const tunnels = (track.data.tunnels ?? []).map(([a, b]) => {
    const i0 = track.indexAtS(a), i1 = track.indexAtS(b);
    const seg: string[] = [];
    for (let i = i0; i <= i1; i += step) seg.push(`${f(xs[i])},${f(ys[i])}`);
    return `<polyline points="${seg.join(' ')}" stroke="#000" stroke-width="${f(stroke * 2.2)}" />
            <polyline points="${seg.join(' ')}" stroke-dasharray="${f(stroke * 3)} ${f(stroke * 2)}" />`;
  }).join('');

  // start line across the track + arrow in the direction of travel
  const s0 = S[0], s1 = S[Math.min(S.length - 1, 20)];
  const nx = -s0.nx, ny = -s0.nz; // screen normal
  const L = size * 0.035;
  const ax = -s1.x, ay = -s1.z;
  const tx = -s0.tx, ty = -s0.tz;
  const arrow = `<polyline points="${f(ax - tx * L + nx * L * 0.6)},${f(ay - ty * L + ny * L * 0.6)} ${f(ax)},${f(ay)} ${f(ax - tx * L - nx * L * 0.6)},${f(ay - ty * L - ny * L * 0.6)}" />`;

  return `<svg xmlns="${NS}" viewBox="${f(minX - pad)} ${f(minY - pad)} ${f(maxX - minX + 2 * pad)} ${f(maxY - minY + 2 * pad)}"
      class="draw map" style="--s:${f(stroke)}">
    <polygon points="${line.join(' ')}" />
    ${tunnels}
    <line x1="${f(-s0.x + nx * L)}" y1="${f(-s0.z + ny * L)}" x2="${f(-s0.x - nx * L)}" y2="${f(-s0.z - ny * L)}" class="thick" />
    ${arrow}
  </svg>`;
}

/** Elevation profile along the lap with min/max labels. */
export function elevationSvg(track: Track): string {
  const S = track.samples;
  const minY = Math.min(...S.map((s) => s.y)), maxY = Math.max(...S.map((s) => s.y));
  const span = Math.max(5, maxY - minY);
  const W = 100, H = 24;
  const step = Math.max(1, Math.floor(S.length / 200));
  const pts: string[] = [];
  for (let i = 0; i < S.length; i += step) {
    pts.push(`${f((S[i].s / track.length) * W)},${f(H - ((S[i].y - minY) / span) * H)}`);
  }
  pts.push(`${W},${f(H - ((S[0].y - minY) / span) * H)}`);
  return `<svg xmlns="${NS}" viewBox="-1 -2 ${W + 2} ${H + 4}" preserveAspectRatio="none" class="draw elev">
    <line x1="0" y1="${H}" x2="${W}" y2="${H}" class="ground" />
    <polyline points="${pts.join(' ')}" />
  </svg>`;
}
