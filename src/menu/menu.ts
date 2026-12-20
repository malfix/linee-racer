import { Car, TYRES, DIFFS } from '../physics/car';
import { Track } from '../track/track';
import { CARS, carsByCategory, legacyRecordKey, recordKey, type CarEntry } from '../cars';
import { completedCars, GARAGE, trackTotals, unlockedCount } from '../garage';
import { DRIVERS, withDriver, type DriverEntry } from '../drivers';
import { carRecord, lapRanking } from '../carData';
import { SCORE_NAMES, type CarScores } from '../carScores';
import { carDescription, carTrait, lang, setLang } from '../i18n';
import { allTracks, GARAGE_TRACKS, RANKED_TRACKS, type TrackEntry } from '../tracks';
import { measureCar, type CarPerformance } from '../carStats';
import { trackStats, type TrackGeometryStats } from '../trackStats';
import { loadStats } from '../stats';
import { loadGhost } from '../ghost';
import { SectorTimer } from '../sectors';
import { clearRival, downloadGhost, loadRival, pickRivalFile } from '../ghostFile';
import { Music, seedOf } from '../music';
import { AUTO_KEYS, type SetupGroup } from '../setup';
import { applySetup, DEFAULT_SETUP, lastCarId, loadSetup, saveLastCarId, saveSetup, tyreChoiceName, type AidMode, type Setup } from '../setup';
import { CAMERA_PRESETS } from '../render/chaseCamera';
import { trackEvent } from '../analytics';
import { ELEVATION_HELP, ELEVATION_LABEL, ELEVATION_STYLES } from '../render/elevation';
import { Nav, NavInput, type NavItem } from './nav';
import { showEditor } from '../editor/editor';
import { showPhotoImport } from '../photo/photoImport';
import { carSideSvg, elevationSvg, trackMapSvg } from './draw';
import { globeSvg } from './globe';
import { TRACK_GEO } from '../track/geo';
import { engineLabel } from '../engineSound';

/**
 * Menus: title → GARA RAPIDA (last choices → mode) · GIOCA (track → car → driver → mode + conditions → race)
 *   · CLASSIFICHE · LE MIE PISTE (editor, photo) · IMPOSTAZIONI (car setup, driving & aids, graphics, audio, controls, language).
 * A race is started by loading the page with ?pista=…&auto=…&pilota=… .
 */
/** the menu's music: starts at the first key or click (browsers need a gesture) */
let menuMusic: Music | null = null;
function startMenuMusic(): void {
  const go = () => {
    for (const ev of ['keydown', 'pointerdown'] as const) removeEventListener(ev, go, true);
    if (menuMusic) return;
    try {
      const ctx = new AudioContext();
      menuMusic = new Music(ctx);
      menuMusic.setVolume(loadSetup().music);
      // a different calm song at each visit
      menuMusic.play(seedOf('menu') + Date.now() % 100000, 'menu');
      void ctx.resume();
    } catch { /* no Web Audio */ }
  };
  for (const ev of ['keydown', 'pointerdown'] as const) addEventListener(ev, go, true);
}

