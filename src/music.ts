/**
 * Synthwave, composed by the code (no recordings, nothing to download).
 *
 * songFor(seed, mood) writes a song: a minor key, a tempo, a four-chord
 * progression of the genre and a form of 8-bar sections that build up and
 * break down. Each track gets its own song (seeded by its key); the menu gets
 * a quieter one (no drums). Music plays it with Web Audio: detuned-saw pad,
 * saw bass with a filter pluck, square arpeggio through a dotted-eighth
 * delay, a triangle lead in the big sections, analog-style drums (kick,
 * snare, hats) and a shared reverb. The scheduler looks 120 ms ahead, so the
 * timing holds even when the game stutters.
 */

export type Mood = 'menu' | 'gara';

/** what plays in a section */
export interface Section { pad: boolean; bass: boolean; arp: boolean; lead: boolean; kick: boolean; snare: boolean; hats: boolean }

export interface Song {
  /** MIDI note of the key's root (bass octave) */
  root: number;
  bpm: number;
  /** chords: semitones above the root of each chord's notes, one chord per 2 bars */
  chords: number[][];
  /** sections of 8 bars, looped */
  form: Section[];
  /** lead melody: scale degrees (−1 = rest), 16 per bar, 8 bars */
  lead: number[];
}

/** natural minor scale (semitones) */
export const MINOR = [0, 2, 3, 5, 7, 8, 10];
/** triads on the degrees of the minor scale: i, iv, v, VI, VII, III */
const TRIADS: Record<string, number[]> = {
  i: [0, 3, 7], iv: [5, 8, 12], v: [7, 10, 14], VI: [-4, 0, 3], VII: [-2, 2, 5], III: [3, 7, 10],
};
/** the progressions of the genre */
const PROGRESSIONS = [
  ['i', 'VI', 'III', 'VII'],
  ['i', 'VII', 'VI', 'VII'],
  ['VI', 'VII', 'i', 'i'],
  ['i', 'iv', 'VI', 'v'],
  ['i', 'VI', 'iv', 'VII'],
];

function rng(seed: number): () => number {
  let a = seed | 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** a number from a text (track key) */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function songFor(seed: number, mood: Mood): Song {
  const r = rng(seed);
  const root = 33 + Math.floor(r() * 7); // A1 … D#2
  const bpm = mood === 'menu' ? 84 + Math.floor(r() * 12) : 100 + Math.floor(r() * 16);
  const prog = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)];
  const chords = prog.map((d) => TRIADS[d]);
  const S = (p: Partial<Section>): Section => ({ pad: false, bass: false, arp: false, lead: false, kick: false, snare: false, hats: false, ...p });
  const form: Section[] = mood === 'menu'
    ? [S({ pad: true }), S({ pad: true, arp: true }), S({ pad: true, arp: true, bass: true }), S({ pad: true, arp: true, bass: true, lead: true, hats: true })]
    : [
        S({ pad: true, arp: true }),
        S({ pad: true, arp: true, bass: true, hats: true }),
        S({ pad: true, arp: true, bass: true, kick: true, snare: true, hats: true }),
        S({ pad: true, arp: true, bass: true, lead: true, kick: true, snare: true, hats: true }),
        S({ pad: true, bass: true }),
        S({ pad: true, arp: true, bass: true, lead: true, kick: true, snare: true, hats: true }),
      ];
  // lead: a random walk on the scale, mostly on the beat, resting often
  const lead: number[] = [];
  let deg = 7;
  for (let i = 0; i < 16 * 8; i++) {
    const onBeat = i % 4 === 0, half = i % 2 === 0;
    const play = onBeat ? r() < 0.8 : half ? r() < 0.35 : r() < 0.08;
    if (!play) { lead.push(-1); continue; }
    deg = Math.max(4, Math.min(12, deg + Math.round((r() - 0.5) * 4)));
    lead.push(deg);
  }
  return { root, bpm, chords, form, lead };
}

/** MIDI note → Hz */
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** a scale degree (0 = root, 7 = octave…) → semitones */
const degree = (d: number) => MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

export class Music {
  private bus: GainNode;
  private out: GainNode;
  private verb: ConvolverNode;
  private delay: DelayNode;
  private noise: AudioBuffer;
  private timer = 0;
  private step = 0;
  private next = 0;
  private song: Song | null = null;
  private volume = 5;
  private muted = false;

