import { buildSky } from '../src/render/weather';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ASPHALT_ALBEDO, BEAM_END, BEAM_HALF, BEAM_SPILL, BRAKE_HOLD, BRAKE_OFF, BRAKE_ON, MAX_BEAMS, NIGHT_AMBIENT, PAINT_FLOOR, SIGN_GAIN,
  FLOOD_REACH, floodLight, floodMap,
  SPRAY_FROM, SPRAY_FULL, SPRAY_LENGTH, SPRAY_VEIL_MAX, WET_ASPHALT_ALBEDO,
  beamLight, brakeLamp, brakePedal, brakingByDecel, lampsPlayerBrake, lampsReverse, lampsRivalBrake, litLevel, packLamps,
  roadGlow, sprayAmount, sprayVeil, wetMirror,
} from '../src/render/lightRules';
import { QUALITY_LEVELS } from '../src/render/quality';
import { CarLamps, type LampOutlines } from '../src/render/carLights';
import { Atmosphere } from '../src/render/atmosphere';
import { BEAM_UNIFORMS, REFLECTIONS, lit, roadFill, roadMaterial } from '../src/render/nightLight';
import { Spray, SprayVeil } from '../src/render/spray';
import { buildTrackModel, ROAD_SURFACE } from '../src/render/trackModel';
import { CarModel } from '../src/render/carModel';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { ReplayBuffer } from '../src/replay';

describe('headlights: how far and how wide they light', () => {
  it('brightest right ahead of the lamps, falling with the distance, gone where the beam ends', () => {
    expect(beamLight(2, 0)).toBeGreaterThan(0.95);
    let before = Infinity;
    for (let d = 2; d <= BEAM_END + 20; d += 4) {
      const l = beamLight(d, 0);
      expect(l, `at ${d} m`).toBeLessThanOrEqual(before + 1e-9);
      before = l;
    }
    expect(beamLight(BEAM_HALF, 0)).toBeCloseTo(0.5, 1);
    expect(beamLight(BEAM_END, 0)).toBeCloseTo(0, 6);
    expect(beamLight(400, 0)).toBe(0);
  });

  it('a cone: full on the axis, less towards its edge, nothing beside the road far ahead; the same left and right', () => {
    const d = 40;
    expect(beamLight(d, 3)).toBeCloseTo(beamLight(d, 0), 1); // the whole road width is lit at braking distance
    expect(beamLight(d, 14)).toBeLessThan(beamLight(d, 3));
    expect(beamLight(d, 14)).toBeGreaterThan(0);
    expect(beamLight(d, 30)).toBeLessThan(1e-6);
    expect(beamLight(d, -9)).toBe(beamLight(d, 9));
  });

  it('behind the lamps only the spill is left: the car itself and the road under it, not what follows', () => {
    expect(beamLight(-1, 0)).toBeGreaterThan(BEAM_SPILL * 0.9);
    expect(beamLight(-1, 0)).toBeLessThanOrEqual(BEAM_SPILL);
    expect(beamLight(-25, 0)).toBeLessThan(0.001);
    for (const v of [beamLight(0, 0), beamLight(-3, 2), beamLight(1e-9, 5)]) expect(Number.isFinite(v)).toBe(true);
  });

  it('what a line shows: the sky\'s faint light alone in the dark, the beams on top, signs more, cars never lost', () => {
    expect(litLevel(0, NIGHT_AMBIENT)).toBe(NIGHT_AMBIENT);
    expect(NIGHT_AMBIENT).toBeGreaterThan(0.04); // the land has a shape
    expect(NIGHT_AMBIENT).toBeLessThan(0.2); // and it is night
    expect(litLevel(0.2, NIGHT_AMBIENT, 0, SIGN_GAIN)).toBeGreaterThan(litLevel(0.2, NIGHT_AMBIENT) * 2);
    expect(litLevel(0, NIGHT_AMBIENT, PAINT_FLOOR)).toBe(PAINT_FLOOR);
    expect(litLevel(9, NIGHT_AMBIENT)).toBeLessThanOrEqual(1.15);
    // a brake board 100 m away is readable in the beam: a third of full white or more
    expect(litLevel(beamLight(100, 6), NIGHT_AMBIENT, 0, SIGN_GAIN)).toBeGreaterThan(0.33);
  });

  it('the pool on the road is faint, and fainter in the wet (the water sends the light on ahead)', () => {
    expect(WET_ASPHALT_ALBEDO).toBeLessThan(ASPHALT_ALBEDO / 2);
    expect(roadGlow(0)).toBe(0);
    expect(roadGlow(1)).toBeGreaterThan(roadGlow(0.3));
    // a pack of cars lighting the same patch: brighter than one, never a white road (and under what the glow picks up, 0.1)
    expect(roadGlow(4)).toBeGreaterThan(roadGlow(1));
    expect(roadGlow(4)).toBeLessThan(roadGlow(1) * 1.7);
    expect(roadGlow(100)).toBeLessThanOrEqual(0.1);
    expect(roadGlow(1, WET_ASPHALT_ALBEDO)).toBeLessThan(roadGlow(1) / 2);
  });
});

