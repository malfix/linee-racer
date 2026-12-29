import { Nav, NavInput } from '../menu/nav';
import { el } from './dom';

/** an entry of an overlay menu; `stay`: a toggle, which stays in the menu and shows its new value */
export interface OverlayEntry {
  label: () => string;
  select: () => void;
  stay?: boolean;
  /** a value with a before and an after: left and right change it */
  step?: (d: -1 | 1) => void;
}

/**
 * The menu drawn over the race (pause, results): one list of entries, driven
 * by keys, pad and pointer, that listens only when it is safe to.
 */
export function createOverlay(deps: { onAction: Nav['onAction'] }) {
  const pauseEl = document.getElementById('pause')!;
  const pauseNav = new Nav();
  new NavInput(pauseNav);
  pauseNav.active = false;
  pauseNav.onAction = deps.onAction;

  // A menu that opens while keys are held (the throttle at the flag, the Space
  // of the handbrake, a key repeating) must not read them as choices: it
  // listens only once every key that was down when it opened has been released.
  const heldKeys = new Set<string>();
  const staleKeys = new Set<string>();
  let menuOpen = false;
  const menuReady = () => { if (menuOpen && staleKeys.size === 0) pauseNav.active = true; };
  addEventListener('keydown', (e) => {
    if (!e.repeat) { staleKeys.delete(e.code); menuReady(); } // a fresh press: it was released in between
    heldKeys.add(e.code);
  });
  addEventListener('keyup', (e) => { heldKeys.delete(e.code); staleKeys.delete(e.code); menuReady(); });
  addEventListener('blur', () => { heldKeys.clear(); staleKeys.clear(); menuReady(); });
  const openMenu = () => {
    staleKeys.clear();
    for (const k of heldKeys) staleKeys.add(k);
    menuOpen = true;
    pauseNav.active = staleKeys.size === 0;
  };
  const closeMenu = () => {
    menuOpen = false;
    pauseNav.active = false;
    pauseEl.style.display = 'none';
  };
  /** a menu in the overlay: heading, optional extra nodes, entries */
  function showMenu(
    heading: string, sub: string, extra: HTMLElement[],
    entries: OverlayEntry[],
    hint: string, back?: () => void,
  ): void {
    // every text goes in as text: track and driver names never become markup
    const head = el('div', 'heading');
    head.append(`${heading} `, el('span', 'count', sub));
    const list = el('div', 'list');
    const els = entries.map((e) => {
      const item = el('div', 'item', e.label());
      item.dataset.item = '';
      list.append(item);
      return item;
    });
    pauseEl.replaceChildren(head, ...extra, list, el('div', 'hint', hint));
    pauseEl.style.display = 'flex';
    pauseNav.set(
      entries.map((e, i) => ({
        el: els[i],
        // toggles stay in the menu and show their new value
        select: () => { e.select(); if (e.stay) setTimeout(() => (els[i].textContent = e.label()), 50); },
        ...(e.step ? {
          left: () => { e.step!(-1); els[i].textContent = e.label(); },
          right: () => { e.step!(1); els[i].textContent = e.label(); },
        } : {}),
      })),
      { back },
    );
    openMenu();
  }

  return { closeMenu, showMenu };
}

export type Overlay = ReturnType<typeof createOverlay>;
