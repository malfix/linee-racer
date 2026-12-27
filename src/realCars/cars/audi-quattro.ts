import type { CarSource } from '../source';

/**
 * Audi quattro, the first series (1980-1982): 10-valve WR engine, four square headlamps, 6J wheels.
 * qsl.net/g8aso (Audi's sheet, 1985): 200 PS at 5500, 285 Nm at 3500, 4404 x 1723 x 1344 mm, wheelbase 2524,
 * 222 km/h, 0-100 in 7.1 s. UK quattro Network (isham-research.co.uk): the same, tracks 1416/1494, 0-100 in 7.3 s,
 * 1300 kg, and the ratios: 1.36 and 0.97 up to July 1983; supercars.net has the same ratios, 3.89 and 1290 kg.
 * auto-data.net and cars-data.com: 1290 kg, Cd 0.39. Motor Sport, April 1980 and May 1981: 205/60 VR15 on 6J
 * wheels, centre and rear differentials lockable by hand, an electronic limiter at about 6500 rpm.
 * The 1494 mm of the rear track are probably with the wider wheels of the later cars, not with the 6J ones.
 * Autocar 1981: 60/40 front to rear. Estimates: front overhang (from the 3D model and photographs), height of the
 * centre of gravity, frontal area.
 */
export default {
  spec: {
    id: 'audi-quattro', name: 'Audi quattro', year: 1980, category: 'sport',
    trait: 'Turbo e trazione integrale',
    description: 'La coupé che portò la trazione integrale permanente tra le sportive di grande serie: cinque cilindri turbo da 200 CV e parafanghi squadrati. Il motore sporge davanti alle ruote e la fa allargare in ingresso; in uscita spinge quando le altre pattinano.',
    engine: { desc: '5 cilindri 2,1 turbo (WR)', liters: 2.1, kind: 'turbo', position: 'anteriore', cv: 200, cvRpm: 5500, nm: 285, nmRpm: 3500, redline: 6500 },
    massKg: 1290, frontPct: 60,
    dims: { length: 4.404, width: 1.723, height: 1.344, wheelbase: 2.524, track: 1.455, frontOverhang: 0.89, cgHeight: 0.52 },
    tyres: { front: '205/60 VR15', rear: '205/60 VR15', cls: 'radiale70' },
    aero: { cd: 0.39, area: 1.88 },
    drive: 'AWD', awdFront: 0.5, diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.6, 2.13, 1.36, 0.97, 0.78], finalDrive: 3.89 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 7.1, vmax: 222 },
    notes: 'Prima serie, con motore a 10 valvole (sigla WR) e quattro fari quadrati. Peso a vuoto: 1290 o 1300 kg secondo la fonte. Lo 0-100 è quello dichiarato da Audi; altre fonti danno 7,3 s. I differenziali centrale e posteriore si bloccavano a mano, per neve e fango: qui restano aperti. Ripartizione dei pesi da una prova del 1981; regime massimo: il limitatore, a circa 6500 giri. Carreggiate: 1416 mm davanti e 1494 dietro; quella posteriore è probabilmente dell’auto successiva, con i cerchi più larghi. Sbalzo anteriore, altezza del baricentro e area frontale sono stime.',
  },
  color: 0xd9dde2, // Diamond silver
  shape: {
    b: [[0.0, 0.42], [0.0, 0.2], [0.03, 0.13], [0.97, 0.12], [1.0, 0.18], [1.0, 0.44], [0.98, 0.5], [0.67, 0.64], [0.14, 0.7], [0.01, 0.7]],
    c: [[0.67, 0.64], [0.52, 0.97], [0.32, 0.98], [0.09, 0.7]], cw: 0.82,
    wings: [{ x: 0.03, y: 0.8, c: 0.16, s: 1.35 }],
  },
  en: {
    trait: 'Turbo and four-wheel drive',
    description: 'The coupé that brought permanent four-wheel drive to mass-produced sports cars: a 200 PS turbo five-cylinder and squared-off arches. The engine hangs ahead of the wheels and makes it run wide on turn-in; out of the corner it pulls while the others spin their wheels.',
    notes: 'First series, with the 10-valve engine (code WR) and four square headlamps. Kerb weight: 1290 or 1300 kg depending on the source. The 0-100 time is the one declared by Audi; other sources give 7.3 s. The centre and rear differentials were locked by hand, for snow and mud: here they stay open. Weight distribution from a road test of 1981; maximum rpm: the limiter, at about 6500 rpm. Tracks: 1416 mm at the front and 1494 at the rear; the rear one is probably that of the later car, with wider wheels. Front overhang, height of the centre of gravity and frontal area are estimates.',
  },
} satisfies CarSource;
