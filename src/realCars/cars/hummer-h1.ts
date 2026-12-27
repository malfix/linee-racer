import type { CarSource } from '../source';

export default {
  // The civil Hummer of model year 2000 with the four-door Slant Back body, sold that year only (Edmunds: 'new for 2000'; an auction
  // listing: about 40 made). The maker called it just Hummer: H1 is the name it got when the H2 came. Read in:
  // - a page of the civil car's features (oocities.org/Baja/8876/featur-c.htm): turbodiesel 195 hp at 3400, 430 lb-ft at 1800, 83 mph,
  //   0-60 mph in 18.0 s, 4L80-E 2.48 / 1.48 / 1 / 0.75, transfer box 1 (high) and 2.72, axles 2.73, geared hubs 1.92, Torsen
  //   differentials, 37 x 12.50 R16.5 tyres, inboard discs of 10.5 in;
  // - auto-data.net (6.5 TD, 1995-2003): 583 Nm at 1800, at most 3650 rpm, 134 km/h, track 1819, height 1905, Cd 0.7, 3468 kg;
  // - AM General's specifications for 1997, copied by an owner: 184.5 x 86.5 x 75 in, wheelbase 130, track 71.6;
  // - KBB, 2000 Slant Back: 7090 lb = 3216 kg (cars.com: 7080 lb); a chassis number decoder: 3830 lb front, 3134 rear (55%; the sum is 6964).
  // finalDrive = 2.73 (axles) x 1.92 (hubs) x 1 (transfer box, high range). A magazine gives 4.92 for the car of 2003 (2.56 axles).
  // 0-60 mph: 18.0 s on the first page, whose 19.5 s belongs to the petrol and unblown diesel engines; 16 s in the Edmunds review of 2000.
  // 0-100: encycarpedia gives 18.6 s for the 1995 car, a single database and another year, so it is not shown as declared.
  // ABS and TT4 traction control: from the 1999 cars (auto123, road test of the 2000 Hummer).
  // Edmunds, cars.com, encycarpedia, auto123 and the decoder were read only as excerpts in a search: their pages did not open.
  // The 16.5 in tyres are on the pages of the cars before 2000; the test of the 2000 one speaks of 17 in as an option.
  spec: {
    id: 'hummer-h1', name: 'Hummer H1', year: 2000, category: 'rally',
    trait: 'Mozzi a riduttore, 40 cm da terra',
    description: 'Largo 2,2 metri, basso, con il cofano inclinato e la coda spiovente: è la versione civile del fuoristrada dell’esercito americano. Mozzi a riduttore, trazione integrale permanente e 40 centimetri di luce da terra. Con 3,2 tonnellate e 198 CV, in pista ogni frenata è una perdita: conta non fermarsi mai.',
    engine: { desc: 'V8 6,5 turbodiesel', liters: 6.466, kind: 'turbo', position: 'anteriore', cv: 198, cvRpm: 3400, nm: 583, nmRpm: 1800, redline: 3650, idle: 700 },
    massKg: 3216, frontPct: 55,
    dims: { length: 4.686, width: 2.197, height: 1.905, wheelbase: 3.302, track: 1.819, frontOverhang: 0.55, cgHeight: 0.88 },
    tyres: { front: '37x12.5 R16.5', rear: '37x12.5 R16.5', cls: 'tassellate', rFront: 0.46, rRear: 0.46, wFront: 0.317, wRear: 0.317 },
    aero: { cd: 0.7, area: 3.4 },
    drive: 'AWD', awdFront: 0.5, diff: 'autobloccante',
    gearbox: { gears: 4, type: 'automatico', ratios: [2.48, 1.48, 1, 0.75], finalDrive: 5.242 },
    brakes: 'dischi70', aids: { abs: true, tc: true },
    real: { zeroTo100: null, vmax: 134 },
    ride: 1.4,
    notes: 'È la Hummer civile del 2000 con la carrozzeria Slant Back a quattro porte, venduta solo quell’anno; il nome H1 è arrivato dopo. Rapporti reali: il finale comprende gli assali (2,73) e i mozzi a riduttore (1,92), con il ripartitore in marce alte. 0-100 non pubblicato per questa versione: si trova solo lo 0-60 mph (96,6 km/h), 18 s per la turbodiesel secondo una fonte, 16 s secondo un’altra. Peso della Slant Back: 3.216 kg; per la gamma un’altra fonte dà 3.468 kg. Da una sola fonte: Cx, regime massimo, rapporti di assali e mozzi, ripartizione dei pesi; la misura delle gomme è quella delle Hummer di qualche anno prima. Area frontale, altezza del baricentro, sbalzo anteriore, raggio della gomma sotto carico, regime minimo, classe dei freni e frequenza delle sospensioni: stima.',
  },
  color: 0xe8b45a, // the desert yellow of many of them, lightened
  shape: {
    b: [[0, 0.4], [0.03, 0.34], [0.12, 0.4], [0.25, 0.42], [0.3, 0.27], [0.67, 0.27], [0.74, 0.44], [0.98, 0.44], [1, 0.5], [0.97, 0.64], [0.7, 0.72], [0.0, 0.7]],
    c: [[0.7, 0.72], [0.67, 1], [0.27, 1], [0.0, 0.82], [0.0, 0.7]], cw: 0.86,
  },
  en: {
    trait: 'Geared hubs, 16 inches off the ground',
    description: 'Over seven feet wide, low, with a sloping bonnet and a slanted tail: the civilian version of the American army’s off-roader. Geared hubs, permanent four-wheel drive and 40 centimetres of ground clearance. With 3.2 tonnes and 198 PS, on track every braking point is a loss: what matters is never stopping.',
    notes: 'It is the civilian Hummer of 2000 with the four-door Slant Back body, sold that year only; the name H1 came later. Real ratios: the final drive includes the axles (2.73) and the geared hubs (1.92), with the transfer box in high range. No 0-100 was published for this version: only 0-60 mph (96.6 km/h) is found, 18 s for the turbodiesel in one source, 16 s in another. Weight of the Slant Back: 3,216 kg; for the range another source gives 3,468 kg. From a single source: drag coefficient, maximum engine speed, axle and hub ratios, weight distribution; the tyre size is that of Hummers a few years older. Frontal area, centre of gravity height, front overhang, loaded tyre radius, idle speed, brake class and suspension frequency: estimated.',
  },
} satisfies CarSource;
