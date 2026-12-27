import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bugatti-type-35', name: 'Bugatti Type 35', year: 1924, category: 'classic',
    trait: 'La regina dei Gran Premi',
    description: 'La Bugatti da Gran Premio che debuttò a Lione nel 1924: otto cilindri in linea da due litri, ruote in lega fuse con il loro tamburo, coda a punta. Novanta cavalli bastano per sfiorare i 180, ma le gomme sono larghe nove centimetri: si frena presto e si entra piano.',
    engine: { desc: '8 cilindri in linea 2,0 aspirato', liters: 1.991, kind: 'aspirato', position: 'anteriore', cv: 91, cvRpm: 5000, nm: 142, nmRpm: 3500, redline: 5500, idle: 900 },
    massKg: 750, frontPct: 46,
    dims: { length: 3.68, width: 1.32, height: 1.22, wheelbase: 2.4, track: 1.2, frontOverhang: 0.38, cgHeight: 0.5 },
    tyres: { front: '710x90', rear: '710x90', cls: 'tele', rFront: 0.348, rRear: 0.348, wFront: 0.09, wRear: 0.09 },
    aero: { cd: 0.7, area: 1.0 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 4, type: 'manuale', ratios: [2.42, 1.84, 1.3, 1], finalDrive: 3.86, shiftTime: 0.4 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 177 },
    openWheel: true, race: true, ride: 2.2,
    notes: 'È la prima Type 35, la due litri senza compressore, non la 35B, la 35C o la 35T. Potenza: circa 90 bhp secondo il Bugatti Trust; un’altra fonte dà 100 CV a 5.000 giri. Regime massimo: 5.500 giri, il limite prudente del Bugatti Trust. Velocità massima: 110 miglia orarie (177 km/h) per due fonti. Rapporti del cambio da una sola fonte, che scrive 1,84 per la seconda (altrove, per la 35B, 1,85); ponte 3,86, quello normale, con 3,6 e 4,15 a richiesta. Lo 0-100 non è pubblicato e quindi manca. Lunghezza e larghezza da una sola fonte. Gomme a tallone 710 x 90: nessuna mescola del gioco è così vecchia e quella a tele incrociate è generosa; anche i tamburi, comandati a cavo, frenano meglio dei veri. Stime: coppia, ripartizione dei pesi, altezza dell’auto e del baricentro, Cx e area frontale, raggio delle gomme, sbalzo anteriore, tempo di cambiata, rigidezza delle sospensioni, differenziale aperto.',
  },
  color: 0x5aa9ff, // French racing blue, lightened
  shape: {
    b: [[0.0, 0.62], [0.0, 0.34], [0.26, 0.19], [0.86, 0.19], [0.86, 0.75], [0.48, 0.82], [0.47, 0.56], [0.3, 0.56], [0.28, 0.81], [0.12, 0.73]],
    bw: 0.8,
    parts: [
      { p: [[0.84, 0.3], [0.97, 0.3], [0.97, 0.36], [0.84, 0.38]], w: 0.55 },
      { p: [[0.34, 0.56], [0.42, 0.56], [0.41, 1.0], [0.35, 1.0]], w: 0.3 },
    ],
  },
  en: {
    trait: 'The queen of the Grands Prix',
    description: 'The Grand Prix Bugatti, first raced at Lyon in 1924: a two-litre straight eight, alloy wheels cast in one piece with their drums, a pointed tail. Ninety horsepower is enough to brush 180 km/h, but the tyres are nine centimetres wide: brake early and turn in slowly.',
    notes: 'This is the first Type 35, the two-litre without a supercharger, not the 35B, 35C or 35T. Power: about 90 bhp according to the Bugatti Trust; another source gives 100 PS at 5,000 rpm. Highest engine speed: 5,500 rpm, the prudent limit of the Bugatti Trust. Top speed: 110 mph (177 km/h) in two sources. Gear ratios from a single source, which has 1.84 for second (1.85 elsewhere, for the 35B); 3.86 is the normal axle, with 3.6 and 4.15 as options. No 0-100 time was published, so there is none. Length and width from a single source. Beaded-edge 710 x 90 tyres: no compound in the game is that old and the cross-ply one is generous; the cable-operated drums brake better than the real ones too. Estimates: torque, weight distribution, height of the car and of its centre of gravity, Cd and frontal area, tyre radius, front overhang, shift time, stiffness of the suspension, open differential.',
  },
} satisfies CarSource;
