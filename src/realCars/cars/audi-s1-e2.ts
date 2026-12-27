import type { CarSource } from '../source';

export default {
  spec: {
    id: 'audi-s1-e2', name: 'Audi Sport Quattro S1 E2', year: 1985, category: 'formula',
    trait: 'Trazione integrale e accelerazione',
    description: 'Gruppo B: cinque cilindri turbo, quattro ruote motrici e passo cortissimo. Il muso lungo e pesante la fa sottosterzare; la trazione in uscita è impressionante.',
    engine: { desc: '5 cilindri 2,1 turbo', liters: 2.1, kind: 'turbo', position: 'anteriore', cv: 600, cvRpm: 8000, nm: 590, nmRpm: 5500, nmRpmEnd: 6500, redline: 8500, idle: 1100 },
    massKg: 1090, frontPct: 55,
    dims: { length: 4.24, width: 1.86, height: 1.344, wheelbase: 2.224, track: 1.51, frontOverhang: 1.111, cgHeight: 0.5, clearance: 0.13 },
    tyres: { front: 'Michelin 16" asfalto', rear: 'Michelin 16" asfalto', cls: 'asfaltoRally', rFront: 0.31, rRear: 0.31, wFront: 0.25, wRear: 0.25 },
    aero: { cd: 0.55, area: 1.95, cla: 0.6, aeroFront: 0.5 },
    drive: 'AWD', awdFront: 0.5, diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [3.5, 2.273, 1.706, 1.318, 1.04, 0.889], finalDrive: 4.857, shiftTime: 0.15 },
    // the share of a four-wheel drive car with its engine ahead of the axle (12 over the weight), as the Quattro it comes from
    suspension: { kind: 'raceGt', front: 67, up: 80, down: 90 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.1, vmax: 225 },
    race: true, ride: 1.9,
    notes: '600 CV: ultime auto ufficiali del 1986 (dichiarati 476 CV). Coppia: stima. Rapporti della scheda di omologazione FISA; il finale è scelto tra quelli omologati.',
  },
  color: 0xf2f2f2, // white with stripes
  en: {
    trait: 'All-wheel drive and acceleration',
    description: 'Group B: turbo five-cylinder, four-wheel drive and a very short wheelbase. The long, heavy nose makes it understeer; the traction out of corners is stunning.',
    notes: '600 PS: last works cars of 1986 (declared 476 PS). Torque: estimated. Gear ratios from the FISA homologation form; the final drive is chosen among the homologated ones.',
  },
} satisfies CarSource;
