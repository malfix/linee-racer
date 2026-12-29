import { describe, expect, it, vi } from 'vitest';
import { carRecord } from '../src/carData';
import { uncleanShare, type CarInfo } from '../src/carIndex';
import { carById } from '../src/realCars/catalogue';
import {
  buildCalendars, CHAMPION_BONUS, CHAMPIONSHIPS, classCars, eligibleCars, entrantsOf, RESTART_RULE, ROUND_POINTS, roundPoints, roundsFor,
  trackDemand, type TrackFacts,
} from '../src/championship/series';
import {
  abandonChampionship, encodeSave, entrants, guestDrivers, loadChampionship, loadRecord, newChampionship, parseRecord, parseSave, prizeOpen, recordRound,
  SAVE_FORMAT, saveChampionship, settleChampionship, tableOf, type ChampionshipSave,
} from '../src/championship/save';
import { FORM_SWING, pickRivals, PLAYER, playerPlace, roundForm, roundGrid, seeded, standings } from '../src/championship/standings';
import { DRIVERS } from '../src/drivers';
import { CAR_COST, FREE_CARS, GARAGE, garageProgress, raceMultiplier } from '../src/garage';
import { roundQuery, sessionQuery } from '../src/menu/launch';
import { DIFFICULTY, RaceField } from '../src/opponents';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { championshipRace, arrivalOrder } from '../src/race/championship';
import { lapsForMinutes, raceMinutes, ROUND_MINUTES } from '../src/race/formats';
import { parseRules } from '../src/raceRules';
import { KEYS } from '../src/storage/keys';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { trackStats } from '../src/trackStats';
import { TRACKS } from '../src/tracks';
import { UI_EN } from '../src/i18n/uiEn';
import { memoryStore } from './helpers/racePage';

/**
 * The championships (src/championship/): the classes and calendars built
 * from the data, the points and the table, the rivals' form, the save and
 * what is done with a damaged one, the record and the prize.
 */
const FACTS: TrackFacts[] = TRACKS.map((t) => {
  const track = new Track(t.data);
  const geo = trackStats(track);
  return { key: t.key, length: track.length, corners: geo.corners, avgWidth: geo.avgWidth, walls: geo.walls };
});
const CALENDARS = buildCalendars(FACTS);
/** the cars open from the start: not the first of the order, which has a slower one that is not free */
const FREE = garageProgress().open;
const IDS = DRIVERS.map((d) => d.id);

/** the reference laps of a car, as the lap table gives them */
const refLaps = (car: CarInfo) => (track: string) => carRecord(carById(car.id)).laps[track]?.lap;

