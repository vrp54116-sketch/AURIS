import { ChromePanel } from './ChromePanel';
import { Platforms } from './Platforms';
import { HubPanel, LoginHub } from './HubPanel';
import { PhonePanel } from './PhonePanel';
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import type { ModelStatus } from '@auris/contracts';
import { Readiness, Rewrite } from './Rewrite';
import { StoriesLibrary } from './Stories';
import type { ActiveStorySession } from './StoryReader';
import { Account, FamilyPanel, Login } from './Account';
import { GuardianSpace, StudentInsights } from './Insights';
import { restore, request, type Profile, type StoryTheme } from './hub';
import {
  AurisArt,
  AurisWordmark,
  LAUNCH_MS,
  LAUNCH_STATIC_MS,
  LaunchLogo,
  ModelReadinessMark,
  GlassButton,
  GlassTabs,
  GlassCard,
  GlassPopover,
  GlassPopoverTrigger,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverDescription,
  GlassPopoverClose,
  GlassActionButton,
  GlassToaster,
  toast,
  AurisSwitch,
  modelStatusLabel,
  useReducedMotion,
  useTheme,
  warmTheme,
  turnTheme,
} from '@auris/ui';
import { inspectDisplay, type Role } from './services';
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
  // Same recognisable plane geometry; Signature facet tones only
  // (Glacier highlight / Electric main / Deep keel). Halo comes from CSS.
  return (
    <svg aria-hidden className="flight" viewBox="0 0 450 320" fill="none">
      <circle cx="237" cy="155" r="145" fill="var(--sig-electric, #3291ff)" opacity=".07" />
      <circle cx="237" cy="155" r="114" stroke="var(--sig-electric, #3291ff)" opacity=".22" />
      <path
        d="M8 246C110 328 213 169 128 182C44 195 112 332 253 158"
        stroke="var(--sig-electric, #3291ff)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="4 9"
      />
      {/* One-shot drawn trail over the dotted path; settles, never loops. */}
      <path
        className="flight-draw"
        d="M8 246C110 328 213 169 128 182C44 195 112 332 253 158"
        stroke="var(--sig-glacier, #aecfff)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".55"
        pathLength={100}
        fill="none"
      />
      <g className="flight-plane">
        <path fill="var(--sig-electric, #3291ff)" d="M132 117 378 50 282 226 226 175 184 203 185 146Z" />
        <path fill="var(--sig-glacier, #aecfff)" opacity=".92" d="M132 117 378 50 185 146Z" />
        <path fill="var(--sig-deep, #145fd0)" opacity=".55" d="M185 146 378 50 207 158 184 203Z" />
        <path fill="var(--sig-deep, #145fd0)" opacity=".8" d="M207 158 226 175 184 203Z" />
        <path stroke="white" opacity=".8" strokeWidth="2" d="M282 226 207 158 378 50" />
      </g>
      <path
        fill="var(--sig-electric, #3291ff)"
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

/**
 * Live model readiness for the launch splash. Polls the authenticated Hub
 * `model` route only for a signed-in student (the route's real audience);
 * signed-out launches show the resting mark with no invented state.
 */
function useLaunchModelStatus(enabled: boolean) {
  const [status, setStatus] = useState<ModelStatus>();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    let timer = 0;
    async function poll() {
      const next = await request<ModelStatus>('model').catch(
        (e: Error): ModelStatus => ({ state: 'offline', reason: e.message, version: '' }),
      );
      if (!live) return;
      setStatus(next);
      timer = window.setTimeout(
        () => void poll(),
        next.state === 'ready' || next.reason ? 5000 : 1000,
      );
    }
    void poll();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [enabled]);
  return status;
}

function LaunchSplash({
  reduced,
  modelState,
  modelReason,
  onDismiss,
}: {
  reduced: boolean;
  modelState: Parameters<typeof ModelReadinessMark>[0]['state'];
  modelReason?: string;
  onDismiss: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const dismissedRef = useRef(false);
  const leaveTimerRef = useRef(0);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const dismiss = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => onDismissRef.current(), reduced ? 0 : 240);
  };
  useEffect(() => {
    const timer = window.setTimeout(dismiss, reduced ? LAUNCH_STATIC_MS : LAUNCH_MS);
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', ' ', 'Escape'].includes(e.key)) dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(leaveTimerRef.current);
      window.removeEventListener('keydown', onKey);
    };
  }, [reduced]);
  return (
    <div
      data-testid="auris-splash"
      className={`auris-splash${leaving ? ' is-leaving' : ''}`}
      role="presentation"
      onClick={dismiss}
    >
      <LaunchLogo reduced={reduced} />
      <div className="auris-splash-readiness">
        <ModelReadinessMark state={modelState} size={44} />
        <span>
          {modelStatusLabel(modelState)}
          {modelReason && modelState !== 'ready' ? ` · ${modelReason}` : ''}
        </span>
      </div>
    </div>
  );
}

