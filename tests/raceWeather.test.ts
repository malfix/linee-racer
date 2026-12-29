import { describe, expect, it } from 'vitest';
import { RaceField } from '../src/opponents';
import { Car, gripInWet, rainTyre, wetFactor, type CarInput } from '../src/physics/car';
import { freshField } from '../src/race/fieldReset';
import { RaceWeather } from '../src/raceWeather';
import { carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { trackByKey } from '../src/tracks';

const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
const monza = new Track(trackByKey('monza').data);
/** the first seed whose race starts wet, or dry */
const seedOf = (wetStart: boolean, laps: number): number => { let s = 0; while (new RaceWeather(s, laps).wetStart !== wetStart) s++; return s; };

describe('weather that turns', () => {
  it('turns once in a short race, between a fifth and two fifths of it; both ways come up; the same seed is the same weather', () => {
    let wet = 0, twice = 0;
    for (let seed = 0; seed < 400; seed++) {
      const w = new RaceWeather(seed, 4), long = new RaceWeather(seed, 10);
      expect(w.turns).toHaveLength(1);
      expect(w.turns[0]).toBeGreaterThanOrEqual(0.8);
      expect(w.turns[0]).toBeLessThanOrEqual(1.7);
      expect(new RaceWeather(seed, 4).turns).toEqual(w.turns);
      wet += Number(w.wetStart);
      twice += Number(long.turns.length === 2);
      expect(long.turns[long.turns.length - 1]).toBeLessThan(9);
    }
    expect(wet / 400).toBeGreaterThan(0.3);
    expect(wet / 400).toBeLessThan(0.5);
    expect(twice / 400).toBeGreaterThan(0.35);
  });

  it('the road follows the sky: clouds first, then the rain, then the water; and it takes longer to dry', () => {
    const seed = seedOf(false, 4), w = new RaceWeather(seed, 4), t = w.turns[0];
    expect([w.rain, w.wet, w.clouds, w.closing]).toEqual([0, 0, 0, false]);
    w.advance(t - 0.1);
    expect([w.rain, w.wet, w.closing]).toEqual([0, 0, true]);
    expect(w.clouds).toBeGreaterThan(0.5);
    // nobody drives on the forecast: with the weather as it is, the road stays dry
    expect(w.outlook(t, 4)).toBe(0);
    w.advance(t + 0.25);
    expect([w.rain, w.wet, w.clouds]).toEqual([1, 0.5, 1]);
    expect(w.outlook(t + 1, 4)).toBe(1);
    w.advance(t + 0.6);
    expect(w.wet).toBe(1);
    w.advance(0.1); // the leader changes, the clock does not go back
    expect(w.wet).toBe(1);

    const d = new RaceWeather(seedOf(true, 4), 4), u = d.turns[0];
    expect([d.rain, d.wet, d.clouds]).toEqual([1, 1, 1]);
    d.advance(u + 0.5);
    expect([d.rain, d.wet]).toEqual([0, 0.5]);
    d.advance(u + 1.3);
    expect([d.wet, d.clouds]).toEqual([0, 0]);
  });
});

describe('tyres for the rain', () => {
  it('slower than the car\'s own in the dry, better in the wet, and the more so the slicker those are', () => {
    let before = 0;
    for (const id of ['mini-cooper-s', 'ferrari-f40', 'bmw-m1-procar', 'ferrari-f2004']) {
      const own = new Car(carById(id).params).tyres, wets = rainTyre(own);
      expect(wets.mu, id).toBeLessThan(own.mu);
      const gain = (wets.mu * gripInWet(wets, 1)) / (own.mu * gripInWet(own, 1));
      expect(gain, id).toBeGreaterThan(1.1);
      expect(gain, id).toBeGreaterThan(before);
      before = gain;
      // on a road half wet the two are close enough for a choice
      expect(gripInWet(own, 0.4)).toBeCloseTo(1 - 0.4 * (1 - wetFactor(own.mu)), 9);
    }
  });

  it('fitted and taken off, the car is as it was', () => {
    const car = new Car(carById('ferrari-f40').params), was = { ...car.p }, own = car.tyres;
    car.setTyres(rainTyre(own));
    expect(car.p.rainTyre).toBe(true);
    car.setTyres(own);
    expect(car.p).toEqual({ ...was, rainTyre: false });
  });
});

describe('a race with weather that turns', () => {
  function race(seed: number, laps = 4, fixed = false, carId = 'bmw-m1-procar') {
    const entry = carById(carId), car = new Car(entry.params), sim = new Sim(car, monza);
    const field = new RaceField(monza, { car, sim, entry }, 3, laps, undefined, 'difficile', 1, undefined, { weather: { seed, fixed } });
    return { field, car, sim };
  }
  const drive = (r: ReturnType<typeof race>, until: () => boolean, most = 900) => {
    for (let i = 0; i < most * 1000 && !until(); i++) { r.sim.step(0.001, ON_GRID); r.field.step(0.001); }
  };

  it('everybody starts on the tyres for the road there is', () => {
    const wet = race(seedOf(true, 4)), dry = race(seedOf(false, 4));
    expect(wet.field.racers.map((r) => [r.car.wet, r.car.p.rainTyre])).toEqual(Array(4).fill([1, true]));
    expect(dry.field.racers.map((r) => [r.car.wet, !!r.car.p.rainTyre])).toEqual(Array(4).fill([0, false]));
    expect(wet.field.service!.wrongTyres(wet.field.player)).toBeNull();
  });

  it('on slicks the opponents come in for the rain, the road of every car gets wet, and the race goes on', () => {
    const r = race(seedOf(false, 4)), rivals = r.field.racers.slice(1);
    drive(r, () => rivals.every((o) => o.finished !== null));
    expect(rivals.map((o) => o.finished !== null)).toEqual([true, true, true]);
    for (const o of rivals) {
      expect(o.service!.stops).toBe(1);
      expect(o.car.p.rainTyre).toBe(true);
    }
    expect(r.field.racers.map((o) => o.car.wet)).toEqual([1, 1, 1, 1]);
    // the player has stood on the grid all along, on the wrong tyres
    expect(r.field.service!.wrongTyres(r.field.player)).toBe('pioggia');
  }, 60_000);

  it('a new race starts on the car\'s own tyres again; the weather is another, but where it belongs to the event or was there in the qualifying', () => {
    const seed = seedOf(true, 4), r = race(seed), mu = carById('bmw-m1-procar').params.mu;
    expect(r.car.p.mu).toBeLessThan(mu);
    const again = freshField(r.field, r);
    expect(again.weather!.seed).not.toBe(seed);
    expect(again.player.service!.dry.mu).toBeCloseTo(mu, 9);
    expect(freshField(r.field, r, [0, 1, 2, 3]).weather!.seed).toBe(seed);
    const event = race(seed, 4, true), same = freshField(event.field, event);
    expect(same.weather!.seed).toBe(seed);
    expect(same.player.car.p.mu).toBeCloseTo(event.field.player.service!.wets.mu, 9);
    expect(same.racers.every((o) => o.car.wet === 1)).toBe(true);
  });

  it('the crew fits what the road wants, or what was asked for', () => {
    const r = race(seedOf(false, 4)), { service, player, weather } = r.field, st = player.service!;
    const stop = () => {
      // on the lane, at the box
      player.crossedStart = true;
      st.phase = 'box'; st.left = 0.0005; st.u = service!.lane!.box(0);
      service!.carry(player, 0, 0.001);
      expect(st.phase).toBe('corsia');
      st.phase = 'pista';
    };
    weather!.advance(weather!.turns[0] + 0.5);
    r.car.wet = weather!.wet;
    stop();
    expect(r.car.p.rainTyre).toBe(true);
    expect(service!.wrongTyres(player)).toBeNull();
    // already on the right ones: a stop now is only a halt; the others take their time
    expect(service!.stopTime(player)).toBe(2);
    st.next = st.dry;
    expect(service!.stopTime(player)).toBeGreaterThan(4);
    stop();
    expect(r.car.p.rainTyre).toBe(false);
    expect(service!.wrongTyres(player)).toBe('pioggia');
  });
});
