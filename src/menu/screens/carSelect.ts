import { CARS, type CarEntry } from '../../cars';
import { CAR_COST, completedCars, GARAGE, GARAGE_SEEN, garageProgress, raceMultiplier } from '../../garage';
import { carRecord, lapRanking } from '../../carData';
import { SCORE_NAMES, type CarScores } from '../../carScores';
import { carDescription, carTagline } from '../../i18n';
import { GARAGE_TRACKS } from '../../tracks';
import { saveLastCarId } from '../../setup';
import { engineLabel } from '../../engineSound';
import { esc } from '../../util/html';
import { carDrawing } from '../carDrawing';
import { MODEL_CREDITS } from './credits';
import { markGarageSeen } from '../garageNews';
import { carStart } from '../lastChoice';
import { bar, drawSpan, fmtLap, garageNews, progressHtml } from './shared';
import type { MenuContext } from '../context';

// ---------------- car selection ----------------
function carCard(c: CarEntry, badge = '', lock = '', locked = false): string {
  const rec = carRecord(c);
  const p = rec.perf;
  const credit = MODEL_CREDITS.find((m) => m.car === c.id);
  const r = c.real;
  const cv = p.powerKw * 1.36;
  const ranks = GARAGE_TRACKS.map((t) => {
    const rk = lapRanking(CARS, t.key);
    const i = rk.findIndex((x) => x.car.id === c.id);
    const lap = rec.laps[t.key];
    return `<tr><td>${t.name.toUpperCase()}</td><td>${fmtLap(lap?.lap)}${lap && !lap.clean ? '*' : ''}${i >= 0 ? ` · ${i + 1}°/${rk.length}` : ''}</td></tr>`;
  }).join('');
  const real = (sim: string, decl: string | undefined) => (decl ? `${sim} <span class="decl">(${decl})</span>` : sim);
  const powerDecl = r ? `${r.engine.declaredCv ?? r.engine.cv} CV${r.engine.gross ? ' LORDI' : ''}` : undefined;
  const scores = (Object.keys(SCORE_NAMES) as (keyof CarScores)[])
    .map((k) => `<tr><td>${SCORE_NAMES[k].toUpperCase()}</td><td>${bar(rec.scores[k])}</td></tr>`).join('');
  return `
      <div class="card car-card${locked ? ' locked' : ''}" data-item>
        <div class="card-title">${badge ? `<span class="pos">${badge}</span>` : ''}${c.name}</div>
        ${lock}
        <div class="sub">${carTagline(c)}</div>
        <div class="car-draw">${carDrawing(c, drawSpan)}</div>
        <div class="desc">${carDescription(c)}</div>
        <div class="car-cols">
          <table class="specs">
            <tr><td>MOTORE</td><td>${(r ? r.engine.desc : engineLabel(c.engine)).toUpperCase()}</td></tr>
            <tr><td>POTENZA</td><td>${real(`${cv.toFixed(0)} CV @ ${p.powerRpm}`, powerDecl)}</td></tr>
            <tr><td>COPPIA</td><td>${p.torqueNm.toFixed(0)} NM @ ${p.torqueRpm}</td></tr>
            <tr><td>PESO</td><td>${p.massKg.toFixed(0)} KG${r ? ` <span class="decl">(${r.massKg} DICH.)</span>` : ''} · ${p.frontWeight.toFixed(0)}% ANT</td></tr>
            <tr><td>CAMBIO</td><td>${p.gears === 1 ? 'MONOMARCIA' : `${p.gears} MARCE${r ? ` ${r.gearbox.type.toUpperCase()}` : ''}`}</td></tr>
            ${r ? `<tr><td>GOMME</td><td>${r.tyres.front === r.tyres.rear ? r.tyres.front : `${r.tyres.front} · ${r.tyres.rear}`}</td></tr>` : ''}
            <tr><td>AIUTI DI SERIE</td><td>${[c.aids.abs ? 'ABS' : '', c.aids.tc ? 'TC' : ''].filter(Boolean).join(' + ') || 'NESSUNO'}</td></tr>
            <tr><td>0-100 KM/H</td><td>${real(`${p.zeroTo100.toFixed(1)} S`, r ? `${r.real.zeroTo100} S` : undefined)}</td></tr>
            <tr><td>VELOCITÀ MAX</td><td>${real(`${p.topSpeed.toFixed(0)} KM/H`, r ? `${r.real.vmax}` : undefined)}</td></tr>
            <tr><td>FRENATA 100-0</td><td>${p.brake100.toFixed(1)} M</td></tr>
            <tr><td>TENUTA</td><td>${p.lateralG.toFixed(2)} G · ${p.lateralFastG.toFixed(2)} G A ${p.fastSpeed.toFixed(0)}</td></tr>
          </table>
          <div class="col">
            <table class="specs scores">${scores}</table>
            <div class="mine-title">GIRO IA (PILOTA AUTOMATICO)</div>
            <table class="specs">${ranks}</table>
          </div>
        </div>
        <div class="note">simulati · <span class="decl">(dichiarati)</span> · punteggi misurati dalla fisica</div>${credit ? `<div class="note"><span>disegno dal modello 3D di</span> <span translate="no">${esc(credit.author)} · ${credit.licence}</span> · <span>modificato</span></div>` : ''}
      </div>`;
}

