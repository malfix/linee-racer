import * as THREE from 'three';
// before the lamps: materials are drawn in the order they are made, and the lamps go over the other lines
import { FILL } from './vector';
import type { Car } from '../physics/car';
import { bodyOffset, type CarSize } from '../realCars/size';
import { bonnetSeat, clipSegments, clipSurface, type BonnetSeat } from './bonnetView';
import { CarLamps } from './carLights';
import { lineBody, lineWheel, type LineBody } from './lineCar';
import type { LineModel } from './lineModel';
import { mirrored, REFLECTIONS } from './nightLight';
import { SilhouetteMesh } from './silhouette';
import { STAND_IN, standIn } from './standIn';

/**
 * A car in the race: its line drawing (src/render/lineModel.ts) placed on the
 * road as the physics says, with its wheels, lamps, reflection and ghost, and
 * the front of it seen from the bonnet.
 *
 * Without a drawing (`lines`: it has not arrived) it is the plain stand-in of
 * src/render/standIn.ts, and `redraw` gives it its own when it comes.
 *
 * Faces +z, origin = centre of mass on the ground; update(car) poses it,
 * refresh(camera) redraws what depends on where it is seen from.
 */

const WHITE = new THREE.Color(0xffffff);
/** least brightness of a car's lines at night, whatever lights them */
const CAR_NIGHT_FLOOR = 0.42;
/**
 * The front of a car in the bonnet view is never brighter than this: its lines crowd at the edge of the nose, and a
 * white car would glow over the road by day. At night less, and whatever the headlights do: the middle of the nose is
 * ahead of the lamps, and with their light on it a green or a pale one glowed brighter than the road. Under the least
 * light of the night (CAR_NIGHT_FLOOR) this stays below the 0.1 at which the glow begins (src/race/stage.ts).
 */
const FRONT_LIGHT = 0.65;
const FRONT_LIGHT_NIGHT = 0.23;
/**
 * In the bonnet view the front leans on its springs by about this much at most, up, down or to a side (radians). The eye
 * follows the road and not the springs: when a car leaps over a crest its nose would fall out of the picture for
 * half a second, or come up over the road. Small movements (braking, a bend) are shown nearly as they are.
 */
export const FRONT_LEAN = 0.07;
/** how much the headlights point down (tangent of the angle) */
const BEAM_DIP = 0.012;

