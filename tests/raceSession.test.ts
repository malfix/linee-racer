import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carById } from '../src/realCars/catalogue';
import { driverById } from '../src/drivers';
import { COUNTDOWN, RaceField } from '../src/opponents';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { allTracks } from '../src/tracks';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { installAutoPause } from '../src/race/autoPause';
import { FlashQueue } from '../src/race/flashQueue';
import type { LapSession } from '../src/race/lapSession';
import { LapTimer } from '../src/race/lapTimer';
import { createPauseMenu } from '../src/race/pauseMenu';
import { createRaceFlow } from '../src/race/raceFlow';
import { createSessionControl } from '../src/race/sessionControl';
import type { RaceState } from '../src/race/state';
import type { World } from '../src/race/world';
import { Emitter, fakeAudio, installPage, raceState, sayLog, type Page } from './helpers/racePage';

/** which pad the game was last driven with: the real rule is in src/gamepad.ts, here the test decides */
const pads = vi.hoisted(() => ({ active: true }));
vi.mock('../src/gamepad', async (original) => ({
  ...(await original<typeof import('../src/gamepad')>()),
  wasActivePad: () => pads.active,
}));

/**
 * The ways a session is steered from outside the driving
 * (src/race/sessionControl.ts, pauseMenu.ts, autoPause.ts): resume, restart,
 * back on track, the pause that leaving the game causes.
 */
const track = new Track(TRACK_ANELLO);

let page: Page;
beforeEach(() => { page = installPage(); pads.active = true; });
afterEach(() => { vi.unstubAllGlobals(); });

function control(opts: { state?: RaceState; gearbox?: 'manuale' | 'automatico' } = {}) {
  const state = opts.state ?? raceState();
  const car = new Car(carById('ferrari-f2004').params);
  const sim = new Sim(car, track);
  const calls: string[] = [];
  const log = (name: string) => () => { calls.push(name); };
  const said = sayLog();
  const audio = fakeAudio();
  const timer = new LapTimer(track.length);
  const laps = { restart: log('laps.restart'), persistStats: log('persistStats'), timer, sectors: { invalidate: log('sectors.invalidate') } };
  const overlay = { closeMenu: log('closeMenu'), showMenu: vi.fn() };
  const input = { read: (dt: number) => { calls.push(`input.read:${dt}`); }, drain: log('input.drain') };
  const flashQ = new FlashQueue(() => {}, () => 0);
  const hud = { clearCountdown: log('clearCountdown'), showControls: log('showControls') };
  const chase = { snap: log('chase.snap'), cycle: log('chase.cycle'), preset: 0 };
  const placed: number[] = [];
  const placeOnTrack = (s: number) => {
    placed.push(s);
    const i = track.indexAtS(s);
    car.reset(track.samples[i].x, track.samples[i].z, track.headingAt(i));
    state.trackHint = i;
  };
  const params = new URLSearchParams('pista=monza&auto=mini-cooper-s');
  const world = {
    track, trackKey: 'monza', trackEntry: { name: 'Monza' }, car, sim, traces: { moved: log('traces.moved') }, idealLine: { mode: 'off' },
    setup: { gearbox: opts.gearbox ?? 'automatico' },
  } as unknown as World;
  const ctl = createSessionControl({
    world, state, params, laps: laps as unknown as LapSession, overlay: overlay as never, input: input as never,
    audio: audio as never, chase: chase as never, flashQ, hud: hud as never, say: said.say, placeOnTrack, startS: track.length - 40,
  });
  return { ctl, state, car, sim, calls, said, audio, timer, laps, overlay, flashQ, hud, chase, placed, params, world };
}

describe('resume', () => {
  it('the session runs again, the menu is gone, and the press that chose it is not a driving input', () => {
    const c = control({ state: raceState({ paused: true }) });
    c.ctl.resume();
    expect(c.state.paused).toBe(false);
    expect(c.audio.calls).toEqual(['suspend:false']);
    expect(c.calls).toEqual(['closeMenu', 'input.read:0', 'input.drain']);
    // the Space or A that confirmed must not pull the handbrake
    expect(c.state.handbrakeMuted).toBe(true);
  });
});

describe('restart in practice', () => {
  it('the car goes back to where the session starts and everything of the session is forgotten', () => {
    const c = control();
    c.flashQ.push('giro migliore 1:00.00');
    c.ctl.restart();
    expect(c.placed).toEqual([track.length - 40]);
    expect(c.calls).toEqual(expect.arrayContaining(['traces.moved', 'laps.restart', 'clearCountdown']));
    expect(c.audio.calls).toContain('silenceRivals');
    expect(c.flashQ.busy).toBe(false);
  });
});

