import type { CarSource } from '../source';

/**
 * Willys MB of the Second World War, not the civil CJ-2A: the 3D model has small lamps inside a stamped
 * grille of many slots, no tailgate, the spare wheel and the fuel can on the back.
 * TM 9-803, the U.S. War Department's manual of 22 February 1944 for the MB and the Ford GPW: 134.2 cu in, 54 hp net at 4000,
 * 95 lb-ft, gearbox 2.665 / 1.564 / 1, transfer box 1 and 1.97, axles 4.88, 80 in wheelbase, 132.25 x 62 in, tracks 49 in,
 * height 69.75 in with the hood up and 52 in with everything folded, 2453 lb with fuel and water, 6.00-16 tyres,
 * 65 mph in top gear (24 and 41 in the others).
 * Motor Sport, September 1945 ('The Truth about the Jeep'): 63 in to the top of the windscreen, 4000 rpm the highest engine
 * speed, same axle, transfer box, length, width and 65 mph; tracks 48.25 in, 2315 lb ready for the road, 60 bhp at 4000 and
 * 105 lb-ft at 2000 (gross figures, as in Wikipedia and in many tables). It measured no acceleration.
 */
export default {
  spec: {
    id: 'jeep-willys', name: 'Willys MB Jeep', year: 1943, category: 'rally',
    trait: 'La Jeep della guerra',
    description: 'Lamiere piatte, parabrezza che si abbatte sul cofano, nessuna porta e la ruota di scorta appesa dietro: la capostipite delle fuoristrada moderne. Con 55 CV e tre marce arriva a 105 km/h. Le quattro ruote motrici servono sullo sterrato: su asfalto spinge solo il retrotreno.',
    engine: { desc: '4 cilindri 2,2 aspirato', liters: 2.199, kind: 'aspirato', position: 'anteriore', cv: 55, cvRpm: 4000, nm: 129, nmRpm: 2000, redline: 4000, idle: 600 },
    massKg: 1113, frontPct: 47,
    // height: to the top of the raised windscreen, as the car is drawn and driven
    dims: { length: 3.359, width: 1.575, height: 1.6, wheelbase: 2.032, track: 1.245, frontOverhang: 0.53, cgHeight: 0.62 },
    tyres: { front: '6.00-16', rear: '6.00-16', cls: 'tassellate', rFront: 0.352, rRear: 0.352, wFront: 0.155, wRear: 0.155 },
    aero: { cd: 0.7, area: 2 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 3, type: 'manuale', ratios: [2.665, 1.564, 1], finalDrive: 4.88, shiftTime: 0.4 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 105 },
    ride: 1.7,
    notes: 'È la Willys MB della Seconda guerra mondiale, non la CJ civile del dopoguerra. Quasi tutti i dati sono del manuale TM 9-803 del 1944, che vale per la MB e per la Ford GPW, identica. La trazione anteriore si innesta a mano e non c’è un differenziale centrale: su asfalto le ruote si contrasterebbero nelle curve, quindi qui è simulata come si guida su strada, con la sola trazione posteriore e le marce alte. Potenza e coppia sono nette: 54 hp a 4.000 giri (55 CV) e 95 lb ft (129 Nm); altre fonti danno i valori lordi, 60 hp e 105 lb ft a 2.000 giri, ed è da questi che viene il regime di coppia. Rapporti, ponte e misure sono quelli del manuale; la rivista Motor Sport del 1945 conferma ponte, lunghezza, larghezza e 105 km/h (65 miglia orarie). Peso: 1.113 kg con acqua e benzina secondo il manuale, 1.050 kg secondo Motor Sport. Carreggiata: 1.245 mm, contro i 1.226 di Motor Sport. Altezza: 1,60 m fino al bordo del parabrezza alzato, dalla sola Motor Sport; il manuale dà 1,77 m con la capote e 1,32 m con tutto abbassato. Il regime massimo di 4.000 giri viene dalla stessa rivista, il minimo dal manuale. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino. L’anno 1943 è uno di quelli di produzione (1941-1945). Stime: ripartizione dei pesi, altezza del baricentro, sbalzo anteriore, Cx, area frontale, raggio e larghezza delle gomme, mescola, tempo di cambiata, frequenza delle sospensioni.',
  },
  color: 0xb9c46a, // olive drab, brightened
  shape: {
    b: [[0.06, 0.6], [0.06, 0.31], [0.9, 0.29], [0.9, 0.64], [0.6, 0.65], [0.57, 0.65], [0.56, 0.44], [0.42, 0.44], [0.37, 0.56], [0.31, 0.61]],
    bw: 1.42,
    parts: [
      { p: [[0.585, 0.65], [0.6, 0.65], [0.54, 1], [0.525, 1]], w: 1.13 },
      { p: [[0, 0.4], [0.05, 0.4], [0.05, 0.82], [0, 0.82]], w: 0.72 },
      { p: [[0.94, 0.27], [1, 0.27], [1, 0.36], [0.94, 0.36]], w: 1.2 },
      { p: [[0.36, 0.45], [0.44, 0.45], [0.43, 0.94], [0.37, 0.94]], w: 0.35 },
    ],
  },
  en: {
    trait: 'The wartime Jeep',
    description: 'Flat sheet metal, a windscreen that folds onto the bonnet, no doors and the spare wheel hung on the back: the forebear of the modern off-roader. With 55 PS and three gears it reaches 105 km/h. Four-wheel drive is for dirt: on tarmac only the rear axle pushes.',
    notes: 'It is the Willys MB of the Second World War, not the civilian CJ of the years after it. Nearly all the figures are from the manual TM 9-803 of 1944, which covers the MB and the identical Ford GPW. The front axle is engaged by hand and there is no centre differential: on tarmac the wheels would fight each other in bends, so it is simulated as it is driven on the road, with rear-wheel drive only and the high range. Power and torque are net: 54 hp at 4,000 rpm (55 PS) and 95 lb ft (129 Nm); other sources give the gross ones, 60 hp and 105 lb ft at 2,000 rpm, and the torque’s engine speed is taken from these. Ratios, axle and dimensions are those of the manual; the magazine Motor Sport of 1945 confirms axle, length, width and 105 km/h (65 mph). Weight: 1,113 kg with water and fuel according to the manual, 1,050 kg according to Motor Sport. Track: 1,245 mm, against 1,226 in Motor Sport. Height: 1.60 m to the top of the raised windscreen, from Motor Sport alone; the manual gives 1.77 m with the hood up and 1.32 m with everything folded. The highest engine speed of 4,000 rpm comes from the same magazine, the idle speed from the manual. 0-100: no published figure was found, and the card shows a dash. The year 1943 is one of those of production (1941-1945). Estimates: weight distribution, height of the centre of gravity, front overhang, drag coefficient, frontal area, radius and width of the tyres, tyre compound, shift time, suspension frequency.',
  },
} satisfies CarSource;
