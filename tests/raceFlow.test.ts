import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { raceBonusPoints, raceMultiplier } from '../src/garage';
import type { CarInput } from '../src/physics/car';
import { parseStats } from '../src/stats';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { FlashQueue } from '../src/race/flashQueue';
import type { LapSession } from '../src/race/lapSession';
import { createRaceFlow, SETTLE_WAIT } from '../src/race/raceFlow';
import { classify } from '../src/race/results';
import { loadChampionship, newChampionship, saveChampionship } from '../src/championship/save';
import { PLAYER } from '../src/championship/standings';
import { championshipRace, type ChampionshipRace } from '../src/race/championship';
import { createResultsScreen } from '../src/race/resultsScreen';
import type { World } from '../src/race/world';
import { fakeAudio, FakeElement, installPage, raceState, type Page } from './helpers/racePage';

/**
 * The race against the AI (src/race/raceFlow.ts) with a field moved by hand:
 * the countdown, who takes the flag, when the place is settled and what is
 * recorded for it, once. The results screen reads the same race.
 */
const track = new Track(TRACK_ANELLO);
const L = track.length;
const DRIVEN: CarInput = { throttle: 1, brake: 0, steer: 0.2, handbrake: 0 };
const DT = 0.1;

let page: Page;
beforeEach(() => { page = installPage(); });
afterEach(() => { vi.unstubAllGlobals(); });

interface FakeRacer { name: string; laps: number; s: number; crossedStart: boolean; finished: number | null; penalty: number; best: number | null; driver: { short: string; id: string }; entry: { name: string }; skill: number | null }

function race(totalLaps = 3, difficulty: 'facile' | 'medio' | 'difficile' = 'medio', round: ChampionshipRace | null = null) {
  const racers: FakeRacer[] = ['TU', 'ROSSI', 'VERDI', 'BIANCHI'].map((name, i) => ({
    name, laps: 0, s: 0, crossedStart: true, finished: null, penalty: 0, best: null,
    driver: { short: name, id: i ? round?.grid.drivers![i - 1].id ?? name : 'mumacher' }, entry: { name: 'Mini' }, skill: i ? 0.5 : null,
  }));
  const events: string[] = [];
  const field = {
    t: -3.5, totalLaps, difficulty, racers, player: racers[0], events, playerHeld: false, playerCtl: null, options: {}, service: null,
    get started() { return this.t >= 0; },
    frame: () => events.splice(0),
  };
  const state = raceState({ field: field as never, championship: round });
  let now = 0;
  const shown: string[] = [];
  const flashQ = new FlashQueue((text) => { if (shown[shown.length - 1] !== text) shown.push(text); }, () => now);
  const audio = fakeAudio();
  const rumble = { stops: 0, stop() { this.stops++; } };
  const stats = parseStats(null);
  const earned: number[] = [];
  /** what the garage answers to the points of the result: the names of the cars they open */
  const opens: string[] = [];
  const laps = {
    stats, session: { record: null as number | null, unlocked: [] as string[], points: 0, multiplier: 1 },
    persisted: 0,
    earn(p: number) { earned.push(p); for (const c of opens.splice(0)) flashQ.push(`nuova auto sbloccata su tutte le piste: ${c}`); },
    persistStats() { this.persisted++; },
    progressNotes: () => [] as FakeElement[],
    replayBuf: { length: 0 },
  };
  const results = { shows: 0, fills: 0, show() { this.shows++; state.finish!.shown = true; }, fill() { this.fills++; } };
  const car = { manual: true };
  const world = { track, statsTrack: 'anello', trackEntry: { name: 'Anello' }, car } as unknown as World;
  const raceFrame = createRaceFlow({
    world, state, laps: laps as unknown as LapSession, results: results as never,
    sound: { audio, rumble } as never, flashQ, say: (text, tag) => flashQ.push(text, tag),
  });
  /** one frame: the clocks move, then the race reads the field as the loop does */
  const frame = (dt = DT) => {
    const over = state.finish !== null;
    field.t += dt;
    now += dt * 1000;
    flashQ.tick();
    return raceFrame(dt, DRIVEN, over);
  };
  return {
    field, racers, state, flashQ, shown, audio, rumble, laps, earned, opens, results, car, world, frame,
    run(seconds: number) { for (let k = 0; k < Math.round(seconds / DT); k++) frame(); },
    /** a car takes the flag at the race clock (its penalty added) */
    flag(r: FakeRacer, best = 30) {
      r.laps = totalLaps;
      r.s = 0;
      r.best = best;
      r.finished = field.t + r.penalty;
      events.push(r === racers[0] ? 'player-finish' : `finish:${r.name}`);
    },
    /** a car still racing, heading for the flag at race time `at` on its pace so far */
    heading(r: FakeRacer, at: number) {
      const done = (totalLaps * L * field.t) / at;
      r.laps = Math.floor(done / L);
      r.s = done - r.laps * L;
    },
    posOf: (r: FakeRacer, called = state.finish?.called) =>
      classify(racers, { totalLaps, length: L, t: field.t }, called as never).findIndex((row) => row.racer === r) + 1,
  };
}

