import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAR_COST, GARAGE, SAVE_VERSION, garageProgress } from '../src/garage';
import { DRIVERS } from '../src/drivers';
import { Ghost, loadGhost } from '../src/ghost';
import { sessionRecordKey } from '../src/menu/sessionKey';
import { PHYSICS_ERA } from '../src/physicsEra';
import { parseStats } from '../src/stats';
import { KEYS, recordStorageKey } from '../src/storage/keys';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { createLapSession } from '../src/race/lapSession';
import type { RaceState } from '../src/race/state';
import type { World } from '../src/race/world';
import old from './fixtures/savePhysics1.json';
import { fakeAudio, installPage, raceState, sayLog, type FakeElement, type Page } from './helpers/racePage';

/**
 * The lap session (src/race/lapSession.ts) driven as the frame loop drives
 * it, with a car moved along the track by hand: what a lap times, saves and
 * earns, once.
 */
const track = new Track(TRACK_ANELLO);
const L = track.length;
const REC = 'anello@test-car#nauda';
const GHOST_KEY = recordStorageKey('ghost', REC);
const STATS_KEY = recordStorageKey('stats', REC);
const DT = 1 / 60;

/** the first car the points open */
const NEXT = garageProgress().next!;

let page: Page;
beforeEach(() => { page = installPage(); });
afterEach(() => { vi.unstubAllGlobals(); });

interface Opts { demo?: boolean; guestCar?: boolean; arcade?: boolean; state?: RaceState; rec?: string }

function session(opts: Opts = {}) {
  const state = opts.state ?? raceState();
  const car = { x: 0, z: 0, heading: 0, speed: 0, vx: 0, bodyY: 0, pitch: 0, roll: 0, wheels: [{ x: 1.3, y: 0.8 }, { x: 1.3, y: -0.8 }, { x: -1.3, y: 0.8 }, { x: -1.3, y: -0.8 }] };
  const sim = { hits: 0, recoveries: 0 };
  const world = {
    track, trackEntry: { key: 'anello', name: 'Anello' }, trackKey: 'anello', statsTrack: 'anello',
    carEntry: GARAGE[0], guestCar: opts.guestCar ?? false, arcade: opts.arcade ?? false, car, driver: DRIVERS[0], rain: false, recKey: opts.rec ?? REC, sim,
  } as unknown as World;
  const said = sayLog();
  const audio = fakeAudio();
  const laps = createLapSession({ world, state, demo: opts.demo ?? false, params: new URLSearchParams(), say: said.say, audio: audio as never });
  /** progress along the lap (m), not wrapped */
  let at = L - 40;
  const place = (lateral: number) => {
    const i = track.indexAtS(((at % L) + L) % L);
    const smp = track.samples[i];
    car.x = smp.x + smp.nx * lateral;
    car.z = smp.z + smp.nz * lateral;
    car.heading = track.headingAt(i);
    state.trackHint = i;
  };
  place(0);
  /** one frame of driving at `v` m/s, `lateral` metres from the centre line */
  const frame = (v: number, lateral = 0) => {
    at += v * DT;
    car.speed = car.vx = v;
    place(lateral);
    state.simTime += DT;
    laps.startLine.step(car.x, car.z, state.simTime);
    for (const l of laps.sectorLines) l.step(car.x, car.z, state.simTime);
    laps.countDriving(DT);
    laps.frame(DT, ((at % L) + L) % L, { throttle: 1, brake: 0, steer: 0, handbrake: 0 });
  };
  return {
    state, laps, said, audio, car, sim,
    get at() { return at; },
    /** drive on until `metres` further along */
    drive(metres: number, v = 50, lateral = 0) {
      const to = at + metres;
      while (at < to) frame(v, lateral);
    },
    /** cross the line, then a whole lap back to just past it */
    toLine(v = 50) { this.drive(L - (((at % L) + L) % L) + 5, v); },
    /** the car is somewhere else along the lap at the next frame, without having driven there */
    jump(metres: number) { at += metres; frame(50); },
  };
}