describe('floodlights (the night races)', () => {
  it('a pole lights the ground under it and nothing beyond its reach', () => {
    expect(floodLight(0)).toBe(1);
    expect(floodLight(FLOOD_REACH)).toBe(0);
    expect(floodLight(500)).toBe(0);
    for (let r = 5; r <= FLOOD_REACH; r += 5) expect(floodLight(r)).toBeLessThan(floodLight(r - 5));
  });

  it('poles in a row make a lit road; a stretch without poles stays dark; the edge of the map is dark', () => {
    // a row of poles every 55 m along x, then 600 m with none, then one more row
    const poles: number[] = [];
    for (let x = 0; x <= 550; x += 55) poles.push(x, 0);
    for (let x = 1150; x <= 1700; x += 55) poles.push(x, 0);
    const m = floodMap(poles);
    const at = (x: number, z: number): number => m.data[Math.floor(((z - m.minZ) / m.span) * m.size) * m.size + Math.floor(((x - m.minX) / m.span) * m.size)] / 255;
    for (let x = 30; x <= 520; x += 35) expect(at(x, 0), `lit at ${x}`).toBeGreaterThan(0.55);
    expect(at(850, 0)).toBe(0); // the gap: headlights only
    expect(at(275, 60)).toBeLessThan(at(275, 0) * 0.5); // away from the road it fades
    expect(at(275, 150)).toBe(0);
    for (let k = 0; k < m.size; k++) {
      expect(m.data[k]).toBe(0);
      expect(m.data[(m.size - 1) * m.size + k]).toBe(0);
      expect(m.data[k * m.size]).toBe(0);
      expect(m.data[k * m.size + m.size - 1]).toBe(0);
    }
    expect(floodMap([]).data).toEqual(new Uint8Array(1)); // a circuit without floodlights
  });
});

