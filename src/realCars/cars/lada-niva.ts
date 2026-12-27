import type { CarSource } from '../source';

export default {
  // The first Niva, the 2121 of 1977 (horizontal tail lamps, high loading sill), not the 21213 of the 1990s. Read in: auto-data.net
  // (78 hp at 5400, 120 Nm at 3000, 1150 kg, 3720 x 1680 x 1640, 2200, tracks 1430 / 1400, 132 km/h, 0-100 in 23 s); a period page
  // in English (12'2.5", 2535 lb, same tracks, 0-62 mph in 23 s); Wikipedia RU (1150 kg, 132 km/h, gearbox 3.242 / 1.989 / 1.289 / 1);
  // Za Rulem 8/1979 (final drive 4.3, transfer box 1.2 and 2.135, gearbox as in the 2106).
  // Tyres: kolesa.ru, 'history of the standard tyres of the VAZ cars' (cross-ply 6.95-16 from the start), and drums at the rear.
  // finalDrive = 4.3 x 1.2, the high range. Axles of 4.1 and 3.9 are in the manuals of later cars; so is a 3.67 / 2.10 / 1.36 box, which
  // one history of the car (Za Rulem) gives to the first ones too.
  spec: {
    id: 'lada-niva', name: 'Lada Niva (VAZ-2121)', year: 1977, category: 'rally',
    trait: 'Fuoristrada a scocca portante',
    description: 'Fari tondi, frecce sopra la mascherina, tre porte e tanta luce sotto: scocca portante, molle elicoidali e trazione integrale permanente, quando quasi tutte le fuoristrada avevano telaio e balestre. Con 78 CV, in pista conta non perdere mai lo slancio.',
    engine: { desc: '4 cilindri 1,6 aspirato', liters: 1.569, kind: 'aspirato', position: 'anteriore', cv: 78, cvRpm: 5400, nm: 120, nmRpm: 3000, redline: 6000, idle: 850 },
    massKg: 1150, frontPct: 57,
    dims: { length: 3.72, width: 1.68, height: 1.64, wheelbase: 2.2, track: 1.415, frontOverhang: 0.68, cgHeight: 0.66 },
    tyres: { front: '6.95-16', rear: '6.95-16', cls: 'tassellate', rFront: 0.34, rRear: 0.34, wFront: 0.175, wRear: 0.175 },
    aero: { cd: 0.536, area: 2.3 },
    drive: 'AWD', awdFront: 0.5, diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [3.242, 1.989, 1.289, 1], finalDrive: 5.16 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 23, vmax: 132 },
    ride: 1.4,
    notes: 'È la prima Niva, la 2121 del 1977, con i fanali orizzontali e la soglia di carico alta. Rapporti reali, con il riduttore in marce alte (1,2) e gli assali a 4,3; ponte e riduttore da una sola fonte (una rivista del 1979), e un’altra dà alle prime tre marce 3,67, 2,10 e 1,36. Potenza: altre fonti danno 80 CV. Coppia: una sola fonte, un’altra dà 116 Nm a 3.400 giri. Lo 0-100 è 23 s in due fonti, 20 in un’altra. Lunghezza: altre fonti danno 3,74 m. Cx da una sola fonte. Carreggiata: media tra 1,43 davanti e 1,40 dietro. Differenziale centrale simulato senza blocco. Stime: area frontale, ripartizione dei pesi, altezza del baricentro, sbalzo anteriore, regime massimo e minimo, raggio e larghezza delle gomme, frequenza delle sospensioni.',
  },
  color: 0xffb03a, // the orange-yellow of many cars of the 1970s
  shape: {
    b: [[0, 0.33], [0.05, 0.27], [0.95, 0.27], [1, 0.33], [0.985, 0.6], [0.95, 0.64], [0.66, 0.68], [0.03, 0.68], [0.02, 0.45]],
    c: [[0.66, 0.68], [0.56, 0.97], [0.45, 1], [0.17, 0.98], [0.12, 0.93], [0.03, 0.68]], cw: 0.84,
  },
  en: {
    trait: 'Off-roader with a unitary body',
    description: 'Round headlamps, indicators above the grille, three doors and plenty of air under the body: a unitary shell, coil springs and permanent four-wheel drive, when most off-roaders had a chassis and leaf springs. With 78 PS, what matters on track is never losing momentum.',
    notes: 'It is the first Niva, the 2121 of 1977, with horizontal tail lamps and a high loading sill. Real ratios, with the transfer box in high range (1.2) and 4.3 axles; axles and transfer box from a single source (a magazine of 1979), and another gives the first three gears 3.67, 2.10 and 1.36. Power: other sources give 80 PS. Torque: a single source, another gives 116 Nm at 3,400 rpm. The 0-100 time is 23 s in two sources, 20 in another. Length: other sources give 3.74 m. Drag coefficient from a single source. Track: mean of 1.43 at the front and 1.40 at the rear. Centre differential simulated without its lock. Estimates: frontal area, weight distribution, height of the centre of gravity, front overhang, highest and idle engine speed, radius and width of the tyres, suspension frequency.',
  },
} satisfies CarSource;
