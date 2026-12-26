import type { CarSource } from '../source';

export default {
  spec: {
    id: 'rimac-nevera', name: 'Rimac Nevera', year: 2021, category: 'hyper',
    trait: 'Accelerazione elettrica',
    description: 'Quattro motori elettrici, uno per ruota, 1.914 CV e 2.360 Nm. Spinta istantanea e torque vectoring; le batterie la rendono la più pesante della categoria.',
    engine: { desc: '4 motori elettrici', liters: 0, kind: 'elettrico', position: 'centrale', cv: 1914, cvRpm: 16000, nm: 2360, nmRpm: 0, redline: 16000 },
    massKg: 2300, frontPct: 48,
    dims: { length: 4.75, width: 1.986, height: 1.208, wheelbase: 2.745, track: 1.7, frontOverhang: 1.05, cgHeight: 0.42 },
    tyres: { front: '275/35 R20', rear: '315/35 R20', cls: 'sport' },
    aero: { cd: 0.3, area: 2.05, cla: 0.3 },
    drive: 'AWD', awdFront: 0.32, diff: 'aperto',
    gearbox: { gears: 1, type: 'monomarcia', topKmh: 412 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 1.97, vmax: 412 },
    notes: 'Nessun differenziale: ogni ruota ha il suo motore, ma il torque vectoring non è simulato. Motori anteriori circa 2 × 220 kW su 1.408 kW: un terzo della spinta davanti. 0-100 km/h 1,97 s (1,85 s è lo 0-60 mph).',
  },
  color: 0x7fb3ff,
  shape: {
    b: [[0.0, 0.5], [0.0, 0.18], [0.04, 0.1], [0.96, 0.1], [1.0, 0.2], [0.99, 0.34], [0.82, 0.46], [0.66, 0.5], [0.2, 0.54], [0.02, 0.56]],
    c: [[0.66, 0.5], [0.5, 0.96], [0.36, 0.97], [0.08, 0.56]], cw: 0.72,
    wings: [{ x: 0.03, y: 0.6, c: 0.24, s: 1.6 }],
  },
  en: {
    trait: 'Electric acceleration',
    description: 'Four electric motors, one per wheel, 1,914 PS and 2,360 Nm. Instant thrust and torque vectoring; the batteries make it the heaviest of its class.',
    notes: 'No differential: every wheel has its own motor, but torque vectoring is not simulated. Front motors about 2 × 220 kW of 1,408 kW: a third of the thrust at the front. 0-100 km/h 1.97 s (1.85 s is the 0-60 mph time).',
  },
} satisfies CarSource;
