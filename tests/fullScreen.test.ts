import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canFullScreen, loadFullScreen, saveFullScreen, ScreenWish, type ScreenFacts } from '../src/fullScreen';
import { SteerGrab } from '../src/hudLogic';
import { translateText } from '../src/i18n';
import { HOME_NOTE, HOME_TIPS, homeTip } from '../src/menu/homeScreen';
import { createAwake } from '../src/race/awake';
import { KEYS } from '../src/storage/keys';
import { Emitter, installPage, memoryStore, type Page } from './helpers/racePage';

const PHONE: ScreenFacts = { touch: true, api: true, installed: false };

describe('where full screen is asked for', () => {
  it('a phone in the browser, and nowhere else: not on a computer, not in the installed app, not where there is none', () => {
    expect(canFullScreen(PHONE)).toBe(true);
    expect(canFullScreen({ ...PHONE, touch: false })).toBe(false);
    expect(canFullScreen({ ...PHONE, installed: true })).toBe(false);
    expect(canFullScreen({ ...PHONE, api: false })).toBe(false);
  });

  it('the choice is SÌ until the player says NO', () => {
    const store = memoryStore();
    expect(loadFullScreen(store)).toBe(true);
    saveFullScreen(false, store);
    expect(store.map.get(KEYS.fullScreen)).toBe('0');
    expect(loadFullScreen(store)).toBe(false);
    saveFullScreen(true, store);
    expect(loadFullScreen(store)).toBe(true);
    store.map.set(KEYS.fullScreen, 'rotto');
    expect(loadFullScreen(store)).toBe(true);
  });
});

describe('when full screen is asked for', () => {
  const taken = (): ScreenWish => {
    const w = new ScreenWish(true, true);
    w.asked(0);
    w.entered(100);
    return w;
  };

  it('at the first tap, and once: not while the answer is awaited, nor once it is there', () => {
    const w = new ScreenWish(true, true);
    expect(w.due).toBe(true);
    w.asked(0);
    expect(w.due).toBe(false);
    w.entered(100);
    expect(w.due).toBe(false);
  });

  it('refused: never again on this page, and the choice is not offered', () => {
    const w = new ScreenWish(true, true);
    w.asked(0);
    w.denied();
    expect(w.due).toBe(false);
    expect(w.offered).toBe(false);
    expect(w.changing(1)).toBe(false);
  });

  it('left on purpose: not again, until the next race or until asked', () => {
    const w = taken();
    w.exited(10_000, false);
    expect(w.due).toBe(false);
    expect(w.chosen).toBe(false);
    w.newRace();
    expect(w.due).toBe(true);
    const asked = taken();
    asked.exited(10_000, false);
    asked.choose(true);
    expect(asked.due).toBe(true);
  });

  it('lost to another app, before, while or just after the page is hidden: asked again at the next tap', () => {
    const before = taken();
    before.exited(10_000, false);
    before.hid(10_200);
    expect(before.due).toBe(true);
    const during = taken();
    during.hid(10_000);
    during.exited(10_100, true);
    expect(during.due).toBe(true);
    const after = taken();
    after.hid(10_000);
    after.shown(60_000);
    after.exited(60_300, false);
    expect(after.due).toBe(true);
  });

  it('left on purpose, and the phone put down much later: still left', () => {
    const w = taken();
    w.exited(10_000, false);
    w.hid(30_000);
    expect(w.due).toBe(false);
  });

  it('NO is respected, also when it comes before the answer of the browser', () => {
    expect(new ScreenWish(true, false).due).toBe(false);
    const w = new ScreenWish(true, true);
    w.asked(0);
    w.choose(false);
    expect(w.entered(50)).toBe(false);
  });

  it('the page is changing size from the request until it has settled', () => {
    const w = new ScreenWish(true, true);
    expect(w.changing(0)).toBe(false);
    w.asked(0);
    expect(w.changing(500)).toBe(true);
    w.entered(600);
    expect(w.changing(1000)).toBe(true);
    expect(w.changing(5000)).toBe(false);
  });
});

