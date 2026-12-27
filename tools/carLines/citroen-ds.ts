import type { HandMade } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const oval = (x: number, y: number, rx: number, ry: number, n = 14): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** how much the roof is raised (m) */
const dome = (x: number, y: number, z: number): number => 0.012 * Math.max(0, Math.min(1, (y - 1.36) / 0.05)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.35) / 0.8) ** 4);

/** the round lamp in the front wing */
const HEAD: P2 = [0.614, 0.762];

function byHand(c: HandMade): void {
  // the rim of the headlamp, that stands out of the wing
  c.line(oval(...HEAD, 0.108, 0.108, 18).map(([x, y]): V3 => [x, y, 2.105]), 1, 'chrome');
  // the side lamp under it, round the corner of the wing
  c.line([[0.7, 0.648, 2.158], [0.765, 0.652, 2.113], [0.802, 0.65, 2.04], [0.802, 0.606, 2.04], [0.765, 0.602, 2.118], [0.7, 0.608, 2.163], [0.7, 0.648, 2.158]], 2, 'chrome');
  // the flasher at the end of the horn on the roof
  c.line(oval(0.568, 1.13, 0.043, 0.043, 12).map(([x, y]): V3 => [x, y, -1.432]), 1, 'chrome');
  // the dark sill under the doors
  c.plate([[0.76, 0.272, 1.04], [0.75, 0.17, 1.04], [0.75, 0.17, -1.08], [0.76, 0.272, -1.08]], 2, 'trim');
  // the mirror on the door and its arm
  c.plate(oval(0.8, 1.05, 0.055, 0.036, 10).slice(0, -1).map(([x, y]): V3 => [x, y, 0.63]), 2, 'chrome');
  c.line([[0.79, 1.014, 0.63], [0.765, 0.93, 0.66]], 2, 'chrome');
}

/**
 * Citroën DS 19 of 1961, from the model by Jitske Bauwens. The model shows the
 * first nose (an opening over the bumper between two bright horns, until
 * September 1962) and the rear wings with reflectors let into them (from 1959);
 * the 83 hp engine of 1961 is what the specs are for. Checked on photographs.
 *
 * Remade by hand: rims of the lamps, flashers on the roof, side lamps, sills
 * and mirrors. Left out: badges, number plates, wheels, inside. The air
 * vents on top of the front wings of 1960-62 are not in the model, nor here.
 */
