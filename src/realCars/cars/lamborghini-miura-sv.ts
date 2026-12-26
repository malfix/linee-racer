import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lamborghini-miura-sv', name: 'Lamborghini Miura SV', year: 1971, category: 'classic',
    trait: 'Motore centrale e potenza',
    description: 'La prima supercar a motore centrale: V12 trasversale, altezza di un metro. Famosa per il muso che si alleggerisce ad alta velocità.',
    engine: { desc: 'V12 3,9 aspirato trasversale', liters: 3.9, kind: 'aspirato', position: 'centrale', cv: 385, cvRpm: 7850, nm: 400, nmRpm: 5750, redline: 8000 },
    massKg: 1245, massRunKg: 1293, frontPct: 43,
    dims: { length: 4.39, width: 1.78, height: 1.055, wheelbase: 2.504, track: 1.477, frontOverhang: 1.0, cgHeight: 0.42 },
    tyres: { front: '215/70 VR15', rear: '255/60 VR15', cls: 'radiale70' },
    aero: { cd: 0.42, area: 1.7, cla: -0.3, aeroFront: 0.85 },
    drive: 'RWD', diff: 'aperto',
    // ratios of the P400 and P400 S, axle of the SV
    gearbox: { gears: 5, type: 'manuale', ratios: [2.52, 1.735, 1.225, 1, 0.815], finalDrive: 4.09 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.8, vmax: 290 },
    notes: 'Differenziale aperto: l’autobloccante era un optional. Peso in ordine di marcia e portanza anteriore: stima.',
  },
  color: 0xff9a3c,
  shape: {
    b: [[0.0, 0.5], [0.0, 0.18], [0.04, 0.12], [0.96, 0.12], [1.0, 0.2], [0.98, 0.34], [0.84, 0.46], [0.66, 0.54], [0.32, 0.58], [0.04, 0.58]],
    c: [[0.66, 0.54], [0.52, 0.97], [0.4, 0.98], [0.14, 0.6]], cw: 0.74,
  },
  en: {
    trait: 'Mid engine and power',
    description: 'The first mid-engined supercar: transverse V12, one metre tall. Famous for its nose going light at high speed.',
    notes: 'Open differential: the limited-slip one was an option. Ready-to-drive weight and front lift: estimated.',
  },
} satisfies CarSource;