describe('back on the track', () => {
  it('the car is put on the road where it left it, the tyres keep their temperature, the lap is void', () => {
    const c = control();
    const i = track.indexAtS(300);
    const smp = track.samples[i];
    c.car.reset(smp.x + smp.nx * 30, smp.z + smp.nz * 30, 1);
    c.state.trackHint = i;
    c.car.wheels.forEach((w, k) => { w.temp = 70 + k; });
    c.timer.begin(0);
    expect(c.timer.clean).toBe(true);
    c.ctl.resetToTrack();
    expect(c.placed).toHaveLength(1);
    expect(c.placed[0]).toBeCloseTo(smp.s, 0);
    expect(c.car.wheels.map((w) => w.temp)).toEqual([70, 71, 72, 73]);
    expect(c.said.texts).toEqual(['giro non valido']);
    expect(c.timer.voided).toBe(true);
    expect(c.calls).toContain('sectors.invalidate');
    // again on a lap that is already void: nothing more to say
    c.ctl.resetToTrack();
    expect(c.said.texts).toEqual(['giro non valido']);
  });

  it('before the first crossing there is no lap to void', () => {
    const c = control();
    c.state.trackHint = track.indexAtS(300);
    c.ctl.resetToTrack();
    expect(c.said.texts).toEqual([]);
    expect(c.placed).toHaveLength(1);
  });

  it('on the grid, with the countdown running, there is nowhere to go back to', () => {
    const c = control({ state: raceState({ field: { started: false } as never }) });
    c.ctl.resetToTrack();
    expect(c.placed).toEqual([]);
    expect(c.said.texts).toEqual([]);
  });
});

describe('leaving the session', () => {
  it('the menu and the next track save what was driven first', () => {
    const c = control();
    c.ctl.toMenu();
    expect(c.calls).toEqual(['persistStats']);
    expect(page.location.href).toBe('/');
    const d = control();
    d.ctl.nextTrack();
    expect(d.calls).toEqual(['persistStats']);
    const keys = allTracks().map((t) => t.key);
    const next = keys[(keys.indexOf('monza') + 1) % keys.length];
    expect(new URLSearchParams(page.location.search).get('pista')).toBe(next);
    expect(new URLSearchParams(page.location.search).get('auto')).toBe('mini-cooper-s');
  });
});

describe('restart in the middle of a race', () => {
  it('everybody is back on the grid with the countdown to run, and nothing of the race or of its flag is left', () => {
    const c = control({ gearbox: 'manuale' });
    const { state, car, sim } = c;
    const field = new RaceField(track, { car, sim, entry: carById('ferrari-f2004'), driver: driverById('nauda') }, 3, 2, undefined, 'medio');
    state.field = field;
    const models = field.racers.slice(1).map((r) => ({ r, m: { seen: [] as unknown[], update(carOf: unknown) { this.seen.push(carOf); } } }));
    state.rivalCars = models as never;
    const shown: string[] = [];
    let now = 0;
    const flashQ = new FlashQueue((text) => { if (shown[shown.length - 1] !== text) shown.push(text); }, () => now);
    const raceFrame = createRaceFlow({
      world: c.world, state, laps: { stats: {}, session: {}, earn() {}, persistStats() {} } as never,
      results: { show() {}, fill() {} } as never, sound: { audio: c.audio, rumble: { stop() {} } } as never, flashQ, say: () => {},
    });
    const run = (seconds: number) => {
      for (let f = 0; f < seconds * 20; f++) {
        now += 50;
        raceFrame(0.05, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, state.finish !== null);
        for (let k = 0; k < 50; k++) state.field!.step(1 / 1000);
      }
    };
    run(COUNTDOWN + 4);
    expect(shown).toEqual(['3', '2', '1', 'via!']);
    expect(field.started).toBe(true);
    // as at the flag: the race over, the car handed to the cool-down driver, the results up
    state.finish = { t: 5, pos: 2, shown: true, refreshAt: 0, settled: true, called: null };
    state.coolPilot = {} as never;
    car.manual = false;
    page.body.classList.add('results-mode');
    sim.trackIndex = 3;

    c.ctl.restart();
    const fresh = state.field!;
    expect(fresh).not.toBe(field);
    expect(fresh.t).toBe(-COUNTDOWN);
    expect(fresh.player.car).toBe(car);
    expect(fresh.racers.map((r) => r.driver.id)).toEqual(field.racers.map((r) => r.driver.id));
    for (const r of fresh.racers) { expect(r.laps).toBe(0); expect(r.finished).toBeNull(); expect(r.penalty).toBe(0); expect(r.car.speed).toBe(0); }
    expect(state.finish).toBeNull();
    expect(state.coolPilot).toBeNull();
    expect(car.manual).toBe(true); // the gearbox is the player's again
    expect(page.body.classList.contains('results-mode')).toBe(false);
    expect(state.trackHint).toBe(fresh.player.hint);
    expect(sim.trackIndex).toBe(fresh.player.hint); // the physics looks for the car from the grid again
    // the models draw the new field's cars, not the ones of the race that was left
    models.forEach((rc, k) => { expect(rc.r).toBe(fresh.racers[k + 1]); expect(rc.m.seen).toEqual([fresh.racers[k + 1].car]); });
    expect(c.calls).toEqual(expect.arrayContaining(['traces.moved', 'laps.restart', 'clearCountdown', 'chase.snap']));
    expect(c.placed).toEqual([]); // the grid places the car, not the practice start

    // the countdown runs and is announced again
    shown.length = 0;
    run(COUNTDOWN + 1);
    expect(shown).toEqual(['3', '2', '1', 'via!']);
  });
});