const points = () => garageProgress().points;
const savedStats = () => parseStats(page.store.getItem(STATS_KEY));

describe('a lap of the session', () => {
  it('the first crossing starts the clock; the next one ends a lap, timed to the line', () => {
    const s = session();
    s.toLine(50);
    expect(s.laps.timer.lapStart).not.toBeNull();
    expect(s.laps.lastLap).toBeNull();
    expect(s.laps.stats.laps).toBe(0);
    s.toLine(50);
    expect(s.laps.lastLap).toBeCloseTo(L / 50, 1);
    expect(s.laps.bestLap).toBe(s.laps.lastLap);
    expect(s.laps.stats.laps).toBe(1);
    expect(s.said.texts.some((t) => t.startsWith('giro migliore'))).toBe(true);
    expect(s.audio.cues()).toContain('best');
  });

  it('the record and its ghost are saved once: a slower lap writes neither, a faster one replaces them', () => {
    const s = session();
    s.toLine();
    s.toLine(50);
    const first = s.laps.bestLap!;
    expect(page.store.writes.get(GHOST_KEY)).toBe(1);
    expect(loadGhost(REC)!.lapTime).toBeCloseTo(first, 3);
    expect(savedStats().bestLap).toBeCloseTo(first, 3);

    s.toLine(40); // slower
    expect(s.laps.lastLap).toBeGreaterThan(first);
    expect(s.laps.bestLap).toBe(first);
    expect(s.laps.session.record).toBe(first);
    expect(page.store.writes.get(GHOST_KEY)).toBe(1);

    s.toLine(60); // faster
    expect(s.laps.bestLap).toBeLessThan(first);
    expect(page.store.writes.get(GHOST_KEY)).toBe(2);
    expect(loadGhost(REC)!.lapTime).toBeCloseTo(s.laps.bestLap!, 3);
    expect(s.laps.stats.laps).toBe(3);
  });

  it('every valid lap earns its kilometres, once, and the car they open is announced once', () => {
    page.store.setItem(KEYS.saveVersion, String(SAVE_VERSION));
    page.store.setItem(KEYS.garage, JSON.stringify({ punti: CAR_COST - L / 2000, auto: [] }));
    const before = points();
    const s = session();
    s.toLine();
    expect(points()).toBe(before); // the run to the line is not a lap
    s.toLine();
    expect(points()).toBeCloseTo(before + L / 1000, 3);
    expect(s.laps.session.points).toBeCloseTo(L / 1000, 6);
    const opened = s.said.texts.filter((t) => t.startsWith('nuova auto sbloccata'));
    expect(opened).toEqual([`nuova auto sbloccata su tutte le piste: ${NEXT.name}`]);
    expect(s.laps.session.unlocked).toEqual([NEXT.name]);
    expect(s.audio.cues().filter((c) => c === 'unlock')).toHaveLength(1);
    // the frames after the line earn nothing more, and the next lap opens nothing new
    s.drive(200);
    expect(points()).toBeCloseTo(before + L / 1000, 3);
    s.toLine();
    expect(points()).toBeCloseTo(before + (2 * L) / 1000, 3);
    expect(s.said.texts.filter((t) => t.startsWith('nuova auto sbloccata'))).toHaveLength(1);
    // the pause and results screens tell it
    const notes = s.laps.progressNotes() as unknown as FakeElement[];
    expect(notes[0].textContent).toBe(`NUOVA AUTO SBLOCCATA: ${NEXT.name.toUpperCase()}`);
    expect(notes[1].textContent).toContain('PROSSIMA AUTO');
  });

  it('the first valid lap with a car on a track is remembered, and the statistics hold what was driven', () => {
    const s = session();
    s.toLine();
    s.toLine();
    expect(JSON.parse(page.store.getItem(KEYS.completed)!)).toEqual({ anello: [GARAGE[0].id] });
    const st = savedStats();
    expect(st.laps).toBe(1);
    expect(st.distanceKm).toBeGreaterThan(L / 1000);
    expect(st.topSpeed).toBeCloseTo(180, 0);
  });

  it('a session started on a link brings the save to this version before anything is driven', () => {
    session();
    expect(page.store.getItem(KEYS.saveVersion)).toBe(String(SAVE_VERSION));
    expect(page.store.getItem(STATS_KEY)).toBeNull();
  });
});

