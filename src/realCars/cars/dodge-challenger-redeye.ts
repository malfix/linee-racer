import type { CarSource } from '../source';

export default {
  spec: {
    id: 'dodge-challenger-redeye', name: 'Dodge Challenger SRT Hellcat Redeye', year: 2019, category: 'muscle',
    trait: 'Accelerazione e potenza',
    description: 'V8 Hemi con compressore da 808 CV in una coupé da due tonnellate. Accelera come una supercar, frena e curva come… una coupé da due tonnellate.',
    engine: { desc: 'V8 6,2 compressore Hemi', liters: 6.2, kind: 'compressore', position: 'anteriore', cv: 808, cvRpm: 6300, nm: 959, nmRpm: 4500, redline: 6500 },
    massKg: 2030, frontPct: 57,
    dims: { length: 5.017, width: 1.923, height: 1.45, wheelbase: 2.946, track: 1.622, frontOverhang: 1.06, cgHeight: 0.56 },
    tyres: { front: '275/40 ZR20', rear: '275/40 ZR20', cls: 'sport' },
    aero: { cd: 0.38, area: 2.4 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 8, type: 'automatico', ratios: [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667], finalDrive: 2.62 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.6, vmax: 327 },
  },
  color: 0xc58bff, // plum crazy
  shape: {
    b: [[0.0, 0.56], [0.0, 0.16], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.5], [0.96, 0.58], [0.66, 0.62], [0.18, 0.64], [0.02, 0.64]],
    c: [[0.66, 0.62], [0.54, 0.96], [0.32, 0.97], [0.16, 0.64]], cw: 0.82,
    parts: [{ p: [[0.74, 0.6], [0.86, 0.6], [0.85, 0.65], [0.76, 0.66]], w: 0.4 }],
    wings: [{ x: 0.02, y: 0.66, c: 0.14, s: 1.6 }],
  },
  en: {
    trait: 'Acceleration and power',
    description: 'Supercharged Hemi V8 with 808 PS in a two-tonne coupé. Accelerates like a supercar, brakes and corners like… a two-tonne coupé.',
  },
} satisfies CarSource;
