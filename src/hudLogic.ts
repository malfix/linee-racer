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
 * "Back on track" hint: the car has been driven and is now standing still.
 * A jump of the car (restart, reset) starts over, so the grid is not "stuck".
 */
export class StuckWatch {
  private driven = false;
  private still = 0;
  private last: { x: number; z: number } | null = null;

  constructor(private after = 3) {}

  /** speed in m/s, position in m, dt in s; true while the hint should show */
  update(speed: number, x: number, z: number, dt: number): boolean {
    const v = Math.abs(speed);
    if (this.last && Math.hypot(x - this.last.x, z - this.last.z) > 5 + v * dt * 2) {
      this.driven = false;
      this.still = 0;
    }
    this.last = { x, z };
    if (v > 8) this.driven = true;
    this.still = v < 0.6 ? this.still + dt : 0;
    return this.driven && this.still >= this.after;
  }
}

/**
 * First-run controls card: on for the first sessions until the car has been
 * moving for a few seconds, and on demand afterwards.
 */
export class ControlsCard {
  private left: number;
  private moving = false;

  /** `sessions` = how many sessions have already shown the card */
  constructor(sessions: number, maxSessions = 3, private afterMove = 4) {
    this.left = sessions < maxSessions ? Infinity : 0;
  }

  get visible(): boolean {
    return this.left > 0;
  }

  /** show it for `seconds` (the H key, the pause menu) or hide it if it is on */
  toggle(seconds = 12): void {
    this.moving = true; // a timed showing: driving does not restart the clock
    this.left = this.left > 0 ? 0 : seconds;
  }

  update(speed: number, dt: number): boolean {
    if (this.left === Infinity) {
      if (Math.abs(speed) > 3) { this.moving = true; this.left = this.afterMove; }
    } else if (this.left > 0 && this.moving) {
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
