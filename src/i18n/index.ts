import { UI_EN, WORDS_EN } from './uiEn';
import { CARS_EN } from './carsEn';

/**
 * Interface language: Italian (the source texts) or English.
 *
 * The game is written in Italian; English is applied on top:
 *  - car texts by car id (carTrait / carDescription)
 *  - everything else by the Italian text itself (UI_EN): `t()` in code, and
 *    `watchTranslate()` on the DOM, which translates the text nodes of the
 *    menus, pause screen and messages as they are rendered. Values that
 *    double as keys in the code ('pioggia', 'aperto') stay Italian inside.
 *
 * Lookup order: exact text → same text with its numbers as placeholders →
 * templates with free parts ({x}) → the parts of a "A · B · C" line one by
 * one → word rules for spec lines. Untranslated text stays Italian.
 */
export type Lang = 'it' | 'en';
const KEY = 'linee-racer:lingua';

function initialLang(): Lang {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
    if (q === 'it' || q === 'en') return q;
    const saved = localStorage.getItem(KEY);
    if (saved === 'it' || saved === 'en') return saved;
  } catch { /* no storage */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language ?? 'it' : 'it';
  return nav.toLowerCase().startsWith('it') ? 'it' : 'en';
}

export let lang: Lang = initialLang();

export function setLang(l: Lang): void {
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* no storage */ }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = l;
    retranslateAll();
  }
}

// ---------- dictionary ----------
const NUM = /\d+(?:[.,:]\d+)*/g;
const norm = (s: string) => s.replace(NUM, '{n}');
const exact = new Map<string, string>();
const upper = new Map<string, string>();
const templates: { re: RegExp; out: string; kinds: ('n' | 'x')[] }[] = [];
for (const [it, en] of UI_EN) {
  if (it.includes('{x}')) {
    const kinds: ('n' | 'x')[] = [];
    const src = it.split(/(\{n\}|\{x\})/).map((p) => {
      if (p === '{n}') { kinds.push('n'); return '(\\d+(?:[.,:]\\d+)*)'; }
      if (p === '{x}') { kinds.push('x'); return '(.+?)'; }
      return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    templates.push({ re: new RegExp(`^${src}$`, 'i'), out: en, kinds });
    continue;
  }
  const k = norm(it);
  exact.set(k, norm(en));
  upper.set(k.toUpperCase(), norm(en).toUpperCase().replace(/\{N\}/g, '{n}'));
}

/** an Italian number as English: 4,0 → 4.0, 19.000 → 19,000 */
export function enNumber(n: string): string {
  if (n.includes(':')) return n;
  if (/^\d{1,3}(\.\d{3})+$/.test(n)) return n.replace(/\./g, ',');
  return n.replace(',', '.');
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
  if (!s || !/[a-zA-Zàèéìòù]/.test(s)) return text;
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
    if (w !== s) out = w.replace(/(\d),(\d)/g, '$1.$2');
  }
  return out === null ? text : pre + out + post;
}

/** translate an Italian text for the current language */
export function t(it: string): string {
  return lang === 'en' ? translateText(it) : it;
}

// ---------- car texts ----------
export function carTrait(c: { id: string; real?: { trait: string } }): string {
  return (lang === 'en' && CARS_EN[c.id]?.trait) || c.real?.trait || '';
}
export function carDescription(c: { id: string; description: string }): string {
  return (lang === 'en' && CARS_EN[c.id]?.description) || c.description;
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
      if (m.type === 'characterData') { if (!m.target.parentElement?.closest('.hud')) translateNode(m.target); }
      else if (m.type === 'attributes') translateNode(m.target);
      else m.addedNodes.forEach(translateNode);
    }
  }).observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function retranslateAll(): void {
  for (const r of roots) translateNode(r);
  document.title = 'Linee Racer';
}

if (typeof document !== 'undefined') document.documentElement.lang = lang;