  constructor(private ctx: AudioContext, dest: AudioNode = ctx.destination, private level = 1) {
    this.out = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    this.bus = ctx.createGain();
    this.bus.connect(comp).connect(this.out).connect(dest);
    // reverb: a generated hall (decaying stereo noise)
    this.verb = ctx.createConvolver();
    const len = Math.round(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.35;
    this.verb.connect(verbOut).connect(this.bus);
    // arpeggio delay: dotted eighth, set per song
    this.delay = ctx.createDelay(2);
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass'; dlp.frequency.value = 2400;
    this.delay.connect(dlp).connect(fb).connect(this.delay);
    const dOut = ctx.createGain();
    dOut.gain.value = 0.5;
    dlp.connect(dOut).connect(this.bus);
    dOut.connect(this.verb);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.applyVolume();
  }

  setVolume(v: number): void { this.volume = v; this.applyVolume(); }
  setMuted(m: boolean): void { this.muted = m; this.applyVolume(); }
  private applyVolume(): void {
    const v = this.muted ? 0 : (this.volume / 10) ** 2 * 0.8 * this.level;
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  start(song: Song): void {
    this.stop();
    this.song = song;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.15;
    this.delay.delayTime.value = (60 / song.bpm) * 0.75;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = 0;
  }

  private schedule(): void {
    const song = this.song;
    if (!song || this.ctx.state !== 'running') return;
    const sixteenth = 60 / song.bpm / 4;
    // after a pause the clock jumped: restart from now instead of catching up
    if (this.next < this.ctx.currentTime - 0.2) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.12) {
      this.play(song, this.step, this.next, sixteenth);
      this.step++;
      this.next += sixteenth;
    }
  }

  /** everything that starts on this sixteenth */
  private play(song: Song, step: number, t: number, six: number): void {
    const bar = Math.floor(step / 16), inBar = step % 16;
    const sec = song.form[Math.floor(bar / 8) % song.form.length];
    const chord = song.chords[Math.floor(bar / 2) % song.chords.length];
    const R = song.root;
    if (sec.pad && inBar === 0 && bar % 2 === 0) for (const n of chord) this.pad(hz(R + 24 + n), t, six * 32);
    if (sec.bass && inBar % 2 === 0) this.bass(hz(R + chord[0] + (inBar % 4 === 2 ? 12 : 0)), t, six * 1.8);
    if (sec.arp) {
      const tones = [...chord, ...chord.map((n) => n + 12)];
      const k = inBar % tones.length;
      this.arp(hz(R + 36 + tones[k]), t, six * 0.9);
    }
    if (sec.lead) {
      const d = song.lead[(bar % 8) * 16 + inBar];
      if (d >= 0) this.lead(hz(R + 36 + degree(d)), t, six * 3);
    }
    if (sec.kick && inBar % 4 === 0) this.kick(t);
    if (sec.snare && (inBar === 4 || inBar === 12)) this.snare(t);
    if (sec.hats && inBar % 2 === 1) this.hat(t, inBar === 15 ? 0.12 : 0.035);
  }

  // ---- instruments ----
  private env(t: number, peak: number, attack: number, hold: number, release: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, len: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    o.start(t); o.stop(t + len + 0.05);
    return o;
  }

  private pad(f: number, t: number, len: number): void {
    const g = this.env(t, 0.05, 0.8, len - 1.2, 1.2);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1300; lp.Q.value = 0.6;
    for (const det of [-9, 9]) this.osc('sawtooth', f, t, len + 0.5, det).connect(lp);
    lp.connect(g);
    g.connect(this.bus); g.connect(this.verb);
  }

  private bass(f: number, t: number, len: number): void {
    const g = this.env(t, 0.22, 0.005, len * 0.5, len * 0.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 5;
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + len);
    this.osc('sawtooth', f, t, len).connect(lp).connect(g).connect(this.bus);
  }

  private arp(f: number, t: number, len: number): void {
    const g = this.env(t, 0.05, 0.003, 0.02, len);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    this.osc('square', f, t, len + 0.05).connect(lp).connect(g);
    g.connect(this.bus); g.connect(this.delay);
  }

  private lead(f: number, t: number, len: number): void {
    const g = this.env(t, 0.07, 0.02, len * 0.6, len * 0.6);
    const o = this.osc('triangle', f, t, len * 1.3);
    // vibrato
    const lfo = this.osc('sine', 5.5, t, len * 1.3);
    const depth = this.ctx.createGain();
    depth.gain.value = f * 0.006;
    lfo.connect(depth).connect(o.frequency);
    const o2 = this.osc('sawtooth', f, t, len * 1.3, 7);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    o.connect(lp); o2.connect(lp);
    lp.connect(g); g.connect(this.bus); g.connect(this.verb); g.connect(this.delay);
  }

  private kick(t: number): void {
    const o = this.osc('sine', 150, t, 0.4);
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(this.env(t, 0.5, 0.002, 0.02, 0.32)).connect(this.bus);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, len: number, verb: boolean): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = this.env(t, peak, 0.001, 0.005, len);
    src.connect(f).connect(g).connect(this.bus);
    if (verb) g.connect(this.verb);
    src.start(t, Math.random() * 0.5);
    src.stop(t + len + 0.05);
  }

  private snare(t: number): void {
    this.noiseHit(t, 'bandpass', 1900, 0.3, 0.18, true);
    this.osc('triangle', 190, t, 0.12).connect(this.env(t, 0.15, 0.001, 0.01, 0.1)).connect(this.bus);
  }

  private hat(t: number, len: number): void {
    this.noiseHit(t, 'highpass', 8000, 0.08, len, false);
  }
}
