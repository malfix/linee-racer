import { activePad } from '../gamepad';
/**
 * Menu navigation shared by every screen: keyboard, mouse and gamepad.
 *
 * Keyboard: arrows / WASD, PgUp / PgDn = ten at a time, Enter / Space =
 * select, Esc / Backspace = back. Gamepad (standard mapping): d-pad or left
 * stick, LB / RB = ten at a time, A = select, B = back, Start = select.
 * Holding a direction auto-repeats.
 */
export type Action = 'up' | 'down' | 'left' | 'right' | 'pageUp' | 'pageDown' | 'select' | 'back';

/** how far PgUp / PgDn and LB / RB go */
export const PAGE = 10;

/** ten further on or back in a list of `n`, stopping at its ends */
export const pageStep = (i: number, dir: number, n: number): number => Math.max(0, Math.min(n - 1, i + dir * PAGE));

export interface NavItem {
  el: HTMLElement;
  select?: () => void;
  /** change a value (setup rows) — if absent, left/right move focus in horizontal menus */
  left?: () => void;
  right?: () => void;
  /** a value with many choices: ten back (-1) or on (1); without it the focus moves by ten items */
  page?: (dir: -1 | 1) => void;
}

export interface NavOptions {
  /** items laid out in a row: left/right move focus */
  horizontal?: boolean;
  back?: () => void;
  start?: number;
  /** called when the focused item changes */
  onFocus?: (index: number) => void;
  /** horizontal menus: what up/down do (e.g. change category); without them up/down scroll the page */
  up?: () => void;
  down?: () => void;
}

const KEY_ACTIONS: Record<string, Action> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  PageUp: 'pageUp', PageDown: 'pageDown',
  Enter: 'select', Space: 'select', Escape: 'back', Backspace: 'back',
};

/**
 * The menu action of a key press, or null when the key is not for the menu:
 * browser shortcuts (Cmd / Ctrl / Alt held) pass through, and a held Enter or
 * Esc acts once (auto-repeat only moves the focus, it never confirms).
 */
export function keyAction(e: { code: string; repeat?: boolean; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }): Action | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const a = KEY_ACTIONS[e.code] ?? null;
  if (e.repeat && (a === 'select' || a === 'back')) return null;
  return a;
}

/**
 * A finger swipe over a carousel as a menu action: dragging the card to the
 * left brings the next one ('right'). Null when the move is too short or
 * mostly vertical (that is the page scrolling, or a tap).
 */
export function swipeAction(dx: number, dy: number, min = 40): 'left' | 'right' | null {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 'right' : 'left';
}

/** the closest ancestor that can scroll vertically (the menu root, an overlay) */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let n: HTMLElement | null = el.parentElement; n; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
}

export class Nav {
  private items: NavItem[] = [];
  private idx = 0;
  private opts: NavOptions = {};
  active = true;
  /** called when an action did something worth a sound: the focus moved, an item was chosen, the menu went back */
  onAction: ((kind: 'move' | 'select' | 'back') => void) | null = null;

  /** ignore input until this time: the button that opened a menu must not also press its first item */
  private armedAt = 0;

  /**
   * The menu is the first thing on a page that has just loaded: no button
   * opened it, so its first press is not held back.
   */
  ready(): void {
    this.armedAt = 0;
  }

