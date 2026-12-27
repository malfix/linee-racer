import { beforeEach, describe, expect, it } from 'vitest';
import { CARS } from '../src/realCars/catalogue';
import { carRecord } from '../src/carData';
import {
  awardPoints, CAR_COST, carCost, completedCars, FREE_CARS, GARAGE, GARAGE_SEEN, GARAGE_SEEN_KEY, garageProgress, isUnlocked, lapPoints, markCompleted,
  migrateSave, nextCarLine, pointsGained, parseStatsKey, raceBonusPoints, raceMultiplier, SAVE_VERSION, trackTotals, unlockedCount, unlockedIds,
} from '../src/garage';
import { carStart, sessionCar } from '../src/menu/lastChoice';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { TRACK_GEO } from '../src/track/geo';
import { globeSvg } from '../src/menu/globe';

/** minimal localStorage for node */
class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

const pace = (id: string) => {
  const l = carRecord(CARS.find((c) => c.id === id)!).laps;
  return l.monaco.lap! + l.monza.lap!;
};

/** the cars in the order they open: the free ones, then slowest first (a car added below the free ones is not free) */
const free = garageProgress().open;
const ORDER = [...GARAGE.filter((c) => free.has(c.id)), ...GARAGE.filter((c) => !free.has(c.id))];
const at = (i: number) => GARAGE.indexOf(ORDER[i]);
/** how many cars so many points open */
const opened = (points: number) => FREE_CARS + Math.floor(points / CAR_COST);

/** the order of the published version (commit 4887787), slowest first */
const PUBLISHED = [
  'mini-cooper-s', 'mercedes-g63-6x6', 'vw-golf-gti-mk1', 'mustang-boss-302', 'porsche-959-dakar',
  'mercedes-300sl', 'jaguar-e-type', 'shelby-gt500-1967', 'renault-5-turbo-2', 'bmw-m3-e30',
  'lancia-stratos', 'lancia-delta-evo', 'lotus-elise-s1', 'detomaso-pantera', 'shelby-cobra-427',
  'mitsubishi-evo6-tme', 'subaru-impreza-22b', 'nissan-skyline-r34', 'lamborghini-miura-sv', 'mazda-rx7-fd',
  'toyota-supra-mk4', 'honda-nsx', 'dodge-viper-gts', 'alpine-a110', 'dodge-challenger-redeye',
  'ferrari-f40', 'ferrari-250-gto', 'mclaren-f1', 'corvette-c8-z06', 'ford-gt40-mk2',
  'camaro-zl1-1le', 'bugatti-veyron-ss', 'tesla-model-s-plaid', 'porsche-911-gt3-rs', 'audi-s1-e2',
  'lamborghini-aventador-svj', 'porsche-918', 'porsche-917k', 'pagani-zonda-cinque', 'mercedes-amg-one',
  'ferrari-laferrari', 'bmw-m1-procar', 'rimac-nevera', 'koenigsegg-agera-rs', 'mercedes-clk-gtr',
  'porsche-956', 'lotus-79', 'peugeot-905-evo1bis', 'mclaren-mp4-4', 'ferrari-f2004',
];
/** the cars of that time, in today's order: what a save made then can hold */
const THEN = ORDER.filter((c) => PUBLISHED.includes(c.id));

