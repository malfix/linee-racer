import { carInfo } from '../../carIndex';
import { dailyOf, dateKey, loadDaily, streakNow, type Daily } from '../../daily';
import { DIFFICULTIES } from '../../difficulty';
import { DRIVERS } from '../../drivers';
import { GARAGE, garageProgress } from '../../garage';
import { formatLap } from '../../race/records';
import { loadSetup, saveSetup } from '../../setup';
import { trackKm } from '../../trackKm';
import { trackByKey, TRACKS } from '../../tracks';
import { esc } from '../../util/html';
import { carDrawing } from '../carDrawing';
import { lastDriver } from '../lastChoice';
import { startSession } from '../launch';
import { sanitizeSetup } from '../safe';
import { rulesLine } from './raceRules';
import { drawSpan } from './shared';
import type { MenuContext } from '../context';

export const today = (): string => dateKey(new Date());
export const todaysRace = (date = today()): Daily => dailyOf(date, TRACKS.map((t) => ({ key: t.key, km: trackKm(t.data) })), GARAGE)!;

/** its line on the title screen */
export function dailyLine(): string {
  const day = todaysRace();
  const best = Object.values(loadDaily().date === day.date ? loadDaily().best : {}).sort((a, b) => a.pos - b.pos)[0];
  return `${trackByKey(day.track).name} · ${carInfo(day.car)?.name ?? day.car}${best ? ` · P${best.pos}` : ''}`;
}

// ---------------- the race of the day: what it is, the driver and the difficulty, what has been done today ----------------
export function openDaily(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav } = ctx;
  const day = todaysRace();
  const track = trackByKey(day.track), car = carInfo(day.car)!;
  const setup = sanitizeSetup(loadSetup());
  const saved = loadDaily();
  const done = saved.date === day.date ? saved.best : {};
  let driver = lastDriver();
  const lent = !garageProgress().open.has(car.id);
  const line = (a: string, b: string) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const streak = streakNow(saved, day.date);
  const [year, month, date] = day.date.split('-').map(Number);
  const el = screen(`
      <div class="heading">GARA DEL GIORNO <span class="count">${date}/${month}/${year}</span></div>
      <div class="car-hero">${carDrawing(car.id, drawSpan)}</div>
      <div class="mode-cols champ"><div class="mode-left">
      <div class="list wide">
        <div class="item primary" data-item>VIA<span class="sub-line">${esc(track.name)} · ${esc(car.name)} · ${day.laps} ${day.laps === 1 ? 'GIRO' : 'GIRI'}</span></div>
        <div class="item setup-row" data-item><span class="label">PILOTA</span><span class="value"><span data-arrow="left">◀</span><span class="v">${DRIVERS[driver].short}</span><span data-arrow="right">▶</span></span></div>
        <div class="item setup-row" data-item><span class="label">DIFFICOLTÀ</span><span class="value"><span data-arrow="left">◀</span><span class="v">${setup.difficulty.toUpperCase()}</span><span data-arrow="right">▶</span></span></div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="garage-progress">
      <div class="note">UNA GARA AL GIORNO, LA STESSA PER TUTTI: PISTA, AUTO, METEO, REGOLE E AVVERSARI. SI PUÒ RIFARE FINO A MEZZANOTTE.</div>
      ${lent ? '<div class="note">AUTO IN PRESTITO: IL RISULTATO CONTA, I PUNTI GARAGE E I RECORD NO</div>' : ''}
      </div></div>
      <div class="mine mode-data champ-info">
        <table class="specs">
          ${line('PISTA', esc(track.name))}${line('AUTO', esc(car.name))}${line('METEO', day.changeable ? 'VARIABILE' : day.rain ? 'PIOGGIA' : 'ASCIUTTO')}${line('ORA', day.night ? 'NOTTE' : 'GIORNO')}
        </table>
        <div class="note">${rulesLine(day.rules)}</div>
        <div class="mine-title cond-title">OGGI</div>
        <table class="specs">${DIFFICULTIES.map((d) => line(d.toUpperCase(), done[d] ? `P${done[d]!.pos} · ${formatLap(done[d]!.time)}` : '—')).join('')}</table>
        <div class="mine-title cond-title">GIORNI</div>
        <table class="specs">${line('DI FILA', String(streak))}${line('RECORD', String(saved.longest))}${line('IN TUTTO', String(saved.days))}</table>
      </div></div>
      <div class="hint">↑↓ SCEGLI · ◀ ▶ CAMBIA · ESC / B INDIETRO</div>`);
  const [go, who, level, backItem] = items(el);
  const back = () => ctx.go.title(3);
  const pickDriver = (d: number) => { driver = (driver + d + DRIVERS.length) % DRIVERS.length; who.querySelector('.v')!.textContent = DRIVERS[driver].short; };
  const pickLevel = (d: number) => {
    setup.difficulty = DIFFICULTIES[(DIFFICULTIES.indexOf(setup.difficulty) + d + DIFFICULTIES.length) % DIFFICULTIES.length];
    level.querySelector('.v')!.textContent = setup.difficulty.toUpperCase();
    saveSetup(setup);
  };
  setNav(
    [
      // (a page left open over midnight starts the race of the day it shows: src/daily.ts takes it until the next one)
      { el: go, select: () => startSession(track, car, DRIVERS[driver], day.laps, { giorno: day.date, difficolta: setup.difficulty }) },
      { el: who, left: () => pickDriver(-1), right: () => pickDriver(1), select: () => pickDriver(1) },
      { el: level, left: () => pickLevel(-1), right: () => pickLevel(1), select: () => pickLevel(1) },
      { el: backItem, select: back },
    ],
    { back, start },
  );
}
