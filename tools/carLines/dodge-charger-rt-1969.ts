import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

/** the bonnet stands open in the model: its hinge (height, along the car) and how far it is turned down to shut it */
const HINGE = { y: 0.93, z: 1.0 }, SHUT = (40 * Math.PI) / 180;
const SILL = 0.302;
/** the bonnet shut, and the foot of the sill level: the model ends it a little higher under the door than next to it */
const corrected = ([x, y, z]: V3): V3 => {
  if (y < SILL + 0.02 && z > -1.09 && z < 1.075) return [x, SILL, z];
  const dz = z - HINGE.z, dy = y - HINGE.y;
  if (Math.abs(x) > 0.68 || dz < 0 || dy < dz * 0.35) return [x, y, z];
  const c = Math.cos(SHUT), s = Math.sin(SHUT);
  return [x, HINGE.y + dy * c - dz * s, HINGE.z + dz * c + dy * s];
};

const circle = (x: number, y: number, z: number, r: number): V3[] =>
  Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((i / 8) * 2 * Math.PI), y + r * Math.sin((i / 8) * 2 * Math.PI), z]);

/**
 * Dodge Charger R/T of 1969, from the model by Ilya_1392: the grille parted in
 * the middle and the two long tail lamps are of that year alone. The model has
 * the bonnet and the left door open: the bonnet is turned down on its hinge, and
 * the side is drawn from the right.
 */
