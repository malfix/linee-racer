import { loadCar, loadedCar } from '../carFiles';
import type { CarInfo } from '../carIndex';
import type { CarEntry } from '../cars';
import type { DriverEntry } from '../drivers';
import type { SetupGroup } from '../setup';
import { allTracks } from '../tracks';
import { t as tr } from '../i18n';
import { Nav, NavInput, swipeAction, type NavItem, type NavOptions } from './nav';
import { TrackCache, type CachedTrack } from './trackCache';
import { menuCues } from './menuAudio';

/** Every screen of the menu, as the others open it (wired in src/menu/menu.ts). */
export interface MenuScreens {
  title(start?: number): void;
  /** arcade or simulation; `back`: where it was opened from, none when it is the first screen */
  styleSelect(back?: () => void): void;
  myTracksScreen(start?: number): void;
  settingsMenu(start?: number): void;
  carSelect(ti: number, start?: number): void;
  rankingScreen(trackIdx?: number, catIdx?: number, start?: number): void;
  driverSelect(ti: number, car: CarEntry, start?: number): void;
  trackSelect(start?: number): void;
  modeSelect(ti: number, car: CarEntry, driver: DriverEntry, start?: number): void;
  /** the rules of the races, opened from entry `from` of the mode screen */
  raceRules(ti: number, car: CarEntry, driver: DriverEntry, from: number): void;
  daily(start?: number): void;
  lessons(start?: number): void;
  /** CAMPIONATO: the podium of a championship just finished, else the list */
  championship(): void;
  championshipList(start?: number): void;
  championshipDetail(index: number, start?: number): void;
  championshipFinal(): void;
  setupScreen(group?: SetupGroup, start?: number): void;
  controlsScreen(): void;
  editorScreen(): void;
  photoScreen(): void;
  errorScreen(): void;
}

/** What the screens share: the page, the navigation, the track list and the way to each other. */
export interface MenuContext {
  root: HTMLElement;
  nav: Nav;
  /** built-in + custom tracks; replaced by refreshTracks */
  tracks: CachedTrack[];
  refreshTracks(): void;
  toast(msg: string): void;
  /** replace the page with a screen and return its element */
  screen(html: string): HTMLElement;
  items(el: HTMLElement, sel?: string): HTMLElement[];
  guard<A extends unknown[]>(fn: ((...a: A) => void) | undefined): ((...a: A) => void) | undefined;
  setNav(list: NavItem[], opts?: NavOptions): void;
  /**
   * Go on with a car complete: at once when its file is here, else when it arrives (if the player
   * is still on the same screen). Without it the player is told, and `failed` runs
   */
  withCar(car: Pick<CarInfo, 'id'>, then: (car: CarEntry) => void, failed?: () => void): void;
  bindCarousel(el: HTMLElement): void;
  go: MenuScreens;
}

/** the file of a car could not be had */
const CAR_MISSING = 'auto non scaricata: controlla la connessione o ricarica la pagina';

/** The shared services; `go` is filled in by the caller once the screens exist. */
export function createMenuContext(root: HTMLElement): MenuContext {
  const nav = new Nav();
  nav.onAction = (kind) => menuCues?.player.play(kind);
  new NavInput(nav);
  // built-in + custom tracks; rebuilt when the list may have changed (editor)
  const trackCache = new TrackCache();
  const refreshTracks = () => {
    ctx.tracks = trackCache.resolve(allTracks());
  };

  // messages live outside the screens so they survive a re-render
  const toastEl = document.createElement('div');
  toastEl.className = 'toast';
  toastEl.id = 'toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('translate', 'no'); // the toast translates its own text
  toastEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastEl);
  let toastTimer = 0;
  const toast = (msg: string) => {
    toastEl.textContent = tr(msg).toUpperCase(); // translated before the upper case, like the race messages
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 2500);
  };

  const screen = (html: string): HTMLElement => {
    root.innerHTML = `<div class="screen">${html}</div>`;
    root.scrollTop = 0;
    return root.firstElementChild as HTMLElement;
  };
  const items = (el: HTMLElement, sel = '[data-item]') => [...el.querySelectorAll<HTMLElement>(sel)];

  /** a screen that cannot be built (damaged save) must not leave the page blank */
  const guard = <A extends unknown[]>(fn: ((...a: A) => void) | undefined): ((...a: A) => void) | undefined =>
    fn && ((...a: A) => {
      try { fn(...a); } catch (e) { console.error(e); ctx.go.errorScreen(); }
    });
  /**
   * Hand the current screen to the navigation. Screens that have a way back
   * get a back button from here (touch has no Esc key), and every action is
   * guarded.
   */
  const setNav = (list: NavItem[], opts: NavOptions = {}): void => {
    nav.set(
      list.map((it) => ({ el: it.el, select: guard(it.select), left: guard(it.left), right: guard(it.right), page: guard(it.page) })),
      { ...opts, back: guard(opts.back), up: guard(opts.up), down: guard(opts.down) },
    );
    const scr = root.firstElementChild;
    if (!opts.back || !scr) return;
    const b = document.createElement('div');
    b.className = 'back-btn';
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', 'INDIETRO');
    b.innerHTML = '<span class="glyph">◀</span><span class="txt">INDIETRO</span>';
    b.addEventListener('click', () => nav.handle('back'));
    scr.prepend(b);
  };

  const withCar = ({ id }: Pick<CarInfo, 'id'>, then: (car: CarEntry) => void, failed?: () => void): void => {
    const car = loadedCar(id);
    if (car) { then(car); return; }
    const here = root.firstElementChild;
    const still = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A): void => { if (root.firstElementChild === here) guard(fn)!(...a); };
    loadCar(id).then(still(then), still(() => { toast(CAR_MISSING); failed?.(); }));
  };

  /** carousels: the arrows, a horizontal swipe and a sideways wheel move to the next card */
  const bindCarousel = (el: HTMLElement): void => {
    el.querySelectorAll<HTMLElement>('.arrow').forEach((a) =>
      a.addEventListener('click', () => nav.handle(a.dataset.dir as 'left' | 'right')),
    );
    const box = el.querySelector<HTMLElement>('.carousel');
    if (!box) return;
    let x0 = 0, y0 = 0, tracking = false, swiped = false;
    box.addEventListener('pointerdown', (e) => { tracking = e.pointerType !== 'mouse'; x0 = e.clientX; y0 = e.clientY; swiped = false; });
    box.addEventListener('pointercancel', () => { tracking = false; });
    box.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const a = swipeAction(e.clientX - x0, e.clientY - y0);
      if (!a) return;
      swiped = true;
      nav.handle(a);
    });
    // a swipe is not a tap: the click some browsers still send must not select the card
    box.addEventListener('click', (e) => {
      if (!swiped) return;
      swiped = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);
    let acc = 0, lastWheel = 0, lastStep = 0;
    box.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // a vertical wheel scrolls the page
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 300) acc = 0;
      lastWheel = now;
      acc += e.deltaX;
      if (Math.abs(acc) < 60 || now - lastStep < 280) return;
      nav.handle(acc > 0 ? 'right' : 'left');
      acc = 0;
      lastStep = now;
    }, { passive: false });
  };

  const ctx: MenuContext = {
    root, nav, tracks: [], refreshTracks, toast, screen, items, guard, setNav, withCar, bindCarousel,
    go: {} as MenuScreens,
  };
  refreshTracks();
  return ctx;
}
