import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import licence from '../LICENSE.md?raw';
import perf from '../tools/perf.mjs?raw';
import { CARS, carById, REAL_CARS } from '../src/realCars/catalogue';
import { translateText } from '../src/i18n';
import { lineModelSvg } from '../src/menu/carDrawing';
import { drawCar } from '../src/render/lineDrawing';
import { Car } from '../src/physics/car';
import { packCars } from '../src/realCars/pack';
import { LoftCarModel } from '../src/render/carLoft';
import { decodeLineModel, segmentsOf, type LineModelFile, type P3 } from '../src/render/lineModel';
import { wheelLines } from '../src/render/wheelLines';
import { hasLineModel, lineModelOf, loadLineModel } from '../src/render/lineModels';

const RAW = import.meta.glob<string>('../src/data/carLines/*.json', { query: '?raw', import: 'default', eager: true });
const files = Object.entries(RAW).map(([path, text]) => ({ id: path.slice(path.lastIndexOf('/') + 1, -5), text }));
const model = (id: string) => decodeLineModel(JSON.parse(files.find((f) => f.id === id)!.text));

const CREDITS = packCars().credits;

/** a small valid file: a mirrored triangle and a line that crosses the centre */
const tiny = (over: Partial<LineModelFile> = {}): LineModelFile => ({
  v: 1, id: 'tiny', unit: 2, wheel: { rim: 0.6, spokes: 0, grooves: 0 },
  shells: [{ tone: 0, m: 1, p: [0, 0, 0, 100, 0, 0, -100, 100, 0], t: [0, 0, 0] }],
  lines: [{ r: 3, tone: 1, m: 1, p: [100, 50, 0, 50, 0, 0] }, { r: 1, tone: 0, m: 1, p: [0, 100, 0, 100, 0, 0] }],
  lamps: { head: [], tail: [], reverse: [], beam: [300, 900] },
  ...over,
});

describe('line model: the format', () => {
  it('points are differences, a mirrored part appears on both sides, the most important lines first', () => {
    const m = decodeLineModel(tiny());
    expect(m.lines.map((l) => l.rank)).toEqual([1, 3, 3]);
    expect(m.lines[0].points.map((p) => p[0] + 0)).toEqual([-0.2, 0, 0.2]); // one line across the centre
    expect(m.lines[1].points.map((p) => p[0])).toEqual([0.2, 0.3]);
    expect(m.shells[0].index).toHaveLength(6);
    expect(m.shells[0].pos[3]).toBeCloseTo(0.2);
    expect(segmentsOf(m, 1)).toBe(2);
    expect(segmentsOf(m)).toBe(4);
  });
  it('refuses what it cannot draw instead of drawing it wrong', () => {
    const bad: unknown[] = [
      null, 'x', {}, { ...tiny(), v: 2 }, tiny({ unit: 0 }),
      tiny({ lines: [{ r: 1, tone: 9, m: 0, p: [0, 0, 0, 1, 1, 1] }] }),
      tiny({ lines: [{ r: 1, tone: 0, m: 0, p: [0, 0, 0] }] }),
      tiny({ lines: [{ r: 1, tone: 0, m: 0, p: [0, 0, 0, 1, 1] }] }),
      tiny({ lines: [{ r: 1, tone: 0, m: 0, p: [0, 0, 0, 1, 1, 0.5] }] }),
      tiny({ shells: [{ tone: 0, m: 0, p: [0, 0, 0], t: [0, 5, 0] }] }),
    ];
    for (const b of bad) expect(() => decodeLineModel(b), JSON.stringify(b)).toThrow();
  });
});

describe('wheels', () => {
  it('twin spokes leave the hub two by two and are evenly spread on the rim', () => {
    const spokes = (twin: boolean) => wheelLines({ rim: 0.7, spokes: 10, grooves: 0, twin }, 0.35, 0.3).rim.filter((l) => l.length < 9);
    const angle = (p: P3): number => Math.round(Math.atan2(p[2], p[1]) * 1000);
    expect(spokes(true)).toHaveLength(20);
    expect(new Set(spokes(true).map((l) => angle(l[0]))).size).toBe(5);
    expect(new Set(spokes(true).map((l) => angle(l[l.length - 1])))).toEqual(new Set(spokes(false).map((l) => angle(l[l.length - 1]))));
  });
});

