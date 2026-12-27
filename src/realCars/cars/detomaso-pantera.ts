import type { CarSource } from '../source';

export default {
  spec: {
    id: 'detomaso-pantera', name: 'De Tomaso Pantera', year: 1971, category: 'classic',
    trait: 'Motore americano e telaio italiano',
    description: 'Disegno Ghia, V8 Ford Cleveland centrale, cambio ZF. Coppia americana e baricentro basso: brusca ma efficace.',
    engine: { desc: 'V8 5,8 aspirato Ford 351 Cleveland', liters: 5.8, kind: 'aspirato', position: 'centrale', cv: 330, cvRpm: 5400, nm: 466, nmRpm: 3500, redline: 6000, gross: true },
    massKg: 1420, frontPct: 41,
    dims: { length: 4.267, width: 1.83, height: 1.1, wheelbase: 2.515, track: 1.46, frontOverhang: 0.97, cgHeight: 0.45, clearance: 0.18 },
    tyres: { front: '185/70 VR15', rear: '215/70 VR15', cls: 'radiale70' },
    aero: { cd: 0.4, area: 1.8 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [2.23, 1.47, 1.04, 0.846, 0.705], finalDrive: 4.22 },
    suspension: { kind: 'midSport' },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.9, vmax: 256 },
    notes: 'Potenza SAE lorda.',
  },
  color: 0xffd23f,
  en: {
    trait: 'American engine and Italian chassis',
    description: 'Ghia design, mid-mounted Ford Cleveland V8, ZF gearbox. American torque and a low centre of gravity: abrupt but effective.',
    notes: 'Gross SAE power.',
  },
} satisfies CarSource;
