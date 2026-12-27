import type { CarSource } from '../source';

export default {
  spec: {
    id: 'pagani-huayra', name: 'Pagani Huayra', year: 2011, category: 'hyper',
    trait: 'Aerodinamica attiva',
    description: 'La prima Huayra, con il V12 AMG biturbo da 730 CV e 1.000 Nm. Quattro alette mobili, due davanti e due dietro, si alzano in frenata e la tengono piatta in curva. Pesa 1.350 kg a secco e ha la trazione posteriore: in uscita serve un piede leggero.',
    engine: { desc: 'V12 6,0 biturbo AMG', liters: 5.98, kind: 'turbo', position: 'centrale', cv: 730, cvRpm: 5800, nm: 1000, nmRpm: 2600, nmRpmEnd: 4200, redline: 6500 },
    massKg: 1350, massRunKg: 1450, frontPct: 44,
    dims: { length: 4.605, width: 2.036, height: 1.169, wheelbase: 2.795, track: 1.68, frontOverhang: 1.04, cgHeight: 0.43 },
    tyres: { front: '255/35 ZR19', rear: '335/30 ZR20', cls: 'sport' },
    // drag: 0.31-0.37 published, the middle of it. Downforce ESTIMATED, well under the 500 kg at 280 km/h claimed for the BC Roadster
    aero: { cd: 0.34, area: 2.0, cla: 0.8, aeroFront: 0.44 },
    drive: 'RWD', diff: 'autobloccante',
    // no ratios published (one catalogue lists some that would give 500 km/h in top): ESTIMATED so that seventh passes the top speed and first reaches 60 mph (evo)
    gearbox: { gears: 7, type: 'robotizzato', topKmh: 390, spread: 3.9 },
    brakes: 'carboceramici', aids: { abs: true, tc: true },
    real: { zeroTo100: 3.2, vmax: 370 },
    notes: 'Stime: massa in ordine di marcia (1.450 kg), carreggiata, sbalzo anteriore (dal modello 3D), baricentro, area frontale, deportanza e rapporti del cambio, che Pagani non pubblica. Il Cx varia con le alette da 0,31 a 0,37: qui 0,34 fisso, e le alette non si muovono. Regime massimo di 6.500 giri da una sola fonte. Velocità: fonti da 360 a 383 km/h. Coppia massima da 2.600 a 4.200 giri, come dice il sito di Pagani; Wikipedia scrive da 2.250 a 4.500. Ripartizione della deportanza e aderenza delle gomme sono scelte nostre.',
  },
  color: 0xc9d3e0, // silver
  shape: {
    b: [[0.0, 0.62], [0.0, 0.3], [0.04, 0.12], [0.96, 0.1], [1.0, 0.24], [0.98, 0.36], [0.84, 0.54], [0.68, 0.62], [0.25, 0.68], [0.04, 0.68]],
    c: [[0.7, 0.6], [0.54, 0.96], [0.4, 0.97], [0.12, 0.68]], cw: 0.62,
  },
  en: {
    trait: 'Active aerodynamics',
    description: 'The first Huayra, with the AMG twin-turbo V12: 730 PS and 1,000 Nm. Four moving flaps, two at the front and two at the rear, rise under braking and keep it flat in corners. It weighs 1,350 kg dry and has rear-wheel drive: go easy on the throttle out of corners.',
    notes: 'Estimates: running mass (1,450 kg), track, front overhang (from the 3D model), centre of gravity, frontal area, downforce and the gear ratios, which Pagani does not publish. The drag coefficient changes with the flaps from 0.31 to 0.37: here it is fixed at 0.34, and the flaps do not move. The 6,500 rpm redline comes from a single source. Top speed: sources range from 360 to 383 km/h. Peak torque from 2,600 to 4,200 rpm, as Pagani\'s site says; Wikipedia writes 2,250 to 4,500. The front-to-rear split of the downforce and the tyre grip class are our choices.',
  },
} satisfies CarSource;
