import type { CarSource } from '../source';

export default {
  spec: {
    id: 'chevrolet-corvette-c1', name: 'Chevrolet Corvette C1', year: 1961, category: 'muscle',
    trait: 'V8 a iniezione che ama i giri alti',
    description: 'La Corvette del 1961, con il tetto rigido montato: quattro fari, fiancate a due colori e la coda a spigolo con quattro fanali tondi. Il V8 a iniezione dà il meglio sopra i 5.000 giri e la carrozzeria è di vetroresina; ma il ponte posteriore è rigido, le gomme sono strette e i freni sono quattro tamburi: si frena presto e si riapre il gas con calma.',
    engine: { desc: 'V8 4,6 iniezione (283)', liters: 4.6, kind: 'aspirato', position: 'anteriore', cv: 315, cvRpm: 6200, nm: 400, nmRpm: 4700, redline: 6500, gross: true },
    // 3,035 lb in two lists, for the lightest version; a third has 3,108
    massKg: 1377, frontPct: 52,
    // height with the hard top; one list has 177.2 in for the length (4.50 m), two have 176.7
    dims: { length: 4.488, width: 1.788, height: 1.323, wheelbase: 2.591, track: 1.473, frontOverhang: 0.86, cgHeight: 0.5 },
    // 760 turns a mile at 30 mph, published: a rolling radius of 0.337 m
    tyres: { front: '6.70-15', rear: '6.70-15', cls: 'tele', rFront: 0.337, rRear: 0.337, wFront: 0.17, wRear: 0.17 },
    aero: { cd: 0.5, area: 1.85, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.2, 1.66, 1.31, 1], finalDrive: 3.7, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 206 },
    maxSteer: 0.5,
    notes: 'Motore con iniezione Rochester da 315 hp, il più potente del 1961. Potenza e coppia SAE lorde (315 hp a 6.200 giri, 295 lb-ft); per il regime di coppia due fonti danno 4.700 giri e due 5.100. Cambio a quattro marce con ponte 3,70, quello di serie con il quattro marce; autobloccante Positraction a richiesta. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; per 0-60 mph (97 km/h) le fonti vanno da 5,5 a 7,4 s. Velocità massima di 128 mph da una prova di Car Life; altre fonti danno 130 e 131. Massa della versione base a tre marce. Da una sola fonte: altezza con il tetto rigido, rapporti del cambio, giri della gomma per miglio, ripartizione dei pesi. Carreggiata: media tra 1,448 davanti e 1,499 dietro. Cx, area frontale, portanza, regime massimo, sbalzo anteriore (dal modello 3D), larghezza della gomma e altezza del baricentro: stima.',
  },
  color: 0x6fb8ff, // Jewel Blue, lightened; the coves are white
  shape: {
    b: [[0.0, 0.5], [0.01, 0.3], [0.05, 0.2], [0.95, 0.2], [0.99, 0.32], [1.0, 0.48], [0.98, 0.6], [0.8, 0.7], [0.6, 0.71], [0.3, 0.71], [0.12, 0.7], [0.0, 0.6]],
    c: [[0.62, 0.71], [0.53, 0.97], [0.45, 1.0], [0.36, 0.97], [0.27, 0.71]], cw: 0.7,
  },
  en: {
    trait: 'Fuel-injected V8 that loves high revs',
    description: 'The Corvette of 1961 with its hard top fitted: four headlamps, two-tone sides and the sharp-edged tail with four round lamps. The fuel-injected V8 is at its best above 5,000 rpm and the body is glass fibre; but the rear axle is rigid, the tyres are narrow and all four brakes are drums: brake early and be gentle when you get back on the throttle.',
    notes: 'Engine with Rochester fuel injection and 315 hp, the most powerful of 1961. Gross SAE power and torque (315 hp at 6,200 rpm, 295 lb-ft); for the engine speed of peak torque two sources give 4,700 rpm and two 5,100. Four-speed gearbox with the 3.70 axle that came with it; the Positraction limited-slip differential was an option. 0-100: no published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) the sources go from 5.5 to 7.4 s. Top speed of 128 mph from a Car Life test; other sources give 130 and 131. Mass of the basic three-speed version. From one source only: height with the hard top, gear ratios, turns of the tyre per mile, weight distribution. Track: average of 1.448 in front and 1.499 at the back. Cd, frontal area, lift, redline, front overhang (from the 3D model), tyre width and centre of gravity height: estimated.',
  },
} satisfies CarSource;