describe('a lap that does not count', () => {
  it('four wheels off the track void it: said once, and the line then times, saves and earns nothing', () => {
    const s = session();
    s.toLine();
    s.drive(L * 0.3);
    s.drive(30, 50, 15); // well beyond the white line and the kerb
    expect(s.said.texts.filter((t) => t === 'giro annullato: fuori pista')).toHaveLength(1);
    expect(s.audio.cues()).toContain('void');
    expect(s.laps.timer.voided).toBe(true);
    s.drive(60, 50, 15); // still off: not said again
    expect(s.said.texts.filter((t) => t === 'giro annullato: fuori pista')).toHaveLength(1);
    s.toLine();
    expect(s.laps.lastLap).toBeNull();
    expect(s.laps.stats.laps).toBe(0);
    expect(points()).toBe(0);
    expect(page.store.getItem(GHOST_KEY)).toBeNull();
    // the lap after it is a lap again
    s.toLine();
    expect(s.laps.lastLap).not.toBeNull();
    expect(points()).toBeCloseTo(L / 1000, 3);
  });

  it('a leap along the lap voids it in practice', () => {
    const s = session();
    s.toLine();
    s.drive(100);
    s.jump(300);
    expect(s.said.texts).toContain('giro annullato: fuori pista');
    s.toLine();
    expect(s.laps.lastLap).toBeNull();
    expect(points()).toBe(0);
  });

  it('the physics putting the car back voids the lap and says so', () => {
    const s = session();
    s.toLine();
    s.drive(100);
    s.sim.recoveries = 1;
    s.laps.checkRecovery();
    s.laps.checkRecovery();
    expect(s.said.texts.filter((t) => t.startsWith('errore di calcolo'))).toHaveLength(1);
    expect(s.state.placed).toBe(true); // a replay cuts there
    expect(s.laps.timer.voided).toBe(true);
  });
});

/** a race as the lap session sees it: started, the player on its second lap */
function racing(finished: number | null = null) {
  const player = { finished, crossedStart: true, laps: 1, s: 100, penalty: 0 };
  const field = {
    started: true, t: 60, player, inPits: () => false,
    penalise(seconds: number) { if (player.finished === null) player.penalty += seconds; },
  };
  return { field, player, state: raceState({ field: field as never }) };
}

describe('track limits in a race', () => {
  it('off the track the lap still counts for the race: the message says what is true, and no record or points come of it', () => {
    const r = racing();
    const s = session({ state: r.state });
    s.toLine();
    s.drive(L * 0.3);
    s.drive(30, 50, 15);
    expect(s.said.texts).toContain('fuori pista: il giro vale per la gara, non per record e punti');
    expect(s.said.texts).not.toContain('giro annullato: fuori pista');
    s.toLine();
    expect(s.laps.lastLap).toBeNull();
    expect(points()).toBe(0);
    expect(page.store.getItem(GHOST_KEY)).toBeNull();
  });

  it('a leap across the circuit is paid in race time: five seconds and the road skipped, at the pace so far', () => {
    const r = racing();
    const s = session({ state: r.state });
    s.toLine();
    s.drive(100);
    s.jump(300);
    // pace so far: (1 lap + 100 m) / 60 s
    const pace = (L + 100) / 60;
    const skipped = 300 + 50 * DT;
    const seconds = 5 + Math.ceil(skipped / Math.max(10, Math.min(100, pace)));
    expect(r.player.penalty).toBe(seconds);
    expect(s.said.texts).toContain(`taglio di pista: +${seconds} s`);
  });

  it('nothing is charged or announced once the player has taken the flag', () => {
    const r = racing(58);
    const s = session({ state: r.state });
    s.toLine();
    s.drive(100);
    s.jump(300);
    expect(r.player.penalty).toBe(0);
    expect(s.said.texts.some((t) => t.startsWith('taglio di pista'))).toBe(false);
  });
});

