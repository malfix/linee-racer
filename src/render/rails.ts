import * as THREE from 'three';
import { RAIL_FACE, RAIL_FACE_DARK_SKY, RAIL_FOOT, RAIL_LINE } from './surfaceColors';
import type { Conditions } from './weather';

/**
 * The guard rails: the barriers of a street circuit, the parapets of a bridge
 * and the rails that go on from them. Light grey lines on a solid face: from
 * the lower line to the upper one the beam, light grey, under it the shade.
 *
 * The profile of the face is a picture one texel wide laid from the foot of
 * the rail to its top: no more triangles than a black fill had, and far away,
 * where the beam is finer than a pixel, the even grey it averages to.
 */

/** the lines: between the white of the road edges and the greys behind */
export const RAIL_LINES = new THREE.LineBasicMaterial({ color: RAIL_LINE });

const TEXELS = 32;

/** grey (sRGB, 0..255) of the face at each of TEXELS heights, foot first */
export function railProfile(sky: boolean): number[] {
  const face = (sky ? RAIL_FACE : RAIL_FACE_DARK_SKY) & 255;
  return Array.from({ length: TEXELS }, (_, k) => (k < TEXELS / 2 ? RAIL_FOOT & 255 : face));
}

/**
 * The faces of the rails: six vertices each, x, y, z: foot a, foot b, top b,
 * foot a, top b, top a. `feet`: where the foot of each face is when it goes
 * into the ground, as a share of the rail's height under its base (0 = at it).
 */
export function railFaces(flat: number[], conditions: Conditions = {}, feet: number[] = []): THREE.Mesh {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
  const uv = new Float32Array((flat.length / 3) * 2);
  const up = [0, 0, 1, 0, 1, 1];
  for (let v = 0; v < uv.length / 2; v++) uv[v * 2 + 1] = up[v % 6] || -(feet[Math.floor(v / 6)] ?? 0);
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const map = new THREE.DataTexture(new Uint8Array(railProfile(!!conditions.sky).flatMap((g) => [g, g, g, 255])), 1, TEXELS);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
}
