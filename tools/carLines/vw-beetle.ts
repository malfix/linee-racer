import type { HandMade } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const oval = (x: number, y: number, rx: number, ry: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the lamp in the front wing and its rim, from the middle outwards: distance from the middle, height */
const HEAD: P2 = [0.518, 0.6];
const TAIL_LAMP: P2[] = [[0.522, 0.68], [0.498, 0.65], [0.489, 0.6], [0.495, 0.53], [0.512, 0.487], [0.545, 0.48], [0.578, 0.487], [0.594, 0.53], [0.6, 0.6], [0.593, 0.65], [0.571, 0.68]];

/** the blade of a bumper seen from above, from the middle to its end: distance from the middle, metres before the axles' mid-point */
const FRONT: P2[] = [[0, 1.935], [0.34, 1.918], [0.52, 1.875], [0.65, 1.805], [0.73, 1.71]];
const REAR: P2[] = [[0, -2.08], [0.34, -2.063], [0.52, -2.02], [0.65, -1.95], [0.73, -1.855]];
const LOW = 0.372, HIGH = 0.458;

/** what is seen best of the American car: at both ends a blade, two tall overriders and the tubes that join them to it */
function bumpers(c: HandMade): void {
  for (const [blade, out] of [[FRONT, 1], [REAR, -1]] as const) {
    const at = (y: number, over = 0): V3[] => blade.map(([x, z]) => [x, y, z + over * out]);
    c.strip(at(HIGH), at(LOW), 1, 'chrome', false);
    c.line([...at(HIGH, 0.003), ...at(LOW, 0.003).reverse()], 1, 'chrome');
    const z = blade[1][1] + 0.012 * out, tip = z + 0.03 * out;
    c.plate([[0.318, 0.33, z], [0.318, 0.46, tip], [0.326, 0.61, tip], [0.343, 0.622, tip], [0.36, 0.61, tip], [0.368, 0.46, tip], [0.368, 0.33, z]], 1, 'chrome');
  }
  // in front one tube from end to end; at the back two, that leave room for the lid
  c.line([[0, 0.552, 1.937], [0.34, 0.552, 1.918], [0.52, 0.55, 1.872], [0.61, 0.54, 1.835], [0.645, 0.51, 1.813], [0.652, HIGH, 1.806]], 1, 'chrome');
  c.line([[0.15, HIGH, -2.076], [0.153, 0.53, -2.076], [0.18, 0.552, -2.074], [0.34, 0.552, -2.063], [0.52, 0.55, -2.017], [0.61, 0.54, -1.98], [0.645, 0.51, -1.958], [0.652, HIGH, -1.951]], 1, 'chrome');
  // the mirror and its arm
  c.plate(oval(0.727, 1.017, 0.05, 0.038, 10).map(([x, y]): V3 => [x, y, 0.43]), 2, 'chrome');
  c.line([[0.677, 1.013, 0.43], [0.652, 0.99, 0.45]], 2, 'chrome');
  // the two tail pipes
  c.line(shut(oval(0.152, 0.312, 0.02, 0.02, 8)).map(([x, y]): V3 => [x, y, -2.05]), 1, 'chrome');
}

/**
 * Volkswagen Beetle 1500 as sold in the United States in the 1967 model year,
 * from the model by Matej Ondra. Its author calls it a 1969, but what it shows
 * was together for that one year only: upright bare headlamps (from August
 * 1966 in America) with the round bumpers with tubes and the small tail lamps
 * (until July 1967). Checked on photographs of 1967 cars.
 *
 * Remade by hand: the bumpers, the tail pipes and the mirrors; the
 * tail lamps, a separate part of the model, are drawn on the wing. From photographs, not in the
 * model: the slots under the rear window. Left out: badges, number plates and
 * their lettering, wipers, inside. The car had one door mirror; there are two
 * here as in the model, because the format is symmetrical.
 */
export const BEETLE: Recipe = {
  id: 'vw-beetle',
  credit: {
    title: 'VW Beetle 1969', author: 'Matej Ondra',
    source: 'https://sketchfab.com/3d-models/vw-beetle-1969-3d166ec739cb440984cbcd17608675e0',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  loose: true,
  // the tail pipes stick out behind the bumper, and the published length is without them
  strip: [{ of: /^piece (61|62)$/, lo: [0, 0, -99], hi: [99, 99, 99] }],
  // kept: panels, glass, headlamps, running boards
  discard: /^(?!piece ([4-9]|11|1[3-6]|30|34|39|40|44|45|50|5[3-6]|68|69|92|93|99|101|117|12[12]|13[2-57-8]|249|250)$)/,
  widthOf: /^piece [456]$/,
  tyres: /^piece [0-3]$/,
  shells: [],
  bodyTriangles: 345,
  tidy: 0.003,
  fill: { side: 0.03, front: 0.04, rear: 0.04, top: 0.03 },
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.376], [0.2, 1.37], [0.35, 1.358], [0.45, 1.34], [0.497, 1.31], [0.52, 1.26], [0.535, 1.16], [0.547, 1.07], [0.538, 1.045], [0.4, 1.05], [0.2, 1.068], [0, 1.076]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.35], [0.2, 1.336], [0.32, 1.308], [0.41, 1.272], [0.444, 1.235], [0.456, 1.172], [0.454, 1.09], [0.44, 1.064], [0.41, 1.062], [0.2, 1.118], [0, 1.134]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.274, 1.29], [-0.258, 1.306], [-0.1, 1.306], [0.06, 1.298], [0.18, 1.274], [0.25, 1.247], [0.3, 1.208], [0.36, 1.122], [0.42, 1.02], [0.42, 0.985], [0.4, 0.976], [-0.25, 0.976], [-0.274, 0.992]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.402, 1.288], [-0.42, 1.306], [-0.54, 1.292], [-0.7, 1.254], [-0.842, 1.2], [-0.95, 1.138], [-1.006, 1.085], [-1.02, 1.04], [-1.0, 0.995], [-0.95, 0.974], [-0.43, 0.976], [-0.406, 0.99]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.188, 1.272], [0.234, 0.978]], rank: 2, tone: 'glass' },
    // the gutter of the roof, which comes down in front as the edge of the door, and the other edge of it
    { kind: 'laid', view: 'side', through: [[-1.46, 0.875], [-1.402, 0.94], [-1.302, 1.036], [-1.202, 1.118], [-1.102, 1.182], [-0.902, 1.272], [-0.742, 1.314], [-0.602, 1.338], [-0.342, 1.354], [-0.082, 1.352], [0.198, 1.328], [0.27, 1.309], [0.318, 1.288], [0.398, 1.202], [0.498, 1.032], [0.558, 0.952]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.558, 0.952], [0.584, 0.872], [0.594, 0.6], [0.594, 0.312]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.346, 1.35], [-0.346, 0.9], [-0.346, 0.312]], rank: 2 },
    // the bright strip at the waist
    { kind: 'laid', view: 'side', through: [[-1.06, 0.845], [-0.96, 0.88], [-0.76, 0.893], [-0.346, 0.898], [0.1, 0.9], [0.588, 0.898]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-0.3, 0.84], [-0.17, 0.84]], rank: 3, tone: 'chrome' },
    // the wings, where they meet the body: one line from the running board over the wheel and down the nose or the tail
    { kind: 'laid', view: 'side', through: [[0.61, 0.312], [0.636, 0.437], [0.706, 0.6], [0.765, 0.672], [0.83, 0.732], [0.9, 0.774], [0.974, 0.804], [1.05, 0.826], [1.138, 0.839], [1.225, 0.84], [1.302, 0.831], [1.375, 0.81]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.452, 0.812], [0.438, 0.752], [0.412, 0.7], [0.388, 0.65], [0.368, 0.6], [0.34, 0.538], [0.325, 0.472], [0.314, 0.402], [0.31, 0.33]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.694, 0.312], [-0.72, 0.495], [-0.752, 0.58], [-0.792, 0.65], [-0.84, 0.712], [-0.894, 0.763], [-0.962, 0.813], [-1.038, 0.846], [-1.12, 0.866], [-1.202, 0.872], [-1.29, 0.864], [-1.366, 0.845], [-1.44, 0.815], [-1.51, 0.782]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.496, 0.765], [0.455, 0.692], [0.4, 0.603], [0.38, 0.562], [0.35, 0.488], [0.333, 0.402], [0.32, 0.328]], rank: 1 },
    // their edges over the wheels, and the running board between
    { kind: 'trace', view: 'side', snap: 0.008, through: [[0.808, 0.262], [0.838, 0.352], [0.878, 0.472], [0.928, 0.572], [0.998, 0.652], [1.078, 0.692], [1.178, 0.706], [1.298, 0.682], [1.398, 0.622], [1.478, 0.532], [1.578, 0.412], [1.668, 0.322]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[-0.802, 0.262], [-0.842, 0.392], [-0.872, 0.492], [-0.942, 0.602], [-1.042, 0.668], [-1.182, 0.696], [-1.302, 0.676], [-1.402, 0.622], [-1.502, 0.492], [-1.602, 0.362], [-1.702, 0.322]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[-0.7, 0.306], [0, 0.306], [0.62, 0.306]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.79, 0.254], [0, 0.254], [0.8, 0.254]], rank: 1, tone: 'trim' },
    // bonnet, with the bright strip down the middle: between its tip and its rear corner its edge is the line of the wing
    { kind: 'laid', view: 'front', through: [[0, 0.318], [0.1, 0.332], [0.2, 0.38], [0.27, 0.438], [0.295, 0.468], [0.335, 0.53]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.66, 0.932], [0.7, 0.916], [0.8, 0.906], [0.9, 0.894], [1.0, 0.878], [1.1, 0.858], [1.2, 0.838]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.597, 0.66], [0.58, 0.636], [0.4, 0.652], [0.2, 0.688], [0, 0.702]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 0.76], [0, 1.2], [0, 1.5]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.87], [0, 0.7], [0, 0.5]], rank: 1, tone: 'chrome' },
    // rim of the headlamps
    { kind: 'laid', view: 'front', through: shut(oval(...HEAD, 0.123, 0.106, 18)), rank: 1, tone: 'chrome' },
    // the flashers on top of the wings
    { kind: 'laid', view: 'top', through: shut(oval(0.587, 1.225, 0.03, 0.048, 8)), rank: 2, tone: 'chrome' },
    // engine lid, that shares the line of the wing in the same way, the slots over it, the lamp of the number plate
    { kind: 'laid', view: 'rear', through: [[0, 1.024], [0.2, 0.996], [0.38, 0.946], [0.48, 0.882], [0.508, 0.82], [0.5, 0.798], [0.455, 0.692]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.38, 0.562], [0.32, 0.5], [0.26, 0.438], [0.2, 0.394], [0.1, 0.352], [0, 0.34]], rank: 1 },
    ...[0.06, 0.1, 0.14, 0.18, 0.22].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 1.1 - x * 0.16], [x, 1.06 - x * 0.16]], rank: 3, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.786], [0.07, 0.778], [0.112, 0.752], [0.118, 0.728], [0, 0.728]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.7], [0.152, 0.7], [0.152, 0.55], [0, 0.55]], rank: 3, tone: 'trim' },
  ],
  extra: bumpers,
  lamps: { head: [oval(...HEAD, 0.1, 0.087)], tail: [TAIL_LAMP], reverse: null },
};