export function showMenu(root: HTMLElement): void {
  startMenuMusic();
  const nav = new Nav();
  new NavInput(nav);
  // built-in + custom tracks; rebuilt when the list may have changed (editor)
  const trackCache = new Map<string, { entry: TrackEntry; track: Track; geo: TrackGeometryStats }>();
  let tracks: { entry: TrackEntry; track: Track; geo: TrackGeometryStats }[] = [];
  const refreshTracks = () => {
    tracks = allTracks().map((t) => {
      const cacheKey = `${t.key}:${JSON.stringify(t.data.points.length)}:${t.data.name}`;
      let c = trackCache.get(cacheKey);
      if (!c) {
        const track = new Track(t.data);
        c = { entry: t, track, geo: trackStats(track) };
        trackCache.set(cacheKey, c);
      }
      return c;
    });
  };
  refreshTracks();

  // messages live outside the screens so they survive a re-render
  const toastEl = document.createElement('div');
  toastEl.className = 'toast';
  toastEl.id = 'toast';
  document.body.appendChild(toastEl);
  let toastTimer = 0;
  const toast = (msg: string) => {
    toastEl.textContent = msg.toUpperCase();
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 2500);
  };

  const screen = (html: string): HTMLElement => {
    root.innerHTML = `<div class="screen">${html}</div>`;
    return root.firstElementChild as HTMLElement;
  };
  const items = (el: HTMLElement, sel = '[data-item]') => [...el.querySelectorAll<HTMLElement>(sel)];

  // ---------------- title ----------------
  // GARA RAPIDA (last track, car and driver) · GIOCA · CLASSIFICHE · LE MIE PISTE · IMPOSTAZIONI · language
  function title(start = 0): void {
    const ti = lastTrackIndex();
    const quickCar = GARAGE[carStart(tracks[ti].entry.key)];
    const quickDriver = DRIVERS[lastDriver()];
    const el = screen(`
      <div class="logo">LINEE RACER</div>
      <div class="car-hero">${carSideSvg(quickCar.params, quickCar.shape, drawSpan)}<div class="speedlines"></div></div>
      <div class="list main-menu">
        <div class="item primary" data-item>GARA RAPIDA<span class="sub-line">${tracks[ti].entry.name} · ${quickCar.name} · ${quickDriver.short}</span></div>
        <div class="item" data-item>GIOCA</div>
        <div class="item" data-item>CLASSIFICHE</div>
        <div class="item" data-item>LE MIE PISTE</div>
        <div class="item" data-item>IMPOSTAZIONI</div>
      </div>
      <div class="lang-switch"><span data-lang="it" class="${lang === 'it' ? 'on' : ''}">IT</span> · <span data-lang="en" class="${lang === 'en' ? 'on' : ''}">EN</span></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA</div>`);
    el.querySelectorAll<HTMLElement>('[data-lang]').forEach((x) =>
      x.addEventListener('click', () => { setLang(x.dataset.lang as 'it' | 'en'); title(start); }));
    const [quick, play, ranking, mine, settings] = items(el);
    nav.set(
      [
        { el: quick, select: () => modeSelect(ti, quickCar, quickDriver) },
        { el: play, select: () => trackSelect(ti) },
        { el: ranking, select: () => rankingScreen() },
        { el: mine, select: () => myTracksScreen() },
        { el: settings, select: () => settingsMenu() },
      ],
      { start },
    );
  }

  // ---------------- my tracks: editor + photo ----------------
  function myTracksScreen(start = 0): void {
    const el = screen(`
      <div class="heading">LE MIE PISTE</div>
      <div class="list">
        <div class="item" data-item>EDITOR PISTE<span class="sub-line">Disegna una pista punto per punto</span></div>
        <div class="item" data-item>PISTA DA FOTO<span class="sub-line">Fotografa una pista disegnata su carta</span></div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
    const [ed, ph, back] = items(el);
    nav.set([{ el: ed, select: () => editorScreen() }, { el: ph, select: () => photoScreen() }, { el: back, select: () => title(3) }], { start, back: () => title(3) });
  }

  // ---------------- settings: sections ----------------
  const SECTIONS: { key: SetupGroup | 'comandi' | 'lingua'; name: string; sub: string }[] = [
    { key: 'auto', name: 'ASSETTO AUTO', sub: 'Gomme, freni, sospensioni, differenziale' },
    { key: 'guida', name: 'GUIDA E AIUTI', sub: 'Cambio, controllo trazione, ABS, sterzo, joypad' },
    { key: 'grafica', name: 'GRAFICA', sub: 'Camera, rilievo, cielo, colori' },
    { key: 'audio', name: 'AUDIO', sub: 'Effetti e musica' },
    { key: 'comandi', name: 'COMANDI', sub: 'Tastiera e joypad' },
  ];
  function settingsMenu(start = 0): void {
    const el = screen(`
      <div class="heading">IMPOSTAZIONI</div>
      <div class="list">
        ${SECTIONS.map((x) => `<div class="item" data-item>${x.name}<span class="sub-line">${x.sub}</span></div>`).join('')}
        <div class="item setup-row" data-item><span class="label">LINGUA</span><span class="value"><span data-arrow="left">◀</span><span class="v">${lang === 'en' ? 'ENGLISH' : 'ITALIANO'}</span><span data-arrow="right">▶</span></span></div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
    const list = items(el);
    const switchLang = () => { setLang(lang === 'en' ? 'it' : 'en'); settingsMenu(SECTIONS.length); };
    nav.set([
      ...SECTIONS.map((x, i) => ({ el: list[i], select: () => (x.key === 'comandi' ? controlsScreen() : setupScreen(x.key as SetupGroup)) })),
      { el: list[SECTIONS.length], select: switchLang, left: switchLang, right: switchLang },
      { el: list[SECTIONS.length + 1], select: () => title(4) },
    ], { start, back: () => title(4) });
  }

  // ---------------- car selection ----------------
  /** same scale for every drawing: the longest car fills the card */
  const drawSpan = Math.max(...CARS.map((c) => c.shape.length ?? 4.6)) + 0.5;
  const fmtLap = (t: number | null | undefined) => {
    if (t == null) return '—';
    const m = Math.floor(t / 60);
    return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
  };
  const bar = (v: number) => `<span class="bar"><span style="width:${v}%"></span></span><span class="bar-v">${v}</span>`;

  function carCard(c: CarEntry, badge = '', lock = '', locked = false): string {
    const rec = carRecord(c);
    const p = rec.perf;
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
        <div class="sub">${c.layout}${r ? ` · ${lang === 'en' ? carTrait(c) : carTrait(c).toLowerCase()}` : ''}</div>
        <div class="car-draw">${carSideSvg(c.params, c.shape, drawSpan)}</div>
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
            <tr><td>VELOCITA MAX</td><td>${real(`${p.topSpeed.toFixed(0)} KM/H`, r ? `${r.real.vmax}` : undefined)}</td></tr>
            <tr><td>FRENATA 100-0</td><td>${p.brake100.toFixed(1)} M</td></tr>
            <tr><td>TENUTA</td><td>${p.lateralG.toFixed(2)} G · ${p.lateralFastG.toFixed(2)} G A ${p.fastSpeed.toFixed(0)}</td></tr>
          </table>
          <div class="col">
            <table class="specs scores">${scores}</table>
            <div class="mine-title">GIRO IA (PILOTA AUTOMATICO)</div>
            <table class="specs">${ranks}</table>
          </div>
        </div>
        <div class="note">simulati · <span class="decl">(dichiarati)</span> · punteggi misurati dalla fisica</div>
      </div>`;
  }

  /** where the car list opens: the last car used, if open on this track, else the last open one */
  const carStart = (trackKey: string): number => {
    const open = unlockedCount(trackKey);
    const last = GARAGE.findIndex((c) => c.id === lastCarId());
    return last >= 0 && last < open ? last : open - 1;
  };

  function carSelect(ti: number, start = carStart(tracks[ti].entry.key)): void {
    // the garage, slowest to fastest; unlocks are per track; locked cars are shown, not selectable
    const t = tracks[ti].entry;
    const done = completedCars(t.key);
    const open = unlockedCount(t.key, done);
    const where = t.name.toUpperCase();
    const cards = GARAGE.map((c, i) => {
      const lock = i >= open
        ? `<div class="lock">BLOCCATA · completa un giro di ${where} con ${GARAGE[i - 1].name.toUpperCase()}</div>`
        : done.has(c.id) ? `<div class="lock done">GIRO COMPLETATO A ${where} ✓</div>` : '';
      return carCard(c, `${i + 1}`, lock, i >= open);
    }).join('');
    const el = screen(`
      <div class="heading">SCEGLI L'AUTO <span class="count">${where} · DALLA PIÙ LENTA ALLA PIÙ VELOCE · ${open} / ${GARAGE.length} SBLOCCATE SU QUESTA PISTA</span></div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="count" id="car-count"></div>
      <div class="hint">◀ ▶ AUTO · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
    el.querySelectorAll<HTMLElement>('.arrow').forEach((a) =>
      a.addEventListener('click', () => nav.handle(a.dataset.dir as 'left' | 'right')),
    );
    nav.set(
      items(el).map((card, i) => ({
        el: card,
        select: () => {
          const c = GARAGE[i];
          if (i >= open) { toast(`bloccata: completa un giro di ${t.name} con ${GARAGE[i - 1].name}`); return; }
          saveLastCarId(c.id);
          driverSelect(ti, c);
        },
      })),
      {
        horizontal: true,
        back: () => trackSelect(ti),
        start: Math.max(0, Math.min(GARAGE.length - 1, start)),
        onFocus: (i) => { el.querySelector('#car-count')!.textContent = `${i + 1} / ${GARAGE.length}`; },
      },
    );
  }

  // ---------------- lap-time rankings ----------------
  function rankingScreen(trackIdx = 0, catIdx = 0): void {
    const groups = [{ key: 'tutte', name: 'Tutte' }, ...carsByCategory()];
    trackIdx = (trackIdx + RANKED_TRACKS.length) % RANKED_TRACKS.length;
    catIdx = (catIdx + groups.length) % groups.length;
    const t = RANKED_TRACKS[trackIdx];
    const g = groups[catIdx];
    const pool = g.key === 'tutte' ? CARS : CARS.filter((c) => c.category === g.key);
    const rk = lapRanking(pool, t.key);
    const best = rk[0]?.lap.lap ?? 0;
    const rows = rk.map(({ car, lap }, i) => `
      <tr><td>${i + 1}</td><td>${car.name.toUpperCase()}</td><td>${car.real?.year ?? ''}</td>
      <td>${fmtLap(lap.lap)}${lap.clean ? '' : ' *'}</td><td>${i ? `+${(lap.lap! - best).toFixed(2)}` : ''}</td><td>${lap.vmax}</td></tr>`).join('');
    const tabs = `<span class="tab" data-t="${trackIdx - 1}">◀</span><span class="tab on">${t.name.toUpperCase()} <span class="count">${trackIdx + 1} / ${RANKED_TRACKS.length}</span></span><span class="tab" data-t="${trackIdx + 1}">▶</span>`;
    const cats = groups.map((x, k) => `<span class="tab${k === catIdx ? ' on' : ''}" data-c="${k}">${x.name.toUpperCase()}</span>`).join('');
    const el = screen(`
      <div class="heading">CLASSIFICHE <span class="count">GIRO IA</span></div>
      <div class="tabs">${tabs}</div>
      <div class="tabs small">${cats}</div>
      <div class="ranking"><table class="specs results">
        <tr><th>#</th><th>AUTO</th><th>ANNO</th><th>GIRO</th><th>DISTACCO</th><th>KM/H MAX</th></tr>${rows}
      </table></div>
      <div class="desc">Stesso pilota automatico per tutte: frena e curva in base al grip e alla deportanza dell’auto. * = uscita di pista o contatto con il muro nel giro.</div>
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">◀ ▶ PISTA · ↑↓ CATEGORIA · ESC / B INDIETRO</div>`);
    el.querySelectorAll<HTMLElement>('[data-t]').forEach((x) => x.addEventListener('click', () => rankingScreen(Number(x.dataset.t), catIdx)));
    el.querySelectorAll<HTMLElement>('[data-c]').forEach((x) => x.addEventListener('click', () => rankingScreen(trackIdx, Number(x.dataset.c))));
    nav.set([{ el: items(el)[0], select: () => title(2), left: () => rankingScreen(trackIdx - 1, catIdx), right: () => rankingScreen(trackIdx + 1, catIdx) }], {
      horizontal: true,
      back: () => title(2),
      up: () => rankingScreen(trackIdx, catIdx - 1),
      down: () => rankingScreen(trackIdx, catIdx + 1),
    });
  }

  /** sum of the best sectors saved for a track */
  const idealOf = (key: string): number | null => {
    const b = SectorTimer.load(key)?.best;
    return b && b.length && b.every((x) => x !== null) ? (b as number[]).reduce((a, x) => a + x, 0) : null;
  };

  // ---------------- driver selection ----------------
  const DRIVER_KEY = 'linee-racer:pilota';
  const lastDriver = (): number => {
    try { return Math.max(0, DRIVERS.findIndex((d) => d.id === localStorage.getItem(DRIVER_KEY))); } catch { return 0; }
  };
  const METRICS: Partial<Record<keyof CarPerformance, { label: string; fmt: (v: number) => string }>> = {
    lateralG: { label: 'TENUTA LATERALE', fmt: (v) => `${v.toFixed(2)} G` },
    zeroTo100: { label: '0-100 KM/H', fmt: (v) => `${v.toFixed(2)} S` },
    topSpeed: { label: 'VELOCITA MAX', fmt: (v) => `${v.toFixed(0)} KM/H` },
    brake100: { label: 'FRENATA 100-0', fmt: (v) => `${v.toFixed(1)} M` },
    massKg: { label: 'PESO', fmt: (v) => `${v.toFixed(0)} KG` },
  };
  const driverPerfCache = new Map<string, CarPerformance>();

  function driverSelect(ti: number, car: CarEntry, start = lastDriver()): void {
    const cards = DRIVERS.map((d) => `
        <div class="card driver-card" data-item>
          <div class="card-title">${d.name}</div>
          <div class="sub">pilota</div>
          <div class="mine-title">CARATTERE <span class="sub">· effetti in gara in arrivo</span></div>
          <table class="specs traits">
            ${d.traits.map((t) => `<tr><td>${t.name}</td><td>${t.desc}</td></tr>`).join('')}
          </table>
          <div class="bonus">
            <div class="mine-title">BONUS AUTO</div>
            <div class="bonus-head"><span>${d.bonus.label}</span><span class="big">${d.bonus.amount}</span></div>
            <div class="desc">${d.bonus.desc}</div>
            <table class="specs">
              <tr><td>RENDE DI PIU</td><td>${d.bonus.bestOn}</td></tr>
              <tr class="effect-row"><td>${d.bonus.metric ? `${METRICS[d.bonus.metric]!.label} · ${car.name}` : ''}</td><td data-effect></td></tr>
            </table>
          </div>
        </div>`).join('');
    const el = screen(`
      <div class="heading">SCEGLI IL PILOTA <span class="count">${tracks[ti].entry.name} · ${car.name}</span></div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="count" id="driver-count"></div>
      <div class="hint">◀ ▶ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
    el.querySelectorAll<HTMLElement>('.arrow').forEach((a) =>
      a.addEventListener('click', () => nav.handle(a.dataset.dir as 'left' | 'right')),
    );
    // measured effect of the bonus on this car, computed when the card is shown
    const showEffect = (i: number) => {
      const d = DRIVERS[i];
      const cell = items(el)[i].querySelector<HTMLElement>('[data-effect]')!;
      const m = d.bonus.metric;
      if (!m || cell.textContent) return;
      cell.textContent = '…';
      setTimeout(() => {
        const key = `${car.id}:${d.id}`;
        if (!driverPerfCache.has(key)) driverPerfCache.set(key, measureCar(withDriver(car.params, d)));
        const f = METRICS[m]!.fmt;
        cell.textContent = `${f(carRecord(car).perf[m] as number)} → ${f(driverPerfCache.get(key)![m] as number)}`;
      }, 30);
    };
    nav.set(
      items(el).map((card, i) => ({
        el: card,
        select: () => {
          try { localStorage.setItem(DRIVER_KEY, DRIVERS[i].id); } catch { /* storage disabled */ }
          modeSelect(ti, car, DRIVERS[i]);
        },
      })),
      {
        horizontal: true,
        back: () => carSelect(ti, GARAGE.indexOf(car)),
        start,
        onFocus: (i) => {
          el.querySelector('#driver-count')!.textContent = `${i + 1} / ${DRIVERS.length}`;
          showEffect(i);
        },
      },
    );
  }

  // ---------------- track selection ----------------
  const TRACK_KEY = 'linee-racer:ultima-pista';
  const lastTrackIndex = (): number => {
    refreshTracks();
    try { return Math.max(0, tracks.findIndex((t) => t.entry.key === localStorage.getItem(TRACK_KEY))); } catch { return 0; }
  };
  const fmtLap3 = (t: number | null | undefined) => {
    if (t == null) return '--:--.---';
    const m = Math.floor(t / 60);
    return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`;
  };

  function trackSelect(start = 0): void {
    refreshTracks();
    const cards = tracks.map(({ entry, track, geo }) => {
      const g: TrackGeometryStats = geo;
      const width = g.minWidth === g.maxWidth ? `${g.minWidth.toFixed(0)} M` : `${g.minWidth.toFixed(1)}–${g.maxWidth.toFixed(1)} M`;
      const tot = trackTotals(entry.key);
      const bestCar = tot.best?.carId ? CARS.find((c) => c.id === tot.best!.carId) : undefined;
      return `
        <div class="card track-card" data-item>
          <div class="card-head">
            <div class="head-text">
              <div class="card-title">${entry.name}</div>
              <div class="sub">${entry.place}</div>
              <div class="desc">${entry.description}</div>
            </div>
            ${TRACK_GEO[entry.key] ? globeSvg(...TRACK_GEO[entry.key]) : ''}
          </div>
          <div class="col">
            <div class="map">${trackMapSvg(track)}</div>
            <div class="elev-wrap"><span>${Math.round(g.maxY)} M</span>${elevationSvg(track)}<span>${Math.round(g.minY)} M</span></div>
          </div>
          <div class="col">
          <table class="specs">
            <tr><td>LUNGHEZZA</td><td>${(g.length / 1000).toFixed(2)} KM</td></tr>
            <tr><td>DISLIVELLO</td><td>${g.climb.toFixed(0)} M${g.climb > 1 ? ` · +${g.maxGradeUp.toFixed(0)}% / −${g.maxGradeDown.toFixed(0)}%` : ''}</td></tr>
            <tr><td>LARGHEZZA</td><td>${width}</td></tr>
            <tr><td>CURVE</td><td>${g.corners}</td></tr>
            <tr><td>RAGGIO MIN</td><td>${g.tightestRadius.toFixed(0)} M</td></tr>
            <tr><td>RETTILINEO</td><td>${g.longestStraight.toFixed(0)} M</td></tr>
            <tr><td>BORDI</td><td>${g.walls ? 'MURI' : 'ERBA'}</td></tr>
            ${g.tunnelLength ? `<tr><td>GALLERIA</td><td>${g.tunnelLength.toFixed(0)} M</td></tr>` : ''}
          </table>
          <div class="mine">
            <div class="mine-title">I TUOI DATI SU QUESTA PISTA</div>
            <table class="specs">
              <tr><td>AUTO SBLOCCATE</td><td class="big">${unlockedCount(entry.key)} / ${GARAGE.length}</td></tr>
              <tr><td>GIRO MIGLIORE</td><td>${fmtLap3(tot.best?.lap)}</td></tr>
              ${bestCar ? `<tr><td>CON</td><td>${bestCar.name.toUpperCase()}</td></tr>` : ''}
              <tr><td>GIRI</td><td>${tot.laps}</td></tr>
              <tr><td>KM PERCORSI</td><td>${tot.distanceKm.toFixed(1)}</td></tr>
              <tr><td>TEMPO IN PISTA</td><td>${Math.round(tot.minutes)} MIN</td></tr>
            </table>
          </div>
          </div>
        </div>`;
    }).join('');
    const el = screen(`
      <div class="heading">SCEGLI LA PISTA</div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="count" id="track-count"></div>
      <div class="hint">◀ ▶ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
    el.querySelectorAll<HTMLElement>('.arrow').forEach((a) =>
      a.addEventListener('click', () => nav.handle(a.dataset.dir as 'left' | 'right')),
    );
    nav.set(
      items(el).map((card, i) => ({
        el: card,
        select: () => {
          try { localStorage.setItem(TRACK_KEY, tracks[i].entry.key); } catch { /* storage disabled */ }
          carSelect(i);
        },
      })),
      {
        horizontal: true,
        back: () => title(1),
        start: Math.max(0, Math.min(tracks.length - 1, start)),
        onFocus: (i) => { el.querySelector('#track-count')!.textContent = `${i + 1} / ${tracks.length}`; },
      },
    );
  }

  // ---------------- mode: free practice or race against the AI, with this car and driver's records ----------------
  function modeSelect(ti: number, car: CarEntry, driver: DriverEntry, start = 0): void {
    const t = tracks[ti].entry;
    const go = (laps: number) => {
      const q = new URLSearchParams({ pista: t.key, auto: car.id, pilota: driver.id });
      if (laps > 0) q.set('gara', String(laps));
      if (new URLSearchParams(location.search).has('nopad')) q.set('nopad', '');
      location.search = q.toString();
    };
    const rk = recordKey(t.key, car.id, driver.id);
    const st = loadStats(rk);
    const best = loadGhost(rk)?.lapTime ?? st.bestLap;
    // best lap made before drivers existed: shown, but not counted as this driver's
    const lk = legacyRecordKey(t.key, car.id);
    const legacy = loadGhost(lk)?.lapTime ?? loadStats(lk).bestLap;
    const walls = tracks[ti].geo.walls;
    // race conditions: chosen here, for this race (saved for the next one)
    const cs = loadSetup();
    const cyc = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
    const conds: { label: string; value: () => string; step: (d: number) => void; help: string }[] = [
      { label: 'DIFFICOLTA', value: () => cs.difficulty.toUpperCase(), step: (d) => (cs.difficulty = cyc(['facile', 'medio', 'difficile'] as const, cs.difficulty, d)),
        help: 'Gli avversari in gara. Facile: ritmo tranquillo. Medio: più veloci, sorpassano prima e cambiano traiettoria più rapidi. Difficile: al limite del loro grip, frenano più tardi, si attaccano in scia e attaccano da lontano.' },
      { label: 'METEO', value: () => cs.weather.toUpperCase(), step: () => (cs.weather = cs.weather === 'asciutto' ? 'pioggia' : 'asciutto'),
        help: 'Pioggia: pista bagnata. Le gomme stradali scolpite tengono circa 3/4 del grip, le semi-slick circa metà, le slick da corsa meno ancora: sul bagnato le mescole si equivalgono e le stradali sono le più sicure (G cambia gomme in pista). I tempi sul bagnato hanno record e ghost a parte.' },
      { label: 'ORA', value: () => cs.time.toUpperCase(), step: () => (cs.time = cs.time === 'giorno' ? 'notte' : 'giorno'),
        help: 'Notte: si vede solo fin dove arrivano i fari, circa 150 m; le linee svaniscono nel buio con la distanza. Non cambia la fisica.' },
    ];
    const el = screen(`
      <div class="heading">MODALITA <span class="count">${t.name.toUpperCase()} · ${car.name.toUpperCase()} · ${driver.short}</span></div>
      <div class="mode-cols"><div class="mode-left">
      <div class="list">
        <div class="item" data-item>PROVA LIBERA</div>
        <div class="item" data-item>GARA · 3 GIRI · 3 AVVERSARI</div>
        <div class="item" data-item>GARA · 5 GIRI · 3 AVVERSARI</div>
        <div class="mine-title cond-title">CONDIZIONI</div>
        ${conds.map((c) => `<div class="item setup-row" data-item><span class="label">${c.label}</span><span class="value"><span data-arrow="left">◀</span><span class="v">${c.value()}</span><span data-arrow="right">▶</span></span></div>`).join('')}
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="desc" id="mode-help"></div>
      </div>
      <div class="mine mode-data">
        <div class="mine-title">I TUOI DATI · ${car.name.toUpperCase()} · ${driver.short}</div>
        <table class="specs">
          <tr><td>GIRO MIGLIORE</td><td class="big">${fmtLap3(best)}</td></tr>
          <tr><td>GIRO IDEALE</td><td>${fmtLap3(idealOf(rk))}</td></tr>
          <tr><td>GIRI</td><td>${st.laps}</td></tr>
          <tr><td>KM PERCORSI</td><td>${st.distanceKm.toFixed(1)}</td></tr>
          <tr><td>TEMPO IN PISTA</td><td>${Math.round(st.minutes)} MIN</td></tr>
          <tr><td>VELOCITA MAX</td><td>${st.topSpeed.toFixed(0)} KM/H</td></tr>
          <tr><td>CONTATTI MURO</td><td>${walls ? st.wallHits : '—'}</td></tr>
          <tr><td>GHOST RIVALE</td><td>${fmtLap3(loadRival(rk)?.lapTime ?? null)}</td></tr>
          ${legacy !== null ? `<tr class="legacy"><td>PRIMA DEI PILOTI</td><td>${fmtLap3(legacy)}</td></tr>` : ''}
        </table>
        <div class="card-actions">
          <span data-act="export">ESPORTA GHOST</span>
          <span data-act="import">IMPORTA RIVALE</span>
          <span data-act="clear">RIMUOVI RIVALE</span>
        </div>
      </div></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · E ESPORTA GHOST · I IMPORTA RIVALE · ESC / B INDIETRO</div>`);
    const help = [
      'Da solo in pista: cronometro, settori, ghost del giro migliore e rivale.',
      'Partenza da griglia (tu in fondo) con semaforo. Avversari con auto e piloti diversi che sorpassano e si difendono; i contatti sono fisici.',
      'Come sopra, su 5 giri: conta anche come gestisci la temperatura delle gomme.',
      '',
    ];

    // ghost file actions (mouse on the buttons, or E / I)
    const act = async (what: string) => {
      if (what === 'export') toast(downloadGhost(rk, t.key, car.id, driver.id) ? 'ghost esportato' : 'nessun giro valido da esportare');
      if (what === 'import') { const msg = await pickRivalFile(rk, t.key, car.id, driver.id); modeSelect(ti, car, driver, nav.index); toast(msg); }
      if (what === 'clear') { clearRival(rk); modeSelect(ti, car, driver, nav.index); }
    };
    el.querySelectorAll<HTMLElement>('[data-act]').forEach((b) =>
      b.addEventListener('click', (e) => { e.stopPropagation(); void act(b.dataset.act!); }),
    );
    const onKey = (e: KeyboardEvent) => {
      if (!el.isConnected) { removeEventListener('keydown', onKey); return; }
      if (e.code === 'KeyE') void act('export');
      if (e.code === 'KeyI') void act('import');
    };
    addEventListener('keydown', onKey);

    const back = () => driverSelect(ti, car, DRIVERS.indexOf(driver));
    const its = items(el);
    const condItems = conds.map((c, i) => {
      const row = its[3 + i];
      const change = (d: number) => { c.step(d); row.querySelector('.v')!.textContent = c.value(); saveSetup(cs); el.querySelector('#mode-help')!.textContent = c.help; };
      return { el: row, left: () => change(-1), right: () => change(1), select: () => change(1) };
    });
    nav.set(
      [
        { el: its[0], select: () => go(0) },
        { el: its[1], select: () => go(3) },
        { el: its[2], select: () => go(5) },
        ...condItems,
        { el: its[3 + conds.length], select: back },
      ],
      {
        back,
        start,
        onFocus: (k) => { el.querySelector('#mode-help')!.textContent = k < 3 ? help[k] : k < 3 + conds.length ? conds[k - 3].help : ''; },
      },
    );
  }

  // ---------------- setup (ASSETTO) ----------------
  function setupScreen(group: SetupGroup = 'auto', start = 0): void {
    const s: Setup = loadSetup();
    const car0 = CARS.find((c) => c.id === lastCarId()) ?? CARS[0];
    const aidName = (m: AidMode, serie: boolean) => (m === 'serie' ? `DI SERIE (${serie ? 'ON' : 'OFF'})` : m.toUpperCase());
    type Row = { label: string; group: SetupGroup; value: () => string; step: (d: number) => void; help: string | (() => string) };
    const helpOf = (r: Row | undefined) => (typeof r?.help === 'function' ? r.help() : r?.help);
    const cycle = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
    const balanceName = ['SOTTOSTERZO ++', 'SOTTOSTERZO +', 'NEUTRO', 'SOVRASTERZO +', 'SOVRASTERZO ++'];
    const rows: Row[] = [
      { label: 'GOMME', group: 'auto', value: () => tyreChoiceName(s.tyreChoice).toUpperCase(),
        step: (d) => (s.tyreChoice = ((s.tyreChoice + 1 + d + TYRES.length + 1) % (TYRES.length + 1)) - 1),
        help: 'Di serie: la mescola e la misura reali dell\'auto. Più grip = curve più veloci e frenate più corte. Le semi-slick perdono meno aderenza quando scivolano.' },
      { label: 'CIELO', group: 'grafica', value: () => s.sky.toUpperCase(), step: () => (s.sky = s.sky === 'azzurro' ? 'nero' : 'azzurro'),
        help: 'Azzurro: cielo di giorno, grigio con la pioggia; edifici, alberi e tribune si stagliano neri contro di esso. Nero: il look classico del display vettoriale. Di notte il cielo è sempre nero.' },
      { label: 'COLORE AUTO', group: 'grafica', value: () => s.carColor.toUpperCase(), step: () => (s.carColor = s.carColor === 'colori' ? 'bianco' : 'colori'),
        help: 'Colori: le linee di ogni auto nel suo colore più famoso (rosso Ferrari, blu Gulf…), ruote in grigio. Bianco: tutte bianche, come un vecchio display vettoriale.' },
      { label: 'TERMOCOPERTE', group: 'auto', value: () => (s.warmers ? 'ON' : 'OFF'), step: () => (s.warmers = !s.warmers),
        help: 'Gomme scaldate prima del via. Spente: si parte a 20 °C con circa il 10% di grip in meno; le gomme si scaldano strisciando e flettendo. Ogni mescola ha la sua finestra di temperatura.' },
      { label: 'CAMBIO', group: 'guida', value: () => s.gearbox.toUpperCase(),
        step: () => (s.gearbox = s.gearbox === 'automatico' ? 'manuale' : 'automatico'),
        help: 'Manuale: E/Q o RB/LB. Le scalate fuori giri vengono rifiutate; la retromarcia entra solo da fermi (scala dalla prima). Spia ▲▲▲ = cambia.' },
      { label: 'DIFFERENZIALE', group: 'auto', value: () => (s.diff === 'serie' ? 'DI SERIE' : s.diff.toUpperCase()), step: (d) => (s.diff = cycle(['serie', ...DIFFS] as const, s.diff, d)),
        help: 'Aperto: la ruota interna pattina in uscita di curva. Autobloccante: più trazione. Bloccato: massima trazione ma sottosterzo in inserimento.' },
      { label: 'RIPARTIZIONE FRENATA', group: 'auto',
        value: () => `${Math.round(Math.max(0.45, Math.min(0.85, car0.params.brakeBias + s.brakeShift)) * 100)}% ANT${s.brakeShift === 0 ? ' (SERIE)' : ''}`,
        step: (d) => (s.brakeShift = Math.max(-0.1, Math.min(0.1, Math.round((s.brakeShift + d * 0.02) * 100) / 100))),
        help: 'Più freno davanti = stabile ma sottosterzante in frenata. Più dietro = l\'auto ruota in ingresso curva, rischio testacoda.' },
      { label: 'MOLLE', group: 'auto', value: () => s.springs.toUpperCase(),
        step: (d) => (s.springs = cycle(['morbide', 'standard', 'rigide'] as const, s.springs, d)),
        help: 'Morbide: più beccheggio e rollio, assorbono dossi e cordoli. Rigide: risposta pronta, meno trasferimento di carico lento.' },
      { label: 'BILANCIAMENTO', group: 'auto', value: () => balanceName[s.balance + 2],
        step: (d) => (s.balance = Math.max(-2, Math.min(2, s.balance + d))),
        help: 'Barre antirollio. Verso sottosterzo: l\'auto allarga di muso, più sicura. Verso sovrasterzo: il posteriore gira di più, più agile ma più nervosa.' },
      { label: 'CONTROLLO TRAZIONE', group: 'guida', value: () => aidName(s.tcMode, car0.aids.tc), step: (d) => (s.tcMode = cycle(['serie', 'on', 'off'] as const, s.tcMode, d)),
        help: 'Taglia la coppia quando le ruote motrici pattinano. Di serie: solo se l\'auto vera lo aveva. Spento: devi dosare il gas in uscita di curva.' },
      { label: 'ABS', group: 'guida', value: () => aidName(s.absMode, car0.aids.abs), step: (d) => (s.absMode = cycle(['serie', 'on', 'off'] as const, s.absMode, d)),
        help: 'Impedisce il bloccaggio delle ruote in frenata. Di serie: solo se l\'auto vera lo aveva. Spento: frenata a fondo = ruote bloccate e l\'auto non sterza.' },
      { label: 'STERZO ASSISTITO', group: 'guida', value: () => (s.steerAssist ? 'ON' : 'OFF'), step: () => (s.steerAssist = !s.steerAssist),
        help: 'Tiene le gomme anteriori al massimo grip anche con lo sterzo a fondo. Consigliato con tastiera e joypad.' },
      { label: 'CURVA STICK', group: 'guida', value: () => `${s.stickExp.toFixed(1)}${s.stickExp === 1 ? ' LINEARE' : ''}`,
        step: (d) => (s.stickExp = cycle([1.0, 1.4, 1.8, 2.2], s.stickExp, d)),
        help: 'Joypad: valori alti = centro meno sensibile per correzioni fini, a fondo sterza comunque tutto.' },
      { label: 'CAMERA', group: 'grafica', value: () => CAMERA_PRESETS[s.camera].name.toUpperCase(),
        step: (d) => (s.camera = (s.camera + d + CAMERA_PRESETS.length) % CAMERA_PRESETS.length),
        help: 'Inquadratura iniziale. In gara si cambia con C (tastiera) o Y (joypad).' },
      { label: 'RILIEVO', group: 'grafica', value: () => ELEVATION_LABEL[s.elevation],
        step: (d) => (s.elevation = cycle(ELEVATION_STYLES, s.elevation, d)),
        help: () => ELEVATION_HELP[s.elevation] },
      { label: 'MUSICA', group: 'audio', value: () => (s.music === 0 ? 'OFF' : '▮'.repeat(s.music) + '▯'.repeat(10 - s.music)),
        step: (d) => { s.music = Math.max(0, Math.min(10, s.music + d)); menuMusic?.setVolume(s.music); },
        help: 'Musica anni 80 e 90 composta dal gioco in tempo reale: in gara outrun, eurobeat, italo disco, chiptune e big beat (un brano per pista, J o il menu di pausa per cambiarlo); nel menu synthwave, chillwave e ambient.' },
      { label: 'VOLUME', group: 'audio', value: () => (s.volume === 0 ? 'MUTO' : '▮'.repeat(s.volume) + '▯'.repeat(10 - s.volume)),
        step: (d) => (s.volume = Math.max(0, Math.min(10, s.volume + d))),
        help: 'Motore, gomme, vento e urti sono sintetizzati in tempo reale. In gara M attiva o toglie il muto.' },
      { label: 'VIBRAZIONE', group: 'guida', value: () => (s.rumble === 0 ? 'OFF' : '▮'.repeat(s.rumble) + '▯'.repeat(10 - s.rumble)),
        step: (d) => (s.rumble = Math.max(0, Math.min(10, s.rumble + d))),
        help: 'Joypad: motore pesante su urti, dossi e cordoli; motore leggero quando le gomme scivolano, l\'ABS pulsa o le ruote pattinano.' },
    ];
    const shown = rows.filter((r) => r.group === group);
    const rowHtml = shown.map((r) => `
      <div class="item setup-row" data-item>
        <span class="label">${r.label}</span>
        <span class="value"><span data-arrow="left">◀</span><span class="v">${r.value()}</span><span data-arrow="right">▶</span></span>
      </div>`).join('');
    const el = screen(`
      <div class="heading">${SECTIONS.find((x) => x.key === group)!.name}${group === 'auto' || group === 'guida' ? ` <span class="count">${car0.name}</span>` : ''}</div>
      <div class="setup">
        <div class="list wide">${rowHtml}
          ${group === 'auto' ? '<div class="item" data-item>RIPRISTINA ASSETTO DI SERIE</div>' : ''}
          <div class="item" data-item>INDIETRO</div>
        </div>
        <div class="side">
          <div class="help" id="setup-help"></div>
          ${group === 'auto' || group === 'guida' ? `<div class="effect">
            <div class="mine-title">EFFETTO</div>
            <table class="specs" id="effect"></table>
          </div>` : ''}
        </div>
      </div>
      <div class="hint">↑↓ VOCE · ◀ ▶ CAMBIA · ESC / B SALVA E ESCI</div>`);

    // live "effect" panel: re-measure the car with this setup (debounced)
    const base = carRecord(car0).perf;
    let timer = 0;
    const updateEffect = () => {
      if (!el.querySelector('#effect')) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const car = new Car(car0.params);
        applySetup(car, s, car0.aids);
        const p = measureCar(car.p);
        const diff = (v: number, b: number, unit: string, dec: number, lowerIsBetter = false) => {
          const d = v - b;
          const mark = Math.abs(d) < Math.pow(10, -dec) / 2 ? '' : (d < 0) === lowerIsBetter ? ' ▲' : ' ▼';
          return `${v.toFixed(dec)} ${unit}${mark}`;
        };
        el.querySelector('#effect')!.innerHTML = `
          <tr><td>0-100 KM/H</td><td>${diff(p.zeroTo100, base.zeroTo100, 'S', 1, true)}</td></tr>
          <tr><td>FRENATA 100-0</td><td>${diff(p.brake100, base.brake100, 'M', 1, true)}</td></tr>
          <tr><td>TENUTA LATERALE</td><td>${diff(p.lateralG, base.lateralG, 'G', 2)}</td></tr>`;
      }, 120);
    };

    const list = items(el);
    const save = () => saveSetup(s);
    const navItems: NavItem[] = shown.map((r, i) => {
      const change = (d: number) => {
        r.step(d);
        list[i].querySelector('.v')!.textContent = r.value();
        el.querySelector('#setup-help')!.textContent = helpOf(r) ?? '';
        save();
        updateEffect();
      };
      return { el: list[i], left: () => change(-1), right: () => change(1), select: () => change(1) };
    });
    const secIdx = SECTIONS.findIndex((x) => x.key === group);
    if (group === 'auto') {
      navItems.push({
        el: list[shown.length],
        // factory setup: the car setup only (aids, graphics, audio are kept)
        select: () => {
          const keep = { ...s };
          Object.assign(s, DEFAULT_SETUP);
          for (const k of Object.keys(keep) as (keyof Setup)[]) if (!AUTO_KEYS.includes(k)) (s as unknown as Record<string, unknown>)[k] = keep[k];
          save();
          setupScreen(group, shown.length);
        },
      });
    }
    navItems.push({ el: list[list.length - 1], select: () => { save(); settingsMenu(secIdx); } });
    nav.set(navItems, {
      back: () => { save(); settingsMenu(secIdx); },
      start,
      onFocus: (i) => {
        el.querySelector('#setup-help')!.textContent = helpOf(shown[i]) ?? (group === 'auto' && i === shown.length ? 'Torna ai valori di fabbrica.' : '');
      },
    });
    updateEffect();
  }

  // ---------------- controls ----------------
  // ---------------- track editor ----------------
  function editorScreen(): void {
    trackEvent('editor', 'Editor piste aperto');
    nav.active = false; // the editor has its own mouse/keyboard controls
    showEditor(root, () => { nav.active = true; myTracksScreen(0); });
  }

  function photoScreen(): void {
    trackEvent('foto', 'Import da foto aperto');
    nav.active = false;
    showPhotoImport(root, () => { nav.active = true; myTracksScreen(1); });
  }

  function controlsScreen(): void {
    const el = screen(`
      <div class="heading">COMANDI</div>
      <table class="specs controls">
        <tr><th></th><th>TASTIERA</th><th>JOYPAD</th></tr>
        <tr><td>GAS / FRENO</td><td>↑ ↓ · W S</td><td>RT / LT</td></tr>
        <tr><td>STERZO</td><td>← → · A D</td><td>STICK SINISTRO</td></tr>
        <tr><td>FRENO A MANO</td><td>SPAZIO</td><td>A</td></tr>
        <tr><td>PAUSA</td><td>ESC</td><td>START</td></tr>
        <tr><td>RIMETTI IN PISTA</td><td>R</td><td>BACK</td></tr>
        <tr><td>CAMERA</td><td>C</td><td>Y</td></tr>
        <tr><td>GHOST ON/OFF</td><td>F</td><td>X</td></tr>
        <tr><td>TELEMETRIA</td><td>T</td><td></td></tr>
        <tr><td>AUDIO MUTO</td><td>M</td><td></td></tr>
        <tr><td>BRANO SUCCESSIVO</td><td>J</td><td></td></tr>
        <tr><td>MARCIA SU / GIU (MANUALE)</td><td>E / Q</td><td>RB / LB</td></tr>
        <tr><td>RETROMARCIA</td><td colspan="2">TIENI IL FRENO DA FERMO</td></tr>
      </table>
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">ESC / B INDIETRO</div>`);
    nav.set([{ el: items(el)[0], select: () => settingsMenu(4) }], { back: () => settingsMenu(4) });
  }

  // ?schermata=auto|piloti|piste|assetto|classifiche|comandi opens a screen directly (debug/screenshots)
  const direct = new URLSearchParams(location.search).get('schermata');
  const directIdx = Number(new URLSearchParams(location.search).get('i') ?? 0);
  if (direct === 'auto') carSelect(0, directIdx);
  else if (direct === 'piloti') driverSelect(0, GARAGE[0], directIdx);
  else if (direct === 'piste') trackSelect(directIdx);
  else if (direct === 'assetto') setupScreen((new URLSearchParams(location.search).get('sezione') as SetupGroup) || 'auto');
  else if (direct === 'impostazioni') settingsMenu();
  else if (direct === 'modo') modeSelect(lastTrackIndex(), GARAGE[0], DRIVERS[0]);
  else if (direct === 'classifiche') rankingScreen(directIdx);
  else if (direct === 'comandi') controlsScreen();
  else if (direct === 'editor') editorScreen();
  else if (direct === 'foto') photoScreen();
  else title();
}
