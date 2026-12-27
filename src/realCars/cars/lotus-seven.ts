import type { CarSource } from '../source';

export default {
  spec: {
    id: 'lotus-seven', name: 'Lotus Seven S3', year: 1968, category: 'classic',
    trait: 'Solo l’essenziale',
    description: 'Un telaio di tubi, pannelli di alluminio, due sedili e nessuna porta: 549 kg. Il motore è il 1600 della Ford Cortina GT, 85 cavalli. Scatta e cambia direzione come poche, ma il parabrezza verticale e le ruote all’aria la fermano a 163 km/h.',
    engine: { desc: '4 cilindri 1,6 aspirato Ford', liters: 1.599, kind: 'aspirato', position: 'anteriore', cv: 85, cvRpm: 5500, nm: 138, nmRpm: 4000, redline: 6000 },
    massKg: 549, massRunKg: 580, frontPct: 48,
    dims: { length: 3.378, width: 1.532, height: 1.11, wheelbase: 2.26, track: 1.283, frontOverhang: 0.445, cgHeight: 0.42 },
    // 145 SR13: 566 mm across when new, and rolling 2% under that, as for the other cars
    tyres: { front: '145 SR13', rear: '145 SR13', cls: 'radiale70', rFront: 0.277, rRear: 0.277, wFront: 0.145, wRear: 0.145 },
    aero: { cd: 0.7, area: 1.2 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.97, 2.01, 1.39, 1], finalDrive: 3.77 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 163 },
    notes: 'È la terza serie (1968-1970) con il Ford 1600 crossflow della Cortina GT, non la Twin Cam SS, la quarta serie né una Caterham. Potenza: 84 bhp a 5.500 giri (85 CV) per più fonti. Coppia: 102 lb ft (138 Nm) per due fonti, il regime di 4.000 giri da una sola. Velocità massima: 101 miglia orarie (163 km/h) per due fonti. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; per 0-60 mph (97 km/h) la stessa fonte dà 7,7 s nel testo e 8,3 s in tabella. Peso: 549 kg per Lotus; la scheda di Motorsport Australia dà 547-570 kg a secco e una rivista 579-590 kg, da cui i 580 kg in ordine di marcia usati nella simulazione (stima). Passo 2.260 mm, lunghezza 3.378 mm e carreggiate 1.244 e 1.321 mm (qui la media) dalla sola scheda di Motorsport Australia; altre fonti danno un passo di 2.236 o 2.286 mm e una lunghezza di 3.670 mm. Larghezza 1.532 mm per due fonti, altezza 1.110 mm da una sola. Rapporti del cambio: quelli pubblicati per la Cortina GT, da cui vengono motore e cambio, non per la Seven. Ponte 3,77, quello di serie secondo Bonhams; un’altra inserzione dà 3,7. Gomme: 145 SR13, le radiali a richiesta tra quelle di primo equipaggiamento; di serie erano 5.20-13 a tele incrociate, che rotolano quasi con lo stesso raggio. Un rivenditore dà 165 R13 e la scheda australiana 185/60 13. Il raggio di rotolamento (277 mm) è ricavato dal diametro della misura. Cx tra 0,65 e 0,75 da una sola fonte per tutte le Seven: qui 0,70. Freni a disco davanti, a tamburo dietro. Stime: ripartizione dei pesi, altezza del baricentro, area frontale, sbalzo anteriore, regime massimo, mescola, rigidezza delle sospensioni (quella della categoria), differenziale aperto. Il disegno ha la guida a sinistra, come il modello 3D da cui viene.',
  },
  color: 0xff8a3a, // orange nose and wings on a bare aluminium body
  shape: {
    b: [[0.06, 0.66], [0.06, 0.24], [0.12, 0.18], [0.9, 0.18], [1.0, 0.25], [1.0, 0.53], [0.93, 0.63], [0.84, 0.68], [0.48, 0.72], [0.45, 0.48], [0.29, 0.46], [0.26, 0.68]],
    bw: 1.0,
    parts: [
      { p: [[0.47, 0.72], [0.485, 0.72], [0.44, 1.0], [0.425, 1.0]], w: 0.94 },
      { p: [[0.3, 0.46], [0.38, 0.46], [0.37, 0.98], [0.32, 0.98]], w: 0.3 },
      { p: [[0.52, 0.32], [0.74, 0.53], [0.86, 0.62], [0.96, 0.5], [0.95, 0.54], [0.86, 0.65], [0.74, 0.57]], w: 1.53 },
    ],
  },
  en: {
    trait: 'Only the essentials',
    description: 'A frame of tubes, aluminium panels, two seats and no doors: 549 kg. The engine is the 1600 of the Ford Cortina GT, 85 PS. Few cars jump off the line or change direction like it, but the upright windscreen and the wheels out in the air stop it at 163 km/h.',
    notes: 'This is the Series 3 (1968-1970) with the crossflow Ford 1600 of the Cortina GT, not the Twin Cam SS, the Series 4 or a Caterham. Power: 84 bhp at 5,500 rpm (85 PS) in several sources. Torque: 102 lb ft (138 Nm) in two sources, its 4,000 rpm in only one. Top speed: 101 mph (163 km/h) in two sources. 0-100: no published figure was found, and the card shows a dash; for 0-60 mph (97 km/h) one and the same source gives 7.7 s in its text and 8.3 s in its table. Weight: 549 kg according to Lotus; the Motorsport Australia form gives 547-570 kg dry and a magazine 579-590 kg, hence the 580 kg in running order used by the simulation (estimated). Wheelbase of 2,260 mm, length of 3,378 mm and tracks of 1,244 and 1,321 mm (their mean here) from the Motorsport Australia form alone; other sources give a wheelbase of 2,236 or 2,286 mm and a length of 3,670 mm. Width of 1,532 mm in two sources, height of 1,110 mm in only one. Gear ratios: those published for the Cortina GT, where engine and gearbox come from, not for the Seven. The 3.77 axle is the standard one according to Bonhams; another advertisement gives 3.7. Tyres: 145 SR13, the radial option of the original equipment; the standard ones were 5.20-13 cross-plies, whose rolling radius is about the same. One dealer gives 165 R13 and the Australian form 185/60 13. The rolling radius (277 mm) is worked out from the diameter of that size. A Cd between 0.65 and 0.75 comes from a single source, for every Seven: 0.70 here. Disc brakes at the front, drums at the rear. Estimates: weight distribution, height of the centre of gravity, frontal area, front overhang, highest engine speed, tyre compound, stiffness of the suspension (that of its category), open differential. The drawing is left-hand drive, like the 3D model it comes from.',
  },
} satisfies CarSource;
