/**
 * Full screen during a race, on a phone or a tablet in the browser.
 *
 * The browser gives it only to a tap on the page that asks, and takes it back
 * when the page is loaded again: the race page asks at the first finger that
 * lifts, whatever that finger was doing, and every new page asks again. An
 * installed game has the whole screen already, a computer is left alone, and
 * an iPhone has no such thing for a page (src/menu/homeScreen.ts says what to
 * do there).
 *
 * The decisions are in `ScreenWish`, apart from the page; `startFullScreen`
 * ties them to it. SCHERMO INTERO: SÌ / NO is in the pause menu and in the
 * settings.
 */
import { KEYS } from './storage/keys';
import { loadItem, putItem, type Store } from './storage/store';

/** what the device and the browser are, read when the page has just loaded */
export interface ScreenFacts {
  /** the finger is the main pointer: a phone or a tablet */
  touch: boolean;
  /** the browser can give the whole screen to a page */
  api: boolean;
  /** the game runs as an installed app */
  installed: boolean;
}

/** is there anything to ask for on this device */
export const canFullScreen = (f: ScreenFacts): boolean => f.touch && f.api && !f.installed;

export function screenFacts(): ScreenFacts {
  const media = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
  return {
    touch: media('(pointer: coarse)'),
    api: document.fullscreenEnabled === true && typeof document.documentElement?.requestFullscreen === 'function',
    // iOS reports the mode of an installed app in more than one way
    installed: media('(display-mode: fullscreen)') || media('(display-mode: standalone)')
      || (navigator as { standalone?: boolean }).standalone === true,
  };
}

/** the saved choice; anything but a clear NO is SÌ */
export const loadFullScreen = (store?: Store | null): boolean => loadItem(KEYS.fullScreen, store) !== '0';
export const saveFullScreen = (on: boolean, store?: Store | null): void => { putItem(KEYS.fullScreen, on ? '1' : '0', store); };

/** full screen lost this close (ms) to the page being hidden or shown again was taken by the system, not left by the player */
const SYSTEM_MS = 1500;
/** the page is still settling this long (ms) after it changed size: bars sliding away, a notice of the browser over it */
const SETTLE_MS = 1200;
/** a request without an answer is no longer waited for after this long (ms) */
const ANSWER_MS = 3000;

/** when to ask for full screen, and when to leave the player alone. Times in ms, on any clock */
export class ScreenWish {
  private state: 'out' | 'asked' | 'in' = 'out';
  private refused = false;
  /** the player left it: not again until the next race, or until asked */
  private left = false;
  private leftAt = -Infinity;
  private shownAt = -Infinity;
  private unsettledUntil = -Infinity;

  constructor(private can: boolean, private on: boolean) {}

  /** ask at this tap */
  get due(): boolean {
    return this.can && this.on && !this.refused && !this.left && this.state === 'out';
  }

  /** the choice can do something here */
  get offered(): boolean {
    return this.can && !this.refused;
  }

  /** what the choice reads: SÌ until the player says NO or leaves */
  get chosen(): boolean {
    return this.on && !this.left;
  }

  /** the page is changing size by our doing: losing the focus for a moment now is not the player going away */
  changing(now: number): boolean {
    return now < this.unsettledUntil;
  }

  asked(now: number): void {
    this.state = 'asked';
    this.unsettledUntil = now + ANSWER_MS;
  }

  /** the page has the whole screen; false when the player said NO in the meantime, and it is to be given back */
  entered(now: number): boolean {
    if (this.state !== 'in') {
      this.state = 'in';
      this.unsettledUntil = now + SETTLE_MS;
    }
    return this.on;
  }

  /** the browser said no: it is not asked again on this page */
  denied(): void {
    this.state = 'out';
    this.refused = true;
    this.unsettledUntil = -Infinity;
  }

  /** full screen is over (`hidden`: the page is not in view) */
  exited(now: number, hidden: boolean): void {
    if (this.state !== 'in') return;
    this.state = 'out';
    this.unsettledUntil = now + SETTLE_MS;
    if (hidden || now - this.shownAt < SYSTEM_MS) return;
    this.left = true;
    this.leftAt = now;
  }

