import type { CarAudio } from '../audio';
import type { CarInput } from '../physics/car';
import { Ghost, GhostRecorder, loadGhost, saveGhost, type GhostFrame, type Pose } from '../ghost';
import { loadStats, saveStats, withOtherTab } from '../stats';
import { loadRival } from '../ghostFile';
import { trackEvent } from '../analytics';
import { awardPoints, garageProgress, markCompleted, lapPoints, migrateSave, nextCarLine, pointsGained } from '../garage';
import { ReplayBuffer } from '../replay';
import { SectorTimer, type SectorEvent } from '../sectors';
import { olderSessionTables } from '../menu/sessionKey';
import { isOldPhysics } from '../physicsEra';
import { TimingLine } from '../track/timing';
import { LapTimer, MAX_STEP, type CompletedLap } from './lapTimer';
import { bestLapOf, formatLap, isNewBest } from './records';
import { CutWatch, Held, OFF_TRACK_HOLD, againstTrack, cutPenalty, wheelsOff } from './trackLimits';
import { el } from './dom';
import type { RaceState, Say } from './state';
import type { World } from './world';

/** a locked car reached by a direct link: said once in the HUD, and in the pause and results screens */
const GUEST_NOTE = 'auto bloccata: niente punti né record';

/** nothing of the arcade style is saved: said once in the HUD, and in the pause and results screens */
const ARCADE_NOTE = 'stile arcade: niente punti né record';
/** how its slide is started, said after it */
const ARCADE_TIP = 'derapata: tieni lo sterzo a fondo; più larga col freno a mano';

/** the live gap to the ghosts at one instant of a lap */
export interface GhostTiming {
  lapT: number | null;
  pose: Pose | null;
  rivalPose: Pose | null;
  delta: number | null;
  rivalDelta: number | null;
}

/**
 * The timing of a session and what it earns: laps and sectors, track limits,
 * the record and its ghost, the statistics, the garage points, the replay
 * buffers the laps are cut from.
 */
