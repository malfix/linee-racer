import { loadCar, loadedCar } from '../../carFiles';
import { CAR_CATEGORIES, garageRank, type CarInfo } from '../../carIndex';
import type { CarEntry } from '../../cars';
import { CAR_COST, completedCars, GARAGE, GARAGE_SEEN, garageProgress, missingPoints, raceMultiplier } from '../../garage';
import { carRecord } from '../../carData';
import { SCORE_NAMES, type CarScores } from '../../carScores';
import { carDescription, carTagline } from '../../i18n';
import { GARAGE_TRACKS } from '../../tracks';
import { saveLastCarId } from '../../setup';
import { loadLineModel } from '../../render/lineModels';
import { esc } from '../../util/html';
import { carDrawing } from '../carDrawing';
import { markGarageSeen } from '../garageNews';
import { carStart } from '../lastChoice';
import { PAGE, pageStep } from '../nav';
import { bar, drawSpan, fmtLap, garageNews, progressHtml, seconds } from './shared';
import type { MenuContext } from '../context';

// ---------------- car selection ----------------
/** the card of a car under its title and its lock */
function cardBody(c: CarEntry, info: CarInfo): string {
  const rec = carRecord(c);
  const p = rec.perf;
  const credit = c.data.credit;
  const r = c.real;
  const cv = p.powerKw * 1.36;
  const ranks = GARAGE_TRACKS.map((t) => {
    const rank = garageRank(info, t.key as keyof CarInfo['laps']);
    const lap = rec.laps[t.key];
    return `<tr><td>${t.name.toUpperCase()}</td><td>${fmtLap(lap?.lap)}${lap && !lap.clean ? '*' : ''}${rank ? ` · ${rank.place}°/${rank.of}` : ''}</td></tr>`;
  }).join('');
  const real = (sim: string, decl: string) => `${sim} <span class="decl">(${decl})</span>`;
  const scores = (Object.keys(SCORE_NAMES) as (keyof CarScores)[])
    .map((k) => `<tr><td>${SCORE_NAMES[k].toUpperCase()}</td><td>${bar(rec.scores[k])}</td></tr>`).join('');
  return `
        <div class="sub">${carTagline(c)}</div>
        <div class="car-draw">${carDrawing(c.id, drawSpan)}</div>
        <div class="desc">${carDescription(c)}</div>
        <div class="car-cols">
          <table class="specs">
            <tr><td>MOTORE</td><td>${r.engine.desc.toUpperCase()}</td></tr>
            <tr><td>POTENZA</td><td>${real(`${cv.toFixed(0)} CV @ ${p.powerRpm}`, `${r.engine.declaredCv ?? r.engine.cv} CV${r.engine.gross ? ' LORDI' : ''}`)}</td></tr>
            <tr><td>COPPIA</td><td>${p.torqueNm.toFixed(0)} NM @ ${p.torqueRpm}</td></tr>
            <tr><td>PESO</td><td>${real(`${p.massKg.toFixed(0)} KG`, `${r.massKg} DICH.`)} · ${p.frontWeight.toFixed(0)}% ANT</td></tr>
            <tr><td>CAMBIO</td><td>${p.gears === 1 ? 'MONOMARCIA' : `${p.gears} MARCE ${r.gearbox.type.toUpperCase()}`}</td></tr>
            <tr><td>GOMME</td><td>${r.tyres.front === r.tyres.rear ? r.tyres.front : `${r.tyres.front} · ${r.tyres.rear}`}</td></tr>
            <tr><td>AIUTI DI SERIE</td><td>${[c.aids.abs ? 'ABS' : '', c.aids.tc ? 'TC' : ''].filter(Boolean).join(' + ') || 'NESSUNO'}</td></tr>
            <tr><td>0-100 KM/H</td><td>${real(seconds(p.zeroTo100), r.real.zeroTo100 === null ? '—' : `${r.real.zeroTo100} S`)}</td></tr>
            <tr><td>VELOCITÀ MAX</td><td>${real(`${p.topSpeed.toFixed(0)} KM/H`, r.real.vmaxEstimated ? '—' : `${r.real.vmax}`)}</td></tr>
            <tr><td>FRENATA 100-0</td><td>${p.brake100.toFixed(1)} M</td></tr>
            <tr><td>TENUTA</td><td>${p.lateralG.toFixed(2)} G · ${p.lateralFastG.toFixed(2)} G A ${p.fastSpeed.toFixed(0)}</td></tr>
          </table>
          <div class="col">
            <table class="specs scores">${scores}</table>
            <div class="mine-title">GIRO IA (PILOTA AUTOMATICO)</div>
            <table class="specs">${ranks}</table>
          </div>
        </div>
        <div class="note">simulati · <span class="decl">(dichiarati)</span> · punteggi misurati dalla fisica</div>${credit ? `<div class="note"><span>disegno dal modello 3D di</span> <span translate="no">${esc(credit.author)} · ${esc(credit.licence)}</span> · <span>modificato</span></div>` : ''}`;
}

