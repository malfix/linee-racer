import { activePad } from './gamepad';
/**
 * Gamepad vibration ("force feedback" the browser allows): dual-rumble.
 *  strong motor (low frequency): wall hits, car contacts, bumps/compressions,
 *    kerbs, grass/gravel, the kick of a gear change
 *  weak motor (high frequency): tyres past the limit, ABS pulsing, wheelspin,
 *    the rev limiter
 *  triggers (Xbox controllers that have them, "trigger-rumble"): ABS in the
 *    brake trigger, wheelspin in the throttle trigger
 * On a phone played by touch, hits also buzz the phone (navigator.vibrate).
 */

export interface RumbleInput {
  /** worst tyre combined slip (1 = peak) */
  slip: number;
  /** ABS is modulating a wheel */
  abs: boolean;
  /** driven wheels spinning past their peak */
  spin: boolean;
  /** vertical load change rate, normalized (bumps) */
  bump: number;
  /** kerb under a wheel (0..1) */
  kerb: number;
  /** m/s */
  speed: number;
  /** off the asphalt (grass / gravel) */
  grass?: boolean;
  /** engine on the rev limiter */
  limiter?: boolean;
}

/** Pure mapping, testable. Returns motor magnitudes 0..1 (before the user intensity). */
export function rumbleLevels(s: RumbleInput, t: number): { strong: number; weak: number; left: number; right: number } {
  const moving = Math.min(1, s.speed / 5);
  let weak = Math.max(0, Math.min(1, (s.slip - 1) * 1.6)) * moving * 0.6;
  if (s.spin) weak = Math.max(weak, 0.35);
  // ABS: pulse at ~12 Hz like the real pedal
  const absPulse = s.abs ? (Math.sin(t * 2 * Math.PI * 12) > 0 ? 0.7 : 0.15) : 0;
  weak = Math.max(weak, absPulse);
  // rev limiter: a fine buzz
  if (s.limiter) weak = Math.max(weak, Math.sin(t * 2 * Math.PI * 25) > 0 ? 0.3 : 0.1);
  let strong = Math.min(1, s.bump * 0.8 + s.kerb * (0.3 + 0.4 * Math.min(1, s.speed / 25)) * (Math.sin(t * 2 * Math.PI * 18) > 0 ? 1 : 0.4));
  // grass / gravel: irregular low rumble growing with speed
  if (s.grass && s.speed > 1) {
    const rough = 0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 9) * Math.sin(t * 2 * Math.PI * 3.7);
    strong = Math.max(strong, (0.2 + 0.4 * Math.min(1, s.speed / 30)) * rough);
  }
  return { strong, weak, left: absPulse, right: s.spin ? 0.45 : 0 };
}

type Actuator = { effects?: string[]; playEffect?: (type: string, p: Record<string, number>) => Promise<unknown>; reset?: () => Promise<unknown> };

export class Rumble {
  private impact = 0;
  private kickLevel = 0;
  private lastSent = 0;
  private active = false;
  /** playing by touch on a phone: buzz the phone on hits */
  phone = false;

  constructor(private intensity: number) {}

  /** a wall hit or a car contact, `strength` = speed change (m/s) */
  hit(strength: number): void {
    this.impact = Math.max(this.impact, Math.min(1, strength / 10));
    if (this.phone && this.intensity > 0 && strength > 1.5 && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(Math.round(Math.min(120, 25 + strength * 8) * Math.min(1, this.intensity / 5)));
    }
  }

  /** a short knock (gear change) */
  kick(level: number): void {
    this.kickLevel = Math.max(this.kickLevel, level);
  }

  stop(): void {
    const act = this.actuator();
    void act?.reset?.();
    this.active = false;
  }

  private actuator(): Actuator | null {
    const pad = activePad();
    return (pad as unknown as { vibrationActuator?: Actuator } | null)?.vibrationActuator ?? null;
  }

  update(dt: number, s: RumbleInput, now: number): void {
    if (this.intensity <= 0) return;
    this.impact *= Math.exp(-dt / 0.15);
    this.kickLevel *= Math.exp(-dt / 0.04);
    const lv = rumbleLevels(s, now);
    const k = this.intensity / 10;
    const strong = Math.min(1, Math.max(lv.strong, this.impact, this.kickLevel) * k);
    const weak = Math.min(1, Math.max(lv.weak, this.impact * 0.5) * k);
    const left = Math.min(1, lv.left * k), right = Math.min(1, lv.right * k);
    const act = this.actuator();
    if (!act?.playEffect) return;
    const on = strong > 0.02 || weak > 0.02 || left > 0.02 || right > 0.02;
    if (!on) {
      if (this.active) this.stop();
      return;
    }
    // refresh a short effect every ~70 ms (the API has no "continuous" mode)
    if (now - this.lastSent < 0.07) return;
    this.lastSent = now;
    this.active = true;
    const fx = { startDelay: 0, duration: 110, strongMagnitude: strong, weakMagnitude: weak };
    if (act.effects?.includes('trigger-rumble')) {
      void act.playEffect('trigger-rumble', { ...fx, leftTrigger: left, rightTrigger: right }).catch(() => {});
    } else {
      void act.playEffect('dual-rumble', fx).catch(() => {});
    }
  }
}
