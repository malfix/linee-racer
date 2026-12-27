import type { CarSource } from '../source';

export default {
  spec: {
    id: 'dodge-charger-rt-1969', name: 'Dodge Charger R/T', year: 1969, category: 'muscle',
    trait: 'Coppia enorme, lunga e pesante',
    description: 'Sette litri e due sotto un cofano lunghissimo, il lunotto incassato tra due montanti che scendono fino alla coda. Sul dritto spinge a ogni regime; in curva sono più di cinque metri su gomme strette, con quattro freni a tamburo: si frena presto e si accelera con pazienza.',
    engine: { desc: 'V8 7,2 aspirato (440 Magnum)', liters: 7.2, kind: 'aspirato', position: 'anteriore', cv: 375, cvRpm: 4600, nm: 651, nmRpm: 3200, redline: 5500, gross: true },
    // the published kerb weights go from 1,720 to 1,810 kg: the lowest, which is the one given for this very version
    massKg: 1720, frontPct: 56,
    // one list has 5.258 m for the length, the others 5.283
    dims: { length: 5.283, width: 1.948, height: 1.346, wheelbase: 2.972, track: 1.508, frontOverhang: 1.0, cgHeight: 0.55 },
    // F70-14: 26.2 in across and 8.3 in wide, as today's reproductions are listed; the radius is that of the tyre under load
    tyres: { front: 'F70-14', rear: 'F70-14', cls: 'tele', rFront: 0.327, rRear: 0.327, wFront: 0.21, wRear: 0.21 },
    aero: { cd: 0.48, area: 2.15, cla: -0.1 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.66, 1.91, 1.39, 1], finalDrive: 3.54, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 198 },
    maxSteer: 0.5,
    notes: 'Potenza e coppia SAE lorde (375 hp, 480 lb-ft). Cambio manuale con ponte 3,54, di serie con il quattro marce; autobloccante Sure Grip a richiesta. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; per 0-60 mph (97 km/h) sono pubblicati 6,5 s. La velocità massima è quella pubblicata per la R/T 440 del 1968, meccanicamente uguale. Ripartizione dei pesi, Cx, area frontale, portanza, regime massimo, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0x5fd08a, // bright green metallic, lightened
  shape: {
    b: [[0.0, 0.52], [0.0, 0.42], [0.04, 0.24], [0.96, 0.22], [0.99, 0.34], [1.0, 0.44], [0.985, 0.57], [0.75, 0.68], [0.36, 0.7], [0.25, 0.73], [0.02, 0.69]],
    c: [[0.72, 0.69], [0.57, 0.95], [0.5, 1.0], [0.37, 0.98], [0.1, 0.7]], cw: 0.8,
  },
  en: {
    trait: 'Huge torque, long and heavy',
    description: 'Seven point two litres under a very long bonnet, the rear window sunk between two pillars that run down to the tail. It pulls at any speed on the straights; in corners it is more than five metres of car on narrow tyres, with four drum brakes: brake early and be patient with the throttle.',
    notes: 'Gross SAE power and torque (375 hp, 480 lb-ft). Manual gearbox with the 3.54 axle that came with the four-speed; the Sure Grip limited-slip differential was an option. 0-100: no published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) the published time is 6.5 s. The top speed is the one published for the 1968 440 R/T, mechanically the same. Weight distribution, Cd, frontal area, lift, redline, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
