/**
 * On-screen controls for phones and tablets: as little on screen as possible.
 *
 * - right thumb: GAS (right edge) and BRAKE (next to it), thin outlines with
 *   no text; analog by how far up the pedal the finger sits (bottom = light,
 *   top = full), so trail-braking works. A small handbrake above the brake.
 * - left thumb: steering, invisible until touched: drag sideways anywhere in
 *   the left half (relative to where the finger landed). While steering a tick
 *   marks straight ahead and a ring the steering the car is really given: under
 *   the thumb, or behind it when the tyres have no more. With tilt on (pause
 *   menu), hold the phone like a wheel: roll from gravity, zeroed when enabled;
 *   a tap in the left half re-centres. How much travel gives how much steering,
 *   by the speed of the car: src/touchSteer.ts; SENSIBILITÀ STERZO scales it.
 * - left-handed (pause menu, PEDALI: A SINISTRA): the two sides swap, pedals
 *   under the left thumb with the gas still on the outside, steering on the
 *   right (body.touch-mirror; the styles are in index.html).
 * - one small pause button. Back on track, camera and the steering mode are
 *   in the pause menu.
 * - manual gearbox (body.manual-box, set by the HUD): two shift paddles.
 * - replay (body.replay-mode): only the pause button, which leaves the replay,
 *   plus camera and play / pause.
 *
 * A hint shows where to put the thumbs for the first seconds, then fades.
 * Shown on touch devices (coarse pointer) or after a touch (?touch forces it);
 * put away again after a second of driving with keys or a gamepad. The HUD
 * layout is a separate matter: the size of the screen decides it (index.html).
 */
import { pedalSide, SteerGrab, TouchModeSwitch, type DriveSource, type PedalSide } from './hudLogic';
import { onWindowLeft, screenChanges, screenChanging } from './fullScreen';
import { KEYS } from './storage/keys';
import { browserStore, loadItem, putItem } from './storage/store';
import { loadSense, nextSense, saveSense, type SteerSense } from './steerSense';
import { TouchSteer, type SteeredCar } from './touchSteer';

export interface TouchState {
  throttle: number;
  brake: number;
  /** -1..1, positive = left */
  steer: number;
  handbrake: number;
  /** how far the thumb, or the phone, is from straight: -1..1, + = left (src/touchSteer.ts `hand`) */
  hand?: number;
  /** a frame of driving goes by: `steer` moves on */
  frame?(dt: number): void;
  /** the steering the car was given for it, after the steering assist */
  limit?(applied: number): void;
}

const TILT_KEY = KEYS.touchTilt;
const SIDE_KEY = KEYS.touchPedals;

/** the layer on this page, for `noteDriveSource` */
let current: TouchControls | null = null;

/**
 * Who is driving this frame (called by `Input.read`): keys or a gamepad for a
 * second put the on-screen controls away, a touch brings them back.
 */
export function noteDriveSource(source: DriveSource | null, dt: number): void {
  current?.drive(source, dt);
}

export class TouchControls {
  readonly state: TouchState = {
    throttle: 0, brake: 0, steer: 0, handbrake: 0,
    frame: (dt) => {
      this.drawRing();
      this.state.steer = this.steering.frame(dt, this.car);
      this.state.hand = this.steering.hand;
    },
    limit: (applied) => this.steering.limit(applied),
  };
  /** the car being steered: its speed sets what the travel is worth */
  car: SteeredCar | null = null;
  private steering = new TouchSteer();
  /** a finger has been on the controls since the page loaded */
  used = false;
  private root: HTMLElement;
  private grab = new SteerGrab();
  private mode = new TouchModeSwitch(false);
  /** ?touch in the URL: the controls stay whatever else is used */
  private forced = false;
  private knob: HTMLElement;
  private zero: HTMLElement;
  private tilt = false;
  private tiltZero: number | null = null;
  private tiltAngle = 0;
  private side: PedalSide = 'destra';
  /** lets go of each control, as if every finger had lifted */
  private releases: (() => void)[] = [];

