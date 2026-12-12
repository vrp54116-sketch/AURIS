import { useEffect, useState, type ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Sun01Icon,
  MoonStarIcon,
  PencilIcon,
  BookOpen01Icon,
  ChartBarLineIcon,
  Settings01Icon,
  UserGroupIcon,
  Shield01Icon,
  ArrowRight02Icon,
  ArrowLeft02Icon,
  Link01Icon,
  ComputerIcon,
  LockIcon,
} from '@hugeicons/core-free-icons';
import { Account, FamilyPanel, Login } from './Account';
import { restore, request, type Profile } from './hub';
import {
  AurisWordmark,
  GlassButton,
  GlassTabs,
  GlassSelect,
  GlassCard,
  GlassDialog,
  GlassDialogTrigger,
  GlassDialogContent,
  GlassDialogTitle,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogClose,
  GlassPopover,
  GlassPopoverTrigger,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverDescription,
  GlassPopoverClose,
  GlassActionButton,
  GlassToaster,
  toast,
  Switch,
  useTheme,
  warmTheme,
  turnTheme,
} from '@auris/ui';
import { inspectDisplay, services, type Role } from './services';
import './shell.css';

const icons = {
  Today: Sun01Icon,
  Rewrite: PencilIcon,
  Stories: BookOpen01Icon,
  Insights: ChartBarLineIcon,
  Connections: Link01Icon,
  Settings: Settings01Icon,
  Family: UserGroupIcon,
};
const menus = {
  student: ['Today', 'Rewrite', 'Stories', 'Insights', 'Connections', 'Settings'],
  parent: ['Family', 'Connections', 'Settings'],
} as const;
const setup = ['welcome', 'sign-in', 'create', 'consent', 'link', 'chrome'];
const children = {
  generate: 'Stories',
  diagnostics: 'Settings',
  privacy: 'Settings',
  protection: 'Connections',
  'family-link': 'Family',
};
function readRoute(hash = location.hash) {
  const [space, path, extra] = hash.slice(1).split('/');
  const role: Role = space === 'parent' ? space : 'student';
  const nav: readonly (keyof typeof icons)[] = menus[role];
  const active = nav.find(
    (item) => item.toLowerCase() === path || children[path as keyof typeof children] === item,
  );
  const valid =
    space === role &&
    path &&
    extra === undefined &&
    (active || (setup.includes(path) && !(role === 'parent' && path === 'chrome')));
  return { role, nav, active: valid ? active : undefined, path: valid ? path : 'welcome' };
}
type Route = ReturnType<typeof readRoute>;
const url = (role: Role, path: string) => '#' + role + '/' + path.toLowerCase();
const glyph = (icon: typeof Sun01Icon, size = 21) => (
  <HugeiconsIcon icon={icon} size={size} aria-hidden />
);
function Flight() {
  return (
    <svg aria-hidden className="flight" viewBox="0 0 450 320" fill="none">
      <circle cx="237" cy="155" r="145" fill="var(--brand)" opacity=".065" />
      <circle cx="237" cy="155" r="114" stroke="var(--brand)" opacity=".22" />
      <path
        d="M8 246C110 328 213 169 128 182C44 195 112 332 253 158"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="4 9"
      />
      <path fill="var(--brand)" d="M132 117 378 50 282 226 226 175 184 203 185 146Z" />
      <path fill="white" opacity=".58" d="M132 117 378 50 185 146Z" />
      <path fill="black" opacity=".21" d="M185 146 378 50 207 158 184 203Z" />
      <path fill="black" opacity=".38" d="M207 158 226 175 184 203Z" />
      <path stroke="white" opacity=".7" strokeWidth="2" d="M282 226 207 158 378 50" />
      <path
        fill="var(--brand)"
        d="M120 53q0 17 17 17-17 0-17 17 0-17-17-17 17 0 17-17M366 190q0 12 12 12-12 0-12 12 0-12-12-12 12 0 12-12"
      />
    </svg>
  );
}
function ThemeButton() {
  const [theme] = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <GlassButton
      size="lg"
      aria-label={'Switch to ' + next + ' theme'}
      onClick={(e) => turnTheme(next, e.currentTarget)}
    >
      {glyph(theme === 'dark' ? Sun01Icon : MoonStarIcon)}
    </GlassButton>
  );
}

