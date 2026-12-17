import * as THREE from 'three';

/**
 * Vector-display style helpers.
 *
 * Every visible thing is white line segments. Solids also get an invisible
 * black filled mesh that writes depth, so lines behind them are hidden
 * (hidden-line removal) while the fill is indistinguishable from the background.
 */

export const LINE = new THREE.LineBasicMaterial({ color: 0xffffff });

export const FILL = new THREE.MeshBasicMaterial({
  color: 0x000000,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
  side: THREE.DoubleSide,
});

/** Solid object drawn as its crease edges (faces meeting at > thresholdDeg). */
export function vectorSolid(geom: THREE.BufferGeometry, thresholdDeg = 25): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geom, FILL));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, thresholdDeg), LINE));
  return g;
}

/** Line segments from a flat array [x0,y0,z0, x1,y1,z1, ...] (pairs). */
export function segments(flat: number[]): THREE.LineSegments {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
  return new THREE.LineSegments(geom, LINE);
}

/** Closed polyline from points [x,y,z][] → segments. */
export function loop(points: [number, number, number][]): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    out.push(...a, ...b);
  }
  return out;
}
