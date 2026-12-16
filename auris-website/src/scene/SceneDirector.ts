import * as THREE from 'three';
import { SHOTS, type ShotDefinition, type Vec3Tuple } from './shots';

export interface DirectorState {
  progress: number;
  activeShot: ShotDefinition;
  localProgress: number;
  cameraPosition: THREE.Vector3;
  lookTarget: THREE.Vector3;
  fov: number;
  signalPosition: THREE.Vector3;
  /** Scene 01 rail assembly progress [0..1] */
  awakeningAssembly: number;
  /** Scene 01 core glow intensity [0..1] */
  awakeningCoreGlow: number;
  /** Scene 02 unsent impulse fraction [0..1] */
  unsentImpulseProgress: number;
  /** Scene 03 lens lateral travel [-1..1] */
  refractionLensOffset: number;
  /** Scene 05 axial plate separation [0..1] */
  coreSpread: number;
  /** Scene 06 data-to-book morph factor [0..1] */
  bookMorphProgress: number;
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildSpline(tuples: Vec3Tuple[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    tuples.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5,
  );
}

export class SceneDirector {
  private readonly cameraCurve: THREE.CatmullRomCurve3;
  private readonly lookCurve: THREE.CatmullRomCurve3;
  private readonly signalCurve: THREE.CatmullRomCurve3;

  constructor(private readonly shots: ShotDefinition[] = SHOTS) {
    const camPts: Vec3Tuple[] = [];
    const lookPts: Vec3Tuple[] = [];
    const sigPts: Vec3Tuple[] = [];

    for (const shot of this.shots) {
      for (const p of shot.cameraKeyframes) camPts.push(p);
      for (const l of shot.lookTargetKeyframes) lookPts.push(l);
      sigPts.push(shot.signalAnchor);
    }

    this.cameraCurve = buildSpline(camPts);
    this.lookCurve = buildSpline(lookPts);
    this.signalCurve = buildSpline(sigPts);
  }

  getShotAt(progress: number): { shot: ShotDefinition; localProgress: number } {
    const p = clamp01(progress);
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i];
      const isLast = i === this.shots.length - 1;
      if ((p >= s.interval[0] && p < s.interval[1]) || (isLast && p >= s.interval[0])) {
        const span = Math.max(1e-6, s.interval[1] - s.interval[0]);
        return { shot: s, localProgress: clamp01((p - s.interval[0]) / span) };
      }
    }
    const last = this.shots[this.shots.length - 1];
    return { shot: last, localProgress: 1 };
  }

  getChapterProgress(index: number): number {
    const clampedIdx = Math.max(1, Math.min(this.shots.length, index));
    return this.shots[clampedIdx - 1].holdProgress;
  }

  evaluate(
    rawProgress: number,
    aspect = 16 / 9,
    pointer: { x: number; y: number } = { x: 0, y: 0 },
    reducedMotion = false,
  ): DirectorState {
    const p = clamp01(rawProgress);
    const { shot, localProgress } = this.getShotAt(p);
    const splineU = clamp01((shot.index - 1 + localProgress) / this.shots.length);

    const cameraPosition = this.cameraCurve.getPoint(splineU);
    const lookTarget = this.lookCurve.getPoint(splineU);
    const signalPosition = this.signalCurve.getPoint(splineU);

    if (!reducedMotion) {
      cameraPosition.x += pointer.x * 0.28;
      cameraPosition.y += pointer.y * 0.16;
      lookTarget.x += pointer.x * 0.1;
      lookTarget.y += pointer.y * 0.06;
    }

    const portraitMix = aspect < 1 ? clamp01((1 - aspect) / 0.55) : 0;
    const fov = shot.fovDesktop + (shot.fovPortrait - shot.fovDesktop) * portraitMix;
    if (portraitMix > 0.1) {
      // Shift target slightly down in portrait so the 3D hero sits cleanly above the bottom card/caption
      lookTarget.y -= portraitMix * 0.42;
    }

    const awakeningAssembly = smoothstep(0.0, 0.07, p);
    const awakeningCoreGlow = smoothstep(0.035, 0.09, p);
    const unsentImpulseProgress = smoothstep(0.145, 0.215, p);
    const refractionLensOffset = Math.sin(smoothstep(0.26, 0.38, p) * Math.PI - Math.PI * 0.5) * 0.52;
    const coreSpread = smoothstep(0.53, 0.61, p) * (1 - smoothstep(0.625, 0.66, p));
    const bookMorphProgress = smoothstep(0.652, 0.705, p);

    return {
      progress: p,
      activeShot: shot,
      localProgress,
      cameraPosition,
      lookTarget,
      fov,
      signalPosition,
      awakeningAssembly,
      awakeningCoreGlow,
      unsentImpulseProgress,
      refractionLensOffset,
      coreSpread,
      bookMorphProgress,
    };
  }
}
