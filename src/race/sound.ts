import type { CarInput } from '../physics/car';
import { CarAudio } from '../audio';
import type { RivalSource } from '../rivalAudio';
import type { Listener } from '../rivalSound';
import { engineDspConfig } from '../engineDsp';
import { Music, seedOf } from '../music';
import { engineSound } from '../engineSound';
import { Rumble } from '../rumble';
import type { TouchControls } from '../touch';
import type { RaceState } from './state';
import type { World } from './world';

/** how much of a hit is heard and felt when it lands on tyres or sand */
const SOFT_KNOCK = 0.5;

/**
 * What the session sounds and feels like: the car's engine, the music of the
 * track, the opponents' engines and the vibration of the controller.
 */
export function createSound(deps: { world: World; state: RaceState; touch: TouchControls }) {
  const { state, touch } = deps;
  const { car, sim, carEntry, trackEntry, setup } = deps.world;

  const audio = new CarAudio(setup.volume, engineSound(carEntry.engine, carEntry.params),
    engineDspConfig(carEntry.engine, carEntry.params.idleRpm, carEntry.params.redlineRpm));
  // music: a song of its own for each track, a little under the engine
  const music = audio.context ? new Music(audio.context, audio.musicInput ?? audio.context.destination, 0.7) : null;
  if (music) {
    music.setVolume(setup.music);
    music.play(seedOf(trackEntry.key), deps.world.arcade ? 'arcade' : 'gara'); // (the arcade style is driven on rock)
    audio.cueKey = () => music.key; // the event cues are in the key of the song
  }
  let soundHits = 0;
  const rumble = new Rumble(setup.rumble);
  const prevFz = car.wheels.map((w) => w.Fz);
  let lastGear = car.gear;

  // what the audio needs to play the others' engines: filled in every frame, never reallocated
  const earAt: Listener = { x: 0, z: 0, vx: 0, vz: 0, heading: 0 };
  let rivalSounds: RivalSource[] = [];
  /** the opponents are on the grid: their engines can be heard */
  function attachRivals(): void {
    rivalSounds = state.rivalCars.map(({ r }) => ({
      key: r.entry.id,
      sound: engineSound(r.entry.engine, r.entry.params),
      cfg: engineDspConfig(r.entry.engine, r.entry.params.idleRpm, r.entry.params.redlineRpm),
      x: 0, z: 0, vx: 0, vz: 0, rpm: r.entry.params.idleRpm, load: 0, shifting: false,
    }));
  }

  /** sound + gamepad vibration of one driving frame */
  function frame(dt: number, ctl: CarInput, onGrass: boolean): { hitNow: boolean; worstSlip: number } {
    const field = state.field;
    const rivalCars = state.rivalCars;
    const simTime = state.simTime;
    const hitNow = sim.hits !== soundHits;
    soundHits = sim.hits;
    // tyres stop the car over half a metre, not at once: a duller knock
    const knock = hitNow ? sim.lastImpact * (sim.softHit ? SOFT_KNOCK : 1) : 0;
    const worstSlip = Math.max(...car.wheels.map((w) => (w.Fz > 0 ? w.slip : 0)));
    // the engine sounds as loaded as it is (traction control, limiter, reverse), not as the pedal is
    audio.update({
      rpm: car.rpm, throttle: car.engineLoad, gear: car.gear, shifting: car.shifting, speed: car.speed,
      slip: worstSlip, impact: knock, kerb: Math.min(1, sim.onKerb * 2),
    });
    if (rivalSounds.length) {
      [earAt.vx, earAt.vz] = car.velocityWorld();
      earAt.x = car.x; earAt.z = car.z; earAt.heading = car.heading;
      rivalCars.forEach(({ r }, k) => {
        const s = rivalSounds[k];
        s.x = r.car.x; s.z = r.car.z;
        [s.vx, s.vz] = r.car.velocityWorld();
        s.rpm = r.car.rpm; s.load = r.car.engineLoad; s.shifting = r.car.shifting;
      });
      audio.updateRivals(earAt, rivalSounds);
    }
    if (hitNow) rumble.hit(knock);
    if (field && field.playerHit > 0.3) { rumble.hit(field.playerHit * 2); audio.knock(field.playerHit); }
    if (field) field.playerHit = 0;
    // the knock of a gear change under load
    if (car.gear !== lastGear && car.gear > 0 && lastGear > 0) rumble.kick(ctl.throttle > 0.5 ? 0.45 : 0.2);
    lastGear = car.gear;
    rumble.phone = touch.visible;
    let dFz = 0;
    car.wheels.forEach((w, i) => { dFz += Math.abs(w.Fz - prevFz[i]); prevFz[i] = w.Fz; });
    const dir = car.gear > 0 ? 1 : -1;
    rumble.update(dt, {
      slip: worstSlip,
      abs: ctl.brake > 0.1 && car.wheels.some((w) => w.abs < 0.95),
      spin: car.wheels.some((w) => w.driven && w.Fz > 0 && w.kappa * dir > car.p.kappaPeak * 1.5 && car.speed > 1),
      bump: dt > 0 ? Math.max(0, (dFz / (car.p.mass * 9.81) / dt) * 0.1 - 0.06) : 0,
      kerb: Math.min(1, sim.onKerb * 2),
      speed: car.speed,
      grass: onGrass && car.wheels.some((w) => w.Fz > 0),
      limiter: car.rpm > car.p.redlineRpm - 60 && ctl.throttle > 0.5,
    }, simTime);
    return { hitNow, worstSlip };
  }

  return { audio, music, rumble, attachRivals, frame };
}

export type Sound = ReturnType<typeof createSound>;
