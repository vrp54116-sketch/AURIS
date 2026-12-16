import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  DEFAULT_CALIBRATION,
  createObservatoryMaterials,
  createProceduralMaps,
  createStudioEnvMap,
  type ObservatoryMaterials,
  type ObservatoryTextures,
  type QualityTier,
} from './materials';
import { cloneMeshByName, loadGlbModel } from './assets';
import { SceneDirector, type DirectorState } from './SceneDirector';
import { SHOTS } from './shots';
import { createDraftCanvasTexture } from './textures';
import { buildMidChambers, type MidChambersRig } from './chambers/chambersMid';
import { buildLateChambers, type GalleryScreenId, type LateChambersRig } from './chambers/chambersLate';

export type { GalleryScreenId };
export type RefractionSampleMode = 'flagged' | 'safe';
export type RefractionDemoState = 'original' | 'replacing' | 'replaced' | 'not_needed';

export interface ObservatoryOptions {
  canvas: HTMLCanvasElement;
  initialProgress?: number;
  initialTier?: QualityTier;
  reducedMotion?: boolean;
  onFirstFrame?: () => void;
  onAssetState?: (loaded: boolean, error?: string) => void;
  onContextLost?: () => void;
}

function createFresnelHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#3291ff') },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float ndotv = clamp(dot(n, v), 0.0, 1.0);
        float core = pow(ndotv, 1.65) * 0.55;
        float rim = pow(1.0 - ndotv, 2.2) * 0.85;
        float alpha = (core + rim) * uIntensity;
        gl_FragColor = vec4(uColor * (1.2 + rim * 0.6), alpha);
      }
    `,
  });
}

function createCausticFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uColor: { value: new THREE.Color('#4e8ff7') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float ring1 = sin(r * 14.0 - uTime * 1.1 + sin(a * 3.0) * 0.7) * 0.5 + 0.5;
        float ring2 = cos(r * 9.0 + uTime * 0.8 - cos(a * 2.0) * 0.5) * 0.5 + 0.5;
        float caustic = pow(ring1 * ring2, 1.8);
        float falloff = smoothstep(1.0, 0.08, r);
        float alpha = (0.14 + caustic * 0.34) * falloff * uIntensity;
        gl_FragColor = vec4(uColor * 1.15, alpha);
      }
    `,
  });
}

