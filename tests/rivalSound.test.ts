import { describe, expect, it } from 'vitest';
import { airCutoff, distanceGain, dopplerRatio, RIVAL, rivalMix, SOUND_SPEED, VoiceAllocator, type Listener, type Mover } from '../src/rivalSound';

/** heading 0: forward is +z, right is −x */
const me = (over: Partial<Listener> = {}): Listener => ({ x: 0, z: 0, vx: 0, vz: 0, heading: 0, ...over });
const at = (x: number, z: number, vx = 0, vz = 0): Mover => ({ x, z, vx, vz });
const cents = (ratio: number) => 1200 * Math.log2(ratio);

describe('a rival heard from the player\'s seat', () => {
  it('level: full up to the reference distance, halves when the distance doubles, silent beyond the range', () => {
    expect(distanceGain(0)).toBe(RIVAL.level);
    expect(distanceGain(RIVAL.ref)).toBe(RIVAL.level);
    expect(distanceGain(20) / distanceGain(10)).toBeCloseTo(0.5, 6);
    expect(distanceGain(RIVAL.range)).toBe(0);
    expect(distanceGain(1e6)).toBe(0);
    expect(distanceGain(NaN)).toBe(0);
  });

  it('level never rises with distance and never jumps: no car pops in or out', () => {
    let prev = distanceGain(0);
    for (let d = 0.5; d <= RIVAL.range + 5; d += 0.5) {
      const g = distanceGain(d);
      expect(g).toBeLessThanOrEqual(prev);
      expect(prev - g).toBeLessThan(0.06); // per half metre
      prev = g;
    }
    expect(distanceGain(RIVAL.range - 0.5)).toBeLessThan(0.001);
  });

  it('a rival alongside stays under the player\'s own engine', () => {
    expect(RIVAL.level).toBeLessThanOrEqual(0.6);
    expect(RIVAL.level).toBeGreaterThanOrEqual(0.3);
  });

  it('pan follows the side: right of the nose is right, whatever the heading', () => {
    expect(rivalMix(me(), at(-10, 0)).pan).toBeCloseTo(RIVAL.panWidth, 6); // heading 0: right is −x
    expect(rivalMix(me(), at(10, 0)).pan).toBeCloseTo(-RIVAL.panWidth, 6);
    expect(rivalMix(me(), at(0, 30)).pan).toBeCloseTo(0, 6); // dead ahead
    expect(rivalMix(me(), at(0, -30)).pan).toBeCloseTo(0, 6); // dead behind
    // heading 90° (forward = +x): right is +z
    expect(rivalMix(me({ heading: Math.PI / 2 }), at(0, 12)).pan).toBeGreaterThan(0.8);
    expect(rivalMix(me({ heading: Math.PI / 2 }), at(0, -12)).pan).toBeLessThan(-0.8);
    // matches the physics: left = (cos h, −sin h), so right is its opposite
    const h = 0.7;
    expect(rivalMix(me({ heading: h }), at(-Math.cos(h) * 20, Math.sin(h) * 20)).pan).toBeCloseTo(RIVAL.panWidth, 6);
  });

  it('pan narrows when the cars overlap and is never fully one-sided', () => {
    expect(Math.abs(rivalMix(me(), at(-1, 0)).pan)).toBeLessThan(0.3);
    for (const [x, z] of [[-3, 0], [-50, 2], [4, -4], [0.01, 0]]) expect(Math.abs(rivalMix(me(), at(x, z)).pan)).toBeLessThanOrEqual(RIVAL.panWidth);
    expect(rivalMix(me(), at(0, 0)).pan).toBeCloseTo(0, 9);
    expect(rivalMix(me(), at(0, 0)).doppler).toBe(1);
  });

  it('Doppler: higher when closing, lower when parting, nothing at the same speed', () => {
    // both at 60 m/s, one behind the other: no shift
    expect(rivalMix(me({ vz: 60 }), at(0, 30, 0, 60)).doppler).toBeCloseTo(1, 9);
    // a rival 20 m/s faster coming from behind: the source approaches, the listener runs away from it
    const coming = rivalMix(me({ vz: 50 }), at(0, -40, 0, 70)).doppler;
    expect(coming).toBeGreaterThan(1);
    expect(coming).toBeCloseTo((SOUND_SPEED - 50) / (SOUND_SPEED - 70), 9);
    // once past, it pulls away: lower
    const going = rivalMix(me({ vz: 50 }), at(0, 40, 0, 70)).doppler;
    expect(going).toBeLessThan(1);
    expect(going).toBeCloseTo((SOUND_SPEED + 50) / (SOUND_SPEED + 70), 9);
    // a pass with 20 m/s of difference drops the pitch by about two semitones
    expect(cents(coming / going)).toBeGreaterThan(150);
    expect(cents(coming / going)).toBeLessThan(260);
    // sideways motion does not shift
    expect(rivalMix(me(), at(0, 40, 30, 0)).doppler).toBeCloseTo(1, 9);
  });

  it('Doppler is clamped: a head-on meeting does not send the revs to the moon', () => {
    expect(dopplerRatio(90, 90)).toBe(RIVAL.dopplerMax);
    expect(dopplerRatio(-90, -90)).toBe(RIVAL.dopplerMin);
    expect(dopplerRatio(0, 400)).toBe(RIVAL.dopplerMax); // supersonic closing: no division by zero
    expect(dopplerRatio(0, 0)).toBe(1);
  });

  it('the air dulls a distant car', () => {
    expect(airCutoff(0)).toBeGreaterThan(15000);
    expect(airCutoff(100)).toBeLessThan(5000);
    expect(airCutoff(100)).toBeGreaterThan(1500);
    expect(airCutoff(50)).toBeLessThan(airCutoff(10));
  });

  it('writes into the object it is given (no garbage per frame)', () => {
    const out = { dist: 0, gain: 0, pan: 0, doppler: 1, cutoff: 0 };
    expect(rivalMix(me(), at(-10, 0), out)).toBe(out);
    expect(out.dist).toBe(10);
    expect(out.gain).toBeCloseTo(RIVAL.level / 2, 6);
  });
});

