import type { ChaseCamera } from '../render/chaseCamera';
import { lineModelLater, lineModelOf } from '../render/lineModels';
import type { World } from './world';

/**
 * A race that began without the drawing of its car (every car in it is the
 * same model: the opponents and the ghosts too): they are the plain stand-in
 * (src/render/standIn.ts) until the file comes, then each takes its own look
 * where it is, one car a frame so that no frame is long. Driving, a pause and
 * a replay go on meanwhile; nothing is said if the file never comes.
 */
export function awaitDrawing({ world, chase }: { world: World; chase: ChaseCamera }): void {
  const { id } = world.carEntry;
  if (lineModelOf(id)) return;
  void lineModelLater(id).then((lines) => {
    if (!lines) return;
    const waiting = [...world.models]; // the player's first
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
