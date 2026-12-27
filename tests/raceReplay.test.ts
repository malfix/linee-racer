import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../src/i18n';
import { ABOVE, AboveCamera } from '../src/render/aboveCamera';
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
      othersWheels: rivals ? Array.from({ length: rivals }, (_, k) => [0.1 * (k + 1), t * 100]).flat() : undefined,
      ground: Array.from({ length: 4 * (rivals + 1) }, (_, i) => i + t),
      // the player brakes in the first second, the second rival from then on
      lamps: rivals ? packLamps(t - from < 1, false, [false, t - from >= 1]) : undefined,
    };
    buf.push(f);
  }
  return buf;
}

/** what a model is told by the replay */
interface Posed { x: number; h: number; steer?: number; wheel?: number; ground?: number[] }

function replayOf(opts: { state?: RaceState; lap?: ReplayBuffer | null; recent?: ReplayBuffer; rivals?: number; bonnet?: boolean } = {}) {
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
  /** the player's car as it is drawn: in the bonnet view the driving frame has hidden it */
  const shown = { car: !opts.bonnet };
  const carModel = {
    lamps: { set: (on: boolean) => { brakeLit[0].push(on); } }, updatePose: (f: { x: number }) => { poses.push(f); }, update: () => { calls.push('carModel.live'); },
    setShellVisible: (on: boolean) => { shown.car = on; },
  };
  let cuts = 0;
  const rivalPoses: Posed[][] = Array.from({ length: opts.rivals ?? 0 }, () => []);
  /** the brake lights each model was told to show, frame by frame: the player's, then the rivals' */
  const brakeLit: boolean[][] = [[], ...rivalPoses.map(() => [])];
  state.rivalCars = rivalPoses.map((seen, k) => ({ r: { car: { id: k, gear: 1 } }, m: { lamps: { set: (on: boolean) => { brakeLit[k + 1].push(on); } }, updatePose: (f: Posed) => { seen.push(f); }, update: () => { calls.push(`rival${k}.live`); } } })) as never;
  const ghost = { model: { root: { visible: true } } };
  const rival = { model: { root: { visible: true } } };
  const aboveView = { frame: (_on: boolean) => {} };
  const chase = { inside: !!opts.bonnet, above: false, north: false, overhead: null as AboveCamera | null, snap: () => { calls.push('chase.snap'); } };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const laps = { lastLapClip: opts.lap ?? null, replayBuf: opts.recent ?? recording(0) };
  const replay = createReplay({
    world: { track, car: { p: { wheelRadius: 0.3 } }, carModel, particles: { clear: () => { calls.push('particles.clear'); } }, atmosphere: { cut: () => { cuts++; } }, aboveView } as never, stage: { camera } as never, state,
    laps: laps as never, ghosts: { ghostView: ghost, rivalView: rival } as never,
    overlay: { closeMenu: () => { calls.push('closeMenu'); } } as never, audio: audio as never, input: input as never,
    hud: { setReplayInfo: (text: string | null) => { captions.push(text); } } as never,
    chase: chase as never, say: said.say,
    pause: () => { calls.push('pause'); state.paused = true; },
    showResults: () => { calls.push('showResults'); },
  });
  return {
    replay, state, calls, keys, audio, said, captions, poses, rivalPoses, brakeLit, ghost, rival, camera, shown, chase,
    /** how many times the air was cleared */
    get cuts() { return cuts; },
    /** the player drives from high above; `seen` hears whether the scene is dressed for it */
    dress(seen: (on: boolean) => void) {
      vi.stubGlobal('innerHeight', 720);
      chase.above = true;
      chase.overhead = new AboveCamera();
      aboveView.frame = seen;
    },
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

  it('the wheels of the other cars turn and steer as they did, and every wheel stands on its own bit of road', () => {
    const r = replayOf({ recent: recording(20, 0, 2), rivals: 2 });
    r.replay.start('recent');
    r.run(2);
    const [first, second] = r.rivalPoses.map((seen) => seen[seen.length - 1]);
    expect(first.steer).toBeCloseTo(0.1, 6);
    expect(second.steer).toBeCloseTo(0.2, 6);
    expect(second.wheel).toBeCloseTo(200, 3);
    const stands = (p: unknown, from: number) => {
      const { ground } = p as Posed;
      expect(ground).toHaveLength(4);
      ground!.forEach((y, i) => { expect(y).toBeCloseTo(from + i + 2, 6); });
    };
    stands(r.poses[r.poses.length - 1], 0);
    stands(first, 4);
    stands(second, 8);
  });

  it('the chase view is behind the car from its first frame, and again when the clip starts over', () => {
    const r = replayOf({ recent: recording(20) });
    const away = () => {
      const p = r.poses[r.poses.length - 1] as unknown as { x: number; z: number };
      return Math.hypot(r.camera.position.x - p.x, r.camera.position.z - p.z);
    };
    r.replay.start('recent');
    r.run(5);
    r.press('KeyC');
    r.run(1 / 60);
    const place = 8 + 40 / 6; // a little further back at speed
    expect(away()).toBeCloseTo(place, 3); // not on its way from wherever it was last
    r.run(14);
    while (r.clock() > 1) r.run(1 / 60);
    expect(away()).toBeCloseTo(place, 3);
  });

  it.each([['ArrowLeft', 'back'], ['ArrowRight', 'forwards']])('%s: wound %s, the chase view stays behind the car, as far as when it plays', (key) => {
    const r = replayOf({ recent: recording(20) });
    /** how far the car is in front of the camera, along the way the car points (m) */
    const ahead = () => {
      const p = r.poses[r.poses.length - 1] as unknown as { x: number; z: number; h: number };
      return (p.x - r.camera.position.x) * Math.sin(p.h) + (p.z - r.camera.position.z) * Math.cos(p.h);
    };
    r.replay.start('recent');
    r.run(10);
    r.press('KeyC');
    r.run(1);
    const playing = ahead();
    r.keys.down.add(key);
    for (let k = 0; k < 90; k++) {
      r.run(1 / 60);
      expect(Math.abs(ahead() - playing)).toBeLessThan(0.5);
    }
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

  it('for who drives from high above C has a third stop: that view, over the car, dressed and undressed with it', () => {
    const r = replayOf({ recent: recording(20) });
    const dressed: boolean[] = [];
    r.dress((on) => { dressed.push(on); });
    r.replay.start('recent');
    r.run(3);
    r.press('KeyC');
    r.run(0.1);
    expect(r.caption()).toContain('INSEGUIMENTO');
    r.press('KeyC');
    r.run(2);
    expect(r.caption()).toContain("DALL'ALTO");
    expect(dressed[dressed.length - 1]).toBe(true);
    const p = r.poses[r.poses.length - 1] as unknown as { x: number; y: number; z: number };
    expect(r.camera.position.y).toBeGreaterThan(50);
    // over the car: it is at its place on the screen, to the pixel, and nowhere else
    r.camera.updateMatrixWorld();
    const at = new THREE.Vector3(p.x, p.y, p.z).project(r.camera);
    expect(Math.abs(at.x) * 640).toBeLessThan(1);
    expect(Math.abs((at.y + 1) / 2 - ABOVE.place) * 720).toBeLessThan(1);
    expect(r.shown.car).toBe(true);
    r.press('KeyC');
    r.run(0.1);
    expect(r.caption()).toContain('TV');
    expect(dressed[dressed.length - 1]).toBe(false);
    r.press('Escape');
    r.run(1 / 60);
    expect(dressed[dressed.length - 1]).toBe(true); // back under the pause menu, seen from above as it was left
  });

  it('from high above the picture follows the way the car went, not its nose, and is cut where the car was put back', () => {
    // west at 30 m/s with the nose 40 degrees off the way; after 4 s back on the track 300 m away, facing north
    const buf = new ReplayBuffer(120), rest = { p: 0, r: 0, steer: 0, wheel: 0, rpm: 4000, throttle: 0.5, gear: 3, shifting: false, slip: 0 };
    for (let t = 0; t <= 8 + 1e-9; t += 1 / 30) buf.push(t < 4 ? { ...rest, t, x: 30 * t, y: 0.3, z: 0, h: Math.PI / 2 - 0.7, speed: 30 } : { ...rest, t, x: -180, y: 0.3, z: 0, h: 0, speed: 0, put: t - 1 / 30 < 4 });
    const r = replayOf({ recent: buf });
    r.dress(() => {});
    r.replay.start('recent');
    r.press('KeyC'); r.run(1 / 60);
    r.press('KeyC'); r.run(1);
    const way = () => r.chase.overhead!.direction;
    expect(way()).toBeCloseTo(Math.PI / 2, 2);
    r.run(3.2);
    expect(way()).toBeCloseTo(0, 6);
    r.chase.north = true;
    r.run(1 / 60);
    expect(way()).toBe(0);
    expect(r.chase.overhead!.north).toBe(true);
  });

  it.each([['played', null], ['wound', 'ArrowRight']] as const)('put back on the track in the middle of a clip (%s): one cut, to where it faces, seen from above and from behind', (_how, key) => {
    // back to front, slowly, and still, then on the track 30 m away the other way round, and off at once
    const buf = new ReplayBuffer(120), rest = { p: 0, r: 0, steer: 0, wheel: 0, rpm: 4000, throttle: 0.5, gear: 3, shifting: false, slip: 0 };
    for (let k = 0; k <= 240; k++) {
      const t = k / 30, u = Math.max(0, t - 4);
      buf.push(t < 4 ? { ...rest, t, x: 4 * Math.min(t, 3), y: 0.3, z: 0, h: -1.6, speed: t < 3 ? 4 : 0 } : { ...rest, t, x: 40 + 4 * u * u, y: 0.3, z: 0, h: Math.PI / 2, speed: 8 * u, put: k === 120 });
    }
    for (const above of [true, false]) {
      const r = replayOf({ recent: buf });
      r.dress(() => {});
      r.replay.start('recent');
      r.press('KeyC'); r.run(1 / 60);
      if (above) { r.press('KeyC'); r.run(1 / 60); }
      r.run(2);
      if (key) r.keys.down.add(key);
      const look = new THREE.Vector3(), seen: number[] = [], xs: number[] = [];
      while (r.clock() < 5.5 && seen.length < 400) {
        r.run(1 / 60);
        r.camera.getWorldDirection(look);
        seen.push(above ? r.chase.overhead!.direction : Math.atan2(look.x, look.z));
        xs.push(r.poses[r.poses.length - 1].x);
      }
      const turned = seen.slice(1).map((a, i) => Math.abs(Math.atan2(Math.sin(a - seen[i]), Math.cos(a - seen[i]))));
      expect(turned.filter((a) => a > 0.05), above ? 'above' : 'behind').toHaveLength(1);
      expect(seen[turned.findIndex((a) => a > 0.05) + 1]).toBeCloseTo(Math.PI / 2, 3);
      // the car is drawn at one place or at the other, never between them
      expect(xs.filter((x) => x > 12.01 && x < 40)).toEqual([]);
    }
  });

  it('a very hard hit is not taken for the car put back: the height does not drop at once', () => {
    const buf = new ReplayBuffer(120), rest = { p: 0, r: 0, steer: 0, wheel: 0, rpm: 4000, throttle: 0.5, gear: 3, shifting: false, slip: 0 };
    for (let k = 0; k <= 180; k++) {
      const t = k / 30; // (and it spins the car by a radian and a half between two frames)
      buf.push({ ...rest, t, x: t < 3 ? 68 * t : 204 + 12 * (t - 3), y: 0.3, z: 0, h: t < 3 ? Math.PI / 2 : 3, speed: t < 3 ? 68 : 12 });
    }
    const r = replayOf({ recent: buf });
    r.dress(() => {});
    r.replay.start('recent');
    r.press('KeyC'); r.run(1 / 60);
    r.press('KeyC'); r.run(2.5);
    let high = r.chase.overhead!.altitude, way = r.chase.overhead!.direction;
    for (let k = 0; k < 60; k++) {
      r.run(1 / 60);
      expect(Math.abs(r.chase.overhead!.altitude - high)).toBeLessThan(3);
      expect(Math.abs(r.chase.overhead!.direction - way)).toBeLessThan(0.02);
      high = r.chase.overhead!.altitude; way = r.chase.overhead!.direction;
    }
  });

  it('the caption tells which of the two views from above it is', () => {
    const r = replayOf({ recent: recording(20) });
    r.dress(() => {});
    r.replay.start('recent');
    r.press('KeyC'); r.run(1 / 60);
    r.press('KeyC'); r.run(1 / 60);
    expect(r.caption()).not.toContain('NORD');
    r.chase.north = true;
    r.run(1 / 60);
    expect(r.caption()).toContain("DALL'ALTO, NORD IN ALTO");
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

describe('a replay of a race driven from the bonnet', () => {
  it.each(['lap', 'recent'] as const)('%s: the car, hidden while driving, is shown to the TV and the chase camera, and hidden again on the way out', (what) => {
    const r = replayOf({ bonnet: true, recent: recording(20), lap: recording(20) });
    r.replay.start(what);
    r.run(1);
    expect(r.shown.car).toBe(true);
    r.press('KeyC');
    r.run(1);
    expect(r.shown.car).toBe(true);
    r.press('Escape');
    r.run(1 / 60);
    // at once: the pause menu is on screen, and no driving frame comes to hide it
    expect(r.state.paused).toBe(true);
    expect(r.shown.car).toBe(false);
  });

  it('from the results of a race the same', () => {
    const state = raceState({ paused: true, finish: { t: 70, pos: 1, shown: true, refreshAt: 0, settled: true, called: null } });
    const r = replayOf({ state, bonnet: true, recent: recording(20) });
    r.replay.start('recent');
    expect(r.shown.car).toBe(true);
    r.replay.stop();
    expect(r.shown.car).toBe(false);
  });

  it('a camera changed in the pause menu counts: out of the bonnet the car is left on show, into it it is hidden', () => {
    const out = replayOf({ bonnet: true, recent: recording(20) });
    out.chase.inside = false;
    out.replay.start('recent');
    out.replay.stop();
    expect(out.shown.car).toBe(true);
    const into = replayOf({ recent: recording(20) });
    into.chase.inside = true;
    into.replay.start('recent');
    into.replay.stop();
    expect(into.shown.car).toBe(false);
  });

  it('a replay with nothing to show leaves the car hidden', () => {
    const r = replayOf({ bonnet: true, recent: recording(0.5) });
    r.replay.start('recent');
    expect(r.shown.car).toBe(false);
  });
});

describe('leaving a replay', () => {
  it('the picture under the menu is the live one again: ghosts, lamps, the air, the camera of the entrance', () => {
    const steps: number[] = [];
    // when the pause came the player and the second rival were braking, the first was not
    const state = raceState({ paused: true, lampBits: packLamps(true, false, [false, true]), intro: (dt) => { steps.push(dt); return true; } });
    const r = replayOf({ state, recent: recording(20, 0, 2), rivals: 2 });
    r.rival.model.root.visible = false; // no rival ghost on this lap
    r.replay.start('recent');
    expect(r.cuts).toBe(1);
    r.run(1.5); // here the second rival alone brakes
    expect(r.brakeLit.map((seen) => seen[seen.length - 1])).toEqual([false, false, true]);
    r.press('Escape');
    r.run(1 / 60);
    expect(r.ghost.model.root.visible).toBe(true);
    expect(r.rival.model.root.visible).toBe(false);
    expect(r.brakeLit.map((seen) => seen[seen.length - 1])).toEqual([true, false, true]);
    expect(r.cuts).toBe(2);
    expect(steps).toEqual([0]);
    expect(state.intro).not.toBeNull();
  });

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
