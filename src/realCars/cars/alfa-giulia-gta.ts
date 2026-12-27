import type { CarSource } from '../source';

export default {
  spec: {
    id: 'alfa-giulia-gta', name: 'Alfa Romeo Giulia Sprint GTA Corsa', year: 1966, category: 'classic',
    trait: 'Leggerezza e agilità',
    description: 'La «A» sta per alleggerita: carrozzeria in alluminio, due candele per cilindro e 760 kg. È quella da corsa dell’Autodelta, campione europea turismo. Poca coppia e un motore che vive in alto: il tempo si fa in curva.',
    engine: { desc: '4 cilindri 1,6 aspirato bialbero', liters: 1.57, kind: 'aspirato', position: 'anteriore', cv: 170, cvRpm: 7800, nm: 165, nmRpm: 6000, redline: 8000 },
    massKg: 760, frontPct: 55,
    dims: { length: 3.97, width: 1.58, height: 1.32, wheelbase: 2.35, track: 1.29, frontOverhang: 0.64, cgHeight: 0.46 },
    // Dunlop Racing CR65 5.50 L-14: 631 mm across, 198 mm wide, for the 6 inch rims of the FIA form
    tyres: { front: 'Dunlop 5.50-14', rear: 'Dunlop 5.50-14', cls: 'slick60', rFront: 0.309, rRear: 0.309, wFront: 0.198, wRear: 0.198 },
    aero: { cd: 0.4, area: 1.75, cla: -0.05 },
    drive: 'RWD', diff: 'autobloccante',
    // FIA form 625: the standard gearbox, and the shorter of the two axles it lists as standard (8/41; the other is 9/41)
    gearbox: { gears: 5, type: 'manuale', ratios: [2.54, 1.7, 1.26, 1, 0.79], finalDrive: 5.125 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 220 },
    race: true, ride: 1.9,
    notes: 'Misure, peso, cambio e ponte dalla scheda FIA 625: senza paraurti, 760 kg in ordine di marcia ma senza carburante. Autobloccante a richiesta. Potenza pubblicata tra 160 e 170 CV. Misura delle gomme, coppia, regime massimo, ripartizione dei pesi, aerodinamica, sbalzo anteriore e altezza del baricentro: stima. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino.',
  },
  color: 0xff3b30, // rosso Alfa
  shape: {
    b: [[0.0, 0.5], [0.01, 0.3], [0.05, 0.2], [0.94, 0.2], [0.99, 0.32], [1.0, 0.5], [0.98, 0.6], [0.66, 0.68], [0.2, 0.66], [0.02, 0.62]],
    c: [[0.7, 0.67], [0.57, 0.98], [0.42, 1.0], [0.29, 0.96], [0.14, 0.66]], cw: 0.82,
  },
  en: {
    trait: 'Lightness and agility',
    description: 'The “A” stands for alleggerita, lightened: aluminium body, two spark plugs per cylinder and 760 kg. This is the racing one, prepared by Autodelta, European touring car champion. Little torque and an engine that lives at high revs: the time is made in the corners.',
    notes: 'Size, weight, gearbox and axle from FIA form 625: without bumpers, 760 kg ready to drive but without fuel. Limited-slip differential on request. Published power goes from 160 to 170 PS. Tyre size, torque, rev limit, weight distribution, aerodynamics, front overhang and centre of gravity height: estimated. 0-100: no published figure was found, and the card shows a dash.',
  },
} satisfies CarSource;
