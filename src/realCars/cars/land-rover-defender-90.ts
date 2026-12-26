import type { CarSource } from '../source';

export default {
  // workshop manual LRL0097 (90 Station Wagon): kerb weight, dimensions, 3.54 axles, 4600 rpm governed with no load, idle 720.
  // R380 gearbox; the final drive is the LT230 transfer box in high range (1.411) times the axles.
  // Weight: the manual says 1793 kg, "EEC kerb weight = unladen + full fuel tank + 75 kg" of driver. The other cars are given
  // without the driver, whom the sim adds (75 kg): 1793 - 75 = 1718. The 1746 kg found on spec sites is the same table's
  // Hard Top, and 1671 is that one without the driver: another body, not another weight of this one.
  spec: {
    id: 'land-rover-defender-90', name: 'Land Rover Defender 90 300Tdi', year: 1994, category: 'rally',
    trait: 'Fuoristrada puro',
    description: 'Pannelli piatti, cerniere a vista, ruota di scorta sulla porta: un disegno rimasto quasi uguale per decenni. Turbodiesel da 113 CV, trazione integrale permanente e assali rigidi. In pista è lenta e alta: la velocità persa in curva non torna più.',
    engine: { desc: '4 cilindri 2,5 turbodiesel 300Tdi', liters: 2.5, kind: 'turbo', position: 'anteriore', cv: 113, cvRpm: 4000, nm: 265, nmRpm: 1800, redline: 4600, idle: 720 },
    massKg: 1718, frontPct: 50,
    dims: { length: 3.883, width: 1.79, height: 1.963, wheelbase: 2.36, track: 1.486, frontOverhang: 0.62, cgHeight: 0.8 },
    tyres: { front: '205/80 R16', rear: '205/80 R16', cls: 'tassellate' },
    aero: { cd: 0.59, area: 2.85 },
    drive: 'AWD', awdFront: 0.5, diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.692, 2.132, 1.397, 1, 0.77], finalDrive: 4.995 },
    brakes: 'dischi70', aids: { abs: false, tc: false },
    real: { zeroTo100: 18.6, vmax: 137 },
    ride: 1.4,
    notes: '1.718 kg con il pieno, senza conducente: il manuale d’officina ne dà 1.793 con 75 kg di conducente (Station Wagon). Rapporti reali, con il riduttore in marce alte (1,41) e gli assali a 3,54. 4.600 giri: regime massimo a vuoto. Differenziale centrale simulato senza blocco. Cx, area frontale, ripartizione dei pesi, altezza del baricentro, sbalzo anteriore e frequenza delle sospensioni: stima.',
  },
  color: 0x54b4c8, // petrol blue, lightened, under a white roof
  shape: {
    b: [[0.055, 0.56], [0.055, 0.32], [0.07, 0.25], [0.98, 0.25], [1.0, 0.27], [1.0, 0.31], [0.97, 0.32], [0.97, 0.56], [0.95, 0.59], [0.68, 0.63], [0.055, 0.63]],
    bw: 1.67,
    c: [[0.68, 0.63], [0.6, 0.95], [0.43, 1.0], [0.055, 1.0], [0.055, 0.63]], cw: 0.86,
    parts: [{ p: [[0.0, 0.37], [0.045, 0.37], [0.045, 0.74], [0.0, 0.74]], w: 0.7 }],
  },
  en: {
    trait: 'Pure off-roader',
    description: 'Flat panels, exposed hinges, the spare wheel on the door: a design that stayed almost the same for decades. A 113 hp turbodiesel, permanent four-wheel drive and rigid axles. On track it is slow and tall: speed lost in a corner never comes back.',
    notes: '1,718 kg with a full tank, without the driver: the workshop manual gives 1,793 with 75 kg of driver (Station Wagon). Real ratios, with the transfer box in high range (1.41) and 3.54 axles. 4,600 rpm: maximum speed with no load. Centre differential simulated without its lock. Drag coefficient, frontal area, weight distribution, centre of gravity height, front overhang and suspension frequency: estimated.',
  },
} satisfies CarSource;
