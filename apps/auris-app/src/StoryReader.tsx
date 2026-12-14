import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  Cancel01Icon,
  MaximizeScreenIcon,
  MinimizeScreenIcon,
  RefreshIcon,
  Sun01Icon,
  MoonStarIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton, StoryCoverArt, StoryFlowArt, useTheme, turnTheme } from '@auris/ui';
import type { Story, StoryChoice, StoryNode, StoryTheme } from '@auris/contracts';
import { request } from './hub';

export type SavedChoice = {
  id: string;
  consequence_shown: boolean;
  node_id?: string | null;
};

export type ActiveStorySession = {
  story: Story;
  storyId?: string;
  chapter: number; // 0 = opening, 1..3 = chapters, 4 = reflection/complete
  activePath: string[]; // node IDs visited in order, e.g. ['ch1', 'ch2_c1_a']
  choices: SavedChoice[];
  completed: boolean;
  expanded: boolean;
  minimised: boolean;
};

export const THEME_LABELS: Record<StoryTheme, string> = {
  'managing frustration': 'Managing frustration',
  'friendship and trust': 'Friendship and trust',
  'handling disagreements': 'Handling disagreements',
  'understanding different perspectives': 'Understanding different perspectives',
  'social exclusion': 'Social exclusion',
  'digital responsibility': 'Digital responsibility',
  'respectful communication': 'Respectful communication',
  'online peer pressure': 'Online peer pressure',
  'respectful disagreement': 'Handling disagreements',
  empathy: 'Understanding different perspectives',
  'healthy boundaries': 'Online peer pressure',
  'handling teasing': 'Managing frustration',
  'asking for help': 'Friendship and trust',
  'checking before forwarding': 'Digital responsibility',
  'joining a group': 'Social exclusion',
  'speaking up kindly': 'Respectful communication',
  'making amends': 'Friendship and trust',
  'including others': 'Social exclusion',
};

export function computeReadingPct(session: ActiveStorySession): number {
  if (session.completed || session.chapter >= 4) return 100;
  if (session.chapter === 0) return 10;
  if (session.chapter === 1) return 35;
  if (session.chapter === 2) return 68;
  return 92;
}

const FONT_SIZES = [15, 17, 19, 21, 23] as const;

