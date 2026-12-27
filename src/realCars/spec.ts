import { DEFAULT_CAR, type CarParams, type DiffType } from '../physics/car';
import { buildSuspension, type SuspensionSpec } from './suspension';

/**
 * Real cars: what we know about each car (published specs) and how it is
 * turned into simulation parameters. Nothing here sets a lap time or a score:
 * the physics measures those from these inputs.
 */

export type Category = 'formula' | 'hyper' | 'sport' | 'muscle' | 'rally' | 'classic';

export const CATEGORIES: { key: Category; name: string }[] = [
  { key: 'formula', name: 'Formula e competizioni' },
  { key: 'hyper', name: 'Supercar e hypercar' },
  { key: 'sport', name: 'Sportive stradali e GT' },
  { key: 'muscle', name: 'Muscle car e americane' },
  { key: 'rally', name: 'Rally e fuoristrada' },
  { key: 'classic', name: 'Storiche e fuori dagli schemi' },
];

/**
 * Tyre families by era/use. mu is the peak friction of the compound in this
 * sim (a road test on the skidpad gives ≈ 0.8 × mu in g with the assists on).
 */
export type TyreClass =
  | 'tele' // 1950s–60s cross-ply road tyres
  | 'radiale70' // 1970s–80s road radials
  | 'sport90' // 1990s performance tyres
  | 'sport' // modern performance tyres (Pilot Sport 4S, P Zero)
  | 'pista' // road-legal track tyres (Cup 2, Trofeo R)
  | 'slick58' // 1958–64 treaded racing tyres (Dunlop R5, R6)
  | 'slick60' // 1965–67 racing tyres
  | 'slick68' // 1968–71 wide racing tyres
  | 'slick80' // 1970s–90s racing slicks
  | 'slickF1' // F1 slicks (grooved or not)
  | 'asfaltoRally' // tarmac rally tyres
  | 'tassellate'; // off-road tyres

export const TYRE_CLASSES: Record<TyreClass, { name: string; mu: number; B: number; C: number; kappaPeak: number; lo: number; hi: number; loadSens: number }> = {
  tele: { name: 'stradali a tele incrociate', mu: 0.88, B: 9, C: 1.6, kappaPeak: 0.15, lo: 40, hi: 90, loadSens: 0.22 },
  radiale70: { name: 'radiali stradali', mu: 1.0, B: 10.5, C: 1.55, kappaPeak: 0.13, lo: 50, hi: 95, loadSens: 0.2 },
  sport90: { name: 'sportive anni 90', mu: 1.1, B: 12, C: 1.45, kappaPeak: 0.11, lo: 60, hi: 95, loadSens: 0.2 },
  sport: { name: 'sportive moderne', mu: 1.2, B: 13, C: 1.4, kappaPeak: 0.1, lo: 65, hi: 100, loadSens: 0.2 },
  pista: { name: 'semi-slick stradali', mu: 1.33, B: 14, C: 1.38, kappaPeak: 0.09, lo: 75, hi: 105, loadSens: 0.18 },
  // racing tyres gained grip every season of the 1960s, so one class does not cover them. Only 1968-71 has
  // a measurement: 1.18-1.23 g on the 95 m circle of Weissach (Frère, one table, second hand), which this sim gives with 1.35.
  // 1.15 is an ESTIMATE (1.05-1.20): scaled back from 1.35 with the best Monaco laps of 1962 and 1968 (time squared).
  // 1.25 is an ESTIMATE (1.20-1.32): between the two.
  slick58: { name: 'da corsa 1958-1964', mu: 1.15, B: 12, C: 1.42, kappaPeak: 0.11, lo: 70, hi: 105, loadSens: 0.18 },
  slick60: { name: 'da corsa 1965-1967', mu: 1.25, B: 13, C: 1.4, kappaPeak: 0.1, lo: 70, hi: 105, loadSens: 0.18 },
  slick68: { name: 'da corsa 1968-1971', mu: 1.35, B: 13, C: 1.4, kappaPeak: 0.1, lo: 70, hi: 105, loadSens: 0.18 },
  slick80: { name: 'slick da corsa', mu: 1.55, B: 15, C: 1.35, kappaPeak: 0.085, lo: 80, hi: 115, loadSens: 0.12 },
  slickF1: { name: 'slick Formula 1', mu: 1.7, B: 16, C: 1.32, kappaPeak: 0.08, lo: 90, hi: 120, loadSens: 0.08 },
  asfaltoRally: { name: 'rally da asfalto', mu: 1.4, B: 14, C: 1.4, kappaPeak: 0.1, lo: 70, hi: 110, loadSens: 0.16 },
  tassellate: { name: 'tassellate fuoristrada', mu: 0.85, B: 10, C: 1.45, kappaPeak: 0.15, lo: 30, hi: 90, loadSens: 0.2 },
};

