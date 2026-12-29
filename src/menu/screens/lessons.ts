import { carInfo } from '../../carIndex';
import { DRIVERS } from '../../drivers';
import { LESSONS, limitOf, loadLessons, medalOf, MEDALS } from '../../lessons';
import { formatLap } from '../../race/records';
import { trackByKey } from '../../tracks';
import { esc } from '../../util/html';
import { lastDriver } from '../lastChoice';
import { startSession } from '../launch';
import type { MenuContext } from '../context';

const GOAL = { tempo: 'ARRIVA IN FONDO IN TEMPO', stop: 'FERMATI NEL RIQUADRO', sorpasso: 'ARRIVA DAVANTI' } as const;

/** its line on the title screen */
export function lessonsLine(): string {
  const best = loadLessons(), won = LESSONS.filter((l) => medalOf(l, best[l.id])).length;
  return won ? `MEDAGLIE ${won} / ${LESSONS.length}` : 'FRENATA · TRAIETTORIA · SCIA · PIOGGIA';
}

// ---------------- the driving lessons: what each teaches, the times of the medals, what was done ----------------
export function openLessons(ctx: MenuContext, start?: number): void {
  const { screen, items, setNav } = ctx;
  const best = loadLessons();
  const row = (a: string, b: string) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const info = (i: number): string => {
    const l = LESSONS[i];
    if (!l) return '';
    return `
        <div class="mine-title">${l.name.toUpperCase()}</div>
        <div class="desc">${l.about}</div>
        <table class="specs">
          ${row('OBIETTIVO', GOAL[l.goal])}${row('PISTA', esc(trackByKey(l.track).name.toUpperCase()))}${row('AUTO', esc((carInfo(l.car)?.name ?? l.car).toUpperCase()))}
          ${MEDALS.map((m) => row(m.toUpperCase(), Number.isFinite(limitOf(l, m)) ? formatLap(limitOf(l, m)) : 'DAVANTI AL TRAGUARDO')).join('')}
          ${row('IL TUO MIGLIORE', best[l.id] ? formatLap(best[l.id]) : '—')}
        </table>
        <div class="note">AUTO IN PRESTITO: SI VINCONO MEDAGLIE, NON PUNTI GARAGE NÉ RECORD</div>`;
  };
  // the first one without a medal is where to go on
  const next = LESSONS.findIndex((l) => !medalOf(l, best[l.id]));
  const el = screen(`
      <div class="heading">LEZIONI DI GUIDA <span class="count">MEDAGLIE ${LESSONS.filter((l) => medalOf(l, best[l.id])).length} / ${LESSONS.length}</span></div>
      <div class="mode-cols champ"><div class="mode-left">
      <div class="list wide">
        ${LESSONS.map((l, i) => {
          const medal = medalOf(l, best[l.id]);
          return `<div class="item" data-item>${i + 1} · ${l.name.toUpperCase()}<span class="sub-line${medal ? ' news' : ''}">${medal ? medal.toUpperCase() : best[l.id] ? 'SENZA MEDAGLIA' : 'DA FARE'}</span></div>`;
        }).join('')}
        <div class="item" data-item>INDIETRO</div>
      </div></div>
      <div class="mine mode-data champ-info" id="lesson-info"></div></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const its = items(el), back = () => ctx.go.title(4);
  setNav(
    [
      ...LESSONS.map((l, i) => ({ el: its[i], select: () => startSession(trackByKey(l.track), { id: l.car }, DRIVERS[lastDriver()], 0, { lezione: l.id }) })),
      { el: its[LESSONS.length], select: back },
    ],
    { back, start: start ?? Math.max(0, next), onFocus: (k) => { el.querySelector('#lesson-info')!.innerHTML = info(k); } },
  );
}
