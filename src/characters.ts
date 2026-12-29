/**
 * How the drivers' traits (src/drivers.ts) show when the AI drives: small
 * differences in pace, by the situation the driver is in. Never by where the
 * PLAYER is: nobody waits, nobody is pulled along. The pace stays inside the
 * band of the difficulty, whatever the character (see RaceField).
 */
export interface Character {
  /** racecraft added to the level's: how decided it is in a pass (−0.2..0.2) */
  craft?: number;
  /** pace, as a share, while it leads; while it is behind someone; on a wet road; for each lap done without a mistake (up to 1%) */
  leading?: number;
  chasing?: number;
  wet?: number;
  settling?: number;
  /** how much a lap differs from the next (share of the pace, both ways) */
  uneven?: number;
  /** what the tyres last against another driver's (1 = the same) */
  tyreLife?: number;
}

const PLAIN: Character = { uneven: 0.004 };

const CHARACTERS: Record<string, Character> = {
  // implacable, a perfectionist: the same lap over and over
  mumacher: { uneven: 0.001 },
  // a genius on the fast lap, and it shows from one lap to the next
  aenna: { uneven: 0.01, leading: 0.004 },
  // determined when there are places to win back
  lamilton: { uneven: 0.003, chasing: 0.008 },
  // aggressive
  merstappen: { uneven: 0.004, craft: 0.2 },
  // lucid and brave
  nauda: { uneven: 0.002, wet: 0.006, chasing: 0.003 },
  // strategic with the tyres, steady
  arost: { uneven: 0.002, tyreLife: 1.15 },
  // methodical: better with every clean lap
  settel: { uneven: 0.003, settling: 0.003 },
  // at home where there is no grip; dominant from the front
  soeb: { uneven: 0.004, wet: 0.012, leading: 0.006 },
  // reads the conditions, keeps out of trouble
  sogier: { uneven: 0.002, wet: 0.01 },
  // instinct and show
  gilleneuve: { uneven: 0.012, craft: 0.2, chasing: 0.004 },
};

export const characterOf = (driverId: string): Character => CHARACTERS[driverId] ?? PLAIN;

export interface Situation {
  leading: boolean;
  /** someone is close ahead */
  chasing: boolean;
  rain: boolean;
  /** laps in a row without being put back on the road */
  cleanLaps: number;
  /** −1..1, drawn once a lap */
  luck: number;
}

/** the pace of the moment against the driver's own (1 = the same) */
export function paceOfMoment(c: Character, s: Situation): number {
  return 1 + (s.leading ? c.leading ?? 0 : 0) + (s.chasing ? c.chasing ?? 0 : 0) + (s.rain ? c.wet ?? 0 : 0)
    + Math.min(0.01, (c.settling ?? 0) * s.cleanLaps) + (c.uneven ?? 0) * s.luck;
}
