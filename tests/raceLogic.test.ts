import { describe, expect, it } from 'vitest';
import { parseRaceConfig } from '../src/race/config';
import { classify, type Runner } from '../src/race/results';
import { FlashQueue } from '../src/race/flashQueue';
import { Held, OFF_TRACK_HOLD, againstTrack, ghostOpacity, wheelsOff } from '../src/race/trackLimits';
import { freshField } from '../src/race/fieldReset';
import { translateText } from '../src/i18n';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { carById } from '../src/realCars/catalogue';
import { COUNTDOWN, RaceField } from '../src/opponents';
import { Autopilot } from '../src/ai/autopilot';
import { driverById } from '../src/drivers';
import { trackByKey } from '../src/tracks';

describe('URL parameters of a session', () => {
  const setup = { camera: 1, difficulty: 'medio' };
  const env = { trackLength: 5000, cameras: 4 };
  const cfg = (q: string, s = setup) => parseRaceConfig(new URLSearchParams(q), s, env);

  it('valid values pass', () => {
    expect(cfg('gara=3&s=300&cam=2&difficolta=difficile')).toEqual({ raceLaps: 3, startS: 300, camera: 2, difficulty: 'difficile', quality: 'auto' });
    expect(cfg('')).toEqual({ raceLaps: 0, startS: null, camera: 1, difficulty: 'medio', quality: 'auto' });
    expect(cfg('difficolta=esperto').difficulty).toBe('esperto');
    expect(cfg('difficolta=impossibile').difficulty).toBe('medio');
  });

  it.each([
    ['gara=0.5', { raceLaps: 0 }],
    ['gara=abc', { raceLaps: 0 }],
    ['gara=-2', { raceLaps: 0 }],
    ['gara=100000', { raceLaps: 99 }],
    ['gara=', { raceLaps: 0 }],
    ['s=abc', { startS: null }],
    ['s=Infinity', { startS: null }],
    ['s=-40', { startS: 4960 }],
    ['s=12000', { startS: 2000 }],
    ['cam=abc', { camera: 1 }],
    ['cam=-1', { camera: 1 }],
    ['cam=1.5', { camera: 1 }],
    ['cam=6', { camera: 2 }],
    ['difficolta=<img src=x onerror=alert(1)>', { difficulty: 'medio' }],
    ['difficolta=toString', { difficulty: 'medio' }],
    ['difficolta=FACILE', { difficulty: 'medio' }],
  ])('%s is not taken as it is', (q, want) => {
    expect(cfg(q)).toMatchObject(want);
  });

  it('a damaged setup does not get through either', () => {
    expect(cfg('', { camera: Number.NaN, difficulty: '<b>' })).toMatchObject({ camera: 0, difficulty: 'facile' });
  });
});

describe('race results', () => {
  const L = 4000;
  const car = (name: string, o: Partial<Runner>): Runner & { name: string } => ({ name, laps: 0, s: 0, crossedStart: true, finished: null, best: null, ...o });

  it('finishers: the winner has a time, the others a gap; the fastest lap is marked', () => {
    const rows = classify([
      car('me', { laps: 3, finished: 303.214, best: 99.9 }),
      car('a', { laps: 3, finished: 300, best: 98.5 }),
      car('b', { laps: 3, finished: 310.5, best: 101 }),
    ], { totalLaps: 3, length: L, t: 311 });
    expect(rows.map((r) => [r.pos, r.racer.name, r.time, r.running])).toEqual([
      [1, 'a', '5:00.000', false],
      [2, 'me', '+3.214', false],
      [3, 'b', '+10.500', false],
    ]);
    expect(rows.map((r) => r.fastest)).toEqual([true, false, false]);
    expect(rows[0].best).toBe('1:38.500');
  });

  it('cars still racing are classified behind the finishers, with an estimated gap or the laps down', () => {
    const rows = classify([
      car('slow', { laps: 1, s: 1000, best: 140 }), // 7000 m to go: a lap down
      car('me', { laps: 3, finished: 300, best: 99 }),
      car('close', { laps: 2, s: 3600, best: 101 }), // 400 m from the flag
      car('grid', { crossedStart: false, s: L - 20 }), // never left the grid
    ], { totalLaps: 3, length: L, t: 303 });
    expect(rows.map((r) => r.racer.name)).toEqual(['me', 'close', 'slow', 'grid']);
    expect(rows[0].time).toBe('5:00.000');
    // 11600 m in 303 s: 400 m more take 10.4 s: 13.4 s behind the winner
    expect(rows[1].time).toBe('~+13.4');
    expect(rows[1].running).toBe(true);
    expect(rows[2].time).toBe('+1 GIRO');
    expect(rows[3].time).toBe('+3 GIRI');
    expect(rows[3].best).toBe('—');
  });

  it('before anybody finishes there are no gaps to give', () => {
    const rows = classify([car('a', { laps: 1, s: 10 }), car('b', { laps: 1, s: 500 })], { totalLaps: 3, length: L, t: 100 });
    expect(rows.map((r) => [r.racer.name, r.time])).toEqual([['b', 'IN GARA'], ['a', 'IN GARA']]);
  });
});

