/**
 * The first connected gamepad, or null. `?nopad` in the URL ignores gamepads
 * (automated browser tests must not read a real controller plugged into the machine).
 */
const disabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nopad');

export function activePad(): Gamepad | null {
  if (disabled) return null;
  return navigator.getGamepads?.().find((p): p is Gamepad => !!p && p.connected) ?? null;
}
