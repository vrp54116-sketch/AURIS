import { useEffect, useState } from 'react';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { GlassInput, GlassSelect, GlassSlideToConfirm } from '@auris/ui';
import { authenticate, endSession, request, type Family, type Profile, type Week } from './hub';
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
  return (
    <Field className="field">
      <FieldLabel>{label}</FieldLabel>
      <GlassInput
        size="lg"
        className="w-full bg-muted"
        material="tinted"
        value={value}
        onValueChange={change}
        clearable={false}
        required
        type={password ? 'password' : 'text'}
        autoComplete="off"
        spellCheck={false}
      />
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
    <article>
      <h2>
        {profile.username} · {profile.role}
      </h2>
      {profile.role === 'student' && (
        <>
          <Reading value={grade} change={choose} />
          <button
            className="secondary"
            disabled={busy || !grade || grade === profile.grade}
            onClick={() => run(async () => update(await request('grade', 'PUT', { grade })))}
          >
            Save grade
          </button>
          <h2>Activity recording is {profile.recording ? 'on' : 'off'}</h2>
          <p>
            Save activity counts, time, platform, direction, result and connection changes locally.
            Turning this off also stops all family summaries. Consent changes are recorded.
          </p>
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
        </>
      )}
      <a className="secondary" href={'#' + profile.role + '/link'}>
        Manage family
      </a>
      <button className="primary" disabled={busy} onClick={() => run(() => endSession())}>
        Sign out
      </button>
      {!deleting ? (
        <button className="secondary" onClick={() => confirm(true)}>
          Delete account
        </button>
      ) : (
        <>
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
            <GlassSlideToConfirm
              size="lg"
              disabled={busy || !password}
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
          {deleteError && <p role="alert">{deleteError}</p>}
        </>
      )}
      {notice}
    </article>
  );
}

export function FamilyPanel({ profile }: { profile: Profile }) {
  const parent = profile.role === 'parent';
  const [code, enter] = useState('');
  const [invitation, show] = useState<{ code: string; expires: string }>();
  const [links, setLinks] = useState<Family[]>();
  const [weeks, totals] = useState<Record<string, Week[]>>({});
  const { busy, run, notice } = useAction();
  async function refresh() {
    totals({});
    setLinks(undefined);
    setLinks(await request('family'));
  }
  useEffect(() => {
    void run(refresh);
    const clear = () => totals({});
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, []);
  useEffect(() => {
    if (!invitation) return;
    const timer = setTimeout(() => show(undefined), Date.parse(invitation.expires) - Date.now());
    return () => clearTimeout(timer);
  }, [invitation]);
  function modify(path: string, method = 'POST', body = {}) {
    void run(async () => {
      totals({});
      await request(path, method, body);
      enter('');
      show(undefined);
      await refresh();
    });
  }
  return (
    <>
      <p>
        Check each other’s usernames together before confirming. Only the student can share future
        weekly activity totals. Weeks with fewer than five activities stay private. No text or help
        requests are shown.
      </p>
      {parent ? (
        <>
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
          {invitation && (
            <p>
              One-time code <strong>{invitation.code}</strong> · Expires at{' '}
              {new Date(invitation.expires).toLocaleTimeString()}. A new code replaces this one.
            </p>
          )}
        </>
      ) : (
        <>
          <Input label="Invitation code" value={code} change={enter} />
          <button
            className="primary"
            disabled={busy || !code}
            onClick={() => modify('claim', 'POST', { code: code.trim().toUpperCase() })}
          >
            Review invitation
          </button>
        </>
      )}
      <button
        className="secondary"
        disabled={busy}
        onClick={() => {
          show(undefined);
          void run(refresh);
        }}
      >
        Refresh family
      </button>
      {notice}
      {links?.length === 0 && <p>No family links yet.</p>}
      {links?.map((link) => {
        const path = 'family/' + link.id;
        return (
          <article key={link.id}>
            <h2>{link.name}</h2>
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
                <p>Linked · Weekly sharing {link.sharing ? 'on' : 'off'}</p>
                {!parent &&
                  (!profile.recording ? (
                    <a className="secondary" href="#student/settings">
                      Review recording settings
                    </a>
                  ) : (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => modify(path + '/sharing', 'PUT', { enabled: !link.sharing })}
                    >
                      {link.sharing ? 'Stop sharing' : 'Share weekly totals'}
                    </button>
                  ))}
                {parent && link.sharing && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        totals({});
                        totals({ [link.id]: await request<Week[]>(path + '/summary') });
                      })
                    }
                  >
                    View weekly totals
                  </button>
                )}
                {weeks[link.id]?.length === 0 && <p>No eligible weeks yet.</p>}
                {weeks[link.id]?.map((w) => (
                  <p key={w.start}>
                    Week of {w.start} · {w.total} activities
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
