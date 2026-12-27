import type { CarSource } from '../source';

export default {
  spec: {
    id: 'citroen-2cv', name: 'Citroën 2CV6 Charleston', year: 1986, category: 'classic',
    trait: 'Sospensioni morbidissime e 29 cavalli',
    description: 'Due cilindri raffreddati ad aria, trazione anteriore e il tetto di tela. In curva si corica su un fianco e continua ad andare: la velocità arriva piano, quindi guai a buttarla via.',
    engine: { desc: '2 cilindri boxer 0,6 aspirato', liters: 0.602, kind: 'aspirato', position: 'anteriore', cv: 29, cvRpm: 5750, nm: 39, nmRpm: 3500, redline: 6500 },
    massKg: 585, frontPct: 59,
    dims: { length: 3.83, width: 1.48, height: 1.6, wheelbase: 2.4, track: 1.26, frontOverhang: 0.69, cgHeight: 0.52 },
    tyres: { front: '125 R15', rear: '125 R15', cls: 'radiale70', rFront: 0.288, rRear: 0.288, wFront: 0.125, wRear: 0.125 },
    aero: { cd: 0.51, area: 1.65 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [5.2, 2.65, 1.78, 1.31], finalDrive: 4.125, shiftTime: 0.35 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 33.5, vmax: 115 },
    maxSteer: 0.52, ride: 1,
    notes: 'È la 2CV6 Charleston con i fari tondi cromati e i freni a disco davanti (dal 1981). Peso: una scheda dà 585 kg, un’altra 560. 0-100: una scheda dà 33,5 s, un’altra 35; Autocar nel 1975, con 26 CV, misurò 32,7 s da 0 a 97 km/h. Rapporti, ponte e ripartizione dei pesi (59,1% davanti) vengono da quella prova di una 2CV6 precedente; la scheda di una 2CV6 del 1990, pubblicata da un proprietario, li conferma (343 kg davanti su 585, 20,35 km/h ogni 1000 giri in quarta). Cx 0,51: altre fonti danno 0,52 e 0,55; area frontale 1,65 m² da una fonte sola. Stime: sbalzo anteriore (dal modello 3D), altezza del baricentro, regime massimo (Autocar arrivò a 6750 giri), frequenza di molleggio di 1 Hz (non ne ho trovata una pubblicata), angolo di sterzo, raggio di rotolamento (quello dei 20 km/h ogni 1000 giri in quarta della prova).',
  },
  color: 0xf0607a, // Delage red, over black
  shape: {
    b: [[0.0, 0.3], [0.02, 0.24], [0.9, 0.2], [1.0, 0.26], [0.97, 0.46], [0.9, 0.56], [0.68, 0.66], [0.1, 0.62], [0.03, 0.42]],
    c: [[0.68, 0.66], [0.6, 0.94], [0.45, 1.0], [0.28, 0.95], [0.16, 0.8], [0.08, 0.6]], cw: 0.86,
  },
  en: {
    trait: 'Very soft suspension and 29 horsepower',
    description: 'Two air-cooled cylinders, front-wheel drive and a canvas roof. In a corner it lies down on its side and keeps going: speed comes slowly, so never throw it away.',
    notes: 'It is the 2CV6 Charleston with round chromed headlamps and disc brakes at the front (from 1981). Weight: one sheet gives 585 kg, another 560. 0-100: one sheet gives 33.5 s, another 35; Autocar in 1975, with 26 hp, measured 32.7 s from 0 to 60 mph. Ratios, final drive and weight distribution (59.1% front) come from that test of an earlier 2CV6; the sheet of a 2CV6 of 1990, published by an owner, confirms them (343 kg of 585 at the front, 20.35 km/h per 1000 rpm in top gear). Cd 0.51: other sources give 0.52 and 0.55; frontal area 1.65 m² from one source only. Estimates: front overhang (from the 3D model), height of the centre of gravity, highest engine speed (Autocar went to 6750 rpm), ride frequency of 1 Hz (no published one was found), steering angle, rolling radius (the one that gives the 20 km/h per 1000 rpm in top gear of the test).',
  },
} satisfies CarSource;
