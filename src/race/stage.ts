import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { antialiasedComposer, renderPixelRatio } from '../render/postfx';
import { QUALITY_LEVELS, type QualityLevel } from '../render/quality';
import { TRACKSIDE_DETAIL } from '../render/trackside';

/** the three.js stage of a session: renderer, scene, camera and the post-processing chain */
export function createStage() {
  // the scene is always drawn through the composer, whose target is multisampled
  // (src/render/postfx.ts): the canvas itself only receives a full-screen quad
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  const touch = matchMedia('(pointer: coarse)').matches;
  let dpr = devicePixelRatio;
  renderer.setPixelRatio(renderPixelRatio(dpr, touch));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000);
  document.getElementById('app')!.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 8000);

  const { composer, scenePass } = antialiasedComposer(renderer, scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.2, 0.1);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  let level: QualityLevel = QUALITY_LEVELS[0];
  /** the player's own switch (B) */
  let glow = true;
  /** the window changed size since the last frame */
  let resized = false;
  /** told of every quality step: the weather sheds its own effects (src/render/atmosphere.ts) */
  let onQuality: ((q: QualityLevel) => void) | null = null;
  addEventListener('resize', () => { resized = true; });

  /** size of the canvas and of every buffer, for the window, the screen and the quality step as they are now */
  const fit = (): void => {
    resized = false;
    dpr = devicePixelRatio;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const ratio = renderPixelRatio(dpr, touch) * level.scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(ratio);
    composer.setSize(innerWidth, innerHeight);
  };

  return {
    renderer, scene, camera, composer, bloomPass,
    /** the quality step being drawn */
    get quality(): QualityLevel { return level; },
    /** draw at this quality step from the next frame on (src/render/quality.ts) */
    setQuality(next: QualityLevel): void {
      const sized = next.scale !== level.scale;
      level = next;
      scenePass.setSamples(next.samples);
      bloomPass.enabled = glow && level.glow;
      // fewer things beside the road on the lowest step
      const detail = scene.getObjectByName(TRACKSIDE_DETAIL);
      if (detail) detail.visible = next.detail;
      onQuality?.(next);
      if (sized) fit();
    },
    /** call `f` with every quality step drawn from now on, and with the current one at once */
    watchQuality(f: (q: QualityLevel) => void): void { onQuality = f; f(level); },
    /** the shaders of what is in the scene now, compiled off the frame: resolves when it can be drawn without a stall */
    warm(): Promise<unknown> { return scenePass.warm(renderer); },
    /** the scene needs a stencil buffer (a wet road: src/render/nightLight.ts) */
    useStencil(): void { scenePass.useStencil(); },
    /** the glow as the player wants it (B); a quality step without glow keeps it off */
    setGlow(on: boolean): void {
      glow = on;
      bloomPass.enabled = glow && level.glow;
    },
    /**
     * Once per frame, before drawing. A resize is taken here and not in its
     * event: dragging a window edge or turning a phone fires many of them, and
     * each one would reallocate every buffer. The pixel ratio is read again
     * too: a window moved to another screen, or a page zoom, changes it
     * (the first without any event).
     */
    sync(): void {
      if (resized || devicePixelRatio !== dpr) fit();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
