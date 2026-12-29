import type { Ghost } from '../ghost';
import { t } from '../i18n';
import { analyse, STEP, worstSections, type Analysis, type LapTrace } from '../lapAnalysis';
import { findCorners, type Corner } from '../track/corners';
import { el } from './dom';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import { formatLap } from './records';
import type { World } from './world';

/**
 * The analysis of the last valid lap (from the pause and the results): the
 * corners that cost most and why, and the traces of the two laps one over the
 * other, whole or a corner at a time.
 */
const MINE = '#ffffff', THEIRS = '#7fd0ff', LOST = '#ff6a5a', WON = '#3ddc5a';
/** height of each strip of the chart (px) */
const DELTA_H = 50, SPEED_H = 96, PEDAL_H = 30, GAP = 7, FOOT = 16;

const signed = (d: number): string => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;

export function createAnalysisScreen(deps: { world: World; laps: LapSession; overlay: Overlay }) {
  const { laps, overlay } = deps;
  const { track } = deps.world;
  let corners: Corner[] | null = null;

  /** the laps the last one can be put against */
  const references = (): { name: string; ghost: Ghost }[] => {
    const c = laps.comparisons;
    return [
      // (a lap that has just become the best is put against the one it beat)
      ...(c.best ? [{ name: c.last && c.last.lapTime < c.best.lapTime ? 'MIGLIORE DI PRIMA' : 'GIRO MIGLIORE', ghost: c.best }] : []),
      ...(c.previous && c.previous !== c.best ? [{ name: 'GIRO PRECEDENTE', ghost: c.previous }] : []),
      ...(c.rival ? [{ name: 'RIVALE', ghost: c.rival }] : []),
    ];
  };

  /** `back` opens the menu it was called from again */
  function open(back: () => void): void {
    const mine = laps.comparisons.last, against = references();
    if (!mine || !against.length) return;
    const bends = (corners ??= findCorners(track));
    let ref = 0;
    /** the corner looked at, -1 = the whole lap */
    let zoom = -1;
    const read = () => analyse(mine, against[ref].ghost, track.length, bends);
    let a = read();
    const canvas = el('canvas', 'analysis-chart') as HTMLCanvasElement;
    const table = el('table', 'specs results analysis');
    const total = el('div', 'note');
    const legend = el('div', 'note analysis-legend');

    const fill = (): void => {
      if (!a) { total.textContent = 'GIRO NON CONFRONTABILE'; table.replaceChildren(); return; }
      const d = mine.lapTime - against[ref].ghost.lapTime;
      total.textContent = `${formatLap(mine.lapTime)} · ${against[ref].name} ${formatLap(against[ref].ghost.lapTime)} · ${signed(d)} S`;
      legend.replaceChildren(el('span', 'mine-line', 'ULTIMO GIRO'), ' · ', el('span', 'ref-line', against[ref].name));
      const rows = zoom < 0 ? worstSections(a, 4) : a.sections.slice(zoom, zoom + 1);
      const line = (cells: string[], tag: 'td' | 'th' = 'td') => { const r = el('tr'); for (const c of cells) r.append(el(tag, '', c)); return r; };
      table.replaceChildren(
        line(['DOVE', 'TEMPO', 'PERCHÉ'], 'th'),
        ...(rows.length
          ? rows.map((s) => line([`CURVA ${s.corner}`, `${signed(s.lost)} S`, s.why.length ? s.why.join(' · ').toUpperCase() : '—']))
          : [line(['—', '—', 'NESSUNA CURVA PEGGIORE'])]),
      );
    };
    const draw = (): void => { if (a) chart(canvas, a, bends, zoom, track.length); };
    const refresh = (): void => { fill(); draw(); };
    const turn = (d: number): void => { zoom = ((zoom + 1 + d + bends.length + 1) % (bends.length + 1)) - 1; refresh(); };
    const swap = (d: number): void => { ref = (ref + d + against.length) % against.length; a = read(); refresh(); };

    overlay.showMenu('ANALISI DEL GIRO', deps.world.trackEntry.name.toUpperCase(), [total, canvas, legend, table], [
      ...(bends.length ? [{ label: () => `◀ ${zoom < 0 ? 'TUTTO IL GIRO' : `CURVA ${zoom + 1}`} ▶`, select: () => turn(1), step: turn, stay: true }] : []),
      ...(against.length > 1 ? [{ label: () => `◀ CONFRONTO: ${against[ref].name} ▶`, select: () => swap(1), step: swap, stay: true }] : []),
      { label: () => 'INDIETRO', select: back },
    ], '↑↓ SCEGLI · ◀ ▶ CAMBIA · ESC / B INDIETRO', back);
    refresh();
  }

  return {
    /** there is a valid lap and another to put it against */
    get ready(): boolean { return laps.comparisons.last !== null && references().length > 0; },
    open,
  };
}

