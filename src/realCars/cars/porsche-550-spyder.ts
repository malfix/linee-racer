import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-550-spyder', name: 'Porsche 550 Spyder', year: 1955, category: 'classic',
    trait: 'Piccola, leggera, motore al centro',
    description: 'Un’auto da corsa aperta che poteva andare su strada: motore 1500 con quattro alberi a camme dietro ai sedili, 110 CV per 590 kg a secco. Gomme strette e quattro tamburi: va forte solo se guidata pulita.',
    engine: { desc: '4 cilindri boxer 1,5 aspirato', liters: 1.498, kind: 'aspirato', position: 'centrale', cv: 110, cvRpm: 7800, nm: 119, nmRpm: 5000, redline: 8000 },
    massKg: 590, massRunKg: 685, frontPct: 48,
    dims: { length: 3.6, width: 1.55, height: 1.015, wheelbase: 2.1, track: 1.27, frontOverhang: 0.72, cgHeight: 0.42 },
    tyres: { front: '5.00-16', rear: '5.25-16', cls: 'tele', rFront: 0.322, rRear: 0.328, wFront: 0.127, wRear: 0.133 },
    aero: { cd: 0.4, area: 1.25 },
    drive: 'RWD', diff: 'autobloccante',
    // published pairs of teeth: 13:33, 17:30, 22:27, 25:24. The final drive changed with the circuit (the one listed with them, 7:34, is a short one), so it comes from the speed at the redline
    gearbox: { gears: 4, type: 'manuale', ratios: [2.538, 1.765, 1.227, 0.96], topKmh: 229 },
    brakes: 'tamburi', aids: { abs: false, tc: false },
    real: { zeroTo100: null, vmax: 220 },
    notes: 'È la 550 di serie costruita da Wendler nel 1954-55, non la 550 A del 1956 (telaio a traliccio, 135 CV, cinque marce). Passo 2,10 m, carreggiate 1,29 davanti e 1,25 dietro (qui la media), 5.00-16 e 5.25-16: più fonti. Larghezza e altezza cambiano con la fonte: 1,54-1,61 e 0,98-1,05 m (qui 1,55 e 1,015). 220 km/h e 110 CV: Porsche. 0-100: non ne è stato trovato uno pubblicato, e la scheda mette un trattino; una prova di Road & Track dà 8,2 s da 0 a 60 mph (97 km/h) e 196 km/h. Il regime di potenza varia con la fonte: i 7.800 giri usati qui vengono da due (una dà 115 hp), altre danno 6.200, dove però 110 CV chiederebbero più della coppia massima. Coppia 119-121 Nm a 5.000 giri; una fonte dà 118 Nm a 6.000. Da una fonte sola: rapporti del cambio e massa in ordine di marcia di 685 kg (590 a secco, più fonti). Il ponte cambiava con la pista e non è pubblicato per i 220 km/h: si ricava dalla velocità al regime massimo e viene circa 4,5. Stime: regime massimo, ripartizione dei pesi, altezza del baricentro, sbalzo anteriore, raggio delle gomme, Cd (una fonte dà 0,31, senza dire di quale carrozzeria) e area frontale, aderenza (come le stradali a tele incrociate). I semiassi oscillanti non sono simulati.',
  },
  color: 0xdfe6ee, // silver
  shape: {
    b: [[0.0, 0.5], [0.0, 0.3], [0.05, 0.18], [0.95, 0.18], [1.0, 0.32], [0.98, 0.45], [0.88, 0.7], [0.6, 0.72], [0.3, 0.8], [0.12, 0.76]],
    c: [[0.62, 0.72], [0.56, 1], [0.54, 1], [0.57, 0.72]], cw: 0.62,
    parts: [{ p: [[0.36, 0.76], [0.42, 0.76], [0.42, 1], [0.37, 1]], w: 0.26 }],
  },
  en: {
    trait: 'Small, light, engine in the middle',
    description: 'An open racing car that could go on the road: a four-cam 1.5 behind the seats, 110 PS for 590 kg dry. Narrow tyres and four drums: it is quick only when driven cleanly.',
    notes: 'The production 550 built by Wendler in 1954-55, not the 550 A of 1956 (space frame, 135 PS, five gears). Wheelbase 2.10 m, tracks 1.29 front and 1.25 rear (their mean here), 5.00-16 and 5.25-16: several sources. Width and height depend on the source: 1.54-1.61 and 0.98-1.05 m (1.55 and 1.015 here). 220 km/h and 110 PS: Porsche. 0-100: no published figure was found, and the card shows a dash; a Road & Track test gives 8.2 s for 0-60 mph (97 km/h) and 196 km/h. The engine speed of peak power depends on the source: the 7,800 rpm used here come from two (one gives 115 hp), others give 6,200, where 110 PS would take more than the peak torque. Torque 119-121 Nm at 5,000 rpm; one source gives 118 Nm at 6,000. From a single source: gear ratios and the 685 kg ready to drive (590 dry, several sources). The final drive changed with the circuit and is not published for the 220 km/h: it comes from the speed at the highest engine speed, about 4.5. Estimates: highest engine speed, weight distribution, height of the centre of gravity, front overhang, tyre radius, Cd (one source gives 0.31, without saying for which body) and frontal area, grip (as cross-ply road tyres). The swing axles are not simulated.',
  },
} satisfies CarSource;