describe('garage', () => {
  beforeEach(() => { (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage; });

  /** average length of the 23 circuits (km) */
  const lengths = TRACKS.map((t) => new Track(t.data).length);
  const avgKm = lengths.reduce((a, b) => a + b, 0) / lengths.length / 1000;
  const locked = GARAGE.length - FREE_CARS;

  it('holds every car once, slowest first', () => {
    expect(GARAGE).toHaveLength(CARS.length);
    expect(new Set(GARAGE.map((c) => c.id)).size).toBe(CARS.length);
    for (let i = 1; i < GARAGE.length; i++) expect(pace(GARAGE[i].id)).toBeLessThanOrEqual(pace(GARAGE[i - 1].id));
    expect(GARAGE[GARAGE.length - 1].category).toBe('formula');
  });

  it('opens ten slow cars at the start, and shows the first locked one as next', () => {
    expect(unlockedCount()).toBe(FREE_CARS);
    expect(isUnlocked(ORDER[9].id)).toBe(true);
    expect(isUnlocked(ORDER[10].id)).toBe(false);
    const g = garageProgress();
    expect(g.next?.id).toBe(ORDER[10].id);
    expect(g.have).toBe(0);
    expect(g.need).toBe(CAR_COST);
    expect(nextCarLine(g)).toBe(`PROSSIMA AUTO: ${ORDER[10].name.toUpperCase()} · 0 / ${CAR_COST} PUNTI`);
  });

  it('eleven cars, from the Ford Model T to the Spitfire, are slower than the free cars and not among them: they are the first to open, and close nothing', () => {
    const first = GARAGE.findIndex((c) => free.has(c.id));
    expect(GARAGE.slice(0, first).map((c) => c.id)).toEqual([
      'ford-model-t', 'fiat-500', 'jeep-willys', 'citroen-2cv', 'trabant-601', 'vw-beetle', 'lada-niva', 'land-rover-defender-90', 'hummer-h1',
      'citroen-ds', 'triumph-spitfire',
    ]);
    expect(garageProgress().next?.id).toBe('ford-model-t');
    // the quick race and the car list start on a free car, not on the first of the order
    expect(isUnlocked(GARAGE[carStart()].id)).toBe(true);
    expect(awardPoints(CAR_COST)?.map((c) => c.id)).toEqual(['ford-model-t']);
    expect(unlockedCount()).toBe(FREE_CARS + 1);
  });

  it('a valid lap is worth its kilometres, and every CAR_COST points open the next car', () => {
    expect(lapPoints(5793)).toBeCloseTo(5.793, 6);
    expect(lapPoints(NaN)).toBe(0);
    expect(awardPoints(CAR_COST - 1)).toEqual([]);
    expect(unlockedCount()).toBe(FREE_CARS);
    expect(garageProgress().need).toBeCloseTo(1, 6);
    expect(awardPoints(1)?.map((c) => c.id)).toEqual([ORDER[10].id]);
    expect(garageProgress().next?.id).toBe(ORDER[11].id);
    // a big result can open several at once, slowest first
    expect(awardPoints(CAR_COST * 2.5)?.map((c) => c.id)).toEqual([ORDER[11].id, ORDER[12].id]);
    const g = garageProgress();
    expect(g.have).toBeCloseTo(CAR_COST / 2, 6);
    expect(g.need).toBeCloseTo(CAR_COST / 2, 6);
  });

  it('one garage for every track: the points of a lap at Monaco open the car at Monza too', () => {
    markCompleted('monaco', ORDER[9].id);
    awardPoints(CAR_COST);
    expect(isUnlocked(ORDER[10].id)).toBe(true);
    // the tick "lap completed here" stays per track
    expect(completedCars('monaco').has(ORDER[9].id)).toBe(true);
    expect(completedCars('monza').size).toBe(0);
  });

  describe('pacing', () => {
    it('the whole garage takes 110 to 190 clean laps alone, a fraction of a lap per car per track', () => {
      const total = locked * CAR_COST;
      const laps = total / avgKm;
      expect(laps).toBeGreaterThan(110);
      expect(laps).toBeLessThan(190);
      // the rule before: a lap with each locked car, on each track
      expect(laps).toBeLessThan((locked * TRACKS.length) / 5);
      expect(awardPoints(total)).toHaveLength(locked);
      expect(garageProgress().next).toBeNull();
      expect(nextCarLine()).toBe('TUTTE LE AUTO SBLOCCATE');
      expect(awardPoints(50)).toEqual([]); // nothing left to open, nothing breaks
    });

    it('something new every session: never more than 5 laps from the next car, on any circuit', () => {
      for (const L of lengths) expect(Math.ceil(CAR_COST / lapPoints(L))).toBeLessThanOrEqual(5);
      // a 3-lap race on the average circuit opens a car even from last place
      expect(3 * avgKm).toBeGreaterThan(CAR_COST);
    });

    it('racing counts more than a lap alone, the more the harder the opponents', () => {
      const mult = (d: 'facile' | 'medio' | 'difficile' | 'esperto') => [1, 2, 3, 4].map((p) => raceMultiplier(p, d));
      expect(mult('facile')).toEqual([2, 1, 1, 1]);
      expect(mult('medio')).toEqual([3, 2, 1, 1]);
      expect(mult('difficile')).toEqual([4, 3, 2, 1]);
      expect(mult('esperto')).toEqual([5, 4, 3, 2]);
      // a win always beats the same kilometres driven alone, and a harder win beats an easier one
      expect(raceMultiplier(1, 'facile')).toBeGreaterThan(1);
      expect(raceMultiplier(1, 'medio')).toBeGreaterThan(raceMultiplier(1, 'facile'));
      expect(raceMultiplier(1, 'difficile')).toBeGreaterThan(raceMultiplier(1, 'medio'));
      expect(raceMultiplier(1, 'esperto')).toBeGreaterThan(raceMultiplier(1, 'difficile'));
      // junk from a link or a save pays like the easiest level, never more
      expect(raceMultiplier(1, 'x' as 'facile')).toBe(2);
      expect(raceMultiplier(0, 'facile')).toBe(2);
      // whole garage by winning: 3-lap races on the average circuit
      const total = locked * CAR_COST;
      const perRace = (d: 'facile' | 'medio' | 'difficile' | 'esperto') => 3 * avgKm + raceBonusPoints(1, d, 3, avgKm * 1000);
      expect(Math.ceil(total / perRace('facile'))).toBeLessThanOrEqual(33);
      expect(Math.ceil(total / perRace('medio'))).toBeLessThanOrEqual(22);
      expect(Math.ceil(total / perRace('difficile'))).toBeLessThanOrEqual(17);
    });

    it('a one-lap race is not the cheap way: a race pays per kilometre, whatever its length', () => {
      const L = 5000;
      const perKm = (laps: number) => (laps * lapPoints(L) + raceBonusPoints(1, 'medio', laps, L)) / (laps * L / 1000);
      expect(perKm(1)).toBeCloseTo(perKm(3), 9);
      expect(perKm(1)).toBeCloseTo(perKm(5), 9);
      // and five one-lap wins earn exactly one five-lap win
      expect(5 * raceBonusPoints(1, 'facile', 1, L)).toBeCloseTo(raceBonusPoints(1, 'facile', 5, L), 9);
      // a short track pays less than a long one: laps of a tiny oval are not a shortcut
      expect(lapPoints(400) * 10).toBeLessThan(lapPoints(5000));
      expect(raceBonusPoints(4, 'difficile', 5, L)).toBe(0);
    });
  });

  it('laps saved before the garage existed count, on their own track', () => {
    localStorage.setItem(`linee-racer:stats:monza@${ORDER[9].id}#nauda`, JSON.stringify({ laps: 2, distanceKm: 11.6, minutes: 4, bestLap: 101.5, races: 2, wins: 1, bestFinish: 1 }));
    localStorage.setItem(`linee-racer:stats:monza@${ORDER[3].id}`, JSON.stringify({ laps: 1, distanceKm: 5.8, minutes: 2, bestLap: 120, races: 1, wins: 0, bestFinish: 3 }));
    localStorage.setItem(`linee-racer:stats:monaco@${ORDER[10].id}`, JSON.stringify({ laps: 0 }));
    expect(completedCars('monza').has(ORDER[9].id)).toBe(true);
    expect(completedCars('monaco').has(ORDER[10].id)).toBe(false);
    const tot = trackTotals('monza');
    expect(tot.laps).toBe(3);
    expect(tot.distanceKm).toBeCloseTo(17.4, 5);
    // no physics era in the name: the driving counts, the lap is an old one
    expect(tot.best).toBeNull();
    expect(tot.oldBest).toEqual({ lap: 101.5, carId: ORDER[9].id });
    expect([tot.races, tot.wins, tot.bestFinish]).toEqual([3, 1, 1]);
    expect(trackTotals('monaco').best).toBeNull();
    expect(trackTotals('monaco').bestFinish).toBeNull();
  });

  describe('unlocks are kept when the order changes', () => {
    const move = (from: number, to: number) => {
      const g = [...GARAGE];
      g.splice(to, 0, ...g.splice(from, 1));
      return g;
    };

    it('a free car that moves up the order stays open, and so does everything else', () => {
      awardPoints(CAR_COST * 10);
      const had = unlockedIds();
      expect(had.size).toBe(20);
      const g = move(at(3), 25); // a free car is now beyond the frontier
      const now = unlockedIds(g);
      for (const id of had) expect(now.has(id), id).toBe(true);
      expect(isUnlocked(ORDER[3].id, g)).toBe(true);
      // nothing else opens with it: the next car is the one that was next, still locked
      expect(now.size).toBe(20);
      expect(isUnlocked(ORDER[20].id, g)).toBe(false);
    });

    it('neighbours swapping at the frontier lock nothing', () => {
      awardPoints(CAR_COST * 10);
      const had = unlockedIds();
      const g = move(at(19), at(20));
      const now = unlockedIds(g);
      for (const id of had) expect(now.has(id), id).toBe(true);
      // the car that came forward is the next one to open
      expect(garageProgress(g).next?.id).toBe(ORDER[20].id);
    });

    it('a new car, wherever it lands, locks nothing that was open', () => {
      awardPoints(CAR_COST * 20);
      const had = unlockedIds();
      const fresh = { ...ORDER[0], id: 'new-car', name: 'New car' };
      // where the next car stands: four of the free ones are faster than it, so it is the 27th of the garage and not the 31st
      const next = garageProgress().next!, frontier = GARAGE.indexOf(next);
      expect([next.id, frontier]).toEqual(['aston-martin-db5', 26]);
      for (const at of [0, 5, 25, frontier, frontier + 1, GARAGE.length]) {
        const g = [...GARAGE];
        g.splice(at, 0, fresh);
        const now = unlockedIds(g);
        for (const id of had) expect(now.has(id), `${id} with the new car at ${at}`).toBe(true);
        // it opens with the points like the others, even among the free cars (which are a list): it is the next, or waits its turn
        if (carCost(g.length) !== CAR_COST) continue; // one car more brought the price down: more are open
        expect(now.has('new-car'), `at ${at}`).toBe(false);
        expect(garageProgress(g).next?.id, `at ${at}`).toBe(at <= frontier ? 'new-car' : next.id);
      }
    });
  });

  describe('the garage grown from the 50 cars of the published version', () => {
    it('the cars free in the published version are free still: a player who had earned nothing yet loses none', () => {
      expect(PUBLISHED).toHaveLength(50);
      localStorage.setItem('linee-racer:versione', '2');
      for (const id of PUBLISHED.slice(0, FREE_CARS)) expect(isUnlocked(id), id).toBe(true);
    });

    it('any number of cars open then is open now, nothing is announced, and the next one is not behind a debt', () => {
      for (let earned = 0; earned <= 40; earned++) {
        (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage;
        const had = PUBLISHED.slice(0, FREE_CARS + earned), points = earned * CAR_COST + 6;
        localStorage.setItem('linee-racer:versione', '2');
        localStorage.setItem('linee-racer:garage', JSON.stringify({ punti: points, auto: had }));
        const g = garageProgress();
        expect(g.open, `${earned} earned`).toEqual(new Set(had));
        expect(g.need, `${earned} earned`).toBeCloseTo(CAR_COST - 6, 6);
        // the car that comes next is the slowest one still locked: one of the new ones, when it is its turn
        expect(awardPoints(CAR_COST)?.map((c) => c.id)).toEqual([GARAGE.find((c) => !had.includes(c.id))!.id]);
        for (const id of had) expect(isUnlocked(id), id).toBe(true);
      }
    });
  });

  describe('saves made when each track had its own garage', () => {
    const v0 = ['mini-cooper-s', 'mercedes-300sl', 'mercedes-g63-6x6', 'porsche-959-dakar', 'mustang-boss-302', 'jaguar-e-type',
      'shelby-gt500-1967', 'vw-golf-gti-mk1', 'shelby-cobra-427', 'renault-5-turbo-2', 'bmw-m3-e30', 'lancia-stratos', 'detomaso-pantera'];

    it('every car open on any track stays open, on every track, and the next one is a step away', () => {
      // version 1: 25 cars at Monza, 14 at Spa, with one car at Spa that Monza did not have
      const monza = THEN.slice(0, 25).map((c) => c.id), spa = [...THEN.slice(0, 13).map((c) => c.id), THEN[40].id];
      localStorage.setItem('linee-racer:versione', '1');
      localStorage.setItem('linee-racer:sbloccate-pista', JSON.stringify({ monza, spa }));
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ monza: monza.slice(9, 24), spa: spa.slice(9, 12) }));
      const g = garageProgress();
      for (const id of [...monza, ...spa]) expect(g.open.has(id), id).toBe(true);
      expect(g.open.size).toBe(Math.max(26, opened(16 * 15)));
      // no statistics to count: the points are what the 16 earned cars cost, at the price of that version, so the next one is a step away
      expect(g.points).toBe(16 * 15);
      expect(g.next?.id).toBe(ORDER.find((c) => !g.open.has(c.id))!.id);
      expect(g.need).toBe((g.open.size - FREE_CARS + 1) * CAR_COST - 16 * 15);
      expect(localStorage.getItem('linee-racer:versione')).toBe(String(SAVE_VERSION));
      // the old data is left where it was
      expect(JSON.parse(localStorage.getItem('linee-racer:sbloccate-pista')!)).toEqual({ monza, spa });
      // nothing new was granted: no news in the garage (with a price lower than then, what it opens is news)
      if (g.open.size === 26) expect(localStorage.getItem(GARAGE_SEEN_KEY)).toBeNull();
      else expect(JSON.parse(localStorage.getItem(GARAGE_SEEN_KEY)!)).toEqual({ [GARAGE_SEEN]: 26 });
    });

    it('the kilometres already driven and the wins are counted, and what they open is announced', () => {
      localStorage.setItem('linee-racer:versione', '1');
      localStorage.setItem('linee-racer:sbloccate-pista', JSON.stringify({ monza: THEN.slice(0, 12).map((c) => c.id) }));
      localStorage.setItem(`linee-racer:stats:monza@${ORDER[9].id}#nauda`, JSON.stringify({ laps: 20, distanceKm: 118, wins: 2, races: 3 }));
      localStorage.setItem(`linee-racer:stats:spa@${ORDER[2].id}#nauda@pioggia`, JSON.stringify({ laps: 4, distanceKm: 30, wins: 'x' }));
      localStorage.setItem('linee-racer:garage-visto', JSON.stringify({ monza: 12 }));
      const g = garageProgress();
      expect(g.points).toBeCloseTo(118 + 30 + 2 * 3, 6); // 154 points: 10 cars at 15 points each
      expect(g.open.size).toBe(opened(154));
      // the 12 the player had, and then the slowest
      const had = THEN.slice(0, 12);
      const more = ORDER.filter((c) => !had.includes(c)).slice(0, opened(154) - 12);
      for (const c of [...had, ...more]) expect(g.open.has(c.id), c.id).toBe(true);
      expect(g.need).toBeCloseTo((Math.floor(154 / CAR_COST) + 1) * CAR_COST - 154, 6);
      // the player had 12: the 8 on top are news
      expect(JSON.parse(localStorage.getItem(GARAGE_SEEN_KEY)!)).toEqual({ monza: 12, [GARAGE_SEEN]: 12 });
    });

    it('data from before unlocks were stored comes over too, by the order of that version', () => {
      // version 0: only the laps were saved; the first 12 cars of that order driven at Spa
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ spa: v0.slice(8, 10) }));
      localStorage.setItem(`linee-racer:stats:spa@${v0[10]}#nauda`, JSON.stringify({ laps: 1 }));
      localStorage.setItem(`linee-racer:stats:spa@${v0[11]}`, JSON.stringify({ laps: 3 }));
      expect(localStorage.getItem('linee-racer:versione')).toBeNull();
      const reversed = [...GARAGE].reverse(); // any order at all
      const now = unlockedIds(reversed);
      for (const id of v0) expect(now.has(id), id).toBe(true);
      expect(localStorage.getItem('linee-racer:versione')).toBe(String(SAVE_VERSION));
      expect(JSON.parse(localStorage.getItem('linee-racer:sbloccate-pista')!)).toEqual({ spa: v0 });
    });

    it('a save with nothing in it starts from the free cars; the migration runs once and does not touch newer data', () => {
      expect(unlockedCount()).toBe(FREE_CARS);
      expect(localStorage.getItem('linee-racer:versione')).toBe(String(SAVE_VERSION));
      expect(localStorage.getItem('linee-racer:garage')).toBeNull();

      (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage;
      localStorage.setItem('linee-racer:versione', String(SAVE_VERSION));
      localStorage.setItem('linee-racer:garage', JSON.stringify({ punti: 31, auto: [] }));
      localStorage.setItem('linee-racer:sbloccate-pista', JSON.stringify({ spa: ORDER.slice(0, 30).map((c) => c.id) }));
      migrateSave();
      expect(unlockedCount()).toBe(opened(31));
      expect(garageProgress().points).toBe(31);
    });
  });

  it('progress that cannot be saved is not announced', () => {
    const full = new MemStorage();
    full.setItem = () => { throw new Error('QuotaExceededError'); };
    (globalThis as { localStorage?: Storage }).localStorage = full as unknown as Storage;
    expect(awardPoints(CAR_COST * 3)).toBeNull();
    expect(unlockedCount()).toBe(FREE_CARS);
    (globalThis as { localStorage?: Storage }).localStorage = undefined;
    expect(awardPoints(CAR_COST)).toBeNull();
    expect(unlockedCount()).toBe(FREE_CARS);
    expect(() => markCompleted('monza', ORDER[0].id)).not.toThrow();
  });

  it('the car taken without asking (quick race, the editor\'s test drive, the setup screen) is always an open one', () => {
    // a new player: the fastest of the free cars, not the first of the list of all cars
    expect(carStart()).toBe(at(FREE_CARS - 1));
    // the last car driven, while it is open
    localStorage.setItem('linee-racer:auto', ORDER[3].id);
    expect(carStart()).toBe(at(3));
    // a car an older version let the player drive and this one keeps locked
    localStorage.setItem('linee-racer:auto', ORDER[40].id);
    expect(carStart()).toBe(at(FREE_CARS - 1));
    expect(isUnlocked(GARAGE[carStart()].id)).toBe(true);
  });

  it('a link to the track: without a car it is the quick race\'s; a locked car is driven as a guest', () => {
    // no car asked for, or one that does not exist: never the first of the list of all cars
    expect(sessionCar(null)).toEqual({ car: ORDER[FREE_CARS - 1], guest: false });
    expect(sessionCar('non-esiste')).toEqual({ car: ORDER[FREE_CARS - 1], guest: false });
    localStorage.setItem('linee-racer:auto', ORDER[3].id);
    expect(sessionCar(null).car).toBe(ORDER[3]);
    // an open car asked for by name
    expect(sessionCar(ORDER[0].id)).toEqual({ car: ORDER[0], guest: false });
    // a locked one is still the car of the link (README, demos, tests), but as a guest
    const fastest = GARAGE[GARAGE.length - 1];
    expect(sessionCar(fastest.id)).toEqual({ car: fastest, guest: true });
    // once the points have opened it, it is the player's
    awardPoints(CAR_COST * GARAGE.length);
    expect(sessionCar(fastest.id)).toEqual({ car: fastest, guest: false });
  });

  it('the points a session shows are the ones the bar moved by', () => {
    expect(pointsGained(6.584, 6.584)).toBe(6); // a won lap of Monaco on an empty garage: "+6" beside "6 / 15"
    expect(pointsGained(16.685, 16.685)).toBe(16); // five laps of Monaco
    expect(pointsGained(15.1, 0.4)).toBe(1); // the lap that completed a point
    expect(pointsGained(14.9, 0.4)).toBe(0); // a short lap of a drawn track: nothing whole yet
    expect(pointsGained(30, 15)).toBe(15);
    expect(pointsGained(3, 0)).toBe(0);
  });

  it('an old save that a full storage would not take is not replaced by the first lap', () => {
    // version 1 with 25 cars at Monza, and a storage with room for nothing new until a ghost goes
    const monza = ORDER.slice(0, 25).map((c) => c.id);
    const tight = new MemStorage();
    tight.setItem('linee-racer:versione', '1');
    tight.setItem('linee-racer:sbloccate-pista', JSON.stringify({ monza }));
    tight.setItem('linee-racer:ghost:monza@x', 'frames');
    const write = tight.setItem.bind(tight);
    tight.setItem = (k: string, v: string) => {
      const isNew = tight.getItem(k) === null;
      if (isNew && tight.getItem('linee-racer:ghost:monza@x') !== null) throw new Error('QuotaExceededError');
      write(k, v);
    };
    (globalThis as { localStorage?: Storage }).localStorage = tight as unknown as Storage;
    awardPoints(3);
    // whatever happened to the lap's points, the cars the player had are still theirs
    const g = garageProgress();
    for (const id of monza) expect(g.open.has(id), id).toBe(true);
    expect(g.points).toBeGreaterThanOrEqual(15 * CAR_COST);
  });

  it('damaged or edited save data never throws', () => {
    const shapes = ['{"monza":5}', '{"monza":"ferrari-f40"}', '{"monza":{"a":1}}', '{"monza":[1,null,{"x":2}]}', '[]', 'null', '7', '"x"', '{bad', '',
      '{"punti":"tanti","auto":7}', '{"punti":-5,"auto":[1,null]}', '{"punti":null}'];
    for (const key of ['linee-racer:completate-pista', 'linee-racer:sbloccate-pista', 'linee-racer:garage']) {
      for (const version of [null, '1', '2']) {
        for (const shape of shapes) {
          (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage;
          if (version) localStorage.setItem('linee-racer:versione', version);
          localStorage.setItem(key, shape);
          expect(completedCars('monza').size, shape).toBe(0);
          expect(unlockedCount(), shape).toBe(FREE_CARS);
          expect(isUnlocked(ORDER[0].id), shape).toBe(true);
          expect(awardPoints(CAR_COST)?.map((c) => c.id), `${key} ${version} ${shape}`).toEqual([ORDER[10].id]);
          expect(unlockedCount(), shape).toBe(FREE_CARS + 1);
        }
      }
    }
    localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ monza: [ORDER[9].id, 5, null] }));
    expect([...completedCars('monza')]).toEqual([ORDER[9].id]);
    // points beyond any sense open everything and nothing else
    localStorage.setItem('linee-racer:garage', JSON.stringify({ punti: 1e12, auto: ['no-such-car'] }));
    expect(unlockedCount()).toBe(GARAGE.length);
  });

  it('reads the statistics keys of every format', () => {
    expect(parseStatsKey('linee-racer:stats:monza')).toEqual({ track: 'monza', car: null });
    expect(parseStatsKey('linee-racer:stats:monza@ferrari-f40')).toEqual({ track: 'monza', car: 'ferrari-f40' });
    expect(parseStatsKey('linee-racer:stats:custom-abc@ferrari-f40#nauda')).toEqual({ track: 'custom-abc', car: 'ferrari-f40' });
    expect(parseStatsKey('linee-racer:setup')).toBeNull();
  });
});

describe('globe', () => {
  it('every circuit of the game has its place on the globe', () => {
    for (const t of TRACKS) expect(TRACK_GEO[t.key], t.key).toBeDefined();
  });

  it('puts the circuit near the middle of the visible side', () => {
    const svg = globeSvg(...TRACK_GEO.monza);
    const dot = /class="g-dot" cx="([-\d.]+)" cy="([-\d.]+)"/.exec(svg)!;
    expect(Math.hypot(Number(dot[1]), Number(dot[2]))).toBeLessThan(15);
    expect(svg).toContain('class="g-land"');
    expect(svg.length).toBeLessThan(60_000);
  });
});
