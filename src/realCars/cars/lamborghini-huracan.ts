import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lamborghini-huracan', name: 'Lamborghini Huracán LP 610-4', year: 2014, category: 'hyper',
    trait: 'V10 aspirato e integrale',
    description: 'V10 aspirato da 8.500 giri dietro i sedili, cambio a doppia frizione e quattro ruote motrici. L’erede della Gallardo: compatta, tesa, tutta spigoli ed esagoni.',
    engine: { desc: 'V10 5,2 aspirato', liters: 5.2, kind: 'aspirato', position: 'centrale', cv: 610, cvRpm: 8250, nm: 560, nmRpm: 6500, redline: 8500 },
    massKg: 1422, massRunKg: 1553, frontPct: 42,
    // front overhang: read on the 3D model, whose wheelbase and length agree with the published ones within 0.2%
    dims: { length: 4.459, width: 1.924, height: 1.165, wheelbase: 2.62, track: 1.644, frontOverhang: 1.07, cgHeight: 0.44 },
    tyres: { front: '245/30 ZR20', rear: '305/30 ZR20', cls: 'sport' },
    // area: the Audi R8 of the same platform has 2.01 m² published, one table gives 1.91 for this car; at 2.0 the top speed is the declared one
    // ClA: the Performante's 349 kg at 310 km/h (0.75) are declared as 750% more than this car's
    aero: { cd: 0.39, area: 2.0, cla: 0.1, aeroFront: 0.42 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    // total ratios: the DL800 gearbox has more than one final drive, and its sheets give each gear with the axle in it
    gearbox: { gears: 7, type: 'doppia frizione', ratios: [13.969, 9.287, 6.746, 5.08, 4.003, 3.171, 2.343], finalDrive: 1 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.2, vmax: 325 },
    notes: 'La prima serie del 2014. 1.422 kg a secco: in simulazione 1.553 kg con i liquidi. Rapporti totali, ponte compreso, del cambio DL800 che usa anche l’Audi R8. Coppia alle ruote anteriori: 30%, da una sola fonte. Regime massimo, area frontale, deportanza, sbalzo anteriore e altezza del baricentro: stima; per il Cx le fonti danno 0,36 o 0,39.',
  },
  color: 0xff7f32, // Arancio Borealis
  shape: {
    b: [[0.0, 0.7], [0.0, 0.3], [0.05, 0.14], [0.96, 0.11], [1.0, 0.2], [0.98, 0.33], [0.84, 0.55], [0.72, 0.66], [0.3, 0.8], [0.03, 0.84]],
    c: [[0.76, 0.64], [0.56, 1.06], [0.44, 1.165], [0.34, 1.13], [0.1, 0.86]], cw: 0.66,
  },
  en: {
    trait: 'Naturally aspirated V10, all-wheel drive',
    description: 'A naturally aspirated V10 revving to 8,500 rpm behind the seats, a dual-clutch gearbox and four driven wheels. The heir to the Gallardo: compact, taut, all edges and hexagons.',
    notes: 'The first series of 2014. 1,422 kg dry: 1,553 kg with fluids in the simulation. Overall ratios, axle included, of the DL800 gearbox, shared with the Audi R8. Torque to the front wheels: 30%, from a single source. Redline, frontal area, downforce, front overhang and centre of gravity height: estimated; for the drag coefficient the sources give 0.36 or 0.39.',
  },
} satisfies CarSource;
