import * as THREE from 'three';

export type QualityTier = 'high' | 'medium' | 'low' | 'static';

export interface MaterialCalibration {
  glassIor: number;
  glassRoughness: number;
  glassThickness: number;
  glassTransmission: number;
  titaniumRoughness: number;
  titaniumMetalness: number;
  porcelainRoughness: number;
  keyIntensity: number;
  rimIntensity: number;
  bloomStrength: number;
}

export const DEFAULT_CALIBRATION: MaterialCalibration = {
  glassIor: 1.48,
  glassRoughness: 0.08,
  glassThickness: 1.15,
  glassTransmission: 0.92,
  titaniumRoughness: 0.31,
  titaniumMetalness: 0.88,
  porcelainRoughness: 0.44,
  keyIntensity: 1.9,
  rimIntensity: 1.45,
  bloomStrength: 0.26,
};

export interface ObservatoryTextures {
  brushedMetalRoughness: THREE.CanvasTexture;
  carbonPanelMap: THREE.CanvasTexture;
  etchedNormalMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface ObservatoryMaterials {
  carbon: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  titanium: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshStandardMaterial;
  glassArc: THREE.MeshPhysicalMaterial;
  lensGlass: THREE.MeshPhysicalMaterial;
  membrane: THREE.MeshPhysicalMaterial;
  signalCore: THREE.MeshStandardMaterial;
  waveguideIdle: THREE.MeshPhysicalMaterial;
  waveguideActive: THREE.MeshStandardMaterial;
  applyCalibration: (cal: MaterialCalibration, tier: QualityTier) => void;
  dispose: () => void;
}

function seededNoise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createProceduralMaps(): ObservatoryTextures {
  const rand = seededNoise(20261215);

  // 1. Brushed directional titanium grain (roughness variation)
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 512;
  metalCanvas.height = 512;
  const mctx = metalCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#888888';
    mctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const shade = Math.floor(110 + (rand() - 0.5) * 58);
      mctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      mctx.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 600; i++) {
      const y = Math.floor(rand() * 512);
      const x = Math.floor(rand() * 512);
      const w = 32 + Math.floor(rand() * 140);
      const alpha = 0.08 + rand() * 0.12;
      mctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      mctx.fillRect(x, y, w, 1);
    }
  }
  const brushedMetalRoughness = new THREE.CanvasTexture(metalCanvas);
  brushedMetalRoughness.wrapS = THREE.RepeatWrapping;
  brushedMetalRoughness.wrapT = THREE.RepeatWrapping;
  brushedMetalRoughness.repeat.set(2, 2);

  // 2. Architectural carbon floor slab seam map
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = 512;
  carbonCanvas.height = 512;
  const cctx = carbonCanvas.getContext('2d');
  if (cctx) {
    cctx.fillStyle = '#12151b';
    cctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      const x = Math.floor(rand() * 512);
      const y = Math.floor(rand() * 512);
      const v = 14 + Math.floor(rand() * 10);
      cctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      cctx.fillRect(x, y, 2, 2);
    }
    cctx.strokeStyle = 'rgba(168, 176, 189, 0.09)';
    cctx.lineWidth = 2;
    cctx.strokeRect(1, 1, 510, 510);
    cctx.beginPath();
    cctx.moveTo(256, 0);
    cctx.lineTo(256, 512);
    cctx.stroke();
  }
  const carbonPanelMap = new THREE.CanvasTexture(carbonCanvas);
  carbonPanelMap.wrapS = THREE.RepeatWrapping;
  carbonPanelMap.wrapT = THREE.RepeatWrapping;
  carbonPanelMap.colorSpace = THREE.SRGBColorSpace;
  carbonPanelMap.repeat.set(6, 18);

  // 3. Subtle etched frost normal-like bump texture
  const etchCanvas = document.createElement('canvas');
  etchCanvas.width = 256;
  etchCanvas.height = 256;
  const ectx = etchCanvas.getContext('2d');
  if (ectx) {
    ectx.fillStyle = 'rgb(128,128,255)';
    ectx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(rand() * 256);
      const y = Math.floor(rand() * 256);
      const nx = Math.floor(118 + rand() * 20);
      const ny = Math.floor(118 + rand() * 20);
      ectx.fillStyle = `rgb(${nx},${ny},255)`;
      ectx.fillRect(x, y, 2, 2);
    }
  }
  const etchedNormalMap = new THREE.CanvasTexture(etchCanvas);
  etchedNormalMap.wrapS = THREE.RepeatWrapping;
  etchedNormalMap.wrapT = THREE.RepeatWrapping;
  etchedNormalMap.repeat.set(3, 3);

  return {
    brushedMetalRoughness,
    carbonPanelMap,
    etchedNormalMap,
    dispose: () => {
      brushedMetalRoughness.dispose();
      carbonPanelMap.dispose();
      etchedNormalMap.dispose();
    },
  };
}

export function createStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090c12');

  // Overhead precision skylight strip
  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#eef5ff').multiplyScalar(2.4), side: THREE.DoubleSide }),
  );
  topStrip.position.set(0, 8, -1);
  topStrip.rotation.x = Math.PI / 2;
  envScene.add(topStrip);

  // Left cool glacier rim panel
  const leftPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#7eb3ff').multiplyScalar(1.35), side: THREE.DoubleSide }),
  );
  leftPanel.position.set(-9, 2.5, 0);
  leftPanel.rotation.y = Math.PI / 2;
  envScene.add(leftPanel);

  // Right restrained silver-warm architectural bounce (for glass & titanium separation)
  const rightPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#dce4ef').multiplyScalar(0.95), side: THREE.DoubleSide }),
  );
  rightPanel.position.set(9, 1.8, 1);
  rightPanel.rotation.y = -Math.PI / 2;
  envScene.add(rightPanel);

  // Floor midnight bounce
  const floorPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#0d1624'), side: THREE.DoubleSide }),
  );
  floorPanel.position.set(0, -5.5, 0);
  floorPanel.rotation.x = -Math.PI / 2;
  envScene.add(floorPanel);

  const rt = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

