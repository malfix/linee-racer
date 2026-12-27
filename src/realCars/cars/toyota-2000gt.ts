import type { CarSource } from '../source';

/**
 * Toyota 2000GT, MF10, first series (1967-1969): the closed coupé with the 2.0 twin-cam 3M, not the open car of the film.
 * Wikipedia (English and Japanese): 4175 x 1600 x 1160 mm, wheelbase 2330, 1120 kg, 150 PS at 6600 (gross, says the
 * Japanese page) and 18.0 kgm at 5000, 220 km/h, four discs and a limited-slip differential as standard.
 * supercars.net: tracks 1300/1300, 49% on the front, gear ratios, 4.375 final drive, 165 HR15.
 * 0-100: 8.6 s in Goodwood's buyers' guide. Road & Track's test, quoted by AutoZine and
 * supercars.net, was slower: 0-60 mph in 10.0 s, 206 km/h.
 * Classic & Sports Car: redline at 7000 rpm. AutoZine: Cd 0.28 is a calculation, never measured in a wind tunnel.
 * Estimates: Cd and frontal area (from the top speed), height of the centre of gravity, front overhang (from the
 * 3D model), redline (one modern article only, no period source read).
 */
export default {
  spec: {
    id: 'toyota-2000gt', name: 'Toyota 2000GT', year: 1967, category: 'classic',
    trait: 'Bassa, leggera, equilibrata',
    description: 'La granturismo che fece conoscere al mondo le sportive giapponesi, sviluppata con Yamaha e costruita in circa 350 esemplari. Sei cilindri bialbero, cinque marce, quattro freni a disco: bassa e leggera, su gomme strette.',
    engine: { desc: '6 cilindri in linea 2,0 aspirato 3M', liters: 2, kind: 'aspirato', position: 'anteriore', cv: 150, cvRpm: 6600, nm: 176, nmRpm: 5000, redline: 7000, gross: true },
    massKg: 1120, frontPct: 49,
    dims: { length: 4.175, width: 1.6, height: 1.16, wheelbase: 2.33, track: 1.3, frontOverhang: 0.81, cgHeight: 0.45 },
    tyres: { front: '165 HR15', rear: '165 HR15', cls: 'radiale70', rFront: 0.32, rRear: 0.32, wFront: 0.165, wRear: 0.165 },
    aero: { cd: 0.36, area: 1.55 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.145, 1.636, 1.179, 1, 0.844], finalDrive: 4.375 },
    brakes: 'dischi60', aids: { abs: false, tc: false },
    real: { zeroTo100: 8.6, vmax: 220 },
    notes: 'Coupé chiusa, prima serie (1967-1969). Potenza e coppia sono lorde (JIS): al netto sono circa 127 CV, una stima. Peso di fabbrica, 1.120 kg. Velocità massima dichiarata, 220 km/h; la prova di Road & Track si fermò a 206. Cx 0,36 e area frontale sono stime ricavate dalla velocità massima: lo 0,28 che si legge spesso è un calcolo, mai misurato in galleria del vento. Sono stime anche l’altezza del baricentro, lo sbalzo anteriore, il raggio delle gomme e il regime massimo di 7.000 giri.',
  },
  color: 0xf4f4ee, // Pegasus white
  shape: {
    b: [[0.0, 0.5], [0.0, 0.3], [0.04, 0.16], [0.95, 0.16], [1.0, 0.34], [0.98, 0.42], [0.8, 0.6], [0.6, 0.65], [0.3, 0.68], [0.08, 0.64]],
    c: [[0.6, 0.65], [0.48, 0.97], [0.36, 1.0], [0.22, 0.9], [0.05, 0.6]], cw: 0.76,
  },
  en: {
    trait: 'Low, light, balanced',
    description: 'The grand tourer that showed the world what a Japanese sports car could be, developed with Yamaha and built in about 350 examples. Twin-cam straight six, five gears, four disc brakes: low and light, on narrow tyres.',
    notes: 'Closed coupé, first series (1967-1969). Power and torque are gross figures (JIS): net, about 127 hp, an estimate. Factory weight, 1,120 kg. Claimed top speed, 220 km/h; the Road & Track test stopped at 206. Cd 0.36 and frontal area are estimates worked out from the top speed: the often quoted 0.28 is a calculation, never measured in a wind tunnel. The height of the centre of gravity, the front overhang, the radius of the tyres and the redline of 7,000 rpm are estimates too.',
  },
} satisfies CarSource;
