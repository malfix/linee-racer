import * as THREE from 'three';
import type { CarAudio } from '../audio';
import { BOX, LESSONS, limitOf, loadLessons, medalOf, MEDALS, recordLesson, type Lesson, type Medal } from '../lessons';
import { LessonCourse, type LessonFailure } from '../lessonCourse';
import { startSession } from '../menu/launch';
import { RIVAL_COLORS, type Racer } from '../opponents';
import type { CarInput } from '../physics/car';
import { CarModel } from '../render/carModel';
import { lineModelOf } from '../render/lineModels';
import type { Track } from '../track/track';
import { trackByKey } from '../tracks';
import { el } from './dom';
import type { FlashQueue } from './flashQueue';
import type { Overlay } from './overlay';
import { formatLap } from './records';
import type { SessionControl } from './sessionControl';
import type { Stage } from './stage';
import type { RaceState, Say } from './state';
import { Held, wheelsOff } from './trackLimits';
import type { World } from './world';
import { styled } from '../style';

/** A driving lesson in the page (src/lessonCourse.ts drives it): the lights, what is said on the way, the medal. */

const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
/** all four wheels off for this long is off (s); the result comes up this long after the end (s) */
const OFF_FOR = 0.25, SHOW_AFTER = 1.4;
const MARK = 0x3ddc5a;

const WHY: Record<LessonFailure, [string, string]> = {
  fuori: ['FUORI PISTA', 'QUATTRO RUOTE OLTRE LA LINEA: FRENA PRIMA E TIENI L’AUTO SULLA STRADA'],
  oltre: ['TROPPO LUNGO', 'HAI PASSATO IL RIQUADRO: COMINCIA A FRENARE PRIMA'],
  dietro: ['ANCORA DIETRO', 'STAI NELLA SCIA PER PRENDERE VELOCITÀ, POI ESCI PRIMA DI TOCCARLA'],
};

/** the session a lesson is, as the rest of src/race/ sees it */
export interface LessonState {
  lesson: Lesson;
  /** the clock, for the HUD */
  time: number;
  best: number | null;
  /** the medal still to be had, and its time (null = any arrival) */
  reach: { medal: Medal; time: number | null } | null;
  /** metres to the end */
  left: number;
  running: boolean;
  step(dt: number): void;
  reset(): void;
}

/** the end of the stretch, drawn across the road: a gate, and the box to stop in */
function buildMarks(track: Track, lesson: Lesson): THREE.Object3D {
  const lines: number[] = [];
  const at = (s: number, side: number, h: number): [number, number, number] => {
    const p = track.samples[track.indexAtS(s)], lat = side * p.hw;
    return [p.x + p.nx * lat, p.y + h, p.z + p.nz * lat];
  };
  const edge = (a: [number, number, number], b: [number, number, number]) => lines.push(...a, ...b);
  const gate = (s: number, h: number) => { edge(at(s, 1, 0), at(s, 1, h)); edge(at(s, -1, 0), at(s, -1, h)); edge(at(s, 1, h), at(s, -1, h)); };
  gate(lesson.to, 5);
  edge(at(lesson.to, 1, 0.06), at(lesson.to, -1, 0.06));
  if (lesson.goal === 'stop') {
    const end = lesson.to + BOX;
    gate(end, 5);
    edge(at(end, 1, 0.06), at(end, -1, 0.06));
    edge(at(lesson.to, 1, 0.06), at(end, 1, 0.06));
    edge(at(lesson.to, -1, 0.06), at(end, -1, 0.06));
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const marks = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: MARK }));
  marks.name = 'lesson-marks';
  return marks;
}

