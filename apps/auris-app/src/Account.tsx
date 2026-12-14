import { useEffect, useState } from 'react';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { ConnectArcs, GlassInput, GlassSelect, GlassSlideToConfirm, toast } from '@auris/ui';

function toastInfo(message: string) {
  toast.info(message);
}
import {
  authenticate,
  endSession,
  purgeEvents,
  request,
  type Family,
  type HelpRequest,
  type Profile,
} from './hub';
import type { Role } from './services';

type Update = { update: (profile: Profile) => void };
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  async function run(work: () => Promise<void>) {
    setBusy(true);
    fail('');
    try {
      await work();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Hub request failed.');
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    notice: error ? (
      <p role="alert">{error}</p>
    ) : busy ? (
      <p role="status">Contacting Hub…</p>
    ) : null,
  };
}

function Input({
  label,
  value,
  change,
  password = false,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  password?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field className="field">
      <FieldLabel>{label}</FieldLabel>
      {password ? (
        <div className="pw-row">
          <GlassInput
            size="lg"
            className="w-full bg-muted"
            material="tinted"
            value={value}
            onValueChange={change}
            clearable={false}
            required
            type={shown ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="pw-toggle"
            aria-pressed={shown}
            onClick={() => setShown((s) => !s)}
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        </div>
      ) : (
        <GlassInput
          size="lg"
          className="w-full bg-muted"
          material="tinted"
          value={value}
          onValueChange={change}
          clearable={false}
          required
          type="text"
          autoComplete="off"
          spellCheck={false}
        />
      )}
    </Field>
  );
}

function Reading({ value, change }: { value: string | null; change: (v: string | null) => void }) {
  return (
    <div className="field">
      <GlassSelect
        label="School grade"
        className="w-full"
        placeholder="Choose one"
        options={['6', '7', '8'].map((v) => ({ label: 'Grade ' + v, value: v }))}
        value={value}
        onValueChange={change}
      />
      <p>Grade sets your reading level. It doesn’t verify age.</p>
    </div>
  );
}

export function Login({ role, create, update }: Update & { role: Role; create: boolean }) {
  const [username, name] = useState('');
  const [password, secret] = useState('');
  const [grade, choose] = useState<string | null>(null);
  const [accepted, agree] = useState(false);
  const { busy, run, notice } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          if (
            !/^[a-zA-Z0-9_]{3,32}$/.test(username) ||
            password.length < 12 ||
            password.length > 128
          )
            throw new Error(
              'Use 3–32 letters, digits or underscores for your username and 12–128 characters for your password.',
            );
          const profile = await authenticate(create, {
            username,
            password,
            role,
            ...(create && { grade, consent: accepted }),
          });
          update(profile);
          location.hash =
            '#' +
            profile.role +
            '/' +
            (create ? 'settings' : profile.role === 'parent' ? 'family' : 'today');
        });
      }}
    >
      <Input label="Username" value={username} change={name} />
      <Input label="Password" value={password} change={secret} password />
      {create && (
        <>
          <p>Use 3–32 letters, digits or underscores and a password of 12–128 characters.</p>
          {role === 'student' && <Reading value={grade} change={choose} />}
          <label className="agreement">
            <input type="checkbox" checked={accepted} onChange={(e) => agree(e.target.checked)} /> I
            agree to store my local profile and sign-in details on this Mac. Activity recording and
            family sharing start off.
          </label>
        </>
      )}
      <button
        className="primary"
        disabled={busy || (create && (!accepted || (role === 'student' && !grade)))}
      >
        {create ? 'Create local account' : 'Sign in'}
      </button>
      {notice}
    </form>
  );
}

