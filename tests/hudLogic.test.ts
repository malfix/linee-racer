import { describe, expect, it } from 'vitest';
import {
  ControlsCard, countdownStep, decimate, hudScale, mapMarks, replayCaption, SteerGrab, StuckWatch, TouchModeSwitch, TyreAlert,
} from '../src/hudLogic';
import { translateText } from '../src/i18n';

describe('HUD size factor', () => {
  it('laptops keep the drawn size, big monitors grow, within bounds', () => {
    expect(hudScale(720)).toBe(1);
    expect(hudScale(900)).toBe(1);
    expect(hudScale(1080)).toBeCloseTo(1.2);
    expect(hudScale(1440)).toBeCloseTo(1.6);
    expect(hudScale(4000)).toBe(2.2);
    expect(hudScale(NaN)).toBe(1);
  });
});

describe('tyre block as an alert', () => {
  it('stays off while every tyre is in its window', () => {
    const a = new TyreAlert();
    for (let t = 0; t < 60000; t += 1000) expect(a.update(['ok', 'ok', 'ok', 'ok'], t)).toBe(false);
  });

  it('shows for 6 s when a tyre changes level, then goes away (warn is not sticky)', () => {
    const a = new TyreAlert();
    a.update(['ok', 'ok', 'ok', 'ok'], 0);
    expect(a.update(['warn', 'ok', 'ok', 'ok'], 1000)).toBe(true);
    expect(a.update(['warn', 'ok', 'ok', 'ok'], 6900)).toBe(true);
    expect(a.update(['warn', 'ok', 'ok', 'ok'], 7100)).toBe(false);
    // back in the window: said once more, then quiet
    expect(a.update(['ok', 'ok', 'ok', 'ok'], 8000)).toBe(true);
    expect(a.update(['ok', 'ok', 'ok', 'ok'], 14100)).toBe(false);
  });

  it('a tyre far out of its window keeps the block on screen', () => {
    const a = new TyreAlert();
    a.update(['ok', 'ok', 'ok', 'ok'], 0);
    for (let t = 1000; t < 60000; t += 1000) expect(a.update(['ok', 'bad', 'ok', 'ok'], t)).toBe(true);
  });

  it('tyres that start out of the window are announced', () => {
    const a = new TyreAlert();
    expect(a.update(['warn', 'warn', 'warn', 'warn'], 0)).toBe(true);
    expect(a.update(['warn', 'warn', 'warn', 'warn'], 6001)).toBe(false);
  });
});

describe('race start', () => {
  it('recognises the countdown among the flash messages', () => {
    expect(countdownStep('3')).toEqual({ label: '3', go: false });
    expect(countdownStep('1')).toEqual({ label: '1', go: false });
    expect(countdownStep('via!')).toEqual({ label: 'VIA!', go: true });
    expect(countdownStep('')).toBeNull();
    expect(countdownStep('giro 2 / 5')).toBeNull();
    expect(countdownStep('S1  23.45')).toBeNull();
    expect(countdownStep('TC on')).toBeNull();
  });
});

describe('replay caption', () => {
  const raw = 'REPLAY  0:01.4  16 KM/H  INSEGUIMENTO\nC CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI';

  it('two lines with keys, the status alone on touch', () => {
    const it2 = replayCaption(raw, false, (s) => s).split('\n');
    expect(it2).toHaveLength(2);
    expect(it2[0]).toBe('REPLAY  0:01.4  16 KM/H  INSEGUIMENTO');
    expect(it2[1]).toBe('C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI');
    expect(replayCaption(raw, true, (s) => s)).toBe('REPLAY  0:01.4  16 KM/H  INSEGUIMENTO');
  });

  it('is fully English in English', () => {
    const en = replayCaption(raw, false, translateText);
    expect(en).toBe('REPLAY  0:01.4  16 KM/H  CHASE\nC CAMERA · SPACE PAUSE · ◀ ▶ FAST · ESC EXIT');
  });
});

describe('texts added to the HUD have their English', () => {
  it.each([
    ['R / BACK · RIMETTI IN PISTA', 'R / BACK · BACK ON TRACK'],
    ['II · RIMETTI IN PISTA', 'II · BACK ON TRACK'],
    ['IL GIRO PARTE AL TRAGUARDO', 'THE LAP STARTS AT THE LINE'],
    ['H · MOSTRA / NASCONDI', 'H · SHOW / HIDE'],
    ['RUOTA IL TELEFONO', 'ROTATE THE PHONE'],
    ['VIA!', 'GO!'],
  ])('%s', (itx, en) => expect(translateText(itx)).toBe(en));
});

