import type { CarShape, ShapePart, Wing } from '../render/carShape';
import type { Silhouette } from './source';
import { wheelSizes, type RealCarSpec } from './spec';

/**
 * From the side silhouette of a car (normalised, in its own file:
 * src/realCars/cars) to its real-scale shape. The body is extruded at the
 * real width, the cabin narrower on top of it, so the 3D model and the menu
 * drawing share the same outline. Wheels come from the real tyre sizes and
 * sit where the real wheelbase and overhangs put them.
 */

/** real-scale CarShape for a car of the catalogue */
export function realShape(s: RealCarSpec, sil: Silhouette): CarShape {
  const d = s.dims;
  const tail = d.wheelbase / 2 + d.frontOverhang - d.length;
  const map = (pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [+(tail + x * d.length).toFixed(3), +(y * d.height).toFixed(3)]);
  const bw = sil.bw ?? d.width * 0.97;
  const parts: ShapePart[] = [];
  const cabin = sil.c ? { profile: map(sil.c), width: bw * (sil.cw ?? 0.8) } : undefined;
  if (cabin) parts.push(cabin);
  for (const p of sil.parts ?? []) parts.push({ profile: map(p.p), width: p.w });
  const wings: Wing[] = (sil.wings ?? []).map((w) => ({ z: tail + w.x * d.length, y: w.y * d.height, chord: w.c, width: w.s }));
  const ws = wheelSizes(s);
  const sixWheel = s.id === 'mercedes-g63-6x6';
  return {
    profile: map(sil.b),
    width: bw,
    wing: null,
    wings,
    parts,
    cabin,
    style: s.category,
    openWheel: !!s.openWheel,
    wheels: { rF: ws.rF, rR: ws.rR, wF: ws.wF, wR: ws.wR },
    // 6x6: the physics rear axle is the middle of the two real ones (1.10 m apart)
    extraAxles: sixWheel ? [-d.wheelbase / 2 - 0.55, -d.wheelbase / 2 + 0.55] : undefined,
    hideRearAxle: sixWheel,
    length: d.length,
    height: d.height,
  };
}