/** the garage rule, in one line */
const GARAGE_RULE = `Ogni ${CAR_COST} punti si apre un'auto: 1 km di giro valido vale 1 punto, in gara fino a ${raceMultiplier(1, 'esperto')}, secondo arrivo e difficoltà.`;

/** what the garage can be narrowed to: everything, the cars that can be driven, a category */
const GROUPS: readonly { name: string; has: (c: CarInfo, open: ReadonlySet<string>) => boolean }[] = [
  { name: 'Tutte', has: () => true },
  { name: 'Sbloccate', has: (c, open) => open.has(c.id) },
  ...CAR_CATEGORIES.map(({ key, name }) => ({ name, has: (c: CarInfo) => c.category === key })),
];

/** a card passed over while looking for another does not download its car */
const REST_MS = 90;

export function openCarSelect(ctx: MenuContext, ti: number, start?: number): void {
  // cars opened since the last visit: the garage opens on the fastest of them and tags them, once
  const prog = garageProgress();
  const news = garageNews(prog);
  markGarageSeen(GARAGE_SEEN, prog.open.size);
  showGarage(ctx, ti, 0, Math.max(0, Math.min(GARAGE.length - 1, start ?? news.newest ?? carStart())), news.fresh);
}

/** the cars of a group, open at `at` (a place in the whole garage) or at the car nearest in pace */
function showGarage(ctx: MenuContext, ti: number, group: number, at: number, fresh: ReadonlySet<string>): void {
  const { screen, items, setNav, bindCarousel, withCar, nav } = ctx;
  const { driverSelect, trackSelect } = ctx.go;
  // the garage, slowest to fastest, one for every track; locked cars are shown, not selectable
  const t = ctx.tracks[ti].entry;
  const done = completedCars(t.key);
  const prog = garageProgress();
  const open = prog.open;
  const where = esc(t.name.toUpperCase());
  const missing = missingPoints(prog);
  const shown = GARAGE.map((c, i) => ({ c, i })).filter(({ c }) => GROUPS[group].has(c, open));
  const cards = shown.map(({ c, i }) => {
    const lock = !open.has(c.id)
      ? `<div class="lock">${c === prog.next ? 'PROSSIMA AUTO' : 'BLOCCATA'} · MANCANO ${missing.get(c.id)} PUNTI</div>`
      : fresh.has(c.id) ? '<div class="lock new">NUOVA · APPENA SBLOCCATA</div>'
      : done.has(c.id) ? `<div class="lock done">GIRO COMPLETATO A ${where} ✓</div>` : '';
    return `
      <div class="card car-card${open.has(c.id) ? '' : ' locked'}" data-item>
        <div class="card-title"><span class="pos">${i + 1}</span>${c.name}</div>${lock}
        <div class="card-body"></div>
      </div>`;
  }).join('');
  const el = screen(`
      <div class="heading">SCEGLI L'AUTO <span class="count">DALLA PIÙ LENTA ALLA PIÙ VELOCE · ${open.size} / ${GARAGE.length} SBLOCCATE</span></div>
      <div class="pager">
        <span data-page="-1">◀ ${PAGE}</span><span data-group="-1">▲</span>
        <span class="pager-at"><span>${GROUPS[group].name.toUpperCase()}</span> · <span id="car-count"></span></span>
        <span data-group="1">▼</span><span data-page="1">${PAGE} ▶</span>
      </div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="garage-progress">${progressHtml(prog)}<div class="note">${GARAGE_RULE}</div></div>
      <div class="hint">◀ ▶ AUTO · ▲ ▼ CATEGORIA · PAG ▲ ▼ / LB RB ${PAGE} AUTO · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  bindCarousel(el);
  const list = items(el);
  const bodies = list.map((card) => card.querySelector<HTMLElement>('.card-body')!);

  /** what a card says, with its car or without */
  const fill = (k: number, instead: string): void => {
    const info = shown[k].c, car = loadedCar(info.id);
    if (car && bodies[k].dataset.car) return;
    if (car) bodies[k].dataset.car = info.id;
    bodies[k].innerHTML = car ? cardBody(car, info)
      : `<div class="sub">${info.year}</div><div class="car-draw">${carDrawing(info.id, drawSpan)}</div><div class="desc" role="status">${instead}</div>`;
  };
  let rest = 0;
  const load = (k: number): void => {
    fill(k, 'Scarico la scheda…');
    loadCar(shown[k].c.id).then(() => {
      if (!el.isConnected) return;
      fill(k, '');
      // the cards beside it, ready for the next step
      for (const n of [k + 1, k - 1]) {
        const next = shown[(n + shown.length) % shown.length].c.id;
        void loadCar(next).catch(() => { /* said when it is shown */ });
        void loadLineModel(next);
      }
    }, () => { if (el.isConnected) fill(k, 'Scheda non scaricata: controlla la connessione e riprova con INVIO o un tocco, o ricarica la pagina.'); });
  };
  const show = (k: number): void => {
    clearTimeout(rest);
    if (loadedCar(shown[k].c.id)) load(k);
    else { bodies[k].innerHTML = `<div class="sub">${shown[k].c.year}</div>`; rest = window.setTimeout(() => load(k), REST_MS); }
    el.querySelector('#car-count')!.textContent = `${k + 1} / ${shown.length}`;
  };

  const regroup = (d: number): void => {
    showGarage(ctx, ti, (group + d + GROUPS.length) % GROUPS.length, shown[nav.index].i, fresh);
    nav.ready(); // the same screen with other cars: the next press counts at once
  };
  const page = (d: -1 | 1): void => nav.focus(pageStep(nav.index, d, shown.length));
  el.querySelectorAll<HTMLElement>('[data-group]').forEach((b) => b.addEventListener('click', () => regroup(Number(b.dataset.group))));
  el.querySelectorAll<HTMLElement>('[data-page]').forEach((b) => b.addEventListener('click', () => nav.handle(b.dataset.page === '1' ? 'pageDown' : 'pageUp')));

  const near = shown.findIndex(({ i }) => i >= at);
  setNav(
    shown.map(({ c }, k) => ({
      el: list[k],
      page,
      select: () => {
        // its card has not arrived: the press asks for it again
        if (!loadedCar(c.id)) load(k);
        if (!open.has(c.id)) {
          // the card already says how many points are missing: its own line answers, and nothing
          // is laid over the way to the next car at the foot of the screen
          const lock = list[k].querySelector<HTMLElement>('.lock');
          if (lock) { lock.classList.remove('nudge'); void lock.offsetWidth; lock.classList.add('nudge'); }
          return;
        }
        withCar(c, (car) => { saveLastCarId(car.id); driverSelect(ti, car); });
      },
    })),
    {
      horizontal: true,
      back: () => trackSelect(ti),
      up: () => regroup(-1),
      down: () => regroup(1),
      start: near < 0 ? shown.length - 1 : near,
      onFocus: show,
    },
  );
}