describe('the series', () => {
  it('five championships of four to six rounds, with names and descriptions of their own, in both languages', () => {
    expect(CHAMPIONSHIPS).toHaveLength(5);
    expect(new Set(CHAMPIONSHIPS.map((c) => c.id)).size).toBe(5);
    const en = new Map(UI_EN);
    for (const c of CHAMPIONSHIPS) {
      expect(c.rounds).toBeGreaterThanOrEqual(4);
      expect(c.rounds).toBeLessThanOrEqual(6);
      expect(c.description).not.toContain('\n');
      expect(en.get(c.name), c.name).toBeTruthy();
      expect(en.get(c.description), c.name).toBeTruthy();
    }
    expect(en.get(RESTART_RULE)).toBeTruthy();
  });

  /** the garage today, with `more` simulated cars added at `at` of its order */
  const grown = (more: number, at: number): CarInfo[] =>
    [...GARAGE.slice(0, at), ...Array.from({ length: more }, (_, i): CarInfo => ({ ...GARAGE[0], id: `sim-${i}` })), ...GARAGE.slice(at)];
  const lockedOf = (cars: readonly CarInfo[]): CarInfo[] => cars.filter((c) => !FREE.has(c.id));
  /** how many cars the player opens, slowest first, before having one of class `k` */
  const toOpen = (k: number, garage: readonly CarInfo[]): number => lockedOf(garage).indexOf(classCars(k, garage)[0]) + 1;

  /** the rule of the classes, on any garage that holds the free cars */
  const checkClasses = (garage: readonly CarInfo[], why: string): void => {
    const parts = CHAMPIONSHIPS.map((_, i) => classCars(i, garage));
    // every car in exactly one class, and the free ones all in the first
    expect(parts.flat(), why).toHaveLength(garage.length);
    expect(new Set(parts.flat()).size, why).toBe(garage.length);
    expect(eligibleCars(0, garage, FREE), why).toHaveLength(FREE_CARS);
    // equal sizes, one car more or less
    const sizes = parts.map((p) => p.length);
    expect(Math.max(...sizes) - Math.min(...sizes), why).toBeLessThanOrEqual(1);
    // free cars aside, the classes one after the other are the garage order: slices of it, each at least as fast as the one before
    expect(parts.flatMap(lockedOf).map((c) => c.id), why).toEqual(lockedOf(garage).map((c) => c.id));
    // and in each the cars stand slowest first
    const place = new Map(garage.map((c, i) => [c.id, i]));
    for (const p of parts) for (let i = 1; i < p.length; i++) expect(place.get(p[i].id)!, why).toBeGreaterThan(place.get(p[i - 1].id)!);
    // no championship but the first opens without unlocking a car
    for (let k = 1; k < parts.length; k++) expect(eligibleCars(k, garage, FREE), why).toEqual([]);
    // the second one opens as soon as the first class is full, and is near; the last leaves a fifth of the garage to come
    expect(toOpen(1, garage), why).toBe(Math.floor(garage.length / CHAMPIONSHIPS.length) - FREE_CARS + 1);
    expect(toOpen(1, garage) / lockedOf(garage).length, why).toBeLessThanOrEqual(0.15);
    expect(toOpen(4, garage) / lockedOf(garage).length, why).toBeLessThan(0.8);
  };

  it('the classes: equal parts of the garage, the free cars and the slowest of the others in the first', () => {
    checkClasses(GARAGE, 'today');
    expect(classCars(-1, GARAGE)).toEqual([]);
    expect(classCars(CHAMPIONSHIPS.length, GARAGE)).toEqual([]);
    // the pace says the same: free cars aside, the slowest car of a class is at least as fast as the fastest of the one below
    const pace = (car: CarInfo) => { const l = carRecord(carById(car.id)).laps; return l.monaco.lap! + l.monza.lap!; };
    for (let i = 1; i < CHAMPIONSHIPS.length; i++) {
      expect(pace(classCars(i, GARAGE)[0])).toBeLessThanOrEqual(pace(lockedOf(classCars(i - 1, GARAGE)).slice(-1)[0]));
    }
  });

  it('a championship needs an open car of its class, and nothing else', () => {
    expect(FREE.size).toBe(FREE_CARS);
    expect(eligibleCars(0, GARAGE, FREE)).toHaveLength(FREE_CARS);
    expect(eligibleCars(1, GARAGE, FREE)).toEqual([]);
    const first = classCars(1, GARAGE)[0].id;
    expect(eligibleCars(1, GARAGE, new Set([...FREE, first])).map((c) => c.id)).toEqual([first]);
    expect(toOpen(1, GARAGE) / (GARAGE.length - FREE_CARS)).toBeLessThan(0.15);
    expect(toOpen(4, GARAGE) / (GARAGE.length - FREE_CARS)).toBeLessThan(0.8);
  });

  // Up to 152 cars in all, whatever the garage holds today. The first class is a fifth of the
  // garage, so its locked cars tend to 0.2 of all the locked ones: past 154 cars the 0.15 above
  // and classes of equal size exclude each other.
  it('the same rule in a garage of up to 152 cars, the new ones slower than all the others, among them or faster', () => {
    for (const at of [0, 5, GARAGE.findIndex((c) => c.id === 'bmw-m3-e30'), 30, GARAGE.length]) {
      for (let more = 0; GARAGE.length + more <= 152; more++) checkClasses(grown(more, at), `${more} cars at ${at}`);
    }
  });

  it('a circuit asks more with more corners per kilometre, a narrower road, walls, and laps the reference AI could not keep clean', () => {
    const base: TrackFacts = { key: 'x', length: 5000, corners: 10, avgWidth: 15, walls: false };
    expect(trackDemand(base, 0)).toBeCloseTo(2);
    expect(trackDemand({ ...base, corners: 20 }, 0)).toBeCloseTo(4);
    expect(trackDemand({ ...base, avgWidth: 11 }, 0)).toBeCloseTo(4);
    expect(trackDemand({ ...base, avgWidth: 20 }, 0)).toBeCloseTo(2);
    expect(trackDemand({ ...base, walls: true }, 0)).toBeCloseTo(4);
    expect(trackDemand(base, 0.5)).toBeCloseTo(7);
    expect(trackDemand({ ...base, length: 0 }, 0)).toBe(0);
    expect(uncleanShare('monza')).toBeGreaterThanOrEqual(0);
    expect(uncleanShare('monza')).toBeLessThanOrEqual(1);
    expect(uncleanShare('no-such-track')).toBe(1);
  });

  it('the calendars: every circuit raced once, from the simplest to the most demanding, the last series between the walls', () => {
    expect(CALENDARS.map((c) => c.length)).toEqual(CHAMPIONSHIPS.map((c) => c.rounds));
    const all = CALENDARS.flat();
    expect(all).toHaveLength(TRACKS.length);
    expect(new Set(all).size).toBe(TRACKS.length);
    const demand = (key: string) => trackDemand(FACTS.find((f) => f.key === key)!, uncleanShare(key));
    for (let i = 1; i < all.length; i++) expect(demand(all[i])).toBeGreaterThanOrEqual(demand(all[i - 1]));
    expect(CALENDARS[0]).toEqual(['bahrain', 'silverstone', 'shanghai', 'spielberg']);
    expect(all[all.length - 1]).toBe('monaco');
    // what the description of the last series promises
    expect(CHAMPIONSHIPS[4].description).toContain('tra i muri');
    for (const key of CALENDARS[4]) expect(FACTS.find((f) => f.key === key)!.walls, key).toBe(true);
  });

  it('with more circuits than rounds some are left out evenly, with fewer some come back, with none there is no calendar', () => {
    const many = Array.from({ length: 46 }, (_, i): TrackFacts => ({ key: `t${String(i).padStart(2, '0')}`, length: 5000, corners: i, avgWidth: 15, walls: false }));
    const cal = buildCalendars(many, () => 0).flat();
    expect(cal).toHaveLength(23);
    expect(new Set(cal).size).toBe(23);
    expect(cal[0]).toBe('t00');
    const few = buildCalendars(many.slice(0, 3), () => 0).flat();
    expect(few).toHaveLength(23);
    expect(new Set(few).size).toBe(3);
    expect(buildCalendars([], () => 0)).toEqual([[], [], [], [], []]);
  });

  it('every round lasts 4 to 8 minutes with any car of its class, 7 to 12 where tyres wear', () => {
    CALENDARS.forEach((calendar, i) => {
      for (const car of classCars(i, GARAGE)) {
        for (const r of roundsFor(calendar, refLaps(car), CHAMPIONSHIPS[i])) {
          const min = raceMinutes(r.laps, carRecord(carById(car.id)).laps[r.track]?.lap);
          expect(min, `${car.id} ${r.track}`).toBeGreaterThanOrEqual(CHAMPIONSHIPS[i].rules.wear ? 7 : 4);
          expect(min, `${car.id} ${r.track}`).toBeLessThanOrEqual(CHAMPIONSHIPS[i].rules.wear ? 12 : 8);
        }
      }
    });
    expect(ROUND_MINUTES).toBe(6);
    expect(lapsForMinutes(6, 60)).toBeGreaterThan(3);
    expect(lapsForMinutes(6, 1000)).toBe(1);
    expect(lapsForMinutes(6, null)).toBe(2);
    expect(lapsForMinutes(6, Number.NaN)).toBe(2);
    expect(lapsForMinutes(0, 90)).toBe(2);
  });

  it('points 10 6 3 1 by place; the prize is modest and grows with the difficulty', () => {
    expect(ROUND_POINTS).toEqual([10, 6, 3, 1]);
    expect([1, 2, 3, 4, 5, 0, Number.NaN].map((p) => roundPoints(p))).toEqual([10, 6, 3, 1, 0, 0, 0]);
    expect([1, 2, 3, 4, 5, 6, 7].map((p) => roundPoints(p, 6))).toEqual([15, 10, 7, 4, 2, 1, 0]);
    expect(CHAMPION_BONUS).toEqual({ facile: 10, medio: 15, difficile: 20, esperto: 25 });
    expect(CHAMPION_BONUS.esperto).toBeLessThanOrEqual((GARAGE.length - FREE_CARS) * CAR_COST * 0.04);
  });

  it('garage pacing: the rounds pay like any race, the five prizes on MEDIO are a small part of the garage', () => {
    const total = (GARAGE.length - FREE_CARS) * CAR_COST;
    expect((CHAMPIONSHIPS.length * CHAMPION_BONUS.medio) / total).toBeLessThanOrEqual(75 / 660);
    // winning each championship once on MEDIO with the fastest car of its class: points and minutes, series by series
    const km = (key: string) => FACTS.find((f) => f.key === key)!.length / 1000;
    const series = CALENDARS.map((calendar, i) => {
      const car = classCars(i, GARAGE).slice(-1)[0];
      const rounds = roundsFor(calendar, refLaps(car), CHAMPIONSHIPS[i]);
      return {
        points: rounds.reduce((sum, r) => sum + r.laps * km(r.track) * raceMultiplier(1, 'medio'), 0),
        minutes: rounds.reduce((sum, r) => sum + raceMinutes(r.laps, carRecord(carById(car.id)).laps[r.track]?.lap)!, 0),
      };
    });
    /** minutes of championships won in a row until the garage is full; a second time round there is no prize */
    const minutesToFull = (bonus: number): number => {
      let points = 0, minutes = 0;
      for (let i = 0; i < 100; i++) {
        const s = series[i % series.length], pays = s.points + (i < series.length ? bonus : 0);
        if (points + pays >= total) return minutes + s.minutes * ((total - points) / pays);
        points += pays;
        minutes += s.minutes;
      }
      return Infinity;
    };
    const without = minutesToFull(0), withPrize = minutesToFull(CHAMPION_BONUS.medio);
    // about two hours of championships won on MEDIO fill a garage of 660 points: the prizes take some ten minutes off
    expect(without).toBeGreaterThan(110 * (total / 660));
    expect(without).toBeLessThan(135 * (total / 660));
    expect(withPrize).toBeLessThan(without);
    expect(without - withPrize).toBeLessThan(15 * (total / 660));
  });
});

