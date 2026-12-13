import { useEffect, useRef, useState } from 'react';
import { AurisArt, GlassActionButton, GlassButton, GlassSelect, GlassSlideToConfirm, StoryFlowArt, toast } from '@auris/ui';
import { Readiness } from './Rewrite';
import { request, type LessonCompletion, type Story, type StoryDetail, type StoryMeta, type StorySuggest, type StoryTheme } from './hub';

const THEMES: StoryTheme[] = [
  'respectful disagreement',
  'empathy',
  'healthy boundaries',
  'handling teasing',
  'asking for help',
  'checking before forwarding',
  'joining a group',
  'speaking up kindly',
  'making amends',
  'including others',
];
const THEME_LABEL: Record<StoryTheme, string> = {
  'respectful disagreement': 'Respectful disagreement',
  empathy: 'Empathy',
  'healthy boundaries': 'Healthy boundaries',
  'handling teasing': 'Handling teasing',
  'asking for help': 'Asking for help',
  'checking before forwarding': 'Checking before forwarding',
  'joining a group': 'Joining a group',
  'speaking up kindly': 'Speaking up kindly',
  'making amends': 'Making amends',
  'including others': 'Including others',
};

type SavedChoice = { id: string; consequence_shown: boolean };

function Reader({ story, chapter, choices, onChoice, onNext, onBack, onFinish, onRestart }: {
  story: Story;
  chapter: number;
  choices: SavedChoice[];
  onChoice: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
  onFinish: () => void;
  onRestart: () => void;
}) {
  if (chapter === 0) {
    return (
      <article>
        <h2>{story.title}</h2>
        <p>{story.introduction}</p>
        <p><small>Topic: {THEME_LABEL[story.theme]} · Fictional characters and setting</small></p>
        <div className="actions">
          <GlassButton size="lg" onClick={onNext}>Start reading</GlassButton>
        </div>
      </article>
    );
  }
  if (chapter >= 1 && chapter <= 3) {
    const scene = story.scenes[chapter - 1]!;
    const picked = choices.find((c) => scene.choices.some((ch) => ch.id === c.id));
    const pickedChoice = picked ? scene.choices.find((ch) => ch.id === picked.id) : undefined;
    return (
      <article>
        <h2>Part {chapter} of 3</h2>
        <p>{scene.text}</p>
        {pickedChoice ? (
          <>
            <p className="auris-callout"><strong>You chose:</strong> {pickedChoice.text}</p>
            <p>{pickedChoice.consequence}</p>
            <div className="actions">
              {chapter < 3 ? (
                <GlassButton size="lg" onClick={onNext}>Continue</GlassButton>
              ) : (
                <GlassButton size="lg" onClick={onFinish}>Finish story</GlassButton>
              )}
              <GlassButton size="lg" onClick={onBack}>Back</GlassButton>
            </div>
          </>
        ) : (
          <>
            <p>What would you do?</p>
            <div className="actions">
              {scene.choices.map((ch) => (
                <GlassButton key={ch.id} size="lg" onClick={() => onChoice(ch.id)}>{ch.text}</GlassButton>
              ))}
            </div>
            <div className="actions">
              <GlassButton size="lg" onClick={onBack}>Back</GlassButton>
            </div>
          </>
        )}
      </article>
    );
  }
  return (
    <article>
      <h2>Reflection</h2>
      <p>{story.reflection}</p>
      <p><strong>A practical next step:</strong> {story.next_step}</p>
      <div className="actions">
        <GlassButton size="lg" onClick={onRestart}>Read again</GlassButton>
      </div>
    </article>
  );
}