export function createLessonFlow(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  overlay: Overlay;
  control: SessionControl;
  audio: CarAudio;
  flashQ: FlashQueue;
  say: Say;
}, lesson: Lesson) {
  const { state, overlay, control, audio, flashQ, say } = deps;
  const { track, car, carEntry, night, models, atmosphere, idealLine } = deps.world;
  const { scene } = deps.stage;
  const course = new LessonCourse(lesson, track, car, carEntry);
  const off = new Held(OFF_FOR, 0);
  const index = LESSONS.indexOf(lesson);
  let s = lesson.from, count = 99, told = 0, since = 0, shown = false;
  let best = loadLessons()[lesson.id] ?? null;

  idealLine.mode = lesson.line;
  scene.add(buildMarks(track, lesson));
  const p = course.pacer;
  if (p) {
    const color = RIVAL_COLORS[0];
    const m = new CarModel(p.car, carEntry.size, { color, night, lines: lineModelOf(carEntry.id) });
    scene.add(m.root);
    models.push(m);
    atmosphere.addCar(m, p.car.p.b, p.car.p.trackWidth / 2);
    // what the view, the sound and the replay look at in a car of the race: its car, its pedals, its colour
    const other = { car: p.car, sim: p.sim, entry: carEntry, color, get ctl() { return p.ctl; } };
    state.rivalCars = [{ r: other as unknown as Racer, m }];
  }

  const lessonState: LessonState = {
    lesson,
    get time() { return Math.max(0, course.end && 'time' in course.end ? course.end.time : course.t); },
    get best() { return best; },
    get reach() {
      const medal = MEDALS.find((m) => limitOf(lesson, m) >= this.time);
      return medal ? { medal, time: Number.isFinite(limitOf(lesson, medal)) ? limitOf(lesson, medal) : null } : null;
    },
    get left() { return course.left(s); },
    get running() { return course.running; },
    step(dt) { course.step(dt, s); },
    reset() {
      course.reset();
      off.reset();
      s = lesson.from;
      count = 99;
      told = since = 0;
      shown = false;
    },
  };
  state.lesson = lessonState;

  const again = (): void => {
    control.restart();
    state.paused = false;
    audio.suspend(false);
    overlay.closeMenu();
    control.backToDriving();
  };

  function result(): void {
    const end = course.end!;
    shown = true;
    state.paused = true;
    audio.suspend(true);
    flashQ.clear();
    const next = LESSONS[index + 1];
    const notes: HTMLElement[] = [];
    let heading: string, medal: Medal | null = null;
    if ('why' in end) {
      heading = WHY[end.why][0];
      notes.push(el('div', 'note', WHY[end.why][1]));
    } else {
      medal = medalOf(lesson, end.time);
      heading = medal ? `MEDAGLIA D’${medal.toUpperCase()}`.replace('D’BRONZO', 'DI BRONZO') : 'SENZA MEDAGLIA';
      const saved = recordLesson(lesson.id, end.time);
      if (saved.best) best = end.time;
      notes.push(el('div', 'note news', `TEMPO ${formatLap(end.time)}${saved.best ? ' · IL TUO MIGLIORE' : ''}`));
      if (!saved.saved) notes.push(el('div', 'note', 'RISULTATO NON SALVATO'));
    }
    const table = el('table', 'specs lesson-times');
    const line = (a: string, b: string, me = false) => { const r = el('tr', me ? 'me' : ''); r.append(el('td', '', a), el('td', '', b)); return r; };
    table.append(...MEDALS.map((m) => line(m.toUpperCase(), Number.isFinite(limitOf(lesson, m)) ? formatLap(limitOf(lesson, m)) : 'DAVANTI AL TRAGUARDO', m === medal)));
    if (best !== null) table.append(line('IL TUO MIGLIORE', formatLap(best)));
    const retry = { label: () => 'RIPROVA', select: again };
    const onward = next ? [{
      label: () => `PROSSIMA LEZIONE: ${next.name.toUpperCase()}`,
      select: () => startSession(trackByKey(next.track), { id: next.car }, deps.world.driver, 0, { lezione: next.id }),
    }] : [];
    overlay.showMenu(heading, `LEZIONE ${index + 1} · ${lesson.name.toUpperCase()}`, [...notes, table], [
      ...(medal ? [...onward, retry] : [retry, ...onward]),
      { label: () => 'TUTTE LE LEZIONI', select: () => { location.href = styled(`${location.pathname}?schermata=lezioni&i=${index}`, location.search); } },
      { label: () => 'MENU PRINCIPALE', select: control.toMenu },
    ], '↑↓ SCEGLI · INVIO / A CONFERMA');
  }

  /** one frame: what drives the car, the lights, the words, the end */
  return function lessonFrame(dt: number, driven: CarInput): CarInput {
    s = track.closest(car.x, car.z, state.trackHint).s;
    if (course.t < 0) {
      const n = Math.ceil(-course.t);
      if (n !== count) {
        count = n;
        if (n <= 3) { flashQ.now(String(n)); audio.cue('light'); }
      }
      return ON_GRID;
    }
    if (count !== 0) { count = 0; flashQ.now('via!'); audio.cue('go'); }
    if (course.running) {
      if (off.update(dt, wheelsOff(track, car, state.trackHint) === 4)) course.off();
      while (told < lesson.tips.length && s - lesson.from >= lesson.tips[told][0]) say(lesson.tips[told++][1], 'lezione');
    }
    if (course.end && !shown) {
      if (since === 0) {
        const medal = 'time' in course.end ? medalOf(lesson, course.end.time) : null;
        flashQ.now('why' in course.end ? WHY[course.end.why][0].toLowerCase() : medal ? `medaglia: ${medal}` : 'finito');
        audio.cue(medal ? 'win' : 'void');
      }
      since += dt;
      if (since >= SHOW_AFTER) result();
    }
    return driven;
  };
}
