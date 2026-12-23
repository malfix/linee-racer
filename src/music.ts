/**
 * 80s and 90s music, composed by the code (no recordings, nothing to download).
 *
 * Styles: for driving, rhythmic ones (outrun synthwave, 90s eurobeat, italo
 * disco, 16-bit chiptune, 90s big beat); for the menus, calm ones
 * (synthwave, chillwave, ambient). songFor(seed, mood) writes a song: a
 * style, a minor key, a tempo in the style's range, a four-chord
 * progression and 8-bar sections that build up and break down. Each track
 * gets its own song; Music.next() moves on to another one.
 *
 * Music plays it with Web Audio: pad, bass, arpeggio through a dotted-eighth
 * delay, chord stabs, lead, drums (analog or chip) and a shared reverb. The
 * scheduler looks 120 ms ahead, so the timing holds when the game stutters.
 *
 * With the slider at 0 or the game muted nothing is scheduled at all.
 */
import { createLimiter } from './audioLimiter';

export type Mood = 'menu' | 'gara';
export type StyleKey = 'outrun' | 'eurobeat' | 'italo' | 'chiptune' | 'bigbeat' | 'synthwave' | 'chillwave' | 'ambient';

/**
 * A style: tempo range, 16-step patterns (x = hit; bass: x root, o octave
 * up, 5 fifth, . rest; hats: o = open) and its sounds.
 */
export interface Style {
  name: string;
  mood: Mood;
  bpm: [number, number];
  bass: string;
  kick: string;
  snare: string;
  hat: string;
  /** chord stabs on these steps ('' = none) */
  stab: string;
  /** arpeggio rate: every 16th, every 8th, or none */
  arp: '16' | '8' | 'off';
  arpWave: OscillatorType;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  pad: boolean;
  chip: boolean;
}

