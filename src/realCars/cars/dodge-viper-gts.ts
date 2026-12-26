import type { CarSource } from '../source';

export default {
  spec: {
    id: 'dodge-viper-gts', name: 'Dodge Viper GTS', year: 1996, category: 'sport',
    trait: 'Coppia e potenza brutale',
    description: 'V10 da 8 litri e 664 Nm, nessun controllo di trazione, nessun ABS. La coppia arriva già a basso regime: in uscita dalle curve lente il posteriore va dosato.',
    engine: { desc: 'V10 8,0 aspirato', liters: 8.0, kind: 'aspirato', position: 'anteriore', cv: 456, cvRpm: 5200, nm: 664, nmRpm: 3700, redline: 6000 },
    massKg: 1560, frontPct: 50,
    dims: { length: 4.488, width: 1.924, height: 1.195, wheelbase: 2.444, track: 1.53, frontOverhang: 1.02, cgHeight: 0.46 },
    tyres: { front: '275/40 ZR17', rear: '335/35 ZR17', cls: 'sport90' },
    aero: { cd: 0.39, area: 1.95 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [2.66, 1.78, 1.3, 1, 0.74, 0.5], finalDrive: 3.07 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 4.1, vmax: 298 },
  },
  color: 0x7fa0ff, // blue with white stripes
  shape: {
    b: [[0.0, 0.52], [0.0, 0.16], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.98, 0.36], [0.8, 0.48], [0.52, 0.54], [0.18, 0.58], [0.02, 0.6]],
    c: [[0.52, 0.54], [0.42, 0.96], [0.3, 0.97], [0.12, 0.6]], cw: 0.68,
  },
  en: {
    trait: 'Brutal torque and power',
    description: '8-litre V10 with 664 Nm, no traction control, no ABS. The torque comes low in the revs: out of slow corners the rear needs a careful right foot.',
  },
} satisfies CarSource;
