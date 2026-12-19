import { DEFAULT_CAR, type CarParams } from './physics/car';
import type { EngineSpec } from './engineSound';
import { SHAPE_500, SHAPE_GT, SHAPE_HATCH, SHAPE_R4, type CarShape } from './render/carShape';
import { REAL_CARS } from './realCars/data';
import { buildParams, CATEGORIES, type Category, type RealCarSpec } from './realCars/spec';
import { realShape } from './realCars/shapes';

export interface CarEntry {
  id: string;
  name: string;
  description: string;
  layout: string;
  /** what the engine is: the sound is derived from it (see engineSound.ts) */
  engine: EngineSpec;
  params: CarParams;
  shape: CarShape;
  category: Category;
  /** published specs (real cars only) */
  real?: RealCarSpec;
  /** factory driver aids: what "di serie" means in the setup */
  aids: { abs: boolean; tc: boolean };
  /** AI driver: share of its usual grip budget (careful on tricky cars) */
  aiPace?: number;
}

const LINEA = { category: 'linea' as const, aids: { abs: true, tc: true } };

const LAYOUT_DRIVE = { RWD: 'trazione posteriore', FWD: 'trazione anteriore', AWD: 'trazione integrale' } as const;

/**
 * Engine sound spec from the published engine (desc like "V8 5,5 biturbo",
 * "6 cilindri boxer 4,0 aspirato"). V8 crank: crossplane on American and big
 * V8s, flat-plane on the small racing/supercar ones (F40, DFV, 918, Agera).
 * Wankel 2-rotor fires like an inline-4; electric cars have no engine sound
 * model yet and get a near-silent small turbo.
 */
export function engineFromSpec(s: RealCarSpec): EngineSpec {
  const e = s.engine;
  const d = e.desc;
  const exhaust = s.category === 'formula' ? 0.9 : s.category === 'hyper' || s.category === 'muscle' ? 0.6 : 0.4;
  if (e.kind === 'elettrico') return { cylinders: 4, layout: 'linea', aspiration: 'turbo', displacement: 1.0, exhaust: 0 };
  if (/wankel/i.test(d)) return { cylinders: 4, layout: 'linea', aspiration: 'turbo', displacement: 2.6, exhaust };
  const v = /\b[VW](\d+)\b/.exec(d);
  const cylinders = v ? Number(v[1]) : Number(/(\d+) cilindri/.exec(d)?.[1] ?? 4);
  const layout = v ? 'V' : /boxer/.test(d) ? 'boxer' : 'linea';
  const aspiration = e.kind === 'turbo' || e.kind === 'compressore' || /turbo/.test(d) ? 'turbo' : 'aspirato';
  const crossplane = cylinders === 8 && layout === 'V' ? s.category === 'muscle' || e.liters >= 5.4 : undefined;
  return { cylinders, layout, crossplane, aspiration, displacement: e.liters, exhaust };
}

function realEntry(s: RealCarSpec): CarEntry {
  const drive = s.id === 'mercedes-g63-6x6' ? 'trazione 6x6' : LAYOUT_DRIVE[s.drive];
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    layout: `${s.year} · motore ${s.engine.position} · ${drive}`,
    engine: engineFromSpec(s),
    params: buildParams(s),
    shape: realShape(s),
    category: s.category,
    real: s,
    aids: s.aids,
    aiPace: s.aiPace,
  };
}

/**
 * The catalogue: the four original Linea cars (invented) and 50 real cars
 * built from their published specs. Specs in the menu are measured from the physics.
 */
