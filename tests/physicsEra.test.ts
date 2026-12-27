import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadChampionship, loadRecord } from '../src/championship/save';
import { eligibleCars } from '../src/championship/series';
import { CAR_COST, completedCars, FREE_CARS, GARAGE, garageProgress, isFreeCar, trackTotals } from '../src/garage';
import { Ghost, loadGhost } from '../src/ghost';
import { buildGhostFile, loadRival, parseGhostFile } from '../src/ghostFile';
import { translateText } from '../src/i18n';
import { hasOldTimes, takePhysicsNews } from '../src/menu/physicsNews';
import { olderSessionTables, sessionRecordKey } from '../src/menu/sessionKey';
import { PHYSICS_ERA, isOldPhysics, physicsEraOf, physicsSuffix } from '../src/physicsEra';
import { SectorTimer } from '../src/sectors';
import { loadSetup } from '../src/setup';
import { loadStats, saveStats, withOlderDriving } from '../src/stats';
import { KEYS } from '../src/storage/keys';
import type { Store } from '../src/storage/store';
import old from './fixtures/savePhysics1.json';
import second from './fixtures/savePhysics2.json';
import third from './fixtures/savePhysics3.json';
import { installPage, memoryStore, type Page } from './helpers/racePage';

/**
 * Times of an older physics are kept, apart (src/physicsEra.ts). The save in
 * the fixture was written by the game as it was at commit 4887787, the last
 * one with the first physics: laps driven through its lap session, dry, wet,
 * with and without a driver, a rival, a championship half way.
 */
const NAMES = Object.keys(old.save) as (keyof typeof old.save)[];
const CAR = 'mini-cooper-s';
const NOW = sessionRecordKey('anello', CAR, 'nauda', false);

let page: Page;
beforeEach(() => {
  page = installPage();
  for (const k of NAMES) page.store.map.set(k, old.save[k]);
});
afterEach(() => { vi.unstubAllGlobals(); });

/** the older table of a physics era, among all those the menu looks at */
const tableOf = (era: number, wet: boolean) => olderSessionTables('anello', CAR, 'nauda', wet).find((o) => physicsEraOf(o.key) === era)!;

const untouched = (expected: Record<string, string> = old.save) => { for (const k of NAMES) expect(page.store.getItem(k), k).toBe(expected[k]); };

describe('the era of a record', () => {
  it('is in its name; a name without one is the first', () => {
    expect(physicsEraOf('linee-racer:ghost:monza')).toBe(1);
    expect(physicsEraOf('linee-racer:ghost:monza@x#lamilton~2@pioggia')).toBe(1);
    expect(physicsEraOf('linee-racer:ghost:monza@x#lamilton~2^2@pioggia')).toBe(2);
    expect(physicsEraOf('monza@x#nauda^12')).toBe(12);
    for (const wet of [false, true]) expect(isOldPhysics(physicsEraOf(sessionRecordKey('monza', 'x', 'nauda', wet)))).toBe(false);
    expect([1, 2, 3, 4].map(physicsSuffix)).toEqual(['', '^2', '^3', '^4']);
  });
});

