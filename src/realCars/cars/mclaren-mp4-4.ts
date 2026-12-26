import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mclaren-mp4-4', name: 'McLaren MP4/4', year: 1988, category: 'formula',
    trait: 'Efficienza e agilità',
    description: 'Vinse 15 gare su 16 con Senna e Prost. V6 turbo Honda limitato a 2,5 bar: lag ai bassi, spinta violenta sopra i 9.000 giri. Bassissima, cambio manuale ad H.',
    engine: { desc: 'V6 1,5 turbo Honda RA168E', liters: 1.5, kind: 'turbo', position: 'centrale', cv: 685, cvRpm: 12500, nm: 420, nmRpm: 9500, nmRpmEnd: 11000, redline: 13500, idle: 3500 },
    massKg: 540, frontPct: 42,
    dims: { length: 4.394, width: 2.14, height: 0.84, wheelbase: 2.875, track: 1.75, frontOverhang: 0.95, cgHeight: 0.27 },
    tyres: { front: 'Goodyear 25.0/10.0-13', rear: 'Goodyear 26.0/15.0-13', cls: 'slickF1', rFront: 0.317, rRear: 0.33, wFront: 0.27, wRear: 0.4 },
    aero: { cd: 0.8, area: 1.3, cla: 2.5, aeroFront: 0.4 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 6, type: 'manuale', topKmh: 332, spread: 2.4, shiftTime: 0.12 },
    brakes: 'carbonio', aids: { abs: false, tc: false },
    real: { zeroTo100: 2.8, vmax: 320 },
    openWheel: true, race: true, ride: 3.8,
    notes: 'Coppia e aerodinamica: stima.',
  },
  color: 0xff5a4a, // Marlboro red and white
  shape: {
    b: [[0.06, 0.12], [0.96, 0.14], [1.0, 0.2], [0.95, 0.28], [0.7, 0.42], [0.58, 0.52], [0.52, 0.56], [0.47, 0.98], [0.42, 0.98], [0.37, 0.58], [0.12, 0.44], [0.05, 0.32]],
    bw: 0.6,
    parts: [
      { p: [[0.16, 0.09], [0.58, 0.09], [0.62, 0.3], [0.55, 0.42], [0.3, 0.42], [0.16, 0.26]], w: 1.45 },
      { p: [[0.5, 0.56], [0.56, 0.56], [0.55, 0.7], [0.5, 0.72]], w: 0.26 },
    ],
    wings: [{ x: 0.97, y: 0.1, c: 0.28, s: 1.5 }, { x: 0.03, y: 0.85, c: 0.42, s: 1.0 }],
  },
  en: {
    trait: 'Efficiency and agility',
    description: 'Won 15 races out of 16 with Senna and Prost. Honda turbo V6 limited to 2.5 bar: lag low down, a violent push above 9,000 rpm. Very low, manual H-pattern gearbox.',
    notes: 'Torque and aerodynamics: estimated.',
  },
} satisfies CarSource;