export function Account({ profile, update }: Update & { profile: Profile }) {
  const [grade, choose] = useState<string | null>(profile.grade);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, confirm] = useState(false);
  const [password, secret] = useState('');
  const { busy, run, notice } = useAction();
  return (
    <article className="auris-account-card">
      <div className="auris-device-head">
        <h2>
          {profile.username} · {profile.role}
        </h2>
        {profile.role === 'student' && (
          <span className={`auris-pill ${profile.recording ? 'auris-pill--active' : 'auris-pill--paused'}`}>
            {profile.recording ? 'Recording on' : 'Recording off'}
          </span>
        )}
      </div>
      {profile.role === 'student' && (
        <div className="auris-settings-sections">
          <section className="auris-settings-section">
            <Reading value={grade} change={choose} />
            <div className="actions">
              <button
                className="secondary"
                disabled={busy || !grade || grade === profile.grade}
                onClick={() => run(async () => update(await request('grade', 'PUT', { grade })))}
              >
                Save grade
              </button>
            </div>
          </section>
          <section className="auris-settings-section">
            <h3>Activity recording is {profile.recording ? 'on' : 'off'}</h3>
            <p>
              Save activity counts, time, platform, direction, result and connection changes locally.
              Turning this off also stops all family summaries. Consent changes are recorded.
            </p>
            <div className="actions">
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    update(await request('consent', 'PUT', { enabled: !profile.recording })),
                  )
                }
              >
                {profile.recording ? 'Stop recording' : 'Enable recording'}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await purgeEvents();
                    toastInfo(`Deleted ${r.deleted} recorded events.`);
                  })
                }
              >
                Delete recorded events now
              </button>
            </div>
            <p>
              <small>
                Records are kept for 30 days, then deleted automatically. Deleting now clears
                recorded counts and help requests on this Mac.
              </small>
            </p>
          </section>
        </div>
      )}
      <div className="actions">
        <a className="secondary" href={'#' + profile.role + '/link'}>
          Manage family
        </a>
        <button className="primary" disabled={busy} onClick={() => run(() => endSession())}>
          Sign out
        </button>
        {!deleting && (
          <button className="secondary" onClick={() => confirm(true)}>
            Delete account
          </button>
        )}
      </div>
      {deleting && (
        <div className="auris-settings-section">
          <p>
            Deleting permanently removes your profile, sessions, activity and links on this Mac.
          </p>
          <Input label="Confirm password" value={password} change={secret} password />
          <div className="actions">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                confirm(false);
                secret('');
              }}
            >
              Cancel
            </button>
            <div className="auris-story-slide">
              <GlassSlideToConfirm
                size="md"
                disabled={busy || !password}
                fillClassName="bg-[#b4234a] text-white"
                onConfirm={async () => {
                  await endSession(password);
                }}
                onConfirmError={(e) =>
                  setDeleteError(e instanceof Error ? e.message : 'Deletion failed.')
                }
                errorLabel="Try again"
              >
                Slide to delete
              </GlassSlideToConfirm>
            </div>
          </div>
          {deleteError && <p role="alert">{deleteError}</p>}
        </div>
      )}
      {notice}
    </article>
  );
}

const BREAKDOWNS = [
  { key: 'outcomes', label: 'Outcomes (draft flagged, accepted, dismissed, sent, unknown)' },
  { key: 'platform', label: 'Platform category (Chat Lab, manual check)' },
  { key: 'direction', label: 'Direction (your drafts / messages you received)' },
  { key: 'safety', label: 'Safety wording (insult, exclusion, harassment, threat)' },
  { key: 'lessons', label: 'Story lessons (counts only: saved and finished — never story text or choices)' },
] as const;

