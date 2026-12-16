import { useState } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import { RouteLink } from '@/router';

export default function MotionLab() {
  const [progress, setProgress] = useState(0);
  const [hideText, setHideText] = useState(false);

  return (
    <div className="min-h-dvh bg-[#08090B] text-[#F4F4F5] p-8 space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#4E8FF7]">
            DEV ONLY · MOTION LAB
          </span>
          <h1 className="font-display text-2xl mt-1">Camera &amp; Anti-Template Fixture</h1>
        </div>
        <GlassButton material="tinted" className="bg-[#15171C] text-[#F4F4F5]" asChild>
          <RouteLink to="/">Back to Observatory</RouteLink>
        </GlassButton>
      </div>
      <p className="text-sm text-[#A8B0BD] max-w-xl">
        Full spline scrubbing and no-text anti-template viewport fixture connects directly to SceneDirector in T06/T08.
      </p>
      <div className="max-w-md space-y-3 font-mono text-xs">
        <label className="block space-y-1">
          <span>Normalized Progress: {progress.toFixed(3)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.002}
            value={progress}
            onChange={(e) => setProgress(parseFloat(e.target.value))}
            className="w-full accent-[#3291FF]"
          />
        </label>
        <GlassButton
          material="tinted"
          className="bg-[#262C36] text-[#F4F4F5]"
          onClick={() => setHideText((v) => !v)}
        >
          {hideText ? 'Show Captions' : 'Hide All Captions (Anti-Template Check)'}
        </GlassButton>
      </div>
    </div>
  );
}
