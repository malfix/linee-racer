import { describe, expect, it } from 'vitest';
import { CAR_INDEX, carInfo } from '../src/carIndex';
import { characterOf, paceOfMoment } from '../src/characters';
import { DRIVERS } from '../src/drivers';
import { CLASS_GAP, CLASS_SPREAD, classLetter, classPlace, lineup } from '../src/lineup';
import { sanitizeSetup } from '../src/menu/safe';
import { parseRules, PLAIN_RULES, rulesFor, rulesQuery, setRules, sanitizeRules, type RaceRules } from '../src/raceRules';
import { DEFAULT_SETUP } from '../src/setup';

const FULL: RaceRules = { opponents: 5, lineup: 'classe', qualifying: true, rolling: true, wear: true, fuel: 'mezza', damage: true };
const pace = (id: string): number => { const c = carInfo(id)!; return c.laps.monaco! + c.laps.monza!; };

describe('the rules of a race', () => {
  it('a race with nothing in its address is the plain one, and the plain rules add nothing to it', () => {
    expect(parseRules(new URLSearchParams('gara=3'), 3)).toEqual(PLAIN_RULES);
    expect(rulesQuery(PLAIN_RULES)).toEqual({});
  });

  it('go through the address and come back the same', () => {
    expect(parseRules(new URLSearchParams(rulesQuery(FULL)), 5)).toEqual(FULL);
  });

  it('a race too short for wear has none, and three classes always have seven rivals', () => {
    expect(rulesFor(FULL, 1)).toMatchObject({ wear: false, fuel: 'tutta', damage: true });
    expect(rulesFor(FULL, 3).wear).toBe(true);
    expect(rulesFor({ ...PLAIN_RULES, lineup: 'multiclasse' }, 1).opponents).toBe(7);
  });

  it('an event writes its own rules over those of the address', () => {
    const q = new URLSearchParams({ campionato: '1', ...rulesQuery(FULL) });
    setRules(q, PLAIN_RULES);
    expect(q.toString()).toBe('campionato=1');
    setRules(q, FULL);
    expect(parseRules(q, 5)).toEqual(FULL);
  });

  it('anything else saved or typed falls back, one rule at a time', () => {
    for (const bad of [null, 3, 'x', [], { opponents: 400, lineup: 'x', wear: 'yes', fuel: 1 }]) expect(sanitizeRules(bad)).toEqual(PLAIN_RULES);
    expect(sanitizeRules({ ...FULL, opponents: 4 })).toEqual({ ...FULL, opponents: PLAIN_RULES.opponents });
    expect(parseRules(new URLSearchParams('avversari=999&griglia=boh&benzina=boh'), 5)).toEqual(PLAIN_RULES);
    expect(sanitizeSetup({ ...DEFAULT_SETUP, rules: null } as never).rules).toEqual(PLAIN_RULES);
    expect(sanitizeSetup({ ...DEFAULT_SETUP, rules: FULL }).rules).toEqual(FULL);
  });
});

describe('who lines up', () => {
  const own = carInfo('ferrari-f40')!;

  it('the same car for everybody by default', () => {
    expect(lineup(own, { lineup: 'monomarca', opponents: 5 }, CAR_INDEX)).toEqual(Array(5).fill({ id: own.id, cls: 0 }));
  });

  it('a class: different models, as fast as the player\'s within the spread', () => {
    const field = lineup(own, { lineup: 'classe', opponents: 5 }, CAR_INDEX);
    expect(field).toHaveLength(5);
    expect(new Set(field.map((e) => e.id)).size).toBe(5);
    for (const e of field) {
      expect(e.id).not.toBe(own.id);
      expect(Math.abs(pace(e.id) / pace(own.id) - 1)).toBeLessThan(CLASS_SPREAD);
    }
  });

  it('three classes: seven cars, two or more of them each, faster ones with the lower number and ahead', () => {
    const field = lineup(own, { lineup: 'multiclasse', opponents: 7 }, CAR_INDEX);
    expect(field).toHaveLength(7);
    expect(new Set(field.map((e) => e.cls))).toEqual(new Set([-1, 0, 1]));
    expect(field.map((e) => e.cls)).toEqual(field.map((e) => e.cls).sort((a, b) => a - b));
    for (const e of field) expect(Math.abs(pace(e.id) / (pace(own.id) * (1 + CLASS_GAP) ** e.cls) - 1)).toBeLessThan(CLASS_SPREAD);
  });

  it('every car of the garage gets a whole grid, the fastest and the slowest too', () => {
    for (const car of CAR_INDEX) for (const kind of ['classe', 'multiclasse'] as const) {
      const n = kind === 'classe' ? 5 : 7;
      expect(lineup(car, { lineup: kind, opponents: n }, CAR_INDEX), `${car.id} ${kind}`).toHaveLength(n);
    }
  });

  it('the place and the letter of a class', () => {
    const [a, b, c, d] = [{ cls: -1 }, { cls: 0 }, { cls: 1 }, { cls: 0 }];
    expect(classPlace([a, b, c, d], d)).toBe(2);
    expect(classPlace([a, b, c, d], c)).toBe(1);
    expect([a, b, c].map((r) => classLetter([a, b, c, d], r.cls))).toEqual(['A', 'B', 'C']);
  });
});

describe('the characters of the drivers', () => {
  const calm = { leading: false, chasing: false, rain: false, cleanLaps: 0, luck: 0 };

  it('everybody has one, and on an ordinary moment it changes nothing', () => {
    for (const d of DRIVERS) expect(paceOfMoment(characterOf(d.id), calm), d.id).toBe(1);
  });

  it('never moves the pace by more than 3%, whatever happens', () => {
    for (const d of DRIVERS) for (const luck of [-1, 1]) {
      const p = paceOfMoment(characterOf(d.id), { leading: true, chasing: true, rain: true, cleanLaps: 50, luck });
      expect(Math.abs(p - 1), d.id).toBeLessThan(0.03);
    }
  });

  it('shows where it should: the rally driver in the rain, the methodical one lap after lap', () => {
    expect(paceOfMoment(characterOf('soeb'), { ...calm, rain: true })).toBeGreaterThan(paceOfMoment(characterOf('mumacher'), { ...calm, rain: true }));
    expect(paceOfMoment(characterOf('settel'), { ...calm, cleanLaps: 3 })).toBeGreaterThan(paceOfMoment(characterOf('settel'), calm));
  });
});
