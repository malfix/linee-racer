import type { CarSource } from '../source';

/**
 * Volvo 240 Turbo saloon, 1982: the car of the homologation form FIA A-5020 (valid from 1 March 1982), for Europe, without
 * intercooler. The photographs of the form show the six-part tail lamps, front spoiler and five-spoke wheels of the drawing.
 * From the form: length, width, wheelbase, front overhang, gearbox (3.71/2.16/1.37/1 and a Laycock overdrive of 0.798), axle 3.73:1.
 * B21 ET engine, 114 kW at 5500 and 240 Nm at 3750, 0-100 km/h in 9 s and 190 km/h, as given by Volvo: Teknikens Värld 17/1980;
 * the same in Ultimate Specs. The only full test found is of the American car (127 hp; Car and Driver, February 1981):
 * tracks 56.3/53.5 in, 54.3% on the front, vented front discs, redline 6000.
 * Weight: "about 1380 kg" ready to drive in Teknikens Värld, a figure that in Sweden has the 75 kg driver in it.
 */
export default {
  spec: {
    id: 'volvo-240', name: 'Volvo 240 Turbo', year: 1982, category: 'sport',
    trait: 'Un mattone, ma con il turbo',
    description: 'La berlina squadrata delle famiglie prudenti, con un turbo sotto il cofano: 155 cavalli, quattro marce più l’overdrive e la trazione dietro. In curva il muso allarga, poi con il gas pieno si muove la coda. Tre anni dopo, preparata per le corse, vinse il campionato europeo turismo.',
    engine: { desc: '4 cilindri 2,1 turbo B21 ET', liters: 2.127, kind: 'turbo', position: 'anteriore', cv: 155, cvRpm: 5500, nm: 240, nmRpm: 3750, redline: 6000 },
    massKg: 1305, frontPct: 54,
    dims: { length: 4.787, width: 1.71, height: 1.43, wheelbase: 2.65, track: 1.395, frontOverhang: 0.939, cgHeight: 0.55 },
    tyres: { front: '195/60 HR15', rear: '195/60 HR15', cls: 'radiale70' },
    aero: { cd: 0.44, area: 2.0 },
    drive: 'RWD', diff: 'aperto',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.71, 2.16, 1.37, 1, 0.798], finalDrive: 3.73, shiftTime: 0.3 },
    brakes: 'dischi90', aids: { abs: false, tc: false },
    real: { zeroTo100: 9, vmax: 190 },
    notes: 'Berlina europea del 1982, senza intercooler: è l’auto della scheda di omologazione FIA A-5020, da cui vengono lunghezza, larghezza, passo, sbalzo anteriore, rapporti e ponte (3,73). La quinta è l’overdrive (0,798), che si inserisce sulla quarta. Potenza, coppia, 0-100 (9 s) e velocità massima (190 km/h) sono i dati della Volvo riportati da Teknikens Värld nel 1980; per il museo della casa la velocità è «quasi 200 km/h». Peso: la rivista dà circa 1.380 kg in ordine di marcia, che in Svezia comprendono un guidatore di 75 kg, qui tolto; altre fonti danno 1.289 e 1.330 kg. Altezza: 1,43 m secondo due fonti, un’altra dà 1,46. Da una sola fonte, la prova di Car and Driver della versione americana: carreggiata (media tra 1,430 davanti e 1,359 dietro), peso sull’asse anteriore (54,3%), regime massimo (6.000 giri). Gomme: misura di Ultimate Specs, la stessa di quella prova. Sono stime: Cx 0,44 (per la 240 del 1974, senza spoiler e con paraurti più grandi, è pubblicato 0,47), area frontale, altezza del baricentro, differenziale aperto, tempo di cambiata.',
  },
  color: 0x7fa6d9, // a light metallic blue
  shape: {
    b: [[0.0, 0.46], [0.01, 0.3], [0.08, 0.2], [0.94, 0.17], [1.0, 0.3], [1.0, 0.42], [0.98, 0.56], [0.72, 0.65], [0.08, 0.64], [0.02, 0.6]],
    c: [[0.7, 0.65], [0.59, 0.94], [0.45, 1.0], [0.3, 0.96], [0.19, 0.65]], cw: 0.82,
  },
  en: {
    trait: 'A brick, but with a turbo',
    description: 'The square saloon of careful families, with a turbo under the bonnet: 155 PS, four gears plus overdrive, and drive to the rear wheels. In corners the nose runs wide, then at full throttle the tail moves. Three years later, prepared for racing, it won the European touring car championship.',
    notes: 'European saloon of 1982, without intercooler: it is the car of the FIA homologation form A-5020, which gives length, width, wheelbase, front overhang, gear ratios and final drive (3.73). Fifth is the overdrive (0.798), which works on top of fourth. Power, torque, 0-100 (9 s) and top speed (190 km/h) are the figures of Volvo reported by Teknikens Värld in 1980; for the maker’s museum the speed is “just under 200 km/h”. Weight: the magazine gives about 1,380 kg ready to drive, which in Sweden includes a 75 kg driver, taken off here; other sources give 1,289 and 1,330 kg. Height: 1.43 m in two sources, 1.46 in another. From one source only, the Car and Driver test of the American version: track (mean of 1.430 front and 1.359 rear), weight on the front axle (54.3%), redline (6,000 rpm). Tyres: the size in Ultimate Specs, the same as in that test. Estimates: Cd 0.44 (for the 240 of 1974, without spoiler and with larger bumpers, 0.47 is published), frontal area, height of the centre of gravity, open differential, shift time.',
  },
} satisfies CarSource;
