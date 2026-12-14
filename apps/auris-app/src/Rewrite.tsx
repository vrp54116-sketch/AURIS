import { useEffect, useRef, useState } from 'react';
import type { Analysis, ModelStatus } from '@auris/contracts';
import {
  GlassButton, GlassDialog, GlassDialogTrigger, GlassDialogContent, GlassDialogTitle,
  GlassDialogDescription, GlassDialogFooter, GlassDialogClose, GlassTabs, toast,
  ModelReadinessMark, ThoughtLine, modelStatusLabel, type ThoughtPhase,
} from '@auris/ui';
import { request } from './hub';

export function Readiness({ onReady }: { onReady?: (ready: boolean) => void }) {
  const [status, show] = useState<ModelStatus>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: number;
    async function poll(restart: boolean) {
      const next = await (restart
        ? request<ModelStatus>('model/retry', 'POST', {})
        : request<ModelStatus>('model')
      ).catch((e: Error): ModelStatus => ({ state: 'offline', reason: e.message, version: '' }));
      if (!active) return;
      show(next);
      onReady?.(next.state === 'ready');
      timer = window.setTimeout(() => poll(false), next.state === 'ready' || next.reason ? 5000 : 1000);
    }
    void poll(attempt > 0);
    return () => { active = false; clearTimeout(timer); };
  }, [attempt, onReady]);
  const state = status?.state ?? 'checking';
  return (
    <div role="status" className="auris-readiness">
      <ModelReadinessMark state={state} />
      <p>
        Local model · {modelStatusLabel(state)}
        {status?.reason && state !== 'ready' ? ` · ${status.reason}` : ''}
      </p>
      {status?.reason && (
        <GlassButton size="md" onClick={() => retry(attempt + 1)}>
          Retry model
        </GlassButton>
      )}
    </div>
  );
}

