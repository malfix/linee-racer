import type { CarSource } from '../source';

/**
 * Toyota MR2 Turbo (SW20), the North American car of model year 1993 with the T-bar roof: 3S-GTE at 200 hp SAE, not the
 * Japanese GT and GT-S (225 PS, later 245) nor the 2.2 without a turbo. The 3D model says which: steering wheel on the
 * left, engine lid with the two vents, double exhaust, "Rev 2 (1993)" in its title.
 * 200 hp SAE at 6000 and 200 lb-ft at 3200: Wikipedia, MR2 Wiki, CarSpecs. 4170 x 1695 x 1235 mm, wheelbase 2400: Wikipedia,
 * Consumer Guide (164.2 x 66.9 x 48.6, 94.5 in). 195/55 and 225/50 R15 from 1993: MR2 Wiki, Goodyear, Edmunds.
 * Tracks 1470/1450: Goo-net and Response.jp, for the Japanese car. Gears and final drive (gearbox E153): a table of the
 * Toyota E gearboxes, and Goo-net for the 1993 GT. 2888 lb: Motor Matchup (1993 Turbo T-bar) and the top of the range in
 * MR2 Wiki; Edmunds and CarSpecs give 2822 lb without saying which roof. Limited slip and ABS were options (MR2 Wiki).
 * One source only: 43% on the front (MR2 Wiki, "approx."); 142 mph, Car and Driver's test quoted by
 * AutoZine. Cd 0.31: AutoZine; MR2 Wiki 0.31-0.34.
 * No 0-100 is declared: 6.3 s is Car and Driver's 0-60 mph (quoted by AutoZine), and the one list that gives the same number
 * for 0-100 km/h (automobile-catalog.com, the American Turbo of 1991) could not be confirmed.
 * Estimates: redline (the RAC puts the limiter at 7250), end of the torque plateau, height of the centre of gravity,
 * frontal area, front overhang (from the 3D model).
 */
export default {
  spec: {
    id: 'toyota-mr2', name: 'Toyota MR2 Turbo SW20', year: 1993, category: 'sport',
    trait: 'Motore centrale alla portata di tutti',
    description: 'La giapponese dalle linee di una Ferrari in piccolo: due posti, quattro cilindri turbo dietro i sedili, tetto a pannelli asportabili. Per il 1993 le sospensioni riviste e le gomme da 15 pollici calmano una coda famosa per partire senza preavviso.',
    engine: { desc: '4 cilindri in linea 2,0 turbo 3S-GTE', liters: 2, kind: 'turbo', position: 'centrale', cv: 203, cvRpm: 6000, nm: 271, nmRpm: 3200, nmRpmEnd: 4800, redline: 7000 },
    massKg: 1310, frontPct: 43,
    dims: { length: 4.17, width: 1.695, height: 1.235, wheelbase: 2.4, track: 1.46, frontOverhang: 0.88, cgHeight: 0.46 },
    tyres: { front: '195/55 R15', rear: '225/50 R15', cls: 'sport90' },
    aero: { cd: 0.31, area: 1.79 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.23, 1.913, 1.258, 0.918, 0.731], finalDrive: 4.285 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 229 },
    notes: 'Versione nordamericana del 1993: 200 hp SAE, cioè 203 CV, contro i 225 CV della giapponese. Autobloccante e ABS erano a richiesta, qui non ci sono. Peso con il tetto a pannelli asportabili (altre schede danno 1.280 kg). 0-100: non ne è stato trovato uno sicuro, e la scheda mette un trattino; per 0-60 mph (97 km/h) Car and Driver misurò 6,3 s, e l’unica lista che dà 6,3 s da 0 a 100 km/h, per l’auto del 1991, ripete lo stesso numero. La velocità massima viene da una sola fonte: una prova di Car and Driver di cui non è detto l’anno. Da una sola fonte anche il peso sull’asse anteriore. Le carreggiate (1,47 davanti e 1,45 dietro, qui la media) sono pubblicate per l’auto giapponese. Sono stime: regime massimo, regime in cui la coppia comincia a calare, altezza del baricentro, area frontale e sbalzo anteriore (preso dal modello 3D).',
  },
  color: 0xff5148, // Super Red, brightened
  shape: {
    b: [[0.0, 0.5], [0.0, 0.26], [0.04, 0.16], [0.95, 0.13], [1.0, 0.2], [0.99, 0.36], [0.92, 0.5], [0.72, 0.62], [0.6, 0.66], [0.2, 0.68], [0.02, 0.66]],
    c: [[0.7, 0.63], [0.53, 0.97], [0.42, 1.0], [0.32, 0.95], [0.12, 0.68]], cw: 0.78,
    wings: [{ x: 0.05, y: 0.76, c: 0.2, s: 1.3 }],
  },
  en: {
    trait: 'A mid-engined car for everyone',
    description: 'The Japanese car with the looks of a small Ferrari: two seats, a turbocharged four behind them, a roof with lift-out panels. For 1993, revised suspension and 15-inch tyres calmed a tail that was famous for letting go without warning.',
    notes: 'North American version of 1993: 200 hp SAE, against 225 PS for the Japanese one. The limited-slip differential and ABS were options, and are not here. Weight with the lift-out roof panels (other sheets give 1,280 kg). 0-100: no reliable published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) Car and Driver measured 6.3 s, and the only list that gives 6.3 s from 0 to 100 km/h, for the car of 1991, repeats the same number. The top speed comes from a single source: a Car and Driver test whose year is not stated. The weight on the front axle has a single source too. The tracks (1.47 at the front and 1.45 at the rear, here the mean) are published for the Japanese car. Estimates: redline, the engine speed where the torque starts to fall, height of the centre of gravity, frontal area and front overhang (taken from the 3D model).',
  },
} satisfies CarSource;
