/**
 * The decisions of the HUD and of the touch layer that do not need a DOM:
 * kept here as plain functions and small state machines so they can be tested.
 */
import type { Level } from './status';

/**
 * Compact HUD (no dial, no minimap, small texts): decided by the size of the
 * screen, not by how the player steers. The same query is in index.html.
 */
export const COMPACT_QUERY = '(max-height: 520px), (max-width: 700px)';

/**
 * Size factor of the HUD for a viewport height. 1 up to 900 px (laptops keep
 * the sizes the HUD was drawn for), then it grows with the screen so a 1440p
 * or 4K monitor at 100% scaling stays readable.
 */
export function hudScale(viewportHeight: number): number {
  if (!Number.isFinite(viewportHeight)) return 1;
  return Math.max(1, Math.min(2.2, viewportHeight / 900));
}

/**
 * When to show the tyre temperatures: for a few seconds when a tyre changes
 * level, and for as long as one is 'bad'. Otherwise they are noise.
 */
export class TyreAlert {
  private prev: Level[] | null = null;
  private until = -Infinity;

  constructor(private holdMs = 6000) {}

  /** `now` in ms; true while the block should be on screen */
  update(levels: Level[], now: number): boolean {
    if (this.prev === null) {
      // first sample: an alert only if a tyre starts out of its window
      if (levels.some((l) => l !== 'ok')) this.until = now + this.holdMs;
    } else if (levels.some((l, i) => l !== this.prev![i])) {
      this.until = now + this.holdMs;
    }
    this.prev = levels.slice();
    return now < this.until || levels.includes('bad');
  }
}

/** the race start as it reaches `Hud.flash`: '3', '2', '1', 'via!' */
export function countdownStep(text: string): { label: string; go: boolean } | null {
  const s = text.trim().toLowerCase();
  if (/^[1-9]$/.test(s)) return { label: s, go: false };
  if (s === 'via!') return { label: 'VIA!', go: true };
  return null;
}

/**
 * The replay caption as two lines: the status as the race wrote it, then the
 * hint for the device in use (the touch layer has its own buttons).
 */
export function replayCaption(text: string, touch: boolean, tr: (it: string) => string): string {
  const status = text.split('\n')[0].replace('INSEGUIMENTO', tr('INSEGUIMENTO'));
  const hint = touch ? '' : tr('C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI');
  return hint ? `${status}\n${hint}` : status;
}

/**
 * "Back on track" hint, for a driver who cannot get going again:
 * - the car has been driven and has now stood still for `after` seconds;
 * - a pedal is held and the car does not move (nose in a wall, wheels spinning);
 * - the car has been off the road for `offAfter` seconds.
 * A jump of the car (restart, reset) starts over, so the grid is not "stuck".
 */
export class StuckWatch {
  private driven = false;
  private still = 0;
  private pushing = 0;
  private off = 0;
  private last: { x: number; z: number } | null = null;

  constructor(private after = 3, private offAfter = 5) {}

  /**
   * speed in m/s, position in m, dt in s; `offRoad` = the car is off the
   * road, `pedal` = the larger of the driver's throttle and brake (0 while the
   * car is not the driver's: countdown, autopilot). True while the hint should show.
   */
  update(speed: number, x: number, z: number, dt: number, offRoad = false, pedal = 0): boolean {
    const v = Math.abs(speed);
    if (this.last && Math.hypot(x - this.last.x, z - this.last.z) > 5 + v * dt * 2) {
      this.driven = false;
      this.still = this.pushing = this.off = 0;
    }
    this.last = { x, z };
    if (v > 8) this.driven = true;
    this.still = v < 0.6 ? this.still + dt : 0;
    this.pushing = v < 1.5 && pedal > 0.5 ? this.pushing + dt : 0;
    this.off = offRoad ? this.off + dt : 0;
    return (this.driven && this.still >= this.after) || this.pushing >= this.after || this.off >= this.offAfter;
  }
}

/** what the driver is doing with the controls, each 0..1 (steer −1..1) */
export interface DriveInputs {
  throttle: number;
  brake: number;
  steer: number;
}

/**
 * Controls card. For a new player it stays up until they have really
 * accelerated, steered and braked (then a few seconds more), in every session
 * until their first completed lap; after that only on demand.
 */
export class ControlsCard {
  private left: number;
  private done = { throttle: false, steer: false, brake: false };

  /** `newPlayer` = no lap completed yet on this browser */
  constructor(private newPlayer: boolean, private afterDone = 3) {
    this.left = newPlayer ? Infinity : 0;
  }

  get visible(): boolean {
    return this.left > 0;
  }