describe('the pause menu', () => {
  function paused(state = raceState()) {
    const c = control({ state });
    const menus: { heading: string; entries: { label: () => string; select: () => void; stay?: boolean }[]; back?: () => void }[] = [];
    const overlay = {
      closeMenu: () => { c.calls.push('closeMenu'); },
      showMenu: (heading: string, _sub: string, _extra: unknown[], entries: { label: () => string; select: () => void }[], _hint: string, back?: () => void) => { menus.push({ heading, entries, back }); },
    };
    const rumble = { stops: 0, stop() { this.stops++; } };
    const replays: string[] = [];
    const laps = { progressNotes: () => [], lastLapClip: null as object | null, replayBuf: { length: 0 } };
    const pause = createPauseMenu({
      world: c.world, state, laps: laps as never, overlay: overlay as never, control: c.ctl,
      sound: { audio: c.audio, music: null, rumble } as never, chase: c.chase as never,
      touch: { visible: false } as never, hud: c.hud as never, startReplay: (what) => { replays.push(what); }, analysis: { ready: false, open() {} },
    });
    return { ...c, pause, menus, rumble, replays, laps, labels: () => menus[menus.length - 1].entries.map((e) => e.label()) };
  }

  it('pausing stops the sound and the vibration and opens the menu, once', () => {
    const p = paused();
    p.pause();
    p.pause();
    expect(p.state.paused).toBe(true);
    expect(p.audio.calls).toEqual(['suspend:true']);
    expect(p.rumble.stops).toBe(1);
    expect(p.menus).toHaveLength(1);
    expect(p.menus[0].heading).toBe('PAUSA');
    expect(p.labels()).toEqual(['RIPRENDI', 'RIMETTI IN PISTA', 'CAMERA: ALTA 40°', 'TRAIETTORIA IDEALE: OFF', 'COMANDI', 'RICOMINCIA', 'CAMBIA PISTA', 'MENU PRINCIPALE']);
  });

  it('there is no pause after the flag, nor once the session has stopped on an error', () => {
    const over = paused(raceState({ finish: { t: 0, pos: 1, shown: false, refreshAt: 0, settled: true, called: null } }));
    over.pause();
    const broken = paused(raceState({ stopped: true }));
    broken.pause();
    expect(over.menus).toHaveLength(0);
    expect(broken.menus).toHaveLength(0);
    expect(over.state.paused).toBe(false);
  });

  it('each replay is offered only when there is something to show', () => {
    const p = paused();
    p.laps.lastLapClip = {};
    p.laps.replayBuf.length = 30;
    p.pause();
    expect(p.labels()).toEqual(expect.arrayContaining(['REPLAY ULTIMO GIRO', 'REPLAY ULTIMI 60 S']));
    p.menus[0].entries.find((e) => e.label() === 'REPLAY ULTIMO GIRO')!.select();
    expect(p.replays).toEqual(['lap']);
  });

  it('RICOMINCIA restarts and resumes; Esc resumes; the camera entry stays in the menu', () => {
    const p = paused();
    p.pause();
    const entry = (label: string) => p.menus[0].entries.find((e) => e.label().startsWith(label))!;
    expect(entry('CAMERA').stay).toBe(true);
    entry('RICOMINCIA').select();
    expect(p.calls).toEqual(expect.arrayContaining(['laps.restart', 'closeMenu', 'input.drain']));
    expect(p.state.paused).toBe(false);
    p.pause();
    p.menus[1].back!();
    expect(p.state.paused).toBe(false);
    expect(p.audio.calls.slice(-1)).toEqual(['suspend:false']);
  });
});

