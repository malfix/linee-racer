import type { CarSource } from '../source';

export default {
  spec: {
    id: 'alfa-romeo-8c', name: 'Alfa Romeo 8C Competizione', year: 2007, category: 'sport',
    trait: 'V8 davanti, cambio dietro',
    description: 'Cinquecento coupé con la carrozzeria in fibra di carbonio e un V8 aspirato da 450 CV; il cambio è al retrotreno. Porta il nome delle 8C degli anni Trenta. I pesi sono divisi quasi a metà e il motore dà il meglio in alto: va tenuto sopra i 5.000 giri.',
    engine: { desc: 'V8 4,7 aspirato', liters: 4.691, kind: 'aspirato', position: 'anteriore', cv: 450, cvRpm: 7000, nm: 480, nmRpm: 4750, redline: 7500, flatPlane: false },
    massKg: 1585, frontPct: 49,
    dims: { length: 4.381, width: 1.894, height: 1.341, wheelbase: 2.646, track: 1.595, frontOverhang: 0.91, cgHeight: 0.48 },
    tyres: { front: '245/35 ZR20', rear: '285/35 ZR20', cls: 'sport' },
    aero: { cd: 0.39, area: 2.1, cla: 0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'robotizzato', shiftTime: 0.2, topKmh: 312 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 4.2, vmax: 292 },
    notes: 'È la coupé di serie del 2007-2009, non il prototipo del 2003 né la Spider. 1.585 kg DIN, 1.660 con il conducente; altre fonti danno da 1.490 a 1.560 kg. Carreggiate pubblicate in due modi (1.610 e 1.580 mm, o 1.591 e 1.589): qui la media. Ripartizione 49/51 dichiarata da Alfa Romeo; altri scrivono 50/50. Da una fonte sola: regime massimo, Cx, tempo di cambiata in modalità Sport, sbalzo anteriore (quello della Spider). Freni: dischi in acciaio, secondo una storia del modello; un’altra fonte scrive carboceramici, che erano di serie sulla Spider. ABS e controllo di trazione di serie: così una scheda tecnica (cars-data.com), nessun documento della casa trovato. Rapporti del cambio e ponte non trovati: ricavati dalla velocità a fondo scala in sesta, stima. Area frontale, deportanza e altezza del baricentro: stima.',
  },
  color: 0xff3b30, // rosso Competizione
  shape: {
    b: [[0.0, 0.5], [0.01, 0.24], [0.05, 0.12], [0.96, 0.1], [0.995, 0.2], [1.0, 0.36], [0.97, 0.48], [0.88, 0.59], [0.74, 0.67], [0.6, 0.7], [0.3, 0.72], [0.1, 0.72], [0.02, 0.66]],
    c: [[0.68, 0.69], [0.54, 0.94], [0.44, 1.0], [0.34, 0.97], [0.1, 0.72]], cw: 0.74,
  },
  en: {
    trait: 'V8 in front, gearbox at the rear',
    description: 'Five hundred coupés with a carbon-fibre body and a naturally aspirated 450 PS V8; the gearbox is at the rear axle. It takes its name from the 8C cars of the 1930s. The weight is split almost in half and the engine is at its best high up: keep it above 5,000 rpm.',
    notes: 'This is the production coupé of 2007-2009, not the 2003 concept car nor the Spider. 1,585 kg DIN, 1,660 with the driver; other sources give 1,490 to 1,560 kg. The tracks are published in two ways (1,610 and 1,580 mm, or 1,591 and 1,589): the mean is used here. 49/51 weight distribution declared by Alfa Romeo; others write 50/50. From one source only: rev limit, Cd, gear change time in Sport mode, front overhang (that of the Spider). Brakes: steel discs, according to a history of the model; another source writes carbon-ceramic ones, which were standard on the Spider. ABS and traction control as standard: so says one data sheet (cars-data.com), no document of the maker was found. Gear ratios and final drive not found: worked out from the speed at the redline in sixth, estimated. Frontal area, downforce and centre of gravity height: estimated.',
  },
} satisfies CarSource;
