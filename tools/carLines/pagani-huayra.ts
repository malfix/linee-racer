import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];
/** an arch from front to rear over the axle at z: how far in front of it and behind, how high its middle and its top */
const arch = (z: number, half: number, mid: number, top: number, n = 20): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [z + half * Math.cos((i / n) * Math.PI), mid + (top - mid) * Math.sin((i / n) * Math.PI)]);
/** a headlamp, seen from the front: a drop that leans outwards */
const drop = (x: number, y: number, rx: number, ry: number): P2[] =>
  round(0, 0, 1, 12).map(([a, b]) => [x + rx * a + 0.022 * b, y + ry * b]);

/** the three round lamps of each side of the tail: distance from the middle, height */
const LAMPS: P2[] = [[0.8, 0.832], [0.696, 0.794], [0.808, 0.72]];
/** round the three of them, clockwise from the inner corner on top */
const PANEL: P2[] = [[0.65, 0.846], [0.7, 0.862], [0.8, 0.886], [0.86, 0.85], [0.868, 0.72], [0.82, 0.667], [0.75, 0.67], [0.65, 0.72], [0.63, 0.78]];
/** the four exhausts in the middle of the tail: distance from the middle, height; radius; how far back they end */
const PIPES: P2[] = [[0.052, 0.748], [0.052, 0.636]], PIPE_R = 0.04, PIPE_Z = -2.166;

/**
 * Pagani Huayra of 2011, from the model by unleasharun: the coupé with the
 * flaps lying flat, as it left the factory (no fixed wing, no roof scoop:
 * those are the BC).
 */
