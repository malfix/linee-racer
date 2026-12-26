import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bmw-m1-procar', name: 'BMW M1 Procar', year: 1979, category: 'classic',
    trait: 'DNA da competizione',
    description: 'Il campionato monomarca prima dei GP di F1, con Lauda, Piquet e Stuck. Sei cilindri da 9.000 giri, slick, ala grande: è un’auto da corsa vera.',
    engine: { desc: '6 cilindri in linea 3,5 aspirato M88/1', liters: 3.5, kind: 'aspirato', position: 'centrale', cv: 470, cvRpm: 9000, nm: 390, nmRpm: 7000, redline: 9200, idle: 1500 },
    massKg: 1020, frontPct: 45,
    dims: { length: 4.5, width: 1.88, height: 1.14, wheelbase: 2.56, track: 1.62, frontOverhang: 1.02, cgHeight: 0.42 },
    tyres: { front: 'Goodyear 10.0/23.5-16 slick', rear: 'Goodyear 12.5/25.0-16 slick', cls: 'slick80', rFront: 0.2925, rRear: 0.311, wFront: 0.27, wRear: 0.33 },
    aero: { cd: 0.42, area: 1.85, cla: 1.0, aeroFront: 0.45 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', topKmh: 313, spread: 2.4, shiftTime: 0.15 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: 4.5, vmax: 310 },
    race: true, ride: 2.6,
    notes: 'Aerodinamica: stima.',
  },
  color: 0xf2f2f2,
  shape: {
    b: [[0.0, 0.54], [0.0, 0.14], [0.04, 0.07], [0.97, 0.07], [1.0, 0.16], [0.99, 0.3], [0.72, 0.46], [0.6, 0.5], [0.28, 0.56], [0.03, 0.58]],
    c: [[0.6, 0.5], [0.48, 0.96], [0.36, 0.97], [0.2, 0.58]], cw: 0.76,
    wings: [{ x: 0.04, y: 0.8, c: 0.4, s: 1.8 }],
  },
  en: {
    trait: 'Racing DNA',
    description: 'The one-make series before the F1 Grands Prix, with Lauda, Piquet and Stuck. A 9,000 rpm six-cylinder, slicks, big wing: a real race car.',
    notes: 'Aerodynamics: estimated.',
  },
} satisfies CarSource;
