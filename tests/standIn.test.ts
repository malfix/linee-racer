import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { lineModelSvg } from '../src/menu/carDrawing';
import { Car } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';
import { awaitDrawing } from '../src/race/lateDrawing';
import type { World } from '../src/race/world';
import { dressForNight } from '../src/render/atmosphere';
import type { BonnetSeat } from '../src/render/bonnetView';
import { CarModel } from '../src/render/carModel';
import { CAMERA_PRESETS, ChaseCamera } from '../src/render/chaseCamera';
import { decodeLineModel } from '../src/render/lineModel';
import { lineModelLater, lineModelMissed, lineModelOf, lineModelWithin, loadLineModel } from '../src/render/lineModels';
import { standIn } from '../src/render/standIn';

/**
 * A car whose drawing has not arrived: what is shown in its place
 * (src/render/standIn.ts), and how the drawing takes it when it comes.
 */
const RAW = import.meta.glob<string>('../src/data/carLines/*.json', { query: '?raw', import: 'default', eager: true });
const file = (id: string): unknown => JSON.parse(RAW[`../src/data/carLines/${id}.json`]);
const drawing = (id: string) => decodeLineModel(file(id));

describe.each(CARS.map((c) => [c.id, c] as const))('the stand-in of %s', (_, c) => {
  const m = standIn(c.size), s = c.size;
  const pos = m.shells.flatMap((x) => Array.from(x.pos));
  const axis = (k: number): number[] => pos.filter((_v, i) => i % 3 === k);

  it('has the published length and height, and the width unless its wheels are in the open', () => {
    expect(Math.max(...axis(2)) - Math.min(...axis(2))).toBeCloseTo(s.length, 5);
    expect(Math.max(...axis(1))).toBeCloseTo(s.height, 5);
    const width = Math.max(...axis(0)) - Math.min(...axis(0));
    if (s.openWheel) expect(width).toBeLessThan(s.track - s.wheels.wF);
    else expect(width).toBeCloseTo(s.width, 5);
    expect(Math.min(...axis(1))).toBeGreaterThan(0.1);
  });

  it('is two closed solids', () => {
    for (const shell of m.shells) {
      const at = (i: number): string => Array.from(shell.pos.slice(i * 3, i * 3 + 3)).join();
      const ways = new Map<string, number>();
      for (let t = 0; t < shell.index.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = at(shell.index[t + k]), b = at(shell.index[t + ((k + 1) % 3)]);
        ways.set(`${a}>${b}`, (ways.get(`${a}>${b}`) ?? 0) + 1);
      }
      // every edge is run once each way: no hole, and every face turned outwards like its neighbours
      for (const [edge, n] of ways) expect(ways.get(edge.split('>').reverse().join('>')), edge).toBe(n);
    }
  });

  it('the body is out of the way of the wheels', () => {
    if (s.openWheel) return;
    const [body] = m.shells;
    for (const [z, r] of [[s.wheelbase / 2, s.wheels.rF], ...(s.rears ?? [-s.wheelbase / 2]).map((at) => [at, s.wheels.rR])]) {
      // no corner of the lower edge inside the tyre, and room over it
      for (let i = 0; i < body.pos.length; i += 3) expect(Math.hypot(body.pos[i + 2] - z, body.pos[i + 1] - r)).toBeGreaterThan(r);
    }
  });

  it('has tail lamps, and headlamps unless it is a single-seater', () => {
    expect(m.lamps.tail).toHaveLength(2);
    expect(m.lamps.reverse).toHaveLength(1);
    expect(m.lamps.head).toHaveLength(s.openWheel ? 0 : 2);
    expect(m.lamps.beam.z).toBeCloseTo(s.nose, 9);
  });

  it('the menu draws it inside its frame', () => {
    const svg = lineModelSvg(c, m, 5.7);
    const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number);
    const n = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])]);
    expect(n.length).toBeGreaterThan(80);
    for (const [px, py] of n) expect(px > x && px < x + w && py > y && py < y + h, `${px} ${py}`).toBe(true);
  });
});

