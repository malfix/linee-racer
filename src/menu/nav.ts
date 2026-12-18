import { activePad } from '../gamepad';
/**
 * Menu navigation shared by every screen: keyboard, mouse and gamepad.
 *
 * Keyboard: arrows / WASD, Enter / Space = select, Esc / Backspace = back.
 * Gamepad (standard mapping): d-pad or left stick, A = select, B = back,
 * Start = select. Holding a direction auto-repeats.
 */
export type Action = 'up' | 'down' | 'left' | 'right' | 'select' | 'back';

export interface NavItem {
  el: HTMLElement;
  select?: () => void;
  /** change a value (setup rows) — if absent, left/right move focus in horizontal menus */
  left?: () => void;
  right?: () => void;
}

export interface NavOptions {
  /** items laid out in a row: left/right move focus */
  horizontal?: boolean;
  back?: () => void;
  start?: number;
  /** called when the focused item changes */
  onFocus?: (index: number) => void;
  /** horizontal menus: what up/down do (e.g. change category) */
  up?: () => void;
  down?: () => void;
}

export class Nav {
  private items: NavItem[] = [];
  private idx = 0;
  private opts: NavOptions = {};
  active = true;

  /** ignore input until this time: the button that opened a menu must not also press its first item */
  private armedAt = 0;

  set(items: NavItem[], opts: NavOptions = {}): void {
    this.items = items;
    this.opts = opts;
    this.armedAt = performance.now() + 200;
    items.forEach((it, i) => {
      it.el.addEventListener('mouseenter', () => this.focus(i));
      it.el.addEventListener('click', (e) => {
        // clicks on value arrows are handled by the row itself
        if ((e.target as HTMLElement).closest('[data-arrow]')) return;
        this.focus(i);
        it.select?.();
      });
      it.el.querySelector('[data-arrow="left"]')?.addEventListener('click', () => { this.focus(i); it.left?.(); });
      it.el.querySelector('[data-arrow="right"]')?.addEventListener('click', () => { this.focus(i); it.right?.(); });
    });
    this.focus(Math.min(opts.start ?? 0, items.length - 1));
  }

  get index(): number {
    return this.idx;
  }

  focus(i: number): void {
    if (!this.items.length) return;
    this.idx = (i + this.items.length) % this.items.length;
    this.items.forEach((it, k) => it.el.classList.toggle('focus', k === this.idx));
    this.items[this.idx].el.scrollIntoView?.({ block: 'nearest' });
    this.opts.onFocus?.(this.idx);
  }

  handle(a: Action): void {
    if (!this.active || !this.items.length || performance.now() < this.armedAt) return;
    const it = this.items[this.idx];
    const h = this.opts.horizontal;
    switch (a) {
      case 'up': if (!h) this.focus(this.idx - 1); else this.opts.up?.(); break;
      case 'down': if (!h) this.focus(this.idx + 1); else this.opts.down?.(); break;
      case 'left': if (it.left) it.left(); else if (h) this.focus(this.idx - 1); break;
      case 'right': if (it.right) it.right(); else if (h) this.focus(this.idx + 1); break;
      case 'select': it.select?.(); break;
      case 'back': this.opts.back?.(); break;
    }
  }
}

/** Feeds keyboard + gamepad actions into a Nav. One per page. */
export class NavInput {
  private held = new Map<string, number>();
  private padPrev: Record<string, boolean> = {};
  private raf = 0;

  constructor(private nav: Nav) {
    addEventListener('keydown', (e) => {
      const map: Record<string, Action> = {
        ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        Enter: 'select', Space: 'select', Escape: 'back', Backspace: 'back',
      };
      const a = map[e.code];
      if (!a || !this.nav.active) return;
      // typing in a text field (editor) is not menu navigation
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      this.nav.handle(a);
    });
    const loop = (t: number) => {
      this.pollPad(t / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  /** gamepad: edge-triggered buttons, auto-repeat on directions */
  private pollPad(now: number): void {
    const pad = activePad();
    if (!pad) return;
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
    const dirs: Record<string, boolean> = {
      up: b(12) || ay < -0.5,
      down: b(13) || ay > 0.5,
      left: b(14) || ax < -0.5,
      right: b(15) || ax > 0.5,
    };
    for (const [d, on] of Object.entries(dirs)) {
      if (!on) { this.held.delete(d); continue; }
      const next = this.held.get(d);
      if (next === undefined) {
        this.nav.handle(d as Action);
        this.held.set(d, now + 0.38); // first repeat after a pause
      } else if (now >= next) {
        this.nav.handle(d as Action);
        this.held.set(d, now + 0.11);
      }
    }
    const edges: [string, boolean, Action][] = [['a', b(0), 'select'], ['start', b(9), 'select'], ['b', b(1), 'back']];
    for (const [k, on, a] of edges) {
      if (on && !this.padPrev[k]) this.nav.handle(a);
      this.padPrev[k] = on;
    }
  }
}
