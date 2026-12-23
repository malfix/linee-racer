import type { Track } from './track';

/**
 * A timing line across the road at a given progress: tells the exact instant
 * a car crosses it, inside the physics step in which it happens.
 *
 * Lap and sector times read once per rendered frame are rounded to the end of
 * the frame (up to 17 ms at 60 Hz, 33 ms at 30 fps). Feed this every physics
 * step instead: when the car's distance along the track direction from the
 * line goes from behind to ahead between two steps, the crossing time is
 * interpolated between them.
 *
 *   const line = new TimingLine(track, 0);
 *   // in the fixed-step loop, after each step:
 *   line.step(car.x, car.z, simTime);
 *   // when the lap logic sees the line crossed:
 *   const t = line.crossedAt; // exact, instead of simTime
 */
export class TimingLine {
  /** time of the last forward crossing (same clock as step()), null if none yet */
  crossedAt: number | null = null;
  /** forward crossings so far */
  crossings = 0;

  private readonly x: number;
  private readonly z: number;
  private readonly tx: number;
  private readonly tz: number;
  private prevG = NaN;
  private prevT = 0;

  /**
   * @param s progress of the line along the lap (m)
   * @param reach the line is only this long either side of the centreline, and
   *   the car is only watched this close to it (m): another part of the lap
   *   crossing the same infinite line does not count
   */
  constructor(track: Track, readonly s: number, private readonly reach = 40) {
    const S = track.samples, n = S.length;
    const step = track.length / n;
    const f = (((s / step) % n) + n) % n;
    const i = Math.floor(f) % n, u = f - Math.floor(f);
    const a = S[i], b = S[(i + 1) % n];
    this.x = a.x + (b.x - a.x) * u;
    this.z = a.z + (b.z - a.z) * u;
    const tx = a.tx + (b.tx - a.tx) * u, tz = a.tz + (b.tz - a.tz) * u;
    const l = Math.hypot(tx, tz) || 1;
    this.tx = tx / l;
    this.tz = tz / l;
  }

  /** signed distance of (x, z) from the line along the track direction (m): negative before it */
  distance(x: number, z: number): number {
    return (x - this.x) * this.tx + (z - this.z) * this.tz;
  }

  /**
   * Call after every physics step with the car position and the simulation
   * time at the end of the step. Returns the exact crossing time when the car
   * went over the line (forwards) during this step, otherwise null.
   */
  step(x: number, z: number, time: number): number | null {
    const dx = x - this.x, dz = z - this.z;
    const g = dx * this.tx + dz * this.tz;
    const across = dz * this.tx - dx * this.tz;
    const near = Math.abs(across) <= this.reach && Math.abs(g) <= this.reach;
    let hit: number | null = null;
    if (near && this.prevG < 0 && g >= 0) {
      // linear between the two steps: fraction of the step still to run at the line
      hit = time - (time - this.prevT) * (g / (g - this.prevG));
      this.crossedAt = hit;
      this.crossings++;
    }
    this.prevG = near ? g : NaN;
    this.prevT = time;
    return hit;
  }

  /** forget the previous position (after a teleport / reset to the track) */
  reset(): void {
    this.prevG = NaN;
  }
}

/**
 * Tells when a car is driving against the direction of the lap: heading
 * against the track for a while, at more than walking pace. The delay keeps
 * spins and slides from raising it.
 *
 *   const wrong = new WrongWay(track);
 *   // once per frame:
 *   if (wrong.update(dt, car.heading, car.speed, trackIndex)) hud.badge(WRONG_WAY_TEXT);
 */
export class WrongWay {
  private held = 0;
  /** currently against the lap direction (after the delay) */
  active = false;

  constructor(
    private readonly track: Track,
    /** seconds against the track before the warning */
    private readonly delay = 1.5,
    /** m/s below which nothing is reported */
    private readonly minSpeed = 5,
  ) {}

  /**
   * @param heading car heading (rad, Car convention)
   * @param speed car speed (m/s): pass the signed forward speed so that
   *   reversing out of a spin towards the right direction does not count
   * @param index nearest track sample (e.g. Sim.trackIndex)
   */
  update(dt: number, heading: number, speed: number, index: number): boolean {
    const against = index >= 0 && this.track.alignment(index, heading) * Math.sign(speed) < -0.5 && Math.abs(speed) > this.minSpeed;
    this.held = against ? this.held + dt : 0;
    return (this.active = this.held >= this.delay);
  }

  reset(): void {
    this.held = 0;
    this.active = false;
  }
}

/** HUD text for WrongWay (Italian source; English in src/i18n/uiEn.ts) */
export const WRONG_WAY_TEXT = 'CONTROMANO';

/**
 * Distance covered along the lap, whichever way the car goes: adds up the
 * change of progress between calls, taking the short way round the lap.
 * Unlike `laps * length + s`, driving backwards over the start line makes it
 * go down, not up by a lap.
 */
export class LapOdometer {
  /** metres along the lap since start() (negative: behind the starting point) */
  distance = 0;
  private last: number | null = null;

  constructor(private readonly length: number) {}

  /** start counting from progress `s`; `distance` = initial value (e.g. s − length on the grid behind the line) */
  start(s: number, distance = 0): void {
    this.last = s;
    this.distance = distance;
  }

  /** call with the current progress (m); returns the distance so far */
  update(s: number): number {
    if (this.last === null) { this.last = s; return this.distance; }
    let d = s - this.last;
    if (d > this.length / 2) d -= this.length;
    else if (d < -this.length / 2) d += this.length;
    this.distance += d;
    this.last = s;
    return this.distance;
  }
}