describe('brake lights', () => {
  it('on with the pedal, off when it is released, after a moment', () => {
    let held = 0;
    held = brakeLamp(held, 0, 0.016);
    expect(held).toBe(0);
    held = brakeLamp(held, BRAKE_ON, 0.016);
    expect(held).toBeGreaterThan(0);
    // released: they stay for the hold, then go off
    let t = 0;
    while (held > 0 && t < 1) { held = brakeLamp(held, 0, 0.01); t += 0.01; }
    expect(t).toBeGreaterThanOrEqual(BRAKE_HOLD - 0.011);
    expect(t).toBeLessThan(BRAKE_HOLD + 0.03);
  });

  it('a foot resting under the threshold does not light them; a pedal eased to a little keeps them lit', () => {
    expect(brakeLamp(0, (BRAKE_ON + BRAKE_OFF) / 2, 0.016)).toBe(0);
    expect(brakeLamp(BRAKE_HOLD, (BRAKE_ON + BRAKE_OFF) / 2, 5)).toBe(BRAKE_HOLD);
  });

  it('a pedal pumped ten times a second (ABS, the AI) is a steady light, not a flicker', () => {
    let held = 0, offFrames = 0;
    for (let k = 0; k < 600; k++) {
      const pedal = Math.floor(k / 3) % 2 ? 0.8 : 0; // 50 ms on, 50 ms off at 60 Hz
      held = brakeLamp(held, pedal, 1 / 60);
      if (k > 6 && held <= 0) offFrames++;
    }
    expect(offFrames).toBe(0);
  });

  it('in reverse with the automatic gearbox the pedals swap: the throttle is the brake', () => {
    expect(brakePedal({ throttle: 0, brake: 0.7 }, 3, false)).toBe(0.7);
    expect(brakePedal({ throttle: 0.6, brake: 0 }, -1, false)).toBe(0.6);
    expect(brakePedal({ throttle: 0.6, brake: 0.1 }, -1, true)).toBe(0.1);
  });

  it('from speeds alone: braking is slowing harder than lifting off', () => {
    expect(brakingByDecel(50, 49.9, 1 / 30)).toBe(false); // 3 m/s²: drag and engine braking
    expect(brakingByDecel(50, 49.7, 1 / 30)).toBe(true); // 9 m/s²
    expect(brakingByDecel(50, 51, 1 / 30)).toBe(false);
    expect(brakingByDecel(50, 40, 0)).toBe(false);
  });

  it('a replay frame keeps the lamps of every car in one number', () => {
    const bits = packLamps(true, false, [false, true, true]);
    expect(lampsPlayerBrake(bits)).toBe(true);
    expect(lampsReverse(bits)).toBe(false);
    expect([0, 1, 2, 3].map((k) => lampsRivalBrake(bits, k))).toEqual([false, true, true, false]);
    expect(lampsReverse(packLamps(false, true, []))).toBe(true);
    expect(packLamps(false, false, [false, false])).toBe(0);
    // between two recorded frames the lamps are those of the nearer one (no half-lit lamp)
    const buf = new ReplayBuffer(10);
    const f = (t: number, lamps: number) => ({ t, x: t, y: 0, z: 0, h: 0, p: 0, r: 0, steer: 0, wheel: 0, rpm: 1, throttle: 0, gear: 1, speed: 1, slip: 0, lamps });
    buf.push(f(0, 0)); buf.push(f(1, 1));
    expect(buf.at(0.4)!.lamps).toBe(0);
    expect(buf.at(0.6)!.lamps).toBe(1);
  });

  it('the lenses: red at the tail by day, lit at night, brighter than white and filled under braking, a white lamp in reverse', () => {
    const quad = (x: number, z: number): [number, number, number][] => [[x, 0.4, z], [x, 0.6, z], [x, 0.6, z + 0.1], [x, 0.4, z + 0.1]];
    const lenses: LampOutlines = { head: [quad(-0.8, 2), quad(0.8, 2)], tail: [quad(-0.8, -2), quad(0.8, -2)], reverse: [quad(0, -2)], beam: { y: 0.5, z: 2.1 } };
    const drawn = (l: CarLamps): { segments: number; maxRed: number; maxWhite: number } => {
      const p = l.object.geometry.attributes.position.array, c = l.object.geometry.attributes.color.array;
      let segments = 0, maxRed = 0, maxWhite = 0;
      for (let v = 0; v < p.length / 3; v += 2) {
        if (p[v * 3] === p[v * 3 + 3] && p[v * 3 + 1] === p[v * 3 + 4] && p[v * 3 + 2] === p[v * 3 + 5]) continue;
        segments++;
        if (c[v * 3 + 1] < c[v * 3] / 2) maxRed = Math.max(maxRed, c[v * 3]); else maxWhite = Math.max(maxWhite, c[v * 3 + 1]);
      }
      return { segments, maxRed, maxWhite };
    };
    const day = new CarLamps(lenses, false), night = new CarLamps(lenses, true);
    const dayOff = drawn(day), nightOff = drawn(night);
    expect(dayOff.segments).toBe(16); // four lenses, outlined
    expect(dayOff.maxRed).toBeLessThan(0.6);
    expect(dayOff.maxWhite).toBeLessThanOrEqual(1);
    expect(nightOff.maxRed).toBeGreaterThan(1); // tail lights on
    expect(nightOff.maxWhite).toBeGreaterThan(1.5); // headlights on
    expect(nightOff.segments).toBeGreaterThan(dayOff.segments);
    day.set(true);
    night.set(true);
    const dayBrake = drawn(day), nightBrake = drawn(night);
    expect(dayBrake.maxRed).toBeGreaterThan(2);
    expect(dayBrake.segments).toBe(dayOff.segments + 14); // seven strokes a lens
    expect(nightBrake.maxRed).toBeGreaterThan(nightOff.maxRed * 1.5);
    day.set(false);
    expect(drawn(day)).toEqual(dayOff);
    day.set(false, true);
    expect(drawn(day).segments).toBe(dayOff.segments + 7); // the one lens of the reverse, filled
    expect(day.headY).toBeCloseTo(0.5, 6);
    expect(day.frontZ).toBeCloseTo(2.1, 6);
  });
});

