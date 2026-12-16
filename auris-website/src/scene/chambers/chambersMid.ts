import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { cloneMeshByName } from '@/scene/assets';
import type { ObservatoryMaterials } from '@/scene/materials';
import { createEtchedLabelTexture } from '@/scene/textures';

export interface MidChambersRig {
  update: (
    progress: number,
    dt: number,
    networkBranchActive: boolean,
    coreInspectOpen: boolean,
    reducedMotion: boolean,
  ) => void;
  dispose: () => void;
}

export function buildMidChambers(
  scene: THREE.Scene,
  materials: ObservatoryMaterials,
  propsGltf: GLTF | null,
): MidChambersRig {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  // =========================================================================
  // CHAMBER 04: THE NETWORK (z = -64)
  // =========================================================================
  const zNet = -64.2;
  const collar = cloneMeshByName(propsGltf, 'WaveguideJunctionCollar');
  if (collar) {
    collar.material = materials.titanium;
    collar.scale.setScalar(0.32);
    collar.position.set(0, 0.35, zNet + 1.25);
    scene.add(collar);
  }

  // Three curved glass waveguide branches (Mac, Chrome/Spaces, Android)
  const makeBranchCurve = (endX: number, endY: number, startZ: number, endZ: number) =>
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.35, startZ),
      new THREE.Vector3(endX * 0.45, 0.35 + (endY - 0.35) * 0.35, startZ - 3.0),
      new THREE.Vector3(endX, endY, endZ),
    ]);

  const macCurve = makeBranchCurve(0, 1.35, zNet + 1.2, zNet - 5.2);
  const chromeCurve = makeBranchCurve(-2.95, 0.45, zNet + 1.2, zNet - 5.2);
  const androidCurve = makeBranchCurve(2.95, 0.25, zNet + 1.2, zNet - 5.2);

  // Sleek outer glass waveguide pipes + thin illuminated inner signal filaments
  const macGlassGeo = new THREE.TubeGeometry(macCurve, 44, 0.16, 18, false);
  const chromeGlassGeo = new THREE.TubeGeometry(chromeCurve, 44, 0.16, 18, false);
  const androidGlassGeo = new THREE.TubeGeometry(androidCurve, 44, 0.16, 18, false);

  const macCoreGeo = new THREE.TubeGeometry(macCurve, 44, 0.036, 12, false);
  const chromeCoreGeo = new THREE.TubeGeometry(chromeCurve, 44, 0.036, 12, false);
  const androidCoreGeo = new THREE.TubeGeometry(androidCurve, 44, 0.036, 12, false);
  geometries.push(macGlassGeo, chromeGlassGeo, androidGlassGeo, macCoreGeo, chromeCoreGeo, androidCoreGeo);

  const chromeMat = materials.waveguideIdle.clone();
  const activeCoreMat = new THREE.MeshStandardMaterial({
    color: '#3291ff',
    emissive: '#3291ff',
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  extraMaterials.push(chromeMat, activeCoreMat);

  scene.add(
    new THREE.Mesh(macGlassGeo, materials.glassArc),
    new THREE.Mesh(chromeGlassGeo, materials.glassArc),
    new THREE.Mesh(androidGlassGeo, materials.glassArc),
    new THREE.Mesh(macCoreGeo, activeCoreMat),
    new THREE.Mesh(chromeCoreGeo, chromeMat),
    new THREE.Mesh(androidCoreGeo, activeCoreMat),
  );

  // Optical shutter blade sitting compactly on the Chrome branch intake
  const shutterPivot = new THREE.Group();
  shutterPivot.position.set(-1.35, 0.4, zNet - 0.65);
  scene.add(shutterPivot);
  const shutterBlade =
    cloneMeshByName(propsGltf, 'OpticalShutterBlade') ??
    new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.85), materials.silver);
  shutterBlade.material = materials.silver;
  shutterBlade.scale.setScalar(0.45);
  shutterPivot.add(shutterBlade);

  // Finite traveling pulse bead on Chrome toggle branch
  const pulseGeo = new THREE.SphereGeometry(0.18, 24, 24);
  geometries.push(pulseGeo);
  const chromePulse = new THREE.Mesh(pulseGeo, materials.signalCore);
  chromePulse.visible = false;
  scene.add(chromePulse);

  // Accurate etched status plaques matching PRODUCT_CLAIMS.md
  const addNodeCard = (x: number, y: number, z: number, eye: string, title: string, detail: string, accent: string) => {
    const tex = createEtchedLabelTexture(eye, title, detail, accent);
    extraTextures.push(tex);
    const geo = new THREE.PlaneGeometry(2.35, 1.18);
    geometries.push(geo);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.48,
      metalness: 0.08,
      emissive: new THREE.Color('#091322'),
      emissiveMap: tex,
      emissiveIntensity: 0.55,
    });
    extraMaterials.push(mat);
    const card = new THREE.Mesh(geo, mat);
    card.position.set(x, y, z);
    scene.add(card);
  };

  addNodeCard(0, 2.28, zNet - 5.2, 'Verified Core', 'Mac Hub', 'Local SQLite, auth, and loopback auris-qwen inference.', '#4E8FF7');
  addNodeCard(-3.25, 1.25, zNet - 5.2, 'Desktop Chrome MV3', 'Chat Lab & Drafts', 'Chat Lab verified. WhatsApp/Discord/IG synthetic DOM only.', '#AECFFF');
  addNodeCard(3.15, -0.82, zNet - 5.2, 'Same-LAN TLS', 'Android Companion', 'Share-to-AURIS APK built; hardware runtime unverified.', '#F2C27B');

  // =========================================================================
  // CHAMBER 05: THE INNER CORE (z = -84)
  // =========================================================================
  const zCore = -84.2;
  const platePositionsBase = [1.5, 0.5, -0.5, -1.5];
  const plateLabels = [
    { eye: 'Layer 01', title: 'Interface & Bridge', desc: 'Explicit user action sends transient draft only.' },
    { eye: 'Layer 02', title: 'Mac Hub (Loopback)', desc: 'Authenticates requests, enforces consent & retention.' },
    { eye: 'Layer 03', title: 'Local auris-qwen', desc: 'Analyses & rewrites offline; raw text discarded.' },
    { eye: 'Layer 04', title: 'Event Summary Split', desc: 'Records coarse aggregate counts only; zero transcripts.' },
  ];

  const plateGroups: THREE.Group[] = [];
  const plateGeo = new THREE.CylinderGeometry(1.48, 1.48, 0.08, 48);
  geometries.push(plateGeo);

  for (let i = 0; i < 4; i++) {
    const grp = new THREE.Group();
    grp.position.set(0, 0.35, zCore + platePositionsBase[i]);

    const ring = cloneMeshByName(propsGltf, 'CorePlateRing');
    if (ring) {
      ring.material = materials.titanium;
      grp.add(ring);
    }

    const glassPlate = new THREE.Mesh(plateGeo, materials.membrane);
    glassPlate.rotation.x = Math.PI / 2;
    grp.add(glassPlate);

    // 4 radial titanium fins around each plate
    for (let f = 0; f < 4; f++) {
      const ang = (f * Math.PI) / 2 + Math.PI / 4;
      const fin =
        cloneMeshByName(propsGltf, 'CoreTitaniumFin') ??
        new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.45), materials.silver);
      fin.material = materials.silver;
      fin.position.set(Math.cos(ang) * 1.92, Math.sin(ang) * 1.92, 0);
      fin.rotation.z = ang;
      grp.add(fin);
    }

    // Small legible etched plate badge beside each axial layer
    const lblTex = createEtchedLabelTexture(
      plateLabels[i].eye,
      plateLabels[i].title,
      plateLabels[i].desc,
      i === 3 ? '#4FD6A0' : '#4E8FF7',
    );
    extraTextures.push(lblTex);
    const badgeGeo = new THREE.PlaneGeometry(1.75, 0.88);
    geometries.push(badgeGeo);
    const badgeMat = new THREE.MeshStandardMaterial({
      map: lblTex,
      roughness: 0.45,
      emissive: new THREE.Color('#0c1522'),
      emissiveMap: lblTex,
      emissiveIntensity: 0.55,
    });
    extraMaterials.push(badgeMat);
    const badge = new THREE.Mesh(badgeGeo, badgeMat);
    badge.position.set(i % 2 === 0 ? -2.9 : 2.9, 0.15, 0);
    badge.rotation.y = i % 2 === 0 ? 0.25 : -0.25;
    grp.add(badge);

    scene.add(grp);
    plateGroups.push(grp);
  }

  // Distinct split summary conduit leading downward out of Layer 02/04 toward Chamber 06
  const splitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.35, zCore - 1.5),
    new THREE.Vector3(0, -0.75, zCore - 4.2),
    new THREE.Vector3(0, -1.25, zCore - 9.8),
  ]);
  const splitGeo = new THREE.TubeGeometry(splitCurve, 32, 0.09, 12, false);
  geometries.push(splitGeo);
  const splitTube = new THREE.Mesh(splitGeo, materials.waveguideActive);
  scene.add(splitTube);

  let pulseT = 0;
  let wasBranchActive = false;

  return {
    update: (progress, dt, networkBranchActive, coreInspectOpen, reducedMotion) => {
      // Scene 04 shutter & traveling branch pulse
      if (networkBranchActive && !wasBranchActive) {
        pulseT = 0;
      }
      wasBranchActive = networkBranchActive;

      const targetShutter = networkBranchActive ? Math.PI * 0.42 : 0;
      shutterPivot.rotation.y += (targetShutter - shutterPivot.rotation.y) * (reducedMotion ? 1 : Math.min(1, dt * 8));

      if (networkBranchActive) {
        chromeMat.color.set('#aecfff');
        chromeMat.emissive.set('#3291ff');
        chromeMat.emissiveIntensity = 1.25;
        if (!reducedMotion && pulseT < 1) {
          pulseT = Math.min(1, pulseT + dt * 0.95);
          chromePulse.visible = true;
          chromeCurve.getPointAt(pulseT, chromePulse.position);
        } else {
          chromePulse.visible = false;
        }
      } else {
        chromeMat.color.set('#273142');
        chromeMat.emissive.set('#000000');
        chromeMat.emissiveIntensity = 0;
        chromePulse.visible = false;
      }

      // Scene 05 axial plate separation driven by progress or inspect toggle
      const rawSpread = Math.max(
        0,
        Math.min(1, (progress - 0.52) / 0.08),
      ) * (1 - Math.max(0, Math.min(1, (progress - 0.62) / 0.04)));
      const spread = coreInspectOpen ? 1 : rawSpread;
      for (let i = 0; i < 4; i++) {
        const offset = (1.5 - i) * spread * 1.15;
        plateGroups[i].position.z = zCore + platePositionsBase[i] + offset;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}