describe('the start', () => {
  it('3, 2, 1, via: each said once with its light, and the car is held on the grid until the clock reaches zero', () => {
    const r = race();
    const first = r.frame(0.2); // -3.3: nothing to say yet
    expect(r.shown).toEqual([]);
    expect(first.ctl).toEqual({ throttle: 0, brake: 0, steer: 0, handbrake: 1 });
    expect(first.launchCtl).toBe(DRIVEN); // the pedals wait for the step the countdown ends in
    r.run(3.2);
    expect(r.shown).toEqual(['3', '2', '1']);
    expect(r.audio.cues()).toEqual(['light', 'light', 'light']);
    const go = r.frame(0.2); // +0.1
    expect(r.shown).toEqual(['3', '2', '1', 'via!']);
    expect(r.audio.cues()).toEqual(['light', 'light', 'light', 'go']);
    expect(go.ctl).toBe(DRIVEN);
    expect(go.launchCtl).toBeNull();
    r.run(2);
    expect(r.shown.filter((t) => t === 'via!')).toHaveLength(1);
  });

  it('the countdown does not wait behind another message', () => {
    const r = race();
    r.flashQ.push('audio: premi un tasto, clicca o tocca lo schermo');
    r.run(0.6);
    expect(r.shown[r.shown.length - 1]).toBe('3');
  });
});

describe('the laps', () => {
  it('only the last lap is announced, and not in a one-lap race', () => {
    const r = race(3);
    r.run(8);
    r.field.events.push('lap:2');
    r.frame();
    r.field.events.push('lap:3');
    r.frame();
    expect(r.shown.filter((t) => t === 'ultimo giro')).toHaveLength(1);
    const one = race(1);
    one.run(8);
    one.field.events.push('lap:1');
    one.frame();
    expect(one.shown).not.toContain('ultimo giro');
  });

  it('the first rival home is named as the winner; the later ones and the ones after the player are not', () => {
    const r = race();
    r.run(60);
    r.flag(r.racers[1]);
    r.frame();
    r.flag(r.racers[2]);
    r.frame();
    expect(r.shown.filter((t) => t.endsWith('ha vinto'))).toEqual(['ROSSI ha vinto']);
  });
});

