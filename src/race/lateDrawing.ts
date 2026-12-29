import type { ChaseCamera } from '../render/chaseCamera';
import { lineModelLater } from '../render/lineModels';
import type { World } from './world';

/**
 * A race that began without the drawing of a car (the player's, which the
 * ghosts and most opponents drive too, or another): they are the plain stand-in
 * (src/render/standIn.ts) until the file comes, then each takes its own look
 * where it is, one car a frame so that no frame is long. Driving, a pause and
 * a replay go on meanwhile; nothing is said if the file never comes.
 *
 * What counts is how each car is drawn, not whether the file is here: it may
 * have come while the race was being built, after some of its cars.
 */
export function awaitDrawing({ world, chase, idOf = () => world.carEntry.id }: {
  world: World;
  chase: ChaseCamera;
  /** which car a model is; default: all the player's */
  idOf?: (m: World['carModel']) => string;
}): void {
  for (const id of new Set(world.models.filter((m) => m.provisional).map(idOf))) {
    void lineModelLater(id).then((lines) => {
      if (!lines) return;
      const waiting = world.models.filter((m) => m.provisional && idOf(m) === id); // the player's first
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
}
