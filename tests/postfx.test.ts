import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { antialiasedComposer, renderPixelRatio } from '../src/render/postfx';

/** what the composer asks of a renderer when it is built and resized: no WebGL needed */
function fakeRenderer(width: number, height: number, ratio: number): THREE.WebGLRenderer {
  return {
    getPixelRatio: () => ratio,
    getSize: (v: THREE.Vector2) => v.set(width, height),
  } as unknown as THREE.WebGLRenderer;
}

describe('pixel ratio to render at', () => {
  it('is the screen\'s own up to the cap: 1.5 with a mouse, 1 on touch devices', () => {
    expect(renderPixelRatio(1)).toBe(1);
    expect(renderPixelRatio(1.25)).toBe(1.25);
    expect(renderPixelRatio(2)).toBe(1.5);
    expect(renderPixelRatio(3, true)).toBe(1);
    // a page zoomed out reports less than 1: fewer pixels, not more
    expect(renderPixelRatio(0.5)).toBe(0.5);
    for (const bad of [0, -2, NaN]) expect(renderPixelRatio(bad)).toBe(1);
  });
});

describe('antialiased composer', () => {
  const build = () => antialiasedComposer(fakeRenderer(1280, 720, 1.5), new THREE.Scene(), new THREE.PerspectiveCamera());

  it('only the scene target is multisampled: the buffers the effects draw quads into are plain', () => {
    const { composer, scenePass } = build();
    expect(scenePass.samples).toBe(4);
    for (const buffer of [composer.renderTarget1, composer.renderTarget2]) {
      // a full-screen quad into a multisampled buffer loads, stores and resolves every sample again:
      // that was most of the frame time (see MsaaRenderPass)
      expect(buffer.samples).toBe(0);
      expect(buffer.depthBuffer).toBe(false);
      expect(buffer.texture.type).toBe(THREE.HalfFloatType);
    }
    expect(composer.passes[0]).toBe(scenePass);
    // like RenderPass: the picture goes where the next pass reads
    expect(scenePass.needsSwap).toBe(false);
  });

  it('everything is sized in device pixels and follows a resize and a change of pixel ratio', () => {
    const { composer, scenePass } = build();
    const sizes = () => [scenePass.size, { width: composer.renderTarget1.width, height: composer.renderTarget1.height }, { width: composer.renderTarget2.width, height: composer.renderTarget2.height }];
    for (const s of sizes()) expect(s).toEqual({ width: 1920, height: 1080 });
    composer.setSize(800, 600);
    for (const s of sizes()) expect(s).toEqual({ width: 1200, height: 900 });
    composer.setPixelRatio(0.75);
    for (const s of sizes()) expect(s).toEqual({ width: 600, height: 450 });
  });

  it('no pixel reaches the glow brighter than a lit line can be: one far too bright was a flash over the whole picture', () => {
    const { scenePass } = build();
    const { copy } = scenePass as unknown as { copy: THREE.ShaderMaterial };
    const [, most] = copy.fragmentShader.match(/clamp\(texture2D\(tDiffuse, vUv\), 0\.0, ([\d.]+)\)/)!;
    expect(Number(most)).toBeGreaterThan(1.15); // what the headlights make of a white line (src/render/nightLight.ts)
    expect(Number(most)).toBeLessThanOrEqual(2);
  });

  it('the samples of the scene can change (quality steps), and a window of no size does not break it', () => {
    const { composer, scenePass } = build();
    scenePass.setSamples(2);
    expect(scenePass.samples).toBe(2);
    scenePass.setSamples(0);
    expect(scenePass.samples).toBe(0);
    composer.setSize(0, 0); // a minimised window
    expect(scenePass.size.width).toBeGreaterThanOrEqual(1);
    expect(scenePass.size.height).toBeGreaterThanOrEqual(1);
  });
});
