import type * as THREE from 'three';
import { Autopilot } from '../ai/autopilot';
import type { CarAudio } from '../audio';
import type { Input } from '../input';
import type { LapTimer } from './lapTimer';
import type { QualityLevel } from '../render/quality';
import type { Stage } from './stage';
import type { RaceState } from './state';
import type { World } from './world';

/**
 * Per-frame cost, read by the performance budget check (tools/perf.mjs) as
 * window.__lineePerf: draw counts of all render passes (bloom included) and
 * CPU time of the game logic and of the render call, last 600 driving frames.
 * The frames of the entrance, with the camera coming down from above the
 * whole circuit, are counted apart (`entrance`): they are not what a lap costs.
 */
export function installPerfMeter(renderer: THREE.WebGLRenderer) {
  renderer.info.autoReset = false;
  const perf = { logicMs: [] as number[], renderMs: [] as number[], dtMs: [] as number[], calls: 0, triangles: 0, lines: 0, entrance: { calls: 0, triangles: 0, lines: 0 } };
  (window as unknown as { __lineePerf?: typeof perf }).__lineePerf = perf;
  const keep = (a: number[], v: number) => { a.push(v); if (a.length > 600) a.shift(); };
  return {
    /** a driving frame was drawn: `tStart` and `tRender` are when its logic and its render call began; `entering`: with the camera still on its way down */
    record(tStart: number, tRender: number, dt: number, entering = false): void {
      const peaks = entering ? perf.entrance : perf;
      keep(perf.logicMs, tRender - tStart);
      keep(perf.renderMs, performance.now() - tRender);
      keep(perf.dtMs, dt * 1000);
      // peaks over the run: steadier than one frame (what is in view changes)
      peaks.calls = Math.max(peaks.calls, renderer.info.render.calls);
      peaks.triangles = Math.max(peaks.triangles, renderer.info.render.triangles);
      peaks.lines = Math.max(peaks.lines, renderer.info.render.lines);
    },
  };
}

/** window.__lineeDebug: what the browser tests (tools/*.mjs) read and drive */
export function installDebugHook(deps: { world: World; stage: Stage; state: RaceState; input: Input; timer: LapTimer; audio: CarAudio }): void {
  const { stage, state, input, timer, audio } = deps;
  const { car, track, sim, marks, carModel, models } = deps.world;
  (window as unknown as Record<string, unknown>).__lineeDebug = {
    car, track, sim, input, timer,
    get field() { return state.field; },
    get paused() { return state.paused; },
    get audio() { return audio.debug(); },
    /** look at the scene from a fixed point: [eye x, y, z, target x, y, z], or null for the game camera */
    set view(v: number[] | null) { state.debugView = v; },
    /**
     * The autopilot drives the player's car (a race to the flag in the browser tests): `true` at its
     * reference pace, a number at that share of the car's limit (0.55 is a tidy, unhurried driver: see src/opponents.ts).
     */
    set autodrive(on: boolean | number) {
      state.testPilot = on === false ? null : new Autopilot(track);
      if (state.testPilot && typeof on === 'number') state.testPilot.aggression = on;
    },
    /** the player's car is drawn whole (not from the bonnet, where the camera is inside it) */
    get carShown() { return carModel.shellVisible; },
    /** only the front of the player's car is drawn: what is seen of it from the bonnet */
    get frontShown() { return carModel.frontVisible; },
    /** how far off the road each wheel of the player's car is drawn (m): FL, FR, RL, RR */
    get gaps() { return [0, 1, 2, 3].map((i) => carModel.gap(i)); },
    /** how many cars are drawn as the stand-in of a drawing that has not arrived (src/render/standIn.ts) */
    get standIns() { return models.filter((m) => m.provisional).length; },
    /** simulate this many frames of a tenth of a second per drawn frame; 0 = the real clock */
    set warp(n: number) { state.debugWarp = n; },
    get finish() { return state.finish; },
    /** the tyre marks on the track (src/render/tyreMarks.ts): segments laid and kept, the bytes they hold; a test can lay its own */
    marks,
    /** what the renderer holds on the GPU (leak checks): geometries, textures, shader programs */
    get gpu() { return { ...stage.renderer.info.memory, programs: stage.renderer.info.programs?.length ?? 0 }; },
    /** the quality step being drawn; setting one draws at it (the automatic choice may move it again) */
    get quality() { return stage.quality; },
    set quality(q: QualityLevel) { stage.setQuality(q); },
  };
}
