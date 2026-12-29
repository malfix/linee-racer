import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/input';
import type { CarInput } from '../src/physics/car';
import { FlashQueue } from '../src/race/flashQueue';
import { createFrameLoop } from '../src/race/frameLoop';
import { createHotkeys } from '../src/race/hotkeys';
import { createOverlay } from '../src/race/overlay';
import type { RaceState } from '../src/race/state';
import type { ReplayFrame } from '../src/replay';
import { fakeAudio, installPage, raceState, sayLog, type Page } from './helpers/racePage';

/**
 * Who gets a key press: the driving frame (src/race/hotkeys.ts), the menu
 * drawn over the race (overlay.ts) or nobody. The frame loop (frameLoop.ts)
 * decides which kind of frame it is.
 */
let page: Page;
beforeEach(() => {
  page = installPage();
  vi.stubGlobal('window', { setInterval: () => 0, clearInterval: () => {} });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const IDLE: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

/** a session's loop with everything around it faked: what each frame did is in `log` */
function loop(over: Partial<RaceState> = {}) {
  const state = raceState(over);
  const log: string[] = [];
  const input = new Input();
  const said = sayLog();
  const audio = fakeAudio();
  const rumble = { stop: () => { log.push('rumble.stop'); } };
  const ctx = { lost: false };
  const stage = {
    renderer: { getContext: () => ({ isContextLost: () => ctx.lost }), info: { reset() {} } },
    composer: { render: () => { log.push('render'); } },
    sync() {}, setQuality() {}, setGlow: (on: boolean) => { log.push(`glow:${on}`); },
  };
  const steps: CarInput[] = [];
  /** what the replay buffer is given, once it asks for it */
  const recording = { on: false, frames: [] as ReplayFrame[] };
  const car = { x: 0, z: 0, manual: false, gear: 1, assists: { tc: true, abs: true }, p: { diff: 'aperto' }, assistSteer: (s: number) => s, shiftUp: () => true, shiftDown: () => true };
  const sim = { trackIndex: 7, onGrass: false, updateSurface() {}, step: (_dt: number, ctl: CarInput) => { steps.push(ctl); } };
  const world = { track: { closest: () => ({ s: 12 }) }, car, sim, refreshModels() {}, atmosphere: { frame() {} }, driver: {}, looks: null };
  const laps = {
    startLine: { step() {} }, sectorLines: [], replayBuf: { due: () => recording.on, push: (f: ReplayFrame) => { recording.frames.push(f); } },
    checkRecovery() {}, countDriving: () => { log.push('countDriving'); }, frame: () => { log.push('laps.frame'); },
    ghostTiming: () => ({ lapT: null, pose: null, rivalPose: null, delta: null, rivalDelta: null }),
  };
  const aids = { steerAssist: false, pedals: null, pedalsInUse() {}, aidAuto: { tc: true, abs: true }, tyreIndex: -1, tyreAt: () => ({ name: 'di serie' }) };
  const sound = { audio, rumble, music: null, frame: () => ({ hitNow: false, worstSlip: 0 }) };
  const overlay = { closeMenu: () => { log.push('closeMenu'); }, showMenu() {} };
  const replay = { active: false, playing: false, rate: 1, frame: () => { log.push('replay.frame'); } };
  const control = {
    resetToTrack: () => { log.push('resetToTrack'); }, nextTrack: () => { log.push('nextTrack'); },
    resume: () => { state.paused = false; input.read(0); input.drain(); state.handbrakeMuted = true; },
  };
  const hud = { toggleTelemetry: () => { log.push('telemetry'); } };
  const chase = { cycle: () => 'bassa' };
  const pause = () => { log.push('pause'); state.paused = true; };
  const hotkeys = createHotkeys({
    world: world as never, stage: stage as never, state, aids: aids as never, control: control as never,
    sound: sound as never, input, hud: hud as never, chase: chase as never, say: said.say, pause,
  });
  const race = { result: { ctl: null as CarInput | null, launchCtl: null as CarInput | null }, driven: [] as CarInput[] };
  const raf: ((now: number) => void)[] = [];
  vi.stubGlobal('requestAnimationFrame', (fn: (now: number) => void) => { raf.push(fn); return raf.length; });
  const tick = createFrameLoop({
    world: world as never, stage: stage as never, state, laps: laps as never, aids: aids as never, sound: sound as never,
    overlay: overlay as never, replay: replay as never, input, flashQ: new FlashQueue(() => {}, () => 0),
    autopilot: null, perf: { record: () => { log.push('perf') ; } }, autoQuality: null, hotkeys, pause,
    raceFrame: (_dt, driven) => { race.driven.push(driven); return { ctl: race.result.ctl ?? driven, launchCtl: race.result.launchCtl }; },
    draw: () => { log.push('draw'); },
  });
  let now = 1000;
  return {
    state, log, input, said, audio, ctx, steps, recording, car, sim, aids, replay, control, race, raf,
    /** one animation frame, `ms` after the last */
    frame(ms = 16) { now += ms; log.length = 0; steps.length = 0; tick(now); return [...log]; },
    start() { tick(now); log.length = 0; steps.length = 0; },
  };
}

describe('a driving frame', () => {
  it('reads the keys, steps the physics a millisecond at a time, times the lap and draws', () => {
    const l = loop();
    l.start();
    const did = l.frame(20.5);
    expect(l.steps).toHaveLength(20);
    expect(l.state.simTime).toBeCloseTo(0.02, 6);
    expect(l.state.trackHint).toBe(7);
    expect(did).toEqual(['countDriving', 'laps.frame', 'draw', 'render', 'perf']);
    expect(l.raf).toHaveLength(2); // each frame asks for the next
  });

  it('a long stall is not simulated in one go: a tenth of a second at most', () => {
    const l = loop();
    l.start();
    l.frame(3000);
    expect(l.steps.length).toBeGreaterThanOrEqual(99);
    expect(l.steps.length).toBeLessThanOrEqual(100);
  });

  it('records for the replay every car of the race, with its wheels and the road under them', () => {
    const l = loop();
    const driven = (steer: number, spin: number, road: number) => ({ x: 0, bodyY: road, z: 0, heading: 0, pitch: 0, roll: 0, steerAngle: steer, wheels: [0, 1, 2, 3].map((k) => ({ angle: spin + k, ground: road + k / 10 })) });
    Object.assign(l.car, driven(0.1, 10, 1));
    l.state.rivalCars = [driven(0.2, 20, 2), driven(0.3, 30, 3)].map((car) => ({ r: { car }, m: {} })) as never;
    l.recording.on = true;
    l.start();
    const f = l.recording.frames[0];
    expect(f).toMatchObject({ steer: 0.1, wheel: 12, othersWheels: [0.2, 22, 0.3, 32] });
    expect(f.others).toHaveLength(12);
    expect(f.ground).toEqual([1, 1.1, 1.2, 1.3, 2, 2.1, 2.2, 2.3, 3, 3.1, 3.2, 3.3]);
  });

  it('the first frame kept for the replay after the car was put somewhere says so, and only that one', () => {
    const l = loop();
    Object.assign(l.car, { x: 0, bodyY: 0, z: 0, heading: 0, pitch: 0, roll: 0, steerAngle: 0, wheels: [0, 1, 2, 3].map(() => ({ angle: 0, ground: 0 })) });
    l.start();
    l.state.placed = true;
    l.frame(); // (no frame is due yet)
    l.recording.on = true;
    l.frame();
    l.frame();
    expect(l.recording.frames.map((f) => !!f.put)).toEqual([true, false]);
  });

  it('hot keys act once per press', () => {
    const l = loop();
    l.start();
    page.key('KeyR');
    page.key('KeyR', 'keydown', true); // the key repeating while held
    expect(l.frame()).toContain('resetToTrack');
    expect(l.frame()).not.toContain('resetToTrack');
    page.key('KeyR', 'keyup');
    page.key('KeyF');
    l.frame();
    expect(l.state.ghostVisible).toBe(false);
    expect(l.said.texts).toEqual(['ghost off']);
    page.key('Digit1');
    l.frame();
    expect(l.car.assists.tc).toBe(false);
    expect(l.aids.aidAuto.tc).toBe(false); // the key takes the aid over from the automatic choice
    page.key('KeyE'); // no lever with the automatic gearbox
    l.frame();
    expect(l.said.texts).toEqual(['ghost off', 'TC off']);
  });

  it('Escape pauses, and the frame ends there: the car does not move on under the menu', () => {
    const l = loop();
    l.start();
    page.key('Escape');
    const did = l.frame();
    expect(did).toEqual(['pause']);
    expect(l.steps).toHaveLength(0);
  });

  it('the pedals pressed on the grid take effect at the very step the countdown ends', () => {
    const field = { player: { service: null }, started: false, left: 5, step() { if (--this.left === 0) this.started = true; } };
    const l = loop({ field: field as never });
    l.start();
    const grid: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
    const launch: CarInput = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };
    l.race.result = { ctl: grid, launchCtl: launch };
    l.frame(10);
    expect(l.steps.slice(0, 5)).toEqual([grid, grid, grid, grid, grid]);
    expect(l.steps.slice(5)).toEqual([launch, launch, launch, launch, launch]);
  });

  it('the handbrake held when the session resumes is ignored until it is let go', () => {
    const l = loop({ handbrakeMuted: true });
    page.key('Space'); // still down from the menu
    l.start();
    l.frame();
    expect(l.race.driven.slice(-1)[0].handbrake).toBe(0);
    expect(l.state.handbrakeMuted).toBe(true);
    page.key('Space', 'keyup');
    l.frame();
    expect(l.state.handbrakeMuted).toBe(false);
    page.key('Space');
    l.frame();
    expect(l.race.driven.slice(-1)[0].handbrake).toBe(1);
  });
});

describe('while the pause menu is open', () => {
  it('the frame only draws: no key reaches the driving, no physics, no lap timing', () => {
    const l = loop({ paused: true });
    l.start();
    page.key('KeyR');
    page.key('KeyN');
    page.key('Escape');
    expect(l.frame()).toEqual(['render']);
    expect(l.steps).toHaveLength(0);
    expect(l.state.simTime).toBe(0);
  });

  it('what was pressed under the menu does not fire when the session resumes', () => {
    const l = loop({ paused: true });
    l.start();
    page.key('KeyR');
    page.key('Enter');
    l.frame();
    l.control.resume();
    const did = l.frame();
    expect(did).not.toContain('resetToTrack');
    expect(did).toContain('draw');
  });
});

describe('a replay on screen', () => {
  it('the frame is the replay\'s: its own keys, no hot keys, no physics', () => {
    const l = loop();
    l.replay.active = true;
    l.start();
    page.key('KeyR');
    expect(l.frame()).toEqual(['replay.frame', 'render']);
    expect(l.steps).toHaveLength(0);
  });
});

describe('after the flag', () => {
  const FINISH = { t: 0, pos: 1, shown: false, refreshAt: 0, settled: true, called: null };

  it('the car is no longer the player\'s: no hot key acts, no pause, and the cool-down driver has the wheel', () => {
    const cool: CarInput = { throttle: 0.3, brake: 0, steer: 0.1, handbrake: 0 };
    const l = loop({ finish: { ...FINISH }, coolPilot: { drive: () => cool } as never });
    l.start();
    page.key('Escape');
    page.key('KeyR');
    page.key('KeyN');
    const did = l.frame();
    expect(did).toEqual(['draw', 'render', 'perf']); // the race runs on, nothing of the player's lap is timed
    expect(l.state.paused).toBe(false);
    expect(l.race.driven.slice(-1)[0]).toBe(cool);
  });

  it('the autopilot of the browser tests drives in its place only until the flag', () => {
    const test: CarInput = { ...IDLE, throttle: 0.9 };
    const cool: CarInput = { ...IDLE, throttle: 0.2 };
    const l = loop({ testPilot: { drive: () => test } as never });
    l.start();
    l.frame();
    expect(l.race.driven.slice(-1)[0]).toBe(test);
    l.state.finish = { ...FINISH };
    l.state.coolPilot = { drive: () => cool } as never;
    l.frame();
    expect(l.race.driven.slice(-1)[0]).toBe(cool);
  });
});

describe('when something goes wrong', () => {
  it('a lost graphics context pauses instead of driving on unseen, and draws nothing', () => {
    const l = loop();
    l.start();
    l.ctx.lost = true;
    expect(l.frame()).toEqual(['pause']);
    expect(l.frame()).toEqual(['pause']); // a resume meanwhile does not let the race run
    expect(l.steps).toHaveLength(0);
    l.ctx.lost = false;
    l.state.paused = false;
    expect(l.frame()).toContain('render');
  });

  it('a context that never comes back, like any error in a frame, stops the loop and says so', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const l = loop();
    l.start();
    l.ctx.lost = true;
    let frames = 0;
    while (!l.state.stopped && frames++ < 200) l.frame(100);
    expect(l.state.stopped).toBe(true);
    expect(frames).toBeGreaterThan(45); // waited for about five seconds first
    expect(l.audio.calls.slice(-1)).toEqual(['suspend:true']);
    expect(l.log).toEqual(expect.arrayContaining(['closeMenu', 'rumble.stop']));
    expect(page.byId('pause').textContent).toContain('WebGL');
    expect(errors).toHaveBeenCalled();
    // the frame that failed asked for no other: the loop is over
    expect(l.raf.length).toBe(frames);
  });
});

