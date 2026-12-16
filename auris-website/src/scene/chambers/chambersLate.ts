import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { cloneMeshByName } from '@/scene/assets';
import type { ObservatoryMaterials } from '@/scene/materials';
import { createEtchedLabelTexture, createLivingBookLeftSummaryTexture, createLivingBookPageTexture } from '@/scene/textures';

// Verified sanitized screenshots imported via Vite asset pipeline
import todayImg from '@/assets/screenshots/today-1440-dark.png';
import rewriteImg from '@/assets/screenshots/rewrite-1440-dark.png';
import insightsImg from '@/assets/screenshots/insights-1440-dark.png';
import storiesImg from '@/assets/screenshots/stories-reader-1440-dark.png';
import familyImg from '@/assets/screenshots/family-1440-dark.png';
import bridgeImg from '@/assets/screenshots/bridge-popup-dark.png';
import phoneImg from '@/assets/screenshots/today-390-dark.png';

export type GalleryScreenId = 'today' | 'rewrite' | 'insights' | 'stories' | 'family' | 'bridge';

const SCREEN_MAP: Record<GalleryScreenId, string> = {
  today: todayImg,
  rewrite: rewriteImg,
  insights: insightsImg,
  stories: storiesImg,
  family: familyImg,
  bridge: bridgeImg,
};

export interface LateChambersRig {
  update: (
    progress: number,
    dt: number,
    bookMorphProgress: number,
    reducedMotion: boolean,
  ) => void;
  setStoryChoice: (choice: 'none' | 'ask' | 'leave') => void;
  setGalleryScreen: (screen: GalleryScreenId) => void;
  dispose: () => void;
}

