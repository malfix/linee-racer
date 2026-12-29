import type { Autopilot } from '../ai/autopilot';
import type { RaceField, Racer } from '../opponents';
import type { Advice } from './engineer';
import type { LessonState } from './lessonFlow';
import type { RaceLog } from './raceLog';
import type { CarModel } from '../render/carModel';
import type { ChampionshipRace } from './championship';
import type { DailyRace } from './daily';
import type { Qualifying } from './qualifying';
import type { Called } from './results';

/**
 * After the player's flag the race runs on: the car is driven round at an
 * easy pace while the others come in, then the results open and fill in.
 * `settled`: the place is final (at once, unless a time penalty lets the cars behind still pass)
 */
export interface Finish {
  t: number; pos: number; shown: boolean; refreshAt: number; settled: boolean;
  /** the race as it was called when the place was settled (src/race/results.ts): the results never contradict it */
  called: Called<Racer> | null;
}

/** an opponent and the model that draws it */
export interface RivalCar { r: Racer; m: CarModel }

/** a centre message; a tag says what it is about (src/race/flashQueue.ts) */
export type Say = (text: string, tag?: string) => void;

/**
 * What the parts of a session share and change: one object, handed to each
 * of them, in place of the variables one closure used to hold.
 */
export interface RaceState {
  /** seconds of simulated time since the session began */
  simTime: number;
  /** index of the track sample the car is at (a hint for the next search) */
  trackHint: number;
  paused: boolean;
  /** the loop stopped on an error */
  stopped: boolean;
  ghostVisible: boolean;
  /** the handbrake is ignored after a resume until it is released: the A or Space that confirmed must not pull it */
  handbrakeMuted: boolean;
  /** what the player last drove with (keyboard, gamepad, touch) */
  lastSource: string;
  /**
   * The entrance of the race (src/race/entrance.ts): moves the camera from above the circuit to where the
   * game put it, every frame until it answers false; null once the camera is down, and when there is no entrance
   */
  intro: ((dt: number) => boolean) | null;
  /** debug: a fixed camera set from the browser tests (window.__lineeDebug.view) */
  debugView: number[] | null;
  /** debug: frames of a tenth of a second simulated per drawn frame, 0 = the real clock (window.__lineeDebug.warp) */
  debugWarp: number;
  /** debug: drives the player's car in the browser tests, a race included (window.__lineeDebug.autodrive) */
  testPilot: Autopilot | null;
  /** the race against the AI; null in practice and in a demo */
  field: RaceField | null;
  /** what has happened in it so far, and what the engineer makes of it; null without a race */
  log: RaceLog<Racer> | null;
  advice: Advice | null;
  /** the championship round this race is (?campionato=N); null in any other session */
  championship: ChampionshipRace | null;
  /** the race of the day this is (?giorno=); null in any other session */
  daily: DailyRace | null;
  /** the driving lesson this is (?lezione=); null in any other session */
  lesson: LessonState | null;
  /** the lap that decides the grid is being driven: the race waits in here; null otherwise */
  qualifying: Qualifying | null;
  /** the opponents' cars and models, in grid order; empty without a race */
  rivalCars: RivalCar[];
  /** time (s) each car's brake lights still stay lit, 0 = off: the player's, then the opponents' (src/render/lightRules.ts brakeLamp) */
  brakeHeld: number[];
  /** the lamps as the replay records them (lightRules.packLamps) */
  lampBits: number;
  /** the countdown number last announced */
  lastCount: number;
  finish: Finish | null;
  /** drives the player's car round after the flag */
  coolPilot: Autopilot | null;
  /** the car was put somewhere (a start, back on the track) since the last frame kept for the replay */
  placed: boolean;
  /** timing lines forget where the car was (after any teleport) */
  resetLines: () => void;
}

export function newRaceState(): RaceState {
  return {
    simTime: 0,
    trackHint: -1,
    paused: false,
    stopped: false,
    ghostVisible: true,
    handbrakeMuted: false,
    lastSource: 'tastiera',
    intro: null,
    debugView: null,
    debugWarp: 0,
    testPilot: null,
    field: null,
    log: null,
    advice: null,
    championship: null,
    daily: null,
    lesson: null,
    qualifying: null,
    rivalCars: [],
    brakeHeld: [0, 0, 0, 0],
    lampBits: 0,
    lastCount: 99,
    finish: null,
    coolPilot: null,
    placed: false,
    resetLines: () => {},
  };
}