export const CARS: CarEntry[] = [
  {
    id: 'linea-gt',
    name: 'Linea GT',
    description: 'Coupé sportiva leggera, motore anteriore aspirato, trazione posteriore con autobloccante.',
    layout: 'motore anteriore · trazione posteriore',
    engine: { cylinders: 8, layout: 'V', crossplane: true, aspiration: 'aspirato', displacement: 3.0, exhaust: 0.6 },
    params: DEFAULT_CAR,
    shape: SHAPE_GT,
    ...LINEA,
  },
  {
    id: 'linea-hatch',
    name: 'Linea Hatch',
    description: 'Utilitaria sportiva a trazione anteriore: turbo piccolo, differenziale aperto, sottosterzo facile da gestire. Il posteriore gira se rilasci in curva.',
    layout: 'motore anteriore · trazione anteriore',
    engine: { cylinders: 4, layout: 'linea', aspiration: 'turbo', displacement: 1.4, exhaust: 0.25 },
    shape: SHAPE_HATCH,
    ...LINEA,
    params: {
      ...DEFAULT_CAR,
      mass: 1100, a: 0.95, b: 1.55, h: 0.52, Iz: 1500, Iy: 1500, Ix: 400,
      wheelRadius: 0.31, trackWidth: 1.55, wheelInertia: 1.0, engineInertia: 0.15,
      dragCoef: 0.38, rollingCoef: 0.014,
      brakeForce: 13500, brakeBias: 0.75, handbrakeForce: 8000, maxSteer: 0.6,
      torqueCurve: [[900, 140], [1800, 200], [4500, 200], [6000, 170], [6600, 150], [6900, 0]],
      idleRpm: 900, redlineRpm: 6600, gears: [3.5, 2.1, 1.45, 1.1, 0.87], reverseRatio: 3.3,
      finalDrive: 4.1, drivetrainEff: 0.9, shiftUpRpm: 6300, shiftDownRpm: 2600, engineBrake: 50,
      diff: 'aperto', drive: 'FWD',
      springFront: 24000, springRear: 21000, damperFront: 1700, damperRear: 1500,
      arbFront: 16000, arbRear: 6000,
    },
  },
  {
    id: 'linea-r4',
    name: 'Linea R4',
    description: 'Coupé da rally a trazione integrale: turbo da 400 Nm, ripartizione 40/60 con giunto centrale. Trazione enorme in uscita di curva.',
    layout: 'motore anteriore · trazione integrale',
    engine: { cylinders: 5, layout: 'linea', aspiration: 'turbo', displacement: 2.2, exhaust: 0.8 },
    shape: SHAPE_R4,
    ...LINEA,
    params: {
      ...DEFAULT_CAR,
      mass: 1350, a: 1.28, b: 1.27, h: 0.5, Iz: 2200,
      wheelRadius: 0.33, trackWidth: 1.75, engineInertia: 0.18,
      dragCoef: 0.45,
      brakeForce: 17000, brakeBias: 0.68,
      torqueCurve: [[1000, 220], [2500, 400], [5000, 400], [6500, 340], [7000, 300], [7300, 0]],
      redlineRpm: 7200, gears: [3.2, 2.2, 1.65, 1.3, 1.06, 0.88], finalDrive: 4.0,
      shiftUpRpm: 6900, shiftDownRpm: 3200,
      diff: 'autobloccante', drive: 'AWD', awdFrontShare: 0.4,
      springFront: 30000, springRear: 30000, damperFront: 2200, damperRear: 2200,
      arbFront: 20000, arbRear: 12000,
    },
  },
  {
    id: 'linea-500',
    name: 'Linea 500',
    description: 'Gran turismo da 500 CV a trazione posteriore, con deportanza: incollata in curva veloce, impegnativa in uscita dalle lente.',
    layout: 'motore anteriore-centrale · trazione posteriore',
    engine: { cylinders: 12, layout: 'V', aspiration: 'aspirato', displacement: 5.5, exhaust: 0.7 },
    shape: SHAPE_500,
    ...LINEA,
    params: {
      ...DEFAULT_CAR,
      mass: 1450, a: 1.38, b: 1.32, h: 0.45, Iz: 2400, Iy: 2100,
      wheelRadius: 0.34, trackWidth: 1.85, engineInertia: 0.22,
      dragCoef: 0.36, downforce: 0.6, aeroFront: 0.42,
      brakeForce: 21000, brakeBias: 0.66, maxSteer: 0.5,
      torqueCurve: [[1000, 300], [3000, 500], [5500, 560], [7000, 520], [8000, 450], [8400, 0]],
      redlineRpm: 8200, gears: [3.0, 2.15, 1.62, 1.3, 1.08, 0.9], finalDrive: 3.5,
      shiftUpRpm: 7900, shiftDownRpm: 3600, engineBrake: 90,
      diff: 'autobloccante', drive: 'RWD',
      springFront: 36000, springRear: 38000, damperFront: 2500, damperRear: 2600,
      arbFront: 26000, arbRear: 9000,
    },
  },
  ...REAL_CARS.map(realEntry),
];

/** categories in menu order, each with its cars */
export function carsByCategory(): { key: Category; name: string; cars: CarEntry[] }[] {
  return CATEGORIES.map((c) => ({ ...c, cars: CARS.filter((e) => e.category === c.key) })).filter((c) => c.cars.length);
}

export function carById(id: string | null): CarEntry {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}

/**
 * Storage key for the records (ghost, sectors, stats, rival) made before
 * drivers existed: per track and car, no driver bonus (or an unknown one).
 * Linea GT keeps the plain track key.
 */
export function legacyRecordKey(trackKey: string, carId: string): string {
  return carId === CARS[0].id ? trackKey : `${trackKey}@${carId}`;
}

/** storage key for per-track records of a car driven by a driver (bonuses change lap times) */
export function recordKey(trackKey: string, carId: string, driverId: string): string {
  return `${legacyRecordKey(trackKey, carId)}#${driverId}`;
}
