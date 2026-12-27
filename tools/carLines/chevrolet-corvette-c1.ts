import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const ring = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

const HEAD: P2[] = [[0.548, 0.716], [0.716, 0.716]], TAIL: P2[] = [[0.5, 0.61], [0.65, 0.61]];

/** the blade of a bumper seen from above: distance from the middle, metres before the axles' mid-point */
const FRONT: P2[] = [[0, 2.075], [0.374, 2.095], [0.55, 2.134], [0.7, 2.115], [0.79, 2.04], [0.822, 1.9], [0.828, 1.68]];
const REAR: P2[] = [[0.272, -2.315], [0.45, -2.303], [0.62, -2.265], [0.74, -2.2], [0.81, -2.08], [0.835, -1.89]];

/** the bumpers, the two overriders and the frame of the number plate: thin chrome pieces that would melt into the body */
function byHand(c: HandMade): void {
  for (const [blade, low, high, out] of [[FRONT, 0.414, 0.474, 1], [REAR, 0.456, 0.52, -1]] as const) {
    const at = (y: number, over = 0): V3[] => blade.map(([x, z]) => [x, y, z + over * out]);
    c.strip(at(high), at(low), 1, 'chrome', false);
    const edge = [...at(high, 0.003), ...at(low, 0.003).reverse()];
    c.line(out > 0 ? edge : [...edge, edge[0]], 1, 'chrome');
  }
  c.plate([[0.112, 0.285, 2.11], [0.112, 0.43, 2.15], [0.134, 0.448, 2.15], [0.156, 0.43, 2.15], [0.156, 0.285, 2.11]], 2, 'chrome');
  const frame: V3[] = [[0, 0.602, -2.325], [0.188, 0.602, -2.325], [0.188, 0.4, -2.305], [0, 0.4, -2.305]];
  c.plate(frame, 1, 'chrome', false).line(frame, 1, 'chrome');
  c.line([[0, 0.548, -2.328], [0.152, 0.548, -2.328], [0.152, 0.4, -2.312]], 2, 'chrome');
}

/**
 * Chevrolet Corvette of 1961 with the hard top, from the model by Nathaniel
 * Onandia. The year reads from the shape: four headlamps (from 1958), the tail
 * with a sharp edge and four round lamps (from 1961), and coves in a second
 * colour with a bright edge and three spears (until 1961). Checked on
 * photographs of 1961 cars.
 *
 * Remade by hand: bumpers, overriders, the frame of the number plate. Left
 * out: badges, lettering, plates, wipers, aerial, inside, and the one door
 * mirror, because the format is symmetrical.
 */
