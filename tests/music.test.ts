import { describe, expect, it } from 'vitest';
import { MINOR, Music, musicGain, seedOf, songFor, STYLES, stylesFor } from '../src/music';

describe('composed music', () => {
  it('the same track always gets the same song, different tracks different ones', () => {
    expect(songFor(seedOf('monza'), 'gara')).toEqual(songFor(seedOf('monza'), 'gara'));
    const songs = ['monza', 'monaco', 'spa', 'suzuka', 'interlagos'].map((k) => JSON.stringify(songFor(seedOf(k), 'gara')));
    expect(new Set(songs).size).toBe(songs.length);
  });

  it('races get the rhythmic styles, the menus the calm ones; every style shows up', () => {
    const race = new Set<string>(), menu = new Set<string>();
    for (let s = 1; s < 400; s++) {
      const r = songFor(s, 'gara'), m = songFor(s, 'menu');
      race.add(r.style); menu.add(m.style);
      const rs = STYLES[r.style], ms = STYLES[m.style];
      expect(rs.mood).toBe('gara');
      expect(ms.mood).toBe('menu');
      expect(r.bpm).toBeGreaterThanOrEqual(110); // driving: rhythmic
      expect(rs.kick.length).toBeGreaterThan(0);
      expect(m.bpm).toBeLessThan(100); // menus: calm
      expect(ms.snare).toBe(''); // no backbeat in the menus
      expect(r.bpm).toBeGreaterThanOrEqual(rs.bpm[0]);
      expect(r.bpm).toBeLessThanOrEqual(rs.bpm[1]);
    }
    expect(race.size).toBe(stylesFor('gara').length);
    expect(menu.size).toBe(stylesFor('menu').length);
  });

  it('the arcade style gets rock: quick, on its own styles, guitars and drums from the first bar to the last', () => {
    const heard = new Set<string>();
    for (let s = 1; s < 200; s++) {
      const song = songFor(s, 'arcade'), st = STYLES[song.style];
      heard.add(song.style);
      expect(st.band).toBeDefined();
      expect(song.bpm).toBeGreaterThanOrEqual(126);
      expect(song.form.every((sec) => sec.drums && sec.bass)).toBe(true);
      expect(song.form.some((sec) => sec.chorus)).toBe(true);
      expect(song.riff).toHaveLength(32);
      // the riff and the solo are in the key
      for (const n of song.riff) expect(MINOR).toContain(n % 12);
      expect(song.lead).toHaveLength(128);
      expect(song.lead.filter((d) => d >= 0).length).toBeGreaterThan(50);
    }
    expect(heard.size).toBe(3);
    for (const k of stylesFor('gara').concat(stylesFor('menu'))) expect(STYLES[k].band, k).toBeUndefined();
  });

  it('patterns are one bar of 16 steps', () => {
    for (const st of Object.values(STYLES)) {
      for (const p of [st.bass, st.kick, st.snare, st.hat, st.stab, st.band?.riff ?? '', st.band?.chorus ?? '']) expect([0, 16]).toContain(p.length);
    }
  });

  it('four chords from the minor key, a lead of 8 bars on the scale', () => {
    const scale = new Set(MINOR.map((n) => n % 12));
    for (let s = 1; s < 40; s++) {
      const song = songFor(s, 'gara');
      expect(song.chords).toHaveLength(4);
      for (const ch of song.chords) for (const n of ch) expect(scale.has(((n % 12) + 12) % 12), `${n}`).toBe(true);
      expect(song.lead).toHaveLength(128);
      expect(song.lead.filter((d) => d >= 0).length).toBeGreaterThan(20);
    }
  });
});

/** a stand-in AudioContext: every node accepts anything; counts the nodes created */
function fakeContext(): { ctx: AudioContext; created: () => number; clock: (t: number) => void } {
  let created = 0, now = 0;
  const node = (): unknown => new Proxy(() => undefined, {
    get: (_t, k) => (k === 'connect' ? (to: unknown) => to : k === 'value' ? 0 : node()),
    set: () => true,
    apply: () => node(),
  });
  const ctx = new Proxy({}, {
    get: (_t, k) => {
      if (k === 'sampleRate') return 100;
      if (k === 'currentTime') return now;
      if (k === 'state') return 'running';
      if (k === 'destination') return node();
      if (k === 'createBuffer') return (_ch: number, len: number) => ({ getChannelData: () => new Float32Array(len) });
      return () => { created++; return node(); };
    },
  });
  return { ctx: ctx as AudioContext, created: () => created, clock: (t) => { now = t; } };
}

describe('music player', () => {
  it('the slider is a squared law and 0 is silence', () => {
    expect(musicGain(0)).toBe(0);
    expect(musicGain(10) / musicGain(5)).toBeCloseTo(4, 9);
    expect(musicGain(99)).toBe(musicGain(10));
  });

  it('with MUSICA at 0 or the game muted nothing is composed; it starts when the slider leaves 0', async () => {
    const { ctx, created, clock } = fakeContext();
    const music = new Music(ctx);
    try {
      music.setVolume(0);
      music.play(seedOf('monza'), 'gara');
      expect(music.playing).toBe(false);
      expect(music.current).not.toBe(''); // the song is chosen, only not played
      const idle = created();
      clock(1);
      await new Promise((r) => setTimeout(r, 80));
      expect(created()).toBe(idle);
      music.setVolume(5);
      expect(music.playing).toBe(true);
      clock(2);
      await new Promise((r) => setTimeout(r, 80));
      expect(created()).toBeGreaterThan(idle);
      music.setMuted(true);
      expect(music.playing).toBe(false);
      music.setMuted(false);
      expect(music.playing).toBe(true);
      // changing song while silent does not start it
      music.setVolume(0);
      music.next();
      expect(music.playing).toBe(false);
    } finally {
      music.stop();
    }
    expect(music.playing).toBe(false);
  });
});
