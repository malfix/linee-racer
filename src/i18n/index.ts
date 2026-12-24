import { KEYS } from '../storage/keys';
import { loadItem, putItem } from '../storage/store';

/**
 * Interface language: Italian (the source texts) or English.
 *
 * The game is written in Italian; English is applied on top:
 *  - car texts by car id (carTagline / carDescription)
 *  - everything else by the Italian text itself (UI_EN): `t()` in code, and
 *    `watchTranslate()` on the DOM, which translates the text nodes of the
 *    menus, pause screen and messages as they are rendered. Values that
 *    double as keys in the code ('pioggia', 'aperto') stay Italian inside.
 *
 * Lookup order: exact text → same text with its numbers as placeholders →
 * templates with free parts ({x}) → the parts of a "A · B · C" line one by
 * one → word rules for spec lines. Untranslated text stays Italian.
 *
 * The English texts are a chunk of their own (./english.ts), downloaded when
 * English is the language: at the start (languageReady, awaited before the
 * first screen is built) or when the player switches (setLang). Until they
 * are there, and if they can not be had, the texts stay Italian.
 */
export type Lang = 'it' | 'en';
const KEY = KEYS.language;

const isLang = (v: unknown): v is Lang => v === 'it' || v === 'en';

/**
 * Which language to start in: the ?lang= parameter, then the saved choice,
 * then the browser language (Italian for Italian browsers, English for all
 * the others). `fromQuery` tells the caller that the parameter decided.
 */
export function pickLang(query: string | null, saved: string | null, browser: string | null | undefined): { lang: Lang; fromQuery: boolean } {
  if (isLang(query)) return { lang: query, fromQuery: true };
  if (isLang(saved)) return { lang: saved, fromQuery: false };
  return { lang: (browser ?? 'it').toLowerCase().startsWith('it') ? 'it' : 'en', fromQuery: false };
}

function initialLang(): Lang {
  let query: string | null = null, saved: string | null = null;
  try { query = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null; } catch { /* no location */ }
  saved = loadItem(KEY);
  const pick = pickLang(query, saved, typeof navigator !== 'undefined' ? navigator.language : null);
  // ?lang= works like the switch: saved, so the race, the editor and the way
  // back to the menu (pages loaded without the parameter) keep the language
  if (pick.fromQuery && pick.lang !== saved) {
    putItem(KEY, pick.lang);
  }
  return pick.lang;
}

export let lang: Lang = initialLang();

/**
 * Changes the language. Resolves when the texts of the new one are in place
 * (at once for Italian, after a download the first time English is chosen):
 * a screen built from `t()` is to be drawn again then.
 */
export function setLang(l: Lang): Promise<void> {
  lang = l;
  putItem(KEY, l);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = l;
    retranslateAll();
  }
  return languageReady();
}

// ---------- dictionary ----------
const NUM = /\d+(?:[.,:]\d+)*/g;
const norm = (s: string) => s.replace(NUM, '{n}');
const exact = new Map<string, string>();
const upper = new Map<string, string>();
const templates: { re: RegExp; out: string; kinds: ('n' | 'x')[] }[] = [];
/** word rules for spec lines, and the car texts by car id: empty until the English texts are loaded */
let WORDS_EN: readonly (readonly [RegExp, string])[] = [];
let CARS_EN: Record<string, { trait?: string; description?: string }> = {};

