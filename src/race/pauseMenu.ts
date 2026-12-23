import type { Hud } from '../hud';
import { CAMERA_PRESETS, type ChaseCamera } from '../render/chaseCamera';
import type { TouchControls } from '../touch';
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
  startReplay: (what: 'lap' | 'recent') => void;
}): () => void {
  const { state, laps, overlay, control, chase, touch, hud, startReplay } = deps;
  const { audio, music, rumble } = deps.sound;
  const { trackEntry } = deps.world;
  const { resume, resetToTrack, restart, toMenu } = control;

  return function pause(): void {
    if (state.paused || state.finish || state.stopped) return;
    state.paused = true;
    audio.suspend(true);
    rumble.stop();
    // the race's quick actions live here too: on a phone they have no key
    overlay.showMenu('PAUSA', trackEntry.name.toUpperCase(), laps.progressNotes(), [
      { label: () => 'RIPRENDI', select: resume },
      { label: () => 'RIMETTI IN PISTA', select: () => { resetToTrack(); resume(); } },
      { label: () => `CAMERA: ${CAMERA_PRESETS[chase.preset].name.toUpperCase()}`, select: () => { chase.cycle(); }, stay: true },
      ...(touch.visible ? [{ label: () => `STERZO: ${touch.tiltOn ? 'INCLINA' : 'TRASCINA'}`, select: () => { void touch.toggleTilt(); }, stay: true }] : []),
      ...(touch.visible ? [{ label: () => `PEDALI: ${touch.pedals === 'sinistra' ? 'A SINISTRA' : 'A DESTRA'}`, select: () => { touch.togglePedals(); }, stay: true }] : []),
      // each replay is offered only when there is something to show
      ...(laps.lastLapClip ? [{ label: () => 'REPLAY ULTIMO GIRO', select: () => startReplay('lap') }] : []),
      ...(laps.replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
      ...(music ? [{ label: () => `MUSICA: ${music.current} ▶`, select: () => { music.next(); }, stay: true }] : []),
      { label: () => 'COMANDI', select: () => { resume(); hud.showControls(); } },
      { label: () => 'RICOMINCIA', select: () => { restart(); resume(); } },
      { label: () => 'CAMBIA PISTA', select: control.nextTrack },
      { label: () => 'MENU PRINCIPALE', select: toMenu },
    ], '↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B RIPRENDI', resume);
  };
}
