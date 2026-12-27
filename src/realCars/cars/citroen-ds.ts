import type { CarSource } from '../source';

export default {
  spec: {
    id: 'citroen-ds', name: 'Citroën DS 19', year: 1961, category: 'classic',
    trait: 'Sospesa sull’olio e sul gas',
    description: 'La DS del 1961, con i fari tondi e il primo muso: 80 CV, trazione anteriore, oltre tre metri di passo e un tetto che scende verso la coda. Non ha fretta e allarga le curve: si frena presto e si tiene il gas costante.',
    engine: { desc: '4 cilindri 1,9 aspirato', liters: 1.911, kind: 'aspirato', position: 'anteriore', cv: 80, cvRpm: 4250, nm: 142, nmRpm: 3000, redline: 5250, idle: 800 },
    massKg: 1220, massRunKg: 1252, frontPct: 65.5,
    dims: { length: 4.8, width: 1.79, height: 1.47, wheelbase: 3.125, track: 1.4, frontOverhang: 1.02, cgHeight: 0.54 },
    tyres: { front: '165-400', rear: '155-400', cls: 'radiale70', rFront: 0.328, rRear: 0.322, wFront: 0.165, wRear: 0.155 },
    aero: { cd: 0.38, area: 2.15 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'robotizzato', ratios: [4.16, 2.09, 1.44, 1], finalDrive: 3.31, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 150 },
    maxSteer: 0.6, ride: 0.9,
    notes: 'È la prima serie del muso (fino al settembre 1962) con i parafanghi posteriori del 1959 e il motore potenziato del 1961. 80 CV a 4.250 giri sono DIN; la casa dichiarava 83 CV a 4.500, SAE. 142 Nm a 3.000 giri: la cifra pubblicata, forse SAE, usata così com’è. Velocità massima: 150 km/h per due fonti, 158 per un’altra. Nessuno 0-100 pubblicato per questa versione: da 0 a 60 mph (97 km/h) Car and Driver misurò 16,8 s nel 1962, Motor Sport 18,5 s nel 1961. Rapporti: quelli totali di Car and Driver, con il ponte compreso nella quarta; per la seconda Motor Sport dà 7,35 invece di 6,96, su un’auto del 1958. Lunghezza 4,80 m; altre fonti danno 4,84. Da una sola fonte: Cx, ripartizione dei pesi e regime massimo (il limite d’uso della prova). Massa: 1.220 kg dichiarati, 1.252 con il pieno nella prova, usati in simulazione. Carreggiate 1,50 davanti e 1,30 dietro: qui la media, uguale sui due assi. Stime: altezza del baricentro, area frontale, sbalzo anteriore (dal modello 3D), regime minimo, tempo di cambiata, raggio delle gomme (davanti ricavato dalla velocità a 1.000 giri), grip delle Michelin X, qui quello di radiali più recenti. Non simulati: le sospensioni idropneumatiche, che tengono costante l’altezza e si induriscono con il carico (qui molle normali, molto morbide, 0,9 Hz stimati), l’altezza regolabile, il servosterzo, la frenata ripartita secondo il carico e il cambio idraulico senza pedale della frizione (qui un cambio robotizzato).',
  },
  color: 0xb9e3b4, // the pale green of the first cars, lightened
  shape: {
    b: [[0.0, 0.32], [0.02, 0.2], [0.96, 0.17], [1.0, 0.3], [0.93, 0.5], [0.83, 0.55], [0.66, 0.63], [0.25, 0.62], [0.08, 0.5]],
    c: [[0.67, 0.62], [0.57, 0.93], [0.47, 1.0], [0.36, 0.97], [0.25, 0.86], [0.14, 0.58]], cw: 0.82,
  },
  en: {
    trait: 'Held up by oil and gas',
    description: 'The DS of 1961, with round headlamps and the first nose: 80 PS, front-wheel drive, a wheelbase of over three metres and a roof that slopes down to the tail. It is in no hurry and runs wide in corners: brake early and hold a steady throttle.',
    notes: 'The first nose (until September 1962) with the rear wings of 1959 and the stronger engine of 1961. 80 PS at 4,250 rpm are DIN; the maker declared 83 hp at 4,500, SAE. 142 Nm at 3,000 rpm: the published figure, perhaps SAE, used as it is. Top speed: 150 km/h in two sources, 158 in another. No 0-100 was published for this version: from 0 to 60 mph Car and Driver measured 16.8 s in 1962, Motor Sport 18.5 s in 1961. Ratios: the overall ones of Car and Driver, with the final drive given as top gear; for second gear Motor Sport gives 7.35 instead of 6.96, on a 1958 car. Length 4.80 m; other sources give 4.84. From one source only: Cd, weight distribution and highest engine speed (the usable limit in the road test). Mass: 1,220 kg declared, 1,252 with a full tank in the test, used in the simulation. Tracks 1.50 front and 1.30 rear: their mean here, the same on both axles. Estimates: height of the centre of gravity, frontal area, front overhang (from the 3D model), idle speed, shift time, tyre radius (the front one worked out from the speed at 1,000 rpm), grip of the Michelin X, here that of later radials. Not simulated: the hydropneumatic suspension, which keeps the height constant and gets stiffer with load (ordinary springs here, very soft, 0.9 Hz estimated), the adjustable height, the power steering, the brake split that follows the load and the hydraulic gearchange without a clutch pedal (an automated manual here).',
  },
} satisfies CarSource;
