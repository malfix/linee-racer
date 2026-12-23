import { Music, seedOf } from '../music';
import { CuePlayer } from '../cues';
import { createLimiter } from '../audioLimiter';
import { loadSetup } from '../setup';
import { sanitizeSetup } from './safe';

/**
 * The menu's music. Browsers start audio only after a gesture, and not every
 * event counts as one: a touch activates the page on `pointerup` / `touchend`,
 * not on `pointerdown`. So the context is created at the first event and
 * resumed at every gesture until it runs (and again if the browser suspends it).
 */
const AUDIO_GESTURES = ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click'] as const;
export let menuMusic: Music | null = null;
/** the blips of the menu's navigation, at the level of the VOLUME slider (through a limiter, like every sound of the race) */
export let menuCues: { player: CuePlayer; volume: GainNode } | null = null;
export const cueVolume = (v: number) => (Math.max(0, Math.min(10, v)) / 10) ** 2;
export function startMenuMusic(): void {
  let ctx: AudioContext | null = null;
  const go = () => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        menuMusic = new Music(ctx);
        menuMusic.setVolume(sanitizeSetup(loadSetup()).music);
        // a different calm song at each visit
        menuMusic.play(seedOf('menu') + Date.now() % 100000, 'menu');
        const limiter = createLimiter(ctx);
        limiter.output.connect(ctx.destination);
        const volume = ctx.createGain();
        volume.gain.value = cueVolume(sanitizeSetup(loadSetup()).volume);
        volume.connect(limiter.input);
        const player = new CuePlayer(ctx, volume);
        player.key = () => menuMusic?.key ?? null;
        menuCues = { player, volume };
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => { /* not a gesture yet: the next one retries */ });
    } catch { /* no Web Audio */ }
  };
  for (const ev of AUDIO_GESTURES) addEventListener(ev, go, true);
  // hook for the browser tests
  const w = window as unknown as { __lineeMenuAudioState?: () => string; __lineeMenuCues?: () => number };
  w.__lineeMenuAudioState = () => ctx?.state ?? 'none';
  w.__lineeMenuCues = () => menuCues?.player.played ?? 0;
}
