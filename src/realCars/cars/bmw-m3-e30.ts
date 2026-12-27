import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bmw-m3-e30', name: 'BMW M3 E30', year: 1986, category: 'sport',
    trait: 'Agilità e comportamento prevedibile',
    description: 'Nata per omologare l’auto da turismo: quattro cilindri da corsa, autobloccante, cambio con la prima in basso a sinistra. Poca potenza, ma tutta da usare.',
    engine: { desc: '4 cilindri 2,3 aspirato S14', liters: 2.3, kind: 'aspirato', position: 'anteriore', cv: 200, cvRpm: 6750, nm: 240, nmRpm: 4750, redline: 7250 },
    massKg: 1200, frontPct: 51,
    dims: { length: 4.346, width: 1.68, height: 1.37, wheelbase: 2.562, track: 1.42, frontOverhang: 0.79, cgHeight: 0.5, clearance: 0.146 },
    tyres: { front: '205/55 VR15', rear: '205/55 VR15', cls: 'radiale70' },
    aero: { cd: 0.33, area: 1.9 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.72, 2.4, 1.77, 1.26, 1], finalDrive: 3.25 },
    suspension: { kind: 'frontEngine', front: 62 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 6.7, vmax: 235 },
  },
  color: 0xf2f2f2, // alpine white
  en: {
    trait: 'Agility and predictable handling',
    description: 'Born to homologate the touring car: a racing four-cylinder, limited-slip differential, dog-leg first gear. Little power, but you can use all of it.',
  },
} satisfies CarSource;
