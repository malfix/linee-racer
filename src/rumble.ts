/**
 * Gamepad vibration ("force feedback" the browser allows): dual-rumble.
 *  strong motor (low frequency): wall hits, bumps/compressions, kerbs
 *  weak motor (high frequency): tyres past the limit, ABS pulsing, wheelspin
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
}

/** Pure mapping, testable. Returns motor magnitudes 0..1 (before the user intensity). */
export function rumbleLevels(s: RumbleInput, t: number): { strong: number; weak: number } {
  const moving = Math.min(1, s.speed / 5);
  let weak = Math.max(0, Math.min(1, (s.slip - 1) * 1.6)) * moving * 0.6;
  if (s.spin) weak = Math.max(weak, 0.35);
  // ABS: pulse at ~12 Hz like the real pedal
  if (s.abs) weak = Math.max(weak, Math.sin(t * 2 * Math.PI * 12) > 0 ? 0.7 : 0.15);
  const strong = Math.min(1, s.bump * 0.8 + s.kerb * (0.3 + 0.4 * Math.min(1, s.speed / 25)) * (Math.sin(t * 2 * Math.PI * 18) > 0 ? 1 : 0.4));
  return { strong, weak };
}

type Actuator = { playEffect?: (type: string, p: Record<string, number>) => Promise<unknown>; reset?: () => Promise<unknown> };

export class Rumble {
  private impact = 0;
  private lastSent = 0;
  private active = false;

  constructor(private intensity: number) {}

  hit(strength: number): void {
    this.impact = Math.max(this.impact, Math.min(1, strength / 10));
  }

  stop(): void {
    const act = this.actuator();
    void act?.reset?.();
    this.active = false;
  }

  private actuator(): Actuator | null {
    const pad = navigator.getGamepads?.().find((p) => p && p.connected);
    return (pad as unknown as { vibrationActuator?: Actuator } | null)?.vibrationActuator ?? null;
  }

  update(dt: number, s: RumbleInput, now: number): void {
    if (this.intensity <= 0) return;
    this.impact *= Math.exp(-dt / 0.15);
    const lv = rumbleLevels(s, now);
    const k = this.intensity / 10;
    const strong = Math.min(1, Math.max(lv.strong, this.impact) * k);
    const weak = Math.min(1, Math.max(lv.weak, this.impact * 0.5) * k);
    const act = this.actuator();
    if (!act?.playEffect) return;
    const on = strong > 0.02 || weak > 0.02;
    if (!on) {
      if (this.active) this.stop();
      return;
    }
    // refresh a short effect every ~70 ms (the API has no "continuous" mode)
    if (now - this.lastSent < 0.07) return;
    this.lastSent = now;
    this.active = true;
    void act.playEffect('dual-rumble', { startDelay: 0, duration: 110, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}
