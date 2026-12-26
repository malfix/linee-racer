import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-300sl', name: 'Mercedes-Benz 300 SL Gullwing', year: 1954, category: 'classic',
    trait: 'Innovazione e velocità',
    description: 'Prima auto di serie a quattro tempi con iniezione diretta, telaio a traliccio e porte ad ali di gabbiano. Freni a tamburo e retrotreno a semiassi oscillanti: al limite il posteriore scappa.',
    engine: { desc: '6 cilindri in linea 3,0 iniezione', liters: 3.0, kind: 'aspirato', position: 'anteriore', cv: 215, cvRpm: 5800, nm: 275, nmRpm: 4600, redline: 6400 },
    massKg: 1295, frontPct: 48,
    dims: { length: 4.52, width: 1.79, height: 1.3, wheelbase: 2.4, track: 1.41, frontOverhang: 0.77, cgHeight: 0.5 },
    tyres: { front: '6.50-15', rear: '6.50-15', cls: 'tele', rFront: 0.34, rRear: 0.34, wFront: 0.165, wRear: 0.165 },
    aero: { cd: 0.38, area: 1.85 },
    drive: 'RWD', diff: 'aperto',
    // published ratios; several axles were offered: 3.64 is the standard one from the 41st car
    gearbox: { gears: 4, type: 'manuale', ratios: [3.34, 1.97, 1.39, 1], finalDrive: 3.64, shiftTime: 0.35 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: 9.3, vmax: 235 },
    rearGrip: 1.0, maxSteer: 0.5,
    notes: 'Potenza DIN (240 hp SAE lordi). Semiassi oscillanti: grip posteriore ridotto. Ponte 3,64 di serie: a 6.400 giri in quarta sono circa 225 km/h.',
  },
  color: 0xd9dde3,
  shape: {
    b: [[0.0, 0.36], [0.0, 0.18], [0.04, 0.12], [0.96, 0.12], [1.0, 0.24], [0.98, 0.38], [0.84, 0.48], [0.6, 0.54], [0.3, 0.55], [0.06, 0.46]],
    c: [[0.6, 0.54], [0.5, 0.95], [0.33, 0.96], [0.16, 0.52]], cw: 0.78,
  },
  en: {
    trait: 'Innovation and speed',
    description: 'The first four-stroke production car with direct injection, a spaceframe chassis and gullwing doors. Drum brakes and a swing-axle rear: at the limit the rear lets go.',
    notes: 'DIN power (240 hp SAE gross). Swing axles: reduced rear grip. Standard 3.64 axle: 6,400 rpm in fourth is about 225 km/h.',
  },
} satisfies CarSource;