describe('the flag without a penalty', () => {
  it('the place is settled at once and recorded once: statistics, multiplier, bonus points, the win', () => {
    const r = race(3, 'medio');
    r.run(90);
    r.flag(r.racers[0]);
    r.frame();
    const finish = r.state.finish!;
    expect(finish.settled).toBe(true);
    expect(finish.pos).toBe(1);
    expect(r.shown[r.shown.length - 1]).toBe('vittoria!');
    expect(r.audio.cues().slice(-1)).toEqual(['win']);
    expect(r.laps.stats.races).toBe(1);
    expect(r.laps.stats.wins).toBe(1);
    expect(r.laps.stats.bestFinish).toBe(1);
    expect(r.laps.session.multiplier).toBe(raceMultiplier(1, 'medio'));
    expect(r.earned).toEqual([raceBonusPoints(1, 'medio', 3, L)]);
    expect(r.laps.persisted).toBe(1);
    // the car is driven round for the player, who has no lever to give it
    expect(r.state.coolPilot).not.toBeNull();
    expect(r.car.manual).toBe(false);
    // the frames after the flag record nothing more
    r.run(20);
    expect(r.laps.stats.races).toBe(1);
    expect(r.earned).toHaveLength(1);
    expect(r.laps.persisted).toBe(1);
  });

  it('behind two rivals it is P3, with the flag and not the win', () => {
    const r = race();
    r.run(90);
    r.flag(r.racers[1]);
    r.flag(r.racers[2]);
    r.frame();
    r.run(5);
    r.flag(r.racers[0]);
    r.frame();
    expect(r.state.finish!.pos).toBe(3);
    expect(r.shown[r.shown.length - 1]).toBe('arrivo · P3 / 4');
    expect(r.audio.cues().slice(-1)).toEqual(['flag']);
    expect(r.laps.stats.wins).toBe(0);
    expect(r.laps.stats.bestFinish).toBe(3);
    expect(r.earned).toEqual([raceBonusPoints(3, 'medio', 3, L)]);
  });

  it('the results open after the run-out, fill in as the others arrive, and the world stops when everybody is in', () => {
    const r = race();
    r.run(90);
    r.flag(r.racers[0]);
    r.frame();
    r.run(2.5);
    expect(r.results.shows).toBe(0);
    r.run(1);
    expect(r.results.shows).toBe(1);
    expect(r.state.paused).toBe(false);
    const fills = r.results.fills;
    r.flag(r.racers[1]);
    r.frame();
    expect(r.results.fills).toBeGreaterThan(fills);
    r.flag(r.racers[2]);
    r.flag(r.racers[3]);
    r.frame();
    expect(r.state.paused).toBe(true);
    expect(r.audio.calls).toContain('suspend:true');
    expect(r.rumble.stops).toBe(1);
    expect(r.results.shows).toBe(1);
  });

  it('cars that never come in are not waited for beyond a minute', () => {
    const r = race();
    r.run(90);
    r.flag(r.racers[0]);
    r.frame();
    r.run(59);
    expect(r.state.paused).toBe(false);
    r.run(2);
    expect(r.state.paused).toBe(true);
  });
});

describe('the messages of the flag', () => {
  it('the car the result opens is announced after the win, not replaced by it; the results wait for both', () => {
    const r = race();
    r.run(90);
    r.opens.push('BMW M3 E30');
    r.flag(r.racers[0]);
    r.frame();
    expect(r.shown.slice(-1)).toEqual(['vittoria!']);
    r.run(3.2); // past the run-out: the unlock is on screen, the results must not cover it yet
    expect(r.shown.slice(-2)).toEqual(['vittoria!', 'nuova auto sbloccata su tutte le piste: BMW M3 E30']);
    expect(r.results.shows).toBe(0);
    r.run(4);
    expect(r.results.shows).toBe(1);
  });

  it('the best lap and the car opened on the line itself are still shown, after the result', () => {
    const r = race();
    r.run(90);
    // the lap session says these in the frame the line is crossed, the race reads the flag in the next
    r.flashQ.push('giro migliore 0:31.20');
    r.flashQ.push('nuova auto sbloccata su tutte le piste: Lancia Stratos HF');
    r.flag(r.racers[0]);
    r.frame();
    r.run(12);
    expect(r.shown.slice(-4)).toEqual([
      'giro migliore 0:31.20', 'vittoria!', 'giro migliore 0:31.20', 'nuova auto sbloccata su tutte le piste: Lancia Stratos HF',
    ]);
    expect(r.results.shows).toBe(1);
  });

  it('messages cannot hold the results back for ever', () => {
    const r = race();
    r.run(90);
    r.flag(r.racers[0]);
    r.frame();
    for (let k = 0; k < 150; k++) { r.flashQ.push(`messaggio ${k}`); r.frame(); }
    expect(r.results.shows).toBe(1);
  });
});

