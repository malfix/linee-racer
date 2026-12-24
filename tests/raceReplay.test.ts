import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../src/i18n';
import { packLamps } from '../src/render/lightRules';
import { ReplayBuffer, type ReplayFrame } from '../src/replay';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { createReplay } from '../src/race/replayController';
import type { RaceState } from '../src/race/state';
import { fakeAudio, installPage, raceState, sayLog, type Page } from './helpers/racePage';

/**
 * The replay (src/race/replayController.ts) as a state machine: nothing on
 * screen → playing ⇄ frozen → back to where it was opened from (the pause
 * menu, or the results after the flag).
 */
const track = new Track(TRACK_ANELLO);

let page: Page;
beforeEach(() => { page = installPage(); setLang('it'); }); // Node has a navigator of its own, in English
afterEach(() => { vi.unstubAllGlobals(); });

/** `seconds` of a car going round at 40 m/s, as the frame loop records it; with `rivals`, their cars too */
function recording(seconds: number, from = 0, rivals = 0): ReplayBuffer {
  const buf = new ReplayBuffer(120);
  for (let t = from; t <= from + seconds + 1e-9; t += 1 / 60) {
    if (!buf.due(t)) continue;
    const smp = track.samples[track.indexAtS((40 * t) % track.length)];
    const f: ReplayFrame = {
      t, x: smp.x, y: 0.3, z: smp.z, h: 0.5, p: 0, r: 0, steer: 0, wheel: 0, rpm: 4000 + t, throttle: 0.5, gear: 3, shifting: false, speed: 40, slip: 0,
      others: rivals ? Array.from({ length: rivals }, (_, k) => [smp.x + 5 * (k + 1), 0.3, smp.z, 0.1 * (k + 1), 0, 0]).flat() : undefined,
      // the player brakes in the first second, the second rival from then on
      lamps: rivals ? packLamps(t - from < 1, false, [false, t - from >= 1]) : undefined,
    };
    buf.push(f);
  }
  return buf;
}

function replayOf(opts: { state?: RaceState; lap?: ReplayBuffer | null; recent?: ReplayBuffer; rivals?: number } = {}) {
  const state = opts.state ?? raceState({ paused: true });
  const calls: string[] = [];
  const keys = { pressed: new Set<string>(), down: new Set<string>() };
  const input = {
    consume: (code: string) => keys.pressed.delete(code),
    isDown: (code: string) => keys.down.has(code),
    drain: () => { calls.push('input.drain'); keys.pressed.clear(); },
  };
  const audio = { ...fakeAudio(), updates: [] as { rpm: number }[] };
  audio.update = ((s: { rpm: number }) => { audio.updates.push(s); }) as never;
  const said = sayLog();
  const captions: (string | null)[] = [];
  const poses: { x: number }[] = [];
  const carModel = { lamps: { set: (on: boolean) => { brakeLit[0].push(on); } }, updatePose: (f: { x: number }) => { poses.push(f); }, update: () => { calls.push('carModel.live'); } };
  const rivalPoses: { x: number; h: number }[][] = Array.from({ length: opts.rivals ?? 0 }, () => []);
  /** the brake lights each model was told to show, frame by frame: the player's, then the rivals' */
  const brakeLit: boolean[][] = [[], ...rivalPoses.map(() => [])];
  state.rivalCars = rivalPoses.map((seen, k) => ({ r: { car: { id: k } }, m: { lamps: { set: (on: boolean) => { brakeLit[k + 1].push(on); } }, updatePose: (f: { x: number; h: number }) => { seen.push(f); }, update: () => { calls.push(`rival${k}.live`); } } })) as never;
  const ghost = { model: { root: { visible: true } } };
  const rival = { model: { root: { visible: true } } };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const laps = { lastLapClip: opts.lap ?? null, replayBuf: opts.recent ?? recording(0) };
  const replay = createReplay({
    world: { track, car: { p: { wheelRadius: 0.3 } }, carModel, particles: { clear: () => { calls.push('particles.clear'); } } } as never, stage: { camera } as never, state,
    laps: laps as never, ghosts: { ghostView: ghost, rivalView: rival } as never,
    overlay: { closeMenu: () => { calls.push('closeMenu'); } } as never, audio: audio as never, input: input as never,
    hud: { setReplayInfo: (text: string | null) => { captions.push(text); } } as never,
    chase: { snap: () => { calls.push('chase.snap'); } } as never, say: said.say,
    pause: () => { calls.push('pause'); state.paused = true; },
    showResults: () => { calls.push('showResults'); },
  });
  return {
    replay, state, calls, keys, audio, said, captions, poses, rivalPoses, brakeLit, ghost, rival, camera,
    press(code: string) { keys.pressed.add(code); },
    /** seconds of replay frames at 60 Hz */
    run(seconds: number) { for (let k = 0; k < Math.round(seconds * 60); k++) replay.frame(1 / 60); },
    caption: () => captions[captions.length - 1] ?? '',
    /** seconds into the clip, as the caption shows them */
    clock() { const m = /REPLAY\s+(\d+):(\d\d\.\d)/.exec(this.caption())!; return Number(m[1]) * 60 + Number(m[2]); },
  };
}

