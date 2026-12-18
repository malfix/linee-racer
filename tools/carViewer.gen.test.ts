/**
 * Exports what tools/car-viewer/index.html needs to draw every car exactly as
 * the game does (side profile extruded across the width, parts, wings,
 * wheels at their real size and position) plus specs, ratings and AI laps,
 * and the same measurements with each driver's bonus (54 cars × 10 drivers).
 *
 *   npm run cars:viewer     (after npm run cars:data; runs the driver
 *                            measurements in parallel, see tools/carViewer.mjs)
 *
 * DRIVER_SHARD=k/n only measures the drivers for every n-th car (from k) and
 * writes tools/car-viewer/.drivers/k.json; the final run merges those files.
 */
import { describe, it } from 'vitest';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CARS } from '../src/cars';
import { Car } from '../src/physics/car';
import { allWings, bodyOffset } from '../src/render/carShape';
import { carRecord } from '../src/carData';
import { SCORE_NAMES } from '../src/carScores';
import { TRACKS } from '../src/tracks';
import { Track } from '../src/track/track';
import { measureCar, type CarPerformance } from '../src/carStats';
import { carScores } from '../src/carScores';
import { aiLap } from '../src/lapSim';
import { DRIVERS, withDriver } from '../src/drivers';
import { BRAKE_NAMES, CATEGORIES, TYRE_CLASSES } from '../src/realCars/spec';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const simOf = (p: CarPerformance) => ({
  cv: Math.round(p.powerKw * 1.36),
  massKg: Math.round(p.massKg),
  zeroTo100: r3(p.zeroTo100),
  zeroTo200: isNaN(p.zeroTo200) ? null : r3(p.zeroTo200),
  vmax: Math.round(p.topSpeed),
  brake100: r3(p.brake100),
  lateralG: r3(p.lateralG),
  lateralFastG: r3(p.lateralFastG),
});
const pts = (p: [number, number][]) => p.map(([u, v]) => [r3(u), r3(v)]);

const SHARDS = 'tools/car-viewer/.drivers';

/** each driver's bonus on one car: measured, never estimated */
function driverData(c: (typeof CARS)[number], tracks: { key: string; track: Track }[]) {
  const base = carRecord(c).laps;
  return Object.fromEntries(DRIVERS.map((d) => {
    const params = withDriver(c.params, d);
    const perf = measureCar(params);
    const laps = Object.fromEntries(tracks.map(({ key, track }) => {
      // a lap that takes three times the car's own is not coming: stop there
      const limit = 3 * (base[key]?.lap ?? 200) + 60;
      const l = aiLap(params, track, c.aiPace ?? 1, limit);
      return [key, l.clean ? +l.lap.toFixed(2) : null];
    }));
    return [d.id, { sim: simOf(perf), scores: carScores(perf), laps }];
  }));
}

describe.runIf(process.env.DRIVER_SHARD)('car viewer: drivers shard', () => {
  it('measures the drivers on a share of the cars', () => {
    const [k, n] = process.env.DRIVER_SHARD!.split('/').map(Number);
    const tracks = TRACKS.map((t) => ({ key: t.key, track: new Track(t.data) }));
    const out: Record<string, unknown> = {};
    CARS.forEach((c, i) => { if (i % n === k) out[c.id] = driverData(c, tracks); });
    mkdirSync(SHARDS, { recursive: true });
    writeFileSync(`${SHARDS}/${k}.json`, JSON.stringify(out));
  }, 3_600_000);
});

describe.runIf(process.env.GEN_VIEWER)('car viewer data', () => {
  it('exports every car', () => {
    const tracks = TRACKS.map((t) => ({ key: t.key, track: new Track(t.data) }));
    const skipDrivers = !!process.env.NO_DRIVERS;
    // driver measurements made in parallel by the shards, if any
    const sharded: Record<string, unknown> = {};
    if (existsSync(SHARDS)) for (const f of readdirSync(SHARDS)) Object.assign(sharded, JSON.parse(readFileSync(`${SHARDS}/${f}`, 'utf8')));
    const cars = CARS.map((c) => {
      const car = new Car(c.params);
      const p = car.p;
      const s = c.shape;
      const ws = s.wheels ?? { rF: p.wheelRadius, rR: p.wheelRadius, wF: 0.24, wR: 0.24 };
      const rec = carRecord(c);
      const r = c.real;
      return {
        id: c.id,
        name: c.name,
        category: c.category,
        year: r?.year ?? null,
        layout: c.layout,
        trait: r?.trait ?? '',
        description: c.description,
        geo: {
          dz: r3(bodyOffset(p.a, p.b)),
          body: { profile: pts(s.profile), width: r3(s.width) },
          parts: (s.parts ?? []).map((q) => ({ profile: pts(q.profile), width: r3(q.width) })),
          wings: allWings(s).map((w) => ({ z: r3(w.z), y: r3(w.y), chord: r3(w.chord), width: r3(w.width) })),
          wheels: car.wheels.map((w) => ({ x: r3(w.y), z: r3(w.x), r: r3(w.front ? ws.rF : ws.rR), w: r3(w.front ? ws.wF : ws.wR), front: w.front })),
          hideRear: !!s.hideRearAxle,
          extra: (s.extraAxles ?? []).map(r3),
          track: r3(p.trackWidth),
        },
        spec: r && {
          engine: r.engine.desc,
          cv: r.engine.declaredCv ?? r.engine.cv,
          gross: !!r.engine.gross,
          nm: r.engine.nm,
          massKg: r.massKg,
          frontPct: r.frontPct,
          length: r.dims.length,
          width: r.dims.width,
          height: r.dims.height,
          wheelbase: r.dims.wheelbase,
          drive: r.drive,
          gearbox: `${r.gearbox.gears === 1 ? 'monomarcia' : `${r.gearbox.gears} marce`} ${r.gearbox.gears === 1 ? '' : r.gearbox.type}`.trim(),
          tyres: r.tyres.front === r.tyres.rear ? r.tyres.front : `${r.tyres.front} · ${r.tyres.rear}`,
          tyreClass: TYRE_CLASSES[r.tyres.cls].name,
          brakes: BRAKE_NAMES[r.brakes],
          aero: `Cx ${r.aero.cd}${r.aero.cla ? ` · deportanza ClA ${r.aero.cla}` : ''}`,
          aids: [r.aids.abs ? 'ABS' : '', r.aids.tc ? 'controllo trazione' : ''].filter(Boolean).join(' + ') || 'nessuno',
          real0100: r.real.zeroTo100,
          realVmax: r.real.vmax,
          notes: r.notes ?? '',
        },
        sim: simOf(rec.perf),
        scores: rec.scores,
        laps: Object.fromEntries(Object.entries(rec.laps).map(([k, l]) => [k, l.lap])),
        drivers: skipDrivers ? {} : sharded[c.id] ?? driverData(c, tracks),
      };
    });
    const out = {
      categories: CATEGORIES,
      scoreNames: SCORE_NAMES,
      tracks: TRACKS.map((t) => ({ key: t.key, name: t.name })),
      drivers: DRIVERS.map((d) => ({ id: d.id, name: d.name, short: d.short, traits: d.traits, bonus: { label: d.bonus.label, amount: d.bonus.amount, desc: d.bonus.desc, bestOn: d.bonus.bestOn } })),
      cars,
    };
    mkdirSync('tools/car-viewer', { recursive: true });
    writeFileSync('tools/car-viewer/cars.json', JSON.stringify(out));
  }, 3_600_000);
});