describe('starting the session again', () => {
  it('nothing timed, recorded or earned in it is kept; the record made stays the target', () => {
    const s = session();
    s.toLine();
    s.toLine();
    const best = s.laps.bestLap!;
    s.laps.replayBuf.push({ t: s.state.simTime, x: 0, y: 0, z: 0, h: 0, p: 0, r: 0, steer: 0, wheel: 0, rpm: 0, throttle: 0, gear: 1, shifting: false, speed: 0, slip: 0 });
    s.drive(L * 0.5);
    expect(s.laps.session.points).toBeGreaterThan(0);
    expect(s.laps.replayBuf.length).toBe(1);

    s.laps.restart();
    expect(s.laps.lastLap).toBeNull();
    expect(s.laps.lastLapClip).toBeNull();
    expect(s.laps.replayBuf.length).toBe(0);
    expect(s.laps.timer.lapStart).toBeNull();
    expect(s.laps.session).toEqual({ record: null, unlocked: [], points: 0, multiplier: 1 });
    expect(s.laps.wrongWay.on).toBe(false);
    expect(s.laps.bestLap).toBe(best);

    // the half lap driven before the restart does not make the next crossing a lap
    const earned = points();
    s.toLine();
    expect(s.laps.lastLap).toBeNull();
    expect(s.laps.stats.laps).toBe(1);
    expect(points()).toBe(earned);
    s.toLine();
    expect(s.laps.lastLap).not.toBeNull();
    expect(s.laps.stats.laps).toBe(2);
  });
});

describe('sessions that are not the player\'s to keep', () => {
  it('a demo saves nothing: no ghost, no statistics, no points, no first lap', () => {
    const s = session({ demo: true });
    s.toLine();
    s.toLine();
    s.laps.persistStats();
    expect(s.laps.lastLap).not.toBeNull();
    expect(page.store.getItem(GHOST_KEY)).toBeNull();
    expect(page.store.getItem(STATS_KEY)).toBeNull();
    expect(page.store.getItem(KEYS.completed)).toBeNull();
    expect(points()).toBe(0);
    expect(s.laps.progressNotes()).toEqual([]);
  });

  it('a locked car driven by a link earns and saves nothing either, and says so once', () => {
    const s = session({ guestCar: true });
    expect(s.said.texts).toEqual(['auto bloccata: niente punti né record']);
    s.toLine();
    s.toLine();
    s.toLine();
    s.laps.persistStats();
    // the lap is timed and shown in the session
    expect(s.laps.bestLap).not.toBeNull();
    expect(page.store.getItem(GHOST_KEY)).toBeNull();
    expect(page.store.getItem(STATS_KEY)).toBeNull();
    expect(page.store.getItem(recordStorageKey('sectors', REC))).toBeNull();
    expect(page.store.getItem(KEYS.completed)).toBeNull();
    expect(points()).toBe(0);
    expect(s.laps.session.points).toBe(0);
    expect(s.said.texts.filter((t) => t.startsWith('auto bloccata'))).toHaveLength(1);
    const notes = s.laps.progressNotes() as unknown as FakeElement[];
    expect(notes.map((n) => n.textContent)).toEqual(['AUTO BLOCCATA: NIENTE PUNTI NÉ RECORD']);
  });

  it('in a demo with a locked car there is nobody to tell', () => {
    const s = session({ demo: true, guestCar: true });
    expect(s.said.texts).toEqual([]);
  });

  it('a session in the arcade style, a trial, earns and saves nothing, and says so and how its slide is started', () => {
    const s = session({ arcade: true });
    expect(s.said.texts).toEqual(['stile arcade in prova: niente punti né record', 'derapata: sterza e tocca il freno a mano']);
    s.toLine();
    s.toLine();
    s.toLine();
    s.laps.persistStats();
    // the lap is timed and shown in the session
    expect(s.laps.bestLap).not.toBeNull();
    // nothing is in the browser but the version of the save, which every session stamps
    expect([...page.store.map.keys()]).toEqual([KEYS.saveVersion]);
    expect(points()).toBe(0);
    expect(s.laps.session.points).toBe(0);
    const notes = s.laps.progressNotes() as unknown as FakeElement[];
    expect(notes.map((n) => n.textContent)).toEqual(['STILE ARCADE IN PROVA: NIENTE PUNTI NÉ RECORD']);
    // and in a demo there is nobody to tell
    expect(session({ demo: true, arcade: true }).said.texts).toEqual([]);
  });
});