export type AnalysisScreen = ReturnType<typeof createAnalysisScreen>;

/** the traces, one strip over the other on the same metres of road */
function chart(canvas: HTMLCanvasElement, a: Analysis, corners: readonly Corner[], zoom: number, length: number): void {
  const pedals = a.lap.throttle !== null;
  const height = DELTA_H + SPEED_H + (pedals ? 3 * (PEDAL_H + GAP) : 0) + 2 * GAP + FOOT;
  const width = Math.max(280, Math.min(860, innerWidth - 40)), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);
  g.font = '10px ui-monospace, Menlo, monospace';
  const section = zoom < 0 ? null : a.sections[zoom];
  const from = section ? section.from : 0, to = section ? section.to : length;
  const k0 = Math.ceil(from / STEP), k1 = Math.min(a.delta.length - 1, Math.floor(to / STEP));
  const left = 78, x = (s: number) => left + ((s - from) / (to - from)) * (width - left - 4);

  // the corners, as bands behind everything
  g.textAlign = 'center';
  let written = -Infinity;
  corners.forEach((c, i) => {
    const end = c.endS < c.startS ? length : c.endS;
    if (end < from || c.startS > to) return;
    const x0 = Math.max(left, x(c.startS)), x1 = Math.min(width - 4, x(end));
    g.fillStyle = 'rgba(255,255,255,0.09)';
    g.fillRect(x0, 0, Math.max(1, x1 - x0), height - FOOT);
    // a number that would run into the one before is left out
    const mid = (x0 + x1) / 2;
    if (mid - written < 16) return;
    written = mid;
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(String(i + 1), mid, height - 4);
  });

  let top = 0;
  const strip = (name: string, h: number, lo: number, hi: number, lines: [Float32Array | null, string][], zero = false): ((v: number) => number) => {
    const y0 = top, y = (v: number) => y0 + h - ((v - lo) / (hi - lo || 1)) * h;
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.strokeRect(left, y0 + 0.5, width - left - 4, h);
    if (zero) { g.beginPath(); g.moveTo(left, y(0)); g.lineTo(width - 4, y(0)); g.stroke(); }
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(t(name), 0, y0 + 11);
    for (const [data, color] of lines) {
      if (!data) continue;
      g.strokeStyle = color;
      g.lineWidth = 1.4;
      g.beginPath();
      for (let k = k0; k <= k1; k++) { const px = x(k * STEP), py = y(data[k]); if (k === k0) g.moveTo(px, py); else g.lineTo(px, py); }
      g.stroke();
    }
    top += h + GAP;
    return y;
  };

  // the gap opens downwards in green and upwards in red: a rising line is time being lost
  let lo = -0.05, hi = 0.05;
  for (let k = k0; k <= k1; k++) { lo = Math.min(lo, a.delta[k]); hi = Math.max(hi, a.delta[k]); }
  const deltaTop = top, y = strip('DISTACCO', DELTA_H, lo, hi, [], true);
  for (let k = k0; k < k1; k++) {
    g.strokeStyle = a.delta[k + 1] >= a.delta[k] ? LOST : WON;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x(k * STEP), y(a.delta[k]));
    g.lineTo(x((k + 1) * STEP), y(a.delta[k + 1]));
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.textAlign = 'left';
  g.fillText(`${signed(hi)} S`, 0, deltaTop + 26);
  g.fillText(`${signed(lo)} S`, 0, deltaTop + 39);

  const both = (key: Exclude<keyof LapTrace, 't'>, scale = 1): [Float32Array | null, string][] =>
    [[a.ref[key]?.map((v) => v * scale) ?? null, THEIRS], [a.lap[key]?.map((v) => v * scale) ?? null, MINE]];
  let vMax = 50;
  for (let k = k0; k <= k1; k++) vMax = Math.max(vMax, a.lap.v[k] * 3.6, a.ref.v[k] * 3.6);
  strip('KM/H', SPEED_H, 0, Math.ceil(vMax / 20) * 20, both('v', 3.6));
  if (pedals) {
    strip('GAS', PEDAL_H, 0, 1, both('throttle'));
    strip('FRENO', PEDAL_H, 0, 1, both('brake'));
    // left is up; the scale opens to the most lock used here
    let lock = 0.1;
    for (let k = k0; k <= k1; k++) lock = Math.max(lock, Math.abs(a.lap.steer![k]), Math.abs(a.ref.steer?.[k] ?? 0));
    strip('STERZO', PEDAL_H, -lock, lock, both('steer'), true);
  }
}
