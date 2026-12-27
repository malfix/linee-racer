import type { CarSource } from '../source';

export default {
  spec: {
    id: 'honda-s2000', name: 'Honda S2000', year: 1999, category: 'sport',
    trait: 'Novemila giri, senza turbo',
    description: 'La roadster per i cinquant’anni della Honda, qui con la capote chiusa. Due litri senza turbo e 240 CV a 8.300 giri, motore tutto dietro l’asse anteriore, peso diviso a metà. Ai bassi è tranquilla; a 5.850 giri il VTEC cambia camme e il motore tira fino a 9.000: si guida una marcia sotto.',
    engine: { desc: '4 cilindri 2,0 aspirato VTEC (F20C)', liters: 1.997, kind: 'aspirato', position: 'anteriore', cv: 240, cvRpm: 8300, nm: 208, nmRpm: 7500, redline: 9000 },
    massKg: 1260, frontPct: 50,
    dims: { length: 4.135, width: 1.75, height: 1.285, wheelbase: 2.4, track: 1.49, frontOverhang: 0.81, cgHeight: 0.46 },
    tyres: { front: '205/55 VR16', rear: '225/50 VR16', cls: 'sport90' },
    aero: { cd: 0.38, area: 1.8 },
    drive: 'RWD', diff: 'autobloccante',
    // two reductions one after the other: 1.160 in the gearbox and 4.100 at the axle
    gearbox: { gears: 6, type: 'manuale', ratios: [3.133, 2.045, 1.481, 1.161, 0.971, 0.811], finalDrive: 4.756 },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 6.2, vmax: 241 },
    notes: 'Prima serie (AP1), versione europea del 1999, capote di tela chiusa. 240 CV e 208 Nm sono i dati per l’Europa; in Giappone 250 CV e 218 Nm. Peso, 0-100 e velocità massima dichiarati dalla Honda in Europa; altre fonti danno 1.220-1.300 kg e 240 km/h. Pesi 50:50 secondo la Honda in Europa, 49:51 secondo quella americana. Carreggiata: media tra 1,47 davanti e 1,51 dietro. Ponte 4,756: sono due riduzioni in serie, 1,160 e 4,100. Quinta e sesta: 0,971 e 0,811, altre fonti 0,97 e 0,81. Limitatore a 9.000 giri; la zona rossa comincia a 8.800 (una sola fonte). Stime: Cx (0,38 è il valore che gira tra i proprietari con la capote chiusa: non ne risulta uno della Honda), area frontale, altezza del baricentro, sbalzo anteriore.',
  },
  color: 0xd9dde3, // Silverstone metallic
  shape: {
    b: [[0.0, 0.5], [0.01, 0.2], [0.05, 0.13], [0.95, 0.12], [1.0, 0.3], [0.98, 0.44], [0.86, 0.58], [0.62, 0.68], [0.3, 0.7], [0.03, 0.7]],
    c: [[0.62, 0.68], [0.48, 0.97], [0.42, 1.0], [0.32, 0.97], [0.18, 0.72]], cw: 0.76,
  },
  en: {
    trait: 'Nine thousand rpm, no turbo',
    description: 'The roadster for Honda’s fiftieth birthday, here with the soft top up. Two litres without a turbo and 240 PS at 8,300 rpm, the whole engine behind the front axle, the weight split in half. Calm low down; at 5,850 rpm VTEC changes cams and the engine pulls to 9,000: drive it one gear lower.',
    notes: 'First series (AP1), European version of 1999, soft top up. 240 PS and 208 Nm are the figures for Europe; in Japan 250 PS and 218 Nm. Weight, 0-100 and top speed as declared by Honda in Europe; other sources give 1,220-1,300 kg and 240 km/h. Weight 50:50 according to Honda in Europe, 49:51 according to Honda in America. Track: mean of 1.47 front and 1.51 rear. Final drive 4.756: two reductions one after the other, 1.160 and 4.100. Fifth and sixth: 0.971 and 0.811, other sources 0.97 and 0.81. Rev limiter at 9,000 rpm; the red zone starts at 8,800 (a single source). Estimates: drag coefficient (0.38 is the value quoted among owners with the top up: no figure from Honda was found), frontal area, height of the centre of gravity, front overhang.',
  },
} satisfies CarSource;