export const CHARGER_RT: Recipe = {
  id: 'dodge-charger-rt-1969',
  credit: {
    title: 'Dodge Charger 1969', author: 'Ilya_1392',
    source: 'https://sketchfab.com/3d-models/dodge-charger-1969-5d0a26841d5145289b72b7198469d872',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  fromRight: true,
  shape: corrected,
  // kept: the parts of the body, by their names in the model; the rest is interior, engine, chassis and screws
  discard: /^(?!(Back_bumper|Back_fenders|Back_panel|Back_window|Back_headlight|Door_R|Fog_light_glass|Frame_(Windshield.*|back|back_window|doors_R|doors_front_R|doors_window_[12]_R|headlight|radiator|side|side_front)|Front_(bumper|bumper_but|fenders|frame|pillar)|Hood|Hood_radiator|Radiator_grille_frame_[12]|Rear_light_frame_[12]|Roof|Sealant_(Windshield|side).*|Side_window|Small_window.*R|Trunk|Trunk_low|Windshield|Side_mirror.*_R)_low\/|pane$)/,
  widthOf: /^(Back_fenders|Front_fenders)_low\//,
  heightOf: /^Roof_low\//,
  tyres: /^Wheels_/,
  shells: [{ of: /^Side_mirror_(housing|mounting)_R/, tone: 'body', triangles: 36 }],
  // the door window is wound down in the model
  patch: [{ as: 'pane', corners: [[0.8, 0.925, -0.56], [0.65, 1.255, -0.56], [0.65, 1.255, 0.2], [0.8, 0.925, 0.36]] },
    // the grille and the gap under the bumper, open to the engine bay
    { as: 'pane', corners: [[0, 0.77, 2.33], [0.8, 0.77, 2.33], [0.8, 0.55, 2.33], [0, 0.55, 2.33]] },
    { as: 'pane', corners: [[0, 0.56, 2.33], [0.62, 0.56, 2.33], [0.62, 0.4, 2.28], [0, 0.4, 2.28]] },
    // the walls behind the wheels: the arches are longer than the tool closes by itself
    ...[1.475, -1.505].map((z) => ({ as: 'pane', corners: [[0.6, 0.34, z - 0.42], [0.6, 0.72, z - 0.42], [0.6, 0.72, z + 0.42], [0.6, 0.34, z + 0.42]] as V3[] }))],
  bodyTriangles: 350,
  tidy: 0.003,
  // the grille, the recess of the tail lamps and the hollows of the bonnet and of the door are closed: their edges are lines
  fill: { side: 0.05, front: 0.14, rear: 0.12, top: 0.05 },
  wheel: { rim: 0.58, spokes: 5, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.854], [0.336, 0.838], [0.585, 0.796], [0.689, 0.755], [0.761, 0.66], [0.616, 0.253], [0.49, 0.325], [0.315, 0.367], [0, 0.398]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.7, 0.94], [0.24, 1.246], [-0.16, 1.25], [-0.543, 1.238], [-0.896, 1.139], [-1.103, 1.05], [-1.128, 1.025], [-1.12, 0.988], [-1.05, 0.974], [-0.52, 0.948], [0.1, 0.94], [0.7, 0.94]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[-0.52, 1.235], [-0.436, 0.946]], rank: 2, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[0.19, 1.235], [0.262, 0.944]], rank: 2, tone: 'glass', filled: true },
    // the rear window, sunk between the two pillars that run down to the tail
    { kind: 'laid', view: 'top', through: [[0, -1.219], [0.357, -1.24], [0.481, -1.28], [0.545, -1.354], [0.552, -1.572], [0, -1.578]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0.557, -1.36], [0.566, -1.6], [0.62, -2.0], [0.668, -2.313], [0.776, -1.458], [0.8, -1.137]], rank: 1 },
    // arches, and the sill between their feet: straight, as a traced one would climb to the lower edge of the door
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.89, 0.37], [1.879, 0.455], [1.842, 0.558], [1.717, 0.647], [1.5, 0.666], [1.344, 0.658], [1.24, 0.61], [1.168, 0.548], [1.101, 0.444], [1.056, SILL]], rank: 1, rim: true, clear: 0.04, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.006, through: [[-1.078, SILL], [-1.099, 0.465], [-1.12, 0.548], [-1.149, 0.598], [-1.197, 0.647], [-1.259, 0.676], [-1.373, 0.687], [-1.58, 0.683], [-1.68, 0.67], [-1.75, 0.635], [-1.817, 0.583], [-1.881, 0.496], [-1.925, 0.41]], rank: 1, rim: true, clear: 0.04, round: true, tol: 0.004 },
    { kind: 'free', through: [[0.846, SILL, 1.05], [0.85, SILL, 0.5], [0.85, SILL, -0.5], [0.846, SILL, -1.076]], rank: 1 },
    // the shoulder, with its kick up behind the door, and the crease halfway down
    { kind: 'laid', view: 'side', through: [[2.38, 0.79], [2.236, 0.828], [2, 0.849], [1.5, 0.88], [0.8, 0.893], [0.3, 0.9], [-0.1, 0.913], [-0.52, 0.93], [-1.0, 0.944], [-1.47, 0.95], [-1.95, 0.927], [-2.69, 0.88]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[2.38, 0.688], [1.5, 0.712], [0.82, 0.718], [-0.5, 0.728], [-1.6, 0.735], [-2.66, 0.732]], rank: 2 },
    // door, and the two hollows in it
    { kind: 'trace', view: 'side', through: [[0.81, 0.895], [0.83, 0.72], [0.81, 0.45], [0.795, 0.37]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.53, 0.93], [-0.545, 0.7], [-0.54, 0.38], [-0.54, 0.345]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.42, 0.818], [0.74, 0.832], [0.735, 0.736], [0.42, 0.744]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[0.42, 0.64], [0.74, 0.652], [0.735, 0.53], [0.42, 0.55]], rank: 2, filled: true },
    // the rim of the door mirror: the housing is an open cup, whose edge the outline leaves out
    { kind: 'free', through: [[0.83, 0.988, 0.294], [0.832, 1.026, 0.294], [0.862, 1.058, 0.296], [0.906, 1.062, 0.296], [0.952, 1.016, 0.294], [0.948, 0.978, 0.294], [0.92, 0.946, 0.296], [0.876, 0.942, 0.296], [0.83, 0.988, 0.294]], rank: 1 },
    // bonnet: edges, ridge, the two hollows
    { kind: 'laid', view: 'top', through: [[0.649, 2.36], [0.66, 1.7], [0.668, 0.995], [0.353, 1.037], [0, 1.05]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 2.4], [0, 1.9], [0, 1.336]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.622, 1.373], [0.618, 1.84], [0.097, 1.858], [0.087, 1.336]], rank: 1, filled: true },
    // nose: its edge, the chrome round the grille, the two mouths parted in the middle, bumper
    { kind: 'laid', view: 'front', through: [[0, 0.828], [0.6, 0.826], [0.83, 0.812], [0.865, 0.74], [0.88, 0.57]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.768], [0.822, 0.768], [0.822, 0.572], [0, 0.572]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.114, 0.734], [0.744, 0.734], [0.744, 0.598], [0.114, 0.598], [0.114, 0.734]], rank: 1, tone: 'chrome', filled: true },
    ...[0.7, 0.666, 0.632].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0.114, y], [0.744, y]], rank: 2, tone: 'trim', filled: true })),
    ...[0.03, 0.07].map((x): LineRule => ({ kind: 'laid', view: 'front', through: [[x, 0.762], [x, 0.578]], rank: 2, tone: 'chrome', filled: true })),
    { kind: 'free', through: [[0, 0.552, 2.5], [0.45, 0.552, 2.487], [0.84, 0.552, 2.447], [0.892, 0.55, 2.39], [0.892, 0.49, 2.39], [0.84, 0.488, 2.447], [0.45, 0.488, 2.487], [0, 0.488, 2.5]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[2.12, 0.546], [2.23, 0.546], [2.23, 0.494], [2.12, 0.494], [2.12, 0.546]], rank: 3 },
    // the two bands of the R/T, across the boot lid and down the sides
    ...[-2.38, -2.6].flatMap((z): LineRule[] => [
      { kind: 'laid', view: 'top', through: [[0, z], [0.4, z], [0.72, z], [0.8, z]], rank: 1, tone: 'second' },
      { kind: 'laid', view: 'side', through: [[z, 0.89], [z, 0.8], [z, 0.73], [z, 0.55], [z, 0.42]], rank: 1, tone: 'second' }]),
    // boot lid
    { kind: 'laid', view: 'top', through: [[0, -2.0], [0.607, -2.0]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.668, -2.313], [0.695, -2.69]], rank: 2 },
    // tail: its edge, the frame round the lamps, the bumper that rises in the middle over the number plate, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 0.888], [0.4, 0.888], [0.7, 0.886], [0.82, 0.868], [0.872, 0.8], [0.884, 0.7]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.85], [0.698, 0.85], [0.8, 0.838], [0.838, 0.79], [0.843, 0.7]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.717], [0.34, 0.717], [0.41, 0.682], [0.888, 0.682], [0.888, 0.625], [0.876, 0.572], [0.5, 0.572], [0.21, 0.572], [0.25, 0.625], [0, 0.625]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'free', through: circle(0.6, 0.41, -2.66, 0.036), rank: 2, tone: 'chrome' },
  ],
  // the headlamps are behind the two ends of the grille, whose lids are shut: the lamps that light up are the round ones under the bumper
  lamps: { head: /^Fog_light_glass/, tail: /^Back_headlight/, reverse: [circle(0.374, 0.49, 0, 0.036).slice(1).map(([x, y]) => [x, y])] },
};
