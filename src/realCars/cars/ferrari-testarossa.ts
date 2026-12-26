import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-testarossa', name: 'Ferrari Testarossa', year: 1984, category: 'hyper',
    trait: 'Coppia e velocità di punta',
    description: 'Le lamelle sulle fiancate portano aria ai radiatori davanti alle ruote posteriori: per questo è larga quasi due metri. Il dodici cilindri piatto sta dietro l’abitacolo, con coppia ovunque e tanto peso in alto sul retrotreno: in curva chiede calma.',
    engine: { desc: '12 cilindri boxer 4,9 aspirato (F113)', liters: 4.94, kind: 'aspirato', position: 'centrale', cv: 390, cvRpm: 6300, nm: 490, nmRpm: 4500, redline: 6800 },
    massKg: 1506, massRunKg: 1700, frontPct: 40,
    dims: { length: 4.485, width: 1.976, height: 1.13, wheelbase: 2.55, track: 1.589, frontOverhang: 1.09, cgHeight: 0.48 },
    tyres: { front: '240/45 VR415', rear: '280/45 VR415', cls: 'radiale70' },
    aero: { cd: 0.36, area: 1.85 },
    drive: 'RWD', diff: 'autobloccante',
    // one list has 2.014 for second gear, the others 2.104
    gearbox: { gears: 5, type: 'manuale', ratios: [3.139, 2.104, 1.526, 1.167, 0.875], finalDrive: 3.21 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.8, vmax: 290 },
    notes: 'Versione europea del 1984, gomme Michelin TRX; il disegno ha i due specchietti bassi delle auto successive, non quello alto singolo. 1.506 kg a secco: in simulazione 1.700 kg in ordine di marcia. Regime massimo, area frontale, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0xff3b30,
  shape: {
    b: [[0.0, 0.56], [0.02, 0.24], [0.06, 0.15], [0.97, 0.14], [1.0, 0.2], [0.99, 0.4], [0.86, 0.55], [0.7, 0.64], [0.3, 0.7], [0.02, 0.72], [0.01, 0.5]],
    c: [[0.7, 0.64], [0.52, 0.97], [0.36, 1.0], [0.28, 0.95], [0.08, 0.72]], cw: 0.72,
  },
  en: {
    trait: 'Torque and top speed',
    description: 'The strakes along the sides feed air to the radiators ahead of the rear wheels: that is why it is almost two metres wide. A flat-twelve behind the cabin, torque everywhere and a lot of weight high over the rear axle: in corners it asks for calm.',
    notes: '1984 European version, Michelin TRX tyres; the drawing has the two low mirrors of later cars, not the single high one. 1,506 kg dry: 1,700 kg ready to drive in the simulation. Maximum revs, frontal area, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
