import type { CarSource } from '../source';

/**
 * Saab 99 two-door of the 1972 model year, 1.85 carburettor engine: chrome bumpers with overriders, bright grille,
 * small flashers under the headlamps, as the 99 L had them (photographs of a British car registered in 1972).
 * wikipedia.org and saabmuseum.com: 1854 cc, 88 PS in 1972. ultimatespecs.com (99 1.8S) and cararac.com: 87 PS at
 * 5000, 146 Nm at 3000, 153 km/h, 1097 kg. ultimatespecs.com: 4340 x 1676 mm, wheelbase 2470, tracks 1391/1403, 4.22,
 * 0-60 mph in 13.3 s, 87 PS at 5200; for the 99 L: wheelbase 2473, height 1440, Cd 0.37 (as Wikipedia).
 * saabnet.com, Saab's own sheet for the American 99 E of 1972 (same 1854 cc, injection): overall ratios 13.6, 8.6, 5.8
 * and 4.0, final drive 4.2, 155 SR 15 on 4 1/2 J, tracks 1389/1400 mm.
 * Saab's press release for 1972 (saabnet.com): impact-absorbing bumpers on the 99 E.
 * autoentusiastas.com.br, data sheet of the 99 L of 1973 with the same 1854 cc carburettor engine: 88 cv at 5000,
 * 15 mkgf at 3000, 0-100 km/h in 15 s, 160 km/h, 1200 kg with the driver, 4380 x 1690 x 1440, 2470, tracks 1390/1400.
 * auto-data.net (1.8S): 87 hp at 5000, 146 Nm at 3000, 1097 kg, 153 km/h, 4530 x 1680 x 1450.
 */
export default {
  spec: {
    id: 'saab-99', name: 'Saab 99', year: 1972, category: 'classic',
    trait: 'Parabrezza curvo e coda tronca',
    description: 'La due porte svedese provata nella galleria del vento: parabrezza avvolgente, cofano che si apre in avanti, 88 CV e trazione anteriore. Non è veloce, ma tiene bene la velocità: in curva allarga con calma, quindi si frena presto e si riapre il gas con dolcezza.',
    engine: { desc: '4 cilindri 1,85 aspirato', liters: 1.854, kind: 'aspirato', position: 'anteriore', cv: 88, cvRpm: 5000, nm: 146, nmRpm: 3000, redline: 5500, idle: 850 },
    massKg: 1097, frontPct: 61,
    dims: { length: 4.34, width: 1.676, height: 1.44, wheelbase: 2.473, track: 1.397, frontOverhang: 0.77, cgHeight: 0.54 },
    tyres: { front: '155 SR 15', rear: '155 SR 15', cls: 'radiale70', rFront: 0.315, rRear: 0.315, wFront: 0.155, wRear: 0.155 },
    aero: { cd: 0.37, area: 1.95 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.22, 2.04, 1.37, 0.95], finalDrive: 4.22 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 15, vmax: 153 },
    notes: 'È la due porte del 1972 con il motore a carburatore da 1.854 cm³, i paraurti cromati con i rostri e la mascherina chiara; quelli che assorbono gli urti, nuovi quell’anno sulla 99 E, qui non ci sono. 88 CV per due fonti, 87 per altre due, che danno il regime di potenza massima, la coppia, la massa e la velocità. Lo 0-100 di 15 s è di una sola fonte, per la 99 L del 1973 con lo stesso motore; un’altra dà 13,3 s da 0 a 60 mph (97 km/h). La prima dà anche 160 km/h e 1.200 kg con il conducente. Rapporti: quelli totali della scheda Saab per la 99 E americana del 1972, stesso motore a iniezione, divisi per il ponte di 4,22; è una sola fonte, e che il cambio della versione a carburatore fosse uguale è una stima. Lunghezza 4,34 m; altre fonti danno da 4,35 a 4,53, secondo i paraurti. Altezza 1,44 m, altrove 1,45 e, in una fonte, 1,32. Carreggiate 1391 mm davanti e 1403 dietro: qui la media. Cx 0,37 da due fonti. Stime: ripartizione dei pesi, regime massimo e minimo, area frontale, altezza del baricentro, sbalzo anteriore (dal modello 3D), raggio delle gomme. La ruota libera della 96 qui non c’è: la 99 non l’aveva più.',
  },
  color: 0xc6d64a, // the olive green of the early 1970s, lightened
  shape: {
    b: [[0.0, 0.55], [0.01, 0.3], [0.08, 0.2], [0.95, 0.17], [1.0, 0.25], [0.985, 0.5], [0.72, 0.68], [0.12, 0.64], [0.0, 0.57]],
    c: [[0.73, 0.68], [0.62, 0.95], [0.45, 1.0], [0.28, 0.96], [0.16, 0.75], [0.06, 0.62]], cw: 0.8,
  },
  en: {
    trait: 'Curved windscreen and cut-off tail',
    description: 'The Swedish two-door tested in the wind tunnel: a wrap-around windscreen, a bonnet hinged at the front, 88 PS and front-wheel drive. It is not fast, but it holds its speed well: it runs wide calmly in corners, so brake early and be gentle when you open the throttle again.',
    notes: 'The two-door of 1972 with the 1,854 cc carburettor engine, chrome bumpers with overriders and the bright grille; the impact-absorbing bumpers, new that year on the 99 E, are not on this car. 88 PS in two sources, 87 in two others, which give the engine speed of peak power, the torque, the mass and the top speed. The 0-100 time of 15 s is from a single source, for the 99 L of 1973 with the same engine; another gives 13.3 s from 0 to 60 mph (97 km/h). The first also gives 160 km/h and 1,200 kg with the driver. Ratios: the overall ones of Saab’s sheet for the American 99 E of 1972, the same engine with injection, divided by the final drive of 4.22; it is a single source, and that the carburettor version had the same gearbox is an estimate. Length 4.34 m; other sources give 4.35 to 4.53, depending on the bumpers. Height 1.44 m, elsewhere 1.45 and, in one source, 1.32. Tracks 1391 mm front and 1403 rear: their mean here. Cd 0.37 in two sources. Estimates: weight distribution, highest and idle engine speed, frontal area, height of the centre of gravity, front overhang (from the 3D model), tyre radius. The freewheel of the 96 is not here: the 99 no longer had it.',
  },
} satisfies CarSource;
