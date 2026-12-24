import type { CarAudio } from '../audio';
import { SKILL_MAX } from '../opponents';
import { el } from './dom';
import type { FlashQueue } from './flashQueue';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import { formatLap } from './records';
import { classify } from './results';
import type { SessionControl } from './sessionControl';
import type { RaceState } from './state';
import type { World } from './world';

/** the results of a race: the classification, what was earned, and the ways on */
export function createResultsScreen(deps: {
  world: World;
  state: RaceState;
  laps: LapSession;
  overlay: Overlay;
  control: SessionControl;
  audio: CarAudio;
  flashQ: FlashQueue;
  startReplay: (what: 'lap' | 'recent') => void;
}) {
  const { state, laps, overlay, control, audio, flashQ, startReplay } = deps;
  const { track, trackEntry } = deps.world;

  let resultsTable: HTMLElement | null = null;
  /** the classification as it stands: times and gaps at the flag, estimates for the cars still racing */
  function fill(): void {
    const field = state.field;
    if (!field || !resultsTable) return;
    const me = field.player;
    const head = el('tr');
    for (const text of ['POS', 'PILOTA', 'AUTO', 'TEMPO', 'GIRO MIGLIORE']) head.append(el('th', '', text));
    const rows = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }, state.finish?.called).map((row) => {
      const r = row.racer;
      const line = el('tr', r === me ? 'me' : '');
      const who = r === me ? `TU · ${r.driver.short}` : `${r.name} · BRAVURA ${Math.round(((r.skill ?? 0) * 100) / SKILL_MAX)}%`;
      for (const text of [String(row.pos), who, r.entry.name.toUpperCase(), row.time, row.best + (row.fastest ? ' ★' : '')]) line.append(el('td', '', text));
      // the time already holds the penalty: say so beside it
      if (r.penalty > 0) line.children[3].append(el('span', 'pen', ` (+${r.penalty} S)`));
      return line;
    });
    resultsTable.replaceChildren(head, ...rows);
  }
  function show(): void {
    const field = state.field, finish = state.finish;
    if (!field || !finish) return;
    finish.shown = true;
    flashQ.clear();
    document.body.classList.add('results-mode');
    const total = field.racers.length, raceLaps = field.totalLaps;
    const session = laps.session;
    const notes: HTMLElement[] = [];
    if (session.record !== null) notes.push(el('div', 'note', `NUOVO RECORD SUL GIRO: ${formatLap(session.record)}`));
    if (field.player.penalty > 0) notes.push(el('div', 'note', `PENALITÀ PER TAGLI DI PISTA: +${field.player.penalty} S`));
    notes.push(...laps.progressNotes());
    resultsTable = el('table', 'specs results');
    const again = () => {
      control.restart();
      state.paused = false;
      audio.suspend(false);
      overlay.closeMenu();
      control.backToDriving();
    };
    overlay.showMenu(
      finish.pos === 1 ? 'VITTORIA' : `ARRIVO · P${finish.pos} / ${total}`,
      `${trackEntry.name.toUpperCase()} · ${raceLaps} ${raceLaps === 1 ? 'GIRO' : 'GIRI'} · ${field.difficulty.toUpperCase()}`,
      [...notes, resultsTable],
      [
        { label: () => 'RIGIOCA', select: again },
        ...(laps.replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
        { label: () => 'MENU PRINCIPALE', select: control.toMenu },
      ],
      '↑↓ SCEGLI · INVIO / A CONFERMA',
    );
    fill();
  }

  return { fill, show };
}

export type ResultsScreen = ReturnType<typeof createResultsScreen>;
