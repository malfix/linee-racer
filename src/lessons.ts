import type { IdealLineMode } from './render/idealLineRules';
import { KEYS } from './storage/keys';
import { browserStore, loadJson, saveItem, type Store } from './storage/store';

/**
 * The driving lessons: a short stretch of a real circuit each, one thing to
 * learn, a time to do it in. They start from a standstill and the clock runs
 * from the green light. No garage points and no records: medals.
 */

/** tempo: get to the end; stop: come to a halt inside the box at the end; sorpasso: get there ahead of the car in front */
export type LessonGoal = 'tempo' | 'stop' | 'sorpasso';

export interface Lesson {
  id: string;
  name: string;
  /** what it teaches, for the menu */
  about: string;
  goal: LessonGoal;
  track: string;
  car: string;
  /** metres along the lap: never over the start line */
  from: number;
  to: number;
  rain?: boolean;
  /** the racing line drawn on the road at the start (I changes it as ever) */
  line: IdealLineMode;
  /** time of the autopilot at the pace of the reference laps (s; tests/lessons.test.ts keeps it true) */
  ref: number;
  /** what is said on the way, metres from the start */
  tips: readonly (readonly [number, string])[];
}

/** how long the box of a stop is (m) */
export const BOX = 14;

export const LESSONS: readonly Lesson[] = [
  {
    id: 'frenata', name: 'La frenata', goal: 'stop', track: 'monza', car: 'bmw-m3-e30', from: 40, to: 500, line: 'off', ref: 19.3,
    about: 'Accelera a fondo, poi fermati dentro il riquadro. Si frena forte e dritti, tutto in una volta: chi frena presto perde tempo, chi frena tardi passa oltre.',
    tips: [[10, 'gas a fondo'], [300, 'il riquadro è in fondo: scegli dove frenare']],
  },
  {
    id: 'traiettoria', name: 'La traiettoria', goal: 'tempo', track: 'spielberg', car: 'bmw-m3-e30', from: 950, to: 1480, line: 'intera', ref: 25.7,
    about: 'Un tornante a destra. Parti largo a sinistra, frena prima di sterzare, tocca il punto di corda più avanti della metà e lascia allargare l’auto in uscita.',
    tips: [[20, 'stai largo a sinistra'], [330, 'corda tardi, poi gas']],
  },
  {
    id: 'ritmo', name: 'Il ritmo', goal: 'tempo', track: 'suzuka', car: 'bmw-m3-e30', from: 620, to: 1520, line: 'intera', ref: 36.1,
    about: 'Curve una dentro l’altra: ognuna prepara la successiva. Meglio lento nella prima e veloce nell’ultima. Poco freno, volante morbido.',
    tips: [[60, 'ogni curva prepara la successiva'], [520, 'non correre: conta l\'uscita']],
  },
  {
    id: 'scia', name: 'La scia', goal: 'sorpasso', track: 'las-vegas', car: 'bmw-m3-e30', from: 3180, to: 4900, line: 'off', ref: 40,
    about: 'L’auto davanti va quasi quanto la tua. Stalle dietro: nella sua scia l’aria frena meno e prendi velocità. Quando le arrivi vicino, esci di lato prima di toccarla.',
    tips: [[20, 'stai dietro, nella scia'], [400, 'quando sei vicino esci e passa']],
  },
  {
    id: 'bagnato', name: 'Il bagnato', goal: 'tempo', track: 'spielberg', car: 'bmw-m3-e30', from: 950, to: 1480, rain: true, line: 'frenate', ref: 28.7,
    about: 'Lo stesso tornante, sotto la pioggia. Frena molto prima, sterza piano e dai gas poco per volta: ogni gesto brusco fa scivolare l’auto.',
    tips: [[150, 'frena prima del solito'], [330, 'gas poco per volta']],
  },
  {
    id: 'muri', name: 'Tra i muri', goal: 'tempo', track: 'monaco', car: 'mini-cooper-s', from: 1030, to: 1460, line: 'frenate', ref: 32.2,
    about: 'Dal Mirabeau al Portier: le curve più lente del mondo, senza vie di fuga. Precisione prima della velocità: un muro costa più di una frenata lunga.',
    tips: [[20, 'lascia spazio dai muri'], [150, 'il tornante: quasi fermo']],
  },
  {
    id: 'esame', name: 'L’esame', goal: 'tempo', track: 'spielberg', car: 'bmw-m3-e30', from: 40, to: 4240, line: 'off', ref: 134.9,
    about: 'Un giro intero senza aiuti sulla strada: frenata, traiettoria, ritmo e uscita, tutto insieme. Quattro ruote fuori e si ricomincia.',
    tips: [[20, 'un giro intero: buona fortuna']],
  },
];

export const lessonById = (id: string | null): Lesson | undefined => LESSONS.find((l) => l.id === id);

export const MEDALS = ['oro', 'argento', 'bronzo'] as const;
export type Medal = (typeof MEDALS)[number];
/** the time of each medal over the reference; behind the car in front every arrival is a medal: it is ahead, or it is not one */
const OVER: Record<LessonGoal, readonly [number, number, number]> = {
  tempo: [1.06, 1.15, 1.35], stop: [1.06, 1.16, 1.5], sorpasso: [1.005, 1.01, Infinity],
};

/** the time to beat for a medal (s); Infinity = any arrival */
export const limitOf = (l: Lesson, m: Medal): number => l.ref * OVER[l.goal][MEDALS.indexOf(m)];
/** the medal a time is worth; null = none */
export const medalOf = (l: Lesson, time: number | undefined): Medal | null => (time === undefined ? null : MEDALS.find((m) => time <= limitOf(l, m)) ?? null);

// ---------------- what the player did ----------------
/** the best time of each lesson (s) */
export function loadLessons(store: Store | null = browserStore()): Record<string, number> {
  const raw = loadJson(KEYS.lessons, store) as Record<string, unknown> | null;
  const best: Record<string, number> = {};
  for (const { id } of LESSONS) {
    const v = raw && typeof raw === 'object' ? raw[id] : null;
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) best[id] = v;
  }
  return best;
}

/** a lesson finished: whether it is the best time, and whether it could be saved */
export function recordLesson(id: string, time: number, store: Store | null = browserStore()): { best: boolean; saved: boolean } {
  const was = loadLessons(store);
  if (was[id] !== undefined && was[id] <= time) return { best: false, saved: true };
  return { best: true, saved: saveItem(KEYS.lessons, JSON.stringify({ ...was, [id]: time }), store) };
}

/**
 * The lesson a session is (?lezione=id), null when it is not one. `params` then say what the lesson says, whatever
 * the address carried; the driver is the player's.
 */
export function lessonSession(params: URLSearchParams): Lesson | null {
  const lesson = params.has('demo') ? undefined : lessonById(params.get('lezione'));
  if (!lesson) return null;
  for (const name of ['gara', 'campionato', 'giorno']) params.delete(name);
  params.set('pista', lesson.track);
  params.set('auto', lesson.car);
  params.set('s', String(lesson.from));
  params.set('meteo', lesson.rain ? 'pioggia' : 'asciutto');
  params.set('ora', 'giorno');
  return lesson;
}
