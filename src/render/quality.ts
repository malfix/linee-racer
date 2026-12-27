/**
 * Graphics quality: what a frame costs the GPU, in a few steps, and the
 * automatic choice among them.
 *
 * The scene is drawn into a multisampled half-float target and then glows
 * (src/render/postfx.ts, src/race/stage.ts): on a slow GPU that, not the
 * game logic, is what a frame waits for. Each step keeps the vector look and
 * gives up what shows least first: the glow, then pixels and the reflections
 * on a wet road and the oldest tyre marks, then samples, the trackside detail,
 * most of the spray and the light on the asphalt. (The headlights lighting the lines at night and
 * the lamps of the cars stay at every step: they are what the night is read by.)
 *
 * IMPOSTAZIONI → GRAFICA → QUALITÀ: AUTOMATICA (the default) measures the
 * frame time while driving and moves between the steps; ALTA, MEDIA and
 * BASSA stay where they are.
 */

export type QualityChoice = 'auto' | 'alta' | 'media' | 'bassa';
export const QUALITY_CHOICES: readonly QualityChoice[] = ['auto', 'alta', 'media', 'bassa'];
export const isQualityChoice = (v: unknown): v is QualityChoice => QUALITY_CHOICES.includes(v as QualityChoice);
/** as the settings show them (Italian; English in src/i18n/uiEn.ts) */
export const QUALITY_LABEL: Record<QualityChoice, string> = { auto: 'AUTOMATICA', alta: 'ALTA', media: 'MEDIA', bassa: 'BASSA' };

export interface QualityLevel {
  /** share of the capped pixel ratio (src/render/postfx.ts renderPixelRatio) to render at */
  scale: number;
  /** samples of the scene target */
  samples: number;
  /** the glow pass runs (when the player has not switched it off with B) */
  glow: boolean;
  /** the trackside detail is drawn: behind the barriers of a street circuit, fences, marshal posts, footbridges (src/render/trackside.ts) */
  detail: boolean;
  /** a wet road mirrors the cars, the barriers and the start lights (src/render/nightLight.ts) */
  mirror: boolean;
  /** share of the spray streaks behind the cars in the rain; under a half, the veil of spray over the view goes too (src/render/spray.ts) */
  spray: number;
  /** the asphalt shows the pool of the headlights at night and the sky's sheen in the rain; without it, it is the plain black fill */
  roadGlow: boolean;
  /** share of the tyre marks on the track that is drawn, the newest first (src/render/tyreMarks.ts) */
  marks: number;
}

/** from the full picture down; AUTOMATICA walks this list one step at a time */
export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { scale: 1, samples: 4, glow: true, detail: true, mirror: true, spray: 1, roadGlow: true, marks: 1 },
  { scale: 1, samples: 4, glow: false, detail: true, mirror: true, spray: 1, roadGlow: true, marks: 1 },
  { scale: 0.75, samples: 4, glow: false, detail: true, mirror: false, spray: 0.5, roadGlow: true, marks: 0.5 },
  { scale: 0.6, samples: 2, glow: false, detail: false, mirror: false, spray: 0.25, roadGlow: false, marks: 0.25 },
];

/** the step a manual choice stays on */
export const FIXED_LEVEL: Record<Exclude<QualityChoice, 'auto'>, number> = { alta: 0, media: 1, bassa: 3 };

/** a frame at 60 Hz */
const BUDGET_MS = 1000 / 60;
/** the mean frame time of a window above this is a display that is not being kept up with (under 52 frames a second) */
const SLOW_MS = BUDGET_MS * 1.15;
/** driving time judged together (ms) */
const WINDOW_MS = 1500;
/**
 * A frame this long, alone, is a hitch of something else (the tab coming
 * back, a garbage collection, a download): not the GPU's steady cost. Three
 * in a row are the frame rate itself.
 */
const HITCH_MS = 100;
const HITCH_RUN = 3;
/** driving time ignored after a change (ms): buffers are reallocated and shaders compiled */
const SETTLE_MS = 700;
/** slow windows in a row before stepping down: one is a busy moment, two is the picture */
const SLOW_WINDOWS = 2;
/** seconds of smooth driving before the higher step is tried again; doubles every time the try fails */
export const RETRY_S = 20;
export const RETRY_MAX_S = 320;
/** a step up that is slow again within this many seconds was a failed try */
const TRIAL_S = 6;

