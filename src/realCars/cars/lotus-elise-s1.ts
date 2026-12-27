import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lotus-elise-s1', name: 'Lotus Elise S1', year: 1996, category: 'sport',
    trait: 'Leggerezza estrema',
    description: 'Telaio in alluminio incollato, 725 kg, 120 CV. Sterzo senza servo e niente aiuti: lentissima sui rettilinei, ma nelle curve strette è difficile starle dietro.',
    engine: { desc: '4 cilindri 1,8 aspirato Rover K', liters: 1.8, kind: 'aspirato', position: 'centrale', cv: 120, cvRpm: 5500, nm: 165, nmRpm: 3000, redline: 7000 },
    massKg: 725, frontPct: 39,
    dims: { length: 3.726, width: 1.701, height: 1.148, wheelbase: 2.3, track: 1.449, frontOverhang: 0.746, cgHeight: 0.45, clearance: 0.166 },
    tyres: { front: '185/55 R15', rear: '205/50 R16', cls: 'sport90' },
    aero: { cd: 0.36, area: 1.65 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.167, 1.842, 1.307, 1.033, 0.765], finalDrive: 3.938 },
    suspension: { kind: 'midSport' },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.9, vmax: 202 },
    notes: 'CdA 0,59 m² pubblicato da Autocar nel 1996; area frontale: stima.',
  },
  color: 0xffd23f,
  en: {
    trait: 'Extreme lightness',
    description: 'Bonded aluminium chassis, 725 kg, 120 PS. Unassisted steering and no aids: very slow on the straights, but hard to keep up with in tight corners.',
    notes: 'CdA of 0.59 m² published by Autocar in 1996; frontal area: estimated.',
  },
} satisfies CarSource;