export default function App() {
  useEffect(warmTheme, []);
  const [raw, setRoute] = useState(() => readRoute());
  const [profile, update] = useState<Profile>();
  const [ready, setReady] = useState(false);
  const [activeStory, setActiveStory] = useState<ActiveStorySession>();
  const [preferredTheme, setPreferredTheme] = useState<StoryTheme | null>(null);
  const [readerFontSize, setReaderFontSize] = useState<number>(18);
  const reducedMotion = useReducedMotion();
  const [splashGone, setSplashGone] = useState(false);
  const [chromeReady, setChromeReady] = useState(() => reducedMotion);
  useEffect(() => {
    if (chromeReady) return;
    const timer = window.setTimeout(() => setChromeReady(true), 620);
    return () => window.clearTimeout(timer);
  }, [chromeReady]);
  const launchModel = useLaunchModelStatus(profile?.role === 'student');
  useEffect(() => {
    if (profile?.reader_font_size) {
      setReaderFontSize(profile.reader_font_size);
    }
  }, [profile?.id, profile?.reader_font_size]);
  const updateFontSize = (next: number) => {
    setReaderFontSize(next);
    if (profile?.role === 'student') {
      void request<Profile>('stories/preferences', 'PUT', { font_size: next })
        .then(update)
        .catch(() => {});
    }
  };
  useEffect(() => {
    let live = true;
    function reset() {
      update(undefined);
      setActiveStory(undefined);
      setPreferredTheme(null);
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
    if (!chromeReady) return;
    const heading = document.querySelector('h1');
    document.title = (heading?.textContent || 'Welcome') + ' · AURIS';
    if (!document.activeElement?.closest('[role=radiogroup]'))
      heading?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [raw, profile?.id, ready, chromeReady]);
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
      {!splashGone && (
        <LaunchSplash
          reduced={reducedMotion}
          modelState={profile?.role === 'student' ? (launchModel?.state ?? 'checking') : 'idle'}
          modelReason={launchModel?.reason}
          onDismiss={() => {
            setChromeReady(true);
            setSplashGone(true);
          }}
        />
      )}
      <GlassToaster title="Notifications" side="top" align="center" className="auris-notices" />
      {chromeReady && (
        <>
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
        <main
          key={role + path + (profile?.id ?? '')}
          className={`auris-page-enter${path === 'welcome' ? ' welcome' : ''}`}
        >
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
              activeStory={activeStory}
              onSetActiveStory={setActiveStory}
              readerFontSize={readerFontSize}
              onFontSizeChange={updateFontSize}
              preferredTheme={preferredTheme}
              onSelectStoryTheme={(t) => {
                setPreferredTheme(t);
                location.hash = '#student/stories';
              }}
              onClearPreferredTheme={() => setPreferredTheme(null)}
            />
          ) : (
            <p>Checking session…</p>
          )}
        </main>
      </div>
        </>
      )}
    </div>
  );
}