  /** the page went out of view: a full screen lost just before went with it */
  hid(now: number): void {
    if (now - this.leftAt < SYSTEM_MS) this.left = false;
  }

  shown(now: number): void {
    this.shownAt = now;
  }

  /** another race on the same page */
  newRace(): void {
    this.left = false;
  }

  /** the player's choice in the pause menu */
  choose(on: boolean): void {
    this.on = on;
    this.left = false;
  }
}

/** the choice as the pause menu and the results see it */
export interface ScreenChoice {
  readonly offered: boolean;
  readonly chosen: boolean;
  /** SÌ ↔ NO, at once (called from a tap) and for the next races */
  toggle(): void;
  newRace(): void;
}

/** full screen on this page; null before `startFullScreen`, and where there is none to have */
let current: { wish: ScreenWish; choice: ScreenChoice; changes: number } | null = null;

const clock = (): number => performance.now();

export const raceScreen = (): ScreenChoice | null => current?.choice ?? null;

/** the page is changing size because of full screen */
export const screenChanging = (): boolean => current?.wish.changing(clock()) ?? false;

/** how many times full screen has begun or ended on this page */
export const screenChanges = (): number => current?.changes ?? 0;

/**
 * Call `f` when the player leaves the window. A notice the browser or the
 * system puts over the page as full screen begins may take the focus for a
 * moment: that counts only if the focus has not come back when it is over.
 */
export function onWindowLeft(f: () => void): void {
  let waiting = false;
  const look = (): void => {
    if (screenChanging()) { setTimeout(look, 100); return; }
    waiting = false;
    if (!document.hasFocus()) f();
  };
  addEventListener('blur', () => {
    if (!screenChanging()) f();
    else if (!waiting) { waiting = true; look(); }
  });
}

/** the race page asks for full screen at the first tap (src/main.ts, before the race is even built) */
export function startFullScreen(facts: ScreenFacts = screenFacts()): void {
  if (!canFullScreen(facts)) return;
  const wish = new ScreenWish(true, loadFullScreen());

  const leave = (): void => {
    try { document.exitFullscreen().catch(() => { /* already out */ }); } catch { /* the same */ }
  };

  const ask = (): void => {
    wish.asked(clock());
    const refused = (): void => wish.denied();
    try {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        if (!wish.entered(clock())) { leave(); return; }
        // only a page in full screen may hold the phone on its side; where it can not, "RUOTA IL TELEFONO" stays
        const o = screen.orientation as (ScreenOrientation & { lock?: (to: string) => Promise<void> }) | undefined;
        try { o?.lock?.('landscape').catch(() => { /* not on this device */ }); } catch { /* the same */ }
      }, refused);
    } catch { refused(); }
  };

  const choice: ScreenChoice = {
    get offered() { return wish.offered; },
    get chosen() { return wish.chosen; },
    toggle() {
      const on = !wish.chosen;
      wish.choose(on);
      saveFullScreen(on);
      if (on) { if (wish.due) ask(); } else if (document.fullscreenElement) leave();
    },
    newRace: () => wish.newRace(),
  };
  const page = (current = { wish, choice, changes: 0 });

  /**
   * A finger lifts: that, and not the touch, is what a browser takes for the
   * player's will. In a menu it is the click, after the entry has done its own:
   * the list must not move between the finger and what it chose.
   */
  const tap = (e: Event): void => {
    if (!wish.due || (e as PointerEvent).pointerType === 'mouse') return;
    if (e.type !== 'click' && (e.target as Element | null)?.closest?.('.overlay, #fatal')) return;
    // (without a way to know whether this event is good enough, the later ones are the safe ones)
    const will = navigator.userActivation as UserActivation | undefined;
    if (will ? !will.isActive : e.type === 'pointerup') return;
    ask();
  };
  addEventListener('pointerup', tap, true);
  addEventListener('touchend', tap, { capture: true, passive: true });
  addEventListener('click', tap);

  document.addEventListener('fullscreenchange', () => {
    page.changes++;
    if (document.fullscreenElement) wish.entered(clock());
    else wish.exited(clock(), document.hidden);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wish.hid(clock()); return; }
    wish.shown(clock());
    if (!document.fullscreenElement) wish.exited(clock(), true); // taken while nobody was looking
  });
}
