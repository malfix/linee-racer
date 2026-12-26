import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-918', name: 'Porsche 918 Spyder', year: 2013, category: 'hyper',
    trait: 'Ibrido e trazione integrale',
    description: 'V8 da corsa più due motori elettrici: la coppia elettrica arriva subito, l’anteriore elettrico la rende integrale. Pesante ma precisissima.',
    engine: { desc: 'V8 4,6 aspirato + 2 motori elettrici', liters: 4.6, kind: 'ibrido', position: 'centrale', cv: 887, cvRpm: 8500, nm: 917, nmRpm: 3000, redline: 9150, idle: 1000 },
    massKg: 1674, frontPct: 43,
    dims: { length: 4.643, width: 1.94, height: 1.167, wheelbase: 2.73, track: 1.64, frontOverhang: 1.03, cgHeight: 0.4 },
    tyres: { front: '265/35 ZR20', rear: '325/30 ZR21', cls: 'pista' },
    aero: { cd: 0.36, area: 2.0, cla: 0.6, aeroFront: 0.45 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // 3.09 on spec sheets leaves out a constant gear (37:27): 4.24 in all, 75 km/h in first as the magazines measured
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [3.91, 2.29, 1.58, 1.19, 0.97, 0.83, 0.67], finalDrive: 4.24 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.6, vmax: 345, limiter: 345 },
    notes: 'Coppia 917-1.280 Nm a seconda della marcia: in simulazione 917 Nm, il valore in prima. Regime di coppia: stima.',
  },
  color: 0xd9dde3, // liquid metal silver
  shape: {
    b: [[0.0, 0.56], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.32], [0.82, 0.44], [0.66, 0.5], [0.3, 0.56], [0.04, 0.6]],
    c: [[0.66, 0.5], [0.54, 0.86], [0.42, 0.87], [0.26, 0.76], [0.16, 0.58]], cw: 0.72,
    wings: [{ x: 0.05, y: 0.66, c: 0.3, s: 1.6 }],
  },
  en: {
    trait: 'Hybrid and all-wheel drive',
    description: 'A racing V8 plus two electric motors: the electric torque comes at once, the electric front axle makes it all-wheel drive. Heavy but very precise.',
    notes: 'Torque 917-1,280 Nm depending on the gear: 917 Nm in the simulation, the value in first. Torque peak rpm: estimated.',
  },
} satisfies CarSource;
