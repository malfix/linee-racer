import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lamborghini-countach', name: 'Lamborghini Countach LP 400', year: 1974, category: 'hyper',
    trait: 'Un V12 che canta in alto',
    description: 'La prima Countach di serie e la più pulita: un cuneo alto un metro e sette, senza ala né passaruota aggiunti. Le porte si aprono verso l’alto, il V12 sta dietro i sedili con il cambio rivolto in avanti. Le gomme sono strette: dosa il gas in uscita di curva.',
    engine: { desc: 'V12 3,9 aspirato longitudinale', liters: 3.93, kind: 'aspirato', position: 'centrale', cv: 375, cvRpm: 8000, nm: 361, nmRpm: 5000, redline: 8000 },
    massKg: 1065, massRunKg: 1300, frontPct: 41,
    // tracks 1.50 and 1.52; the overhangs, 933 and 757 mm, are published
    dims: { length: 4.14, width: 1.89, height: 1.07, wheelbase: 2.45, track: 1.51, frontOverhang: 0.933, cgHeight: 0.44 },
    tyres: { front: '205/70 VR14', rear: '215/70 VR14', cls: 'radiale70' },
    aero: { cd: 0.4, area: 1.8 },
    drive: 'RWD', diff: 'autobloccante',
    // fifth gear: 0.775 in two lists, 0.755 or 0.76 in two others
    gearbox: { gears: 5, type: 'manuale', ratios: [2.256, 1.769, 1.31, 0.99, 0.775], finalDrive: 4.091 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.4, vmax: 288 },
    notes: 'Prima serie, 1974-1978. 1.065 kg a secco: in simulazione 1.300 kg in ordine di marcia. Velocità massima misurata su strada: Lamborghini dichiarava 315 km/h. Gomme posteriori: una fonte dà 205/70. Resistenza, area frontale, regime massimo e altezza del baricentro: stima.',
  },
  color: 0xffd21f,
  shape: {
    b: [[0.0, 0.5], [0.03, 0.24], [0.06, 0.14], [0.96, 0.14], [1.0, 0.24], [0.99, 0.32], [0.8, 0.5], [0.64, 0.64], [0.3, 0.76], [0.02, 0.72], [0.01, 0.6]],
    c: [[0.7, 0.58], [0.47, 0.98], [0.36, 1.0], [0.28, 0.97], [0.05, 0.72]], cw: 0.66,
  },
  en: {
    trait: 'A V12 that sings high up',
    description: 'The first production Countach and the cleanest: a wedge one metre seven tall, with no wing and no added arches. The doors open upwards, the V12 sits behind the seats with its gearbox pointing forward. The tyres are narrow: feed the throttle in gently out of corners.',
    notes: 'First series, 1974-1978. 1,065 kg dry: 1,300 kg ready to drive in the simulation. Top speed as measured on the road: Lamborghini claimed 315 km/h. Rear tyres: one source gives 205/70. Drag, frontal area, rev limit and centre of gravity height: estimated.',
  },
} satisfies CarSource;
