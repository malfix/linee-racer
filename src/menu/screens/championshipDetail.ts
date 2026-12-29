import { loadedLaps, loadLaps } from '../../carFiles';
import { carInfo } from '../../carIndex';
import { CHAMPION_BONUS, CHAMPIONSHIPS, classCars, eligibleCars, entrantsOf, pointsFor, RESTART_RULE, roundsFor } from '../../championship/series';
import { abandonChampionship, loadChampionship, loadRecord, newChampionship, prizeOpen, saveChampionship, type ChampionshipSave } from '../../championship/save';
import { DRIVERS } from '../../drivers';
import { GARAGE, garageProgress } from '../../garage';
import { DIFFICULTIES as LEVELS } from '../../difficulty';
import { raceMinutes } from '../../race/formats';
import type { RaceRules } from '../../raceRules';
import { lastCarId, loadSetup } from '../../setup';
import { esc } from '../../util/html';
import { calendarHtml, calendars, championshipOf, roundLine, standingsHtml, trackName } from '../championshipView';
import { lastDriver } from '../lastChoice';
import { startRound } from '../launch';
import { sanitizeSetup } from '../safe';
import { PAGE, pageStep } from '../nav';
import { rulesLine } from './raceRules';
import type { MenuContext } from '../context';

const lapsText = (n: number) => `${n} ${n === 1 ? 'GIRO' : 'GIRI'}`;
/** the rules of a championship, in the lines the player reads before entering it */
const rulesHtml = (rules: RaceRules): string => `
        <div class="note news">${rulesLine(rules)}</div>
        <div class="note">AVVERSARI E LORO AUTO SONO GLI STESSI PER TUTTE LE GARE</div>
        ${rules.lineup === 'multiclasse' ? '<div class="note">I PUNTI SI DANNO NELLA TUA CLASSE: LE ALTRE AUTO CORRONO E BASTA</div>' : ''}
        <div class="note">AUTO, PILOTA E DIFFICOLTÀ RESTANO QUELLI SCELTI ALL'INIZIO</div>
        <div class="note">${RESTART_RULE}</div>`;

// ---------------- a championship: enter it, or go on with the one in progress ----------------
export function openChampionshipDetail(ctx: MenuContext, index: number, start = 0): void {
  const def = CHAMPIONSHIPS[index] ?? CHAMPIONSHIPS[0];
  const saved = loadChampionship();
  const running = saved.kind === 'running' ? saved.save : null;
  if (running && running.id === def.id) openRunning(ctx, index, running, start);
  else openEntry(ctx, CHAMPIONSHIPS.indexOf(def), running, start);
}

