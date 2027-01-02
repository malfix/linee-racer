import { activePad } from './gamepad';
import { noteDriveSource, type TouchState } from './touch';
import type { DriveSource } from './hudLogic';
/**
 * Keyboard + Gamepad input.
 *
 * Keyboard is digital, so it is smoothed into analog ramps (realistic physics
 * is undrivable with instant full lock). Gamepad (and most wheels, which the
 * browser also exposes as gamepads) is read as-is.
 */
export interface DriverInput {
  throttle: number;
  brake: number;
  /** -1..1, positive = left */
  steer: number;
  handbrake: number;
  /**
   * Where the driver's hand is, before the steering assist holds anything back: -1..1, + = left. The keys' ramp
   * (`steer`) is tied to what the assist let through, frame by frame (see `limitSteer`); this is not.
   */
  hand: number;
  source: 'tastiera' | 'gamepad' | 'touch';
  /**
   * The pedals pressed this frame are the analogue triggers of a gamepad.
   * Keys and on-screen pedals are "digital": there is no foot to ease them,
   * and the automatic aids are for them (see `AidMode` in setup.ts).
   */
  analogPedals: boolean;
}

function approach(cur: number, target: number, rate: number, dt: number): number {
  const d = target - cur;
  const step = rate * dt;
  return Math.abs(d) <= step ? target : cur + Math.sign(d) * step;
}

function deadzone(v: number, dz = 0.08): number {
  if (Math.abs(v) < dz) return 0;
  return Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
}

/**
 * Stick response curve: |x|^exp. With exp > 1 the centre is less sensitive
 * (fine corrections at speed) while full deflection still gives full lock.
 * 1.0 = linear, 1.8 = typical console racing game.
 */
export let STICK_EXPONENT = 1.8;
export function setStickExponent(e: number): void {
  STICK_EXPONENT = e;
}
function stickCurve(v: number): number {
  return Math.sign(v) * Math.abs(v) ** STICK_EXPONENT;
}

