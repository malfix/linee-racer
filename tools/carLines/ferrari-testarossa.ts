import type { LineRule, Recipe } from './fromModel';

/** the five strakes of each side: height where they end over the intake, how far back that is, height at their tip on the door */
const STRAKES = [[0.57, -0.612, 0.464], [0.512, -0.602, 0.422], [0.456, -0.588, 0.378], [0.402, -0.574, 0.342], [0.342, -0.538, 0.292]] as const;
const TIP = 0.594;

const circle = (x: number, y: number, z: number, r: number): [number, number, number][] =>
  Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((i / 8) * 2 * Math.PI), y + r * Math.sin((i / 8) * 2 * Math.PI), z]);

/**
 * Ferrari Testarossa, from the model by kekis69. The model has the two low
 * mirrors of the later cars, not the single high one of 1984: they are drawn
 * as they are in it.
 */
export const TESTAROSSA: Recipe = {
  id: 'ferrari-testarossa',
  credit: {
    title: 'Ferrari Testarossa 84 Low Poly', author: 'kekis69',
    source: 'https://sketchfab.com/3d-models/ferrari-testarossa-84-low-poly-1786b089bfbb40ea9ecd9dc4f4e73127',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  fromRight: true, // the left half has a small intake in the spoiler that the other has not
  split: [{ of: /_door_/, lo: [0.75, 0.73, 0.44], hi: [1.1, 0.93, 0.72], as: 'mirrors' },
    { of: /^bottom_1\//, lo: [0.36, 0.25, -2.2], hi: [0.6, 0.45, -1.8], as: 'exhausts' },
    { of: /^rear_hood_20\//, lo: [0, 0.8, -1.58], hi: [0.15, 0.95, -1.44], as: 'third_lamp' }],
  discard: /^(interior.*|wheel_.*|whipers.*|chassis.*|left_tire.*|right_tire.*|left_wheel.*|right_wheel.*)\/|\/(White_interior|mirror|Yellow|metal)$|^license_plate|^exhausts$|^third_lamp$/,
  widthOf: /^body_0\/material$/,
  tyres: /_tire_.*\/Tires$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 540,
  // left out: the third brake lamp, which the European car has not, and the pipes and the plate, drawn as lines
  // wide enough to close the side intakes and the recess of the number plate: their edges are lines
  fill: { side: 0.06, rear: 0.072 },
  wheel: { rim: 0.64, spokes: 5, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^windshield.*\/Glass$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^(right_window.*|body_0)\/Glass$/, rank: 1, tone: 'glass', parts: 2 },
    // the upright rear window between the buttresses: the edge of the roof over it, and its sides
    { kind: 'laid', view: 'top', through: [[0, -0.85], [0.3, -0.85], [0.45, -0.85], [0.5, -0.87]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0.503, 1.0], [0.508, 0.92], [0.508, 0.845]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    // the edge of the front arch is double in the model: many points, to stay on the inner one
    { kind: 'trace', view: 'side', snap: 0.005, through: [[1.614, 0.142], [1.608, 0.385], [1.594, 0.455], [1.566, 0.505], [1.493, 0.571], [1.443, 0.603], [1.403, 0.619], [1.343, 0.633], [1.273, 0.64], [1.188, 0.633], [1.093, 0.598], [1.038, 0.563], [0.998, 0.52], [0.98, 0.49], [0.945, 0.385], [0.932, 0.315], [0.926, 0.146], [-0.902, 0.144], [-0.902, 0.282], [-1.106, 0.626], [-1.29, 0.66], [-1.486, 0.626], [-1.622, 0.472], [-1.674, 0.214]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.003 },
    // the foot of the sill and of the spoiler, where the surface is too rough to leave it to the silhouette
    { kind: 'laid', view: 'side', through: [[0.9, 0.146], [0, 0.146], [-0.88, 0.146]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.146], [0.4, 0.146]], rank: 1 },
    // the crease that comes down from the rear wing to the front wheel
    { kind: 'laid', view: 'side', through: [[-2.02, 0.79], [-1.266, 0.79], [-0.896, 0.764], [-0.57, 0.72], [-0.246, 0.674], [0.354, 0.596], [0.928, 0.522]], rank: 1 },
    // the intake and its strakes
    { kind: 'laid', view: 'side', through: [[TIP, 0.516], [0, 0.571], [-0.618, 0.628], [-0.606, 0.512], [-0.576, 0.392], [-0.49, 0.278], [0, 0.268], [TIP, 0.258]], rank: 1 },
    ...STRAKES.map(([y, z, tip]): LineRule => ({ kind: 'laid', view: 'side', through: [[z, y], [z / 2, y + (tip - y) * (z / 2 - z) / (TIP - z)], [TIP, tip]], rank: 1 })),
    // door
    { kind: 'trace', view: 'side', through: [[0.81, 0.732], [0.844, 0.53], [0.844, 0.206]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.39, 1.086], [-0.272, 0.772], [-0.242, 0.672], [-0.242, 0.206]], rank: 2 },
    // nose: edge of the bonnet, the band of lamps and grille, the black spoiler
    { kind: 'laid', view: 'front', through: [[0, 0.458], [0.4, 0.457], [0.74, 0.455]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.388], [0.392, 0.388], [0.744, 0.388], [0.744, 0.3], [0.71, 0.274], [0.392, 0.272], [0, 0.272]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.392, 0.388], [0.392, 0.272]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.392, 0.341], [0.744, 0.341]], rank: 2, tone: 'chrome' },
    ...[0.359, 0.33, 0.301].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.392, y]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'front', through: [[0, 0.204], [0.4, 0.204], [0.74, 0.204]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[2.16, 0.204], [1.9, 0.204], [1.64, 0.204]], rank: 1, tone: 'trim' },
    // bonnet and the lids of the headlamps, closed
    { kind: 'trace', view: 'top', through: [[0.392, 2.29], [0.392, 1.97], [0.38, 1.3], [0, 1.296]], rank: 2 },
    { kind: 'trace', view: 'top', through: [[0.394, 2.216], [0.76, 2.14], [0.76, 1.928], [0.394, 1.97]], rank: 2 },
    { kind: 'trace', view: 'top', through: [[0.76, 1.928], [0.76, 0.9]], rank: 2 },
    // engine deck between the two buttresses: black slats round a raised lid
    { kind: 'laid', view: 'top', through: [[0.588, -0.75], [0.61, -1.3], [0.64, -1.84]], rank: 1 },
    { kind: 'trace', view: 'top', through: [[0.724, -0.77], [0.72, -1.2], [0.658, -1.82], [0.658, -2.03]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.508, -0.9], [0.52, -1.3], [0.538, -1.76], [0.51, -1.794], [0, -1.796]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0, -0.91], [0.31, -0.91], [0.406, -1.57], [0, -1.572]], rank: 1 },
    ...[-1.62, -1.68, -1.74].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [0.525, z]], rank: 2, tone: 'trim' })),
    // tail: the edge of the deck, the slats over the lamps from side to side, bumper, plate, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 0.794], [0.5, 0.794], [0.945, 0.788]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.726], [0.5, 0.726], [0.86, 0.726], [0.905, 0.726], [0.905, 0.63], [0.905, 0.538], [0.86, 0.538], [0.5, 0.538], [0, 0.538]], rank: 1 },
    ...[0.692, 0.658, 0.624, 0.59].map((y): LineRule => ({ kind: 'laid', view: 'rear', through: [[0, y], [0.5, y], [0.86, y], [0.905, y]], rank: 1, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.516], [0.586, 0.516], [0.586, 0.402], [0, 0.402]], rank: 3, tone: 'trim' },
    ...[0.436, 0.504].map((x): LineRule => ({ kind: 'free', through: circle(x, 0.336, -2.05, 0.031), rank: 2, tone: 'chrome' })),
  ],
  // the lamps are behind the slats, out to the corners
  lamps: { head: /^bottom_light.*\/Lights$/, tail: [[[0.5, 0.574], [0.86, 0.574], [0.9, 0.574], [0.9, 0.708], [0.86, 0.708], [0.5, 0.708]]], reverse: null },
};