describe('a save of the older physics', () => {
  it('opens an empty table of times', () => {
    expect(loadGhost(NOW)).toBeNull();
    expect(loadRival(NOW)).toBeNull();
    expect(SectorTimer.load(NOW)).toBeNull();
    expect(loadStats(NOW).bestLap).toBeNull();
    expect(trackTotals('anello').best).toBeNull();
    untouched();
  });

  it('keeps every old time where the menu finds it', () => {
    const dry = tableOf(1, false);
    const wet = tableOf(1, true);
    expect(loadGhost(dry.key)!.lapTime).toBeCloseTo(30.617, 3);
    expect(loadGhost(dry.key)!.physics).toBe(1);
    expect(loadRival(dry.key)!.lapTime).toBeCloseTo(30.617, 3);
    expect(SectorTimer.load(dry.key)!.best).toHaveLength(3);
    expect(loadGhost(wet.key)!.lapTime).toBeCloseTo(45.85, 3);
    // the best old time of the track is that of any driver, as it was before
    expect(trackTotals('anello').oldBest).toMatchObject({ carId: CAR });
    expect(trackTotals('anello').oldBest!.lap).toBeCloseTo(26.267, 3);
  });

  it('the garage, the championship, the settings and the statistics do not change', () => {
    const g = garageProgress();
    expect(g.points).toBe(51.01);
    for (const id of JSON.parse(old.save['linee-racer:garage']).auto) expect(g.open.has(id), id).toBe(true);
    expect(completedCars('anello')).toEqual(new Set([CAR]));
    expect(loadChampionship()).toMatchObject({ kind: 'running', save: { id: 'primi-passi', car: CAR, results: [{ length: 4 }] } });
    expect(loadRecord()).toMatchObject({ completed: 2, won: 1, prizes: ['primi-passi@facile'] });
    expect(loadSetup()).toMatchObject({ difficulty: 'difficile', volume: 4 });
    // the driving of the two physics is one total
    expect(trackTotals('anello')).toMatchObject({ laps: 6, races: 2, wins: 1, bestFinish: 1 });
    saveStats(NOW, { laps: 3, distanceKm: 5, minutes: 2, topSpeed: 150, bestLap: 35, wallHits: 1, races: 1, wins: 0, bestFinish: 3 });
    expect(trackTotals('anello')).toMatchObject({ laps: 9, races: 3, wins: 1, bestFinish: 1, best: { lap: 35 } });
    const dry = tableOf(1, false);
    expect(withOlderDriving(loadStats(NOW), loadStats(dry.key))).toMatchObject({ laps: 5, topSpeed: 216, bestLap: 35, races: 3, bestFinish: 1 });
    // a car costs less now that there are more of them (carCost), so the same points open two more, the slowest:
    // they are written after the saved ones, and nothing else of the save changes
    const saved: string[] = JSON.parse(old.save['linee-racer:garage']).auto;
    const more = Math.floor(51.01 / CAR_COST) - (saved.length - FREE_CARS);
    const opened = GARAGE.filter((c) => !saved.includes(c.id)).slice(0, more).map((c) => c.id);
    expect(opened).toEqual(['ford-model-t', 'fiat-500']);
    untouched({ ...old.save, 'linee-racer:garage': JSON.stringify({ punti: 51.01, auto: [...saved, ...opened] }) });
  });
});

/**
 * The same save driven on by the game at commit 9b71b0e, the last one with the
 * second physics: the fixture has what that game wrote over the first save.
 */
