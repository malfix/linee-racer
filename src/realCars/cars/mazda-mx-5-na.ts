import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mazda-mx-5-na', name: 'Mazda MX-5 (NA)', year: 1990, category: 'sport',
    trait: 'Il ritorno della spider leggera',
    description: 'Motore davanti, trazione dietro, due posti e nient’altro: la Mazda riprende la ricetta delle spider inglesi degli anni Sessanta e la fa funzionare. 1,6 litri, 115 CV e meno di una tonnellata: non è veloce, ma è precisa, equilibrata e si fa guidare fino in fondo.',
    engine: { desc: '4 cilindri 1,6 bialbero aspirato', liters: 1.598, kind: 'aspirato', position: 'anteriore', cv: 115, cvRpm: 6500, nm: 135, nmRpm: 5500, redline: 7200, idle: 850 },
    massKg: 955, frontPct: 50,
    // the published height is with the hood up: the windscreen ends 3 cm lower; front overhang from photographs
    dims: { length: 3.975, width: 1.675, height: 1.23, wheelbase: 2.265, track: 1.42, frontOverhang: 0.81, cgHeight: 0.46 },
    tyres: { front: '185/60 R14', rear: '185/60 R14', cls: 'sport90' },
    aero: { cd: 0.44, area: 1.65 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.136, 1.888, 1.33, 1, 0.814], finalDrive: 4.3 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 8.8, vmax: 195 },
    notes: 'Versione europea del 1990: 115 CV (85 kW) a 6.500 giri; alcune fonti scrivono 114 bhp, cioè 116 CV, la potenza netta SAE dell’auto americana è 116 hp, e dal 1994 in Europa il 1.6 scese a 90 CV. 0-100: 8,8 s per due schede; evo attribuisce alla Mazda 8,75 s da 0 a 62 mph (100 km/h), altre fonti danno 8,7 e 8,5 s. 195 km/h per due schede, e 121 mph per due riviste inglesi; altre fonti danno 185 km/h, e la Mazda in America 188. Peso in ordine di marcia: 955 kg da tre fonti; evo dà 971 kg. Lunghezza: 3,975 m da una sola fonte per l’auto europea, 3,97 per un’altra, 3,948 per l’americana. Altezza 1,23 m con la capote; nel disegno il parabrezza arriva a 1,20 m, letto su fotografie. Carreggiate 1,41 davanti e 1,43 dietro: qui la media. Regime massimo 7.200 giri da una sola fonte; un’altra dà 7.000. Rapporto al ponte 4,30 da una sola fonte, sull’auto americana del 1992, che ha gli stessi rapporti del cambio. Cx a capote abbassata 0,44 dalla stessa fonte; con la capote 0,38, da tre fonti. Pesi 50/50: una fonte lo dà a carico, un’altra non lo dice. Differenziale aperto, come sulle auto inglesi: l’autobloccante viscoso era a richiesta in America e in Giappone. Stime: altezza del baricentro, area frontale, sbalzo anteriore (da fotografie), regime minimo, tempo di cambiata.',
  },
  color: 0xff4a3c, // Classic Red, brightened
  shape: {
    b: [[0.0, 0.42], [0.02, 0.24], [0.12, 0.14], [0.94, 0.16], [0.99, 0.26], [1.0, 0.41], [0.95, 0.54], [0.85, 0.62], [0.68, 0.67], [0.34, 0.67], [0.2, 0.7], [0.05, 0.64], [0.03, 0.46]],
    c: [[0.65, 0.67], [0.51, 0.97], [0.49, 0.97], [0.52, 0.67]], cw: 0.8,
    parts: [{ p: [[0.33, 0.67], [0.38, 0.67], [0.37, 0.83], [0.33, 0.83]], w: 0.3 }],
  },
  en: {
    trait: 'The light roadster is back',
    description: 'Engine in front, drive at the back, two seats and nothing else: Mazda takes the recipe of the British roadsters of the Sixties and makes it work. 1.6 litres, 115 PS and less than a tonne: it is not fast, but it is precise, balanced and happy to be driven flat out.',
    notes: 'European version of 1990: 115 PS (85 kW) at 6,500 rpm; some sources write 114 bhp, that is 116 PS, the SAE net power of the American car is 116 hp, and from 1994 the European 1.6 went down to 90 PS. 0-100: 8.8 s in two data sheets; evo gives 8.75 s from 0 to 62 mph (100 km/h) as the figure of Mazda, other sources 8.7 and 8.5 s. 195 km/h in two data sheets, and 121 mph in two British magazines; other sources give 185 km/h, and Mazda in America 188. Kerb weight: 955 kg in three sources; evo gives 971 kg. Length: 3.975 m from one source only for the European car, 3.97 in another, 3.948 for the American one. Height 1.23 m with the hood up; in the drawing the windscreen ends at 1.20 m, read on photographs. Tracks 1.41 front and 1.43 rear: their mean here. Highest engine speed of 7,200 rpm from one source only; another gives 7,000. Final drive of 4.30 from one source only, for the American car of 1992, which has the same gear ratios. Cd with the hood down 0.44 from the same source; 0.38 with the hood up, from three sources. Weight 50/50: one source gives it for the laden car, another does not say. Open differential, as on the British cars: the viscous limited-slip one was an option in America and Japan. Estimates: height of the centre of gravity, frontal area, front overhang (from photographs), idle speed, shift time.',
  },
} satisfies CarSource;
