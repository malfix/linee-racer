import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-laferrari', name: 'Ferrari LaFerrari', year: 2013, category: 'hyper',
    trait: 'Potenza ibrida',
    description: 'V12 aspirato da 9.250 giri con HY-KERS da F1. Trazione posteriore e aerodinamica attiva: quasi mille cavalli da dosare col piede destro.',
    engine: { desc: 'V12 6,3 aspirato + HY-KERS', liters: 6.3, kind: 'ibrido', position: 'centrale', cv: 963, cvRpm: 9000, nm: 900, nmRpm: 3000, nmRpmEnd: 6750, redline: 9250, idle: 1000 },
    massKg: 1255, massRunKg: 1480, frontPct: 41,
    dims: { length: 4.702, width: 1.992, height: 1.116, wheelbase: 2.65, track: 1.647, frontOverhang: 1.1, cgHeight: 0.4, clearance: 0.13 },
    tyres: { front: '265/30 ZR19', rear: '345/30 ZR20', cls: 'pista' },
    aero: { cd: 0.3, area: 2.0, cla: 0.9, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69], topKmh: 355 },
    suspension: { kind: 'midSuper' },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.9, vmax: 350 },
    notes: '1.255 kg a secco: in simulazione 1.480 kg. Deportanza attiva: stima.',
  },
  color: 0xff3b30,
  en: {
    trait: 'Hybrid power',
    description: 'Naturally aspirated V12 revving to 9,250 rpm with F1 HY-KERS. Rear-wheel drive and active aerodynamics: almost a thousand horsepower to meter out with your right foot.',
    notes: '1,255 kg dry: 1,480 kg in the simulation. Active downforce: estimated.',
  },
} satisfies CarSource;
