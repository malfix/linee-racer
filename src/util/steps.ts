/**
 * Work that can be done a piece at a time: a generator that yields wherever
 * it may be interrupted. It is written once and run in two ways:
 *
 *  - `runNow`: to the end without a pause (the tests, the tools, whoever
 *    needs the result at once)
 *  - `runPaced`: a few milliseconds at a time, giving the browser its turn
 *    in between, so the page keeps painting and answering while a race is
 *    built (src/race.ts)
 *
 * Both run the same code in the same order: the result is the same.
 *
 * A step yields nothing where it can merely be paused, and a name where a
 * part of the work is complete ("terrain", "rivals"): the runner tells its
 * caller, which may show what is there so far.
 */
export type Steps<T> = Generator<string | undefined, T, void>;

/** what the steps of a generator function end with */
export type StepsResult<S> = S extends Generator<unknown, infer T, unknown> ? T : never;

/** run the steps to the end, without a pause */
export function runNow<T>(steps: Steps<T>): T {
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

export interface Pace {
  /** work this long (ms) before giving the browser its turn; a step that takes longer is not cut short */
  budget: number;
  /** the clock (ms) */
  now: () => number;
  /** resolves when the browser has had its turn */
  pause: () => Promise<void>;
  /**
   * A named part is complete: `work` is the time spent working on it (ms,
   * pauses left out). What it returns is waited for before the work goes on.
   */
  onStep?: (name: string, work: number) => void | Promise<void>;
}

/**
 * Run the steps a budget at a time. Resolves to their result; rejects with
 * what a step throws (nothing runs after that).
 */
export async function runPaced<T>(steps: Steps<T>, pace: Pace): Promise<T> {
  /** when the browser last had its turn */
  let slice = pace.now();
  /** working time of the part in progress up to `mark` */
  let work = 0;
  let mark = slice;
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
    let now = pace.now();
    if (r.value !== undefined && pace.onStep) {
      const wait = pace.onStep(r.value, work + now - mark);
      if (wait) await wait;
      // what the caller did with the news is not the work of the next part
      now = mark = pace.now();
      work = 0;
    }
    if (now - slice >= pace.budget) {
      work += now - mark;
      await pace.pause();
      slice = mark = pace.now();
    }
  }
}

/**
 * The browser's turn: a task of its own, behind whatever is waiting (a paint,
 * an input event). A message, not a timer: timers wait 4 ms or more once
 * nested, and a second in a hidden tab, where a race would take a minute to build.
 */
export function browserPause(): () => Promise<void> {
  const channel = new MessageChannel();
  let wake: (() => void) | null = null;
  channel.port1.onmessage = () => {
    const w = wake;
    wake = null;
    w?.();
  };
  return () => new Promise<void>((resolve) => {
    wake = resolve;
    channel.port2.postMessage(0);
  });
}
