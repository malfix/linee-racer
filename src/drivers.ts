import type { Car, CarParams } from './physics/car';
import type { CarPerformance } from './carStats';

/**
 * Drivers: invented names that recall real champions (initials of first and
 * last name swapped). Each one improves ONE characteristic of the car.
 *
 * Balance: every bonus is sized to the same budget, about 0.6% of lap time on
 * average over the built-in tracks. That figure is measured with the autopilot
 * on the reference car only (DEFAULT_CAR, the retired Linea GT:
 * tests/drivers.test.ts keeps it that way); on other cars it differs. Each driver shines on a different
 * kind of track, so none is best everywhere. Some bonuses only act in specific
 * situations (cold tyres, off the asphalt) and are not part of the lap budget.
 *
 * Traits are character only for now: they have no effect in the race yet, and
 * their texts only name things the game has (no fuel, no tyre wear…).
 */
export interface DriverTrait {
  name: string;
  desc: string;
}

export interface DriverEntry {
  id: string;
  name: string;
  /** short name for standings, e.g. "H. LAMILTON" */
  short: string;
  traits: [DriverTrait, DriverTrait];
  bonus: {
    /** the car characteristic, e.g. "POTENZA" */
    label: string;
    /** amount as shown, e.g. "+7%" */
    amount: string;
    desc: string;
    /** where it pays off most */
    bestOn: string;
    /** spec of the car card that changes the most (for the menu) */
    metric: keyof CarPerformance | null;
  };
  /** changes to the car that tyres don't touch */
  car?: (p: CarParams) => CarParams;
  /**
   * Changes to tyre parameters: re-applied after every tyre change. May only touch
   * what Car.setTyres overwrites (mu, tyreB, tyreC, kappaPeak, tyreTempLo, tyreTempHi):
   * anything else would compound at each change.
   */
  tyres?: (p: CarParams) => CarParams;
}

const scaleTorque = (p: CarParams, k: number): CarParams => ({
  ...p,
  torqueCurve: p.torqueCurve.map(([rpm, nm]) => [rpm, nm * k] as [number, number]),
});

/** tuned with tests/drivers.test.ts */
export const SETTEL_DOWNFORCE = 0.55;
export const GILLENEUVE_INERTIA = 0.6;
export const NAUDA_BRAKE_GRIP = 1.07;

