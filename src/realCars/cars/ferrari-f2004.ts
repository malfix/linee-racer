import type { CarSource } from '../source';

export default {
  spec: {
    id: 'ferrari-f2004', name: 'Ferrari F2004', year: 2004, category: 'formula',
    trait: 'Equilibrio e aerodinamica',
    description: 'La Formula 1 più vincente della sua era: V10 da 19.000 giri, 605 kg con il pilota e tanta deportanza. In curva veloce è su un altro pianeta; in frenata pure.',
    engine: { desc: 'V10 3,0 aspirato (Tipo 053)', liters: 3.0, kind: 'aspirato', position: 'centrale', cv: 865, cvRpm: 18300, nm: 350, nmRpm: 15000, redline: 19000, idle: 4000 },
    massKg: 605, driverIncluded: true, frontPct: 45,
    dims: { length: 4.545, width: 1.796, height: 0.959, wheelbase: 3.05, track: 1.44, frontOverhang: 0.86, cgHeight: 0.28, clearance: 0.06 },
    tyres: { front: 'Bridgestone 13" scanalate', rear: 'Bridgestone 13" scanalate', cls: 'slickF1', rFront: 0.33, rRear: 0.33, wFront: 0.3, wRear: 0.38 },
    aero: { cd: 0.9, area: 1.28, cla: 3.6, aeroFront: 0.42 },
    drive: 'RWD', diff: 'autobloccante',
    gearbox: { gears: 7, type: 'sequenziale', topKmh: 357, spread: 2.6, shiftTime: 0.03 },
    suspension: { kind: 'formula' },
    brakes: 'carbonio', aids: { abs: false, tc: true },
    real: { zeroTo100: 2.6, vmax: 350 },
    openWheel: true, race: true, ride: 4,
    notes: 'Potenza in gara (636 kW, 865 CV a 18.300 giri); in qualifica 900-940 hp secondo altre fonti. Cd·A e deportanza (ClA 3,6): stima per assetto medio. La tendenza pubblicata per l’intero schieramento darebbe circa 4,7 a fine 2004, ma nessuna fonte dà deportanza e resistenza insieme: resta la stima prudente, e il distacco dalla F1-75 può risultare troppo grande. Coppia: stima.',
  },
  color: 0xff3b30, // rosso corsa
  en: {
    trait: 'Balance and aerodynamics',
    description: 'The most successful Formula 1 car of its era: a 19,000 rpm V10, 605 kg with the driver and loads of downforce. In fast corners it is on another planet; under braking too.',
    notes: 'Race power (636 kW, 865 PS at 18,300 rpm); 900-940 hp in qualifying according to other sources. Cd·A and downforce (ClA 3.6): estimated for a medium setup. The published trend for the whole grid would give about 4.7 at the end of 2004, but no source gives downforce and drag together: the cautious estimate stays, and the gap to the F1-75 may be too large. Torque: estimated.',
  },
} satisfies CarSource;
