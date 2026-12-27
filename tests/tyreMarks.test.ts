import { describe, expect, it } from 'vitest';
import { asphaltGrey } from '../src/render/nightLight';
import { ASPHALT_ALBEDO, roadGlow, WET_ASPHALT_ALBEDO } from '../src/render/lightRules';
import * as THREE from 'three';
import { Car, type CarInput } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { trackByKey } from '../src/tracks';
import {
  ASPHALT, GRASS, KERB, MARK_MIN, MARK_SLIP_FULL, kerbFlick, markIntensity, rubSpeed, rutIntensity, smokeAmount, surfaceOf, tuftAmount,
} from '../src/render/markRules';
import { MARK_CAPACITY, MARK_HALF, MARK_REACH, MARK_WHEELS, TyreMarks } from '../src/render/tyreMarks';
import { TRACE_CARS, TyreTraces } from '../src/render/tyreTraces';
import { Particles } from '../src/render/particles';
import { FIXED_LEVEL, QUALITY_LEVELS } from '../src/render/quality';

const pos = (m: TyreMarks) => m.object.geometry.attributes.position as THREE.BufferAttribute;
const ink = (m: TyreMarks) => m.object.geometry.attributes.ink as THREE.BufferAttribute;
const drawn = (m: TyreMarks) => m.object.geometry.drawRange.count / 6;
/** lay a straight mark along x at height y with wheel k: `n` points a metre apart, from x0 */
function stroke(m: TyreMarks, k: number, n: number, x0 = 0, y = 0, z = 0, shade = 1, surface = ASPHALT): void {
  for (let i = 0; i < n; i++) m.lay(k, x0 + i, y, z, 0, 1, 0, shade, surface);
}

describe('what a tyre leaves, from slip and load', () => {
  it('a tyre that rolls, or grips at its peak, leaves nothing', () => {
    for (const slip of [0, 0.3, 0.8, 1]) expect(markIntensity(slip, 1, 30)).toBe(0);
    expect(smokeAmount(1, 1, 30)).toBe(0);
    expect(smokeAmount(1.25, 1.5, 30)).toBe(0); // at the limit a tyre squeals, it does not smoke
  });

  it('the mark darkens with slip and with load, up to a full one', () => {
    let last = 0;
    for (const slip of [1.1, 1.4, 1.8, 2.2]) {
      const v = markIntensity(slip, 1, 30);
      expect(v).toBeGreaterThan(last);
      last = v;
    }
    expect(markIntensity(MARK_SLIP_FULL, 1, 30)).toBe(1);
    expect(markIntensity(12, 1, 30)).toBe(1); // a locked wheel
    expect(markIntensity(1.5, 1.4, 30)).toBeGreaterThan(markIntensity(1.5, 0.7, 30));
    expect(markIntensity(1.5, 0.35, 30)).toBeCloseTo(markIntensity(1.5, 0.7, 30) / 2, 6);
  });

  it('no load, no mark: a wheel in the air may spin as it likes', () => {
    expect(markIntensity(8, 0, 30)).toBe(0);
    expect(smokeAmount(8, 0, 30)).toBe(0);
    expect(rutIntensity(30, 8, 0, true)).toBe(0);
    expect(tuftAmount(30, 8, 0)).toBe(0);
  });

  it('the tread must rub: locked at a standstill it leaves nothing, spinning on the spot it does', () => {
    // a locked wheel on a car that stands: slip ratio -1 over the model's floor of 2 m/s, but nothing moves
    expect(rubSpeed(0, 0, 0, 2)).toBe(0);
    expect(markIntensity(10, 1, rubSpeed(0, 0, 0, 2))).toBe(0);
    // a locked wheel at 30 m/s rubs at 30 m/s
    expect(rubSpeed(-1, 0, 30, 2)).toBeCloseTo(30, 6);
    // a wheel spinning at 20 m/s on a car at rest: kappa = 20 / 2
    expect(rubSpeed(10, 0, 0, 2)).toBeCloseTo(20, 6);
    expect(markIntensity(10, 1, 20)).toBe(1);
    // a slip angle of 0.1 rad at 40 m/s rubs sideways at 4 m/s
    expect(rubSpeed(0, 0.1, 40, 2)).toBeCloseTo(4.013, 2);
    expect(markIntensity(2, 1, 1)).toBeLessThan(markIntensity(2, 1, 3));
  });

  it('a wet road takes less rubber and makes less smoke', () => {
    expect(markIntensity(3, 1, 30, true)).toBeCloseTo(markIntensity(3, 1, 30) / 2, 6);
    expect(smokeAmount(3, 1, 30, true)).toBeLessThan(smokeAmount(3, 1, 30) / 2);
    expect(smokeAmount(3, 1, 30, true)).toBeGreaterThan(0);
  });

  it('the surface is the one the physics gives the wheel', () => {
    const track = new Track(trackByKey('monza').data);
    const i = 300, s = track.samples[i];
    const at = (lat: number) => {
      const t = track.terrainAt(s.x + s.nx * lat, s.z + s.nz * lat, [i]);
      return surfaceOf(t.mu, t.kerb);
    };
    expect(at(0)).toBe(ASPHALT);
    expect(at(track.halfWidth(i) + 12)).toBe(GRASS);
    expect(surfaceOf(0.9, 1)).toBe(KERB);
    expect(surfaceOf(1, 0)).toBe(ASPHALT);
  });

  it('on the grass a car that rolls leaves two ruts, one that slides four', () => {
    expect(rutIntensity(20, 0.2, 1, true)).toBeGreaterThan(MARK_MIN);
    expect(rutIntensity(20, 0.2, 1, false)).toBe(0);
    expect(rutIntensity(20, 3, 1, false)).toBeGreaterThan(rutIntensity(20, 0.2, 1, true));
    expect(rutIntensity(1, 3, 1, true)).toBe(0); // at walking pace, nothing
  });

  it('grass flies at speed, a kerb is struck at speed', () => {
    expect(tuftAmount(3, 1, 1)).toBe(0);
    expect(tuftAmount(40, 1, 1)).toBeGreaterThan(tuftAmount(15, 1, 1));
    expect(tuftAmount(20, 3, 1)).toBeGreaterThan(tuftAmount(20, 0.5, 1));
    expect(kerbFlick(5)).toBe(0);
    expect(kerbFlick(20)).toBeGreaterThan(0);
    expect(kerbFlick(200)).toBeLessThanOrEqual(6);
  });
});