export type Brakes = 'tamburi' | 'dischi60' | 'dischi70' | 'dischi90' | 'dischi' | 'carboceramici' | 'corsa' | 'carbonio';
/** deceleration the braking system can produce on its own (g), before the tyres limit it */
const BRAKE_G: Record<Brakes, number> = {
  tamburi: 0.8, dischi60: 0.95, dischi70: 1.05, dischi90: 1.2, dischi: 1.35, carboceramici: 1.5, corsa: 1.7, carbonio: 2.2,
};
export const BRAKE_NAMES: Record<Brakes, string> = {
  tamburi: 'a tamburo', dischi60: 'a disco (anni 60)', dischi70: 'a disco', dischi90: 'a disco autoventilanti',
  dischi: 'a disco maggiorati', carboceramici: 'carboceramici', corsa: 'da corsa', carbonio: 'carbonio-carbonio',
};

type Gearbox = 'manuale' | 'sequenziale' | 'doppia frizione' | 'automatico' | 'robotizzato' | 'monomarcia';

/**
 * How the gears are given. Never worked out from real.vmax: correcting a declared
 * top speed must not move the ratios.
 */
type Gearing =
  /** published ratios and final drive, used exactly as they are */
  | { ratios: readonly number[]; finalDrive: number; topKmh?: undefined; spread?: undefined }
  /** published ratios, final drive not known: it is the one that gives topKmh */
  | { ratios: readonly number[]; finalDrive?: undefined; topKmh: number; spread?: undefined }
  /**
   * nothing published was read: progressive ratios. topKmh: speed at the redline in top gear (km/h),
   * as a rule the real top speed reached between peak power and redline; spread: first / top gear ratio
   */
  | { ratios?: undefined; finalDrive?: undefined; topKmh: number; spread?: number };

export interface RealCarSpec {
  id: string;
  name: string;
  year: number;
  category: Category;
  /** caratteristica distintiva */
  trait: string;
  description: string;
  engine: {
    /** e.g. "V12 6,1 aspirato" */
    desc: string;
    liters: number;
    kind: 'aspirato' | 'turbo' | 'compressore' | 'elettrico' | 'ibrido';
    position: 'anteriore' | 'centrale' | 'posteriore';
    /** peak power in metric CV (735.5 W): SAE hp × 1.0139 (a gross figure stays in hp, see `gross`) */
    cv: number;
    cvRpm: number;
    nm: number;
    nmRpm: number;
    /** end of the torque plateau (turbo, hybrid) */
    nmRpmEnd?: number;
    redline: number;
    idle?: number;
    /** declared as gross, SAE (1950s–70s American/British habit) or JIS (Japan until about 1985): about 15% above the real net output */
    gross?: boolean;
    /** power figure shown when the declared one is not the real one (e.g. 280 CV "gentlemen's agreement") */
    declaredCv?: number;
    /** crank of a V8 when it is not the one its size suggests: true flat-plane, false cross-plane (see engineFromSpec) */
    flatPlane?: boolean;
  };
  /** declared mass (kg) as usually quoted, without the driver: an EEC kerb weight has 75 kg of him in it, to be taken off */
  massKg: number;
  /** mass used in the sim if the declared one is dry (no fluids) or dubious */
  massRunKg?: number;
  /** true if massKg already includes the driver (modern F1) */
  driverIncluded?: boolean;
  /** % of the weight on the front axle */
  frontPct: number;
  dims: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
    track: number;
    /** front axle → nose (m) */
    frontOverhang: number;
    /** centre of gravity height (m, estimate) */
    cgHeight: number;
    /** height of the floor over the road at rest (m): the lowest part of the body in its drawing (tests/suspensionKinds.test.ts checks it) */
    clearance: number;
  };
  tyres: {
    front: string;
    rear: string;
    cls: TyreClass;
    /** rolling radius when the size cannot be parsed (cross-ply, racing) */
    rFront?: number;
    rRear?: number;
    wFront?: number;
    wRear?: number;
  };
  aero: {
    cd: number; area: number; cla?: number; aeroFront?: number;
    /** downforce of fans under a skirted car (N, as published), the same at any speed, and its front share (default: that of the weight) */
    suction?: number; suctionFront?: number;
  };
  drive: 'RWD' | 'FWD' | 'AWD';
  awdFront?: number;
  diff: DiffType;
  gearbox: {
    gears: number;
    type: Gearbox;
    shiftTime?: number;
  } & Gearing;
  brakes: Brakes;
  /** driver aids fitted by the factory */
  aids: { abs: boolean; tc: boolean };
  /** published performance, the yardstick for the sim; zeroTo100: null for a car declared under 100 km/h, or when no such time was published: never a figure made up; vmaxEstimated: no top speed was published, vmax is an estimate for the sim alone and is never shown as declared */
  real: { zeroTo100: number | null; vmax: number; vmaxEstimated?: true; limiter?: number };
  /** the kind of suspension it has, and what is known of its own (src/realCars/suspension.ts) */
  suspension: SuspensionSpec;
  /** ride frequency of the front springs (Hz) */
  ride?: number;
  maxSteer?: number;
  /** rear grip factor of this car alone (default 1.05): only with a physical reason, said in the notes */
  rearGrip?: number;
  /** single-seater with exposed wheels */
  openWheel?: boolean;
  /** built for racing (stiffer, more damped suspension) */
  race?: boolean;
  notes?: string;
}