describe('wheels: a star', () => {
  it('two edges per spoke, that start where the next one ends and narrow towards the rim', () => {
    const edges = wheelLines({ rim: 0.7, spokes: 5, grooves: 0, star: true }, 0.35, 0.3).rim.filter((l) => l.length === 2);
    expect(edges).toHaveLength(20);
    const turn = (p: P3): number => ((Math.atan2(p[2], p[1]) / Math.PI) * 180 + 720) % 72;
    // on the hub all of them meet at the five notches, on the rim they stand by twos round the middle of a spoke
    for (const [hub, rim] of edges) {
      expect(turn(hub)).toBeCloseTo(36, 5);
      expect(Math.min(turn(rim), 72 - turn(rim))).toBeLessThan(18);
    }
  });
  it('blades are no narrower at the rim than at the hub, with the same number of lines', () => {
    const look = { rim: 0.7, spokes: 8, grooves: 0, star: true };
    const edges = (blades: boolean) => wheelLines({ ...look, blades }, 0.35, 0.3).rim.filter((l) => l.length === 2);
    expect(edges(true)).toHaveLength(edges(false).length);
    const gap = (a: P3, b: P3): number => Math.hypot(a[1] - b[1], a[2] - b[2]);
    // the two edges of a spoke come one after the other
    const [[hubA, rimA], [hubB, rimB]] = edges(true);
    expect(gap(rimA, rimB)).toBeGreaterThan(gap(hubA, hubB));
    expect(gap(rimA, rimB)).toBeLessThan(gap(hubA, hubB) * 1.5);
  });
});

/** how far the mirrors stick out of the published width, both sides together (m), where they do: every other drawing keeps inside it */
const MIRRORS: Record<string, number> = { 'ferrari-348-tb': 0.12, 'ferrari-550-maranello': 0.17, 'audi-rs6-c5': 0.16, 'land-rover-defender-90': 0.16, 'vw-golf-gti-mk1': 0.15, 'ferrari-laferrari': 0.12, 'mclaren-f1': 0.19, 'nissan-skyline-r34': 0.16, 'nissan-gt-r-r35': 0.17, 'toyota-supra-mk4': 0.1, 'toyota-ae86': 0.27, 'mazda-rx7-fd': 0.25, 'honda-nsx': 0.14, 'rimac-nevera': 0.12, 'lamborghini-aventador-svj': 0.19, 'camaro-zl1-1le': 0.07, 'alpine-a110': 0.18, 'dodge-viper-gts': 0.1, 'mitsubishi-evo6-tme': 0.07, 'lotus-elise-s1': 0.13, 'corvette-c8-z06': 0.16, 'dodge-challenger-redeye': 0.25, 'tesla-model-s-plaid': 0.2, 'koenigsegg-agera-rs': 0.28, 'porsche-911-gt3-rs': 0.13, 'porsche-930-turbo': 0.08, 'porsche-918': 0.12, 'delorean-dmc-12': 0.12, 'lamborghini-huracan': 0.31, 'fiat-uno-turbo': 0.34, 'audi-quattro': 0.18, 'lamborghini-murcielago': 0.08, 'pagani-huayra': 0.33, 'bugatti-chiron': 0.21, 'ford-sierra-rs500': 0.11, 'bmw-m1': 0.08, 'toyota-mr2': 0.2, 'buick-gnx': 0.22, 'audi-r8': 0.13, 'lada-niva': 0.18, 'porsche-taycan': 0.19, 'saab-99': 0.13, 'volvo-240': 0.12, 'hummer-h1': 0.36, 'tesla-cybertruck': 0.4, 'mercedes-slr-mclaren': 0.28, 'jaguar-xj220': 0.11, 'mazda-mx-5-na': 0.12 };

