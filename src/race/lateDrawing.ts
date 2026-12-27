import type { ChaseCamera } from '../render/chaseCamera';
import { lineModelLater } from '../render/lineModels';
import type { World } from './world';

/**
 * A race that began without the drawing of its car (every car in it is the
 * same model: the opponents and the ghosts too): they are the plain stand-in
 * (src/render/standIn.ts) until the file comes, then each takes its own look
 * where it is, one car a frame so that no frame is long. Driving, a pause and
 * a replay go on meanwhile; nothing is said if the file never comes.
 *
 * What counts is how each car is drawn, not whether the file is here: it may
 * have come while the race was being built, after some of its cars.
 */
export function awaitDrawing({ world, chase }: { world: World; chase: ChaseCamera }): void {
  const plain = () => world.models.filter((m) => m.provisional); // the player's first
  if (!plain().length) return;
  void lineModelLater(world.carEntry.id).then((lines) => {
    if (!lines) return;
    const waiting = plain();
    const next = (): void => {
      const model = waiting.shift();
      if (!model) return;
      model.redraw(lines);
      if (model === world.carModel) chase.moveSeat(model.bonnet);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
}