  set(items: NavItem[], opts: NavOptions = {}): void {
    this.items = items;
    this.opts = opts;
    this.armedAt = performance.now() + 200;
    items.forEach((it, i) => {
      // the pointer focuses an item only when it really moves: a screen rebuilt
      // under a resting mouse fires `mouseenter` and would steal the focus
      it.el.addEventListener('pointermove', () => { if (this.idx !== i) this.focus(i); });
      it.el.addEventListener('click', (e) => {
        // clicks on value arrows are handled by the row itself
        if ((e.target as HTMLElement).closest('[data-arrow]')) return;
        this.focus(i);
        if (it.select) this.onAction?.('select');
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
    // a list follows its focus; a carousel shows one card in place of the other,
    // and scrolling to it would push the heading out when the card is tall
    if (!this.opts.horizontal) this.items[this.idx].el.scrollIntoView?.({ block: 'nearest' });
    this.opts.onFocus?.(this.idx);
  }

  handle(a: Action): void {
    if (!this.active || !this.items.length || performance.now() < this.armedAt) return;
    const it = this.items[this.idx];
    const h = this.opts.horizontal;
    // nothing to move to (a carousel, a lone INDIETRO under a long table): up/down move the page
    const fixed = h || this.items.length === 1;
    // the sound comes first: choosing an item may leave the page
    if (a === 'select') { if (it.select) this.onAction?.('select'); }
    else if (a === 'back') { if (this.opts.back) this.onAction?.('back'); }
    else if (a === 'pageUp' || a === 'pageDown') { if (it.page || this.items.length > 1) this.onAction?.('move'); }
    else if (a === 'up' || a === 'down' ? !fixed || this.opts[a] : h || it[a]) this.onAction?.('move');
    switch (a) {
      case 'up': if (!fixed) this.focus(this.idx - 1); else if (this.opts.up) this.opts.up(); else this.scroll(-1); break;
      case 'down': if (!fixed) this.focus(this.idx + 1); else if (this.opts.down) this.opts.down(); else this.scroll(1); break;
      case 'left': if (it.left) it.left(); else if (h) this.focus(this.idx - 1); break;
      case 'right': if (it.right) it.right(); else if (h) this.focus(this.idx + 1); break;
      case 'pageUp': case 'pageDown': {
        const dir = a === 'pageUp' ? -1 : 1;
        if (it.page) it.page(dir); else this.focus(pageStep(this.idx, dir, this.items.length));
        break;
      }
      case 'select': it.select?.(); break;
      case 'back': this.opts.back?.(); break;
    }
  }

  /** a carousel taller than the window: up/down move the page, so nothing stays out of reach */
  private scroll(dir: number): void {
    if (typeof getComputedStyle === 'undefined') return;
    const sc = scrollerOf(this.items[this.idx].el);
    sc?.scrollBy({ top: dir * Math.max(80, sc.clientHeight * 0.5), behavior: 'smooth' });
  }
}

/** Feeds keyboard + gamepad actions into a Nav. One per page. */
export class NavInput {
  private held = new Map<string, number>();
  private padPrev: Record<string, boolean> = {};
  /** the pad has been read once: what was held then (the A that left the race for this page) is not a press */
  private padSeen = false;
  private raf = 0;
  private slow = 0;

  constructor(private nav: Nav) {
    addEventListener('keydown', (e) => {
      const a = keyAction(e);
      if (!a || !this.nav.active) return;
      // typing in a text field (editor) is not menu navigation
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      this.nav.handle(a);
    });
    // the pad is polled every frame only while one is connected; some browsers
    // report a pad only after a button press and without the event, hence the slow check
    addEventListener('gamepadconnected', this.watch);
    this.slow = window.setInterval(this.watch, 1000);
    this.watch();
  }

  private watch = (): void => {
    if (this.raf || !activePad()) return;
    const loop = (t: number) => {
      if (!activePad()) { this.raf = 0; this.held.clear(); this.padPrev = {}; this.padSeen = false; return; }
      this.pollPad(t / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  };

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    clearInterval(this.slow);
    removeEventListener('gamepadconnected', this.watch);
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
      pageUp: b(4),
      pageDown: b(5),
    };
    const fresh = !this.padSeen;
    this.padSeen = true;
    for (const [d, on] of Object.entries(dirs)) {
      if (!on) { this.held.delete(d); continue; }
      const next = this.held.get(d);
      if (fresh) {
        this.held.set(d, now + 0.38); // held since before the first reading: it repeats, it is not a press
      } else if (next === undefined) {
        this.nav.handle(d as Action);
        this.held.set(d, now + 0.38); // first repeat after a pause
      } else if (now >= next) {
        this.nav.handle(d as Action);
        this.held.set(d, now + 0.11);
      }
    }
    const edges: [string, boolean, Action][] = [['a', b(0), 'select'], ['start', b(9), 'select'], ['b', b(1), 'back']];
    for (const [k, on, a] of edges) {
      if (on && !this.padPrev[k] && !fresh) this.nav.handle(a);
      this.padPrev[k] = on;
    }
  }
}