describe('spray', () => {
  it('none in the dry or at walking pace; it grows with speed, faster than the speed itself, to a full plume', () => {
    expect(sprayAmount(80, false)).toBe(0);
    expect(sprayAmount(SPRAY_FROM, true)).toBe(0);
    expect(sprayAmount(3, true)).toBe(0);
    let before = 0;
    for (let v = SPRAY_FROM + 1; v <= SPRAY_FULL; v += 3) {
      const a = sprayAmount(v, true);
      expect(a).toBeGreaterThan(before);
      before = a;
    }
    expect(sprayAmount(SPRAY_FULL, true)).toBeCloseTo(1, 6);
    expect(sprayAmount(120, true)).toBe(1);
    expect(sprayAmount(-30, true)).toBe(sprayAmount(30, true));
    const mid = (SPRAY_FROM + SPRAY_FULL) / 2;
    expect(sprayAmount(mid, true)).toBeLessThan(0.5);
  });

  it('the veil: thickest a few metres behind the car ahead, thinner further back and to the side, never over what the road needs', () => {
    expect(sprayVeil(8, 0, 1)).toBeGreaterThan(sprayVeil(25, 0, 1));
    expect(sprayVeil(25, 0, 1)).toBeGreaterThan(sprayVeil(40, 0, 1));
    expect(sprayVeil(SPRAY_LENGTH + 1, 0, 1)).toBe(0);
    expect(sprayVeil(8, 0, 1)).toBeGreaterThan(sprayVeil(8, 3, 1));
    expect(sprayVeil(8, 12, 1)).toBeLessThan(0.01);
    expect(sprayVeil(8, 0, 0.3)).toBeLessThan(sprayVeil(8, 0, 1));
    expect(sprayVeil(-2, 0, 1)).toBe(0); // ahead of it the air is clear
    expect(sprayVeil(8, 0, 0)).toBe(0);
    let most = 0;
    for (let b = 0; b < 60; b += 0.5) for (let l = -6; l <= 6; l += 0.5) most = Math.max(most, sprayVeil(b, l, 1));
    expect(most).toBeLessThanOrEqual(SPRAY_VEIL_MAX);
    expect(most).toBeGreaterThan(SPRAY_VEIL_MAX * 0.6);
    expect(SPRAY_VEIL_MAX).toBeLessThan(0.5);
  });

  it('streaks: thrown only while there is spray, gone when their time is up, drawn from a fixed pool', () => {
    const spray = new Spray(false, new THREE.Color(1, 1, 1));
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 3, -40);
    camera.updateMatrixWorld();
    const drawn = () => spray.object.geometry.drawRange.count / 2;
    spray.emit(0, 0, 0, 0, 0, 50, 1, 0, 0.8, 0, 0.5);
    spray.update(1 / 60, camera);
    expect(drawn()).toBe(0);
    const buffer = spray.object.geometry.attributes.position.array;
    for (let k = 0; k < 120; k++) { spray.emit(0, 0, 0, k * 50 / 60, 0, 50, 1, 0, 0.8, 1, 1 / 60); spray.update(1 / 60, camera); }
    const full = drawn();
    expect(full).toBeGreaterThan(100);
    expect(spray.mist.geometry.drawRange.count).toBeGreaterThan(0);
    expect(spray.object.geometry.attributes.position.array).toBe(buffer); // no new buffer
    for (let v = 0; v < full * 6; v++) expect(Number.isFinite(buffer[v])).toBe(true);
    // a lower quality step throws fewer
    const lean = new Spray(false, new THREE.Color(1, 1, 1));
    lean.density = 0.25;
    for (let k = 0; k < 120; k++) { lean.emit(0, 0, 0, k * 50 / 60, 0, 50, 1, 0, 0.8, 1, 1 / 60); lean.update(1 / 60, camera); }
    expect(lean.object.geometry.drawRange.count / 2).toBeLessThan(full * 0.4);
    expect(lean.mist.geometry.drawRange.count).toBe(0);
    // the pause: nothing moves
    const snapshot = Float32Array.from(buffer);
    spray.update(0, camera);
    expect(Array.from(buffer)).toEqual(Array.from(snapshot));
    // left alone, the plume is gone in a few seconds
    for (let k = 0; k < 240; k++) spray.update(1 / 60, camera);
    expect(drawn()).toBe(0);
    expect(spray.mist.geometry.drawRange.count).toBe(0);
  });

  it('the veil goes at once with the view it was over', () => {
    const v = new SprayVeil(new THREE.Color(1, 1, 1));
    v.update(1, 0.1);
    expect(v.object.visible).toBe(true);
    v.clear();
    expect(v.object.visible).toBe(false);
    v.update(0, 1 / 60);
    expect(v.object.visible).toBe(false);
  });

  it('the veil over the view eases in and out, and is not drawn at all when there is none', () => {
    const veil = new SprayVeil(new THREE.Color(1, 1, 1));
    expect(veil.object.visible).toBe(false);
    veil.update(0.4, 1 / 60);
    const first = (veil.object.material as THREE.ShaderMaterial).uniforms.uLevel.value as number;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.1); // no blink
    for (let k = 0; k < 120; k++) veil.update(9, 1 / 60);
    expect((veil.object.material as THREE.ShaderMaterial).uniforms.uLevel.value).toBeCloseTo(SPRAY_VEIL_MAX, 2);
    expect(veil.object.visible).toBe(true);
    for (let k = 0; k < 240; k++) veil.update(0, 1 / 60);
    expect(veil.object.visible).toBe(false);
  });
});

