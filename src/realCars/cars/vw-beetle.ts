import type { CarSource } from '../source';

export default {
  spec: {
    id: 'vw-beetle', name: 'Volkswagen Beetle 1500', year: 1967, category: 'classic',
    trait: 'Pochi cavalli, tutti dietro',
    description: 'Il Maggiolino per gli Stati Uniti del 1967: motore 1500 raffreddato ad aria a sbalzo dietro, 44 CV, quattro tamburi. È tra le auto più lente del garage: si va forte solo se non si perde mai velocità.',
    engine: { desc: '4 cilindri boxer 1,5 aspirato', liters: 1.493, kind: 'aspirato', position: 'posteriore', cv: 44, cvRpm: 4200, nm: 100, nmRpm: 2600, redline: 4600, idle: 850 },
    massKg: 805, frontPct: 41,
    dims: { length: 4.07, width: 1.54, height: 1.5, wheelbase: 2.4, track: 1.33, frontOverhang: 0.76, cgHeight: 0.55 },
    tyres: { front: '5.60-15', rear: '5.60-15', cls: 'tele', rFront: 0.326, rRear: 0.326, wFront: 0.142, wRear: 0.142 },
    aero: { cd: 0.48, area: 1.8 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.8, 2.06, 1.26, 0.89], finalDrive: 4.125, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: 23, vmax: 125 },
    maxSteer: 0.6,
    notes: 'Versione americana dell’anno-modello 1967: fari verticali scoperti, ma ancora i paraurti con i tubi e i fanali piccoli. 44 CV e 100 Nm sono DIN; in America si dichiaravano 53 hp e 106 Nm SAE, e i regimi (4.200 e 2.600 giri) sono quelli di questi dati. 0-100 e velocità massima dichiarati dalla casa per il 1500; un’altra fonte dà 25 s. In Europa il 1500 aveva i dischi davanti, qui no. Carreggiate 1,305 davanti e 1,358 dietro: qui la media. Stime: ripartizione dei pesi, altezza del baricentro, regime massimo, raggio delle gomme. I semiassi oscillanti non sono simulati.',
  },
  color: 0x9cc9e8, // Zenith blue, lightened
  shape: {
    b: [[0.0, 0.3], [0.03, 0.2], [0.97, 0.2], [1.0, 0.32], [0.94, 0.42], [0.87, 0.6], [0.68, 0.72], [0.22, 0.74], [0.09, 0.52]],
    c: [[0.68, 0.71], [0.6, 0.94], [0.48, 1.0], [0.36, 0.98], [0.24, 0.85], [0.13, 0.6]], cw: 0.8,
  },
  en: {
    trait: 'Little power, all of it at the back',
    description: 'The 1967 Beetle for the United States: an air-cooled 1.5 hung out behind the axle, 44 hp, drums all round. One of the slowest cars in the garage: the only way to be quick is never to lose speed.',
    notes: 'US version of the 1967 model year: upright bare headlamps, but still the bumpers with tubes and the small tail lamps. 44 CV and 100 Nm are DIN; in America 53 hp and 106 Nm SAE were declared, and the engine speeds (4,200 and 2,600 rpm) are those of these figures. 0-100 and top speed as declared by the maker for the 1500; another source gives 25 s. In Europe the 1500 had front discs, not this one. Tracks 1.305 front and 1.358 rear: their mean here. Estimates: weight distribution, height of the centre of gravity, highest engine speed, tyre radius. The swing axles are not simulated.',
  },
} satisfies CarSource;