export const CORVETTE_C1: Recipe = {
  id: 'chevrolet-corvette-c1',
  credit: {
    title: '1961 Chevrolet Corvette', author: 'Nathaniel Onandia',
    source: 'https://sketchfab.com/3d-models/1961-chevrolet-corvette-8cddfa57a7d749adb5ddc279d3a56393',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  turned: -168.493,
  strip: [{ of: /^(Floor|material)$/, lo: [0, -1e6, -1e6], hi: [1e6, 1e6, 1e6] }],
  // the chrome is one part: its wheels, aerial, mirror and wipers are told apart by where they are
  split: [
    { of: /^(MSilver|MBlue)$/, lo: [0.5, 0, 0.98], hi: [1.1, 0.58, 1.62], as: 'off' },
    { of: /^(MSilver|MBlue)$/, lo: [0.5, 0, -1.62], hi: [1.1, 0.58, -0.98], as: 'off' },
    { of: /^MSilver$/, lo: [0.5, 0.84, -1.7], hi: [0.7, 2, -1.5], as: 'off' },
    { of: /^MSilver$/, lo: [0.69, 0.87, -0.25], hi: [0.95, 1.05, 0.15], as: 'off' },
    { of: /^MSilver$/, lo: [0.72, 0.78, -0.25], hi: [0.95, 0.9, 0.15], as: 'off' },
    // redone as flat pieces: the bumpers with their overriders, the frame of the number plate
    { of: /^MSilver$/, lo: [0, 0.4, 1.65], hi: [1.1, 0.49, 2.3], as: 'off' },
    { of: /^MSilver$/, lo: [0.2, 0.44, -2.5], hi: [1.1, 0.54, -1.85], as: 'off' },
    { of: /^MSilver$/, lo: [0.08, 0.15, 2.05], hi: [0.18, 0.4, 2.3], as: 'off' },
    { of: /^MSilver$/, lo: [0, 0.3, -2.5], hi: [0.2, 0.64, -2], as: 'off' },
    { of: /^MSilver$/, lo: [0, 0.9, 0.28], hi: [0.45, 1, 0.45], as: 'off' },
  ],
  // the walls behind the wheels: the arches are longer than the tool closes by itself
  patch: [
    { as: 'wall', corners: [[0.6, 0.28, 0.75], [0.6, 0.28, 1.78], [0.6, 0.72, 1.78], [0.6, 0.72, 0.75]] },
    { as: 'wall', corners: [[0.64, 0.3, -0.87], [0.64, 0.3, -1.9], [0.64, 0.72, -1.9], [0.64, 0.72, -0.87]] },
    // and across the car between the wheels: the sill is a thin sheet with nothing inside
    ...[0.76, -0.88].map((z) => ({ as: 'wall', corners: [[0, 0.178, z], [0.79, 0.178, z], [0.83, 0.26, z], [0.85, 0.36, z], [0.85, 0.6, z], [0, 0.6, z]] as V3[] })),
  ],
  // the hard top is almost flat across, and its outline broke seen from the front: domed by 8 mm in the middle
  // the roof rounder by 3 cm: its outline broke into dashes
  shape: crowned({ from: 1.23, side: 0.55, at: -0.36, half: 0.42 }, { down: 0.03 }, ([x, y, z]) => [x, y + 0.008 * Math.max(0, Math.min(1, (y - 1.24) / 0.05)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.35) / 0.7) ** 4), z]),
  discard: /^(off|MBlackout|TireMAT_MAT|StainedTires_MAT|Leather|MLicense|BaseBlinn|MMirror)$/,
  widthOf: /^MBlue$/,
  tyres: /^TireMAT_MAT$/,
  shells: [],
  // the mouth and the two openings beside it: lids, with the edges drawn on them
  plugs: [{ view: 'front', lo: [0, 0.31], hi: [0.42, 0.6], width: 0.32 }, { view: 'front', lo: [0.47, 0.32], hi: [0.76, 0.57], width: 0.28 }],
  bodyTriangles: 400,
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  tidy: 0.0015,
  fill: { side: 0.03, front: 0.04, rear: 0.03, top: 0.03 },
  lines: [
    // arches and sill, one line
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.758, 0.206], [1.744, 0.326], [1.704, 0.446], [1.614, 0.566], [1.494, 0.652], [1.374, 0.696], [1.254, 0.702], [1.114, 0.666], [0.994, 0.566], [0.844, 0.346], [0.748, 0.178], [-0.87, 0.178], [-0.9, 0.326], [-0.946, 0.486], [-1.026, 0.606], [-1.126, 0.67], [-1.306, 0.698], [-1.486, 0.67], [-1.626, 0.586], [-1.746, 0.436], [-1.846, 0.302]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the cove behind the front wheel, in the second colour; its crease and the three bright spears
    { kind: 'laid', view: 'side', through: [[1.254, 0.712], [1.034, 0.692], [0.734, 0.676], [0.434, 0.666], [0.204, 0.658], [0, 0.634], [-0.2, 0.6], [-0.366, 0.556], [-0.456, 0.516], [-0.492, 0.472], [-0.466, 0.422], [-0.366, 0.39], [-0.2, 0.376], [0.134, 0.364], [0.5, 0.364], [0.844, 0.364]], rank: 1, tone: 'second' },
    { kind: 'laid', view: 'side', through: [[0.734, 0.676], [0.494, 0.366]], rank: 2, tone: 'second' },
    ...[0, 1, 2].map((i): LineRule => ({ kind: 'laid', view: 'side', through: [[0.498 - i * 0.037, 0.586 - i * 0.06], [0.67 - i * 0.04, 0.586 - i * 0.06]], rank: 2, tone: 'chrome' })),
    // door
    { kind: 'laid', view: 'side', through: [[-0.65, 0.846], [-0.726, 0.786], [-0.76, 0.646], [-0.76, 0.56], [-0.746, 0.446], [-0.706, 0.366], [-0.626, 0.336], [0.104, 0.336], [0.174, 0.376], [0.2, 0.506], [0.204, 0.646], [0.184, 0.786], [0.134, 0.832], [0.034, 0.86]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.67, 0.757], [-0.52, 0.757]], rank: 3, tone: 'chrome' },
    // hard top: side glass, rear window right round, the foot of it all
    { kind: 'laid', view: 'side', through: [[-0.666, 0.866], [-0.55, 1.16], [-0.446, 1.178], [-0.206, 1.182], [-0.016, 1.156], [-0.05, 1.076], [-0.116, 0.946], [-0.166, 0.876], [-0.666, 0.866]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.55, 1.16], [-0.686, 1.126], [-0.816, 1.056], [-0.966, 0.89], [-0.666, 0.866]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.182], [0.3, 1.164], [0.5, 1.146], [0.564, 1.112], [0.6, 1.07]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.212], [0.274, -1.202], [0.474, -1.178], [0.574, -1.098], [0.624, -0.978], [0.654, -0.778], [0.674, -0.678]], rank: 1, tone: 'chrome' },
    // windscreen
    { kind: 'laid', view: 'front', through: [[0, 0.955], [0.274, 0.944], [0.474, 0.924], [0.614, 0.894], [0.678, 0.886], [0.654, 0.986], [0.608, 1.116], [0.564, 1.166], [0.474, 1.202], [0.274, 1.218], [0, 1.222]], rank: 1, tone: 'glass' },
    // wings: the bright strip on their crest
    { kind: 'laid', view: 'top', through: [[0.633, 2.08], [0.634, 1.5], [0.634, 1], [0.634, 0.58]], rank: 1, tone: 'chrome' },
    // bonnet and its two ridges
    { kind: 'laid', view: 'top', through: [[0, 1.816], [0.39, 1.812], [0.428, 1.77], [0.436, 1], [0.438, 0.6], [0.4, 0.556], [0, 0.554]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.27, 0.6], [0.27, 1.56], [0.31, 1.63], [0.345, 1.56], [0.34, 0.6]], rank: 2 },
    // nose: rims of the lamps in pairs, mouth, the two smaller ones
    { kind: 'laid', view: 'front', through: shut([[0.632, 0.785], [0.6, 0.802], [0.548, 0.808], [0.49, 0.785], [0.46, 0.73], [0.465, 0.67], [0.5, 0.638], [0.548, 0.626], [0.6, 0.632], [0.632, 0.646], [0.665, 0.632], [0.716, 0.626], [0.77, 0.642], [0.804, 0.69], [0.8, 0.75], [0.77, 0.795], [0.716, 0.808], [0.665, 0.802]]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.586], [0.2, 0.584], [0.32, 0.576], [0.375, 0.555], [0.398, 0.515], [0.402, 0.44], [0.395, 0.38], [0.36, 0.342], [0.3, 0.328], [0, 0.322]], rank: 1, tone: 'chrome', filled: true },
    ...[0.548, 0.512, 0.375].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.36, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: shut([[0.488, 0.47], [0.5, 0.53], [0.56, 0.552], [0.64, 0.555], [0.695, 0.53], [0.73, 0.47], [0.73, 0.415], [0.7, 0.35], [0.64, 0.326], [0.56, 0.338], [0.5, 0.37]]), rank: 1, tone: 'chrome', filled: true },
    // tail: the crisp edge right round, boot lid
    { kind: 'laid', view: 'rear', through: [[0, 0.697], [0.3, 0.697], [0.6, 0.696], [0.75, 0.695]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.16, 0.695], [-1.9, 0.697], [-1.6, 0.7], [-1.36, 0.71]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, -1.234], [0.5, -1.234], [0.534, -1.27], [0.53, -1.9], [0.516, -2.18], [0.48, -2.23], [0.3, -2.25], [0, -2.256]], rank: 2 },
  ],
  extra: byHand,
  lamps: { head: HEAD.map(([x, y]) => ring(x, y, 0.072)), tail: TAIL.map(([x, y]) => ring(x, y, 0.045, 12)), reverse: null },
};