export class ObservatoryEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly textures: ObservatoryTextures;
  private readonly materials: ObservatoryMaterials;
  private readonly envMap: THREE.Texture;
  private readonly director = new SceneDirector(SHOTS);

  private tier: QualityTier;
  private reducedMotion: boolean;
  private progress: number;
  private pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  private rafId = 0;
  private disposed = false;
  private firstFrameSent = false;
  private lastClockTime = performance.now();
  private elapsedAmbient = 0;

  // Dynamic rig references
  private readonly signalLight: THREE.PointLight;
  private readonly travelingSignal: THREE.Mesh;
  private readonly travelingHalo: THREE.Mesh;
  private readonly haloMat: THREE.ShaderMaterial;
  private readonly causticMat: THREE.ShaderMaterial;

  // Scene 01 dynamic pieces
  private outerArcMesh: THREE.Object3D | null = null;
  private innerArcMesh: THREE.Object3D | null = null;
  private coreSphereMesh: THREE.Mesh;
  private coreHaloMesh: THREE.Mesh;
  private foregroundGlassRib: THREE.Mesh;

  // Scene 02 dynamic pieces
  private unsentImpulseBead: THREE.Mesh;
  private unsentPanelTex: ReturnType<typeof createDraftCanvasTexture>;

  // Scene 03 dynamic pieces
  private lensSledGroup = new THREE.Group();
  private refractionPlaneTex: ReturnType<typeof createDraftCanvasTexture>;
  private lensTraceMat: THREE.MeshStandardMaterial;
  private lensTraceRing: THREE.Mesh;
  private lensSweepOffset = 0;
  private lensSweepActive = false;

  // Chambers 04-08 interactive modular rigs
  private midRig: MidChambersRig | null = null;
  private lateRig: LateChambersRig | null = null;
  private networkBranchActive = false;
  private coreInspectOpen = false;
  private pendingStoryChoice: 'none' | 'ask' | 'leave' = 'none';
  private pendingGalleryScreen: GalleryScreenId = 'today';

  // Disposable trackers
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly extraMaterials: THREE.Material[] = [];
  private readonly extraTextures: THREE.Texture[] = [];

  private readonly onContextLostHandler: (e: Event) => void;
  private readonly onVisibilityHandler: () => void;

  constructor(private readonly options: ObservatoryOptions) {
    this.tier = options.initialTier ?? 'high';
    this.reducedMotion = Boolean(options.reducedMotion);
    this.progress = options.initialProgress ?? 0;

    const canvas = options.canvas;
    const width = Math.max(1, canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.getEffectiveDpr());
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = this.tier === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#08090B');
    this.scene.fog = new THREE.FogExp2('#08090B', 0.021);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);

    this.envMap = createStudioEnvMap(this.renderer);
    this.scene.environment = this.envMap;

    this.textures = createProceduralMaps();
    this.materials = createObservatoryMaterials(this.textures, DEFAULT_CALIBRATION, this.tier);

    // Key / Fill / Rim lighting rig
    const keyLight = new THREE.DirectionalLight('#e8f1ff', 1.9);
    keyLight.position.set(6, 9, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#aecfff', 1.45);
    rimLight.position.set(-7, 5, -6);
    this.scene.add(rimLight);

    const ambientFill = new THREE.HemisphereLight('#2a3b58', '#08090B', 0.55);
    this.scene.add(ambientFill);

    this.signalLight = new THREE.PointLight('#3291ff', 7.5, 18, 2);
    this.scene.add(this.signalLight);

    // Postprocessing pipeline
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.45, 0.85);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Build shared corridor architecture (ribs + floor + side curbs)
    this.buildCorridorArchitecture();

    // Hero Scene 01 Core + Halo + Caustic Floor Approximation
    this.haloMat = createFresnelHaloMaterial();
    this.causticMat = createCausticFloorMaterial();
    this.extraMaterials.push(this.haloMat, this.causticMat);

    const coreGeo = new THREE.SphereGeometry(0.54, 48, 48);
    const haloGeo = new THREE.SphereGeometry(0.92, 40, 40);
    this.geometries.push(coreGeo, haloGeo);

    this.coreSphereMesh = new THREE.Mesh(coreGeo, this.materials.signalCore);
    this.coreSphereMesh.position.set(0, 0.28, 0);
    this.scene.add(this.coreSphereMesh);

    this.coreHaloMesh = new THREE.Mesh(haloGeo, this.haloMat);
    this.coreHaloMesh.position.copy(this.coreSphereMesh.position);
    this.scene.add(this.coreHaloMesh);

    const causticGeo = new THREE.PlaneGeometry(7.8, 7.8);
    this.geometries.push(causticGeo);
    const causticApproxMesh = new THREE.Mesh(causticGeo, this.causticMat);
    causticApproxMesh.name = 'SimulatedCausticProjection';
    causticApproxMesh.rotation.x = -Math.PI / 2;
    causticApproxMesh.position.set(0, -2.75, 0);
    this.scene.add(causticApproxMesh);

    // Near-camera curved glass rib in Scene 01 for foreground sculptural parallax
    const fgRibGeo = new THREE.TorusGeometry(4.2, 0.16, 20, 64, Math.PI * 0.65);
    this.geometries.push(fgRibGeo);
    this.foregroundGlassRib = new THREE.Mesh(fgRibGeo, this.materials.glassArc);
    this.foregroundGlassRib.position.set(-2.6, 0.1, 7.6);
    this.foregroundGlassRib.rotation.set(0.08, 0.42, 0.65);
    this.scene.add(this.foregroundGlassRib);

    // Traveling optical signal bead following director signalPosition (radius kept subtle; parks in Scene 07/08)
    const sigGeo = new THREE.SphereGeometry(0.15, 28, 28);
    const sigHaloGeo = new THREE.SphereGeometry(0.32, 28, 28);
    this.geometries.push(sigGeo, sigHaloGeo);
    this.travelingSignal = new THREE.Mesh(sigGeo, this.materials.signalCore);
    this.travelingHalo = new THREE.Mesh(sigHaloGeo, this.haloMat);
    this.scene.add(this.travelingSignal, this.travelingHalo);

    // Chamber 02: Unsent Word
    this.unsentPanelTex = createDraftCanvasTexture(
      "You never listen. You're ruining everything.",
      'FICTIONAL DRAFT · UNSENT',
      '#AECFFF',
      '#0b1017',
    );
    this.extraTextures.push(this.unsentPanelTex.texture);
    const { impulse } = this.buildChamber02UnsentWord();
    this.unsentImpulseBead = impulse;

    // Chamber 03: Refraction
    this.refractionPlaneTex = createDraftCanvasTexture(
      "You never listen. You're ruining everything.",
      'FICTIONAL DRAFT · ILLUSTRATIVE DEMO',
      '#4E8FF7',
      '#0d131d',
    );
    this.extraTextures.push(this.refractionPlaneTex.texture);
    this.lensTraceMat = new THREE.MeshStandardMaterial({
      color: '#4e8ff7',
      emissive: '#3291ff',
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.7,
    });
    this.extraMaterials.push(this.lensTraceMat);
    const ringGeo = new THREE.TorusGeometry(1.62, 0.032, 16, 72);
    this.geometries.push(ringGeo);
    this.lensTraceRing = new THREE.Mesh(ringGeo, this.lensTraceMat);
    this.lensTraceRing.position.set(0, 0.35, -44.28);
    this.scene.add(this.lensTraceRing);
    this.buildChamber03RefractionBackdrop();

    // Load Blender GLB assets cleanly
    void this.loadAuthoredAssets();

    // Context loss & visibility lifecycle
    this.onContextLostHandler = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
      this.options.onContextLost?.();
    };
    canvas.addEventListener('webglcontextlost', this.onContextLostHandler);

    this.onVisibilityHandler = () => {
      if (document.hidden) {
        this.stopLoop();
      } else if (!this.disposed) {
        this.lastClockTime = performance.now();
        this.startLoop();
      }
    };
    document.addEventListener('visibilitychange', this.onVisibilityHandler);

    this.evaluateAndRender(0);
    this.startLoop();
  }

  private getEffectiveDpr(): number {
    const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.tier === 'high') return Math.min(raw, 2);
    if (this.tier === 'medium') return Math.min(raw, 1.5);
    return Math.min(raw, 1.15);
  }

  private buildCorridorArchitecture(): void {
    // Continuous carbon deck spanning Z = +16 -> -160
    const deckGeo = new THREE.BoxGeometry(14.5, 0.4, 178);
    this.geometries.push(deckGeo);
    const deck = new THREE.Mesh(deckGeo, this.materials.carbon);
    deck.position.set(0, -3.26, -72);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Titanium lateral floor rails
    const curbGeo = new THREE.BoxGeometry(0.42, 0.45, 178);
    this.geometries.push(curbGeo);
    const leftCurb = new THREE.Mesh(curbGeo, this.materials.titanium);
    leftCurb.position.set(-5.8, -2.9, -72);
    const rightCurb = new THREE.Mesh(curbGeo, this.materials.titanium);
    rightCurb.position.set(5.8, -2.9, -72);
    this.scene.add(leftCurb, rightCurb);

    // Instanced curved-feel architectural rib columns along corridor
    const ribGeo = new THREE.BoxGeometry(0.32, 7.6, 0.55);
    this.geometries.push(ribGeo);
    const ribCount = 56;
    const ribs = new THREE.InstancedMesh(ribGeo, this.materials.titanium, ribCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const z = 12 - i * 5.6;
      dummy.position.set(-5.6, 0.6, z);
      dummy.rotation.set(0, 0, -0.14);
      dummy.updateMatrix();
      ribs.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(5.6, 0.6, z);
      dummy.rotation.set(0, 0, 0.14);
      dummy.updateMatrix();
      ribs.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    ribs.instanceMatrix.needsUpdate = true;
    this.scene.add(ribs);

    // Overhead skylight beams for rhythmic rhythm
    const lintelGeo = new THREE.BoxGeometry(10.8, 0.28, 0.55);
    this.geometries.push(lintelGeo);
    const lintels = new THREE.InstancedMesh(lintelGeo, this.materials.graphite, 28);
    for (let i = 0; i < 28; i++) {
      dummy.position.set(0, 4.35, 12 - i * 5.6);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lintels.setMatrixAt(i, dummy.matrix);
    }
    lintels.instanceMatrix.needsUpdate = true;
    this.scene.add(lintels);
  }

  private buildChamber02UnsentWord(): { impulse: THREE.Mesh } {
    const zBase = -26.2;

    // Translucent entry membrane with aperture frame
    const memLeftGeo = new THREE.BoxGeometry(4.2, 6.2, 0.14);
    const memTopGeo = new THREE.BoxGeometry(11.4, 2.2, 0.14);
    this.geometries.push(memLeftGeo, memTopGeo);
    const memL = new THREE.Mesh(memLeftGeo, this.materials.membrane);
    memL.position.set(-3.9, 0.2, -17.2);
    const memR = new THREE.Mesh(memLeftGeo, this.materials.membrane);
    memR.position.set(3.9, 0.2, -17.2);
    const memTop = new THREE.Mesh(memTopGeo, this.materials.membrane);
    memTop.position.set(0, 3.2, -17.2);
    this.scene.add(memL, memR, memTop);

    // Two flanking monolithic graphite slabs framing the suspended communication panel
    const slabGeo = new THREE.BoxGeometry(1.4, 5.4, 3.8);
    this.geometries.push(slabGeo);
    const slabL = new THREE.Mesh(slabGeo, this.materials.graphite);
    slabL.position.set(-3.65, -0.2, zBase);
    slabL.rotation.y = 0.22;
    const slabR = new THREE.Mesh(slabGeo, this.materials.graphite);
    slabR.position.set(3.65, -0.2, zBase);
    slabR.rotation.y = -0.22;
    this.scene.add(slabL, slabR);

    // Suspended message panel
    const panelFrameGeo = new THREE.BoxGeometry(4.5, 2.35, 0.16);
    const panelFaceGeo = new THREE.PlaneGeometry(4.2, 2.1);
    this.geometries.push(panelFrameGeo, panelFaceGeo);
    const panelFrame = new THREE.Mesh(panelFrameGeo, this.materials.titanium);
    panelFrame.position.set(0, 0.65, zBase);
    const panelFaceMat = new THREE.MeshStandardMaterial({
      map: this.unsentPanelTex.texture,
      roughness: 0.42,
      metalness: 0.05,
    });
    this.extraMaterials.push(panelFaceMat);
    const panelFace = new THREE.Mesh(panelFaceGeo, panelFaceMat);
    panelFace.position.set(0, 0.65, zBase + 0.09);
    this.scene.add(panelFrame, panelFace);

    // Etched Send guide track + curved glass boundary shield holding the impulse
    const trackGeo = new THREE.BoxGeometry(0.28, 0.08, 7.6);
    this.geometries.push(trackGeo);
    const track = new THREE.Mesh(trackGeo, this.materials.titanium);
    track.position.set(0, -1.35, zBase - 0.5);
    this.scene.add(track);

    const barrierGeo = new THREE.CylinderGeometry(3.2, 3.2, 3.4, 48, 1, true, -0.48, 0.96);
    this.geometries.push(barrierGeo);
    const boundaryShield = new THREE.Mesh(barrierGeo, this.materials.glassArc);
    boundaryShield.position.set(0, 0.1, zBase - 5.1);
    this.scene.add(boundaryShield);

    const impGeo = new THREE.SphereGeometry(0.16, 24, 24);
    this.geometries.push(impGeo);
    const impulse = new THREE.Mesh(impGeo, this.materials.signalCore);
    impulse.position.set(0, -1.24, zBase + 2.8);
    this.scene.add(impulse);

    return { impulse };
  }

  private buildChamber03RefractionBackdrop(): void {
    const zPlane = -46.2;
    const textPlaneGeo = new THREE.PlaneGeometry(7.2, 3.6);
    this.geometries.push(textPlaneGeo);
    const textMat = new THREE.MeshStandardMaterial({
      map: this.refractionPlaneTex.texture,
      roughness: 0.52,
      metalness: 0.04,
      emissive: new THREE.Color('#0c1829'),
      emissiveMap: this.refractionPlaneTex.texture,
      emissiveIntensity: 0.42,
    });
    this.extraMaterials.push(textMat);
    const plane = new THREE.Mesh(textPlaneGeo, textMat);
    plane.position.set(0, 0.35, zPlane);
    this.scene.add(plane);

    // Dark porcelain architectural housing behind text plane
    const backWallGeo = new THREE.BoxGeometry(10.8, 6.8, 0.5);
    this.geometries.push(backWallGeo);
    const backWall = new THREE.Mesh(backWallGeo, this.materials.carbon);
    backWall.position.set(0, 0.35, zPlane - 0.4);
    this.scene.add(backWall);

    // Dark architectural baffle arch between Chamber 02 and Chamber 03 so Scene 01 sees moody depth
    const baffleSideGeo = new THREE.BoxGeometry(3.4, 7.4, 0.6);
    const baffleTopGeo = new THREE.BoxGeometry(12.0, 2.5, 0.6);
    this.geometries.push(baffleSideGeo, baffleTopGeo);
    const bafL = new THREE.Mesh(baffleSideGeo, this.materials.carbon);
    bafL.position.set(-4.3, 0.4, -33.2);
    const bafR = new THREE.Mesh(baffleSideGeo, this.materials.carbon);
    bafR.position.set(4.3, 0.4, -33.2);
    const bafT = new THREE.Mesh(baffleTopGeo, this.materials.carbon);
    bafT.position.set(0, 3.6, -33.2);
    this.scene.add(bafL, bafR, bafT);

    this.lensSledGroup.position.set(0, 0.35, -44.45);
    this.scene.add(this.lensSledGroup);
  }

  private async loadAuthoredAssets(): Promise<void> {
    try {
      const [sculpture, lensRig, propsGltf] = await Promise.all([
        loadGlbModel('/models/auris-sculpture.glb'),
        loadGlbModel('/models/lens-rig.glb'),
        loadGlbModel('/models/observatory-props.glb'),
      ]);
      if (this.disposed) return;

      // Mount Scene 01 sculpture
      const outer = cloneMeshByName(sculpture, 'AurisOuterArc');
      const inner = cloneMeshByName(sculpture, 'AurisInnerArc');
      const cradle = cloneMeshByName(sculpture, 'AurisCoreCradle');
      const railL = cloneMeshByName(sculpture, 'AurisRailLeft');
      const railR = cloneMeshByName(sculpture, 'AurisRailRight');
      const plinth = cloneMeshByName(sculpture, 'AurisPlinthDeck');
      const aperture = cloneMeshByName(sculpture, 'ApertureArch');

      if (outer) {
        outer.material = this.materials.glassArc;
        outer.position.set(0, 0.28, 0);
        this.outerArcMesh = outer;
        this.scene.add(outer);
      }
      if (inner) {
        inner.material = this.materials.titanium;
        inner.position.set(0, 0.28, 0);
        this.innerArcMesh = inner;
        this.scene.add(inner);
      }
      if (cradle) {
        cradle.material = this.materials.silver;
        cradle.position.set(0, 0.28, 0);
        this.scene.add(cradle);
      }
      for (const rail of [railL, railR]) {
        if (rail) {
          rail.material = this.materials.titanium;
          rail.position.y += 0.28;
          this.scene.add(rail);
        }
      }
      if (plinth) {
        plinth.material = this.materials.graphite;
        plinth.position.y += 0.28;
        this.scene.add(plinth);
      }
      if (aperture) {
        aperture.material = this.materials.titanium;
        aperture.position.set(0, 0.15, -15.6);
        this.scene.add(aperture);
      }

      // Mount Scene 03 Lens Rig
      const lens = cloneMeshByName(lensRig, 'OpticalLensMesh');
      const outerRing = cloneMeshByName(lensRig, 'LensOuterRing');
      const innerRing = cloneMeshByName(lensRig, 'LensInnerRing');
      const carTop = cloneMeshByName(lensRig, 'LensCarriageTop');
      const carBot = cloneMeshByName(lensRig, 'LensCarriageBottom');
      const rodTop = cloneMeshByName(lensRig, 'LensGuideRodTop');
      const rodBot = cloneMeshByName(lensRig, 'LensGuideRodBottom');
      const pTop = cloneMeshByName(lensRig, 'PorcelainWallTop');
      const pBot = cloneMeshByName(lensRig, 'PorcelainWallBottom');
      const pLeft = cloneMeshByName(lensRig, 'PorcelainPillarLeft');
      const pRight = cloneMeshByName(lensRig, 'PorcelainPillarRight');

      if (lens) {
        lens.material = this.materials.lensGlass;
        this.lensSledGroup.add(lens);
      }
      if (outerRing) {
        outerRing.material = this.materials.titanium;
        this.lensSledGroup.add(outerRing);
      }
      if (innerRing) {
        innerRing.material = this.materials.silver;
        this.lensSledGroup.add(innerRing);
      }
      for (const car of [carTop, carBot]) {
        if (car) {
          car.material = this.materials.titanium;
          this.lensSledGroup.add(car);
        }
      }
      for (const rod of [rodTop, rodBot]) {
        if (rod) {
          rod.material = this.materials.silver;
          rod.position.set(0, rod.position.y + 0.35, -44.45);
          this.scene.add(rod);
        }
      }
      for (const wall of [pTop, pBot, pLeft, pRight]) {
        if (wall) {
          wall.material = this.materials.graphite;
          wall.position.set(wall.position.x, wall.position.y + 0.35, -44.65);
          this.scene.add(wall);
        }
      }

      // Mount Chambers 04-08 using loaded Blender GLB packs
      this.midRig = buildMidChambers(this.scene, this.materials, propsGltf);
      this.lateRig = buildLateChambers(this.scene, this.materials, sculpture, propsGltf);
      this.lateRig.setStoryChoice(this.pendingStoryChoice);
      this.lateRig.setGalleryScreen(this.pendingGalleryScreen);

      this.options.onAssetState?.(true);
    } catch (error) {
      this.options.onAssetState?.(false, String(error));
    }
  }

  setProgress(next: number): void {
    this.progress = Math.max(0, Math.min(1, next));
  }

  setPointer(nx: number, ny: number): void {
    this.pointer.targetX = Math.max(-1, Math.min(1, nx));
    this.pointer.targetY = Math.max(-1, Math.min(1, ny));
  }

  setReducedMotion(next: boolean): void {
    this.reducedMotion = next;
  }

  setQualityTier(next: QualityTier): void {
    this.tier = next;
    this.renderer.setPixelRatio(this.getEffectiveDpr());
    this.renderer.shadowMap.enabled = next === 'high';
    this.materials.applyCalibration(DEFAULT_CALIBRATION, next);
  }

  setNetworkBranchActive(active: boolean): void {
    this.networkBranchActive = active;
  }

  setCoreInspectOpen(open: boolean): void {
    this.coreInspectOpen = open;
  }

  setStoryChoice(choice: 'none' | 'ask' | 'leave'): void {
    this.pendingStoryChoice = choice;
    this.lateRig?.setStoryChoice(choice);
  }

  setGalleryScreen(screen: GalleryScreenId): void {
    this.pendingGalleryScreen = screen;
    this.lateRig?.setGalleryScreen(screen);
  }

  setRefractionSample(mode: RefractionSampleMode, demoState: RefractionDemoState): void {
    if (mode === 'safe') {
      if (demoState === 'not_needed') {
        this.refractionPlaneTex.redraw(
          'Hey, thanks for sharing your notes today.',
          'NOT NEEDED · ORIGINAL DRAFT PRESERVED',
          '#4FD6A0',
        );
      } else {
        this.refractionPlaneTex.redraw(
          'Hey, thanks for sharing your notes today.',
          'SAFE SAMPLE · ILLUSTRATIVE DEMO',
          '#AECFFF',
        );
      }
      return;
    }

    if (demoState === 'replaced') {
      this.refractionPlaneTex.redraw(
        "I feel unheard, and I'm frustrated. Can we work this out?",
        'ILLUSTRATIVE ALTERNATIVE · NOT LIVE AI',
        '#4FD6A0',
      );
      this.lensSweepActive = !this.reducedMotion;
      this.lensSweepOffset = 0;
    } else {
      this.refractionPlaneTex.redraw(
        "You never listen. You're ruining everything.",
        'FICTIONAL DRAFT · ILLUSTRATIVE DEMO',
        '#4E8FF7',
      );
    }
  }

  private evaluateAndRender(dt: number): DirectorState {
    if (!this.reducedMotion) {
      this.elapsedAmbient += dt;
      this.pointer.x += (this.pointer.targetX - this.pointer.x) * Math.min(1, dt * 6);
      this.pointer.y += (this.pointer.targetY - this.pointer.y) * Math.min(1, dt * 6);
    } else {
      this.pointer.x = 0;
      this.pointer.y = 0;
    }

    const width = Math.max(1, this.options.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.options.canvas.clientHeight || window.innerHeight);
    const aspect = width / height;

    const state = this.director.evaluate(this.progress, aspect, this.pointer, this.reducedMotion);

    this.camera.position.copy(state.cameraPosition);
    if (this.coreInspectOpen && state.activeShot.id === 'scene-05') {
      this.camera.position.set(4.1, 1.45, -78.4);
    }
    if (Math.abs(this.camera.fov - state.fov) > 0.01) {
      this.camera.fov = state.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(
      this.coreInspectOpen && state.activeShot.id === 'scene-05'
        ? new THREE.Vector3(0, 0.35, -84.2)
        : state.lookTarget,
    );

    // Update Chambers 04-08 rigs
    this.midRig?.update(
      state.progress,
      dt,
      this.networkBranchActive,
      this.coreInspectOpen,
      this.reducedMotion,
    );
    this.lateRig?.update(
      state.progress,
      dt,
      state.bookMorphProgress,
      this.reducedMotion,
    );

    // Scene 01 rail assembly (deterministic by progress)
    if (this.outerArcMesh) {
      this.outerArcMesh.position.z = (1 - state.awakeningAssembly) * 1.45;
    }
    if (this.innerArcMesh) {
      this.innerArcMesh.position.y = 0.28 + (1 - state.awakeningAssembly) * 0.95;
    }

    const coreIntensity = 0.25 + state.awakeningCoreGlow * 0.95;
    this.materials.signalCore.emissiveIntensity = 0.65 + state.awakeningCoreGlow * 0.75;
    this.haloMat.uniforms.uIntensity.value = coreIntensity;
    this.causticMat.uniforms.uIntensity.value = state.awakeningCoreGlow;
    this.causticMat.uniforms.uTime.value = this.elapsedAmbient;

    // Scene 02 unsent impulse glides along etched guide and pauses at glass boundary
    this.unsentImpulseBead.position.z = -23.4 - state.unsentImpulseProgress * 4.25;

    // Scene 03 lens lateral tracking + active Replace optical sweep trace
    if (this.lensSweepActive) {
      this.lensSweepOffset += dt * 1.65;
      if (this.lensSweepOffset >= 1) {
        this.lensSweepOffset = 0;
        this.lensSweepActive = false;
      }
    }
    const sweepBump = this.lensSweepActive ? Math.sin(this.lensSweepOffset * Math.PI) * 0.85 : 0;
    const lensX = state.refractionLensOffset + sweepBump * 0.45;
    this.lensSledGroup.position.x = lensX;
    this.lensTraceRing.position.x = lensX;
    this.lensTraceMat.emissiveIntensity = 0.35 + sweepBump * 1.65;

    // Traveling optical signal & point light tracking (hidden in Scene 07/08 so gallery screens & resting core stay clean)
    const showBead = state.progress < 0.76;
    this.travelingSignal.visible = showBead;
    this.travelingHalo.visible = showBead;
    this.travelingSignal.position.copy(state.signalPosition);
    this.travelingHalo.position.copy(state.signalPosition);
    this.signalLight.position.copy(state.signalPosition).add(new THREE.Vector3(0, 0.4, 1.2));

    // Handle responsive canvas size smoothly
    const targetW = Math.floor(width * this.getEffectiveDpr());
    const targetH = Math.floor(height * this.getEffectiveDpr());
    if (this.options.canvas.width !== targetW || this.options.canvas.height !== targetH) {
      this.renderer.setPixelRatio(this.getEffectiveDpr());
      this.renderer.setSize(width, height, false);
      this.composer.setSize(width, height);
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }

    if (this.tier === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (!this.firstFrameSent) {
      this.firstFrameSent = true;
      this.options.onFirstFrame?.();
    }
    return state;
  }

  private startLoop(): void {
    if (this.rafId || this.disposed) return;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastClockTime) / 1000));
      this.lastClockTime = now;
      this.evaluateAndRender(dt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.options.canvas.removeEventListener('webglcontextlost', this.onContextLostHandler);
    document.removeEventListener('visibilitychange', this.onVisibilityHandler);

    this.midRig?.dispose();
    this.lateRig?.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.extraMaterials.forEach((m) => m.dispose());
    this.extraTextures.forEach((t) => t.dispose());
    this.materials.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
