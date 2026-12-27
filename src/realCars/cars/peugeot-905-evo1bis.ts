import type { CarSource } from '../source';

export default {
  spec: {
    id: 'peugeot-905-evo1bis', name: 'Peugeot 905 Evo 1 Bis', year: 1992, category: 'formula',
    trait: 'Efficienza aerodinamica',
    description: 'Gruppo C con V10 da 3,5 litri derivato dalla F1, doppia ala posteriore e alettone davanti al muso. Vinse Le Mans 1992: un’altra F1 con le ruote coperte.',
    engine: { desc: 'V10 3,5 aspirato SA35', liters: 3.5, kind: 'aspirato', position: 'centrale', cv: 680, cvRpm: 12500, nm: 400, nmRpm: 10000, redline: 13000, idle: 3500 },
    massKg: 750, frontPct: 43,
    dims: { length: 4.8, width: 1.96, height: 1.04, wheelbase: 2.8, track: 1.59, frontOverhang: 1.1, cgHeight: 0.3, clearance: 0.07 },
    tyres: { front: 'Michelin 32/63-17', rear: 'Michelin 36/71-18', cls: 'slick80', rFront: 0.32, rRear: 0.355, wFront: 0.32, wRear: 0.35 },
    aero: { cd: 0.52, area: 1.75, cla: 5.3, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'sequenziale', topKmh: 347, spread: 2.5, shiftTime: 0.06 },
    suspension: { kind: 'prototype' },
    brakes: 'carbonio', aids: { abs: false, tc: false },
    real: { zeroTo100: 2.8, vmax: 340 },
    race: true, ride: 3.5,
    notes: 'Coppia: stima. Deportanza e resistenza: stima per analogia con le rivali del Gruppo C in assetto Le Mans, nessun dato pubblicato per la 905.',
  },
  color: 0x9ab4ff, // dark blue
  en: {
    trait: 'Aerodynamic efficiency',
    description: 'Group C with a 3.5-litre V10 derived from F1, double rear wing and a wing ahead of the nose. Won Le Mans 1992: another F1 with covered wheels.',
    notes: 'Torque: estimated. Downforce and drag: estimated by analogy with the Group C rivals in Le Mans trim, no figure was published for the 905.',
  },
} satisfies CarSource;
