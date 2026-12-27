import type { CarSource } from '../source';

/**
 * Skyline GT-R (BNR32), the standard road car of 1989, Japan; not the V-Spec (17 inch wheels, 1480 kg) nor the N1.
 * Nissan Heritage and Wikipedia: 4545 x 1755 x 1340 mm, wheelbase 2615, tracks 1480/1480, 1430 kg, 280 PS at 6800
 * and 353 Nm at 4400; Wikipedia: about 332 PS measured at the flywheel.
 * Gears 3.214/1.925/1.302/1.000/0.752 and final drive 4.111: Speedtek's table of the original FS5R30A box; the same
 * ratios from OS Giken and the final drive from Motor Matchup, which also gives Cd 0.40 and 57% on the front (its only source).
 * Tyres 225/50 R16: GTR USA Blog on the original 16x8 wheels (the 225/55 R16 on Wikipedia is the Nismo's).
 * 0-100 in 5.4 s: Wheels, May 1991 (Evo quotes 5.6 claimed to 62 mph, a CAR test 4.8). 251 km/h: Evo, 156 mph claimed.
 * Estimates: front overhang (measured on the 3D model), redline, height of the centre of gravity, frontal area, lift,
 * end of the torque plateau, share of torque to the front.
 */
export default {
  spec: {
    id: 'nissan-skyline-r32', name: 'Nissan Skyline GT-R R32', year: 1989, category: 'sport',
    trait: 'La prima Godzilla',
    description: 'Riporta il nome GT-R dopo 16 anni, con il sei cilindri biturbo RB26 e l’integrale che manda coppia davanti solo quando serve. In pista vinceva così tanto che in Australia la chiamarono Godzilla. Dichiarata 280 CV, in realtà circa 330.',
    engine: { desc: '6 cilindri in linea 2,6 biturbo RB26DETT', liters: 2.6, kind: 'turbo', position: 'anteriore', cv: 330, cvRpm: 6800, nm: 353, nmRpm: 4400, nmRpmEnd: 5500, redline: 8000, declaredCv: 280 },
    massKg: 1430, frontPct: 57,
    dims: { length: 4.545, width: 1.755, height: 1.34, wheelbase: 2.615, track: 1.48, frontOverhang: 0.96, cgHeight: 0.5 },
    tyres: { front: '225/50 R16', rear: '225/50 R16', cls: 'sport90' },
    aero: { cd: 0.4, area: 1.95, cla: 0.1 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.214, 1.925, 1.302, 1, 0.752], finalDrive: 4.111 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 5.4, vmax: 251 },
    notes: 'BNR32 di serie del 1989, non la V-Spec né la N1, senza il limitatore giapponese a 180 km/h. Potenza reale misurata al volano da prove indipendenti; il dato ufficiale è 280 CV. Sono stime: sbalzo anteriore (preso dal modello 3D), regime massimo, altezza del baricentro, area frontale, portanza, regime in cui la coppia comincia a calare e quota di coppia all’anteriore. Il peso sull’asse anteriore viene da una sola fonte.',
  },
  color: 0xb9c3d2, // gun grey metallic, lightened
  shape: {
    b: [[0.0, 0.5], [0.0, 0.16], [0.03, 0.12], [0.97, 0.1], [1.0, 0.18], [1.0, 0.42], [0.97, 0.5], [0.7, 0.62], [0.2, 0.68], [0.01, 0.68]],
    c: [[0.7, 0.62], [0.55, 0.97], [0.34, 0.98], [0.17, 0.68]], cw: 0.8,
    wings: [{ x: 0.05, y: 0.82, c: 0.22, s: 1.35 }],
  },
  en: {
    trait: 'The first Godzilla',
    description: 'It brought the GT-R name back after 16 years, with the RB26 twin-turbo straight six and all-wheel drive that sends torque to the front only when needed. It won so much on track that Australia named it Godzilla. Rated at 280 PS, really about 330.',
    notes: 'Standard BNR32 of 1989, not the V-Spec or the N1, without the Japanese 180 km/h limiter. The real power was measured at the flywheel in independent tests; the official figure is 280 PS. Estimates: front overhang (taken from the 3D model), redline, height of the centre of gravity, frontal area, lift, the engine speed where the torque starts to fall, and the share of torque to the front. The weight on the front axle comes from a single source.',
  },
} satisfies CarSource;
