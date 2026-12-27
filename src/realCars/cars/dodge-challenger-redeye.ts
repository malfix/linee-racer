import type { CarSource } from '../source';

export default {
  spec: {
    id: 'dodge-challenger-redeye', name: 'Dodge Challenger SRT Hellcat Redeye', year: 2019, category: 'muscle',
    trait: 'Accelerazione e potenza',
    description: 'V8 Hemi con compressore da 808 CV in una coupé da due tonnellate. Accelera come una supercar, frena e curva come… una coupé da due tonnellate.',
    engine: { desc: 'V8 6,2 compressore Hemi', liters: 6.2, kind: 'compressore', position: 'anteriore', cv: 808, cvRpm: 6300, nm: 959, nmRpm: 4500, redline: 6500 },
    massKg: 2030, frontPct: 57,
    dims: { length: 5.017, width: 1.923, height: 1.45, wheelbase: 2.946, track: 1.622, frontOverhang: 1.06, cgHeight: 0.56, clearance: 0.14 },
    tyres: { front: '275/40 ZR20', rear: '275/40 ZR20', cls: 'sport' },
    aero: { cd: 0.38, area: 2.4 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 8, type: 'automatico', ratios: [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667], finalDrive: 2.62 },
    suspension: { kind: 'frontEngine', roll: 2.5 }, ride: 1.5,
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.6, vmax: 327 },
  },
  color: 0xc58bff, // plum crazy
  en: {
    trait: 'Acceleration and power',
    description: 'Supercharged Hemi V8 with 808 PS in a two-tonne coupé. Accelerates like a supercar, brakes and corners like… a two-tonne coupé.',
  },
} satisfies CarSource;