describe('the table', () => {
  const who = [PLAYER, 'a', 'b', 'c'];

  it('before the first round everybody is on zero, in the order of entry', () => {
    const t = standings(who, []);
    expect(t.map((r) => [r.who, r.pos, r.points, r.gap])).toEqual([[PLAYER, 1, 0, 0], ['a', 2, 0, 0], ['b', 3, 0, 0], ['c', 4, 0, 0]]);
    expect(playerPlace(t)).toBe(1);
    expect(playerPlace(standings(['a'], []))).toBe(0);
  });

  it('points add up round by round, with the gap to the leader, the wins and the places', () => {
    const t = standings(who, [['a', PLAYER, 'b', 'c'], [PLAYER, 'b', 'a', 'c'], ['a', 'c', PLAYER, 'b']]);
    expect(t.map((r) => [r.who, r.points, r.gap])).toEqual([['a', 23, 0], [PLAYER, 19, 4], ['b', 10, 13], ['c', 8, 15]]);
    expect(t[0].wins).toBe(2);
    expect(t[1].places).toEqual([2, 1, 3]);
    expect(playerPlace(t)).toBe(2);
  });

  it('equal on points: more wins first, then the better place in the latest round they finished apart', () => {
    // a: a win and a fourth place, 11 points; b: a second, a third and two fourths, 11 points
    const byWins = standings(['b', 'a'], [['a', 'x', 'y', 'b'], ['x', 'b', 'y', 'a'], ['x', 'y', 'b', 'z'], ['x', 'y', 'z', 'b']]);
    expect(byWins.map((r) => [r.who, r.points, r.wins])).toEqual([['a', 11, 1], ['b', 11, 0]]);
    // a win each: the one ahead in the last round leads
    const byLatest = standings(['a', 'b'], [['a', 'b'], ['b', 'a']]);
    expect(byLatest.map((r) => [r.who, r.points])).toEqual([['b', 16], ['a', 16]]);
    expect(standings(['a', 'b'], [['b', 'a'], ['a', 'b']])[0].who).toBe('a');
  });
});

