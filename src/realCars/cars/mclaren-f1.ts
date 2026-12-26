import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mclaren-f1', name: 'McLaren F1', year: 1992, category: 'hyper',
    trait: 'Rapporto peso/potenza',
    description: 'Guida centrale, V12 BMW aspirato, telaio in carbonio. Nessun aiuto elettronico e nessuna ala fissa: velocità massima limitata solo dal limitatore di giri.',
    engine: { desc: 'V12 6,1 aspirato BMW S70/2', liters: 6.1, kind: 'aspirato', position: 'centrale', cv: 627, cvRpm: 7400, nm: 650, nmRpm: 5600, redline: 7500 },
    massKg: 1140, frontPct: 41.2,
    dims: { length: 4.287, width: 1.82, height: 1.14, wheelbase: 2.718, track: 1.52, frontOverhang: 0.97, cgHeight: 0.43 },
    tyres: { front: '235/45 ZR17', rear: '315/45 ZR17', cls: 'sport90' },
    aero: { cd: 0.32, area: 1.79 },
    drive: 'RWD', diff: 'autobloccante',
    // the published 2.37 axle leaves out a constant gear: McLaren's own table gives 30 mph per 1,000 rpm in sixth
    gearbox: { gears: 6, type: 'manuale', ratios: [3.23, 2.19, 1.71, 1.39, 1.16, 0.93], topKmh: 372 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.4, vmax: 372 },
    notes: '1.140 kg in ordine di marcia secondo McLaren (a secco 1.018 kg nel comunicato del 1992).',
  },
  color: 0xff9a3c, // papaya
  shape: {
    b: [[0.0, 0.55], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.33], [0.8, 0.45], [0.66, 0.5], [0.22, 0.56], [0.04, 0.58]],
    c: [[0.66, 0.5], [0.5, 0.92], [0.36, 0.93], [0.12, 0.56]], cw: 0.68,
    parts: [{ p: [[0.38, 0.9], [0.48, 0.9], [0.46, 1.0], [0.4, 1.0]], w: 0.3 }],
  },
  en: {
    trait: 'Power-to-weight ratio',
    description: 'Central driving seat, naturally aspirated BMW V12, carbon chassis. No electronic aids and no fixed wing: top speed limited only by the rev limiter.',
    notes: '1,140 kg kerb weight as given by McLaren (1,018 kg dry in the 1992 press release).',
  },
} satisfies CarSource;
