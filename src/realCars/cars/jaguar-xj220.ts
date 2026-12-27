import type { CarSource } from '../source';

export default {
  spec: {
    id: 'jaguar-xj220', name: 'Jaguar XJ220', year: 1992, category: 'hyper',
    trait: 'Velocità massima',
    description: 'Presentata con un V12 e quattro ruote motrici, arrivò nel 1992 con un V6 biturbo e la sola trazione posteriore: 341,7 km/h a Nardò. Lunga, bassa e larga due metri, senza ABS né altri aiuti.',
    engine: { desc: 'V6 3,5 biturbo JRV-6', liters: 3.5, kind: 'turbo', position: 'centrale', cv: 550, cvRpm: 7200, nm: 644, nmRpm: 4500, redline: 7400 },
    massKg: 1470, frontPct: 42,
    // front overhang from photographs; one source gives 1.65 m for both tracks
    dims: { length: 4.93, width: 2.009, height: 1.15, wheelbase: 2.64, track: 1.65, frontOverhang: 1.13, cgHeight: 0.43 },
    tyres: { front: '255/45 ZR17', rear: '345/35 ZR18', cls: 'sport90' },
    // downforce at 200 mph: 270 kg in one source, 318 in another, which make ClA 0.54 and 0.64. The 3,000 lb often repeated is over four times that
    aero: { cd: 0.36, area: 1.85, cla: 0.6 },
    drive: 'RWD', diff: 'autobloccante',
    // the 2.88 axle of other tables would make 390 km/h at the 7,400 rpm of the limiter; with 3.364 it is about 335-340, as measured
    gearbox: { gears: 5, type: 'manuale', ratios: [3, 1.95, 1.42, 1.09, 0.85], finalDrive: 3.364 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 3.8, vmax: 341.7 },
    notes: 'Velocità: 341,7 km/h (212,3 mph) misurati a Nardò nel 1992 con i catalizzatori e il limitatore di serie a 7.400 giri; senza catalizzatori e con il limitatore a 7.900 furono 349,4 (217,1 mph). 0-100 da due tabelle, senza il nome di chi lo misurò; altre fonti danno 3,6 e 4,2 s, e da 0 a 60 mph le prove vanno da 3,6 a 4,8 s. Massa in ordine di marcia; altre fonti da 1.350 a 1.456 kg. Da una sola fonte: ponte 3,364 (altre danno 2,88, che con quel limitatore non torna), carreggiata e ripartizione dei pesi. Stime: baricentro, area frontale, sbalzo anteriore (dalle fotografie) e deportanza, tra i 270 e i 318 kg a 322 km/h di due fonti; altre ne dichiarano 1.360.',
  },
  color: 0xc6d2e4, // silver, the colour of most of them
  shape: {
    b: [[0.0, 0.74], [0.02, 0.4], [0.1, 0.16], [0.34, 0.12], [0.96, 0.1], [1.0, 0.18], [0.99, 0.36], [0.9, 0.55], [0.8, 0.7], [0.68, 0.72], [0.45, 0.76], [0.2, 0.83], [0.08, 0.76]],
    c: [[0.72, 0.72], [0.57, 0.97], [0.45, 1.0], [0.36, 0.96], [0.16, 0.8]], cw: 0.64,
    wings: [{ x: 0.05, y: 0.78, c: 0.42, s: 1.75 }],
  },
  en: {
    trait: 'Top speed',
    description: 'Unveiled with a V12 and four-wheel drive, it arrived in 1992 with a twin-turbo V6 and rear-wheel drive only: 341.7 km/h at Nardò. Long, low and two metres wide, with no ABS or other aids.',
    notes: 'Speed: 341.7 km/h (212.3 mph) measured at Nardò in 1992 with the catalysts and the standard 7,400 rpm limiter; without catalysts and with the limiter at 7,900 it was 349.4 (217.1 mph). 0-100 from two tables that do not say who measured it; other sources give 3.6 and 4.2 s, and road tests from 0 to 60 mph go from 3.6 to 4.8 s. Kerb weight; other sources from 1,350 to 1,456 kg. From one source only: the 3.364 axle (others give 2.88, which does not fit that limiter), track and weight distribution. Estimates: centre of gravity, frontal area, front overhang (from photographs) and downforce, between the 270 and 318 kg at 322 km/h of two sources; others claim 1,360.',
  },
} satisfies CarSource;
