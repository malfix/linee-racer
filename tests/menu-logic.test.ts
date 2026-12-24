import { beforeEach, describe, expect, it, vi } from 'vitest';
import { esc } from '../src/util/html';
import { keyAction, Nav, NavInput, swipeAction, type NavItem } from '../src/menu/nav';
import { sessionRecordKey } from '../src/menu/sessionKey';
import { TrackCache, trackCacheKey } from '../src/menu/trackCache';
import { initGarageSeen, markGarageSeen, newCarIndex } from '../src/menu/garageNews';
import { idealLap, sanitizeSetup, sanitizeStats } from '../src/menu/safe';
import { CONTROLS, controlsTableHtml } from '../src/menu/controls';
import { allTracks, customEntry, TRACKS } from '../src/tracks';
import type { TrackData } from '../src/track/track';
import { recordKey } from '../src/cars';
import { parseStatsKey } from '../src/garage';
import { DEFAULT_SETUP } from '../src/setup';
import { CAMERA_PRESETS } from '../src/render/chaseCamera';
import { translateText } from '../src/i18n';
import { sessionQuery } from '../src/menu/launch';

/** the race, as source text: its composition root and every part of it under src/race/ */
const raceSource = Object.values(
  import.meta.glob<string>(['../src/race.ts', '../src/race/*.ts'], { query: '?raw', import: 'default', eager: true }),
).join('\n');

/** the menu screens, as source text */
const screens = import.meta.glob<string>('../src/menu/screens/*.ts', { query: '?raw', import: 'default', eager: true });

/** minimal localStorage for node */
class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

const oval = (rx = 260, rz = 150) =>
  Array.from({ length: 10 }, (_, i) => ({ x: Math.round(Math.sin((i / 10) * Math.PI * 2) * rx), z: Math.round(Math.cos((i / 10) * Math.PI * 2) * rz) }));

describe('html escaping', () => {
  it('shows markup typed in a track name as text', () => {
    expect(esc('<svg onload=__x(1)>')).toBe('&lt;svg onload=__x(1)&gt;');
    expect(esc('Curva <b>S & T')).toBe('Curva &lt;b&gt;S &amp; T');
    expect(esc(`" onmouseover='x'`)).toBe('&quot; onmouseover=&#39;x&#39;');
    expect(esc('Spa-Francorchamps')).toBe('Spa-Francorchamps');
    expect(esc(null)).toBe('');
    expect(esc(12)).toBe('12');
  });
});

describe('menu keys', () => {
  it('maps arrows, WASD, Enter and Esc', () => {
    expect(keyAction({ code: 'ArrowUp' })).toBe('up');
    expect(keyAction({ code: 'KeyD' })).toBe('right');
    expect(keyAction({ code: 'Enter' })).toBe('select');
    expect(keyAction({ code: 'Backspace' })).toBe('back');
    expect(keyAction({ code: 'KeyX' })).toBeNull();
  });

  it('a held Enter or Esc acts once; held directions keep moving', () => {
    expect(keyAction({ code: 'Enter', repeat: true })).toBeNull();
    expect(keyAction({ code: 'Space', repeat: true })).toBeNull();
    expect(keyAction({ code: 'Escape', repeat: true })).toBeNull();
    expect(keyAction({ code: 'ArrowDown', repeat: true })).toBe('down');
  });

  it('leaves browser shortcuts alone', () => {
    expect(keyAction({ code: 'KeyA', metaKey: true })).toBeNull();
    expect(keyAction({ code: 'KeyS', ctrlKey: true })).toBeNull();
    expect(keyAction({ code: 'ArrowLeft', altKey: true })).toBeNull();
  });

  it('a sideways swipe changes card, a vertical or short one does not', () => {
    expect(swipeAction(-80, 5)).toBe('right'); // drag the card away to the left: next
    expect(swipeAction(80, -10)).toBe('left');
    expect(swipeAction(-30, 0)).toBeNull();
    expect(swipeAction(-60, 70)).toBeNull();
    expect(swipeAction(0, 0)).toBeNull();
  });
});

