import type { CarSource } from '../source';

export default {
  spec: {
    id: 'pagani-zonda-cinque', name: 'Pagani Zonda Cinque', year: 2009, category: 'hyper',
    trait: 'Aerodinamica e leggerezza',
    description: 'Cinque esemplari: V12 AMG da 7,3 litri, carbo-titanio, presa d’aria sul tetto e grande ala. Coppia piena ovunque, comportamento da auto da corsa.',
    engine: { desc: 'V12 7,3 aspirato AMG', liters: 7.3, kind: 'aspirato', position: 'centrale', cv: 678, cvRpm: 6200, nm: 780, nmRpm: 4000, redline: 7000 },
    massKg: 1210, massRunKg: 1300, frontPct: 47,
    dims: { length: 4.395, width: 2.055, height: 1.141, wheelbase: 2.73, track: 1.68, frontOverhang: 0.98, cgHeight: 0.42, clearance: 0.094 },
    tyres: { front: '255/35 ZR19', rear: '335/30 ZR20', cls: 'pista' },
    aero: { cd: 0.38, area: 1.95, cla: 1.73, aeroFront: 0.45 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'robotizzato', topKmh: 371, spread: 3.5 },
    suspension: { kind: 'midSuper' },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.4, vmax: 350 },
    notes: 'Deportanza dichiarata 750 kg a 300 km/h.',
  },
  color: 0xff6a5a,
  en: {
    trait: 'Aerodynamics and lightness',
    description: 'Five made: 7.3-litre AMG V12, carbo-titanium, roof scoop and a big wing. Torque everywhere, behaves like a race car.',
    notes: 'Claimed downforce 750 kg at 300 km/h.',
  },
} satisfies CarSource;