describe('restarting a race', () => {
  it('everybody is back on the grid with the countdown to run, same drivers, and nothing of the old race is left', () => {
    const track = new Track(TRACK_ANELLO);
    const car = new Car(carById('ferrari-f2004').params);
    const sim = new Sim(car, track);
    const ids = ['arost', 'soeb', 'lamilton'];
    const first = new RaceField(track, { car, sim, entry: carById('ferrari-f2004'), driver: driverById('nauda') }, 3, 2, ids.map(driverById), 'medio');
    first.racers.slice(1).forEach((r, k) => { r.color = 0x100 + k; });
    const gridOf = (f: RaceField) => f.racers.map((r) => [r.car.x, r.car.z, r.car.heading]);
    const grid0 = gridOf(first);

    // race for 25 s: the player drives too, far enough to pass half the lap
    const pilot = new Autopilot(track);
    for (let f = 0; f < 60 * 25; f++) {
      const dt = 1 / 60;
      first.frame();
      const ctl = first.started ? pilot.drive(car, first.player.hint, dt) : { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
      for (let k = 0; k < 16; k++) { sim.step(1 / 1000, ctl); first.step(1 / 1000); }
    }
    expect(first.t).toBeGreaterThan(15);
    expect(first.racers.some((r) => r.crossedStart)).toBe(true);
    expect(car.speed).toBeGreaterThan(5);

    const again = freshField(first, { car, sim });
    expect(again.t).toBe(-COUNTDOWN);
    expect(again.started).toBe(false);
    expect(again.totalLaps).toBe(2);
    expect(again.difficulty).toBe('medio');
    expect(again.player.car).toBe(car);
    expect(again.racers.map((r) => r.driver.id)).toEqual(['nauda', ...ids]);
    expect(again.racers.slice(1).map((r) => r.color)).toEqual([0x100, 0x101, 0x102]);
    expect(again.racers.slice(1).map((r) => r.skill)).toEqual(first.racers.slice(1).map((r) => r.skill));
    for (const r of again.racers) {
      expect(r.laps).toBe(0);
      expect(r.crossedStart).toBe(false);
      expect(r.halfway).toBe(false);
      expect(r.finished).toBeNull();
      expect(r.best).toBeNull();
      expect(r.car.speed).toBe(0);
    }
    gridOf(again).forEach((g, i) => g.forEach((v, k) => expect(v).toBeCloseTo(grid0[i][k], 6)));
    // the player is last on the grid again
    expect(again.standings()[again.racers.length - 1]).toBe(again.player);

    // crossing the line right after the restart starts lap 1: it does not count a lap
    for (let f = 0; f < 60 * 8; f++) {
      const dt = 1 / 60;
      again.frame();
      const ctl = again.started ? pilot.drive(car, again.player.hint, dt) : { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
      for (let k = 0; k < 16; k++) { sim.step(1 / 1000, ctl); again.step(1 / 1000); }
    }
    expect(again.player.crossedStart).toBe(true);
    for (const r of again.racers) expect(r.laps).toBe(0);
  });
});

describe('centre messages', () => {
  const setupQueue = () => {
    let now = 0;
    const shown: [number, string][] = [];
    const q = new FlashQueue((text) => shown.push([now, text]), () => now);
    const run = (ms: number) => { for (let k = 0; k < ms / 10; k++) { now += 10; q.tick(); } };
    /** the messages in order, without the repeats that keep a long one on screen */
    const texts = () => shown.map(([, t]) => t).filter((t, i, all) => t !== all[i - 1]);
    return { q, shown, run, texts };
  };

  it('two messages at the line are both readable, one after the other', () => {
    const { q, shown, run } = setupQueue();
    q.push('giro migliore 1:23.456');
    run(16);
    q.push('ultimo giro');
    run(5000);
    const first = shown.filter(([, t]) => t === 'giro migliore 1:23.456');
    const second = shown.find(([, t]) => t === 'ultimo giro')!;
    expect(first[0][0]).toBe(0);
    expect(second[0]).toBeGreaterThanOrEqual(FlashQueue.duration('giro migliore 1:23.456'));
    expect(second[0]).toBeLessThan(2500);
  });

  it('a long message stays longer: it is shown again before the HUD hides it', () => {
    const { q, shown, run } = setupQueue();
    const text = 'nuova auto sbloccata su tutte le piste: Ferrari F40';
    q.push(text);
    run(5000);
    expect(FlashQueue.duration(text)).toBeGreaterThan(3000);
    expect(shown.length).toBeGreaterThanOrEqual(3);
    // never more than 1.2 s between two shows while it lasts (the HUD's own timeout)
    for (let i = 1; i < shown.length; i++) expect(shown[i][0] - shown[i - 1][0]).toBeLessThanOrEqual(1200);
    expect(shown[shown.length - 1][0]).toBeLessThan(FlashQueue.duration(text));
  });

  it('key feedback replaces itself at once instead of queueing', () => {
    const { q, shown, run, texts } = setupQueue();
    q.push('camera: vicina', 'key');
    run(50);
    q.push('camera: lontana', 'key');
    q.push('TC off', 'key');
    expect(shown.map(([, t]) => t)).toEqual(['camera: vicina', 'camera: lontana', 'TC off']);
    // behind an untagged message, the latest of a tag is the one that waits
    q.clear();
    shown.length = 0;
    q.push('S1  26.10');
    q.push('TC off', 'key');
    q.push('TC on', 'key');
    run(4000);
    expect(texts()).toEqual(['S1  26.10', 'TC on']);
  });

  it('at most three wait, and the countdown skips the queue', () => {
    const { q, shown, run, texts } = setupQueue();
    for (const m of ['a', 'b', 'c', 'd', 'e']) q.push(m);
    run(8000);
    expect(texts()).toEqual(['a', 'c', 'd', 'e']);
    shown.length = 0;
    q.push('S2  30.00');
    q.push('waiting');
    q.now('3');
    run(3000);
    expect(texts()).toEqual(['S2  30.00', '3']);
  });

  it('the result at the flag goes first and drops nothing: what it cuts short and what waits are shown after it', () => {
    const { q, run, texts } = setupQueue();
    q.push('giro migliore 1:23.456');
    run(100);
    q.push('nuova auto sbloccata su tutte le piste: BMW M3 E30');
    run(100);
    q.first('vittoria!');
    expect(texts().slice(-1)).toEqual(['vittoria!']);
    expect(q.busy).toBe(true);
    run(12000);
    expect(texts()).toEqual(['giro migliore 1:23.456', 'vittoria!', 'giro migliore 1:23.456', 'nuova auto sbloccata su tutte le piste: BMW M3 E30']);
    expect(q.busy).toBe(false);
    // `now`, the countdown's, would have dropped them
    q.push('giro migliore 1:23.456');
    q.push('nuova auto sbloccata su tutte le piste: BMW M3 E30');
    q.now('3');
    run(12000);
    expect(texts().slice(-2)).toEqual(['giro migliore 1:23.456', '3']);
  });

  it('a message that has had its time is not shown again after the one that cut it short', () => {
    const { q, run, texts } = setupQueue();
    q.push('nuova auto sbloccata su tutte le piste: BMW M3 E30');
    run(1300); // read: longer than the shortest time a message stays
    q.first('vittoria!');
    run(6000);
    expect(texts()).toEqual(['nuova auto sbloccata su tutte le piste: BMW M3 E30', 'vittoria!']);
    expect(q.busy).toBe(false);
  });

  it('the new messages have their English', () => {
    expect(translateText('GIRO MIGLIORE 1:23.456')).toBe('BEST LAP 1:23.456');
    expect(translateText('GIRO MIGLIORE 0:04.567')).toBe('BEST LAP 0:04.567');
    expect(translateText('ULTIMO GIRO')).toBe('LAST LAP');
    expect(translateText('SOEB HA VINTO')).toBe('SOEB WINS');
    expect(translateText('VITTORIA!')).toBe('VICTORY!');
    expect(translateText('ARRIVO · P2 / 4')).toBe('FINISH · P2 / 4');
    expect(translateText('GIRO ANNULLATO: FUORI PISTA')).toBe('LAP VOID: OFF THE TRACK');
    expect(translateText('GIRO NON VALIDO')).toBe('LAP VOID');
    expect(translateText('CONTROMANO')).toBe('WRONG WAY');
    expect(translateText('MEMORIA PIENA: GHOST NON SALVATO')).toBe('STORAGE FULL: GHOST NOT SAVED');
    expect(translateText('+1 GIRO')).toBe('+1 LAP');
    expect(translateText('+2 GIRI')).toBe('+2 LAPS');
    expect(translateText('MONZA · 1 GIRO · FACILE')).toContain('1 LAP');
    expect(translateText('NUOVO RECORD SUL GIRO: 1:23.456')).toBe('NEW LAP RECORD: 1:23.456');
    expect(translateText('C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI')).toBe('C CAMERA · SPACE PAUSE · ◀ ▶ FAST · ESC EXIT');
    expect(translateText('INSEGUIMENTO')).toBe('CHASE');
  });
});

describe('track limits', () => {
  // a straight road along z, 5 m half width; x to the left is the normal
  const road = (kerb: boolean, walls = false) => ({
    samples: [{ x: 0, z: 0, nx: 1, nz: 0, hw: 5 }],
    hasWalls: walls,
    kerbWidth: 1.2,
    hasKerb: () => kerb,
  });
  const car = (x: number, heading = 0) => ({
    x, z: 0, heading,
    wheels: [{ x: 1.3, y: 0.8 }, { x: 1.3, y: -0.8 }, { x: -1.3, y: 0.8 }, { x: -1.3, y: -0.8 }],
  });

  it('counts the wheels beyond the white line; kerbs are track', () => {
    expect(wheelsOff(road(false), car(0), 0)).toBe(0);
    expect(wheelsOff(road(false), car(5), 0)).toBe(2); // astride the line
    expect(wheelsOff(road(false), car(5.9), 0)).toBe(4);
    expect(wheelsOff(road(false), car(-5.9), 0)).toBe(4);
    expect(wheelsOff(road(true), car(5.9), 0)).toBe(2); // two wheels on the kerb
    expect(wheelsOff(road(true), car(7.1), 0)).toBe(4);
    // sideways across the edge: the wheels are counted where they are
    expect(wheelsOff(road(false), car(5, Math.PI / 2), 0)).toBe(2);
  });

  it('street circuits have barriers, not limits', () => {
    expect(wheelsOff(road(false, true), car(9), 0)).toBe(0);
  });

  it('the autopilot laps an open circuit without ever putting four wheels off', () => {
    const track = new Track(trackByKey('zandvoort').data);
    expect(track.hasWalls).toBe(false);
    const c = new Car(carById('ferrari-f2004').params);
    const sim = new Sim(c, track);
    const pilot = new Autopilot(track);
    const i0 = track.indexAtS(track.length - 40);
    c.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
    const off = new Held(OFF_TRACK_HOLD, 0);
    let worst = 0, voided = false, distance = 0;
    for (let f = 0; f < 60 * 240 && distance < track.length; f++) {
      sim.updateSurface();
      const ctl = pilot.drive(c, sim.trackIndex, 1 / 60);
      for (let k = 0; k < 16; k++) sim.step(1 / 960, ctl);
      distance += c.speed / 60;
      const n = wheelsOff(track, c, sim.trackIndex);
      worst = Math.max(worst, n);
      off.update(1 / 60, n === 4);
      voided ||= off.on;
    }
    console.log(`zandvoort autopilot lap: most wheels off at once ${worst}`);
    expect(distance).toBeGreaterThanOrEqual(track.length);
    expect(voided).toBe(false);
  }, 60000);

  it('a condition must hold before it counts and stay away before it clears', () => {
    const h = new Held(1, 0.5);
    let fired = 0;
    for (let k = 0; k < 50; k++) if (h.update(0.01, true)) fired++; // 0.5 s: a spin
    expect(h.on).toBe(false);
    for (let k = 0; k < 10; k++) h.update(0.01, false);
    for (let k = 0; k < 120; k++) if (h.update(0.01, true)) fired++;
    expect(h.on).toBe(true);
    expect(fired).toBe(1);
    for (let k = 0; k < 40; k++) h.update(0.01, false);
    expect(h.on).toBe(true);
    for (let k = 0; k < 20; k++) h.update(0.01, false);
    expect(h.on).toBe(false);
  });

  it('wrong way: pointing back and moving forwards, not reversing or standing', () => {
    expect(againstTrack(Math.PI, 0, 20)).toBe(true);
    expect(againstTrack(Math.PI, 0, -5)).toBe(false); // reversing the right way round the lap
    expect(againstTrack(Math.PI, 0, 1)).toBe(false);
    expect(againstTrack(Math.PI / 2, 0, 20)).toBe(false); // across the track: a spin
    expect(againstTrack(0.2 + 4 * Math.PI, 0, 20)).toBe(false); // headings are not wrapped
  });

  it('the ghost fades near the camera, and near the car when level or behind', () => {
    expect(ghostOpacity(40, 30, 30)).toBe(1); // well ahead
    expect(ghostOpacity(5, 13, 13)).toBe(0); // at the camera
    expect(ghostOpacity(13, 20, 20)).toBeCloseTo(0.5, 5);
    expect(ghostOpacity(40, 3.4, -3.4)).toBe(0); // 3.4 m behind: it was drawn over the car
    expect(ghostOpacity(40, 9.5, -9.5)).toBeCloseTo(0.5, 5);
    expect(ghostOpacity(40, 20, -20)).toBe(1); // far behind: visible again (in the mirror views)
    expect(ghostOpacity(40, 6, 6)).toBe(1); // ahead of the car: never hidden by it
  });
});