describe('the flag with a time penalty', () => {
  it('the place waits for the rivals inside the penalty: one that comes in within it finishes ahead', () => {
    const r = race();
    r.run(90);
    r.racers[0].penalty = 10;
    r.heading(r.racers[1], r.field.t + 4);
    r.flag(r.racers[0]);
    r.frame();
    expect(r.shown.slice(-1)).toEqual(['bandiera · penalità +10 s']);
    expect(r.state.finish!.settled).toBe(false);
    expect(r.laps.stats.races).toBe(0);
    r.run(4);
    expect(r.results.shows).toBe(0); // past the run-out, but the place is not known
    r.flag(r.racers[1]);
    r.frame();
    expect(r.state.finish!.settled).toBe(false); // two more could still come in
    r.run(7);
    const finish = r.state.finish!;
    expect(finish.settled).toBe(true);
    expect(finish.pos).toBe(2);
    expect(finish.called!.at.size).toBe(0); // measured, nothing estimated
    expect(r.shown.slice(-1)).toEqual(['arrivo · P2 / 4']);
    expect(r.laps.stats.races).toBe(1);
    expect(r.laps.stats.bestFinish).toBe(2);
    expect(r.earned).toEqual([raceBonusPoints(2, 'medio', 3, L)]);
  });

  it('everybody in before the penalty runs out: settled there and then', () => {
    const r = race();
    r.run(90);
    r.racers[0].penalty = 20;
    r.flag(r.racers[0]);
    r.frame();
    for (const o of r.racers.slice(1)) r.flag(o);
    r.frame();
    expect(r.state.finish!.settled).toBe(true);
    expect(r.state.finish!.pos).toBe(4);
  });

  it('a penalty longer than the wait is not sat through: the race is called on the real penalised time, and nothing the rivals do later moves the place', () => {
    const r = race();
    r.run(300);
    const [me, a, b, c] = r.racers;
    me.penalty = 100;
    r.flag(me);
    const mine = me.finished!;
    r.frame();
    r.run(SETTLE_WAIT - 1);
    expect(r.state.finish!.settled).toBe(false);
    // where the others are heading when the wait ends: one inside the penalty, two beyond it
    r.heading(a, mine - 20);
    r.heading(b, mine + 20);
    r.heading(c, mine + 100);
    r.run(1.2);
    const finish = r.state.finish!;
    expect(finish.settled).toBe(true);
    expect(r.field.t).toBeLessThan(mine - 60); // called well before the penalty has run out
    expect(finish.pos).toBe(2);
    expect(finish.called!.at.size).toBe(3);
    expect(r.laps.stats.races).toBe(1);
    expect(r.laps.stats.bestFinish).toBe(2);
    expect(r.earned).toEqual([raceBonusPoints(2, 'medio', 3, L)]);
    // estimates are shown as estimates
    const rows = classify(r.racers, { totalLaps: 3, length: L, t: r.field.t }, finish.called as never);
    expect(rows.map((row) => row.racer.name)).toEqual(['ROSSI', 'TU', 'VERDI', 'BIANCHI']);
    expect(rows[0].time.startsWith('~')).toBe(true);
    expect(rows[1].time.startsWith('~')).toBe(false);

    // then the car ahead comes in slower than it was heading, after the player's time
    r.run(25);
    a.laps = 3; a.s = 0; a.finished = mine + 5;
    b.laps = 3; b.s = 0; b.finished = mine + 10;
    r.frame();
    expect(r.posOf(me)).toBe(2);
    r.run(40); // the world stops with the last car still racing
    expect(r.state.paused).toBe(true);
    expect(r.posOf(me)).toBe(2);
    expect(r.state.finish!.pos).toBe(2);
    expect(r.laps.stats.races).toBe(1);
    expect(r.earned).toHaveLength(1);
    // without the call the same cars would now read P1: the screen would contradict what was saved
    expect(r.posOf(me, null)).toBe(1);
  });

  it('a car that comes in as it was heading shows its measured time', () => {
    const r = race();
    r.run(300);
    const [me, a] = r.racers;
    me.penalty = 100;
    r.flag(me);
    const mine = me.finished!;
    r.frame();
    r.run(SETTLE_WAIT - 1);
    r.heading(a, mine - 20);
    r.run(1.2);
    expect(r.state.finish!.pos).toBe(2);
    a.laps = 3; a.s = 0; a.finished = mine - 22.5;
    const rows = classify(r.racers, { totalLaps: 3, length: L, t: r.field.t }, r.state.finish!.called as never);
    expect(rows[0].racer).toBe(a);
    expect(rows[0].time).not.toContain('~');
    expect(rows[1].racer).toBe(me);
    expect(rows[1].time).toBe('+22.500');
  });
});

