/**
 * The gamepad in use, or null. `?nopad` in the URL ignores gamepads
 * (automated browser tests must not read a real controller plugged into the machine).
 *
 * With more than one connected (a second controller, a wheel base next to a
 * pad, a device the browser lists as a gamepad without being one) the one
 * being used is read: the pad last seen with a button, a trigger or the left
 * stick off its rest. Until any of them is touched it is the first.
 */
const disabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nopad');

/** `index` of the pad last seen in use, −1 before any */
let lastUsed = -1;

/** a button or a trigger is pressed, or the left stick (steering, menu moves) is off its rest */
export function padInUse(p: Pick<Gamepad, 'buttons' | 'axes'>): boolean {
  for (const b of p.buttons) if (b && (b.pressed || b.value > 0.1)) return true;
  return Math.abs(p.axes[0] ?? 0) > 0.3 || Math.abs(p.axes[1] ?? 0) > 0.5;
}

export function activePad(): Gamepad | null {
  if (disabled) return null;
  const pads = navigator.getGamepads?.() ?? [];
  let first: Gamepad | null = null;
  let kept: Gamepad | null = null;
  let other: Gamepad | null = null;
  for (const p of pads) {
    if (!p || !p.connected) continue;
    first ??= p;
    if (p.index === lastUsed) kept = p;
    else if (!other && padInUse(p)) other = p;
  }
  // the pad in hand stays while it is being used: a second one can not take the car from it
  if (kept && (!other || padInUse(kept))) return kept;
  if (other) { lastUsed = other.index; return other; }
  return first;
}

/** the pad that was unplugged is the one the player was using (or which one is not known) */
export function wasActivePad(pad: Pick<Gamepad, 'index'> | null | undefined): boolean {
  return !pad || lastUsed < 0 || pad.index === lastUsed || activePad() === null;
}
