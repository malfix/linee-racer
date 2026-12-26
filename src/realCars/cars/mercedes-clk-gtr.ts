import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-clk-gtr', name: 'Mercedes-Benz CLK GTR', year: 1997, category: 'formula',
    trait: 'Aerodinamica da competizione',
    description: 'GT1 da campionato FIA con V12 6 litri centrale e grande ala. Pesante per un prototipo, ma la deportanza la incolla nelle curve veloci.',
    engine: { desc: 'V12 6,0 aspirato', liters: 6.0, kind: 'aspirato', position: 'centrale', cv: 600, cvRpm: 7000, nm: 700, nmRpm: 3900, redline: 7500, idle: 1200 },
    massKg: 1000, frontPct: 43,
    dims: { length: 4.855, width: 1.951, height: 1.1, wheelbase: 2.67, track: 1.62, frontOverhang: 1.1, cgHeight: 0.36 },
    tyres: { front: '290/645 R18', rear: '330/710 R18', cls: 'slick80', rFront: 0.32, rRear: 0.35, wFront: 0.29, wRear: 0.33 },
    aero: { cd: 0.45, area: 1.9, cla: 2.0, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'sequenziale', topKmh: 331, spread: 2.6 },
    brakes: 'carbonio', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.4, vmax: 320 },
    race: true, ride: 3,
    notes: 'Aerodinamica: stima. Il regolamento vietava ABS e controllo di trazione.',
  },
  color: 0xd9dde3, // silver arrow
  shape: {
    b: [[0.0, 0.4], [0.0, 0.12], [0.03, 0.08], [0.97, 0.08], [1.0, 0.16], [0.99, 0.3], [0.86, 0.42], [0.66, 0.5], [0.3, 0.54], [0.05, 0.52]],
    c: [[0.66, 0.5], [0.54, 0.86], [0.4, 0.88], [0.24, 0.55]], cw: 0.68,
    parts: [{ p: [[0.36, 0.86], [0.44, 0.86], [0.42, 0.94], [0.2, 0.58], [0.26, 0.56]], w: 0.3 }],
    wings: [{ x: 0.04, y: 0.92, c: 0.42, s: 1.85 }],
  },
  en: {
    trait: 'Racing aerodynamics',
    description: 'FIA championship GT1 with a mid-mounted 6-litre V12 and a big wing. Heavy for a prototype, but downforce glues it down in fast corners.',
    notes: 'Aerodynamics: estimated. The rules banned ABS and traction control.',
  },
} satisfies CarSource;
