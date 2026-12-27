import type { CarSource } from '../source';

export default {
  spec: {
    id: 'porsche-930-turbo', name: 'Porsche 911 Turbo 3.0 (930)', year: 1975, category: 'sport',
    trait: 'Il turbo arriva tardi e tutto insieme',
    description: 'La prima 911 con il turbo, presentata a Parigi nell’autunno del 1974. Motore dietro l’asse posteriore, quattro marce lunghe e parafanghi larghi sotto l’alettone a coda di balena. Fino a 3.000 giri sembra docile, poi la spinta arriva di colpo: gas a ruote dritte, e mai alzare il piede a metà curva.',
    engine: { desc: '6 cilindri boxer 3,0 turbo (930/50)', liters: 2.99, kind: 'turbo', position: 'posteriore', cv: 260, cvRpm: 5500, nm: 343, nmRpm: 4000, redline: 6800 },
    massKg: 1140, massRunKg: 1195, frontPct: 39,
    dims: { length: 4.291, width: 1.775, height: 1.304, wheelbase: 2.272, track: 1.47, frontOverhang: 0.92, cgHeight: 0.48 },
    tyres: { front: '185/70 VR15', rear: '215/60 VR15', cls: 'radiale70' },
    aero: { cd: 0.39, area: 1.86 },
    drive: 'RWD', diff: 'aperto',
    // one list gives a final drive of 4.00, the others 4.22 (9:38)
    gearbox: { gears: 4, type: 'manuale', ratios: [2.25, 1.304, 0.893, 0.656], finalDrive: 4.222 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 5.5, vmax: 250 },
    notes: 'Versione europea del 1975, la 3 litri senza intercooler. Porsche dichiara 1.140 kg, altre fonti 1.195-1.210: in simulazione 1.195. Coppia: 343 Nm (35 mkg) o 329 secondo la fonte. Altezza: 1,304 m, altre fonti 1,31-1,32. Carreggiata: media tra 1,435 davanti e circa 1,505 dietro. Differenziale aperto (l’autobloccante era a richiesta). Ponte: 4,22 (9:38) o 4,00 secondo la fonte; in simulazione 4,22. Regime massimo, Cx, area frontale, ripartizione dei pesi, sbalzo anteriore e altezza del baricentro: stima.',
  },
  color: 0x8ff0c4,
  shape: {
    b: [[0.0, 0.42], [0.01, 0.28], [0.08, 0.16], [0.95, 0.12], [1.0, 0.3], [0.99, 0.42], [0.93, 0.6], [0.7, 0.69], [0.3, 0.72], [0.12, 0.68], [0.02, 0.52]],
    c: [[0.7, 0.69], [0.56, 0.97], [0.45, 1.0], [0.33, 0.95], [0.12, 0.68]], cw: 0.72,
    wings: [{ x: 0.07, y: 0.73, c: 0.42, s: 1.2 }],
  },
  en: {
    trait: 'The turbo comes late, and all at once',
    description: 'The first 911 with a turbo, shown in Paris in the autumn of 1974. Engine behind the rear axle, four long gears and wide arches under the whale-tail wing. Up to 3,000 rpm it feels docile, then the push arrives all at once: throttle with the wheels straight, and never lift in the middle of a corner.',
    notes: '1975 European version, the 3-litre without intercooler. Porsche states 1,140 kg, other sources 1,195-1,210: 1,195 in the simulation. Torque: 343 Nm (35 mkg) or 329 depending on the source. Height: 1.304 m, other sources 1.31-1.32. Track: mean of 1.435 front and about 1.505 rear. Open differential (the limited-slip one was an option). Final drive: 4.22 (9:38) or 4.00 depending on the source; 4.22 in the simulation. Redline, drag coefficient, frontal area, weight distribution, front overhang and centre of gravity height: estimated.',
  },
} satisfies CarSource;
