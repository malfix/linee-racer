import * as THREE from 'three';
import { loadCar } from '../src/carFiles';
import { CAR_INDEX } from '../src/carIndex';
import { Car } from '../src/physics/car';
import { LoftCarModel } from '../src/render/carLoft';
import { decodeLineModel } from '../src/render/lineModel';

/**
 * The page behind tools/carGaps.mjs: a car as the race draws it (same model,
 * camera and pixels: 60 degrees over 720 lines), and how much of its outline
 * has no line on it. The measure takes one sample a pixel, where a line half
 * hidden by the face next to it is dashed; with the four of the race the same
 * places are dim.
 */
const W = 640, H = 420;
/** pixels per metre at one metre: the race's picture */
const FOCAL = 360 / Math.tan(Math.PI / 6);

/** where the camera is: round the car (0 = behind it, 90 = its left side, 180 = in front), from how far, how high, and the point ahead of the car's middle it looks at, on the ground (the car itself by default) */
interface Place { turn: number; dist: number; up: number; ahead?: number }
const PLACES: Record<string, Place> = {
  side: { turn: 90, dist: 7, up: 1 },
  rear: { turn: 0, dist: 6, up: 1.1 },
  quarter: { turn: 35, dist: 6.5, up: 1.6 },
  front: { turn: 145, dist: 6.5, up: 1.4 },
  chase: { turn: 0, dist: 7, up: 2.8, ahead: 6 },
  'side far': { turn: 90, dist: 24, up: 1.6 },
  'rear far': { turn: 0, dist: 18, up: 1.8 },
  'quarter far': { turn: 35, dist: 22, up: 2.2 },
  'front far': { turn: 145, dist: 22, up: 2 },
  'chase far': { turn: 6, dist: 14, up: 2.8, ahead: 6 },
};

/** `dark`: share of the outline with no line on it (0..1), but for the edges that face the ground: a car has no floor, and what is dark there is the shade under it; `top`: the same for the edges that face the sky; `gaps`: breaks in it; `longest`: the longest, in pixels; `at`: where the longest are, and how long (pixels) */
interface Gaps { dark: number; top: number; gaps: number; longest: number; at: [number, number, number][] }

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(W, H);
const soft = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), hard = new THREE.WebGLRenderTarget(W, H);
const plain = new THREE.WebGLRenderTarget(W, H);
const solid = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
const camera = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / FOCAL) * 180) / Math.PI, W / H, 0.1, 8000);

/** the picture with its lines, and the pixels the car covers (rows from the bottom) */
function pictures(model: LoftCarModel, p: Place, nudge: number, target = hard): { ink: Uint8Array; on: Uint8Array } {
  const scene = new THREE.Scene();
  scene.add(model.root);
  const a = (p.turn * Math.PI) / 180, d = p.dist * (1 + 0.04 * nudge);
  camera.position.set(Math.sin(a) * d, p.up + 0.03 * nudge, -Math.cos(a) * d);
  camera.lookAt(0, p.ahead ? 0 : 0.6, p.ahead ?? 0);
  camera.updateMatrixWorld(true);
  model.refresh(camera.position);
  const ink = new Uint8Array(W * H * 4), on = new Uint8Array(W * H * 4);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, W, H, ink);
  const lines: THREE.Object3D[] = [];
  model.root.traverse((o) => { if (o instanceof THREE.LineSegments && o.visible) { lines.push(o); o.visible = false; } });
  scene.overrideMaterial = solid;
  renderer.setRenderTarget(plain);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(plain, 0, 0, W, H, on);
  for (const o of lines) o.visible = true;
  renderer.setRenderTarget(null);
  return { ink, on };
}

function gapsOf({ ink, on }: { ink: Uint8Array; on: Uint8Array }): Gaps {
  const has = (x: number, y: number): boolean => on[(y * W + x) * 4] > 127;
  // the open air round the car: what is seen through it is not its outline
  const air = new Uint8Array(W * H), stack = [0];
  air[0] = 1;
  while (stack.length) {
    const k = stack.pop()!, x = k % W, y = (k - x) / W;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (a < 0 || b < 0 || a >= W || b >= H || air[b * W + a] || has(a, b)) continue;
      air[b * W + a] = 1;
      stack.push(b * W + a);
    }
  }
  const lit = (x: number, y: number): boolean => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((y + j) * W + x + i) * 4;
      if (Math.max(ink[k], ink[k + 1], ink[k + 2]) > 102) return true;
    }
    return false;
  };
  let edge = 0, sky = 0, skyDark = 0;
  const dark = new Set<number>();
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const k = y * W + x;
    if (!has(x, y) || !(air[k + 1] || air[k - 1] || air[k + W])) continue;
    const miss = !lit(x, y);
    edge++;
    if (miss) dark.add(k);
    if (air[k + W]) { sky++; if (miss) skyDark++; }
  }
  // a break: dark pixels of the outline that touch
  const total = dark.size, at: Gaps['at'] = [];
  for (const first of dark) {
    dark.delete(first);
    const run = [first];
    for (const k of run) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = k + j * W + i; if (dark.delete(q)) run.push(q); }
    const mid = run[run.length >> 1];
    at.push([mid % W, H - 1 - Math.floor(mid / W), run.length]);
  }
  at.sort((a, b) => b[2] - a[2]);
  return { dark: total / Math.max(1, edge), top: skyDark / Math.max(1, sky), gaps: at.length, longest: at[0]?.[2] ?? 0, at: at.slice(0, 8) };
}

async function modelOf(id: string, text: string, painted: boolean): Promise<LoftCarModel> {
  const entry = await loadCar(id), car = new Car(entry.params);
  car.reset(0, 0, 0);
  for (let i = 0; i < 400; i++) car.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 1 });
  const model = new LoftCarModel(car, entry.shape, { color: painted ? entry.color : undefined, lines: decodeLineModel(JSON.parse(text)) });
  model.update(car);
  model.root.position.set(0, 0, 0);
  return model;
}

const shown = document.createElement('canvas');
shown.width = W;
shown.height = H;

const api = {
  ids: CAR_INDEX.map((c) => c.id),
  places: Object.keys(PLACES),
  /** from each place, the mean of five cameras, each a little further than the one before: a break that comes and goes counts for as often as it is there */
  async gaps(id: string, text: string): Promise<Record<string, Gaps>> {
    const model = await modelOf(id, text, false);
    return Object.fromEntries(Object.entries(PLACES).map(([name, p]) => {
      const all = [0, -2, -1, 1, 2].map((n) => gapsOf(pictures(model, p, n)));
      const mean = (f: (g: Gaps) => number): number => +(all.reduce((s, g) => s + f(g), 0) / all.length).toFixed(4);
      return [name, { dark: mean((g) => g.dark), top: mean((g) => g.top), gaps: mean((g) => g.gaps), longest: Math.max(...all.map((g) => g.longest)), at: all[0].at }];
    }));
  },
  /** a car in its colour from a place, as the race shows it, or as the measure sees it (PNG, data URL) */
  async picture(id: string, text: string, place: string, dashes = false): Promise<string> {
    const { ink } = pictures(await modelOf(id, text, true), PLACES[place], 0, dashes ? hard : soft);
    const g = shown.getContext('2d')!, img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4, q = ((H - 1 - y) * W + x) * 4;
      for (let c = 0; c < 3; c++) img.data[k + c] = 255 * Math.pow(ink[q + c] / 255, 1 / 2.2);
      img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return shown.toDataURL();
  },
};
(window as unknown as { gapsPage: typeof api }).gapsPage = api;