describe('tyre marks: segments', () => {
  it('nothing is laid while the tyre does not slide', () => {
    const m = new TyreMarks({}, 64, 0);
    for (let i = 0; i < 50; i++) m.lay(0, i, 0, 0, 0, 1, 0, 0, ASPHALT);
    for (let i = 0; i < 50; i++) m.lay(0, i, 0, 0, 0, 1, 0, MARK_MIN * 0.9, ASPHALT);
    expect(m.laid).toBe(0);
    expect(drawn(m)).toBe(0);
    expect(pos(m).version).toBe(0);
  });

  it('a ribbon as wide as a tread, from the first point to the last, each segment joined to the one before', () => {
    const m = new TyreMarks({}, 64, 0);
    m.lay(0, 0, 5, 0, 0, 1, 0, 1, ASPHALT); // pen down: nothing to draw yet
    expect(m.laid).toBe(0);
    m.lay(0, 0.2, 5, 0, 0, 1, 0, 1, ASPHALT); // not far enough for a segment
    expect(m.laid).toBe(0);
    m.lay(0, 1, 5, 0, 0, 1, 0, 1, ASPHALT);
    expect(m.laid).toBe(1);
    expect(drawn(m)).toBe(1);
    const p = pos(m).array as Float32Array;
    // four corners: the start and the end, MARK_HALF either side, just above the ground
    expect([p[0], p[3], p[6], p[9]]).toEqual([0, 0, 1, 1]);
    expect(Math.abs(p[2] - p[5])).toBeCloseTo(2 * MARK_HALF, 6);
    expect(Math.abs(p[8] - p[11])).toBeCloseTo(2 * MARK_HALF, 6);
    for (const y of [p[1], p[4], p[7], p[10]]) { expect(y).toBeGreaterThan(5); expect(y).toBeLessThan(5.02); }
    // it comes in from nothing
    expect(Array.from((ink(m).array as Float32Array).subarray(0, 4))).toEqual([0, 0, 1, 1]);
    // round a bend: the next segment starts on the corners this one ended on
    m.lay(0, 2, 5, 1, 0, 1, 0, 0.5, ASPHALT);
    expect(Array.from(p.subarray(12, 18))).toEqual(Array.from(p.subarray(6, 12)));
    expect(Array.from((ink(m).array as Float32Array).subarray(4, 8))).toEqual([1, 1, 0.5, 0.5]);
  });

  it('lies in the plane of the ground: on a slope the ribbon tilts with it', () => {
    const m = new TyreMarks({}, 64, 0);
    // ground rising 20% towards +z; the wheel goes along x
    const n = new THREE.Vector3(0, 1, -0.2).normalize();
    m.lay(0, 0, 0, 0, n.x, n.y, n.z, 1, ASPHALT);
    m.lay(0, 1, 0, 0, n.x, n.y, n.z, 1, ASPHALT);
    const p = pos(m).array as Float32Array;
    const across = new THREE.Vector3(p[6] - p[9], p[7] - p[10], p[8] - p[11]);
    expect(across.length()).toBeCloseTo(2 * MARK_HALF, 5);
    expect(Math.abs(across.dot(n))).toBeLessThan(1e-6);
    expect(Math.abs(across.y / across.z)).toBeCloseTo(0.2, 5);
  });

  it('the pen lifts: the ribbon thins out over its last segment and the next one is a new ribbon', () => {
    const m = new TyreMarks({}, 64, 0);
    stroke(m, 0, 4);
    expect(m.laid).toBe(3);
    const q = ink(m).array as Float32Array;
    expect(Array.from(q.subarray(8, 12))).toEqual([1, 1, 1, 1]);
    m.lay(0, 4, 0, 0, 0, 1, 0, 0, ASPHALT);
    expect(Array.from(q.subarray(8, 12))).toEqual([1, 1, 0, 0]);
    // sliding again further on: nothing joins the two
    stroke(m, 0, 2, 20);
    expect(m.laid).toBe(4);
    expect((pos(m).array as Float32Array)[36]).toBe(20);
    expect(Array.from(q.subarray(12, 16))).toEqual([0, 0, 1, 1]);
  });

  it('a car that is moved (restart, back on the track) drags no mark behind it, and the marks stay', () => {
    const m = new TyreMarks({}, 64, 0);
    stroke(m, 0, 4);
    m.lay(0, 300, 0, 0, 0, 1, 0, 1, ASPHALT); // put somewhere else without a word
    expect(m.laid).toBe(3);
    stroke(m, 0, 3, 301);
    const p = pos(m).array as Float32Array;
    for (let s = 0; s < m.laid; s++) expect(Math.abs(p[s * 12 + 6] - p[s * 12])).toBeLessThan(2);
    m.liftAll();
    expect(drawn(m)).toBe(m.laid);
    m.clear();
    expect(drawn(m)).toBe(0);
    expect(m.laid).toBe(0);
  });

  it('each wheel has its own ribbon', () => {
    const m = new TyreMarks({}, 64, 0);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) m.lay(k, i, 0, k * 2, 0, 1, 0, 1, ASPHALT);
    expect(m.laid).toBe(12);
    const p = pos(m).array as Float32Array;
    // every segment stays on its own wheel's line
    for (let s = 0; s < 12; s++) expect(Math.abs((p[s * 12 + 2] + p[s * 12 + 5]) / 2 - (p[s * 12 + 8] + p[s * 12 + 11]) / 2)).toBeLessThan(1e-6);
  });

  it('a rut in the grass is another ribbon than the mark on the asphalt, and is told apart in the buffer', () => {
    const m = new TyreMarks({}, 64, 0);
    stroke(m, 0, 3);
    stroke(m, 0, 3, 3, 0, 0, 0.4, GRASS);
    const q = ink(m).array as Float32Array;
    expect(Array.from(q.subarray(0, 8))).toEqual([0, 0, 1, 1, 1, 1, 0, 0]); // the asphalt mark ended at the grass
    expect(q[8]).toBe(2); // the rut begins from nothing: 2 = grass, + its ink
    expect(q[10]).toBeCloseTo(2.4, 6);
    // a kerb is part of the road's ribbon
    const k = new TyreMarks({}, 64, 0);
    stroke(k, 0, 3);
    stroke(k, 0, 3, 3, 0, 0, 1, KERB);
    expect(Array.from((ink(k).array as Float32Array).subarray(8, 12))).toEqual([1, 1, 1, 1]);
  });
});

