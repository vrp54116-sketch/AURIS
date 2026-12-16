import { describe, expect, it } from 'vitest';
import { SceneDirector } from '@/scene/SceneDirector';
import { SHOTS } from '@/scene/shots';

describe('SceneDirector determinism and reversibility', () => {
  const director = new SceneDirector(SHOTS);

  it('covers contiguous [0, 1] intervals across all 8 chambers', () => {
    expect(SHOTS).toHaveLength(8);
    expect(SHOTS[0].interval[0]).toBe(0);
    for (let i = 1; i < SHOTS.length; i++) {
      expect(SHOTS[i].interval[0]).toBeCloseTo(SHOTS[i - 1].interval[1], 6);
    }
    expect(SHOTS[SHOTS.length - 1].interval[1]).toBe(1);
  });

  it('resolves identical camera pose on forward, reverse, and chapter jump evaluation', () => {
    const targetProgress = director.getChapterProgress(3);
    const forward = director.evaluate(targetProgress, 16 / 9);
    director.evaluate(0.95, 16 / 9);
    const reversed = director.evaluate(targetProgress, 16 / 9);

    expect(forward.activeShot.id).toBe('scene-03');
    expect(reversed.activeShot.id).toBe('scene-03');
    expect(reversed.cameraPosition.distanceTo(forward.cameraPosition)).toBeLessThan(1e-6);
    expect(reversed.lookTarget.distanceTo(forward.lookTarget)).toBeLessThan(1e-6);
    expect(reversed.fov).toBeCloseTo(forward.fov, 6);
  });

  it('adapts portrait FOV cleanly and disables pointer drift under reduced motion', () => {
    const desktop = director.evaluate(0.065, 1440 / 900, { x: 1, y: 1 }, false);
    const portrait = director.evaluate(0.065, 390 / 844, { x: 1, y: 1 }, true);
    const portraitNoPointer = director.evaluate(0.065, 390 / 844, { x: 0, y: 0 }, true);

    expect(portrait.fov).toBeGreaterThan(desktop.fov);
    expect(portrait.cameraPosition.distanceTo(portraitNoPointer.cameraPosition)).toBeLessThan(1e-6);
  });

  it('maintains smooth C0 seam continuity across all chamber boundaries and holds behind targets', () => {
    for (let i = 1; i < SHOTS.length; i++) {
      const boundary = SHOTS[i].interval[0];
      const justBefore = director.evaluate(boundary - 1e-5, 16 / 9, { x: 0, y: 0 }, true);
      const exactAt = director.evaluate(boundary, 16 / 9, { x: 0, y: 0 }, true);
      expect(justBefore.cameraPosition.distanceTo(exactAt.cameraPosition)).toBeLessThan(0.02);
      expect(justBefore.lookTarget.distanceTo(exactAt.lookTarget)).toBeLessThan(0.02);
    }

    for (const s of SHOTS) {
      const hold = director.evaluate(s.holdProgress, 16 / 9, { x: 0, y: 0 }, true);
      expect(hold.cameraPosition.z).toBeGreaterThan(hold.lookTarget.z + 2.5);
    }
  });
});
