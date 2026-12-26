import type { CarSource } from '../source';

/**
 * Sprinter Trueno 1600 GT APEX, three doors, first series (1983-1985), Japan.
 * Toyota's own vehicle lineage page: 4205 x 1625 x 1335 mm, wheelbase 2400, 130 PS at 6600 (gross JIS).
 * aeu86.org: tracks 1355/1345, 53% on the front, T50 ratios and 4.300 final drive, Cd 0.35, 0-100 in 8.5 s
 * and 200 km/h (the export car, 124 PS DIN). ateupwithmotor.com: 940 kg, Cd 0.35, 185/70 HR13, 7500 rpm,
 * and a limiter at 180 km/h in Japan. Wikipedia: 149 Nm gross; the limited-slip differential was an option.
 * Estimates: height of the centre of gravity, frontal area.
 */
export default {
  spec: {
    id: 'toyota-ae86', name: 'Toyota Sprinter Trueno AE86', year: 1983, category: 'sport',
    trait: 'Leggera, trazione posteriore',
    description: 'La piccola coupé giapponese con i fari a scomparsa: bialbero 16 valvole che ama girare in alto, meno di mille chili e trazione posteriore. Pochi cavalli, da non sprecare.',
    engine: { desc: '4 cilindri 1,6 aspirato 4A-GE', liters: 1.6, kind: 'aspirato', position: 'anteriore', cv: 130, cvRpm: 6600, nm: 149, nmRpm: 5200, redline: 7500, gross: true },
    massKg: 940, frontPct: 53,
    dims: { length: 4.205, width: 1.625, height: 1.335, wheelbase: 2.4, track: 1.35, frontOverhang: 0.85, cgHeight: 0.49 },
    tyres: { front: '185/70 HR13', rear: '185/70 HR13', cls: 'radiale70' },
    aero: { cd: 0.35, area: 1.8 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.587, 2.022, 1.384, 1, 0.861], finalDrive: 4.3 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 8.5, vmax: 200 },
    notes: 'Sprinter Trueno 1600 GT APEX a tre porte, prima serie. Potenza e coppia sono lorde (JIS): al netto sono circa 110 CV. Peso di fabbrica, 940 kg. L’autobloccante era un optional. Lo 0-100 e la velocità massima sono quelli della versione europea, senza il limitatore giapponese a 180 km/h. Altezza del baricentro e area frontale sono stime.',
  },
  color: 0xf4f4ee, // high-tech two-tone: white over black
  shape: {
    b: [[0.0, 0.44], [0.0, 0.2], [0.03, 0.14], [0.97, 0.14], [1.0, 0.2], [1.0, 0.42], [0.98, 0.48], [0.72, 0.62], [0.2, 0.66], [0.02, 0.66]],
    c: [[0.72, 0.62], [0.57, 0.97], [0.36, 0.98], [0.03, 0.67]], cw: 0.82,
  },
  en: {
    trait: 'Light, rear-wheel drive',
    description: 'The small Japanese coupé with pop-up headlamps: a 16-valve twin-cam that loves to rev, under a thousand kilos and rear-wheel drive. Not much power, so do not waste it.',
    notes: 'Sprinter Trueno 1600 GT APEX, three doors, first series. Power and torque are gross figures (JIS): net, about 110 hp. Factory weight, 940 kg. The limited-slip differential was an option. The 0-100 time and the top speed are those of the European version, without the Japanese limiter at 180 km/h. Height of the centre of gravity and frontal area are estimates.',
  },
} satisfies CarSource;
