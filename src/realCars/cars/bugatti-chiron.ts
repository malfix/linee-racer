import type { CarSource } from '../source';

export default {
  spec: {
    id: 'bugatti-chiron', name: 'Bugatti Chiron', year: 2016, category: 'hyper',
    trait: 'Allungo senza fine',
    description: 'W16 quadriturbo da 1.500 CV e 1.600 Nm costanti da 2.000 a 6.000 giri: nel 2017 passò da 0 a 400 km/h e si fermò in 42 secondi. A 420 km/h la ferma l’elettronica, non il motore. Pesa due tonnellate: frena presto.',
    engine: { desc: 'W16 8,0 quadriturbo', liters: 7.993, kind: 'turbo', position: 'centrale', cv: 1500, cvRpm: 6700, nm: 1600, nmRpm: 2000, nmRpmEnd: 6000, redline: 6800 },
    massKg: 1995, frontPct: 43,
    dims: { length: 4.544, width: 2.038, height: 1.212, wheelbase: 2.711, track: 1.705, frontOverhang: 0.97, cgHeight: 0.45 },
    tyres: { front: '285/30 R20', rear: '355/25 R21', cls: 'sport' },
    // top speed mode, the only one that reaches 420 km/h: Cd published, area and downforce estimated
    aero: { cd: 0.35, area: 2.1, cla: 0.3, aeroFront: 0.4 },
    drive: 'AWD', awdFront: 0.35, diff: 'autobloccante',
    // no ratios published: the speed at the redline in seventh is an estimate, above the limiter
    gearbox: { gears: 7, type: 'doppia frizione', topKmh: 450 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 2.5, vmax: 420, limiter: 420 },
    notes: 'È la prima versione, quella del 2016, con l’ala abbassata. Velocità massima limitata elettronicamente: 420 km/h con la seconda chiave (modalità velocità massima), 380 nelle altre modalità. 0-100: la scheda di presentazione dice «meno di 2,5 s»; Bugatti in seguito ha dichiarato 2,4. Peso DIN a vuoto dalla scheda Bugatti; altre fonti danno 2.043 kg. Cx dalla scheda Bugatti: 0,35 in velocità massima, 0,38 in uso normale, 0,40 in assetto da curva, dove i coefficienti di portanza sono −0,09 davanti e −0,26 dietro. Da una sola fonte: carreggiate 1,749 davanti e 1,661 dietro (qui la media), ripartizione dei pesi 43:57. Il regime massimo di 6.800 giri è dedotto: Bugatti ne dà 7.000 per la Pur Sport, che gira 200 più in alto. Stime: rapporti del cambio (mai pubblicati) e velocità a fondo scala in settima, area frontale, deportanza in velocità massima, ripartizione della coppia tra gli assi, altezza del baricentro; sbalzo anteriore misurato sul modello 3D. Il freno aerodinamico e il passaggio da due a quattro turbine non sono simulati.',
  },
  color: 0x5aa9ff, // the light blue of the first car, brightened
  shape: {
    b: [[0.0, 0.7], [0.02, 0.26], [0.1, 0.12], [0.97, 0.12], [1.0, 0.2], [0.985, 0.45], [0.94, 0.57], [0.82, 0.72], [0.7, 0.75], [0.04, 0.76]],
    c: [[0.76, 0.75], [0.58, 0.96], [0.46, 1.0], [0.36, 0.98], [0.2, 0.88], [0.05, 0.76]], cw: 0.72,
  },
  en: {
    trait: 'It never stops pulling',
    description: 'Quad-turbo W16 with 1,500 PS and 1,600 Nm, flat from 2,000 to 6,000 rpm: in 2017 it went from 0 to 400 km/h and back to a standstill in 42 seconds. At 420 km/h the electronics stop it, not the engine. It weighs two tonnes: brake early.',
    notes: 'The first version, of 2016, with the wing down. Top speed electronically limited: 420 km/h with the second key (top speed mode), 380 in the other modes. 0-100: the launch data sheet says "under 2.5 s"; Bugatti later declared 2.4. DIN empty weight from the Bugatti sheet; other sources give 2,043 kg. Cd from the Bugatti sheet: 0.35 in top speed mode, 0.38 in normal use, 0.40 in handling mode, where the lift coefficients are −0.09 front and −0.26 rear. From a single source: tracks 1.749 front and 1.661 rear (their mean here), weight distribution 43:57. The highest engine speed of 6,800 rpm is deduced: Bugatti gives 7,000 for the Pur Sport, which revs 200 higher. Estimates: gear ratios (never published) and speed at the redline in seventh, frontal area, downforce in top speed mode, torque split between the axles, height of the centre of gravity; front overhang measured on the 3D model. The air brake and the change from two to four turbochargers are not simulated.',
  },
} satisfies CarSource;
