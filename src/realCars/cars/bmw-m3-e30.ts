import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bmw-m3-e30', name: 'BMW M3 E30', year: 1986, category: 'sport',
    trait: 'Agilità e comportamento prevedibile',
    description: 'Nata per omologare l’auto da turismo: quattro cilindri da corsa, autobloccante, cambio con la prima in basso a sinistra. Poca potenza, ma tutta da usare.',
    engine: { desc: '4 cilindri 2,3 aspirato S14', liters: 2.3, kind: 'aspirato', position: 'anteriore', cv: 200, cvRpm: 6750, nm: 240, nmRpm: 4750, redline: 7250 },
    massKg: 1200, frontPct: 51,
    dims: { length: 4.346, width: 1.68, height: 1.37, wheelbase: 2.562, track: 1.42, frontOverhang: 0.88, cgHeight: 0.5 },
    tyres: { front: '205/55 VR15', rear: '205/55 VR15', cls: 'radiale70' },
    aero: { cd: 0.33, area: 1.9 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.72, 2.4, 1.77, 1.26, 1], finalDrive: 3.25 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 6.7, vmax: 235 },
  },
  color: 0xf2f2f2, // alpine white
  shape: {
    b: [[0.0, 0.42], [0.0, 0.14], [0.03, 0.1], [0.97, 0.1], [1.0, 0.16], [1.0, 0.42], [0.97, 0.48], [0.72, 0.52], [0.22, 0.56], [0.03, 0.58]],
    c: [[0.72, 0.52], [0.6, 0.95], [0.32, 0.96], [0.2, 0.56]], cw: 0.86,
    wings: [{ x: 0.04, y: 0.62, c: 0.2, s: 1.45 }],
  },
  en: {
    trait: 'Agility and predictable handling',
    description: 'Born to homologate the touring car: a racing four-cylinder, limited-slip differential, dog-leg first gear. Little power, but you can use all of it.',
  },
} satisfies CarSource;