export function createLapSession(deps: {
  world: World;
  state: RaceState;
  /** a demo is a showcase: what the autopilot drives is never saved as the player's */
  demo: boolean;
  params: URLSearchParams;
  say: Say;
  audio: CarAudio;
}) {
  const { state, demo, params, say, audio } = deps;
  const { track, trackEntry, trackKey, statsTrack, carEntry, guestCar, car, driver, rain, changeable, recKey, sim } = deps.world;
  /** a locked car driven by a direct link earns and saves nothing either: no points, no records, no statistics */
  const guest = guestCar && !demo;
  /** nor does a session in the arcade style: its laps cannot be compared with the simulation's */
  const arcade = deps.world.arcade === true && !demo;
  /** nothing of this session is the player's to keep */
  const unsaved = demo || guest || arcade;
  /** laps on a road that is wetter or drier than the one before go in no table: they are compared with each other, for this session */
  const loose = unsaved || changeable;

  let lapCounted = false; // the first valid lap is counted once per session

  // ---------- lap timing ----------
  /** when a lap starts, ends and counts (src/race/lapTimer.ts) */
  const timer = new LapTimer(track.length);
  /** the start line, watched at every physics step: the exact instant it is crossed */
  const startLine = new TimingLine(track, 0);
  /** a crossing seen by a timing line belongs to this frame's (or the last frame's) event */
  const exact = (line: TimingLine | undefined) =>
    line && line.crossedAt !== null && state.simTime - line.crossedAt < 0.25 ? line.crossedAt : undefined;
  let lastLap: number | null = null;
  /** all four wheels beyond the white line (open circuits): the lap is void */
  const offTrack = new Held(OFF_TRACK_HOLD, 0);
  /** in a race: off the track on the inside is a shortcut, paid with a time penalty */
  const cuts = new CutWatch();
  /** where the car was at the last frame (for the cut watch); null after a teleport */
  let cutFrom: { s: number; x: number; z: number } | null = null;
  /** driving against the track's direction for a second */
  const wrongWay = new Held(1, 0.5);
  /** the last valid lap as recorded, the one before it, and the best there was when it was driven: for the analysis */
  let lastTrace: Ghost | null = null, previousTrace: Ghost | null = null, bestBefore: Ghost | null = null;
  /** what the results screen reports about this session */
  let session = { record: null as number | null, unlocked: [] as string[], points: 0, multiplier: 1 };
  /** garage points earned by driving: saved at once, and any car they open is announced */
  const earn = (points: number): void => {
    const opened = unsaved ? null : awardPoints(points);
    if (!opened) return; // a demo, a locked car, or the storage refused: nothing is promised
    session.points += points;
    session.unlocked.push(...opened.map((c) => c.name));
    if (opened.length === 1) say(`nuova auto sbloccata su tutte le piste: ${opened[0].name}`);
    // a good race opens several at once: one message, not a queue of them
    else if (opened.length) say(`${opened.length} nuove auto sbloccate: fino a ${opened[opened.length - 1].name}`);
    if (opened.length) audio.cue('unlock');
  };
  /** what the session earned and how far the next car is, for the pause and results screens */
  const progressNotes = (): HTMLElement[] => {
    if (demo) return [];
    if (guest) return [el('div', 'note', GUEST_NOTE.toUpperCase())];
    if (arcade) return [el('div', 'note', ARCADE_NOTE.toUpperCase())];
    const notes: HTMLElement[] = [];
    const n = session.unlocked.length;
    if (n) notes.push(el('div', 'note news', (n <= 3 ? `NUOVA AUTO SBLOCCATA: ${session.unlocked.join(', ')}` : `${n} nuove auto sbloccate: fino a ${session.unlocked[n - 1]}`).toUpperCase()));
    const progress = garageProgress();
    const whole = pointsGained(progress.points, session.points);
    const gained = whole > 0
      ? `+${whole} ${whole === 1 ? 'PUNTO' : 'PUNTI'}${session.multiplier > 1 ? ` · KM DI GARA ×${session.multiplier}` : ''} · `
      : '';
    notes.push(el('div', 'note', gained + nextCarLine(progress)));
    return notes;
  };

  // said once, as the session starts: the car can be tried, the garage is not moved by it
  if (guest) say(GUEST_NOTE);
  if (arcade) { say(ARCADE_NOTE); say(ARCADE_TIP); }

  // a browser that starts on a link, without the menu: the save is brought to this version before
  // anything is driven, or what this session writes would be read back as an older save's kilometres
  migrateSave();

  // ---------- ghost + driving stats (saved per track in the browser) ----------
  let ghost: Ghost | null = changeable ? null : loadGhost(recKey);
  const stats = loadStats(recKey);
  // the record is the faster of the ghost's lap and the statistics': the ghost alone can be missing
  let bestLap: number | null = changeable ? null : bestLapOf(ghost?.lapTime, stats.bestLap);
  // a record made with the driver's previous bonus is no longer the target: said until there is a new one
  // (a table that starts again because the physics changed is explained in the menu, not here)
  {
    const oldBest = bestLapOf(...olderSessionTables(trackKey, carEntry.id, driver.id, rain)
      .filter((o) => !o.oldPhysics).flatMap(({ key }) => [loadGhost(key)?.lapTime, loadStats(key).bestLap]));
    if (bestLap === null && oldBest !== null && !demo && !changeable && !arcade) say(`record azzerato: il bonus del pilota è cambiato (prima ${formatLap(oldBest)})`);
  }
  const recorder = new GhostRecorder();
  // rival ghost imported from a file
  const rival = changeable ? null : loadRival(recKey);
  /** driven with another physics: it is seen on track, no gap to it is worked out */
  const rivalOld = rival !== null && isOldPhysics(rival.physics);

  let statsSavedAt = 0;
  /** the statistics as the storage held them when this session last read or wrote them */
  let statsSeen = { ...stats };
  let hitsCounted = 0;
  const persistStats = () => {
    if (unsaved) return;
    stats.wallHits += sim.hits - hitsCounted;
    hitsCounted = sim.hits;
    if (!changeable && bestLap !== null && (stats.bestLap === null || bestLap < stats.bestLap)) stats.bestLap = bestLap;
    // the same track, car and driver open in another tab: its driving is added, not written over
    Object.assign(stats, withOtherTab(stats, statsSeen, loadStats(recKey)));
    if (saveStats(recKey, stats)) statsSeen = { ...stats };
  };
  addEventListener('pagehide', persistStats);

  if (params.has('ghostprova')) {
    const s0 = track.samples[state.trackHint].s + 12;
    const frames: GhostFrame[] = [];
    for (let t = 0; t < 120; t += 0.05) {
      const s = (s0 + t * 15) % track.length;
      const i = track.indexAtS(s);
      const smp = track.samples[i];
      frames.push({ t, s: s0 + t * 15, x: smp.x, y: smp.y, z: smp.z, h: track.headingAt(i), p: 0, r: 0 });
    }
    ghost = new Ghost(frames, 120);
    timer.begin(0);
  }

  // ---------- sectors ----------
  const sectors = new SectorTimer(track.length, changeable ? null : recKey, 3, !loose);
  const sectorLines = sectors.bounds.map((b) => new TimingLine(track, b));
  state.resetLines = () => { startLine.reset(); for (const l of sectorLines) l.reset(); cuts.reset(); cutFrom = null; };
  const fmtDelta = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;
  function showSplit(ev: SectorEvent): void {
    const vs = ev.vsBestLap === null ? '' : `   ${fmtDelta(ev.vsBestLap)}`;
    say(`S${ev.sector + 1}  ${ev.time.toFixed(2)}${vs}${ev.personalBest ? '  ★' : ''}`);
  }

  // ---------- replay buffers (the lap clip is cut from the rolling one) ----------
  const replayBuf = new ReplayBuffer(120);
  /** the last valid lap, whole, however long ago it was driven */
  let lastLapClip: ReplayBuffer | null = null;

  /** a valid lap just ended: records, ghost, unlock, messages */
  function completeLap(lap: CompletedLap): void {
    lastLap = lap.time;
    lastLapClip = replayBuf.slice(lap.t0, lap.t1) ?? lastLapClip;
    stats.laps++;
    if (!lapCounted && !unsaved) {
      lapCounted = true;
      trackEvent(`giro-${statsTrack}`, 'Primo giro valido');
      markCompleted(trackEntry.key, carEntry.id);
    }
    // a faster lap saved meanwhile by another tab is the record to beat: its ghost is not written over
    if (!loose && isNewBest(lap.time, bestLap)) {
      const theirs = loadGhost(recKey);
      if (theirs && (bestLap === null || theirs.lapTime < bestLap)) { ghost = theirs; bestLap = theirs.lapTime; }
    }
    if (!recorder.truncated && recorder.frames.length >= 2) {
      previousTrace = lastTrace;
      lastTrace = new Ghost(recorder.frames, lap.time);
      bestBefore = ghost;
    }
    const isBest = isNewBest(lap.time, bestLap);
    const ev = sectors.finishLap(lap.time, isBest);
    if (isBest) {
      bestLap = lap.time;
      if (!changeable) session.record = lap.time;
      say(`giro migliore ${formatLap(lap.time)}`);
      audio.cue('best');
      // the ghost is replaced only by a faster lap, recorded whole
      if (!recorder.truncated && recorder.frames.length >= 2) {
        ghost = new Ghost(recorder.frames, lap.time);
        if (!loose && !saveGhost(recKey, ghost)) say('memoria piena: ghost non salvato');
      }
    } else if (ev) {
      showSplit(ev);
    }
    // garage: every valid lap is worth its kilometres, on any track
    earn(lapPoints(track.length));
    persistStats();
  }

  /**
   * Off the track: in practice the lap is void. In a race it still counts as a lap of the
   * race (a shortcut is paid in time), and only stops counting for the record and the points.
   */
  const voidText = () => (state.field ? 'fuori pista: il giro vale per la gara, non per record e punti' : 'giro annullato: fuori pista');

  function updateLap(s: number, ctl: CarInput): void {
    const simTime = state.simTime;
    const ev = timer.update(s, simTime, exact(startLine));
    if (ev?.kind === 'jump') {
      // progress jumped: the car cut across to another part of the lap
      sectors.invalidate();
      say(voidText(), 'void');
      audio.cue('void');
    } else if (ev?.kind === 'line') {
      if (ev.lap) completeLap(ev.lap);
      else sectors.invalidate();
      recorder.reset();
      sectors.startLap();
      replayBuf.keepFrom = timer.lapStart; // the lap in progress stays replayable whole
    }
    const lapT = timer.lapTime(simTime);
    if (lapT === null) return;
    // a sector closes at the instant its line was crossed, not at the end of the frame
    const cross = exact(sectorLines[sectors.current.length]);
    const split = sectors.update(s, cross !== undefined && cross > timer.lapStart! ? cross - timer.lapStart! : lapT);
    if (split) showSplit(split);
    // a void lap can never become the ghost: no point recording it
    if (timer.clean) recorder.record(lapT, s, { x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll }, [ctl.throttle, ctl.brake, ctl.steer]);
  }

  /** times the physics had to put the car back after a broken state (src/sim.ts) */
  let recoveries = 0;
  /** the physics lost the car's state and put it back where it was last sound */
  function checkRecovery(): void {
    if (sim.recoveries !== recoveries) {
      recoveries = sim.recoveries;
      state.placed = true;
      state.resetLines();
      if (!timer.voided && timer.lapStart !== null) timer.voidLap();
      sectors.invalidate();
      say('errore di calcolo: auto rimessa in pista', 'recover');
    }
  }

  /** the driving of one frame, added to the statistics (saved every few seconds) */
  function countDriving(dt: number): void {
    stats.distanceKm += (car.speed * dt) / 1000;
    stats.minutes += dt / 60;
    stats.topSpeed = Math.max(stats.topSpeed, Math.abs(car.vx) * 3.6);
    if (state.simTime - statsSavedAt > 5) { statsSavedAt = state.simTime; persistStats(); }
  }

  /** one frame of the lap: the timing, then the track limits */
  function frame(dt: number, sLap: number, ctl: CarInput): void {
    const field = state.field;
    const trackHint = state.trackHint;
    updateLap(sLap, ctl);
    // track limits: all four wheels beyond the white line void the lap
    // (in the pit lane, beside the road, the car is where it has to be)
    const inPits = field !== null && field.inPits(field.player);
    const allOff = !inPits && wheelsOff(track, car, trackHint) === 4;
    offTrack.update(dt, allOff);
    // in a race the laps count anyway: a shortcut costs race time instead
    if (field?.started && cutFrom) {
      let ds = sLap - cutFrom.s;
      if (ds > track.length / 2) ds -= track.length;
      if (ds < -track.length / 2) ds += track.length;
      const cut = cuts.update(allOff, offTrack.on, ds, Math.hypot(car.x - cutFrom.x, car.z - cutFrom.z), MAX_STEP);
      // the flag may have fallen inside this frame's physics steps: nothing is charged after it
      if (cut && field.player.finished === null) {
        const me = field.player;
        const done = me.crossedStart ? me.laps * track.length + me.s : 0;
        const seconds = cutPenalty(cut, field.t > 1 ? done / field.t : 0);
        field.penalise(seconds);
        say(`taglio di pista: +${seconds} s`, 'cut');
        audio.cue('void');
      }
    }
    cutFrom = { s: sLap, x: car.x, z: car.z };
    if (offTrack.on && timer.lapStart !== null && timer.clean) {
      timer.voidLap();
      sectors.invalidate();
      say(voidText(), 'void');
      audio.cue('void');
    }
    if (wrongWay.update(dt, againstTrack(car.heading, track.headingAt(trackHint), car.vx))) say('contromano', 'way');
  }

  /** live delta to the ghosts (they are drawn once the camera is placed) */
  function ghostTiming(over: boolean, sLap: number): GhostTiming {
    let delta: number | null = null;
    const lapT = over ? null : timer.lapTime(state.simTime);
    const pose = ghost && lapT !== null ? ghost.poseAt(lapT) : null;
    const rivalPose = rival && lapT !== null ? rival.poseAt(lapT) : null;
    let rivalDelta: number | null = null;
    if (rival && !rivalOld && lapT !== null && timer.clean && lapT > 1) {
      const tRival = rival.timeAtS(sLap);
      if (tRival !== null) rivalDelta = lapT - tRival;
    }
    if (ghost && lapT !== null && timer.clean && lapT > 1) {
      const tg = ghost.timeAtS(sLap);
      if (tg !== null) delta = lapT - tg;
    }
    return { lapT, pose, rivalPose, delta, rivalDelta };
  }

  /** the session from the start: nothing timed, recorded or earned so far is kept */
  function restart(): void {
    replayBuf.clear();
    lastLapClip = null;
    lastLap = null;
    lastTrace = previousTrace = bestBefore = null;
    timer.reset();
    recorder.reset();
    sectors.startLap(); // forgets the splits of the lap that was abandoned...
    sectors.invalidate(); // ...and times nothing until the line
    offTrack.reset();
    wrongWay.reset();
    session = { record: null, unlocked: [], points: 0, multiplier: 1 };
  }

  return {
    timer, startLine, sectorLines, sectors, wrongWay, stats, rival, rivalOld, replayBuf,
    get lastLap() { return lastLap; },
    get bestLap() { return bestLap; },
    get lastLapClip() { return lastLapClip; },
    /** the last valid lap of the session, and those it can be put against (src/race/analysisScreen.ts) */
    get comparisons() { return { last: lastTrace, best: bestBefore, previous: previousTrace, rival: rivalOld ? null : rival }; },
    get session() { return session; },
    earn, progressNotes, persistStats,
    checkRecovery, countDriving, frame, ghostTiming,
    restart,
  };
}

export type LapSession = ReturnType<typeof createLapSession>;
