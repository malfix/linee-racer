import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lotus-79', name: 'Lotus 79', year: 1978, category: 'formula',
    trait: 'Effetto suolo',
    description: 'La prima F1 a effetto suolo campione del mondo: le pance sono ali rovesciate sigillate da minigonne. Cosworth DFV, poca potenza ma deportanza enorme per il 1978.',
    engine: { desc: 'V8 3,0 aspirato Cosworth DFV', liters: 3.0, kind: 'aspirato', position: 'centrale', cv: 487, cvRpm: 10600, nm: 353, nmRpm: 8500, redline: 11200, idle: 3000 },
    massKg: 580, frontPct: 40,
    dims: { length: 4.4, width: 2.14, height: 0.95, wheelbase: 2.75, track: 1.68, frontOverhang: 0.95, cgHeight: 0.3 },
    tyres: { front: 'Goodyear 24.0/10.0-13', rear: 'Goodyear 26.0/16.0-13', cls: 'slick80', rFront: 0.305, rRear: 0.33, wFront: 0.27, wRear: 0.42 },
    aero: { cd: 0.8, area: 1.35, cla: 2.6, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', topKmh: 293, spread: 2.3, shiftTime: 0.15 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.2, vmax: 290 },
    openWheel: true, race: true, ride: 3.5,
    notes: 'Gomme 1978: grip inferiore alle slick moderne (stima). Aerodinamica: stima.',
  },
  color: 0xe8c35a, // JPS black and gold: the gold
  shape: {
    b: [[0.06, 0.12], [0.97, 0.12], [1.0, 0.18], [0.94, 0.25], [0.7, 0.4], [0.6, 0.48], [0.54, 0.5], [0.52, 0.62], [0.47, 0.62], [0.45, 0.96], [0.4, 0.96], [0.38, 0.6], [0.15, 0.48], [0.06, 0.35]],
    bw: 0.55,
    parts: [
      { p: [[0.24, 0.07], [0.68, 0.07], [0.7, 0.3], [0.62, 0.42], [0.3, 0.42], [0.24, 0.3]], w: 1.6 },
      { p: [[0.52, 0.6], [0.57, 0.6], [0.56, 0.74], [0.52, 0.76]], w: 0.26 },
    ],
    wings: [{ x: 0.98, y: 0.12, c: 0.3, s: 1.5 }, { x: 0.02, y: 0.86, c: 0.36, s: 1.05 }],
  },
  en: {
    trait: 'Ground effect',
    description: 'The first ground-effect F1 to win the world championship: the sidepods are upside-down wings sealed by skirts. Cosworth DFV, little power but huge downforce for 1978.',
    notes: '1978 tyres: less grip than modern slicks (estimated). Aerodynamics: estimated.',
  },
} satisfies CarSource;
