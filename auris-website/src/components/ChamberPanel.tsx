import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from '@/components/liquid-glass/glass-dialog';
import { RouteLink } from '@/router';
import type { GalleryScreenId } from '@/scene/chambers/chambersLate';
import type { RefractionDemoState, RefractionSampleMode } from '@/scene/ObservatoryEngine';
import type { ShotDefinition } from '@/scene/shots';

import todayImg from '@/assets/screenshots/today-1440-dark.png';
import rewriteImg from '@/assets/screenshots/rewrite-1440-dark.png';
import insightsImg from '@/assets/screenshots/insights-1440-dark.png';
import storiesImg from '@/assets/screenshots/stories-reader-1440-dark.png';
import familyImg from '@/assets/screenshots/family-1440-dark.png';
import bridgeImg from '@/assets/screenshots/bridge-popup-dark.png';

const GALLERY_META: {
  id: GalleryScreenId;
  label: string;
  status: string;
  src: string;
  caption: string;
}[] = [
  { id: 'today', label: 'Today', status: 'Verified macOS / WebView (s13_student)', src: todayImg, caption: 'Student workspace entry with local quick actions.' },
  { id: 'rewrite', label: 'Rewrite', status: 'Verified UI (local auris-qwen loopback)', src: rewriteImg, caption: 'Manual local draft check with thought-line resolution.' },
  { id: 'insights', label: 'Insights', status: 'Verified deterministic aggregates', src: insightsImg, caption: 'Real consented event counts without message transcripts.' },
  { id: 'stories', label: 'Stories', status: 'Verified EN local generation', src: storiesImg, caption: 'Interactive branching narrative reader with explicit Save opt-in.' },
  { id: 'family', label: 'Family', status: 'Verified privacy suppression (<5)', src: familyImg, caption: 'Opt-in guardian summary keeping message text hidden.' },
  { id: 'bridge', label: 'Bridge', status: 'Verified Chrome MV3 popup', src: bridgeImg, caption: 'Authenticated loopback extension pairing and explicit site access.' },
];

export interface ChamberPanelProps {
  activeShot: ShotDefinition;
  isPresentMode: boolean;
  sampleMode: RefractionSampleMode;
  demoState: RefractionDemoState;
  networkBranchActive: boolean;
  coreInspectOpen: boolean;
  storyChoice: 'none' | 'ask' | 'leave';
  galleryScreen: GalleryScreenId;
  onSampleChange: (mode: string) => void;
  onReplace: () => void;
  onResetDemo: () => void;
  onToggleNetworkBranch: () => void;
  onToggleCoreInspect: () => void;
  onStoryChoice: (choice: 'ask' | 'leave') => void;
  onGalleryScreen: (screen: GalleryScreenId) => void;
  onRestart: () => void;
}