/** everything drawn of a car: what each object shows, with the light and colour of its material */
function picture(m: CarModel): string[] {
  const out: string[] = [];
  m.root.updateMatrixWorld(true);
  m.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry as THREE.BufferGeometry, mat = o.material as THREE.LineBasicMaterial, n = Math.min(g.drawRange.count, g.attributes.position.count);
    const part = (k: string): string => (g.attributes[k] ? Array.from(g.attributes[k].array.slice(0, n * g.attributes[k].itemSize)).join() : '');
    out.push([o.type, o.name, o.renderOrder, mat.type, mat.color.getHex(), JSON.stringify(mat.userData), n, part('position'), part('color'), part('lineDistance'), g.index ? Array.from(g.index.array).join() : '', o.matrixWorld.elements.join()].join('|'));
  });
  return out;
}

describe('the drawing takes the place of the stand-in', () => {
  const eye = new THREE.Vector3(4, 2, -5);
  const make = (id: string, late: boolean, how: { night?: boolean; color?: number; ghost?: boolean; wet?: boolean; bonnet?: boolean; brake?: boolean }) => {
    const c = carById(id), car = new Car(c.params);
    car.reset(3, 5, 0.4);
    const m = new CarModel(car, c.size, { color: how.color, night: how.night, lines: late ? null : drawing(id) });
    if (how.wet) m.addReflection(!!how.night);
    if (how.ghost) m.makeGhost();
    if (how.night) dressForNight(m.root);
    m.update(car);
    if (how.brake) m.lamps.set(true, true);
    if (how.bonnet) m.setShellVisible(false);
    m.refresh(eye);
    return m;
  };
  it.each([
    ['by day', { color: 0xff3b30 }],
    ['at night, in the wet, braking', { color: 0xff3b30, night: true, wet: true, brake: true }],
    ['all in white, seen from the bonnet', { bonnet: true }],
    ['at night, seen from the bonnet', { color: 0x30ff3b, night: true, bonnet: true }],
    ['a ghost', { ghost: true }],
  ])('%s: the picture is the one of a car that had it from the start', (_, how) => {
    for (const id of ['ferrari-f40', 'lotus-79', 'mercedes-g63-6x6']) {
      const m = make(id, true, how), before = new Set<unknown>();
      m.root.traverse((o) => { before.add(o); before.add((o as THREE.Mesh).material); });
      const plain = picture(m);
      expect(m.provisional).toBe(true);
      m.redraw(drawing(id));
      m.refresh(eye);
      const now = picture(m), want = picture(make(id, false, how));
      expect(now).toHaveLength(want.length);
      now.forEach((p, i) => { expect(p === want[i], `${id}, object ${i}`).toBe(true); });
      expect(now).not.toEqual(plain);
      expect(m.provisional).toBe(false);
      // nothing new for the renderer to compile, or for the night and the quality steps to be told of (the front seen from the bonnet has its own)
      if (!('bonnet' in how)) m.root.traverse((o) => { expect(before.has(o)).toBe(true); expect(before.has((o as THREE.Mesh).material)).toBe(true); });
      expect(m.bonnet).toEqual(make(id, false, how).bonnet);
    }
  });

  it('the bonnet camera goes to its new place in half a second, off the metal, without a jump', () => {
    const c = carById('ferrari-f40'), car = new Car(c.params);
    car.reset(0, 0, 0);
    const chase = new ChaseCamera(new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 8000));
    chase.preset = CAMERA_PRESETS.findIndex((p) => p.dist < 0);
    const a: BonnetSeat = { cut: 0.7, cowl: 0.7, y: 1.1, z: 0.3 }, b: BonnetSeat = { cut: 0.6, cowl: 0.75, y: 1, z: 0.1 };
    chase.seat = a;
    chase.snap(car);
    const y0 = chase.camera.position.y, z0 = chase.camera.position.z;
    chase.moveSeat(b);
    let last = z0;
    for (let k = 0; k < 40; k++) {
      chase.update(car, 1 / 60);
      const { z } = chase.camera.position;
      expect(z).toBeLessThanOrEqual(last + 1e-9);
      expect(last - z).toBeLessThan(0.02);
      last = z;
    }
    expect(last - z0).toBeCloseTo(b.z - a.z, 6);
    expect(chase.camera.position.y - y0).toBeCloseTo(b.y - a.y, 6);
    // a new bonnet higher than the eye was: never inside it
    chase.moveSeat({ cut: 0.1, cowl: 1.1, y: 1.4, z: -0.4 });
    chase.update(car, 0);
    expect(chase.camera.position.y - (y0 - a.y)).toBeCloseTo(1.3, 6);
    expect(chase.camera.position.z - (z0 - a.z)).toBeCloseTo(-0.1, 6);
  });
});