describe('tyre marks: as few segments as say the same', () => {
  it('down a straight a segment grows to its full reach; round a bend they are short; the tail is laid when the pen lifts', () => {
    const m = new TyreMarks({}, 4096);
    // a locked wheel at 50 m/s, 60 frames a second, for 100 m
    for (let i = 0; i <= 120; i++) m.lay(0, (i * 50) / 60, 0, 0, 0, 1, 0, 1, ASPHALT);
    const straight = m.laid;
    expect(straight).toBeLessThanOrEqual(Math.ceil(100 / MARK_REACH) + 1);
    expect(straight).toBeGreaterThanOrEqual(Math.floor(100 / (MARK_REACH + 50 / 60)));
    m.lift(0);
    const p = pos(m).array as Float32Array;
    // nothing of the 100 m is missing: the last segment ends where the wheel was last seen
    let end = 0;
    for (let s = 0; s < m.laid; s++) end = Math.max(end, p[s * 12 + 6]);
    expect(end).toBeCloseTo(100, 4);
    const q = ink(m).array as Float32Array;
    expect(q[(m.laid - 1) * 4 + 2]).toBe(0);
    // the same length round a circle of 20 m radius: every segment stays close to the arc
    const c = new TyreMarks({}, 4096);
    for (let i = 0; i <= 120; i++) { const a = ((i * 50) / 60) / 20; c.lay(0, 20 * Math.sin(a), 0, 20 * (1 - Math.cos(a)), 0, 1, 0, 1, ASPHALT); }
    expect(c.laid).toBeGreaterThan(straight * 2);
    const cp = pos(c).array as Float32Array;
    for (let s = 0; s < c.laid; s++) {
      const mx = (cp[s * 12] + cp[s * 12 + 3] + cp[s * 12 + 6] + cp[s * 12 + 9]) / 4, mz = (cp[s * 12 + 2] + cp[s * 12 + 5] + cp[s * 12 + 8] + cp[s * 12 + 11]) / 4;
      expect(Math.abs(Math.hypot(mx, mz - 20) - 20)).toBeLessThan(0.03);
    }
  });

  it('a mark that darkens or fades is followed step by step', () => {
    const m = new TyreMarks({}, 4096);
    for (let i = 0; i <= 12; i++) m.lay(0, i * 0.5, 0, 0, 0, 1, 0, 0.1 + i * 0.07, ASPHALT);
    const q = ink(m).array as Float32Array;
    for (let s = 1; s < m.laid; s++) expect(q[s * 4 + 2] - q[s * 4]).toBeLessThan(0.3);
    expect(m.laid).toBeGreaterThanOrEqual(4);
  });
});

