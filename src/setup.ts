import { TYRES, type Car, type DiffType } from './physics/car';
import { setStickExponent } from './input';
import { KEYS } from './storage/keys';
import { loadItem, putItem, saveItem } from './storage/store';
import { isElevationStyle, type ElevationStyle } from './render/elevationStyles';
import type { Sky, TimeOfDay, Weather } from './render/weather';
import type { Difficulty } from './opponents';
import type { IdealLineMode } from './render/idealLineRules';
import type { QualityChoice } from './render/quality';
import { PLAIN_RULES, type RaceRules } from './raceRules';

/**
 * Car setup chosen in the ASSETTO menu, saved in the browser.
 * Applied on top of the car's base parameters when a race starts.
 */
/**
 * 'auto' (the default): on while the pedals are keys or on-screen buttons,
 * which cannot be eased the way a foot does; as the real car with the
 * analogue triggers of a gamepad. 'serie': always as the real car.
 */
export type AidMode = 'auto' | 'serie' | 'on' | 'off';
export const AID_MODES: readonly AidMode[] = ['auto', 'serie', 'on', 'off'];

/**
 * Whether an aid is working: `serie` = the real car had it, `digitalPedals` =
 * the driver is on keys or on-screen pedals. No car parameter is touched: the
 * aid is the car's own simulated ABS / traction control.
 */
export function aidOn(mode: AidMode, serie: boolean, digitalPedals: boolean): boolean {
  if (mode === 'auto') return serie || digitalPedals;
  return mode === 'serie' ? serie : mode === 'on';
}

export interface Setup {
  /** index into TYRES, -1 = the car's own tyres (di serie) */
  tyreChoice: number;
  /** "serie" keeps the car's own differential */
  diff: DiffType | 'serie';
  /** shift of the brake balance from the car's own (−0.10…+0.10, + = more on the front) */
  brakeShift: number;
  /** spring + damper stiffness */
  springs: 'morbide' | 'standard' | 'rigide';
  /** anti-roll bar balance: −2 (more understeer, stable) … +2 (more oversteer, agile) */
  balance: number;
  /** traction control / ABS: by the pedals in use, as the car left the factory, or forced on/off */
  tcMode: AidMode;
  absMode: AidMode;
  steerAssist: boolean;
  /** the racing line drawn on the road: off, only where to lift and brake, or all of it */
  idealLine: IdealLineMode;
  /** gamepad stick response exponent */
  stickExp: number;
  /** default camera preset index */
  camera: number;
  /** master volume 0..10 */
  volume: number;
  gearbox: 'automatico' | 'manuale';
  /** tyre warmers: start with tyres in the working window (otherwise cold) */
  warmers: boolean;
  /** gamepad vibration intensity 0..10 */
  rumble: number;
  /** how hills and crests are drawn */
  elevation: ElevationStyle;
  /** wet track: less grip (more for sticky tyres), rain drawn */
  weather: Weather;
  /** night: only what the headlights reach */
  time: TimeOfDay;
  /** car lines in the car's own colour, or all white */
  carColor: 'colori' | 'bianco';
  /** daytime sky: light blue, or black like the classic vector display */
  sky: Sky;
  /** music volume 0..10 */
  music: number;
  /** opponents' pace and racecraft */
  difficulty: Difficulty;
  /** the rules of the races started from the mode screen */
  rules: RaceRules;
  /** graphics quality: chosen by the measured frame time, or fixed (src/render/quality.ts) */
  quality: QualityChoice;
}

/** settings sections (IMPOSTAZIONI) */
export type SetupGroup = 'auto' | 'guida' | 'grafica' | 'audio';
/** what "factory setup" resets: the car setup only */
export const AUTO_KEYS: (keyof Setup)[] = ['tyreChoice', 'warmers', 'diff', 'brakeShift', 'springs', 'balance'];

export const DEFAULT_SETUP: Setup = {
  tyreChoice: -1,
  diff: 'serie',
  brakeShift: 0,
  springs: 'standard',
  balance: 0,
  tcMode: 'auto',
  absMode: 'auto',
  steerAssist: true,
  idealLine: 'off',
  stickExp: 1.8,
  camera: 0,
  volume: 7,
  gearbox: 'automatico',
  warmers: true,
  rumble: 6,
  elevation: 'verde',
  weather: 'asciutto',
  time: 'giorno',
  carColor: 'colori',
  sky: 'azzurro',
  music: 5,
  difficulty: 'facile',
  rules: PLAIN_RULES,
  quality: 'auto',
};

