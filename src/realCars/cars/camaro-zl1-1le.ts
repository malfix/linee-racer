import type { CarSource } from '../source';

export default {
  spec: {
    id: 'camaro-zl1-1le', name: 'Chevrolet Camaro ZL1 1LE', year: 2018, category: 'muscle',
    trait: 'Aerodinamica e tenuta',
    description: 'La muscle car pensata per la pista: compressore, ammortizzatori da corsa, ala e gomme semi-slick. Pesante, ma gira forte.',
    engine: { desc: 'V8 6,2 compressore LT4', liters: 6.2, kind: 'compressore', position: 'anteriore', cv: 659, cvRpm: 6400, nm: 881, nmRpm: 3600, redline: 6500 },
    massKg: 1750, frontPct: 54,
    dims: { length: 4.836, width: 1.897, height: 1.349, wheelbase: 2.811, track: 1.61, frontOverhang: 1.03, cgHeight: 0.52, clearance: 0.148 },
    tyres: { front: '305/30 ZR19', rear: '325/30 ZR19', cls: 'pista' },
    aero: { cd: 0.45, area: 2.25, cla: 0.5 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [2.29, 1.61, 1.21, 1, 0.82, 0.68], finalDrive: 3.73 },
    suspension: { kind: 'frontEngine', roll: 1.5 }, ride: 2,
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 4.0, vmax: 306 },
    notes: 'Velocità massima dichiarata: 190 mph (306 km/h); 287 km/h misurati su una pista di 2,7 miglia.',
  },
  color: 0xffd23f,
  en: {
    trait: 'Aerodynamics and grip',
    description: 'The muscle car made for the track: supercharger, racing dampers, wing and semi-slick tyres. Heavy, but quick around a lap.',
    notes: 'Listed top speed: 190 mph (306 km/h); 287 km/h measured on a 2.7-mile runway.',
  },
} satisfies CarSource;
