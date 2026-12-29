import { describe, expect, it } from 'vitest';
import type { Mesh } from 'three';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { IdealLine } from '../src/render/idealLine';
import { lineAdvice, nextIdealLine } from '../src/render/idealLineRules';
import { sanitizeSetup } from '../src/menu/safe';
import { DEFAULT_SETUP } from '../src/setup';
import { Track } from '../src/track/track';
import { TRACK_MONZA } from '../src/track/monza';

const track = new Track(TRACK_MONZA);
const car = () => new Car(carById('ferrari-f40').params);

describe('the racing line on the road', () => {
  it('says go, lift or brake by the speed now against the one allowed there', () => {
    expect(lineAdvice(40, 50)).toBe('gas');
    expect(lineAdvice(51, 50)).toBe('alza');
    expect(lineAdvice(60, 50)).toBe('frena');
  });

  it('costs nothing until it is asked for', () => {
    const line = new IdealLine(track);
    line.frame(car(), 0);
    expect(line.object.visible).toBe(false);
    expect(line.object.children).toHaveLength(0);
  });

  it('lies on the asphalt, inside the road, all the way round', () => {
    const line = new IdealLine(track), c = car();
    line.mode = 'intera';
    line.frame(c, 0);
    expect(line.object.visible).toBe(true);
    const pos = (line.object.children[0] as Mesh).geometry.getAttribute('position');
    for (let v = 0; v < pos.count; v += 7) {
      const q = track.closest(pos.getX(v), pos.getZ(v), Math.min(track.samples.length - 1, v >> 1));
      expect(Math.abs(q.lateral)).toBeLessThan(track.halfWidth(q.index));
      expect(Math.abs(pos.getY(v) - track.heightAt(pos.getX(v), pos.getZ(v), [q.index], track.samples[q.index].y))).toBeLessThan(0.03);
    }
  });

  it('the place to brake moves back with the speed: a car at 280 km/h is told before one at 200', () => {
    const line = new IdealLine(track), c = car();
    const n = track.samples.length;
    // from the fastest point of the lap on: where a car that arrives there at this speed is told to brake
    const top = track.samples.reduce((best, _, i) => (line.allowed(c, i) > line.allowed(c, best) ? i : best), 0);
    const brakeAt = (kmh: number) => track.samples.findIndex((_, k) => lineAdvice(kmh / 3.6, line.allowed(c, (top + k) % n)) === 'frena');
    expect(brakeAt(280)).toBeGreaterThan(-1);
    expect(brakeAt(280)).toBeLessThan(brakeAt(200));
  });

  it('is off for a player who never chose, and a damaged choice is off too', () => {
    expect(DEFAULT_SETUP.idealLine).toBe('off');
    expect(sanitizeSetup({ idealLine: 'x' }).idealLine).toBe('off');
    expect(nextIdealLine('intera')).toBe('off');
    expect(nextIdealLine('off', -1)).toBe('intera');
  });
});
