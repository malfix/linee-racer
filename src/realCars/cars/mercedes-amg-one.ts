import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-amg-one', name: 'Mercedes-AMG One', year: 2022, category: 'hyper',
    trait: 'Tecnologia derivata dalla F1',
    description: 'Il V6 turbo ibrido della F1 in un’auto targata: 11.000 giri, quattro motori elettrici, anteriore elettrico. Deportanza da prototipo.',
    engine: { desc: 'V6 1,6 turbo ibrido (F1) + 4 motori elettrici', liters: 1.6, kind: 'ibrido', position: 'centrale', cv: 1063, cvRpm: 10500, nm: 1000, nmRpm: 3000, nmRpmEnd: 7000, redline: 11000, idle: 1280 },
    massKg: 1695, frontPct: 45,
    dims: { length: 4.756, width: 2.01, height: 1.261, wheelbase: 2.72, track: 1.7, frontOverhang: 1.12, cgHeight: 0.42, clearance: 0.082 },
    tyres: { front: '285/35 ZR19', rear: '335/30 ZR20', cls: 'pista' },
    aero: { cd: 0.4, area: 2.1, cla: 2.0, aeroFront: 0.42 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    gearbox: { gears: 7, type: 'robotizzato', topKmh: 360, spread: 4.0 },
    suspension: { kind: 'midSuper' },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.9, vmax: 352, limiter: 352 },
    notes: 'Coppia combinata e deportanza: stima.',
  },
  color: 0xd9dde3,
  en: {
    trait: 'F1-derived technology',
    description: 'The F1 hybrid turbo V6 in a road-legal car: 11,000 rpm, four electric motors, electric front axle. Prototype-level downforce.',
    notes: 'Combined torque and downforce: estimated.',
  },
} satisfies CarSource;