/** the garage rule, in one line */
const GARAGE_RULE = `1 punto per ogni km di giro valido, su qualsiasi pista. In gara i km valgono fino a ${raceMultiplier(1, 'esperto')} volte, secondo arrivo e difficoltà. Ogni ${CAR_COST} punti si apre un'auto.`;

export function openCarSelect(ctx: MenuContext, ti: number, start?: number): void {
  const { screen, items, setNav, bindCarousel } = ctx;
  const { driverSelect, trackSelect } = ctx.go;
  // the garage, slowest to fastest, one for every track; locked cars are shown, not selectable
  const t = ctx.tracks[ti].entry;
  const done = completedCars(t.key);
  const prog = garageProgress();
  const open = prog.open;
  // cars opened since the last visit: the garage opens on the newest and tags them, once
  const news = garageNews(prog);
  const fresh = news.fresh.size ? news.open[news.open.length - 1] : undefined;
  markGarageSeen(GARAGE_SEEN, open.size);
  const where = esc(t.name.toUpperCase());
  // points still missing for each locked car: they open one at a time, slowest first
  const missing = new Map<string, number>();
  GARAGE.filter((c) => !open.has(c.id)).forEach((c, k) => missing.set(c.id, Math.ceil(prog.need + k * CAR_COST - 1e-9)));
  const cards = GARAGE.map((c, i) => {
    const lock = !open.has(c.id)
      ? `<div class="lock">${c === prog.next ? 'PROSSIMA AUTO' : 'BLOCCATA'} · MANCANO ${missing.get(c.id)} PUNTI</div>`
      : news.fresh.has(i) ? '<div class="lock new">NUOVA · APPENA SBLOCCATA</div>'
      : done.has(c.id) ? `<div class="lock done">GIRO COMPLETATO A ${where} ✓</div>` : '';
    return carCard(c, `${i + 1}`, lock, !open.has(c.id));
  }).join('');
  const el = screen(`
      <div class="heading">SCEGLI L'AUTO <span class="count">DALLA PIÙ LENTA ALLA PIÙ VELOCE · ${open.size} / ${GARAGE.length} SBLOCCATE</span></div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="garage-progress">${progressHtml(prog)}<div class="note">${GARAGE_RULE}</div></div>
      <div class="count" id="car-count"></div>
      <div class="hint">◀ ▶ AUTO · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  bindCarousel(el);
  setNav(
    items(el).map((card, i) => ({
      el: card,
      select: () => {
        const c = GARAGE[i];
        if (!open.has(c.id)) {
          // the card already says how many points are missing: its own line answers, and nothing
          // is laid over the way to the next car at the foot of the screen
          const lock = card.querySelector<HTMLElement>('.lock');
          if (lock) { lock.classList.remove('nudge'); void lock.offsetWidth; lock.classList.add('nudge'); }
          return;
        }
        saveLastCarId(c.id);
        driverSelect(ti, c);
      },
    })),
    {
      horizontal: true,
      back: () => trackSelect(ti),
      start: Math.max(0, Math.min(GARAGE.length - 1, start ?? fresh ?? carStart())),
      onFocus: (i) => { el.querySelector('#car-count')!.textContent = `${i + 1} / ${GARAGE.length}`; },
    },
  );
}
