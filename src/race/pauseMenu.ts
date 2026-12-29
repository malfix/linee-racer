import { RESTART_RULE } from '../championship/series';
import type { ScreenChoice } from '../fullScreen';
import type { Hud } from '../hud';
import { CAMERA_PRESETS, type ChaseCamera } from '../render/chaseCamera';
import { IDEAL_LINE_LABEL, nextIdealLine } from '../render/idealLineRules';
import type { TouchControls } from '../touch';
import { el } from './dom';
import type { AnalysisScreen } from './analysisScreen';
import type { QualifyingSession } from './qualifying';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import type { SessionControl } from './sessionControl';
import type { Sound } from './sound';
import type { RaceState } from './state';
import type { World } from './world';

/** the pause menu: returns the function that pauses the session and opens it */
export function createPauseMenu(deps: {
  world: World;
  state: RaceState;
  laps: LapSession;
  overlay: Overlay;
  control: SessionControl;
  sound: Sound;
  chase: ChaseCamera;
  touch: TouchControls;
  hud: Hud;
  /** full screen, where the browser can give it */
  screen?: ScreenChoice | null;
  startReplay: (what: 'lap' | 'recent') => void;
  analysis: AnalysisScreen;
  qualifying?: QualifyingSession;
}): () => void {
  const { state, laps, overlay, control, chase, touch, hud, screen, startReplay, analysis, qualifying } = deps;
  const { audio, music, rumble } = deps.sound;
  const { trackEntry, idealLine } = deps.world;
  const { resume, resetToTrack, restart, toMenu } = control;

  return function pause(): void {
    if (state.paused || state.finish || state.stopped) return;
    state.paused = true;
    audio.suspend(true);
    rumble.stop();
    menu();
  };

  function menu(): void {
    // the race's quick actions live here too: on a phone they have no key
    const round = state.championship;
    const where = round ? `${round.def.name.toUpperCase()} · GARA ${round.round + 1} / ${round.save.rounds.length} · ${trackEntry.name.toUpperCase()}` : trackEntry.name.toUpperCase();
    // the rule of a championship round, where the choice is made
    const notes = round ? [...laps.progressNotes(), el('div', 'note', RESTART_RULE)] : laps.progressNotes();
    overlay.showMenu('PAUSA', where, notes, [
      { label: () => 'RIPRENDI', select: resume },
      ...(state.qualifying && qualifying ? [{ label: () => 'SALTA QUALIFICA', select: () => { qualifying.skip(); resume(); } }] : []),
      ...(state.field?.service?.canStop(state.field.player) && state.field.started ? [{
        label: () => `SOSTA AI BOX: ${state.field?.player.service?.wanted ? 'SÌ' : 'NO'}`,
        select: () => { const st = state.field?.player.service; if (st) st.wanted = !st.wanted; }, stay: true,
      }] : []),
      { label: () => 'RIMETTI IN PISTA', select: () => { resetToTrack(); resume(); } },
      { label: () => `CAMERA: ${CAMERA_PRESETS[chase.preset].name.toUpperCase()}`, select: () => { chase.cycle(); }, stay: true },
      { label: () => `TRAIETTORIA IDEALE: ${IDEAL_LINE_LABEL[idealLine.mode]}`, select: () => { idealLine.mode = nextIdealLine(idealLine.mode); }, stay: true },
      ...(touch.visible ? [{ label: () => `STERZO: ${touch.tiltOn ? 'INCLINA' : 'TRASCINA'}`, select: () => { void touch.toggleTilt(); }, stay: true }] : []),
      ...(touch.visible ? [{ label: () => `SENSIBILITÀ STERZO: ${touch.sense.toUpperCase()}`, select: () => { touch.cycleSense(); }, stay: true }] : []),
      ...(touch.visible ? [{ label: () => `PEDALI: ${touch.pedals === 'sinistra' ? 'A SINISTRA' : 'A DESTRA'}`, select: () => { touch.togglePedals(); }, stay: true }] : []),
      ...(screen?.offered ? [{ label: () => `SCHERMO INTERO: ${screen.chosen ? 'SÌ' : 'NO'}`, select: () => { screen.toggle(); }, stay: true }] : []),
      ...(analysis.ready ? [{ label: () => 'ANALISI DEL GIRO', select: () => analysis.open(menu) }] : []),
      // each replay is offered only when there is something to show
      ...(laps.lastLapClip ? [{ label: () => 'REPLAY ULTIMO GIRO', select: () => startReplay('lap') }] : []),
      ...(laps.replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
      ...(music ? [{ label: () => `MUSICA: ${music.current} ▶`, select: () => { music.next(); }, stay: true }] : []),
      { label: () => 'COMANDI', select: () => { resume(); hud.showControls(); } },
      { label: () => 'RICOMINCIA', select: () => { restart(); resume(); } },
      // a championship round is on its own circuit
      ...(round || state.daily || state.lesson ? [] : [{ label: () => 'CAMBIA PISTA', select: control.nextTrack }]),
      { label: () => 'MENU PRINCIPALE', select: toMenu },
    ], '↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B RIPRENDI', resume);
  }
}
