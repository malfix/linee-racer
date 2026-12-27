import type { CarSource } from '../source';

/**
 * Ford Mustang Convertible, 1965, roof down, with the 289 High Performance V8 (code K).
 * Engine, 271 hp at 6000 and 312 lb-ft at 3400: Autocar, Wikipedia. Four gears only,
 * 2.32/1.69/1.29/1: Over-Drive's fact sheet; the 3.89 axle: the same, and Car Life's test of 1965. That test shifts at
 * 6500 rpm, which the car "just barely" pulls in top gear (120 mph); 56% on the front; standard drums, "barely adequate".
 * Autocar tested this very car in 1964, open and with this engine: 0-60 mph in 8.2 s, 0-100 mph in 21.6 s, 116 mph.
 * No 0-100 km/h figure was found, so none is declared.
 * Dimensions, tracks: Ford's own sheet (The Henry Ford museum), Over-Drive, Wikipedia (height 51.0 to 51.2 inches).
 * Weight: 2760 lb, the heaviest V8 of CarNut's table, which does not name the body: taken as the convertible
 * (2650 with the six; Over-Drive gives 2742 for a convertible, engine not named).
 * Running weight: an estimate, from the "about 3000 lb" that road tests of 1964-65 imply.
 */
export default {
  spec: {
    id: 'ford-mustang-1965', name: 'Ford Mustang Convertible', year: 1965, category: 'muscle',
    trait: 'La prima Mustang, a cielo aperto',
    description: 'L’auto che diede il nome alle «pony car»: muso lungo, coda corta e un prezzo per molti. Qui è scoperta, con il V8 289 più spinto, quattro marce e un ponte corto. Scatta volentieri, ma il muso pesa, le gomme sono strette e i freni a tamburo si stancano presto.',
    engine: { desc: 'V8 4,7 aspirato (289)', liters: 4.7, kind: 'aspirato', position: 'anteriore', cv: 271, cvRpm: 6000, nm: 423, nmRpm: 3400, redline: 6500, gross: true },
    massKg: 1252, massRunKg: 1360, frontPct: 56,
    dims: { length: 4.613, width: 1.732, height: 1.298, wheelbase: 2.743, track: 1.422, frontOverhang: 0.84, cgHeight: 0.52 },
    tyres: { front: '6.95-14', rear: '6.95-14', cls: 'tele', rFront: 0.31, rRear: 0.31, wFront: 0.177, wRear: 0.177 },
    aero: { cd: 0.5, area: 1.9 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.32, 1.69, 1.29, 1], finalDrive: 3.89, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 187 },
    notes: 'Motore 289 High Performance: 271 hp e 312 lb-ft, lordi (SAE). La velocità massima (116 mph) è della prova di Autocar del 1964, su una convertibile con questo motore, che fece 0-60 mph (97 km/h) in 8,2 s. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino. Con il ponte 3,89 Car Life arrivò a 120 mph a 6.500 giri. Rapporti del cambio da una sola fonte, come il 56% sull’asse anteriore (Car Life). Peso di spedizione 2.760 lb: è il più alto di una tabella delle Mustang V8 del 1965, che non dice la carrozzeria; la convertibile a sei cilindri è data a 2.650, e un’altra scheda dà 2.742 per la convertibile senza dire il motore. L’altezza è a tetto alzato. Freni a tamburo e differenziale aperto, di serie: dischi anteriori e autobloccante erano a richiesta. Sono stime: peso in ordine di marcia (1.360 kg), Cx 0,50 a tetto aperto, area frontale, altezza del baricentro, raggio delle gomme, sbalzo anteriore.',
  },
  color: 0xff5f45, // Poppy red
  shape: {
    b: [[0.0, 0.6], [0.0, 0.3], [0.04, 0.2], [0.96, 0.18], [1.0, 0.4], [1.0, 0.6], [0.93, 0.66], [0.6, 0.72], [0.1, 0.72], [0.02, 0.7]],
    c: [[0.62, 0.72], [0.53, 1.0], [0.515, 1.0], [0.56, 0.72]], cw: 0.8,
  },
  en: {
    trait: 'The first Mustang, open to the sky',
    description: 'The car that gave pony cars their name: long nose, short tail and a price for the many. Here it is open, with the hottest 289 V8, four gears and a short axle. It leaps forward gladly, but the nose is heavy, the tyres are narrow and the drum brakes tire soon.',
    notes: '289 High Performance engine: 271 hp and 312 lb-ft, gross (SAE). The top speed (116 mph) comes from Autocar’s test of 1964, of a convertible with this engine, which did 0-60 mph (97 km/h) in 8.2 s. 0-100: no published figure was found, and the card shows a dash. With the 3.89 axle Car Life reached 120 mph at 6,500 rpm. Gear ratios come from a single source, as does the 56% on the front axle (Car Life). Shipping weight 2,760 lb: the highest in a table of the 1965 V8 Mustangs that does not name the body; the six-cylinder convertible is given at 2,650, and another sheet gives 2,742 for the convertible without naming the engine. The height is with the roof up. Drum brakes and open differential, as standard: front discs and a limited-slip differential were options. Estimates: weight ready to drive (1,360 kg), Cd 0.50 with the roof down, frontal area, height of the centre of gravity, tyre radius, front overhang.',
  },
} satisfies CarSource;