describe('menu navigation', () => {
  type Fake = NavItem & { fire: (type: string) => void; focused: () => boolean };
  const fake = (extra: Partial<NavItem> = {}): Fake => {
    const listeners = new Map<string, (() => void)[]>();
    let on = false;
    const el = {
      addEventListener: (type: string, fn: () => void) => { listeners.set(type, [...(listeners.get(type) ?? []), fn]); },
      classList: { toggle: (_c: string, v: boolean) => { on = v; } },
      querySelector: () => null,
      scrollIntoView: () => {},
    } as unknown as HTMLElement;
    return { el, ...extra, fire: (type) => (listeners.get(type) ?? []).forEach((f) => f()), focused: () => on };
  };
  let now = 0;
  beforeEach(() => { now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });

  it('a resting pointer does not take the focus, a moving one does', () => {
    const nav = new Nav();
    const a = fake(), b = fake(), c = fake();
    nav.set([a, b, c], { start: 2 });
    expect(nav.index).toBe(2);
    a.fire('mouseenter'); // the screen was rebuilt under a still mouse
    expect(nav.index).toBe(2);
    b.fire('pointermove');
    expect(nav.index).toBe(1);
    expect(b.focused()).toBe(true);
    expect(c.focused()).toBe(false);
  });

  it('ignores input for a moment after a screen opens, then acts', () => {
    const nav = new Nav();
    const select = vi.fn();
    nav.set([fake({ select }), fake()]);
    nav.handle('select');
    expect(select).not.toHaveBeenCalled();
    now += 250;
    nav.handle('select');
    expect(select).toHaveBeenCalledTimes(1);
    nav.handle('down');
    expect(nav.index).toBe(1);
    nav.handle('down'); // wraps
    expect(nav.index).toBe(0);
  });

  it('the first screen of a page that has just loaded takes a key at once; the screens it opens still wait', () => {
    const nav = new Nav();
    const select = vi.fn();
    nav.set([fake({ select })]);
    nav.ready(); // src/menu/menu.ts, once the first screen is up
    nav.handle('select');
    expect(select).toHaveBeenCalledTimes(1);
    // the screen that press opened: the same press must not choose its first entry too
    const next = vi.fn();
    nav.set([fake({ select: next })]);
    nav.handle('select');
    expect(next).not.toHaveBeenCalled();
    now += 250;
    nav.handle('select');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('a pad button held since before the page loaded is not a press; the next one is', () => {
    const frames: ((t: number) => void)[] = [];
    const pad = { connected: true, index: 0, mapping: 'standard', timestamp: 1, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('removeEventListener', () => {});
    vi.stubGlobal('window', { setInterval: () => 0 });
    vi.stubGlobal('clearInterval', () => {});
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => { frames.push(fn); return frames.length; });
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    try {
      const nav = new Nav();
      const select = vi.fn();
      const down = fake();
      nav.set([fake({ select }), down]);
      nav.ready();
      // A (the button that left the race for this page) and the d-pad are still down at the first reading
      pad.buttons[0].pressed = true;
      pad.buttons[13].pressed = true;
      const input = new NavInput(nav);
      const poll = (t: number) => frames.shift()!(t);
      poll(1000);
      poll(1016);
      expect(select).not.toHaveBeenCalled();
      expect(nav.index).toBe(0);
      pad.buttons[0].pressed = false;
      pad.buttons[13].pressed = false;
      poll(1032);
      pad.buttons[13].pressed = true;
      poll(1048);
      expect(nav.index).toBe(1);
      pad.buttons[13].pressed = false;
      poll(1064);
      nav.focus(0);
      pad.buttons[0].pressed = true;
      poll(1080);
      expect(select).toHaveBeenCalledTimes(1);
      input.stop();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('carousels and one-item screens keep the focus on up/down', () => {
    const nav = new Nav();
    nav.set([fake(), fake()], { horizontal: true });
    now += 250;
    nav.handle('down');
    expect(nav.index).toBe(0);
    nav.handle('right');
    expect(nav.index).toBe(1);
    const up = vi.fn();
    nav.set([fake(), fake()], { horizontal: true, up });
    now += 250;
    nav.handle('up');
    expect(up).toHaveBeenCalledTimes(1);
    nav.set([fake()]);
    now += 250;
    expect(() => nav.handle('down')).not.toThrow();
    expect(nav.index).toBe(0);
  });
});

describe('session record key', () => {
  it('keeps wet laps apart, like the race', () => {
    const dry = sessionRecordKey('monaco', 'mini-cooper-s', 'nauda', false);
    const wet = sessionRecordKey('monaco', 'mini-cooper-s', 'nauda', true);
    expect(dry).toBe(recordKey('monaco', 'mini-cooper-s', 'nauda'));
    expect(wet).toBe(`${dry}@pioggia`);
    expect(wet).not.toBe(dry);
  });

  it('both variants are still read as statistics of the same track and car', () => {
    for (const wet of [false, true]) {
      const p = parseStatsKey(`linee-racer:stats:${sessionRecordKey('monza', 'ferrari-f40', 'mumacher', wet)}`);
      expect(p).toEqual({ track: 'monza', car: 'ferrari-f40' });
    }
  });
});

describe('custom tracks in the menu', () => {
  beforeEach(() => { (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage; });
  const saved = (data: unknown, key = 'custom-a', origin = 'editor') => ({ key, origin, updated: '', data: data as Partial<TrackData> });
  const put = (...list: unknown[]) => localStorage.setItem('linee-racer:tracks', JSON.stringify(list));

  it('an edited track gets a new card: geometry is rebuilt', () => {
    const cache = new TrackCache();
    put(saved({ name: 'Mia', width: 11, points: oval() }));
    const before = cache.resolve(allTracks()).find((t) => t.entry.key === 'custom-a')!;
    expect(before.geo.walls).toBe(false);
    // same name and number of points: one point dragged, walls enabled
    const moved = oval();
    moved[2] = { x: moved[2].x + 180, z: moved[2].z + 60 };
    put(saved({ name: 'Mia', width: 11, walls: true, points: moved }));
    const after = cache.resolve(allTracks()).find((t) => t.entry.key === 'custom-a')!;
    expect(after).not.toBe(before);
    expect(after.geo.walls).toBe(true);
    expect(Math.abs(after.geo.length - before.geo.length)).toBeGreaterThan(20);
  });

  it('unchanged tracks are built once, and gone ones are dropped', () => {
    const cache = new TrackCache();
    put(saved({ name: 'Mia', width: 11, points: oval() }), saved({ name: 'Due', width: 9, points: oval(300, 200) }, 'custom-b'));
    const first = cache.resolve(allTracks());
    expect(first).toHaveLength(TRACKS.length + 2);
    const second = cache.resolve(allTracks());
    second.forEach((c, i) => expect(c).toBe(first[i]));
    put(saved({ name: 'Mia', width: 11, points: oval() }));
    expect(cache.resolve(allTracks())).toHaveLength(TRACKS.length + 1);
    expect(cache.size).toBe(TRACKS.length + 1);
  });

  it('the cache key of a custom track follows its content', () => {
    const a = customEntry(saved({ name: 'Mia', width: 11, points: oval() }))!;
    const b = customEntry(saved({ name: 'Mia', width: 12, points: oval() }))!;
    expect(trackCacheKey(a)).not.toBe(trackCacheKey(b));
    expect(trackCacheKey(TRACKS[0])).toBe(TRACKS[0].key);
  });

  it('damaged saves are left out or completed, never shown broken', () => {
    const same = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }];
    expect(customEntry(saved({ name: 'Bad', width: 11, points: same }))).toBeNull();
    expect(customEntry(saved({ name: 'Bad', width: 11, points: [{}, {}, {}, {}] }))).toBeNull();
    expect(customEntry(saved({ name: 'Bad', width: 11, points: [1, 2, 3, 4] }))).toBeNull();
    expect(customEntry(saved({ name: 'Bad', width: 11, points: [...oval().slice(0, 5), { x: 'a', z: 1 }] }))).toBeNull();
    expect(customEntry(null)).toBeNull();
    expect(customEntry({ key: 'custom-x' })).toBeNull();
    const noName = customEntry(saved({ width: 11, points: oval() }))!;
    expect(noName.name).toBe('Pista senza nome');
    expect(noName.data.name).toBe('Pista senza nome');
    const noWidth = customEntry(saved({ name: 'NoWidth', points: oval() }))!;
    expect(noWidth.data.width).toBeGreaterThan(0);

    put(saved({ name: 'Bad', width: 11, points: same }), saved({ points: oval() }, 'custom-ok'));
    const built = new TrackCache().resolve(allTracks());
    expect(built).toHaveLength(TRACKS.length + 1);
    const ok = built[built.length - 1];
    expect(ok.geo.length).toBeGreaterThan(500);
    expect(Number.isFinite(ok.geo.minWidth)).toBe(true);
  });

  it('a hostile name stays text once escaped', () => {
    const e = customEntry(saved({ name: '<svg onload=__x(1)>', width: 11, points: oval() }))!;
    expect(esc(e.name)).not.toContain('<');
    expect(esc(e.name.toUpperCase())).toBe('&lt;SVG ONLOAD=__X(1)&gt;');
  });
});

describe('garage news', () => {
  let ls: MemStorage;
  beforeEach(() => { ls = new MemStorage(); });

  it('a track met for the first time has no news', () => {
    initGarageSeen(['monaco', 'monza'], (k) => (k === 'monaco' ? 14 : 10), ls);
    expect(newCarIndex('monaco', 14, ls)).toBeNull();
    expect(newCarIndex('monza', 10, ls)).toBeNull();
    expect(newCarIndex('never-seen', 12, ls)).toBeNull();
  });

  it('a car unlocked since the last visit is announced once', () => {
    initGarageSeen(['monaco'], () => 10, ls);
    expect(newCarIndex('monaco', 11, ls)).toBe(10); // garage index of the 11th car
    expect(newCarIndex('monza', 11, ls)).toBeNull(); // per track
    initGarageSeen(['monaco', 'monza'], () => 11, ls); // a new menu visit does not hide the news
    expect(newCarIndex('monaco', 11, ls)).toBe(10);
    markGarageSeen('monaco', 11, ls);
    expect(newCarIndex('monaco', 11, ls)).toBeNull();
    expect(newCarIndex('monaco', 13, ls)).toBe(12);
  });

  it('survives junk in storage and no storage at all', () => {
    ls.setItem('linee-racer:garage-visto', '"ciao"');
    expect(newCarIndex('monaco', 11, ls)).toBeNull();
    ls.setItem('linee-racer:garage-visto', '{"monaco":"x"}');
    expect(newCarIndex('monaco', 11, ls)).toBeNull();
    initGarageSeen(['monaco'], () => 10, ls);
    expect(newCarIndex('monaco', 11, ls)).toBe(10);
    expect(() => { initGarageSeen(['a'], () => 1, null); markGarageSeen('a', 2, null); }).not.toThrow();
    expect(newCarIndex('a', 2, null)).toBeNull();
  });
});

describe('saved data shown by the menu', () => {
  it('a valid setup passes unchanged', () => {
    expect(sanitizeSetup(DEFAULT_SETUP)).toEqual(DEFAULT_SETUP);
    const mine = { ...DEFAULT_SETUP, tyreChoice: 1, diff: 'bloccato' as const, brakeShift: -0.06, springs: 'rigide' as const, balance: -2,
      tcMode: 'off' as const, stickExp: 2.2, camera: CAMERA_PRESETS.length - 1, volume: 0, music: 10, weather: 'pioggia' as const,
      time: 'notte' as const, sky: 'nero' as const, difficulty: 'difficile' as const, elevation: 'griglia' as const, warmers: false };
    expect(sanitizeSetup(mine)).toEqual(mine);
  });

  it('bad values fall back one by one', () => {
    const s = sanitizeSetup({ ...DEFAULT_SETUP, camera: 9, tyreChoice: 7, balance: 5, music: 3 } as never);
    expect(s.camera).toBe(CAMERA_PRESETS.length - 1);
    expect(s.tyreChoice).toBeLessThan(7);
    expect(s.balance).toBe(2);
    expect(s.music).toBe(3); // the good ones are kept
    const n = sanitizeSetup({ ...DEFAULT_SETUP, sky: null, carColor: null, weather: null, difficulty: null, music: null, diff: 'x', stickExp: 3 } as never);
    expect(n.sky).toBe(DEFAULT_SETUP.sky);
    expect(n.weather).toBe(DEFAULT_SETUP.weather);
    expect(n.difficulty).toBe(DEFAULT_SETUP.difficulty);
    // every level is kept as saved, the newest one too
    for (const difficulty of ['facile', 'medio', 'difficile', 'esperto'] as const) expect(sanitizeSetup({ ...DEFAULT_SETUP, difficulty }).difficulty).toBe(difficulty);
    expect(n.music).toBe(DEFAULT_SETUP.music);
    expect(n.diff).toBe(DEFAULT_SETUP.diff);
    expect(n.stickExp).toBe(DEFAULT_SETUP.stickExp);
    expect(sanitizeSetup(null)).toEqual(DEFAULT_SETUP);
    expect(sanitizeSetup('ciao' as never)).toEqual(DEFAULT_SETUP);
  });

  it('statistics and sectors with the wrong types read as empty', () => {
    const st = sanitizeStats({ laps: 'x', distanceKm: 'y', minutes: null, topSpeed: 'z', bestLap: 'abc', wallHits: {} } as never);
    expect(st).toEqual({ laps: 0, distanceKm: 0, minutes: 0, topSpeed: 0, bestLap: null, wallHits: 0, races: 0, wins: 0, bestFinish: null });
    expect(() => st.distanceKm.toFixed(1)).not.toThrow();
    const good = { laps: 12, distanceKm: 40.5, minutes: 31.2, topSpeed: 251, bestLap: 130.123, wallHits: 3 };
    expect(sanitizeStats(good)).toMatchObject(good);
    expect(sanitizeStats(5 as never).laps).toBe(0);
    expect(idealLap('x')).toBeNull();
    expect(idealLap([30.1, null, 28])).toBeNull();
    expect(idealLap([])).toBeNull();
    expect(idealLap([30, 31.5, 28.5])).toBeCloseTo(90);
  });
});

describe('controls table', () => {
  it('has a row for every key the race handles', () => {
    const codes = new Set([...raceSource.matchAll(/input\.consume\('([A-Za-z0-9]+)'\)/g)].map((m) => m[1]));
    expect(codes.size).toBeGreaterThan(10);
    const shown = new Set(CONTROLS.flatMap((r) => r.keys.split(/[\s/·]+/)));
    for (const code of codes) {
      const key = code === 'Escape' ? 'ESC' : code === 'Space' ? 'SPAZIO' : code.replace(/^(Key|Digit)/, '');
      expect(shown.has(key), `no COMANDI row for ${code}`).toBe(true);
    }
  });

  it('renders every row and has English for every label', () => {
    const html = controlsTableHtml();
    for (const r of CONTROLS) expect(html).toContain(r.label);
    expect((html.match(/<tr>/g) ?? []).length).toBe(CONTROLS.length + 1);
    for (const it of ['CONTROLLO TRAZIONE ON/OFF', 'STERZO ASSISTITO ON/OFF', 'CAMBIA GOMME', 'CAMBIA DIFFERENZIALE', 'MODELLO AUTO', 'PISTA SUCCESSIVA']) {
      expect(translateText(it), it).not.toBe(it);
    }
  });
});

describe('leaving the menu for the track', () => {
  it('the address carries the session: track, car, driver, the laps of a race', () => {
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 0).toString()).toBe('pista=monza&auto=mini-cooper-s&pilota=nauda');
    // GARA RAPIDA: a one-lap race, at once (difficulty, weather and time are the saved ones)
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1).get('gara')).toBe('1');
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 5).get('gara')).toBe('5');
    // a page opened without the gamepad keeps it off in the race
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '?nopad').has('nopad')).toBe(true);
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '?lang=en').has('nopad')).toBe(false);
  });

  it('GARA RAPIDA starts the race from the title, it does not open the mode screen', () => {
    const title = screens['../src/menu/screens/title.ts'];
    expect(title).toMatch(/el: quick, select: \(\) => startSession\(quickTrack, quickCar, quickDriver, QUICK_LAPS\)/);
    expect(title).toMatch(/const QUICK_LAPS = 1;/);
    expect(title).not.toContain('modeSelect');
    // the mode screen is still where GIOCA leads: track → car → driver → mode
    expect(screens['../src/menu/screens/driverSelect.ts']).toContain('modeSelect(');
  });
});

describe('new menu texts in English', () => {
  it('are translated', () => {
    expect(translateText('NUOVA AUTO: BMW M3 E30')).toBe('NEW CAR: BMW M3 E30');
    expect(translateText('NUOVA · APPENA SBLOCCATA')).toBe('NEW · JUST UNLOCKED');
    expect(translateText('I TUOI DATI · BMW M3 E30 · NAU · PIOGGIA')).toBe('YOUR DATA · BMW M3 E30 · NAU · RAIN');
    for (const it of [
      '↑↓ SCORRI LA LISTA · ◀ ▶ PISTA O CATEGORIA · ESC / B INDIETRO',
      'Gara breve, un giro. Partenza da griglia (tu in fondo) con conto alla rovescia. Tre avversari sulla tua stessa auto, ognuno con il suo pilota e il suo passo: sorpassano e si difendono; i contatti sono fisici.',
      'DATI SALVATI NON LEGGIBILI',
      'RIPRISTINA IMPOSTAZIONI',
    ]) expect(translateText(it), it).not.toBe(it);
  });
});
