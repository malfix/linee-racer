import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];
/** the opening of a wheel arch, from the front to the back: centre, radius, the angles (degrees from straight ahead) where it ends */
const arch = (z: number, y: number, r: number, from: number, to: number): P2[] =>
  Array.from({ length: 13 }, (_, i) => { const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180; return [z + r * Math.cos(a), y + r * Math.sin(a)]; });
/** the rear one is not round: lower, and longer towards the bumper */
const REAR_ARCH: P2[] = [[-0.873, 0.304], [-0.887, 0.352], [-0.905, 0.404], [-0.925, 0.449], [-0.96, 0.499], [-1, 0.534], [-1.045, 0.56], [-1.1, 0.581], [-1.155, 0.591],
  [-1.21, 0.591], [-1.26, 0.583], [-1.305, 0.57], [-1.355, 0.545], [-1.415, 0.517], [-1.45, 0.482], [-1.48, 0.441], [-1.502, 0.399], [-1.525, 0.349], [-1.534, 0.291]];

/**
 * Fiat Uno Turbo i.e., the second series of 1989 (low lamps, the grille in the
 * colour of the car, 1.4 engine), from the model by boitaloran. The exhaust,
 * the fuel cap and the aerial are left out: a drawing is the same left and right.
 */
export const UNO_TURBO: Recipe = {
  id: 'fiat-uno-turbo',
  credit: {
    title: 'Fiat Uno Turbo I.E Mk2', author: 'boitaloran',
    source: 'https://sketchfab.com/3d-models/fiat-uno-turbo-ie-mk2-56df35ff788e4c2a8ca59fcec5fe7158',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: 'quarter',
  // the aerial
  strip: [{ of: /^Ailes avt.*\/(Noir|Chrome)$/, lo: [0, 1.055, -0.05], hi: [0.7, 1.5, 0.05] }],
  split: [{ of: /^Ailes avt/, lo: [0.7, 0.84, 0.4], hi: [1, 1.03, 0.66], as: 'mirrors' },
    { of: /^Cercle_0\/Argent$/, lo: [0, 0, -2], hi: [0.8, 0.4, -1], as: 'exhaust' },
    { of: /^Ailes avt.*\/Noir$/, lo: [0, 0.92, 0.6], hi: [0.5, 1.05, 0.84], as: 'wipers' },
    { of: /^Plan\.007_5\/Noir$/, lo: [0, 0.905, -1.9], hi: [0.34, 1.02, -1.5], as: 'wipers' },
    // the lining of the wheel wells: a flat wall further in takes its place (`patch`)
    ...[1.181, -1.181].map((z) => ({ of: /^(Ailes avt.*|Cercle_0|Plan\.006_2)\/Noir$/, lo: [0.3, 0, z - 0.37] as V3, hi: [0.67, 0.75, z + 0.37] as V3, as: 'lining' }))],
  // behind the slot of the chin, open towards the road in the model
  patch: [{ as: 'chin', corners: [[0, 0.165, 1.835], [0.64, 0.165, 1.77], [0.66, 0.42, 1.8], [0, 0.42, 1.865]] },
    // the recess of the plate, shut: its edge is a line
    { as: 'chin', corners: [[0, 0.575, -1.738], [0.288, 0.575, -1.722], [0.288, 0.805, -1.716], [0, 0.805, -1.728]] },
    ...[1.181, -1.181].map((z) => ({ as: 'well', corners: [[0.52, 0.2, z - 0.36], [0.52, 0.66, z - 0.36], [0.52, 0.66, z + 0.36], [0.52, 0.2, z + 0.36]] as V3[] }))],
  // kept: bumpers, body, tailgate, sills with the floor; not the wires of the rear window, the badges, the interior
  discard: /^(?!((Cercle_0|Ailes avt\.002_1|Plan\.007_5|Plan\.020_7)\/|Plan\.006_2\/Noir$|(mirrors|chin|well)$))|\/(Brun|pNEU|Eclair|Bleu|Plak|Tissu_portes|Cuir)$/,
  widthOf: /^(Ailes avt\.002_1|Cercle_0)\//,
  widthBelow: 0.4,
  heightOf: /^Ailes avt.*\/Carrosserie$/,
  tyres: /^Plan\.019_6\/pNEU$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 22 }],
  bodyTriangles: 335,
  // the roof is almost flat from side to side, and seen from behind its outline broke: domed by 2 cm in the middle;
  // the floor behind the rear bumper hung lower than its edge; the moulding of the rear arch, 1.5 cm less proud: its ledge showed as a stray line
  shape: ([x, y, z]) => [z < -0.9 && y > 0.54 ? Math.min(x, 0.765) : x, z < -1.54 ? Math.max(y, 0.205) : y + 0.02 * Math.max(0, Math.min(1, (y - 1.3) / 0.05)) * Math.max(0, 1 - (x / 0.55) ** 2) * Math.max(0, 1 - ((z + 0.6) / 0.95) ** 4), z],
  fill: { side: 0.05, front: 0.09, rear: 0.22, top: 0.06 },
  // four broad spokes
  wheel: { rim: 0.67, spokes: 4, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.3], [0.25, 0.29], [0.475, 0.258], [0.505, 0.29], [0.655, 0.69], [0.645, 0.73], [0.55, 0.8], [0.4, 0.852], [0.2, 0.883], [0, 0.892]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut([[-0.394, 1.306], [0.088, 1.296], [0.186, 1.276], [0.522, 0.986], [0.61, 0.9], [-0.384, 0.892]]), rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut([[-0.484, 1.316], [-1.114, 1.3], [-1.158, 1.276], [-1.344, 0.996], [-1.362, 0.95], [-1.324, 0.904], [-1.274, 0.892], [-0.474, 0.892]]), rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 1.33], [0.3, 1.326], [0.439, 1.317], [0.46, 1.29], [0.545, 0.973], [0.53, 0.923], [0.49, 0.911], [0, 0.905]], rank: 1, tone: 'glass', filled: true },
    // roof: the strips of the gutters (black on the car, here in its colour: seen from the side the far one is the outline of the roof, which showed as broken strokes of two colours), the edge of the tailgate, whose seam goes down the pillar to the bumper
    { kind: 'laid', view: 'top', through: [[0.466, 0.236], [0.47, -0.3], [0.466, -1.254], [0.25, -1.268], [0, -1.27]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.43, 0.22], [0.432, -0.3], [0.43, -1.25]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.258, 1.346], [-1.36, 1.2], [-1.48, 1.03], [-1.554, 0.9], [-1.574, 0.82], [-1.58, 0.506]], rank: 1 },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.506, 0.17], ...arch(1.19, 0.291, 0.311, 2, 175), [0.876, 0.2], [-0.856, 0.206], ...REAR_ARCH, [-1.534, 0.21]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the black mouldings: round the arches and along the side
    { kind: 'laid', view: 'side', through: [[1.845, 0.53], [1.65, 0.536], [1.422, 0.542], [1.31, 0.605], [1.182, 0.63], [1.05, 0.607], [0.936, 0.53], [0, 0.53], [-0.92, 0.53], [-1.03, 0.594], [-1.18, 0.62], [-1.32, 0.592], [-1.424, 0.516], [-1.64, 0.49]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.915, 0.5], [0, 0.5], [-0.908, 0.5]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[0.848, 0.322], [0, 0.322], [-0.85, 0.322]], rank: 1, tone: 'trim' },
    // door
    { kind: 'laid', view: 'side', through: [[0.64, 0.945], [0.696, 0.92], [0.708, 0.526], [0.7, 0.326]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.446, 1.366], [-0.438, 0.776], [-0.414, 0.506], [-0.38, 0.326]], rank: 1 },
    { kind: 'laid', view: 'side', through: shut([[-0.445, 0.8], [-0.475, 0.77], [-0.475, 0.715], [-0.435, 0.69]]), rank: 3, tone: 'trim' },
    // bonnet: seams, the two creases, the slot of the vent in front of the glass
    { kind: 'laid', view: 'top', through: [[0.596, 1.786], [0.612, 1.4], [0.636, 0.766]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.326, 1.72], [0.34, 1.4], [0.356, 1.026]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 1.056], [0.2, 1.046], [0.34, 1.02], [0.362, 0.9]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 0.995], [0.31, 0.968], [0.31, 0.936], [0, 0.955]], rank: 2, tone: 'trim' },
    // nose: edge of the bonnet, the slots of the grille, lamps with their indicators
    { kind: 'laid', view: 'front', through: [[0, 0.684], [0.3, 0.684], [0.601, 0.682]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.646], [0.314, 0.646], [0.314, 0.605], [0, 0.605]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.594], [0.312, 0.594], [0.31, 0.554], [0, 0.554]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.368, 0.682], [0.601, 0.682], [0.6, 0.548], [0.35, 0.548]]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0.601, 0.682], [0.65, 0.678], [0.69, 0.62], [0.702, 0.55], [0.6, 0.548]], rank: 1, tone: 'chrome' },
    // front bumper: upper edge, intake, the red line, fog lamps, chin
    { kind: 'laid', view: 'front', through: [[0, 0.53], [0.4, 0.53], [0.68, 0.53]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.512], [0.406, 0.512], [0.39, 0.402], [0, 0.402]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.457], [0.398, 0.457]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.388, 0.366], [0.55, 0.366], [0.7, 0.356]], rank: 1, tone: 'body' },
    { kind: 'laid', view: 'side', through: [[1.815, 0.352], [1.7, 0.342], [1.51, 0.332]], rank: 1, tone: 'body' },
    { kind: 'laid', view: 'side', through: [[1.504, 0.172], [1.65, 0.172], [1.8, 0.176]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.68, 0.174], [0.5, 0.172], [0.366, 0.172]], rank: 1 },
    { kind: 'laid', view: 'front', through: shut([[0.522, 0.312], [0.654, 0.312], [0.632, 0.222], [0.518, 0.214]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.224], [0.366, 0.224], [0.356, 0.17], [0, 0.17]], rank: 2, tone: 'trim', filled: true },
    // the glass of the mirror
    { kind: 'free', through: [[0.775, 0.99, 0.51], [0.925, 0.988, 0.48], [0.936, 0.89, 0.48], [0.92, 0.88, 0.482], [0.78, 0.882, 0.508], [0.77, 0.9, 0.51], [0.775, 0.99, 0.51]], rank: 2, tone: 'chrome' },
    // tail: the recess of the plate, bumper and its red line
    { kind: 'laid', view: 'rear', through: [[0, 0.8], [0.27, 0.8], [0.29, 0.784], [0.284, 0.594], [0.27, 0.58], [0, 0.58]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.724], [0.284, 0.724]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.488], [0.4, 0.488], [0.7, 0.488]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.372], [0.4, 0.372], [0.7, 0.372]], rank: 1, tone: 'body' },
    { kind: 'laid', view: 'side', through: [[-1.68, 0.37], [-1.62, 0.366], [-1.533, 0.346]], rank: 1, tone: 'body' },
    { kind: 'laid', view: 'rear', through: [[0.508, 0.656], [0.7, 0.656]], rank: 2, tone: 'trim' },
  ] satisfies LineRule[],
  lamps: { head: /\/Phare$/, tail: [[[0.502, 0.512], [0.502, 0.7], [0.524, 0.754], [0.6, 0.756], [0.66, 0.756], [0.69, 0.752], [0.71, 0.64], [0.716, 0.512], [0.66, 0.512], [0.6, 0.512]]], reverse: null },
};
