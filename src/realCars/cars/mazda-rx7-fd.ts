import type { CarSource } from '../source';

export default {
  spec: {
    id: 'mazda-rx7-fd', name: 'Mazda RX-7 FD', year: 1992, category: 'sport',
    trait: 'Motore rotativo e agilità',
    description: 'Birotore Wankel biturbo sequenziale, 50/50 di distribuzione e baricentro basso. Leggera e reattiva: entra in curva come poche.',
    engine: { desc: 'Wankel birotore 1,3 biturbo 13B-REW', liters: 1.3, kind: 'turbo', position: 'anteriore', cv: 255, cvRpm: 6500, nm: 294, nmRpm: 5000, nmRpmEnd: 5500, redline: 8000 },
    massKg: 1260, frontPct: 50,
    dims: { length: 4.295, width: 1.76, height: 1.23, wheelbase: 2.425, track: 1.46, frontOverhang: 0.96, cgHeight: 0.45, clearance: 0.142 },
    tyres: { front: '225/50 ZR16', rear: '225/50 ZR16', cls: 'sport90' },
    aero: { cd: 0.33, area: 1.85 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 5, type: 'manuale', ratios: [3.48, 2.02, 1.39, 1, 0.72], finalDrive: 4.1 },
    suspension: { kind: 'frontEngine' },
    brakes: 'dischi90', aids: { abs: true, tc: false },
    real: { zeroTo100: 5.3, vmax: 255 },
    notes: 'Type R giapponese del 1992, 255 CV: i 280 CV arrivarono nel 1999.',
  },
  color: 0xff5a4a,
  en: {
    trait: 'Rotary engine and agility',
    description: 'Sequential twin-turbo twin-rotor Wankel, 50/50 weight distribution and a low centre of gravity. Light and responsive: turns in like few others.',
    notes: 'Japanese Type R of 1992, 255 PS: the 280 PS engine came in 1999.',
  },
} satisfies CarSource;