describe('tyre marks: the two levels of a bridge', () => {
  it('a mark is at the height of the ground the wheel stood on, whatever lies under or over it', () => {
    const m = new TyreMarks({}, 64, 0);
    stroke(m, 0, 5, 0, 32); // on the deck
    stroke(m, 4, 5, 0, 25); // another car on the road below, same place on the map
    const p = pos(m).array as Float32Array;
    for (let s = 0; s < 4; s++) for (const c of [1, 4, 7, 10]) expect(p[s * 12 + c]).toBeCloseTo(32, 1);
    for (let s = 4; s < 8; s++) for (const c of [1, 4, 7, 10]) expect(p[s * 12 + c]).toBeCloseTo(25, 1);
  });

  it('a wheel whose ground drops to the lower road in one frame (off the end of a deck) leaves no curtain between the two', () => {
    const m = new TyreMarks({}, 64, 0);
    stroke(m, 0, 4, 0, 32);
    stroke(m, 0, 4, 4, 25);
    const p = pos(m).array as Float32Array;
    for (let s = 0; s < m.laid; s++) expect(Math.abs(p[s * 12 + 7] - p[s * 12 + 1])).toBeLessThan(0.5);
  });

  it('on the Suzuka bridge the marks of a car on the deck are at the deck, 7 m above the road it crosses', () => {
    const track = new Track(trackByKey('suzuka').data);
    const cross = track.bridges[0].span.over;
    const deckY = track.samples[cross.upper].y, lowY = track.samples[cross.lower].y;
    expect(deckY - lowY).toBeGreaterThan(5);
    for (const [index, level] of [[cross.upper, deckY], [cross.lower, lowY]] as const) {
      const car = new Car(carById('ferrari-f40').params);
      const sim = new Sim(car, track);
      const from = (index - 20 + track.samples.length) % track.samples.length;
      sim.seedGround(from);
      car.reset(track.samples[from].x, track.samples[from].z, track.headingAt(from));
      car.setSpeed(30);
      car.assists.abs = false;
      const marks = new TyreMarks({}, 512);
      const traces = new TyreTraces(marks, null);
      const brake: CarInput = { throttle: 0, brake: 1, steer: 0, handbrake: 0 };
      for (let f = 0; f < 90; f++) {
        for (let k = 0; k < 16; k++) sim.step(1 / 960, brake);
        traces.car(0, car, 1 / 60);
      }
      expect(marks.laid).toBeGreaterThan(20);
      const p = pos(marks).array as Float32Array;
      for (let s = 0; s < marks.laid; s++) expect(Math.abs(p[s * 12 + 7] - level)).toBeLessThan(2.5);
    }
  });
});

