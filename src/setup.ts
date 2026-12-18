import { TYRES, type Car, type DiffType } from './physics/car';
import { setStickExponent } from './input';

/**
 * Car setup chosen in the ASSETTO menu, saved in the browser.
 * Applied on top of the car's base parameters when a race starts.
 */
export interface Setup {
  /** index into TYRES */
  tyres: number;
  /** "serie" keeps the car's own differential */
  diff: DiffType | 'serie';
  /** fraction of braking on the front axle (0.60–0.80) */
  brakeBias: number;
  /** spring + damper stiffness */
  springs: 'morbide' | 'standard' | 'rigide';
  /** anti-roll bar balance: −2 (more understeer, stable) … +2 (more oversteer, agile) */
  balance: number;
  tc: boolean;
  abs: boolean;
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
}

export const DEFAULT_SETUP: Setup = {
  tyres: 1,
  diff: 'serie',
  brakeBias: 0.72,
  springs: 'standard',
  balance: 0,
  tc: true,
  abs: true,
  steerAssist: true,
  stickExp: 1.8,
  camera: 0,
  volume: 7,
  gearbox: 'automatico',
  warmers: true,
  rumble: 6,
};

const KEY = 'linee-racer:setup';

export function loadSetup(): Setup {
  try {
    const s = localStorage.getItem(KEY);
    return s ? { ...DEFAULT_SETUP, ...JSON.parse(s) } : { ...DEFAULT_SETUP };
  } catch {
    return { ...DEFAULT_SETUP };
  }
}

export function saveSetup(s: Setup): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage disabled: setup lasts for this session */
  }
}

const SPRING_SCALE = { morbide: 0.75, standard: 1, rigide: 1.35 } as const;

/** apply a setup to a car built from its base parameters */
export function applySetup(car: Car, s: Setup): void {
  const t = TYRES[Math.max(0, Math.min(TYRES.length - 1, s.tyres))];
  car.setTyres(t);
  if (s.diff !== 'serie') car.setDiff(s.diff);
  const k = SPRING_SCALE[s.springs];
  const p = car.p;
  car.p = {
    ...p,
    brakeBias: s.brakeBias,
    springFront: p.springFront * k,
    springRear: p.springRear * k,
    // dampers scale with sqrt(k) to keep the damping ratio
    damperFront: p.damperFront * Math.sqrt(k),
    damperRear: p.damperRear * Math.sqrt(k),
    // balance: stiffer front bar → understeer; stiffer rear bar → oversteer
    arbFront: Math.max(2000, p.arbFront * (1 - 0.2 * s.balance)),
    arbRear: Math.max(1000, p.arbRear + 3500 * s.balance),
  };
  car.assists.tc = s.tc;
  car.assists.abs = s.abs;
  setStickExponent(s.stickExp);
}