describe('wet road', () => {
  it('mirrors the sky at a grazing angle, hardly at all looking down at it', () => {
    expect(wetMirror(1)).toBeCloseTo(0.02, 6);
    expect(wetMirror(0)).toBeCloseTo(1, 6);
    expect(wetMirror(0.1)).toBeGreaterThan(0.5);
    expect(wetMirror(0.5)).toBeLessThan(0.06);
    for (let c = 0.05; c <= 1; c += 0.05) expect(wetMirror(c)).toBeLessThan(wetMirror(c - 0.05));
  });

  it('the asphalt: the flat grey on a dry day, a material of its own at night or in the rain', () => {
    expect(roadMaterial({ night: false, wet: false })).toBeNull();
    const night = roadMaterial({ night: true, wet: false })!;
    expect(night.uniforms.uNlBeamPos).toBe(BEAM_UNIFORMS.uNlBeamPos); // the cars' beams, shared
    expect(night.stencilWrite).toBe(false);
    const wet = roadMaterial({ night: false, wet: true, sky: new THREE.Color(0.5, 0.5, 0.5) })!;
    expect(wet.stencilWrite).toBe(true); // it marks where the reflections may be drawn
    expect(wet.fragmentShader).toContain('uSky');
    expect((BEAM_UNIFORMS.uNlBeamPos.value as unknown[]).length).toBe(MAX_BEAMS);
  });
});