export function FamilyPanel({ profile }: { profile: Profile }) {
  const parent = profile.role === 'parent';
  const [code, enter] = useState('');
  const [invitation, show] = useState<{ code: string; expires: string }>();
  const [links, setLinks] = useState<Family[]>();
  const [help, setHelp] = useState<HelpRequest[]>([]);
  const [draftHelp, setDraftHelp] = useState('');
  const { busy, run, notice } = useAction();
  async function refresh() {
    setLinks(undefined);
    setLinks(await request('family'));
    try {
      setHelp(await request<HelpRequest[]>('family/help'));
    } catch {
      setHelp([]);
    }
  }
  useEffect(() => {
    void run(refresh);
  }, []);
  useEffect(() => {
    if (!invitation) return;
    const timer = setTimeout(() => show(undefined), Date.parse(invitation.expires) - Date.now());
    return () => clearTimeout(timer);
  }, [invitation]);
  function modify(path: string, method = 'POST', body = {}) {
    void run(async () => {
      await request(path, method, body);
      enter('');
      show(undefined);
      await refresh();
    });
  }
  return (
    <>
      <p>
        Check each other’s usernames together before confirming. Only the student can turn sharing
        on, and only for events recorded after that moment. Periods with fewer than five recorded
        events stay hidden. Message text, names of people messaged, websites visited and
        screenshots are never shared.
      </p>
      {parent ? (
        <div className="actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                show(await request('invite', 'POST', {}));
              })
            }
          >
            Create invitation
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              show(undefined);
              setHelp([]);
              void run(refresh);
            }}
          >
            Refresh family
          </button>
        </div>
      ) : (
        <>
          <Input label="Invitation code" value={code} change={enter} />
          <div className="actions">
            <button
              className="primary"
              disabled={busy || !code}
              onClick={() => modify('claim', 'POST', { code: code.trim().toUpperCase() })}
            >
              Review invitation
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                show(undefined);
                setHelp([]);
                void run(refresh);
              }}
            >
              Refresh family
            </button>
          </div>
        </>
      )}
      {parent && invitation && (
        <p>
          One-time code <strong>{invitation.code}</strong> · Expires at{' '}
          {new Date(invitation.expires).toLocaleTimeString()}. A new code replaces this one.
        </p>
      )}
      {notice}
      {links?.length === 0 && <p>No family links yet.</p>}
      {links?.map((link) => {
        const path = 'family/' + link.id;
        return (
          <article key={link.id}>
            <h2>{link.name}</h2>
            <div className="auris-pairing-row">
              <ConnectArcs
                state={link.linked ? 'connected' : link.confirmed ? 'pending' : 'idle'}
                className="auris-connect-inline"
              />
              <p>
                {link.linked
                  ? 'Connected'
                  : link.confirmed
                    ? 'Waiting for confirmation'
                    : 'Not connected yet'}
              </p>
            </div>
            {!link.linked ? (
              <>
                <p>
                  {link.confirmed
                    ? 'Waiting for the other account. Refresh after they confirm.'
                    : 'Confirm only if you recognise this account.'}
                </p>
                {!link.confirmed && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => modify(path + '/confirm')}
                  >
                    Confirm link
                  </button>
                )}
              </>
            ) : (
              <>
                <p>Linked · Sharing {link.sharing ? 'on' : 'off'}</p>
                {!parent &&
                  (!profile.recording ? (
                    <a className="secondary" href="#student/settings">
                      Review recording settings
                    </a>
                  ) : (
                    <>
                      <p>
                        Choose exactly what this guardian sees. Off means hidden. Counts are
                        grouped by day or week and periods with fewer than five recorded events
                        are hidden.
                      </p>
                      {BREAKDOWNS.map((b) => (
                        <label key={b.key} className="agreement">
                          <input
                            type="checkbox"
                            checked={Boolean(link['share_' + b.key as keyof Family])}
                            disabled={busy}
                            onChange={(e) =>
                              modify(path + '/sharing', 'PUT', {
                                enabled: true,
                                [b.key]: e.target.checked,
                              })
                            }
                          />{' '}
                          {b.label}
                        </label>
                      ))}
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => modify(path + '/sharing', 'PUT', { enabled: !link.sharing })}
                      >
                        {link.sharing ? 'Stop sharing' : 'Share chosen totals'}
                      </button>
                      <h3>Ask a trusted adult for help</h3>
                      <p>
                        Nothing is sent automatically — not even if AURIS notices worrying
                        wording. If you want help, write a short note here. Only this guardian on
                        this link can read it, and you can withdraw it any time.
                      </p>
                      <label className="field">
                        Your help request · {draftHelp.length}/280
                        <textarea
                          value={draftHelp}
                          maxLength={280}
                          onChange={(e) => setDraftHelp(e.target.value)}
                          placeholder="Short note in your own words"
                        />
                      </label>
                      <button
                        className="secondary"
                        disabled={busy || !draftHelp.trim()}
                        onClick={() =>
                          run(async () => {
                            await request('family/help', 'POST', {
                              text: draftHelp.trim(),
                              link_id: link.id,
                            });
                            setDraftHelp('');
                            await refresh();
                          })
                        }
                      >
                        Send help request to {link.name}
                      </button>
                      {help
                        .filter((h) => h.link_id === link.id)
                        .map((h) => (
                          <div key={h.id} className="auris-help-row">
                            <p>
                              “{h.text}” · {new Date(h.at).toLocaleString()} · {h.status}
                            </p>
                            {h.status === 'open' && (
                              <button
                                className="secondary"
                                disabled={busy}
                                onClick={() =>
                                  modify('family/help/withdraw', 'POST', { link_id: link.id })
                                }
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        ))}
                    </>
                  ))}
                {parent && (
                  <p>
                    <small>
                      {link.sharing
                        ? 'Included in the summary above — only the exact breakdowns this student chose, with small periods hidden.'
                        : 'This student has sharing off for this link. Nothing is shown until they turn it on.'}
                    </small>
                  </p>
                )}
                {parent &&
                  help
                    .filter((h) => h.link_id === link.id && h.status === 'open')
                    .map((h) => (
                      <p key={h.id}>
                        Help request from {link.name}: “{h.text}” ·{' '}
                        {new Date(h.at).toLocaleString()}
                      </p>
                    ))}
              </>
            )}
            <button className="secondary" disabled={busy} onClick={() => modify(path, 'DELETE')}>
              {link.linked ? 'Revoke link' : 'Cancel link'}
            </button>
          </article>
        );
      })}
    </>
  );
}
