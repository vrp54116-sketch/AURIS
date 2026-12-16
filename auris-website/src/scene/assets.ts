import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface ObservatoryAssetPack {
  sculpture: GLTF | null;
  lensRig: GLTF | null;
  props: GLTF | null;
}

const gltfCache = new Map<string, Promise<GLTF>>();

export function loadGlbModel(path: string): Promise<GLTF> {
  const cached = gltfCache.get(path);
  if (cached) return cached;

  const loader = new GLTFLoader();
  const promise = new Promise<GLTF>((resolve, reject) => {
    loader.load(
      path,
      (gltf) => resolve(gltf),
      undefined,
      (error) => {
        gltfCache.delete(path);
        reject(error);
      },
    );
  });
  gltfCache.set(path, promise);
  return promise;
}

export function cloneMeshByName(gltf: GLTF | null, nodeName: string): THREE.Mesh | null {
  if (!gltf) return null;
  const found = gltf.scene.getObjectByName(nodeName);
  if (!found) return null;
  if (found instanceof THREE.Mesh) {
    const clone = found.clone();
    clone.geometry = found.geometry.clone();
    return clone;
  }
  let firstMesh: THREE.Mesh | null = null;
  found.traverse((child) => {
    if (!firstMesh && child instanceof THREE.Mesh) {
      firstMesh = child.clone();
      firstMesh.geometry = child.geometry.clone();
    }
  });
  return firstMesh;
}
