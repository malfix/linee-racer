import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-250-gto', name: 'Ferrari 250 GTO', year: 1962, category: 'classic',
    trait: 'Equilibrio e tradizione racing',
    description: 'Gran turismo da corsa: V12 Colombo con sei carburatori, 950 kg, coda tronca. Bilanciata e comunicativa, su gomme da corsa del 1962.',
    engine: { desc: 'V12 3,0 aspirato Colombo', liters: 3.0, kind: 'aspirato', position: 'anteriore', cv: 300, cvRpm: 7500, nm: 294, nmRpm: 5500, redline: 8000 },
    massKg: 950, frontPct: 49,
    dims: { length: 4.325, width: 1.6, height: 1.21, wheelbase: 2.4, track: 1.352, frontOverhang: 1.05, cgHeight: 0.45 },
    tyres: { front: 'Dunlop 6.00-15', rear: 'Dunlop 7.00-15', cls: 'slick58', rFront: 0.325, rRear: 0.335, wFront: 0.16, wRear: 0.18 },
    aero: { cd: 0.36, area: 1.6 },
    drive: 'RWD', diff: 'autobloccante',
    // the axle was chosen race by race (4.85 to 3.55): it comes from the speed at the redline
    gearbox: { gears: 5, type: 'manuale', ratios: [2.935, 1.975, 1.45, 1.17, 1], topKmh: 289 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 280 },
    race: true, ride: 1.9,
    notes: 'Peso a secco 880 kg; in ordine di marcia incerto, 950-1.100 kg. Aderenza delle gomme del 1962: stima. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; per 0-60 mph (97 km/h) sono pubblicati 6,1 s.',
  },
  color: 0xff3b30,
  shape: {
    b: [[0.0, 0.58], [0.0, 0.18], [0.04, 0.12], [0.96, 0.12], [1.0, 0.24], [0.98, 0.38], [0.8, 0.48], [0.55, 0.54], [0.2, 0.58], [0.03, 0.64]],
    c: [[0.55, 0.54], [0.45, 0.96], [0.3, 0.97], [0.12, 0.6]], cw: 0.76,
  },
  en: {
    trait: 'Balance and racing tradition',
    description: 'A racing grand tourer: Colombo V12 with six carburettors, 950 kg, Kamm tail. Balanced and communicative, on 1962 racing tyres.',
    notes: 'Dry weight 880 kg; ready to drive uncertain, 950-1,100 kg. Grip of the 1962 tyres: estimated. 0-100: no published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) the published time is 6.1 s.',
  },
} satisfies CarSource;
