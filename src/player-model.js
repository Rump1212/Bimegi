import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const MODEL_URL = new URL('../assets/characters/Pers_Ramp_rigged.glb', import.meta.url).href;

/**
 * Loads the RAMP full-body character for future multiplayer avatars.
 * This module is intentionally not imported by the current single-player FPS.
 */
export async function loadRampCharacter({
  height = 1.8,
  play = 'run',
  loop = true
} = {}) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(MODEL_URL);
  const model = gltf.scene;

  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material) {
        object.material.side = THREE.FrontSide;
      }
    }
  });

  // Normalize imported model height while preserving its proportions.
  const bounds = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  bounds.getSize(size);
  const currentHeight = size.y || 1;
  model.scale.multiplyScalar(height / currentHeight);

  const scaledBounds = new THREE.Box3().setFromObject(model);
  model.position.y -= scaledBounds.min.y;

  const mixer = new THREE.AnimationMixer(model);
  const clips = gltf.animations || [];
  const findClip = (name) =>
    clips.find((clip) => clip.name.toLowerCase() === name.toLowerCase()) ||
    clips.find((clip) => clip.name.toLowerCase().includes(name.toLowerCase()));

  const playAnimation = (name = 'run', shouldLoop = true) => {
    const clip = findClip(name);
    if (!clip) {
      console.warn(
        '[RAMP] Animation not found:',
        name,
        'Available:',
        clips.map((item) => item.name)
      );
      return null;
    }

    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(
      shouldLoop ? THREE.LoopRepeat : THREE.LoopOnce,
      shouldLoop ? Infinity : 1
    );
    action.clampWhenFinished = !shouldLoop;
    action.play();
    return action;
  };

  if (play) playAnimation(play, loop);

  return {
    model,
    mixer,
    clips,
    playAnimation,
    update(deltaSeconds) {
      mixer.update(Math.min(Math.max(deltaSeconds, 0), 0.1));
    },
    dispose() {
      mixer.stopAllAction();
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) material?.dispose();
      });
    }
  };
}

export const RAMP_CHARACTER_ASSET = MODEL_URL;
