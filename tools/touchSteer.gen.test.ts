// The steering on a phone, measured: a person's thumb (tests/helpers/thumb.ts) on the old and the new steering.
// Run: npm run touch:measure   (TOUCH=1 npx vitest run --config tools/vitest.gen.config.ts --disableConsoleIntercept tools/touchSteer.gen.test.ts)
import { it } from 'vitest';
import { catchSlide, chain, direct, FRAME, handLap, newThumb, newTilt, oldThumb, oldTilt, Person, straight, travelToGrip, travelToLimit, type Device } from '../tests/helpers/thumb';
import { Car } from '../src/physics/car';
import { CARS } from '../src/realCars/catalogue';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

const IDS = (process.env.TOUCH_CARS ?? 'fiat-500,vw-golf-gti-mk1,ferrari-f40,porsche-911-gt3-rs,ferrari-f2004').split(',');
const paramsOf = (id: string) => CARS.find((c) => c.id === id)!.params;
const DEVICES: [string, () => Device][] = [
  ['no hand', direct],
  ['thumb, old', oldThumb], ['thumb, BASSA', () => newThumb('bassa')], ['thumb, MEDIA', () => newThumb('media')], ['thumb, ALTA', () => newThumb('alta')],
  ['tilt, old', oldTilt], ['tilt, BASSA', () => newTilt('bassa')], ['tilt, MEDIA', () => newTilt('media')], ['tilt, ALTA', () => newTilt('alta')],
];
const SEEDS = [1, 2, 3, 4, 5];
const LAPS = Array.from({ length: Number(process.env.TOUCH_LAPS ?? 3) }, (_, i) => i + 1);
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const f = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(6);

it.runIf(process.env.TOUCH)('measures the steering on a touch screen', () => {
  for (const id of IDS) {
    const p = paramsOf(id), top = p.speedLimit;
    console.log(`\n== ${id}`);
    for (const [name, make] of DEVICES) {
      const out = [name.padEnd(13)];
      for (const kmh of [100, 200, 300]) {
        const car = new Car(p);
        car.setSpeed(kmh / 3.6);
        if (id === 'fiat-500' && kmh > 100 || kmh > 200 && /golf/.test(id) || kmh > top * 3.6) continue;
        const s = SEEDS.map((seed) => straight(p, kmh, make(), { seed })), r = SEEDS.map((seed) => straight(p, kmh, make(), { seed, rough: 2.5 }));
        out.push(`${kmh}: half grip ${f(travelToGrip(p, kmh, make(), 0.5), 1)} 90% ${f(travelToGrip(p, kmh, make(), 0.9), 1)} limit ${f(travelToLimit(p, kmh, make), 0)} lane rms ${f(mean(s.map((x) => x.rms)))} width ${f(mean(s.map((x) => x.width)))} g ${f(mean(s.map((x) => x.g)), 3)}, rough hand rms ${f(mean(r.map((x) => x.rms)))} g ${f(mean(r.map((x) => x.g)), 3)} |`);
      }
      console.log(out.join(' '));
    }
    for (const [name, make] of DEVICES) {
      // the whole lock at a hairpin (30 km/h), the wheels straight again after the thumb lifts, a slide caught
      const car = new Car(p);
      car.setSpeed(8);
      const d = make(), man = new Person(d, 1);
      let t = 0;
      for (; t < 2; t += FRAME) if (chain(d, man.reachFor(1, car), car, false) > 0.85) break;
      const fast = new Car(p);
      fast.setSpeed(40);
      const e = make(), hand = e.handFor(0.15, fast);
      let s0 = 0, back = 0;
      for (let i = 0; i < 90; i++) s0 = chain(e, hand, fast, true);
      for (; back < 60; back++) if (Math.abs(chain(e, e.kind === 'thumb' ? null : 0, fast, true)) <= 0.1 * s0) break;
      const slides = [90, 150].map((kmh) => [10, 20].map((deg) => {
        const all = SEEDS.map((seed) => catchSlide(p, kmh, deg, make(), { seed })), ok = all.filter(Number.isFinite);
        const bare = SEEDS.map((seed) => catchSlide(p, kmh, deg, make(), { seed, assist: false })).filter(Number.isFinite);
        return `${kmh}/${deg}deg ${ok.length}/5 ${f(ok.length ? mean(ok) : NaN)}s no assist ${bare.length}/5 ${f(bare.length ? mean(bare) : NaN)}s`;
      }).join(', ')).join(', ');
      console.log(`${name.padEnd(13)} lock ${(t * 1000).toFixed(0)} ms, back ${(back * FRAME * 1000).toFixed(0)} ms, slides ${slides}`);
    }
  }
}, 600_000);

it.runIf(process.env.TOUCH)('measures laps with the thumb', () => {
  for (const key of (process.env.TOUCH_TRACKS ?? 'monza,monaco,suzuka').split(',')) {
    const track = new Track(TRACKS.find((t) => t.key === key)!.data);
    for (const id of IDS) for (const [how, o] of [['', {}], [' (no steering assist)', { assist: false }], [' (a rough hand)', { rough: 2.5 }]] as const) {
      console.log(`\n== ${key} ${id}${how}`);
      for (const [name, make] of DEVICES) {
        const l = LAPS.map((seed) => handLap(paramsOf(id), track, make(), { seed, pace: Number(process.env.TOUCH_PACE ?? 0.65), ...o }));
        const done = l.filter((x) => x.time > 0);
        console.log(`${name.padEnd(13)} finished ${done.length}/${l.length} ${f(mean(l.map((x) => x.time)), 1)} s, line rms ${f(mean(l.map((x) => x.rms)))} worst ${f(Math.max(...l.map((x) => x.worst)))} m, off ${f(100 * mean(l.map((x) => x.off)), 1)}%, hits ${l.map((x) => x.hits).join(' ')}, spins ${l.map((x) => x.spins).join(' ')}, jolt ${f(mean(l.map((x) => x.jolt)), 3)}`);
      }
    }
  }
}, 1_800_000);
