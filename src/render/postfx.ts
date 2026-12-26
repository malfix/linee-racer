import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

/**
 * Post-processing set-up shared by whoever draws the game through a composer
 * (the glow).
 *
 * The game is lines one pixel wide: without multisampling every diagonal is a
 * staircase and far lines break into dots. A WebGLRenderer created with
 * `antialias: true` only smooths what is drawn straight to the canvas; a
 * composer draws the scene into its own target first, and three creates that
 * one without samples, so with the glow on nothing was antialiased. Here the
 * scene has a multisampled target of its own (MsaaRenderPass).
 */

/** samples of the scene target: 4 is smooth, and the most a phone GPU is sure to have */
const MSAA_SAMPLES = 4;

/**
 * The brightest a pixel of the scene may be when it reaches the glow (linear,
 * white paint = 1). The glow spreads what it is given over a wide disc: one
 * broken pixel (infinite, or not a number) is a white flash over a good part
 * of the picture, and a sudden flash can harm a photosensitive player. The
 * shaders must not produce one (src/render/elevation.ts); this is the second
 * barrier. Nothing the game draws is meant to be this bright: a brake lamp is
 * 2.6, and the most seen where the lamps and the reflections of a far car pile
 * up on one pixel of a wet road is about 15.
 */
export const SCENE_MAX = 16;

/** the resolved scene on its way to the glow: as it is, but for broken pixels (not a number = black, infinite = SCENE_MAX) */
export const SCENE_COPY = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(mix(min(c.rgb, ${SCENE_MAX.toFixed(1)}), vec3(0.0), isnan(c.rgb)), c.a);
    }`,
};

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
 * The scene pass of a composer: draws the scene into its own multisampled
 * target and hands the composer the resolved picture.
 *
 * Only this target has samples. The composer's own buffers stay plain: the
 * passes after this one draw full-screen quads, and a quad drawn into a
 * multisampled buffer makes the GPU load, store and resolve every sample
 * again for nothing. (Measured on a 2160 x 1350 canvas, Apple M2 Pro: with
 * the glow blended into the multisampled scene buffer a frame cost 16.4 ms,
 * of which 9 the glow; three also allocated that buffer twice.)
 */
export class MsaaRenderPass extends Pass {
  private target: THREE.WebGLRenderTarget;
  private quad: FullScreenQuad;
  private copy: THREE.ShaderMaterial;

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, width: number, height: number, samples = MSAA_SAMPLES) {
    super();
    this.needsSwap = false; // like RenderPass: the picture goes where the next pass reads
    this.target = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), { type: THREE.HalfFloatType, samples });
    this.target.texture.name = 'scene.msaa';
    this.copy = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(SCENE_COPY.uniforms),
      vertexShader: SCENE_COPY.vertexShader,
      fragmentShader: SCENE_COPY.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.copy);
  }

  get samples(): number {
    return this.target.samples;
  }

  /** size of the scene target, in device pixels */
  get size(): { width: number; height: number } {
    return { width: this.target.width, height: this.target.height };
  }

  /** give the scene target a stencil buffer (the reflections on a wet road are cut out with it); it is built again when next drawn into */
  useStencil(): void {
    if (this.target.stencilBuffer) return;
    this.target.stencilBuffer = true;
    this.target.dispose();
  }

  /** change the samples of the scene target (0 = none); it is built again when next drawn into */
  setSamples(samples: number): void {
    if (samples === this.target.samples) return;
    this.target.samples = samples;
    this.target.dispose();
  }

  /**
   * Get the shaders of everything in the scene ready without drawing it:
   * resolves when a frame can be drawn without waiting for a compilation.
   * three compiles in the background where the browser can
   * (KHR_parallel_shader_compile). The programs depend on the target they
   * draw into (its colour space), so they are prepared for this one: prepared
   * for the canvas they would be compiled a second time at the first frame.
   */
  warm(renderer: THREE.WebGLRenderer): Promise<unknown> {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    try {
      return renderer.compileAsync(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(before);
    }
  }

  /** size in device pixels (the composer calls it) */
  override setSize(width: number, height: number): void {
    this.target.setSize(Math.max(1, width), Math.max(1, height));
  }

  override render(renderer: THREE.WebGLRenderer, _writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    this.copy.uniforms.tDiffuse.value = this.target.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.quad.render(renderer);
  }

  override dispose(): void {
    this.target.dispose();
    this.copy.dispose();
    this.quad.dispose();
  }
}

/**
 * An EffectComposer whose scene is multisampled, sized like the renderer
 * (call after renderer.setPixelRatio and setSize; composer.setPixelRatio and
 * setSize keep everything in step). The scene pass is already added: add the
 * effects and the output pass after it. With it the renderer itself can be
 * created with `antialias: false`: the canvas only receives a full-screen quad.
 */
export function antialiasedComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples = MSAA_SAMPLES): { composer: EffectComposer; scenePass: MsaaRenderPass } {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const w = Math.max(1, Math.round(size.x * pr)), h = Math.max(1, Math.round(size.y * pr));
  // the composer's two buffers: no samples and no depth, they only ever receive full-screen quads
  const buffer = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  buffer.texture.name = 'postfx';
  const composer = new EffectComposer(renderer, buffer);
  // given a target, the composer takes its size in device pixels as the size in CSS pixels
  composer.setSize(size.x, size.y);
  const scenePass = new MsaaRenderPass(scene, camera, w, h, samples);
  composer.addPass(scenePass);
  return { composer, scenePass };
}
