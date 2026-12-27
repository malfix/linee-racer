import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-959-dakar', name: 'Porsche 959 Paris-Dakar', year: 1986, category: 'rally',
    trait: 'Tecnologia e trazione integrale',
    description: 'Vinse la Parigi-Dakar 1986: il biturbo della 959 depotenziato per la benzina del deserto, integrale a ripartizione variabile, assetto alto e gomme tassellate.',
    engine: { desc: '6 cilindri boxer 2,85 biturbo', liters: 2.85, kind: 'turbo', position: 'posteriore', cv: 400, cvRpm: 6500, nm: 450, nmRpm: 5000, nmRpmEnd: 5500, redline: 7300 },
    massKg: 1260, massRunKg: 1450, frontPct: 40,
    dims: { length: 4.26, width: 1.84, height: 1.5, wheelbase: 2.272, track: 1.55, frontOverhang: 0.95, cgHeight: 0.62 },
    tyres: { front: '235/85 R16', rear: '235/85 R16', cls: 'tassellate' },
    aero: { cd: 0.42, area: 2.25 },
    drive: 'AWD', awdFront: 0.4, diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', topKmh: 215, spread: 4.2 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 210 },
    ride: 1.5,
    notes: '1.260 kg a secco: in simulazione 1.450 kg (stima). Coppia: stima. 0-100: non ne ho trovato uno pubblicato, e la scheda mette un trattino. Gomme tassellate su asfalto.',
  },
  color: 0xf2f2f2,
  shape: {
    b: [[0.0, 0.5], [0.0, 0.28], [0.04, 0.22], [0.96, 0.22], [1.0, 0.3], [0.99, 0.42], [0.88, 0.48], [0.7, 0.54], [0.32, 0.56], [0.04, 0.56]],
    c: [[0.66, 0.54], [0.52, 0.9], [0.38, 0.9], [0.14, 0.58]], cw: 0.78,
    parts: [{ p: [[0.5, 0.9], [0.6, 0.9], [0.6, 0.97], [0.5, 0.97]], w: 1.0 }],
    wings: [{ x: 0.05, y: 0.62, c: 0.3, s: 1.6 }],
  },
  en: {
    trait: 'Technology and all-wheel drive',
    description: 'Won the Paris-Dakar 1986: the 959 twin-turbo detuned for desert fuel, all-wheel drive with variable split, raised suspension and knobbly tyres.',
    notes: '1,260 kg dry: 1,450 kg in the simulation (estimated). Torque: estimated. 0-100: no published figure was found, and the card shows a dash. Knobbly tyres on tarmac.',
  },
} satisfies CarSource;
