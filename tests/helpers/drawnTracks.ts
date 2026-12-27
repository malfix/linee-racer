import type { TrackData } from '../../src/track/track';

/**
 * Tracks as players draw them (in the editor or on a sheet of paper), chosen
 * for what is hard on whatever stands beside a road: hairpins side by side,
 * a lap squeezed into a small field, a lap that crosses itself on the flat,
 * a start straight with the way back right beside it. Each without a scenery
 * of its own ("anello", as the editor saves them) and with the generated one.
 */
const DRAWN: Record<string, TrackData> = {
  campo: {
    name: 'Prova', width: 11,
    points: [
      { x: 0, z: 0 }, { x: 0, z: 400 }, { x: 60, z: 620 }, { x: 260, z: 700 }, { x: 420, z: 560 }, { x: 380, z: 380 }, { x: 520, z: 260 },
      { x: 760, z: 300 }, { x: 860, z: 140 }, { x: 760, z: -40 }, { x: 520, z: -20 }, { x: 420, z: -200 }, { x: 200, z: -260 }, { x: 40, z: -160 },
    ],
  },
  tornanti: {
    name: 'Tornanti', width: 8,
    points: [
      { x: 0, z: 0, y: 0 }, { x: 0, z: 160, y: 6 }, { x: 14, z: 190, y: 9 }, { x: 28, z: 160, y: 12 },
      { x: 28, z: 40, y: 20 }, { x: 44, z: 12, y: 23 }, { x: 60, z: 40, y: 26 }, { x: 60, z: 200, y: 34 },
      { x: 100, z: 260, y: 30 }, { x: 180, z: 240, y: 18 }, { x: 200, z: 120, y: 8 }, { x: 150, z: -40, y: 2 },
      { x: 60, z: -70, y: 0 },
    ],
  },
  // the way back 32 m beside the start straight
  forcina: {
    name: 'Forcina', width: 12,
    points: [
      { x: 0, z: -400 }, { x: 0, z: -200 }, { x: 0, z: 0 }, { x: 0, z: 200 }, { x: 0, z: 420 }, { x: 16, z: 450 }, { x: 32, z: 420 },
      { x: 32, z: 200 }, { x: 32, z: 0 }, { x: 32, z: -200 }, { x: 32, z: -400 }, { x: 16, z: -430 },
    ],
  },
  // a figure of eight on the flat
  otto: {
    name: 'Otto', width: 10,
    points: [
      { x: 0, z: 0 }, { x: 120, z: 120 }, { x: 260, z: 200 }, { x: 380, z: 100 }, { x: 260, z: -20 }, { x: 120, z: 60 }, { x: 0, z: 180 },
      { x: -120, z: 280 }, { x: -240, z: 180 }, { x: -160, z: 40 }, { x: -80, z: -40 },
    ],
  },
};

export const DRAWN_TRACKS: { key: string; data: TrackData }[] = Object.entries(DRAWN).flatMap(([key, data]) => [
  { key, data: { ...data, scenery: 'anello' as const } },
  { key: `${key}-scenery`, data },
  { key: `${key}-street`, data: { ...data, walls: true } },
]);

/** a start straight with the way back `apart` metres beside it (centre to centre), as the editor lets one draw it */
export function backBeside(apart: number, width = 11): TrackData {
  return {
    name: 'Ritorno', width, scenery: 'anello',
    points: [
      { x: 0, z: -300 }, { x: 0, z: -150 }, { x: 0, z: 0 }, { x: 0, z: 150 }, { x: 0, z: 300 }, { x: apart / 2, z: 320 }, { x: apart, z: 300 },
      { x: apart, z: 150 }, { x: apart, z: 0 }, { x: apart, z: -150 }, { x: apart, z: -300 }, { x: apart / 2, z: -320 },
    ],
  };
}

/** laps drawn at random: a ring of points at any distance from the middle, or (`crossed`) any points at all, one lap over the other */
export function randomTracks(count: number, crossed: boolean): TrackData[] {
  let seed = crossed ? 77 : 31;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: count }, (_, k) => {
    const n = 7 + Math.floor(rnd() * 8), size = 150 + rnd() * 350;
    return {
      name: `Caso ${k}`, width: 8 + Math.round(rnd() * 6), ...(k % 2 ? {} : { scenery: 'anello' as const }),
      points: Array.from({ length: n }, (_, m) => {
        const a = crossed ? rnd() * 2 * Math.PI : (m / n) * 2 * Math.PI, r = size * (0.3 + 0.7 * rnd());
        return { x: Math.round(Math.cos(a) * r), z: Math.round(Math.sin(a) * r) };
      }),
    };
  });
}
