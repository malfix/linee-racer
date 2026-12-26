import type { CarEntry } from '../cars';
import { bodyOffset } from '../render/carShape';
import { drawCar } from '../render/lineDrawing';
import type { LineModel } from '../render/lineModel';
import { hasLineModel, lineModelOf, loadLineModel } from '../render/lineModels';
import { esc } from '../util/html';
import { carSideSvg } from './draw';

/**
 * The drawing of a car in the menu. A car with a line model is seen from the
 * front three-quarters, drawn from the very model the race uses; the others
 * keep their side view (src/menu/draw.ts). Both at the same scale: `span` is
 * the width of the drawing in metres.
 *
 * The model is a file of its own: until it is here the drawing is an empty
 * space of the right size, never the old picture first and the new one after.
 */
const YAW = 0.62, PITCH = 0.17;
/** share of the full stroke for the lines of each rank */
const WEIGHT = { 1: 1, 2: 0.6, 3: 0.4 };

const done = new Map<string, string>();
const f = (v: number): string => String(Math.round(v * 1000) / 1000);
/** height of the frame, and the part of it under the wheels (m) */
const heightOf = (span: number): number => span * 0.36, UNDER = 0.2;
const frame = (span: number, inside: string): string => {
  const h = heightOf(span);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-span / 2)} ${f(-h + UNDER)} ${f(span)} ${f(h)}" class="draw car-lines">${inside}</svg>`;
};

export function lineModelSvg(c: CarEntry, m: LineModel, span: number): string {
  const p = c.params, off = bodyOffset(p.a, p.b);
  const ws = c.shape.wheels ?? { rF: p.wheelRadius, rR: p.wheelRadius, wF: 0.24, wR: 0.24 };
  const lines = drawCar(m, { zF: p.a - off, zR: -p.b - off, half: p.trackWidth / 2, ...ws }, YAW, PITCH);
  const all = lines.flatMap((l) => l.points);
  const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2, low = Math.min(...ys);
  // an off-roader is taller than the frame: drawn smaller, rather than over the text above it
  const k = Math.min(1, (heightOf(span) - UNDER - 0.05) / (Math.max(...ys) - low));
  const path = (rank: 1 | 2 | 3): string => {
    const d = lines.filter((l) => l.weight === rank).map((l) => `M${l.points.map(([x, y]) => `${f((x - mid) * k)} ${f((low - y) * k)}`).join('L')}`).join('');
    return `<path d="${d}" style="stroke-opacity:${WEIGHT[rank]}" />`;
  };
  return frame(span, path(3) + path(2) + path(1));
}

/** the drawing of a car: ready, or a space that fills itself when the model arrives */
export function carDrawing(c: CarEntry, span: number): string {
  if (!hasLineModel(c.id)) return carSideSvg(c.params, c.shape, span);
  const key = `${c.id} ${span}`;
  const make = (m: LineModel): string => {
    let svg = done.get(key);
    if (!svg) { svg = lineModelSvg(c, m, span); done.set(key, svg); }
    return svg;
  };
  const m = lineModelOf(c.id);
  if (m) return make(m);
  void loadLineModel(c.id).then((got) => {
    const svg = got ? make(got) : carSideSvg(c.params, c.shape, span);
    for (const el of document.querySelectorAll(`[data-line-car="${c.id}"]`)) el.outerHTML = svg;
  });
  return `<div data-line-car="${esc(c.id)}">${frame(span, '')}</div>`;
}
