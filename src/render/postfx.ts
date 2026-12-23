import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';

/**
 * Post-processing set-up shared by whoever draws the game through a composer
 * (the glow).
 *
 * The game is lines one pixel wide: without multisampling every diagonal is a
 * staircase and far lines break into dots. A WebGLRenderer created with
 * `antialias: true` only smooths what is drawn straight to the canvas; a
 * composer draws the scene into its own target first, and three creates that
 * one without samples, so with the glow on nothing was antialiased.
 */

/** samples of the scene target: 4 is smooth, and the most a phone GPU is sure to have */
export const MSAA_SAMPLES = 4;

/**
 * Pixel ratio to render at. Multisampling a full retina target costs more
 * than it shows, so the ratio is capped: 1.5 with a mouse, 1 on touch devices
 * (measured on a 3024 x 1964 canvas: 4 samples at ratio 2 cost 17 ms a frame,
 * at 1.5 11 ms, at 1 7.5 ms; no samples at ratio 2, as before, 9 ms).
 */
export function renderPixelRatio(devicePixelRatio: number, touch = false): number {
  const dpr = devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, touch ? 1 : 1.5);
}

/**
 * An EffectComposer whose buffers are multisampled, sized like the renderer
 * (call after renderer.setPixelRatio and setSize; composer.setSize on resize
 * keeps the samples). With it the renderer itself can be created with
 * `antialias: false`: the canvas only receives a full-screen quad.
 */
export function antialiasedComposer(renderer: THREE.WebGLRenderer, samples = MSAA_SAMPLES): EffectComposer {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const target = new THREE.WebGLRenderTarget(Math.max(1, Math.round(size.x * pr)), Math.max(1, Math.round(size.y * pr)), {
    type: THREE.HalfFloatType,
    samples,
  });
  target.texture.name = 'scene.msaa';
  const composer = new EffectComposer(renderer, target);
  // given a target, the composer takes its size in device pixels as the size in CSS pixels
  composer.setSize(size.x, size.y);
  return composer;
}
