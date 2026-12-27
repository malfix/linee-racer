import { loadCar, loadedCar } from '../carFiles';
import type { CarEntry } from '../cars';
import { bodyOffset } from '../realCars/size';
import { drawCar } from '../render/lineDrawing';
import type { LineModel } from '../render/lineModel';
import { lineModelLater, lineModelMissed, lineModelOf, lineModelWithin, loadLineModel } from '../render/lineModels';
import { standIn } from '../render/standIn';
import { esc } from '../util/html';

/**
 * The drawing of a car in the menu: seen from the front three-quarters, drawn
 * from the very model the race uses, all of them at the same scale (`span` is
 * the width of the drawing in metres).
 *
 * The car and its model are files of their own: until they are here the
 * drawing is an empty space of the right size. When the model is late the
 * space shows the plain stand-in of the race (src/render/standIn.ts), and the
 * drawing takes its place if it comes. Without the car itself, whose sizes the
 * stand-in needs, the space stays empty.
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
  const lines = drawCar(m, { zF: p.a - off, zR: -p.b - off, half: p.trackWidth / 2, ...c.size.wheels, rears: c.size.rears }, YAW, PITCH);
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

/** the space of a drawing that is still to come: `inside` is what it shows meanwhile */
const space = (id: string, inside: string): string => `<div data-line-car="${esc(id)}">${inside}</div>`;
/** a drawing is waited for this long (ms) before its car is shown without it */
const PATIENCE = 3000;

/** the drawing of a car: ready, or a space that fills itself when its files arrive */
export function carDrawing(id: string, span: number): string {
  const finished = (c: CarEntry, m: LineModel): string => {
    const key = `${id} ${span}`;
    let svg = done.get(key);
    if (!svg) { svg = lineModelSvg(c, m, span); done.set(key, svg); }
    return svg;
  };
  const plain = (c: CarEntry): string => space(id, lineModelSvg(c, standIn(c.size), span));
  const show = (svg: string): void => { for (const el of document.querySelectorAll(`[data-line-car="${id}"]`)) el.outerHTML = svg; };

  const car = loadedCar(id), m = lineModelOf(id);
  if (car && m) return finished(car, m);
  const waiting = !lineModelMissed(id);
  void Promise.all([loadCar(id), waiting ? lineModelWithin(id, PATIENCE) : loadLineModel(id)]).then(async ([c, got]) => {
    if (got) { show(finished(c, got)); return; }
    show(plain(c));
    const late = await lineModelLater(id);
    if (late) show(finished(c, late));
  }).catch(() => { /* the space stays empty; whoever needs the car says why */ });
  return car && !waiting ? plain(car) : space(id, frame(span, ''));
}
