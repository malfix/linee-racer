import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ford-model-t', name: 'Ford Model T', year: 1925, category: 'classic',
    trait: 'Due marce e venti cavalli',
    description: 'L’auto che mise l’America su ruote, qui berlina a quattro porte. Due sole marce, ruote di legno alte e strette, venti cavalli: in salita arranca, in discesa va frenata presto e con calma.',
    engine: { desc: '4 cilindri in linea 2,9 aspirato', liters: 2.896, kind: 'aspirato', position: 'anteriore', cv: 20, cvRpm: 1600, nm: 113, nmRpm: 900, redline: 2000, idle: 400 },
    massKg: 886, frontPct: 42,
    dims: { length: 3.4, width: 1.68, height: 1.86, wheelbase: 2.54, track: 1.42, frontOverhang: 0.37, cgHeight: 0.7 },
    tyres: { front: '30x3½', rear: '30x3½', cls: 'tele', rFront: 0.373, rRear: 0.373, wFront: 0.089, wRear: 0.089 },
    aero: { cd: 0.8, area: 2.32 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 2, type: 'manuale', ratios: [2.75, 1], finalDrive: 3.636, shiftTime: 0.5 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 68 },
    notes: 'È la berlina a quattro porte del 1924-1925 (Fordor), con il cofano alto e la visiera sul parabrezza. Potenza, coppia, peso e regimi dalla stessa scheda di una Model T del 1925, che non dice a quale carrozzeria si riferisce il peso; altre fonti mettono i 20 CV a 1.800 giri. Velocità massima: 42 miglia orarie (68 km/h) per due fonti, 45 (72 km/h) per altre, circa 40 per una nota dell’ufficio stampa Ford sulla Fordor. Marcia bassa 2,75 da una sola fonte; ponte 40:11 (3,64) per due. Lunghezza: 134 pollici (3,40 m) per una fonte, 134,5 per una berlina del 1919 misurata da un museo; una scheda dà 128. Larghezza e altezza sono di altre carrozzerie: 1,68 e 1,86 m per una due posti del 1912, 1,71 e 1,85 m per la berlina del 1919. Cx 0,8 e area frontale 2,32 m² dal calcolo di un club di proprietari, non da una misura. La Ford non pubblicò uno 0-100: l’auto non arriva a 100 km/h. Regime massimo: 2.000 giri è una stima, perché la Ford non ne pubblicò uno. Una scheda dà 1.800 giri a 45 miglia orarie, quindi il limite è più in alto; e a 2.000, secondo un solo intervento nel forum di un club, le molle non richiudono più le valvole. Altre stime: regime minimo, ripartizione dei pesi, altezza del baricentro, sbalzo anteriore (dal modello 3D), raggio di rotolamento, gomme uguali davanti e dietro, tempo di cambiata, differenziale aperto. La simulazione è generosa: nessuna mescola del gioco è così vecchia, e i freni sono tamburi sulle quattro ruote, mentre l’auto vera aveva un nastro sul cambio, che frenava le sole ruote posteriori, e un freno a mano sui tamburi posteriori. Non sono simulati il cambio epicicloidale a pedali, che slitta invece di staccare, la retromarcia usata come freno, l’accensione a mano e la benzina che per gravità non arriva al motore nelle salite più ripide.',
  },
  color: 0xffffff, // black, drawn in white like the other black cars
  shape: {
    b: [[0, 0.62], [0.02, 0.36], [0.9, 0.3], [0.9, 0.62], [0.63, 0.67]],
    c: [[0.63, 0.67], [0.63, 0.97], [0.3, 1], [0.02, 0.97], [0.01, 0.62]], cw: 0.8,
  },
  en: {
    trait: 'Two gears and twenty horsepower',
    description: 'The car that put America on wheels, here as a four-door saloon. Only two gears, tall and narrow wooden wheels, twenty horsepower: it labours uphill, and downhill it must be braked early and gently.',
    notes: 'It is the four-door saloon of 1924-1925 (Fordor), with the high bonnet and a visor over the windscreen. Power, torque, weight and engine speeds come from one sheet of a 1925 Model T, which does not say which body the weight belongs to; other sources put the 20 hp at 1,800 rpm. Top speed: 42 mph (68 km/h) in two sources, 45 (72 km/h) in others, about 40 in a note of the Ford News Bureau on the Fordor. Low gear 2.75 from a single source; 40:11 axle (3.64) in two. Length: 134 inches (3.40 m) in one source, 134.5 for a saloon of 1919 measured by a museum; one sheet gives 128. Width and height belong to other bodies: 1.68 and 1.86 m for a two-seater of 1912, 1.71 and 1.85 m for the saloon of 1919. Cd 0.8 and frontal area 2.32 m² from a calculation by an owners’ club, not from a measurement. Ford published no 0-100 time: the car does not reach 100 km/h. Highest engine speed: 2,000 rpm is an estimate, since Ford published none. One sheet gives 1,800 rpm at 45 mph, so the limit is higher; and at 2,000, according to a single post in the forum of a club, the springs no longer close the valves. Other estimates: idling speed, weight distribution, height of the centre of gravity, front overhang (from the 3D model), rolling radius, equal tyres front and rear, shift time, open differential. The simulation is generous: no compound in the game is that old, and the brakes are drums on all four wheels, while the real car had a band in the gearbox, that braked the rear wheels only, and a hand lever for the rear drums. Not simulated: the pedal-operated planetary gearbox, that slips instead of disengaging, reverse used as a brake, the spark set by hand and the petrol that, fed by gravity, does not reach the engine on the steepest climbs.',
  },
} satisfies CarSource;
