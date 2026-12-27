import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lancia-delta-evo', name: 'Lancia Delta HF Integrale Evoluzione', year: 1992, category: 'formula',
    trait: 'Agilità e trazione integrale',
    description: 'La stradale della Delta sei volte campione del mondo rally. Integrale con Torsen posteriore, compatta e precisa: poca potenza, ma non perde mai trazione.',
    engine: { desc: '4 cilindri 2,0 turbo', liters: 2.0, kind: 'turbo', position: 'anteriore', cv: 210, cvRpm: 5750, nm: 304, nmRpm: 3500, nmRpmEnd: 4500, redline: 6500 },
    massKg: 1300, frontPct: 60,
    dims: { length: 3.9, width: 1.77, height: 1.365, wheelbase: 2.48, track: 1.5, frontOverhang: 0.762, cgHeight: 0.52, clearance: 0.188 },
    tyres: { front: '205/50 ZR15', rear: '205/50 ZR15', cls: 'sport90' },
    aero: { cd: 0.36, area: 1.93 },
    drive: 'AWD', awdFront: 0.47, diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.5, 2.176, 1.523, 1.156, 0.916], finalDrive: 3.111 },
    suspension: { kind: 'fourWheel', front: 72 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.7, vmax: 220 },
  },
  color: 0x7fb3ff, // Martini blue
  en: {
    trait: 'Agility and all-wheel drive',
    description: 'The road version of the Delta, six times world rally champion. All-wheel drive with a rear Torsen, compact and precise: little power, but it never loses traction.',
  },
} satisfies CarSource;
