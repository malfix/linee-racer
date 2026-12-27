import type { CarSource } from '../source';

export default {
  // the AWD (two motors) as sold in 2024. Sizes, masses by axle, ratio and brakes: owner's manual
  spec: {
    id: 'tesla-cybertruck', name: 'Tesla Cybertruck', year: 2024, category: 'classic',
    trait: 'Tre tonnellate d’acciaio a spigoli',
    description: 'Pick-up elettrico di acciaio inossidabile, tutto a facce piane. Due motori, 608 CV e tre tonnellate: scatta come una sportiva, ma in curva e in frenata il peso comanda.',
    engine: { desc: '2 motori elettrici', liters: 0, kind: 'elettrico', position: 'centrale', cv: 608, cvRpm: 17000, nm: 671, nmRpm: 0, redline: 17000 },
    massKg: 3009, frontPct: 49.6, // 1,491 kg on the front axle, 1,518 on the rear
    dims: { length: 5.683, width: 2.032, height: 1.794, wheelbase: 3.635, track: 1.772, frontOverhang: 0.878, cgHeight: 0.72 },
    tyres: { front: '285/65 R20', rear: '285/65 R20', cls: 'radiale70' },
    aero: { cd: 0.34, area: 3 },
    drive: 'AWD', awdFront: 0.5, diff: 'aperto',
    gearbox: { gears: 1, type: 'monomarcia', ratios: [1], finalDrive: 15.02 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: null, vmax: 180, limiter: 180 },
    notes: 'Versione AWD a due motori. Coppia: 10.080 Nm dichiarati alle ruote, divisi per il rapporto 15,02. Potenza: 600 hp dichiarati; altre fonti danno da 441 a 448 kW. 0-100: nessun dato letto alla fonte, quindi la scheda mette un trattino. Nei risultati di una ricerca si trovano 4,3 s, attribuiti a Tesla con una nota a piè di pagina non letta (può voler dire che il primo tratto non è contato), 4,4 s, e 4,1 s da 0 a 60 mph (97 km/h). Cx 0,34 dichiarato; una prova indipendente in galleria del vento ha misurato 0,384. Una sola fonte: la potenza quasi uguale dei due motori (223 kW davanti, 219 dietro), da cui la ripartizione 50/50. Stime: altezza del baricentro, area frontale, regime massimo, classe delle gomme (da fuoristrada leggero: 0,75 g misurati in curva). Altezza con le sospensioni ad aria in posizione media. Le ruote posteriori sterzanti non sono simulate.',
  },
  color: 0xc9d6df, // bare stainless steel
  shape: {
    b: [[0.0, 0.74], [0.0, 0.3], [0.05, 0.2], [0.97, 0.19], [1.0, 0.34], [0.99, 0.6], [0.94, 0.62]],
    c: [[0.94, 0.62], [0.578, 1.0], [0.37, 0.94], [0.015, 0.75]], cw: 0.8,
  },
  en: {
    trait: 'Three tonnes of sharp-edged steel',
    description: 'An electric pick-up in stainless steel, all flat faces. Two motors, 608 PS and three tonnes: it leaps like a sports car, but in corners and under braking the weight is in charge.',
    notes: 'AWD version with two motors. Torque: 10,080 Nm declared at the wheels, divided by the 15.02 ratio. Power: 600 hp declared; other sources give 441 to 448 kW. 0-100: no figure was read at its source, so the card shows a dash. Search results give 4.3 s, credited to Tesla with a footnote that was not read (it may mean that the first stretch is not counted), 4.4 s, and 4.1 s from 0 to 60 mph (97 km/h). Cd 0.34 declared; an independent wind tunnel test measured 0.384. One source only: the near-equal power of the two motors (223 kW front, 219 rear), hence the 50/50 split. Estimates: centre of gravity height, frontal area, maximum motor speed, tyre class (all-terrain: 0.75 g measured in corners). Height with the air suspension at its medium setting. The rear-wheel steering is not simulated.',
  },
} satisfies CarSource;
