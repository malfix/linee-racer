import { describe, expect, it } from 'vitest';
import { MINOR, seedOf, songFor, STYLES, stylesFor } from '../src/music';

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

  it('patterns are one bar of 16 steps', () => {
    for (const st of Object.values(STYLES)) {
      for (const p of [st.bass, st.kick, st.snare, st.hat, st.stab]) expect([0, 16]).toContain(p.length);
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
