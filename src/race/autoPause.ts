import type { CarAudio } from '../audio';
import { onWindowLeft } from '../fullScreen';
import { wasActivePad } from '../gamepad';
import type { RaceState } from './state';

/**
 * Leaving the game pauses it. Another tab or app, the window losing focus,
 * the controller unplugged: the game pauses. Where there is nothing to pause
 * (replay, results, demo) a hidden page at least goes silent.
 */
export function installAutoPause(deps: {
  state: RaceState;
  audio: CarAudio;
  canvas: HTMLCanvasElement;
  demo: boolean;
  replayActive: () => boolean;
  /** a replay is running: a frozen one has no engine note to bring back */
  replayPlaying: () => boolean;
  pause: () => void;
}): void {
  const { state, audio, canvas, demo, replayActive, replayPlaying, pause } = deps;
  const driving = () => !state.paused && !replayActive() && !state.finish && !demo && !state.stopped;
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
    if (state.stopped) return;
    if (document.hidden) {
      if (driving()) pause();
      else audio.suspend(true);
    } else if (replayActive() ? replayPlaying() : !state.paused) {
      audio.suspend(false);
    }
  });
  onWindowLeft(() => { if (driving()) pause(); });
  // the controller in hand, not a second one lying idle
  addEventListener('gamepaddisconnected', (e) => { if (driving() && state.lastSource === 'gamepad' && wasActivePad(e.gamepad)) pause(); });
  // a lost WebGL context draws nothing: do not let the car drive on blind
  canvas.addEventListener('webglcontextlost', () => { if (driving()) pause(); });
}
