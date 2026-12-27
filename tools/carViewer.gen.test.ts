/**
 * Exports what tools/car-viewer/index.html needs to draw every car exactly as
 * the game does (side profile extruded across the width, parts, wings,
 * wheels at their real size and position) plus specs, ratings and AI laps.
 *
 *   npm run cars:viewer     (after npm run cars:data)
 */
import { describe, it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { CARS } from '../src/realCars/catalogue';
import { Car } from '../src/physics/car';
import { allWings, bodyOffset } from '../src/render/carShape';
import { carRecord } from '../src/carData';
import { shownBrake100 } from '../src/carStats';
import { SCORE_NAMES } from '../src/carScores';
import { RANKED_TRACKS } from '../src/tracks';
import { BRAKE_NAMES, CATEGORIES, TYRE_CLASSES } from '../src/realCars/spec';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const pts = (p: [number, number][]) => p.map(([u, v]) => [r3(u), r3(v)]);

describe.runIf(process.env.GEN_VIEWER)('car viewer data', () => {
  it('exports every car', () => {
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
          aero: `Cx ${r.aero.cd}${r.aero.cla ? ` · deportanza ClA ${r.aero.cla}` : ''}${r.aero.suction ? ` · aspirazione ${r.aero.suction} N` : ''}`,
          aids: [r.aids.abs ? 'ABS' : '', r.aids.tc ? 'controllo trazione' : ''].filter(Boolean).join(' + ') || 'nessuno',
          real0100: r.real.zeroTo100,
          realVmax: r.real.vmaxEstimated ? null : r.real.vmax,
          notes: r.notes ?? '',
        },
        sim: {
          cv: Math.round(rec.perf.powerKw * 1.36),
          massKg: Math.round(rec.perf.massKg),
          zeroTo100: isNaN(rec.perf.zeroTo100) ? null : r3(rec.perf.zeroTo100),
          zeroTo200: isNaN(rec.perf.zeroTo200) ? null : r3(rec.perf.zeroTo200),
          vmax: Math.round(rec.perf.topSpeed),
          brake100: isNaN(shownBrake100(rec.perf)) ? null : r3(rec.perf.brake100),
          lateralG: r3(rec.perf.lateralG),
          lateralFastG: r3(rec.perf.lateralFastG),
        },
        scores: rec.scores,
        laps: Object.fromEntries(Object.entries(rec.laps).map(([k, l]) => [k, l.lap])),
      };
    });
    const out = {
      categories: CATEGORIES,
      scoreNames: SCORE_NAMES,
      tracks: RANKED_TRACKS.map((t) => ({ key: t.key, name: t.name })),
      cars,
    };
    mkdirSync('tools/car-viewer', { recursive: true });
    writeFileSync('tools/car-viewer/cars.json', JSON.stringify(out));
  });
});