export const CITROEN_DS: Recipe = {
  id: 'citroen-ds',
  credit: {
    title: 'Citroën DS 19', author: 'Jitske Bauwens',
    source: 'https://sketchfab.com/3d-models/citroen-ds-19-0f18d5dc34324abc9c1386cc30e961d7',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: 'quarter',
  // the floor of the studio
  strip: [{ of: /STUDIO/, lo: [0, -99, -999], hi: [999, 99, 999] }],
  discard: /tyre|seats|steeringWheel|stick|mirror|Material_22|insie_nose|Object_(49|52|55|58|61|64|70|73|129|132|138|141|153|176|182)\//,
  // the lip under the nose, whose ragged edge would keep the surface from getting simpler
  split: [{ of: /^Object_(46|109)\//, lo: [0, 0, 0], hi: [9, 0.24, 9], as: 'stick' }],
  // a wall behind the nose and one under the tail, that close the floor: open, the nose is a thin sheet
  patch: [{ as: 'floor', corners: [[0, 0.25, 1.93], [0.8, 0.25, 1.93], [0.8, 0.46, 1.93], [0, 0.46, 1.93]] }, { as: 'floor', corners: [[0, 0.355, -1.87], [0.72, 0.355, -1.87], [0.72, 0.42, -1.87], [0, 0.42, -1.87]] }],
  // the roof is almost flat, and seen from the side its outline broke: domed by 1.2 cm in the middle
  // the game has one track for both axles, and the car's rear one is 20 cm narrower: the skirts come down straight, or the wheels would stick out of them
  shape: ([x, y, z]) => {
    const k = Math.max(0, Math.min(1, (0.56 - Math.abs(z + 1.5625)) / 0.2));
    return [Math.abs(x) > 0.66 && y < 0.62 ? Math.sign(x) * (Math.abs(x) + k * Math.max(0, 0.802 - Math.abs(x))) : x, y + dome(x, y, z), z];
  },
  widthOf: /^side\/door$/,
  heightOf: /^Object_10\//,
  tyres: /^Object_(162|169|188|191)\//,
  shells: [],
  bodyTriangles: 488, // eight fewer and the outline of the roof broke into dashes from the side and from the chase camera
  tidy: 0.003,
  fill: { side: 0.03, front: 0.04, rear: 0.04, top: 0.03 },
  plugs: [
    { view: 'front', lo: [0, 0.5], hi: [0.4, 0.64], width: 0.14 },
    { view: 'rear', lo: [0, 0.46], hi: [0.52, 0.64], width: 0.16 },
  ],
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.344], [0.2, 1.342], [0.354, 1.332], [0.53, 1.306], [0.584, 1.14], [0.614, 1.01], [0.594, 1.0], [0.314, 1.032], [0, 1.044]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.248], [0.194, 1.244], [0.374, 1.21], [0.474, 1.16], [0.518, 1.11], [0.544, 1.01], [0.554, 0.934], [0.314, 0.934], [0, 0.942]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.236, 1.27], [-0.212, 1.284], [0.02, 1.296], [0.238, 1.304], [0.34, 1.292], [0.4, 1.25], [0.438, 1.2], [0.594, 0.984], [0.578, 0.972], [-0.182, 0.946], [-0.198, 0.964]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.992, 1.184], [-0.842, 1.214], [-0.542, 1.26], [-0.322, 1.28], [-0.306, 1.26], [-0.27, 0.95], [-0.286, 0.94], [-1.072, 0.904], [-1.09, 0.92], [-1.022, 1.14]]), rank: 1, tone: 'glass' },
    // the bright gutter of the roof that ends in the horn of the flasher
    { kind: 'laid', view: 'side', through: [[0.36, 1.32], [0.24, 1.332], [0.078, 1.332], [-0.402, 1.306], [-0.842, 1.246], [-1.242, 1.194], [-1.412, 1.17], [-1.386, 1.074], [-1.278, 1.114], [-1.042, 1.184], [-0.722, 1.25], [-0.312, 1.292]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 1.368], [0.2, 1.364], [0.36, 1.352], [0.5, 1.334], [0.575, 1.318]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 1.306], [0.2, 1.298], [0.38, 1.268], [0.53, 1.212]], rank: 2, tone: 'chrome' },
    // the panel behind the rear door, and the end of its bright foot on the wing
    { kind: 'laid', view: 'side', through: [[-1.032, 1.18], [-1.138, 0.896]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.386, 1.074], [-1.452, 0.956], [-1.552, 0.916], [-1.752, 0.858]], rank: 1, tone: 'chrome' },
    // doors, and the lower edge from the skirt over the rear wheel to the front arch
    { kind: 'laid', view: 'side', through: [[0.708, 0.976], [0.818, 0.92], [0.878, 0.86], [0.92, 0.76], [0.938, 0.66], [0.938, 0.58], [0.908, 0.42], [0.834, 0.276]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.212, 0.936], [-0.194, 0.8], [-0.186, 0.62], [-0.192, 0.44], [-0.216, 0.276]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.138, 0.896], [-1.144, 0.87], [-1.147, 0.83], [-1.148, 0.78], [-1.15, 0.6], [-1.138, 0.276]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.88, 0.358], [-1.742, 0.326], [-1.442, 0.296], [-1.138, 0.276], [-0.216, 0.274], [0.834, 0.276], [1.158, 0.288]], rank: 1 },
    { kind: 'trace', view: 'side', snap: 0.008, clear: 0.03, through: [[1.158, 0.288], [1.208, 0.42], [1.278, 0.54], [1.398, 0.62], [1.558, 0.648], [1.718, 0.61], [1.828, 0.53]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.04, 0.85], [-0.16, 0.846]], rank: 3, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-0.87, 0.818], [-1.07, 0.812]], rank: 3, tone: 'chrome' },
    // bonnet and boot lid: the seams of the four wings
    { kind: 'laid', view: 'top', through: [[0.644, 0.718], [0.738, 0.808], [0.674, 1.098], [0.594, 1.478], [0.514, 1.818], [0.454, 2.068], [0.384, 2.358]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.67, -1.142], [0.634, -1.402], [0.584, -1.642], [0.544, -1.862], [0.53, -2.052]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.648], [0.3, 0.646], [0.524, 0.644], [0.574, 0.54], [0.604, 0.47]], rank: 1 },
    // the opening over the front bumper, its bright horns, the lamps
    { kind: 'laid', view: 'front', through: [[0, 0.642], [0.374, 0.636], [0.41, 0.56], [0.45, 0.505], [0.41, 0.488], [0.36, 0.51], [0.374, 0.57], [0.35, 0.614], [0.32, 0.622], [0, 0.626]], rank: 1, tone: 'chrome' },
    // the front bumper, the intake under it
    { kind: 'laid', view: 'top', through: [[0.44, 2.41], [0.57, 2.32], [0.68, 2.21], [0.76, 2.1], [0.82, 1.97], [0.86, 1.86]], rank: 2, tone: 'chrome' },
    { kind: 'free', through: [[0, 0.532, 2.532], [0.18, 0.53, 2.514], [0.3, 0.524, 2.488], [0.36, 0.516, 2.474]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.468], [0.12, 0.468], [0.274, 0.468], [0.454, 0.468], [0.594, 0.468], [0.7, 0.468]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[2.295, 0.468], [2.16, 0.468], [2.0, 0.468], [1.862, 0.468]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.4], [0.394, 0.4], [0.394, 0.306], [0, 0.306]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.352], [0.394, 0.352]], rank: 3, tone: 'trim' },
    // the panel of the tail lamps, the reflectors, the rear bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.62], [0.5, 0.612], [0.498, 0.478], [0, 0.474]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: shut([[0.596, 0.57], [0.69, 0.57], [0.69, 0.532], [0.596, 0.532]]), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'top', through: [[0, -2.2], [0.4, -2.192], [0.66, -2.16], [0.715, -2.12]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-2.12, 0.46], [-1.906, 0.46], [-1.906, 0.404], [-2.1, 0.404]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.404], [0.4, 0.404], [0.73, 0.406]], rank: 1, tone: 'chrome' },
  ] satisfies LineRule[],
  extra: byHand,
  lamps: { head: /headlight/, tail: /back_lights$/, reverse: null },
};
