import type { CarSource } from '../source';

/**
 * Buick GNX, 1987: the 547 cars that ASC/McLaren made from the Grand National, not the plain Grand National.
 * 276 hp SAE net (280 metric) at 4400 rpm and 360 lb-ft (488 Nm) at 3000: Wikipedia and supercars.net give Buick's figures.
 * They are known to be understated: "deliberately underrated", really over 300 hp (Ate Up With Motor); about 300 hp and
 * 420 lb-ft (Wikipedia, Over-Drive). The declared figures are the ones simulated.
 * Length 200.6 in, wheelbase 108.1, height 54.6: Over-Drive's fact sheet of the 1987 Regal, Motor Matchup for the GNX.
 * Width 71.6 in: the Regal's (Wikipedia, Over-Drive), without the flared arches; Motor Matchup alone gives 75.5 for the GNX.
 * Treads 58.5 and 57.7 in: the Regal's, Over-Drive only; none was found for the GNX on its 8 in wheels.
 * 3545 lb: Motor Matchup, My Auto World. Automatic 200-4R 2.74/1.57/1.00/0.67: Over-Drive, Motor Matchup, Wikipedia; axle
 * 3.42: Motor Matchup, and Over-Drive for the Grand National.
 * Tyres 245/50 and 255/50 VR16 on 16 x 8 in wheels: Classic Industries, a dealer's listing.
 * 0-60 mph in 4.7 s: Car and Driver, 1987, as many quote it. 124 mph, limited by the electronics: Ate Up With Motor.
 * Cd 0.36 and 53% on the front: Motor Matchup only (a page on the Forza games has 55%).
 * Estimates: front overhang (measured on the 3D model), redline, height of the centre of gravity, frontal area, lift.
 */
export default {
  spec: {
    id: 'buick-gnx', name: 'Buick GNX', year: 1987, category: 'muscle',
    trait: 'Tutta nera, sei cilindri e turbo',
    description: 'La Regal più cattiva, in 547 esemplari: V6 turbo con intercooler, cambio automatico e un ponte posteriore rifatto per scaricare a terra la coppia. Nel 1987 scattava come le supercar. Sul dritto spinge forte fin dai bassi regimi; in curva è larga, morbida e pesante davanti.',
    engine: { desc: 'V6 3,8 turbo', liters: 3.8, kind: 'turbo', position: 'anteriore', cv: 280, cvRpm: 4400, nm: 488, nmRpm: 3000, redline: 5200 },
    massKg: 1608, frontPct: 53,
    dims: { length: 5.095, width: 1.819, height: 1.387, wheelbase: 2.746, track: 1.476, frontOverhang: 1.13, cgHeight: 0.54 },
    tyres: { front: '245/50 VR16', rear: '255/50 VR16', cls: 'radiale70' },
    aero: { cd: 0.36, area: 2.1, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'automatico', ratios: [2.74, 1.57, 1, 0.67], finalDrive: 3.42 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 200, limiter: 200 },
    notes: 'La GNX di ASC/McLaren, non la Grand National di serie. Potenza e coppia sono quelle dichiarate (276 hp, 360 lb-ft), notoriamente prudenti: più fonti parlano di oltre 300 hp reali, e la simulazione usa il dato dichiarato. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; per 0-60 mph (97 km/h) Car and Driver misurò 4,7 s. I 200 km/h sono il limite elettronico. Larghezza (senza i passaruota allargati) e carreggiate sono quelle della Regal. Da una sola fonte: carreggiate, Cx, ripartizione dei pesi e limitatore. Sono stime: sbalzo anteriore (preso dal modello 3D), regime massimo, altezza del baricentro, area frontale e portanza.',
  },
  color: 0xe4e8ee, // black, the only colour it came in: drawn in its light tint
  shape: {
    b: [[0.0, 0.62], [0.0, 0.3], [0.03, 0.2], [0.96, 0.17], [0.985, 0.3], [1.0, 0.36], [0.985, 0.6], [0.7, 0.71], [0.24, 0.7], [0.01, 0.69]],
    c: [[0.68, 0.71], [0.52, 0.98], [0.32, 1.0], [0.235, 0.71]], cw: 0.8,
  },
  en: {
    trait: 'All black, six cylinders and a turbo',
    description: 'The angriest Regal, 547 of them made: a turbocharged, intercooled V6, an automatic gearbox and a rear axle reworked to put the torque down. In 1987 it left the line with the supercars. It pulls hard from low revs on the straights; in corners it is wide, soft and heavy at the front.',
    notes: 'The GNX by ASC/McLaren, not the standard Grand National. Power and torque are the declared ones (276 hp, 360 lb-ft), well known to be cautious: several sources speak of more than 300 real hp, and the simulation uses the declared figure. 0-100: no published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) Car and Driver measured 4.7 s. 200 km/h is the electronic limit. Width (without the flared arches) and tracks are those of the Regal. From a single source: tracks, Cd, weight distribution and the limiter. Estimates: front overhang (taken from the 3D model), redline, height of the centre of gravity, frontal area and lift.',
  },
} satisfies CarSource;
