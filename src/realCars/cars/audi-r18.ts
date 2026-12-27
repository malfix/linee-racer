import type { CarSource } from '../source';

export default {
  // Audi's own data sheet (February 2013, the next car of the same family): 3.7 V6 TDI, over 850 Nm, sequential 6-speed,
  // limited-slip rear differential, traction control, carbon discs, tyres 360/710-18 and 370/710-18, 4650 x 2000 x 1030 mm,
  // front drive from 120 km/h only. The 2012 car, 510 hp and 900 kg: Ultimatecarpage; 510 hp (375 kW) also Conceptcarz.
  // Wheelbase: never published. 2.95 is the 3D model's, scaled to the real length; a side photograph gives 2.91 by the
  // length and 2.99 by the tyres; Mulsanne's Corner guessed 3.016 before the car was shown.
  spec: {
    id: 'audi-r18', name: 'Audi R18 e-tron quattro', year: 2012, category: 'formula',
    trait: 'Diesel da Le Mans, coppia enorme',
    description: 'La prima ibrida a vincere la 24 Ore di Le Mans, nel 2012: V6 turbodiesel da 3,7 litri, abitacolo chiuso e una pinna sul cofano. Il motore gira basso: si cambia presto e si va forte in appoggio.',
    engine: { desc: 'V6 3,7 turbodiesel TDI', liters: 3.7, kind: 'turbo', position: 'centrale', cv: 510, cvRpm: 4500, nm: 850, nmRpm: 3000, nmRpmEnd: 4000, redline: 5000, idle: 1000 },
    massKg: 900, frontPct: 47,
    dims: { length: 4.65, width: 2.0, height: 1.03, wheelbase: 2.95, track: 1.63, frontOverhang: 0.96, cgHeight: 0.3 },
    tyres: { front: 'Michelin 360/710-18', rear: 'Michelin 370/710-18', cls: 'slick80', rFront: 0.348, rRear: 0.348, wFront: 0.36, wRear: 0.37 },
    aero: { cd: 0.4, area: 1.8, cla: 3.4, aeroFront: 0.45 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'sequenziale', topKmh: 340, spread: 2.9, shiftTime: 0.05 },
    brakes: 'carbonio', aids: { abs: false, tc: true },
    real: { zeroTo100: null, vmax: 325 },
    race: true, ride: 3.5,
    notes: 'Versione ibrida del 2012. NON simulata la trazione anteriore elettrica: 150 kW in tutto, per regolamento solo sopra i 120 km/h, con al più 500 kJ per volta presi dal volano. L’auto qui ha la sola trazione posteriore e i 510 CV del diesel: all’uscita delle curve veloci quella vera era più rapida. Manca anche la frenata elettrica che ricarica il volano. Da una sola fonte: massa (900 kg, il minimo del regolamento) e velocità massima (325,2 km/h, la più alta delle Audi nelle prime qualifiche di Le Mans 2012; letta in un riassunto dei tempi ufficiali). Coppia, gomme e aiuti dalla scheda Audi del 2013. Nessuno 0-100 è stato pubblicato, e la scheda mette un trattino. Stime: passo, sbalzo anteriore, carreggiata, regimi di coppia, di potenza e massimo, rapporti del cambio, raggio delle gomme, ripartizione dei pesi, altezza del baricentro, resistenza (dalla velocità massima) e deportanza. L’altezza di 1,03 m è misurata dal piano di riferimento sotto il fondo: da terra sono circa 4 cm di più (stima).',
  },
  color: 0xdfe6ea, // white and silver
  shape: {
    b: [[0.0, 0.62], [0.0, 0.1], [0.03, 0.06], [0.98, 0.05], [1.0, 0.1], [0.96, 0.22], [0.92, 0.5], [0.85, 0.66], [0.76, 0.7], [0.6, 0.64], [0.45, 0.52], [0.3, 0.6], [0.16, 0.7]],
    c: [[0.72, 0.56], [0.62, 0.9], [0.56, 0.96], [0.3, 0.8], [0.06, 0.52]], cw: 0.5,
    parts: [{ p: [[0.05, 0.6], [0.05, 0.98], [0.55, 1.0], [0.5, 0.7]], w: 0.03 }],
    wings: [{ x: 0.04, y: 0.92, c: 0.3, s: 1.6 }],
  },
  en: {
    trait: 'Le Mans diesel, huge torque',
    description: 'The first hybrid to win the 24 Hours of Le Mans, in 2012: a 3.7-litre turbodiesel V6, a closed cockpit and a fin on the engine cover. The engine runs at low revs: change up early and trust the downforce.',
    notes: 'The hybrid version of 2012. NOT simulated: the electric front drive, 150 kW in all, allowed by the rules only above 120 km/h, with at most 500 kJ at a time from the flywheel. The car here has rear-wheel drive only and the 510 PS of the diesel: the real one was quicker out of fast corners. The electric braking that charges the flywheel is missing too. From one source only: mass (900 kg, the minimum of the rules) and top speed (325.2 km/h, the highest of the Audis in the first qualifying session at Le Mans in 2012; read in a summary of the official timing). Torque, tyres and driver aids from the Audi data sheet of 2013. No 0-100 was ever published, and the card shows a dash. Estimates: wheelbase, front overhang, track, engine speeds of torque and power and the highest one, gear ratios, tyre radius, weight distribution, height of the centre of gravity, drag (from the top speed) and downforce. The height of 1.03 m is measured from the reference plane under the floor: from the ground it is about 4 cm more (estimate).',
  },
} satisfies CarSource;
