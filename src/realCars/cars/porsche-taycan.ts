import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-taycan', name: 'Porsche Taycan Turbo S', year: 2019, category: 'sport',
    trait: 'Berlina elettrica bassa',
    description: 'La prima Porsche elettrica: una berlina bassa a quattro porte, con due motori e 761 CV in partenza. Sull’auto vera il motore posteriore ha due marce, qui la marcia è una sola. Pesa quasi 2,3 tonnellate, ma la batteria sta sotto il pavimento e tiene basso il baricentro.',
    engine: { desc: '2 motori elettrici', liters: 0, kind: 'elettrico', position: 'centrale', cv: 761, cvRpm: 16000, nm: 1050, nmRpm: 0, redline: 16000 },
    massKg: 2295, frontPct: 49,
    dims: { length: 4.963, width: 1.966, height: 1.378, wheelbase: 2.9, track: 1.673, frontOverhang: 1.01, cgHeight: 0.46 },
    tyres: { front: '265/35 ZR21', rear: '305/30 ZR21', cls: 'sport' },
    aero: { cd: 0.25, area: 2.33 },
    drive: 'AWD', awdFront: 0.36, diff: 'autobloccante',
    gearbox: { gears: 1, type: 'monomarcia', ratios: [8.05], finalDrive: 1 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.8, vmax: 260 },
    notes: 'La Turbo S berlina della prima serie. I 761 CV e i 1.050 Nm si hanno solo in partenza con il Launch Control, per circa 2,5 secondi (una sola fonte, non di Porsche); poi la Porsche vera scende a 625 CV: qui restano sempre. Una marcia sola, come dice la scheda: il motore posteriore ha anche una prima corta (circa 16:1, Porsche scrive circa 15) che la simulazione, con un solo cambio per le quattro ruote, non riproduce. Si usa il rapporto 8,05:1, uguale per il motore anteriore e per la seconda di quello posteriore; in partenza la coppia alle ruote posteriori è quindi minore del vero. Niente recupero di energia, ruote posteriori sterzanti e sospensioni attive. Quota di coppia davanti 36%, baricentro e sbalzo anteriore: stime. Ripartizione dei pesi 49:51: una sola fonte, non di Porsche. Carreggiata: media tra 1.690 e 1.655 mm.',
  },
  color: 0xbfdcee,
  shape: {
    b: [[0.0, 0.56], [0.01, 0.24], [0.04, 0.13], [0.97, 0.12], [1.0, 0.2], [0.99, 0.4], [0.93, 0.52], [0.8, 0.62], [0.66, 0.63], [0.2, 0.68], [0.03, 0.68]],
    c: [[0.68, 0.63], [0.5, 0.97], [0.4, 1.0], [0.28, 0.95], [0.06, 0.68]], cw: 0.76,
  },
  en: {
    trait: 'Low electric saloon',
    description: 'The first electric Porsche: a low four-door saloon with two motors and 761 PS off the line. On the real car the rear motor has two gears, here there is a single one. It weighs almost 2.3 tonnes, but the battery lies under the floor and keeps the centre of gravity low.',
    notes: 'The first-series Turbo S saloon. The 761 PS and 1,050 Nm are there only for a Launch Control start, for about 2.5 seconds (a single source, not Porsche); after that the real car goes down to 625 PS: here they last for ever. One gear only, as the card says: the rear motor also has a short first (about 16:1, Porsche writes about 15) that the simulation, with a single gearbox for all four wheels, does not reproduce. It uses 8.05:1, the ratio of the front motor and of the rear one\'s second gear, so off the line the rear wheels get less torque than the real ones. No energy recovery, rear-wheel steering or active suspension. Front torque share 36%, centre of gravity and front overhang: estimated. Weight distribution 49:51: a single source, not Porsche. Track: the mean of 1,690 and 1,655 mm.',
  },
} satisfies CarSource;
