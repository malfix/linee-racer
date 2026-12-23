import { TYRES, type Car, type DiffType } from './physics/car';
import { setStickExponent } from './input';
import { saveItem } from './race/storage';
import { isElevationStyle, type ElevationStyle } from './render/elevationStyles';
import type { Sky, TimeOfDay, Weather } from './render/weather';
import type { Difficulty } from './opponents';

/**
 * Car setup chosen in the ASSETTO menu, saved in the browser.
 * Applied on top of the car's base parameters when a race starts.
 */
export type AidMode = 'serie' | 'on' | 'off';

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
  /** traction control / ABS: as the car left the factory, or forced on/off */
  tcMode: AidMode;
  absMode: AidMode;
  steerAssist: boolean;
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
  tcMode: 'serie',
  absMode: 'serie',
  steerAssist: true,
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
};

const KEY = 'linee-racer:setup';

/**
 * Version of the RILIEVO choice in the saved setup. Setups saved before the
 * dark green look became the default carry an old default, not a choice made
 * on purpose: they move to the current default once; later choices are kept.
 */
const ELEVATION_VERSION = 2;

export function loadSetup(): Setup {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return { ...DEFAULT_SETUP };
    const { elevationVersion, ...saved } = JSON.parse(s) as Partial<Setup> & { elevationVersion?: number };
    const out: Setup = { ...DEFAULT_SETUP, ...saved };
    if (elevationVersion !== ELEVATION_VERSION || !isElevationStyle(out.elevation)) out.elevation = DEFAULT_SETUP.elevation;
    return out;
  } catch {
    return { ...DEFAULT_SETUP };
  }
}

export function saveSetup(s: Setup): void {
  // when the storage is full old ghosts make room; if it is disabled the setup lasts for this session
  saveItem(KEY, JSON.stringify({ ...s, elevationVersion: ELEVATION_VERSION }));
}

const SPRING_SCALE = { morbide: 0.75, standard: 1, rigide: 1.35 } as const;

/** tyre name for a setup choice (-1 = the car's own) */
export function tyreChoiceName(i: number): string {
  return i < 0 ? 'di serie' : TYRES[i].name;
}

/**
 * Apply a setup to a car built from its base parameters.
 * `aids` = what the car had from the factory ("di serie").
 */
export function applySetup(car: Car, s: Setup, aids: { abs: boolean; tc: boolean } = { abs: true, tc: true }): void {
  if (s.tyreChoice >= 0) car.setTyres(TYRES[Math.min(TYRES.length - 1, s.tyreChoice)]);
  if (s.diff !== 'serie') car.setDiff(s.diff);
  const k = SPRING_SCALE[s.springs];
  const p = car.p;
  car.p = {
    ...p,
    brakeBias: Math.max(0.45, Math.min(0.85, p.brakeBias + s.brakeShift)),
    springFront: p.springFront * k,
    springRear: p.springRear * k,
    // dampers scale with sqrt(k) to keep the damping ratio
    damperFront: p.damperFront * Math.sqrt(k),
    damperRear: p.damperRear * Math.sqrt(k),
    // balance: stiffer front bar → understeer; stiffer rear bar → oversteer (scaled to the car's own bars)
    arbFront: Math.max(Math.min(2000, p.arbFront), p.arbFront * (1 - 0.2 * s.balance)),
    arbRear: Math.max(0.1 * p.arbRear, p.arbRear + 3500 * s.balance * (p.arbFront / 24000)),
  };
  const mode = (m: AidMode, serie: boolean) => (m === 'serie' ? serie : m === 'on');
  car.assists.tc = mode(s.tcMode, aids.tc);
  car.assists.abs = mode(s.absMode, aids.abs);
  setStickExponent(s.stickExp);
}

const LAST_CAR = 'linee-racer:auto';
/** the car last chosen in the menu (the setup screen measures that one) */
export function lastCarId(): string | null {
  try { return localStorage.getItem(LAST_CAR); } catch { return null; }
}
export function saveLastCarId(id: string): void {
  try { localStorage.setItem(LAST_CAR, id); } catch { /* storage disabled */ }
}
