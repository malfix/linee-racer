import type { CarSource } from '../source';

export default {
  spec: {
    id: 'trabant-601', name: 'Trabant 601', year: 1987, category: 'classic',
    trait: 'Motore a due tempi e carrozzeria di resina',
    description: 'Due cilindri a due tempi, trazione anteriore e pannelli di resina e cotone. Sono 26 cavalli e una nuvola di fumo azzurro: tieni alti i giri e in curva lascia scorrere, perché ogni frenata costa cara.',
    engine: { desc: '2 cilindri 0,6 a due tempi', liters: 0.5945, kind: 'aspirato', position: 'anteriore', cv: 26, cvRpm: 4200, nm: 53.95, nmRpm: 3000, redline: 5000 },
    massKg: 615, frontPct: 59,
    dims: { length: 3.555, width: 1.505, height: 1.44, wheelbase: 2.02, track: 1.23, frontOverhang: 0.63, cgHeight: 0.52 },
    tyres: { front: '145 SR 13', rear: '145 SR 13', cls: 'radiale70', rFront: 0.275, rRear: 0.275, wFront: 0.145, wRear: 0.145 },
    aero: { cd: 0.47, area: 1.61 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [4.08, 2.32, 1.52, 1.103], finalDrive: 3.95, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 105 },
    maxSteer: 0.52,
    notes: 'È la 601 S de luxe berlina degli anni Ottanta, con i paraurti squadrati e il motore da 26 CV: è l’auto del modello 3D. Dal manuale d’uso della fabbrica (edizione del 1987): 26 CV a 4200 giri, 53,95 Nm a 3000, rapporti e ponte (confermati dal manuale di riparazione), 615 kg in ordine di marcia, 363 dei quali davanti, gomme e freni a tamburo. Una scheda di omologazione del 1975 conferma misure, peso e potenza; per la lunghezza il manuale dà 3,510 o 3,595 m secondo l’allestimento, la scheda e altre fonti 3,555. Altre fonti danno 620 kg. Velocità: la fabbrica scriveva 100 km/h; 105 li dà la scheda dell’Università di Zwickau per un’auto del 1986 e li misurò una prova dell’epoca; altre fonti danno 107 e 108. 0-100: l’unico dato trovato, 21 s, non sta insieme ai 22,5 s da 0 a 80 km/h di un’altra scheda, quindi qui c’è un trattino. Carreggiata: media tra 1,206 davanti e 1,255 dietro. Cx 0,47 e area frontale 1,61 m² da una fonte sola. La ruota libera in quarta non è simulata: qui, rilasciando, il motore frena. Stime: sbalzo anteriore (dal modello 3D), altezza del baricentro, regime massimo, tempo di cambiata, angolo di sterzo, raggio di rotolamento (quello che dà i 100 km/h del manuale a 4200 giri in quarta).',
  },
  color: 0xa9dcec, // pale sky blue
  shape: {
    b: [[0.0, 0.3], [0.03, 0.24], [0.1, 0.2], [0.95, 0.2], [1.0, 0.27], [0.985, 0.5], [0.95, 0.63], [0.7, 0.68], [0.17, 0.65], [0.01, 0.62]],
    c: [[0.71, 0.68], [0.62, 0.94], [0.45, 1.0], [0.24, 0.94], [0.15, 0.65]], cw: 0.84,
  },
  en: {
    trait: 'Two-stroke engine and a body made of resin',
    description: 'Two two-stroke cylinders, front-wheel drive and panels of resin and cotton. It has 26 horsepower and a cloud of blue smoke: keep the revs up and let it roll through the corners, because every touch of the brakes costs you dearly.',
    notes: 'It is the 601 S de luxe saloon of the 1980s, with square bumpers and the 26 hp engine: the car of the 3D model. From the factory owner’s manual (1987 edition): 26 hp at 4200 rpm, 53.95 Nm at 3000, ratios and final drive (confirmed by the workshop manual), 615 kg in running order, 363 of them at the front, tyres and drum brakes. A type approval sheet of 1975 confirms size, weight and power; for the length the manual gives 3.510 or 3.595 m depending on the trim, the sheet and other sources 3.555. Other sources give 620 kg. Top speed: the factory wrote 100 km/h; 105 comes from the sheet of Zwickau University for a car of 1986, and a road test of the time measured the same; other sources give 107 and 108. 0-100: the only figure found, 21 s, does not agree with the 22.5 s from 0 to 80 km/h of another sheet, so there is a dash here. Track: mean of 1.206 at the front and 1.255 at the rear. Cd 0.47 and frontal area 1.61 m² from one source only. The freewheel in top gear is not simulated: here the engine brakes when you lift. Estimates: front overhang (from the 3D model), height of the centre of gravity, highest engine speed, shift time, steering angle, rolling radius (the one that gives the 100 km/h of the manual at 4200 rpm in top gear).',
  },
} satisfies CarSource;
