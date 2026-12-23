/**
 * How the other cars of a race are heard from the player's seat (pure maths;
 * `rivalAudio.ts` turns it into Web Audio nodes).
 *
 *  - level: inverse-distance law from a reference distance, faded to nothing
 *    before the range ends, so a car never pops in or out
 *  - side: pan from where the car is across the listener's nose
 *  - Doppler: pitch ratio from the speeds of the two cars along the line that
 *    joins them (a rival coming up from behind sounds higher, one pulling
 *    away lower)
 *  - air: the further the car, the duller (low-pass cutoff)
 *
 * Only the nearest few get a voice (`VoiceAllocator`), and a voice keeps its
 * car until another one is clearly closer: two cars swapping places at the
 * edge must not make the sound jump between them.
 *
 * World as in the physics: plane (x, z), heading h → forward = (sin h, cos h),
 * right = (−cos h, sin h).
 */

/** speed of sound in air (m/s) */
export const SOUND_SPEED = 343;

export const RIVAL = {
  /** engines heard at once besides the player's */
  voices: 3,
  /** distance (m) up to which a rival is at its full level */
  ref: 5,
  /** where the fade to silence starts and ends (m) */
  fadeFrom: 100,
  range: 140,
  /** a rival alongside against the player's own engine (which is all around the driver) */
  level: 0.5,
  /** widest pan (1 = one speaker only) */
  panWidth: 0.85,
  /** below this distance (m) the pan narrows: two cars overlapping must not flip sides */
  panNear: 4,
  /** limits of the Doppler pitch ratio */
  dopplerMin: 0.8,
  dopplerMax: 1.25,
  /** a waiting car takes a voice only when closer than this share of the voice's own distance */
  steal: 0.8,
} as const;

/** a point that moves: position (m) and velocity (m/s) in the world */
export interface Mover {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface Listener extends Mover {
  /** rad */
  heading: number;
}

export interface RivalMix {
  /** m */
  dist: number;
  /** 0..RIVAL.level */
  gain: number;
  /** −1 left … 1 right */
  pan: number;
  /** pitch ratio heard / emitted */
  doppler: number;
  /** low-pass cutoff of the air (Hz) */
  cutoff: number;
}

/** level of a rival at `d` metres (0 beyond the range) */
export function distanceGain(d: number): number {
  if (!(d < RIVAL.range)) return 0;
  const fade = Math.min(1, (RIVAL.range - d) / (RIVAL.range - RIVAL.fadeFrom));
  return (RIVAL.level * RIVAL.ref * fade) / Math.max(d, RIVAL.ref);
}

/** the air takes the highs first: cutoff (Hz) at `d` metres */
export function airCutoff(d: number): number {
  return 18000 / (1 + Math.max(0, d) / 25);
}

/**
 * Doppler pitch ratio: `closingListener` is the listener's speed towards the
 * source, `closingSource` the source's towards the listener (m/s, negative
 * when moving apart).
 */
export function dopplerRatio(closingListener: number, closingSource: number): number {
  const ratio = (SOUND_SPEED + closingListener) / Math.max(1, SOUND_SPEED - closingSource);
  return Math.max(RIVAL.dopplerMin, Math.min(RIVAL.dopplerMax, ratio));
}

/** how the car at `src` is heard by `l`; writes into `out` when given (no allocation per frame) */
export function rivalMix(l: Listener, src: Mover, out: RivalMix = { dist: 0, gain: 0, pan: 0, doppler: 1, cutoff: 0 }): RivalMix {
  const dx = src.x - l.x, dz = src.z - l.z;
  const d = Math.hypot(dx, dz);
  out.dist = d;
  out.gain = distanceGain(d);
  out.cutoff = airCutoff(d);
  const lateral = -Math.cos(l.heading) * dx + Math.sin(l.heading) * dz;
  out.pan = Math.max(-RIVAL.panWidth, Math.min(RIVAL.panWidth, (RIVAL.panWidth * lateral) / Math.max(d, RIVAL.panNear)));
  if (d < 0.5) {
    out.doppler = 1; // on top of each other: no line to move along
  } else {
    const ux = dx / d, uz = dz / d; // from the listener to the source
    out.doppler = dopplerRatio(l.vx * ux + l.vz * uz, -(src.vx * ux + src.vz * uz));
  }
  return out;
}

/**
 * Which rival each voice plays. `assign` is called every frame with the
 * distance of every rival; a voice is given to the nearest cars in range,
 * released when its car leaves the range, and taken over only by a car that
 * is clearly closer (`RIVAL.steal`), the farthest voice first.
 */
export class VoiceAllocator {
  /** rival index played by each voice, −1 = free */
  readonly slots: number[];

  constructor(voices: number = RIVAL.voices, private range: number = RIVAL.range, private steal: number = RIVAL.steal) {
    this.slots = new Array<number>(voices).fill(-1);
  }

  assign(dist: readonly number[]): readonly number[] {
    const slots = this.slots;
    // a car that left the range (or the race) gives its voice back
    for (let v = 0; v < slots.length; v++) {
      const r = slots[v];
      if (r >= 0 && !(dist[r] < this.range)) slots[v] = -1;
    }
    for (;;) {
      // the nearest car in range without a voice
      let best = -1;
      for (let r = 0; r < dist.length; r++) {
        if (dist[r] < this.range && !slots.includes(r) && (best < 0 || dist[r] < dist[best])) best = r;
      }
      if (best < 0) break;
      const free = slots.indexOf(-1);
      if (free >= 0) { slots[free] = best; continue; }
      // every voice is busy: the farthest one changes car only for a clearly closer one
      let far = 0;
      for (let v = 1; v < slots.length; v++) if (dist[slots[v]] > dist[slots[far]]) far = v;
      if (slots.length === 0 || !(dist[best] < this.steal * dist[slots[far]])) break;
      slots[far] = best;
    }
    return slots;
  }

  /** every voice free (replay, restart) */
  clear(): void {
    this.slots.fill(-1);
  }
}