describe('the rivals', () => {
  it('the same seed gives the same numbers, always inside [0, 1)', () => {
    expect(seeded(1, 2, 3)).toBe(seeded(1, 2, 3));
    expect(seeded(1, 2, 3)).not.toBe(seeded(1, 2, 4));
    expect(seeded(1, 2, 3)).not.toBe(seeded(2, 2, 3));
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const v = seeded(i * 7919, i, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });

  it('three different drivers, never the player\'s, the same for a seed and different across seeds', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const r = pickRivals(seed, IDS, 'nauda');
      expect(r).toHaveLength(3);
      expect(new Set(r).size).toBe(3);
      expect(r).not.toContain('nauda');
      for (const id of r) expect(IDS).toContain(id);
      expect(pickRivals(seed, IDS, 'nauda')).toEqual(r);
      seen.add(r[0]);
    }
    expect(seen.size).toBe(IDS.length - 1); // everybody gets to be the one to beat
  });

  it('form is the rival\'s strength moved by the day: seeded, inside the band, blind to the table', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (let rival = 0; rival < 3; rival++) {
        for (let round = 0; round < 6; round++) {
          const f = roundForm(seed, rival, round);
          expect(f).toBe(roundForm(seed, rival, round));
          expect(f).toBeGreaterThanOrEqual(Math.max(0, [0.75, 0.5, 0.25][rival] - FORM_SWING));
          expect(f).toBeLessThanOrEqual(Math.min(1, [0.75, 0.5, 0.25][rival] + FORM_SWING));
        }
      }
    }
    // roundForm takes the seed, the rival and the round, and nothing else: there is no way to tell it how the player is doing
    expect(roundForm.length).toBe(3);
    // the days differ: over a series the weakest beats the strongest's day now and then, not as a rule
    let upsets = 0, n = 0;
    for (let seed = 0; seed < 400; seed++) for (let round = 0; round < 5; round++, n++) if (roundForm(seed, 2, round) > roundForm(seed, 0, round)) upsets++;
    expect(upsets / n).toBeLessThan(0.15);
    const mid = Array.from({ length: 400 }, (_, seed) => roundForm(seed, 1, 0) > roundForm(seed, 0, 0)).filter(Boolean).length;
    expect(mid / 400).toBeGreaterThan(0.1);
    expect(mid / 400).toBeLessThan(0.32);
  });

  it('the grid of a round: the fastest of the day on pole, the pace inside the level\'s band', () => {
    const rivals = ['aenna', 'arost', 'soeb'];
    for (let seed = 0; seed < 50; seed++) {
      const grid = roundGrid(seed, rivals, 2);
      expect(grid.map((g) => g.driver).sort()).toEqual([...rivals].sort());
      expect(grid[0].form).toBeGreaterThanOrEqual(grid[1].form);
      expect(grid[1].form).toBeGreaterThanOrEqual(grid[2].form);
      expect(roundGrid(seed, rivals, 2)).toEqual(grid);
    }
  });
});

const ROUNDS = [{ track: 'bahrain', laps: 2 }, { track: 'monza', laps: 2 }, { track: 'monaco', laps: 3 }];
const fresh = (over: Partial<Parameters<typeof newChampionship>[0]> = {}): ChampionshipSave =>
  newChampionship({ id: 'primi-passi', level: 'medio', car: 'mini-cooper-s', driver: 'nauda', rounds: ROUNDS, seed: 42, ...over });
/** an order of arrival with the player in a place */
const orderWith = (save: ChampionshipSave, place: number): string[] => { const o = [...save.rivals]; o.splice(place - 1, 0, PLAYER); return o; };

