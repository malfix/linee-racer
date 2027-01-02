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
 * The arcade style (src/arcade.ts) is driven on rock: hard rock, metal and punk, 126 to 184 beats a minute, a riff
 * on two distorted guitars, a bass and drums that play from the first bar, choruses of open chords and a solo.
 *
 * Music plays it with Web Audio: pad, bass, arpeggio through a dotted-eighth
 * delay, chord stabs, lead, drums (analog or chip) and a shared reverb. The
 * scheduler looks 120 ms ahead, so the timing holds when the game stutters.
 *
 * With the slider at 0 or the game muted nothing is scheduled at all.
 */
import { createLimiter } from './audioLimiter';

export type Mood = 'menu' | 'gara' | 'arcade';
export type StyleKey = 'outrun' | 'eurobeat' | 'italo' | 'chiptune' | 'bigbeat' | 'synthwave' | 'chillwave' | 'ambient' | 'hardrock' | 'metal' | 'punk';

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
  /** a rock band instead of the synthesizers: what the guitars do in the riff and in the chorus */
  band?: Band;
}

/** patterns of the two guitars (m = muted with the palm, X = a chord that rings until the next stroke) */
interface Band { riff: string; chorus: string }

export const STYLES: Record<StyleKey, Style> = {
  outrun: { name: 'OUTRUN', mood: 'gara', bpm: [112, 124], bass: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  eurobeat: { name: 'EUROBEAT', mood: 'gara', bpm: [150, 158], bass: '.o.o.o.o.o.o.o.o', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..o...o...o...o.', stab: '..x...x...x...x.', arp: '8', arpWave: 'sawtooth', leadWave: 'square', bassWave: 'sawtooth', pad: false, chip: false },
  italo: { name: 'ITALO DISCO', mood: 'gara', bpm: [118, 126], bass: 'x.o.x.o.x.o.x.o.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  chiptune: { name: 'CHIPTUNE 16-BIT', mood: 'gara', bpm: [140, 150], bass: 'x.x.o.x.x.x.o.x.', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: '16', arpWave: 'square', leadWave: 'square', bassWave: 'triangle', pad: false, chip: true },
  bigbeat: { name: 'BIG BEAT', mood: 'gara', bpm: [132, 138], bass: 'x..x..x.x..x....', kick: 'x.....x...x.....', snare: '....x..x....x...', hat: 'x.xxx.xxx.xxx.x.', stab: '...x......x.....', arp: 'off', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: true, chip: false },
  synthwave: { name: 'SYNTHWAVE', mood: 'menu', bpm: [84, 96], bass: 'x.x.x.x.x.x.x.x.', kick: '', snare: '', hat: '...x...x...x...x', stab: '', arp: '16', arpWave: 'square', leadWave: 'triangle', bassWave: 'sawtooth', pad: true, chip: false },
  chillwave: { name: 'CHILLWAVE', mood: 'menu', bpm: [78, 90], bass: 'x.......x.......', kick: 'x.......x.......', snare: '', hat: '....x.......x...', stab: '', arp: '8', arpWave: 'triangle', leadWave: 'triangle', bassWave: 'sawtooth', pad: true, chip: false },
  ambient: { name: 'AMBIENT', mood: 'menu', bpm: [66, 76], bass: '', kick: '', snare: '', hat: '', stab: '', arp: '8', arpWave: 'sine', leadWave: 'sine', bassWave: 'sine', pad: true, chip: false },
  hardrock: { name: 'HARD ROCK', mood: 'arcade', bpm: [126, 140], bass: 'x.x.x.x.x.x.x.x.', kick: 'x.....x.x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: 'off', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: false, chip: false, band: { riff: 'X.mmX.mmX.mmX.X.', chorus: 'X...X.X.X...X.X.' } },
  metal: { name: 'HEAVY METAL', mood: 'arcade', bpm: [150, 164], bass: 'x.xxx.xxx.xxx.x.', kick: 'x.xxx.xxx.xxx.xx', snare: '....x.......x...', hat: 'x...x...x...x...', stab: '', arp: 'off', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: false, chip: false, band: { riff: 'm.mmm.mmm.mmX.X.', chorus: 'X.....X.X...X.X.' } },
  punk: { name: 'PUNK ROCK', mood: 'arcade', bpm: [172, 184], bass: 'x.x.x.x.x.x.x.x.', kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', stab: '', arp: 'off', arpWave: 'square', leadWave: 'sawtooth', bassWave: 'sawtooth', pad: false, chip: false, band: { riff: 'X.X.m.X.X.X.m.X.', chorus: 'X.X.X.X.X.X.X.X.' } },
};

/** what plays in a section */
interface Section { pad: boolean; bass: boolean; arp: boolean; lead: boolean; drums: boolean; stab: boolean; chorus?: boolean }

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
  /** rock: semitones above the root of the guitars' riff, 16 per bar, 2 bars (empty in the other styles) */
  riff: number[];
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
  // A1 … D#2; the rock ones from the low E of a bass up
  const root = (st.band ? 28 : 33) + Math.floor(r() * 7);
  const bpm = st.bpm[0] + Math.floor(r() * (st.bpm[1] - st.bpm[0] + 1));
  const chords = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)].map((d) => TRIADS[d]);
  const S = (p: Partial<Section>): Section => ({ pad: false, bass: false, arp: false, lead: false, drums: false, stab: false, ...p });
  const form: Section[] = mood === 'menu'
    ? [S({ pad: true }), S({ pad: true, arp: true }), S({ pad: true, arp: true, bass: true, drums: true }), S({ pad: true, arp: true, bass: true, lead: true, drums: true })]
    : st.band ? [
        S({ bass: true, drums: true }),
        S({ bass: true, drums: true, chorus: true }),
        S({ bass: true, drums: true, lead: true }),
        S({ bass: true, drums: true, chorus: true, lead: true }),
      ] : [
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
  if (!st.band) return { style, root, bpm, chords, form, lead, riff: [] };
  // rock: the solo runs on the five notes of the blues, half of them off the beat; the riff comes back to its
  // root with every muted stroke, and its open chords move away from it
  for (let i = 0, at5 = 5; i < lead.length; i++) {
    const play = i % 4 === 0 ? r() < 0.85 : i % 2 === 0 ? r() < 0.75 : r() < 0.3;
    at5 = Math.max(3, Math.min(11, at5 + Math.round((r() - 0.5) * 4)));
    lead[i] = play ? FIVE[at5 % 5] + 7 * Math.floor(at5 / 5) : -1;
  }
  const riff: number[] = [];
  for (let i = 0; i < 32; i++) {
    const stroke = st.band.riff[i % 16];
    // (between two strokes the chord goes on, and the bass with it)
    riff.push(stroke === '.' ? riff[i - 1] : stroke === 'm' || i % 16 === 0 ? 0 : [0, 3, 3, 5, 5, 7, 10][Math.floor(r() * 7)]);
  }
  return { style, root, bpm, chords, form, lead, riff };
}

/** the minor pentatonic scale, as degrees of the minor one */
const FIVE = [0, 2, 3, 4, 6];

/** MIDI note → Hz */
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** a scale degree (0 = root, 7 = octave…) → semitones */
const degree = (d: number) => MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const at = (pattern: string, step: number) => pattern.length > 0 && pattern[step % pattern.length] !== '.';

/** steps until the next stroke of a pattern */
function ringing(pattern: string, step: number): number {
  let n = 1;
  while (n < 16 && pattern[(step + n) % 16] === '.') n++;
  return n;
}

/** how hard the guitars are driven into their amplifiers, and the level they come out at */
const DRIVE = 9, GUITAR_LEVEL = 0.12, SOLO_LEVEL = 0.1;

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
  /** the amplifiers of the guitars, left, right and solo: made for the first rock song */
  private amps: AudioNode[] | null = null;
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
    if (st.band) { this.playBand(song, st, st.band, sec, step, t, six); return; }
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

  /** a sixteenth of a rock song: a chord a bar in the chorus, the riff elsewhere, a roll into every new section */
  private playBand(song: Song, st: Style, band: Band, sec: Section, step: number, t: number, six: number): void {
    const bar = Math.floor(step / 16), i = step % 16, R = song.root;
    const chorus = sec.chorus === true, roll = bar % 8 === 7 && i >= 8;
    const pattern = chorus ? band.chorus : band.riff, chord = song.chords[bar % song.chords.length][0];
    const note = R + (chorus ? chord : song.riff[step % 32]);
    if (at(pattern, i)) {
      const muted = pattern[i] === 'm';
      for (const side of [0, 1]) this.guitar(hz(note + 12), t, muted ? six * 0.8 : six * ringing(pattern, i) * 0.95, muted, side);
    }
    if (sec.bass && at(st.bass, i)) this.bass(hz(note), t, six * ringing(st.bass, i) * 0.9, st.bassWave);
    if (sec.lead) {
      const d = song.lead[(bar % 8) * 16 + i];
      if (d >= 0) this.solo(hz(R + 24 + degree(d)), t, six * 2);
    }
    if (bar % 8 === 0 && i === 0) this.noiseHit(t, 'highpass', 4500, 0.2, 1.4, true);
    if (roll) {
      // down the drums, two strokes on each
      this.tom(t, [240, 190, 150, 110][(i - 8) >> 1]);
      if (i % 4 === 0) this.kick(t, false, 0.5);
      return;
    }
    if (at(st.kick, i)) this.kick(t, false, 0.55);
    if (at(st.snare, i)) { this.snare(t, false); this.noiseHit(t, 'highpass', 2500, 0.14, 0.12, true); }
    if (chorus ? i % 4 === 0 : at(st.hat, i)) this.hat(t, chorus ? 0.22 : 0.05, false);
  }

  // ---- instruments ----
  /** an amplifier and its loudspeaker: what goes in is squashed, and comes out without the lowest and the highest */
  private amp(pan: number, level: number): AudioNode {
    const ctx = this.ctx, drive = ctx.createWaveShaper();
    const curve = new Float32Array(1025);
    for (let k = 0; k < curve.length; k++) curve[k] = Math.tanh(DRIVE * (k / 512 - 1));
    drive.curve = curve;
    drive.oversample = '2x';
    const filter = (type: BiquadFilterType, freq: number, gain = 0): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = 0.7; f.gain.value = gain;
      return f;
    };
    const place = ctx.createStereoPanner();
    place.pan.value = pan;
    const out = ctx.createGain();
    out.gain.value = level;
    drive.connect(filter('highpass', 90)).connect(filter('peaking', 1500, 4)).connect(filter('lowpass', 4200)).connect(filter('lowpass', 5200)).connect(place).connect(out);
    out.connect(this.bus);
    if (pan === 0) { out.connect(this.verb); out.connect(this.delay); }
    return drive;
  }

  private ampOf(k: number): AudioNode {
    this.amps ??= [this.amp(-0.75, GUITAR_LEVEL), this.amp(0.75, GUITAR_LEVEL), this.amp(0, SOLO_LEVEL)];
    return this.amps[k];
  }

  /** a power chord (root, fifth, octave) on one of the two guitars, each tuned a hair its own way */
  private guitar(f: number, t: number, len: number, muted: boolean, side: number): void {
    const g = this.env(t, 0.3, 0.003, muted ? len * 0.25 : len * 0.8, muted ? len * 0.6 : Math.min(0.08, len * 0.2));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = muted ? 700 : 3500;
    for (const [ratio, det] of [[1, 0], [1.5, 2], [2, -3]]) this.osc('sawtooth', f * ratio, t, len, det + (side ? 7 : -7)).connect(lp);
    lp.connect(g).connect(this.ampOf(side));
  }

  /** a note of the solo: bent up into its pitch, then shaken */
  private solo(f: number, t: number, len: number): void {
    const o = this.osc('sawtooth', f, t, len * 1.3), shake = this.osc('sine', 6, t, len * 1.3), depth = this.ctx.createGain();
    o.frequency.setValueAtTime(f * 0.945, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.012, t + len);
    shake.connect(depth).connect(o.frequency);
    o.connect(this.env(t, 0.4, 0.004, len * 0.8, len * 0.3)).connect(this.ampOf(2));
  }

  private tom(t: number, f: number): void {
    const o = this.osc('sine', f, t, 0.25);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.2);
    o.connect(this.env(t, 0.4, 0.002, 0.02, 0.2)).connect(this.bus);
    this.noiseHit(t, 'bandpass', 1900, 0.16, 0.08, false);
  }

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
    src.loop = true; // a cymbal rings for longer than the noise lasts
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