describe('leaving the game pauses it', () => {
  function watched(over: Partial<RaceState> = {}, opts: { demo?: boolean } = {}) {
    const state = raceState(over);
    const audio = fakeAudio();
    const canvas = new Emitter();
    const replay = { active: false, playing: false };
    let pauses = 0;
    installAutoPause({
      state, audio: audio as never, canvas: canvas as never, demo: opts.demo ?? false,
      replayActive: () => replay.active, replayPlaying: () => replay.playing,
      pause: () => { pauses++; state.paused = true; audio.suspend(true); },
    });
    const hide = (hidden: boolean) => { page.doc.hidden = hidden; page.doc.fire('visibilitychange'); };
    return { state, audio, canvas, replay, hide, get pauses() { return pauses; } };
  }

  it('another tab while driving: paused, and still paused and silent on the way back', () => {
    const w = watched();
    w.hide(true);
    expect(w.pauses).toBe(1);
    w.hide(false);
    expect(w.pauses).toBe(1);
    expect(w.audio.calls).toEqual(['hidden:true', 'suspend:true', 'hidden:false']);
  });

  it('the window losing focus, the controller in hand unplugged, the graphics context lost: paused', () => {
    const blur = watched();
    page.win.fire('blur');
    expect(blur.pauses).toBe(1);
    const pad = watched({ lastSource: 'gamepad' });
    page.win.fire('gamepaddisconnected', { gamepad: { index: 0 } });
    expect(pad.pauses).toBe(1);
    const gl = watched();
    gl.canvas.fire('webglcontextlost');
    expect(gl.pauses).toBe(1);
  });

  it('a controller that was not the one driving, or unplugged while the keys drive, pauses nothing', () => {
    const keys = watched({ lastSource: 'tastiera' });
    page.win.fire('gamepaddisconnected', { gamepad: { index: 0 } });
    expect(keys.pauses).toBe(0);
    pads.active = false;
    const idle = watched({ lastSource: 'gamepad' });
    page.win.fire('gamepaddisconnected', { gamepad: { index: 1 } });
    expect(idle.pauses).toBe(0);
  });

  it('where there is nothing to pause (results, demo) a hidden page goes silent and comes back', () => {
    const over = watched({ finish: { t: 1, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    over.hide(true);
    page.win.fire('blur');
    expect(over.pauses).toBe(0);
    expect(over.audio.calls).toEqual(['hidden:true', 'suspend:true']);
    over.hide(false);
    expect(over.audio.calls.slice(-1)).toEqual(['suspend:false']);
    const demo = watched({}, { demo: true });
    demo.hide(true);
    demo.hide(false);
    expect(demo.pauses).toBe(0);
    expect(demo.audio.calls).toEqual(['hidden:true', 'suspend:true', 'hidden:false', 'suspend:false']);
  });

  it('results with the world already stopped stay silent when the tab comes back', () => {
    const over = watched({ paused: true, finish: { t: 70, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    over.hide(true);
    over.hide(false);
    expect(over.audio.calls).not.toContain('suspend:false');
  });

  it('a replay: running, its sound comes back with the tab; frozen with Space, it does not', () => {
    const w = watched();
    w.replay.active = true;
    w.replay.playing = true;
    w.hide(true);
    expect(w.pauses).toBe(0);
    w.hide(false);
    expect(w.audio.calls.slice(-1)).toEqual(['suspend:false']);
    w.replay.playing = false;
    w.hide(true);
    w.hide(false);
    expect(w.audio.calls.slice(-2)).toEqual(['suspend:true', 'hidden:false']);
  });

  it('a session stopped on an error is left alone', () => {
    const w = watched({ stopped: true });
    w.hide(true);
    page.win.fire('blur');
    w.canvas.fire('webglcontextlost');
    expect(w.pauses).toBe(0);
    expect(w.audio.calls).toEqual(['hidden:true']);
  });
});
