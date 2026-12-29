import { roundPoints } from './series';

/**
 * The table of a championship and the form of its rivals. Pure logic: the
 * entrants are names (the player is PLAYER, a rival its driver id), a
 * result is the order of arrival of a round.
 */

/** the player in a result and in the table */
export const PLAYER = 'tu';

export interface Standing {
  who: string;
  /** place in the table, 1 = leader */
  pos: number;
  points: number;
  /** points behind the leader (0 for the leader) */
  gap: number;
  wins: number;
  /** finishing place in each round driven so far */
  places: number[];
}

/**
 * The table after the rounds in `results`. Equal on points: more wins
 * first, then the better place in the latest round they finished apart,
 * then the order of entry.
 */
export function standings(entrants: readonly string[], results: readonly (readonly string[])[]): Standing[] {
  const rows = entrants.map((who) => {
    const places = results.map((order) => order.indexOf(who) + 1).filter((p) => p > 0);
    return {
      who, places, pos: 0, gap: 0,
      points: places.reduce((sum, p) => sum + roundPoints(p, entrants.length), 0),
      wins: places.filter((p) => p === 1).length,
    };
  });
  const entry = new Map(entrants.map((who, i) => [who, i]));
  rows.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.wins !== b.wins) return b.wins - a.wins;
    for (let r = results.length - 1; r >= 0; r--) {
      const pa = results[r].indexOf(a.who), pb = results[r].indexOf(b.who);
      if (pa >= 0 && pb >= 0 && pa !== pb) return pa - pb;
    }
    return entry.get(a.who)! - entry.get(b.who)!;
  });
  rows.forEach((row, i) => { row.pos = i + 1; row.gap = rows[0].points - row.points; });
  return rows;
}

/** the player's place in the table (0 if not entered) */
export function playerPlace(table: readonly Standing[]): number {
  return table.find((row) => row.who === PLAYER)?.pos ?? 0;
}

// ---------- the rivals and their form ----------
/**
 * A number in [0, 1) from a seed and a few whole numbers: the same answer
 * for the same question, on every machine (integer arithmetic only).
 */
export function seeded(seed: number, ...salt: number[]): number {
  let h = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  for (const s of [...salt, 0x85ebca6b]) {
    h = Math.imul(h ^ (Math.trunc(s) >>> 0), 0x01000193) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d) >>> 0;
    h ^= h >>> 12;
    h = Math.imul(h, 0x297a2d39) >>> 0;
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * The rivals of a championship: `n` drivers other than the player's, drawn
 * by the seed. They are the same for every round, and the order is their
 * strength: the first is the one to beat over the series.
 */
export function pickRivals(seed: number, driverIds: readonly string[], playerDriver: string, n = 3): string[] {
  const pool = driverIds.filter((id) => id !== playerDriver);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(seeded(seed, 7, i) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/** how far up the level's pace band the rivals sit on an ordinary day: the strongest and the weakest, the others evenly between */
export const STRONGEST = 0.75, WEAKEST = 0.25;
const strength = (rival: number, rivals: number): number => (rivals > 1 && rival < rivals ? STRONGEST - ((STRONGEST - WEAKEST) * rival) / (rivals - 1) : 0.5);
/** how far a round's form can move a rival from there, up or down */
export const FORM_SWING = 0.35;

/**
 * Where in the difficulty's pace band (0 = its slowest, 1 = its fastest) a
 * rival drives a round. Its strength, moved by the form of the day: drawn
 * from the seed, the rival and the round alone, so it is the same whenever
 * that round is driven or driven again, and it knows nothing of the table
 * or of how the player is doing. Always inside the band: a rival on its
 * best day is as fast as the level allows, never faster.
 */
export function roundForm(seed: number, rival: number, round: number, rivals = 3): number {
  const base = strength(rival, rivals);
  const swing = (seeded(seed, 11, rival, round) * 2 - 1) * FORM_SWING;
  return Math.max(0, Math.min(1, base + swing));
}

/**
 * The rivals of a round as they line up: the fastest of the day on pole and
 * the slowest right ahead of the player, who starts last, as in every race
 * of the game. `form` is roundForm.
 */
export function roundGrid(seed: number, rivals: readonly string[], round: number): { driver: string; form: number }[] {
  return rivals
    .map((driver, i) => ({ driver, form: roundForm(seed, i, round, rivals.length), i }))
    .sort((a, b) => b.form - a.form || a.i - b.i)
    .map(({ driver, form }) => ({ driver, form }));
}
