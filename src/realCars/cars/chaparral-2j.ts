import type { CarSource } from '../source';

export default {
  spec: {
    id: 'chaparral-2j', name: 'Chaparral 2J', year: 1970, category: 'formula',
    trait: 'I ventilatori nella coda',
    description: 'Due ventilatori nella coda, mossi da un motore a parte, aspirano l’aria da sotto l’auto chiusa da bandelle. Nel 1970 fece tre pole in quattro gare della Can-Am, poi i ventilatori furono vietati. Qui la deportanza cresce con la velocità: nelle curve lente l’auto vera teneva molto di più.',
    engine: { desc: 'V8 7,6 aspirato Chevrolet', liters: 7.62, kind: 'aspirato', position: 'centrale', cv: 689, cvRpm: 7000, nm: 881, nmRpm: 5600, redline: 7400, idle: 1200 },
    massKg: 820, massRunKg: 921, frontPct: 40,
    dims: { length: 3.683, width: 1.981, height: 1.0, wheelbase: 2.134, track: 1.461, frontOverhang: 0.745, cgHeight: 0.36 },
    tyres: { front: 'Firestone 13.9-15', rear: 'Firestone 17.0-15', cls: 'slick68', rFront: 0.3, rRear: 0.315, wFront: 0.353, wRear: 0.432 },
    // cla: the published 2,220 lb of the fans, reached only near the top speed (see the notes)
    aero: { cd: 0.5, area: 1.75, cla: 2.0, aeroFront: 0.38 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 3, type: 'automatico', topKmh: 350, spread: 3.0 },
    brakes: 'corsa', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 330, vmaxEstimated: true },
    race: true, ride: 3,
    notes: 'CHE COSA MANCA: i ventilatori. Quelli veri, mossi da un motore a due tempi a parte, davano circa 1.000 kg di deportanza a qualunque velocità, anche da fermi (2.220 libbre calcolate in un articolo del Revs Institute, 2.200 per un’altra fonte). La simulazione conosce solo una deportanza che cresce con il quadrato della velocità: qui arriva a quei 1.000 kg a 323 km/h, a 200 km/h è circa 385 kg e a 100 km/h circa 95 kg. Così in pratica non supera mai quella vera, ma nelle curve lente, in frenata e in partenza manca quasi tutta: sulla piazzola di prova l’auto vera tenne 1,7 g, contro 1,3 della migliore prova precedente. I tempi sul giro sono quindi peggiori di quelli che avrebbe la 2J vera rispetto alle altre auto. Non c’è nemmeno la tenuta che cala di colpo quando l’aspirazione si interrompe. Potenza: 680 bhp (689 CV) per tre fonti, a 7.000 o 7.200 giri; un’altra dà 760 bhp a 6.800 giri. Coppia: 881 Nm a 5.600 giri dalla fonte dei 760 bhp; con 689 CV il motore simulato si ferma a 864 Nm e, poiché le due cifre vengono da motori diversi, tocca la potenza massima già a 5.700 giri. Peso: 820 kg per due fonti; 921 kg a secco (2.030 libbre) per il Petroleum Museum, che conserva l’auto: è il valore usato nella simulazione. Passo: 2.134 mm (84 pollici) per due fonti; il museo dà 95 pollici, ma su una fotografia di fianco solo il primo torna con la lunghezza pubblicata. Carreggiate di 1.524 e 1.397 mm (qui la media). Gomme: le misure sono del solo museo. Cambio Chaparral a tre marce con convertitore di coppia, senza frizione: la prima arriva a 68 miglia orarie (110 km/h), i rapporti non sono pubblicati e gli altri due sono una stima. Velocità massima: 330 km/h è una stima; le 220 miglia orarie (354 km/h) che si leggono vengono da una frase senza fonte. Lo 0-100 non è pubblicato e quindi manca. Altre stime: altezza di 1 m (da fotografie), diametro delle gomme, ripartizione dei pesi, altezza del baricentro, Cx, area frontale, ripartizione della deportanza, regime massimo, mescola, autobloccante, rigidezza delle sospensioni. L’auto non aveva fari: di notte la luce parte dal muso.',
  },
  color: 0xf4f4ee, // white; the middle is bare aluminium
  shape: {
    b: [[0.08, 0.77], [0.08, 0.05], [0.68, 0.05], [0.7, 0.13], [0.985, 0.13], [1.0, 0.15], [0.95, 0.36], [0.89, 0.58], [0.82, 0.66], [0.69, 0.69], [0.43, 0.68], [0.43, 0.8], [0.3, 0.93], [0.1, 0.95]],
    bw: 1.98,
    parts: [
      { p: [[0.0, 0.5], [0.0, 0.56], [0.03, 0.64], [0.08, 0.64], [0.08, 0.42], [0.03, 0.42]], w: 0.78 },
      { p: [[0.41, 0.78], [0.425, 0.78], [0.425, 1.0], [0.41, 1.0]], w: 0.6 },
    ],
  },
  en: {
    trait: 'The fans in its tail',
    description: 'Two fans in the tail, driven by an engine of their own, draw the air from under a car closed by skirts. In 1970 it took three poles in four Can-Am races, then the fans were banned. Here the downforce grows with speed: in slow corners the real car gripped far more.',
    notes: 'WHAT IS MISSING: the fans. The real ones, driven by a separate two-stroke engine, gave about 1,000 kg of downforce at any speed, even standing still (2,220 lb worked out in an article of the Revs Institute, 2,200 in another source). The simulation only knows a downforce that grows with the square of the speed: here it reaches those 1,000 kg at 323 km/h, at 200 km/h it is about 385 kg and at 100 km/h about 95 kg. So in practice it never exceeds the real one, but in slow corners, under braking and off the line nearly all of it is missing: on the skid pad the real car held 1.7 g, against 1.3 in the best test before it. Its lap times are therefore worse than the real 2J would set against the other cars. Nor is there the grip that vanishes at once when the suction stops. Power: 680 bhp (689 PS) in three sources, at 7,000 or 7,200 rpm; another gives 760 bhp at 6,800 rpm. Torque: 881 Nm at 5,600 rpm from the source of the 760 bhp; with 689 PS the simulated engine stops at 864 Nm and, as the two figures come from different engines, already reaches its full power at 5,700 rpm. Weight: 820 kg in two sources; 921 kg dry (2,030 lb) according to the Petroleum Museum, which keeps the car: this is the figure the simulation uses. Wheelbase: 2,134 mm (84 inches) in two sources; the museum gives 95 inches, but on a side photograph only the first agrees with the published length. Tracks of 1,524 and 1,397 mm (their mean here). Tyres: the sizes come from the museum alone. Chaparral three-speed gearbox with a torque converter and no clutch: first gear is good for 68 mph (110 km/h), the ratios are not published and the other two are an estimate. Top speed: 330 km/h is an estimate; the 220 mph (354 km/h) one can read come from a sentence without a source. No 0-100 time was published, so there is none. Other estimates: height of 1 m (from photographs), diameter of the tyres, weight distribution, height of the centre of gravity, Cd, frontal area, balance of the downforce, highest engine speed, tyre compound, limited-slip differential, stiffness of the suspension. The car had no headlamps: at night the light starts from the nose.',
  },
} satisfies CarSource;