describe('opening a replay', () => {
  it('with nothing recorded it says so and nothing changes', () => {
    const r = replayOf({ recent: recording(0.5) });
    r.replay.start('recent');
    r.replay.start('lap');
    expect(r.said.texts).toEqual(['niente da rivedere', 'niente da rivedere']);
    expect(r.replay.active).toBe(false);
    expect(r.calls).toEqual([]);
    expect(page.body.classList.contains('replay-mode')).toBe(false);
  });

  it('it takes the screen: menu closed, ghosts hidden, the rivals\' engines silent, the sound running, old presses forgotten', () => {
    const r = replayOf({ recent: recording(20) });
    page.body.classList.add('results-mode');
    r.press('Escape'); // the press that chose the entry
    r.replay.start('recent');
    expect(r.replay.active).toBe(true);
    expect(r.replay.playing).toBe(true);
    // (the smoke hanging where the cars were when it was asked for is not part of it)
    expect(r.calls).toEqual(['closeMenu', 'particles.clear', 'input.drain']);
    expect(page.body.classList.contains('replay-mode')).toBe(true);
    expect(page.body.classList.contains('results-mode')).toBe(false);
    expect(r.ghost.model.root.visible).toBe(false);
    expect(r.rival.model.root.visible).toBe(false);
    expect(r.audio.calls).toEqual(['silenceRivals', 'suspend:false']);
    r.run(0.1);
    expect(r.replay.active).toBe(true); // the drained Escape did not close it at once
  });

  it('the last minute is the last 60 s of what was driven; the lap is the whole lap, however long', () => {
    const recent = replayOf({ recent: recording(100) });
    recent.replay.start('recent');
    recent.run(0.05);
    const from = track.samples[track.indexAtS((40 * 40) % track.length)]; // where the car was 60 s before the end
    expect(Math.hypot(recent.poses[0].x - from.x, (recent.poses[0] as unknown as { z: number }).z - from.z)).toBeLessThan(2);
    const lap = replayOf({ lap: recording(80, 200), recent: recording(5) });
    lap.replay.start('lap');
    lap.run(70);
    expect(lap.clock()).toBeCloseTo(70, 0); // past the minute: not cut to 60 s
  });
});