export function createObservatoryMaterials(
  textures: ObservatoryTextures,
  calibration: MaterialCalibration = DEFAULT_CALIBRATION,
  tier: QualityTier = 'high',
): ObservatoryMaterials {
  const carbon = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171d'),
    map: textures.carbonPanelMap,
    metalness: 0.25,
    roughness: 0.64,
    envMapIntensity: 0.85,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191d24'),
    metalness: 0.42,
    roughness: 0.48,
    envMapIntensity: 1.0,
  });

  const titanium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#343c4a'),
    roughnessMap: textures.brushedMetalRoughness,
    metalness: calibration.titaniumMetalness,
    roughness: calibration.titaniumRoughness,
    envMapIntensity: 1.25,
  });

  const silver = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a8b0bd'),
    metalness: 0.9,
    roughness: 0.24,
    envMapIntensity: 1.2,
  });

  const porcelain = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8ebef'),
    metalness: 0.0,
    roughness: calibration.porcelainRoughness,
    envMapIntensity: 0.72,
  });

  const glassArc = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e7f1ff'),
    metalness: 0.0,
    roughness: calibration.glassRoughness,
    transmission: tier === 'high' ? calibration.glassTransmission : tier === 'medium' ? 0.55 : 0,
    opacity: tier === 'low' ? 0.58 : 1.0,
    transparent: tier === 'low',
    ior: calibration.glassIor,
    thickness: calibration.glassThickness,
    attenuationColor: new THREE.Color('#4e8ff7'),
    attenuationDistance: 4.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });

  const lensGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f8ff'),
    metalness: 0.0,
    roughness: Math.max(0.03, calibration.glassRoughness * 0.6),
    transmission: tier === 'high' ? 0.96 : tier === 'medium' ? 0.72 : 0,
    opacity: tier === 'low' ? 0.46 : 1.0,
    transparent: tier === 'low',
    ior: calibration.glassIor,
    thickness: calibration.glassThickness * 1.35,
    attenuationColor: new THREE.Color('#aecfff'),
    attenuationDistance: 6.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
  });

  const membrane = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#182232'),
    normalMap: textures.etchedNormalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    metalness: 0.05,
    roughness: 0.22,
    transmission: tier === 'high' ? 0.58 : 0,
    opacity: tier === 'high' ? 1.0 : 0.42,
    transparent: tier !== 'high',
    ior: 1.45,
    thickness: 0.28,
    attenuationColor: new THREE.Color('#0c121a'),
    attenuationDistance: 2.2,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });

  const signalCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c44ad'),
    emissive: new THREE.Color('#2577f5'),
    emissiveIntensity: 1.15,
    metalness: 0.0,
    roughness: 0.42,
    envMapIntensity: 0.2,
  });

  const waveguideIdle = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#273142'),
    metalness: 0.1,
    roughness: 0.26,
    transmission: tier === 'high' ? 0.52 : 0,
    opacity: tier === 'high' ? 1.0 : 0.6,
    transparent: tier !== 'high',
    ior: 1.46,
    thickness: 0.4,
    envMapIntensity: 1.0,
  });

  const waveguideActive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#aecfff'),
    emissive: new THREE.Color('#3291ff'),
    emissiveIntensity: 1.35,
    metalness: 0.1,
    roughness: 0.2,
  });

  const all = [
    carbon,
    graphite,
    titanium,
    silver,
    porcelain,
    glassArc,
    lensGlass,
    membrane,
    signalCore,
    waveguideIdle,
    waveguideActive,
  ];

  return {
    carbon,
    graphite,
    titanium,
    silver,
    porcelain,
    glassArc,
    lensGlass,
    membrane,
    signalCore,
    waveguideIdle,
    waveguideActive,
    applyCalibration: (cal, nextTier) => {
      titanium.roughness = cal.titaniumRoughness;
      titanium.metalness = cal.titaniumMetalness;
      porcelain.roughness = cal.porcelainRoughness;
      glassArc.ior = cal.glassIor;
      glassArc.roughness = cal.glassRoughness;
      glassArc.thickness = cal.glassThickness;
      glassArc.transmission = nextTier === 'high' ? cal.glassTransmission : nextTier === 'medium' ? 0.55 : 0;
      glassArc.transparent = nextTier === 'low';
      glassArc.opacity = nextTier === 'low' ? 0.58 : 1.0;
      lensGlass.ior = cal.glassIor;
      lensGlass.roughness = Math.max(0.03, cal.glassRoughness * 0.6);
      lensGlass.thickness = cal.glassThickness * 1.35;
      lensGlass.transmission = nextTier === 'high' ? 0.96 : nextTier === 'medium' ? 0.72 : 0;
      lensGlass.transparent = nextTier === 'low';
      lensGlass.opacity = nextTier === 'low' ? 0.46 : 1.0;
      all.forEach((mat) => {
        mat.needsUpdate = true;
      });
    },
    dispose: () => {
      all.forEach((mat) => mat.dispose());
    },
  };
}
