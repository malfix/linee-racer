import { DIFFICULTY, type Difficulty } from '../opponents';
import { isQualityChoice, type QualityChoice } from '../render/quality';

/**
 * The session's URL parameters as checked values. A link can carry anything
 * (a typo, a hand-edited value, a hostile string): whatever is not a valid
 * value falls back to the setup's or to the default, instead of reaching the
 * track, the camera or the page as it is.
 */
export interface RaceConfig {
  /** laps of the race against the AI, 0 = free practice */
  raceLaps: number;
  /** where the car starts along the lap (m), null = the usual place before the line */
  startS: number | null;
  /** camera preset index */
  camera: number;
  difficulty: Difficulty;
  /** graphics quality: automatic, or one fixed step */
  quality: QualityChoice;
}

const MAX_RACE_LAPS = 99;

const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTY, v);

export function parseRaceConfig(
  params: URLSearchParams,
  setup: { camera: number; difficulty: string; quality?: string },
  env: { trackLength: number; cameras: number },
): RaceConfig {
  const num = (name: string): number | null => {
    const raw = params.get(name);
    if (raw === null || raw.trim() === '') return null;
    const v = Number(raw);
    return Number.isFinite(v) ? v : null;
  };
  const laps = num('gara');
  const raceLaps = laps !== null && Number.isInteger(laps) && laps >= 1 ? Math.min(laps, MAX_RACE_LAPS) : 0;

  const s = num('s');
  const L = env.trackLength;
  const startS = s === null ? null : ((s % L) + L) % L;

  const index = (v: number | null): number | null => (v !== null && Number.isInteger(v) && v >= 0 ? v % env.cameras : null);
  const camera = index(num('cam')) ?? index(setup.camera) ?? 0;

  const wanted = params.get('difficolta');
  const difficulty = isDifficulty(wanted) ? wanted : isDifficulty(setup.difficulty) ? setup.difficulty : 'facile';

  const asked = params.get('qualita');
  const quality = isQualityChoice(asked) ? asked : isQualityChoice(setup.quality) ? setup.quality : 'auto';

  return { raceLaps, startS, camera, difficulty, quality };
}
