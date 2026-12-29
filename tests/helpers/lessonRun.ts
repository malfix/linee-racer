import { AI_TICK_STEPS, Autopilot } from '../../src/ai/autopilot';
import { LessonCourse, LIGHTS, type LessonEnd } from '../../src/lessonCourse';
import { BOX, type Lesson } from '../../src/lessons';
import { Car, type CarInput } from '../../src/physics/car';
import { wheelsOff } from '../../src/race/trackLimits';
import { carById } from '../../src/realCars/catalogue';
import { Sim } from '../../src/sim';
import { Track } from '../../src/track/track';
import { trackByKey } from '../../src/tracks';

const DT = 1 / 1000;

/**
 * A lesson driven by the autopilot. `share` = how much of the car it uses;
 * `passAt` = in the slipstream until this far from the start (m), then beside.
 */
export function driveLesson(lesson: Lesson, { share = 0.97, passAt = 480, late = 0 } = {}): LessonEnd {
  const track = new Track(trackByKey(lesson.track).data), entry = carById(lesson.car);
  const car = new Car(entry.params), sim = new Sim(car, track), ai = new Autopilot(track);
  ai.aggression = ai.braking = share;
  car.rain = !!lesson.rain;
  const i = track.indexAtS(lesson.from), smp = track.samples[i];
  sim.seedGround(i);
  sim.trackIndex = i;
  car.reset(smp.x, smp.z, track.headingAt(i));
  const course = new LessonCourse(lesson, track, car, entry);
  let ctl: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 }, s = lesson.from;
  for (let k = 0; k * DT < LIGHTS + 4 * lesson.ref && !course.end; k++) {
    if (k % AI_TICK_STEPS === 0) {
      sim.updateSurface();
      const at = track.closest(car.x, car.z, sim.trackIndex);
      s = at.s;
      if (wheelsOff(track, car, at.index) === 4) course.off();
      if (lesson.goal === 'stop') {
        // (`late`: the foot goes to the brake this many metres too late)
        const room = lesson.to + 0.5 * BOX + late - s;
        ai.offset = -ai.line.offset[at.index];
        ai.speedCap = Math.sqrt(2 * share * 0.92 * ai.plannedBraking(car) * Math.max(0, room));
      } else if (lesson.goal === 'sorpasso') {
        ai.offset += Math.max(-0.05, Math.min(0.05, -ai.line.offset[at.index] + (s - lesson.from > passAt ? 2.8 : 0) - ai.offset));
      }
      if (course.t >= 0) ctl = ai.drive(car, at.index, AI_TICK_STEPS * DT);
      if (lesson.goal === 'stop' && s > lesson.to + 1 && car.speed < 4) ctl = { ...ctl, throttle: 0, brake: 1 };
    }
    sim.step(DT, ctl);
    course.step(DT, s);
  }
  return course.end ?? { why: 'dietro' };
}
