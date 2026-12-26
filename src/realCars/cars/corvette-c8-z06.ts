import type { CarSource } from '../source';

export default {
  spec: {
    id: 'corvette-c8-z06', name: 'Chevrolet Corvette C8 Z06', year: 2023, category: 'sport',
    trait: 'Motore aspirato e prestazioni',
    description: 'V8 a manovelle piatte da 8.600 giri, il più potente aspirato di serie. Motore centrale, cambio doppia frizione: americana con l’anima da europea.',
    engine: { desc: 'V8 5,5 aspirato LT6', liters: 5.5, kind: 'aspirato', position: 'centrale', cv: 679, cvRpm: 8400, nm: 623, nmRpm: 6300, redline: 8600, flatPlane: true },
    massKg: 1560, massRunKg: 1660, frontPct: 40,
    dims: { length: 4.685, width: 2.025, height: 1.226, wheelbase: 2.722, track: 1.69, frontOverhang: 1.02, cgHeight: 0.44 },
    tyres: { front: '275/30 ZR20', rear: '345/25 ZR21', cls: 'sport' },
    aero: { cd: 0.42, area: 2.1, cla: 0.6 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 8, type: 'doppia frizione', ratios: [2.91, 1.76, 1.22, 0.88, 0.65, 0.51, 0.4, 0.33], finalDrive: 5.56 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.9, vmax: 312 },
    notes: '1.560 kg a secco: in simulazione 1.660 kg.',
  },
  color: 0xffd23f, // accelerate yellow
  shape: {
    b: [[0.0, 0.56], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.32], [0.8, 0.44], [0.66, 0.5], [0.28, 0.56], [0.02, 0.6]],
    c: [[0.66, 0.5], [0.53, 0.95], [0.4, 0.96], [0.18, 0.6]], cw: 0.72,
    wings: [{ x: 0.04, y: 0.74, c: 0.3, s: 1.7 }],
  },
  en: {
    trait: 'Naturally aspirated performance',
    description: 'Flat-plane V8 revving to 8,600 rpm, the most powerful naturally aspirated production engine. Mid-engined, dual-clutch gearbox: American with a European soul.',
    notes: '1,560 kg dry: 1,660 kg in the simulation.',
  },
} satisfies CarSource;
