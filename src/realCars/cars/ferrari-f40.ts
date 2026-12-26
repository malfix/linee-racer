import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-f40', name: 'Ferrari F40', year: 1987, category: 'hyper',
    trait: 'Leggerezza e turbo',
    description: 'L’ultima Ferrari approvata da Enzo: V8 biturbo, kevlar, niente aiuti. Il turbo entra di colpo sopra i 4.000 giri e il posteriore lo sente.',
    engine: { desc: 'V8 2,9 biturbo', liters: 2.9, kind: 'turbo', position: 'centrale', cv: 478, cvRpm: 7000, nm: 577, nmRpm: 4000, nmRpmEnd: 5000, redline: 7750 },
    massKg: 1100, massRunKg: 1250, frontPct: 42,
    dims: { length: 4.358, width: 1.97, height: 1.124, wheelbase: 2.45, track: 1.6, frontOverhang: 1.05, cgHeight: 0.42 },
    tyres: { front: '245/40 ZR17', rear: '335/35 ZR17', cls: 'sport90' },
    aero: { cd: 0.34, area: 1.83, cla: 0.2, aeroFront: 0.4 },
    drive: 'RWD', diff: 'autobloccante',
    // the 2.90 axle listed with these ratios leaves out a constant gear (it alone would give 427 km/h)
    gearbox: { gears: 5, type: 'manuale', ratios: [2.77, 1.71, 1.23, 0.96, 0.77], topKmh: 340 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 4.1, vmax: 324 },
    notes: '1.100 kg a secco: in simulazione 1.250 kg in ordine di marcia.',
  },
  color: 0xff3b30,
  shape: {
    b: [[0.0, 0.62], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.34], [0.75, 0.5], [0.62, 0.56], [0.25, 0.6], [0.03, 0.64]],
    c: [[0.62, 0.56], [0.48, 0.96], [0.36, 0.97], [0.15, 0.62]], cw: 0.7,
    wings: [{ x: 0.03, y: 0.84, c: 0.34, s: 1.85 }],
  },
  en: {
    trait: 'Lightness and turbo',
    description: 'The last Ferrari approved by Enzo: twin-turbo V8, kevlar, no aids. The boost kicks in hard above 4,000 rpm and the rear feels it.',
    notes: '1,100 kg dry: 1,250 kg ready to drive in the simulation.',
  },
} satisfies CarSource;