describe('tyre marks: the ring', () => {
  it('the oldest segments are written over: thirty minutes of every wheel sliding hold what the first second did', () => {
    const m = new TyreMarks();
    const g = m.object.geometry;
    const arrays = [pos(m).array, ink(m).array, g.attributes.ring.array, g.index!.array];
    const bytes = m.bytes;
    expect(bytes).toBeLessThan(2 * 1024 * 1024);
    // eight cars at 60 m/s, a frame every 1/60 s, every wheel leaving a mark, for half an hour
    const frames = 30 * 60 * 60;
    for (let f = 0; f < frames; f++) {
      for (let k = 0; k < MARK_WHEELS; k++) m.lay(k, f, 0, k, 0, 1, 0, 1, ASPHALT);
      // the renderer uploads and empties the lists every frame; here, every hundredth
      if (f % 100 === 0) { pos(m).clearUpdateRanges(); ink(m).clearUpdateRanges(); }
      expect(pos(m).updateRanges.length).toBeLessThanOrEqual(2);
    }
    expect(m.laid).toBeGreaterThan(MARK_CAPACITY * 60);
    expect(m.count).toBe(MARK_CAPACITY);
    expect(drawn(m)).toBe(MARK_CAPACITY);
    expect(m.bytes).toBe(bytes);
    expect([pos(m).array, ink(m).array, g.attributes.ring.array, g.index!.array]).toEqual(arrays);
    arrays.forEach((a, i) => expect([pos(m).array, ink(m).array, g.attributes.ring.array, g.index!.array][i]).toBe(a));
    // what is in the ring is the end of the half hour
    const p = pos(m).array as Float32Array;
    let oldest = Infinity;
    for (let s = 0; s < MARK_CAPACITY; s++) oldest = Math.min(oldest, p[s * 12 + 6]);
    expect(oldest).toBeGreaterThan(frames - 1 - (MARK_CAPACITY / MARK_WHEELS + 1) * 3);
  }, 60_000);

  it('uploads only what was written since the last upload', () => {
    const m = new TyreMarks({}, 100, 0);
    const a = pos(m), q = ink(m);
    stroke(m, 0, 2);
    expect(a.updateRanges).toEqual([{ start: 0, count: 12 }]);
    expect(q.updateRanges).toEqual([{ start: 0, count: 4 }]);
    stroke(m, 0, 2, 2);
    expect(a.updateRanges).toEqual([{ start: 0, count: 36 }]);
    // the renderer empties the list after each upload
    a.clearUpdateRanges(); q.clearUpdateRanges();
    const v = a.version;
    m.lay(0, 4, 0, 0, 0, 1, 0, 1, ASPHALT);
    expect(a.version).toBe(v + 1);
    expect(a.updateRanges).toEqual([{ start: 36, count: 12 }]);
    expect(q.updateRanges).toEqual([{ start: 12, count: 4 }]);
    // where the ring wraps: one span at each end, never the whole buffer for a few segments
    a.clearUpdateRanges(); q.clearUpdateRanges();
    stroke(m, 1, 93, 0, 0, 5);
    expect(m.laid).toBe(96);
    a.clearUpdateRanges();
    stroke(m, 1, 8, 93, 0, 5);
    expect(m.laid).toBe(104);
    expect([...a.updateRanges].sort((x, y) => x.start - y.start)).toEqual([{ start: 0, count: 4 * 12 }, { start: 96 * 12, count: 4 * 12 }]);
  });

  it('tells the shader where the ring begins, so the oldest marks fade before they are written over', () => {
    const m = new TyreMarks({}, 10, 0);
    const u = (m.object.material as THREE.ShaderMaterial).uniforms;
    stroke(m, 0, 8);
    expect(u.uHead.value).toBe(7);
    stroke(m, 0, 8, 8);
    expect(m.laid).toBe(15);
    expect(u.uHead.value).toBe(5);
    expect(u.uCap.value).toBe(10);
  });
});

