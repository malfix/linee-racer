import { t } from '../i18n';
import type { Racer } from '../opponents';
import { el } from './dom';
import type { Overlay } from './overlay';
import type { RaceLog } from './raceLog';
import { formatLap } from './records';
import type { RaceState } from './state';
import type { World } from './world';

/**
 * The story of the race, from the results: the places lap by lap with the
 * stops and the rain, and the player's laps one by one.
 */
const MINE = '#ffffff', RAIN = 'rgba(127,208,255,0.16)', GRID = 'rgba(255,255,255,0.14)', TEXT = 'rgba(255,255,255,0.75)';
/** px: between two places, above and under them, room for the names */
const ROW = 24, TOP = 14, FOOT = 18, NAMES = 92, LEFT = 26;
/** a longer race shows only the laps where something happened */
const ALL_LAPS = 12;

export interface RecapLap { lap: number; time: number; place: number; gained: number; gap: number; stop: boolean; rain: boolean; best: boolean }

/** the player's laps: time, place at the line and how it changed, gap to the leader there, what happened */
export function recapLaps<R extends Racer>(log: RaceLog<R>, racers: readonly R[], me: R, totalLaps: number): RecapLap[] {
  const laps: RecapLap[] = [];
  let before = log.placeAt(me, 0);
  for (let n = 1; n <= totalLaps; n++) {
    const time = log.lapTime(me, n), place = log.placeAt(me, n);
    if (time === null || place === null) break;
    const at = log.timeAt(me, n)!, first = Math.min(...racers.map((r) => log.timeAt(r, n) ?? Infinity));
    laps.push({
      lap: n, time, place, gained: (before ?? place) - place, gap: at - first, best: false,
      stop: log.stopsOf(me).some((p) => p > n - 1 && p <= n), rain: log.rainedOn(n),
    });
    before = place;
  }
  const best = Math.min(...laps.map((l) => l.time));
  for (const l of laps) l.best = l.time === best;
  return laps;
}

export function createRecapScreen(deps: { world: World; state: RaceState; overlay: Overlay }) {
  const { state, overlay } = deps;

  /** `back` opens the menu it was called from again */
  function open(back: () => void): void {
    const { field, log } = state;
    if (!field || !log) return;
    const me = field.player, all = recapLaps(log, field.racers, me, field.totalLaps);
    const shown = all.length <= ALL_LAPS ? all : all.filter((l) => l.gained || l.stop || l.best || l.lap === all.length);
    const canvas = el('canvas', 'analysis-chart') as HTMLCanvasElement;
    const table = el('table', 'specs results');
    const line = (cells: string[], tag: 'td' | 'th' = 'td') => { const r = el('tr'); for (const c of cells) r.append(el(tag, '', c)); return r; };
    table.append(line(['GIRO', 'TEMPO', 'POS', 'DAL PRIMO', 'NOTE'], 'th'), ...shown.map((l) => line([
      String(l.lap), formatLap(l.time) + (l.best ? ' ★' : ''),
      `P${l.place}${l.gained ? ` ${l.gained > 0 ? '▲' : '▼'}${Math.abs(l.gained)}` : ''}`,
      l.gap > 0.0005 ? `+${l.gap.toFixed(1)} S` : '—',
      [...(l.stop ? ['SOSTA'] : []), ...(l.rain ? ['PIOGGIA'] : [])].join(' · ') || '—',
    ])));
    const legend = ['■ SOSTA', ...(log.rain.length ? ['FONDO AZZURRO: PIOGGIA'] : [])].slice(field.service ? 0 : 1);
    overlay.showMenu('RIEPILOGO GARA', deps.world.trackEntry.name.toUpperCase(),
      [canvas, ...(legend.length ? [el('div', 'note', legend.join(' · '))] : []), table],
      [{ label: () => 'INDIETRO', select: back }], 'ESC / B INDIETRO', back);
    chart(canvas, log, field.racers, me, field.totalLaps);
  }

  return {
    /** there is a lap to tell about */
    get ready(): boolean { return !!state.log && !!state.field && state.log.lapTime(state.field.player, 1) !== null; },
    open,
  };
}

export type RecapScreen = ReturnType<typeof createRecapScreen>;

/** the places over the distance: a line for each car, in its colour, the player's over the others */
function chart(canvas: HTMLCanvasElement, log: RaceLog<Racer>, racers: readonly Racer[], me: Racer, laps: number): void {
  const height = TOP + ROW * (racers.length - 1) + TOP + FOOT;
  const width = Math.max(280, Math.min(760, innerWidth - 40)), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '10px ui-monospace, Menlo, monospace';
  g.textBaseline = 'middle';
  const x = (p: number) => LEFT + (p / laps) * (width - LEFT - NAMES), y = (place: number) => TOP + (place - 1) * ROW;
  const floor = height - FOOT;
  g.fillStyle = RAIN;
  for (const { from, to } of log.rain) g.fillRect(x(from), 0, x(to ?? laps) - x(from), floor);
  // the laps, as many as can be read, and the places
  const every = Math.max(1, Math.ceil(laps / 12));
  g.textAlign = 'center';
  for (let n = 0; n <= laps; n += every) {
    g.strokeStyle = GRID;
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x(n), 0); g.lineTo(x(n), floor); g.stroke();
    g.fillStyle = TEXT;
    g.fillText(n ? String(n) : t('VIA'), x(n), height - 7);
  }
  racers.forEach((_, k) => { g.fillStyle = TEXT; g.fillText(String(k + 1), 10, y(k + 1)); });
  // a short race is followed through its laps, a long one at the line
  const step = laps <= 3 ? 0.25 : laps <= 6 ? 0.5 : 1;
  for (const r of [...racers.filter((o) => o !== me), me]) {
    const color = r === me ? MINE : r.color === undefined ? '#8a8a8a' : `#${r.color.toString(16).padStart(6, '0')}`;
    const points: [number, number][] = [];
    for (let p = 0; p <= laps + 1e-6; p += step) {
      const place = log.placeAt(r, p);
      if (place === null) break;
      points.push([x(p), y(place)]);
    }
    if (!points.length) continue;
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = r === me ? 3 : 1.4;
    g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.stroke();
    for (const p of log.stopsOf(r)) {
      // (on the line as it is drawn: between the two points around the stop)
      const i = Math.min(points.length - 1, Math.floor(p / step)), j = Math.min(points.length - 1, i + 1), w = p / step - i;
      g.fillRect(x(p) - 4, points[i][1] + (points[j][1] - points[i][1]) * Math.min(1, w) - 4, 8, 8);
    }
    const [ex, ey] = points[points.length - 1];
    g.textAlign = 'left';
    g.fillText(r === me ? t('TU') : r.name, ex + 8, ey);
  }
}
