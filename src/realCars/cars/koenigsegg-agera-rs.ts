import type { CarSource } from '../source';

export default {
  spec: {
    id: 'koenigsegg-agera-rs', name: 'Koenigsegg Agera RS', year: 2015, category: 'hyper',
    trait: 'Accelerazione e velocità',
    description: 'Record di velocità per auto di serie nel 2017: 447 km/h di media, con il motore opzionale da 1 MW. V8 biturbo, trazione posteriore, carbonio ovunque: tantissima potenza su due sole ruote.',
    engine: { desc: 'V8 5,0 biturbo', liters: 5.0, kind: 'turbo', position: 'centrale', cv: 1176, cvRpm: 7800, nm: 1280, nmRpm: 4100, redline: 8250 },
    massKg: 1395, frontPct: 44,
    dims: { length: 4.293, width: 2.05, height: 1.12, wheelbase: 2.662, track: 1.68, frontOverhang: 0.885, cgHeight: 0.42, clearance: 0.096 },
    tyres: { front: '265/35 ZR19', rear: '345/30 ZR20', cls: 'pista' },
    aero: { cd: 0.37, area: 1.87, cla: 1.61, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 7, type: 'doppia frizione', topKmh: 460, spread: 4.0 },
    suspension: { kind: 'midSuper' },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.0, vmax: 447 },
    notes: '1.295 kg a secco, 1.395 kg in ordine di marcia. Deportanza dichiarata 485 kg a 250 km/h. I 447 km/h sono dell’auto con il motore da 1.360 CV, non di questa da 1.176; lo 0-100 è dichiarato con 960 hp.',
  },
  color: 0x8fd3ff,
  en: {
    trait: 'Acceleration and speed',
    description: 'Production car speed record in 2017: 447 km/h average, with the optional 1 MW engine. Twin-turbo V8, rear-wheel drive, carbon everywhere: an enormous amount of power on just two wheels.',
    notes: '1,295 kg dry, 1,395 kg ready to drive. Claimed downforce 485 kg at 250 km/h. The 447 km/h belong to the car with the 1,360 PS engine, not to this one with 1,176; the 0-100 is claimed with 960 hp.',
  },
} satisfies CarSource;
