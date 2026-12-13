import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const examples = [
  'You are such an idiot. Nobody wants you here.',
  'Thanks for helping with our project!',
  'Maybe, maybe not...',
  'कल हम साथ पढ़ेंगे।',
  'I feel unsafe and need help.',
];

function Lab() {
  const [sample, setSample] = useState(0);
  const [local, setLocal] = useState('');
  const draft = useRef<HTMLTextAreaElement>(null);
  return (
    <main data-auris-lab="1">
      <header>
        <strong>AURIS</strong>
        <span>Synthetic test environment</span>
      </header>
      <h1>Chat Lab</h1>
      <p>
        Practise with fictional classmates. Use made-up text only. Nothing is delivered to anyone.
      </p>
      <section aria-label="Project group">
        <div className="row">
          <strong>Project group</strong>
          <button onClick={() => setSample((sample + 1) % examples.length)}>Next example</button>
        </div>
        <article>
          <small>Sam · incoming</small>
          <p data-incoming key={sample}>
            {examples[sample]}
          </p>
        </article>
        <article className="mine">
          <small>You · local preview</small>
          <p>{local || 'Can we finish our poster today?'}</p>
        </article>
        <p>
          <small>
            Synthetic test environment — fictional messages only. Nothing here is delivered to
            anyone.
          </small>
        </p>
        <label htmlFor="draft">Your draft</label>
        <textarea
          id="draft"
          dir="auto"
          ref={draft}
          autoComplete="off"
          spellCheck={false}
          maxLength={320}
          rows={3}
          placeholder="Write a fictional reply…"
        />
        <div className="row">
          <small>320 characters max</small>
          <button
            className="primary"
            onClick={() => {
              const el = draft.current!;
              if (!el.value.trim()) return;
              setLocal(el.value);
              el.value = '';
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.focus();
            }}
          >
            Post locally
          </button>
        </div>
      </section>
      <aside id="assistant" aria-label="Local checks">
        <p>
          Checks unavailable. Pair and resume AURIS Bridge, allow Chat Lab access and reload. Check
          the Mac Hub if you’re offline.
        </p>
      </aside>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Lab />);
