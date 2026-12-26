import type { CarSource } from '../source';

export default {
  spec: {
    id: 'honda-nsx', name: 'Honda NSX', year: 1990, category: 'sport',
    trait: 'Equilibrio e motore centrale',
    description: 'La supercar da usare ogni giorno, messa a punto anche da Senna. V6 VTEC centrale, scocca in alluminio: equilibrata e prevedibile al limite.',
    engine: { desc: 'V6 3,0 aspirato VTEC', liters: 3.0, kind: 'aspirato', position: 'centrale', cv: 280, cvRpm: 7300, nm: 294, nmRpm: 5400, redline: 8000 },
    massKg: 1350, frontPct: 42,
    dims: { length: 4.405, width: 1.81, height: 1.17, wheelbase: 2.53, track: 1.52, frontOverhang: 1.06, cgHeight: 0.45 },
    tyres: { front: '205/50 ZR15', rear: '225/50 ZR16', cls: 'sport90' },
    aero: { cd: 0.32, area: 1.78, cla: -0.09 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.071, 1.952, 1.4, 1.033, 0.771], finalDrive: 4.062 },
    brakes: 'dischi90', aids: { abs: true, tc: true },
    real: { zeroTo100: 5.7, vmax: 270 },
    notes: 'Versione giapponese del 1990. L’autobloccante vero è più blando di quello simulato: al massimo 157 Nm.',
  },
  color: 0xff5a4a, // Formula red
  shape: {
    b: [[0.0, 0.56], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.3], [0.78, 0.44], [0.66, 0.48], [0.3, 0.54], [0.02, 0.6]],
    c: [[0.68, 0.47], [0.54, 0.96], [0.42, 0.97], [0.24, 0.56]], cw: 0.76,
    wings: [{ x: 0.03, y: 0.66, c: 0.24, s: 1.7 }],
  },
  en: {
    trait: 'Balance and mid engine',
    description: 'The supercar for every day, with Senna among its testers. Mid-mounted VTEC V6, aluminium monocoque: balanced and predictable at the limit.',
    notes: 'Japanese version of 1990. The real limited-slip differential is milder than the simulated one: 157 Nm at most.',
  },
} satisfies CarSource;
