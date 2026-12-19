import type { CarParams } from '../physics/car';
import type { Track } from '../track/track';
import { SHAPE_GT, allWings, bodyOffset, type CarShape } from '../render/carShape';

const NS = 'http://www.w3.org/2000/svg';
const f = (v: number) => v.toFixed(2);

/**
 * Car side view: body, cabin and other parts, wings, wheels at their real
 * size — same shapes as in 3D. `span` fixes the drawing width (m) so cars of
 * a catalogue are drawn at the same scale (a Mini looks small next to a 6x6).
 */
export function carSideSvg(p: CarParams, shape: CarShape = SHAPE_GT, span?: number): string {
  // u forward → screen x (nose on the right), v up → screen -y
  const off = bodyOffset(p.a, p.b);
  const poly = (pts: [number, number][]) => pts.map(([u, v]) => `${f(u + off)},${f(-v)}`).join(' ');
  const ws = shape.wheels ?? { rF: p.wheelRadius, rR: p.wheelRadius, wF: 0.24, wR: 0.24 };
  const octagon = (cx: number, r: number) => {
    const ring = (k: number) => {
      const o: string[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        o.push(`${f(cx + Math.cos(a) * r * k)},${f(-r + Math.sin(a) * r * k)}`);
      }
      return o.join(' ');
    };
    return `<polygon points="${ring(1)}" fill="#000" /><polygon points="${ring(0.55)}" />`;
  };
  const wingLines = allWings(shape).map((w0) => {
    const z = w0.z + off;
    // strut down to the body below the wing
    const below = shape.profile.filter(([u]) => Math.abs(u + off - z) < 0.4).reduce((m, [, v]) => Math.max(m, v < w0.y ? v : 0), 0);
    return `<line x1="${f(z - w0.chord / 2)}" y1="${f(-w0.y)}" x2="${f(z + w0.chord / 2)}" y2="${f(-w0.y)}" />` +
      (below > 0 && w0.y - below > 0.05 ? `<line x1="${f(z)}" y1="${f(-w0.y)}" x2="${f(z)}" y2="${f(-(below + 0.02))}" />` : '');
  }).join('');
  // the Linea shapes (no parts) get a B-pillar between the roof points
  let pillar = '';
  if (!shape.parts?.length && shape.profile.length >= 6) {
    const prof = shape.profile;
    const roofA = prof[4], roofB = prof[5], bonnet = prof[3];
    const bx = (roofA[0] + roofB[0]) / 2 + off;
    pillar = `<line x1="${f(bx)}" y1="${f(-(roofA[1] - 0.02))}" x2="${f(bx)}" y2="${f(-(bonnet[1] + 0.02))}" />`;
  }
  const parts = (shape.parts ?? []).map((pt) => `<polygon points="${poly(pt.profile)}" fill="#000" />`).join('');
  const wheels = octagon(p.a, ws.rF) + (shape.hideRearAxle ? '' : octagon(-p.b, ws.rR)) +
    (shape.extraAxles ?? []).map((u) => octagon(u + off, ws.rR)).join('');
  const W = span ?? 5.2;
  const H = W * 0.36;
  return `<svg xmlns="${NS}" viewBox="${f(-W / 2)} ${f(-H + 0.2)} ${f(W)} ${f(H)}" class="draw">
    ${parts}
    <polygon points="${poly(shape.profile)}" fill="#000" />
    ${pillar}
    ${wingLines}
    ${wheels}
    <line x1="${f(-W / 2)}" y1="0" x2="${f(W / 2)}" y2="0" class="ground" />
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