describe('the results screen', () => {
  function screen(r: ReturnType<typeof race>) {
    const menus: { heading: string; sub: string; extra: FakeElement[]; entries: { label: () => string; select: () => void }[] }[] = [];
    const overlay = {
      closed: 0,
      closeMenu() { this.closed++; },
      showMenu: (heading: string, sub: string, extra: FakeElement[], entries: { label: () => string; select: () => void }[]) => { menus.push({ heading, sub, extra, entries }); },
    };
    const control = { calls: [] as string[], restart() { this.calls.push('restart'); }, backToDriving() { this.calls.push('backToDriving'); }, toMenu() { this.calls.push('toMenu'); } };
    const replays: string[] = [];
    const results = createResultsScreen({
      world: r.world, state: r.state, laps: r.laps as unknown as LapSession, overlay: overlay as never, control: control as never,
      audio: r.audio as never, flashQ: r.flashQ, startReplay: (what) => { replays.push(what); }, analysis: { ready: false, open() {} },
    });
    const table = () => menus[menus.length - 1].extra.find((e) => e.tagName === 'table')!;
    const rows = () => table().children.slice(1).map((tr) => ({ me: tr.className === 'me', cells: tr.children.map((td) => td.textContent) }));
    return { results, menus, overlay, control, replays, rows };
  }

  it('heading, table and saved place tell the same race, also when it was called on a long penalty', () => {
    const r = race();
    r.run(300);
    const [me, a, b] = r.racers;
    me.penalty = 100;
    r.flag(me, 31.5);
    const mine = me.finished!;
    r.frame();
    r.run(SETTLE_WAIT - 1);
    r.heading(a, mine - 20);
    r.heading(b, mine + 20);
    r.run(1.2);
    const s = screen(r);
    s.results.show();
    expect(page.body.classList.contains('results-mode')).toBe(true);
    const menu = s.menus[0];
    expect(menu.heading).toBe('ARRIVO · P2 / 4');
    expect(menu.sub).toBe('ANELLO · 3 GIRI · MEDIO');
    expect(menu.extra.map((e) => e.textContent)).toContain('PENALITÀ PER TAGLI DI PISTA: +100 S');
    expect(s.rows().map((row) => row.cells[0])).toEqual(['1', '2', '3', '4']);
    expect(s.rows().findIndex((row) => row.me)).toBe(1);
    expect(s.rows()[1].cells[1]).toBe('TU · TU');
    expect(s.rows()[1].cells[3]).toContain('(+100 S)');
    expect(s.rows()[1].cells[4]).toBe('0:31.500 ★');
    // a car that was heading beyond the player's time comes in inside it: the table is filled again, the player stays P2
    a.laps = 3; a.finished = mine - 21;
    b.laps = 3; b.finished = mine - 30;
    s.results.fill();
    expect(s.rows().findIndex((row) => row.me)).toBe(1);
    expect(s.rows()[0].cells[1]).toContain('ROSSI');
    expect(s.rows()[2].cells[1]).toContain('VERDI');
    expect(s.rows()[2].cells[3]).toContain('~'); // still the estimate it was called on, and marked as one
    expect(r.posOf(me, null)).toBe(3);
    expect(s.menus).toHaveLength(1);
  });

  it('a win reads VITTORIA; RIGIOCA starts the race again and hands the car back', () => {
    const r = race(1, 'facile');
    r.run(40);
    r.flag(r.racers[0]);
    r.frame();
    r.state.paused = true;
    const s = screen(r);
    s.results.show();
    const menu = s.menus[0];
    expect(menu.heading).toBe('VITTORIA');
    expect(menu.sub).toBe('ANELLO · 1 GIRO · FACILE');
    expect(menu.entries.map((e) => e.label())).toEqual(['RIGIOCA', 'MENU PRINCIPALE']); // nothing recorded to replay
    menu.entries[0].select();
    expect(s.control.calls).toEqual(['restart', 'backToDriving']);
    expect(r.state.paused).toBe(false);
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:false']);
    expect(s.overlay.closed).toBe(1);
  });

  it('the replay is offered when there is something to show', () => {
    const r = race(1);
    r.run(40);
    r.flag(r.racers[0]);
    r.frame();
    r.laps.replayBuf.length = 30;
    const s = screen(r);
    s.results.show();
    const entry = s.menus[0].entries.find((e) => e.label() === 'REPLAY ULTIMI 60 S')!;
    entry.select();
    expect(s.replays).toEqual(['recent']);
  });
});