const KEY = KEYS.setup;

/**
 * Version of the RILIEVO choice in the saved setup. Setups saved before the
 * dark green look became the default carry an old default, not a choice made
 * on purpose: they move to the current default once; later choices are kept.
 */
const ELEVATION_VERSION = 2;

/**
 * Version of the aids in the saved setup. Before 'auto' existed 'serie' was
 * the default, saved with everything else the first time any setting changed:
 * it moves to 'auto' once. A forced 'on' or 'off' was a choice and is kept,
 * and so is a 'serie' picked from now on.
 */
const AIDS_VERSION = 2;

export function loadSetup(): Setup {
  const s = loadItem(KEY);
  if (!s) return { ...DEFAULT_SETUP };
  try {
    const { elevationVersion, aidsVersion, ...saved } = JSON.parse(s) as Partial<Setup> & { elevationVersion?: number; aidsVersion?: number };
    const out: Setup = { ...DEFAULT_SETUP, ...saved };
    if (aidsVersion !== AIDS_VERSION) {
      if (out.tcMode === 'serie') out.tcMode = DEFAULT_SETUP.tcMode;
      if (out.absMode === 'serie') out.absMode = DEFAULT_SETUP.absMode;
    }
    if (elevationVersion !== ELEVATION_VERSION || !isElevationStyle(out.elevation)) out.elevation = DEFAULT_SETUP.elevation;
    return out;
  } catch {
    return { ...DEFAULT_SETUP };
  }
}

export function saveSetup(s: Setup): void {
  // when the storage is full old ghosts make room; if it is disabled the setup lasts for this session
  saveItem(KEY, JSON.stringify({ ...s, elevationVersion: ELEVATION_VERSION, aidsVersion: AIDS_VERSION }));
}

/** share of the roll stiffness of the car that a step of the balance moves from the front bar to the rear one: the same feel on a car with a big front bar (a Delta) and on one with a big rear bar (a Golf) */
const BALANCE_STEP = 0.06;

const SPRING_SCALE = { morbide: 0.75, standard: 1, rigide: 1.35 } as const;

/** tyre name for a setup choice (-1 = the car's own) */
export function tyreChoiceName(i: number): string {
  return i < 0 ? 'di serie' : TYRES[i].name;
}

/**
 * Apply a setup to a car built from its base parameters.
 * `aids` = what the car had from the factory ("di serie"); `digitalPedals` =
 * the driver is on keys or on-screen pedals (see `AidMode`).
 */
export function applySetup(car: Car, s: Setup, aids: { abs: boolean; tc: boolean } = { abs: true, tc: true }, digitalPedals = true): void {
  if (s.tyreChoice >= 0) car.setTyres(TYRES[Math.min(TYRES.length - 1, s.tyreChoice)]);
  if (s.diff !== 'serie') car.setDiff(s.diff);
  const k = SPRING_SCALE[s.springs];
  const p = car.p;
  // roll stiffness of springs and bars, both axles: what the balance moves from one bar to the other
  const roll = (p.springFront + p.springRear) / 2 + p.arbFront + p.arbRear;
  const moved = BALANCE_STEP * s.balance * roll;
  // (a bar can only give what it has: past that the other one goes on alone)
  const bar = (now: number, to: number): number => Math.max(0.1 * now, to);
  car.p = {
    ...p,
    brakeBias: Math.max(0.45, Math.min(0.85, p.brakeBias + s.brakeShift)),
    springFront: p.springFront * k,
    springRear: p.springRear * k,
    // dampers scale with sqrt(k) to keep the damping ratio
    damperFront: p.damperFront * Math.sqrt(k),
    damperRear: p.damperRear * Math.sqrt(k),
    // balance: stiffer front bar → understeer; stiffer rear bar → oversteer
    arbFront: bar(p.arbFront, p.arbFront - moved),
    arbRear: bar(p.arbRear, p.arbRear + moved),
  };
  car.assists.tc = aidOn(s.tcMode, aids.tc, digitalPedals);
  car.assists.abs = aidOn(s.absMode, aids.abs, digitalPedals);
  setStickExponent(s.stickExp);
}

/** the car last chosen in the menu (the setup screen measures that one) */
export function lastCarId(): string | null {
  return loadItem(KEYS.lastCar);
}
export function saveLastCarId(id: string): void {
  putItem(KEYS.lastCar, id);
}
