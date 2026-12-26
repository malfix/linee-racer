import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-911-gt3-rs', name: 'Porsche 911 GT3 RS (992)', year: 2022, category: 'sport',
    trait: 'Precisione in curva',
    description: 'Boxer aspirato da 9.000 giri dietro le ruote posteriori e un’ala più alta del tetto: 860 kg di deportanza a 285 km/h. Trazione eccellente, muso leggero.',
    engine: { desc: '6 cilindri boxer 4,0 aspirato', liters: 4.0, kind: 'aspirato', position: 'posteriore', cv: 525, cvRpm: 8500, nm: 465, nmRpm: 6300, redline: 9000 },
    massKg: 1450, frontPct: 39,
    dims: { length: 4.572, width: 1.9, height: 1.322, wheelbase: 2.457, track: 1.606, frontOverhang: 1.05, cgHeight: 0.45 },
    tyres: { front: '275/35 ZR20', rear: '335/30 ZR21', cls: 'pista' },
    aero: { cd: 0.39, area: 2.21, cla: 2.2, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finalDrive: 4.27 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.2, vmax: 296 },
  },
  color: 0xb6ff4a, // lizard green
  shape: {
    b: [[0.0, 0.42], [0.0, 0.16], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.32], [0.9, 0.4], [0.72, 0.44], [0.62, 0.48], [0.3, 0.5], [0.04, 0.48]],
    c: [[0.62, 0.48], [0.48, 0.92], [0.36, 0.93], [0.1, 0.5]], cw: 0.78,
    wings: [{ x: 0.08, y: 1.0, c: 0.44, s: 1.8 }],
  },
  en: {
    trait: 'Cornering precision',
    description: 'A 9,000 rpm naturally aspirated flat-six behind the rear wheels and a wing higher than the roof: 860 kg of downforce at 285 km/h. Superb traction, light nose.',
  },
} satisfies CarSource;
