import { describe, expect, it } from 'vitest';
import { runNow, runPaced, type Pace, type Steps } from '../src/util/steps';

/** ten pieces of work of `cost` ms each on the clock, a named part every five */
function* work(clock: { t: number }, cost: number, log: string[] = []): Steps<number> {
  let sum = 0;
  for (let k = 1; k <= 10; k++) {
    clock.t += cost;
    sum += k;
    log.push(`work ${k}`);
    yield k % 5 === 0 ? `part ${k / 5}` : undefined;
  }
  return sum;
}

/** a pace on a clock the test moves; `pauses` counts the turns given to the browser */
function pace(clock: { t: number }, budget: number, more: Partial<Pace> = {}): Pace & { pauses: number } {
  const p = {
    budget,
    now: () => clock.t,
    pauses: 0,
    pause: () => { p.pauses++; return Promise.resolve(); },
    ...more,
  };
  return p;
}

describe('steps: work done a piece at a time', () => {
  it('runNow goes to the end and gives the result', () => {
    const log: string[] = [];
    expect(runNow(work({ t: 0 }, 3, log))).toBe(55);
    expect(log).toHaveLength(10);
  });

  it('runPaced gives the same result as runNow', async () => {
    const clock = { t: 0 };
    expect(await runPaced(work(clock, 3), pace(clock, 8))).toBe(runNow(work({ t: 0 }, 3)));
  });

  it('gives the browser its turn whenever the budget is spent, and not before', async () => {
    const clock = { t: 0 };
    const p = pace(clock, 8);
    await runPaced(work(clock, 3), p);
    // 3 ms a piece against 8 ms: a pause every third piece (9 ms worked), the last piece ends the work
    expect(p.pauses).toBe(3);
    const quick = pace(clock, 1000);
    await runPaced(work(clock, 3), quick);
    expect(quick.pauses).toBe(0);
  });

  it('a piece longer than the budget is not cut short: one pause after each', async () => {
    const clock = { t: 0 };
    const p = pace(clock, 8);
    await runPaced(work(clock, 20), p);
    expect(p.pauses).toBe(10);
  });

  it('names each part as it ends, with the time worked on it, pauses left out', async () => {
    const clock = { t: 0 };
    const seen: [string, number][] = [];
    const p = pace(clock, 8, {
      // a pause is time on the clock that is nobody's work
      pause: () => { clock.t += 100; return Promise.resolve(); },
      onStep: (name, ms) => { seen.push([name, ms]); },
    });
    await runPaced(work(clock, 3), p);
    expect(seen).toEqual([['part 1', 15], ['part 2', 15]]);
  });

  it('waits for what the caller does with a named part before going on', async () => {
    const clock = { t: 0 };
    const log: string[] = [];
    const p = pace(clock, 1000, {
      onStep: async (name) => {
        await new Promise((r) => setTimeout(r, 5));
        log.push(name);
      },
    });
    await runPaced(work(clock, 1, log), p);
    expect(log.slice(4, 7)).toEqual(['work 5', 'part 1', 'work 6']);
    expect(log[log.length - 1]).toBe('part 2');
  });

  it('rejects with what a step throws, and nothing runs after it', async () => {
    const clock = { t: 0 };
    const log: string[] = [];
    function* broken(): Steps<number> {
      yield* work(clock, 3, log);
      throw new Error('no WebGL');
    }
    function* after(): Steps<number> {
      const n = yield* broken();
      log.push('after');
      return n;
    }
    await expect(runPaced(after(), pace(clock, 8))).rejects.toThrow('no WebGL');
    expect(log).not.toContain('after');
    expect(log).toHaveLength(10);
  });

  it('a failure in the caller’s own answer to a part stops the work too', async () => {
    const clock = { t: 0 };
    const log: string[] = [];
    const p = pace(clock, 8, { onStep: () => { throw new Error('cannot draw'); } });
    await expect(runPaced(work(clock, 3, log), p)).rejects.toThrow('cannot draw');
    expect(log).toHaveLength(5);
  });
});
