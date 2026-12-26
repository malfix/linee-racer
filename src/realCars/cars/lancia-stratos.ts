import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lancia-stratos', name: 'Lancia Stratos HF', year: 1974, category: 'rally',
    trait: 'Passo corto e agilità',
    description: 'Nata per vincere i rally: V6 Dino centrale, passo di 2,18 m, parabrezza a visiera. Gira su se stessa in un attimo; anche quando non vuoi.',
    engine: { desc: 'V6 2,4 aspirato Ferrari Dino', liters: 2.4, kind: 'aspirato', position: 'centrale', cv: 190, cvRpm: 7000, nm: 225, nmRpm: 4000, redline: 8000 },
    massKg: 980, frontPct: 43,
    dims: { length: 3.71, width: 1.75, height: 1.114, wheelbase: 2.18, track: 1.45, frontOverhang: 0.83, cgHeight: 0.45 },
    tyres: { front: '205/70 VR14', rear: '205/70 VR14', cls: 'radiale70' },
    aero: { cd: 0.4, area: 1.65 },
    drive: 'RWD', diff: 'autobloccante',
    // 3.824 on the sheets, times the 1.1 of the gears between engine and gearbox
    gearbox: { gears: 5, type: 'manuale', ratios: [3.554, 2.459, 1.781, 1.32, 0.986], finalDrive: 4.206 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 6.8, vmax: 232 },
  },
  color: 0x7fd36a, // Alitalia green-white-red: the green
  shape: {
    b: [[0.0, 0.62], [0.0, 0.16], [0.04, 0.12], [0.96, 0.12], [1.0, 0.22], [0.98, 0.34], [0.8, 0.48], [0.68, 0.54], [0.3, 0.6], [0.02, 0.66]],
    c: [[0.72, 0.52], [0.55, 0.98], [0.4, 0.98], [0.32, 0.6]], cw: 0.82,
    wings: [{ x: 0.34, y: 1.0, c: 0.18, s: 1.35 }],
  },
  en: {
    trait: 'Short wheelbase and agility',
    description: 'Born to win rallies: mid-mounted Dino V6, 2.18 m wheelbase, visor windscreen. It spins around in an instant; even when you don’t want it to.',
  },
} satisfies CarSource;
