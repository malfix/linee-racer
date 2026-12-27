import type { CarSource } from '../source';

/**
 * BMW M1 (E26), the road car of 1978-1981, not the Procar.
 * BMW press release "Icons for connoisseurs: thirty years of the BMW M1" (T0017968EN_US), with its data sheet: 277 PS
 * at 6500 rpm, 330 Nm at 5000, 7000 rpm at most, 4360 x 1824 x 1140 mm, wheelbase 2560, tracks 1550 / 1576,
 * weight 44.1 / 55.9 %, centre of gravity at 460 mm, ZF ratios and 4.22 final drive, 0-100 in 5.6 s; the
 * 264.7 km/h of a German magazine in 1979. motor-car.net: the same engine, ratios, final drive and tyres, 262 km/h.
 * Kerb weight 1300 kg: Wikipedia, UltimateSpecs, Motor Sport April 1981 (2867 lb).
 * Front tyre: 205/55 in BMW's data sheet and in Motor Sport; the text of the release says 205/50, a slip.
 * One source only: Cd 0.4 (autoevolution). Estimates: frontal area, front overhang (from the 3D model).
 */
export default {
  spec: {
    id: 'bmw-m1', name: 'BMW M1', year: 1978, category: 'sport',
    trait: 'Nata per le corse, targata',
    description: 'La prima BMW stradale a motore centrale, costruita per poter correre: sei cilindri in linea a 24 valvole da 277 CV, telaio in tubi e linea di Giorgetto Giugiaro. Ne uscirono meno di cinquecento, comprese quelle da gara. Il 56% del peso sta dietro: in uscita dalle curve spinge forte, ma non le piace chi alza il piede all’improvviso.',
    engine: { desc: '6 cilindri in linea 3,5 aspirato (M88)', liters: 3.5, kind: 'aspirato', position: 'centrale', cv: 277, cvRpm: 6500, nm: 330, nmRpm: 5000, redline: 7000 },
    massKg: 1300, frontPct: 44,
    dims: { length: 4.36, width: 1.824, height: 1.14, wheelbase: 2.56, track: 1.563, frontOverhang: 1.02, cgHeight: 0.46 },
    tyres: { front: '205/55 VR16', rear: '225/50 VR16', cls: 'radiale70' },
    aero: { cd: 0.4, area: 1.8 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [2.42, 1.61, 1.14, 0.846, 0.704], finalDrive: 4.22 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.6, vmax: 262 },
    notes: 'La stradale, non la Procar. Misure, pesi per asse, altezza del baricentro, rapporti e 0-100 sono quelli di BMW; una rivista tedesca nel 1979 misurò 264,7 km/h, e una prova di Auto Bild (una sola fonte) dà 7,1 s da 0 a 100 con 1430 kg. Carreggiate: 1550 mm davanti e 1576 dietro. Cx da una sola fonte. Area frontale e sbalzo anteriore sono stime.',
  },
  color: 0xff6a2a, // the orange of many of them
  shape: {
    b: [[0.0, 0.62], [0.01, 0.25], [0.05, 0.16], [0.95, 0.16], [1.0, 0.3], [0.99, 0.44], [0.72, 0.62], [0.62, 0.68], [0.3, 0.77], [0.01, 0.73]],
    c: [[0.66, 0.67], [0.5, 0.97], [0.39, 1.0], [0.28, 0.94], [0.12, 0.76]], cw: 0.8,
  },
  en: {
    trait: 'Born to race, with number plates',
    description: 'BMW’s first mid-engined road car, built so that it could go racing: a 277 PS straight-six with 24 valves, a tubular frame and a shape by Giorgetto Giugiaro. Fewer than five hundred were made, racing cars included. With 56% of the weight at the rear it drives hard out of corners, but it does not like a sudden lift.',
    notes: 'The road car, not the Procar. Dimensions, weight per axle, height of the centre of gravity, gear ratios and 0-100 time are BMW’s; a German magazine measured 264.7 km/h in 1979, and a test by Auto Bild (one source only) gives 7.1 s from 0 to 100 at 1430 kg. Tracks: 1550 mm at the front and 1576 at the rear. Cd from a single source. Frontal area and front overhang are estimates.',
  },
} satisfies CarSource;
