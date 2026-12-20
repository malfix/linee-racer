/**
 * On-screen controls for phones and tablets: as little on screen as possible.
 *
 * - right thumb: GAS (right edge) and BRAKE (next to it), thin outlines with
 *   no text; analog by how far up the pedal the finger sits (bottom = light,
 *   top = full), so trail-braking works. A small handbrake above the brake.
 * - left thumb: steering, invisible until touched: drag sideways anywhere in
 *   the left half (relative to where the finger landed); a ring shows while
 *   steering. With tilt on (pause menu), hold the phone like a wheel: roll
 *   from gravity, zeroed when enabled; a tap in the left half re-centres.
 * - one small pause button. Back on track, camera and the steering mode are
 *   in the pause menu.
 *
 * A hint shows where to put the thumbs for the first seconds, then fades.
 * Shown on touch devices (coarse pointer) or after the first touch (?touch forces it).
 */

export interface TouchState {
  throttle: number;
  brake: number;
  /** -1..1, positive = left */
  steer: number;
  handbrake: number;
}

const TILT_KEY = 'linee-racer-tilt';
/** degrees of roll for full lock */
const TILT_FULL = 32;
/** drag distance for full lock, as a share of the screen width */
const DRAG_FULL = 0.16;

export class TouchControls {
  readonly state: TouchState = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  /** a finger has been on the controls since the page loaded */
  used = false;
  private root: HTMLElement;
  private steerTouch: { id: number; x0: number } | null = null;
  private knob: HTMLElement;
  private tilt = false;
  private tiltZero: number | null = null;
  private tiltAngle = 0;

  constructor(private press: (code: string) => void) {
    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.innerHTML = `
      <div class="t-steer" data-zone="steer"><div class="t-knob"></div></div>
      <div class="t-pedal t-brake" data-pedal="brake"><i>▼</i></div>
      <div class="t-pedal t-gas" data-pedal="throttle"><i>▲</i></div>
      <div class="t-pedal t-hand" data-pedal="handbrake"><i>HB</i></div>
      <button class="t-pause" data-key="Escape" aria-label="pausa">II</button>
      <div class="t-hint"><span>◀ STERZO ▶</span><span>FRENO · GAS</span></div>`;
    document.body.appendChild(this.root);
    this.knob = this.root.querySelector('.t-knob')!;

    const coarse = matchMedia?.('(pointer: coarse)').matches;
    if (coarse || new URLSearchParams(location.search).has('touch')) this.show();
    addEventListener('touchstart', () => this.show(), { once: true, passive: true });

    this.root.querySelectorAll<HTMLElement>('[data-pedal]').forEach((el) => this.bindPedal(el));
    this.bindSteer(this.root.querySelector('[data-zone="steer"]')!);
    this.root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.used = true; this.press(b.dataset.key!); }));
    try {
      if (localStorage.getItem(TILT_KEY) === '1') void this.setTilt(true);
    } catch { /* storage disabled */ }
  }

  /** steering by tilting the phone */
  get tiltOn(): boolean {
    return this.tilt;
  }

  /** switch drag / tilt steering (pause menu); iOS asks permission from this tap */
  async toggleTilt(): Promise<boolean> {
    await this.setTilt(!this.tilt);
    return this.tilt;
  }

  get visible(): boolean {
    return document.body.classList.contains('touch-mode');
  }

  show(): void {
    if (this.visible) return;
    document.body.classList.add('touch-mode');
    // the hint fades after a few seconds, or at the first touch
    window.setTimeout(() => this.root.classList.add('hint-off'), 5000);
  }

  private touched(): void {
    if (!this.used) this.root.classList.add('hint-off');
    this.used = true;
  }

  private bindPedal(el: HTMLElement): void {
    const key = el.dataset.pedal as 'throttle' | 'brake' | 'handbrake';
    const ids = new Set<number>();
    const set = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // bottom of the pedal = 35%, top = 100%: a resting thumb already pushes
      const v = key === 'handbrake' ? 1 : Math.max(0.35, Math.min(1, 0.35 + (0.65 * (r.bottom - e.clientY)) / r.height));
      this.state[key] = v;
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touched();
      ids.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      el.classList.add('on');
      set(e);
    });
    el.addEventListener('pointermove', (e) => { if (ids.has(e.pointerId)) set(e); });
    const up = (e: PointerEvent) => {
      if (!ids.delete(e.pointerId)) return;
      if (ids.size === 0) { this.state[key] = 0; el.classList.remove('on'); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  private bindSteer(el: HTMLElement): void {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touched();
      if (this.tilt) { this.tiltZero = null; return; } // a tap re-centres the tilt
      this.steerTouch = { id: e.pointerId, x0: e.clientX };
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      const r = el.getBoundingClientRect();
      this.knob.style.left = `${e.clientX - r.left}px`;
      this.knob.style.top = `${e.clientY - r.top}px`;
      el.classList.add('on');
    });
    el.addEventListener('pointermove', (e) => {
      if (this.steerTouch?.id !== e.pointerId) return;
      const dx = (e.clientX - this.steerTouch.x0) / (innerWidth * DRAG_FULL);
      const s = Math.max(-1, Math.min(1, dx));
      this.state.steer = -Math.sign(s) * Math.abs(s) ** 1.4;
      this.knob.style.transform = `translate(calc(-50% + ${s * innerWidth * DRAG_FULL}px), -50%)`;
    });
    const up = (e: PointerEvent) => {
      if (this.steerTouch?.id !== e.pointerId) return;
      this.steerTouch = null;
      if (!this.tilt) this.state.steer = 0;
      this.knob.style.transform = 'translate(-50%, -50%)';
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  private onMotion = (e: DeviceMotionEvent): void => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.y === null) return;
    const a = ((screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) * Math.PI) / 180;
    // gravity in screen axes (x right, y up)
    const sx = g.x * Math.cos(a) - g.y * Math.sin(a);
    const sy = g.x * Math.sin(a) + g.y * Math.cos(a);
    if (Math.hypot(sx, sy) < 2) return; // phone lying flat: no roll to read
    const ang = (Math.atan2(sx, sy) * 180) / Math.PI;
    if (this.tiltZero === null) this.tiltZero = ang;
    let d = ang - this.tiltZero;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    this.tiltAngle = d;
    const s = Math.max(-1, Math.min(1, d / TILT_FULL));
    if (this.tilt) this.state.steer = Math.sign(s) * Math.abs(s) ** 1.3;
  };

  private async setTilt(on: boolean): Promise<void> {
    if (on) {
      // iOS asks for permission, and only from a tap
      const DM = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof DM?.requestPermission === 'function') {
        try { if ((await DM.requestPermission()) !== 'granted') return; } catch { return; }
      }
      this.tiltZero = null;
      addEventListener('devicemotion', this.onMotion);
    } else {
      removeEventListener('devicemotion', this.onMotion);
      this.state.steer = 0;
    }
    this.tilt = on;
    this.root.classList.toggle('tilt', on);
    try { localStorage.setItem(TILT_KEY, on ? '1' : '0'); } catch { /* storage disabled */ }
  }

  /** current roll vs the zero, degrees (telemetry / tests) */
  get roll(): number {
    return this.tiltAngle;
  }
}
