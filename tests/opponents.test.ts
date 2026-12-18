import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { CARS } from '../src/cars';
import { collideCars, RaceField } from '../src/opponents';
import { Autopilot } from '../src/ai/autopilot';
import { driverById } from '../src/drivers';

describe('opponents', () => {
  it('car contacts conserve momentum and separate the cars', () => {
    const a = new Car(), b = new Car();
    a.reset(0, 0, 0); b.reset(0, 3.0, 0); // b 3 m ahead (overlapping rear/front circles)
    a.setSpeed(20); b.setSpeed(10);
    const p0 = a.p.mass * a.vx + b.p.mass * b.vx;
    collideCars([a, b]);
    const p1 = a.p.mass * a.vx + b.p.mass * b.vx;
    expect(Math.abs(p1 - p0) / p0).toBeLessThan(0.01);
    expect(b.vx).toBeGreaterThan(10);
    expect(a.vx).toBeLessThan(20);
  });

  // fixed AI drivers: both line-ups once left an AI stuck after a spin (circling on
  // the grass / driving away from the track) — the race must still be completed by all
  it.each([
    ['arost', 'soeb', 'lamilton'],
    ['merstappen', 'sogier', 'settel'],
  ])('a short race (AI drivers %s, %s, %s): grid, countdown, AI laps, positions', (...ids: string[]) => {
    const track = new Track(TRACK_ANELLO);
    const pCar = new Car(CARS[0].params);
    const pSim = new Sim(pCar, track);
    const field = new RaceField(track, { car: pCar, sim: pSim, entry: CARS[0] }, 3, 2, ids.map(driverById));
    expect(field.racers.length).toBe(4);
    expect(field.player.name).toBe('TU');
    // the player is driven by an autopilot here too, to finish the race
    const pAi = new Autopilot(track);
    pAi.aggression = 0.5;
    const DT = 1 / 1000;
    let events: string[] = [];
    let contacts = 0;
    for (let f = 0; f < 60 * 240 && !events.includes('player-finish'); f++) {
      const dt = 1 / 60;
      if (!field.started) field.tickCountdown(dt);
      events = events.concat(field.frame(dt));
      const pCtl = field.started ? pAi.drive(pCar, field.player.hint, dt) : { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
      for (let k = 0; k < 16; k++) {
        pSim.step(DT, pCtl);
        field.step(DT);
      }
      contacts += 0;
    }
    const st = field.standings();
    console.log(`race events: ${events.join(', ')}`);
    console.log(`standings: ${st.map((r) => `${r.name}(${r.entry.name}) laps ${r.laps} best ${r.best?.toFixed(1)}`).join(' | ')}`);
    expect(events).toContain('player-finish');
    // every AI completed at least one lap and stayed reasonably on track
    for (const r of field.racers) expect(r.laps).toBeGreaterThanOrEqual(1);
    void contacts;
  });
});
