import type { CarSource } from '../source';

/**
 * Audi R8 Coupé V10 plus, second generation (Typ 4S) before the 2018 facelift, the one with the fixed wing.
 * Audi, technical data sheet "R8 Coupé 5.2 FSI quattro S tronic (449 kW)", May 2015: 610 PS at 8250, 560 Nm at 6500,
 * 4426 x 1940 x 1240 mm, wheelbase 2650, tracks 1638/1599, 1555 kg, Cd 0.36, 330 km/h, 0-100 in 3.2 s, 245/35 and
 * 295/35 R19 tyres, ceramic brakes, mechanical differential lock. auto-data.net: the same, front overhang 994 mm.
 * Total ratios: Audi's sheet of the 2020 R8 V10 and Dana's sheet of the DL800 gearbox, which agree.
 * Frontal area 2.01 m²: Audi's sheet of the 2020 car; auto motor und sport gives 1.96 with a Cd of 0.33.
 * Downforce: Audi's press text of 2015, 140 kg at top speed, 100 of them at the rear. Limiter at 8700: motor1.com, 2015.
 * Weight distribution 42/58: carsales.com.au, 2015.
 */
export default {
  spec: {
    id: 'audi-r8', name: 'Audi R8 V10 plus', year: 2015, category: 'hyper',
    trait: 'V10 aspirato da 8.700 giri',
    description: 'La seconda R8 nella versione più potente: V10 aspirato dietro i sedili, cambio a doppia frizione, trazione integrale e alettone fisso. Motore e cambio sono quelli della Lamborghini Huracán.',
    engine: { desc: 'V10 5,2 aspirato', liters: 5.2, kind: 'aspirato', position: 'centrale', cv: 610, cvRpm: 8250, nm: 560, nmRpm: 6500, redline: 8700 },
    massKg: 1555, frontPct: 42,
    dims: { length: 4.426, width: 1.94, height: 1.24, wheelbase: 2.65, track: 1.6185, frontOverhang: 0.994, cgHeight: 0.45 },
    tyres: { front: '245/35 ZR19', rear: '295/35 ZR19', cls: 'sport' },
    // 140 kg at 330 km/h
    aero: { cd: 0.36, area: 2.01, cla: 0.267, aeroFront: 0.29 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // total ratios: the gearbox has two final drives, and Audi's sheets give each gear with the axle in it
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [13.969, 9.287, 6.746, 5.08, 4.003, 3.171, 2.343], finalDrive: 1 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.2, vmax: 330 },
    notes: 'La versione del 2015-2018, prima dell’aggiornamento estetico. 1.555 kg a vuoto senza conducente (1.454 a secco). Rapporti totali, ponte compreso, dal foglio tecnico Audi della R8 del 2020, che ha lo stesso cambio; così anche l’area frontale (2,01 m²): una rivista dà 1,96 con Cx 0,33. Deportanza dichiarata da Audi: 140 kg alla velocità massima, 100 dei quali dietro. Da una sola fonte: regime massimo (8.700 giri), ripartizione dei pesi (42:58) e sbalzo anteriore. La coppia si ripartisce in modo variabile, fino a tutta su un asse: qui il 30% va davanti, stima. Anche l’altezza del baricentro è una stima. Gomme di serie da 19 pollici.',
  },
  color: 0x3d8bff, // Ara blue, brightened
  shape: {
    b: [[0.0, 0.62], [0.0, 0.3], [0.05, 0.12], [0.96, 0.11], [1.0, 0.18], [0.99, 0.42], [0.88, 0.58], [0.74, 0.66], [0.3, 0.76], [0.04, 0.72]],
    c: [[0.74, 0.66], [0.6, 0.94], [0.48, 1.0], [0.36, 0.96], [0.08, 0.74]], cw: 0.7,
    wings: [{ x: 0.04, y: 0.78, c: 0.2, s: 1.5 }],
  },
  en: {
    trait: 'Naturally aspirated V10, 8,700 rpm',
    description: 'The second R8 in its most powerful version: a naturally aspirated V10 behind the seats, a dual-clutch gearbox, four-wheel drive and a fixed rear wing. Engine and gearbox are those of the Lamborghini Huracán.',
    notes: 'The version of 2015-2018, before the facelift. 1,555 kg unladen without the driver (1,454 dry). Overall ratios, axle included, from Audi’s data sheet of the 2020 R8, which has the same gearbox; so is the frontal area (2.01 m²): one magazine gives 1.96 with a drag coefficient of 0.33. Downforce declared by Audi: 140 kg at top speed, 100 of them at the rear. From a single source: rev limit (8,700 rpm), weight distribution (42:58) and front overhang. The torque split varies, up to all of it on one axle: here 30% goes to the front, an estimate. The height of the centre of gravity is an estimate too. Standard 19-inch tyres.',
  },
} satisfies CarSource;
