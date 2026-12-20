import { describe, expect, it } from 'vitest';
import { enNumber, translateText } from '../src/i18n';
import { UI_EN } from '../src/i18n/uiEn';
import { CARS_EN } from '../src/i18n/carsEn';
import { CARS } from '../src/cars';
import { CIRCUITS } from '../src/track/circuits';
import { DRIVERS } from '../src/drivers';
import { TRACKS } from '../src/tracks';

const NUM = /\d+(?:[.,:]\d+)*/g;

describe('English interface', () => {
  it('numbers keep their order and count in every entry', () => {
    for (const [itx, en] of UI_EN) {
      const a = (itx.match(NUM) ?? []).length + (itx.match(/\{n\}/g) ?? []).length;
      const b = (en.match(NUM) ?? []).length + (en.match(/\{n\}/g) ?? []).length;
      expect(b, itx).toBe(a);
      expect((en.match(/\{x\}/g) ?? []).length, itx).toBe((itx.match(/\{x\}/g) ?? []).length);
    }
  });

  it('numbers become English', () => {
    expect(enNumber('4,0')).toBe('4.0');
    expect(enNumber('19.000')).toBe('19,000');
    expect(enNumber('1:23.456')).toBe('1:23.456');
    expect(translateText('GIRO 2 / 5')).toBe('LAP 2 / 5');
    expect(translateText('REPLAY ULTIMI 60 S')).toBe('REPLAY LAST 60 S');
  });

  it('templates, case, separators, spec words', () => {
    expect(translateText('NUOVA AUTO SBLOCCATA SU QUESTA PISTA: FERRARI F40')).toBe('NEW CAR UNLOCKED ON THIS TRACK: FERRARI F40');
    expect(translateText('BLOCCATA · completa un giro di SPA con FERRARI F40')).toBe('LOCKED · complete a lap of SPA with FERRARI F40');
    expect(translateText('1987 · motore centrale · trazione posteriore')).toBe('1987 · mid engine · rear-wheel drive');
    expect(translateText('V8 2,9 BITURBO')).toBe('V8 2.9 TWIN-TURBO');
    expect(translateText('  PAUSA ')).toBe('  PAUSE ');
    expect(translateText('Ferrari F40')).toBe('Ferrari F40');
    expect(translateText('⚠ PISTA MOLTO CORTA')).toBe('⚠ VERY SHORT TRACK');
  });

  it('every car, track and driver has its English text', () => {
    for (const c of CARS) expect(CARS_EN[c.id], c.id).toBeDefined();
    for (const c of CIRCUITS) {
      expect(translateText(c.description), c.key).not.toBe(c.description);
    }
    for (const t of TRACKS) expect(translateText(t.description), t.key).not.toBe(t.description);
    for (const d of DRIVERS) {
      for (const tr of d.traits) {
        expect(translateText(tr.name), tr.name).not.toBe(tr.name);
        expect(translateText(tr.desc), tr.desc).not.toBe(tr.desc);
      }
      expect(translateText(d.bonus.desc), d.bonus.desc).not.toBe(d.bonus.desc);
      expect(translateText(d.bonus.label), d.bonus.label).not.toBe(d.bonus.label);
    }
  });
});