export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private kbSteer = 0;
  /** the keys' ramp as it would be with no steering assist: see `DriverInput.hand` */
  private kbHand = 0;
  /**
   * How fast the keys turn the wheel (full locks per second): turning in, going back to straight, and turning
   * the other way. The arcade style has quicker hands (src/arcade.ts).
   */
  keySteer = { turn: 2.2, back: 5, reverse: 8 };
  private kbThrottle = 0;
  private kbBrake = 0;
  /** the keyboard ramp was the steering sent out by the last read() */
  private kbSteerWon = false;
  /** the on-screen steering was the one sent out by the last read() */
  private touchSteerWon = false;
  private padPrev: boolean[] = [];
  /** on-screen controls (phones), merged like a gamepad */
  touch: TouchState | null = null;

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  /** a virtual key press (touch buttons) */
  press(code: string): void {
    this.pressed.add(code);
  }

  /** forget pending key presses (e.g. the Esc that closed the pause menu) */
  drain(): void {
    this.pressed.clear();
  }

  /** true once per key press (edge) */
  consume(code: string): boolean {
    const had = this.pressed.has(code);
    this.pressed.delete(code);
    return had;
  }

  /** a key is currently held */
  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  private down(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  /**
   * Anti-windup for the keyboard steering ramp (and for the on-screen steering,
   * which has its own). The steering assist clamps the ramp to the slip-angle
   * window, a small share of the lock at speed: without this the ramp keeps
   * running behind the clamp and must unwind before the wheels move (up to
   * 180 ms of dead time on release, 100 ms on a reversal).
   * Call it every frame with the steer really sent to the car, after
   * `car.assistSteer`; it does nothing when a stick is steering.
   */
  limitSteer(applied: number): void {
    if (!Number.isFinite(applied)) return;
    if (this.touchSteerWon) this.touch?.limit?.(applied);
    if (!this.kbSteerWon) return;
    this.kbSteer = Math.max(-1, Math.min(1, applied));
  }

  read(dt: number): DriverInput {
    // ---- keyboard ----
    const up = this.down('ArrowUp', 'KeyW');
    const dn = this.down('ArrowDown', 'KeyS');
    const left = this.down('ArrowLeft', 'KeyA');
    const right = this.down('ArrowRight', 'KeyD');
    this.kbThrottle = approach(this.kbThrottle, up ? 1 : 0, up ? 5 : 10, dt);
    this.kbBrake = approach(this.kbBrake, dn ? 1 : 0, dn ? 6 : 12, dt);
    const target = (left ? 1 : 0) - (right ? 1 : 0);
    const { turn, back, reverse } = this.keySteer;
    const rateFrom = (at: number): number => (target === 0 ? back : target !== 0 && Math.sign(target) !== Math.sign(at) && at !== 0 ? reverse : turn);
    this.kbSteer = approach(this.kbSteer, target, rateFrom(this.kbSteer), dt);
    this.kbHand = approach(this.kbHand, target, rateFrom(this.kbHand), dt);

    this.kbSteerWon = true;
    this.touchSteerWon = false;
    /** keys or gamepad driving this frame, null if neither (the touch layer puts itself away) */
    let active: DriveSource | null = up || dn || left || right ? 'tastiera' : null;

    const out: DriverInput = {
      throttle: this.kbThrottle,
      brake: this.kbBrake,
      steer: this.kbSteer,
      hand: this.kbHand,
      handbrake: this.down('Space') ? 1 : 0,
      source: 'tastiera',
      analogPedals: false,
    };

    // ---- touch ----
    const t = this.touch;
    t?.frame?.(dt);
    if (t && (t.throttle > 0 || t.brake > 0 || t.steer !== 0 || t.handbrake > 0)) {
      out.source = 'touch';
      if (Math.abs(t.steer) > Math.abs(out.steer)) { out.steer = t.steer; out.hand = t.hand ?? t.steer; this.kbSteerWon = false; this.touchSteerWon = true; }
      out.throttle = Math.max(out.throttle, t.throttle);
      out.brake = Math.max(out.brake, t.brake);
      out.handbrake = Math.max(out.handbrake, t.handbrake);
    }

    // ---- gamepad (standard mapping) ----
    const pad = activePad();
    if (pad) {
      const steer = -stickCurve(deadzone(pad.axes[0] ?? 0));
      const thr = pad.buttons[7]?.value ?? 0;
      const brk = pad.buttons[6]?.value ?? 0;
      const hb = pad.buttons[0]?.pressed ? 1 : 0;
      if (Math.abs(steer) > 0 || thr > 0.02 || brk > 0.02 || hb) {
        out.source = 'gamepad';
        active = 'gamepad';
        if (Math.abs(steer) > Math.abs(out.steer)) { out.steer = out.hand = steer; this.kbSteerWon = this.touchSteerWon = false; }
        if (thr > out.throttle || brk > out.brake) out.analogPedals = true;
        out.throttle = Math.max(out.throttle, thr);
        out.brake = Math.max(out.brake, brk);
        out.handbrake = Math.max(out.handbrake, hb);
      }
      // gamepad buttons → virtual keys (edge-triggered)
      // Start = pause, Back = reset, Y = camera, X = ghost, RB/LB = gear up/down (manual), d-pad: up = pit stop, down = racing line
      const map: [number, string][] = [[12, 'KeyP'], [13, 'KeyI'],[9, 'Escape'], [8, 'KeyR'], [3, 'KeyC'], [2, 'KeyF'], [5, 'KeyE'], [4, 'KeyQ']];
      for (const [b, code] of map) {
        const now = !!pad.buttons[b]?.pressed;
        if (now && !this.padPrev[b]) this.pressed.add(code);
        this.padPrev[b] = now;
      }
    }
    if (dt > 0) noteDriveSource(active, dt);
    return out;
  }
}