export class CarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private pivots: THREE.Object3D[] = [];
  private spinners: THREE.Object3D[] = [];
  private radii: number[] = [];
  private sils: SilhouetteMesh[] = [];
  /** the side walls of the tyres (what of a wheel shows in its reflection) */
  private tyreWalls: THREE.LineSegments[] = [];
  /** radius and width of each of them */
  private readonly tyres: [r: number, width: number][] = [];
  /** wheels of a second rear axle, drawn only (6x6): `like` = the physics' own rear wheel, `along` = how far on the way from it to the front one (0..1) */
  private extra: { pivot: THREE.Object3D; spin: THREE.Object3D; r: number; along: number; like: number }[] = [];
  /** height of the road under the four wheels (reused: no allocation while driving) */
  private readonly level = [0, 0, 0, 0];
  /** the body itself (not what is attached to it, like the headlight beams) */
  private readonly shell = new THREE.Group();
  /** the outline of the body, and the surface it is taken from */
  private readonly skin: SilhouetteMesh;
  /** the lines of the body, and how many of them a camera this far away sees */
  private readonly strokes: THREE.LineSegments;
  private shown: LineBody['shown'];
  /** what is drawn of the car from the bonnet view: its body ahead of the camera (made the first time it is needed) */
  private front: { group: THREE.Group; sil: SilhouetteMesh } | null = null;
  /** holds the front, turned from the body's own attitude to the one shown in the bonnet view (FRONT_LEAN) */
  private readonly frontHold = new THREE.Group();
  private readonly lean = { euler: new THREE.Euler(), turn: new THREE.Quaternion() };
  /** where the bonnet camera stands, along the car from the centre of mass */
  private seat: BonnetSeat | null = null;
  /** what the car is drawn from */
  private drawing: LineModel;
  /** colour of the car's own paint; without one every line is white */
  private readonly paint: THREE.Color | undefined;
  private readonly night: boolean;
  /** many colours in one set of lines: the colour is in the vertices */
  private readonly inkMat: THREE.LineBasicMaterial;
  private readonly tyreMat: THREE.LineBasicMaterial;
  /** a car all in white: its wheels as white as the rest. They have materials of their own, dimmed in the bonnet view */
  private readonly whiteWheels: THREE.LineBasicMaterial[] = [];
  /** the lenses: tail, brake, reverse and head lamps (src/render/carLights.ts) */
  readonly lamps: CarLamps;
  /** the plane of the road under the car, for its reflection: xyz = normal, w = −normal·point */
  private mirrorPlane: { value: THREE.Vector4 } | null = null;
  /** the lines drawn again upside down, and those they repeat */
  private readonly mirrors: { twin: THREE.LineSegments; of: THREE.LineSegments }[] = [];
  /** seen through, in dashes (makeGhost) */
  private ghost = false;
  private readonly at = new THREE.Vector3();

  constructor(car: Car, private readonly size: CarSize, opts: { color?: number; night?: boolean; lines?: LineModel | null } = {}) {
    const model = (this.drawing = opts.lines ?? standIn(size));
    this.tyreMat = new THREE.LineBasicMaterial({ color: opts.color === undefined ? 0xffffff : 0x6a6a6a });
    this.inkMat = new THREE.LineBasicMaterial({ vertexColors: true });
    // at night a car is never darker than this, whatever lights it: it must stay readable (src/render/nightLight.ts)
    for (const m of [this.tyreMat, this.inkMat]) m.userData.light = { floor: CAR_NIGHT_FLOOR };
    this.paint = opts.color === undefined ? undefined : new THREE.Color(opts.color);
    this.night = !!opts.night;
    let wheelMat = this.inkMat;
    if (!this.paint && size.openWheel) this.whiteWheels.push((wheelMat = this.inkMat.clone()), this.tyreMat);

    const dz = bodyOffset(car.p.a, car.p.b);
    this.shell.position.z = dz;
    const b = lineBody(model, this.paint);
    this.skin = new SilhouetteMesh(b.surface, this.inkMat, b.tint);
    this.strokes = new THREE.LineSegments(b.lines, this.inkMat);
    this.shown = b.shown;
    this.lamps = new CarLamps(model.lamps, this.night);
    this.shell.add(this.skin.mesh, this.skin.lines, this.strokes, this.lamps.object);
    this.sils.push(this.skin);
    this.body.add(this.shell);
    this.root.add(this.body);

    const ws = size.wheels;
    /** a wheel standing at (x, z): a pivot that steers and follows the road, and in it what turns */
    const wheel = (x: number, z: number, front: boolean, drawn: boolean): { pivot: THREE.Object3D; spin: THREE.Object3D; r: number } => {
      const r = front ? ws.rF : ws.rR, width = front ? ws.wF : ws.wR;
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const spin = new THREE.Group();
      if (drawn) {
        // a tyre of its own shape and its rim, in one set of lines
        const g = lineWheel(model.wheel, r, width, !!this.paint);
        const sil = new SilhouetteMesh(g.surface, this.tyreMat);
        const walls = new THREE.LineSegments(g.lines, wheelMat);
        const group = new THREE.Group();
        group.add(sil.mesh, sil.lines, walls);
        spin.add(group);
        this.sils.push(sil);
        this.tyreWalls.push(walls);
        this.tyres.push([r, width]);
      }
      pivot.add(spin);
      this.root.add(pivot);
      return { pivot, spin, r };
    };
    for (const w of car.wheels) {
      // an axle that is only in the physics (6x6) is an empty pivot: nothing to draw, or to show by mistake
      const { pivot, spin, r } = wheel(w.y, w.x, w.front, w.front || !size.rears);
      this.spinners.push(spin);
      this.pivots.push(pivot);
      this.radii.push(r);
    }
    // visual-only axles (6x6), on the ground at rest
    for (const u of size.rears ?? []) for (const side of [1, -1]) {
      const like = car.wheels.findIndex((w) => !w.front && Math.sign(w.y) === side);
      this.extra.push({ ...wheel((side * car.p.trackWidth) / 2, u + dz, false, true), along: (u + dz - car.wheels[like].x) / (car.wheels[like - 2].x - car.wheels[like].x), like });
    }
  }

  /**
   * Draw the car from another model from now on: its own, arrived after the
   * race began. Nothing else changes: where it is, its lamps, what of it is
   * shown, its reflection. The objects of the car and their materials stay, so
   * nothing has to be told to the scene and no shader is compiled.
   */
  redraw(model: LineModel): void {
    this.drawing = model;
    const b = lineBody(model, this.paint);
    this.skin.replace(b.surface, b.tint);
    this.shown = b.shown;
    const swap = (o: THREE.LineSegments, g: THREE.BufferGeometry): void => { o.geometry.dispose(); o.geometry = g; };
    swap(this.strokes, b.lines);
    this.tyreWalls.forEach((o, i) => {
      const g = lineWheel(model.wheel, ...this.tyres[i], !!this.paint);
      g.surface.dispose(); // a tyre is a tyre: only the rim is the car's own
      swap(o, g.lines);
    });
    this.lamps.reshape(model.lamps);
    if (this.ghost) for (const o of [this.strokes, this.lamps.object, ...this.tyreWalls]) o.computeLineDistances();
    for (const { twin, of } of this.mirrors) twin.geometry = of.geometry;
    this.seat = null;
    if (!this.front) return;
    const { visible } = this.front.group;
    this.front.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose(); });
    (this.front.sil.lines.material as THREE.Material).dispose();
    this.front.group.removeFromParent();
    this.front = visible ? this.buildFront() : null;
  }

  attach(o: THREE.Object3D): void {
    this.body.add(o);
  }

  /** height of the road under the car, as it is drawn */
  get groundY(): number {
    return this.body.position.y;
  }

  /**
   * The car's reflection on a wet road: its lines again (body, lamps, tyre
   * walls), drawn mirrored under the road plane by their material. Returns
   * the objects, all named REFLECTIONS.
   */
  addReflection(night: boolean): THREE.Object3D[] {
    const plane = (this.mirrorPlane = { value: new THREE.Vector4(0, 1, 0, 0) });
    const twins = new Map<THREE.Material, THREE.Material>();
    const twin = (src: THREE.Material): THREE.Material => {
      let m = twins.get(src);
      if (!m) {
        const lamp = src === this.lamps.object.material;
        m = mirrored(src as THREE.LineBasicMaterial, lamp
          ? { mirror: plane, mirrorLevel: 0.7, mirrorFade: 2.2 }
          : { night, floor: CAR_NIGHT_FLOOR, mirror: plane, mirrorLevel: 0.18 });
        twins.set(src, m);
      }
      return m;
    };
    const sources: THREE.LineSegments[] = [];
    this.shell.traverse((o) => { if (o instanceof THREE.LineSegments) sources.push(o); });
    for (const tyre of this.tyreWalls) sources.push(tyre);
    return sources.map((src) => {
      const o = new THREE.LineSegments(src.geometry, twin(src.material as THREE.Material));
      o.name = REFLECTIONS;
      o.frustumCulled = false;
      o.renderOrder = 20; // after the road, which marks where it shows
      src.parent!.add(o);
      this.mirrors.push({ twin: o, of: src });
      return o;
    });
  }

  /** where the bonnet camera stands on this car (src/render/bonnetView.ts), along it from the centre of mass */
  get bonnet(): BonnetSeat {
    if (!this.seat) {
      const g = this.skin.mesh.geometry;
      const glass = this.drawing.lines.filter((l) => l.tone === 'glass').map((l) => l.points);
      const s = bonnetSeat({ pos: g.attributes.position.array, index: g.index!.array }, { open: this.size.openWheel, height: this.size.height, glass });
      this.seat = { ...s, cut: s.cut + this.shell.position.z, z: s.z + this.shell.position.z };
    }
    return this.seat;
  }

  /**
   * The part of the body ahead of the bonnet camera: the same surfaces and
   * the same lines, cut at the base of the windscreen. The lamps are only
   * outlines here: lit, a hand's breadth under the eye, they would dazzle.
   */
  private buildFront(): { group: THREE.Group; sil: SilhouetteMesh } {
    const cut = this.bonnet.cut - this.shell.position.z;
    const { r, g: green, b: blue } = this.paint ?? WHITE;
    const most = this.night ? FRONT_LIGHT_NIGHT : FRONT_LIGHT;
    /** a set of colours, each no brighter than the front may be */
    const soft = (c: ArrayLike<number>): Float32Array => {
      const out = Float32Array.from(c);
      for (let i = 0; i < out.length; i += 3) {
        const k = Math.min(1, most / (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2] || 1));
        for (let n = 0; n < 3; n++) out[i + n] *= k;
      }
      return out;
    };
    // its own material: at night it keeps one light
    const frontInk = new THREE.LineBasicMaterial({ vertexColors: true });
    if (this.night) frontInk.color.multiplyScalar(CAR_NIGHT_FLOOR);
    frontInk.userData.light = { emissive: true };
    const pos: number[] = [], color: number[] = [], solid: { pos: number[]; index: number[] } = { pos: [], index: [] };
    const add = (p: ArrayLike<number>, c: ArrayLike<number>): void => {
      const s = clipSegments(p, cut, c);
      for (const v of s.pos) pos.push(v);
      for (const v of s.color) color.push(v);
    };
    const { position, color: tones } = this.strokes.geometry.attributes;
    add(position.array, tones.array);
    for (const q of this.drawing.lamps.head) q.forEach((p, k) => add([...p, ...q[(k + 1) % q.length]], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));

    const geometry = (p: number[], index?: number[]): THREE.BufferGeometry => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (index) g.setIndex(index);
      return g;
    };
    const g = this.skin.mesh.geometry;
    const s = clipSurface({ pos: g.attributes.position.array, index: g.index!.array }, cut, this.skin.tint);
    // behind the cut, where the eye of some cars can see: black, under the line of the edge, as under a windscreen
    add(s.rim, Array.from({ length: s.rim.length / 3 }, () => [r / 2, green / 2, blue / 2]).flat());
    const back = this.bonnet.z - this.shell.position.z - 0.3;
    for (let i = 0; i < s.rim.length; i += 6) {
      const base = solid.pos.length / 3, [ax, ay, az, bx, by, bz] = s.rim.slice(i, i + 6);
      solid.pos.push(ax, ay, az, bx, by, bz, ax, ay, back, bx, by, back);
      solid.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const sil = new SilhouetteMesh(geometry(s.pos, s.index), frontInk, soft(s.tint));
    const lines = new THREE.LineSegments(geometry(pos), frontInk);
    lines.geometry.setAttribute('color', new THREE.BufferAttribute(soft(color), 3));
    const group = new THREE.Group();
    group.add(sil.mesh, sil.lines, lines);
    group.add(new THREE.Mesh(geometry(solid.pos, solid.index), FILL));
    // around the camera: always in the picture
    for (const o of group.children) o.frustumCulled = false;
    group.position.copy(this.shell.position);
    this.frontHold.add(group);
    this.body.add(this.frontHold);
    return { group, sil };
  }

  /**
   * Draw the whole car, or (false) only what is seen of it from the bonnet
   * view, where the camera is inside the body and the rest would black out
   * the road: the bonnet and the wings, and the front wheels of a
   * single-seater. What is attached to the car (headlight beams) stays.
   */
  setShellVisible(v: boolean): void {
    this.shell.visible = v;
    this.pivots.forEach((p, i) => { p.visible = v || (this.size.openWheel && i < 2); });
    for (const e of this.extra) e.pivot.visible = v;
    if (!v && !this.front) this.front = this.buildFront();
    if (this.front) this.front.group.visible = !v;
    // the wheels of a single-seater are under the eye too: where every car is drawn in white they would glow
    for (const m of this.whiteWheels) m.color.setScalar(v ? 1 : this.night ? FRONT_LIGHT_NIGHT : FRONT_LIGHT);
  }

  /** its drawing has not arrived: it is the stand-in (redraw) */
  get provisional(): boolean {
    return this.drawing.id === STAND_IN;
  }

  /** only the front of the car is drawn, for the bonnet view (setShellVisible) */
  get frontVisible(): boolean {
    return this.front !== null && this.front.group.visible;
  }

  /** the car itself is drawn, whole (setShellVisible) */
  get shellVisible(): boolean {
    return this.shell.visible;
  }

  /** stand the wheels on the road: its height under each of the four of the physics */
  private standOn(ground: ArrayLike<number>): void {
    for (let i = 0; i < this.pivots.length; i++) this.pivots[i].position.y = ground[i] + this.radii[i];
    // an axle of the drawing alone is on the line of the road from the front wheel of its side to the physics' rear one
    for (const e of this.extra) e.pivot.position.y = ground[e.like] + (ground[e.like - 2] - ground[e.like]) * e.along + e.r;
  }

  /**
   * Turn this model into a ghost: no black fill (you see through it) and
   * dashed white lines.
   */
  makeGhost(dashSize = 0.18, gapSize = 0.14): this {
    const dashed = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize, gapSize });
    dashed.userData.light = { floor: CAR_NIGHT_FLOOR };
    const toRemove: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) toRemove.push(o);
      if (o instanceof THREE.LineSegments) {
        o.material = dashed;
        o.computeLineDistances();
      }
    });
    for (const o of toRemove) o.parent?.remove(o);
    for (const s of this.sils) s.dashed = true;
    this.ghost = true;
    return this;
  }

  /**
   * Place the model from a recorded pose (ghost and replay playback).
   * `ground`: the road under the four wheels; without it they stand level
   * with the middle of the car, which on a slope is not where the road is.
   */
  updatePose(
    pose: { x: number; y: number; z: number; h: number; p: number; r: number; steer?: number; wheel?: number; ground?: ArrayLike<number> },
    _wheelRadius?: number,
  ): void {
    this.root.position.set(pose.x, 0, pose.z);
    this.root.rotation.y = pose.h;
    this.body.position.y = pose.y;
    this.body.rotation.x = -pose.p;
    this.body.rotation.z = pose.r;
    this.standOn(pose.ground ?? this.level.fill(pose.y));
    if (pose.steer !== undefined) for (let i = 0; i < 2; i++) this.pivots[i].rotation.y = pose.steer;
    if (pose.wheel !== undefined) {
      for (const sp of this.spinners) sp.rotation.x = pose.wheel;
      for (const e of this.extra) e.spin.rotation.x = pose.wheel;
    }
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, car.z);
    this.root.rotation.y = car.heading;
    const VIS = 1.5;
    this.body.position.y = car.bodyY;
    this.body.rotation.x = -(car.pitch + (VIS - 1) * car.bodyPitch);
    this.body.rotation.z = car.roll + (VIS - 1) * car.bodyRoll;
    // the front seen from the bonnet: the same, with what the springs add to the slope of the road kept in check
    const soft = (a: number): number => FRONT_LEAN * Math.tanh(a / FRONT_LEAN);
    this.lean.euler.set(-(car.pitch - car.bodyPitch + soft(VIS * car.bodyPitch)), 0, car.roll - car.bodyRoll + soft(VIS * car.bodyRoll));
    this.frontHold.quaternion.copy(this.body.quaternion).invert().multiply(this.lean.turn.setFromEuler(this.lean.euler));
    car.wheels.forEach((w, i) => {
      this.level[i] = w.ground;
      this.pivots[i].rotation.y = w.steer;
      this.spinners[i].rotation.x = w.angle;
    });
    this.standOn(this.level);
    for (const e of this.extra) e.spin.rotation.x = car.wheels[e.like].angle;
  }

  /** where the headlights are and the way they point, in the world (after refresh): `out` = x, y, z, dx, dy, dz */
  beam(out: Float32Array | number[]): void {
    const e = this.body.matrixWorld.elements;
    const z = this.lamps.frontZ + this.shell.position.z, y = this.lamps.headY;
    out[0] = e[4] * y + e[8] * z + e[12];
    out[1] = e[5] * y + e[9] * z + e[13];
    out[2] = e[6] * y + e[10] * z + e[14];
    // dipped: the beams point a little down from the car's own axis
    const dx = e[8] - e[4] * BEAM_DIP, dy = e[9] - e[5] * BEAM_DIP, dz = e[10] - e[6] * BEAM_DIP;
    const len = Math.hypot(dx, dy, dz) || 1;
    out[3] = dx / len; out[4] = dy / len; out[5] = dz / len;
  }

  /**
   * Redraw the silhouettes for this camera (call after update, before rendering).
   * `nearer`: a camera with a longer lens sees the car as if from this share of the distance.
   */
  refresh(eye: THREE.Vector3, nearer = 1): void {
    this.root.updateMatrixWorld(true);
    for (const s of this.sils) s.refresh(eye);
    if (this.frontVisible) this.front!.sil.refresh(eye);
    this.strokes.geometry.setDrawRange(0, this.shown(this.at.setFromMatrixPosition(this.root.matrixWorld).distanceTo(eye) * nearer));
    if (this.mirrorPlane) {
      // the road under the car: through the body's origin (on the ground), square to its up axis
      const e = this.body.matrixWorld.elements;
      const len = Math.hypot(e[4], e[5], e[6]) || 1;
      const nx = e[4] / len, ny = e[5] / len, nz = e[6] / len;
      this.mirrorPlane.value.set(nx, ny, nz, -(nx * e[12] + ny * e[13] + nz * e[14]));
    }
  }
}
