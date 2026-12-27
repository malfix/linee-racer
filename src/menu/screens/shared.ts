import { LONGEST_CAR } from '../../carIndex';
import { shownBrake100, type CarPerformance } from '../../carStats';
import { GARAGE, GARAGE_SEEN, type GarageProgress } from '../../garage';
import { SectorTimer } from '../../sectors';
import { newCarCount } from '../garageNews';
import { idealLap } from '../safe';

/** What several screens draw or format in the same way. */

/** the cars opened since the garage was last seen: their ids, and the garage index of the fastest (null without any) */
export const garageNews = (g: GarageProgress): { fresh: ReadonlySet<string>; newest: number | null } => {
  const open = [...g.open]; // in the order they were opened, wherever they are in the garage
  const fresh = new Set(open.slice(open.length - Math.min(open.length, newCarCount(GARAGE_SEEN, open.length))));
  return { fresh, newest: fresh.size ? GARAGE.reduce((last, c, i) => (fresh.has(c.id) ? i : last), 0) : null };
};

/** same scale for every drawing: the longest car fills the card */
export const drawSpan = LONGEST_CAR + 0.5;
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
  return `<div class="next-car"><span>PROSSIMA AUTO: ${g.next.name.toUpperCase()}</span><span class="bar"><span style="width:${Math.round((have / g.cost) * 100)}%"></span></span><span>${have} / ${g.cost} PUNTI</span></div>`;
};

/** sum of the best sectors saved for a track */
export const idealOf = (key: string): number | null => idealLap(SectorTimer.load(key)?.best);

/** a time from standstill as a card writes it: a dash for a speed the car never reaches */
export const seconds = (t: number, decimals = 1): string => (isNaN(t) ? '—' : `${t.toFixed(decimals)} S`);

/** the 100-0 braking distance as a card writes it: a dash for a car that never reaches 100 km/h */
export const braking = (p: CarPerformance): string => {
  const m = shownBrake100(p);
  return isNaN(m) ? '—' : `${m.toFixed(1)} M`;
};