  /** still waiting for the new player to try every control */
  get teaching(): boolean {
    return this.left === Infinity;
  }

  /** show it for `seconds` (the H key, the pause menu) or hide it if it is on */
  toggle(seconds = 12): void {
    this.left = this.left > 0 ? 0 : seconds;
  }

  /**
   * A lap is done: the card has nothing left to teach. True when it was the
   * new player's first, which the caller stores: later sessions do not teach.
   */
  lapDone(): boolean {
    if (this.teaching) this.left = 0;
    const first = this.newPlayer;
    this.newPlayer = false;
    return first;
  }

  /** `drive` = the driver's inputs, null while the car is not theirs (countdown, autopilot) */
  update(drive: DriveInputs | null, dt: number): boolean {
    if (this.teaching) {
      if (drive) {
        if (drive.throttle > 0.3) this.done.throttle = true;
        if (drive.brake > 0.3) this.done.brake = true;
        // any steering counts: at speed the steering assist keeps the keys to a few percent of the lock
        if (Math.abs(drive.steer) > 0.02) this.done.steer = true;
      }
      if (this.done.throttle && this.done.steer && this.done.brake) this.left = this.afterDone;
    } else if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
    }
    return this.visible;
  }
}

export type DriveSource = 'tastiera' | 'gamepad' | 'touch';

/**
 * Whether the on-screen controls are up: on with a touch on the game, off
 * again after a second of driving with keys or a gamepad.
 */
export class TouchModeSwitch {
  private other = 0;

  constructor(public on: boolean, private offAfter = 1) {}

  /** a finger on the screen */
  touched(): boolean {
    this.other = 0;
    this.on = true;
    return this.on;
  }

  /** the device that is driving this frame (null = no input at all) */
  drive(source: DriveSource | null, dt: number): boolean {
    if (source === 'touch') this.other = 0;
    else if (source !== null && this.on) {
      this.other += dt;
      if (this.other >= this.offAfter) { this.on = false; this.other = 0; }
    }
    return this.on;
  }
}

/** which thumb has the on-screen pedals */
export type PedalSide = 'destra' | 'sinistra';

/** the saved side of the pedals; anything else (never chosen, a damaged value) is the right */
export function pedalSide(saved: string | null | undefined): PedalSide {
  return saved === 'sinistra' ? 'sinistra' : 'destra';
}

/**
 * The steering thumb: the first finger in the zone owns the steering until it
 * lifts; a palm or a second finger landing there is ignored.
 */
export class SteerGrab {
  private id: number | null = null;
  private x0 = 0;

  get active(): boolean {
    return this.id !== null;
  }

  /** true if this pointer takes the steering */
  down(pointerId: number, x: number): boolean {
    if (this.id !== null) return false;
    this.id = pointerId;
    this.x0 = x;
    return true;
  }

  /** true if this pointer has the steering */
  owns(pointerId: number): boolean {
    return pointerId === this.id;
  }

  /** the page moved by `dx` under the finger, which did not move: the drag stays what it was */
  slip(dx: number): void {
    this.x0 += dx;
  }

  /** drag of the owning pointer in px from where it landed, null for any other pointer */
  move(pointerId: number, x: number): number | null {
    return pointerId === this.id ? x - this.x0 : null;
  }

  /** true if the owning pointer lifted */
  up(pointerId: number): boolean {
    if (pointerId !== this.id) return false;
    this.id = null;
    return true;
  }

  /** nobody holds the steering any more: the lift of the owning pointer was never told (the page was left with the finger down) */
  cancel(): void {
    this.id = null;
  }
}

/**
 * Minimap marks with a fixed length on screen: `half` px each side of the
 * line, across the track. The start/finish is a double tick.
 */
export function mapMarks(
  marks: { x: number; y: number; nx: number; ny: number; start: boolean }[],
  half = 5,
): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const m of marks) {
    const n = Math.hypot(m.nx, m.ny) || 1;
    const ux = m.nx / n, uy = m.ny / n;
    const h = m.start ? half + 2 : half;
    // along the track, to offset the two ticks of the start line
    const tx = -uy, ty = ux;
    for (const o of m.start ? [-1.6, 1.6] : [0]) {
      const cx = m.x + tx * o, cy = m.y + ty * o;
      out.push([cx + ux * h, cy + uy * h, cx - ux * h, cy - uy * h]);
    }
  }
  return out;
}

/** drop the points closer than `minStep` to the last kept one (the first is always kept) */
export function decimate(points: [number, number][], minStep = 1): [number, number][] {
  const out: [number, number][] = [];
  for (const p of points) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= minStep) out.push(p);
  }
  return out;
}
