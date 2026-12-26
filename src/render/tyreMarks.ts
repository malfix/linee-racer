import * as THREE from 'three';
import { ASPHALT_ALBEDO, WET_ASPHALT_ALBEDO } from './lightRules';
import { GRASS, KERB, MARK_MIN, type Surface } from './markRules';
import { BEAM_UNIFORMS, BEAMS_GLSL } from './nightLight';

/**
 * The track remembers: what the tyres of every car left on it since the
 * session began. Each wheel that slides lays a ribbon as wide as its tread,
 * flat on the ground it stands on (so a mark on a bridge is on the deck, not
 * on the road below it); on the grass, a rut.
 *
 * How it is drawn. In this game the asphalt is the black of a vector display,
 * so a dark line on it would be nothing. A mark is a matte patch instead: it
 * covers a share of what the road under it sends to the eye and sends back a
 * little of its own, the same from every side.
 *  - dry, by day: the road is black, the mark a faint grey, far below the
 *    white of the lines and under the threshold of the glow. Not a band of
 *    grey paint: the three ribs of a tread, thin lines like everything else
 *    here, which melt into one streak with distance
 *  - at night: the road shows the pool of the headlights, and in it the mark
 *    is the darker streak rubber is; out of the light there is nothing to see
 *  - in the rain: the road mirrors the sky at a grazing angle and the mark
 *    does not, so it reads dark against the sheen far away and a shade
 *    lighter than the road at one's feet
 * Passes on the same line add up: where the cars slide lap after lap the
 * road gets its rubber.
 *
 * One mesh, one draw call. A ring of `capacity` segments, the oldest written
 * over by the newest and faded out before they go; each new segment is
 * uploaded alone. Nothing is allocated while driving.
 */

/** segments kept at full quality: 16 384 x 4 corners is all a 16-bit index reaches */
export const MARK_CAPACITY = 16384;
/** wheels that can lay a mark at once: eight cars */
export const MARK_WHEELS = 32;
/** half the width of a tread (m) */
export const MARK_HALF = 0.12;
/** a wheel must have moved this far for a new segment (m) */
const STEP = 0.4;
/**
 * While the wheel goes straight a segment grows to this length (m) before the
 * next begins; it ends sooner where the way bends by more than 2 degrees
 * (COS_BEND) or the mark changes shade by SHADE_STEP. A braking mark down a
 * straight then takes a sixth of the segments, and the ring lasts longer.
 */
export const MARK_REACH = 2.5;
const COS_BEND = Math.cos((2 * Math.PI) / 180);
const SHADE_STEP = 0.2;
/** a stretch shorter than this left over when the pen lifts is not worth a segment (m) */
const TAIL = 0.15;
/** numbers kept for each wheel: see TyreMarks.last */
const STATE = 20;
/** a wheel that moved further than this in a frame was put there, not driven (m): the mark does not follow */
const JUMP = 6;
/** above the ground (m): over the asphalt fill, under the paint of the lines (2 cm); on a kerb, over its blocks; on the grass, clear of the mesh */
const LIFT = 0.012;
const LIFT_KERB = 0.04;
const LIFT_GRASS = 0.06;
/** the last share of the ring fades out: the oldest marks go quietly */
const FADE = 0.15;

/** floats a segment takes in the buffers that change: 4 corners x (x, y, z), and 4 x ink */
const POS = 12;
const INK = 4;

export interface MarkLook {
  night?: boolean;
  wet?: boolean;
}

/** what a mark sends back by day (linear, under the 0.1 where the glow begins) and how much of the road it covers */
const RUBBER_DAY = 0.05;
const RUBBER_WET = 0.02;
/** at night it is lit like the road, with its own (lower) albedo */
const RUBBER_NIGHT_SHARE = 0.22;
const COVER = 0.8;
/** across the tread: the faint body of the mark, and the ribs on top of it */
const BODY = 0.2;
const RIBS = 1.2;
/** a rut: bare earth showing through the grass */
const RUT = new THREE.Color(0.11, 0.075, 0.04);
const RUT_COVER = 0.7;

