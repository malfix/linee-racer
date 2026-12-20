/**
 * On-screen controls for phones and tablets.
 *
 * - right thumb: GAS (big) and FRENO pedals, analog by how far up the pedal
 *   the finger sits (bottom = light, top = full), so trail-braking works
 * - left thumb: steering. Either drag sideways anywhere in the left half
 *   (relative to where the finger landed) or, with TILT on, hold the phone
 *   like a wheel: the roll angle from gravity, zeroed when tilt is enabled
 * - small buttons: pause, back on track, camera, handbrake, tilt on/off
 *
 * Shown on touch devices (coarse pointer) or after the first touch. Buttons
 * that map to keyboard actions push the same virtual key presses the gamepad
 * uses (Escape, KeyR, KeyC), so the race code needs no special case.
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
      <div class="t-steer" data-zone="steer"><div class="t-knob"></div><span>STERZO</span></div>
      <div class="t-pedal t-brake" data-pedal="brake"><span>FRENO</span></div>
      <div class="t-pedal t-gas" data-pedal="throttle"><span>GAS</span></div>
      <div class="t-buttons">
        <button data-key="Escape" aria-label="pausa">II</button>
        <button data-key="KeyR" aria-label="in pista">R</button>
        <button data-key="KeyC" aria-label="camera">CAM</button>
        <button data-tilt aria-label="sterzo inclinando">TILT</button>
      </div>
      <div class="t-pedal t-hand" data-pedal="handbrake"><span>FRENO A MANO</span></div>`;
    document.body.appendChild(this.root);
    this.knob = this.root.querySelector('.t-knob')!;

    const coarse = matchMedia?.('(pointer: coarse)').matches;
    if (coarse || new URLSearchParams(location.search).has('touch')) this.show();
    addEventListener('touchstart', () => this.show(), { once: true, passive: true });

    this.root.querySelectorAll<HTMLElement>('[data-pedal]').forEach((el) => this.bindPedal(el));
    this.bindSteer(this.root.querySelector('[data-zone="steer"]')!);
    this.root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.used = true; this.press(b.dataset.key!); }));
    const tiltBtn = this.root.querySelector<HTMLButtonElement>('[data-tilt]')!;
    tiltBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); void this.setTilt(!this.tilt, tiltBtn); });
    try {
      if (localStorage.getItem(TILT_KEY) === '1') void this.setTilt(true, tiltBtn);
    } catch { /* storage disabled */ }
  }

  get visible(): boolean {
    return document.body.classList.contains('touch-mode');
  }

  show(): void {
    document.body.classList.add('touch-mode');
  }

  private bindPedal(el: HTMLElement): void {
    const key = el.dataset.pedal as 'throttle' | 'brake' | 'handbrake';
    const ids = new Set<number>();
    const set = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // bottom of the pedal = 35%, top = 100%: a resting thumb already pushes
      const v = key === 'handbrake' ? 1 : Math.max(0.35, Math.min(1, 0.35 + 0.65 * (r.bottom - e.clientY) / r.height));
      this.state[key] = v;
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.used = true;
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
      this.used = true;
      if (this.tilt) { this.tiltZero = null; return; } // a tap re-centres the tilt
      this.steerTouch = { id: e.pointerId, x0: e.clientX };
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      this.knob.style.left = `${e.clientX - el.getBoundingClientRect().left}px`;
      this.knob.style.top = `${e.clientY - el.getBoundingClientRect().top}px`;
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

  private async setTilt(on: boolean, btn: HTMLElement): Promise<void> {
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
    btn.classList.toggle('on', on);
    this.root.classList.toggle('tilt', on);
    try { localStorage.setItem(TILT_KEY, on ? '1' : '0'); } catch { /* storage disabled */ }
  }

  /** current roll vs the zero, degrees (telemetry / tests) */
  get roll(): number {
    return this.tiltAngle;
  }
}