const G = 9.81;
const RHO_HALF = 0.6125; // ½ ρ air (kg/m³)

/** "245/40 ZR18" → rolling radius (m), section width (m) */
function parseTyre(size: string): { r: number; w: number } | null {
  const m = /(\d{3})\/(\d{2,3})\s*[A-Z]{0,2}R\s*(\d{2,3})/.exec(size);
  if (!m) return null;
  const w = Number(m[1]) / 1000, ar = Number(m[2]), rim = Number(m[3]);
  // metric rims (TRX "R365", PAX "R540A") are in mm, the others in inches
  const rimR = rim > 100 ? rim / 2000 : (rim * 0.0254) / 2;
  // PAX "265/680": second number is the overall diameter in mm
  const r = ar > 100 ? ar / 2000 : rimR + w * (ar / 100);
  return { r: r * 0.98, w }; // rolling radius ≈ 2% under the free radius
}

export function wheelSizes(s: RealCarSpec): { rF: number; rR: number; wF: number; wR: number } {
  const f = parseTyre(s.tyres.front), r = parseTyre(s.tyres.rear);
  return {
    rF: s.tyres.rFront ?? f?.r ?? 0.32,
    rR: s.tyres.rRear ?? r?.r ?? s.tyres.rFront ?? 0.32,
    wF: s.tyres.wFront ?? f?.w ?? 0.22,
    wR: s.tyres.wRear ?? r?.w ?? s.tyres.wFront ?? 0.24,
  };
}

/** sim mass: running mass + a 75 kg driver */
function simMass(s: RealCarSpec): number {
  return (s.massRunKg ?? s.massKg) + (s.driverIncluded ? 0 : 75);
}

/** effective (net) peak power in watts */
function netPowerW(s: RealCarSpec): number {
  return s.engine.cv * 735.5 * (s.engine.gross ? 0.85 : 1);
}

/**
 * Torque curve from the published peaks. A base shape (rise, plateau, fall)
 * is capped by the constant-power hyperbola, so the curve reaches exactly the
 * declared torque and power at their rpm and never exceeds them.
 */
function torqueCurve(s: RealCarSpec): [number, number][] {
  const e = s.engine;
  const P = netPowerW(s);
  const Tpk = e.nm * (e.gross ? 0.85 : 1);
  const idle = e.idle ?? (e.kind === 'elettrico' ? 500 : 900);
  const red = e.redline;
  const w = (n: number) => (n * 2 * Math.PI) / 60;
  const ev = e.kind === 'elettrico';
  const nT = ev ? idle : e.nmRpm;
  // an electric motor holds its peak torque up to the base speed, where torque × speed
  // reaches the peak power, and follows constant power from there to the top
  const nT2 = e.nmRpmEnd ?? (ev ? Math.min(red, Math.max(idle, Math.round((P / Tpk) * 60 / (2 * Math.PI)))) : nT);
  const nP = ev ? red : e.cvRpm;
  const Tp = P / w(nP);
  const f0 = { aspirato: 0.6, turbo: 0.42, compressore: 0.7, elettrico: 1, ibrido: 0.8 }[e.kind];
  const base = (n: number): number => {
    if (n <= nT) return Tpk * (f0 + (1 - f0) * Math.max(0, (n - idle) / Math.max(1, nT - idle)));
    if (n <= nT2) return Tpk;
    if (n <= nP) return Tpk + ((Tp * 1.02 - Tpk) * (n - nT2)) / Math.max(1, nP - nT2);
    return Tp * Math.pow(nP / n, 1.6);
  };
  const pts = new Set<number>([idle, nT, nT2, nP, red]);
  // the constant-power stretch of an electric motor spans most of the range: more points,
  // or the straight lines between them would sit above the declared power
  const N = ev ? 96 : 24;
  for (let i = 0; i <= N; i++) pts.add(Math.round(idle + ((red - idle) * i) / N));
  return [...pts]
    .filter((n) => n >= idle && n <= red)
    .sort((a, b) => a - b)
    .map((n) => [n, Math.round(Math.min(base(n), P / w(Math.max(n, 1)), Tpk))] as [number, number]);
}

