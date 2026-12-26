import type { CarSource } from '../source';

export default {
  spec: {
    id: 'subaru-impreza-22b', name: 'Subaru Impreza 22B STI', year: 1998, category: 'rally',
    trait: 'Trazione integrale',
    description: '400 esemplari per celebrare i titoli mondiali rally: boxer turbo, carreggiate allargate, ala regolabile. Integrale permanente, sempre composta.',
    engine: { desc: '4 cilindri boxer 2,2 turbo', liters: 2.2, kind: 'turbo', position: 'anteriore', cv: 280, cvRpm: 6000, nm: 363, nmRpm: 3200, nmRpmEnd: 4400, redline: 7900 },
    massKg: 1270, frontPct: 59,
    dims: { length: 4.365, width: 1.77, height: 1.39, wheelbase: 2.52, track: 1.49, frontOverhang: 0.92, cgHeight: 0.52 },
    tyres: { front: '235/40 ZR17', rear: '235/40 ZR17', cls: 'sport90' },
    aero: { cd: 0.38, area: 2.0, cla: 0.15 },
    drive: 'AWD', awdFront: 0.35, diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.083, 2.062, 1.545, 1.151, 0.825], finalDrive: 4.444 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.0, vmax: 248 },
    notes: 'Senza il limitatore giapponese a 180 km/h.',
  },
  color: 0x6f9bff, // WRC blue
  shape: {
    b: [[0.0, 0.46], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.18], [1.0, 0.42], [0.96, 0.48], [0.68, 0.54], [0.2, 0.56], [0.02, 0.56]],
    c: [[0.68, 0.54], [0.56, 0.92], [0.34, 0.93], [0.2, 0.56]], cw: 0.82,
    parts: [{ p: [[0.76, 0.53], [0.86, 0.51], [0.83, 0.58], [0.77, 0.58]], w: 0.5 }],
    wings: [{ x: 0.05, y: 0.74, c: 0.3, s: 1.5 }],
  },
  en: {
    trait: 'All-wheel drive',
    description: '400 made to celebrate the world rally titles: turbo flat-four, widened tracks, adjustable wing. Permanent all-wheel drive, always composed.',
    notes: 'Without the Japanese 180 km/h limiter.',
  },
} satisfies CarSource;
