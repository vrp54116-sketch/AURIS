import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { soundEngine } from '@/audio/SoundEngine';
import { ChamberPanel } from '@/components/ChamberPanel';
import { ObservatoryHud } from '@/components/ObservatoryHud';
import { PRESENTATION_NOTES } from '@/data/presentationNotes';
import { RouteLink } from '@/router';
import type { GalleryScreenId } from '@/scene/chambers/chambersLate';
import type { QualityTier } from '@/scene/materials';
import {
  ObservatoryEngine,
  type RefractionDemoState,
  type RefractionSampleMode,
} from '@/scene/ObservatoryEngine';
import { SceneDirector } from '@/scene/SceneDirector';
import { SHOTS, type CueId } from '@/scene/shots';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

const VERTICAL_SLICE_MAX_PROGRESS = 0.39;

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ExperiencePage({ isPresentMode = false }: { isPresentMode?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ObservatoryEngine | null>(null);

  const director = useMemo(() => new SceneDirector(SHOTS), []);
  const [progress, setProgress] = useState(0);
  const presentProgressRef = useRef(0);
  const presentTweenRef = useRef<gsap.core.Tween | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(detectReducedMotion);
  const [tier, setTier] = useState<QualityTier>('high');
  const [notesOpen, setNotesOpen] = useState(false);

  // Interactive chamber states
  const [sampleMode, setSampleMode] = useState<RefractionSampleMode>('flagged');
  const [demoState, setDemoState] = useState<RefractionDemoState>('original');
  const [networkBranchActive, setNetworkBranchActive] = useState(false);
  const [coreInspectOpen, setCoreInspectOpen] = useState(false);
  const [storyChoice, setStoryChoice] = useState<'none' | 'ask' | 'leave'>('none');
  const [galleryScreen, setGalleryScreen] = useState<GalleryScreenId>('today');

  const isNoTextFixture = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('notext') === '1';
  }, []);

  const sliceOnly = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('slice') === '1';
  }, []);

  const visibleShots = useMemo(() => (sliceOnly ? SHOTS.slice(0, 3) : SHOTS), [sliceOnly]);
  const activeShot = useMemo(() => director.getShotAt(progress).shot, [director, progress]);
  const lastCueShotRef = useRef<string>(SHOTS[0].id);

  // Sync audio boundary cues with hysteresis
  useEffect(() => {
    if (activeShot.id !== lastCueShotRef.current) {
      lastCueShotRef.current = activeShot.id;
      if (soundOn) {
        soundEngine.playCue(activeShot.soundCueEnter as CueId, 420);
      }
      if (activeShot.id !== 'scene-05' && coreInspectOpen) {
        setCoreInspectOpen(false);
      }
    }
  }, [activeShot, coreInspectOpen, soundOn]);

  const initialTierRef = useRef(tier);
  const initialReducedRef = useRef(reducedMotion);

  // Mount persistent WebGL engine + GSAP ScrollTrigger (single persistent context)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let hasWebgl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      hasWebgl = Boolean(gl);
      if (gl && 'getExtension' in gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      hasWebgl = false;
    }
    if (!hasWebgl) {
      setWebglUnavailable(true);
      return;
    }

    const engine = new ObservatoryEngine({
      canvas,
      initialProgress: 0,
      initialTier: initialTierRef.current,
      reducedMotion: initialReducedRef.current,
      onFirstFrame: () => setWebglReady(true),
      onContextLost: () => setWebglUnavailable(true),
    });
    engineRef.current = engine;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      engine.setPointer(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let st: ScrollTrigger | null = null;
    if (!isPresentMode && scrollTrackRef.current) {
      const maxP = sliceOnly ? VERTICAL_SLICE_MAX_PROGRESS : 1.0;
      st = ScrollTrigger.create({
        trigger: scrollTrackRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: initialReducedRef.current ? false : 0.45,
        onUpdate: (self) => {
          const p = self.progress * maxP;
          engine.setProgress(p);
          setProgress(p);
        },
      });
    }

    const onVisibility = () => {
      soundEngine.handleVisibilityChange(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      st?.kill();
      presentTweenRef.current?.kill();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      soundEngine.cancelAllActive();
      engine.dispose();
      engineRef.current = null;
    };
  }, [isPresentMode, sliceOnly]);

  useEffect(() => {
    engineRef.current?.setQualityTier(tier);
  }, [tier]);

  useEffect(() => {
    engineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Sync interactive chamber flags to 3D engine
  useEffect(() => {
    engineRef.current?.setRefractionSample(sampleMode, demoState);
  }, [sampleMode, demoState]);

  useEffect(() => {
    engineRef.current?.setNetworkBranchActive(networkBranchActive);
  }, [networkBranchActive]);

  useEffect(() => {
    engineRef.current?.setCoreInspectOpen(coreInspectOpen);
  }, [coreInspectOpen]);

  useEffect(() => {
    engineRef.current?.setStoryChoice(storyChoice);
  }, [storyChoice]);

  useEffect(() => {
    engineRef.current?.setGalleryScreen(galleryScreen);
  }, [galleryScreen]);

  const jumpToChapter = useCallback(
    (index: number) => {
      const clamped = Math.max(1, Math.min(visibleShots.length, index));
      const targetProgress = director.getChapterProgress(clamped);
      const maxP = sliceOnly ? VERTICAL_SLICE_MAX_PROGRESS : 1.0;

      if (isPresentMode) {
        presentTweenRef.current?.kill();
        const obj = { p: presentProgressRef.current };
        if (reducedMotion) {
          presentProgressRef.current = targetProgress;
          engineRef.current?.setProgress(targetProgress);
          setProgress(targetProgress);
          return;
        }
        presentTweenRef.current = gsap.to(obj, {
          p: targetProgress,
          duration: 0.65,
          ease: 'power3.inOut',
          onUpdate: () => {
            presentProgressRef.current = obj.p;
            engineRef.current?.setProgress(obj.p);
            setProgress(obj.p);
          },
          onComplete: () => {
            presentProgressRef.current = targetProgress;
            engineRef.current?.setProgress(targetProgress);
            setProgress(targetProgress);
          },
        });
        return;
      }

      if (scrollTrackRef.current) {
        const totalScrollable = scrollTrackRef.current.offsetHeight - window.innerHeight;
        const y = (targetProgress / maxP) * Math.max(1, totalScrollable);
        window.scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
    [director, isPresentMode, progress, reducedMotion, sliceOnly, visibleShots.length],
  );

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
    if (next) soundEngine.playCue('C01', 100);
  }, [soundOn]);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Keyboard shortcuts: Escape closes inspect/fullscreen, plus full /present judge keymap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inFormControl =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (coreInspectOpen) {
          setCoreInspectOpen(false);
          return;
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
          return;
        }
      }

      if (!isPresentMode || inFormControl) return;

      const isButtonFocused = target?.tagName === 'BUTTON' || target?.tagName === 'A';
      if ((e.key === ' ' && !isButtonFocused) || e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToChapter(activeShot.index + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToChapter(activeShot.index - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToChapter(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToChapter(visibleShots.length);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleSound();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesOpen((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeShot.index,
    coreInspectOpen,
    isPresentMode,
    jumpToChapter,
    toggleFullscreen,
    toggleSound,
    visibleShots.length,
  ]);

  const cycleTier = () => {
    const next: QualityTier = tier === 'high' ? 'medium' : tier === 'medium' ? 'low' : 'high';
    setTier(next);
    engineRef.current?.setQualityTier(next);
  };

  const handleReplace = () => {
    if (sampleMode === 'safe') {
      setDemoState('not_needed');
      if (soundOn) soundEngine.playCue('C06', 150);
      return;
    }
    setDemoState('replaced');
    if (soundOn) {
      soundEngine.playCue('C04', 100);
      setTimeout(() => soundEngine.playCue('C05', 100), 90);
    }
  };

  const activeNote = PRESENTATION_NOTES.find((n) => n.sceneId === activeShot.id) ?? PRESENTATION_NOTES[0];
  const scrollHeightPx = isPresentMode ? '100dvh' : sliceOnly ? '3200px' : '7200px';

  return (
    <div
      ref={scrollTrackRef}
      style={{ height: scrollHeightPx }}
      className="relative bg-[#08090B]"
      data-webgl-ready={webglReady ? 'true' : 'false'}
      data-webgl-unavailable={webglUnavailable ? 'true' : 'false'}
      data-active-shot={activeShot.id}
    >
      <div className="fixed inset-0 w-full h-dvh overflow-hidden">
        <img
          src="/poster-observatory.svg"
          alt="AURIS optical observatory preview"
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none transition-opacity duration-300 ${
            webglReady && !webglUnavailable ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {!webglUnavailable && (
          <canvas
            ref={canvasRef}
            aria-label="Interactive 3D AURIS Optical Observatory"
            className="absolute inset-0 w-full h-full block"
          />
        )}

        {!isNoTextFixture && (
          <ObservatoryHud
            activeShot={activeShot}
            shots={visibleShots}
            soundOn={soundOn}
            reducedMotion={reducedMotion}
            tier={tier}
            isPresentMode={isPresentMode}
            notesOpen={notesOpen}
            onToggleSound={toggleSound}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onCycleTier={cycleTier}
            onJumpChapter={jumpToChapter}
            onToggleNotes={() => setNotesOpen((v) => !v)}
            onToggleFullscreen={toggleFullscreen}
          />
        )}

        {/* Hidden-by-default Presenter Notes Drawer on /present */}
        {isPresentMode && notesOpen && !isNoTextFixture && (
          <aside
            aria-label="Presenter narration notes"
            className="absolute top-16 right-4 sm:right-7 z-30 max-w-sm rounded-2xl border border-white/15 bg-[#0C121A]/92 p-4 text-xs space-y-2 backdrop-blur-md"
          >
            <p className="font-mono uppercase tracking-wider text-[#4E8FF7]">{activeNote.headline}</p>
            <p className="text-[#F4F4F5] leading-relaxed">{activeNote.talkingPoint}</p>
            <p className="text-[#A8B0BD] border-t border-white/10 pt-2">{activeNote.evidenceNote}</p>
          </aside>
        )}

        {!isNoTextFixture && (
          <main
            id="main-content"
            className="absolute inset-x-0 bottom-0 z-20 pointer-events-none px-5 sm:px-8 pb-5 pt-14 bg-gradient-to-t from-[#08090B]/92 via-[#08090B]/50 to-transparent flex flex-col lg:flex-row lg:items-end justify-between gap-4"
          >
            <div className="max-w-lg pointer-events-auto">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#AECFFF]">
                0{activeShot.index} · {activeShot.title}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl tracking-[-0.02em] text-[#F4F4F5] mt-1">
                {activeShot.caption.headline}
              </h1>
              <p className="text-sm text-[#A8B0BD] mt-1.5 max-w-md">
                {activeShot.caption.subline}
              </p>
              {activeShot.id === 'scene-02' && (
                <p className="mt-2 font-mono text-xs text-[#F4F4F5]/90 border-l-2 border-[#4E8FF7] pl-2.5">
                  Fictional draft: &ldquo;You never listen. You&rsquo;re ruining everything.&rdquo;
                </p>
              )}
              {webglUnavailable && (
                <p className="mt-2 font-mono text-[11px] text-[#F2C27B]">
                  Static fallback active · {activeShot.lowQualityFallback}{' '}
                  <RouteLink to="/details" className="underline text-[#F4F4F5]">
                    Read architecture
                  </RouteLink>
                </p>
              )}
            </div>

            <ChamberPanel
              key={activeShot.id}
              activeShot={activeShot}
              isPresentMode={isPresentMode}
              sampleMode={sampleMode}
              demoState={demoState}
              networkBranchActive={networkBranchActive}
              coreInspectOpen={coreInspectOpen}
              storyChoice={storyChoice}
              galleryScreen={galleryScreen}
              onSampleChange={(m) => {
                setSampleMode(m as RefractionSampleMode);
                setDemoState('original');
              }}
              onReplace={handleReplace}
              onResetDemo={() => {
                setDemoState('original');
                if (soundOn) soundEngine.playCue('C06', 100);
              }}
              onToggleNetworkBranch={() => {
                const next = !networkBranchActive;
                setNetworkBranchActive(next);
                if (soundOn) soundEngine.playCue(next ? 'C07' : 'C08', 120);
              }}
              onToggleCoreInspect={() => {
                setCoreInspectOpen((v) => !v);
                if (soundOn) soundEngine.playCue('C09', 120);
              }}
              onStoryChoice={(c) => {
                setStoryChoice(c);
                if (soundOn) soundEngine.playCue('C12', 120);
              }}
              onGalleryScreen={(s) => {
                setGalleryScreen(s);
                if (soundOn) soundEngine.playCue('C14', 120);
              }}
              onRestart={() => jumpToChapter(1)}
            />
          </main>
        )}
      </div>
    </div>
  );
}
