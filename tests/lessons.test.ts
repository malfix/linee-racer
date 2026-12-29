import { describe, expect, it } from 'vitest';
import { LESSONS, lessonById, lessonSession, limitOf, loadLessons, medalOf, recordLesson } from '../src/lessons';
import { carInfo } from '../src/carIndex';
import { Track } from '../src/track/track';
import { trackByKey, TRACKS } from '../src/tracks';
import { driveLesson } from './helpers/lessonRun';
import { memoryStore } from './helpers/racePage';

describe('the driving lessons', () => {
  it('each on a stretch of a real circuit that does not cross the start line, in a car there is, with its words on the way', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(TRACKS.some((t) => t.key === l.track), l.id).toBe(true);
      expect(carInfo(l.car), l.id).toBeTruthy();
      expect(l.from).toBeGreaterThan(20);
      expect(l.to).toBeGreaterThan(l.from + 200);
      expect(l.to).toBeLessThan(new Track(trackByKey(l.track).data).length - 20);
      for (const [at] of l.tips) expect(at).toBeLessThan(l.to - l.from);
    }
  });

  it('the reference times are the autopilot\'s; gold is within reach of a good driver, bronze of a slow one', () => {
    for (const l of LESSONS.filter((x) => x.goal !== 'sorpasso')) {
      const best = driveLesson(l), slow = driveLesson(l, { share: l.rain ? 0.6 : 0.55 });
      expect('time' in best ? Math.abs(best.time / l.ref - 1) : best.why, l.id).toBeLessThan(0.02);
      expect('time' in best && medalOf(l, best.time), l.id).toBe('oro');
      expect('time' in slow && medalOf(l, slow.time), l.id).toBe('bronzo');
    }
  }, 180_000);

  it('braking late goes past the box', () => {
    expect(driveLesson(lessonById('frenata')!, { late: 25 })).toEqual({ why: 'oltre' });
  }, 60_000);

  it('the car ahead is passed only by using its slipstream: not from beside it all the way, nor waiting too long', () => {
    const l = lessonById('scia')!;
    for (const passAt of [350, 500]) {
      const end = driveLesson(l, { passAt });
      expect('time' in end && Math.abs(end.time / l.ref - 1), String(passAt)).toBeLessThan(0.02);
    }
    expect(driveLesson(l, { passAt: 0 })).toEqual({ why: 'dietro' });
    expect(driveLesson(l, { passAt: 9999 })).toEqual({ why: 'dietro' });
  }, 180_000);

  it('medals by time, and the best one kept', () => {
    const l = LESSONS[1], store = memoryStore();
    expect(medalOf(l, undefined)).toBeNull();
    expect(medalOf(l, limitOf(l, 'argento'))).toBe('argento');
    expect(medalOf(l, limitOf(l, 'bronzo') + 0.01)).toBeNull();
    expect(recordLesson(l.id, 30, store)).toEqual({ best: true, saved: true });
    expect(recordLesson(l.id, 31, store)).toEqual({ best: false, saved: true });
    expect(recordLesson(l.id, 29, store).best).toBe(true);
    expect(loadLessons(store)).toEqual({ [l.id]: 29 });
    store.setItem('linee-racer:lezioni', '{"frenata":"x","ritmo":-1,"boh":3}');
    expect(loadLessons(store)).toEqual({});
  });

  it('the address says which, the lesson says the rest', () => {
    const q = new URLSearchParams('lezione=bagnato&pista=monaco&auto=mini-cooper-s&gara=5&campionato=2&pilota=soeb');
    expect(lessonSession(q)?.id).toBe('bagnato');
    expect(Object.fromEntries(q)).toEqual({ lezione: 'bagnato', pista: 'spielberg', auto: 'bmw-m3-e30', pilota: 'soeb', s: '950', meteo: 'pioggia', ora: 'giorno' });
    expect(lessonSession(new URLSearchParams('lezione=boh'))).toBeNull();
    expect(lessonSession(new URLSearchParams('lezione=scia&demo'))).toBeNull();
  });
});
