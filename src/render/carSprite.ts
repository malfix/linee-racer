import * as THREE from 'three';
import { Car } from '../physics/car';
import type { CarShape } from './carShape';
import { LoftCarModel } from './carLoft';
import type { LineModel } from './lineModel';

/**
 * The car as a 2D sprite in the 3D world (prototype, ?modello): the lofted
 * model is photographed once, at the start, from YAW angles around it and two
 * camera heights, into one texture. In the race a vertical card standing on
 * the car turns to face the camera and shows the picture taken from the
 * angle closest to the one the camera sees the car from: the 80s arcade way
 * (and nothing to draw by hand, so it works for every car).
 *
 * What a sprite cannot do: pitch and roll of the body, steering wheels,
 * smooth turning between pictures (it steps every 360/YAW degrees).
 */
const YAW = 32;
/** camera heights the pictures are taken from (degrees above the horizon) */
const PITCH = [5, 22, 40];

export class CarSprite {
  readonly object: THREE.Mesh;
  private uniforms: { uMap: { value: THREE.Texture }; uCell: { value: THREE.Vector2 }; uGrid: { value: THREE.Vector2 } };
  private cols: number;
  private centerY: number;
  private restY: number;
  private R: number;
  private tmp = new THREE.Vector3();
  readonly texture: THREE.Texture;

  constructor(renderer: THREE.WebGLRenderer, params: Car['p'], shape: CarShape, cell = 256, pixelated = false, color?: number, lines: LineModel | null = null) {
    // a resting model at the origin
    const car = new Car(params);
    car.reset(0, 0, 0);
    for (let i = 0; i < 400; i++) car.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 1 });
    const model = new LoftCarModel(car, shape, { color, lines });
    model.update(car);
    const scene = new THREE.Scene();
    scene.add(model.root);
    model.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.root);
    const center = box.getCenter(new THREE.Vector3());
    const R = box.getBoundingSphere(new THREE.Sphere()).radius * 1.02;
    this.centerY = center.y;
    this.R = R;
    this.restY = car.bodyY;

    // the atlas: YAW columns × PITCH rows, laid out 8 per row
    this.cols = 8;
    const rows = (YAW / this.cols) * PITCH.length;
    const rt = new THREE.WebGLRenderTarget(this.cols * cell, rows * cell, {
      samples: 4,
      minFilter: pixelated ? THREE.NearestFilter : THREE.LinearFilter,
      magFilter: pixelated ? THREE.NearestFilter : THREE.LinearFilter,
    });
    const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 100);
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.setScissorTest(true);
    const eye = new THREE.Vector3();
    PITCH.forEach((pd, pi) => {
      const ph = (pd * Math.PI) / 180;
      for (let k = 0; k < YAW; k++) {
        const th = (k / YAW) * Math.PI * 2;
        eye.set(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)).multiplyScalar(20).add(center);
        cam.position.copy(eye);
        cam.lookAt(center);
        cam.updateMatrixWorld();
        model.refresh(eye);
        const idx = pi * YAW + k;
        const x = (idx % this.cols) * cell, y = Math.floor(idx / this.cols) * cell;
        renderer.setViewport(x, y, cell, cell);
        renderer.setScissor(x, y, cell, cell);
        renderer.render(scene, cam);
      }
    });
    renderer.setScissorTest(false);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setViewport(0, 0, size.x, size.y);
    this.texture = rt.texture;

    this.uniforms = {
      uMap: { value: rt.texture },
      uCell: { value: new THREE.Vector2() },
      uGrid: { value: new THREE.Vector2(this.cols, rows) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec2 uCell; uniform vec2 uGrid;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(uMap, (uCell + vUv) / uGrid);
          if (c.a < 0.5) discard;
          gl_FragColor = vec4(c.rgb, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.object = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), mat);
    this.object.frustumCulled = false;
  }

  /** stand on the car, face the camera, show the picture for this angle */
  update(car: Car, camera: THREE.Camera): void {
    const cp = camera.position;
    const y = car.bodyY - this.restY + this.centerY;
    this.object.position.set(car.x, y, car.z);
    const dx = cp.x - car.x, dz = cp.z - car.z, dy = cp.y - y;
    // face the camera: turned around the vertical and tilted towards it (a
    // vertical card seen from a high chase camera would look squashed)
    // pulled towards the camera by one radius and shrunk to match, so the card
    // does not cut into the road (the arcade trick against sprites sinking)
    const dir = this.tmp.set(dx, dy, dz);
    const dist = dir.length();
    const off = Math.min(this.R, dist * 0.5);
    dir.multiplyScalar(off / Math.max(dist, 1e-6));
    this.object.position.add(dir);
    this.object.scale.setScalar((dist - off) / Math.max(dist, 1e-6));
    this.object.rotation.set(0, 0, 0);
    this.object.lookAt(cp);
    // the camera direction in the car's own frame (the pictures face +z = the car's nose)
    let rel = Math.atan2(dx, dz) - car.heading;
    rel = ((rel % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const k = Math.round((rel / (Math.PI * 2)) * YAW) % YAW;
    const elev = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
    let pi = 0;
    for (let i = 1; i < PITCH.length; i++) if (Math.abs(PITCH[i] - elev) < Math.abs(PITCH[pi] - elev)) pi = i;
    const idx = pi * YAW + k;
    this.uniforms.uCell.value.set(idx % this.cols, Math.floor(idx / this.cols));
  }
}
