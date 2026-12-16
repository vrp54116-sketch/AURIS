import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import {
  DEFAULT_CALIBRATION,
  createObservatoryMaterials,
  createProceduralMaps,
  createStudioEnvMap,
  type MaterialCalibration,
  type QualityTier,
} from '@/scene/materials';
import { cloneMeshByName, loadGlbModel } from '@/scene/assets';
import { RouteLink } from '@/router';

export default function MaterialLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cal, setCal] = useState<MaterialCalibration>(DEFAULT_CALIBRATION);
  const [tier, setTier] = useState<QualityTier>('high');
  const [backdropMode, setBackdropMode] = useState<'observatory' | 'text' | 'porcelain'>('observatory');
  const [loadedModels, setLoadedModels] = useState<string>('loading');

  const materialsRef = useRef<ReturnType<typeof createObservatoryMaterials> | null>(null);
  const lightsRef = useRef<{ key: THREE.DirectionalLight; rim: THREE.DirectionalLight } | null>(null);
  const backdropGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#08090B');
    scene.fog = new THREE.FogExp2('#08090B', 0.042);

    const envMap = createStudioEnvMap(renderer);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(40, canvas.clientWidth / Math.max(1, canvas.clientHeight), 0.1, 80);
    camera.position.set(0.4, 0.75, 8.6);
    camera.lookAt(0, 0.1, 0);

    const keyLight = new THREE.DirectionalLight('#e8f1ff', cal.keyIntensity);
    keyLight.position.set(5, 7, 5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#aecfff', cal.rimIntensity);
    rimLight.position.set(-5.5, 4.0, -5.0);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight('#3291ff', 4.5, 16, 2);
    coreLight.position.set(0, 0, 0.6);
    scene.add(coreLight);

    lightsRef.current = { key: keyLight, rim: rimLight };

    const textures = createProceduralMaps();
    const materials = createObservatoryMaterials(textures, cal, tier);
    materialsRef.current = materials;

    // Carbon deck floor + subtle architectural ribs behind specimen for refraction contrast
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), materials.carbon);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.35;
    floor.receiveShadow = true;
    scene.add(floor);

    for (let i = -3; i <= 3; i++) {
      const wallRib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.5, 0.45), materials.titanium);
      wallRib.position.set(i * 1.45, 0.2, -3.4);
      scene.add(wallRib);
    }

    // Optical refraction test plane behind lens/glass (with rendered high-contrast text)
    const backdropGroup = new THREE.Group();
    backdropGroupRef.current = backdropGroup;
    scene.add(backdropGroup);

    const textCanvas = document.createElement('canvas');
    textCanvas.width = 1024;
    textCanvas.height = 512;
    const tctx = textCanvas.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#0d1118';
      tctx.fillRect(0, 0, 1024, 512);
      tctx.strokeStyle = 'rgba(78, 143, 247, 0.35)';
      tctx.lineWidth = 2;
      for (let x = 64; x < 1024; x += 64) {
        tctx.beginPath();
        tctx.moveTo(x, 0);
        tctx.lineTo(x, 512);
        tctx.stroke();
      }
      tctx.fillStyle = '#f4f4f5';
      tctx.font = '500 52px sans-serif';
      tctx.textAlign = 'center';
      tctx.fillText('Same feeling. Different words.', 512, 232);
      tctx.fillStyle = '#aecfff';
      tctx.font = '400 28px monospace';
      tctx.fillText('OPTICAL CALIBRATION · IOR 1.48', 512, 300);
    }
    const textTex = new THREE.CanvasTexture(textCanvas);
    textTex.colorSpace = THREE.SRGBColorSpace;
    const textPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 4.6),
      new THREE.MeshStandardMaterial({ map: textTex, roughness: 0.65, metalness: 0.05 }),
    );
    textPlane.position.set(0, 0.1, -2.2);
    backdropGroup.add(textPlane);

    const porcelainWall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.3), materials.porcelain);
    porcelainWall.position.set(0, 0.1, -2.6);
    backdropGroup.add(porcelainWall);

    // Load Blender GLB specimens
    const studyGroup = new THREE.Group();
    scene.add(studyGroup);
    let disposed = false;

    Promise.all([loadGlbModel('/models/auris-sculpture.glb'), loadGlbModel('/models/lens-rig.glb')])
      .then(([sc, lr]) => {
        if (disposed) return;
        const outer = cloneMeshByName(sc, 'AurisOuterArc');
        const inner = cloneMeshByName(sc, 'AurisInnerArc');
        const plinth = cloneMeshByName(sc, 'AurisPlinthDeck');
        const lens = cloneMeshByName(lr, 'OpticalLensMesh');
        const ring = cloneMeshByName(lr, 'LensOuterRing');

        if (outer) {
          outer.material = materials.glassArc;
          outer.position.set(-1.7, 0.15, 0);
          outer.scale.setScalar(0.68);
          studyGroup.add(outer);
        }
        if (inner) {
          inner.material = materials.titanium;
          inner.position.set(-1.7, 0.15, 0);
          inner.scale.setScalar(0.68);
          studyGroup.add(inner);
        }
        if (plinth) {
          plinth.material = materials.graphite;
          plinth.position.set(0, -3.1, 0);
          studyGroup.add(plinth);
        }
        if (lens) {
          lens.material = materials.lensGlass;
          lens.position.set(1.85, 0.15, 0.4);
          lens.scale.setScalar(0.92);
          studyGroup.add(lens);
        }
        if (ring) {
          ring.material = materials.titanium;
          ring.position.set(1.85, 0.15, 0.4);
          ring.scale.setScalar(0.92);
          studyGroup.add(ring);
        }

        const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 48), materials.signalCore);
        core.position.set(-1.7, 0.15, 0);
        studyGroup.add(core);

        setLoadedModels('auris-sculpture.glb + lens-rig.glb ready');
      })
      .catch((err) => {
        setLoadedModels(`Model load error: ${String(err)}`);
      });

    let raf = 0;
    const clock = new THREE.Clock();
    const renderLoop = () => {
      const t = clock.getElapsedTime();
      studyGroup.rotation.y = Math.sin(t * 0.35) * 0.18;
      if (canvas.width !== canvas.clientWidth * renderer.getPixelRatio()) {
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
        camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      textTex.dispose();
      envMap.dispose();
      materials.dispose();
      textures.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    materialsRef.current?.applyCalibration(cal, tier);
    if (lightsRef.current) {
      lightsRef.current.key.intensity = cal.keyIntensity;
      lightsRef.current.rim.intensity = cal.rimIntensity;
    }
  }, [cal, tier]);

  useEffect(() => {
    const grp = backdropGroupRef.current;
    if (!grp || grp.children.length < 2) return;
    grp.children[0].visible = backdropMode === 'text';
    grp.children[1].visible = backdropMode === 'porcelain';
  }, [backdropMode]);

  return (
    <div className="min-h-dvh bg-[#08090B] text-[#F4F4F5] grid grid-cols-1 lg:grid-cols-[1fr_360px]">
      <div className="relative min-h-[60vh] lg:min-h-dvh">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <div className="absolute top-4 left-4 flex items-center gap-3">
          <span className="rounded-full border border-white/15 bg-[#15171C]/90 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[#AECFFF]">
            DEV ONLY · MATERIAL LAB
          </span>
          <span className="font-mono text-xs text-[#A8B0BD]">{loadedModels}</span>
        </div>
        <div className="absolute bottom-4 left-4 flex items-center gap-2">
          <GlassButton material="tinted" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/">Back to Observatory</RouteLink>
          </GlassButton>
        </div>
      </div>

      <aside className="border-l border-white/10 bg-[#0D1015] p-5 space-y-5 overflow-y-auto">
        <div>
          <h1 className="font-display text-xl">Material Calibration Lab</h1>
          <p className="text-xs text-[#A8B0BD] mt-1">
            Tests glass IOR, thickness, roughness, lighting, quality tier, and Liquid Glass compositing against dark carbon, porcelain, and text planes. Excluded from production bundle.
          </p>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#A8B0BD]">Quality Tier</span>
          <GlassTabs
            aria-label="Quality tier"
            size="sm"
            value={tier}
            onValueChange={(v) => setTier(v as QualityTier)}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Med' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#A8B0BD]">Backdrop Test</span>
          <GlassTabs
            aria-label="Backdrop mode"
            size="sm"
            value={backdropMode}
            onValueChange={(v) => setBackdropMode(v as 'observatory' | 'text' | 'porcelain')}
            options={[
              { value: 'observatory', label: 'Dark' },
              { value: 'text', label: 'Text' },
              { value: 'porcelain', label: 'Porcelain' },
            ]}
          />
        </div>

        <div className="space-y-3 text-xs font-mono">
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Glass IOR</span>
              <span>{cal.glassIor.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={1.3}
              max={1.65}
              step={0.01}
              value={cal.glassIor}
              onChange={(e) => setCal((c) => ({ ...c, glassIor: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Glass Roughness</span>
              <span>{cal.glassRoughness.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.02}
              max={0.35}
              step={0.01}
              value={cal.glassRoughness}
              onChange={(e) => setCal((c) => ({ ...c, glassRoughness: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Glass Thickness</span>
              <span>{cal.glassThickness.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.2}
              max={2.4}
              step={0.05}
              value={cal.glassThickness}
              onChange={(e) => setCal((c) => ({ ...c, glassThickness: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Titanium Roughness</span>
              <span>{cal.titaniumRoughness.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.12}
              max={0.55}
              step={0.01}
              value={cal.titaniumRoughness}
              onChange={(e) => setCal((c) => ({ ...c, titaniumRoughness: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Key Light Intensity</span>
              <span>{cal.keyIntensity.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.4}
              max={3.4}
              step={0.05}
              value={cal.keyIntensity}
              onChange={(e) => setCal((c) => ({ ...c, keyIntensity: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Rim Light Intensity</span>
              <span>{cal.rimIntensity.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.05}
              value={cal.rimIntensity}
              onChange={(e) => setCal((c) => ({ ...c, rimIntensity: parseFloat(e.target.value) }))}
              className="w-full accent-[#3291FF]"
            />
          </label>
        </div>

        <GlassButton
          material="tinted"
          className="bg-[#262C36] text-[#F4F4F5] w-full"
          onClick={() => setCal(DEFAULT_CALIBRATION)}
        >
          Reset Calibration
        </GlassButton>
      </aside>
    </div>
  );
}
