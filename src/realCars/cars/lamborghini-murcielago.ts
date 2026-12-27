import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lamborghini-murcielago', name: 'Lamborghini Murciélago', year: 2001, category: 'hyper',
    trait: 'L’erede della Diablo',
    description: 'La prima Lamborghini nata con Audi: V12 di 6,2 litri dietro i sedili, sei marce manuali, trazione integrale con giunto viscoso. Larga due metri e pesante: stabile sul veloce, da frenare presto nei tornanti.',
    engine: { desc: 'V12 6,2 aspirato', liters: 6.192, kind: 'aspirato', position: 'centrale', cv: 580, cvRpm: 7500, nm: 650, nmRpm: 5400, redline: 7700 },
    massKg: 1650, massRunKg: 1841, frontPct: 42,
    // tracks 1.635 and 1.695; the overhang is read from the 3D model, which has the published proportions within 1%
    dims: { length: 4.58, width: 2.045, height: 1.135, wheelbase: 2.665, track: 1.665, frontOverhang: 1.0, cgHeight: 0.46 },
    tyres: { front: '245/35 ZR18', rear: '335/30 ZR18', cls: 'sport' },
    aero: { cd: 0.33, area: 1.98 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // the 2.53 axle listed with these ratios does not give the published speeds by itself (330 km/h in sixth)
    gearbox: { gears: 6, type: 'manuale', ratios: [2.941, 2.056, 1.52, 1.179, 1.03, 0.914], topKmh: 338 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.8, vmax: 330 },
    notes: 'Prima serie, la 6.2 del 2001-2006. 1.650 kg dichiarati: in simulazione 1.841 kg in ordine di marcia, da una sola fonte. 0-100: altre fonti danno da 3,6 a 3,9 s. Seconda marcia: 2,056 in una fonte e 2,256 in un’altra, le cui velocità per marcia però danno 2,056. Ripartizione dei pesi, ripartizione della coppia (30:70) e Cx da una sola fonte; il Cx sale a 0,36 con prese d’aria e alettone aperti, che nel gioco restano chiusi. Stime: area frontale, regime massimo, altezza del baricentro, sbalzo anteriore, velocità a fondo scala in sesta.',
  },
  color: 0xff8a1e, // orange
  shape: {
    b: [[0.0, 0.48], [0.03, 0.24], [0.06, 0.14], [0.96, 0.12], [1.0, 0.2], [0.99, 0.34], [0.84, 0.62], [0.72, 0.71], [0.3, 0.76], [0.06, 0.75], [0.02, 0.6]],
    c: [[0.74, 0.71], [0.56, 0.95], [0.45, 1.0], [0.36, 0.97], [0.06, 0.78]], cw: 0.62,
  },
  en: {
    trait: 'Heir to the Diablo',
    description: 'The first Lamborghini developed under Audi: a 6.2-litre V12 behind the seats, a six-speed manual, four-wheel drive through a viscous coupling. Two metres wide and heavy: steady in fast corners, needs early braking for hairpins.',
    notes: 'First series, the 6.2 of 2001-2006. 1,650 kg declared: 1,841 kg ready to drive in the simulation, from a single source. 0-100: other sources give 3.6 to 3.9 s. Second gear: 2.056 in one source and 2.256 in another, whose own speeds in each gear however give 2.056. Weight distribution, torque split (30:70) and drag coefficient from a single source each; the last rises to 0.36 with air intakes and rear wing open, which stay shut in the game. Estimates: frontal area, rev limit, height of the centre of gravity, front overhang, speed at the rev limit in sixth.',
  },
} satisfies CarSource;
