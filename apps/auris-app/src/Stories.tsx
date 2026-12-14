import { useEffect, useRef, useState } from 'react';
import {
  AurisArt,
  GlassActionButton,
  GlassButton,
  GlassSelect,
  GlassSlideToConfirm,
  StoryCoverArt,
  StoryFlowArt,
  toast,
} from '@auris/ui';
import type { PrimaryStoryTheme } from '@auris/contracts';
import { Readiness } from './Rewrite';
import {
  request,
  type LessonCompletion,
  type Story,
  type StoryDetail,
  type StoryMeta,
  type StorySuggest,
  type StoryTheme,
} from './hub';
import {
  computeReadingPct,
  StoryReader,
  THEME_LABELS,
  type ActiveStorySession,
} from './StoryReader';

export const PRIMARY_THEMES: PrimaryStoryTheme[] = [
  'managing frustration',
  'friendship and trust',
  'handling disagreements',
  'understanding different perspectives',
  'social exclusion',
  'digital responsibility',
  'respectful communication',
  'online peer pressure',
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function StoriesLibrary({
  signedIn,
  grade,
  fontSize,
  onFontSizeChange,
  activeSession,
  onSetActiveSession,
  preferredTheme,
  onClearPreferredTheme,
}: {
  signedIn: boolean;
  grade: string | null;
  fontSize: number;
  onFontSizeChange: (next: number) => void;
  activeSession: ActiveStorySession | undefined;
  onSetActiveSession: (
    next:
      | ActiveStorySession
      | undefined
      | ((prev: ActiveStorySession | undefined) => ActiveStorySession | undefined),
  ) => void;
  preferredTheme?: StoryTheme | null;
  onClearPreferredTheme?: () => void;
}) {
  const [suggest, setSuggest] = useState<StorySuggest>();
  const [suggestError, setSuggestError] = useState('');
  const [theme, setTheme] = useState<StoryTheme | null>(preferredTheme ?? null);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [modelReady, setModelReady] = useState(false);
  const [pendingError, setPendingError] = useState('');
  const [saved, setSaved] = useState<StoryMeta[]>([]);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [showAllSaved, setShowAllSaved] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const revealRef = useRef<Story | undefined>(undefined);
  const readerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (preferredTheme) {
      setTheme(preferredTheme);
      onClearPreferredTheme?.();
    }
  }, [preferredTheme, onClearPreferredTheme]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    request<StorySuggest>(`stories/suggest?timezone=${encodeURIComponent(tz)}`)
      .then((s) => {
        if (!live) return;
        setSuggest(s);
        setTheme((curr) => curr ?? s.suggested ?? 'respectful communication');
      })
      .catch((e: Error) => {
        if (live) {
          setSuggestError(e.message);
          setTheme((curr) => curr ?? 'respectful communication');
        }
      });
    request<StoryMeta[]>('stories')
      .then((rows) => {
        if (live) setSaved(rows);
      })
      .catch(() => {
        if (live) setSaved([]);
      });
    return () => {
      live = false;
    };
  }, [signedIn]);

  const generate = async (): Promise<Story> => {
    if (!theme) throw new Error('Choose a topic first.');
    const controller = new AbortController();
    controllerRef.current = controller;
    revealRef.current = undefined;
    setPendingError('');
    setCreating(true);
    try {
      const story = await request<Story>(
        'stories/generate',
        'POST',
        { consent: true, theme, language },
        controller.signal,
      );
      revealRef.current = story;
      return story;
    } catch (e) {
      const cancelled = controller.signal.aborted;
      setPendingError(
        cancelled
          ? 'Story creation cancelled. Your previous story is unchanged.'
          : e instanceof Error
            ? e.message
            : 'Story creation failed. Try again.',
      );
      throw e;
    } finally {
      setCreating(false);
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  };

  const cancel = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setCreating(false);
  };

  const revealStory = () => {
    const story = revealRef.current;
    if (!story) return;
    onSetActiveSession({
      story,
      storyId: undefined,
      chapter: 0,
      activePath: story.version === 2 || story.nodes ? [story.root_node_id ?? 'ch1'] : [],
      choices: [],
      completed: false,
      expanded: false,
      minimised: false,
    });
    requestAnimationFrame(() =>
      readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const persistProgress = async (next: ActiveStorySession) => {
    const pct = computeReadingPct(next);
    if (next.storyId) {
      setSaved((rows) =>
        rows.map((r) =>
          r.id === next.storyId
            ? {
                ...r,
                chapter: next.chapter,
                choices_made: next.choices.length,
                completed: next.completed,
                reading_pct: pct,
              }
            : r,
        ),
      );
      try {
        await request(`stories/${next.storyId}/progress`, 'PUT', {
          chapter: next.chapter,
          choices: next.choices,
          active_path: next.activePath,
          reading_pct: pct,
          completed: next.completed,
          nodes: next.story.nodes ?? null,
        });
      } catch {
        /* local state preserved; Hub sync is best-effort */
      }
    }
  };

  const approveAndSave = async () => {
    if (!activeSession || saving) return;
    setSaving(true);
    try {
      const pct = computeReadingPct(activeSession);
      const meta = await request<StoryMeta>('stories', 'POST', {
        story: activeSession.story,
        choices: activeSession.choices,
        active_path: activeSession.activePath,
        chapter: activeSession.chapter,
        reading_pct: pct,
        completed: activeSession.completed || activeSession.chapter >= 4,
      });
      onSetActiveSession((prev) => (prev ? { ...prev, storyId: meta.id } : prev));
      setSaved((rows) => [meta, ...rows]);
      toast.info('Story saved locally on this Mac. Only you can read it.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save this story.');
    } finally {
      setSaving(false);
    }
  };

  const openSaved = async (id: string, expandImmediately = false) => {
    setLoadError('');
    try {
      const d = await request<StoryDetail>(`stories/${id}`);
      const isV2 =
        d.story.version === 2 || Boolean(d.story.nodes && Object.keys(d.story.nodes).length > 0);
      const defaultPath = isV2 ? [d.story.root_node_id ?? 'ch1'] : [];
      onSetActiveSession({
        story: d.story,
        storyId: id,
        chapter: d.chapter,
        activePath: d.active_path && d.active_path.length ? d.active_path : defaultPath,
        choices: d.choices,
        completed: d.completed,
        expanded: expandImmediately,
        minimised: false,
      });
      if (!expandImmediately) {
        requestAnimationFrame(() =>
          readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        );
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not open this story.');
    }
  };

  const deleteSaved = async (id: string) => {
    try {
      await request(`stories/${id}`, 'DELETE');
      setSaved((rows) => rows.filter((r) => r.id !== id));
      if (activeSession?.storyId === id) {
        onSetActiveSession(undefined);
      }
      toast.info('Story deleted from this Mac.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete this story.');
    }
  };

  if (!signedIn) {
    return (
      <article className="auris-empty">
        <AurisArt kind="stories" />
        <h2>Sign in as a student</h2>
        <p>
          Stories are private to your student account on this Mac. Sign in to see saved stories
          and create a new one.
        </p>
      </article>
    );
  }

  const recommendedTopic = suggest?.suggested ?? null;
  const activeTopic = theme ?? recommendedTopic ?? 'respectful communication';
  const continueStories = saved.filter(
    (s) => !s.completed && (s.chapter > 0 || s.choices_made > 0 || (s.reading_pct ?? 0) > 0),
  );
  const completedStories = saved.filter((s) => s.completed);
  const unstartedStories = saved.filter(
    (s) => !s.completed && s.chapter === 0 && s.choices_made === 0 && (s.reading_pct ?? 0) === 0,
  );
  const savedDisplay = showAllSaved ? saved : unstartedStories;

  const renderStoryCard = (s: StoryMeta, actionLabel: 'Read' | 'Resume') => {
    const pct = s.completed ? 100 : (s.reading_pct ?? Math.min(92, s.chapter * 30));
    return (
      <li key={s.id} className="auris-library-card">
        <div className="auris-library-cover">
          <StoryCoverArt theme={s.theme} seed={s.cover_seed || s.title} variant="thumb" />
        </div>
        <div className="auris-library-body">
          <div className="auris-library-meta">
            <span className="auris-pill">{THEME_LABELS[s.theme] ?? s.theme}</span>
            <small>{formatDate(s.updated_at || s.approved_at)}</small>
          </div>
          <h3>{s.title}</h3>
          <div className="auris-library-progress">
            <div className="auris-reader-track" aria-hidden="true">
              <div className="auris-reader-track-fill" style={{ width: `${pct}%` }} />
            </div>
            <small>
              {s.completed
                ? 'Finished · 100%'
                : s.chapter > 0
                  ? `Chapter ${Math.min(3, s.chapter)} of 3 · ${pct}%`
                  : 'Opening · 0%'}
            </small>
          </div>
          <div className="auris-story-actions">
            <GlassButton size="lg" onClick={() => void openSaved(s.id, false)}>
              {actionLabel}
            </GlassButton>
            <div className="auris-story-slide">
              <GlassSlideToConfirm
                size="md"
                pendingLabel="Deleting…"
                successLabel="Deleted"
                errorLabel="Try again"
                fillClassName="bg-[#b4234a] text-white"
                onConfirm={async () => {
                  await deleteSaved(s.id);
                }}
              >
                Slide to delete
              </GlassSlideToConfirm>
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <Readiness onReady={setModelReady} />

      {/* Minimised active reader banner (preserves position & choices across navigation) */}
      {activeSession && activeSession.minimised && (
        <article className="auris-resume-banner" aria-label="Minimised story">
          <div className="auris-resume-banner-info">
            <div className="auris-resume-thumb">
              <StoryCoverArt
                theme={activeSession.story.theme}
                seed={activeSession.story.cover_seed || activeSession.story.title}
                variant="thumb"
              />
            </div>
            <div>
              <span className="auris-pill auris-pill--active">Reading in progress</span>
              <h2>{activeSession.story.title}</h2>
              <small>
                {activeSession.chapter === 0
                  ? 'Opening'
                  : activeSession.chapter >= 4
                    ? 'Complete'
                    : `Chapter ${activeSession.chapter} of 3`}{' '}
                · {computeReadingPct(activeSession)}%
              </small>
            </div>
          </div>
          <div className="actions">
            <GlassButton
              size="lg"
              onClick={() =>
                onSetActiveSession((prev) =>
                  prev ? { ...prev, expanded: true, minimised: false } : prev,
                )
              }
            >
              Resume
            </GlassButton>
            <GlassButton
              size="lg"
              onClick={() =>
                onSetActiveSession((prev) =>
                  prev ? { ...prev, expanded: false, minimised: false } : prev,
                )
              }
            >
              Show inline
            </GlassButton>
            <GlassButton size="lg" onClick={() => onSetActiveSession(undefined)}>
              Close
            </GlassButton>
          </div>
        </article>
      )}

      {/* Active Reader (inline expandable or full-page distraction-free) */}
      {activeSession && !activeSession.minimised && (
        <section aria-label="Story reader" ref={readerRef} tabIndex={-1} className="w-full">
          <StoryReader
            session={activeSession}
            fontSize={fontSize}
            onFontSizeChange={onFontSizeChange}
            onUpdateSession={(updater) =>
              onSetActiveSession((prev) => (prev ? updater(prev) : prev))
            }
            onSaveProgress={(next) => void persistProgress(next)}
            onSaveStory={approveAndSave}
            onDiscard={() => onSetActiveSession(undefined)}
            saving={saving}
            modelReady={modelReady}
          />
        </section>
      )}

      {/* Section 1: Continue reading (when any in-progress saved stories exist) */}
      {continueStories.length > 0 && (
        <article>
          <div className="auris-section-head">
            <h2>Continue reading</h2>
            <small>{continueStories.length} in progress</small>
          </div>
          <ul className="auris-library-grid">
            {continueStories.map((s) => renderStoryCard(s, 'Resume'))}
          </ul>
        </article>
      )}

      {/* Section 2: Recommended for you + Interactive Story Creator */}
      <article className="auris-recommended-card">
        <div className="auris-recommended-top">
          <div className="auris-recommended-copy">
            <div className="auris-recommended-badges">
              <span className="auris-badge-recommended">Recommended</span>
              {suggest && (
                <span className="auris-pill">
                  {suggest.is_starter ? 'Starter pick' : 'Based on recent activity'}
                </span>
              )}
            </div>
            <h2>
              {recommendedTopic ? THEME_LABELS[recommendedTopic] ?? recommendedTopic : 'Recommended for you'}
            </h2>
            {suggestError && (
              <p role="alert">
                Could not load your recommendation. {suggestError} You can still pick any topic below.
              </p>
            )}
            {!suggest && !suggestError && <p>Reviewing your consented activity counts…</p>}
            {suggest && <p>{suggest.explanation}</p>}
            {suggest?.reasons && suggest.reasons.length > 0 && (
              <div className="auris-reason-pills">
                {suggest.reasons.map((r, i) => (
                  <span key={i} className="auris-reason-chip">
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="auris-recommended-art">
            <StoryCoverArt theme={activeTopic} seed={activeTopic} variant="card" />
          </div>
        </div>

        {/* Topic switcher (auto-selected recommendation + full manual override) */}
        <div className="auris-topic-chips" role="group" aria-label="Choose story topic">
          {PRIMARY_THEMES.map((t) => {
            const isRec = recommendedTopic === t;
            const isSelected = activeTopic === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={isSelected}
                className={`auris-topic-chip${isSelected ? ' is-selected' : ''}`}
                onClick={() => setTheme(t)}
              >
                <span>{THEME_LABELS[t]}</span>
                {isRec && <span className="auris-topic-rec-dot">Recommended</span>}
              </button>
            );
          })}
        </div>

        <div className="auris-story-controls">
          <div className="auris-story-selects">
            <GlassSelect
              label="Story topic"
              className="w-full"
              placeholder="Choose a topic"
              options={PRIMARY_THEMES.map((t) => ({
                label: recommendedTopic === t ? `${THEME_LABELS[t]} (Recommended)` : THEME_LABELS[t],
                value: t,
              }))}
              value={activeTopic}
              onValueChange={(v) => {
                if (v) setTheme(v as StoryTheme);
              }}
            />
            <GlassSelect
              label="Story language"
              className="w-full"
              placeholder="Choose a language"
              options={[
                { label: 'English', value: 'en' },
                { label: 'हिन्दी (Hindi)', value: 'hi' },
              ]}
              value={language}
              onValueChange={(v) => setLanguage((v as 'en' | 'hi') ?? 'en')}
            />
          </div>
          <p>
            <small>
              Grade {grade ?? '7'} reading level · Fictional characters &amp; settings · No private
              messages or real names ever leave your Mac.
            </small>
          </p>
        </div>

        <div className="actions">
          <GlassActionButton
            size="lg"
            material="clear"
            disabled={!modelReady || !activeTopic}
            onAction={generate}
            onActionError={() => undefined}
            pendingLabel="Creating story…"
            successLabel="Story ready"
            errorLabel="Try again"
            resetAfter={2500}
            sweep={{
              from: 'top',
              change: revealStory,
              colors: ['#145fd0', '#3291ff', '#4e8ff7', '#aecfff'],
            }}
          >
            Create story
          </GlassActionButton>
          <GlassButton size="lg" onClick={cancel} disabled={!creating}>
            Cancel creation
          </GlassButton>
        </div>

        <p>
          <small>
            Creating a story runs local <code>auris-qwen</code> on this Mac. Chapters branch based on
            your decisions. Nothing is saved until you choose <em>Save this story</em>.
          </small>
        </p>

        {pendingError && <p role="alert">{pendingError}</p>}
        {creating && (
          <div className="auris-story-pending" role="status">
            <StoryFlowArt />
            <p>Planning characters and writing your opening chapter on this Mac…</p>
          </div>
        )}
      </article>

      {/* Section 3: Completed stories (only real completed stories) */}
      {completedStories.length > 0 && (
        <article>
          <div className="auris-section-head">
            <h2>Completed stories</h2>
            <small>{completedStories.length} finished</small>
          </div>
          <ul className="auris-library-grid">
            {completedStories.map((s) => renderStoryCard(s, 'Read'))}
          </ul>
        </article>
      )}

      {/* Section 4: Saved stories (full persistent library) */}
      <article>
        <div className="auris-section-head">
          <h2>Saved stories</h2>
          <small>{saved.length} saved</small>
        </div>
        {loadError && <p role="alert">{loadError}</p>}
        {saved.length === 0 ? (
          <>
            <AurisArt kind="empty" />
            <p>No saved stories yet. Create one above — it appears here only after you save it.</p>
          </>
        ) : savedDisplay.length === 0 ? (
          <div className="auris-saved-summary">
            <p>
              All {saved.length} saved {saved.length === 1 ? 'story is' : 'stories are'} currently
              in Continue reading or Completed above.
            </p>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowAllSaved(true)}
            >
              Show all saved ({saved.length})
            </button>
          </div>
        ) : (
          <>
            {saved.length > savedDisplay.length && (
              <button
                type="button"
                className="secondary"
                onClick={() => setShowAllSaved(true)}
              >
                Show all saved ({saved.length})
              </button>
            )}
            {showAllSaved && unstartedStories.length < saved.length && (
              <button
                type="button"
                className="secondary"
                onClick={() => setShowAllSaved(false)}
              >
                Show unstarted only
              </button>
            )}
            <ul className="auris-library-grid">
              {savedDisplay.map((s) =>
                renderStoryCard(s, s.chapter > 0 && !s.completed ? 'Resume' : 'Read'),
              )}
            </ul>
          </>
        )}
      </article>
    </>
  );
}

export function GuardianLessons({ linkId }: { linkId: string }) {
  const [data, setData] = useState<LessonCompletion>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    request<LessonCompletion>(`family/${linkId}/lessons`)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e: Error) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [linkId]);

  if (error) {
    return (
      <article className="auris-chart-card">
        <h3>Shared story progress</h3>
        <p>
          <small>
            Story lesson counts are not shared on this link. The student controls this setting in
            Manage family.
          </small>
        </p>
      </article>
    );
  }
  if (!data) {
    return (
      <article className="auris-chart-card">
        <h3>Shared story progress</h3>
        <p>
          <small>Loading shared story counts…</small>
        </p>
      </article>
    );
  }

  const pct = data.approved > 0 ? Math.round((data.completed / data.approved) * 100) : 0;
  const r = 28;
  const c = 2 * Math.PI * r;
  const dash = data.approved > 0 ? (pct / 100) * c : 0;

  return (
    <article className="auris-chart-card auris-lessons-card">
      <div className="auris-chart-head">
        <h3>Shared story progress</h3>
        <small>
          {data.period}
          {data.student_grade ? ` · Grade ${data.student_grade}` : ''}
        </small>
      </div>
      <div className="auris-lessons-visual">
        <svg viewBox="0 0 72 72" className="auris-ring-svg" aria-label={`${pct}% stories completed`}>
          <circle cx="36" cy="36" r={r} className="auris-ring-track" strokeWidth="6" fill="none" />
          {data.approved > 0 && (
            <circle
              cx="36"
              cy="36"
              r={r}
              className="auris-ring-fill"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${c}`}
              transform="rotate(-90 36 36)"
            />
          )}
          <text x="36" y="40" textAnchor="middle" className="auris-ring-label">
            {data.approved > 0 ? `${pct}%` : '—'}
          </text>
        </svg>
        <div className="auris-lessons-stats">
          <div>
            <strong>{data.completed}</strong>
            <span>Completed</span>
          </div>
          <div>
            <strong>{data.approved}</strong>
            <span>Saved</span>
          </div>
        </div>
      </div>
      <p>
        <small>{data.note}</small>
      </p>
    </article>
  );
}
