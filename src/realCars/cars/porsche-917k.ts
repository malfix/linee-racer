import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-917k', name: 'Porsche 917K', year: 1970, category: 'formula',
    trait: 'Velocità e stabilità',
    description: 'Vincitrice a Le Mans: dodici cilindri boxer, 800 kg, coda corta rialzata ai lati. Velocissima sul dritto, gomme del 1970: va guidata con delicatezza.',
    engine: { desc: '12 cilindri boxer 4,9 aspirato', liters: 4.9, kind: 'aspirato', position: 'centrale', cv: 600, cvRpm: 8300, nm: 563, nmRpm: 6400, redline: 8400, idle: 1500 },
    massKg: 800, frontPct: 41,
    dims: { length: 4.12, width: 1.98, height: 0.94, wheelbase: 2.3, track: 1.57, frontOverhang: 1.0, cgHeight: 0.35 },
    tyres: { front: 'Firestone 10.5/23-15', rear: 'Firestone 15/26-15', cls: 'slick68', rFront: 0.29, rRear: 0.33, wFront: 0.27, wRear: 0.38 },
    aero: { cd: 0.417, area: 1.546, cla: 0.47, aeroFront: 0.45 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', topKmh: 342, spread: 2.4, shiftTime: 0.2 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 340 },
    race: true, ride: 2.4,
    notes: 'Deportanza (236 kg a 322 km/h) e resistenza pubblicate per la 917K del 1971. 0-100: non ne ho trovato uno pubblicato, e la scheda mette un trattino.',
  },
  color: 0x7fd0ff, // Gulf blue
  shape: {
    b: [[0.0, 0.42], [0.0, 0.18], [0.04, 0.12], [0.95, 0.12], [1.0, 0.2], [0.98, 0.36], [0.85, 0.5], [0.65, 0.58], [0.45, 0.6], [0.2, 0.62], [0.08, 0.76], [0.02, 0.72]],
    c: [[0.65, 0.58], [0.52, 0.95], [0.38, 0.97], [0.25, 0.62]], cw: 0.6,
  },
  en: {
    trait: 'Speed and stability',
    description: 'Le Mans winner: flat-twelve, 800 kg, short tail swept up on both sides. Very fast on the straight, on 1970 tyres: it must be driven gently.',
    notes: 'Downforce (236 kg at 322 km/h) and drag as published for the 1971 917K. 0-100: no published figure was found, and the card shows a dash.',
  },
} satisfies CarSource;
