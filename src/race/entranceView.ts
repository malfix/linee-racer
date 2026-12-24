/**
 * The geometry and the timing of the entrance of a race (src/race/entrance.ts),
 * apart from the page and the renderer: the view of the whole circuit from
 * above, where a point of the track falls on the screen in it, how far the
 * outline has been drawn at each part of the build, and how the camera comes
 * down from that view to the one behind the car.
 */

/** vertical field of view of the camera above the circuit (degrees): narrow, so that hills barely move the road on the map */
export const TOP_FOV = 40;
/** the camera's far plane while it is above the circuit is at least this many times its height */
export const TOP_FAR = 2.5;

/** the camera above the circuit: looking straight down, north up, east to the right (game x = −east), like the minimap */
export interface TopView {
  /** where the camera is */
  x: number;
  y: number;
  z: number;
  /** the height the map is drawn at: the mean height of the lap */
  ground: number;
  /** pixels per metre at that height */
  scale: number;
  /** the page (CSS pixels) */
  width: number;
  height: number;
}

interface Point { x: number; y: number; z: number }

/** the part of the page the circuit is fitted in: clear of the caption under it */
function frame(width: number, height: number): { left: number; top: number; right: number; bottom: number } {
  const side = Math.max(20, width * 0.08);
  return { left: side, right: width - side, top: Math.max(20, height * 0.09), bottom: height - Math.max(58, height * 0.2) };
}

/**
 * The view from above that shows the whole lap, as large as the page allows,
 * with a road's width to spare around it.
 */
export function topView(samples: readonly Point[], width: number, height: number, fov = TOP_FOV): TopView {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
    sumY += s.y;
  }
  const ground = samples.length ? sumY / samples.length : 0;
  const f = frame(width, height);
  const spare = 40;
  const scale = Math.max(1e-6, Math.min((f.right - f.left) / (maxX - minX + spare), (f.bottom - f.top) / (maxZ - minZ + spare)));
  // the middle of the lap goes to the middle of the frame, which is not the middle of the page
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const px = (f.left + f.right) / 2, py = (f.top + f.bottom) / 2;
  const up = height / 2 / scale / Math.tan((fov * Math.PI) / 360);
  return { x: cx + (px - width / 2) / scale, y: ground + up, z: cz - (height / 2 - py) / scale, ground, scale, width, height };
}

/** where a point of the world is on the page (CSS pixels), seen from the view: the same place the renderer draws it */
export function onPage(view: TopView, x: number, y: number, z: number): [number, number] {
  const k = (view.scale * (view.y - view.ground)) / Math.max(1e-6, view.y - y);
  return [view.width / 2 + (view.x - x) * k, view.height / 2 - (z - view.z) * k];
}

/** the centreline of the lap as the path of an SVG the size of the page, from the start line round; one point every `every` samples */
export function outlinePath(samples: readonly Point[], view: TopView, every = 3): string {
  let d = '';
  for (let i = 0; i < samples.length; i += every) {
    const [px, py] = onPage(view, samples[i].x, samples[i].y, samples[i].z);
    d += `${d ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  return d ? `${d}Z` : '';
}

/**
 * How much of the lap the pen has drawn when each part of the build is
 * complete (0..1): roughly the share of the work done by then, so the pen
 * goes round at an even pace. The parts in the order they are built
 * (src/race.ts, src/race/world.ts, src/render/trackModel.ts).
 */
export const PEN: Readonly<Record<string, number>> = {
  stage: 0.06,
  road: 0.12,
  landscape: 0.34,
  ground: 0.45,
  cut: 0.58,
  terrain: 0.62,
  scenery: 0.72,
  trackside: 0.78,
  horizon: 0.8,
  car: 0.86,
  sound: 0.9,
  session: 0.94,
  rivals: 0.98,
};

/** the parts after which the track has more to show from above */
export const SHOWN: ReadonlySet<string> = new Set(['road', 'terrain', 'scenery', 'trackside', 'horizon', 'car']);

/** seconds the camera takes to come down behind the car: in a race (under the countdown) and without one */
export const DESCENT_RACE = 1.9;
export const DESCENT_FREE = 1.4;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * The camera coming down, `t` from 0 (above the circuit) to 1 (behind the
 * car). `move`: how far along the way its position is: quick off the map,
 * slow at the end, where a metre is a large part of what is left. `turn`:
 * how far its look has swung from straight down to the road ahead: it keeps
 * looking down for the first part of the dive.
 */
export function descent(t: number): { move: number; turn: number } {
  const u = Math.max(0, Math.min(1, t));
  const s = smooth(u);
  return { move: 1 - (1 - s) ** 3, turn: smooth(Math.max(0, (u - 0.12) / 0.88)) };
}
