import { GlassButton } from '@/components/liquid-glass';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { AurisWordmark } from '@/components/AurisBrand';
import { RouteLink } from '@/router';
import type { QualityTier } from '@/scene/materials';
import type { ShotDefinition } from '@/scene/shots';

export interface ObservatoryHudProps {
  activeShot: ShotDefinition;
  shots: ShotDefinition[];
  soundOn: boolean;
  reducedMotion: boolean;
  tier: QualityTier;
  isPresentMode: boolean;
  notesOpen: boolean;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onCycleTier: () => void;
  onJumpChapter: (index: number) => void;
  onToggleNotes: () => void;
  onToggleFullscreen: () => void;
}

export function ObservatoryHud({
  activeShot,
  shots,
  soundOn,
  reducedMotion,
  tier,
  isPresentMode,
  notesOpen,
  onToggleSound,
  onToggleReducedMotion,
  onCycleTier,
  onJumpChapter,
  onToggleNotes,
  onToggleFullscreen,
}: ObservatoryHudProps) {
  return (
    <header className="relative z-30 flex items-center justify-between gap-2 px-4 sm:px-7 py-3.5 pointer-events-none">
      <div className="pointer-events-auto shrink-0">
        <RouteLink to="/" ariaLabel="AURIS Home">
          <AurisWordmark />
        </RouteLink>
      </div>

      {/* Centered chapter transport pill */}
      <div className="hidden lg:flex items-center gap-2 pointer-events-auto rounded-full border border-white/12 bg-[#15171C]/80 px-3.5 py-1.5 backdrop-blur-md">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#4E8FF7]">
          0{activeShot.index} / 0{shots.length}
        </span>
        <span className="text-xs text-[#F4F4F5] min-w-[120px]">{activeShot.title}</span>
        <div className="flex items-center gap-1 ml-1 border-l border-white/10 pl-2">
          <button
            type="button"
            aria-label="Previous chapter"
            disabled={activeShot.index <= 1}
            onClick={() => onJumpChapter(activeShot.index - 1)}
            className="px-2 py-0.5 rounded-full text-xs text-[#A8B0BD] hover:text-[#F4F4F5] disabled:opacity-35 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            aria-label="Next chapter"
            disabled={activeShot.index >= shots.length}
            onClick={() => onJumpChapter(activeShot.index + 1)}
            className="px-2 py-0.5 rounded-full text-xs text-[#A8B0BD] hover:text-[#F4F4F5] disabled:opacity-35 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Right controls */}
      <nav aria-label="Observatory controls" className="flex items-center gap-2 pointer-events-auto shrink-0">
        <GlassButton
          material="tinted"
          size="sm"
          className="bg-[#15171C] text-[#F4F4F5]"
          onClick={onToggleSound}
          aria-pressed={soundOn}
        >
          {soundOn ? 'Sound: On' : 'Sound: Off'}
        </GlassButton>

        {isPresentMode && (
          <>
            <span className="hidden sm:inline-flex">
              <GlassButton
                material="tinted"
                size="sm"
                className={notesOpen ? 'bg-[#1B5BCC] text-white' : 'bg-[#15171C] text-[#F4F4F5]'}
                onClick={onToggleNotes}
                aria-pressed={notesOpen}
              >
                Notes (N)
              </GlassButton>
            </span>
            <span className="hidden md:inline-flex">
              <GlassButton
                material="tinted"
                size="sm"
                className="bg-[#15171C] text-[#F4F4F5]"
                onClick={onToggleFullscreen}
              >
                Fullscreen (F)
              </GlassButton>
            </span>
          </>
        )}

        {!isPresentMode && (
          <span className="hidden sm:inline-flex">
            <GlassButton material="tinted" size="sm" className="bg-[#262C36] text-[#F4F4F5]" asChild>
              <RouteLink to="/download">Download</RouteLink>
            </GlassButton>
          </span>
        )}

        <GlassPopover tempo="quick">
          <GlassPopoverTrigger className="bg-[#15171C] text-[#F4F4F5]">
            Menu
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" side="bottom" align="end" className="w-72 p-3 text-[#F4F4F5]">
            <GlassPopoverTitle className="text-xs font-mono uppercase tracking-wider text-[#AECFFF] px-2 pt-1">
              Chambers &amp; Routes
            </GlassPopoverTitle>
            <div className="mt-2 grid grid-cols-1 gap-1 max-h-56 overflow-y-auto pr-1">
              {shots.map((shot) => (
                <GlassPopoverClose
                  key={shot.id}
                  onClick={() => onJumpChapter(shot.index)}
                  className={`justify-start text-left text-xs px-2.5 py-1.5 rounded-lg ${
                    shot.id === activeShot.id ? 'bg-[#3291FF]/25 text-white' : 'text-[#A8B0BD]'
                  }`}
                >
                  <span className="font-mono mr-2 text-[#4E8FF7]">0{shot.index}</span>
                  {shot.title}
                </GlassPopoverClose>
              ))}
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={onToggleReducedMotion}
                  className="text-[#A8B0BD] hover:text-white underline cursor-pointer"
                >
                  {reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}
                </button>
                <button
                  type="button"
                  onClick={onCycleTier}
                  className="font-mono text-[#AECFFF] hover:text-white underline cursor-pointer"
                >
                  Tier: {tier}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <RouteLink to="/download" className="rounded-lg bg-white/10 px-2.5 py-1.5 text-center hover:bg-white/15">
                  Download
                </RouteLink>
                <RouteLink to="/details" className="rounded-lg bg-white/10 px-2.5 py-1.5 text-center hover:bg-white/15">
                  Details
                </RouteLink>
                <RouteLink to={isPresentMode ? '/' : '/present'} className="rounded-lg bg-white/10 px-2.5 py-1.5 text-center hover:bg-white/15">
                  {isPresentMode ? 'Scroll Mode' : 'Judge Mode'}
                </RouteLink>
                <RouteLink to="/credits" className="rounded-lg bg-white/10 px-2.5 py-1.5 text-center hover:bg-white/15">
                  Credits
                </RouteLink>
              </div>
              {isPresentMode && (
                <button
                  type="button"
                  onClick={onToggleNotes}
                  className="w-full rounded-lg bg-white/10 px-2.5 py-1.5 text-center hover:bg-white/15 sm:hidden cursor-pointer"
                >
                  {notesOpen ? 'Hide Presenter Notes' : 'Show Presenter Notes'}
                </button>
              )}
            </div>
          </GlassPopoverContent>
        </GlassPopover>
      </nav>
    </header>
  );
}