describe('the weather in a scene, and what each quality step sheds', () => {
  const track = new Track(TRACK_ANELLO);
  const build = (night: boolean, wet: boolean) => {
    const scene = new THREE.Scene();
    scene.add(buildTrackModel(track, 'nero', { night, wet }));
    const camera = new THREE.PerspectiveCamera();
    const entry = carById('ferrari-f2004');
    const car = new Car(entry.params);
    const model = new CarModel(car, entry.size, { night });
    scene.add(model.root);
    const air = new Atmosphere(scene, camera, track, night, wet, night ? null : buildSky(wet));
    air.addCar(model, car.p.b, car.p.trackWidth / 2);
    const road = scene.getObjectByName(ROAD_SURFACE) as THREE.Mesh;
    const reflections: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.name === REFLECTIONS) reflections.push(o); });
    return { scene, camera, car, model, air, road, reflections };
  };

  it('a dry day: flat grey asphalt, no rain, no reflections, nothing patched', () => {
    const w = build(false, false);
    expect(w.road.material).toBe(roadFill({ night: false, wet: false }));
    expect(w.air.rain).toBeNull();
    expect(w.reflections).toEqual([]);
    w.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) expect(m.userData.nl, o.name).toBeUndefined();
    });
  });

  it('at night every line answers the headlights, except what shines by itself', () => {
    const w = build(true, false);
    let litLines = 0, lamps = 0;
    w.scene.traverse((o) => {
      if (!(o instanceof THREE.LineSegments)) return;
      const m = o.material as THREE.Material;
      if ((m.userData.light as { emissive?: boolean } | undefined)?.emissive) { lamps++; expect(m.userData.nl).toBeUndefined(); } else if (m.userData.nl) litLines++;
      else throw new Error(`a line that ignores the night: ${o.name || o.parent?.name}`);
    });
    expect(litLines).toBeGreaterThan(5);
    expect(lamps).toBeGreaterThanOrEqual(2); // the car's lamps, the start lights
    expect(w.road.material).not.toBe(roadFill({ night: true, wet: false }));
    // the beam follows the car
    w.car.x = 30; w.car.z = -12; w.car.heading = Math.PI / 2;
    w.model.update(w.car);
    w.model.refresh(w.camera.position);
    w.air.frame(1 / 60);
    const p = BEAM_UNIFORMS.uNlBeamPos.value[0], d = BEAM_UNIFORMS.uNlBeamDir.value[0];
    expect(p.w).toBe(1);
    expect(p.x).toBeGreaterThan(30.5); // at the nose: the car points along +x
    expect(Math.abs(p.z + 12)).toBeLessThan(0.01);
    expect(d.x).toBeGreaterThan(0.99);
    expect(d.y).toBeLessThan(0); // dipped
    for (let k = 1; k < MAX_BEAMS; k++) expect(BEAM_UNIFORMS.uNlBeamPos.value[k].w).toBe(0);
  });

  it('in the rain the road mirrors the car; each quality step sheds its share', () => {
    const w = build(false, true);
    expect(w.air.rain).not.toBeNull();
    expect(w.reflections.length).toBeGreaterThan(3);
    for (const o of w.reflections) {
      const m = (o as THREE.LineSegments).material as THREE.LineBasicMaterial;
      expect(m.depthTest).toBe(false);
      expect(m.stencilFunc).toBe(THREE.EqualStencilFunc); // only where the road shows
    }
    const [alta, media, lower, bassa] = QUALITY_LEVELS;
    for (const q of [alta, media]) {
      w.air.setQuality(q);
      expect(w.reflections.every((o) => o.visible)).toBe(true);
      expect(w.road.material).not.toBe(roadFill({ night: false, wet: true }));
    }
    w.air.setQuality(lower);
    expect(w.reflections.some((o) => o.visible)).toBe(false);
    expect(w.road.material).not.toBe(roadFill({ night: false, wet: true }));
    w.air.setQuality(bassa);
    expect(w.road.material).toBe(roadFill({ night: false, wet: true }));
    w.air.setQuality(alta);
    expect(w.reflections.every((o) => o.visible)).toBe(true);
  });

  it('time standing still, the rain follows the picture to another place; a cut clears the air', () => {
    const w = build(false, true);
    const rain = w.air.rain!.object.geometry.attributes.position as THREE.BufferAttribute;
    const middle = () => { let x = 0; for (let i = 0; i < rain.count; i++) x += rain.getX(i); return x / rain.count; };
    for (let i = 0; i < 30; i++) {
      w.car.x += 1; // 60 m/s
      w.model.update(w.car);
      w.camera.position.set(w.car.x - 7, 2.8, w.car.z);
      w.model.refresh(w.camera.position);
      w.air.frame(1 / 60);
    }
    const spray = w.scene.children.filter((o) => o.renderOrder === 23 || o.renderOrder === 24) as THREE.LineSegments[];
    const drawn = () => spray.map((o) => o.geometry.drawRange.count > 0);
    expect(drawn()).toEqual([true, true]);
    expect(Math.abs(middle() - w.camera.position.x)).toBeLessThan(4);
    // a replay is left: the camera is elsewhere and the session paused
    w.air.cut();
    expect(drawn()).toEqual([false, false]);
    w.camera.position.x += 500;
    w.air.frame(0);
    expect(Math.abs(middle() - w.camera.position.x)).toBeLessThan(4);
    const uploaded = rain.version;
    w.air.frame(0);
    expect(rain.version).toBe(uploaded); // a still picture costs nothing
  });

  it('the steps only ever take away: reflections, spray and the light on the asphalt go in that order and do not come back', () => {
    for (let i = 1; i < QUALITY_LEVELS.length; i++) {
      const a = QUALITY_LEVELS[i - 1], b = QUALITY_LEVELS[i];
      expect(Number(b.mirror)).toBeLessThanOrEqual(Number(a.mirror));
      expect(b.spray).toBeLessThanOrEqual(a.spray);
      expect(Number(b.roadGlow)).toBeLessThanOrEqual(Number(a.roadGlow));
    }
    const last = QUALITY_LEVELS[QUALITY_LEVELS.length - 1];
    expect(last.mirror).toBe(false);
    expect(last.roadGlow).toBe(false);
    expect(last.spray).toBeGreaterThan(0); // a car in the rain still lifts some water
    expect(last.spray).toBeLessThan(0.5); // and the veil over the view is gone with it
  });

  it('a patched material keeps its own answer to the light', () => {
    const m = lit(new THREE.LineBasicMaterial(), { night: true, floor: 0.3, gain: 2 });
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <fog_pars_vertex>\n#include <fog_vertex>', fragmentShader: '#include <fog_pars_fragment>\n#include <fog_fragment>' };
    m.onBeforeCompile(shader as never, null as never);
    expect((shader.uniforms.uNlMat.value as THREE.Vector2).toArray()).toEqual([0.3, 2]);
    expect(shader.fragmentShader).toContain('nlBeams');
    expect(shader.fragmentShader).not.toContain('#include <fog_fragment>');
    const plain = new THREE.LineBasicMaterial();
    expect(lit(plain, {})).toBe(plain);
    expect(plain.userData.nl).toBeUndefined();
  });

  it('weather that turns: a scene built wet looks dry when it is, and everything comes with the water', () => {
    for (const night of [false, true]) {
      const w = build(night, true), road = () => (w.road.material as THREE.ShaderMaterial).uniforms;
      const grey = (wet: boolean) => roadFill({ night, wet }).color.r;
      w.air.setQuality(QUALITY_LEVELS[0]);
      w.air.setWeather(0, 0, 0);
      expect(road().uBase.value).toBeCloseTo(grey(false), 9);
      expect(road().uSky.value.r).toBe(0);
      expect(w.reflections.every((o) => !o.visible)).toBe(true);
      w.air.frame(0.02);
      expect(w.air.rain!.object.visible).toBe(false);
      w.air.setWeather(1, 0.5, 1);
      expect(road().uBase.value).toBeCloseTo((grey(false) + grey(true)) / 2, 9);
      expect(w.reflections.every((o) => o.visible && ((o as THREE.LineSegments).material as THREE.Material).opacity === 0.5)).toBe(true);
      w.air.frame(0.02);
      expect(w.air.rain!.object.visible).toBe(true);
      w.air.setWeather(1, 1, 1);
      expect(road().uBase.value).toBeCloseTo(grey(true), 9);
      // the lowest step has no mirror, and its flat grey follows the water too
      const low = QUALITY_LEVELS.find((q) => !q.roadGlow && !q.mirror)!;
      w.air.setQuality(low);
      expect(w.road.material).toBe(roadFill({ night, wet: true }));
      w.air.setWeather(0, 0, 0);
      expect(w.road.material).toBe(roadFill({ night, wet: false }));
      expect(w.reflections.every((o) => !o.visible)).toBe(true);
    }
  });
});
