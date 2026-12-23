import { CARS } from '../../cars';
import { CAR_COST, GARAGE, GARAGE_SEEN, type GarageProgress } from '../../garage';
import { SectorTimer } from '../../sectors';
import { newCarCount } from '../garageNews';
import { idealLap } from '../safe';

/** What several screens draw or format in the same way. */

/** the open cars in garage order, and how many of the fastest ones the player has not seen yet */
export const garageNews = (g: GarageProgress) => {
  const open = GARAGE.map((c, i) => (g.open.has(c.id) ? i : -1)).filter((i) => i >= 0);
  return { open, fresh: new Set(open.slice(open.length - Math.min(open.length, newCarCount(GARAGE_SEEN, open.length)))) };
};

/** same scale for every drawing: the longest car fills the card */
export const drawSpan = Math.max(...CARS.map((c) => c.shape.length ?? 4.6)) + 0.5;
export const fmtLap = (t: number | null | undefined) => {
  if (t == null) return '—';
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
};
export const bar = (v: number) => `<span class="bar"><span style="width:${v}%"></span></span><span class="bar-v">${v}</span>`;

export const fmtLap3 = (t: number | null | undefined) => {
  if (t == null) return '--:--.---';
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`;
};

/** the way to the next car: its name, a bar, the points */
export const progressHtml = (g: GarageProgress): string => {
  if (!g.next) return '<div class="next-car">TUTTE LE AUTO SBLOCCATE</div>';
  const have = Math.floor(g.have + 1e-9);
  return `<div class="next-car"><span>PROSSIMA AUTO: ${g.next.name.toUpperCase()}</span><span class="bar"><span style="width:${Math.round((have / CAR_COST) * 100)}%"></span></span><span>${have} / ${CAR_COST} PUNTI</span></div>`;
};

/** sum of the best sectors saved for a track */
export const idealOf = (key: string): number | null => idealLap(SectorTimer.load(key)?.best);
