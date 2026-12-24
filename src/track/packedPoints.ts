/**
 * How the generated circuits store their control points.
 *
 * A circuit is 400 to 900 points eight metres apart, each written by its
 * generator with one or two decimals. Written out one by one
 * ({ x: 282.18, z: 1054.23, y: 50.06 }, ...) they were a third of the game's
 * download; stored as whole centimetres and as the change of the step from
 * one point to the next (second differences: along a straight they are zeros,
 * in a bend small numbers) they are a fifth of that.
 *
 * Nothing is rounded on the way: a whole number of centimetres divided by
 * 100 is the very number the decimal text "282.18" denotes (both are the
 * double nearest to the same fraction), so the track built from the packed
 * points is the same track to the last bit (tests/trackData.test.ts).
 * The generators write this form (tools/packed_points.py).
 */
type Point = { x: number; z: number; y: number; w?: number };

/** one coordinate of all the points, from its packed form */
function unpack(packed: readonly number[]): number[] {
  let value = 0, step = 0;
  return packed.map((change) => {
    step += change;
    value += step;
    return value / 100;
  });
}

/** the control points from their packed coordinates: x, z, height and, where the road changes width, its width */
export function unpackPoints(x: readonly number[], z: readonly number[], y: readonly number[], w?: readonly number[]): Point[] {
  const X = unpack(x), Z = unpack(z), Y = unpack(y), W = w && unpack(w);
  return X.map((v, i) => (W ? { x: v, z: Z[i], y: Y[i], w: W[i] } : { x: v, z: Z[i], y: Y[i] }));
}

/** one coordinate packed: the first value, then the second differences, in centimetres */
function pack(values: number[]): number[] {
  let value = 0, step = 0;
  return values.map((v) => {
    const cm = Math.round(v * 100);
    // only what unpack() gives back exactly: two decimals, and no negative zero
    if (!Object.is(cm / 100, v) || Object.is(v, -0)) throw new Error(`${v} is not a whole number of centimetres`);
    const change = cm - value - step;
    step = cm - value;
    value = cm;
    return change;
  });
}

/** the packed coordinates of control points, in the order unpackPoints() takes them (the widths only if every point has one) */
export function packPoints(points: Point[]): number[][] {
  const cols = [pack(points.map((p) => p.x)), pack(points.map((p) => p.z)), pack(points.map((p) => p.y))];
  if (points.every((p) => p.w !== undefined)) cols.push(pack(points.map((p) => p.w!)));
  return cols;
}
