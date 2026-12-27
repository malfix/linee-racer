import type { CarSource } from '../source';

/**
 * The first R35 (model code CBA-R35), as sold in Japan from December 2007: the
 * makers' agreement on 280 PS was over, and its 480 PS are the declared ones.
 * Size, tracks, weight, power and torque: Nissan's heritage page and a copy of
 * the Japanese specification sheet. Gear ratios and final drive: that copy, and
 * Nissan's own sheet of the later GT-R Nismo, with the same numbers.
 */
export default {
  spec: {
    id: 'nissan-gt-r-r35', name: 'Nissan GT-R R35', year: 2007, category: 'sport',
    trait: 'Cambio al posteriore',
    description: 'V6 biturbo da 480 CV montato a mano e cambio a doppia frizione dietro, vicino alle ruote motrici. Nasce posteriore: manda coppia all’anteriore quando serve. Quattro fanali tondi, come le Skyline GT-R.',
    engine: { desc: 'V6 3,8 biturbo VR38DETT', liters: 3.8, kind: 'turbo', position: 'anteriore', cv: 480, cvRpm: 6400, nm: 588, nmRpm: 3200, nmRpmEnd: 5200, redline: 7000 },
    massKg: 1740, frontPct: 54,
    dims: { length: 4.655, width: 1.895, height: 1.37, wheelbase: 2.78, track: 1.595, frontOverhang: 0.94, cgHeight: 0.49 },
    tyres: { front: '255/40 ZR20', rear: '285/35 ZR20', cls: 'sport' },
    aero: { cd: 0.27, area: 2.2, cla: 0.1 },
    drive: 'AWD', awdFront: 0.3, diff: 'autobloccante',
    gearbox: { gears: 6, type: 'doppia frizione', ratios: [4.056, 2.301, 1.595, 1.248, 1.001, 0.796], finalDrive: 3.7 },
    brakes: 'dischi', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.6, vmax: 310 },
    notes: 'Versione giapponese del dicembre 2007 (CBA-R35), senza il limitatore a 180 km/h: 480 CV sono il dato della Nissan per il Giappone (in America 480 hp, in Europa dal 2009 485 CV). Carreggiata: media di 1.590 e 1.600 mm. Lo 0-100 in 3,6 s e i 310 km/h sono dichiarati dalla Nissan, letti sulla stampa (altre fonti: 3,5 e 3,7 s, 300 e 308 km/h). Pesi 54/46 e regime massimo di 7.000 giri: una sola fonte. Stime: area frontale, deportanza (la Nissan la dichiara senza cifre), altezza del baricentro, sbalzo anteriore (letto sulle fotografie) e il 30% di coppia fissa all’anteriore, che sull’auto vera varia da 0 a 50.',
  },
  color: 0xc6d6ea, // Ultimate Metal Silver
  shape: {
    b: [[0.0, 0.42], [0.01, 0.2], [0.06, 0.1], [0.97, 0.09], [1.0, 0.12], [0.985, 0.45], [0.93, 0.6], [0.8, 0.69], [0.65, 0.72], [0.3, 0.74], [0.04, 0.71], [0.01, 0.58]],
    c: [[0.67, 0.71], [0.53, 0.96], [0.45, 1.0], [0.36, 0.98], [0.25, 0.87], [0.12, 0.73]], cw: 0.8,
    wings: [{ x: 0.08, y: 0.79, c: 0.18, s: 1.25 }],
  },
  en: {
    trait: 'Gearbox at the rear',
    description: 'Hand-built 480 PS twin-turbo V6, with the dual-clutch gearbox at the back, next to the driven wheels. Rear-driven at heart: it sends torque to the front when needed. Four round tail lamps, like the Skyline GT-Rs.',
    notes: 'Japanese version of December 2007 (CBA-R35), without the 180 km/h limiter: 480 PS is Nissan’s figure for Japan (480 hp in America, 485 PS in Europe from 2009). Track: mean of 1,590 and 1,600 mm. The 0-100 in 3.6 s and the 310 km/h are Nissan’s claims, read in the press (other sources: 3.5 and 3.7 s, 300 and 308 km/h). The 54/46 weight split and the 7,000 rpm redline come from one source. Estimates: frontal area, downforce (Nissan claims it without figures), centre of gravity height, front overhang (read off photographs) and the fixed 30% of torque to the front, which on the real car varies from 0 to 50.',
  },
} satisfies CarSource;
