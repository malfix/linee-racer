import type { ChaseCamera } from '../render/chaseCamera';
import type { RaceState } from './state';
import type { World } from './world';

/** puts the car on the track at a distance along the lap (start, restart, recovery) */
export function createPlacer(deps: { world: World; state: RaceState; chase: ChaseCamera }): (s: number) => void {
  const { state, chase } = deps;
  const { track, sim, car } = deps.world;
  return function placeOnTrack(s: number): void {
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    // the car stands on this part of the lap (where the lap passes over itself, the nearest one is a guess)
    sim.seedGround(i);
    sim.trackIndex = i;
    car.reset(smp.x, smp.z, track.headingAt(i));
    state.trackHint = i;
    chase.snap(car);
    state.placed = true;
    state.resetLines();
  };
}
