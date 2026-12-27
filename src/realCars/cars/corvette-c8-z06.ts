import type { CarSource } from '../source';

export default {
  spec: {
    id: 'corvette-c8-z06', name: 'Chevrolet Corvette C8 Z06', year: 2023, category: 'sport',
    trait: 'Motore aspirato e prestazioni',
    description: 'V8 a manovelle piatte da 8.600 giri, il più potente V8 aspirato di serie. Motore centrale, cambio doppia frizione: americana con l’anima da europea.',
    engine: { desc: 'V8 5,5 aspirato LT6', liters: 5.5, kind: 'aspirato', position: 'centrale', cv: 679, cvRpm: 8400, nm: 623, nmRpm: 6300, redline: 8600, flatPlane: true },
    massKg: 1560, massRunKg: 1660, frontPct: 40,
    dims: { length: 4.685, width: 2.025, height: 1.226, wheelbase: 2.722, track: 1.69, frontOverhang: 1.02, cgHeight: 0.44, clearance: 0.13 },
    tyres: { front: '275/30 ZR20', rear: '345/25 ZR21', cls: 'sport' },
    aero: { cd: 0.42, area: 2.1, cla: 0.38 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 8, type: 'doppia frizione', ratios: [2.91, 1.76, 1.22, 0.88, 0.65, 0.51, 0.4, 0.33], finalDrive: 5.56 },
    suspension: { kind: 'midSuper' },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.9, vmax: 314 },
    notes: '1.560 kg a secco: in simulazione 1.660 kg.',
  },
  color: 0xffd23f, // accelerate yellow
  en: {
    trait: 'Naturally aspirated performance',
    description: 'Flat-plane V8 revving to 8,600 rpm, the most powerful naturally aspirated production V8. Mid-engined, dual-clutch gearbox: American with a European soul.',
    notes: '1,560 kg dry: 1,660 kg in the simulation.',
  },
} satisfies CarSource;
