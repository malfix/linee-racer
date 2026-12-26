import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ford-gt40-mk2', name: 'Ford GT40 Mk II', year: 1966, category: 'formula',
    trait: 'Potenza e resistenza',
    description: 'Il 7 litri che batté la Ferrari a Le Mans. Coppia enorme, cambio a quattro marce, carrozzeria che solleva un po’ ad alta velocità: stabile solo se la rispetti.',
    engine: { desc: 'V8 7,0 aspirato (427 FE)', liters: 7.0, kind: 'aspirato', position: 'centrale', cv: 492, cvRpm: 6200, nm: 644, nmRpm: 3200, nmRpmEnd: 3600, redline: 6500 },
    massKg: 1200, frontPct: 42,
    dims: { length: 4.14, width: 1.78, height: 1.03, wheelbase: 2.413, track: 1.435, frontOverhang: 0.97, cgHeight: 0.4 },
    tyres: { front: 'Goodyear 9.75-15', rear: 'Goodyear 12.80-15', cls: 'slick60', rFront: 0.305, rRear: 0.33, wFront: 0.248, wRear: 0.325 },
    aero: { cd: 0.547, area: 1.55, cla: -0.16, aeroFront: 0.65 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.22, 1.43, 1.19, 1], topKmh: 338, shiftTime: 0.3 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: 4.2, vmax: 330 },
    race: true, ride: 2.2,
    notes: 'Portanza (80 kg) e resistenza (423 kg) pubblicate per la Mk II del 1966 a 322 km/h: i 330 dichiarati non tornano con questa resistenza. Aderenza delle gomme: stima.',
  },
  color: 0x6f9bff, // blue
  shape: {
    b: [[0.0, 0.66], [0.0, 0.2], [0.03, 0.13], [0.96, 0.13], [1.0, 0.24], [0.97, 0.42], [0.82, 0.55], [0.66, 0.6], [0.3, 0.62], [0.05, 0.7]],
    c: [[0.66, 0.6], [0.53, 0.98], [0.33, 1.0], [0.2, 0.63]], cw: 0.72,
  },
  en: {
    trait: 'Power and endurance',
    description: 'The 7-litre that beat Ferrari at Le Mans. Huge torque, four-speed gearbox, a body that lifts a little at high speed: stable only if you respect it.',
    notes: 'Lift (80 kg) and drag (423 kg) as published for the 1966 Mk II at 322 km/h: the claimed 330 does not fit this drag. Tyre grip: estimated.',
  },
} satisfies CarSource;