export default function App() {
  useEffect(warmTheme, []);
  const [raw, setRoute] = useState(() => readRoute());
  const [profile, update] = useState<Profile>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    function reset() {
      update(undefined);
      location.hash = '#student/welcome';
    }
    window.addEventListener('auris-signout', reset);
    restore()
      .then((p) => {
        if (live && p) update(p);
      })
      .catch(() => {
        if (live) toast.error('Could not restore your session. Check the Mac Hub and Keychain.');
      })
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
      window.removeEventListener('auris-signout', reset);
    };
  }, []);
  useEffect(() => {
    if (!profile) return;
    const check = () => {
      void request<Profile>('me')
        .then(update)
        .catch(() => toast.error('Session check failed. Check the Hub or sign in again.'));
    };
    const timer = window.setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [profile?.id]);
  const route =
    profile &&
    (raw.role !== profile.role || ['welcome', 'create', 'sign-in', 'consent'].includes(raw.path))
      ? readRoute(url(profile.role, menus[profile.role][0]))
      : raw;
  const [previous, remember] = useState<Route>();
  const { role, path, active, nav } = route;
  const home = nav[0]!;
  useEffect(() => {
    const update = () => {
      remember(route);
      setRoute(readRoute());
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, [raw, profile?.id]);
  useEffect(() => {
    const heading = document.querySelector('h1');
    document.title = (heading?.textContent || 'Welcome') + ' · AURIS';
    if (!document.activeElement?.closest('[role=radiogroup]'))
      heading?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [raw, profile?.id, ready]);
  const back: Record<string, string> = {
    create: 'welcome',
    'sign-in': 'welcome',
    consent: 'create',
    link: 'consent',
    chrome: 'link',
    ...children,
  };
  if (
    previous?.role === role &&
    previous.active &&
    ['diagnostics', 'privacy', 'sign-in'].includes(path)
  ) {
    back[path] = previous.path;
  }
  if (profile) back.link = 'settings';
  const label = role === 'parent' ? 'Parent' : 'Student';
  return (
    <div className="auris">
      <GlassToaster title="Notifications" side="top" className="auris-notices" />
      <header>
        <a href={url(role, 'welcome')} aria-label="AURIS welcome">
          <AurisWordmark />
        </a>
        <div className="actions">
          {profile ? (
            <a href={url(role, 'settings')}>Account</a>
          ) : (
            active && <a href={url(role, 'sign-in')}>Sign in</a>
          )}
          <ThemeButton />
        </div>
      </header>
      <div className={active ? 'workspace' : 'intro'}>
        {active && (
          <>
            <nav className="rail" aria-label={label}>
              <small>{label} space</small>
              {nav.map((item) => (
                <a
                  key={item}
                  href={url(role, item)}
                  aria-current={active === item ? 'page' : undefined}
                >
                  {glyph(icons[item])}
                  <span>{item}</span>
                </a>
              ))}
              {!profile && (
                <a href={url(role, 'welcome')}>
                  {glyph(ArrowLeft02Icon)}
                  <span>Welcome</span>
                </a>
              )}
            </nav>
            <nav className="dock" aria-label={label}>
              <GlassTabs
                size="lg"
                aria-label={label + ' pages'}
                value={active}
                onValueChange={(item) => {
                  location.hash = url(role, item);
                }}
                options={nav.map((item) => ({
                  value: item,
                  label: <span title={item}>{glyph(icons[item])}</span>,
                  'aria-label': item,
                }))}
              />
            </nav>
          </>
        )}
        <main className={path === 'welcome' ? 'welcome' : ''}>
          {path !== 'welcome' && (
            <div className="trail">
              {back[path] && <a href={url(role, back[path])}>{glyph(ArrowLeft02Icon, 17)} Back</a>}
              <small>
                {label} · {profile?.username ?? 'Signed out'}
              </small>
            </div>
          )}
          {ready ? (
            <Page
              key={role + path + (profile?.id ?? '')}
              {...route}
              home={home}
              profile={profile}
              update={update}
            />
          ) : (
            <p>Checking session…</p>
          )}
        </main>
      </div>
    </div>
  );
}

function Select({
  label,
  choices,
  value,
  change,
}: {
  label: string;
  choices: string[];
  value: string | null;
  change: (value: string | null) => void;
}) {
  return (
    <div className="field">
      <GlassSelect
        label={label}
        className="w-full"
        placeholder="Choose one"
        options={choices.map((v) => ({ label: v, value: v }))}
        value={value}
        onValueChange={change}
      />
    </div>
  );
}
function Page({
  path,
  role,
  home,
  profile,
  update,
}: Route & { home: string; profile?: Profile; update: (p: Profile) => void }) {
  const parent = role === 'parent';
  const [choice, choose] = useState<string | null>(null);
  const [draft, edit] = useState('');
  const [consent, agree] = useState(false);
  const link = (to: string, content: ReactNode, style = 'secondary') => (
    <a className={style} href={url(role, to)}>
      {content}
    </a>
  );
  const row = (to: string, icon: typeof Sun01Icon, title: string, description: string) => (
    <a className="row" href={url(role, to)}>
      {glyph(icon, 24)}
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {glyph(ArrowRight02Icon)}
    </a>
  );
  const heading = (title: string, subtitle: string) => (
    <>
      <h1 tabIndex={-1}>{title}</h1>
      <p className="lead">{subtitle}</p>
    </>
  );
  const tour = link(home, 'Explore signed out');
  const signIn = link('sign-in', 'Sign in', 'primary');
  const next = parent ? home : 'chrome';
  switch (path) {
    case 'welcome':
      return (
        <>
          <section>
            <GlassTabs
              size="lg"
              aria-label="Choose your space"
              value={role}
              onValueChange={(r) => {
                location.hash = url(r, 'welcome');
              }}
              options={[
                { value: 'student', label: 'Student' },
                { value: 'parent', label: 'Parent' },
              ]}
            />
            {parent
              ? heading(
                  'Give them room to grow.',
                  'Explore shared summaries together while keeping their conversations private.',
                )
              : heading(
                  'Find kinder words.',
                  'Take a moment before you send. Practise a rewrite or explore a story at your own pace.',
                )}
            <div className="actions">
              {link('create', 'Create local account', 'primary')}
              {link('sign-in', 'Sign in')}
            </div>
            {link(home, <>Explore signed out {glyph(ArrowRight02Icon, 18)}</>, 'inlineLink')}
          </section>
          <div className="art">
            <Flight />
            <GlassCard className="privacyNote">{glyph(LockIcon, 18)} Private by design</GlassCard>
          </div>
        </>
      );
    case 'sign-in':
    case 'create': {
      const create = path === 'create';
      const title = create ? 'Create local account' : 'Sign in';
      return (
        <>
          {heading(title, 'Your account stays on this Mac. The Hub must be running.')}
          <Login role={role} create={create} update={update} />
          <div className="actions">
            {create ? link('consent', 'Review consent') : link('create', 'Create local account')}
            {tour}
          </div>
        </>
      );
    }
    case 'consent':
      return (
        <>
          {heading(
            'Your privacy choices',
            'Review how AURIS would use your information. No consent is recorded while signed out.',
          )}
          <article>
            <h2>On your Mac</h2>
            <p>
              The local model processes text you choose to check. Private messages stay out of
              family summaries.
            </p>
            <h2>Sharing with family</h2>
            <p>
              Linking is optional. Both sides need to agree before a parent can see activity totals
              after the student opts in.
            </p>
          </article>
          <Switch size="lg" label="I’ve read these choices" checked={consent} onChange={agree} />
          <div className="actions">
            {consent ? (
              link('link', 'Review family linking', 'primary')
            ) : (
              <button disabled>Read and acknowledge first</button>
            )}
            {tour}
          </div>
        </>
      );
    case 'family-link':
    case 'link':
      if (profile)
        return (
          <>
            {heading('Manage family', 'Linking is optional. Either account can revoke a link.')}
            <FamilyPanel profile={profile} />
          </>
        );
      return (
        <>
          {heading(
            'Link your family',
            parent
              ? 'Create an invitation to share with your student. They decide whether to accept.'
              : 'Enter a parent’s invitation code and review what you want to share before linking.',
          )}
          <article>
            <button disabled>{parent ? 'Create invitation' : 'Review invitation'}</button>
            <p>Family linking needs a signed-in account and the Hub.</p>
          </article>
          {path === 'link' ? link(next, 'Skip for now', 'primary') : signIn}
        </>
      );
    case 'chrome':
    case 'protection':
      return (
        <>
          {heading(
            'Connect Chrome',
            'Optional protection for supported sites. You choose which sites can use the extension.',
          )}
          <article>
            <h2>Protection unknown</h2>
            <p>
              No verified connection or site permissions are available. Chrome setup is not
              available yet.
            </p>
            <ol>
              <li>Save and extract the extension ZIP.</li>
              <li>
                Open Chrome’s extensions page, enable Developer mode and load the unpacked folder.
              </li>
              <li>Pair with AURIS, then approve each site in Chrome.</li>
            </ol>
            <div className="actions">
              <button disabled>Add browser extension</button>
              <button disabled>Connect extension</button>
            </div>
          </article>
          {path === 'chrome'
            ? link(home, 'Skip for now', 'primary')
            : link('connections', 'Connections')}
        </>
      );
    case 'today':
      return (
        <>
          {heading('Today', 'What would you like to try?')}
          <div className="feature">
            <div>
              <h2>Pause before sending.</h2>
              <p>Write a draft in your own words. Nothing is sent from here.</p>
              {link('rewrite', 'Open Rewrite', 'primary')}
            </div>
            <Flight />
          </div>
          {row('stories', BookOpen01Icon, 'Story Library', 'Explore a different point of view.')}
          {row('connections', Shield01Icon, 'Check protection', 'Browser status is unknown.')}
        </>
      );
    case 'rewrite':
      return (
        <>
          {heading(
            'Rewrite',
            'Try writing how you feel and what you need. Your draft clears when you leave.',
          )}
          <label className="field">
            Your draft
            <textarea
              value={draft}
              onChange={(e) => edit(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              placeholder="I feel…"
            />
          </label>
          <div className="actions">
            <button disabled>Rewrite with AURIS</button>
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
          <p>Suggestions need a signed-in account and the local model.</p>
        </>
      );
    case 'stories':
      return (
        <>
          {heading(
            'Story Library',
            'Choose a situation and see how different choices might play out.',
          )}
          {link('generate', 'Plan a story', 'primary')}
          <article>
            <h2>Saved stories</h2>
            <p>The story library is unavailable.</p>
          </article>
        </>
      );
    case 'generate':
      return (
        <>
          {heading(
            'Plan a story',
            'Choose a theme for a fictional story. Your grade will guide the reading level.',
          )}
          <Select
            label="Theme"
            choices={['Joining a group', 'Making amends', 'Speaking up']}
            value={choice}
            change={choose}
          />
          <GlassActionButton
            size="lg"
            disabled={!services || !choice}
            onAction={() => {
              if (!services || !choice) throw new Error('Unavailable');
              return services.generate(choice);
            }}
            pendingLabel="Writing…"
            errorLabel="Try again"
            sweep
          >
            Generate story
          </GlassActionButton>
          <p>Generation needs a signed-in account and the local model.</p>
        </>
      );
    case 'insights':
      return (
        <>
          {heading('Insights', 'Your activity over time, without a transcript of your messages.')}
          <article>
            <h2>Weekly patterns</h2>
            <p>Activity trends are unavailable.</p>
          </article>
          {link('privacy', 'Review privacy')}
        </>
      );
    case 'family':
      return (
        <>
          {heading(
            'Family Space',
            'Talk through patterns together. Shared summaries leave out private conversations.',
          )}
          {profile ? (
            <FamilyPanel profile={profile} />
          ) : (
            <article>
              <h2>Shared activity</h2>
              <p>Sign in to view summaries from students who agree to share.</p>
            </article>
          )}
          {!profile &&
            row('family-link', UserGroupIcon, 'Link a student', 'Learn how invitations work.')}
          {row('connections', Link01Icon, 'Connections', 'Review status availability.')}
        </>
      );
    case 'connections':
      return (
        <>
          {heading('Connections', 'Device status is unavailable.')}
          {parent ? (
            <article>
              <h2>Protection status unknown</h2>
              <p>
                Viewing a student’s status requires a family link and permission. A missing signal
                doesn’t tell you why.
              </p>
            </article>
          ) : (
            row(
              'protection',
              Shield01Icon,
              'Chrome protection',
              'Unknown · Review setup and permissions',
            )
          )}
          {row(
            'diagnostics',
            ComputerIcon,
            'Diagnostics',
            'Check this display and review Hub availability.',
          )}
        </>
      );
    case 'settings':
      return (
        <>
          {heading('Settings', 'Appearance preferences apply on this device.')}
          {profile && <Account profile={profile} update={update} />}
          <Appearance />
          {row('privacy', LockIcon, 'Privacy', 'Local processing and family sharing')}
          {row('diagnostics', ComputerIcon, 'Diagnostics', 'Display and service availability')}
        </>
      );
    case 'privacy':
      if (profile)
        return (
          <>
            {heading('Privacy', 'Activity and sharing controls are in your account settings.')}
            {link('settings', 'Account settings')}
            {link('link', 'Manage family')}
          </>
        );
      return (
        <>
          {heading(
            'Privacy',
            'While signed out, drafts stay in this screen and your theme is stored on this device.',
          )}
          <article>
            <h2>Family sharing</h2>
            <p>
              Sharing controls require a signed-in account. Family summaries exclude message text,
              recipient names and browsing history.
            </p>
            <button disabled>Manage sharing</button>
          </article>
          <GlassPopover>
            <GlassPopoverTrigger className="min-h-11">What stays local?</GlassPopoverTrigger>
            <GlassPopoverContent>
              <GlassPopoverTitle>On your Mac</GlassPopoverTitle>
              <GlassPopoverDescription>
                Rewrites and stories require the local model. There’s no cloud fallback.
              </GlassPopoverDescription>
              <GlassPopoverClose className="min-h-11">Got it</GlassPopoverClose>
            </GlassPopoverContent>
          </GlassPopover>
        </>
      );
    case 'diagnostics':
      return (
        <>
          {heading('Diagnostics', 'Extension and model status are unknown.')}
          <Diagnostics />
        </>
      );
  }
}
function Appearance() {
  const [theme] = useTheme();
  return (
    <Switch
      size="lg"
      checked={theme === 'dark'}
      label="Dark mode"
      onChange={(checked) =>
        turnTheme(
          checked ? 'dark' : 'light',
          document.querySelector('[role=switch]') as HTMLElement,
        )
      }
    />
  );
}
function Diagnostics() {
  const [result, set] = useState<Awaited<ReturnType<typeof inspectDisplay>>>();
  const [failed, fail] = useState(false);
  return (
    <>
      <GlassActionButton
        size="lg"
        pendingLabel="Checking…"
        successLabel="Checked"
        resetAfter={1500}
        errorLabel="Retry check"
        onAction={async () => {
          fail(false);
          set(undefined);
          set(await inspectDisplay());
        }}
        onActionError={() => fail(true)}
      >
        Check display
      </GlassActionButton>
      {failed && <p role="alert">Display check failed. Try again.</p>}
      <div aria-live="polite">
        {result && (
          <dl>
            {Object.entries(result).map(([key, value]) => (
              <div key={key}>
                <dt>{key === 'webgl' ? 'WebGL 2' : key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </>
  );
}