export function ChamberPanel(props: ChamberPanelProps) {
  const { activeShot } = props;

  if (activeShot.id === 'scene-03') {
    return (
      <div className="pointer-events-auto max-w-md w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#AECFFF]">
              Illustrative demo • not live AI
            </span>
            <GlassTabs
              aria-label="Sample draft mode"
              size="sm"
              value={props.sampleMode}
              onValueChange={props.onSampleChange}
              options={[
                { value: 'flagged', label: 'Flagged' },
                { value: 'safe', label: 'Safe' },
              ]}
            />
          </div>

          <p className="text-sm text-[#F4F4F5] rounded-xl bg-[#08090B]/70 border border-white/10 px-3 py-2">
            {props.sampleMode === 'safe'
              ? 'Hey, thanks for sharing your notes today.'
              : props.demoState === 'replaced'
                ? "I feel unheard, and I'm frustrated. Can we work this out?"
                : "You never listen. You're ruining everything."}
          </p>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <GlassButton material="tinted" size="sm" className="bg-[#1B5BCC] text-white" onClick={props.onReplace}>
                Replace
              </GlassButton>
              <GlassButton material="tinted" size="sm" className="bg-[#262C36] text-[#F4F4F5]" onClick={props.onResetDemo}>
                Reset
              </GlassButton>
            </div>
            <span aria-live="polite" className="font-mono text-[11px] text-[#4FD6A0]">
              {props.demoState === 'replaced' && 'Calmer phrasing shown'}
              {props.demoState === 'not_needed' && 'Not needed · draft kept'}
            </span>
          </div>
        </GlassCard>
      </div>
    );
  }

  if (activeShot.id === 'scene-04') {
    return (
      <div className="pointer-events-auto max-w-md w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#AECFFF]">Illustrative permission toggle</span>
            <GlassButton
              material="tinted"
              size="sm"
              className={props.networkBranchActive ? 'bg-[#1B5BCC] text-white' : 'bg-[#262C36] text-[#F4F4F5]'}
              onClick={props.onToggleNetworkBranch}
              aria-pressed={props.networkBranchActive}
            >
              {props.networkBranchActive ? 'Disable Branch' : 'Enable Branch'}
            </GlassButton>
          </div>
          <ul className="text-[11px] font-mono text-[#A8B0BD] space-y-1 border-t border-white/10 pt-2">
            <li>Chat Lab (Chrome MV3): Verified end-to-end</li>
            <li>WhatsApp / Discord / Instagram: Synthetic DOM only (unverified live)</li>
            <li>Android APK: Static-verified (same-LAN; hardware untested)</li>
            <li>Telegram / Gmail / Safari / Firefox: Unsupported</li>
          </ul>
        </GlassCard>
      </div>
    );
  }

  if (activeShot.id === 'scene-05') {
    return (
      <div className="pointer-events-auto max-w-md w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#AECFFF]">Local Hub Topology</span>
            <GlassButton
              key={props.coreInspectOpen ? 'inspect-on' : 'inspect-off'}
              material="tinted"
              size="sm"
              className={props.coreInspectOpen ? 'bg-[#1B5BCC] text-white' : 'bg-[#262C36] text-[#F4F4F5]'}
              onClick={props.onToggleCoreInspect}
              aria-pressed={props.coreInspectOpen}
            >
              {props.coreInspectOpen ? 'Close Inspect (Esc)' : 'Inspect Layers'}
            </GlassButton>
          </div>
          <p className="font-mono text-[11px] text-[#A8B0BD] leading-relaxed">
            Chrome / UI → Mac Hub (loopback) → Local auris-qwen (raw text discarded) • Android → Mac Hub (same-LAN TLS) • Separate split → Minimal aggregate event summary
          </p>
        </GlassCard>
      </div>
    );
  }

  if (activeShot.id === 'scene-06') {
    return (
      <div className="pointer-events-auto max-w-md w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#AECFFF]">
              Illustrative fictional dataset · Mon 3 · Tue 1 · Wed 4 · Thu 2 · Fri 0
            </span>
          </div>
          <p className="text-xs text-[#F4F4F5]">
            Story choice (illustrative): &ldquo;Nina sees a sharp reply in the project thread.&rdquo;
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <GlassButton
              material="tinted"
              size="sm"
              className={props.storyChoice === 'ask' ? 'bg-[#1B5BCC] text-white' : 'bg-[#262C36] text-[#F4F4F5]'}
              onClick={() => props.onStoryChoice('ask')}
            >
              Ask what happened
            </GlassButton>
            <GlassButton
              material="tinted"
              size="sm"
              className={props.storyChoice === 'leave' ? 'bg-[#1B5BCC] text-white' : 'bg-[#262C36] text-[#F4F4F5]'}
              onClick={() => props.onStoryChoice('leave')}
            >
              Leave the group
            </GlassButton>
            <GlassDialog>
              <GlassDialogTrigger material="tinted" size="sm" className="bg-[#15171C] text-[#AECFFF]">
                Expand
              </GlassDialogTrigger>
              <GlassDialogContent>
                <GlassDialogTitle>After the Group Message (Illustrative)</GlassDialogTitle>
                <GlassDialogDescription>
                  Recommended topic example: Respectful communication. Actual recommendations depend on consented local aggregate events, never private chat logs.
                </GlassDialogDescription>
                <div className="min-h-0 overflow-y-auto text-sm text-[#A8B0BD] space-y-2 py-2">
                  <p>
                    {props.storyChoice === 'ask'
                      ? 'Outcome: Asking calmly uncovers deadline stress and helps both classmates reset.'
                      : props.storyChoice === 'leave'
                        ? 'Outcome: Stepping back avoids escalation while leaving room for a calm check-in later.'
                        : 'Select a choice to preview how branching reflections guide digital empathy.'}
                  </p>
                </div>
                <GlassDialogFooter>
                  <GlassDialogClose variant="solid">Done</GlassDialogClose>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>
          </div>
        </GlassCard>
      </div>
    );
  }

  if (activeShot.id === 'scene-07') {
    const activeMeta = GALLERY_META.find((g) => g.id === props.galleryScreen) ?? GALLERY_META[0];
    return (
      <div className="pointer-events-auto max-w-lg w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-[11px] text-[#4FD6A0]">{activeMeta.status}</span>
            <GlassDialog>
              <GlassDialogTrigger material="tinted" size="sm" className="bg-[#262C36] text-[#F4F4F5]">
                Inspect Shot
              </GlassDialogTrigger>
              <GlassDialogContent className="max-w-3xl">
                <GlassDialogTitle>{activeMeta.label} — AURIS 2.0 Signature</GlassDialogTitle>
                <GlassDialogDescription>{activeMeta.status}</GlassDialogDescription>
                <div className="min-h-0 overflow-y-auto py-2 space-y-2">
                  <img
                    src={activeMeta.src}
                    alt={`${activeMeta.label} screenshot from AURIS 2.0`}
                    className="w-full rounded-xl border border-white/10"
                  />
                  <p className="text-xs text-[#A8B0BD]">
                    {activeMeta.caption} Android handset pedestal displays responsive 390px UI preview; physical Android APK runtime remains untested.
                  </p>
                </div>
                <GlassDialogFooter>
                  <GlassDialogClose variant="solid">Close</GlassDialogClose>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select AURIS product screenshot">
            {GALLERY_META.map((item) => (
              <GlassButton
                key={item.id}
                material="tinted"
                size="sm"
                className={
                  item.id === props.galleryScreen
                    ? 'bg-[#1B5BCC] text-white'
                    : 'bg-[#1B1F27] text-[#A8B0BD]'
                }
                onClick={() => props.onGalleryScreen(item.id)}
              >
                {item.label}
              </GlassButton>
            ))}
          </div>
          <p className="text-[11px] text-[#A8B0BD]">
            {activeMeta.caption} (Android phone displays responsive UI; APK runtime unverified.)
          </p>
        </GlassCard>
      </div>
    );
  }

  if (activeShot.id === 'scene-08') {
    return (
      <div className="pointer-events-auto max-w-lg w-full">
        <GlassCard material="tinted" className="bg-[#10141C]/92 p-4 rounded-[24px] border border-white/15 space-y-3">
          {props.isPresentMode && (
            <div className="rounded-xl border border-[#4E8FF7]/35 bg-[#3291FF]/15 px-3 py-2 text-xs text-[#F4F4F5]">
              <strong>Switch to the installed AURIS app:</strong> Press{' '}
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-black/40">Command–Tab</kbd> on macOS to bring up AURIS.app for live verification.
            </div>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <GlassButton material="tinted" size="sm" className="bg-[#1B5BCC] text-white" asChild>
              <RouteLink to="/download">Download Centre</RouteLink>
            </GlassButton>
            <GlassButton material="tinted" size="sm" className="bg-[#262C36] text-[#F4F4F5]" asChild>
              <RouteLink to="/details">Technical Details</RouteLink>
            </GlassButton>
            {!props.isPresentMode && (
              <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
                <RouteLink to="/present">Judge Mode</RouteLink>
              </GlassButton>
            )}
            <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#A8B0BD]" onClick={props.onRestart}>
              Restart
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    );
  }

  return null;
}