export function StoriesLibrary({ signedIn, grade }: { signedIn: boolean; grade: string | null }) {
  const [suggest, setSuggest] = useState<StorySuggest>();
  const [suggestError, setSuggestError] = useState('');
  const [theme, setTheme] = useState<StoryTheme | null>(null);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [declined, setDeclined] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [pendingStory, setPendingStory] = useState<Story>();
  const [pendingError, setPendingError] = useState('');
  const [saved, setSaved] = useState<StoryMeta[]>([]);
  const [creating, setCreating] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [choices, setChoices] = useState<SavedChoice[]>([]);
  const [storyId, setStoryId] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  // The validated story waits here until GlassActionButton's sweep `change`
  // reveals the reader behind the band (or immediately, where no sweep can
  // play — the button still calls `change` then).
  const revealRef = useRef<Story | undefined>(undefined);
  const readerRef = useRef<HTMLElement>(null);

  // Suggestion from the student's own consented aggregate counts (server-side).
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    request<StorySuggest>('stories/suggest')
      .then((s) => { if (live) { setSuggest(s); if (s.suggested) setTheme(s.suggested); } })
      .catch((e: Error) => { if (live) setSuggestError(e.message); });
    request<StoryMeta[]>('stories')
      .then((rows) => { if (live) setSaved(rows); })
      .catch(() => { if (live) setSaved([]); });
    return () => { live = false; };
  }, [signedIn]);

  // Keep previous story visible while a new one is created; discard on failure.
  const generate = async (): Promise<Story> => {
    if (!theme) throw new Error('Choose a topic first.');
    const controller = new AbortController();
    controllerRef.current = controller;
    revealRef.current = undefined;
    setPendingError('');
    setCreating(true);
    try {
      const story = await request<Story>('stories/generate', 'POST',
        { consent: true, theme, language }, controller.signal);
      revealRef.current = story;
      return story;
    } catch (e) {
      const cancelled = controller.signal.aborted;
      setPendingError(cancelled ? 'Story creation cancelled. Your previous story is unchanged.'
        : (e instanceof Error ? e.message : 'Story creation failed. Try again.'));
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

  // Runs inside the sweep's view transition (when a sweep can play) or
  // directly after success (fallback): swap in the validated story and
  // bring the reader into view. A failed action never reaches this.
  const revealStory = () => {
    const story = revealRef.current;
    if (!story) return;
    setPendingStory(story);
    setChapter(0);
    setChoices([]);
    setStoryId(undefined);
    requestAnimationFrame(() =>
      readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const saveProgress = async (nextChapter: number, nextChoices: SavedChoice[], completed: boolean) => {
    if (!storyId) return;
    try {
      await request(`stories/${storyId}/progress`, 'PUT', { chapter: nextChapter, choices: nextChoices, completed });
    } catch {
      /* progress is best-effort locally; reader state is kept in memory */
    }
  };

  const approveAndSave = async () => {
    if (!pendingStory || saving) return;
    setSaving(true);
    try {
      const meta = await request<StoryMeta>('stories', 'POST', {
        story: pendingStory, choices, completed: chapter >= 4,
      });
      setStoryId(meta.id);
      setSaved((rows) => [meta, ...rows]);
      toast.info('Story saved on this Mac. Only you can read it.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save this story.');
    } finally {
      setSaving(false);
    }
  };

  const openSaved = async (id: string) => {
    setLoadError('');
    try {
      const d = await request<StoryDetail>(`stories/${id}`);
      setPendingStory(d.story);
      setStoryId(id);
      setChapter(d.chapter);
      setChoices(d.choices);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not open this story.');
    }
  };

  const deleteSaved = async (id: string) => {
    try {
      await request(`stories/${id}`, 'DELETE');
      setSaved((rows) => rows.filter((r) => r.id !== id));
      if (storyId === id) { setStoryId(undefined); setPendingStory(undefined); }
      toast.info('Story deleted from this Mac.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete this story.');
    }
  };

  const choose = (id: string) => {
    const next = [...choices.filter((c) => !pendingStory!.scenes[Math.min(2, Math.max(0, chapter - 1))]!.choices.some((ch) => ch.id === c.id)), { id, consequence_shown: true }];
    setChoices(next);
    void saveProgress(chapter, next, false);
  };

  const finish = () => {
    setChapter(4);
    void saveProgress(4, choices, true);
    setSaved((rows) => rows.map((r) => (r.id === storyId ? { ...r, completed: true } : r)));
  };

  if (!signedIn) {
    return (
      <article className="auris-empty">
        <AurisArt kind="stories" />
        <h2>Sign in as a student</h2>
        <p>Stories are private to your student account on this Mac. Sign in to see saved stories and create a new one.</p>
      </article>
    );
  }

  const readerStory = pendingStory;

  return (
    <>
      <Readiness onReady={setModelReady} />
      <article>
        <h2>Suggested topic</h2>
        {suggestError && <p role="alert">Could not load your suggestion. {suggestError} You can still choose a topic below.</p>}
        {!suggest && !suggestError && <p>Checking your recorded counts…</p>}
        {suggest && <p>{suggest.explanation}</p>}
        {suggest?.suggested && !declined && (
          <p>
            <small>
              Suggested from your own recorded counts this week — never from message text, names, or who you messaged.
              Pick a different topic below, or decline.
            </small>
          </p>
        )}
      </article>

      <div className="field">
        <GlassSelect
          label="Story topic"
          className="w-full"
          placeholder="Choose a topic"
          options={THEMES.map((t) => ({ label: THEME_LABEL[t], value: t }))}
          value={theme}
          onValueChange={(v) => { setTheme(v as StoryTheme | null); setDeclined(false); }}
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
        <p><small>Grade {grade ?? '7'} reading level · Fictional names and settings · No personal details are sent to the story writer.</small></p>
      </div>

      <div className="actions">
        <GlassActionButton
          size="lg"
          disabled={!modelReady || !theme}
          onAction={generate}
          onActionError={() => undefined}
          pendingLabel="Creating story…"
          successLabel="Story ready"
          errorLabel="Try again"
          resetAfter={2500}
          sweep={{
            from: 'top',
            change: revealStory,
            /* Supported brand colour sequence only (Deep -> Electric ->
             * Signature Blue -> Glacier); timing/shader stay upstream. */
            colors: ['#145fd0', '#3291ff', '#4e8ff7', '#aecfff'],
          }}
        >
          Create story
        </GlassActionButton>
        <GlassButton size="lg" onClick={cancel} disabled={!creating}>Cancel creation</GlassButton>
        <GlassButton size="lg" onClick={() => { setDeclined(true); setTheme(null); }}>Not now</GlassButton>
      </div>
      <p><small>Creating a story runs the local model on this Mac and can take a little while. Nothing is saved until you choose <em>Save this story</em>. If creation fails, your previous story stays visible below.</small></p>
      {pendingError && <p role="alert">{pendingError}</p>}
      {creating && (
        <div className="auris-story-pending" role="status">
          <StoryFlowArt />
          <p>Creating your story on this Mac…</p>
        </div>
      )}

      {readerStory && (
        <section aria-label="Story reader" ref={readerRef} tabIndex={-1}>
          <div key={chapter} className="auris-reader-enter">
          <Reader
            story={readerStory}
            chapter={chapter}
            choices={choices}
            onChoice={choose}
            onNext={() => { const n = Math.min(4, chapter + 1); setChapter(n); void saveProgress(n, choices, chapter === 3); }}
            onBack={() => { const n = Math.max(0, chapter - 1); setChapter(n); void saveProgress(n, choices, false); }}
            onFinish={finish}
            onRestart={() => { setChapter(0); setChoices([]); void saveProgress(0, [], false); }}
          />
          </div>
          {!storyId ? (
            <div className="actions">
              <GlassButton size="lg" onClick={() => void approveAndSave()} disabled={saving}>
                {saving ? 'Saving…' : 'Save this story'}
              </GlassButton>
              <GlassButton size="lg" onClick={() => { setPendingStory(undefined); setChapter(0); setChoices([]); }}>
                Discard story
              </GlassButton>
            </div>
          ) : (
            <p><small>Saved on this Mac · Only you can read it · Parents never see story text or choices by default.</small></p>
          )}
        </section>
      )}

      <article>
        <h2>Your saved stories</h2>
        {loadError && <p role="alert">{loadError}</p>}
        {saved.length === 0 ? (
          <>
            <AurisArt kind="empty" />
            <p>No saved stories yet. Create one above — it appears here only after you save it.</p>
          </>
        ) : (
          <ul className="auris-history-list">
            {saved.map((s) => (
              <li key={s.id}>
                <span>
                  <strong>{s.title}</strong> · {THEME_LABEL[s.theme]} ·{' '}
                  {s.completed ? 'Finished' : `Part ${Math.min(3, s.chapter)} of 3`}
                </span>
                <div className="auris-story-actions">
                  <GlassButton size="lg" onClick={() => void openSaved(s.id)}>Read</GlassButton>
                  <div className="auris-story-slide">
                    <GlassSlideToConfirm
                      size="md"
                      pendingLabel="Deleting…"
                      successLabel="Deleted"
                      errorLabel="Try again"
                      fillClassName="bg-[#b4234a] text-white"
                      onConfirm={async () => { await deleteSaved(s.id); }}
                    >
                      Slide to delete
                    </GlassSlideToConfirm>
                  </div>
                </div>
              </li>
            ))}
          </ul>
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
      .then((d) => { if (live) setData(d); })
      .catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [linkId]);
  if (error) return <p><small>Lesson completion is not shared on this link. {error}</small></p>;
  if (!data) return <p><small>Loading lesson completion…</small></p>;
  return (
    <p>
      <small>
        Stories ({data.period}): {data.completed} completed · {data.approved} saved.
        {' '}{data.note}
      </small>
    </p>
  );
}
