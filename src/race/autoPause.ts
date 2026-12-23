import type { CarAudio } from '../audio';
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
  pause: () => void;
}): void {
  const { state, audio, canvas, demo, replayActive, pause } = deps;
  const driving = () => !state.paused && !replayActive() && !state.finish && !demo && !state.stopped;
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
    if (state.stopped) return;
    if (document.hidden) {
      if (driving()) pause();
      else audio.suspend(true);
    } else if (replayActive() || !state.paused) {
      audio.suspend(false);
    }
  });
  addEventListener('blur', () => { if (driving()) pause(); });
  addEventListener('gamepaddisconnected', () => { if (driving() && state.lastSource === 'gamepad') pause(); });
  // a lost WebGL context draws nothing: do not let the car drive on blind
  canvas.addEventListener('webglcontextlost', () => { if (driving()) pause(); });
}
