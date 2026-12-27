import type { CarSource } from '../source';

export default {
  spec: {
    id: 'chevrolet-chevelle-ss', name: 'Chevrolet Chevelle SS 396', year: 1968, category: 'muscle',
    trait: 'Muso lungo, tanta coppia',
    description: 'La Chevelle di famiglia con il V8 da 6,5 litri: muso lungo, coda corta e una spinta che comincia subito, in qualunque marcia. In curva il motore pesa sul davanti e le gomme sono strette; con quattro freni a tamburo e 1.700 kg da fermare conviene staccare presto.',
    engine: { desc: 'V8 6,5 aspirato (396 L34)', liters: 6.5, kind: 'aspirato', position: 'anteriore', cv: 350, cvRpm: 5200, nm: 563, nmRpm: 3400, redline: 5800, gross: true },
    // 3,725 lb ready to drive (2,085 on the front axle), plus 11 for this engine and 10 for the four-speed gearbox
    massKg: 1699, frontPct: 56,
    dims: { length: 5.006, width: 1.923, height: 1.339, wheelbase: 2.845, track: 1.499, frontOverhang: 0.953, cgHeight: 0.55 },
    // 791 turns a mile at 50 mph; the width is the one today's reproductions are listed with
    tyres: { front: 'F70-14', rear: 'F70-14', cls: 'tele', rFront: 0.324, rRear: 0.324, wFront: 0.21, wRear: 0.21 },
    aero: { cd: 0.5, area: 2.1, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.2, 1.64, 1.28, 1], finalDrive: 3.55, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 195 },
    maxSteer: 0.5,
    notes: 'Coupé hardtop con il motore L34 a richiesta. Misure, peso, potenza e coppia SAE lorde (350 hp, 415 lb-ft), ponte 3,55, gomme e freni vengono dalla scheda che Chevrolet depositò nell’ottobre 1967 (AMA). Peso: 1.690 kg della coupé SS 396 in ordine di marcia, più motore e cambio di questa versione. Cambio a rapporti ravvicinati: la prima (2,20) è nella scheda, le altre in due elenchi, uno dei quali dà 1,27 per la terza. Velocità massima da una sola fonte, non d’epoca: 121 mph (195 km/h) per la SS 396 da 350 hp, senza dire anno né ponte. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; Car Life (luglio 1968) misurò 6,8 s da 0 a 60 mph (97 km/h) con lo stesso motore su un El Camino automatico. Freni a tamburo di serie (dischi anteriori a richiesta); autobloccante a richiesta. Cx, area frontale, portanza, regime massimo, larghezza delle gomme, tempo di cambiata e altezza del baricentro: stima.',
  },
  color: 0xffe08a, // Butternut Yellow
  shape: {
    b: [[0.0, 0.52], [0.0, 0.42], [0.04, 0.24], [0.96, 0.22], [0.99, 0.34], [1.0, 0.44], [0.985, 0.6], [0.75, 0.66], [0.3, 0.68], [0.02, 0.64]],
    c: [[0.66, 0.67], [0.52, 0.96], [0.45, 1.0], [0.33, 0.97], [0.13, 0.68]], cw: 0.78,
  },
  en: {
    trait: 'Long nose, plenty of torque',
    description: 'The family Chevelle with the 6.5-litre V8: long nose, short tail and a push that starts at once, in any gear. In corners the engine weighs on the front and the tyres are narrow; with four drum brakes and 1,700 kg to stop, brake early.',
    notes: 'Hardtop coupe with the optional L34 engine. Dimensions, weight, gross SAE power and torque (350 hp, 415 lb-ft), 3.55 axle, tyres and brakes come from the sheet Chevrolet filed in October 1967 (AMA). Weight: 1,690 kg for the SS 396 coupe ready to drive, plus the engine and gearbox of this version. Close-ratio gearbox: first gear (2.20) is in the sheet, the others in two lists, one of which has 1.27 for third. Top speed from a single source, not of the period: 121 mph (195 km/h) for the 350 hp SS 396, with no year or axle given. 0-100: no published figure was found, and the card shows a dash; Car Life (July 1968) measured 6.8 s to 60 mph (97 km/h) with the same engine in an automatic El Camino. Drum brakes as standard (front discs were an option); the limited-slip differential was an option. Cd, frontal area, lift, redline, tyre width, shift time and centre of gravity height: estimated.',
  },
} satisfies CarSource;
