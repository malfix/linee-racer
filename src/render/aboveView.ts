import * as THREE from 'three';
import type { Track } from '../track/track';
import { onBridge } from '../track/bridges';
import { ABOVE, metresPerPx, type AboveCamera } from './aboveCamera';
import { buildCornerSigns, laySign, SIGN_AHEAD, SIGN_UPRIGHT, type CornerSigns } from './aboveSigns';
import { REFLECTIONS } from './nightLight';
import { roadMap, SightCut } from './sightCut';
import { HIDDEN_ROAD, ROAD_COVERED, ROAD_SURFACE, TALL, TUNNEL, type Deck } from './trackModel';

/**
 * The scene as the camera high above needs it (./aboveCamera), put on when
 * that view is chosen and taken off, to the last bit, when it is left:
 *
 *  - what stands beside or over the road is cut open where it would hide it
 *    (./sightCut)
 *  - so is the roof of a tunnel, of which dim lines are left
 *  - of a bridge the car goes under only the lines of the deck are left; the
 *    side of the lap the car is on decides it, half a lap from the bridge
 *  - the car wears a ring, to be found at a glance among the others
 *  - signs flat on the ground tell the next bend, its distance and its way
 *    (./aboveSigns)
 *  - the near plane is further: finer depth so far from the ground, and
 *    lines a hand's breadth over the road do not flicker
 */

const NEAR = 2;
/** brightness of the outline of a tunnel's roof */
const ROOF_DIM = 0.38;
/** radius of the ring round the car (m), and on the screen at least (px) */
const RING_RADIUS = 3.9;
const RING_PX = 16;
const RING_BRIGHT = 0.6;
/** cars keep their drawing up to a distance made for a wider lens: from here the same car is larger on the screen */
const DETAIL_NEARER = 0.62;
/** at night the pools of the headlights fill the picture, one over the other: the asphalt answers them by this share */
const POOL = 0.55;
/**
 * The glow: a straight road stands upright in this picture, so its thin lines fall now between two columns of pixels
 * and now on one. With the high threshold of the day (only what is nearly white glows, or the sky would) they lit up in
 * beads that crawled along the edges. No sky is seen from here: the threshold is low, the glow even, and a little less.
 */
const GLOW_FROM = 0.1;
const GLOW = 0.32;
/** so many times higher than it ever climbs, the camera is still coming down on the circuit at the start: the glow is the map's, and changes on the way */
const GLOW_WAY: [number, number] = [2, 6];