export function buildLateChambers(
  scene: THREE.Scene,
  materials: ObservatoryMaterials,
  sculptureGltf: GLTF | null,
  propsGltf: GLTF | null,
): LateChambersRig {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  // =========================================================================
  // CHAMBER 06: THE LIVING BOOK (z = -106)
  // =========================================================================
  const zBook = -106.0;
  const datasetCounts = [3, 1, 4, 2, 0]; // Fictional 5-day consented counts
  const dataBars: THREE.Mesh[] = [];

  const barGeo = new THREE.BoxGeometry(0.32, 1.0, 0.24);
  geometries.push(barGeo);

  // Subtle physical baseline shelf for fictional bar chart
  const axisGeo = new THREE.BoxGeometry(3.8, 0.08, 0.55);
  geometries.push(axisGeo);
  const axisShelf = new THREE.Mesh(axisGeo, materials.titanium);
  axisShelf.position.set(0, -1.18, zBook + 1.2);
  scene.add(axisShelf);

  for (let i = 0; i < datasetCounts.length; i++) {
    const bar = new THREE.Mesh(barGeo, materials.waveguideActive);
    const val = Math.max(0.12, datasetCounts[i] * 0.42);
    bar.scale.y = val;
    bar.position.set(-1.3 + i * 0.65, -1.14 + val * 0.5, zBook + 1.2);
    scene.add(bar);
    dataBars.push(bar);
  }

  // Book spine + hinged curling porcelain/glass pages
  const spineGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.7, 24);
  geometries.push(spineGeo);
  const bookSpine = new THREE.Mesh(spineGeo, materials.titanium);
  bookSpine.position.set(0, 0.35, zBook);
  scene.add(bookSpine);

  const pageTexState = createLivingBookPageTexture('none');
  extraTextures.push(pageTexState.texture);

  const pageLeftGeo = new THREE.PlaneGeometry(2.15, 2.65, 20, 4);
  pageLeftGeo.translate(-1.08, 0, 0);
  const pageRightGeo = new THREE.PlaneGeometry(2.15, 2.65, 20, 4);
  pageRightGeo.translate(1.08, 0, 0);
  geometries.push(pageLeftGeo, pageRightGeo);

  // Save base vertex positions for clean subtle page curl deformation
  const rightOrig = pageRightGeo.attributes.position.array.slice() as Float32Array;
  const leftOrig = pageLeftGeo.attributes.position.array.slice() as Float32Array;

  const leftPageTex = createLivingBookLeftSummaryTexture();
  extraTextures.push(leftPageTex);

  const leftPageMat = new THREE.MeshStandardMaterial({
    map: leftPageTex,
    roughness: 0.45,
    metalness: 0.02,
    emissive: new THREE.Color('#0c1422'),
    emissiveMap: leftPageTex,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  const rightPageMat = new THREE.MeshStandardMaterial({
    map: pageTexState.texture,
    roughness: 0.45,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(leftPageMat, rightPageMat);

  const leftPage = new THREE.Mesh(pageLeftGeo, leftPageMat);
  leftPage.position.set(0, 0.35, zBook);
  const rightPage = new THREE.Mesh(pageRightGeo, rightPageMat);
  rightPage.position.set(0, 0.35, zBook);
  scene.add(leftPage, rightPage);

  // Family opt-in converging light paths beyond the book (z = -111)
  const fLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.1, -0.6, zBook - 3.0),
    new THREE.Vector3(-0.9, 0.1, zBook - 4.8),
    new THREE.Vector3(-0.18, 0.45, zBook - 5.6),
  ]);
  const fRightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.1, -0.6, zBook - 3.0),
    new THREE.Vector3(0.9, 0.1, zBook - 4.8),
    new THREE.Vector3(0.18, 0.45, zBook - 5.6),
  ]);
  const flGeo = new THREE.TubeGeometry(fLeftCurve, 24, 0.06, 12, false);
  const frGeo = new THREE.TubeGeometry(fRightCurve, 24, 0.06, 12, false);
  geometries.push(flGeo, frGeo);
  scene.add(
    new THREE.Mesh(flGeo, materials.waveguideActive),
    new THREE.Mesh(frGeo, materials.waveguideActive),
  );

  // =========================================================================
  // CHAMBER 07: THE PRODUCT GALLERY (z = -126)
  // =========================================================================
  const zGal = -126.2;
  const texLoader = new THREE.TextureLoader();
  const loadedScreenshots = new Map<string, THREE.Texture>();
  for (const [key, url] of Object.entries(SCREEN_MAP)) {
    const tex = texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    loadedScreenshots.set(key, tex);
    extraTextures.push(tex);
  }
  const phoneTex = texLoader.load(phoneImg);
  phoneTex.colorSpace = THREE.SRGBColorSpace;
  phoneTex.anisotropy = 4;
  extraTextures.push(phoneTex);

  // MacBook Pedestal & Modeled Chassis
  const macPedestal =
    cloneMeshByName(propsGltf, 'GalleryPedestal') ??
    new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 2.4), materials.graphite);
  macPedestal.material = materials.graphite;
  macPedestal.position.set(-0.75, -1.65, zGal);
  scene.add(macPedestal);

  const macGroup = new THREE.Group();
  macGroup.position.set(-0.75, -1.15, zGal);
  macGroup.rotation.y = 0.24;
  scene.add(macGroup);

  const macLid = cloneMeshByName(propsGltf, 'MacDisplayLid');
  const macBase = cloneMeshByName(propsGltf, 'MacBaseDeck');
  if (macLid) {
    macLid.material = materials.titanium;
    macGroup.add(macLid);
  }
  if (macBase) {
    macBase.material = materials.titanium;
    macGroup.add(macBase);
  }

  const macScreenGeo = new THREE.PlaneGeometry(2.7, 1.69);
  geometries.push(macScreenGeo);
  const macScreenMat = new THREE.MeshStandardMaterial({
    map: loadedScreenshots.get('today') ?? null,
    roughness: 0.24,
    metalness: 0.08,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: loadedScreenshots.get('today') ?? null,
    emissiveIntensity: 0.58,
  });
  extraMaterials.push(macScreenMat);
  const macScreen = new THREE.Mesh(macScreenGeo, macScreenMat);
  macScreen.position.set(0, 0.95, 0.045);
  macGroup.add(macScreen);

  // Android Handset Pedestal & Chassis
  const phonePedestal =
    cloneMeshByName(propsGltf, 'GalleryPedestal') ??
    new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), materials.graphite);
  phonePedestal.material = materials.graphite;
  phonePedestal.scale.set(0.45, 1.0, 0.65);
  phonePedestal.position.set(1.95, -1.65, zGal + 0.55);
  scene.add(phonePedestal);

  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(1.95, -1.12, zGal + 0.55);
  phoneGroup.rotation.y = -0.32;
  scene.add(phoneGroup);

  const androidChassis = cloneMeshByName(propsGltf, 'AndroidChassis');
  if (androidChassis) {
    androidChassis.material = materials.titanium;
    phoneGroup.add(androidChassis);
  }
  const phoneScreenGeo = new THREE.PlaneGeometry(0.76, 1.64);
  geometries.push(phoneScreenGeo);
  const phoneScreenMat = new THREE.MeshStandardMaterial({
    map: phoneTex,
    roughness: 0.26,
    metalness: 0.06,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: phoneTex,
    emissiveIntensity: 0.55,
  });
  extraMaterials.push(phoneScreenMat);
  const phoneScreen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
  phoneScreen.position.set(0, 0.94, 0.048);
  phoneGroup.add(phoneScreen);

  // AURIS-Arc Exit Archway framing Chamber 08 (z = -134)
  const exitArch = cloneMeshByName(sculptureGltf, 'ApertureArch');
  if (exitArch) {
    exitArch.material = materials.titanium;
    exitArch.position.set(0, 0.25, -134.0);
    scene.add(exitArch);
  }

  // =========================================================================
  // CHAMBER 08: THE EXIT REST SCULPTURE (z = -148)
  // =========================================================================
  const zExit = -148.0;
  const exitOuter = cloneMeshByName(sculptureGltf, 'AurisOuterArc');
  const exitInner = cloneMeshByName(sculptureGltf, 'AurisInnerArc');
  const exitCradle = cloneMeshByName(sculptureGltf, 'AurisCoreCradle');
  const exitPlinth = cloneMeshByName(sculptureGltf, 'AurisPlinthDeck');

  if (exitOuter) {
    exitOuter.material = materials.glassArc;
    exitOuter.position.set(0, 0.48, zExit);
    scene.add(exitOuter);
  }
  if (exitInner) {
    exitInner.material = materials.titanium;
    exitInner.position.set(0, 0.48, zExit);
    scene.add(exitInner);
  }
  if (exitCradle) {
    exitCradle.material = materials.silver;
    exitCradle.position.set(0, 0.48, zExit);
    scene.add(exitCradle);
  }
  if (exitPlinth) {
    exitPlinth.material = materials.graphite;
    exitPlinth.position.set(0, -2.8, zExit);
    scene.add(exitPlinth);
  }
  const exitCoreGeo = new THREE.SphereGeometry(0.54, 48, 48);
  geometries.push(exitCoreGeo);
  const exitCore = new THREE.Mesh(exitCoreGeo, materials.signalCore);
  exitCore.position.set(0, 0.48, zExit);
  scene.add(exitCore);

  const wordmarkTex = createEtchedLabelTexture(
    'AURIS · THE MOMENT BETWEEN',
    'Local-first communication',
    'Mac Hub · Local auris-qwen · Chrome MV3 · Android Companion',
    '#3291FF',
  );
  extraTextures.push(wordmarkTex);
  const wmGeo = new THREE.PlaneGeometry(4.6, 1.8);
  geometries.push(wmGeo);
  const wmMat = new THREE.MeshStandardMaterial({
    map: wordmarkTex,
    roughness: 0.5,
    emissive: new THREE.Color('#0c1420'),
    emissiveMap: wordmarkTex,
    emissiveIntensity: 0.45,
  });
  extraMaterials.push(wmMat);
  const wmPlane = new THREE.Mesh(wmGeo, wmMat);
  wmPlane.position.set(0, -1.55, zExit + 1.2);
  scene.add(wmPlane);

  return {
    update: (_progress, _dt, bookMorph, _reducedMotion) => {
      // Morph bars smoothly down into the spine pedestal before the reading hold
      for (let i = 0; i < dataBars.length; i++) {
        const bar = dataBars[i];
        const baseX = -1.3 + i * 0.65;
        const val = Math.max(0.12, datasetCounts[i] * 0.42);
        bar.position.x = baseX * (1 - bookMorph);
        bar.position.z = zBook + 1.2 - bookMorph * 1.15;
        bar.scale.y = Math.max(0.05, val * (1 - bookMorph));
        bar.position.y = -1.14 + bar.scale.y * 0.5;
        bar.visible = bookMorph < 0.85;
      }

      const openAmt = Math.max(0.08, bookMorph);
      leftPage.rotation.y = (1 - openAmt) * (Math.PI * 0.45);
      rightPage.rotation.y = -(1 - openAmt) * (Math.PI * 0.45);

      // Gentle anatomical page curl along outer edge
      const rPos = pageRightGeo.attributes.position;
      const lPos = pageLeftGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const rx = rightOrig[i * 3];
        const lx = leftOrig[i * 3];
        rPos.setZ(i, Math.sin((rx / 2.15) * Math.PI) * 0.18 * openAmt);
        lPos.setZ(i, Math.sin((Math.abs(lx) / 2.15) * Math.PI) * 0.16 * openAmt);
      }
      rPos.needsUpdate = true;
      lPos.needsUpdate = true;
    },
    setStoryChoice: (choice) => {
      pageTexState.redraw(choice);
    },
    setGalleryScreen: (screen) => {
      const next = loadedScreenshots.get(screen);
      if (next) {
        macScreenMat.map = next;
        macScreenMat.emissiveMap = next;
        macScreenMat.needsUpdate = true;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}