describe('on the page of a race', () => {
  let page: Page;
  let focused: boolean;
  let doc: { fullscreenElement: unknown; hidden: boolean };
  let requests: number;
  let answer: () => Promise<void>;
  let locks: string[];
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    page = installPage();
    focused = true;
    requests = 0;
    locks = [];
    answer = () => { doc.fullscreenElement = {}; page.doc.fire('fullscreenchange'); return Promise.resolve(); };
    doc = Object.assign(document, {
      fullscreenElement: null,
      hasFocus: () => focused,
      exitFullscreen: () => { doc.fullscreenElement = null; page.doc.fire('fullscreenchange'); return Promise.resolve(); },
    }) as never;
    Object.assign(document.documentElement, { requestFullscreen: () => { requests++; return answer(); } });
    vi.stubGlobal('screen', { orientation: { lock: (to: string) => { locks.push(to); return Promise.reject(new Error('no')); } } });
    vi.stubGlobal('navigator', { userActivation: { isActive: true } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  const lift = (more: object = {}): void => page.win.fire('pointerup', { type: 'pointerup', pointerType: 'touch', target: null, ...more });
  const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(5000);
  const start = async (facts = PHONE) => {
    const m = await import('../src/fullScreen');
    m.startFullScreen(facts);
    return m;
  };

  it('the first finger that lifts takes it, holds the phone on its side, and the next ones do nothing', async () => {
    await start();
    lift();
    page.win.fire('click', { type: 'click', target: null });
    await settle();
    lift();
    expect(requests).toBe(1);
    expect(locks).toEqual(['landscape']);
  });

  it('a computer, the installed app, a browser without it: nothing is asked and there is no choice to offer', async () => {
    for (const facts of [{ ...PHONE, touch: false }, { ...PHONE, installed: true }, { ...PHONE, api: false }]) {
      const m = await start(facts);
      lift();
      expect(m.raceScreen()).toBeNull();
    }
    expect(requests).toBe(0);
  });

  it('a mouse, and an event that is not enough for the browser, ask for nothing', async () => {
    await start();
    lift({ pointerType: 'mouse' });
    vi.stubGlobal('navigator', { userActivation: { isActive: false } });
    lift();
    expect(requests).toBe(0);
  });

  it('in a menu it waits for the click, so that the entry is chosen first', async () => {
    await start();
    const target = { closest: () => ({}) };
    lift({ target });
    expect(requests).toBe(0);
    page.win.fire('click', { type: 'click', pointerType: 'touch', target });
    expect(requests).toBe(1);
  });

  it('refused, by an answer or by an exception: silent, and never asked again', async () => {
    for (const no of [() => Promise.reject(new Error('no')), () => { throw new Error('no'); }]) {
      vi.resetModules();
      page = installPage();
      Object.assign(document.documentElement, { requestFullscreen: () => { requests++; return no(); } });
      vi.stubGlobal('navigator', { userActivation: { isActive: true } });
      requests = 0;
      const m = await start();
      lift();
      await settle();
      lift();
      expect(requests).toBe(1);
      expect(m.raceScreen()!.offered).toBe(false);
    }
  });

  it('SCHERMO INTERO: NO leaves it and is saved, SÌ takes it back at once', async () => {
    const m = await start();
    lift();
    await settle();
    const choice = m.raceScreen()!;
    choice.toggle();
    expect(doc.fullscreenElement).toBeNull();
    expect(page.store.map.get(KEYS.fullScreen)).toBe('0');
    lift();
    expect(requests).toBe(1);
    choice.toggle();
    expect(requests).toBe(2);
    expect(choice.chosen).toBe(true);
    expect(page.store.map.get(KEYS.fullScreen)).toBe('1');
  });

  it('the focus lost for a moment as it begins is not the player going away; lost for good, it is', async () => {
    const m = await start();
    let left = 0;
    m.onWindowLeft(() => { left++; });
    lift();
    page.win.fire('blur');
    await settle();
    expect(left).toBe(0);
    page.win.fire('blur');
    expect(left).toBe(1);
    // one that does not come back
    m.raceScreen()!.toggle();
    m.raceScreen()!.toggle();
    focused = false;
    page.win.fire('blur');
    expect(left).toBe(1);
    await settle();
    expect(left).toBe(2);
  });
});

describe('a finger on the steering while the page moves under it', () => {
  it('the drag stays what it was', () => {
    const g = new SteerGrab();
    g.down(1, 100);
    expect(g.move(1, 120)).toBe(20);
    g.slip(48); // the page moved 48 px: the same finger is now at 168
    expect(g.move(1, 168)).toBe(20);
  });
});

describe('the tip about the Home Screen', () => {
  const IPHONE: ScreenFacts = { touch: true, api: false, installed: false };
  const ua = (tail: string): string => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`;

  it('in the words of the browser', () => {
    expect(homeTip(IPHONE, ua('Version/27.3 Mobile/15E148 Safari/604.1'))).toBe('safari');
    expect(homeTip(IPHONE, ua('CriOS/159.0 Mobile/15E148 Safari/604.1'))).toBe('chrome');
    expect(homeTip(IPHONE, ua('FxiOS/162.0 Mobile/15E148 Safari/604.1'))).toBe('other');
    expect(homeTip(IPHONE, ua('Mobile/15E148 Instagram 400.0'))).toBe('other');
    expect(homeTip(IPHONE, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Safari/605.1.15')).toBe('safari');
    expect(homeTip(IPHONE, 'Mozilla/5.0 (Linux; Android 16; wv) AppleWebKit/537.36 Version/4.0 Chrome/159.0 Mobile Safari/537.36')).toBe('android');
  });

  it('only where it is of use: not where full screen works, not in the installed app, not on a computer', () => {
    const safari = ua('Version/27.3 Mobile/15E148 Safari/604.1');
    expect(homeTip({ ...IPHONE, api: true }, safari)).toBeNull();
    expect(homeTip({ ...IPHONE, installed: true }, safari)).toBeNull();
    expect(homeTip({ ...IPHONE, touch: false }, safari)).toBeNull();
  });

  it('every text has its English', () => {
    for (const text of [...Object.values(HOME_TIPS), HOME_NOTE, 'HO CAPITO', 'SCHERMO INTERO']) expect(translateText(text), text).not.toBe(text);
    expect(translateText('SCHERMO INTERO: SÌ')).toBe('FULL SCREEN: YES');
    expect(translateText('SCHERMO INTERO: NO')).toBe('FULL SCREEN: NO');
  });
});

describe('the screen stays on while racing', () => {
  const flush = (): Promise<void> => new Promise((done) => { setTimeout(done, 0); });
  function phone(refuse = false) {
    const held = new Set<Emitter>();
    let asked = 0;
    const awake = createAwake({
      request: () => {
        asked++;
        if (refuse) return Promise.reject(new Error('battery'));
        const lock: Emitter & { release(): Promise<void> } = Object.assign(new Emitter(), {
          release: () => { held.delete(lock); lock.fire('release'); return Promise.resolve(); },
        });
        held.add(lock);
        return Promise.resolve(lock);
      },
    });
    return { awake, held, get asked() { return asked; } };
  }

  it('held once while the race runs, let go in the pause, held again after; taken by the browser, asked again', async () => {
    const p = phone();
    p.awake(true);
    p.awake(true);
    await flush();
    p.awake(true);
    expect([p.asked, p.held.size]).toEqual([1, 1]);
    p.awake(false);
    expect(p.held.size).toBe(0);
    p.awake(true);
    await flush();
    expect(p.held.size).toBe(1);
    [...p.held][0].fire('release');
    p.awake(true);
    expect(p.asked).toBe(3);
  });

  it('paused before the answer: not kept', async () => {
    const p = phone();
    p.awake(true);
    p.awake(false);
    await flush();
    expect(p.held.size).toBe(0);
  });

  it('refused, or not there at all: silent, and not asked again and again', async () => {
    const p = phone(true);
    p.awake(true);
    await flush();
    p.awake(true);
    p.awake(true);
    expect(p.asked).toBe(1);
    expect(() => createAwake(undefined)(true)).not.toThrow();
  });
});