export class AboveView {
  private on = false;
  private cut: SightCut | null = null;
  private near = 0;
  /** the glow of the other views */
  private day = { threshold: 0, strength: 0 };
  /** what was changed in the scene, to put it back */
  private readonly undo: (() => void)[] = [];
  private ring: THREE.LineSegments | null = null;
  private signs: CornerSigns | null = null;
  /** height of the window (CSS pixels): the ring and the signs keep a size on the screen */
  px = 720;
  /** the camera that places the picture: with north up the signs are written for the page, not for the road */
  picture: Pick<AboveCamera, 'north'> | null = null;
  /** the decks of the bridges: the samples of the lap they pass over and lie on, and how to take them off */
  private decks: { lower: number; upper: number; off: boolean; draw: (whole: boolean) => void }[] | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly track: Track,
    private readonly glow: { threshold: number; strength: number },
  ) {}

  get active(): boolean { return this.on; }
  /** how much nearer than it is a car's drawing is taken to be (CarModel.refresh) */
  get detail(): number { return this.on ? DETAIL_NEARER : 1; }

  /**
   * Once per drawn frame, after the camera is placed: `on` = the picture is
   * the one from above; the car (its road's height `y`) and its sample of the
   * lap; `ringed` = the ring is wanted.
   */
  frame(on: boolean, x = 0, y = 0, z = 0, index = 0, ringed = true): void {
    if (on !== this.on) { if (on) this.enter(); else this.leave(); }
    if (!on) return;
    this.camera.updateMatrix();
    this.cut!.at(x, y, z, this.camera.position.y - y);
    const { glow, day } = this, way = THREE.MathUtils.smoothstep((this.camera.position.y - y) / ABOVE.high, ...GLOW_WAY);
    glow.threshold = THREE.MathUtils.lerp(Math.min(day.threshold, GLOW_FROM), day.threshold, way);
    glow.strength = day.strength * THREE.MathUtils.lerp(GLOW, 1, way);
    const n = this.track.samples.length;
    const away = (i: number): number => { const d = Math.abs(i - index); return Math.min(d, n - d); };
    for (const d of this.decks!) {
      const off = away(d.lower) < away(d.upper);
      if (off !== d.off) { d.off = off; d.draw(!off); }
    }
    const ring = this.ring!;
    ring.visible = ringed;
    const metre = metresPerPx(this.camera.position.y - y, this.px);
    ring.scale.setScalar(Math.max(RING_RADIUS, RING_PX * metre));
    ring.position.set(x, y + 0.15, z);
    // the signs of the road the car is on, and not of the stretch next to it
    const ds = this.track.length / n, e = this.camera.matrix.elements, turned = Math.hypot(e[4], e[6]) || 1; // (up the screen, on the ground)
    const north = this.picture?.north === true;
    for (const s of this.signs!.all) {
      const { sign, tx, tz, board } = s;
      const ahead = ((sign.i - index + n) % n) * ds;
      board.visible = (ahead < SIGN_AHEAD || ahead > this.track.length - 30) && (north || (tx * e[4] + tz * e[6]) / turned > SIGN_UPRIGHT);
      if (board.visible) laySign(s, this.signs!.size(this.px) * metre, north);
    }
  }

  /** change the materials of the scene under the view (a step of quality): it is taken off meanwhile, and put on again over the new ones */
  under(change: () => void): void {
    const on = this.on;
    if (on) this.leave();
    change();
    if (on) this.enter();
  }

  private enter(): void {
    this.on = true;
    const track = this.track, spans = track.bridges.map((b) => b.span), n = track.samples.length;
    const cut = (this.cut ??= new SightCut(roadMap(track, (i) => onBridge(spans, i, n))));
    const { camera, undo } = this;
    this.near = camera.near;
    camera.near = NEAR;
    camera.updateProjectionMatrix();
    undo.push(() => { camera.near = this.near; camera.updateProjectionMatrix(); });

    const { glow } = this, { threshold, strength } = glow;
    this.day = { threshold, strength };
    undo.push(() => { glow.threshold = threshold; glow.strength = strength; });

    const hide = (o: THREE.Object3D): void => {
      const was = o.visible;
      o.visible = false;
      undo.push(() => { o.visible = was; });
    };
    const wear = (o: THREE.Mesh | THREE.LineSegments, m: THREE.Material): void => {
      const was = o.material;
      o.material = m;
      undo.push(() => { o.material = was; });
    };
    const tall = (o: THREE.Object3D): void => {
      if (o.name === REFLECTIONS) return;
      if ((o instanceof THREE.Mesh || o instanceof THREE.LineSegments) && !Array.isArray(o.material)) wear(o, cut.of(o.material as THREE.Material));
      for (const c of o.children) tall(c);
    };
    let decks: Deck[] = [], road: THREE.Mesh | null = null, covered: THREE.Mesh | null = null;
    this.scene.traverse((o) => {
      if (o.name === HIDDEN_ROAD) hide(o); // nothing hides the road here, and its dashes would show through the cars
      else if (o.name === TUNNEL) {
        for (const c of o.children) {
          if (c instanceof THREE.LineSegments) wear(c, this.roof(c.material as THREE.LineBasicMaterial));
          else if (c instanceof THREE.Mesh) wear(c, cut.of(c.material as THREE.Material));
        }
      } else if (o.userData[TALL]) tall(o);
      else if (o.name === ROAD_SURFACE) { road = o as THREE.Mesh; decks = (o.userData.decks as Deck[] | undefined) ?? []; }
      else if (o.name === ROAD_COVERED) covered = o as THREE.Mesh;
    });
    for (const mesh of [road, covered] as (THREE.Mesh | null)[]) {
      const pool = (mesh?.material as THREE.ShaderMaterial | undefined)?.uniforms?.uAlbedo;
      if (!pool) continue;
      const was = pool.value as number;
      pool.value = was * POOL;
      undo.push(() => { pool.value = was; });
    }
    this.decks ??= decks.map((d) => ({ lower: d.lower, upper: d.upper, off: false, draw: deckFill(road!, d) }));
    undo.push(() => { for (const d of this.decks!) if (d.off) { d.off = false; d.draw(true); } });

    if (!this.ring) this.scene.add(this.ring = ringLines());
    const ring = this.ring;
    undo.push(() => { ring.visible = false; });
    const signs = (this.signs ??= buildCornerSigns(track)).group;
    this.scene.add(signs);
    undo.push(() => { this.scene.remove(signs); });
  }

  private leave(): void {
    this.on = false;
    for (const back of this.undo.splice(0).reverse()) back();
  }

  private roofLine: THREE.LineBasicMaterial | null = null;
  private roof(line: THREE.LineBasicMaterial): THREE.LineBasicMaterial {
    if (!this.roofLine) {
      this.roofLine = line.clone();
      this.roofLine.color.multiplyScalar(ROOF_DIM);
    }
    return this.roofLine;
  }
}

/** takes the asphalt of a deck away (its triangles become points) and puts it back */
function deckFill(road: THREE.Mesh, d: Deck): (whole: boolean) => void {
  const at = road.geometry.attributes.position as THREE.BufferAttribute;
  const whole = d.ranges.map(([from, count]) => (at.array as Float32Array).slice(from * 3, (from + count) * 3));
  return (on) => {
    d.ranges.forEach(([from, count], k) => {
      if (on) (at.array as Float32Array).set(whole[k], from * 3);
      else (at.array as Float32Array).fill(0, from * 3, (from + count) * 3);
      at.addUpdateRange(from * 3, count * 3);
    });
    at.needsUpdate = true;
  };
}

/** four arcs round the car, on the ground, unit radius: open in front, behind and at the sides */
function ringLines(): THREE.LineSegments {
  const pos: number[] = [], STEPS = 7, HALF = 0.5;
  for (let q = 0; q < 4; q++) {
    const mid = Math.PI / 4 + (q * Math.PI) / 2;
    for (let k = 0; k < STEPS; k++) {
      for (const j of [k, k + 1]) {
        const a = mid - HALF + (2 * HALF * j) / STEPS;
        pos.push(Math.sin(a), 0, Math.cos(a));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: new THREE.Color().setScalar(RING_BRIGHT), depthTest: false }); // (flat: on a climb the road would cover half of it)
  m.userData.light = { emissive: true };
  const ring = new THREE.LineSegments(g, m);
  ring.name = 'player-ring';
  ring.renderOrder = 3;
  ring.visible = false;
  return ring;
}