/** what is not the same on both sides, as the driver of an open car (left: 1, right: -1, 0: across the middle): the boxes it is in (y and z from–to, m) */
const ONE_SIDE: Record<string, { side: 1 | -1 | 0; y: [number, number]; z: [number, number] }[]> = {
  'shelby-cobra-427': [{ side: 1, y: [0.44, 1.25], z: [-1.42, 0.02] }],
  'triumph-spitfire': [{ side: 1, y: [0.44, 1.1], z: [-0.55, 0.16] }],
  'bugatti-type-35': [{ side: -1, y: [0.46, 1.27], z: [-1.28, -0.24] }],
  'porsche-550-spyder': [{ side: 1, y: [0.44, 1.07], z: [-0.3, 0.32] }],
  'ford-mustang-1965': [{ side: 1, y: [0.51, 1.26], z: [-0.39, 0.36] }],
  'chaparral-2j': [{ side: -1, y: [0.29, 1], z: [-0.27, 0.3] }],
  'mazda-mx-5-na': [{ side: 1, y: [0.44, 1.18], z: [-0.58, 0.16] }],
  // the driver, and the exhaust under him
  'lotus-seven': [{ side: 1, y: [0.19, 1.12], z: [-0.8, 0.4] }],
  // the diagonal bar across the grille
  'volvo-240': [{ side: 0, y: [0.54, 0.79], z: [2.17, 2.19] }],
  // the driver; on the tail the fuel can on the left and, a little past the middle, the spare wheel on the right
  'jeep-willys': [{ side: 1, y: [0.7, 1.52], z: [-0.6, 0.04] }, { side: 1, y: [0.58, 1.34], z: [-1.82, -1.58] }, { side: -1, y: [0.58, 1.34], z: [-1.82, -1.58] }],
};

describe.each(files)('line model of $id', ({ id, text }) => {
  const m = model(id), spec = REAL_CARS.find((c) => c.id === id)!;
  const vertices = (pos: Float32Array): P3[] => Array.from({ length: pos.length / 3 }, (_, i): P3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
  const all: P3[] = [...m.shells.flatMap((s) => vertices(s.pos)), ...m.lines.flatMap((l) => l.points)];
  const most = (k: number): number => all.reduce((a, p) => Math.max(a, p[k]), -9);
  const least = (k: number): number => all.reduce((a, p) => Math.min(a, p[k]), 9);

  it('is a car of the game, and its file says so', () => {
    expect(spec).toBeDefined();
    expect(m.id).toBe(id);
  });
  it('has the size of the real car', () => {
    expect(Math.abs(most(2) - least(2) - spec.dims.length), 'length').toBeLessThan(0.06);
    expect(Math.abs(most(1) - spec.dims.height), 'height').toBeLessThan(0.05);
    // a single-seater is as wide as its wheels, which are not in the model
    // the published width is without the mirrors, which are in the upper part of the car
    const width = 2 * all.reduce((a, p) => (p[1] < spec.dims.height * 0.6 ? Math.max(a, p[0]) : a), 0);
    expect(most(0) - least(0), 'width with the mirrors').toBeLessThan(spec.dims.width + (MIRRORS[id] ?? 0.05));
    expect(width, 'width').toBeLessThan(spec.dims.width + 0.05);
    if (!['ferrari-f2004', 'mclaren-mp4-4', 'lotus-79', 'lotus-49', 'bugatti-type-35'].includes(id)) expect(width, 'width').toBeGreaterThan(spec.dims.width - 0.05);
    expect(least(1), 'nothing under the ground').toBeGreaterThan(0);
  });
  it('the same left and right', () => {
    const key = (p: P3) => p.map((v) => Math.round(v * 500) || 0).join();
    const have = new Set(all.map(key));
    const boxes = ONE_SIDE[id];
    const odd = all.filter(([x, y, z]) => !have.has(key([-x, y, z])));
    for (const [x, y, z] of odd) expect(boxes?.some((b) => (b.side === 0 || x * b.side > 0) && y >= b.y[0] && y <= b.y[1] && z >= b.z[0] && z <= b.z[1]), `${x} ${y} ${z}`).toBe(true);
    // a car in the list has something there
    expect(odd.length > 0).toBe(!!boxes);
  });
  it('within its budget: file (6 kB compressed), lines, triangles', async () => {
    const packed = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    expect(packed.byteLength).toBeLessThan(6144);
    expect(segmentsOf(m)).toBeLessThan(1200);
    expect(m.shells.reduce((n, s) => n + s.index.length / 3, 0)).toBeLessThan(1600);
  });
  it('strokes, not a wireframe; and enough of them from far away', () => {
    expect(m.lines.length).toBeLessThan(110);
    expect(segmentsOf(m, 1)).toBeGreaterThan(200);
  });
  it('someone else\'s model is credited in the game, in both languages, and in LICENSE.md', () => {
    // what CREDITI downloads, and what the car's card shows
    const shown = CREDITS.find((c) => c.car === id);
    if (!m.credit) { expect(shown).toBeUndefined(); return; }
    expect(shown).toMatchObject(m.credit);
    expect(carById(id).data.credit).toEqual(m.credit);
    for (const s of [m.credit.title, m.credit.author, m.credit.source, m.credit.licenceUrl]) expect(licence).toContain(s);
    expect(translateText('disegno dal modello 3D di')).toBe('drawn from the 3D model by');
  });
  it('the menu draws it inside its frame', () => {
    const svg = lineModelSvg(carById(id), m, 5.7);
    const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number);
    const n = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])]);
    expect(n.length).toBeGreaterThan(200);
    for (const [px, py] of n) expect(px > x && px < x + w && py > y && py < y + h, `${px} ${py}`).toBe(true);
  });
});

