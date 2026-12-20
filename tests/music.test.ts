import { describe, expect, it } from 'vitest';
import { MINOR, seedOf, songFor } from '../src/music';

describe('composed music', () => {
  it('the same track always gets the same song, different tracks different ones', () => {
    expect(songFor(seedOf('monza'), 'gara')).toEqual(songFor(seedOf('monza'), 'gara'));
    const songs = ['monza', 'monaco', 'spa', 'suzuka', 'interlagos'].map((k) => JSON.stringify(songFor(seedOf(k), 'gara')));
    expect(new Set(songs).size).toBe(songs.length);
  });

  it('race songs are upbeat, the menu calmer and without drums', () => {
    for (let s = 1; s < 40; s++) {
      const race = songFor(s, 'gara'), menu = songFor(s, 'menu');
      expect(race.bpm).toBeGreaterThanOrEqual(100);
      expect(race.bpm).toBeLessThanOrEqual(116);
      expect(menu.bpm).toBeLessThan(100);
      expect(menu.form.some((x) => x.kick || x.snare)).toBe(false);
      expect(race.form.some((x) => x.kick && x.snare)).toBe(true);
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
