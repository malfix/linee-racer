import { vi } from 'vitest';
import type { Store } from '../../src/storage/store';
import type { RaceState } from '../../src/race/state';
import { newRaceState } from '../../src/race/state';

/**
 * A page for the modules of src/race/ under Node: just enough of the window,
 * the document and the storage for their logic to run. Nothing is drawn.
 * Each test installs its own (`installPage`) and takes it away with
 * `vi.unstubAllGlobals()`.
 */

type Listener = (ev: never) => void;

/** something events are listened on and fired at */
export class Emitter {
  private listeners = new Map<string, Listener[]>();
  addEventListener = (type: string, fn: Listener): void => {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  };
  removeEventListener = (type: string, fn: Listener): void => {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((f) => f !== fn));
  };
  fire(type: string, ev: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) (fn as (e: object) => void)(ev);
  }
}

/** an element: its text, classes and children, as the race modules write them */
export class FakeElement extends Emitter {
  className = '';
  children: FakeElement[] = [];
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  private own = '';
  private classes = new Set<string>();
  readonly classList = {
    add: (...c: string[]) => { for (const k of c) this.classes.add(k); },
    remove: (...c: string[]) => { for (const k of c) this.classes.delete(k); },
    contains: (c: string) => this.classes.has(c),
    toggle: (c: string, on?: boolean) => {
      const want = on ?? !this.classes.has(c);
      if (want) this.classes.add(c); else this.classes.delete(c);
      return want;
    },
  };

  constructor(readonly tagName = 'div') { super(); }

  /** the text of the element and of everything inside it */
  get textContent(): string { return this.own + this.children.map((c) => c.textContent).join(''); }
  set textContent(v: string) { this.own = v; this.children = []; }

  append(...nodes: (FakeElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') this.children.push(Object.assign(new FakeElement('#text'), { textContent: n }));
      else this.children.push(n);
    }
  }
  replaceChildren(...nodes: (FakeElement | string)[]): void {
    this.own = '';
    this.children = [];
    this.append(...nodes);
  }
  querySelector(): null { return null; }
  /** every element inside, depth first */
  all(): FakeElement[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  /** the elements inside with a class */
  byClass(name: string): FakeElement[] { return this.all().filter((e) => e.className.split(' ').includes(name)); }
}

/** a storage in memory, with the writes counted per key */
export function memoryStore(): Store & { map: Map<string, string>; writes: Map<string, number> } {
  const map = new Map<string, string>();
  const writes = new Map<string, number>();
  return {
    map, writes,
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, v); writes.set(k, (writes.get(k) ?? 0) + 1); },
  };
}

export interface Page {
  /** window events: keydown, keyup, blur, pagehide, gamepaddisconnected */
  win: Emitter;
  /** document events: visibilitychange */
  doc: Emitter & { hidden: boolean };
  body: FakeElement;
  /** the element with an id (made on first use, like the ones of index.html) */
  byId(id: string): FakeElement;
  store: ReturnType<typeof memoryStore>;
  location: { href: string; pathname: string; search: string };
  key(code: string, type?: 'keydown' | 'keyup', repeat?: boolean): void;
}

export function installPage(): Page {
  const win = new Emitter();
  const doc = Object.assign(new Emitter(), { hidden: false });
  const body = new FakeElement('body');
  const ids = new Map<string, FakeElement>();
  const byId = (id: string): FakeElement => {
    if (!ids.has(id)) ids.set(id, new FakeElement());
    return ids.get(id)!;
  };
  const store = memoryStore();
  const location = { href: 'http://localhost/?pista=monza', pathname: '/', search: '?pista=monza' };
  vi.stubGlobal('addEventListener', win.addEventListener);
  vi.stubGlobal('removeEventListener', win.removeEventListener);
  vi.stubGlobal('document', {
    addEventListener: doc.addEventListener,
    get hidden() { return doc.hidden; },
    body,
    documentElement: new FakeElement('html'),
    createElement: (tag: string) => new FakeElement(tag),
    getElementById: byId,
  });
  vi.stubGlobal('localStorage', store);
  vi.stubGlobal('sessionStorage', memoryStore());
  vi.stubGlobal('location', location);
  vi.stubGlobal('navigator', { getGamepads: () => [] });
  return {
    win, doc, body, byId, store, location,
    key: (code, type = 'keydown', repeat = false) => win.fire(type, { code, repeat, preventDefault() {}, target: null }),
  };
}

/** the centre messages, in the order they were asked for */
export function sayLog(): { say: (text: string, tag?: string) => void; texts: string[] } {
  const texts: string[] = [];
  return { texts, say: (text) => { texts.push(text); } };
}

/** the sounds and silences asked of the audio, in order */
export function fakeAudio() {
  const calls: string[] = [];
  return {
    calls,
    cues: () => calls.filter((c) => c.startsWith('cue:')).map((c) => c.slice(4)),
    cue: (name: string) => { calls.push(`cue:${name}`); },
    suspend: (on: boolean) => { calls.push(`suspend:${on}`); },
    setHidden: (on: boolean) => { calls.push(`hidden:${on}`); },
    silenceRivals: () => { calls.push('silenceRivals'); },
    update: () => {},
    started: true,
  };
}

export const raceState = (over: Partial<RaceState> = {}): RaceState => ({ ...newRaceState(), ...over });
