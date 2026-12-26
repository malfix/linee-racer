import type { CarSource } from '../source';

export default {
  spec: {
    id: 'alpine-a110', name: 'Alpine A110', year: 2017, category: 'sport',
    trait: 'Agilità e leggerezza',
    description: 'Alluminio, motore centrale e poco più di una tonnellata. Molle morbide e gomme strette: scivola presto ma con progressione, e cambia direzione in un attimo.',
    engine: { desc: '4 cilindri 1,8 turbo', liters: 1.8, kind: 'turbo', position: 'centrale', cv: 252, cvRpm: 6000, nm: 320, nmRpm: 2000, nmRpmEnd: 5000, redline: 6750 },
    massKg: 1103, frontPct: 44,
    dims: { length: 4.18, width: 1.798, height: 1.252, wheelbase: 2.42, track: 1.56, frontOverhang: 0.911, cgHeight: 0.45 },
    tyres: { front: '205/40 R18', rear: '235/40 R18', cls: 'sport' },
    aero: { cd: 0.32, area: 1.86 },
    drive: 'RWD', diff: 'aperto',
    // two final drives: 3.789 for 1st, 2nd, 6th and 7th, 4.235 for 3rd, 4th and 5th (1.515, 1.156 and 0.926 on the sheet,
    // here times 4.235/3.789)
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [3.615, 2.368, 1.693, 1.292, 1.035, 0.843, 0.707], finalDrive: 3.789 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 4.5, vmax: 250, limiter: 250 },
  },
  color: 0x6f9bff, // Alpine blue
  shape: {
    b: [[0.0, 0.5], [0.0, 0.16], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.34], [0.84, 0.46], [0.66, 0.52], [0.22, 0.56], [0.02, 0.56]],
    c: [[0.66, 0.52], [0.52, 0.96], [0.38, 0.97], [0.1, 0.56]], cw: 0.76,
  },
  en: {
    trait: 'Agility and lightness',
    description: 'Aluminium, mid engine and just over a tonne. Soft springs and narrow tyres: it slides early but progressively, and changes direction in a flash.',
  },
} satisfies CarSource;
