import * as THREE from 'three';
import type { Track } from '../track/track';
import { descent, outlinePath, PEN, SHOWN, TOP_FAR, TOP_FOV, topView, type TopView } from './entranceView';
import type { Stage } from './stage';

/**
 * The entrance of a race: what the player sees while the session is built
 * (src/race.ts builds it a few milliseconds at a time), in place of a still
 * loading mark and a picture that pops in.
 *
 *  1. the outline of the circuit, seen from above, and a pen that goes round
 *     it as the build goes on: the lap is complete when the race is ready
 *  2. under the pen the circuit itself, from the same point of view, as it is
 *     built: the road first, then the ground, the scenery, what stands beside
 *     the track
 *  3. when everything is there the camera comes down from the map and settles
 *     behind the car, while the countdown begins
 *
 * It costs the build no time: the pictures of the circuit are drawn between
 * two parts of it, only when the shaders are ready (compiled off the frame)
 * and no more often than the device draws them cheaply; the descent runs
 * under the countdown. With "reduce motion" asked of the system there is
 * neither pen nor descent: the outline, then a fade to the grid.
 */

const SVG = 'http://www.w3.org/2000/svg';
/** a picture of the circuit being built is drawn only when the last one took at most this share of the time since */
const DRAW_SHARE = 0.12;
/** ...and a picture that took longer than this (ms) counts as this: the circuit is never left undrawn for long */
const DRAW_MOST = 40;
/** the shaders are waited for at most this long (ms): a driver that never answers must not keep the race from starting */
const WARM_WAIT = 2500;
/** the page fades out in this time (ms): as the rule of #entrance in index.html */
const FADE = 500;

/** straight down, north up, east to the right */
const DOWN = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)),
);

/** does the player ask for less motion (the system setting) */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createEntrance(track: Track, name: string) {
  const still = reducedMotion();
  const box = document.createElement('div');
  box.id = 'entrance';
  if (still) box.className = 'still';
  const svg = document.createElementNS(SVG, 'svg');
  const line = (cls: string): SVGPathElement => {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('class', cls);
    svg.append(p);
    return p;
  };
  const lap = line('lap');
  const pen = line('pen');
  pen.setAttribute('pathLength', '1');
  const caption = document.createElement('div');
  caption.className = 'caption';
  // Italian; English in src/i18n/uiEn.ts (the parts of an "A · B" line are translated one by one)
  caption.textContent = `CARICAMENTO · ${name.trim().slice(0, 60).toUpperCase()}`;
  box.append(svg, caption);

  let view: TopView;
  const layout = (): void => {
    view = topView(track.samples, innerWidth, innerHeight);
    svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
    const d = outlinePath(track.samples, view);
    lap.setAttribute('d', d);
    pen.setAttribute('d', d);
  };
  layout();
  // the loading mark of index.html gives way to the outline
  document.body.classList.add('entering', 'booted');
  document.body.append(box);

  let stage: Stage | null = null;
  /** what a track still being built needs before it is drawn (the night) */
  let dress: () => void = () => {};
  /** the far plane of the game's camera, put back when the camera is down */
  let far = 0;
  /** the build is over: no more pictures from above */
  let over = false;
  let busy = false, wanted = false;
  let lastDraw = -Infinity, cost = 0;

  /** the game's camera, above the circuit */
  const aim = (): void => {
    if (!stage) return;
    const { camera } = stage;
    camera.fov = TOP_FOV;
    camera.far = Math.max(far, (view.y - view.ground) * TOP_FAR);
    camera.position.set(view.x, view.y, view.z);
    camera.quaternion.copy(DOWN);
    camera.updateProjectionMatrix();
  };

  const warm = (): Promise<unknown> => (stage
    ? Promise.race([stage.warm(), new Promise((done) => { setTimeout(done, WARM_WAIT); })])
    : Promise.resolve());

  /** draw the circuit from above as it is now, once its shaders are ready */
  const show = (): void => {
    if (still || !stage || over) return;
    if (performance.now() - lastDraw < cost / DRAW_SHARE) return;
    wanted = true;
    if (busy) return;
    busy = true;
    const s = stage;
    void (async () => {
      try {
        while (wanted && !over) {
          wanted = false;
          aim();
          dress();
          const w0 = performance.now();
          await warm();
          performance.measure('entrance:warm', { start: w0, end: performance.now() });
          if (over) break;
          const t0 = performance.now();
          s.sync();
          aim();
          s.composer.render();
          const first = lastDraw === -Infinity;
          lastDraw = performance.now();
          performance.measure('entrance:picture', { start: t0, end: lastDraw });
          // (the first picture pays for the shaders of the glow: not what the next ones will cost)
          cost = first ? 0 : Math.min(DRAW_MOST, lastDraw - t0);
        }
      } catch {
        // a picture of the build that could not be drawn: the race itself will say why
      } finally {
        busy = false;
      }
    })();
  };

  const onResize = (): void => {
    layout();
    if (lastDraw > -Infinity) { cost = 0; show(); }
  };
  addEventListener('resize', onResize);

  const leave = (): void => {
    removeEventListener('resize', onResize);
    document.body.classList.remove('entering');
  };

  return {
    /** the renderer is there: from now on the circuit can be drawn from above; `nightDress` readies for the night what was built since the last picture */
    attach(to: Stage, nightDress?: () => void): void {
      stage = to;
      far = to.camera.far;
      if (nightDress) dress = nightDress;
    },

    /** a named part of the build is complete (src/util/steps.ts) */
    step(part: string): void {
      const drawnTo = PEN[part];
      if (drawnTo !== undefined) pen.style.strokeDashoffset = String(1 - drawnTo);
      if (SHOWN.has(part)) show();
    },

    /** everything is built: resolves when the first frame of the race can be drawn without a stall */
    async ready(): Promise<void> {
      over = true;
      await warm();
    },

    /**
     * The race begins: the page fades away and the camera comes down in
     * `seconds`. Returns what moves the camera, to be called every frame
     * after the game has placed its own (it blends from the view above to
     * that one) until it answers false; null when there is no descent.
     */
    open(seconds: number): ((dt: number) => boolean) | null {
      over = true;
      leave();
      pen.style.transitionDuration = '0.2s';
      pen.style.strokeDashoffset = '0';
      box.classList.add('done');
      setTimeout(() => box.remove(), FADE + 200);
      if (still || !stage) return null;
      const { camera } = stage;
      const from = new THREE.Vector3(view.x, view.y, view.z);
      const to = new THREE.Quaternion();
      const restore = far;
      let t = 0;
      return (dt: number): boolean => {
        t += dt / seconds;
        if (t >= 1) {
          camera.far = restore;
          camera.updateProjectionMatrix();
          return false;
        }
        const { move, turn } = descent(t);
        camera.position.lerpVectors(from, camera.position, move);
        camera.quaternion.slerpQuaternions(DOWN, to.copy(camera.quaternion), turn);
        camera.fov = TOP_FOV + (camera.fov - TOP_FOV) * move;
        camera.far = Math.max(restore, camera.position.y * TOP_FAR);
        camera.updateProjectionMatrix();
        return true;
      };
    },

    /** the build failed: the panel of src/boot.ts takes the page */
    abandon(): void {
      over = true;
      leave();
      box.remove();
    },
  };
}

export type Entrance = ReturnType<typeof createEntrance>;
