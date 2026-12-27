import type { CarSource } from '../source';

export default {
  spec: {
    id: 'pontiac-gto', name: 'Pontiac GTO', year: 1965, category: 'muscle',
    trait: 'Tanta coppia, marce corte',
    description: 'Il motore di un’ammiraglia in una carrozzeria più piccola: 6,4 litri, tre carburatori doppi, fari uno sopra l’altro. I quattro rapporti ravvicinati e il ponte corto la lanciano fuori dalle curve, ma a 180 km/h il motore è già al limite. Con quattro freni a tamburo bisogna staccare presto.',
    engine: { desc: 'V8 6,4 aspirato (389 Tri-Power)', liters: 6.4, kind: 'aspirato', position: 'anteriore', cv: 360, cvRpm: 5200, nm: 575, nmRpm: 3600, redline: 6000, gross: true },
    // the hardtop is 3,478 lb (1,578 kg) as shipped, without petrol; one list has 3,556 lb unladen
    massKg: 1613, frontPct: 56,
    // two lists have 206.2 and 206.1 in for the length, 73.1 and 73.4 for the width, 54 and 53.6 for the height
    // track: 58 in front and rear in two lists; a third has 59.1 in for the rear
    dims: { length: 5.237, width: 1.857, height: 1.372, wheelbase: 2.921, track: 1.473, frontOverhang: 1.06, cgHeight: 0.55 },
    // 7.75-14 cross-ply: 7.75 in wide; the radius is the one 114 mph at 6,000 rpm with the 4.11 axle give
    tyres: { front: '7.75-14', rear: '7.75-14', cls: 'tele', rFront: 0.333, rRear: 0.333, wFront: 0.197, wRear: 0.197 },
    aero: { cd: 0.5, area: 2.1, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.2, 1.64, 1.28, 1], finalDrive: 4.11, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 183 },
    maxSteer: 0.5,
    notes: 'Coupé hardtop con il motore Tri-Power. Potenza e coppia SAE lorde (360 hp, 424 lb-ft). È la versione provata da Car Life nel maggio 1965: quattro marce ravvicinate, ponte 4,11 autobloccante, 5,8 s da 0 a 60 mph (97 km/h) e 114 mph (183 km/h) a 6.000 giri, letti in una fonte che cita la prova; nessuno 0-100 km/h è stato trovato per questa versione (una lista dà 7,9 s per il 1965 senza dire quale motore). Rapporti: quelli pubblicati per il cambio Muncie M21 dal 1965, non da un documento Pontiac. Da una sola fonte: peso (1.613 kg a vuoto; 1.578 alla spedizione), misura delle gomme (un’altra dà 7.50-14). Raggio delle gomme ricavato dalla velocità massima. Auto con freni di serie, a tamburo con guarnizioni organiche. Ripartizione dei pesi, Cx, area frontale, portanza, sbalzo anteriore (misurato sul modello 3D), tempo di cambiata e altezza del baricentro: stima.',
  },
  color: 0x5cd6d0, // the light turquoise of 1965, brightened
  shape: {
    b: [[0.0, 0.6], [0.0, 0.3], [0.04, 0.2], [0.96, 0.2], [1.0, 0.32], [1.0, 0.62], [0.97, 0.66], [0.66, 0.68], [0.3, 0.68], [0.02, 0.64]],
    c: [[0.66, 0.68], [0.55, 0.96], [0.46, 1.0], [0.34, 0.97], [0.2, 0.67]], cw: 0.8,
  },
  en: {
    trait: 'Plenty of torque, short gears',
    description: 'The engine of a full-size car in a smaller body: 6.4 litres, three two-barrel carburettors, headlamps one above the other. The close-ratio four-speed and the short axle throw it out of corners, but at 180 km/h the engine is already at its limit. With four drum brakes you have to brake early.',
    notes: 'Hardtop coupe with the Tri-Power engine. Gross SAE power and torque (360 hp, 424 lb-ft). It is the version Car Life tested in May 1965: close-ratio four-speed, 4.11 limited-slip axle, 5.8 s to 60 mph and 114 mph (183 km/h) at 6,000 rpm, read in a source that quotes the test; no 0-100 km/h time was found for this version (one list has 7.9 s for 1965 without saying which engine). Ratios: those published for the Muncie M21 gearbox from 1965, not from a Pontiac document. From a single source: weight (1,613 kg unladen; 1,578 as shipped), tyre size (another has 7.50-14). Tyre radius worked out from the top speed. Standard brakes, drums with organic linings. Weight distribution, Cd, frontal area, lift, front overhang (measured on the 3D model), shift time and centre of gravity height: estimated.',
  },
} satisfies CarSource;