describe('the save', () => {
  it('a championship is stored and read back as it was', () => {
    const save = fresh();
    save.results.push(orderWith(save, 2));
    const back = parseSave(JSON.parse(JSON.stringify(encodeSave(save))));
    expect(back).toEqual({ kind: 'running', save });
    expect(encodeSave(save).v).toBe(SAVE_FORMAT);
    expect(entrants(save)).toEqual([PLAYER, ...save.rivals]);
    // the seed is a whole number of 32 bits whatever was asked
    expect(fresh({ seed: -1.5 }).seed).toBe(0xffffffff);
    expect(fresh({ seed: 2 ** 32 + 7 }).seed).toBe(7);
  });

  it('what is not a championship of this game is no championship', () => {
    const good = encodeSave(fresh());
    const bad: unknown[] = [
      null, undefined, 'x', 3, [], {}, { ...good, v: undefined }, { ...good, v: 0 }, { ...good, v: 1.5 }, { ...good, v: '1' },
      { ...good, id: 'gran-premio' }, { ...good, id: 7 }, { ...good, livello: 'impossibile' }, { ...good, auto: 'trattore' },
      { ...good, pilota: 'nessuno' }, { ...good, seme: -1 }, { ...good, seme: 1.5 }, { ...good, seme: 2 ** 32 },
      { ...good, rivali: ['aenna', 'arost'] }, { ...good, rivali: ['aenna', 'aenna', 'arost'] }, { ...good, rivali: ['aenna', 'arost', 'nauda'] },
      { ...good, rivali: ['aenna', 'arost', 'x'] }, { ...good, rivali: 'aenna' },
      { ...good, gare: [] }, { ...good, gare: 'monza' }, { ...good, gare: [{ pista: 'nowhere', giri: 2 }] }, { ...good, gare: [{ pista: 'monza', giri: 0 }] },
      { ...good, gare: [{ pista: 'monza', giri: 2.5 }] }, { ...good, gare: [null] }, { ...good, gare: Array.from({ length: 13 }, () => ({ pista: 'monza', giri: 1 })) },
    ];
    for (const raw of bad) expect(parseSave(raw), JSON.stringify(raw)).toEqual({ kind: 'none' });
  });

  it('a save from a later version is not guessed at', () => {
    expect(parseSave({ ...encodeSave(fresh()), v: SAVE_FORMAT + 1 })).toEqual({ kind: 'future' });
    expect(parseSave({ v: 99, anything: 'else' })).toEqual({ kind: 'future' });
  });

  it('a result that cannot be an order of arrival ends the list there: the rounds before stand', () => {
    const save = fresh();
    const ok = orderWith(save, 1);
    const cases: [unknown, number][] = [
      [[ok, [PLAYER, PLAYER, save.rivals[0], save.rivals[1]]], 1],
      [[ok, ok.slice(0, 3)], 1],
      [[ok, [...ok.slice(0, 3), 'gilleneuve']], 1],
      [[ok, null, ok], 1],
      [['x', ok], 0],
      ['x', 0],
      [[ok, ok, ok, ok, ok], 3], // more results than rounds
    ];
    for (const [risultati, n] of cases) {
      const got = parseSave({ ...encodeSave(save), risultati });
      if (got.kind !== 'running' && got.kind !== 'finished') throw new Error(got.kind);
      expect(got.save.results, JSON.stringify(risultati)).toHaveLength(n);
      expect(got.kind).toBe(n === 3 ? 'finished' : 'running');
    }
  });

  it('settled and prize are believed only of a championship driven to the end', () => {
    const save = fresh();
    const running = parseSave({ ...encodeSave(save), saldato: true, premio: 15 });
    expect(running.kind === 'running' && running.save.settled).toBe(false);
    expect(running.kind === 'running' && running.save.prize).toBe(0);
    const all = [orderWith(save, 1), orderWith(save, 1), orderWith(save, 1)];
    const done = parseSave({ ...encodeSave(save), risultati: all, saldato: true, premio: 15 });
    expect(done.kind === 'finished' && done.save.settled && done.save.prize).toBe(15);
    const odd = parseSave({ ...encodeSave(save), risultati: all, saldato: 'sì', premio: 'tanti' });
    expect(odd.kind === 'finished' && !odd.save.settled && odd.save.prize === 0).toBe(true);
  });

  it('storage: saved, loaded, abandoned; text that is not JSON is no championship', () => {
    const store = memoryStore();
    expect(loadChampionship(store)).toEqual({ kind: 'none' });
    const save = fresh();
    expect(saveChampionship(save, store)).toBe(true);
    expect(loadChampionship(store)).toEqual({ kind: 'running', save });
    store.map.set(KEYS.championship, '{"v":1,');
    expect(loadChampionship(store)).toEqual({ kind: 'none' });
    saveChampionship(save, store);
    expect(abandonChampionship(store)).toBe(true);
    expect(loadChampionship(store)).toEqual({ kind: 'none' });
    expect(loadChampionship(null)).toEqual({ kind: 'none' });
    expect(saveChampionship(save, null)).toBe(false);
  });
});

describe('entering a round', () => {
  function started() {
    const store = memoryStore();
    const save = fresh();
    saveChampionship(save, store);
    return { store, save };
  }

  it('the next round is entered, and the table moves', () => {
    const { store, save } = started();
    const after = recordRound(0, orderWith(save, 2), store)!;
    expect(after.results).toHaveLength(1);
    expect(playerPlace(tableOf(after))).toBe(2);
    const got = loadChampionship(store);
    expect(got.kind === 'running' && got.save.results).toEqual([orderWith(save, 2)]);
  });

  it('the same round again: the rivals behind may change order, the player\'s place may not; nothing is written for the same order', () => {
    const { store, save } = started();
    const first = orderWith(save, 2);
    recordRound(0, first, store);
    const writes = store.writes.get(KEYS.championship);
    expect(recordRound(0, first, store)).not.toBeNull();
    expect(store.writes.get(KEYS.championship)).toBe(writes);
    const swapped = [first[0], first[1], first[3], first[2]];
    expect(recordRound(0, swapped, store)!.results[0]).toEqual(swapped);
    expect(recordRound(0, orderWith(save, 1), store)).toBeNull();
    const got = loadChampionship(store);
    expect(got.kind === 'running' && got.save.results).toEqual([swapped]);
  });

  it('a round further on or further back is not touched, nor one with strangers in it', () => {
    const { store, save } = started();
    expect(recordRound(1, orderWith(save, 1), store)).toBeNull();
    expect(recordRound(-1, orderWith(save, 1), store)).toBeNull();
    expect(recordRound(0, [PLAYER, 'x', 'y', 'z'], store)).toBeNull();
    expect(recordRound(0, [PLAYER], store)).toBeNull();
    recordRound(0, orderWith(save, 1), store);
    recordRound(1, orderWith(save, 1), store);
    expect(recordRound(0, orderWith(save, 1), store)).toBeNull(); // two rounds back
    expect(recordRound(3, orderWith(save, 1), store)).toBeNull();
    const got = loadChampionship(store);
    expect(got.kind === 'running' && got.save.results.length).toBe(2);
  });

  it('nothing is claimed when there is no championship or the storage refuses', () => {
    const { store, save } = started();
    expect(recordRound(0, orderWith(save, 1), memoryStore())).toBeNull();
    store.setItem = () => { throw new Error('full'); };
    expect(recordRound(0, orderWith(save, 1), store)).toBeNull();
    const got = loadChampionship(store);
    expect(got.kind === 'running' && got.save.results.length).toBe(0);
  });
});

