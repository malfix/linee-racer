import type { CarParams } from './physics/car';
import type { EngineSpec } from './engineSound';
import { buildParams, type Category, type RealCarSpec } from './realCars/spec';
import { carSize, type CarSize } from './realCars/size';
import type { CarData } from './realCars/source';
import { PHYSICS_ERA, physicsSuffix } from './physicsEra';

/** a car complete with everything known of it: built from its file (src/carFiles.ts) */
export interface CarEntry {
  id: string;
  name: string;
  description: string;
  layout: string;
  /** what the engine is: the sound is derived from it (see engineSound.ts) */
  engine: EngineSpec;
  params: CarParams;
  /** published sizes, for whoever draws it (its drawing is a file of its own: src/render/lineModels.ts) */
  size: CarSize;
  category: Category;
  /** published specs */
  real: RealCarSpec;
  /** line colour (src/realCars/source.ts) */
  color: number;
  /** the English texts */
  en: CarData['en'];
  /** its file as downloaded: the measures are read from it (src/carData.ts), and the credit of its drawing */
  data: CarData;
  /** factory driver aids: what "di serie" means in the setup */
  aids: { abs: boolean; tc: boolean };
}

const LAYOUT_DRIVE = { RWD: 'trazione posteriore', FWD: 'trazione anteriore', AWD: 'trazione integrale' } as const;

/**
 * Engine sound spec from the published engine (desc like "V8 5,5 biturbo",
 * "6 cilindri boxer 4,0 aspirato"). V8 crank: crossplane on American and big
 * V8s, flat-plane on the small racing/supercar ones (F40, DFV, 918, Agera)
 * and where the spec says so (engine.flatPlane: true for the 5.5 l LT6 of the
 * C8 Z06, false for the 4.2 l Audi of the RS6).
 * Exhaust: open on the cars built for racing, whatever category lists them.
 * Wankel 2-rotor fires like an inline-4; electric cars have no engine sound
 * model yet and get a near-silent small turbo.
 */
function engineFromSpec(s: RealCarSpec): EngineSpec {
  const e = s.engine;
  const d = e.desc;
  const exhaust = s.race ? 0.9 : s.category === 'hyper' || s.category === 'muscle' ? 0.6 : 0.4;
  if (e.kind === 'elettrico') return { cylinders: 4, layout: 'linea', aspiration: 'elettrico', displacement: 1.0, exhaust: 0 };
  if (/wankel/i.test(d)) return { cylinders: 4, layout: 'linea', aspiration: 'turbo', displacement: 2.6, exhaust };
  const v = /\b[VW](\d+)\b/.exec(d);
  const cylinders = v ? Number(v[1]) : Number(/(\d+) cilindri/.exec(d)?.[1] ?? 4);
  const layout = v ? 'V' : /boxer/.test(d) ? 'boxer' : 'linea';
  const aspiration = e.kind === 'compressore' ? 'compressore' : e.kind === 'turbo' || /turbo/.test(d) ? 'turbo' : 'aspirato';
  const crossplane = cylinders === 8 && layout === 'V' ? !(e.flatPlane ?? !(s.category === 'muscle' || e.liters >= 5.4)) : undefined;
  return { cylinders, layout, crossplane, aspiration, displacement: e.liters, exhaust };
}

/** the car a file describes; the specs in the menu are measured from the physics these parameters make */
export function carEntry(data: CarData): CarEntry {
  const s = data.spec;
  const drive = s.id === 'mercedes-g63-6x6' ? 'trazione 6x6' : LAYOUT_DRIVE[s.drive];
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    // an electric car has motors at the axles, not an engine somewhere
    layout: `${s.year} · ${s.engine.kind === 'elettrico' ? 'elettrica' : `motore ${s.engine.position}`} · ${drive}`,
    engine: engineFromSpec(s),
    params: buildParams(s),
    size: carSize(s),
    category: s.category,
    real: s,
    aids: s.aids,
    color: data.color,
    en: data.en,
    data,
  };
}

/**
 * Storage key for the records (ghost, sectors, stats, rival) made before
 * drivers existed: per track and car, no driver bonus (or an unknown one).
 * The first car of the game (Linea GT, since retired) kept the plain track
 * key: the rule stays tied to its id so no other car's records move.
 */
const PLAIN_KEY_CAR = 'linea-gt';
export function legacyRecordKey(trackKey: string, carId: string): string {
  return carId === PLAIN_KEY_CAR ? trackKey : `${trackKey}@${carId}`;
}

/**
 * Drivers whose records start again: the number goes up when a driver's bonus
 * is made weaker, so that laps driven with the old one stop being the target
 * (they are kept, under the key they had, and shown as old).
 *
 * lamilton 2: the rear grip bonus used to be applied again at every tyre
 * change (+15% each time); those laps cannot be repeated with the +15% it is.
 *
 * A change that moves the times of every driver raises PHYSICS_ERA instead
 * (src/physicsEra.ts).
 */
const RECORD_ERA: Record<string, number> = { lamilton: 2 };

const eraSuffix = (era: number): string => (era > 1 ? `~${era}` : '');

/**
 * Storage key for per-track records of a car driven by a driver (bonuses change
 * lap times): "<track>@<car>#<driver>[~<bonus era>][^<physics era>]".
 */
export function recordKey(trackKey: string, carId: string, driverId: string, bonus = RECORD_ERA[driverId] ?? 1, physics = PHYSICS_ERA): string {
  return `${legacyRecordKey(trackKey, carId)}#${driverId}${eraSuffix(bonus)}${physicsSuffix(physics)}`;
}

/** a table of times that is no longer the target (see olderTables) */
export interface OlderTable {
  key: string;
  /** driven with an older physics (PHYSICS_ERA) */
  oldPhysics: boolean;
  /** driven with a previous bonus of the driver (RECORD_ERA) */
  oldBonus: boolean;
}

/**
 * Every table this track, car and driver had before the current one: older
 * physics, previous bonuses, or both. Shown, never raced against.
 */
export function olderTables(trackKey: string, carId: string, driverId: string): OlderTable[] {
  const now = RECORD_ERA[driverId] ?? 1;
  const out: OlderTable[] = [];
  for (let physics = PHYSICS_ERA; physics >= 1; physics--) {
    for (let bonus = now; bonus >= 1; bonus--) {
      if (physics === PHYSICS_ERA && bonus === now) continue;
      out.push({ key: recordKey(trackKey, carId, driverId, bonus, physics), oldPhysics: physics !== PHYSICS_ERA, oldBonus: bonus !== now });
    }
  }
  return out;
}
