import type { CarSource } from '../source';

export default {
  spec: {
    id: 'tesla-model-s-plaid', name: 'Tesla Model S Plaid', year: 2021, category: 'classic',
    trait: 'Accelerazione elettrica',
    description: 'Berlina familiare con tre motori elettrici e 1.034 CV: da 0 a 100 come una F1. Oltre due tonnellate: in curva e in frenata la massa si fa sentire.',
    engine: { desc: '3 motori elettrici', liters: 0, kind: 'elettrico', position: 'centrale', cv: 1034, cvRpm: 20000, nm: 1420, nmRpm: 0, redline: 20000 },
    massKg: 2160, frontPct: 48,
    dims: { length: 5.021, width: 1.987, height: 1.431, wheelbase: 2.96, track: 1.695, frontOverhang: 0.98, cgHeight: 0.46 },
    tyres: { front: '265/35 ZR21', rear: '295/30 ZR21', cls: 'sport' },
    aero: { cd: 0.208, area: 2.34 },
    drive: 'AWD', awdFront: 0.35, diff: 'aperto',
    gearbox: { gears: 1, type: 'monomarcia', topKmh: 322 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.1, vmax: 322 },
    notes: 'Coppia combinata: stima. Due motori dietro, uno per ruota: nessun differenziale da bloccare.',
  },
  color: 0xf2f2f2,
  shape: {
    b: [[0.0, 0.5], [0.0, 0.16], [0.03, 0.1], [0.97, 0.1], [1.0, 0.2], [0.99, 0.38], [0.86, 0.48], [0.7, 0.54], [0.18, 0.58], [0.02, 0.56]],
    c: [[0.7, 0.54], [0.56, 0.96], [0.38, 0.97], [0.08, 0.58]], cw: 0.8,
    wings: [{ x: 0.02, y: 0.58, c: 0.1, s: 1.5 }],
  },
  en: {
    trait: 'Electric acceleration',
    description: 'A family saloon with three electric motors and 1,034 PS: 0 to 100 like an F1. Over two tonnes: in corners and under braking you feel the mass.',
    notes: 'Combined torque: estimated. Two motors at the rear, one per wheel: no differential to lock.',
  },
} satisfies CarSource;
