import type { CarSource } from '../source';

export default {
  spec: {
    id: 'jaguar-e-type', name: 'Jaguar E-Type Series 1', year: 1961, category: 'classic',
    trait: 'Eleganza e velocità',
    description: 'Si racconta che per Enzo Ferrari fosse “l’auto più bella del mondo”. Sei cilindri XK, freni a disco e sospensioni indipendenti dietro: modernissima nel 1961, su gomme del 1961.',
    engine: { desc: '6 cilindri in linea 3,8 aspirato XK', liters: 3.8, kind: 'aspirato', position: 'anteriore', cv: 265, cvRpm: 5500, nm: 353, nmRpm: 4000, redline: 6000, gross: true },
    massKg: 1230, frontPct: 50,
    // front overhang measured on five photographs, from the wheels: the tail is the long end
    dims: { length: 4.453, width: 1.657, height: 1.22, wheelbase: 2.438, track: 1.27, frontOverhang: 0.82, cgHeight: 0.48 },
    tyres: { front: 'Dunlop 6.40-15', rear: 'Dunlop 6.40-15', cls: 'tele', rFront: 0.33, rRear: 0.33, wFront: 0.165, wRear: 0.165 },
    aero: { cd: 0.44, area: 1.75, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    // the standard 3.31 axle (Motor Sport, April 1961)
    gearbox: { gears: 4, type: 'manuale', ratios: [3.377, 1.86, 1.283, 1], finalDrive: 3.31, shiftTime: 0.35 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 7.0, vmax: 241 },
    notes: 'Potenza SAE lorda. Ponte 3,31 di serie: a 6.000 giri in quarta sono circa 225 km/h.',
  },
  color: 0x7fd36a, // British racing green, lightened
  shape: {
    b: [[0.0, 0.42], [0.0, 0.2], [0.04, 0.12], [0.96, 0.12], [1.0, 0.24], [0.98, 0.38], [0.82, 0.48], [0.6, 0.54], [0.42, 0.56], [0.14, 0.58], [0.02, 0.52]],
    c: [[0.44, 0.56], [0.36, 0.96], [0.24, 0.97], [0.05, 0.52]], cw: 0.76,
  },
  en: {
    trait: 'Elegance and speed',
    description: 'Enzo Ferrari is said to have called it “the most beautiful car in the world”. XK six-cylinder, disc brakes and independent rear suspension: very modern in 1961, on 1961 tyres.',
    notes: 'Gross SAE power. Standard 3.31 axle: 6,000 rpm in fourth is about 225 km/h.',
  },
} satisfies CarSource;
