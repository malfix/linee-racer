import type { CarSource } from '../source';

export default {
  spec: {
    id: 'toyota-supra-mk4', name: 'Toyota Supra MK4', year: 1993, category: 'sport',
    trait: 'Motore 2JZ e potenziale elaborazione',
    description: 'Il 2JZ biturbo sequenziale, praticamente indistruttibile. Gran turismo a trazione posteriore: stabile, coppia piena, un po’ pesante nei cambi di direzione.',
    engine: { desc: '6 cilindri in linea 3,0 biturbo 2JZ-GTE', liters: 3.0, kind: 'turbo', position: 'anteriore', cv: 330, cvRpm: 5600, nm: 441, nmRpm: 4800, redline: 6800 },
    massKg: 1565, frontPct: 53,
    dims: { length: 4.52, width: 1.81, height: 1.275, wheelbase: 2.55, track: 1.53, frontOverhang: 1.0, cgHeight: 0.48 },
    tyres: { front: '235/45 ZR17', rear: '255/40 ZR17', cls: 'sport90' },
    aero: { cd: 0.32, area: 1.92, cla: 0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [3.827, 2.36, 1.685, 1.312, 1, 0.793], finalDrive: 3.266 },
    brakes: 'dischi90', aids: { abs: true, tc: true },
    real: { zeroTo100: 5.1, vmax: 250, limiter: 250 },
    notes: 'Versione europea da 330 CV, limitata a 250 km/h.',
  },
  color: 0xff9a3c, // orange
  shape: {
    b: [[0.0, 0.52], [0.0, 0.16], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.34], [0.9, 0.44], [0.68, 0.52], [0.22, 0.56], [0.03, 0.58]],
    c: [[0.68, 0.52], [0.52, 0.95], [0.38, 0.96], [0.2, 0.57]], cw: 0.8,
    wings: [{ x: 0.05, y: 0.76, c: 0.26, s: 1.6 }],
  },
  en: {
    trait: '2JZ engine and tuning potential',
    description: 'The sequential twin-turbo 2JZ, practically indestructible. A rear-wheel-drive grand tourer: stable, plenty of torque, a bit heavy in quick direction changes.',
    notes: 'European version with 330 PS, limited to 250 km/h.',
  },
} satisfies CarSource;
