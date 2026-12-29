import { buildCalendars, CHAMPIONSHIPS, roundPoints, type Championship } from '../championship/series';
import { tableOf, type ChampionshipRecord, type ChampionshipSave, type SavedChampionship } from '../championship/save';
import { PLAYER } from '../championship/standings';
import { DIFFICULTIES } from '../difficulty';
import { driverById } from '../drivers';
import { esc } from '../util/html';
import type { MenuContext } from './context';

/** What the championship screens (src/menu/screens/championship*.ts) and the title read and draw in the same way. */

/** the circuits of each championship, in the order they are raced, from the circuits the menu has built */
export function calendars(ctx: MenuContext): string[][] {
  return buildCalendars(ctx.tracks.filter((t) => !t.entry.custom).map((t) => ({
    key: t.entry.key, length: t.geo.length, corners: t.geo.corners, avgWidth: t.geo.avgWidth, walls: t.geo.walls,
  })));
}

/** the name of a circuit as the menu shows it */
export const trackName = (ctx: MenuContext, key: string): string => ctx.tracks.find((t) => t.entry.key === key)?.entry.name ?? key;

/** a driver in the table: the player is "TU" with their driver's name */
export const entrantName = (save: ChampionshipSave, who: string): string =>
  (who === PLAYER ? `TU · ${driverById(save.driver).short}` : driverById(who).short);

/** the championship of a save */
export const championshipOf = (save: ChampionshipSave): Championship => CHAMPIONSHIPS.find((c) => c.id === save.id) ?? CHAMPIONSHIPS[0];

/** "GARA 2 / 4": the round a championship in progress is at */
export const roundLine = (save: ChampionshipSave): string => `GARA ${Math.min(save.results.length + 1, save.rounds.length)} / ${save.rounds.length}`;

/** the line under CAMPIONATO on the title: the one in progress, the one just finished, or what there is to win */
export function titleLine(saved: SavedChampionship, record: ChampionshipRecord): { text: string; news: boolean } {
  if (saved.kind === 'running') {
    const s = saved.save;
    return { text: `${championshipOf(s).name.toUpperCase()} · ${roundLine(s)} · ${s.level.toUpperCase()}`, news: false };
  }
  if (saved.kind === 'finished') return { text: `${championshipOf(saved.save).name.toUpperCase()} · CONCLUSO: VEDI IL PODIO`, news: true };
  const rounds = CHAMPIONSHIPS.reduce((sum, c) => sum + c.rounds, 0);
  return { text: `${CHAMPIONSHIPS.length} CAMPIONATI · ${rounds} GARE · VINTI ${record.won}`, news: false };
}

/** the table of a championship: place, driver, points, gap to the leader, and the place in each round driven */
export function standingsHtml(save: ChampionshipSave): string {
  const rows = tableOf(save).map((row) => `
      <tr class="${row.who === PLAYER ? 'me' : ''}"><td>${row.pos}</td><td>${esc(entrantName(save, row.who))}</td><td>${row.points}</td>
      <td>${row.gap > 0 ? `−${row.gap}` : '—'}</td><td>${row.places.map((p) => `P${p}`).join(' ') || '—'}</td></tr>`).join('');
  return `<table class="specs results standings"><tr><th>POS</th><th>PILOTA</th><th>PUNTI</th><th>DISTACCO</th><th>GARE</th></tr>${rows}</table>`;
}

/** the calendar of a championship in progress: each round with the player's place and points, or what is still to drive */
export function calendarHtml(ctx: MenuContext, save: ChampionshipSave): string {
  const rows = save.rounds.map((r, i) => {
    const order = save.results[i];
    const place = order ? order.indexOf(PLAYER) + 1 : 0;
    const what = place ? `P${place} · +${roundPoints(place, order.length)}` : i === save.results.length ? 'PROSSIMA' : '—';
    return `<tr><td>${i + 1} · ${esc(trackName(ctx, r.track).toUpperCase())}${r.changeable ? ' · METEO VARIABILE' : ''}</td><td>${r.laps} ${r.laps === 1 ? 'GIRO' : 'GIRI'}</td><td>${what}</td></tr>`;
  }).join('');
  return `<table class="specs calendar">${rows}</table>`;
}

/** the best final place in a championship, difficulty by difficulty: "FACILE P1 · MEDIO — · DIFFICILE — · ESPERTO —" */
export function bestLine(record: ChampionshipRecord, id: string): string {
  const best = record.best[id] ?? {};
  return DIFFICULTIES.map((l) => `${l.toUpperCase()} ${best[l] ? `P${best[l]}` : '—'}`).join(' · ');
}
