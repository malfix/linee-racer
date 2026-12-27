import type { CarSource } from '../source';

export default {
  spec: {
    id: 'aston-martin-db5', name: 'Aston Martin DB5', year: 1964, category: 'classic',
    trait: 'Gran turismo inglese',
    description: 'Carrozzeria in alluminio Superleggera disegnata dalla Touring di Milano, sei cilindri bialbero da quattro litri e cambio ZF a cinque marce. Dal 1964 è anche una delle auto più famose del cinema.',
    engine: { desc: '6 cilindri in linea 4,0 bialbero', liters: 4.0, kind: 'aspirato', position: 'anteriore', cv: 282, cvRpm: 5500, nm: 390, nmRpm: 3850, redline: 6000, gross: true },
    // kerb weight of two tables; another gives 1502
    massKg: 1465, frontPct: 51,
    // front overhang measured on the 3D model fitted to these sizes, bumper included; height: 1.34 and 1.346 in two tables, 1.321 in two others. Track 1.372 front, 1.359 rear.
    dims: { length: 4.57, width: 1.68, height: 1.34, wheelbase: 2.489, track: 1.366, frontOverhang: 0.74, cgHeight: 0.52 },
    tyres: { front: 'Avon Turbospeed 6.70-15', rear: 'Avon Turbospeed 6.70-15', cls: 'tele', rFront: 0.345, rRear: 0.345, wFront: 0.17, wRear: 0.17 },
    aero: { cd: 0.42, area: 1.88 },
    drive: 'RWD', diff: 'aperto',
    // the ZF box, standard from chassis 1340, with its 3.77 axle (3.54 and 3.31 were options)
    gearbox: { gears: 5, type: 'manuale', ratios: [2.73, 1.76, 1.23, 1, 0.83], finalDrive: 3.77, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    // 8.0 s from one table; Autocar in 1964 took 8.1 s to 60 mph (97 km/h) and saw over 140 mph; 145 mph is the top speed most often given
    real: { zeroTo100: 8.0, vmax: 233 },
    notes: 'Motore di serie, non il Vantage. Potenza e coppia dichiarate lorde (la potenza netta pubblicata è 210 bhp). Cambio ZF a cinque marce e ponte 3,77. Stime: ripartizione dei pesi, altezza del baricentro, Cx e area frontale, zona rossa a 6.000 giri, raggio delle gomme, sbalzo anteriore misurato sul modello 3D. Il differenziale autobloccante era a richiesta: qui è aperto.',
  },
  color: 0xc9d6e2, // Silver Birch
  shape: {
    b: [[0.0, 0.4], [0.0, 0.26], [0.04, 0.16], [0.96, 0.16], [1.0, 0.3], [0.99, 0.46], [0.94, 0.56], [0.6, 0.66], [0.3, 0.66], [0.08, 0.6], [0.01, 0.52]],
    c: [[0.61, 0.66], [0.5, 0.97], [0.4, 1.0], [0.3, 0.95], [0.13, 0.62]], cw: 0.76,
  },
  en: {
    trait: 'British grand tourer',
    description: 'Superleggera aluminium bodywork styled by Touring of Milan, a four-litre twin-cam straight six and a five-speed ZF gearbox. Since 1964 it has also been one of the most famous cars in cinema.',
    notes: 'Standard engine, not the Vantage. Power and torque as declared, gross (the published net power is 210 bhp). Five-speed ZF gearbox and 3.77 axle. Estimates: weight distribution, height of the centre of gravity, Cd and frontal area, redline at 6,000 rpm, tyre radius, front overhang measured on the 3D model. The limited-slip differential was an option: here it is open.',
  },
} satisfies CarSource;
