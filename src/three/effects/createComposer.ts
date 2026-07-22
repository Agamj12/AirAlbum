import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

export interface ComposerBundle {
  composer: EffectComposer;
  outlinePass: OutlinePass;
  smaaPass: SMAAPass;
}

export function createComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  size: THREE.Vector2,
): ComposerBundle {
  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const outlinePass = new OutlinePass(size, scene, camera);
  outlinePass.edgeStrength = 4.2;
  outlinePass.edgeGlow = 0.72;
  outlinePass.edgeThickness = 1.2;
  outlinePass.pulsePeriod = 0;
  outlinePass.visibleEdgeColor.set('#a855f7');
  outlinePass.hiddenEdgeColor.set('#a855f7');
  composer.addPass(outlinePass);

  const pixelRatio = renderer.getPixelRatio();
  const smaaPass = new SMAAPass(size.x * pixelRatio, size.y * pixelRatio);
  composer.addPass(smaaPass);

  return { composer, outlinePass, smaaPass };
}
