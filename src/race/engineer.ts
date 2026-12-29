import type { RaceField, Racer } from '../opponents';
import type { StopReason } from '../raceService';
import type { RaceLog } from './raceLog';

/**
 * The race engineer: what a driver cannot work out while driving. The gaps to
 * the car ahead and the car behind and where they are going, how long the
 * tyres will do, whether a stop pays and the place it would cost.
 */

/** a rival of the player's, and the gap (s) with how it changes in a lap (− = the two are getting closer) */
export interface Neighbour { name: string; gap: number; trend: number | null; pits: boolean }

export interface Advice {
  ahead: Neighbour | null;
  behind: Neighbour | null;
  /** laps left in the tyres; null = they do not wear, or it is too early to say */
  tyres: number | null;
  /** the place after a stop made at the end of this lap; null when there is none to make */
  rejoin: number | null;
  /** why to stop at the end of this lap; null = no reason to */
  stop: StopReason | null;
}

/** the numbers are worked out again this often (s): they are to be read */
const EVERY = 0.4;

/** what is said when there is a reason to stop (the weather has messages of its own: src/race/raceFlow.ts) */
const SAID: Record<StopReason, string | null> = {
  gomme: 'gomme finite: box a fine giro',
  benzina: 'benzina corta: box a fine giro',
  danni: 'troppi danni: box a fine giro',
  meteo: null,
};

export class Engineer {
  advice: Advice | null = null;
  private last = -Infinity;
  private said: StopReason | null = null;
  private readonly inPits = new Set<Racer>();

  constructor(private readonly field: RaceField, private readonly log: RaceLog<Racer>, private readonly say: (text: string, tag?: string) => void) {}

  /** the place the player would come back in after `loss` seconds in the pits */
  private rejoin(loss: number): number {
    const me = this.field.player, here = this.log.at(me);
    let place = 1;
    for (const r of this.field.racers) {
      if (r === me) continue;
      const gap = this.log.at(r) > here ? -1 : this.log.gap(r, me);
      if (r.finished !== null || (gap !== null && gap < loss)) place++;
    }
    return place;
  }

  private neighbour(r: Racer | undefined, behind: boolean): Neighbour | null {
    if (!r || r.finished !== null) return null;
    const me = this.field.player, [b, a] = behind ? [r, me] : [me, r];
    const gap = this.log.gap(b, a);
    return gap === null ? null : { name: r.name, gap, trend: this.log.trend(b, a), pits: this.inPits.has(r) };
  }

  /** once a frame; the log is up to date */
  frame(): void {
    const { field, log } = this, me = field.player;
    if (!field.started || me.finished !== null) { this.advice = null; return; }
    if (field.t - this.last < EVERY) return;
    this.last = field.t;
    // (with more than one class, the race is with the cars of the player's)
    const order = field.racers.filter((r) => r.cls === me.cls).sort((a, b) => log.at(b) - log.at(a)), k = order.indexOf(me);
    const near = [order[k - 1], order[k + 1]];
    for (const r of field.racers) {
      if (!r.service || r === me) continue;
      const now = r.service.phase !== 'pista';
      if (now && !this.inPits.has(r) && near.includes(r)) this.say(`${r.name} ai box`, 'radio');
      if (now) this.inPits.add(r); else this.inPits.delete(r);
    }
    const { service } = field, st = me.service;
    const can = !!service && !!st && st.phase === 'pista' && me.crossedStart && service.canStop(me);
    // the end of the lap is where the choice is made: what is left of this one is still to be driven
    const stop = can ? service.reasonToStop(me, 1, 1 - me.s / field.track.length) : null;
    if (stop !== this.said) {
      const text = stop && !st!.wanted ? SAID[stop] : null;
      if (text) this.say(text, 'radio');
      this.said = stop;
    }
    this.advice = {
      ahead: this.neighbour(near[0], false),
      behind: this.neighbour(near[1], true),
      tyres: service?.rules.wear ? service.tyreLaps(me) : null,
      rejoin: can ? this.rejoin(service.stopLoss(me)) : null,
      stop,
    };
  }
}