/** where the automatic choice stands: kept between races (KEYS.autoQuality), so a slow device does not start each one at the top */
export interface AutoQualityState {
  /** index into QUALITY_LEVELS */
  level: number;
  /** seconds to wait before the next try of the step above */
  retry: number;
}

/** a saved state as a valid one (a damaged or older value starts from the top) */
export function parseAutoQuality(json: string | null, levels = QUALITY_LEVELS.length): AutoQualityState {
  const top: AutoQualityState = { level: 0, retry: RETRY_S };
  try {
    const o: unknown = json ? JSON.parse(json) : null;
    if (!o || typeof o !== 'object') return top;
    const { level, retry } = o as Record<string, unknown>;
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level >= levels) return top;
    const r = typeof retry === 'number' && Number.isFinite(retry) ? Math.max(RETRY_S, Math.min(RETRY_MAX_S, retry)) : RETRY_S;
    return { level, retry: r };
  } catch {
    return top;
  }
}

/**
 * The automatic choice. A display that syncs at 60 Hz hides how much room is
 * left: a frame takes 16.7 ms whether the GPU needs 5 or 15. So the way up is
 * a try: after a smooth while the higher step is put back; if the frame time
 * suffers at once, it is given up again and the next try waits twice as long.
 * A machine that can not hold a step therefore stutters for a moment after
 * 20 s, 40 s, 80 s … and at most every five minutes from then on.
 */
export class AutoQuality {
  /** index into QUALITY_LEVELS */
  level: number;
  private sum = 0;
  private n = 0;
  private skip = SETTLE_MS;
  private slowRun = 0;
  private hitchRun = 0;
  /** seconds of driving since the last change */
  private since = 0;
  private retry: number;
  /** the last change was a step up being tried */
  private trying = false;

  constructor(private levels = QUALITY_LEVELS.length, start: AutoQualityState = { level: 0, retry: RETRY_S }) {
    this.level = Math.max(0, Math.min(levels - 1, start.level));
    this.retry = start.retry;
  }

  /** what to keep for the next race */
  get state(): AutoQualityState {
    return { level: this.level, retry: this.retry };
  }

  /** forget the frames measured so far (a pause, the tab coming back) */
  settle(): void {
    this.sum = this.n = 0;
    this.slowRun = 0;
    this.hitchRun = 0;
    this.skip = SETTLE_MS;
  }

  /**
   * One driving frame, `ms` after the previous one. Returns the new level
   * when it changes, null otherwise.
   */
  frame(ms: number): number | null {
    if (!(ms > 0)) return null;
    if (ms >= HITCH_MS) {
      if (++this.hitchRun < HITCH_RUN) return null;
      ms = HITCH_MS; // a slide show: counted, but one endless frame does not outweigh the rest
    } else this.hitchRun = 0;
    if (this.skip > 0) { this.skip -= ms; return null; }
    this.since += ms / 1000;
    this.sum += ms;
    this.n++;
    if (this.sum < WINDOW_MS) return null;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;

    if (mean > SLOW_MS) {
      // a try that fails is given up at the first slow window: the step below was known to be smooth
      const failedTry = this.trying && this.since < TRIAL_S;
      if (!failedTry && ++this.slowRun < SLOW_WINDOWS) return null;
      if (this.level >= this.levels - 1) { this.slowRun = 0; return null; }
      this.retry = failedTry ? Math.min(RETRY_MAX_S, this.retry * 2) : this.retry;
      return this.move(this.level + 1, false);
    }
    this.slowRun = 0;
    if (this.trying && this.since >= TRIAL_S) { this.trying = false; this.retry = RETRY_S; } // the try held
    if (this.level > 0 && this.since >= this.retry) return this.move(this.level - 1, true);
    return null;
  }

  private move(level: number, trying: boolean): number {
    this.level = level;
    this.trying = trying;
    this.since = 0;
    this.settle();
    return level;
  }
}