describe('a drawing that is late', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('is asked for again a few times, one after the other, and said to be missing once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const id = 'fiat-500';
    const get = vi.fn<(url: string) => Promise<unknown>>(() => Promise.reject(new Error('offline')));
    expect(lineModelMissed(id)).toBe(false);
    expect(await loadLineModel(id, get)).toBeNull();
    expect(lineModelMissed(id)).toBe(true);
    const gone = lineModelLater(id, get);
    expect(lineModelLater(id, get)).toBe(gone); // two cards of the same car wait for the same request
    await vi.advanceTimersByTimeAsync(3600000);
    expect(await gone).toBeNull();
    expect(get).toHaveBeenCalledTimes(6);
    expect(warn).toHaveBeenCalledTimes(1);

    const back = lineModelLater(id, get);
    get.mockImplementation(() => Promise.resolve(file(id)));
    await vi.advanceTimersByTimeAsync(3000);
    expect((await back)?.id).toBe(id);
    expect(lineModelOf(id)?.id).toBe(id);
    expect(lineModelMissed(id)).toBe(false);
  });

  it('a request that hangs does not hold a race back; what it brings in the end is used, without asking twice', async () => {
    const id = 'citroen-2cv';
    let answer: (r: unknown) => void = () => undefined;
    const fetch = vi.fn(() => new Promise((r) => { answer = r; }));
    vi.stubGlobal('fetch', fetch);
    const first = lineModelWithin(id, 6000);
    await vi.advanceTimersByTimeAsync(6000);
    expect(await first).toBeNull();
    const late = lineModelLater(id);
    answer({ ok: true, json: () => Promise.resolve(file(id)) });
    await vi.advanceTimersByTimeAsync(0);
    expect((await late)?.id).toBe(id);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('in a race the cars take it one a frame, the player\'s first, and its bonnet camera with it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const id = 'lotus-49', c = carById(id);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(await loadLineModel(id)).toBeNull();
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    const models = [0, 1, 2].map(() => new CarModel(new Car(c.params), c.size));
    const redrawn = models.map((m) => vi.spyOn(m, 'redraw'));
    const chase = new ChaseCamera(new THREE.PerspectiveCamera());
    chase.seat = models[0].bonnet;
    awaitDrawing({ world: { carEntry: c, carModel: models[0], models } as unknown as World, chase });
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(file(id)) }));
    await vi.advanceTimersByTimeAsync(3000);
    for (let k = 0; k < 4; k++) {
      expect(redrawn.map((r) => r.mock.calls.length)).toEqual([0, 1, 2].map((i) => (i < k ? 1 : 0)));
      expect(frames).toHaveLength(1);
      frames.shift()!();
    }
    expect(frames).toHaveLength(0);
    expect(chase.seat).toEqual(new CarModel(new Car(c.params), c.size, { lines: drawing(id) }).bonnet);
  });

  it('a drawing that came while the race was being built is given to the cars built before it, and only to those', async () => {
    const id = 'lotus-49', c = carById(id);
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(file(id)) }));
    const lines = await loadLineModel(id);
    expect(lines).not.toBeNull();
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    const models = [null, lines].map((l) => new CarModel(new Car(c.params), c.size, { lines: l }));
    const later = vi.spyOn(models[1], 'redraw');
    const chase = new ChaseCamera(new THREE.PerspectiveCamera());
    chase.seat = models[0].bonnet;
    awaitDrawing({ world: { carEntry: c, carModel: models[0], models } as unknown as World, chase });
    await vi.advanceTimersByTimeAsync(0);
    while (frames.length) frames.shift()!();
    expect(models.map((m) => m.provisional)).toEqual([false, false]);
    expect(later).not.toHaveBeenCalled();
    expect(chase.seat).toEqual(models[1].bonnet);
  });
});
