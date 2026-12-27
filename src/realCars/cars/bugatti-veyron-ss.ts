import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bugatti-veyron-ss', name: 'Bugatti Veyron Super Sport', year: 2010, category: 'hyper',
    trait: 'Velocità massima',
    description: 'W16 quadriturbo da 1.200 CV e trazione integrale: la più veloce del suo tempo, 431 km/h. Quasi due tonnellate: nelle curve strette il peso si sente.',
    engine: { desc: 'W16 8,0 quadriturbo', liters: 8.0, kind: 'turbo', position: 'centrale', cv: 1200, cvRpm: 6400, nm: 1500, nmRpm: 3000, nmRpmEnd: 5000, redline: 6700 },
    massKg: 1838, frontPct: 45,
    dims: { length: 4.462, width: 1.998, height: 1.19, wheelbase: 2.71, track: 1.68, frontOverhang: 1.0, cgHeight: 0.45, clearance: 0.106 },
    tyres: { front: '265/680 ZR500A', rear: '365/710 ZR540A', cls: 'sport' },
    aero: { cd: 0.348, area: 2.07, cla: 0.3, aeroFront: 0.45 },
    drive: 'AWD', awdFront: 0.35, diff: 'autobloccante',
    // speed at the redline from Bugatti's own speeds in each gear at 6,500 rpm (377 km/h in sixth)
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [3.18, 2.24, 1.68, 1.29, 1.06, 0.88, 0.78], topKmh: 438 },
    suspension: { kind: 'midSuper' },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.5, vmax: 431 },
    notes: 'Aerodinamica in configurazione velocità massima.',
  },
  color: 0xff9d3a, // orange and black
  en: {
    trait: 'Top speed',
    description: 'Quad-turbo W16 with 1,200 PS and all-wheel drive: the fastest of its time, 431 km/h. Almost two tonnes: in tight corners you feel the weight.',
    notes: 'Aerodynamics in top-speed configuration.',
  },
} satisfies CarSource;
