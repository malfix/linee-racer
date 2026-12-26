import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mustang-boss-302', name: 'Ford Mustang Boss 302', year: 1969, category: 'muscle',
    trait: 'Motore V8 e guida sportiva',
    description: 'Nata per la Trans-Am: V8 piccolo e su di giri, assetto rigido per l’epoca, spoiler e lamelle sul lunotto. La Mustang che sa anche curvare.',
    engine: { desc: 'V8 4,9 aspirato (302)', liters: 4.9, kind: 'aspirato', position: 'anteriore', cv: 290, cvRpm: 5800, nm: 393, nmRpm: 4300, redline: 6200, gross: true },
    // the published weights go from 1,497 to 1,601 kg: the lowest
    massKg: 1497, frontPct: 56,
    dims: { length: 4.76, width: 1.826, height: 1.275, wheelbase: 2.743, track: 1.534, frontOverhang: 1.06, cgHeight: 0.54 },
    tyres: { front: 'F60-15', rear: 'F60-15', cls: 'tele', rFront: 0.33, rRear: 0.33, wFront: 0.235, wRear: 0.235 },
    aero: { cd: 0.46, area: 2.0, cla: -0.05 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.32, 1.69, 1.29, 1], finalDrive: 3.91, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 6.9, vmax: 190 },
    notes: 'Potenza SAE lorda.',
  },
  color: 0xff9a3c, // grabber orange
  shape: {
    b: [[0.0, 0.56], [0.0, 0.16], [0.03, 0.12], [0.97, 0.12], [1.0, 0.2], [1.0, 0.48], [0.96, 0.54], [0.62, 0.56], [0.06, 0.6]],
    c: [[0.62, 0.56], [0.52, 0.96], [0.38, 0.97], [0.04, 0.6]], cw: 0.82,
    wings: [{ x: 0.03, y: 0.66, c: 0.2, s: 1.5 }],
  },
  en: {
    trait: 'V8 engine and sporty driving',
    description: 'Born for the Trans-Am: a small, high-revving V8, stiff suspension for its time, spoilers and rear window louvres. The Mustang that can also turn.',
    notes: 'Gross SAE power.',
  },
} satisfies CarSource;
