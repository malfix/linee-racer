/**
 * The screen of a phone stays on while a race runs, or a replay: with a
 * gamepad, or steering by tilt, nobody touches it for a long time. Let go in
 * the pause and wherever the session stands still. The browser drops it by
 * itself when the page is hidden; it is asked for again when the race goes on.
 */
interface Lock { release(): Promise<void>; addEventListener(type: 'release', f: () => void): void }
interface Locks { request(type: 'screen'): Promise<Lock> }

/** returns what to call now and then: `want` = the session is running, in view */
export function createAwake(locks: Locks | undefined): (want: boolean) => void {
  let lock: Lock | null = null;
  let asking = false;
  /** refused (a phone saving its battery): not asked again until the session has stopped once */
  let refused = false;
  let wanted = false;
  const drop = (l: Lock): void => { l.release().catch(() => { /* already gone */ }); };
  return (want) => {
    wanted = want;
    if (!want) {
      refused = false;
      if (lock) { drop(lock); lock = null; }
      return;
    }
    if (!locks || lock || asking || refused) return;
    asking = true;
    locks.request('screen').then((l) => {
      asking = false;
      if (!wanted) { drop(l); return; }
      lock = l;
      l.addEventListener('release', () => { if (lock === l) lock = null; });
    }, () => { asking = false; refused = true; });
  };
}

/** how often the session is looked at (ms) */
const EVERY = 500;

/** keep the screen on while `running` says so, on a phone or a tablet */
export function keepAwake(running: () => boolean): void {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const awake = createAwake((navigator as { wakeLock?: Locks }).wakeLock);
  const look = (): void => awake(!document.hidden && running());
  look();
  setInterval(look, EVERY);
}