  constructor(private press: (code: string) => void) {
    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.innerHTML = `
      <div class="t-steer" data-zone="steer"><div class="t-zero"></div><div class="t-knob"></div></div>
      <div class="t-pedal t-brake" data-pedal="brake"><i>▼</i></div>
      <div class="t-pedal t-gas" data-pedal="throttle"><i>▲</i></div>
      <div class="t-pedal t-hand" data-pedal="handbrake"><i>HB</i></div>
      <button class="t-btn t-shift t-up" data-key="KeyE" aria-label="marcia su">+</button>
      <button class="t-btn t-shift t-down" data-key="KeyQ" aria-label="marcia giù">−</button>
      <button class="t-btn t-pause" data-key="Escape" aria-label="pausa"><span class="t-live">II</span><span class="t-rp">✕</span></button>
      <button class="t-btn t-rp t-rp-cam" data-key="KeyC" aria-label="camera">CAM</button>
      <button class="t-btn t-rp t-rp-play" data-key="Space" aria-label="pausa">▶ ❚❚</button>
      <div class="t-hint"><span>◀ STERZO ▶</span><span class="t-hint-pedals">FRENO · GAS</span></div>
      <div class="t-rotate"><span>RUOTA IL TELEFONO</span></div>`;
    document.body.appendChild(this.root);
    this.knob = this.root.querySelector('.t-knob')!;
    this.zero = this.root.querySelector('.t-zero')!;
    current = this;

    const coarse = matchMedia?.('(pointer: coarse)').matches;
    this.forced = new URLSearchParams(location.search).has('touch');
    if (coarse || this.forced) this.show();
    addEventListener('touchstart', (e) => {
      this.show();
      // while driving a finger does nothing else: no swipe back from the edge, no magnifier, no double-tap zoom
      if (e.cancelable && !(e.target as Element | null)?.closest?.('.overlay, #fatal, button')) e.preventDefault();
    }, { passive: false });
    // the pinch of Safari, which touch-action does not always stop
    addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

    this.root.querySelectorAll<HTMLElement>('[data-pedal]').forEach((el) => this.bindPedal(el));
    this.bindSteer(this.root.querySelector('[data-zone="steer"]')!);
    this.root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) =>
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.used = true; this.press(b.dataset.key!); }));
    // a phone turned upright shows "rotate" over the race (index.html): pause under it
    const upright = matchMedia?.('(orientation: portrait) and (max-width: 700px)');
    upright?.addEventListener?.('change', () => {
      const b = document.body.classList;
      if (upright.matches && this.visible && b.contains('race-mode') && !b.contains('replay-mode')) this.press('Escape');
    });
    // a session that starts with the phone already upright: the race must not run under the prompt
    if (upright?.matches && this.visible) this.press('Escape');
    // The page left behind with a finger down (another app, the lock screen, a system
    // gesture): the browser does not always say that the touch ended, and the pedal
    // would still be pressed when the player comes back.
    onWindowLeft(() => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    this.steering.sense = loadSense();
    const saved = browserStore();
    if (saved) { // storage disabled: the defaults
      this.applySide(pedalSide(loadItem(SIDE_KEY, saved)));
      if (loadItem(TILT_KEY, saved) === '1') void this.setTilt(true);
    }
  }

  /** which thumb has the pedals: 'destra' (default) or 'sinistra' (left-handed) */
  get pedals(): PedalSide {
    return this.side;
  }

  /** swap the sides of pedals and steering (pause menu); kept for the next races */
  togglePedals(): PedalSide {
    this.applySide(this.side === 'destra' ? 'sinistra' : 'destra');
    putItem(SIDE_KEY, this.side);
    return this.side;
  }

  private applySide(side: PedalSide): void {
    this.side = side;
    document.body.classList.toggle('touch-mirror', side === 'sinistra');
    // the hint names the pedals in the order they are on screen
    this.root.querySelector('.t-hint-pedals')!.textContent = side === 'sinistra' ? 'GAS · FRENO' : 'FRENO · GAS';
  }

  /** sensitivity of the steering, by drag and by tilt */
  get sense(): SteerSense {
    return this.steering.sense;
  }

  /** the next sensitivity (pause menu); kept for the next races */
  cycleSense(): void {
    this.steering.sense = nextSense(this.sense);
    saveSense(this.sense);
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
    this.mode.touched();
    if (this.visible) return;
    document.body.classList.add('touch-mode');
    // the hint fades after a few seconds, or at the first touch
    window.setTimeout(() => this.root.classList.add('hint-off'), 5000);
  }

  /** put the on-screen controls away (keys or a gamepad are driving) */
  hide(): void {
    this.mode.on = false;
    if (!this.visible) return;
    document.body.classList.remove('touch-mode');
    // no finger can lift from a hidden pedal: release everything
    this.release();
  }

  /** every control as with no finger on it (the fingers that are still down must touch again) */
  release(): void {
    for (const letGo of this.releases) letGo();
    this.state.throttle = this.state.brake = this.state.handbrake = 0;
    this.steering.reset();
    this.state.steer = 0;
    this.root.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
  }

  /** see `noteDriveSource` */
  drive(source: DriveSource | null, dt: number): void {
    if (this.forced || !this.visible) return;
    // a finger on the controls keeps them (tilt alone does not count: it never rests)
    const s = this.state;
    const fingers = s.throttle > 0 || s.brake > 0 || s.handbrake > 0 || this.grab.active;
    if (!this.mode.drive(fingers ? 'touch' : source, dt)) this.hide();
  }

  private touched(): void {
    if (!this.used) this.root.classList.add('hint-off');
    this.used = true;
  }

  private bindPedal(el: HTMLElement): void {
    const key = el.dataset.pedal as 'throttle' | 'brake' | 'handbrake';
    const ids = new Set<number>();
    /** the pedal changed size under a finger (full screen began): what that place gives stays what it gave */
    let resized = false, bias = 0;
    addEventListener('resize', () => { resized = ids.size > 0; });
    const set = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // bottom of the pedal = 35%, top = 100%: a resting thumb already pushes
      const at = 0.35 + (0.65 * (r.bottom - e.clientY)) / r.height;
      if (resized) { bias = this.state[key] - at; resized = false; }
      this.state[key] = key === 'handbrake' ? 1 : Math.max(0.35, Math.min(1, at + bias));
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touched();
      if (ids.size === 0) { resized = false; bias = 0; }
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
    this.releases.push(() => ids.clear());
  }

  private bindSteer(el: HTMLElement): void {
    /** where the thumb landed, on the page as it is now */
    let x0 = 0, y0 = 0;
    /** from the screen to the page: it changes when the bars of the browser go away beside a finger that rests */
    let offX = 0, offY = 0;
    let changes = 0;
    const place = (): void => {
      const r = el.getBoundingClientRect();
      for (const mark of [this.knob, this.zero]) {
        mark.style.left = `${x0 - r.left}px`;
        mark.style.top = `${y0 - r.top}px`;
      }
    };
    /** full screen came or went with the thumb down: the page moved, not the thumb, and the steering must not */
    const follow = (e: PointerEvent): void => {
      changes = screenChanges();
      const dx = e.clientX - e.screenX - offX, dy = e.clientY - e.screenY - offY;
      if (!dx && !dy) return;
      offX += dx; offY += dy; x0 += dx; y0 += dy;
      this.grab.slip(dx);
      place();
    };
    addEventListener('resize', () => { if (this.grab.active) place(); });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touched();
      if (this.tilt) { this.tiltZero = null; this.steering.tilt(null); return; } // a tap re-centres the tilt
      // a palm or a second finger must not take the steering from the thumb
      if (!this.grab.down(e.pointerId, e.clientX)) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      x0 = e.clientX; y0 = e.clientY;
      offX = e.clientX - e.screenX; offY = e.clientY - e.screenY;
      changes = screenChanges();
      place();
      this.steering.down();
      this.drawRing();
      el.classList.add('on');
    });
    el.addEventListener('pointermove', (e) => {
      if (this.grab.owns(e.pointerId) && (screenChanging() || changes !== screenChanges())) follow(e);
      const drag = this.grab.move(e.pointerId, e.clientX);
      if (drag !== null) this.steering.move(drag);
    });
    const up = (e: PointerEvent) => {
      if (!this.grab.up(e.pointerId)) return;
      this.steering.up();
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    this.releases.push(() => this.grab.cancel());
  }

  /** the ring where the steering is; the tick stays where the thumb landed, straight ahead */
  private drawRing(): void {
    if (!this.grab.active) return;
    this.knob.style.transform = `translate(calc(-50% + ${this.steering.ring.toFixed(1)}px), -50%)`;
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
    // not while keys or a gamepad drive with the controls put away
    if (this.tilt && this.mode.on) this.steering.tilt(d);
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
      this.steering.reset();
      this.state.steer = 0;
    }
    this.tilt = on;
    this.root.classList.toggle('tilt', on);
    putItem(TILT_KEY, on ? '1' : '0');
  }

  /** current roll vs the zero, degrees (telemetry / tests) */
  get roll(): number {
    return this.tiltAngle;
  }
}