describe('a session on a save of the older physics (tests/fixtures/savePhysics1.json)', () => {
  const NAMES = Object.keys(old.save) as (keyof typeof old.save)[];
  const NOW = sessionRecordKey('anello', 'mini-cooper-s', 'nauda', false);
  const TIMES = NAMES.filter((k) => /^linee-racer:(ghost|rival|sectors|stats):/.test(k));
  beforeEach(() => { for (const k of NAMES) page.store.map.set(k, old.save[k]); });

  it('starts with no target at all, sets a slower first record, and leaves every old time as it was', () => {
    const s = session({ rec: NOW });
    expect(s.laps.bestLap).toBeNull();
    expect(s.laps.rival).toBeNull();
    expect(s.laps.sectors.ideal).toBeNull();
    expect(s.laps.sectors.bestLapSectors).toBeNull();
    s.toLine();
    s.drive(300, 40);
    expect(s.laps.ghostTiming(false, s.at % L)).toMatchObject({ pose: null, delta: null, rivalPose: null, rivalDelta: null });
    s.toLine(40); // slower than the old record, and still the first of its table
    expect(s.laps.session.record).toBe(s.laps.bestLap);
    expect(s.laps.bestLap).toBeGreaterThan(JSON.parse(old.save['linee-racer:stats:anello@mini-cooper-s#nauda']).bestLap);
    expect(loadGhost(NOW)!.physics).toBe(PHYSICS_ERA);
    // nothing about it is said during the drive
    expect(s.said.texts.filter((t) => /fisica|azzerato/.test(t))).toEqual([]);
    for (const k of TIMES) expect(page.store.getItem(k), k).toBe(old.save[k]);
    expect(points()).toBeCloseTo(51.01 + L / 1000, 2);
  });

  it('a tab of the older game writing meanwhile touches its own table only', () => {
    const now = session({ rec: NOW });
    const older = session({ rec: 'anello@mini-cooper-s#nauda' }); // the older game's name for the same table
    now.toLine(); older.toLine();
    now.toLine(45); older.toLine(65); now.toLine(50);
    now.laps.persistStats(); older.laps.persistStats(); now.laps.persistStats();
    expect(now.laps.bestLap).toBeCloseTo(L / 50, 1);
    expect(parseStats(page.store.getItem(recordStorageKey('stats', NOW)))).toMatchObject({ laps: 2, bestLap: now.laps.bestLap });
    expect(parseStats(page.store.getItem(recordStorageKey('stats', 'anello@mini-cooper-s#nauda')))).toMatchObject({ laps: 3, bestLap: older.laps.bestLap });
  });

  it('a rival of the older physics is seen on track, without a gap to it', () => {
    const g = Ghost.parse(old.save['linee-racer:rival:anello@mini-cooper-s#nauda'])!;
    page.store.map.set(recordStorageKey('rival', NOW), g.serialize());
    const s = session({ rec: NOW });
    expect(s.laps.rivalOld).toBe(true);
    s.toLine();
    s.drive(300);
    expect(s.laps.ghostTiming(false, s.at % L).rivalPose).not.toBeNull();
    expect(s.laps.ghostTiming(false, s.at % L).rivalDelta).toBeNull();
    // the same lap driven with today's physics has one
    page.store.map.set(recordStorageKey('rival', NOW), new Ghost(g.frames, g.lapTime).serialize());
    const t = session({ rec: NOW });
    t.toLine();
    t.drive(300);
    expect(t.laps.ghostTiming(false, t.at % L).rivalDelta).not.toBeNull();
  });
});