describe('"back on track" hint', () => {
  const run = (w: StuckWatch, speed: number, seconds: number, x = 0): boolean => {
    let on = false;
    for (let t = 0; t < seconds; t += 1 / 60) on = w.update(speed, x, 0, 1 / 60);
    return on;
  };

  it('not on the grid, not while driving, only once the car has stood still for 3 s', () => {
    const w = new StuckWatch();
    expect(run(w, 0, 10)).toBe(false); // countdown: never driven
    w.update(30, 0, 0, 1 / 60);
    expect(run(w, 0, 2.5)).toBe(false);
    expect(run(w, 0, 1)).toBe(true);
    expect(run(w, 2, 0.1)).toBe(false); // moving again
  });

  it('a restart (the car jumps to the grid) is not a stuck car', () => {
    const w = new StuckWatch();
    w.update(30, 0, 0, 1 / 60);
    expect(run(w, 0, 4)).toBe(true);
    expect(run(w, 0, 10, 500)).toBe(false);
  });
});

describe('controls card', () => {
  it('first sessions: up until 4 s after the car moves', () => {
    const c = new ControlsCard(0);
    expect(c.visible).toBe(true);
    for (let i = 0; i < 600; i++) c.update(0, 1 / 60); // waiting on the grid
    expect(c.visible).toBe(true);
    for (let i = 0; i < 60 * 3.9; i++) c.update(20, 1 / 60);
    expect(c.visible).toBe(true);
    for (let i = 0; i < 12; i++) c.update(20, 1 / 60);
    expect(c.visible).toBe(false);
  });

  it('from the fourth session only on demand, and the same call puts it away', () => {
    const c = new ControlsCard(3);
    expect(c.visible).toBe(false);
    c.toggle(5);
    expect(c.update(40, 1)).toBe(true);
    c.toggle();
    expect(c.visible).toBe(false);
    c.toggle(5);
    for (let i = 0; i < 6; i++) c.update(40, 1);
    expect(c.visible).toBe(false);
  });
});

describe('touch controls on / off', () => {
  it('a second of keys or gamepad puts them away, a touch brings them back', () => {
    const m = new TouchModeSwitch(false);
    expect(m.touched()).toBe(true);
    for (let i = 0; i < 50; i++) expect(m.drive('tastiera', 1 / 60)).toBe(true);
    for (let i = 0; i < 12; i++) m.drive('gamepad', 1 / 60);
    expect(m.on).toBe(false);
    expect(m.touched()).toBe(true);
  });

  it('fingers on the pedals keep them, and so does no input at all', () => {
    const m = new TouchModeSwitch(true);
    for (let i = 0; i < 600; i++) m.drive(null, 1 / 60);
    expect(m.on).toBe(true);
    for (let i = 0; i < 50; i++) m.drive('tastiera', 1 / 60);
    m.drive('touch', 1 / 60); // the count starts over
    for (let i = 0; i < 50; i++) m.drive('tastiera', 1 / 60);
    expect(m.on).toBe(true);
  });
});

describe('steering thumb', () => {
  it('a second finger in the zone does not take the steering', () => {
    const g = new SteerGrab();
    expect(g.down(1, 100)).toBe(true);
    expect(g.move(1, 160)).toBe(60);
    expect(g.down(2, 300)).toBe(false); // palm
    expect(g.move(2, 400)).toBeNull();
    expect(g.move(1, 40)).toBe(-60); // still relative to the first landing
    expect(g.up(2)).toBe(false);
    expect(g.active).toBe(true);
    expect(g.up(1)).toBe(true);
    expect(g.active).toBe(false);
    expect(g.down(2, 300)).toBe(true);
  });
});

describe('minimap', () => {
  it('marks keep their length on screen whatever the scale of the track', () => {
    const [sector] = mapMarks([{ x: 50, y: 50, nx: 0.02, ny: 0, start: false }]);
    expect(Math.hypot(sector[2] - sector[0], sector[3] - sector[1])).toBeCloseTo(10);
    const start = mapMarks([{ x: 50, y: 50, nx: 0, ny: 300, start: true }]);
    expect(start).toHaveLength(2); // double tick, longer
    for (const m of start) expect(Math.hypot(m[2] - m[0], m[3] - m[1])).toBeCloseTo(14);
    expect(Math.abs(start[0][0] - start[1][0])).toBeCloseTo(3.2);
  });

  it('the outline drops the points packed under half a pixel and keeps its shape', () => {
    const pts: [number, number][] = Array.from({ length: 2000 }, (_, i) => [i * 0.05, 0]);
    const out = decimate(pts, 0.5);
    expect(out.length).toBeLessThan(220);
    expect(out[0]).toEqual([0, 0]);
    expect(out[out.length - 1][0]).toBeGreaterThan(99);
  });
});
