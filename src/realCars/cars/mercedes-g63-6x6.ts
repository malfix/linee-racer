import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-g63-6x6', name: 'Mercedes-Benz G 63 AMG 6x6', year: 2013, category: 'rally',
    trait: 'Massa e trazione estrema',
    description: 'Sei ruote motrici, assali a portale, gomme da 37 pollici, quasi quattro tonnellate. In pista è un camion veloce: frena tardi a tuo rischio.',
    engine: { desc: 'V8 5,5 biturbo', liters: 5.5, kind: 'turbo', position: 'anteriore', cv: 544, cvRpm: 5500, nm: 760, nmRpm: 2000, nmRpmEnd: 5000, redline: 6300 },
    // 3,850 kg by the EC standard, driver (68 kg) and luggage (7 kg) included
    massKg: 3775, frontPct: 38,
    dims: { length: 5.875, width: 2.11, height: 2.28, wheelbase: 3.67, track: 1.79, frontOverhang: 0.821, cgHeight: 1.05 },
    tyres: { front: '37x12.5 R18', rear: '37x12.5 R18', cls: 'tassellate', rFront: 0.47, rRear: 0.47, wFront: 0.32, wRear: 0.32 },
    aero: { cd: 0.6, area: 4.2 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // final drive: 0.87 (transfer box, road) x 5.286 (axles) x 1.267 (hubs)
    gearbox: { gears: 7, type: 'automatico', ratios: [4.38, 2.86, 1.921, 1.37, 1, 0.82, 0.73], finalDrive: 5.827 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 7.9, vmax: 160, limiter: 160 },
    maxSteer: 0.6, ride: 1.1,
    notes: 'Passo simulato 3,67 m, dall’asse anteriore al centro dei due posteriori (3,12 + 1,10 m: 4,22 m in tutto). 0-100 reale: valore incerto.',
  },
  color: 0xe6c98a, // desert sand
  shape: {
    b: [[0.0, 0.62], [0.0, 0.32], [0.02, 0.28], [0.98, 0.28], [1.0, 0.34], [1.0, 0.56], [0.97, 0.6], [0.8, 0.62], [0.5, 0.62], [0.5, 0.67], [0.02, 0.67]],
    c: [[0.8, 0.62], [0.78, 0.98], [0.52, 0.98], [0.5, 0.62]], cw: 0.92,
    parts: [{ p: [[0.56, 0.98], [0.76, 0.98], [0.76, 1.0], [0.56, 1.0]], w: 1.6 }],
  },
  en: {
    trait: 'Mass and extreme traction',
    description: 'Six driven wheels, portal axles, 37-inch tyres, almost four tonnes. On track it is a fast truck: brake late at your own risk.',
    notes: 'Simulated wheelbase 3.67 m, from the front axle to the middle of the two rear ones (3.12 + 1.10 m: 4.22 m in all). Real 0-100: uncertain figure.',
  },
} satisfies CarSource;