describe('tyre marks: the quality steps', () => {
  it('ALTA and MEDIA draw every mark, BASSA the newest quarter; the marks are laid all the same', () => {
    expect(QUALITY_LEVELS[FIXED_LEVEL.alta].marks).toBe(1);
    expect(QUALITY_LEVELS[FIXED_LEVEL.media].marks).toBe(1);
    expect(QUALITY_LEVELS[FIXED_LEVEL.bassa].marks).toBe(0.25);
    for (let i = 1; i < QUALITY_LEVELS.length; i++) expect(QUALITY_LEVELS[i].marks).toBeLessThanOrEqual(QUALITY_LEVELS[i - 1].marks);
    const m = new TyreMarks({}, 1000, 0);
    const u = (m.object.material as THREE.ShaderMaterial).uniforms;
    expect(u.uKeep.value).toBe(1000);
    m.setShare(0.25);
    expect(u.uKeep.value).toBe(250);
    expect(m.object.visible).toBe(true);
    stroke(m, 0, 50);
    expect(m.laid).toBe(49);
    m.setShare(0);
    expect(m.object.visible).toBe(false);
    stroke(m, 0, 50, 50);
    expect(m.laid).toBe(99); // a step up finds them there
    m.setShare(1);
    expect(m.object.visible).toBe(true);
    expect(u.uKeep.value).toBe(1000);
  });

  it('the mark is darker than the asphalt in every weather; at night and in the rain it has its own look', () => {
    const rubber = (look: { night?: boolean; wet?: boolean }) => ((new TyreMarks(look, 8).object.material as THREE.ShaderMaterial).uniforms.uRubber.value as THREE.Vector4);
    const day = rubber({});
    expect(day.w).toBeGreaterThan(0.5); // it hides most of the road's own light under it
    // at half ink and at a full mark (body + ribs at their brightest)
    for (const a of [0.5, 1.4]) {
      const over = (road: number, r: THREE.Vector4) => road * (1 - Math.min(1, r.w * a)) + r.x * a;
      for (const wet of [false, true]) {
        expect(over(asphaltGrey({ wet }), rubber({ wet }))).toBeLessThan(asphaltGrey({ wet }) * 0.75);
        const pool = roadGlow(1, wet ? WET_ASPHALT_ALBEDO : ASPHALT_ALBEDO), r = rubber({ night: true, wet });
        expect(over(pool, new THREE.Vector4(r.x * (1 - Math.exp(-1)), 0, 0, r.w))).toBeLessThan(pool * 0.75);
      }
    }
    // not a painted black either
    expect(day.x).toBeGreaterThan(0);
    expect(rubber({ night: true, wet: true }).x).toBeLessThan(rubber({ night: true }).x);
    const mat = new TyreMarks({ night: true }, 8).object.material as THREE.ShaderMaterial;
    expect(mat.uniforms.uNlBeamPos).toBeDefined(); // lit by the headlights
    expect(mat.depthWrite).toBe(false);
    expect(mat.polygonOffset).toBe(true);
    expect(mat.polygonOffsetFactor).toBeLessThan(0); // in front of the road fill, which is pushed back
  });
});