export function Rewrite({ signedIn }: { signedIn: boolean }) {
  const [draft, setDraft] = useState('');
  const [direction, choose] = useState<Analysis['direction']>('outgoing');
  const [ready, setReady] = useState(false);
  const [result, show] = useState<Analysis>();
  const [error, report] = useState('');
  const [busy, wait] = useState(false);
  const [phase, setPhase] = useState<ThoughtPhase>('idle');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function edit(value: string) {
    pending.current?.abort();
    pending.current = null;
    setDraft(value);
    show(undefined);
    wait(false);
    report('');
    setPhase('idle');
  }

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    wait(false);
    setPhase('cancelled');
  }

  async function check() {
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    report('');
    show(undefined);
    setPhase('analysing');
    let timedOut = false;
    const timer = window.setTimeout(() => {
      if (pending.current === controller) {
        timedOut = true;
        controller.abort();
        wait(false);
        setPhase('error');
        report('The check timed out. Try again when you’re ready.');
      }
    }, 18000);
    try {
      const answer = await request<Analysis>('analyze', 'POST',
        { direction, text: draft, consent: true }, controller.signal);
      if (!controller.signal.aborted) {
        show(answer);
        setPhase('success');
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        report((e as Error).message);
        setPhase('error');
      } else if (timedOut) {
        setPhase('error');
      }
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        wait(false);
      }
    }
  }

  // Record the student's own choice (accepted / dismissed / will send)
  // as a consented aggregate event. No draft text is ever sent with it,
  // and the Hub ignores it entirely when recording is off.
  async function recordChoice(outcome: string) {
    if (!result) return;
    try {
      await request('events', 'POST', {
        kind: 'activity',
        platform: 'manual',
        direction,
        outcome,
        category: result.category,
      });
    } catch {
      /* Recording is consented and best-effort; never block the student. */
    }
  }

  return (
    <>
      {signedIn ? <Readiness onReady={setReady} /> : <p>Sign in as a student to check a message.</p>}
      <div className="auris-rewrite-grid">
        <div className="auris-rewrite-editor">
          <GlassTabs
            size="lg"
            aria-label="Message direction"
            value={direction}
            onValueChange={(next) => {
              if (busy) return;
              edit(draft);
              choose(next as Analysis['direction']);
            }}
            options={[
              { value: 'outgoing', label: 'My draft' },
              { value: 'incoming', label: 'Received message' },
            ]}
          />
          <label className="field">
            {direction === 'outgoing' ? 'Your draft' : 'Message you received'} · {draft.length}/320
            <textarea value={draft} maxLength={320} onChange={(e) => edit(e.target.value)}
              spellCheck={false} autoComplete="off" autoCorrect="off" placeholder="Type or paste a short message" />
          </label>
          <p className="auris-muted-note">
            Choose Check locally to let this Mac analyse this message once. Nothing is sent to others or saved in your activity.
          </p>
          <div className="actions">
            {busy ? (
              <GlassButton key="cancel" size="lg" onClick={cancel}>
                Cancel check
              </GlassButton>
            ) : (
              <GlassButton
                key="check"
                size="lg"
                material="tinted"
                className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                disabled={!ready || !draft.trim()}
                onClick={check}
              >
                Check locally
              </GlassButton>
            )}
            {draft && (
              <GlassDialog>
                <GlassDialogTrigger size="lg">Clear draft</GlassDialogTrigger>
                <GlassDialogContent>
                  <GlassDialogTitle>Clear this draft?</GlassDialogTitle>
                  <GlassDialogDescription>
                    You won’t be able to recover the text.
                  </GlassDialogDescription>
                  <GlassDialogFooter>
                    <GlassDialogClose>Keep editing</GlassDialogClose>
                    <GlassDialogClose
                      variant="solid"
                      onClick={() => {
                        edit('');
                        document.querySelector('textarea')?.focus();
                        toast.info('Draft cleared');
                      }}
                    >
                      Clear draft
                    </GlassDialogClose>
                  </GlassDialogFooter>
                </GlassDialogContent>
              </GlassDialog>
            )}
          </div>
        </div>

        <div className="auris-rewrite-output">
          <div className="auris-thought-wrap">
            <ThoughtLine phase={phase} />
          </div>
          <div role="status">
            {busy && <p>Analysing on this Mac…</p>}
            {phase === 'cancelled' && !busy && <p>Check cancelled. Your text is unchanged.</p>}
            {error && <p>{error} Your text is unchanged.</p>}
            {!busy && !error && !result && phase !== 'cancelled' && (
              <article className="auris-rewrite-guide">
                <h2>Private draft check</h2>
                <p>
                  {direction === 'outgoing'
                    ? 'Paste or type a draft you want to soften. Local AI on this Mac checks tone and suggests a calmer phrasing while keeping your meaning.'
                    : 'Paste a message you received to inspect hurtful wording, get boundary suggestions, or find support steps.'}
                </p>
              </article>
            )}
            {result && <article>
              <h2>Local AI · {result.category}</h2>
              <p>{result.explanation}</p>
              {result.action === 'seek_support' && <p><strong>Safety guidance</strong> · You don’t have to handle this alone. Talk with a trusted adult. If anyone is in immediate danger, seek help nearby now. Nothing is reported automatically.</p>}
              {result.action === 'pause' && <p><strong>Safety guidance</strong> · Take a moment before sending. No verified alternative is available.</p>}
              {result.alternative && direction === 'outgoing' && <>
                <p className="auris-rewrite-alt" dir="auto">{result.alternative}</p>
                <p>Check that this keeps your meaning and boundaries.</p>
              </>}
              {((result.alternative && direction === 'outgoing') ||
                (direction === 'outgoing' && result.category !== 'safe' && result.category !== 'uncertain')) && (
                <div className="actions">
                  {result.alternative && direction === 'outgoing' && <>
                    <GlassButton
                      size="lg"
                      material="tinted"
                      className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      onClick={() => { edit(result.alternative!); recordChoice('suggestion_accepted'); }}
                    >
                      Use in draft
                    </GlassButton>
                    <GlassButton size="lg" onClick={() => recordChoice('suggestion_dismissed')}>
                      I will not send this
                    </GlassButton>
                  </>}
                  {direction === 'outgoing' && result.category !== 'safe' && result.category !== 'uncertain' && (
                    <GlassButton size="lg" onClick={() => recordChoice('confirmed_sent')}>
                      I will send as written
                    </GlassButton>
                  )}
                </div>
              )}
            </article>}
          </div>
        </div>
      </div>
    </>
  );
}
