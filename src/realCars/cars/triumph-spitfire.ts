import type { CarSource } from '../source';

export default {
  spec: {
    id: 'triumph-spitfire', name: 'Triumph Spitfire Mk IV', year: 1972, category: 'classic',
    trait: 'Piccola, bassa, a cielo aperto',
    description: 'La spider inglese ridisegnata da Michelotti, con la coda tronca del 1970: 1,3 litri, 63 CV e meno di otto quintali. Va piano ma è corta e bassa: si guida di slancio, senza buttare via velocità in curva.',
    engine: { desc: '4 cilindri 1,3 aspirato', liters: 1.296, kind: 'aspirato', position: 'anteriore', cv: 63, cvRpm: 6000, nm: 92, nmRpm: 3500, redline: 6500, idle: 800 },
    massKg: 775, frontPct: 54,
    // the height is that of the windscreen, as for the other open cars; front overhang from the model, checked on photographs
    dims: { length: 3.785, width: 1.488, height: 1.125, wheelbase: 2.108, track: 1.232, frontOverhang: 0.77, cgHeight: 0.45 },
    tyres: { front: '145 SR 13', rear: '145 SR 13', cls: 'radiale70', rFront: 0.283, rRear: 0.283, wFront: 0.145, wRear: 0.145 },
    aero: { cd: 0.42, area: 1.5 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.5, 2.16, 1.39, 1], finalDrive: 3.89, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 15.5, vmax: 153 },
    maxSteer: 0.65,
    notes: 'Versione europea con due carburatori, prima del febbraio 1973, senza overdrive (era a richiesta). 63 CV a 6.000 giri: altre fonti danno 62 CV a 5.500, o 63 bhp, cioè 64 CV. Coppia: 92 Nm per due fonti; Motor Sport ne dà 94,6, sempre a 3.500 giri. 0-100 dichiarato dalla casa, letto in una sola fonte (ADAC), come i 153 km/h; un’altra dà 156 km/h, un’altra 145. Da 0 a 60 mph (97 km/h) si leggono 12,5 s (Motor Sport, 1971) e 15,8 s. Peso: 775 kg per ADAC, 779 per un’altra fonte. Altezza al bordo del parabrezza, da due fonti; con la capote 1,205 m; ADAC dà 1,143 m. Gomme 145 per ADAC; un’altra fonte dà 155 SR 13. Carreggiate 1,244 davanti e 1,220 dietro: qui la media. Da una sola fonte: regime massimo (inizio della zona rossa). Cx: stima; l’unica cifra trovata, 0,39, è di un forum. Altre stime: ripartizione dei pesi, altezza del baricentro, area frontale, raggio delle gomme, sbalzo anteriore, regime minimo, tempo di cambiata, angolo di sterzo. I semiassi oscillanti non sono simulati.',
  },
  color: 0xffc83a, // saffron yellow
  shape: {
    b: [[0.0, 0.46], [0.01, 0.26], [0.1, 0.18], [0.9, 0.18], [1.0, 0.32], [0.95, 0.52], [0.8, 0.6], [0.6, 0.64], [0.3, 0.64], [0.02, 0.56]],
    c: [[0.62, 0.64], [0.52, 1.0], [0.51, 1.0], [0.56, 0.64]], cw: 0.78,
    parts: [{ p: [[0.36, 0.64], [0.4, 0.64], [0.38, 0.8], [0.35, 0.8]], w: 0.3 }],
  },
  en: {
    trait: 'Small, low and open to the sky',
    description: 'The British roadster restyled by Michelotti, with the cut-off tail of 1970: 1.3 litres, 63 PS and well under 800 kg. It is slow, but short and low: carry your speed and throw none of it away in the corners.',
    notes: 'European version with twin carburettors, before February 1973, without overdrive (an option). 63 PS at 6,000 rpm: other sources give 62 PS at 5,500, or 63 bhp, that is 64 PS. Torque: 92 Nm in two sources; Motor Sport gives 94.6, also at 3,500 rpm. 0-100 as declared by the maker, read in one source only (ADAC), like the 153 km/h; another gives 156 km/h, and one more 145. From 0 to 60 mph one reads 12.5 s (Motor Sport, 1971) and 15.8 s. Weight: 775 kg for ADAC, 779 in another source. Height to the top of the windscreen, from two sources; 1.205 m with the hood up; ADAC gives 1.143 m. Tyres: 145 for ADAC; another source gives 155 SR 13. Tracks 1.244 front and 1.220 rear: their mean here. From one source only: highest engine speed (start of the red zone). Cd: an estimate; the only figure found, 0.39, is from a forum. Other estimates: weight distribution, height of the centre of gravity, frontal area, tyre radius, front overhang, idle speed, shift time, steering lock. The swing axles are not simulated.',
  },
} satisfies CarSource;