describe('line models: fetching', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const id = 'mini-cooper-s';

  it('every car of the game has one', () => {
    expect(CARS.filter((c) => !hasLineModel(c.id)).map((c) => c.id)).toEqual([]);
    expect(files.map((f) => f.id).sort()).toEqual(CARS.map((c) => c.id).sort());
  });
  it('a car without one asks for nothing', async () => {
    const get = vi.fn();
    const without = 'a-car-not-drawn-yet'; // no car of the garage is
    expect(hasLineModel(without)).toBe(false);
    expect(await loadLineModel(without, get)).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(lineModelOf(without)).toBeNull();
  });
  it('a failed or unreadable file is no model, never an error, and is asked for again; a good one only once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await loadLineModel(id, () => Promise.reject(new Error('offline')))).toBeNull();
    expect(await loadLineModel(id, () => Promise.resolve({ v: 7 }))).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(lineModelOf(id)).toBeNull();
    const get = vi.fn(() => Promise.resolve(JSON.parse(files.find((f) => f.id === id)!.text) as unknown));
    const [a, b] = await Promise.all([loadLineModel(id, get), loadLineModel(id, get)]);
    expect(a?.id).toBe(id);
    expect(b).toBe(a);
    expect(get).toHaveBeenCalledTimes(1);
    expect(lineModelOf(id)).toBe(a);
  });
});