const SPREAD: Record<number, number> = { 1: 1, 4: 2.9, 5: 3.5, 6: 4.2, 7: 4.8, 8: 6.0 };

/** gear ratios and final drive: the published ones, or rebuilt from the speed at the redline in top gear */
export function gearing(s: RealCarSpec): { gears: number[]; finalDrive: number } {
  const g = s.gearbox, n = g.gears;
  if (g.ratios && g.ratios.length !== n) throw new Error(`${s.id}: ${n} gears, ${g.ratios.length} ratios`);
  if (g.ratios && g.finalDrive !== undefined) return { gears: [...g.ratios], finalDrive: g.finalDrive };
  // overall ratio that puts the redline at topKmh
  const total = (s.engine.redline * 2 * Math.PI / 60) * wheelSizes(s).rR / (g.topKmh / 3.6);
  if (g.ratios) return { gears: [...g.ratios], finalDrive: total / g.ratios[n - 1] };
  const spread = g.spread ?? SPREAD[n] ?? 3.5;
  const finalDrive = n === 1 ? total : 3.5; // the split between gearbox and axle only matters for display
  const gears: number[] = [];
  for (let i = 0; i < n; i++) {
    // progressive: bigger steps between the low gears, like real gearboxes
    const x = n === 1 ? 1 : Math.pow(i / (n - 1), 0.85);
    gears.push(+((total * Math.pow(spread, 1 - x)) / finalDrive).toFixed(3));
  }
  return { gears, finalDrive };
}

/** ride frequency (Hz) of the car on its springs: racing cars, then road cars by menu category */
const RIDE_RACE = 3.2;
const RIDE_ROAD: Record<Category, number> = { formula: 1.6, hyper: 1.8, sport: 1.6, muscle: 1.25, rally: 1.6, classic: 1.3 };

/** smallest ratio between consecutive gears (rpm drop after an upshift) */
function minStep(gears: number[]): number {
  let m = 1;
  for (let i = 1; i < gears.length; i++) m = Math.min(m, gears[i] / gears[i - 1]);
  return m;
}