describe('a championship round', () => {
  /** a two-round championship saved in the page's storage, and the race its first round is */
  function round() {
    const save = newChampionship({ id: 'primi-passi', level: 'medio', car: 'mini-cooper-s', driver: 'mumacher', seed: 5, rounds: [{ track: 'bahrain', laps: 3 }, { track: 'monza', laps: 2 }] });
    expect(saveChampionship(save)).toBe(true);
    const race = championshipRace(new URLSearchParams('campionato=1&pista=bahrain'));
    if (!race || race === 'gone') throw new Error('no round');
    return race;
  }
  function screen(r: ReturnType<typeof race>) {
    const menus: { heading: string; sub: string; extra: FakeElement[]; entries: { label: () => string; select: () => void }[] }[] = [];
    const overlay = { closeMenu() {}, showMenu: (heading: string, sub: string, extra: FakeElement[], entries: { label: () => string; select: () => void }[]) => { menus.push({ heading, sub, extra, entries }); } };
    const control = { calls: [] as string[], restart() { this.calls.push('restart'); }, backToDriving() {}, toMenu() { this.calls.push('toMenu'); } };
    const results = createResultsScreen({
      world: r.world, state: r.state, laps: r.laps as unknown as LapSession, overlay: overlay as never, control: control as never,
      audio: r.audio as never, flashQ: r.flashQ, startReplay: () => {}, analysis: { ready: false, open() {} },
    });
    const standings = () => menus[0].extra.find((e) => e.className.includes('standings'))!.children.slice(1).map((tr) => tr.children.map((td) => td.textContent));
    return { results, menus, control, standings, notes: () => menus[0].extra.map((e) => e.textContent) };
  }

  it('the order of arrival is entered when the place is settled, and again as the cars behind come in: the player\'s place does not move', () => {
    const champ = round();
    const r = race(3, 'medio', champ);
    r.run(300);
    const [me, a, b, c] = r.racers;
    r.flag(a);
    r.run(2);
    r.flag(me);
    r.frame();
    r.run(SETTLE_WAIT + 0.5);
    expect(r.state.finish!.settled).toBe(true);
    expect(champ.recorded).toBe(true);
    const saved = loadChampionship();
    if (saved.kind !== 'running') throw new Error(saved.kind);
    expect(saved.save.results).toHaveLength(1);
    expect(saved.save.results[0].slice(0, 2)).toEqual([a.driver.id, PLAYER]);
    // the two behind come in the other way round from where they were heading
    r.state.finish!.shown = true;
    const before = saved.save.results[0].slice(2);
    const [first, second] = before[0] === b.driver.id ? [c, b] : [b, c];
    r.flag(first);
    r.run(1.5);
    r.flag(second);
    r.run(1.5);
    const after = loadChampionship();
    if (after.kind !== 'running') throw new Error(after.kind);
    expect(after.save.results).toEqual([[a.driver.id, PLAYER, first.driver.id, second.driver.id]]);
    expect(champ.save.results).toEqual(after.save.results);
  });

  it('the results show the points of the round and the table, and the way on is the next round: there is no RIGIOCA', () => {
    const champ = round();
    const r = race(3, 'medio', champ);
    r.run(300);
    r.flag(r.racers[0]);
    r.frame();
    r.run(SETTLE_WAIT + 0.5);
    const s = screen(r);
    s.results.show();
    s.results.fill();
    expect(s.menus[0].sub).toBe('TROFEO PRIMI PASSI · ANELLO · 3 GIRI · MEDIO');
    expect(s.notes()).toContain('GARA 1 / 2: +10 PUNTI CAMPIONATO');
    const rows = s.standings();
    expect(rows[0]).toEqual(['1', 'TU · S. MUMACHER', '10 (+10)', '—']);
    expect(rows.map((row) => row[2])).toEqual(['10 (+10)', '6 (+6)', '3 (+3)', '1 (+1)']);
    expect(rows.map((row) => row[3])).toEqual(['—', '−4', '−7', '−9']);
    expect(s.menus[0].entries.map((e) => e.label())).toEqual(['PROSSIMA GARA: MONZA', 'MENU PRINCIPALE']);
    s.menus[0].entries[0].select();
    const q = new URLSearchParams(page.location.search);
    expect([q.get('pista'), q.get('campionato'), q.get('gara'), q.get('difficolta'), q.get('auto')]).toEqual(['monza', '2', '2', 'medio', 'mini-cooper-s']);
    expect(s.control.calls).toEqual([]);
  });

  it('a result the storage refused is not shown as entered: the round is still to drive', () => {
    const champ = round();
    const r = race(3, 'medio', champ);
    r.run(300);
    page.store.setItem = () => { throw new Error('full'); };
    r.flag(r.racers[0]);
    r.frame();
    r.run(SETTLE_WAIT + 0.5);
    expect(champ.recorded).toBe(false);
    const s = screen(r);
    s.results.show();
    s.results.fill();
    expect(s.notes()).toContain('RISULTATO NON SALVATO: LA GARA SARÀ DA RIFARE');
    expect(s.menus[0].entries[0].label()).toBe('CAMPIONATO');
    s.menus[0].entries[0].select();
    expect(page.location.href).toBe('/?schermata=campionato');
  });
});