describe('a replay playing', () => {
  it('time runs, the car is posed from the recording and the engine is heard as it was', () => {
    const r = replayOf({ recent: recording(20) });
    r.replay.start('recent');
    r.run(2);
    expect(r.clock()).toBeCloseTo(2, 1);
    expect(r.poses.length).toBe(120);
    expect(r.audio.updates.slice(-1)[0].rpm).toBeCloseTo(4002, 0);
    expect(r.caption()).toContain('144 KM/H');
    expect(r.caption()).toContain('TV');
  });

  it('the other cars of the race are where they were at that moment', () => {
    const r = replayOf({ recent: recording(20, 0, 2), rivals: 2 });
    r.replay.start('recent');
    r.run(0.5);
    expect(r.rivalPoses[0].length).toBe(30);
    expect(r.rivalPoses[0][0].x).toBeCloseTo(r.poses[0].x + 5, 6);
    expect(r.rivalPoses[1][0].x).toBeCloseTo(r.poses[0].x + 10, 6);
    expect(r.rivalPoses[1][0].h).toBeCloseTo(0.2, 6);
  });

  it('the brake lights are the ones recorded, for every car; a clip without them shows them off', () => {
    const r = replayOf({ recent: recording(20, 0, 2), rivals: 2 });
    r.replay.start('recent');
    r.run(2);
    const [player, first, second] = r.brakeLit;
    expect(player[10]).toBe(true);
    expect(player[player.length - 1]).toBe(false);
    expect(first.every((on) => !on)).toBe(true);
    expect(second[10]).toBe(false);
    expect(second[second.length - 1]).toBe(true);
    const old = replayOf({ recent: recording(20) });
    old.replay.start('recent');
    old.run(0.5);
    expect(old.brakeLit[0].every((on) => !on)).toBe(true);
  });

  it('C switches between the TV cameras and the chase view', () => {
    const r = replayOf({ recent: recording(20) });
    r.replay.start('recent');
    r.run(0.1);
    const tv = r.camera.position.clone();
    r.press('KeyC');
    r.run(1);
    expect(r.caption()).toContain('INSEGUIMENTO');
    expect(r.camera.position.distanceTo(tv)).toBeGreaterThan(1);
    r.press('KeyC');
    r.run(0.1);
    expect(r.caption()).toContain('TV');
  });

  it('▶ runs it four times as fast, ◀ back to the start and no further; at the end it starts again', () => {
    const r = replayOf({ recent: recording(20) });
    r.replay.start('recent');
    r.run(1);
    r.keys.down.add('ArrowRight');
    r.run(1);
    expect(r.clock()).toBeCloseTo(5, 1);
    r.keys.down.delete('ArrowRight');
    r.keys.down.add('ArrowLeft');
    r.run(3);
    expect(r.clock()).toBe(0);
    r.keys.down.delete('ArrowLeft');
    r.run(21);
    expect(r.clock()).toBeLessThan(2); // looped
    expect(r.replay.active).toBe(true);
  });
});

describe('a replay frozen with Space', () => {
  it('the picture and the clock stop and the engine note with them; Space again and both run', () => {
    const r = replayOf({ recent: recording(20) });
    r.replay.start('recent');
    r.run(1);
    r.press('Space');
    r.run(2);
    expect(r.replay.playing).toBe(false);
    expect(r.replay.active).toBe(true);
    expect(r.clock()).toBeCloseTo(1, 1);
    expect(r.caption()).toContain('❚❚');
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:true']);
    // frozen, the arrows still move it
    r.keys.down.add('ArrowRight');
    r.run(0.5);
    r.keys.down.delete('ArrowRight');
    expect(r.clock()).toBeCloseTo(3, 1);
    r.press('Space');
    r.run(1);
    expect(r.replay.playing).toBe(true);
    expect(r.clock()).toBeCloseTo(4, 1);
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:false']);
  });
});

describe('leaving a replay', () => {
  it('opened from the pause menu: back to the pause menu, with the live cars and camera', () => {
    const r = replayOf({ recent: recording(20), rivals: 1 });
    r.replay.start('recent');
    r.run(1);
    r.press('Escape');
    r.run(1 / 60);
    expect(r.replay.active).toBe(false);
    expect(r.replay.playing).toBe(false);
    expect(page.body.classList.contains('replay-mode')).toBe(false);
    expect(r.captions.slice(-1)).toEqual([null]);
    expect(r.calls.slice(-4)).toEqual(['carModel.live', 'rival0.live', 'chase.snap', 'pause']);
    expect(r.state.paused).toBe(true);
    expect(r.calls).not.toContain('showResults');
  });

  it('opened from the results: back to the results, never to a pause the race no longer has', () => {
    const state = raceState({ finish: { t: 20, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    const r = replayOf({ state, recent: recording(20) });
    r.replay.start('recent');
    r.run(1);
    r.replay.stop();
    expect(r.calls).toContain('showResults');
    expect(r.calls).not.toContain('pause');
    expect(r.state.paused).toBe(false);
  });

  it('left frozen from the results while the others still race: their race is heard again', () => {
    const state = raceState({ finish: { t: 20, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    const r = replayOf({ state, recent: recording(20) });
    r.replay.start('recent');
    r.run(1);
    r.press('Space');
    r.run(0.5);
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:true']);
    r.press('Escape');
    r.run(1 / 60);
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:false']);
  });

  it('left from the results once the world has stopped: it stays silent', () => {
    const state = raceState({ paused: true, finish: { t: 70, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    const r = replayOf({ state, recent: recording(20) });
    r.replay.start('recent');
    r.run(1);
    r.press('Escape');
    r.run(1 / 60);
    expect(r.audio.calls.slice(-1)).toEqual(['suspend:true']);
    expect(r.state.paused).toBe(true);
  });
});