function install(en: typeof import('./english')): void {
  for (const [it, text] of en.UI_EN) {
    if (it.includes('{x}')) {
      const kinds: ('n' | 'x')[] = [];
      const src = it.split(/(\{n\}|\{x\})/).map((p) => {
        if (p === '{n}') { kinds.push('n'); return '(\\d+(?:[.,:]\\d+)*)'; }
        if (p === '{x}') { kinds.push('x'); return '(.+?)'; }
        return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      templates.push({ re: new RegExp(`^${src}$`, 'i'), out: text, kinds });
      continue;
    }
    const k = norm(it);
    exact.set(k, norm(text));
    upper.set(k.toUpperCase(), norm(text).toUpperCase().replace(/\{N\}/g, '{n}'));
  }
  WORDS_EN = en.WORDS_EN;
  CARS_EN = en.CARS_EN;
}

let english: Promise<void> | null = null;

/**
 * Downloads the English texts (once) and translates what is on the page.
 * Never rejects: without them (no connection and nothing stored yet) the
 * game goes on in Italian, and the next call tries again.
 */
export function loadEnglish(): Promise<void> {
  return (english ??= import('./english').then((en) => {
    install(en);
    if (typeof document !== 'undefined') retranslateAll();
  }, () => { english = null; }));
}

/** resolves when the texts of the current language are there: wait for it before building a screen */
export function languageReady(): Promise<void> {
  return lang === 'en' ? loadEnglish() : Promise.resolve();
}

/**
 * A number of an Italian text as English: the decimal comma of the data
 * strings becomes a point (4,0 → 4.0). Numbers printed by the code already
 * have a decimal point and pass unchanged: "83.456" is a lap time in seconds,
 * never eighty-three thousand, so a point is never read as a thousands mark.
 */
export function enNumber(n: string): string {
  return n.includes(':') ? n : n.replace(',', '.');
}

function fill(tpl: string, nums: string[]): string {
  let i = 0;
  return tpl.replace(/\{n\}/g, () => enNumber(nums[i++] ?? ''));
}

function lookup(s: string): string | null {
  const nums = s.match(NUM) ?? [];
  const k = norm(s);
  const hit = exact.get(k);
  if (hit !== undefined) return fill(hit, nums);
  const isUpper = s === s.toUpperCase();
  const up = upper.get(k.toUpperCase());
  if (up !== undefined) return fill(isUpper ? up : up.toLowerCase(), nums);
  for (const t of templates) {
    const m = s.match(t.re);
    if (!m) continue;
    let i = 1;
    const out = t.out.replace(/\{n\}|\{x\}/g, (ph) => {
      const v = m[i++] ?? '';
      return ph === '{n}' ? enNumber(v) : translateText(v);
    });
    return isUpper ? out.toUpperCase() : out;
  }
  return null;
}

/** English for one text (any surrounding spaces kept); Italian unchanged */
export function translateText(text: string): string {
  const s = text.trim();
  // nothing to translate without letters, except the Italian ordinal sign of a rank ("49°/50")
  if (!s || (!/[a-zA-Zàèéìòù]/.test(s) && !s.includes('°/'))) return text;
  const pre = text.slice(0, text.indexOf(s)), post = text.slice(text.indexOf(s) + s.length);
  let out = lookup(s);
  if (out === null && s.startsWith('⚠ ')) out = `⚠ ${translateText(s.slice(2))}`;
  if (out === null && s.includes(' · ')) {
    const parts = s.split(' · ');
    const tr = parts.map((p) => translateText(p));
    if (tr.some((p, i) => p !== parts[i])) out = tr.join(' · ');
  }
  if (out === null) {
    let w = s;
    for (const [re, en] of WORDS_EN) w = w.replace(re, en);
    // upper-case spec lines keep the decimal point even when no word changed ("V6 1,5 TURBO HONDA RA168E")
    if (w !== s || (s === s.toUpperCase() && /\d,\d/.test(s))) out = w.replace(/(\d),(\d)/g, '$1.$2');
  }
  return out === null ? text : pre + out + post;
}

/** translate an Italian text for the current language */
export function t(it: string): string {
  return lang === 'en' ? translateText(it) : it;
}

// ---------- car texts ----------
export function carDescription(c: { id: string; description: string }): string {
  return (lang === 'en' && CARS_EN[c.id]?.description) || c.description;
}

/**
 * The line under a car's name: year, where the engine is, which wheels drive,
 * then the car's trait. What the trait already says is not said twice: a
 * layout part found in it is left to it ("1983 · motore centrale · trazione
 * posteriore · motore centrale e trazione posteriore" is "1983 · motore
 * centrale e trazione posteriore"). In the language asked for, ready to show.
 */
export function carTagline(c: { id: string; layout: string; real?: { trait: string } }, l: Lang = lang): string {
  const raw = (l === 'en' && CARS_EN[c.id]?.trait) || c.real?.trait || '';
  const trait = l === 'en' ? raw : raw.toLowerCase();
  const said = trait.toLowerCase();
  const parts = c.layout.split(' · ')
    .map((p) => (l === 'en' ? translateText(p) : p))
    .filter((p) => !said.includes(p.toLowerCase()));
  return [...parts, ...(trait ? [trait] : [])].join(' · ');
}

// ---------- DOM ----------
const original = new WeakMap<Node, string>();
const written = new WeakMap<Node, string>();
const ATTRS = ['placeholder', 'title', 'aria-label'];
const roots = new Set<Element>();

function translateNode(n: Node): void {
  if (n.nodeType === Node.TEXT_NODE) {
    const cur = n.textContent ?? '';
    // a fresh text from the game (not the one we wrote): it is the new original
    if (written.get(n) !== cur) original.set(n, cur);
    const orig = original.get(n) ?? cur;
    const want = lang === 'en' ? translateText(orig) : orig;
    if (want !== cur) n.textContent = want;
    written.set(n, want);
    return;
  }
  if (n.nodeType !== Node.ELEMENT_NODE) return;
  const el = n as Element;
  // translate="no": names typed by the player, and texts the game translates itself
  if (el.getAttribute('translate') === 'no') return;
  // the HUD rewrites itself every frame and translates its own labels (hud.ts)
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'CANVAS' || el.classList.contains('hud')) return;
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const key = `data-it-${a}`;
    const cur = el.getAttribute(a)!;
    if (!el.hasAttribute(key) || el.getAttribute(`data-en-${a}`) !== cur) el.setAttribute(key, cur);
    const orig = el.getAttribute(key)!;
    const want = lang === 'en' ? translateText(orig) : orig;
    el.setAttribute(`data-en-${a}`, want);
    if (want !== cur) el.setAttribute(a, want);
  }
  for (const c of el.childNodes) translateNode(c);
}

/** keep the texts inside `el` in the current language, as the game changes them */
export function watchTranslate(el: Element | null): void {
  if (!el || roots.has(el)) return;
  roots.add(el);
  translateNode(el);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') { if (!m.target.parentElement?.closest('.hud, [translate="no"]')) translateNode(m.target); }
      else if (m.type === 'attributes') translateNode(m.target);
      else if (!(m.target as Element).closest?.('.hud, [translate="no"]')) m.addedNodes.forEach(translateNode);
    }
  }).observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function retranslateAll(): void {
  for (const r of roots) translateNode(r);
  document.title = 'Linee Racer';
}

if (typeof document !== 'undefined') document.documentElement.lang = lang;
