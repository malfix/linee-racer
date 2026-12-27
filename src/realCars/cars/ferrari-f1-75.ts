import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-f1-75', name: 'Ferrari F1-75', year: 2022, category: 'formula',
    trait: 'Effetto suolo e potenza ibrida',
    description: 'La Ferrari del ritorno all’effetto suolo: quattro vittorie e dodici pole nel 2022. Circa 1.000 CV tra V6 turbo e motore elettrico, tantissima deportanza, ma 798 kg da spostare nelle curve lente.',
    engine: { desc: 'V6 1,6 turbo ibrido (Tipo 066/7)', liters: 1.6, kind: 'ibrido', position: 'centrale', cv: 1000, cvRpm: 12000, nm: 700, nmRpm: 8500, nmRpmEnd: 10000, redline: 12500, idle: 4000 },
    massKg: 798, driverIncluded: true, frontPct: 45,
    dims: { length: 5.6, width: 2.0, height: 1.05, wheelbase: 3.6, track: 1.65, frontOverhang: 1.32, cgHeight: 0.28 },
    tyres: { front: 'Pirelli 305/720 R18', rear: 'Pirelli 405/720 R18', cls: 'slickF1' },
    aero: { cd: 0.9, area: 1.5, cla: 7.0, aeroFront: 0.44 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 8, type: 'sequenziale', topKmh: 355, spread: 3.0, shiftTime: 0.03 },
    brakes: 'carbonio', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 343 },
    openWheel: true, race: true, ride: 4.5,
    notes: 'Peso minimo del regolamento 2022, con pilota e senza carburante. Potenza (V6 più 120 kW elettrici sempre disponibili), coppia, regime di cambiata, aerodinamica, lunghezza, altezza, passo e rapporti: stima. 0-100: non ne ho trovato uno pubblicato, e la scheda mette un trattino. Velocità massima: rilevata al Gran Premio del Canada 2022; il DRS non è simulato.',
  },
  color: 0xff3b30,
  shape: {
    b: [[0.06, 0.24], [0.4, 0.28], [0.72, 0.29], [0.9, 0.2], [1.0, 0.11], [1.0, 0.15], [0.86, 0.43], [0.72, 0.62], [0.57, 0.68], [0.5, 0.68], [0.46, 0.8], [0.44, 1.0], [0.34, 1.0], [0.16, 0.8], [0.13, 0.64]],
    bw: 0.5,
    parts: [
      { p: [[0.16, 0.24], [0.28, 0.08], [0.54, 0.06], [0.56, 0.5], [0.52, 0.63], [0.42, 0.62], [0.22, 0.45]], w: 1.52 },
      { p: [[0.46, 0.66], [0.51, 0.66], [0.5, 0.82], [0.46, 0.84]], w: 0.26 }, // helmet
    ],
    wings: [{ x: 0.93, y: 0.16, c: 0.45, s: 1.94 }, { x: 0.05, y: 0.84, c: 0.42, s: 1.2 }, { x: 0.05, y: 0.46, c: 0.22, s: 0.88 }],
  },
  en: {
    trait: 'Ground effect and hybrid power',
    description: 'The Ferrari of the return to ground effect: four wins and twelve poles in 2022. Around 1,000 PS from a turbo V6 and an electric motor, an enormous amount of downforce, but 798 kg to move through the slow corners.',
    notes: 'Minimum weight of the 2022 rules, with the driver and without fuel. Power (V6 plus 120 electric kW, always available), torque, shift speed, aerodynamics, length, height, wheelbase and ratios: estimated. 0-100: no published figure was found, and the card shows a dash. Top speed: measured at the 2022 Canadian Grand Prix; DRS is not simulated.',
  },
} satisfies CarSource;
