import type { CarSource } from '../source';

export default {
  spec: {
    id: 'audi-rs6-c5', name: 'Audi RS6 (C5)', year: 2002, category: 'sport',
    trait: 'Berlina biturbo a trazione integrale',
    description: 'Una berlina a quattro porte con un V8 biturbo da 450 CV, trazione quattro e cambio automatico tiptronic. La coppia è piena da 1.950 giri e trova sempre aderenza; i 1.840 kg, più di metà davanti, si sentono in frenata e in ingresso curva.',
    engine: { desc: 'V8 4,2 biturbo (BCY)', liters: 4.2, kind: 'turbo', position: 'anteriore', cv: 450, cvRpm: 5700, nm: 560, nmRpm: 1950, nmRpmEnd: 5500, redline: 6700, flatPlane: false },
    massKg: 1840, frontPct: 58,
    dims: { length: 4.858, width: 1.85, height: 1.425, wheelbase: 2.759, track: 1.583, frontOverhang: 1.02, cgHeight: 0.54 },
    tyres: { front: '255/40 ZR18', rear: '255/40 ZR18', cls: 'sport90' },
    aero: { cd: 0.34, area: 2.2 },
    drive: 'AWD', awdFront: 0.5, diff: 'aperto',
    gearbox: { gears: 5, type: 'automatico', ratios: [3.571, 2.2, 1.505, 1, 0.804], finalDrive: 3.197 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 4.9, vmax: 250, limiter: 250 },
    notes: 'Velocità massima limitata elettronicamente. Rapporti e finale dalla scheda tecnica Audi. Differenziale centrale Torsen; davanti e dietro differenziali aperti, frenati dall’elettronica. Potenza costante fino a 6.400 giri. Distribuzione dei pesi, regime massimo, area frontale, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0xc9d3e0, // Avus silver
  shape: {
    b: [[0.0, 0.42], [0.01, 0.24], [0.04, 0.2], [0.18, 0.13], [0.83, 0.12], [0.99, 0.17], [1.0, 0.4], [0.97, 0.52], [0.9, 0.59], [0.72, 0.65], [0.14, 0.72], [0.03, 0.69]],
    c: [[0.74, 0.65], [0.6, 0.95], [0.46, 1.0], [0.3, 0.96], [0.12, 0.72]], cw: 0.78,
  },
  en: {
    trait: 'Twin-turbo all-wheel-drive saloon',
    description: 'A four-door saloon with a 450 PS twin-turbo V8, quattro all-wheel drive and a tiptronic automatic gearbox. Full torque arrives at 1,950 rpm and always finds grip; the 1,840 kg, more than half of them at the front, are felt under braking and on turn-in.',
    notes: 'Top speed limited electronically. Gear ratios and final drive from the Audi specification sheet. Torsen centre differential; open differentials front and rear, braked by the electronics. Constant power up to 6,400 rpm. Weight distribution, maximum rpm, frontal area, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