export const STYLES: Record<StyleKey, Style> = {
  outrun: { name: 'OUTRUN', mood: 'gara', bpm: [112, 124], bass: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  eurobeat: { name: 'EUROBEAT', mood: 'gara', bpm: [150, 158], bass: '.o.o.o.o.o.o.o.o', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..o...o...o...o.', stab: '..x...x...x...x.', arp: '8', arpWave: 'sawtooth', leadWave: 'square', bassWave: 'sawtooth', pad: false, chip: false },
  italo: { name: 'ITALO DISCO', mood: 'gara', bpm: [118, 126], bass: 'x.o.x.o.x.o.x.o.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  chiptune: { name: 'CHIPTUNE 16-BIT', mood: 'gara', bpm: [140, 150], bass: 'x.x.o.x.x.x.o.x.', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'square', bassWave: 'triangle', pad: false, chip: true },
  bigbeat: { name: 'BIG BEAT', mood: 'gara', bpm: [132, 138], bass: 'x..x..x.x..x....', kick: 'x.....x...x.....', snare: '....x..x....x...', hat: 'x.xxx.xxx.xxx.x.', stab: '...x......x.....', arp: 'off', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  synthwave: { name: 'SYNTHWAVE', mood: 'menu', bpm: [84, 96], bass: 'x.x.x.x.x.x.x.x.', kick: '', snare: '', hat: '...x...x...x...x', stab: '', arp: '16', arpWave: 'square', leadWave: 'triangle', bassWave: 'sawtooth', pad: true, chip: false },
  chillwave: { name: 'CHILLWAVE', mood: 'menu', bpm: [78, 90], bass: 'x.......x.......', kick: 'x.......x.......', snare: '', hat: '....x.......x...', stab: '', arp: '8', arpWave: 'triangle', leadWave: 'triangle', bassWave: 'sawtooth', pad: true, chip: false },
  ambient: { name: 'AMBIENT', mood: 'menu', bpm: [66, 76], bass: '', kick: '', snare: '', hat: '', stab: '', arp: '8', arpWave: 'sine', leadWave: 'sine', bassWave: 'sine', pad: true, chip: false },
};

/** what plays in a section */
export interface Section { pad: boolean; bass: boolean; arp: boolean; lead: boolean; drums: boolean; stab: boolean }

export interface Song {
  style: StyleKey;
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
/** triads on the degrees of the minor scale */
const TRIADS: Record<string, number[]> = {
  i: [0, 3, 7], iv: [5, 8, 12], v: [7, 10, 14], VI: [-4, 0, 3], VII: [-2, 2, 5], III: [3, 7, 10],
};
/** the progressions of the genres */
const PROGRESSIONS = [
  ['i', 'VI', 'III', 'VII'],
  ['i', 'VII', 'VI', 'VII'],
  ['VI', 'VII', 'i', 'i'],
  ['i', 'iv', 'VI', 'v'],
  ['i', 'VI', 'iv', 'VII'],
  ['VI', 'III', 'VII', 'i'],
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

export function stylesFor(mood: Mood): StyleKey[] {
  return (Object.keys(STYLES) as StyleKey[]).filter((k) => STYLES[k].mood === mood);
}

export function songFor(seed: number, mood: Mood): Song {
  const r = rng(seed);
  const choices = stylesFor(mood);
  const style = choices[Math.floor(r() * choices.length)];
  const st = STYLES[style];
  const root = 33 + Math.floor(r() * 7); // A1 … D#2
  const bpm = st.bpm[0] + Math.floor(r() * (st.bpm[1] - st.bpm[0] + 1));
  const chords = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)].map((d) => TRIADS[d]);
  const S = (p: Partial<Section>): Section => ({ pad: false, bass: false, arp: false, lead: false, drums: false, stab: false, ...p });
  const form: Section[] = mood === 'menu'
    ? [S({ pad: true }), S({ pad: true, arp: true }), S({ pad: true, arp: true, bass: true, drums: true }), S({ pad: true, arp: true, bass: true, lead: true, drums: true })]
    : [
        S({ pad: true, arp: true }),
        S({ pad: true, arp: true, bass: true, drums: true }),
        S({ pad: true, arp: true, bass: true, drums: true, stab: true }),
        S({ pad: true, arp: true, bass: true, lead: true, drums: true, stab: true }),
        S({ pad: true, bass: true }),
        S({ pad: true, arp: true, bass: true, lead: true, drums: true, stab: true }),
      ];
  // lead: a random walk on the scale; busier for the fast styles
  const busy = st.bpm[0] >= 130 ? 0.5 : 0.35;
  const lead: number[] = [];
  let deg = 7;
  for (let i = 0; i < 16 * 8; i++) {
    const onBeat = i % 4 === 0, half = i % 2 === 0;
    const play = onBeat ? r() < 0.8 : half ? r() < busy : r() < 0.08;
    if (!play) { lead.push(-1); continue; }
    deg = Math.max(4, Math.min(12, deg + Math.round((r() - 0.5) * 4)));
    lead.push(deg);
  }
  return { style, root, bpm, chords, form, lead };
}

/** MIDI note → Hz */
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** a scale degree (0 = root, 7 = octave…) → semitones */
const degree = (d: number) => MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const at = (pattern: string, step: number) => pattern.length > 0 && pattern[step % pattern.length] !== '.';

/** reverb tail (s) */
const REVERB_SECONDS = 1.2;

/**
 * Level of the music in the mix. With the slider at its default (5) a race
 * song sits some 8 dB under an engine on throttle, and the menu song is not
 * far from the level of a race.
 */
const MUSIC_LEVEL = 1.2;

/** output gain for the MUSICA slider (0..10): squared law, 0 is silence */
export function musicGain(volume: number): number {
  return (Math.max(0, Math.min(10, volume)) / 10) ** 2 * MUSIC_LEVEL;
}

export class Music {
  private bus: GainNode;
  private out: GainNode;
  private verb: ConvolverNode;
  private delay: DelayNode;
  private noise: AudioBuffer;
  private timer = 0;
  private step = 0;
  private next_ = 0;
  private song: Song | null = null;
  private seed = 1;
  private mood: Mood = 'menu';
  private volume = 5;
  private muted = false;

  constructor(private ctx: AudioContext, dest: AudioNode = ctx.destination, private level = 1) {
    this.out = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    this.bus = ctx.createGain();
    // its own limiter: in the menus the music goes straight to the speakers
    const limiter = createLimiter(ctx);
    this.bus.connect(comp).connect(this.out).connect(limiter.input);
    limiter.output.connect(dest);
    // reverb: a generated hall (decaying stereo noise)
    this.verb = ctx.createConvolver();
    const len = Math.round(ctx.sampleRate * REVERB_SECONDS);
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
    this.out.gain.value = this.gain(); // at once: no glide down from 1 on the first beat
  }

  setVolume(v: number): void { this.volume = v; this.applyVolume(); }
  setMuted(m: boolean): void { this.muted = m; this.applyVolume(); }

  /** output gain for the slider (0..10, squared law), the mute and the level of this player */
  private gain(): number {
    return this.muted ? 0 : musicGain(this.volume) * this.level;
  }

  private applyVolume(): void {
    const v = this.gain();
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
    // silent: stop composing (no nodes, no work); audible again: pick the song up from here
    if (v === 0) this.halt();
    else if (this.song && !this.timer) this.run();
  }

  /** true while notes are being scheduled */
  get playing(): boolean {
    return this.timer !== 0;
  }

  /** name of the style playing (pause menu) */
  get current(): string {
    return this.song ? STYLES[this.song.style].name : '';
  }

  /** MIDI note of the root of the song's key (the event cues tune to it), null without a song */
  get key(): number | null {
    return this.song ? this.song.root : null;
  }

  /** play the song of this seed */
  play(seed: number, mood: Mood): void {
    this.seed = seed;
    this.mood = mood;
    this.start(songFor(seed, mood));
  }

  /** move on to another song (a different style when there is one) */
  next(): string {
    const was = this.song?.style;
    for (let k = 1; k < 20; k++) {
      const s = songFor(this.seed + k * 7919, this.mood);
      if (s.style !== was || k === 19) { this.seed += k * 7919; this.start(s); break; }
    }
    return this.current;
  }

  start(song: Song): void {
    this.halt();
    this.song = song;
    this.step = 0;
    this.next_ = this.ctx.currentTime + 0.15;
    this.delay.delayTime.value = (60 / song.bpm) * 0.75;
    if (this.gain() > 0) this.run();
  }

  /** stop the music and forget the song */
  stop(): void {
    this.halt();
    this.song = null;
  }

  private run(): void {
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 25) as unknown as number;
  }

  private halt(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = 0;
  }

  private schedule(): void {
    const song = this.song;
    if (!song || this.ctx.state !== 'running') return;
    const sixteenth = 60 / song.bpm / 4;
    // after a pause the clock jumped: restart from now instead of catching up
    if (this.next_ < this.ctx.currentTime - 0.2) this.next_ = this.ctx.currentTime + 0.05;
    while (this.next_ < this.ctx.currentTime + 0.12) {
      this.playStep(song, this.step, this.next_, sixteenth);
      this.step++;
      this.next_ += sixteenth;
    }
  }

  /** everything that starts on this sixteenth */
  private playStep(song: Song, step: number, t: number, six: number): void {
    const st = STYLES[song.style];
    const bar = Math.floor(step / 16), i = step % 16;
    const sec = song.form[Math.floor(bar / 8) % song.form.length];
    const chord = song.chords[Math.floor(bar / 2) % song.chords.length];
    const R = song.root;
    if (sec.pad && st.pad && i === 0 && bar % 2 === 0) for (const n of chord) this.pad(hz(R + 24 + n), t, six * 32, st.mood === 'menu' ? 0.06 : 0.045);
    if (sec.bass && at(st.bass, i)) {
      const c = st.bass[i];
      const n = R + chord[0] + (c === 'o' ? 12 : c === '5' ? 7 : 0);
      this.bass(hz(n), t, six * (st.bass.length && st.bass[(i + 1) % 16] === '.' ? 1.8 : 0.9), st.bassWave);
    }
    if (sec.arp && st.arp !== 'off' && (st.arp === '16' || i % 2 === 0)) {
      const tones = [...chord, ...chord.map((x) => x + 12)];
      const k = (st.arp === '16' ? i : i / 2) % tones.length;
      this.arp(hz(R + 36 + tones[k]), t, six * (st.arp === '16' ? 0.9 : 1.8), st.arpWave);
    }
    if (sec.stab && at(st.stab, i)) for (const n of chord) this.stab(hz(R + 36 + n), t, six * 1.2);
    if (sec.lead) {
      const d = song.lead[(bar % 8) * 16 + i];
      if (d >= 0) this.lead(hz(R + 36 + degree(d)), t, six * 3, st.leadWave);
    }
    if (sec.drums) {
      if (at(st.kick, i)) this.kick(t, st.chip, st.mood === 'menu' ? 0.3 : 0.5);
      if (at(st.snare, i)) this.snare(t, st.chip);
      if (at(st.hat, i)) this.hat(t, st.hat[i] === 'o' ? 0.12 : 0.035, st.chip);
    }
  }

  // ---- instruments ----
  private env(t: number, peak: number, attack: number, hold: number, release: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + Math.max(0, hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + Math.max(0, hold) + release);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, len: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    o.start(t); o.stop(t + len + 0.05);
    return o;
  }

  private pad(f: number, t: number, len: number, peak: number): void {
    const g = this.env(t, peak, 0.8, len - 1.2, 1.2);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1300; lp.Q.value = 0.6;
    for (const det of [-9, 9]) this.osc('sawtooth', f, t, len + 0.5, det).connect(lp);
    lp.connect(g);
    g.connect(this.bus); g.connect(this.verb);
  }

  private bass(f: number, t: number, len: number, wave: OscillatorType): void {
    const g = this.env(t, wave === 'sine' ? 0.3 : 0.22, 0.005, len * 0.5, len * 0.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 5;
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + len);
    this.osc(wave, f, t, len).connect(lp).connect(g).connect(this.bus);
  }

  private arp(f: number, t: number, len: number, wave: OscillatorType): void {
    const g = this.env(t, wave === 'sine' ? 0.08 : 0.05, 0.003, 0.02, len);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    this.osc(wave, f, t, len + 0.05).connect(lp).connect(g);
    g.connect(this.bus); g.connect(this.delay);
  }

  /** a short detuned-saw chord hit (eurobeat, big beat) */
  private stab(f: number, t: number, len: number): void {
    const g = this.env(t, 0.035, 0.002, len * 0.3, len * 0.7);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + len);
    for (const det of [-14, 0, 14]) this.osc('sawtooth', f, t, len, det).connect(lp);
    lp.connect(g); g.connect(this.bus); g.connect(this.verb);
  }

  private lead(f: number, t: number, len: number, wave: OscillatorType): void {
    const g = this.env(t, 0.07, 0.02, len * 0.6, len * 0.6);
    const o = this.osc(wave, f, t, len * 1.3);
    // vibrato
    const lfo = this.osc('sine', 5.5, t, len * 1.3);
    const depth = this.ctx.createGain();
    depth.gain.value = f * 0.006;
    lfo.connect(depth).connect(o.frequency);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    o.connect(lp);
    if (wave !== 'sine') this.osc('sawtooth', f, t, len * 1.3, 7).connect(lp);
    lp.connect(g); g.connect(this.bus); g.connect(this.verb); g.connect(this.delay);
  }

  private kick(t: number, chip: boolean, peak: number): void {
    const o = this.osc(chip ? 'square' : 'sine', 150, t, 0.4);
    o.frequency.setValueAtTime(chip ? 220 : 150, t);
    o.frequency.exponentialRampToValueAtTime(chip ? 55 : 42, t + 0.12);
    o.connect(this.env(t, chip ? peak * 0.5 : peak, 0.002, 0.02, chip ? 0.15 : 0.32)).connect(this.bus);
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

  private snare(t: number, chip: boolean): void {
    this.noiseHit(t, 'bandpass', chip ? 3000 : 1900, 0.3, chip ? 0.1 : 0.18, !chip);
    if (!chip) this.osc('triangle', 190, t, 0.12).connect(this.env(t, 0.15, 0.001, 0.01, 0.1)).connect(this.bus);
  }

  private hat(t: number, len: number, chip: boolean): void {
    this.noiseHit(t, 'highpass', chip ? 6000 : 8000, 0.08, len, false);
  }
}