describe('line models: the download', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('one lost request does not cost the drawing: the file is asked for a second time, and no more', async () => {
    const [first, second] = files.filter((f) => f.id !== 'mini-cooper-s');
    const lost = vi.fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new Error('connection reset'))
      .mockResolvedValue({ ok: true, json: () => Promise.resolve(JSON.parse(first.text)) });
    vi.stubGlobal('fetch', lost);
    expect((await loadLineModel(first.id))?.id).toBe(first.id);
    expect(lost).toHaveBeenCalledTimes(2);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const never = vi.fn(() => Promise.resolve({ ok: false, status: 503 }));
    vi.stubGlobal('fetch', never);
    expect(await loadLineModel(second.id)).toBeNull();
    expect(never).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('line models in the race', () => {
  const make = (id: string, lines: ReturnType<typeof model> | null) => {
    const c = carById(id), car = new Car(c.params);
    car.reset(0, 0, 0);
    return new LoftCarModel(car, c.shape, { lines });
  };
  /** objects drawn, and segments of all the lines */
  const cost = (m: LoftCarModel): { objects: number; segments: number } => {
    let objects = 0, segments = 0;
    m.root.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) objects++;
      if (!(o instanceof THREE.LineSegments)) return;
      const g = o.geometry as THREE.BufferGeometry;
      segments += Math.min(g.drawRange.count, g.attributes.position.count) / 2;
    });
    return { objects, segments };
  };

  it.each(files)('$id: fewer lines from far away, no more objects than the old look, and it can be a ghost', ({ id }) => {
    const m = make(id, model(id)), old = make(id, null);
    expect(cost(m).objects).toBeLessThanOrEqual(cost(old).objects);
    m.refresh(new THREE.Vector3(3, 2, 7));
    const near = cost(m).segments;
    m.refresh(new THREE.Vector3(20, 8, 60));
    expect(cost(m).segments).toBeLessThan(near);
    expect(() => make(id, model(id)).makeGhost().refresh(new THREE.Vector3(3, 2, 7))).not.toThrow();
  });
  it('the performance budget drives the car with the most lines of all (tools/perf.mjs, monaco-heavy)', () => {
    const near = CARS.map((c) => {
      const m = make(c.id, files.some((f) => f.id === c.id) ? model(c.id) : null);
      m.refresh(new THREE.Vector3(3, 2, 7));
      return { id: c.id, segments: cost(m).segments };
    }).sort((x, y) => y.segments - x.segments);
    expect(/monaco-heavy.*\?\? '([^']+)'/.exec(perf)?.[1], near.slice(0, 4).map((c) => `${c.id} ${c.segments}`).join(', ')).toBe(near[0].id);
  });
  describe('six wheels (mercedes-g63-6x6)', () => {
    const id = 'mercedes-g63-6x6', c = carById(id);
    /** centre (world), turn and lines of the wheels that are seen */
    const wheels = (m: LoftCarModel) => {
      m.root.updateMatrixWorld(true);
      return m.root.children.filter((o) => o.visible && o.children[0]?.type === 'Group' && o.children[0].children[0]?.type === 'Group')
        .map((o) => ({ at: o.position, angle: o.children[0].rotation.x }));
    };
    it.each([['drawn from its model', true], ['before its model arrives', false]])('%s: three axles where the real ones are, on the ground, all turning', (_, drawn) => {
      const car = new Car(c.params);
      car.reset(0, 0, 0);
      const m = new LoftCarModel(car, c.shape, { lines: drawn ? model(id) : null });
      const w = wheels(m).filter((x) => Math.abs(x.at.x) > 0.5);
      expect(w).toHaveLength(6);
      const z = [...new Set(w.map((x) => +x.at.z.toFixed(3)))].sort((a, b) => b - a);
      expect(z).toHaveLength(3);
      expect(z[0] - z[1]).toBeCloseTo(3.12, 2);
      expect(z[1] - z[2]).toBeCloseTo(1.1, 2);
      // a road that climbs forward and to the left, wheels half a turn on
      car.wheels.forEach((q) => { q.ground = 0.1 * q.x + 0.05 * q.y; q.angle = 1.3; });
      m.update(car);
      for (const q of wheels(m).filter((x) => Math.abs(x.at.x) > 0.5)) {
        expect(q.angle).toBe(1.3);
        expect(q.at.y).toBeCloseTo(0.1 * q.at.z + 0.05 * q.at.x + c.shape.wheels!.rR, 5);
      }
      m.updatePose({ x: 0, y: 0, z: 0, h: 0, p: 0, r: 0, wheel: 2.1 });
      for (const q of wheels(m)) expect(q.angle).toBe(2.1);
    });
    it('the menu draws the two rear axles, not the one of the physics', () => {
      const m = model(id), s = { zF: 1.8, zR: -1.8, half: 0.9, rF: 0.47, rR: 0.47, wF: 0.3, wR: 0.3 };
      const bare = { ...m, shells: [], lines: [], lamps: { ...m.lamps, head: [], tail: [] } };
      const spans = (rears?: number[]) => { const x = drawCar(bare, { ...s, rears }, 0, 0).flatMap((l) => l.points.map((p) => p[0])); return [Math.min(...x), Math.max(...x.filter((v) => v < 0))]; };
      expect(spans()[0]).toBeCloseTo(-1.8 - 0.47, 1);
      expect(spans([-1.3, -2.4])[0]).toBeCloseTo(-2.4 - 0.47, 1);
      expect(spans([-1.3, -2.4])[1]).toBeCloseTo(-1.3 + 0.47, 1);
    });
  });
  it('a car whose model did not arrive is drawn as before', () => {
    const m = make('mini-cooper-s', null);
    m.refresh(new THREE.Vector3(3, 2, 7));
    expect(cost(m).segments).toBeGreaterThan(50);
  });
});
