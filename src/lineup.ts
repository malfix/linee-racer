import type { CarInfo } from './carIndex';
import type { RaceRules } from './raceRules';

/**
 * Which cars line up beside the player's. Cars are compared by the pace the
 * garage is ordered with: their two reference laps, Monaco and Monza together.
 */
export interface Entrant {
  id: string;
  /** the class it runs in: 0 = the player's, negative = faster, positive = slower */
  cls: number;
}

const paceOf = (c: CarInfo): number | null => (c.laps.monaco !== null && c.laps.monza !== null ? c.laps.monaco + c.laps.monza : null);

/** the lap of the next class against this one's: 9% is 8 seconds on a 90-second lap, enough to be lapped in a few laps and not at once */
export const CLASS_GAP = 0.09;
/** cars of a class are within this much of each other (share of the lap) */
export const CLASS_SPREAD = 0.035;

/**
 * The rivals of a race, by the rules. `random` 0..1 chooses among the cars that
 * fit: the same numbers give the same grid (the race of the day).
 */
export function lineup(own: CarInfo, rules: Pick<RaceRules, 'lineup' | 'opponents'>, cars: readonly CarInfo[], random: () => number = Math.random): Entrant[] {
  const n = rules.opponents;
  const same = (count: number): Entrant[] => Array.from({ length: count }, () => ({ id: own.id, cls: 0 }));
  const pace = paceOf(own);
  if (rules.lineup === 'monomarca' || pace === null) return same(n);

  const used = new Set([own.id]);
  /** cars about as fast as `target`, one model each: a draw among the nearest */
  const near = (target: number, count: number, cls: number): Entrant[] => {
    const off = (c: CarInfo) => Math.abs((paceOf(c) ?? Infinity) / target - 1);
    const pool = cars.filter((c) => !used.has(c.id) && off(c) < CLASS_SPREAD).sort((a, b) => off(a) - off(b)).slice(0, 2 * count + 2);
    const out: Entrant[] = [];
    while (out.length < count && pool.length) {
      const [c] = pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1);
      used.add(c.id);
      out.push({ id: c.id, cls });
    }
    // not enough models of that pace: the same one again
    for (let k = 0; out.length > 0 && out.length < count; k++) out.push({ ...out[k] });
    return out;
  };

  if (rules.lineup === 'classe') {
    const found = near(pace, n, 0);
    return found.length ? found : same(n);
  }
  // three classes: the player's in the middle where there are cars on both sides, else at the end of the garage it is at
  const step = 1 + CLASS_GAP;
  const mine = near(pace, 3, 0);
  const others: Entrant[] = [];
  for (const cls of [-1, 1, -2, 2]) {
    if (others.length >= 4) break;
    others.push(...near(pace * step ** cls, 2, cls));
  }
  const field = [...others, ...(mine.length ? mine : same(3))].slice(0, n);
  return [...field, ...same(n - field.length)].sort((a, b) => a.cls - b.cls);
}

/** place in the class: how many of the same class are ahead, plus one */
export function classPlace<R extends { cls: number }>(order: readonly R[], me: R): number {
  let ahead = 0;
  for (const r of order) {
    if (r === me) break;
    if (r.cls === me.cls) ahead++;
  }
  return ahead + 1;
}

/** the letter of a class on screen: A is the fastest on the grid */
export function classLetter(field: readonly { cls: number }[], cls: number): string {
  const all = [...new Set(field.map((r) => r.cls))].sort((a, b) => a - b);
  return 'ABCDE'[Math.max(0, all.indexOf(cls))];
}
