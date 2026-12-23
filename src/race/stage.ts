import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { antialiasedComposer, renderPixelRatio } from '../render/postfx';

/** the three.js stage of a session: renderer, scene, camera and the post-processing chain */
export function createStage() {
  // the scene is always drawn through the composer, whose target is multisampled
  // (src/render/postfx.ts): the canvas itself only receives a full-screen quad
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(renderPixelRatio(devicePixelRatio, matchMedia('(pointer: coarse)').matches));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000);
  document.getElementById('app')!.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 8000);

  const composer = antialiasedComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.2, 0.1);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });

  return { renderer, scene, camera, composer, bloomPass };
}

export type Stage = ReturnType<typeof createStage>;
