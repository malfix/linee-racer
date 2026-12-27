import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-550-maranello', name: 'Ferrari 550 Maranello', year: 1996, category: 'sport',
    trait: 'Gran turismo a motore anteriore',
    description: 'Il ritorno della berlinetta Ferrari a dodici cilindri anteriore dopo la Daytona. V12 da 485 CV, cambio manuale al retrotreno e pesi divisi a metà: veloce e stabile, ma con quasi 1.700 kg da fermare.',
    engine: { desc: 'V12 5,5 aspirato (F133 A)', liters: 5.5, kind: 'aspirato', position: 'anteriore', cv: 485, cvRpm: 7000, nm: 568, nmRpm: 5000, redline: 7700 },
    massKg: 1690, frontPct: 50,
    dims: { length: 4.55, width: 1.935, height: 1.277, wheelbase: 2.5, track: 1.61, frontOverhang: 1.03, cgHeight: 0.48, clearance: 0.108 },
    tyres: { front: '255/40 ZR18', rear: '295/35 ZR18', cls: 'sport90' },
    aero: { cd: 0.33, area: 2.05, cla: 0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', ratios: [3.15, 2.18, 1.57, 1.19, 0.94, 0.76], finalDrive: 3.91 },
    suspension: { kind: 'frontEngine' },
    brakes: 'dischi90', aids: { abs: true, tc: true },
    real: { zeroTo100: 4.4, vmax: 320 },
    notes: '1.690 kg DIN, già in ordine di marcia. ASR disinseribile. Area frontale, deportanza, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0xff3b30, // rosso corsa
  en: {
    trait: 'Front-engined grand tourer',
    description: 'The return of the front-engined twelve-cylinder Ferrari berlinetta after the Daytona. A 485 PS V12, a manual gearbox at the rear axle and the weight split in half: fast and stable, but with almost 1,700 kg to stop.',
    notes: '1,690 kg DIN, already ready to drive. Traction control can be switched off. Frontal area, downforce, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
