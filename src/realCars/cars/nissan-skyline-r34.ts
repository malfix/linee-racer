import type { CarSource } from '../source';

export default {
  spec: {
    id: 'nissan-skyline-r34', name: 'Nissan Skyline GT-R R34', year: 1999, category: 'sport',
    trait: 'Trazione integrale e turbo',
    description: 'RB26 biturbo e integrale ATTESA che manda coppia all’anteriore solo quando serve: nasce posteriore. Dichiarata 280 CV per accordo tra costruttori, in realtà circa 330.',
    engine: { desc: '6 cilindri in linea 2,6 biturbo RB26DETT', liters: 2.6, kind: 'turbo', position: 'anteriore', cv: 330, cvRpm: 6800, nm: 392, nmRpm: 4400, nmRpmEnd: 5500, redline: 8000, declaredCv: 280 },
    massKg: 1560, frontPct: 55,
    dims: { length: 4.6, width: 1.785, height: 1.36, wheelbase: 2.665, track: 1.48, frontOverhang: 0.98, cgHeight: 0.5 },
    tyres: { front: '245/40 ZR18', rear: '245/40 ZR18', cls: 'sport90' },
    aero: { cd: 0.36, area: 2.0, cla: 0.1 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [3.827, 2.36, 1.685, 1.312, 1, 0.793], finalDrive: 3.545 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 4.9, vmax: 265 },
    notes: 'Senza il limitatore giapponese a 180 km/h.',
  },
  color: 0x6fa8ff, // Bayside blue
  shape: {
    b: [[0.0, 0.5], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.42], [0.96, 0.5], [0.68, 0.54], [0.2, 0.56], [0.02, 0.56]],
    c: [[0.68, 0.54], [0.55, 0.94], [0.32, 0.95], [0.18, 0.56]], cw: 0.82,
    wings: [{ x: 0.05, y: 0.7, c: 0.3, s: 1.5 }],
  },
  en: {
    trait: 'All-wheel drive and turbo',
    description: 'Twin-turbo RB26 and ATTESA all-wheel drive that sends torque to the front only when needed: it is rear-driven at heart. Rated at 280 PS by a makers’ agreement, really about 330.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
} satisfies CarSource;