describe('which rivals get a voice', () => {
  it('the nearest ones, as many as there are voices', () => {
    const a = new VoiceAllocator(3);
    const slots = a.assign([80, 12, 300, 40, 25, 60]);
    expect([...slots].sort()).toEqual([1, 3, 4]);
  });

  it('a car out of range gets no voice, and gives it back when it leaves', () => {
    const a = new VoiceAllocator(3);
    expect([...a.assign([20, RIVAL.range + 1, Infinity])]).toEqual([0, -1, -1]);
    expect([...a.assign([RIVAL.range + 5, 30, NaN])]).toEqual([1, -1, -1]);
    expect([...a.assign([])]).toEqual([-1, -1, -1]);
  });

  it('a voice stays on its car while the car is in range: a field of three never changes voices', () => {
    const a = new VoiceAllocator(3);
    const first = [...a.assign([30, 10, 20])];
    for (let i = 0; i < 200; i++) {
      const d = [30 + 25 * Math.sin(i / 7), 10 + 9 * Math.cos(i / 5), 20 + 15 * Math.sin(i / 3)];
      expect([...a.assign(d)]).toEqual(first);
    }
  });

  it('two cars trading places at the edge do not make the voice jump between them', () => {
    const a = new VoiceAllocator(2);
    a.assign([10, 50, 51]);
    let changes = 0, prev = [...a.slots];
    for (let i = 0; i < 400; i++) {
      // cars 1 and 2 swap who is nearer every few frames, by a metre or two
      const now = [...a.assign([10, 50 + 2 * Math.sin(i / 3), 50 - 2 * Math.sin(i / 3)])];
      if (now.join() !== prev.join()) changes++;
      prev = now;
    }
    expect(changes).toBe(0);
    expect(prev).toEqual([0, 1]);
  });

  it('a clearly closer car does take the farthest voice, once', () => {
    const a = new VoiceAllocator(2);
    a.assign([10, 50, 120]);
    let changes = 0, prev = [...a.slots];
    for (let d = 120; d >= 5; d -= 1) {
      const now = [...a.assign([10, 50, d])];
      if (now.join() !== prev.join()) { changes++; expect(d).toBeLessThan(50 * RIVAL.steal); }
      prev = now;
    }
    expect(changes).toBe(1);
    expect(prev).toEqual([0, 2]); // the near car kept its voice; the far one was replaced
  });

  it('no car is ever played by two voices, and clear() frees them all', () => {
    const a = new VoiceAllocator(3);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      const slots = a.assign(Array.from({ length: 6 }, () => rnd() * 200)).filter((r) => r >= 0);
      expect(new Set(slots).size).toBe(slots.length);
    }
    a.clear();
    expect([...a.slots]).toEqual([-1, -1, -1]);
  });
});