describe('the record and the prize', () => {
  /** a championship driven to the end with the player in the same place every round */
  function finished(place: number, over: Partial<Parameters<typeof newChampionship>[0]> = {}) {
    const store = memoryStore();
    const save = fresh(over);
    saveChampionship(save, store);
    for (let r = 0; r < ROUNDS.length; r++) expect(recordRound(r, orderWith(save, place), store)).not.toBeNull();
    const paid: number[] = [];
    const award = (p: number) => { paid.push(p); return []; };
    return { store, paid, award };
  }

  it('a title is entered once: the place, the counts, the prize of the difficulty', () => {
    const { store, paid, award } = finished(1);
    expect(loadChampionship(store).kind).toBe('finished');
    const settled = settleChampionship(store, award)!;
    expect(settled.settled).toBe(true);
    expect(settled.prize).toBe(CHAMPION_BONUS.medio);
    expect(paid).toEqual([15]);
    expect(loadRecord(store)).toEqual({ best: { 'primi-passi': { medio: 1 } }, prizes: ['primi-passi@medio'], completed: 1, won: 1 });
    // again: nothing more
    expect(settleChampionship(store, award)).toBeNull();
    expect(paid).toEqual([15]);
    expect(loadRecord(store).completed).toBe(1);
    // and the round of a settled championship cannot be entered again
    const got = loadChampionship(store);
    if (got.kind !== 'finished') throw new Error(got.kind);
    expect(recordRound(ROUNDS.length - 1, got.save.results[ROUNDS.length - 1], store)).toBeNull();
  });

  it('the prize is paid once per championship and difficulty; the best place is kept', () => {
    const { store, paid, award } = finished(1);
    settleChampionship(store, award);
    const again = (place: number, level: 'facile' | 'medio' | 'difficile' | 'esperto') => {
      const save = fresh({ level, seed: 7 });
      saveChampionship(save, store);
      for (let r = 0; r < ROUNDS.length; r++) recordRound(r, orderWith(save, place), store);
      return settleChampionship(store, award)!;
    };
    expect(again(1, 'medio').prize).toBe(0);
    expect(again(3, 'medio').prize).toBe(0);
    expect(again(1, 'difficile').prize).toBe(20);
    expect(again(2, 'facile').prize).toBe(0);
    expect(again(1, 'esperto').prize).toBe(25);
    expect(paid).toEqual([15, 20, 25]);
    const record = loadRecord(store);
    expect(record.best['primi-passi']).toEqual({ medio: 1, difficile: 1, facile: 2, esperto: 1 });
    expect([record.completed, record.won]).toEqual([6, 4]);
    expect(prizeOpen(record, 'primi-passi', 'medio')).toBe(false);
    expect(prizeOpen(record, 'primi-passi', 'facile')).toBe(true);
    expect(prizeOpen(record, 'sabato', 'medio')).toBe(true);
  });

  it('a championship lost is recorded too, and pays nothing', () => {
    const { store, paid, award } = finished(4);
    expect(settleChampionship(store, award)!.prize).toBe(0);
    expect(paid).toEqual([]);
    expect(loadRecord(store)).toEqual({ best: { 'primi-passi': { medio: 4 } }, prizes: [], completed: 1, won: 0 });
  });

  it('nothing to settle while the championship is running or absent', () => {
    const store = memoryStore();
    expect(settleChampionship(store, () => [])).toBeNull();
    saveChampionship(fresh(), store);
    expect(settleChampionship(store, () => [])).toBeNull();
    expect(loadRecord(store).completed).toBe(0);
  });

  it('points that could not be saved: the title is not entered either, and is settled later, once', () => {
    const { store, paid, award } = finished(1);
    expect(settleChampionship(store, () => null)).toBeNull();
    expect(loadRecord(store)).toEqual({ best: {}, prizes: [], completed: 0, won: 0 });
    const later = settleChampionship(store, award)!;
    expect(later.prize).toBe(15);
    expect(paid).toEqual([15]);
    expect(loadRecord(store).won).toBe(1);
  });

  it('a record that cannot be written pays nothing', () => {
    const { store, paid, award } = finished(1);
    const set = store.setItem;
    store.setItem = (k: string, v: string) => { if (k === KEYS.championshipRecord) throw new Error('full'); set(k, v); };
    expect(settleChampionship(store, award)).toBeNull();
    expect(paid).toEqual([]);
  });

  it('a damaged record is read as far as it makes sense', () => {
    expect(parseRecord(null)).toEqual({ best: {}, prizes: [], completed: 0, won: 0 });
    expect(parseRecord('x')).toEqual({ best: {}, prizes: [], completed: 0, won: 0 });
    expect(parseRecord({ migliori: { a: { medio: 2, facile: 0, difficile: 'x' }, b: 3, c: {} }, premi: ['a@medio', 4, 'a@medio'], conclusi: 2.4, vinti: 9 }))
      .toEqual({ best: { a: { medio: 2 } }, prizes: ['a@medio'], completed: 2, won: 2 });
    expect(parseRecord({ conclusi: -3, vinti: Number.NaN, premi: 'x', migliori: [] })).toEqual({ best: {}, prizes: [], completed: 0, won: 0 });
  });
});

