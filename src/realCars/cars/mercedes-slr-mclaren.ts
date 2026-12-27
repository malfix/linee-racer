import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mercedes-slr-mclaren', name: 'Mercedes-Benz SLR McLaren', year: 2003, category: 'hyper',
    trait: 'Muso lunghissimo, V8 con compressore',
    description: 'Una Mercedes costruita dalla McLaren in Inghilterra, con la scocca in fibra di carbonio. Il V8 con compressore da 626 CV sta dietro le ruote anteriori e gli scarichi escono di fianco, prima delle porte. Ha coppia a ogni regime e freni carboceramici, ma anche un cambio automatico a cinque marce e quasi 1.700 kg.',
    engine: { desc: 'V8 5,4 compressore (M155)', liters: 5.439, kind: 'compressore', position: 'anteriore', cv: 626, cvRpm: 6500, nm: 780, nmRpm: 3250, nmRpmEnd: 5000, redline: 7000 },
    massKg: 1693, frontPct: 49,
    dims: { length: 4.656, width: 1.908, height: 1.261, wheelbase: 2.7, track: 1.604, frontOverhang: 0.966, cgHeight: 0.47 },
    tyres: { front: '245/40 ZR18', rear: '295/35 ZR18', cls: 'sport' },
    aero: { cd: 0.374, area: 2.1, cla: 0.1 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'automatico', ratios: [3.56, 2.19, 1.41, 1, 0.831], topKmh: 345 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.8, vmax: 334 },
    notes: 'È la coupé del 2003-2004, non la 722 né la Roadster. 1.768 kg in ordine di marcia, 1.693 senza il conducente (75 kg); altre fonti danno 1.743 e 1.668 kg. Larghezza senza specchietti. Carreggiate 1.638 e 1.569 mm: qui la media. Da una fonte sola: regime massimo (libretto di uso del 2007, stesso motore), ripartizione dei pesi 49/51, carreggiate, sbalzo anteriore, rapporti del cambio (altri danno 3,59 per la prima dello stesso cambio Mercedes). Rapporto al ponte non trovato: ricavato dalla velocità a fondo scala in quinta, stima. Differenziale aperto, con il controllo elettronico della trazione: nessuna fonte letta parla di autobloccante, stima. Area frontale, deportanza e altezza del baricentro: stima. L’alettone mobile non è simulato.',
  },
  color: 0xdce3ea, // silver
  shape: {
    b: [[0.0, 0.6], [0.02, 0.27], [0.06, 0.16], [0.94, 0.11], [0.98, 0.16], [1.0, 0.42], [0.965, 0.53], [0.85, 0.63], [0.7, 0.7], [0.56, 0.74], [0.3, 0.76], [0.1, 0.78], [0.02, 0.74]],
    c: [[0.55, 0.73], [0.42, 0.95], [0.34, 1.0], [0.26, 0.97], [0.08, 0.77]], cw: 0.74,
  },
  en: {
    trait: 'Endless nose, supercharged V8',
    description: 'A Mercedes built by McLaren in England, with a carbon-fibre body shell. The 626 PS supercharged V8 sits behind the front wheels and the exhausts come out of the sides, ahead of the doors. It has torque at any speed and carbon-ceramic brakes, but also a five-speed automatic gearbox and almost 1,700 kg.',
    notes: 'This is the coupé of 2003-2004, not the 722 nor the Roadster. 1,768 kg ready to drive, 1,693 without the driver (75 kg); other sources give 1,743 and 1,668 kg. Width without mirrors. Tracks 1,638 and 1,569 mm: the mean is used here. From one source only: rev limit (owner’s manual of 2007, same engine), 49/51 weight distribution, tracks, front overhang, gear ratios (others give 3.59 for the first gear of the same Mercedes gearbox). Final drive not found: worked out from the speed at the redline in fifth, estimated. Open differential, with electronic traction control: no source read mentions a limited-slip one, estimated. Frontal area, downforce and centre of gravity height: estimated. The movable spoiler is not simulated.',
  },
} satisfies CarSource;
