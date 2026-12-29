import { CHAMPION_BONUS, CHAMPIONSHIPS, classCars, eligibleCars, entrantsOf, pointsFor } from '../../championship/series';
import { loadChampionship, loadRecord } from '../../championship/save';
import { DIFFICULTIES } from '../../difficulty';
import { GARAGE, garageProgress, missingPoints } from '../../garage';
import { esc } from '../../util/html';
import { bestLine, calendars, roundLine, trackName } from '../championshipView';
import { rulesLine } from './raceRules';
import type { MenuContext } from '../context';

/** CAMPIONATO on the title, and the way back from a round: the championship in progress, the podium of one just finished, else the list */
export function openChampionship(ctx: MenuContext): void {
  const saved = loadChampionship();
  if (saved.kind === 'finished') ctx.go.championshipFinal();
  else if (saved.kind === 'running') ctx.go.championshipDetail(CHAMPIONSHIPS.findIndex((c) => c.id === saved.save.id));
  else ctx.go.championshipList();
}

// ---------------- championships: the five series, what each asks and what was done in it ----------------
export function openChampionshipList(ctx: MenuContext, start?: number): void {
  const { screen, items, setNav } = ctx;
  const { title, championshipDetail } = ctx.go;
  const saved = loadChampionship();
  const running = saved.kind === 'running' ? saved.save : null;
  const record = loadRecord();
  const prog = garageProgress();
  const cals = calendars(ctx);
  const missing = missingPoints(prog);
  const series = CHAMPIONSHIPS.map((def, i) => {
    const cars = classCars(i, GARAGE);
    const mine = eligibleCars(i, GARAGE, prog.open);
    const best = record.best[def.id];
    const state = running?.id === def.id ? `IN CORSO · ${roundLine(running)} · ${running.level.toUpperCase()}`
      : !mine.length ? `SERVE UN'AUTO DI QUESTA CLASSE · MANCANO ${missing.get(cars[0].id)} PUNTI`
      : best ? `MIGLIORE: ${bestLine(record, def.id)}` : `${def.rounds} GARE · DA CORRERE`;
    return { def, cars, mine, state, live: running?.id === def.id };
  });
  const info = (i: number): string => {
    const s = series[i];
    if (!s) return '';
    const cal = cals[i].map((key) => esc(trackName(ctx, key).toUpperCase())).join(' · ');
    return `
        <div class="mine-title">${s.def.name.toUpperCase()}</div>
        <div class="desc">${s.def.description}</div>
        <table class="specs">
          <tr><td>GARE</td><td>${cal}</td></tr>
          <tr><td>REGOLE</td><td>${rulesLine(s.def.rules)}${s.def.changeable ? ' · METEO VARIABILE' : ''}</td></tr>
          <tr><td>LA PIÙ LENTA</td><td>${s.cars[0].name.toUpperCase()}</td></tr>
          <tr><td>LA PIÙ VELOCE</td><td>${s.cars[s.cars.length - 1].name.toUpperCase()}</td></tr>
          <tr><td>SBLOCCATE</td><td>${s.mine.length} / ${s.cars.length}</td></tr>
          <tr><td>MIGLIOR PIAZZAMENTO</td><td>${bestLine(record, s.def.id)}</td></tr>
          <tr><td>PUNTI A GARA</td><td>${pointsFor(entrantsOf(s.def.rules)).join(' · ')}</td></tr>
          <tr><td>PREMIO AL CAMPIONE</td><td>${DIFFICULTIES.map((l) => `+${CHAMPION_BONUS[l]}`).join(' · ')} PUNTI GARAGE</td></tr>
        </table>`;
  };
  const el = screen(`
      <div class="heading">CAMPIONATO <span class="count">CONCLUSI ${record.completed} · VINTI ${record.won}</span></div>
      ${saved.kind === 'future' ? '<div class="note news">C’È UN CAMPIONATO SALVATO DA UNA VERSIONE PIÙ NUOVA DEL GIOCO: INIZIANDONE UNO QUI LO SOSTITUISCI</div>' : ''}
      <div class="mode-cols champ"><div class="mode-left">
      <div class="list wide">
        ${series.map((s) => `<div class="item" data-item>${s.def.name.toUpperCase()}<span class="sub-line${s.live ? ' news' : ''}">${s.state}</span></div>`).join('')}
        <div class="item" data-item>INDIETRO</div>
      </div>
      </div>
      <div class="mine mode-data champ-info" id="champ-info"></div></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const its = items(el);
  const back = () => title(2);
  setNav(
    [
      ...series.map((s, i) => ({
        el: its[i],
        select: () => {
          // a class with no open car: the entry's own line says how far it is, and answers
          if (!s.mine.length && !s.live) {
            const line = its[i].querySelector<HTMLElement>('.sub-line');
            if (line) { line.classList.remove('nudge'); void line.offsetWidth; line.classList.add('nudge'); }
            return;
          }
          championshipDetail(i);
        },
      })),
      { el: its[series.length], select: back },
    ],
    {
      back,
      start: start !== undefined && start >= 0 ? start : 0,
      onFocus: (k) => { el.querySelector('#champ-info')!.innerHTML = info(k); },
    },
  );
}