export function StoryReader({
  session,
  fontSize,
  onFontSizeChange,
  onUpdateSession,
  onSaveProgress,
  onSaveStory,
  onDiscard,
  saving,
  modelReady,
}: {
  session: ActiveStorySession;
  fontSize: number;
  onFontSizeChange: (next: number) => void;
  onUpdateSession: (updater: (prev: ActiveStorySession) => ActiveStorySession) => void;
  onSaveProgress: (next: ActiveStorySession) => void;
  onSaveStory: () => Promise<void>;
  onDiscard: () => void;
  saving: boolean;
  modelReady: boolean;
}) {
  const { story, storyId, chapter, activePath, choices, completed, expanded } = session;
  const isV2 = (story.version === 2 || Boolean(story.nodes && Object.keys(story.nodes).length > 0));
  const [continuing, setContinuing] = useState(false);
  const [branchError, setBranchError] = useState('');
  const [theme] = useTheme();
  const branchAbortRef = useRef<AbortController | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const pushedHistoryRef = useRef(false);

  // Clean up any in-flight continuation on unmount
  useEffect(() => () => branchAbortRef.current?.abort(), []);

  // Desktop Escape & Android/Browser Back handling when expanded full-page
  useEffect(() => {
    if (!expanded) {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
      }
      return;
    }

    if (!pushedHistoryRef.current && typeof window !== 'undefined') {
      try {
        window.history.pushState({ ...(window.history.state || {}), aurisStoryExpanded: true }, '');
        pushedHistoryRef.current = true;
      } catch {
        /* ignore restricted history environments */
      }
    }

    const minimise = () => {
      onUpdateSession((prev) => ({ ...prev, expanded: false, minimised: true }));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pushedHistoryRef.current) {
          pushedHistoryRef.current = false;
          window.history.back();
        } else {
          minimise();
        }
      }
    };

    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
      }
      minimise();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [expanded, onUpdateSession]);

  // Scroll reader body to top on chapter transition
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [chapter, activePath.join('>')]);

  const currentNodeId = isV2
    ? activePath[Math.max(0, Math.min(chapter - 1, activePath.length - 1))] ?? story.root_node_id ?? 'ch1'
    : `scene-${chapter}`;
  const currentNode: StoryNode | undefined = isV2 ? story.nodes?.[currentNodeId] : undefined;

  const pct = computeReadingPct(session);
  const stepIndex = FONT_SIZES.reduce(
    (best, val, idx) => (Math.abs(val - fontSize) < Math.abs(FONT_SIZES[best]! - fontSize) ? idx : best),
    1,
  );

  const expand = () => {
    onUpdateSession((prev) => ({ ...prev, expanded: true, minimised: false }));
  };

  const minimise = () => {
    if (expanded && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
      return;
    }
    onUpdateSession((prev) => ({ ...prev, expanded: false, minimised: true }));
  };

  const closeReader = () => {
    branchAbortRef.current?.abort();
    if (expanded && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onDiscard();
  };

  const commitSession = (next: ActiveStorySession) => {
    onUpdateSession(() => next);
    onSaveProgress(next);
  };

  const goToChapter = (targetChapter: number) => {
    setBranchError('');
    const next: ActiveStorySession = {
      ...session,
      chapter: targetChapter,
    };
    commitSession(next);
  };

  const handleBack = () => {
    setBranchError('');
    if (continuing) {
      branchAbortRef.current?.abort();
      setContinuing(false);
      return;
    }
    const prevChapter = Math.max(0, chapter - 1);
    goToChapter(prevChapter);
  };

  const selectV1Choice = (choiceId: string) => {
    const sceneIdx = Math.min(2, Math.max(0, chapter - 1));
    const scene = story.scenes[sceneIdx];
    if (!scene) return;
    const filtered = choices.filter((c) => !scene.choices.some((ch) => ch.id === c.id));
    const nextChoices = [...filtered, { id: choiceId, consequence_shown: true }];
    commitSession({ ...session, choices: nextChoices });
  };

  const selectV2Choice = (choice: StoryChoice) => {
    if (!currentNode) return;
    setBranchError('');
    const filtered = choices.filter(
      (c) => c.node_id !== currentNode.id && !currentNode.choices.some((ch) => ch.id === c.id),
    );
    const nextChoices: SavedChoice[] = [
      ...filtered,
      { id: choice.id, consequence_shown: true, node_id: currentNode.id },
    ];
    commitSession({ ...session, choices: nextChoices });
  };

  const continueV2Branch = async (choice: StoryChoice) => {
    if (!currentNode) return;
    const targetId = choice.next_node_id || `ch${currentNode.chapter + 1}_${choice.id}`;
    const existing = story.nodes?.[targetId];
    const nextPath = [...activePath.slice(0, currentNode.chapter), targetId];

    if (existing) {
      commitSession({
        ...session,
        chapter: existing.chapter,
        activePath: nextPath,
      });
      return;
    }

    if (!modelReady) {
      setBranchError('Local AI is currently unavailable. Wait until AI is ready or retry.');
      return;
    }

    const controller = new AbortController();
    branchAbortRef.current = controller;
    setContinuing(true);
    setBranchError('');

    const history = activePath
      .slice(0, currentNode.chapter)
      .map((nid, idx) => {
        const node = story.nodes?.[nid];
        const picked = choices.find((c) => c.node_id === nid || node?.choices.some((ch) => ch.id === c.id));
        const chObj = node?.choices.find((ch) => ch.id === picked?.id);
        return {
          chapter: String(idx + 1),
          heading: node?.heading ?? '',
          choice: chObj?.text ?? '',
        };
      })
      .filter((item) => item.choice);

    try {
      const nextNode = await request<StoryNode>(
        'stories/continue',
        'POST',
        {
          story,
          node_id: currentNode.id,
          choice_id: choice.id,
          history,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const updatedStory: Story = {
        ...story,
        nodes: {
          ...(story.nodes ?? {}),
          [nextNode.id]: nextNode,
        },
      };
      const nextSession: ActiveStorySession = {
        ...session,
        story: updatedStory,
        chapter: nextNode.chapter,
        activePath: [...activePath.slice(0, currentNode.chapter), nextNode.id],
      };
      commitSession(nextSession);
    } catch (e) {
      if (controller.signal.aborted) {
        setBranchError('Chapter generation cancelled. Your current place is kept.');
      } else {
        setBranchError(e instanceof Error ? e.message : 'Could not write the next chapter. Try again.');
      }
    } finally {
      if (branchAbortRef.current === controller) branchAbortRef.current = null;
      setContinuing(false);
    }
  };

  const finishStory = () => {
    const next: ActiveStorySession = {
      ...session,
      chapter: 4,
      completed: true,
    };
    commitSession(next);
  };

  const restartStory = () => {
    setBranchError('');
    commitSession({
      ...session,
      chapter: 0,
      activePath: isV2 ? [story.root_node_id ?? 'ch1'] : [],
      choices: [],
      completed: false,
    });
  };

  // Unlocked chapters for chapter navigation pills
  const maxUnlockedChapter = isV2
    ? Math.max(chapter, activePath.length)
    : Math.max(chapter, choices.length + (chapter > 0 ? 1 : 0));

  const chapterTabs = [
    { num: 0, label: 'Opening', unlocked: true },
    { num: 1, label: 'Ch 1', unlocked: maxUnlockedChapter >= 1 || isV2 },
    { num: 2, label: 'Ch 2', unlocked: isV2 ? activePath.length >= 2 || chapter >= 2 : maxUnlockedChapter >= 2 },
    { num: 3, label: 'Ch 3', unlocked: isV2 ? activePath.length >= 3 || chapter >= 3 : maxUnlockedChapter >= 3 },
    ...(completed || chapter >= 4
      ? [{ num: 4, label: 'Takeaway', unlocked: true }]
      : []),
  ];

  // Resolve picked choice for current chapter
  const pickedV2 = currentNode
    ? currentNode.choices.find((ch) =>
        choices.some((c) => (c.node_id ? c.node_id === currentNode.id && c.id === ch.id : c.id === ch.id)),
      )
    : undefined;

  const v1Scene = !isV2 && chapter >= 1 && chapter <= 3 ? story.scenes[chapter - 1] : undefined;
  const pickedV1 = v1Scene
    ? v1Scene.choices.find((ch) => choices.some((c) => c.id === ch.id))
    : undefined;

  const lastCh3Node = isV2 ? story.nodes?.[activePath[2] ?? ''] : undefined;

  const readerSurface = (
    <div
      className={expanded ? 'auris-reader-fullscreen' : 'auris-reader-embedded'}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={`Story reader: ${story.title}`}
    >
      {/* Clean unglassed top toolbar */}
      <div className="auris-reader-bar">
        <div className="auris-reader-bar-left">
          <button
            type="button"
            className="auris-reader-tool"
            onClick={handleBack}
            disabled={chapter === 0 && !continuing}
            aria-label="Back a chapter"
          >
            <HugeiconsIcon icon={ArrowLeft02Icon} size={18} aria-hidden />
            <span>Back</span>
          </button>
          <span className="auris-reader-progress-text">
            {chapter === 0
              ? 'Opening'
              : chapter >= 4
                ? 'Finished'
                : `Chapter ${chapter} of 3`}{' '}
            · {pct}%
          </span>
        </div>

        <div className="auris-reader-bar-controls">
          <div className="auris-font-controls" role="group" aria-label="Text size">
            <button
              type="button"
              className="auris-reader-tool auris-reader-tool--compact"
              onClick={() => onFontSizeChange(FONT_SIZES[Math.max(0, stepIndex - 1)]!)}
              disabled={stepIndex <= 0}
              aria-label="Decrease text size"
            >
              A−
            </button>
            <span className="auris-font-readout" aria-live="polite">
              {FONT_SIZES[stepIndex]}px
            </span>
            <button
              type="button"
              className="auris-reader-tool auris-reader-tool--compact"
              onClick={() => onFontSizeChange(FONT_SIZES[Math.min(FONT_SIZES.length - 1, stepIndex + 1)]!)}
              disabled={stepIndex >= FONT_SIZES.length - 1}
              aria-label="Increase text size"
            >
              A+
            </button>
          </div>

          {expanded && (
            <button
              type="button"
              className="auris-reader-tool auris-reader-tool--compact"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={(e) => turnTheme(theme === 'dark' ? 'light' : 'dark', e.currentTarget)}
            >
              <HugeiconsIcon icon={theme === 'dark' ? Sun01Icon : MoonStarIcon} size={18} aria-hidden />
            </button>
          )}

          {expanded ? (
            <button
              type="button"
              className="auris-reader-tool"
              onClick={minimise}
              aria-label="Minimise reader"
            >
              <HugeiconsIcon icon={MinimizeScreenIcon} size={18} aria-hidden />
              <span>Minimise</span>
            </button>
          ) : (
            <button
              type="button"
              className="auris-reader-tool"
              onClick={expand}
              aria-label="Expand full page"
            >
              <HugeiconsIcon icon={MaximizeScreenIcon} size={18} aria-hidden />
              <span>Expand</span>
            </button>
          )}

          <button
            type="button"
            className="auris-reader-tool"
            onClick={closeReader}
            aria-label="Close reader"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Reading progress bar */}
      <div className="auris-reader-track" aria-hidden="true">
        <div className="auris-reader-track-fill" style={{ width: `${pct}%` }} />
      </div>

      {/* Chapter navigation pills */}
      <nav className="auris-chapter-nav" aria-label="Chapter navigation">
        {chapterTabs.map((tab) => (
          <button
            key={tab.num}
            type="button"
            className={`auris-chapter-pill${chapter === tab.num ? ' is-current' : ''}`}
            disabled={!tab.unlocked || continuing}
            aria-current={chapter === tab.num ? 'step' : undefined}
            onClick={() => goToChapter(tab.num)}
          >
            {tab.label}
          </button>
        ))}
        {!storyId ? (
          <button
            type="button"
            className="auris-chapter-pill auris-chapter-save"
            disabled={saving}
            onClick={() => void onSaveStory()}
          >
            {saving ? 'Saving…' : 'Save this story'}
          </button>
        ) : (
          <span className="auris-saved-chip">Saved locally</span>
        )}
      </nav>

      {/* Editorial long-form reading body (strictly unglassed for crisp legibility) */}
      <div
        ref={bodyRef}
        className="auris-reader-scroll"
        style={{ '--reader-font-size': `${FONT_SIZES[stepIndex]}px` } as React.CSSProperties}
      >
        <div key={`${chapter}-${currentNodeId}`} className="auris-reader-prose auris-reader-enter">
          {chapter === 0 && (
            <>
              <div className="auris-reader-cover-wrap">
                <StoryCoverArt
                  theme={story.theme}
                  seed={story.cover_seed || story.title}
                  variant="banner"
                />
              </div>
              <div className="auris-reader-meta-row">
                <span className="auris-pill">{THEME_LABELS[story.theme] ?? story.theme}</span>
                <span className="auris-reader-meta-detail">
                  Grade {story.grade ?? '7'} · {story.language === 'hi' ? 'हिन्दी' : 'English'} · Fictional cast
                </span>
              </div>
              <h2 className="auris-reader-title">{story.title}</h2>
              {story.plan?.setting && (
                <p className="auris-reader-setting">{story.plan.setting}</p>
              )}
              {story.plan?.characters && story.plan.characters.length > 0 && (
                <div className="auris-cast-strip" aria-label="Story characters">
                  {story.plan.characters.map((ch) => (
                    <div key={ch.name} className="auris-cast-chip">
                      <strong>{ch.name}</strong>
                      <span>{ch.role}</span>
                    </div>
                  ))}
                </div>
              )}
              {(story.opening_paragraphs && story.opening_paragraphs.length > 0
                ? story.opening_paragraphs
                : story.introduction.split(/\n\n+/)
              ).map((p, i) => (
                <p key={i} className="auris-prose-p">{p}</p>
              ))}
              <div className="actions">
                <GlassButton size="lg" onClick={() => goToChapter(1)}>
                  Start reading
                </GlassButton>
              </div>
            </>
          )}

          {chapter >= 1 && chapter <= 3 && isV2 && currentNode && (
            <>
              <p className="auris-chapter-eyebrow">Chapter {currentNode.chapter} of 3</p>
              <h2 className="auris-reader-title">{currentNode.heading}</h2>

              {currentNode.consequence_summary && (
                <div className="auris-consequence-banner">
                  <strong>What happened next</strong>
                  <p>{currentNode.consequence_summary}</p>
                </div>
              )}

              {currentNode.paragraphs.map((p, i) => (
                <p key={i} className="auris-prose-p">{p}</p>
              ))}

              {currentNode.ending && (
                <div className="auris-ending-block">
                  <p className="auris-prose-p">{currentNode.ending}</p>
                </div>
              )}

              {currentNode.choices.length > 0 && (
                <div className="auris-choice-panel">
                  <p className="auris-choice-prompt">What would you do next?</p>
                  <div className="auris-choice-list">
                    {currentNode.choices.map((ch) => {
                      const isPicked = pickedV2?.id === ch.id;
                      const cachedBranch = Boolean(story.nodes?.[ch.next_node_id || `ch${currentNode.chapter + 1}_${ch.id}`]);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          disabled={continuing}
                          aria-pressed={isPicked}
                          className={`auris-choice-card${isPicked ? ' is-selected' : ''}`}
                          onClick={() => selectV2Choice(ch)}
                        >
                          <span className="auris-choice-card-title">{ch.text}</span>
                          {cachedBranch && (
                            <span className="auris-choice-visited">Explored</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {pickedV2 && (
                    <div className="auris-callout auris-branch-preview">
                      <p>
                        <strong>You chose:</strong> {pickedV2.text}
                      </p>
                      <p>{pickedV2.consequence}</p>
                      <div className="actions">
                        <GlassButton
                          size="lg"
                          disabled={continuing}
                          onClick={() => void continueV2Branch(pickedV2)}
                        >
                          {continuing
                            ? `Writing Chapter ${currentNode.chapter + 1}…`
                            : `Continue to Chapter ${currentNode.chapter + 1}`}
                          <HugeiconsIcon icon={ArrowRight02Icon} size={18} aria-hidden />
                        </GlassButton>
                        {continuing && (
                          <GlassButton
                            size="lg"
                            onClick={() => {
                              branchAbortRef.current?.abort();
                              setContinuing(false);
                            }}
                          >
                            Cancel
                          </GlassButton>
                        )}
                      </div>
                    </div>
                  )}

                  {continuing && (
                    <div className="auris-story-pending" role="status">
                      <StoryFlowArt />
                      <p>Writing what happens after your choice on this Mac…</p>
                    </div>
                  )}

                  {branchError && (
                    <div className="auris-branch-error" role="alert">
                      <p>{branchError}</p>
                      {pickedV2 && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => void continueV2Branch(pickedV2)}
                        >
                          <HugeiconsIcon icon={RefreshIcon} size={16} aria-hidden />
                          Retry next chapter
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {currentNode.chapter === 3 && (
                <div className="auris-ending-actions">
                  {(currentNode.reflection_prompt || currentNode.next_step) && (
                    <details className="auris-reflection-box" open>
                      <summary>Optional reflection</summary>
                      {currentNode.reflection_prompt && <p>{currentNode.reflection_prompt}</p>}
                      {currentNode.next_step && (
                        <p>
                          <strong>Practical step:</strong> {currentNode.next_step}
                        </p>
                      )}
                    </details>
                  )}
                  <div className="actions">
                    <GlassButton size="lg" onClick={finishStory}>
                      Finish story
                    </GlassButton>
                    <GlassButton size="lg" onClick={handleBack}>
                      Try another choice
                    </GlassButton>
                  </div>
                </div>
              )}
            </>
          )}

          {chapter >= 1 && chapter <= 3 && !isV2 && v1Scene && (
            <>
              <p className="auris-chapter-eyebrow">Part {chapter} of 3</p>
              <h2 className="auris-reader-title">{story.title}</h2>
              <p className="auris-prose-p">{v1Scene.text}</p>
              {pickedV1 ? (
                <div className="auris-callout">
                  <p>
                    <strong>You chose:</strong> {pickedV1.text}
                  </p>
                  <p>{pickedV1.consequence}</p>
                  <div className="actions">
                    {chapter < 3 ? (
                      <GlassButton size="lg" onClick={() => goToChapter(chapter + 1)}>
                        Continue
                      </GlassButton>
                    ) : (
                      <GlassButton size="lg" onClick={finishStory}>
                        Finish story
                      </GlassButton>
                    )}
                    <GlassButton size="lg" onClick={handleBack}>
                      Back
                    </GlassButton>
                  </div>
                </div>
              ) : (
                <div className="auris-choice-panel">
                  <p className="auris-choice-prompt">What would you do?</p>
                  <div className="auris-choice-list">
                    {v1Scene.choices.map((ch) => (
                      <GlassButton key={ch.id} size="lg" onClick={() => selectV1Choice(ch.id)}>
                        {ch.text}
                      </GlassButton>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {chapter >= 4 && (
            <>
              <p className="auris-chapter-eyebrow">Story complete</p>
              <h2 className="auris-reader-title">{story.title}</h2>
              {(lastCh3Node?.reflection_prompt || story.reflection) && (
                <div className="auris-reflection-box">
                  <h3>Optional reflection</h3>
                  <p>{lastCh3Node?.reflection_prompt || story.reflection}</p>
                  {(lastCh3Node?.next_step || story.next_step) && (
                    <p>
                      <strong>A practical next step:</strong>{' '}
                      {lastCh3Node?.next_step || story.next_step}
                    </p>
                  )}
                </div>
              )}
              <div className="actions">
                <GlassButton size="lg" onClick={restartStory}>
                  Read again &amp; explore choices
                </GlassButton>
                {!storyId && (
                  <GlassButton size="lg" disabled={saving} onClick={() => void onSaveStory()}>
                    {saving ? 'Saving…' : 'Save this story'}
                  </GlassButton>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom footer for unsaved stories */}
      {!storyId && (
        <div className="auris-reader-footer">
          <small>
            Not saved yet — save to keep your reading progress and branches locally on this Mac.
          </small>
          <div className="actions">
            <GlassButton size="lg" onClick={() => void onSaveStory()} disabled={saving}>
              {saving ? 'Saving…' : 'Save this story'}
            </GlassButton>
            <GlassButton size="lg" onClick={closeReader}>
              Discard story
            </GlassButton>
          </div>
        </div>
      )}
    </div>
  );

  return expanded && typeof document !== 'undefined'
    ? createPortal(readerSurface, document.body)
    : readerSurface;
}
