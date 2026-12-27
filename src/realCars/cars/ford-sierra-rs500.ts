import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ford-sierra-rs500', name: 'Ford Sierra RS500 Cosworth', year: 1987, category: 'sport',
    trait: 'Il turbo grosso si fa aspettare, poi spinge',
    description: 'Cinquecento esemplari per omologare la Sierra da corsa, trasformati dalla Aston Martin Tickford in Inghilterra. Turbo e intercooler sono più grandi di quelli della RS Cosworth, sotto l’alettone c’è un secondo spoiler. Su strada ha 227 cavalli e la trazione solo dietro: sotto i 4.000 giri aspetta, poi la coda si muove.',
    engine: { desc: '4 cilindri 2,0 turbo Cosworth YBD', liters: 1.993, kind: 'turbo', position: 'anteriore', cv: 227, cvRpm: 6000, nm: 277, nmRpm: 4500, redline: 7000 },
    massKg: 1207, frontPct: 53,
    dims: { length: 4.459, width: 1.728, height: 1.376, wheelbase: 2.608, track: 1.46, frontOverhang: 0.85, cgHeight: 0.5 },
    tyres: { front: '205/50 VR15', rear: '205/50 VR15', cls: 'radiale70' },
    aero: { cd: 0.345, area: 1.95 },
    drive: 'RWD', diff: 'autobloccante',
    // Motor Sport (October 1986) met the rev limiter in fifth at 161 mph: with these ratios and tyres that is 6,900-7,000 rpm
    gearbox: { gears: 5, type: 'manuale', ratios: [2.915, 1.932, 1.323, 1, 0.795], finalDrive: 3.64 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 6.2, vmax: 248 },
    notes: 'Versione stradale del 1987, solo con guida a destra: non è l’auto da corsa del Gruppo A. Peso: 1.207 kg secondo tre fonti, altre danno 1.237-1.240. Lunghezza: 4,459 m (4,46 per un’altra fonte), altre 4,425 o 4,49. Coppia: 277 Nm, altra fonte 280. Carreggiata: media tra 1,452 davanti e 1,468 dietro. Velocità massima: 248 km/h (154 mph misurate da Autocar), altre fonti 246. Rapporti: di una sola fonte, un ricambista che li dà come quelli di serie della Cosworth. Ponte: 3,64 secondo una fonte, altre 3,62 o 3,65. 0-100: una sola fonte per 6,2 s, un’altra dà 6,0. Cx: 0,345 dal catalogo della RS Cosworth normale; una fonte dà 0,33 per la RS500. I 20 kg di carico dell’alettone a 240 km/h non sono simulati. Regime massimo: ricavato dalla velocità del limitatore in quinta (161 mph, una sola prova). Area frontale, ripartizione dei pesi, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0xf2f2f2, // nearly 400 of the 500 were black: a black car is drawn white
  shape: {
    b: [[0.0, 0.4], [0.02, 0.2], [0.1, 0.17], [0.96, 0.15], [1.0, 0.3], [0.99, 0.37], [0.95, 0.52], [0.84, 0.62], [0.69, 0.69], [0.06, 0.69], [0.02, 0.68], [0.02, 0.44]],
    c: [[0.69, 0.69], [0.56, 0.95], [0.4, 1.0], [0.26, 0.95], [0.09, 0.69]], cw: 0.82,
    wings: [{ x: 0.07, y: 0.86, c: 0.3, s: 1.3 }],
  },
  en: {
    trait: 'The big turbo keeps you waiting, then it pushes',
    description: 'Five hundred cars to homologate the racing Sierra, converted by Aston Martin Tickford in England. The turbo and the intercooler are bigger than those of the RS Cosworth, and there is a second spoiler under the wing. On the road it has 227 PS and drive to the rear wheels only: below 4,000 rpm it waits, then the tail moves.',
    notes: '1987 road car, right-hand drive only: not the Group A racing car. Weight: 1,207 kg in three sources, others give 1,237-1,240. Length: 4.459 m (4.46 in another source), others 4.425 or 4.49. Torque: 277 Nm, 280 in another source. Track: mean of 1.452 front and 1.468 rear. Top speed: 248 km/h (154 mph measured by Autocar), other sources 246. Gear ratios: from one source only, a parts maker that gives them as the standard ones of the Cosworth. Final drive: 3.64 in one source, 3.62 or 3.65 in others. 0-100: one source only for 6.2 s, another gives 6.0. Drag coefficient: 0.345 from the catalogue of the normal RS Cosworth; one source gives 0.33 for the RS500. The 20 kg of downforce of the wing at 240 km/h are not simulated. Redline: worked out from the speed at the limiter in fifth (161 mph, one test only). Frontal area, weight distribution, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
