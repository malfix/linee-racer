import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mini-cooper-s', name: 'Mini Cooper S', year: 1965, category: 'classic',
    trait: 'Agilità e leggerezza',
    description: 'Ruote da 10 pollici agli angoli, 635 kg, trazione anteriore. Vinse il Monte Carlo: lentissima sui rettilinei, irresistibile tra i tornanti.',
    engine: { desc: '4 cilindri 1,275 aspirato A-series', liters: 1.275, kind: 'aspirato', position: 'anteriore', cv: 77, cvRpm: 5800, nm: 108, nmRpm: 3000, redline: 7000 },
    massKg: 635, frontPct: 63,
    dims: { length: 3.054, width: 1.41, height: 1.346, wheelbase: 2.036, track: 1.22, frontOverhang: 0.55, cgHeight: 0.5, clearance: 0.238 },
    tyres: { front: '5.20-10', rear: '5.20-10', cls: 'tele', rFront: 0.249, rRear: 0.249, wFront: 0.132, wRear: 0.132 },
    aero: { cd: 0.5, area: 1.6 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.2, 1.916, 1.357, 1], finalDrive: 3.444, shiftTime: 0.3 },
    suspension: { kind: 'hatch', front: 50, up: 65, down: 75 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 11.5, vmax: 157 },
    maxSteer: 0.6, ride: 1.5,
    notes: 'Gomme a tele incrociate 5.20-10; in alternativa c’erano le radiali 145 R10.',
  },
  color: 0xff5a4a, // red with a white roof
  en: {
    trait: 'Agility and lightness',
    description: '10-inch wheels at the corners, 635 kg, front-wheel drive. Won the Monte Carlo: very slow on the straights, irresistible on hairpins.',
    notes: '5.20-10 cross-ply tyres; 145 R10 radials were the alternative.',
  },
} satisfies CarSource;
