import type { CarAudio } from '../audio';
import { roundPoints } from '../championship/series';
import { tableOf } from '../championship/save';
import { PLAYER } from '../championship/standings';
import { driverById } from '../drivers';
import type { ScreenChoice } from '../fullScreen';
import { startRound } from '../menu/launch';
import { trackByKey } from '../tracks';
import { SKILL_MAX } from '../opponents';
import { el } from './dom';
import type { FlashQueue } from './flashQueue';
import type { AnalysisScreen } from './analysisScreen';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import type { RecapScreen } from './recapScreen';
import { formatLap } from './records';
import { classLetter } from '../lineup';
import { classify } from './results';
import type { SessionControl } from './sessionControl';
import type { RaceState } from './state';
import type { World } from './world';
import { styled } from '../style';

/** the results of a race: the classification, what was earned, and the ways on */
export function createResultsScreen(deps: {
  world: World;
  state: RaceState;
  laps: LapSession;
  overlay: Overlay;
  control: SessionControl;
  audio: CarAudio;
  flashQ: FlashQueue;
  /** full screen, where the browser can give it */
  screen?: ScreenChoice | null;
  startReplay: (what: 'lap' | 'recent') => void;
  analysis: AnalysisScreen;
  recap?: RecapScreen;
}) {
  const { state, laps, overlay, control, audio, flashQ, startReplay, analysis, recap } = deps;
  const { track, trackEntry } = deps.world;

  let resultsTable: HTMLElement | null = null;
  /** a championship round: what it paid, and the table after it */
  let roundNote: HTMLElement | null = null;
  let standingsTable: HTMLElement | null = null;
  /** the championship after this round, as saved: the points of the round and the table with its gaps */
  function fillChampionship(): void {
    const round = state.championship;
    if (!round || !roundNote || !standingsTable) return;
    if (!round.recorded) {
      // nothing is promised that was not saved: the round is still to drive when the championship is opened again
      roundNote.textContent = 'RISULTATO NON SALVATO: LA GARA SARÀ DA RIFARE';
      standingsTable.replaceChildren();
      return;
    }
    const save = round.save;
    const order = save.results[round.round];
    const table = tableOf(save);
    const mine = order.indexOf(PLAYER) + 1;
    const last = save.results.length === save.rounds.length;
    const place = table.find((row) => row.who === PLAYER)?.pos ?? 0;
    roundNote.textContent = `GARA ${round.round + 1} / ${save.rounds.length}: +${roundPoints(mine, order.length)} PUNTI CAMPIONATO`
      + (last ? ` · CAMPIONATO CONCLUSO: P${place}` : '');
    const head = el('tr');
    for (const text of ['POS', 'CAMPIONATO', 'PUNTI', 'DISTACCO']) head.append(el('th', '', text));
    const rows = table.map((row) => {
      const line = el('tr', row.who === PLAYER ? 'me' : '');
      const who = row.who === PLAYER ? `TU · ${driverById(save.driver).short}` : driverById(row.who).short;
      const got = roundPoints(order.indexOf(row.who) + 1, order.length);
      for (const text of [String(row.pos), who, `${row.points} (+${got})`, row.gap > 0 ? `−${row.gap}` : '—']) line.append(el('td', '', text));
      return line;
    });
    standingsTable.replaceChildren(head, ...rows);
  }
  /** the classification as it stands: times and gaps at the flag, estimates for the cars still racing */
  function fill(): void {
    const field = state.field;
    if (!field || !resultsTable) return;
    const me = field.player;
    const head = el('tr');
    const classes = field.racers.some((r) => r.cls !== me.cls);
    for (const text of ['POS', ...(classes ? ['CLASSE'] : []), 'PILOTA', 'AUTO', 'TEMPO', 'GIRO MIGLIORE', ...(field.service ? ['SOSTE'] : [])]) head.append(el('th', '', text));
    const rows = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }, state.finish?.called).map((row) => {
      const r = row.racer;
      const line = el('tr', r === me ? 'me' : '');
      const who = r === me ? `TU · ${r.driver.short}` : `${r.name} · BRAVURA ${Math.round(((r.skill ?? 0) * 100) / SKILL_MAX)}%`;
      for (const text of [String(row.pos), ...(classes ? [classLetter(field.racers, r.cls)] : []), who, r.entry.name.toUpperCase(), row.time, row.best + (row.fastest ? ' ★' : ''), ...(field.service ? [String(r.service!.stops)] : [])]) line.append(el('td', '', text));
      // the time already holds the penalty: say so beside it
      if (r.penalty > 0) line.children[classes ? 4 : 3].append(el('span', 'pen', ` (+${r.penalty} S)`));
      return line;
    });
    resultsTable.replaceChildren(head, ...rows);
    fillChampionship();
  }
  function show(): void {
    const field = state.field, finish = state.finish;
    if (!field || !finish) return;
    finish.shown = true;
    flashQ.clear();
    document.body.classList.add('results-mode');
    const total = field.racers.filter((r) => r.cls === field.player.cls).length, raceLaps = field.totalLaps;
    const classes = total < field.racers.length;
    /** first of everybody, not only of the class */
    const first = !classes || classify(field.racers, { totalLaps: raceLaps, length: track.length, t: field.t }, finish.called)[0].racer === field.player;
    const day = state.daily;
    const session = laps.session;
    const notes: HTMLElement[] = [];
    // (a borrowed car sets no record)
    if (session.record !== null && !deps.world.guestCar && !deps.world.arcade) notes.push(el('div', 'note', `NUOVO RECORD SUL GIRO: ${formatLap(session.record)}`));
    if (field.player.penalty > 0) notes.push(el('div', 'note', `PENALITÀ PER TAGLI DI PISTA: +${field.player.penalty} S`));
    if (day) {
      // the day's race can be driven again: its best result is what counts
      notes.push(el('div', 'note news', day.record === null ? 'RISULTATO NON SALVATO'
        : `${day.best ? 'MIGLIOR RISULTATO DI OGGI' : 'OGGI HAI FATTO MEGLIO'} · ${day.record.streak} ${day.record.streak === 1 ? 'GIORNO' : 'GIORNI DI FILA'}`));
    }
    notes.push(...laps.progressNotes());
    resultsTable = el('table', 'specs results');
    const round = state.championship;
    if (round) {
      roundNote = el('div', 'note news');
      standingsTable = el('table', 'specs results standings');
    }
    /** the next round of the championship, or its final table in the menu after the last one */
    const onward = () => {
      laps.persistStats();
      const save = round!.save;
      if (round!.recorded && save.results.length < save.rounds.length) startRound(save, (key) => trackByKey(key).name);
      else location.href = styled(`${location.pathname}?schermata=campionato`, location.search);
    };
    const next = round?.save.rounds[round.round + 1];
    const again = () => {
      deps.screen?.newRace(); // left during the last race: this one asks again
      control.restart();
      state.paused = false;
      audio.suspend(false);
      overlay.closeMenu();
      control.backToDriving();
    };
    overlay.showMenu(
      finish.pos === 1 ? (first ? 'VITTORIA' : 'VITTORIA DI CLASSE') : `ARRIVO · P${finish.pos} / ${total}${classes ? ' DI CLASSE' : ''}`,
      `${day ? 'GARA DEL GIORNO · ' : ''}${round ? `${round.def.name.toUpperCase()} · ` : ''}${trackEntry.name.toUpperCase()} · ${raceLaps} ${raceLaps === 1 ? 'GIRO' : 'GIRI'} · ${field.difficulty.toUpperCase()}`,
      [...notes, resultsTable, ...(round ? [roundNote!, standingsTable!] : [])],
      [
        // a championship round is driven once: its result at the flag stands, and the way on is the next round
        round
          ? { label: () => (round.recorded && next ? `PROSSIMA GARA: ${trackByKey(next.track).name.toUpperCase()}` : round.recorded ? 'CLASSIFICA FINALE' : 'CAMPIONATO'), select: onward }
          : { label: () => 'RIGIOCA', select: again },
        ...(recap?.ready ? [{ label: () => 'RIEPILOGO GARA', select: () => recap.open(show) }] : []),
        ...(laps.replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
        ...(analysis.ready ? [{ label: () => 'ANALISI DEL GIRO', select: () => analysis.open(show) }] : []),
        { label: () => 'MENU PRINCIPALE', select: control.toMenu },
      ],
      '↑↓ SCEGLI · INVIO / A CONFERMA',
    );
    fill();
  }

  return { fill, show };
}

export type ResultsScreen = ReturnType<typeof createResultsScreen>;
