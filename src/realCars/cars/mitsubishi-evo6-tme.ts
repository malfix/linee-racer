import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mitsubishi-evo6-tme', name: 'Mitsubishi Lancer Evolution VI T.M.E.', year: 2000, category: 'rally',
    trait: 'Trazione e precisione',
    description: 'Dedicata a Tommi Mäkinen: turbo a risposta rapida, integrale con AYC che ripartisce la coppia tra le ruote posteriori. Precisa e facile da far girare.',
    engine: { desc: '4 cilindri 2,0 turbo 4G63T', liters: 2.0, kind: 'turbo', position: 'anteriore', cv: 280, cvRpm: 6500, nm: 373, nmRpm: 2750, nmRpmEnd: 4500, redline: 7500 },
    massKg: 1360, frontPct: 59,
    dims: { length: 4.35, width: 1.77, height: 1.405, wheelbase: 2.51, track: 1.51, frontOverhang: 0.93, cgHeight: 0.54 },
    tyres: { front: '225/45 ZR17', rear: '225/45 ZR17', cls: 'sport90' },
    aero: { cd: 0.38, area: 2.05, cla: 0.15 },
    drive: 'AWD', awdFront: 0.5, diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [2.785, 1.95, 1.407, 1.031, 0.761], finalDrive: 4.529 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 4.6, vmax: 241 },
    notes: 'Senza il limitatore giapponese a 180 km/h.',
  },
  color: 0xff5a4a,
  shape: {
    b: [[0.0, 0.42], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.42], [0.96, 0.48], [0.7, 0.52], [0.22, 0.54], [0.02, 0.54]],
    c: [[0.7, 0.52], [0.56, 0.95], [0.32, 0.96], [0.18, 0.54]], cw: 0.84,
    wings: [{ x: 0.05, y: 0.72, c: 0.3, s: 1.5 }],
  },
  en: {
    trait: 'Traction and precision',
    description: 'Dedicated to Tommi Mäkinen: quick-response turbo, all-wheel drive with AYC splitting the torque between the rear wheels. Precise and easy to rotate.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
} satisfies CarSource;