describe('the race of a round', () => {
  function saved(over: Partial<Parameters<typeof newChampionship>[0]> = {}) {
    const store = memoryStore();
    const save = fresh(over);
    saveChampionship(save, store);
    return { store, save };
  }
  const address = (q: string) => new URLSearchParams(q);

  it('not a championship race without ?campionato, nor in a demo', () => {
    const { store } = saved();
    expect(championshipRace(address('pista=bahrain'), store)).toBeNull();
    expect(championshipRace(address('pista=bahrain&campionato=1&demo'), store)).toBeNull();
  });

  it('the save says what is driven, whatever the address carries', () => {
    const { store, save } = saved({ level: 'difficile' });
    const q = address('pista=bahrain&campionato=1&auto=ferrari-f2004&pilota=aenna&gara=50&difficolta=facile');
    const race = championshipRace(q, store);
    if (!race || race === 'gone') throw new Error('no round');
    expect([q.get('auto'), q.get('pilota'), q.get('gara'), q.get('difficolta')]).toEqual(['mini-cooper-s', 'nauda', '2', 'difficile']);
    expect(race.round).toBe(0);
    expect(race.def.id).toBe('primi-passi');
    expect(race.grid.drivers!.map((d) => d.id).sort()).toEqual([...save.rivals].sort());
    // each rival at the pace of its day, inside the band of the level, the fastest on pole
    const band = DIFFICULTY.difficile;
    for (const s of race.grid.skills!) { expect(s).toBeGreaterThanOrEqual(band.min); expect(s).toBeLessThanOrEqual(band.max); }
    expect([...race.grid.skills!].sort((a, b) => b - a)).toEqual(race.grid.skills!);
    // the same round again is the same grid
    const again = championshipRace(address('pista=bahrain&campionato=1'), store);
    expect(again !== 'gone' && again?.grid.skills).toEqual(race.grid.skills!);
    expect(again !== 'gone' && again?.grid.drivers).toEqual(race.grid.drivers!);
  });

  it('the rivals of a round reach the field as they are: drivers and pace', () => {
    const { store } = saved();
    const race = championshipRace(address('pista=bahrain&campionato=1'), store);
    if (!race || race === 'gone') throw new Error('no round');
    const track = new Track(TRACK_ANELLO);
    const car = new Car(carById(GARAGE[0].id).params);
    const field = new RaceField(track, { car, sim: new Sim(car, track), entry: carById(GARAGE[0].id) }, 3, 2, race.grid.drivers!, 'medio', 1, race.grid.skills!);
    const rivals = field.racers.filter((r) => r !== field.player);
    expect(rivals.map((r) => r.driver.id)).toEqual(race.grid.drivers!.map((d) => d.id));
    expect(rivals.map((r) => r.skill)).toEqual(race.grid.skills!);
  });

  it('a series with rules: they are saved with it, every rival keeps its car, and the other classes are not in the table', () => {
    for (const [i, def] of CHAMPIONSHIPS.entries()) {
      const car = classCars(i, GARAGE)[3].id;
      const save = fresh({ id: def.id, car, rules: def.rules, rounds: roundsFor(CALENDARS[i], () => 90, def) });
      expect(save.cars).toHaveLength(save.rivals.length);
      expect(save.rivals.length + save.guests.length).toBe(def.rules.opponents);
      expect(save.rivals.length + 1, def.id).toBe(entrantsOf(def.rules));
      expect(parseSave(JSON.parse(JSON.stringify(encodeSave(save))))).toEqual({ kind: 'running', save });
      expect(save.rounds.flatMap((r, k) => (r.changeable ? [k] : []))).toEqual(def.changeable ?? []);
      const guests = guestDrivers(save);
      expect(new Set([save.driver, ...save.rivals, ...guests]).size).toBe(1 + def.rules.opponents);
    }
  });

  it('a round has the rules of its save whatever the address says, the same cars every time, and records the class of the player', () => {
    const def = CHAMPIONSHIPS[4], car = classCars(4, GARAGE)[3].id;
    const { store, save } = saved({ id: def.id, car, rules: def.rules, rounds: roundsFor(['bahrain', 'monza'], () => 90, def) });
    vi.stubGlobal('localStorage', store);
    store.map.set(KEYS.saveVersion, '2');
    store.map.set(KEYS.garage, JSON.stringify({ punti: 15, auto: [car] }));
    const carOf: Record<string, string>[] = [];
    for (const [k, track] of ['bahrain', 'monza'].entries()) {
      const q = address(`pista=${track}&campionato=${k + 1}&avversari=3&partenza=lanciata&meteo=asciutto`);
      const race = championshipRace(q, store);
      if (!race || race === 'gone') throw new Error('no round');
      expect(parseRules(q, Number(q.get('gara')))).toEqual(def.rules);
      expect(q.get('meteo')).toBe(k === 1 ? 'variabile' : 'asciutto');
      carOf.push(Object.fromEntries(race.grid.entrants.map((e, j) => [race.grid.drivers![j].id, `${e.id} ${e.cls}`])));
      const me = { driver: { id: save.driver }, cls: 0 };
      const field = [...race.grid.entrants.map((e, j) => ({ driver: race.grid.drivers![j], cls: e.cls })), me];
      race.record(arrivalOrder(field, me));
      expect(race.recorded).toBe(true);
      expect(race.save.results[k]).toHaveLength(save.rivals.length + 1);
    }
    expect(carOf[1]).toEqual(carOf[0]);
    vi.unstubAllGlobals();
  });

  it('a championship begun before there were rules goes on as it was', () => {
    const save = fresh();
    const { regole: _r, vetture: _v, ospiti: _o, ...old } = encodeSave(save);
    expect(parseSave({ ...old, v: 1 })).toEqual({ kind: 'running', save });
    // damaged or edited: what cannot be used is the player's car, or is not there
    const back = parseSave({ ...encodeSave(save), vetture: ['x', 7], ospiti: [{ auto: 'x', classe: 1 }, { auto: 'mini-cooper-s', classe: 0 }, null], regole: 4 });
    expect(back).toEqual({ kind: 'running', save });
  });

  it('a round that is not the next one to drive is gone: a reload after the flag, an old link, another circuit, no save', () => {
    const { store, save } = saved();
    expect(championshipRace(address('pista=bahrain&campionato=2'), store)).toBe('gone');
    expect(championshipRace(address('pista=monza&campionato=1'), store)).toBe('gone');
    expect(championshipRace(address('pista=bahrain&campionato=x'), store)).toBe('gone');
    expect(championshipRace(address('pista=bahrain&campionato=1'), memoryStore())).toBe('gone');
    recordRound(0, orderWith(save, 1), store);
    expect(championshipRace(address('pista=bahrain&campionato=1'), store)).toBe('gone');
    expect(championshipRace(address('pista=monza&campionato=2'), store)).not.toBe('gone');
    store.map.set(KEYS.championship, JSON.stringify({ v: 99 }));
    expect(championshipRace(address('pista=monza&campionato=2'), store)).toBe('gone');
  });

  it('a car that is not open cannot be entered through a save written by hand', () => {
    const { store } = saved({ car: GARAGE[GARAGE.length - 1].id });
    expect(championshipRace(address('pista=bahrain&campionato=1'), store)).toBe('gone');
  });

  it('a championship under way goes on, and one won stays won, with a car that is of another class today', () => {
    for (const def of CHAMPIONSHIPS) {
      for (const car of [GARAGE[0], GARAGE[13], GARAGE[30], GARAGE[GARAGE.length - 1]]) {
        const { store, save } = saved({ id: def.id, car: car.id });
        vi.stubGlobal('localStorage', store); // the garage is read from the browser
        store.map.set(KEYS.saveVersion, '2');
        store.map.set(KEYS.garage, JSON.stringify({ punti: 15, auto: [car.id] }));
        for (let r = 0; r < ROUNDS.length; r++) {
          const race = championshipRace(address(`pista=${ROUNDS[r].track}&campionato=${r + 1}`), store);
          if (!race || race === 'gone') throw new Error(`${def.id} ${car.id}: no round ${r + 1}`);
          expect([race.def.id, race.save.car]).toEqual([def.id, car.id]);
          race.record(orderWith(save, 1));
        }
        expect(settleChampionship(store, () => [])).toMatchObject({ id: def.id, car: car.id, prize: CHAMPION_BONUS.medio });
        expect(loadRecord(store)).toMatchObject({ best: { [def.id]: { medio: 1 } }, prizes: [`${def.id}@medio`], won: 1 });
      }
    }
    vi.unstubAllGlobals();
  });

  it('record() enters the order and keeps the championship as saved; a refusal claims nothing', () => {
    const { store, save } = saved();
    const race = championshipRace(address('pista=bahrain&campionato=1'), store);
    if (!race || race === 'gone') throw new Error('no round');
    const set = store.setItem;
    store.setItem = () => { throw new Error('full'); };
    race.record(orderWith(save, 3));
    expect(race.recorded).toBe(false);
    store.setItem = set;
    race.record(orderWith(save, 3));
    expect(race.recorded).toBe(true);
    expect(race.save.results).toEqual([orderWith(save, 3)]);
  });

  it('the order of arrival names the player and each rival\'s driver; the address of a round names it', () => {
    const me = { driver: { id: 'nauda' } }, a = { driver: { id: 'aenna' } }, b = { driver: { id: 'nauda' } };
    expect(arrivalOrder([a, me, b], me)).toEqual(['aenna', PLAYER, 'nauda']);
    expect(roundQuery({ level: 'medio', results: [[], []] })).toEqual({ difficolta: 'medio', campionato: '3' });
    const q = sessionQuery('monza', 'mini-cooper-s', 'nauda', 2, '?nopad', roundQuery({ level: 'facile', results: [] }));
    expect(q.toString()).toBe('pista=monza&auto=mini-cooper-s&pilota=nauda&gara=2&difficolta=facile&campionato=1&nopad=');
  });
});