describe('a save with times of both the older physics', () => {
  const both: Record<string, string> = { ...old.save, ...second.save };
  beforeEach(() => { for (const [k, v] of Object.entries(both)) page.store.map.set(k, v); });
  const allThere = () => { for (const [k, v] of Object.entries(both)) expect(page.store.getItem(k), k).toBe(v); };

  it('starts from an empty table, and each older time is where it was, marked as old', () => {
    expect(loadGhost(NOW)).toBeNull();
    expect(loadRival(NOW)).toBeNull();
    expect(SectorTimer.load(NOW)).toBeNull();
    expect(loadStats(NOW).bestLap).toBeNull();
    expect(trackTotals('anello').best).toBeNull();
    for (const [era, wet, lap] of [[1, false, 30.617], [2, false, 31.633], [1, true, 45.85], [2, true, 43.7]] as const) {
      const t = tableOf(era, wet), ghost = loadGhost(t.key)!;
      expect(t).toMatchObject({ oldPhysics: true, oldBonus: false });
      expect(ghost.lapTime, t.key).toBeCloseTo(lap, 3);
      expect(ghost.physics, t.key).toBe(era);
      expect(isOldPhysics(ghost.physics)).toBe(true);
      expect(loadStats(t.key).bestLap).toBeCloseTo(lap, 3);
    }
    expect(loadRival(tableOf(2, false).key)!.physics).toBe(2);
    expect(trackTotals('anello').oldBest!.lap).toBeCloseTo(26.267, 3);
    allThere();
  });

  it('points, cars, championship and the driving of both stay', () => {
    const g = garageProgress();
    expect(g.points).toBe(58.35);
    for (const id of JSON.parse(old.save['linee-racer:garage']).auto) expect(g.open.has(id), id).toBe(true);
    expect(loadChampionship()).toMatchObject({ kind: 'running', save: { id: 'primi-passi', car: CAR, results: [{ length: 4 }] } });
    expect(loadRecord()).toMatchObject({ completed: 2, won: 1, prizes: ['primi-passi@facile'] });
    expect(trackTotals('anello')).toMatchObject({ laps: 10, races: 2, wins: 1, bestFinish: 1 });
    // the garage of that save is all open. A car costs less now that there are more of them (carCost), so the same
    // points open some more, the slowest first: those are written after the saved ones, and nothing else changes
    const saved: string[] = JSON.parse(second.save['linee-racer:garage']).auto;
    const more = Math.floor(58.35 / CAR_COST) - (saved.length - FREE_CARS);
    const opened = GARAGE.filter((c) => !saved.includes(c.id)).slice(0, more).map((c) => c.id);
    expect(opened).toEqual(['ford-model-t', 'fiat-500', 'jeep-willys']);
    expect([...g.open].sort()).toEqual([...saved, ...opened].sort());
    both['linee-racer:garage'] = JSON.stringify({ punti: 58.35, auto: [...saved, ...opened] });
    allThere();
    expect(g.next?.id).toBe('citroen-2cv');
    // its championship can still be entered with its car and with every free one
    const open = eligibleCars(0, GARAGE, g.open).map((c) => c.id);
    for (const id of g.open) if (isFreeCar(id)) expect(open, id).toContain(id);
  });

  it('who had read the news of the second physics is told of this one, once', () => {
    expect(page.store.getItem(KEYS.physicsSeen)).toBe('2');
    expect(takePhysicsNews()).toBe(true);
    expect(page.store.getItem(KEYS.physicsSeen)).toBe(String(PHYSICS_ERA));
    expect(takePhysicsNews()).toBe(false);
  });

  it('a ghost file of the second physics loads, and says it is old', () => {
    expect(parseGhostFile(second.ghostFile, 'anello', CAR, 'nauda')).toMatchObject({ ok: true, ghost: { physics: 2 } });
  });
});

/**
 * And on again at commit 3062805, the last one with the third physics: a dry
 * and a wet lap driven by the autopilot through that game's lap session.
 */
describe('a save with times of the three older physics', () => {
  const all: Record<string, string> = { ...old.save, ...second.save, ...third.save };
  beforeEach(() => { for (const [k, v] of Object.entries(all)) page.store.map.set(k, v); });

  it('each is where it was, marked as old, and today starts from nothing', () => {
    expect(PHYSICS_ERA).toBe(4);
    expect(loadGhost(NOW)).toBeNull();
    expect(loadStats(NOW).bestLap).toBeNull();
    expect(SectorTimer.load(NOW)).toBeNull();
    for (const [era, wet, lap] of [[1, false, 30.617], [2, false, 31.633], [3, false, 67.139], [2, true, 43.7], [3, true, 77.469]] as const) {
      const t = tableOf(era, wet), ghost = loadGhost(t.key)!;
      expect(t.oldPhysics).toBe(true);
      expect(ghost.lapTime, t.key).toBeCloseTo(lap, 2);
      expect(ghost.physics, t.key).toBe(era);
      expect(loadStats(t.key).bestLap, t.key).toBeCloseTo(lap, 2);
    }
    expect(garageProgress().points).toBe(62.02);
    for (const [k, v] of Object.entries(all)) if (k !== KEYS.garage) expect(page.store.getItem(k), k).toBe(v);
  });

  it('who had read the news of the third is told of this one, once; its ghost file loads as old', () => {
    expect(page.store.getItem(KEYS.physicsSeen)).toBe('3');
    expect(takePhysicsNews()).toBe(true);
    expect(takePhysicsNews()).toBe(false);
    expect(parseGhostFile(third.ghostFile, 'anello', CAR, 'nauda')).toMatchObject({ ok: true, ghost: { physics: 3 } });
  });
});

