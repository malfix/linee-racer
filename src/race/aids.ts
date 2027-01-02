import { TYRES } from '../physics/car';
import { aidOn } from '../setup';
import type { Say } from './state';
import type { World } from './world';

/** the driving aids and tyres of the session: what the setup chose, changed from the keys */
export function createAids(deps: { world: World; say: Say }) {
  const { say } = deps;
  const { car, carEntry, setup } = deps.world;

  /**
   * Aids left on 'auto' follow the pedals in use: on with keys and on-screen
   * pedals, as the real car with the triggers of a gamepad. Keys 1 and 2 take
   * an aid over for the rest of the session.
   */
  const aidAuto = { tc: setup.tcMode === 'auto', abs: setup.absMode === 'auto' };
  // the arcade style has both, whatever the pedals and the car: the keys 1 and 2 still take them off
  if (deps.world.arcade) {
    aidAuto.tc = aidAuto.abs = false;
    car.assists.tc = car.assists.abs = true;
  }
  /** the car's own tyres, to go back to "di serie" */
  const ownTyres = { name: 'di serie', mu: carEntry.params.mu, B: carEntry.params.tyreB, C: carEntry.params.tyreC, kappaPeak: carEntry.params.kappaPeak, tempLo: carEntry.params.tyreTempLo, tempHi: carEntry.params.tyreTempHi };

  const aids = {
    steerAssist: setup.steerAssist,
    aidAuto,
    pedals: null as 'digital' | 'analog' | null,
    pedalsInUse(kind: 'digital' | 'analog'): void {
      aids.pedals = kind;
      if (aidAuto.tc) car.assists.tc = aidOn('auto', carEntry.aids.tc, kind === 'digital');
      if (aidAuto.abs) car.assists.abs = aidOn('auto', carEntry.aids.abs, kind === 'digital');
      // say what is on that the real car does not have (first pedal, and when the pedals change)
      const added = [aidAuto.tc && !carEntry.aids.tc ? 'TC' : '', aidAuto.abs && !carEntry.aids.abs ? 'ABS' : ''].filter(Boolean).join(' + ');
      if (added) say(kind === 'digital' ? `${added} on · tasti 1 / 2` : `joypad: ${added} di serie (off)`, 'aids');
    },
    tyreIndex: setup.tyreChoice,
    tyreAt: (i: number) => (i < 0 ? ownTyres : TYRES[Math.min(i, TYRES.length - 1)]),
  };
  return aids;
}

export type Aids = ReturnType<typeof createAids>;
