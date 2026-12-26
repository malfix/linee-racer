import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { groundMaterial } from '../src/render/elevation';
import { lit } from '../src/render/nightLight';
import { SCENE_COPY, SCENE_MAX } from '../src/render/postfx';
import { TyreMarks } from '../src/render/tyreMarks';

/**
 * No white flash: with multisampling a pixel at the edge of a triangle is
 * shaded at its centre, outside the triangle, and what the vertices carry
 * then has no bounds. A distance below zero under an exp() gave an infinite
 * pixel, and the glow made a white disc of it for one frame. There is no
 * WebGL here: what is checked is that the shaders hold those values before
 * they use them.
 */

/** the code of a shader without its comments */
const code = (glsl: string): string => glsl.replace(/\/\/.*$/gm, '');

/** the names of the floats a shader receives interpolated */
const floats = (glsl: string): string[] => [...code(glsl).matchAll(/varying float ([^;]+);/g)].flatMap((m) => m[1].split(',').map((n) => n.trim()));

const mirroredShader = (night: boolean): string => {
  const m = lit(new THREE.LineBasicMaterial(), { night, mirror: 'attribute' });
  const shader = { uniforms: {}, vertexShader: '#include <fog_pars_vertex>\n#include <fog_vertex>', fragmentShader: '#include <fog_pars_fragment>\n#include <fog_fragment>' };
  m.onBeforeCompile(shader as never, null as never);
  return shader.fragmentShader;
};

describe('no pixel can be infinite', () => {
  it('no exponential grows with an interpolated value that is not held above zero', () => {
    const shaders = [groundMaterial('verde', 0, 10).fragmentShader, mirroredShader(true), mirroredShader(false)];
    for (const glsl of shaders) {
      const names = floats(glsl);
      expect(names.length).toBeGreaterThan(0);
      const powers = [...code(glsl).matchAll(/exp\(-(\w+)/g)].map((m) => m[1]);
      expect(powers).toContain('max');
      for (const n of names) expect(powers).not.toContain(n);
    }
  });

  it('the share of sea and the ink of a mark are held to 0..1 before they mix anything', () => {
    const ground = code(groundMaterial('verde', 0, 10).fragmentShader);
    expect(ground).toContain('clamp(vSea, 0.0, 1.0)');
    expect(ground.match(/\bvSea\b/g)).toHaveLength(2); // where it is declared and where it is held
    for (const night of [false, true]) {
      const marks = code(((new TyreMarks({ night }, 16).object.material) as THREE.ShaderMaterial).fragmentShader);
      expect(marks).toContain('clamp(vInk, 0.0, 1.0)');
      expect(marks.match(/\bvInk\b/g)).toHaveLength(2);
    }
  });

  it('a second barrier stands before the glow, well above everything the game draws', () => {
    expect(SCENE_MAX).toBeGreaterThan(10);
    expect(SCENE_MAX).toBeLessThan(65504); // the most a half float holds
    expect(SCENE_COPY.fragmentShader).toContain(`min(c.rgb, ${SCENE_MAX.toFixed(1)})`);
    expect(SCENE_COPY.fragmentShader).toContain('isnan(c.rgb)');
  });
});
