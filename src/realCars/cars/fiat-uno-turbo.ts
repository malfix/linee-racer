import type { CarSource } from '../source';

export default {
  spec: {
    id: 'fiat-uno-turbo', name: 'Fiat Uno Turbo i.e.', year: 1989, category: 'classic',
    trait: 'Poco peso, turbo e trazione anteriore',
    description: 'La seconda serie della Uno cattiva: 1,4 turbo da 118 CV in 925 kg, paraurti neri con il filo rosso. Sotto i 3.000 giri dorme, poi il turbo arriva tutto insieme e le ruote davanti pattinano.',
    engine: { desc: '4 cilindri 1,4 turbo', liters: 1.4, kind: 'turbo', position: 'anteriore', cv: 118, cvRpm: 6000, nm: 165, nmRpm: 3500, redline: 6500 },
    massKg: 925, frontPct: 63,
    dims: { length: 3.689, width: 1.562, height: 1.405, wheelbase: 2.362, track: 1.328, frontOverhang: 0.75, cgHeight: 0.53 },
    tyres: { front: '175/60 HR13', rear: '175/60 HR13', cls: 'radiale70' },
    aero: { cd: 0.32, area: 1.8 },
    drive: 'FWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.909, 2.267, 1.44, 1.029, 0.875], finalDrive: 3.352 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 7.7, vmax: 204 },
    notes: 'Seconda serie, motore 146 A8.000 da 1.372 cm³, senza catalizzatore. Misure, carreggiate (1351 e 1306 mm, qui la media), peso DIN senza conducente, Cx e prestazioni sono pubblicati; rapporti e finale da una scheda della versione venduta in Giappone, con lo stesso motore. L’antibloccaggio Antiskid era a richiesta: qui non c’è. Sbalzo anteriore (dal modello 3D), distribuzione dei pesi, regime massimo, area frontale e altezza del baricentro: stima.',
  },
  color: 0xff5a4a,
  shape: {
    b: [[0.0, 0.42], [0.0, 0.16], [0.04, 0.13], [0.97, 0.13], [1.0, 0.2], [1.0, 0.42], [0.98, 0.5], [0.66, 0.66], [0.05, 0.66], [0.02, 0.46]],
    c: [[0.66, 0.66], [0.49, 0.97], [0.3, 1.0], [0.1, 0.97], [0.05, 0.66]], cw: 0.86,
  },
  en: {
    trait: 'Low weight, turbo and front-wheel drive',
    description: 'The second series of the wicked Uno: a 118 PS 1.4 turbo in 925 kg, black bumpers with a red pinstripe. Asleep below 3,000 rpm, then the turbo comes in all at once and the front wheels spin.',
    notes: 'Second series, 1,372 cc 146 A8.000 engine without a catalytic converter. Dimensions, tracks (1351 and 1306 mm, the mean is used here), DIN weight without the driver, Cd and performance are published; gear ratios and final drive from a data sheet of the version sold in Japan, with the same engine. The Antiskid anti-lock brakes were an option: not fitted here. Front overhang (from the 3D model), weight distribution, maximum rpm, frontal area and centre of gravity height: estimated.',
  },
} satisfies CarSource;
