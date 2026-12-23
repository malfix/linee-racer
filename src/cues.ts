/**
 * Event cues: the short synthesised signals of the race and of the menus
 * (start lights, best lap, new car, void lap, chequered flag, menu moves).
 * A few triangle and square notes each, in keeping with the vector look; no
 * samples.
 *
 * The notes are written in semitones above a root, and the root follows the
 * key of the song that is playing (songs are in natural minor), so a cue
 * never clashes with the music. The happy cues use the relative major.
 *
 * Cues never pile up: `CueGate` lets one sound at a time. A more important
 * cue cuts the one that is sounding, race events of the same importance wait
 * for their turn (best lap, then the new car), menu blips replace each other
 * and are dropped under anything else.
 *
 * The first half of this file is pure (tested); `CuePlayer` is the Web Audio
 * side.
 */

export type CueName = 'light' | 'go' | 'best' | 'unlock' | 'void' | 'flag' | 'win' | 'move' | 'select' | 'back';

export interface CueNote {
  /** start, seconds after the cue's own start */
  at: number;
  /** seconds, attack and decay included */
  len: number;
  /** semitones above the root */
  semi: number;
  wave: 'triangle' | 'square' | 'sine';
  /** peak level, 0..1 before the volume */
  gain: number;
}

export interface CueSpec {
  notes: readonly CueNote[];
  /** a higher priority cuts a lower one that is sounding */
  priority: number;
  /** waits for the cue before it instead of being dropped (race events) */
  queue: boolean;
  /** the same cue is not repeated within this many seconds */
  gap: number;
}

const note = (at: number, len: number, semi: number, gain: number, wave: CueNote['wave'] = 'triangle'): CueNote => ({ at, len, semi, wave, gain });

/** levels: a race signal is heard over an engine on throttle, a menu blip is barely there */
const RACE = 0.32, SOFT = 0.2, UI = 0.05;

export const CUES: Record<CueName, CueSpec> = {
  // one start light: a short beep on the root
  light: { priority: 3, queue: false, gap: 0.3, notes: [note(0, 0.16, 0, RACE), note(0, 0.16, 0, 0.06, 'square')] },
  // lights out: an octave up, held
  go: { priority: 3, queue: false, gap: 0.3, notes: [note(0, 0.6, 12, RACE), note(0, 0.6, 12, 0.07, 'square')] },
  // best lap: the relative major chord, rising
  best: { priority: 2, queue: true, gap: 1, notes: [note(0, 0.09, 3, SOFT), note(0.09, 0.09, 7, SOFT), note(0.18, 0.09, 10, SOFT), note(0.27, 0.32, 15, RACE)] },
  // a new car in the garage: wider and longer than the best lap
  unlock: {
    priority: 2, queue: true, gap: 1,
    notes: [note(0, 0.1, 3, SOFT), note(0.1, 0.1, 10, SOFT), note(0.2, 0.1, 15, SOFT), note(0.3, 0.1, 19, SOFT), note(0.4, 0.5, 22, RACE), note(0.4, 0.5, 15, 0.12)],
  },
  // lap void: two low square notes going down
  void: { priority: 1, queue: true, gap: 1.5, notes: [note(0, 0.13, -7, 0.14, 'square'), note(0.14, 0.24, -12, 0.14, 'square')] },
  // chequered flag: fifth, root, held octave
  flag: { priority: 3, queue: true, gap: 2, notes: [note(0, 0.14, 7, SOFT), note(0.14, 0.14, 0, SOFT), note(0.28, 0.6, 12, RACE)] },
  // chequered flag in first place: a fanfare on the relative major
  win: {
    priority: 3, queue: true, gap: 2,
    notes: [note(0, 0.12, 10, SOFT), note(0.12, 0.12, 10, SOFT), note(0.24, 0.12, 15, SOFT), note(0.36, 0.16, 19, SOFT), note(0.54, 0.8, 22, RACE), note(0.54, 0.8, 15, 0.14)],
  },
  // menus: very quiet
  move: { priority: 0, queue: false, gap: 0.03, notes: [note(0, 0.04, 12, UI)] },
  select: { priority: 0, queue: false, gap: 0.05, notes: [note(0, 0.05, 12, UI), note(0.05, 0.09, 19, UI)] },
  back: { priority: 0, queue: false, gap: 0.05, notes: [note(0, 0.05, 12, UI), note(0.05, 0.09, 7, UI)] },
};

/** attack of every note (s): no click, still a blip */
export const CUE_ATTACK = 0.004;
/** silence between two queued cues (s) */
const QUEUE_GAP = 0.08;
/** a queued cue that would start later than this is not worth playing any more (s) */
const QUEUE_MAX_WAIT = 2;
/** how fast a cue that is cut goes silent (s) */
export const CUE_CUT = 0.015;

/** length of a cue (s) */
export function cueLength(spec: CueSpec): number {
  return Math.max(...spec.notes.map((n) => n.at + n.len));
}

/** the highest the cue can reach: the largest sum of the levels of notes sounding together */
export function cuePeak(spec: CueSpec): number {
  let peak = 0;
  for (const a of spec.notes) {
    let sum = 0;
    for (const b of spec.notes) if (b.at <= a.at && a.at < b.at + b.len) sum += b.gain;
    peak = Math.max(peak, sum);
  }
  return peak;
}