function Page({
  path,
  role,
  home,
  profile,
  update,
  activeStory,
  onSetActiveStory,
  readerFontSize,
  onFontSizeChange,
  preferredTheme,
  onSelectStoryTheme,
  onClearPreferredTheme,
}: Route & {
  home: string;
  profile?: Profile;
  update: (p: Profile) => void;
  activeStory?: ActiveStorySession;
  onSetActiveStory: (
    next:
      | ActiveStorySession
      | undefined
      | ((prev: ActiveStorySession | undefined) => ActiveStorySession | undefined),
  ) => void;
  readerFontSize: number;
  onFontSizeChange: (next: number) => void;
  preferredTheme: StoryTheme | null;
  onSelectStoryTheme: (theme: StoryTheme) => void;
  onClearPreferredTheme: () => void;
}) {
  const parent = role === 'parent';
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
          {heading(title, 'Your account stays on the Mac. You can sign in while the model loads.')}
          <LoginHub />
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
          <AurisSwitch size="lg" label="I’ve read these choices" checked={consent} onChange={agree} />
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
            'Optional desktop Chrome safety features. AURIS works on its own without an extension.',
          )}
          {role === 'student' ? (
            <ChromePanel
              key={profile?.id ?? 'signed-out'}
              signedIn={profile?.role === 'student'}
              onboarding={path === 'chrome'}
              onContinueWithout={() => {
                toast.info(
                  'Continuing without extension — Rewrite, Stories, and Insights work independently.',
                );
                location.hash = url(role, home);
              }}
            />
          ) : (
            <article>
              <h2>Student sign-in required</h2>
              <p>Only students can pair desktop Chrome. Check access in the Bridge popup.</p>
              {!profile && signIn}
            </article>
          )}
          {path !== 'chrome' && link('connections', 'Connections')}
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
          <div className="auris-today-grid">
            {row('stories', BookOpen01Icon, 'Story Library', 'Explore a different point of view.')}
            {row(
              'connections',
              Shield01Icon,
              'Check protection',
              'Review desktop Chrome or continue without an extension.',
            )}
          </div>
        </>
      );
    case 'rewrite':
      return (
        <>
          {heading(
            'Rewrite',
            'Try writing how you feel and what you need. Your draft clears when you leave.',
          )}
          <Rewrite signedIn={!!profile} />
        </>
      );
    case 'stories':
    case 'generate':
      return (
        <>
          {heading(
            'Stories',
            'Interactive fiction to explore different choices — educational support, never judgement. Nothing is saved until you choose to save it.',
          )}
          {profile?.role === 'student' ? (
            <StoriesLibrary
              signedIn={!!profile}
              grade={profile.grade}
              fontSize={readerFontSize}
              onFontSizeChange={onFontSizeChange}
              activeSession={activeStory}
              onSetActiveSession={onSetActiveStory}
              preferredTheme={preferredTheme}
              onClearPreferredTheme={onClearPreferredTheme}
            />
          ) : (
            <article className="auris-empty">
              <AurisArt kind="stories" />
              <h2>Sign in as a student</h2>
              <p>Stories are private to the student account on this Mac. Sign in to create and read them.</p>
              {!profile && signIn}
            </article>
          )}
        </>
      );
    case 'insights':
      return (
        <>
          {heading('Insights', 'Your activity over time, without a transcript of your messages.')}
          {profile?.role === 'student' ? (
            <StudentInsights
              recording={profile.recording}
              onOpenRecommendedStory={onSelectStoryTheme}
            />
          ) : (
            <article className="auris-empty">
              <AurisArt kind="insights" />
              <h2>Sign in as a student</h2>
              <p>Your own recorded totals appear here once you sign in with recording on.</p>
              {!profile && signIn}
            </article>
          )}
          {link('privacy', 'Review privacy')}
        </>
      );
    case 'family':
      return (
        <>
          {heading(
            'Family Space',
            'Shared learning progress and communication patterns, with private conversations kept out.',
          )}
          {profile?.role === 'parent' ? (
            <>
              <GuardianSpace />
              <details className="auris-family-manage" open>
                <summary>Manage family links &amp; invitations</summary>
                <div className="auris-family-manage-body">
                  <FamilyPanel profile={profile} />
                </div>
              </details>
            </>
          ) : profile ? (
            <FamilyPanel profile={profile} />
          ) : (
            <article className="auris-empty">
              <AurisArt kind="family" />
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
          {heading(
            'Connections',
            profile?.role === 'student'
              ? 'Manage desktop Chrome, browser permissions, and local Hub diagnostics.'
              : 'Device status is unavailable.',
          )}
          <div className="auris-today-grid">
            {parent ? (
              <article className="auris-empty">
                <AurisArt kind="connections" />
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
                'Review connection and site permissions',
              )
            )}
            {row(
              'diagnostics',
              ComputerIcon,
              'Diagnostics',
              'Check this display and review Hub availability.',
            )}
          </div>
          <Platforms />
          <PhonePanel />
        </>
      );
    case 'settings':
      return (
        <>
          {heading('Settings', 'Appearance preferences apply on this device.')}
          {profile && <Account profile={profile} update={update} />}
          <article className="auris-appearance-card">
            <div className="auris-device-head">
              <div>
                <h2>Appearance</h2>
                <p>Switch between porcelain light mode and carbon dark mode with Liquid Glass Sweep.</p>
              </div>
              <Appearance />
            </div>
          </article>
          <div className="auris-today-grid">
            {profile?.role === 'student' &&
              row(
                'chrome',
                Link01Icon,
                'Desktop Chrome setup',
                'Optional extension onboarding, permissions, and standalone mode.',
              )}
            {row('privacy', LockIcon, 'Privacy', 'Local processing and family sharing')}
            {row('diagnostics', ComputerIcon, 'Diagnostics', 'Display and service availability')}
          </div>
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
          {heading('Diagnostics', 'Review desktop Chrome in Connections.')}
          {profile?.role === 'student' && <Readiness />}
          <HubPanel />
          <Diagnostics />
        </>
      );
  }
}
function Appearance() {
  const [theme] = useTheme();
  const wrapRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrapRef}>
      <AurisSwitch
        size="lg"
        checked={theme === 'dark'}
        label="Dark mode"
        onChange={(checked) => {
          const target = wrapRef.current?.querySelector('[role=switch]') ?? wrapRef.current;
          if (target) turnTheme(checked ? 'dark' : 'light', target);
        }}
      />
    </div>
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
