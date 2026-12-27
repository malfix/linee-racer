import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-clk-gtr', name: 'Mercedes-Benz CLK GTR', year: 1997, category: 'formula',
    trait: 'Aerodinamica da competizione',
    description: 'GT1 da campionato FIA con V12 6 litri centrale e grande ala. Pesante per un prototipo, ma la deportanza la incolla nelle curve veloci.',
    engine: { desc: 'V12 6,0 aspirato', liters: 6.0, kind: 'aspirato', position: 'centrale', cv: 600, cvRpm: 7000, nm: 700, nmRpm: 3900, redline: 7500, idle: 1200 },
    massKg: 1000, frontPct: 43,
    dims: { length: 4.855, width: 1.951, height: 1.1, wheelbase: 2.67, track: 1.62, frontOverhang: 1.1, cgHeight: 0.36, clearance: 0.09 },
    tyres: { front: '290/645 R18', rear: '330/710 R18', cls: 'slick80', rFront: 0.32, rRear: 0.35, wFront: 0.29, wRear: 0.33 },
    aero: { cd: 0.45, area: 1.9, cla: 2.0, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'sequenziale', topKmh: 331, spread: 2.6 },
    suspension: { kind: 'prototype' },
    brakes: 'carbonio', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.4, vmax: 320 },
    race: true, ride: 3,
    notes: 'Aerodinamica: stima. Il regolamento vietava ABS e controllo di trazione.',
  },
  color: 0xd9dde3, // silver arrow
  en: {
    trait: 'Racing aerodynamics',
    description: 'FIA championship GT1 with a mid-mounted 6-litre V12 and a big wing. Heavy for a prototype, but downforce glues it down in fast corners.',
    notes: 'Aerodynamics: estimated. The rules banned ABS and traction control.',
  },
} satisfies CarSource;
