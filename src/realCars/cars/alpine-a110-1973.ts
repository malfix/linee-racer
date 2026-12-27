import type { CarSource } from '../source';

export default {
  spec: {
    id: 'alpine-a110-1973', name: 'Alpine Berlinette 1600 SC (A110)', year: 1973, category: 'classic',
    trait: 'Leggera, bassa, tutta coda',
    description: 'La berlinetta francese in vetroresina che nel 1973 vinse il primo Mondiale rally per costruttori. Questa è la 1600 SC stradale: 710 kg, motore Renault a sbalzo dietro, cinque marce. Si inserisce di scatto e lascia scivolare la coda: gas presto e mano leggera sul volante.',
    engine: { desc: '4 cilindri 1,6 aspirato', liters: 1.605, kind: 'aspirato', position: 'posteriore', cv: 127, cvRpm: 6250, nm: 147, nmRpm: 5000, redline: 7000 },
    massKg: 710, frontPct: 40,
    dims: { length: 3.85, width: 1.52, height: 1.13, wheelbase: 2.1, track: 1.33, frontOverhang: 0.86, cgHeight: 0.42 },
    tyres: { front: '165 HR13', rear: '165 HR13', cls: 'radiale70', rFront: 0.291, rRear: 0.291, wFront: 0.165, wRear: 0.165 },
    aero: { cd: 0.34, area: 1.45 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.61, 2.37, 1.7, 1.3, 1.03], finalDrive: 3.56 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 8, vmax: 209 },
    notes: 'È la 1600 SC del 1973 (tipo 1600 VD), a carburatori: non la A110 del 2017, né la 1800 Gruppo 4 da rally. 127 CV DIN, cioè 140 SAE a 6.250 giri. Coppia: 147 Nm da una sola fonte; altre danno 137 e 142 Nm, che non bastano per 127 CV, e in SAE sono circa 157 a 5.450. 710 kg è il dato pubblicato, in ordine di marcia secondo una fonte e a vuoto secondo un’altra; una terza dà 800 kg. Velocità massima dichiarata dalla casa, 209 km/h (una sola fonte; altre dicono da 200 a 230). 0-100 in circa 8 s: una sola fonte, la rivista Auto Zeitung. Rapporti e ponte: una sola fonte, che li dà per la 1600 S; potrebbero essere quelli dell’auto di Gruppo 4. Carreggiate: 1,315 davanti e 1,346 dietro, qui la media. Stime: ripartizione dei pesi, altezza del baricentro, regime massimo, giri della coppia DIN, sbalzo anteriore, raggio delle gomme, Cx, area frontale, differenziale aperto.',
  },
  color: 0x5b8cff, // Alpine blue, lightened
  shape: {
    b: [[0.0, 0.4], [0.01, 0.26], [0.06, 0.16], [0.94, 0.16], [1.0, 0.3], [0.99, 0.55], [0.9, 0.62], [0.7, 0.67], [0.28, 0.66], [0.1, 0.56], [0.02, 0.48]],
    c: [[0.7, 0.67], [0.57, 0.96], [0.46, 1.0], [0.34, 0.96], [0.14, 0.64]], cw: 0.74,
  },
  en: {
    trait: 'Light, low, all tail',
    description: 'The French fibreglass coupé that won the first World Rally Championship for manufacturers in 1973. This is the road-going 1600 SC: 710 kg, a Renault engine hung out behind the axle, five gears. It darts into a corner and lets its tail slide: early throttle and a light hand on the wheel.',
    notes: 'The 1600 SC of 1973 (type 1600 VD), with carburettors: neither the A110 of 2017 nor the 1800 Group 4 rally car. 127 PS DIN, that is 140 SAE at 6,250 rpm. Torque: 147 Nm from a single source; others give 137 and 142 Nm, too little for 127 PS, and in SAE it is about 157 at 5,450. 710 kg is the published figure, in running order for one source and unladen for another; a third gives 800 kg. Top speed declared by the maker, 209 km/h (a single source; others say from 200 to 230). 0-100 in about 8 s: a single source, the magazine Auto Zeitung. Gear ratios and final drive: a single source, which gives them for the 1600 S; they may be those of the Group 4 car. Tracks: 1.315 front and 1.346 rear, their mean here. Estimates: weight distribution, centre of gravity height, highest engine speed, engine speed of the DIN torque, front overhang, tyre radius, drag coefficient, frontal area, open differential.',
  },
} satisfies CarSource;
