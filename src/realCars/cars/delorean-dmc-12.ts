import type { CarSource } from '../source';

export default {
  spec: {
    id: 'delorean-dmc-12', name: 'DeLorean DMC-12', year: 1981, category: 'classic',
    trait: 'Acciaio nudo, motore a sbalzo',
    description: 'Porte ad ali di gabbiano e pannelli in acciaio inox satinato, senza vernice. Il V6 sta dietro l’asse posteriore, con quasi due terzi del peso: la trazione è buona, ma i cavalli sono pochi. In curva il muso è leggero, e se si alza il piede di colpo la coda gira.',
    engine: { desc: 'V6 2,85 aspirato (PRV)', liters: 2.849, kind: 'aspirato', position: 'posteriore', cv: 132, cvRpm: 5500, nm: 207, nmRpm: 2750, redline: 6300 },
    // 2,718 lb as declared; the road test of December 1981 weighed 2,840 lb ready to drive
    massKg: 1233, massRunKg: 1288, frontPct: 35,
    dims: { length: 4.267, width: 1.988, height: 1.14, wheelbase: 2.408, track: 1.589, frontOverhang: 0.9, cgHeight: 0.48 },
    tyres: { front: '195/60 HR14', rear: '235/60 HR15', cls: 'radiale70' },
    aero: { cd: 0.34, area: 1.83 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.364, 2.059, 1.381, 1.057, 0.8205], finalDrive: 3.44 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 9.4, vmax: 209 },
    notes: 'Versione americana del 1981 con catalizzatore e cambio manuale: 130 hp SAE netti e 153 lb-ft; le poche auto europee senza catalizzatore ne avevano circa 155. 1.233 kg dichiarati, 1.288 kg in ordine di marcia nella prova di Road & Track del dicembre 1981. Velocità massima dichiarata: la stessa prova misurò 175 km/h, e circa 10,5 s da 0 a 60 mph. Regime massimo da una sola fonte. Area frontale, sbalzo anteriore, altezza del baricentro e differenziale aperto: stima.',
  },
  color: 0xd3dde8, // bare brushed stainless steel, a cold grey
  shape: {
    b: [[0.0, 0.62], [0.01, 0.3], [0.05, 0.17], [0.95, 0.15], [1.0, 0.26], [1.0, 0.44], [0.98, 0.52], [0.7, 0.67], [0.3, 0.76], [0.02, 0.74]],
    c: [[0.7, 0.67], [0.48, 0.97], [0.38, 1.0], [0.28, 0.97], [0.04, 0.74]], cw: 0.7,
  },
  en: {
    trait: 'Bare steel, engine behind the axle',
    description: 'Gullwing doors and panels of brushed stainless steel, with no paint. The V6 sits behind the rear axle, with almost two thirds of the weight: traction is good, power is modest. In corners the nose is light, and if you lift off suddenly the tail comes round.',
    notes: '1981 American version with catalytic converter and manual gearbox: 130 SAE net hp and 153 lb-ft; the few European cars without the converter had about 155. 1,233 kg declared, 1,288 kg ready to drive in the Road & Track test of December 1981. Top speed as declared: the same test measured 175 km/h, and about 10.5 s from 0 to 60 mph. Maximum engine speed from one source only. Frontal area, front overhang, centre of gravity height and open differential: estimated.',
  },
} satisfies CarSource;