/** Turn the published specs into simulation parameters. */
export function buildParams(s: RealCarSpec): CarParams {
  const d = s.dims;
  const m = simMass(s);
  const L = d.wheelbase;
  const b = (L * s.frontPct) / 100; // CoG → rear axle
  const a = L - b;
  const { rR, wR, wF } = wheelSizes(s);
  // staggered tyres: a wider rear tyre has more grip and cornering stiffness
  const stagger = Math.pow(wR / wF, 0.3);
  const tc = TYRE_CLASSES[s.tyres.cls];
  const open = !!s.openWheel;
  const isRace = !!s.race;

  // inertias: box estimate, lower for mid-engine (mass between the axles)
  const yawF = open ? 0.7 : s.engine.position === 'centrale' ? 0.76 : 0.86;
  const Iz = (m * (d.length ** 2 + d.width ** 2) / 12) * yawF;
  const Iy = Iz * 0.9;
  const Ix = (m * (d.width ** 2 + d.height ** 2) / 12) * 0.9;

  const cla = s.aero.cla ?? 0;
  const suction = s.aero.suction ?? 0, suctionFront = s.aero.suctionFront ?? s.frontPct / 100;
  const mu = tc.mu;
  const vRef = (s.real.vmax / 3.6) * 0.8;
  const brakeForce = m * G * BRAKE_G[s.brakes] + (cla > 0 ? RHO_HALF * cla * vRef * vRef * mu : 0) + suction * mu;
  // dynamic split at the limit, plus a stability margin (the fronts lock first, as with a real proportioning valve):
  // the front share of what the wheels carry, the suction of fans with it, and what the braking moves forward
  const still = (m * G * (s.frontPct / 100) + suction * suctionFront) / (m * G + suction);
  const bias = Math.max(0.55, Math.min(0.8, still + (d.cgHeight / L) * Math.min(BRAKE_G[s.brakes], mu) * 0.85 + (isRace ? 0.02 : 0.06)));

  // racing set-up comes from the car (race), not from the menu category it is listed in:
  // a road car among the competition cars (Delta Integrale) rides and steers like a road car
  const aeroFront = s.aero.aeroFront ?? 0.45, press = (RHO_HALF * Math.max(0, cla) * (s.real.vmax / 3.6) ** 2) / 2;
  const suspension = buildSuspension(s.suspension, {
    restF: (m * G * b) / L / 2, restR: (m * G * a) / L / 2, pressF: press * aeroFront, pressR: press * (1 - aeroFront),
    ride: s.ride ?? (isRace ? RIDE_RACE : RIDE_ROAD[s.category]), race: isRace, frontPct: s.frontPct,
    lean: m * G * d.cgHeight, track: d.track, widthF: wF, widthR: wR, clearance: d.clearance,
  });

  const { gears, finalDrive } = gearing(s);
  const e = s.engine;
  const ev = e.kind === 'elettrico';
  const gearboxEff = ev ? 0.92 : s.drive === 'AWD' ? 0.85 : s.drive === 'FWD' ? 0.9 : 0.88;
  const eff = s.gearbox.type === 'automatico' ? gearboxEff - 0.03 : gearboxEff;
  const shift = s.gearbox.shiftTime ?? { manuale: 0.25, sequenziale: 0.08, 'doppia frizione': 0.07, automatico: 0.18, robotizzato: 0.12, monomarcia: 0.1 }[s.gearbox.type];
  const engineInertia = ev ? 0.04 : (0.05 + 0.03 * e.liters) * (isRace ? 0.6 : 1);
  const wheelInertia = 12 * rR * rR * Math.max(0.7, Math.sqrt(wR / 0.25));
  const steer = s.maxSteer ?? (open ? 0.4 : isRace ? 0.42 : 0.55);

  return {
    ...DEFAULT_CAR,
    mass: m,
    a, b,
    h: d.cgHeight,
    Iz, Iy, Ix,
    wheelRadius: rR,
    trackWidth: d.track,
    wheelInertia,
    engineInertia,
    mu,
    tyreB: tc.B,
    tyreC: tc.C,
    kappaPeak: tc.kappaPeak,
    tyreTempLo: tc.lo,
    tyreTempHi: tc.hi,
    loadSensitivity: tc.loadSens,
    rearGrip: (s.rearGrip ?? 1.05) * stagger,
    rearStiffness: 1.3 * stagger,
    ...suspension,
    dragCoef: RHO_HALF * s.aero.cd * s.aero.area,
    rollingCoef: s.tyres.cls === 'tassellate' ? 0.02 : s.year < 1980 ? 0.015 : 0.012,
    downforce: RHO_HALF * cla,
    aeroFront,
    suction,
    suctionFront,
    brakeForce,
    brakeBias: bias,
    handbrakeForce: 0.7 * m * G,
    maxSteer: steer,
    torqueCurve: torqueCurve(s),
    idleRpm: e.idle ?? (ev ? 500 : 900),
    redlineRpm: e.redline,
    gears,
    reverseRatio: gears[0] * 0.95,
    finalDrive,
    drivetrainEff: eff,
    shiftUpRpm: Math.round(e.redline - (isRace ? 100 : 200)),
    // downshift low enough that an upshift never lands below it (no gear hunting)
    shiftDownRpm: Math.round(Math.min(Math.max(e.idle ?? 900, e.nmRpm * 0.85, e.redline * 0.45), (e.redline - 200) * minStep(gears) * 0.85)),
    // launch: a skilled driver (or launch control) holds the revs near peak torque
    // tyres (or their pressures: far more at the back of a Beetle or a 911) are chosen for the load of their axle.
    // Not so on a front-drive car: four equal ones under 60% of the weight in front, where each kilo is held
    // less well. It is why such a car runs wide at a steady throttle, even with the stiff rear of a hot hatch
    axleLoadRef: s.drive !== 'FWD',
    launchRpm: ev ? 0 : Math.min(Math.max(e.nmRpm, 3000), e.redline * 0.7),
    shiftTime: shift,
    engineBrake: ev ? 0.12 * e.nm : 0.18 * e.nm * (e.gross ? 0.85 : 1),
    diff: s.diff,
    drive: s.drive,
    awdFrontShare: s.awdFront ?? 0.4,
    speedLimit: s.real.limiter ? s.real.limiter / 3.6 : Infinity,
    chassisTau: 0.08,
  };
}
