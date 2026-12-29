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
import { raceLapsFor, raceMinutes } from '../../race/formats';
import { rulesFor, rulesQuery } from '../../raceRules';
import { WEATHERS } from '../../raceWeather';
import { rulesLine } from './raceRules';
import { isOldPhysics } from '../../physicsEra';
import { esc } from '../../util/html';
import { startSession } from '../launch';
import type { NavItem } from '../nav';
import { olderSessionTables, sessionRecordKey } from '../sessionKey';
import { sanitizeSetup, sanitizeStats } from '../safe';
import { fmtLap3, idealOf, progressHtml } from './shared';
import type { MenuContext } from '../context';

// ---------------- mode: free practice or race against the AI, with this car and driver's records ----------------
export function openModeSelect(ctx: MenuContext, ti: number, car: CarEntry, driver: DriverEntry, start = 0): void {
  const { screen, items, setNav, toast } = ctx;
  const { driverSelect } = ctx.go;
  const t = ctx.tracks[ti].entry;
  const go = (laps: number) => startSession(t, car, driver, laps, laps > 0 ? rulesQuery(rulesFor(cs.rules, laps)) : {});
  const walls = ctx.tracks[ti].geo.walls;
  // race conditions: chosen here, for this race (saved for the next one)
  const cs = sanitizeSetup(loadSetup());
  const cyc = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
  const conds: { label: string; value: () => string; step: (d: number) => void; help: string }[] = [
    { label: 'DIFFICOLTÀ', value: () => cs.difficulty.toUpperCase(), step: (d) => (cs.difficulty = cyc(DIFFICULTIES, cs.difficulty, d)),
      help: 'Gli avversari in gara, misurati sul limite dell\'auto su quella pista (il giro più veloce che la fisica concede). Facile: il più veloce gira il 35-47% più lento del limite e frenano presto; per vincere basta un giro pulito, senza fretta. Medio: l\'11-15% più lento del limite; servono giri buoni e sorpassi decisi. Difficile: il 3-5%, frenano tardi e si attaccano in scia; si vince di poco, vicino al limite e senza errori. Esperto: al limite; il più veloce gira sul tempo di riferimento dell\'auto (quello di CLASSIFICHE), a un 2-3% dal giro perfetto. In griglia il più veloce parte davanti, tu in fondo.' },
    { label: 'METEO', value: () => cs.weather.toUpperCase(), step: (d) => (cs.weather = cyc(WEATHERS, cs.weather, d)),
      help: 'Pioggia: pista bagnata. Le gomme stradali scolpite tengono circa 3/4 del grip, le semi-slick circa metà, le slick da corsa meno ancora: sul bagnato le mescole si equivalgono e le stradali sono le più sicure (G cambia gomme in pista). I tempi sul bagnato hanno record e ghost a parte. Variabile: nelle gare da 3 giri in su la pioggia arriva o smette mentre corri e la pista si bagna o si asciuga; ai box ci sono le gomme da pioggia, e quando fermarti lo decidi tu (P o croce su). I giri di quelle gare non fanno record; in prova e nelle gare più corte è asciutto.' },
    { label: 'ORA', value: () => cs.time.toUpperCase(), step: () => (cs.time = cs.time === 'giorno' ? 'notte' : 'giorno'),
      help: 'Notte: si vede solo fin dove arrivano i fari, circa 150 m; le linee svaniscono nel buio con la distanza. Non cambia la fisica.' },
  ];
  // wet laps have their own records, ghost and rival: the panel follows METEO, like the race
  const recKey = () => sessionRecordKey(t.key, car.id, driver.id, cs.weather === 'pioggia');
  const olderTables = () => olderSessionTables(t.key, car.id, driver.id, cs.weather === 'pioggia');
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
    // records made with an older physics or the driver's previous bonus: the laps are shown as old, the driving still counts
    const older = olderTables().map((o) => ({ ...o, stats: sanitizeStats(loadStats(o.key)), ghost: loadGhost(o.key)?.lapTime }));
    const st = older.reduce((sum, o) => withOlderDriving(sum, o.stats), own);
    const oldBest = (oldPhysics: boolean, oldBonus: boolean) =>
      bestLapOf(...older.filter((o) => o.oldPhysics === oldPhysics && o.oldBonus === oldBonus).flatMap((o) => [o.ghost, o.stats.bestLap]));
    const oldPhysics = older.filter((o) => o.oldPhysics && !o.oldBonus);
    // the faster of the ghost's lap and the statistics', as the race shows it
    const best = bestLapOf(loadGhost(rk)?.lapTime, st.bestLap);
    // best dry lap made before drivers existed: shown, but not counted as this driver's
    const lk = legacyRecordKey(t.key, car.id);
    const legacy = cs.weather === 'pioggia' ? null : bestLapOf(loadGhost(lk)?.lapTime, sanitizeStats(loadStats(lk)).bestLap);
    const rival = loadRival(rk);
    const oldRow = (label: string, lap: number | null) => (lap === null ? '' : `<tr class="legacy"><td>${label}</td><td>${fmtLap3(lap)}</td></tr>`);
    // everything driven with an older physics, under one heading
    const oldRows = [
      oldRow('GIRO MIGLIORE', oldBest(true, false)),
      oldRow('GIRO IDEALE', bestLapOf(...oldPhysics.map((o) => idealOf(o.key)))),
      oldRow('GHOST RIVALE', bestLapOf(...oldPhysics.map((o) => loadRival(o.key)?.lapTime))),
      oldRow('CON IL VECCHIO BONUS', oldBest(true, true)),
      oldRow('PRIMA DEI PILOTI', legacy),
    ].join('');
    return `
        <div class="mine-title">I TUOI DATI · ${car.name.toUpperCase()} · ${driver.short} · ${cs.weather === 'pioggia' ? 'PIOGGIA' : 'ASCIUTTO'}</div>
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
          <tr><td>GHOST RIVALE</td><td>${fmtLap3(rival?.lapTime ?? null)}${rival && isOldPhysics(rival.physics) ? ' · VECCHIA FISICA' : ''}</td></tr>
          ${oldRow('CON IL VECCHIO BONUS', oldBest(false, true))}
          ${oldRows && `<tr class="legacy era"><td colspan="2">VECCHIA FISICA · NON CONFRONTABILE</td></tr>${oldRows}`}
        </table>
        <div class="garage-progress">${progressHtml(garageProgress())}${raceLine()}</div>`;
  };
  // how long each race lasts with this car here, from its reference lap
  const refLap = carRecord(car).laps[t.key]?.lap;
  const about = (laps: number): string => {
    const m = raceMinutes(laps, refLap);
    return m === null ? '' : ` <span class="sub">CIRCA ${m} MIN</span>`;
  };
  const races = raceLapsFor(refLap);
  const raceLabel = (n: number) => `GARA · ${n} ${n === 1 ? 'GIRO' : 'GIRI'}`;
  const el = screen(`
      <div class="heading">MODALITÀ <span class="count">${esc(t.name.toUpperCase())} · ${car.name.toUpperCase()} · ${driver.short}</span></div>
      <div class="mode-cols"><div class="mode-left">
      <div class="list">
        <div class="item" data-item>PROVA LIBERA</div>
        ${races.map((n) => `<div class="item" data-item>${raceLabel(n)}${about(n)}</div>`).join('')}
        <div class="mine-title cond-title">CONDIZIONI</div>
        ${conds.map((c) => `<div class="item setup-row" data-item><span class="label">${c.label}</span><span class="value"><span data-arrow="left">◀</span><span class="v">${c.value()}</span><span data-arrow="right">▶</span></span></div>`).join('')}
        <div class="item" data-item>REGOLE DI GARA<span class="sub-line">${rulesLine(cs.rules)}</span></div>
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
    'Gara breve, un giro. Partenza da griglia (tu in fondo, se non c\'è la qualifica) con conto alla rovescia. Gli avversari hanno ognuno il suo pilota e il suo passo: sorpassano e si difendono; i contatti sono fisici. Quanti sono e su quali auto lo dicono le regole di gara.',
    'Come sopra, su 3 giri: c\'è il tempo di recuperare un errore.',
    'Come sopra, su 5 giri: conta anche come gestisci la temperatura delle gomme.',
    ...(races.length > 3 ? ['La gara lunga, 10 giri: quella giusta per usura, benzina e soste ai box.'] : []),
  ];
  const first = 1 + races.length; // the first row of CONDIZIONI

  // ghost file actions: items of the list (keyboard, pad, touch), or the keys E / I
  const refreshData = () => { const box = el.querySelector('#mode-data'); if (box) box.innerHTML = dataHtml(); };
  const act = async (what: string) => {
    const rk = recKey();
    if (what === 'export') {
      // no lap with today's physics yet: the ghost of the older one, and the file says so
      const save = (key: string) => downloadGhost(key, t.key, car.id, driver.id);
      const old = () => olderTables().some((o) => o.oldPhysics && !o.oldBonus && save(o.key));
      toast(save(rk) ? 'ghost esportato' : old() ? 'ghost esportato: vecchia fisica' : 'nessun giro valido da esportare');
    }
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
      ...races.map((n, i) => ({ el: its[1 + i], select: () => go(n) })),
      ...condItems,
      { el: its[first + conds.length], select: () => ctx.go.raceRules(ti, car, driver, first + conds.length) },
      { el: its[first + conds.length + 1], select: back },
      ...actItems,
    ],
    {
      back,
      start,
      onFocus: (k) => { el.querySelector('#mode-help')!.textContent = k < first ? help[k] : k < first + conds.length ? conds[k - first].help
        : k === first + conds.length ? 'Avversari, auto in griglia, qualifica, partenza, usura e soste, danni: valgono per tutte le gare che lanci da qui.' : ''; },
    },
  );
}
