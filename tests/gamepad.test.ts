import { afterEach, describe, expect, it } from 'vitest';
import { activePad, padInUse, wasActivePad } from '../src/gamepad';

type FakePad = { index: number; connected: boolean; axes: number[]; buttons: { pressed: boolean; touched: boolean; value: number }[] };
const pad = (index: number, over: { rt?: number; steer?: number; a?: boolean; connected?: boolean } = {}): FakePad => ({
  index,
  connected: over.connected ?? true,
  axes: [over.steer ?? 0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && !!over.a, touched: false, value: i === 7 ? over.rt ?? 0 : i === 0 && over.a ? 1 : 0 })),
});
const nav = navigator as unknown as { getGamepads?: () => (FakePad | null)[] };
const before = nav.getGamepads;
const plug = (...pads: (FakePad | null)[]) => { nav.getGamepads = () => pads; };
afterEach(() => { nav.getGamepads = before; });

describe('which gamepad is read', () => {
  it('a pad is in use with a button, a trigger or the left stick off its rest', () => {
    expect(padInUse(pad(0))).toBe(false);
    expect(padInUse(pad(0, { rt: 0.5 }))).toBe(true);
    expect(padInUse(pad(0, { a: true }))).toBe(true);
    expect(padInUse(pad(0, { steer: -0.6 }))).toBe(true);
    // stick noise around the centre and a trigger that does not quite return to zero are rest
    expect(padInUse(pad(0, { steer: 0.1, rt: 0.05 }))).toBe(false);
  });

  it('no pad, a disconnected pad, a browser without the API: null', () => {
    nav.getGamepads = undefined;
    expect(activePad()).toBeNull();
    plug();
    expect(activePad()).toBeNull();
    plug(null, pad(1, { connected: false }));
    expect(activePad()).toBeNull();
  });

  it('with one pad it is that one, used or not', () => {
    plug(null, pad(1));
    expect(activePad()?.index).toBe(1);
  });

  it('with two, the one being used: an idle first pad does not hide the second', () => {
    plug(pad(0), pad(1, { rt: 1 }));
    expect(activePad()?.index).toBe(1);
    // released: it stays the pad in hand, the first one is not read again by itself
    plug(pad(0), pad(1));
    expect(activePad()?.index).toBe(1);
    // the other one is picked up
    plug(pad(0, { steer: 0.8 }), pad(1));
    expect(activePad()?.index).toBe(0);
  });

  it('a second pad can not take the car from the one being driven with', () => {
    plug(pad(0, { rt: 1 }), pad(1));
    expect(activePad()?.index).toBe(0);
    plug(pad(0, { rt: 1 }), pad(1, { a: true }));
    expect(activePad()?.index).toBe(0);
  });

  it('only the unplugging of the pad in hand is the driver losing the controller', () => {
    plug(pad(0), pad(1, { rt: 1 }));
    expect(activePad()?.index).toBe(1);
    plug(null, pad(1, { rt: 1 }));
    expect(wasActivePad({ index: 0 })).toBe(false);
    plug(pad(0), null);
    expect(wasActivePad({ index: 1 })).toBe(true);
    // the last pad of all, or an event that does not say which one: assume the driver's
    plug(null, null);
    expect(wasActivePad({ index: 0 })).toBe(true);
    plug(pad(0), pad(1));
    expect(wasActivePad(null)).toBe(true);
  });
});
