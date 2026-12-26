import type { CarSource } from '../source';

export default {
  spec: {
    id: 'vw-golf-gti-mk1', name: 'Volkswagen Golf GTI Mk1', year: 1976, category: 'classic',
    trait: 'Trazione anteriore e versatilità',
    description: 'La capostipite delle compatte sportive: 1,6 a iniezione, 810 kg, quattro marce. Sottosterzo onesto e posteriore che aiuta se alzi il piede.',
    engine: { desc: '4 cilindri 1,6 iniezione', liters: 1.6, kind: 'aspirato', position: 'anteriore', cv: 110, cvRpm: 6100, nm: 137, nmRpm: 5000, redline: 6900 },
    massKg: 810, frontPct: 61,
    dims: { length: 3.725, width: 1.628, height: 1.395, wheelbase: 2.4, track: 1.388, frontOverhang: 0.7, cgHeight: 0.54 },
    tyres: { front: '175/70 HR13', rear: '175/70 HR13', cls: 'radiale70' },
    aero: { cd: 0.42, area: 1.82 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.45, 1.94, 1.37, 0.97], finalDrive: 3.7, shiftTime: 0.3 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 9.0, vmax: 182 },
  },
  color: 0xff5a4a,
  shape: {
    b: [[0.0, 0.52], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.44], [0.96, 0.5], [0.72, 0.54], [0.02, 0.58]],
    c: [[0.72, 0.54], [0.58, 0.96], [0.2, 0.97], [0.04, 0.58]], cw: 0.86,
  },
  en: {
    trait: 'Front-wheel drive and versatility',
    description: 'The founder of the hot hatches: 1.6 with injection, 810 kg, four gears. Honest understeer and a rear that helps if you lift off.',
  },
} satisfies CarSource;