describe('the accelerated clock of the browser tests', () => {
  it('simulates several frames of a tenth of a second and draws one', () => {
    const l = loop({ debugWarp: 5 });
    l.start();
    const did = l.frame();
    expect(l.steps).toHaveLength(500);
    expect(did.filter((d) => d === 'render')).toHaveLength(1);
    expect(did.filter((d) => d === 'laps.frame')).toHaveLength(5);
    // back on the real clock the session goes on, without a jump
    l.state.debugWarp = 0;
    l.frame();
    l.frame(16);
    expect(l.steps.length).toBeGreaterThanOrEqual(15);
    expect(l.steps.length).toBeLessThanOrEqual(17);
  });
});

describe('the menu over the race', () => {
  function menu() {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
    const actions: string[] = [];
    const overlay = createOverlay({ onAction: (kind) => { actions.push(kind); } });
    const chosen: string[] = [];
    let camera = 0;
    const show = () => overlay.showMenu('PAUSA', '<b>MONZA</b>', [], [
      { label: () => 'RIPRENDI', select: () => { chosen.push('resume'); } },
      { label: () => `CAMERA: ${camera}`, select: () => { camera++; chosen.push('camera'); }, stay: true },
    ], 'ESC RIPRENDI', () => { chosen.push('back'); });
    const el = page.byId('pause');
    /** past the moment in which the press that opened the menu could still be read as a choice */
    const settle = () => { vi.advanceTimersByTime(250); };
    return { overlay, show, chosen, actions, el, settle };
  }

  it('shows its texts as text and takes the keys once it is open', () => {
    const m = menu();
    m.show();
    expect(m.el.style.display).toBe('flex');
    expect(m.el.textContent).toContain('<b>MONZA</b>'); // a name is never markup
    m.settle();
    page.key('ArrowDown');
    page.key('Enter');
    expect(m.chosen).toEqual(['camera']);
    vi.advanceTimersByTime(60);
    expect(m.el.byClass('item')[1].textContent).toBe('CAMERA: 1'); // a toggle stays and shows its new value
    page.key('Escape');
    expect(m.chosen).toEqual(['camera', 'back']);
    expect(m.actions).toEqual(['move', 'select', 'back']);
  });

  it('the keys held when it opens (the throttle at the flag, Space, a key repeating) are not choices', () => {
    const m = menu();
    page.key('Space'); // the handbrake, held
    page.key('ArrowUp'); // the throttle, held
    m.show();
    m.settle();
    page.key('Space', 'keydown', true); // auto-repeat of the held key
    page.key('Enter'); // even a new key waits until the old ones are let go
    expect(m.chosen).toEqual([]);
    page.key('Space', 'keyup');
    page.key('Enter', 'keyup');
    page.key('Enter');
    expect(m.chosen).toEqual([]); // the throttle is still down
    page.key('ArrowUp', 'keyup');
    page.key('Enter', 'keyup');
    page.key('Enter');
    expect(m.chosen).toEqual(['resume']);
  });

  it('a held key pressed again counts as let go; losing the window forgets them all', () => {
    const m = menu();
    page.key('Space');
    m.show();
    m.settle();
    page.key('Space'); // a fresh press: it was released in between (the keyup was lost)
    page.key('Space', 'keyup');
    page.key('Space');
    expect(m.chosen).toEqual(['resume']);
    const n = menu();
    page.key('ArrowUp');
    n.show();
    n.settle();
    page.win.fire('blur');
    page.key('Enter');
    expect(n.chosen).toEqual(['resume']);
  });

  it('closed, it takes no key', () => {
    const m = menu();
    m.show();
    m.settle();
    m.overlay.closeMenu();
    expect(m.el.style.display).toBe('none');
    page.key('Enter');
    page.key('Escape');
    expect(m.chosen).toEqual([]);
  });
});
