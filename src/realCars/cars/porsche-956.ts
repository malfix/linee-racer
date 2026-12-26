import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-956', name: 'Porsche 956', year: 1982, category: 'formula',
    trait: 'Effetto suolo e velocità in curva',
    description: 'Il primo prototipo Porsche a effetto suolo: sei cilindri boxer biturbo, telaio in alluminio. Dominò Le Mans per anni; il turbo arriva tutto insieme.',
    engine: { desc: '6 cilindri boxer 2,65 biturbo', liters: 2.65, kind: 'turbo', position: 'centrale', cv: 620, cvRpm: 8200, nm: 630, nmRpm: 5400, nmRpmEnd: 6800, redline: 8400, idle: 1500 },
    massKg: 840, frontPct: 40,
    dims: { length: 4.77, width: 2.0, height: 1.03, wheelbase: 2.65, track: 1.6, frontOverhang: 1.0, cgHeight: 0.32 },
    tyres: { front: 'Dunlop 16" slick', rear: 'Dunlop 16" slick', cls: 'slick80', rFront: 0.3, rRear: 0.32, wFront: 0.28, wRear: 0.35 },
    aero: { cd: 0.437, area: 1.75, cla: 2.1, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', topKmh: 354, spread: 2.4, shiftTime: 0.15 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.0, vmax: 350 },
    race: true, ride: 3,
    notes: 'Aerodinamica: stima per la versione Le Mans (1.050 kg di deportanza a 322 km/h).',
  },
  color: 0xf2f2f2, // Rothmans white
  shape: {
    b: [[0.0, 0.56], [0.0, 0.14], [0.03, 0.1], [0.96, 0.1], [1.0, 0.18], [0.98, 0.32], [0.86, 0.44], [0.7, 0.5], [0.35, 0.55], [0.08, 0.58]],
    c: [[0.68, 0.5], [0.56, 0.97], [0.42, 0.98], [0.3, 0.56]], cw: 0.62,
    wings: [{ x: 0.03, y: 0.7, c: 0.42, s: 1.9 }],
  },
  en: {
    trait: 'Ground effect and cornering speed',
    description: 'The first ground-effect Porsche prototype: twin-turbo flat-six, aluminium chassis. Dominated Le Mans for years; the boost arrives all at once.',
    notes: 'Aerodynamics: estimated for the Le Mans version (1,050 kg of downforce at 322 km/h).',
  },
} satisfies CarSource;
