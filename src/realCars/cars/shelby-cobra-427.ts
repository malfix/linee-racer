import type { CarSource } from '../source';

export default {
  spec: {
    id: 'shelby-cobra-427', name: 'Shelby Cobra 427', year: 1965, category: 'muscle',
    trait: 'Rapporto peso/potenza esplosivo',
    description: 'Un 7 litri in una barchetta inglese da una tonnellata. Aerodinamica da mattone, gomme strette, coppia infinita: la più difficile da tenere in strada.',
    engine: { desc: 'V8 7,0 aspirato (427)', liters: 7.0, kind: 'aspirato', position: 'anteriore', cv: 425, cvRpm: 6000, nm: 651, nmRpm: 3700, redline: 6500, gross: true },
    massKg: 1060, frontPct: 48,
    dims: { length: 3.962, width: 1.727, height: 1.24, wheelbase: 2.286, track: 1.42, frontOverhang: 0.86, cgHeight: 0.46 },
    tyres: { front: 'Goodyear 8.15-15', rear: 'Goodyear 8.15-15', cls: 'tele', rFront: 0.34, rRear: 0.34, wFront: 0.21, wRear: 0.21 },
    aero: { cd: 0.55, area: 1.75, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    // FIA form 220; with its 3.54 axle fourth would end at 235 km/h, so the final drive comes from the top speed
    gearbox: { gears: 4, type: 'manuale', ratios: [2.32, 1.69, 1.29, 1], topKmh: 276, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 4.3, vmax: 265 },
    notes: 'Potenza SAE lorda. Cd di una spider aperta: stima. Differenziale autobloccante: scheda di omologazione FIA n. 220 (1965).',
  },
  color: 0x7fa0ff, // Guardsman blue
  shape: {
    b: [[0.0, 0.48], [0.0, 0.2], [0.04, 0.14], [0.96, 0.14], [1.0, 0.24], [0.99, 0.44], [0.86, 0.58], [0.64, 0.66], [0.3, 0.66], [0.12, 0.64], [0.03, 0.58]],
    c: [[0.64, 0.66], [0.58, 0.96], [0.555, 0.96], [0.6, 0.66]], cw: 0.62,
    parts: [{ p: [[0.36, 0.66], [0.42, 0.66], [0.42, 0.88], [0.38, 0.88]], w: 0.3 }],
  },
  en: {
    trait: 'Explosive power-to-weight ratio',
    description: 'A 7-litre in a one-tonne English roadster. Brick aerodynamics, narrow tyres, endless torque: the hardest one to keep on the road.',
    notes: 'Gross SAE power. Cd of an open roadster: estimated. Limited-slip differential: FIA homologation form no. 220 (1965).',
  },
} satisfies CarSource;