export const HUAYRA: Recipe = {
  id: 'pagani-huayra',
  credit: {
    title: 'Pagani Huaryra', author: 'unleasharun',
    source: 'https://sketchfab.com/3d-models/pagani-huaryra-9459144183d84434aabb592e540be03d',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  // pagani, huayra: the lettering
  discard: /^(tyres|pagani|huayra)$/,
  // one flat face behind the three lamps of each side: laid on their pods the circles would break
  patch: [{ as: 'panel', corners: PANEL.map(([x, y]): V3 => [x, y, 0.826 * x + 0.238 * y - 2.795]) }],
  widthOf: /^(mainbody|main_body1)$/,
  tyres: /^tyres$/,
  // the leaves of the mirrors reach the published 2.356 m
  // the roof rounder by 1 cm: its outline broke into dashes
  shape: crowned({ from: 1.07, side: 0.6, at: 0.16, half: 0.57 }, { down: 0.01 }, ([x, y, z]) => {
    const a = Math.abs(x);
    return [a > 0.93 && y > 0.84 && z > 0.8 ? Math.sign(x) * (0.93 + (a - 0.93) * 1.24) : x, y, z];
  }),
  shells: [{ of: /^rearviewmirror$/, tone: 'body', triangles: 50 }],
  bodyTriangles: 425,
  tidy: 0.006,
  // the mouth, the openings of the tail and the intakes behind the doors are closed: their edges are lines
  fill: { side: 0.05, front: 0.2, rear: 0.2, top: 0.12 },
  wheel: { rim: 0.74, spokes: 14, grooves: 0, twin: true },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // windscreen, side window with its pillar, the glass over the engine
    { kind: 'laid', view: 'top', through: [[0, 1.45], [0.2, 1.416], [0.4, 1.296], [0.56, 1.146], [0.644, 0.986], [0.61, 0.816], [0.524, 0.496], [0.32, 0.552], [0, 0.576]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.69, 0.924], [-0.5, 0.986], [-0.17, 1.07], [0.05, 1.104], [0.2, 1.108], [0.35, 1.098], [0.5, 1.056], [0.63, 0.985], [0.73, 0.9], [0.796, 0.804], [0.5, 0.822], [-0.1, 0.886], [-0.4, 0.904], [-0.69, 0.924]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.138, 1.074], [-0.196, 0.904]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.046, 1.086], [-0.106, 0.896]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.18], [0.436, -0.18], [0.4, -0.42], [0.34, -0.63], [0.27, -0.82], [0.18, -1.04], [0.08, -1.17], [0, -1.204]], rank: 1, tone: 'glass' },
    // the dark cover that runs from the roof to the exhausts
    { kind: 'laid', view: 'top', through: [[0.536, -0.72], [0.5, -0.87], [0.36, -1.28], [0.23, -1.68], [0.178, -1.87], [0.14, -2.09]], rank: 1 },
    // arches and sill
    { kind: 'trace', view: 'side', snap: 0.006, rim: true, round: true, through: [[1.74, 0.11], ...arch(1.4, 0.37, 0.33, 0.704), [1.052, 0.12], [0.85, 0.11]], rank: 1 },
    { kind: 'trace', view: 'side', snap: 0.006, rim: true, round: true, through: [[-1.05, 0.11], ...arch(-1.4, 0.384, 0.34, 0.724), [-1.77, 0.16]], rank: 1 },
    // where the paint ends over the dark sill, and the hollow in front of the rear wheel
    { kind: 'laid', view: 'side', through: [[-1.02, 0.426], [-0.5, 0.374], [-0.07, 0.322], [0.4, 0.232], [0.82, 0.12]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.82, 0.112], [-0.52, 0.112], [-1.04, 0.112]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.52, 0.112], [-0.4, 0.21], [-0.26, 0.298], [-0.07, 0.306]], rank: 2, tone: 'trim' },
    // door
    { kind: 'laid', view: 'top', through: [[0.68, 0.986], [0.8, 1.002], [0.91, 1.046], [0.974, 1.166]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.23, 0.896], [-0.25, 0.8], [-0.236, 0.7], [-0.19, 0.6], [-0.07, 0.316]], rank: 2 },
    // the intake behind the window: a dark ear in the haunch
    { kind: 'laid', view: 'top', through: [[0.91, -0.54], [0.86, -0.62], [0.8, -0.67], [0.74, -0.68], [0.664, -0.655], [0.76, -0.59], [0.91, -0.54]], rank: 1, filled: true },
    // the vent behind the front wheel and its little wing
    { kind: 'laid', view: 'side', through: [[0.84, 0.608], [1.05, 0.63], [1.0, 0.54], [0.95, 0.46], [0.936, 0.36], [0.94, 0.206], [0.8, 0.214]], rank: 1 },
    { kind: 'laid', view: 'side', through: shut(round(0, 0, 1, 8).map(([a, b]): P2 => [0.916 + 0.095 * a, 0.52 + 0.018 * b])), rank: 3 },
    // nose: the edge of the bonnet, the flaps, the raised middle
    { kind: 'laid', view: 'front', through: [[0, 0.51], [0.07, 0.51], [0.3, 0.505], [0.52, 0.49], [0.7, 0.498], [0.86, 0.498], [0.94, 0.522]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.98, 0.5], [1.86, 0.512], [1.72, 0.524]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.516, 2.186], [0.516, 1.86], [0.56, 1.626], [0.64, 1.31], [0.716, 0.99]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0.516, 1.866], [0.36, 1.96], [0.166, 2.04]], rank: 2, filled: true },
    { kind: 'laid', view: 'top', through: [[0.07, 2.346], [0.166, 2.04], [0.25, 1.786]], rank: 1 },
    // mouth, its blade and its struts, the splitter
    { kind: 'laid', view: 'front', through: [[0, 0.428], [0.07, 0.426], [0.46, 0.392], [0.66, 0.382], [0.75, 0.35], [0.786, 0.28], [0.8, 0.168]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.75, 0.336], [0.5, 0.264], [0.11, 0.236], [0, 0.234]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.07, 0.426], [0.11, 0.236]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.48, 0.39], [0.49, 0.262], [0.52, 0.16]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.85, 0.16], [0.5, 0.146], [0.22, 0.13], [0, 0.128]], rank: 1, filled: true },
    // tail: the dark panels of the lamps
    { kind: 'laid', view: 'top', through: [[0.95, -1.69], [0.93, -1.712], [0.75, -1.824], [0.64, -1.93], [0.58, -2.02]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.928, 0.815], [0.88, 0.73], [0.81, 0.65], [0.75, 0.62]], rank: 1 },
    // the flaps, the two openings, the edge of the bumper, the diffuser
    { kind: 'laid', view: 'top', through: [[0.56, -1.834], [0.36, -1.85], [0.18, -1.864]], rank: 2 },
    { kind: 'laid', view: 'rear', through: shut([[0.704, 0.67], [0.64, 0.704], [0.34, 0.724], [0.2, 0.72], [0.17, 0.69], [0.166, 0.584], [0.32, 0.596], [0.56, 0.62], [0.716, 0.644]] as P2[]), rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.712, 0.19], [0.712, 0.64], [0.71, 0.69], [0.66, 0.715]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0.72, 0.404], [0.26, 0.372], [0, 0.364]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0.28, 0.372], [0.28, 0.52], [0, 0.52]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.72, 0.4], [0.55, 0.16]], rank: 2, tone: 'trim', filled: true },
    { kind: 'free', through: [[0, 0.139, -2.048], [0.16, 0.146, -2.048], [0.394, 0.152, -2.044], [0.735, 0.155, -2.032]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.98, 0.512], [-1.86, 0.502], [-1.775, 0.487]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0.92, 0.5], [0.76, 0.512]], rank: 2 },
    ...PIPES.map(([x, y]): LineRule => ({ kind: 'free', through: shut(round(x, y, PIPE_R, 12).map(([h, v]): V3 => [h, v, PIPE_Z])), rank: 1, tone: 'chrome' })),
  ],
  lamps: {
    head: [drop(0.792, 0.624, 0.054, 0.064), drop(0.666, 0.63, 0.05, 0.06)],
    tail: LAMPS.map(([x, y]) => round(x, y, 0.043, 12)),
    reverse: null,
  },
};