export class TyreMarks {
  readonly object: THREE.Mesh;
  /** segments laid since the session began (those the ring has dropped included) */
  laid = 0;
  private readonly pos: Float32Array;
  private readonly ink: Float32Array;
  private readonly posDirty: Dirty;
  private readonly inkDirty: Dirty;
  private readonly head = { value: 0 };
  private readonly keep = { value: 0 };
  private share = 1;
  /** per wheel: 0 = pen up, 1 = a first point is down, 2 = a ribbon is being laid */
  private readonly pen = new Uint8Array(MARK_WHEELS);
  private readonly surface = new Uint8Array(MARK_WHEELS);
  /**
   * per wheel: where its ribbon ends (x, y, z), the two corners it ends on, the ink there [9], the
   * way its last segment went [10..12]; where the wheel was last seen sliding [13..15], its ink
   * [16] and the normal of the ground there [17..19]
   */
  private readonly last = new Float32Array(MARK_WHEELS * STATE);
  /** per wheel: the segment it laid last (its number since the session began), -1 = none */
  private readonly lastSeg = new Float64Array(MARK_WHEELS).fill(-1);

  /** `reach`: the longest a straight segment grows (m) */
  constructor(look: MarkLook = {}, readonly capacity = MARK_CAPACITY, private readonly reach = MARK_REACH) {
    if (capacity > MARK_CAPACITY) throw new Error(`tyre marks: at most ${MARK_CAPACITY} segments`);
    this.pos = new Float32Array(capacity * POS);
    this.ink = new Float32Array(capacity * INK);
    // what never changes: which segment a corner belongs to and which side of the ribbon it is on
    const ring = new Float32Array(capacity * 8);
    const index = new Uint16Array(capacity * 6);
    for (let s = 0; s < capacity; s++) {
      for (let c = 0; c < 4; c++) { ring[s * 8 + c * 2] = s; ring[s * 8 + c * 2 + 1] = c % 2 === 0 ? 1 : -1; }
      const v = s * 4;
      index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], s * 6);
    }
    const geom = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    const inkAttr = new THREE.BufferAttribute(this.ink, 1).setUsage(THREE.DynamicDrawUsage);
    this.posDirty = new Dirty(posAttr);
    this.inkDirty = new Dirty(inkAttr);
    geom.setAttribute('position', posAttr);
    geom.setAttribute('ink', inkAttr);
    geom.setAttribute('ring', new THREE.BufferAttribute(ring, 2));
    geom.setIndex(new THREE.BufferAttribute(index, 1));
    geom.setDrawRange(0, 0);
    this.keep.value = capacity;

    const night = !!look.night, wet = !!look.wet;
    const rubber = night ? (wet ? WET_ASPHALT_ALBEDO : ASPHALT_ALBEDO) * RUBBER_NIGHT_SHARE : wet ? RUBBER_WET : RUBBER_DAY;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...(night ? BEAM_UNIFORMS : {}),
        uHead: this.head,
        uKeep: this.keep,
        uCap: { value: capacity },
        uRubber: { value: new THREE.Vector4(rubber, rubber, rubber, COVER) },
        uRut: { value: new THREE.Vector4(RUT.r, RUT.g, RUT.b, RUT_COVER) },
      },
      vertexShader: /* glsl */ `
        attribute float ink;
        attribute vec2 ring;
        uniform float uHead, uKeep, uCap;
        varying vec3 vNlPos;
        varying float vInk, vGrass, vSide;
        void main() {
          // how many segments were laid after this one; the oldest kept fade out
          float age = mod(uHead - 1.0 - ring.x + uCap, uCap);
          float fade = clamp((uKeep - age) / (uKeep * ${FADE.toFixed(2)}), 0.0, 1.0);
          vGrass = step(1.5, ink);
          vInk = (ink - 2.0 * vGrass) * fade;
          vSide = ring.y;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vNlPos = w.xyz;
          // a segment that shows nothing is not drawn at all
          gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * w : vec4(0.0, 0.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec4 uRubber, uRut;
        varying vec3 vNlPos;
        varying float vInk, vGrass, vSide;
        ${night ? BEAMS_GLSL : ''}
        void main() {
          // a tread, not a painted stripe: three ribs with a faint body between them, soft at the edges.
          // Far away, where a rib is finer than a pixel, the even streak they average to.
          float soft = 1.0 - smoothstep(0.7, 1.0, abs(vSide));
          float fine = 1.0 - smoothstep(0.12, 0.35, fwidth(vSide));
          float ribs = mix(0.5, 0.5 + 0.5 * cos(vSide * 9.42478), fine);
          // (the ink held to 0..1: at the edge of a sliver it may run past what the corners carry, see src/render/elevation.ts)
          float a = clamp(vInk, 0.0, 1.0) * soft * (${BODY.toFixed(2)} + ${RIBS.toFixed(2)} * ribs);
          vec4 k = mix(uRubber, uRut, step(0.5, vGrass));
          ${night ? 'k.rgb *= (1.0 - exp(-nlBeams(vNlPos))) * vec3(1.0, 0.95, 0.86); // lit as the road is (nightLight.roadMaterial)' : ''}
          // premultiplied: its own light, and the share of the road it hides
          gl_FragColor = vec4(k.rgb * a, k.a * a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // it lies on the road: in front of the fill it is coplanar with, at any angle
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    });
    this.object = new THREE.Mesh(geom, material);
    this.object.name = 'tyre-marks';
    this.object.frustumCulled = false;
    // after the road (a wet one is drawn late, to mark where it shows), before the reflections, the spray and the rain
    this.object.renderOrder = 6;
  }

  /** bytes the marks hold, in memory and again on the GPU: fixed when the session begins */
  get bytes(): number {
    const g = this.object.geometry;
    return this.pos.byteLength + this.ink.byteLength + (g.attributes.ring.array as Float32Array).byteLength + (g.index!.array as Uint16Array).byteLength;
  }

  /** segments in the ring now */
  get count(): number {
    return Math.min(this.laid, this.capacity);
  }

  /**
   * Share of the ring that is drawn, newest first: a quality step
   * (src/render/quality.ts). 0 draws nothing; the marks are laid all the
   * same, so a step up finds them there.
   */
  setShare(share: number): void {
    this.share = Math.max(0, Math.min(1, share));
    this.keep.value = Math.max(1, this.capacity * this.share);
    this.object.visible = this.share > 0;
  }

  /**
   * Wheel `k` (car x 4 + wheel) stands at (x, y, z) on ground whose normal
   * is (nx, ny, nz), and lays `ink` (0..1, see markRules) on `surface`.
   * Under MARK_MIN the pen is up and the ribbon ends.
   */
  lay(k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, ink: number, surface: Surface): void {
    if (!(ink >= MARK_MIN)) { this.lift(k); return; }
    const L = this.last, o = k * STATE;
    const grass = surface === GRASS;
    // asphalt and kerb are one ribbon; a rut is another
    if (this.pen[k] !== 0 && (this.surface[k] === GRASS) !== grass) this.lift(k);
    y += grass ? LIFT_GRASS : surface === KERB ? LIFT_KERB : LIFT;
    const shade = Math.min(1, ink);
    // moved further than a car goes in a frame: it was put here, and the mark does not follow
    if (this.pen[k] !== 0 && (x - L[o + 13]) ** 2 + (y - L[o + 14]) ** 2 + (z - L[o + 15]) ** 2 > JUMP * JUMP) this.lift(k);
    L[o + 13] = x; L[o + 14] = y; L[o + 15] = z; L[o + 16] = shade;
    L[o + 17] = nx; L[o + 18] = ny; L[o + 19] = nz;
    this.surface[k] = surface;
    if (this.pen[k] === 0) {
      L[o] = x; L[o + 1] = y; L[o + 2] = z;
      this.pen[k] = 1;
      return;
    }
    const dx = x - L[o], dy = y - L[o + 1], dz = z - L[o + 2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < STEP * STEP) return;
    // while the wheel goes straight and the mark stays as dark, one segment grows: fewer of them say the same
    if (this.pen[k] === 2 && d2 < this.reach * this.reach && Math.abs(shade - L[o + 9]) < SHADE_STEP
      && dx * L[o + 10] + dy * L[o + 11] + dz * L[o + 12] > COS_BEND * Math.sqrt(d2)) return;
    this.segment(k, shade);
  }

  /** a segment of wheel `k`'s ribbon, from where the last one ended to where the wheel was last seen, ending in `shade` */
  private segment(k: number, shade: number): void {
    const L = this.last, o = k * STATE;
    const x = L[o + 13], y = L[o + 14], z = L[o + 15], nx = L[o + 17], ny = L[o + 18], nz = L[o + 19];
    const dx = x - L[o], dy = y - L[o + 1], dz = z - L[o + 2];
    // across the ribbon: at right angles to the way the wheel went, in the plane of the ground
    let sx = ny * dz - nz * dy, sy = nz * dx - nx * dz, sz = nx * dy - ny * dx;
    const sl = Math.hypot(sx, sy, sz);
    if (!(sl > 1e-6)) return;
    const h = MARK_HALF / sl;
    sx *= h; sy *= h; sz *= h;
    const slot = this.laid % this.capacity;
    const p = this.pos, a = slot * POS, q = this.ink, b = slot * INK;
    const mark = this.surface[k] === GRASS ? 2 : 0;
    if (this.pen[k] === 1) {
      // a new ribbon: it comes in from nothing
      p[a] = L[o] + sx; p[a + 1] = L[o + 1] + sy; p[a + 2] = L[o + 2] + sz;
      p[a + 3] = L[o] - sx; p[a + 4] = L[o + 1] - sy; p[a + 5] = L[o + 2] - sz;
      q[b] = q[b + 1] = mark;
    } else {
      // it goes on from the corners it ended on: no gap on the outside of a bend
      p[a] = L[o + 3]; p[a + 1] = L[o + 4]; p[a + 2] = L[o + 5];
      p[a + 3] = L[o + 6]; p[a + 4] = L[o + 7]; p[a + 5] = L[o + 8];
      q[b] = q[b + 1] = mark + L[o + 9];
    }
    p[a + 6] = L[o + 3] = x + sx; p[a + 7] = L[o + 4] = y + sy; p[a + 8] = L[o + 5] = z + sz;
    p[a + 9] = L[o + 6] = x - sx; p[a + 10] = L[o + 7] = y - sy; p[a + 11] = L[o + 8] = z - sz;
    q[b + 2] = q[b + 3] = mark + shade;
    const dl = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    L[o] = x; L[o + 1] = y; L[o + 2] = z; L[o + 9] = shade;
    L[o + 10] = dx * dl; L[o + 11] = dy * dl; L[o + 12] = dz * dl;
    this.pen[k] = 2;
    this.lastSeg[k] = this.laid;
    this.laid++;
    this.head.value = this.laid % this.capacity;
    this.posDirty.mark(a, POS);
    this.inkDirty.mark(b, INK);
    this.object.geometry.setDrawRange(0, this.count * 6);
  }

  /** wheel `k` stops marking: its ribbon thins out to nothing where the wheel was last seen sliding */
  lift(k: number): void {
    if (this.pen[k] === 2) {
      const L = this.last, o = k * STATE;
      if ((L[o + 13] - L[o]) ** 2 + (L[o + 14] - L[o + 1]) ** 2 + (L[o + 15] - L[o + 2]) ** 2 > TAIL * TAIL) {
        // the stretch since the last segment, which was still growing
        this.segment(k, 0);
      } else {
        const seg = this.lastSeg[k];
        // (unless the ring has already written over it)
        if (seg >= 0 && this.laid - seg <= this.capacity) {
          const b = (seg % this.capacity) * INK, q = this.ink;
          q[b + 2] = q[b + 3] = this.surface[k] === GRASS ? 2 : 0;
          this.inkDirty.mark(b + 2, 2);
        }
      }
    }
    this.pen[k] = 0;
  }

  /** every pen up: the cars were moved (a restart, back on the track). The marks stay. */
  liftAll(): void {
    for (let k = 0; k < MARK_WHEELS; k++) this.lift(k);
  }

  /** a clean track */
  clear(): void {
    this.pen.fill(0);
    this.lastSeg.fill(-1);
    this.laid = 0;
    this.head.value = 0;
    this.object.geometry.setDrawRange(0, 0);
  }
}

/**
 * Which part of a buffer three must upload: what was written since the last
 * upload and nothing else. Segments follow one another in the ring, so that
 * is one short span, or two where the ring wraps: one in each half of the
 * buffer, each a range object kept and reused (the renderer empties the list
 * after each upload). If nothing is drawn for a long while the two spans
 * grow to the whole buffer at most.
 */
class Dirty {
  private readonly low = { start: 0, count: 0 };
  private readonly high = { start: 0, count: 0 };
  private readonly half: number;

  constructor(private readonly attr: THREE.BufferAttribute) {
    this.half = attr.array.length / 2;
  }

  mark(start: number, count: number): void {
    const ranges = this.attr.updateRanges;
    const r = start < this.half ? this.low : this.high;
    if (ranges.includes(r)) {
      const end = Math.max(r.start + r.count, start + count);
      r.start = Math.min(r.start, start);
      r.count = end - r.start;
    } else {
      r.start = start;
      r.count = count;
      ranges.push(r);
    }
    this.attr.needsUpdate = true;
  }
}
