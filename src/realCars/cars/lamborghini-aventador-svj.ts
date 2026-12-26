import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lamborghini-aventador-svj', name: 'Lamborghini Aventador SVJ', year: 2018, category: 'hyper',
    trait: 'Aerodinamica attiva',
    description: 'V12 aspirato da 8.700 giri, integrale, aerodinamica attiva ALA. Record al Nürburgring nel 2018: grande, larga e piantata in terra.',
    engine: { desc: 'V12 6,5 aspirato', liters: 6.5, kind: 'aspirato', position: 'centrale', cv: 770, cvRpm: 8500, nm: 720, nmRpm: 6750, redline: 8700 },
    massKg: 1525, massRunKg: 1700, frontPct: 43,
    dims: { length: 4.943, width: 2.098, height: 1.136, wheelbase: 2.7, track: 1.7, frontOverhang: 1.226, cgHeight: 0.45 },
    tyres: { front: '255/30 ZR20', rear: '355/25 ZR21', cls: 'pista' },
    aero: { cd: 0.37, area: 2.05, cla: 1.1, aeroFront: 0.42 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // the 2.867 axle listed with these ratios does not give the published speeds by itself
    gearbox: { gears: 7, type: 'robotizzato', ratios: [3.909, 2.438, 1.81, 1.458, 1.185, 0.967, 0.844], topKmh: 354, shiftTime: 0.1 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.8, vmax: 350 },
    notes: '1.525 kg a secco: in simulazione 1.700 kg.',
  },
  color: 0xb6ff4a, // verde
  shape: {
    b: [[0.0, 0.62], [0.0, 0.2], [0.04, 0.1], [0.97, 0.1], [1.0, 0.18], [0.99, 0.3], [0.72, 0.52], [0.6, 0.55], [0.2, 0.62], [0.03, 0.66]],
    c: [[0.68, 0.53], [0.48, 0.97], [0.36, 0.98], [0.14, 0.64]], cw: 0.64,
    wings: [{ x: 0.05, y: 0.92, c: 0.4, s: 1.9 }],
  },
  en: {
    trait: 'Active aerodynamics',
    description: 'Naturally aspirated V12 revving to 8,700 rpm, all-wheel drive, ALA active aerodynamics. Nürburgring record in 2018: big, wide and planted.',
    notes: '1,525 kg dry: 1,700 kg in the simulation.',
  },
} satisfies CarSource;
