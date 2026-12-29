import { DIFFICULTIES } from '../difficulty';
import { DIFFS, TYRES } from '../physics/car';
import { AID_MODES, DEFAULT_SETUP, type Setup } from '../setup';
import { CAMERA_PRESETS } from '../render/cameraPresets';
import { IDEAL_LINE_MODES } from '../render/idealLineRules';
import { isElevationStyle } from '../render/elevationStyles';
import { QUALITY_CHOICES } from '../render/quality';
import { sanitizeRules } from '../raceRules';
import { WEATHERS } from '../raceWeather';
import type { DrivingStats } from '../stats';

/**
 * Saved data as the menu can show it. What comes out of localStorage may be
 * damaged or written by another version of the game (an option list that got
 * shorter, a hand-edited save): each field is checked on its own and falls
 * back to its default, so one bad value cannot leave a screen blank.
 */
const oneOf = <T,>(allowed: readonly T[], v: unknown, def: T): T => (allowed.includes(v as T) ? (v as T) : def);
const int = (v: unknown, min: number, max: number, def: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def;
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);

export function sanitizeSetup(raw: Partial<Record<keyof Setup, unknown>> | null | undefined): Setup {
  const s = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SETUP;
  const shift = typeof s.brakeShift === 'number' && Number.isFinite(s.brakeShift) ? Math.max(-0.1, Math.min(0.1, s.brakeShift)) : d.brakeShift;
  return {
    tyreChoice: int(s.tyreChoice, -1, TYRES.length - 1, d.tyreChoice),
    diff: oneOf(['serie', ...DIFFS] as const, s.diff, d.diff),
    brakeShift: shift,
    springs: oneOf(['morbide', 'standard', 'rigide'] as const, s.springs, d.springs),
    balance: int(s.balance, -2, 2, d.balance),
    tcMode: oneOf(AID_MODES, s.tcMode, d.tcMode),
    absMode: oneOf(AID_MODES, s.absMode, d.absMode),
    steerAssist: bool(s.steerAssist, d.steerAssist),
    idealLine: oneOf(IDEAL_LINE_MODES, s.idealLine, d.idealLine),
    stickExp: oneOf([1.0, 1.4, 1.8, 2.2], s.stickExp, d.stickExp),
    camera: int(s.camera, 0, CAMERA_PRESETS.length - 1, d.camera),
    volume: int(s.volume, 0, 10, d.volume),
    gearbox: oneOf(['automatico', 'manuale'] as const, s.gearbox, d.gearbox),
    warmers: bool(s.warmers, d.warmers),
    rumble: int(s.rumble, 0, 10, d.rumble),
    elevation: isElevationStyle(s.elevation) ? s.elevation : d.elevation,
    weather: oneOf(WEATHERS, s.weather, d.weather),
    time: oneOf(['giorno', 'notte'] as const, s.time, d.time),
    carColor: oneOf(['colori', 'bianco'] as const, s.carColor, d.carColor),
    sky: oneOf(['azzurro', 'nero'] as const, s.sky, d.sky),
    music: int(s.music, 0, 10, d.music),
    difficulty: oneOf(DIFFICULTIES, s.difficulty, d.difficulty),
    rules: sanitizeRules(s.rules),
    quality: oneOf(QUALITY_CHOICES, s.quality, d.quality),
  };
}

export function sanitizeStats(raw: Partial<Record<keyof DrivingStats, unknown>> | null | undefined): DrivingStats {
  const s = raw && typeof raw === 'object' ? raw : {};
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return {
    laps: Math.round(num(s.laps)),
    distanceKm: num(s.distanceKm),
    minutes: num(s.minutes),
    topSpeed: num(s.topSpeed),
    bestLap: num(s.bestLap) || null,
    wallHits: Math.round(num(s.wallHits)),
    races: Math.round(num(s.races)),
    wins: Math.round(num(s.wins)),
    bestFinish: Math.round(num(s.bestFinish)) || null,
  };
}

/** sum of saved best sectors, or null when any is missing or not a time */
export function idealLap(best: unknown): number | null {
  if (!Array.isArray(best) || !best.length) return null;
  let sum = 0;
  for (const x of best) {
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) return null;
    sum += x;
  }
  return sum;
}