describe('ghost files', () => {
  const load = (text: string) => parseGhostFile(text, 'anello', CAR, 'nauda');

  it('a file of the older physics loads and says it is old, also after it is stored', () => {
    const r = load(old.ghostFile);
    expect(r).toMatchObject({ ok: true, ghost: { physics: 1 } });
    if (r.ok) expect(Ghost.parse(r.ghost.serialize())!.physics).toBe(1);
  });

  it('a file of today says today; one of a later physics is not guessed at', () => {
    const g = load(old.ghostFile);
    if (!g.ok) throw new Error(g.error);
    const text = (era?: number) => buildGhostFile(new Ghost(g.ghost.frames, g.ghost.lapTime, era), 'anello', CAR, 'nauda');
    expect(load(text())).toMatchObject({ ok: true, ghost: { physics: PHYSICS_ERA } });
    expect(load(text(PHYSICS_ERA + 1))).toEqual({ ok: false, error: 'ghost di una versione più recente del gioco: ricarica la pagina' });
    // a hand-edited era is no era: the first one
    for (const phys of ['2', -1, 1.5, null]) expect(Ghost.parse(JSON.stringify({ ...JSON.parse(g.ghost.serialize()), phys }))!.physics).toBe(1);
  });
});

describe('the news in the menu', () => {
  it('is given once, and only to who has old times', () => {
    expect(takePhysicsNews()).toBe(true);
    expect(page.store.getItem(KEYS.physicsSeen)).toBe(String(PHYSICS_ERA));
    expect(takePhysicsNews()).toBe(false);
    untouched();
    expect(takePhysicsNews(memoryStore())).toBe(false);
    const driven = memoryStore();
    driven.setItem(`linee-racer:stats:${NOW}`, '{"laps":1,"bestLap":80}');
    driven.setItem('linee-racer:stats:monza@x#nauda', '{"laps":0,"distanceKm":3,"bestLap":null}');
    expect(hasOldTimes(driven)).toBe(false);
  });

  it('a storage that is full, damaged or blocked is no trouble', () => {
    const full = memoryStore();
    for (const k of NAMES) full.map.set(k, old.save[k]);
    full.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(takePhysicsNews(full)).toBe(true); // said again next time, nothing lost
    expect(full.map.size).toBe(NAMES.length);
    const broken = memoryStore();
    broken.map.set('linee-racer:stats:monza@x#nauda', '{{');
    broken.map.set(KEYS.physicsSeen, 'boh');
    expect(takePhysicsNews(broken)).toBe(false);
    const blocked = { get length(): number { throw new Error('SecurityError'); }, getItem() { throw new Error('SecurityError'); }, key() { throw new Error('SecurityError'); } } as unknown as Store;
    expect(takePhysicsNews(blocked)).toBe(false);
    expect(takePhysicsNews(null)).toBe(false);
  });
});

it('the texts are in English too', () => {
  expect(translateText('FISICA AGGIORNATA: RECORD DA ZERO. I VECCHI TEMPI RESTANO NEI TUOI DATI, ALLA VOCE «VECCHIA FISICA».'))
    .toBe('PHYSICS UPDATED: RECORDS START FROM ZERO. THE OLD TIMES STAY IN YOUR DATA, UNDER “OLD PHYSICS”.');
  expect(translateText('ghost di una versione più recente del gioco: ricarica la pagina')).toBe('ghost from a newer version of the game: reload the page');
  expect(translateText('VECCHIA FISICA · NON CONFRONTABILE')).toBe('OLD PHYSICS · NOT COMPARABLE');
  expect(translateText('rivale caricato: 1:23.456 · vecchia fisica')).toBe('rival loaded: 1:23.456 · old physics');
  expect(translateText('ghost esportato: vecchia fisica')).toBe('ghost exported: old physics');
  expect(translateText('1:23.456 · VECCHIA FISICA')).toBe('1:23.456 · OLD PHYSICS');
});
