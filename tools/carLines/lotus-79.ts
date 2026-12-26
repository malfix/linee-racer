import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * Lotus 79 (1978), drawn by hand, without any 3D model: the wheelbase and the
 * tyres of the car's data, the widths the rules of 1978 allowed the wings
 * (1500 mm in front, 1100 mm behind), and the rest read from photographs. A
 * picture from the side of the car on a track, solved from its wheels (camera
 * 12 m away, 1.7 m high), gave heights and places along the car; a side view
 * scaled on the wheelbase agrees with it to 3-10 cm. Widths are judged from
 * pictures taken from in front and from above, with the tyres as a measure.
 *
 * What makes it this car: a flat wedge of a nose that spreads to broad
 * shoulders over the front suspension and is pinched in again before the
 * cockpit, long boxes at its sides whose skirts touch the ground and whose
 * tops kick up in front of the rear tyres, a bare hoop with a fin behind it
 * and the engine in the open, one wide plane at each end.
 *
 * It was black with thin gold lines along its edges, so the drawing is those
 * lines. Left out: sponsors, numbers, the inside, the pipes of the engine.
 *
 * z: front axle 1.375, rear axle -1.375. y from the ground.
 */
const F = 1.375, R = -1.375;

export function lotus79(): CarDrawing {
  const c = new HandMade();

  // ---- nose, shoulders, scuttle: (0, bottom), foot, edge, foot of the raised middle, its top, (0, top)
  const tub = (z: number, yb: number, edge: P2, low: P2, top: P2, y: number): Section =>
    ({ z, p: [[0, yb], [edge[0] * 0.86, yb], edge, low, top, [0, y]] });
  const nose = c.loft([
    tub(2.225, 0.1, [0.12, 0.122], [0.108, 0.142], [0.075, 0.15], 0.152),
    tub(2.1, 0.088, [0.145, 0.165], [0.13, 0.188], [0.09, 0.2], 0.203),
    tub(1.8, 0.088, [0.222, 0.25], [0.185, 0.285], [0.12, 0.328], 0.335),
    tub(1.64, 0.09, [0.3, 0.285], [0.22, 0.325], [0.13, 0.388], 0.394),
    tub(1.48, 0.09, [0.435, 0.315], [0.25, 0.362], [0.138, 0.43], 0.437),
    tub(1.4, 0.09, [0.462, 0.33], [0.255, 0.378], [0.142, 0.454], 0.462),
    tub(1.3, 0.09, [0.44, 0.35], [0.248, 0.4], [0.147, 0.49], 0.498),
    tub(1.17, 0.09, [0.325, 0.385], [0.24, 0.43], [0.155, 0.553], 0.562),
    tub(1.08, 0.09, [0.29, 0.405], [0.24, 0.455], [0.163, 0.607], 0.617),
    tub(0.98, 0.09, [0.285, 0.42], [0.262, 0.47], [0.185, 0.682], 0.695),
  ], 'body', false, 'front');
  nose.along(2, 1).along(1, 2, 2.225, 1.64).along(4, 1, 1.8).across(2.225, 1).across(0.98, 1, 4);

  // ---- cockpit sides and the cowl round the engine: (0, bottom), foot, where it meets the sidepod, edge on top, (0, floor)
  const cowl = (z: number, foot: P2, top: P2, y: number): Section => ({ z, p: [[0, 0.09], [foot[0] - 0.02, 0.09], foot, top, [0, y]] });
  c.loft([
    cowl(0.98, [0.285, 0.42], [0.185, 0.682], 0.695),
    cowl(0.93, [0.3, 0.422], [0.202, 0.684], 0.45),
    cowl(0.7, [0.36, 0.43], [0.25, 0.684], 0.42),
    cowl(0.35, [0.4, 0.435], [0.285, 0.682], 0.42),
    cowl(0.06, [0.405, 0.435], [0.292, 0.68], 0.42),
    cowl(0.04, [0.405, 0.435], [0.292, 0.68], 0.69),
    cowl(-0.44, [0.4, 0.435], [0.29, 0.675], 0.69),
    cowl(-0.46, [0.4, 0.435], [0.29, 0.675], 0.56),
    cowl(-0.8, [0.375, 0.45], [0.28, 0.67], 0.56),
    cowl(-1.13, [0.32, 0.5], [0.25, 0.655], 0.56),
  ], 'body', false, 'back').along(3, 1).along(2, 1, 0.93).across(-1.13, 1, 2, 3);
  // the panel behind the driver
  c.line([[0.292, 0.68, 0.05], [0, 0.69, 0.05]], 2).line([[0.29, 0.675, -0.45], [0, 0.69, -0.45]], 2);

  // ---- sidepods, a closed ring: inner bottom, outer bottom, side low, edge on top, inner end of the top
  const pod = (z: number, yb: number, w: number, top: number, inner: P2): Section =>
    ({ z, p: [[0.3, yb], [w - 0.02, yb], [w, yb + 0.02], [w, top], inner] });
  c.loft([
    pod(0.94, 0.33, 0.73, 0.38, [0.28, 0.42]),
    pod(0.82, 0.2, 0.747, 0.388, [0.33, 0.427]),
    pod(0.68, 0.1, 0.75, 0.39, [0.36, 0.43]),
    pod(-0.55, 0.1, 0.725, 0.39, [0.39, 0.438]),
    { z: -0.72, p: [[0.3, 0.1], [0.7, 0.1], [0.72, 0.12], [0.708, 0.42], [0.375, 0.452]] },
    { z: -1.03, p: [[0.3, 0.1], [0.69, 0.1], [0.71, 0.12], [0.61, 0.58], [0.335, 0.59]] },
  ], 'body', true).along(3, 1).along(1, 1).across(0.94, 1, 0, 4, true).across(-1.03, 1, 1, 4);
  // the gold line round the side panel, 15 mm off it: closer, the panel hides pieces of the line
  const side = (y: number, z: number): V3 => [z > 0.68 ? 0.765 - (z - 0.68) * 0.06 : 0.765 - (0.68 - z) * 0.02, y, z];
  c.line([side(0.345, 0.835), side(0.345, -0.62), side(0.165, -0.62), side(0.165, 0.69), side(0.215, 0.75), side(0.32, 0.845), side(0.345, 0.835)], 2);
  // where the air of the radiators leaves: an opening in the top with two blades across
  const top = (x: number, z: number): V3 => [x, 0.446 - (x - 0.38) * 0.14, z];
  c.line([top(0.44, 0.42), top(0.69, 0.42), top(0.67, -0.42), top(0.43, -0.42), top(0.44, 0.42)], 1);
  for (const z of [0.14, -0.14]) c.line([top(0.435, z), top(0.68, z)], 2);

  // ---- skirts: a plate that slides up and down in the side of the box and touches the ground
  c.plate([[0.742, 0.095, 0.66], [0.742, 0.012, 0.62], [0.704, 0.012, -1.03], [0.704, 0.095, -1.03]], 1, 'trim');
  // ---- the tunnels: the floor climbs behind the boxes, between the gearbox and the tyres
  c.strip([[0.17, 0.1, -0.95], [0.17, 0.2, -1.2], [0.17, 0.38, -1.52]], [[0.57, 0.1, -0.95], [0.57, 0.2, -1.2], [0.57, 0.38, -1.52]], 1, 'trim');
  c.line([[0.57, 0.38, -1.52], [0.57, 0.05, -1.45], [0.57, 0.05, -1.03]], 2, 'trim');

  // ---- windscreen: a low lip on the scuttle
  c.strip([[0, 0.7, 0.99], [0.1, 0.695, 0.965], [0.19, 0.684, 0.88]], [[0, 0.76, 0.92], [0.1, 0.752, 0.9], [0.19, 0.7, 0.84]], 2, 'glass');

  // ---- driver: well forward, his helmet clear of the sides, shoulders under it
  c.dome([0, 0.765, 0.26], [0.12, 0.132, 0.14], 'second', 5, 6);
  c.line([[0.112, 0.795, 0.3], [0.07, 0.802, 0.366], [0, 0.804, 0.388]], 2, 'second');
  c.line([[0.11, 0.74, 0.305], [0.07, 0.73, 0.37], [0, 0.726, 0.392]], 2, 'second');
  c.line([[0.24, 0.6, 0.2], [0.2, 0.64, 0.26], [0.09, 0.635, 0.36], [0, 0.62, 0.38]], 3, 'second');

  // ---- roll hoop, and the fin that closes it behind
  const hoop: V3[] = [[0.205, 0.685, 0.05], [0.075, 0.915, 0.02], [0.04, 0.955, 0.012], [0, 0.968, 0.01]];
  const tail: V3[] = [[0.14, 0.685, -0.44], [0.065, 0.9, -0.04], [0.034, 0.942, -0.04], [0, 0.955, -0.04]];
  c.strip(hoop, tail, 1, 'body', false);
  c.shell({ v: [...hoop, [0, 0.685, 0.05]], t: [[4, 0, 1], [4, 1, 2], [4, 2, 3]] }, 'body');
  c.line(hoop, 1).line([hoop[1], tail[1], tail[0], [0, 0.69, -0.44]], 1);
  c.line([[0.17, 0.69, 0.052], [0.05, 0.895, 0.026], [0, 0.915, 0.024]], 2);

  // ---- mirrors on the sides of the cockpit
  c.plate([[0.3, 0.735, 0.72], [0.4, 0.74, 0.71], [0.4, 0.795, 0.71], [0.3, 0.79, 0.72]], 2, 'body');
  c.line([[0.25, 0.684, 0.7], [0.34, 0.737, 0.715]], 3);

  // ---- the engine in the open: two banks of trumpets in the vee, between the sides of the cowl
  c.loft([{ z: -0.55, p: [[0, 0.55], [0.15, 0.55], [0.15, 0.725], [0, 0.725]] }, { z: -1.03, p: [[0, 0.55], [0.15, 0.55], [0.15, 0.725], [0, 0.725]] }], 'trim').along(2, 1).across(-0.55, 2, 1, 3).across(-1.03, 1, 1, 3);
  for (const z of [-0.67, -0.79, -0.91]) c.line([[0.03, 0.727, z], [0.15, 0.727, z]], 3, 'trim');
  c.line([[0.03, 0.727, -0.55], [0.03, 0.727, -1.03]], 3, 'trim');
  // gearbox
  c.loft([
    { z: -1.05, p: [[0, 0.11], [0.17, 0.11], [0.17, 0.42], [0, 0.48]] },
    { z: -1.5, p: [[0, 0.13], [0.1, 0.13], [0.1, 0.38], [0, 0.42]] },
    { z: -1.86, p: [[0, 0.16], [0.085, 0.16], [0.085, 0.36], [0, 0.38]] },
  ], 'trim').across(-1.86, 1).along(2, 2, -1.05);

  // ---- front wing: one deep plane each side of the nose, small plates
  c.foil([0.16, 0.738].map((x) => ({ x, le: [2.1, 0.135] as P2, te: [1.76, 0.215] as P2, thick: 0.035 })), 1, 'body');
  c.plate([[0.75, 0.1, 2.08], [0.75, 0.165, 2.17], [0.75, 0.2, 2.1], [0.75, 0.25, 1.75], [0.75, 0.1, 1.75]], 1, 'body');

  // ---- rear wing: a cambered plane and its flap between two tall plates, all on one post
  const wing = (st: P2[]): void => {
    c.strip(st.map(([z, y]): V3 => [0, y, z]), st.map(([z, y]): V3 => [0.54, y, z]), 1, 'body', false);
    for (const [z, y] of [st[0], st[st.length - 1]]) c.line([[0, y, z], [0.54, y, z]], 1);
  };
  wing([[-1.64, 0.8], [-1.78, 0.79], [-1.95, 0.82], [-2.06, 0.865]]);
  wing([[-2.05, 0.875], [-2.16, 0.92]]);
  c.plate([[0.55, 0.905, -1.61], [0.55, 0.92, -2.15], [0.55, 0.88, -2.175], [0.55, 0.6, -2.13], [0.55, 0.23, -2.04], [0.55, 0.2, -2.01], [0.55, 0.21, -1.76], [0.55, 0.52, -1.725], [0.55, 0.61, -1.68], [0.55, 0.7, -1.61]], 1, 'body');
  c.plate([[0.022, 0.37, -1.62], [0.022, 0.762, -1.74], [0.022, 0.775, -1.92], [0.022, 0.37, -1.85]], 1, 'trim');

  // ---- suspension: rocker arms in front, thin links behind
  const arm = (a: V3, b: V3, rank: 1 | 2 = 1): void => { c.line([a, b], rank, 'trim'); };
  const up: V3 = [0.7, 0.42, F], low: V3 = [0.7, 0.19, F];
  c.plate([[0.7, 0.44, F + 0.03], [0.42, 0.36, 1.45], [0.42, 0.37, 1.31], [0.7, 0.44, F - 0.03]], 1, 'trim');
  arm(low, [0.24, 0.13, 1.56]); arm(low, [0.24, 0.13, 1.16]); arm([0.7, 0.3, 1.5], [0.24, 0.24, 1.6], 2); arm(up, low, 2);
  const ru: V3 = [0.62, 0.46, R], rl: V3 = [0.62, 0.17, R];
  arm(ru, [0.1, 0.4, -1.42]); arm(rl, [0.1, 0.16, -1.7]); arm(rl, [0.17, 0.15, -1.14]); arm([0.62, 0.33, R], [0.1, 0.3, R]);
  arm([0.62, 0.43, R], [0.32, 0.5, -1.1], 2);

  // the one lamp a Formula 1 car has: red, on the gearbox
  const lamp: V3[] = [[0, 0.24, -1.866], [0.035, 0.24, -1.866], [0.035, 0.31, -1.866], [0, 0.31, -1.866]];
  return {
    id: 'lotus-79',
    // 13-inch wheels in tall slick tyres
    wheel: { rim: 0.54, spokes: 6, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: { head: [], tail: [lamp], reverse: [], beam: [0.4, 2.2] },
  };
}
