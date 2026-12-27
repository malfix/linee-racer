import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lotus-49', name: 'Lotus 49C', year: 1970, category: 'formula',
    trait: 'Motore portante',
    description: 'Il motore Cosworth DFV è parte del telaio e regge da solo il retrotreno: uno schema che la Formula 1 usa ancora. È l’ultima versione, con ali davanti e tre piani dietro: vinse a Monaco nel 1970 all’ultima curva.',
    engine: { desc: 'V8 3,0 aspirato Cosworth DFV', liters: 3.0, kind: 'aspirato', position: 'centrale', cv: 436, cvRpm: 10000, nm: 332, nmRpm: 8500, redline: 10300, idle: 2500 },
    massKg: 540, frontPct: 38,
    dims: { length: 4.013, width: 1.93, height: 0.95, wheelbase: 2.489, track: 1.57, frontOverhang: 0.89, cgHeight: 0.3 },
    tyres: { front: 'Firestone 5.0/10.0-13', rear: 'Firestone 6.0/13.5-15', cls: 'slick68', rFront: 0.297, rRear: 0.339, wFront: 0.28, wRear: 0.38 },
    aero: { cd: 0.75, area: 1.3, cla: 0.9, aeroFront: 0.38 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', topKmh: 290, spread: 2.3, shiftTime: 0.2 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 280, vmaxEstimated: true },
    openWheel: true, race: true, ride: 2.4,
    notes: 'Versione: la 49C del 1970, con l’ala posteriore a tre piani di Monaco. Pubblicati: potenza (430 hp SAE a 10.000 giri), passo, lunghezza, carreggiate (1590 / 1549 mm: qui la media) e peso a secco sono quelli della 49B del 1969, da cui la 49C deriva; nessuna fonte ne dà di propri. Coppia: 245 lb ft, misurati sul DFV da 405 hp del 1967; altri danno 270 lb ft a 7000 giri. Stime: regime massimo, sbalzo anteriore (letto su un disegno di fianco messo in scala sul passo), larghezza (carreggiata posteriore più gomma; la 49 del 1967, con gomme strette, è data a 1,88 m), altezza (al roll-bar e all’ala), misure delle gomme (quelle di un’altra F1 su Firestone del 1969), ripartizione del peso, baricentro, aerodinamica, velocità massima e rapporti: quelli del suo cambio Hewland DG300 cambiavano a ogni pista. 0-100 e velocità massima: nessun dato pubblicato, e la scheda mette un trattino; la simulazione parte da una stima di 280 km/h.',
  },
  color: 0xff4a45, // the red of 1968-1970
  shape: {
    b: [[0.13, 0.13], [0.35, 0.09], [0.97, 0.09], [1.0, 0.16], [1.0, 0.34], [0.8, 0.55], [0.66, 0.61], [0.36, 0.63], [0.34, 0.75], [0.22, 0.75], [0.2, 0.58], [0.06, 0.55], [0.05, 0.3]],
    bw: 0.78,
    parts: [
      { p: [[0.37, 0.62], [0.35, 0.99], [0.34, 0.99], [0.33, 0.62]], w: 0.3 },
      { p: [[0.67, 0.6], [0.62, 0.76], [0.6, 0.68], [0.4, 0.66], [0.39, 0.62]], w: 0.5 },
    ],
    wings: [{ x: 0.93, y: 0.24, c: 0.27, s: 1.54 }, { x: 0.16, y: 0.72, c: 0.36, s: 1.02 }, { x: 0.1, y: 0.84, c: 0.24, s: 1.02 }, { x: 0.05, y: 0.96, c: 0.24, s: 1.02 }],
  },
  en: {
    trait: 'The engine is the chassis',
    description: 'The Cosworth DFV engine is part of the chassis and carries the rear suspension on its own: Formula 1 still builds cars this way. This is the last version, with wings on the nose and three planes behind: it won at Monaco in 1970 at the last corner.',
    notes: 'Version: the 49C of 1970, with the three-plane rear wing of Monaco. Published: power (430 SAE hp at 10,000 rpm), wheelbase, length, tracks (1590 / 1549 mm: the mean is used) and dry weight are those of the 1969 49B it was made from; no source gives its own. Torque: 245 lb ft, measured on the 405 hp DFV of 1967; others give 270 lb ft at 7000 rpm. Estimated: redline, front overhang (read off a side drawing scaled on the wheelbase), width (rear track plus tyre; the 1967 car on narrow tyres is given as 1.88 m), height (to the roll hoop and the wing), tyre sizes (those of another F1 car on Firestones in 1969), weight distribution, centre of gravity, aerodynamics, top speed and gear ratios: those of its Hewland DG300 changed at every circuit. 0-100 and top speed: no published figure was found, and the card shows a dash; the simulation starts from an estimate of 280 km/h.',
  },
} satisfies CarSource;
