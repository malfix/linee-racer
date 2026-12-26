import type { CarSource } from '../source';

export default {
  spec: {
    id: 'renault-5-turbo-2', name: 'Renault 5 Turbo 2', year: 1983, category: 'classic',
    trait: 'Motore centrale e trazione posteriore',
    description: 'Una utilitaria con il motore turbo al posto dei sedili posteriori e i fianchi gonfiati. Passo corto, turbo anni 80 che arriva di colpo: sovrasterzo garantito.',
    engine: { desc: '4 cilindri 1,4 turbo', liters: 1.4, kind: 'turbo', position: 'centrale', cv: 160, cvRpm: 6000, nm: 221, nmRpm: 3250, nmRpmEnd: 4500, redline: 6500 },
    massKg: 1000, frontPct: 40,
    dims: { length: 3.664, width: 1.752, height: 1.323, wheelbase: 2.43, track: 1.41, frontOverhang: 0.62, cgHeight: 0.5 },
    tyres: { front: '190/55 HR340', rear: '220/55 VR365', cls: 'radiale70' },
    aero: { cd: 0.42, area: 1.85 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.364, 2.059, 1.381, 1.057, 0.868], finalDrive: 3.889 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 7.0, vmax: 200 },
  },
  color: 0x6f9bff,
  shape: {
    b: [[0.0, 0.46], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.42], [0.96, 0.48], [0.7, 0.54], [0.04, 0.6]],
    bw: 1.55,
    c: [[0.7, 0.54], [0.56, 0.96], [0.12, 0.97], [0.04, 0.6]], cw: 0.86,
    parts: [{ p: [[0.06, 0.14], [0.44, 0.14], [0.48, 0.5], [0.3, 0.6], [0.06, 0.6]], w: 1.75 }],
  },
  en: {
    trait: 'Mid engine and rear-wheel drive',
    description: 'A city car with a turbo engine where the rear seats were and blistered flanks. Short wheelbase, 80s turbo that comes in all at once: oversteer guaranteed.',
  },
} satisfies CarSource;
