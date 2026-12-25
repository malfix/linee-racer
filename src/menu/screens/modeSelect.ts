import { legacyRecordKey, type CarEntry } from '../../cars';
import { DIFFICULTIES } from '../../difficulty';
import { garageProgress, raceMultiplier } from '../../garage';
import { DRIVERS, type DriverEntry } from '../../drivers';
import { carRecord } from '../../carData';
import { loadStats, withOlderDriving } from '../../stats';
import { loadRecord } from '../../championship/save';
import { loadGhost } from '../../ghost';
import { clearRival, downloadGhost, loadRival, pickRivalFile } from '../../ghostFile';
import { loadSetup, saveSetup } from '../../setup';
import { bestLapOf } from '../../race/records';
import { RACE_LAPS, raceMinutes } from '../../race/formats';
import { esc } from '../../util/html';
import { startSession } from '../launch';
import type { NavItem } from '../nav';
import { oldSessionRecordKey, sessionRecordKey } from '../sessionKey';
import { sanitizeSetup, sanitizeStats } from '../safe';
import { fmtLap3, idealOf, progressHtml } from './shared';
import type { MenuContext } from '../context';

// ---------------- mode: free practice or race against the AI, with this car and driver's records ----------------
export function openModeSelect(ctx: MenuContext, ti: number, car: CarEntry, driver: DriverEntry, start = 0): void {
  const { screen, items, setNav, toast } = ctx;
  const { driverSelect } = ctx.go;
  const t = ctx.tracks[ti].entry;
  const go = (laps: number) => startSession(t, car, driver, laps);
  const walls = ctx.tracks[ti].geo.walls;
  // race conditions: chosen here, for this race (saved for the next one)
  const cs = sanitizeSetup(loadSetup());
  const cyc = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
  const conds: { label: string; value: () => string; step: (d: number) => void; help: string }[] = [
    { label: 'DIFFICOLTÀ', value: () => cs.difficulty.toUpperCase(), step: (d) => (cs.difficulty = cyc(DIFFICULTIES, cs.difficulty, d)),
      help: 'Gli avversari in gara, misurati sul limite dell\'auto su quella pista (il giro più veloce che la fisica concede). Facile: il più veloce gira il 35-47% più lento del limite e frenano presto; per vincere basta un giro pulito, senza fretta. Medio: il 11-15% più lento del limite; servono giri buoni e sorpassi decisi. Difficile: il 3-5%, frenano tardi e si attaccano in scia; si vince di poco, vicino al limite e senza errori. Esperto: al limite; il più veloce gira sul tempo di riferimento dell\'auto (quello di CLASSIFICHE), a un 2-3% dal giro perfetto. In griglia il più veloce parte davanti, tu in fondo.' },
    { label: 'METEO', value: () => cs.weather.toUpperCase(), step: () => (cs.weather = cs.weather === 'asciutto' ? 'pioggia' : 'asciutto'),
      help: 'Pioggia: pista bagnata. Le gomme stradali scolpite tengono circa 3/4 del grip, le semi-slick circa metà, le slick da corsa meno ancora: sul bagnato le mescole si equivalgono e le stradali sono le più sicure (G cambia gomme in pista). I tempi sul bagnato hanno record e ghost a parte.' },
    { label: 'ORA', value: () => cs.time.toUpperCase(), step: () => (cs.time = cs.time === 'giorno' ? 'notte' : 'giorno'),
      help: 'Notte: si vede solo fin dove arrivano i fari, circa 150 m; le linee svaniscono nel buio con la distanza. Non cambia la fisica.' },
  ];
  // wet laps have their own records, ghost and rival: the panel follows METEO, like the race
  const recKey = () => sessionRecordKey(t.key, car.id, driver.id, cs.weather === 'pioggia');
  // what a km of race is worth at the chosen difficulty, place by place
  const raceLine = (): string => {
    const places = [1, 2, 3, 4].map((p) => raceMultiplier(p, cs.difficulty)).filter((m) => m > 1).map((m, i) => `P${i + 1} ×${m}`);
    return `<div class="note">1 PUNTO PER KM DI GIRO VALIDO</div><div class="note">IN GARA A ${cs.difficulty.toUpperCase()}: ${places.join(' · ')} · ALTRI ×1</div>`;
  };
  // the championships are the player's, whatever the track, car and driver of this panel
  const series = loadRecord();
  const dataHtml = (): string => {
    const rk = recKey();
    const own = sanitizeStats(loadStats(rk));
    // records made with the driver's previous bonus: the lap is shown as old, the driving still counts
    const ok = oldSessionRecordKey(t.key, car.id, driver.id, cs.weather === 'pioggia');
    const older = ok === null ? null : sanitizeStats(loadStats(ok));
    const oldBest = ok === null ? null : bestLapOf(loadGhost(ok)?.lapTime, older?.bestLap);
    const st = older ? withOlderDriving(own, older) : own;
    // the faster of the ghost's lap and the statistics', as the race shows it
    const best = bestLapOf(loadGhost(rk)?.lapTime, st.bestLap);
    // best dry lap made before drivers existed: shown, but not counted as this driver's
    const lk = legacyRecordKey(t.key, car.id);
    const legacy = cs.weather === 'pioggia' ? null : bestLapOf(loadGhost(lk)?.lapTime, sanitizeStats(loadStats(lk)).bestLap);
    return `
        <div class="mine-title">I TUOI DATI · ${car.name.toUpperCase()} · ${driver.short} · ${cs.weather.toUpperCase()}</div>
        <table class="specs">
          <tr><td>GIRO MIGLIORE</td><td class="big">${fmtLap3(best)}</td></tr>
          <tr><td>GIRO IDEALE</td><td>${fmtLap3(idealOf(rk))}</td></tr>
          <tr><td>GIRI</td><td>${st.laps}</td></tr>
          <tr><td>KM PERCORSI</td><td>${st.distanceKm.toFixed(1)}</td></tr>
          <tr><td>TEMPO IN PISTA</td><td>${Math.round(st.minutes)} MIN</td></tr>
          <tr><td>VELOCITÀ MAX</td><td>${st.topSpeed.toFixed(0)} KM/H</td></tr>
          <tr><td>CONTATTI MURO</td><td>${walls ? st.wallHits : '—'}</td></tr>
          <tr><td>GARE · VITTORIE</td><td>${st.races} · ${st.wins}</td></tr>
          <tr><td>MIGLIOR ARRIVO</td><td>${st.bestFinish ? `P${st.bestFinish}` : '—'}</td></tr>
          <tr><td>CAMPIONATI · VINTI</td><td>${series.completed} · ${series.won}</td></tr>
          <tr><td>GHOST RIVALE</td><td>${fmtLap3(loadRival(rk)?.lapTime ?? null)}</td></tr>
          ${oldBest !== null ? `<tr class="legacy"><td>CON IL VECCHIO BONUS</td><td>${fmtLap3(oldBest)}</td></tr>` : ''}
          ${legacy !== null ? `<tr class="legacy"><td>PRIMA DEI PILOTI</td><td>${fmtLap3(legacy)}</td></tr>` : ''}
        </table>
        <div class="garage-progress">${progressHtml(garageProgress())}${raceLine()}</div>`;
  };
  // how long each race lasts with this car here, from its reference lap
  const refLap = carRecord(car).laps[t.key]?.lap;
  const about = (laps: number): string => {
    const m = raceMinutes(laps, refLap);
    return m === null ? '' : ` <span class="sub">CIRCA ${m} MIN</span>`;
  };
  const raceLabel = (n: number) => (n === 1 ? `GARA · ${n} GIRO · 3 AVVERSARI` : `GARA · ${n} GIRI · 3 AVVERSARI`);
  const el = screen(`
      <div class="heading">MODALITÀ <span class="count">${esc(t.name.toUpperCase())} · ${car.name.toUpperCase()} · ${driver.short}</span></div>
      <div class="mode-cols"><div class="mode-left">
      <div class="list">
        <div class="item" data-item>PROVA LIBERA</div>
        ${RACE_LAPS.map((n) => `<div class="item" data-item>${raceLabel(n)}${about(n)}</div>`).join('')}
        <div class="mine-title cond-title">CONDIZIONI</div>
        ${conds.map((c) => `<div class="item setup-row" data-item><span class="label">${c.label}</span><span class="value"><span data-arrow="left">◀</span><span class="v">${c.value()}</span><span data-arrow="right">▶</span></span></div>`).join('')}
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="desc" id="mode-help"></div>
      </div>
      <div class="mine mode-data">
        <div id="mode-data">${dataHtml()}</div>
        <div class="card-actions">
          <span data-act="export">ESPORTA GHOST</span>
          <span data-act="import">IMPORTA RIVALE</span>
          <span data-act="clear">RIMUOVI RIVALE</span>
        </div>
      </div></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · E ESPORTA GHOST · I IMPORTA RIVALE · ESC / B INDIETRO</div>`);
  const help = [
    'Da solo in pista: cronometro, settori, ghost del giro migliore e rivale.',
    'Gara breve, un giro. Partenza da griglia (tu in fondo) con conto alla rovescia. Tre avversari sulla tua stessa auto, ognuno con il suo pilota e il suo passo: sorpassano e si difendono; i contatti sono fisici.',
    'Come sopra, su 3 giri: c\'è il tempo di recuperare un errore.',
    'Come sopra, su 5 giri: conta anche come gestisci la temperatura delle gomme.',
  ];
  const first = 1 + RACE_LAPS.length; // the first row of CONDIZIONI

  // ghost file actions: items of the list (keyboard, pad, touch), or the keys E / I
  const refreshData = () => { const box = el.querySelector('#mode-data'); if (box) box.innerHTML = dataHtml(); };
  const act = async (what: string) => {
    const rk = recKey();
    if (what === 'export') toast(downloadGhost(rk, t.key, car.id, driver.id) ? 'ghost esportato' : 'nessun giro valido da esportare');
    if (what === 'import') { const msg = await pickRivalFile(rk, t.key, car.id, driver.id); refreshData(); toast(msg); }
    if (what === 'clear') { clearRival(rk); refreshData(); }
  };
  const actItems = items(el, '[data-act]').map((b): NavItem => ({ el: b, select: () => void act(b.dataset.act!) }));
  const onKey = (e: KeyboardEvent) => {
    if (!el.isConnected) { removeEventListener('keydown', onKey); return; }
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyE') void act('export');
    if (e.code === 'KeyI') void act('import');
  };
  addEventListener('keydown', onKey);

  const back = () => driverSelect(ti, car, DRIVERS.indexOf(driver));
  const its = items(el);
  const condItems = conds.map((c, i) => {
    const row = its[first + i];
    const change = (d: number) => { c.step(d); row.querySelector('.v')!.textContent = c.value(); saveSetup(cs); el.querySelector('#mode-help')!.textContent = c.help; refreshData(); };
    return { el: row, left: () => change(-1), right: () => change(1), select: () => change(1) };
  });
  setNav(
    [
      { el: its[0], select: () => go(0) },
      ...RACE_LAPS.map((n, i) => ({ el: its[1 + i], select: () => go(n) })),
      ...condItems,
      { el: its[first + conds.length], select: back },
      ...actItems,
    ],
    {
      back,
      start,
      onFocus: (k) => { el.querySelector('#mode-help')!.textContent = k < first ? help[k] : k < first + conds.length ? conds[k - first].help : ''; },
    },
  );
}
