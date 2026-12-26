import type { CarSource } from '../source';

export default {
  spec: {
    id: 'fiat-500', name: 'Fiat 500 F', year: 1970, category: 'classic',
    trait: 'Motore posteriore e 18 cavalli',
    description: 'Due cilindri raffreddati ad aria dietro ai sedili, 520 kg e meno di tre metri di lunghezza. Va piano, e ogni frenata di troppo si paga fino alla curva dopo: il segreto è non alzare il piede.',
    engine: { desc: '2 cilindri 0,5 aspirato', liters: 0.4995, kind: 'aspirato', position: 'posteriore', cv: 18, cvRpm: 4600, nm: 30.4, nmRpm: 3000, redline: 5000 },
    massKg: 520, frontPct: 43,
    dims: { length: 2.97, width: 1.32, height: 1.325, wheelbase: 1.84, track: 1.128, frontOverhang: 0.52, cgHeight: 0.52 },
    tyres: { front: '125-12', rear: '125-12', cls: 'tele', rFront: 0.247, rRear: 0.247, wFront: 0.125, wRear: 0.125 },
    aero: { cd: 0.38, area: 1.5 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.7, 2.067, 1.3, 0.875], finalDrive: 5.125, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 95 },
    maxSteer: 0.51,
    notes: 'È la 500 F degli anni 1968-1972, con lo scudetto verticale sul muso. La Fiat dichiarava «oltre 95 km/h» e Quattroruote ne misurò 98,5 nel novembre 1965: uno 0-100 non esiste. Coppia netta (un’altra scheda dà 3,1 kgm). Carreggiata: media tra 1,121 davanti e 1,135 dietro. Stime: ripartizione dei pesi, altezza del baricentro, area frontale, regime massimo, raggio di rotolamento (quello che dà i 95 km/h a 4600 giri in quarta).',
  },
  color: 0xffe9a8, // cream
  shape: {
    b: [[0.0, 0.32], [0.04, 0.19], [0.93, 0.19], [0.995, 0.27], [0.97, 0.5], [0.92, 0.58], [0.75, 0.69], [0.137, 0.645], [0.04, 0.47]],
    c: [[0.735, 0.69], [0.635, 0.96], [0.455, 1.0], [0.253, 0.95], [0.137, 0.645]], cw: 0.84,
  },
  en: {
    trait: 'Rear engine and 18 horsepower',
    description: 'Two air-cooled cylinders behind the seats, 520 kg and less than three metres long. It is slow, and you pay for braking too much all the way to the next corner: the secret is never to lift.',
    notes: 'It is the 500 F of 1968-1972, with the upright badge on the nose. Fiat declared "over 95 km/h" and Quattroruote measured 98.5 in November 1965: there is no 0-100 time. Net torque (another sheet gives 3.1 kgm). Track: mean of 1.121 at the front and 1.135 at the rear. Estimates: weight distribution, height of the centre of gravity, frontal area, highest engine speed, rolling radius (the one that gives 95 km/h at 4600 rpm in top gear).',
  },
} satisfies CarSource;