export const DRIVERS: DriverEntry[] = [
  {
    id: 'mumacher',
    name: 'Schichael Mumacher',
    short: 'S. MUMACHER',
    traits: [
      { name: 'Implacabile', desc: 'Mantiene velocità elevata anche nelle curve difficili' },
      { name: 'Perfezionista', desc: 'Riduce gli errori e migliora la precisione di traiettoria' },
    ],
    bonus: { label: 'GRIP IN CURVA', amount: '+2%', desc: 'Aderenza delle gomme in ogni direzione.', bestOn: 'piste guidate', metric: 'lateralG' },
    tyres: (p) => ({ ...p, mu: p.mu * 1.02 }),
  },
  {
    id: 'aenna',
    name: 'Syrton Aenna',
    short: 'S. AENNA',
    traits: [
      { name: 'Geniale', desc: 'Bonus sul giro veloce' },
      { name: 'Carismatico', desc: 'Prestazioni migliori subito dopo un sorpasso' },
    ],
    bonus: { label: 'POTENZA', amount: '+7%', desc: 'Più coppia a tutti i regimi.', bestOn: 'piste veloci', metric: 'zeroTo100' },
    car: (p) => scaleTorque(p, 1.07),
  },
  {
    id: 'lamilton',
    name: 'Hewis Lamilton',
    short: 'H. LAMILTON',
    traits: [
      { name: 'Elegante', desc: 'Guida fluida, minore perdita di velocità in curva' },
      { name: 'Determinato', desc: 'Bonus quando deve recuperare posizioni' },
    ],
    bonus: { label: 'TRAZIONE', amount: '+15%', desc: 'Più grip al posteriore: esce forte dalle curve lente. Rende di più sulle auto potenti a trazione posteriore.', bestOn: 'curve lente', metric: null },
    // under `car`, not `tyres`: a tyre change does not reset rearGrip, so there the bonus compounded
    car: (p) => ({ ...p, rearGrip: p.rearGrip * 1.15 }),
  },
  {
    id: 'merstappen',
    name: 'Vax Merstappen',
    short: 'V. MERSTAPPEN',
    traits: [
      { name: 'Aggressivo', desc: 'Sorpassi più efficaci e decisi' },
      { name: 'Implacabile', desc: 'Mantiene alte prestazioni anche sotto pressione' },
    ],
    bonus: { label: 'VELOCITA DI PUNTA', amount: '−40% RESISTENZA', desc: 'Auto più filante: meno resistenza dell\u2019aria, accelera di più ad alta velocità. La velocità massima sale solo se il motore non è già al limitatore in ultima marcia.', bestOn: 'rettilinei lunghi', metric: 'topSpeed' },
    car: (p) => ({ ...p, dragCoef: p.dragCoef * 0.6 }),
  },
  {
    id: 'nauda',
    name: 'Liki Nauda',
    short: 'L. NAUDA',
    traits: [
      { name: 'Lucido', desc: 'Riduce gli effetti degli imprevisti' },
      { name: 'Coraggioso', desc: 'Maggiore velocità nelle situazioni rischiose' },
    ],
    // grip, not brake force: with ABS braking is limited by the tyres, so more force alone changes nothing
    bonus: { label: 'STACCATA', amount: '+7% GRIP IN FRENATA', desc: 'Sfrutta meglio le gomme in frenata: staccate più corte e più tardi.', bestOn: 'staccate forti', metric: 'brake100' },
    car: (p) => ({ ...p, brakeGrip: p.brakeGrip * NAUDA_BRAKE_GRIP }),
  },
  {
    id: 'arost',
    name: 'Plain Arost',
    short: 'P. AROST',
    traits: [
      { name: 'Strategico', desc: 'Gestione ottimizzata della temperatura delle gomme' },
      { name: 'Meticoloso', desc: 'Maggiore costanza nei tempi sul giro' },
    ],
    bonus: { label: 'GOMME', amount: '±10 °C', desc: 'Finestra di temperatura più larga e gomme che si scaldano meno: tengono da fredde e quando si surriscaldano.', bestOn: 'partenze a gomme fredde', metric: null },
    tyres: (p) => ({ ...p, tyreTempLo: p.tyreTempLo - 10, tyreTempHi: p.tyreTempHi + 10 }),
    car: (p) => ({ ...p, tyreHeatCapacity: p.tyreHeatCapacity * 1.2 }),
  },
  {
    id: 'settel',
    name: 'Vebastian Settel',
    short: 'V. SETTEL',
    traits: [
      { name: 'Preciso', desc: 'Maggiore aderenza nelle traiettorie ideali' },
      { name: 'Metodico', desc: 'Bonus progressivo dopo giri consecutivi senza errori' },
    ],
    bonus: { label: 'CARICO AERODINAMICO', amount: '+DEPORTANZA', desc: 'Più carico che spinge l’auto a terra: incollata nelle curve veloci.', bestOn: 'curve veloci', metric: null },
    car: (p) => ({ ...p, downforce: p.downforce + SETTEL_DOWNFORCE }),
  },
  {
    id: 'soeb',
    name: 'Lébastien Soeb',
    short: 'L. SOEB',
    traits: [
      { name: 'Tecnico', desc: 'Bonus su erba, cordoli e superfici difficili' },
      { name: 'Dominante', desc: 'Maggiore controllo quando è in testa' },
    ],
    bonus: { label: 'FUORISTRADA', amount: '−40% PERDITA', desc: 'Su erba e cordoli perde meno aderenza: perdona le uscite di traiettoria.', bestOn: 'piste con erba e cordoli', metric: null },
    car: (p) => ({ ...p, offroadGrip: 0.4 }),
  },
  {
    id: 'sogier',
    name: 'Ébastien Sogier',
    short: 'E. SOGIER',
    traits: [
      { name: 'Intelligente', desc: 'Adatta meglio la guida al tipo di pista' },
      { name: 'Concreto', desc: 'Riduce la probabilità di errori nei momenti decisivi' },
    ],
    bonus: { label: 'LEGGEREZZA', amount: '−12% PESO', desc: 'Auto alleggerita: accelera e frena meglio. Conta poco sulle auto con molta deportanza.', bestOn: 'piste veloci', metric: 'massKg' },
    car: (p) => ({ ...p, mass: p.mass * 0.88 }),
  },
  {
    id: 'gilleneuve',
    name: 'Villes Gilleneuve',
    short: 'V. GILLENEUVE',
    traits: [
      { name: 'Istintivo', desc: 'Reazioni più rapide agli imprevisti' },
      { name: 'Spettacolare', desc: 'Bonus nei sorpassi più audaci' },
    ],
    bonus: { label: 'RIPRESA', amount: 'CAMBIO −60%', desc: 'Cambiate quasi istantanee e motore che sale di giri più in fretta.', bestOn: 'piste con tante ripartenze', metric: 'zeroTo100' },
    car: (p) => ({ ...p, shiftTime: p.shiftTime * 0.4, engineInertia: p.engineInertia * GILLENEUVE_INERTIA }),
  },
];

export function driverById(id: string | null): DriverEntry {
  return DRIVERS.find((d) => d.id === id) ?? DRIVERS[0];
}

/** car parameters with the driver's bonus (no tyre change involved) */
export function withDriver(p: CarParams, d: DriverEntry): CarParams {
  const c = d.car ? d.car(p) : p;
  return d.tyres ? d.tyres(c) : c;
}

/** apply the bonus to a car whose setup (tyres included) is already in place */
export function applyDriver(car: Car, d: DriverEntry): void {
  car.p = withDriver(car.p, d);
}

/** call after car.setTyres(): tyre presets overwrite grip and temperatures */
export function reapplyDriverTyres(car: Car, d: DriverEntry): void {
  if (d.tyres) car.p = d.tyres(car.p);
}
