import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-348-tb', name: 'Ferrari 348 TB', year: 1989, category: 'sport',
    trait: 'Motore centrale e reazioni rapide',
    description: 'V8 longitudinale e cambio trasversale, montati bassi dietro l’abitacolo: il baricentro scende rispetto alla 328. Le lamelle sulle fiancate portano aria ai radiatori, il motore canta fino a 7.500 giri. Passo corto: se alzi il piede in curva, il posteriore si muove.',
    engine: { desc: 'V8 3,4 aspirato (F119)', liters: 3.4, kind: 'aspirato', position: 'centrale', cv: 300, cvRpm: 7200, nm: 324, nmRpm: 4200, redline: 7500 },
    massKg: 1393, massRunKg: 1500, frontPct: 41,
    dims: { length: 4.23, width: 1.894, height: 1.17, wheelbase: 2.45, track: 1.54, frontOverhang: 1.03, cgHeight: 0.46 },
    tyres: { front: '215/50 ZR17', rear: '255/45 ZR17', cls: 'sport90' },
    aero: { cd: 0.32, area: 1.83 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.21, 2.11, 1.46, 1.09, 0.86], finalDrive: 3.56 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 5.6, vmax: 275 },
    notes: 'Versione europea del 1989. 1.393 kg a secco: in simulazione 1.500 kg in ordine di marcia. Alcune fonti danno 255/50 per le gomme posteriori. Differenziale autobloccante, Cx, ripartizione dei pesi, area frontale, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0xff3b30,
  shape: {
    b: [[0.0, 0.5], [0.01, 0.24], [0.05, 0.16], [0.97, 0.15], [1.0, 0.2], [0.99, 0.42], [0.86, 0.55], [0.7, 0.62], [0.3, 0.67], [0.02, 0.71], [0.01, 0.55]],
    c: [[0.7, 0.62], [0.53, 0.97], [0.38, 1.0], [0.29, 0.94], [0.08, 0.71]], cw: 0.74,
  },
  en: {
    trait: 'Mid engine and quick reactions',
    description: 'A V8 set lengthways with a transverse gearbox, mounted low behind the cabin: the centre of gravity is lower than in the 328. The strakes along the sides feed air to the radiators, and the engine sings up to 7,500 rpm. Short wheelbase: lift off in a corner and the rear moves.',
    notes: '1989 European version. 1,393 kg dry: 1,500 kg ready to drive in the simulation. Some sources give 255/50 for the rear tyres. Limited-slip differential, drag coefficient, weight distribution, frontal area, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
