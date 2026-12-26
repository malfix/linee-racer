import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the two round lamps of each side of the tail: distance from the middle; height, radius */
const LAMPS = [0.495, 0.687], LAMP_Y = 0.734, LAMP_R = 0.08;
/** the two round headlamps of each side, the large one next to the bonnet: distance from the middle, height, radius */
const HEAD = [[0.588, 0.624, 0.05], [0.704, 0.63, 0.036]];
/** the slanted gill behind the front wheel; the second is as far forward as SECOND */
const GILL: P2[] = [[0.676, 0.568], [0.746, 0.568], [0.656, 0.318], [0.63, 0.292], [0.566, 0.288]], SECOND = 0.126;

/** Ferrari 550 Maranello, from the model by IsaacOldton */
export const F550: Recipe = {
  id: 'ferrari-550-maranello',
  credit: {
    title: '1996 Ferrari 550 Maranello', author: 'IsaacOldton',
    source: 'https://sketchfab.com/3d-models/1996-ferrari-550-maranello-6933508ef0124e638b01bd93ab0fbb15',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: true,
  split: [{ of: /^Dorrs\//, lo: [0.822, 0.885, 0.1], hi: [1.2, 1.1, 0.45], as: 'mirrors' },
    { of: /^Window Rubbers\//, lo: [0, 0.8, 0.56], hi: [0.62, 1.2, 0.84], as: 'wipers' }],
  // kept: the parts of the body, by their names in the model; the rest is interior, wheels, badges, lettering and screws
  discard: /^(?!(Dorrs|BUMPERPLAST|FBUMPERPAST|SIDESKBLACK|BACKGLASSFLAT|017|Headlights Glass|hlstructure|REARWINDIW|WINSHIELD|WINSHIELDFRONTBLACK|Window Black Back|Side Windows|Window Dark Small|Window Rubbers|SMILE|glasssmile|surroundsmile|GRIDFRONT|GRIDFRONTSURROUND|GRIDSIDESBACK|GRIDSIDESBACKRUBBER|SURROUNDBACK|gRIDBACK|VENT|SURROUND|RUBBER|INT|BL INT|REDGLASS|ANUS|FRONTSHADOW|black|SHADOW)\/|mirrors$)/,
  widthOf: /^Dorrs\//,
  widthBelow: 0.6,
  tyres: /^tire |^Tire /,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 435,
  // wide enough to close the mouth, the lamp and exhaust recesses and the small intakes behind the side windows: their edges
  // are lines, and an open lamp recess or door handle leaves folds in the surface that show as strokes across the tail and the door
  fill: { side: 0.055, front: 0.09, rear: 0.28, top: 0.06 },
  wheel: { rim: 0.69, spokes: 5, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.775], [0.3, 0.76], [0.52, 0.712], [0.68, 0.645], [0.75, 0.595], [0.765, 0.555], [0.715, 0.39], [0.65, 0.19], [0.607, 0.04], [0.592, -0.012], [0.55, -0.022], [0.326, 0.008], [0, 0.028]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[0.32, 0.848], [0.3, 0.9], [0.188, 0.99], [0.062, 1.068], [-0.098, 1.14], [-0.298, 1.18], [-0.498, 1.194], [-0.698, 1.182], [-0.84, 1.156], [-0.998, 1.112], [-1.198, 1.058], [-1.39, 1.008], [-1.414, 0.988], [-1.378, 0.968], [-1.098, 0.932], [-0.754, 0.886], [-0.498, 0.864], [-0.198, 0.852], [0.32, 0.848]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.866], [0.48, -0.868], [0.522, -0.885], [0.536, -0.92], [0.557, -1.19], [0.574, -1.49], [0.555, -1.61], [0.477, -1.69], [0.326, -1.74], [0.153, -1.758], [0, -1.758]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.79, 1.16], [-0.756, 0.89]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    // the lip of the wings has a crease of its own just outside the edge: many points, to stay on the edge
    { kind: 'trace', view: 'side', snap: 0.004, through: [[1.612, 0.17], [1.594, 0.403], [1.575, 0.475], [1.541, 0.542], [1.491, 0.598], [1.43, 0.642], [1.362, 0.674], [1.288, 0.69], [1.212, 0.69], [1.138, 0.676], [1.067, 0.647], [1.004, 0.603], [0.952, 0.546], [0.916, 0.479], [0.892, 0.406], [0.882, 0.33], [0.878, 0.268], [0.892, 0.118], [-0.908, 0.118], [-0.882, 0.268], [-0.884, 0.33], [-0.9, 0.404], [-0.925, 0.475], [-0.962, 0.539], [-1.009, 0.598], [-1.069, 0.644], [-1.138, 0.674], [-1.212, 0.688], [-1.288, 0.688], [-1.362, 0.674], [-1.432, 0.645], [-1.492, 0.599], [-1.54, 0.54], [-1.577, 0.476], [-1.604, 0.405], [-1.62, 0.33], [-1.63, 0.168]], rank: 1, rim: true, round: true, tol: 0.003 },
    // the two gills behind the front wheel
    { kind: 'laid', view: 'side', through: shut(GILL), rank: 1 },
    { kind: 'laid', view: 'side', through: shut(GILL.map(([z, y]) => [z + SECOND, y])), rank: 1 },
    // the haunch over the rear wheel, which ends in the door
    { kind: 'laid', view: 'side', through: [[-2.08, 0.852], [-1.9, 0.87], [-1.7, 0.884], [-1.5, 0.886], [-1.3, 0.884], [-1.14, 0.882], [-0.98, 0.874], [-0.8, 0.85], [-0.66, 0.812], [-0.6, 0.78]], rank: 1, filled: true },
    // door and sill
    { kind: 'trace', view: 'side', through: [[0.44, 0.84], [0.512, 0.728], [0.502, 0.508], [0.478, 0.272]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.754, 0.888], [-0.818, 0.858], [-0.824, 0.708], [-0.798, 0.528], [-0.72, 0.272]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.874, 0.268], [0, 0.268], [-0.878, 0.268]], rank: 2 },
    // bonnet: its edges, the scoop, the two swellings either side of it
    { kind: 'trace', view: 'top', through: [[0.754, 1.81], [0.829, 1.19], [0.829, 0.69], [0.775, 0.61]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.168, 1.776], [0.168, 1.79], [0.135, 1.97], [0.105, 2.045], [0.07, 2.066], [0, 2.07]], rank: 2 },
    // the opening itself, a flat slot: its lower edge is straighter than the hollow in front of it
    { kind: 'free', through: [[0, 0.774, 1.744], [0.146, 0.766, 1.744], [0.17, 0.762, 1.756], [0.172, 0.752, 1.776], [0.15, 0.739, 1.79], [0.1, 0.732, 1.796], [0, 0.728, 1.8]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.575, 0.93], [0.531, 1.41], [0.456, 1.89]], rank: 2 },
    // nose: lower edge of the bonnet, mouth, fog lamps, black chin
    { kind: 'laid', view: 'front', through: [[0, 0.552], [0.43, 0.552], [0.7, 0.55], [0.79, 0.55]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.998, 0.55], [1.8, 0.549], [1.544, 0.549]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.428], [0.3, 0.428], [0.564, 0.428], [0.579, 0.408], [0.51, 0.348], [0.412, 0.314], [0.2, 0.296], [0, 0.292]], rank: 1, tone: 'chrome', filled: true },
    ...[0.396, 0.363, 0.332].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.22, y], [0.44, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0.46, 0.426], [0.46, 0.333]], rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: shut(round(0, 0, 1, 12).map(([x, y]) => [0.605 + 0.11 * x, 0.288 + 0.036 * y])), rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.224], [0.3, 0.224], [0.55, 0.224]], rank: 2, tone: 'trim', filled: true },
    // the glass over the headlamps; the lamps that light up are the two round ones under it
    { kind: 'outline', view: 'front', of: /^(Headlights Glass|hlstructure)\//, rank: 1, tone: 'chrome', grow: 0.004 },
    // the glass of the mirror; its stalk is left to the outline of the surface
    { kind: 'free', through: [[0.905, 0.9, 0.23], [0.976, 0.906, 0.206], [1.018, 0.92, 0.198], [1.042, 0.944, 0.182], [1.04, 0.966, 0.18], [1.02, 0.99, 0.188], [0.988, 1.004, 0.2], [0.922, 1.01, 0.224], [0.896, 0.99, 0.236], [0.892, 0.93, 0.24], [0.905, 0.9, 0.23]], rank: 2 },
    // tail: edge of the lid, lid, bumper, plate, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 0.936], [0.3, 0.93], [0.473, 0.912], [0.628, 0.872], [0.75, 0.838], [0.79, 0.79]], rank: 1 },
    { kind: 'trace', view: 'top', through: [[0.557, -1.64], [0.557, -1.76], [0.477, -2.13]], rank: 2 },
    { kind: 'trace', view: 'rear', through: [[0.473, 0.91], [0.337, 0.636]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.63], [0.4, 0.63], [0.5, 0.63], [0.58, 0.63], [0.64, 0.63], [0.69, 0.63], [0.73, 0.63], [0.77, 0.63], [0.8, 0.63]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.1, 0.63], [-1.95, 0.63], [-1.8, 0.63], [-1.458, 0.63]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.544], [0.3, 0.544], [0.318, 0.52], [0.29, 0.418], [0, 0.418]], rank: 2 },
    // the lamps stand just clear of the surface, each on a plane that leans as the tail does there: laid on it they lose their round shape
    ...LAMPS.map((x, i): LineRule => ({ kind: 'free', through: shut(round(x, LAMP_Y, LAMP_R, 18)).map(([h, y]) => [h, y, [-2.195, -2.152][i] + [0.15, 0.25][i] * (h - x) + [0.14, 0.25][i] * (y - LAMP_Y)]), rank: 1 })),
    { kind: 'laid', view: 'rear', through: [[0.41, 0.31], [0.43, 0.355], [0.52, 0.408], [0.65, 0.414], [0.74, 0.395], [0.758, 0.35], [0.735, 0.31], [0.65, 0.298], [0.41, 0.31]], rank: 1, filled: true },
    ...[0.625, 0.7].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, 0.356, 0.035, 10)), rank: 2, tone: 'chrome', filled: true })),
  ],
  lamps: { head: HEAD.map(([x, y, r]) => round(x, y, r, 12)), tail: LAMPS.map((x) => round(x, LAMP_Y, LAMP_R * 0.55, 10)), reverse: null },
};