/** the championship in progress: the table, the calendar, the next round, the way out */
function openRunning(ctx: MenuContext, index: number, save: ChampionshipSave, start: number): void {
  const { screen, items, setNav } = ctx;
  const { championshipList } = ctx.go;
  const def = championshipOf(save);
  const next = save.rounds[save.results.length];
  const car = carInfo(save.car);
  const done = save.results.length;
  const after = done === 1 ? `CLASSIFICA DOPO ${done} GARA` : `CLASSIFICA DOPO ${done} GARE`;
  const el = screen(`
      <div class="heading">${def.name.toUpperCase()} <span class="count">${roundLine(save)} · ${save.level.toUpperCase()}</span></div>
      <div class="mode-cols champ"><div class="mode-left">
      <div class="list wide">
        <div class="item primary" data-item>${roundLine(save)} · ${esc(trackName(ctx, next.track).toUpperCase())}<span class="sub-line">${lapsText(next.laps)} · ${esc(car?.name ?? save.car)} · ${esc(DRIVERS.find((d) => d.id === save.driver)?.short ?? '')}</span></div>
        <div class="item" data-item id="champ-quit">ABBANDONA IL CAMPIONATO</div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="garage-progress">${rulesHtml(save.rules)}</div>
      </div>
      <div class="mine mode-data champ-info">
        <div class="mine-title">${after}</div>
        ${standingsHtml(save)}
        <div class="mine-title cond-title">CALENDARIO</div>
        ${calendarHtml(ctx, save)}
      </div></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const [go, quit, backItem] = items(el);
  const back = () => championshipList(index);
  // giving up is asked twice: the first press says what is lost and what is not
  let sure = false;
  setNav(
    [
      { el: go, select: () => startRound(save, (key) => trackName(ctx, key)) },
      { el: quit, select: () => {
        if (!sure) { sure = true; quit.textContent = 'CONFERMA: ABBANDONA (I PUNTI GARAGE RESTANO)'; return; }
        abandonChampionship();
        championshipList(index);
      } },
      { el: backItem, select: back },
    ],
    { back, start, onFocus: (k) => { if (k !== 1 && sure) { sure = false; quit.textContent = 'ABBANDONA IL CAMPIONATO'; } } },
  );
}

/** a championship to enter: the car of its class, the driver and the difficulty, then the first round */
function openEntry(ctx: MenuContext, index: number, other: ChampionshipSave | null, start: number): void {
  const { screen, items, setNav, toast } = ctx;
  const { championshipList } = ctx.go;
  const def = CHAMPIONSHIPS[index];
  const calendar = calendars(ctx)[index];
  const record = loadRecord();
  const cars = eligibleCars(index, GARAGE, garageProgress().open);
  if (!cars.length) { championshipList(index); return; } // reached by a link: the list says what is missing
  const classSize = classCars(index, GARAGE).length;
  // what the player last drove, where it can be entered; else the fastest open car of the class
  const lastCar = cars.findIndex((c) => c.id === lastCarId());
  const pick = { car: lastCar >= 0 ? lastCar : cars.length - 1, driver: lastDriver(), level: sanitizeSetup(loadSetup()).difficulty };
  const step = (n: number, d: number, size: number) => (n + d + size) % size;
  const rows: { label: string; value: () => string; change: (d: number) => void; page?: (d: -1 | 1) => void }[] = [
    { label: 'AUTO', value: () => cars[pick.car].name.toUpperCase(), change: (d) => { pick.car = step(pick.car, d, cars.length); },
      ...(cars.length > PAGE && { page: (d) => { pick.car = pageStep(pick.car, d, cars.length); } }) },
    { label: 'PILOTA', value: () => DRIVERS[pick.driver].short, change: (d) => { pick.driver = step(pick.driver, d, DRIVERS.length); } },
    { label: 'DIFFICOLTÀ', value: () => pick.level.toUpperCase(), change: (d) => { pick.level = LEVELS[step(LEVELS.indexOf(pick.level), d, LEVELS.length)]; } },
  ];
  /** the lap table could not be had */
  let missed = false;
  /** the rounds as they would be driven with the car chosen: laps and minutes follow its pace */
  const plan = (): string => {
    const car = cars[pick.car], laps = loadedLaps();
    if (!laps) return `<div class="mine-title">CALENDARIO · ${car.name.toUpperCase()}</div><div class="desc" role="status">${missed ? 'Tempi delle auto non scaricati: controlla la connessione e riprova con INIZIA.' : 'Scarico i tempi delle auto…'}</div>`;
    const rounds = roundsFor(calendar, (track) => laps.lap(car.id, track)?.lap, def);
    const lines = rounds.map((r, i) => {
      const min = raceMinutes(r.laps, laps.lap(car.id, r.track)?.lap);
      return `<tr><td>${i + 1} · ${esc(trackName(ctx, r.track).toUpperCase())}${r.changeable ? ' · METEO VARIABILE' : ''}</td><td>${lapsText(r.laps)}${min === null ? '' : ` · CIRCA ${min} MIN`}</td></tr>`;
    }).join('');
    const prize = prizeOpen(record, def.id, pick.level)
      ? `PREMIO AL CAMPIONE A ${pick.level.toUpperCase()}: +${CHAMPION_BONUS[pick.level]} PUNTI GARAGE`
      : `PREMIO A ${pick.level.toUpperCase()} GIÀ VINTO: LE GARE PAGANO COME SEMPRE`;
    return `
        <div class="mine-title">CALENDARIO · ${car.name.toUpperCase()}</div>
        <table class="specs calendar">${lines}</table>
        <div class="garage-progress">
          <div class="note">PUNTI A GARA: ${pointsFor(entrantsOf(def.rules)).join(' · ')} · AUTO DELLA CLASSE SBLOCCATE: ${cars.length} / ${classSize}</div>
          <div class="note">${prize}</div>
        </div>`;
  };
  const begin = other ? `ABBANDONA ${championshipOf(other).name.toUpperCase()} E INIZIA` : 'INIZIA IL CAMPIONATO';
  const el = screen(`
      <div class="heading">${def.name.toUpperCase()} <span class="count">${def.rounds} GARE</span></div>
      <div class="mode-cols champ"><div class="mode-left">
      <div class="desc">${def.description}</div>
      <div class="list wide">
        <div class="item primary" data-item>${begin}</div>
        ${rows.map((r) => `<div class="item setup-row" data-item><span class="label">${r.label}</span><span class="value">${r.page ? `<span class="ten" data-arrow="-1">◀${PAGE}</span>` : ''}<span data-arrow="left">◀</span><span class="v">${r.value()}</span><span data-arrow="right">▶</span>${r.page ? `<span class="ten" data-arrow="1">${PAGE}▶</span>` : ''}</span></div>`).join('')}
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="garage-progress">${rulesHtml(def.rules)}</div>
      </div>
      <div class="mine mode-data champ-info" id="champ-plan">${plan()}</div></div>
      <div class="hint">↑↓ VOCE · ◀ ▶ CAMBIA · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const its = items(el);
  const back = () => championshipList(index);
  const redraw = () => { el.querySelector('#champ-plan')!.innerHTML = plan(); };
  // how long the rounds are depends on the lap table: without it nothing is entered
  const needLaps = (then: () => void) => {
    loadLaps().then(() => { if (el.isConnected) { redraw(); then(); } }, () => { missed = true; if (el.isConnected) redraw(); });
  };
  const enter = () => {
    const car = cars[pick.car], laps = loadedLaps();
    if (!laps) { needLaps(enter); return; }
    const save = newChampionship({
      id: def.id, level: pick.level, car: car.id, driver: DRIVERS[pick.driver].id, rules: def.rules, rounds: roundsFor(calendar, (track) => laps.lap(car.id, track)?.lap, def),
      seed: Math.floor(Math.random() * 0x100000000),
    });
    // a championship that cannot be saved cannot be driven: every round is entered in the save
    if (!saveChampionship(save)) { toast('memoria piena: campionato non salvato'); return; }
    startRound(save, (key) => trackName(ctx, key));
  };
  setNav(
    [
      { el: its[0], select: enter },
      ...rows.map((r, i) => {
        const row = its[1 + i];
        const after = () => { row.querySelector('.v')!.textContent = r.value(); redraw(); };
        const change = (d: number) => { r.change(d); after(); };
        const { page } = r;
        const ten = page && ((d: -1 | 1) => { page(d); after(); });
        row.querySelectorAll<HTMLElement>('.ten').forEach((b) => b.addEventListener('click', () => ten?.(b.dataset.arrow === '1' ? 1 : -1)));
        return { el: row, left: () => change(-1), right: () => change(1), select: () => change(1), page: ten };
      }),
      { el: its[1 + rows.length], select: back },
    ],
    { back, start },
  );
  if (!loadedLaps()) needLaps(() => {});
}
