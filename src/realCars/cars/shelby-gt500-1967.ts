import type { CarSource } from '../source';

export default {
  spec: {
    id: 'shelby-gt500-1967', name: 'Shelby Mustang GT500', year: 1967, category: 'muscle',
    trait: 'Potenza e coppia',
    description: 'Il 428 Police Interceptor nella Mustang fastback. Coppia enorme, gomme del 1967, freni posteriori a tamburo e sterzo lento: veloce dritta, un’impresa in curva.',
    engine: { desc: 'V8 7,0 aspirato (428)', liters: 7.0, kind: 'aspirato', position: 'anteriore', cv: 355, cvRpm: 5400, nm: 569, nmRpm: 3200, redline: 5800, gross: true },
    massKg: 1529, massRunKg: 1600, frontPct: 57,
    dims: { length: 4.74, width: 1.801, height: 1.303, wheelbase: 2.743, track: 1.47, frontOverhang: 1.08, cgHeight: 0.55 },
    tyres: { front: 'E70-15', rear: 'E70-15', cls: 'tele', rFront: 0.325, rRear: 0.325, wFront: 0.2, wRear: 0.2 },
    aero: { cd: 0.45, area: 2.0, cla: -0.1, aeroFront: 0.6 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.32, 1.69, 1.29, 1], topKmh: 215, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 6.5, vmax: 212 },
    maxSteer: 0.5,
    notes: 'Potenza SAE lorda (circa 300 CV netti). Peso misurato dalla stampa d’epoca ~1.600 kg.',
  },
  color: 0xd9dde3,
  shape: {
    b: [[0.0, 0.58], [0.0, 0.16], [0.03, 0.12], [0.97, 0.12], [1.0, 0.2], [1.0, 0.46], [0.96, 0.54], [0.62, 0.56], [0.1, 0.58], [0.02, 0.62]],
    c: [[0.62, 0.56], [0.52, 0.95], [0.38, 0.96], [0.08, 0.6]], cw: 0.82,
    parts: [{ p: [[0.74, 0.55], [0.88, 0.55], [0.86, 0.61], [0.76, 0.61]], w: 0.5 }],
  },
  en: {
    trait: 'Power and torque',
    description: 'The 428 Police Interceptor in the fastback Mustang. Huge torque, 1967 tyres, rear drum brakes and slow steering: fast in a straight line, a challenge in corners.',
    notes: 'Gross SAE power (about 300 PS net). Weight measured by the press of the time ~1,600 kg.',
  },
} satisfies CarSource;
