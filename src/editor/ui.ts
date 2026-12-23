import './editor.css';
import { activePad } from '../gamepad';

/**
 * Small UI pieces shared by the track editor and the photo import: an in-game
 * question (instead of window.confirm, so that it is translated and works with
 * keyboard and gamepad) and the gamepad's B button as "back".
 */

export interface DialogOption {
  label: string;
  run: () => void;
}

/** true while a question is open inside `host` */
export function dialogOpen(host: HTMLElement): boolean {
  return !!host.querySelector('.ed-dialog');
}

/**
 * Ask a question over `host` (the .editor element). The LAST option is the
 * one that changes nothing: Esc and the gamepad's B choose it. Arrows and Tab
 * move between the options, Enter / Space / gamepad A choose the focused one.
 * `detail` is shown as typed (a track name), never as markup.
 */
export function ask(host: HTMLElement, title: string, detail: string | null, options: DialogOption[]): void {
  if (dialogOpen(host)) return;
  const before = document.activeElement as HTMLElement | null;
  const el = document.createElement('div');
  el.className = 'ed-dialog';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  const box = document.createElement('div');
  box.className = 'ed-dialog-box';
  const h = document.createElement('div');
  h.className = 'ed-dialog-title';
  h.textContent = title;
  box.append(h);
  if (detail) {
    const d = document.createElement('div');
    d.className = 'ed-dialog-detail';
    d.setAttribute('translate', 'no');
    d.textContent = detail;
    box.append(d);
  }
  const row = document.createElement('div');
  row.className = 'ed-dialog-buttons';
  const buttons = options.map((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = o.label;
    b.addEventListener('click', () => { close(); o.run(); });
    row.append(b);
    return b;
  });
  box.append(row);
  el.append(box);

  const focusBy = (step: number) => {
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(Math.max(0, i) + step + buttons.length) % buttons.length].focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (!el.isConnected) { removeEventListener('keydown', onKey, true); return; }
    // the question owns the keyboard: nothing reaches the editor underneath
    e.stopPropagation();
    if (e.code === 'Escape') { e.preventDefault(); buttons[buttons.length - 1].click(); }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey)) { e.preventDefault(); focusBy(1); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp' || e.code === 'Tab') { e.preventDefault(); focusBy(-1); }
    else if (e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'NumpadEnter') e.preventDefault();
  };
  function close(): void {
    removeEventListener('keydown', onKey, true);
    el.remove();
    if (before?.isConnected) before.focus?.();
  }
  addEventListener('keydown', onKey, true);
  host.append(el);
  buttons[0].focus();
}

/**
 * Gamepad on a screen the menu does not drive: B (button 1) calls `onBack`;
 * while a question is open the pad answers it instead (A chooses, B cancels,
 * the directions move). Stops by itself once `alive()` is false.
 */
export function watchPad(host: HTMLElement, alive: () => boolean, onBack: () => void): void {
  let prev: boolean[] | null = null;
  const loop = () => {
    if (!alive()) return;
    requestAnimationFrame(loop);
    const pad = activePad();
    if (!pad) { prev = null; return; }
    const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
    const now = [
      !!pad.buttons[0]?.pressed,
      !!pad.buttons[1]?.pressed,
      !!pad.buttons[14]?.pressed || !!pad.buttons[12]?.pressed || ax < -0.5 || ay < -0.5,
      !!pad.buttons[15]?.pressed || !!pad.buttons[13]?.pressed || ax > 0.5 || ay > 0.5,
    ];
    // buttons already held when the screen opened (A that chose it) do not count
    const was = prev ?? now;
    prev = now;
    const edge = (i: number) => now[i] && !was[i];
    const dialog = host.querySelector('.ed-dialog');
    if (dialog) {
      const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('button')];
      const i = Math.max(0, buttons.indexOf(document.activeElement as HTMLButtonElement));
      if (edge(1)) buttons[buttons.length - 1]?.click();
      else if (edge(0)) buttons[i]?.click();
      else if (edge(2)) buttons[(i - 1 + buttons.length) % buttons.length]?.focus();
      else if (edge(3)) buttons[(i + 1) % buttons.length]?.focus();
    } else if (edge(1)) onBack();
  };
  requestAnimationFrame(loop);
}

/** after a mouse click a button must not keep the focus: Space or Enter would repeat the action */
export function blurAfterPointer(b: HTMLElement, e: MouseEvent): void {
  if (e.detail > 0) b.blur();
}