/**
 * Frequency (Hz) of the cues' root: the pitch class of the song's key (MIDI
 * note of its root, any octave) brought between A4 and G#5; A4 without music.
 */
export function cueRootHz(songRoot: number | null): number {
  const pc = songRoot === null ? 0 : (((songRoot - 69) % 12) + 12) % 12;
  return 440 * 2 ** (pc / 12);
}

/** level of a note `t` seconds after its start: quick attack, exponential fall to nothing at its end */
export function noteEnvelope(n: CueNote, t: number): number {
  if (t < 0 || t >= n.len) return 0;
  if (t < CUE_ATTACK) return (n.gain * t) / CUE_ATTACK;
  return n.gain * Math.pow(0.001, (t - CUE_ATTACK) / (n.len - CUE_ATTACK));
}

/** the cue as samples (plain waveforms: what the oscillators play, for the level tests) */
export function renderCue(spec: CueSpec, rootHz: number, sampleRate: number): Float32Array {
  const out = new Float32Array(Math.ceil(cueLength(spec) * sampleRate));
  for (const n of spec.notes) {
    const hz = rootHz * 2 ** (n.semi / 12);
    const i0 = Math.round(n.at * sampleRate);
    for (let i = 0; i0 + i < out.length; i++) {
      const t = i / sampleRate;
      if (t >= n.len) break;
      const ph = (hz * t) % 1;
      const w = n.wave === 'sine' ? Math.sin(2 * Math.PI * ph) : n.wave === 'square' ? (ph < 0.5 ? 1 : -1) : 1 - 4 * Math.abs(ph - 0.5);
      out[i0 + i] += w * noteEnvelope(n, t);
    }
  }
  return out;
}

/**
 * One cue at a time. `ask` answers when the cue may start and whether what
 * is sounding must be cut first, or null when the cue is dropped. Times are
 * seconds on any clock that only moves forward.
 */
export class CueGate {
  private until = -Infinity;
  private priority = -1;
  private last = new Map<CueName, number>();

  ask(name: CueName, now: number, specs: Record<CueName, CueSpec> = CUES): { start: number; cut: boolean } | null {
    const spec = specs[name];
    const lastAt = this.last.get(name);
    if (lastAt !== undefined && now - lastAt < spec.gap) return null;
    const busy = now < this.until;
    let start = now, cut = false;
    if (busy) {
      if (spec.priority > this.priority || (!spec.queue && spec.priority === this.priority)) cut = true;
      else if (spec.queue && spec.priority === this.priority) {
        start = this.until + QUEUE_GAP;
        if (start - now > QUEUE_MAX_WAIT) return null;
      } else return null;
    }
    this.last.set(name, now);
    this.until = start + cueLength(spec);
    this.priority = spec.priority;
    return { start, cut };
  }

  /** forget what is sounding (the player cut everything) */
  reset(): void {
    this.until = -Infinity;
    this.priority = -1;
  }
}

/** The Web Audio side: schedules a cue's notes on `dest`. */
export class CuePlayer {
  private gate = new CueGate();
  private bus: GainNode;
  private live: { gain: GainNode; oscs: OscillatorNode[]; end: number }[] = [];
  /** MIDI root of the song playing, or null: asked at each cue */
  key: () => number | null = () => null;
  /** cues started since the page loaded, and the last one (browser tests) */
  played = 0;
  lastCue: CueName | null = null;

  constructor(private ctx: AudioContext, dest: AudioNode) {
    this.bus = ctx.createGain();
    this.bus.connect(dest);
  }

  /** where the cues come out (level probes) */
  get output(): AudioNode {
    return this.bus;
  }

  play(name: CueName): void {
    const ctx = this.ctx;
    // a cue asked while the context is stopped would sound late, out of place
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const turn = this.gate.ask(name, now);
    if (!turn) return;
    this.live = this.live.filter((c) => c.end > now);
    if (turn.cut) {
      for (const c of this.live) {
        c.gain.gain.cancelScheduledValues(now);
        c.gain.gain.setTargetAtTime(0, now, CUE_CUT / 3);
        for (const o of c.oscs) { try { o.stop(now + CUE_CUT * 2); } catch { /* already stopped */ } }
      }
      this.live = [];
    }
    const spec = CUES[name];
    const root = cueRootHz(this.key());
    const t0 = turn.start + 0.005;
    const gain = ctx.createGain();
    gain.connect(this.bus);
    const oscs: OscillatorNode[] = [];
    for (const n of spec.notes) {
      const osc = ctx.createOscillator();
      osc.type = n.wave;
      osc.frequency.value = root * 2 ** (n.semi / 12);
      const g = ctx.createGain();
      const t = t0 + n.at;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(n.gain, t + CUE_ATTACK);
      g.gain.exponentialRampToValueAtTime(n.gain * 0.001, t + n.len);
      osc.connect(g).connect(gain);
      osc.start(t);
      osc.stop(t + n.len + 0.01);
      oscs.push(osc);
    }
    const end = t0 + cueLength(spec) + 0.02;
    oscs[oscs.length - 1].onended = () => gain.disconnect();
    this.live.push({ gain, oscs, end });
    this.played++;
    this.lastCue = name;
  }
}