describe('tyre traces: from the physics to the track', () => {
  const track = new Track(trackByKey('monza').data);
  const I0 = 40;
  function onStraight(speed: number): { car: Car; sim: Sim } {
    const car = new Car(carById('ferrari-f40').params);
    const sim = new Sim(car, track);
    const s = track.samples[I0];
    sim.seedGround(I0);
    car.reset(s.x, s.z, track.headingAt(I0));
    car.setSpeed(speed);
    car.gear = 3;
    return { car, sim };
  }
  function run(car: Car, sim: Sim, traces: TyreTraces, input: CarInput, seconds: number, c = 0): void {
    for (let f = 0; f < seconds * 60; f++) {
      for (let k = 0; k < 16; k++) sim.step(1 / 960, input);
      traces.car(c, car, 1 / 60);
    }
  }

  it('a car driven tidily leaves nothing', () => {
    const { car, sim } = onStraight(40);
    const marks = new TyreMarks({}, 512);
    run(car, sim, new TyreTraces(marks, new Particles()), { throttle: 0.3, brake: 0, steer: 0, handbrake: 0 }, 3);
    expect(marks.laid).toBe(0);
  });

  it('locked brakes leave four marks, on the ground under the wheels', () => {
    const { car, sim } = onStraight(45);
    car.assists.abs = false;
    const marks = new TyreMarks({}, 2048);
    const x0 = car.x, z0 = car.z;
    run(car, sim, new TyreTraces(marks, new Particles()), { throttle: 0, brake: 1, steer: 0, handbrake: 0 }, 2);
    const run2 = Math.hypot(car.x - x0, car.z - z0);
    expect(run2).toBeGreaterThan(40);
    // every wheel that locked drew its ribbon for most of the way, in segments of a couple of metres
    expect(marks.laid).toBeGreaterThan(40);
    const p = pos(marks).array as Float32Array;
    for (let s = 0; s < marks.laid; s++) {
      const x = (p[s * 12 + 6] + p[s * 12 + 9]) / 2, z = (p[s * 12 + 8] + p[s * 12 + 11]) / 2, y = (p[s * 12 + 7] + p[s * 12 + 10]) / 2;
      const ground = track.heightAt(x, z, [I0]);
      expect(y - ground).toBeGreaterThan(0);
      expect(y - ground).toBeLessThan(0.05);
    }
  });

  it('with ABS the same stop leaves far less', () => {
    const lay = (abs: boolean): number => {
      const { car, sim } = onStraight(45);
      car.assists.abs = abs;
      const marks = new TyreMarks({}, 2048);
      run(car, sim, new TyreTraces(marks, null), { throttle: 0, brake: 1, steer: 0, handbrake: 0 }, 2);
      const q = ink(marks).array as Float32Array;
      let sum = 0;
      for (let s = 0; s < marks.laid; s++) sum += q[s * 4 + 2];
      return sum;
    };
    expect(lay(true)).toBeLessThan(lay(false) * 0.5);
  });

  it('the opponents leave theirs too, each on its own wheels; a ninth car is not followed', () => {
    const marks = new TyreMarks({}, 4096);
    const traces = new TyreTraces(marks, null);
    const a = onStraight(45), b = onStraight(45);
    a.car.assists.abs = b.car.assists.abs = false;
    const brake: CarInput = { throttle: 0, brake: 1, steer: 0, handbrake: 0 };
    run(a.car, a.sim, traces, brake, 1, 0);
    const alone = marks.laid;
    run(b.car, b.sim, traces, brake, 1, 3);
    expect(marks.laid).toBeGreaterThan(alone * 1.8);
    const before = marks.laid;
    const c = onStraight(45);
    c.car.assists.abs = false;
    run(c.car, c.sim, traces, brake, 1, TRACE_CARS);
    expect(marks.laid).toBe(before);
  });

  it('moving the cars ends every ribbon and clears the air', () => {
    const { car, sim } = onStraight(45);
    car.assists.abs = false;
    const marks = new TyreMarks({}, 2048);
    const particles = new Particles();
    const traces = new TyreTraces(marks, particles);
    const camera = new THREE.PerspectiveCamera();
    camera.updateMatrixWorld(true);
    run(car, sim, traces, { throttle: 0, brake: 1, steer: 0, handbrake: 0 }, 1);
    particles.update(1 / 60, camera);
    expect(particles.object.geometry.drawRange.count).toBeGreaterThan(0); // the smoke of the locked wheels
    const laid = marks.laid;
    traces.moved();
    particles.update(1 / 60, camera);
    expect(particles.object.geometry.drawRange.count).toBe(0);
    expect(marks.laid).toBe(laid);
    expect(drawn(marks)).toBe(laid);
  });
});
