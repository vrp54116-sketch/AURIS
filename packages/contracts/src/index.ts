// Shared @auris/contracts types. Hub wire validation lives in backend/app/contracts.py.
export interface HealthResponse {
  status: 'ok';
  service: string;
  stage: string;
}
export const AURIS_CONTRACTS_STAGE = '01-prep';

export type ModelStatus = {
  state: 'checking' | 'starting' | 'verifying' | 'registering' | 'loading' | 'ready' | 'error' | 'offline' | 'timeout';
  reason: string;
  version: string;
};
export type Analysis = {
  category: 'safe' | 'insult' | 'exclusion' | 'harassment' | 'threat' | 'distress' | 'uncertain';
  uncertain: boolean;
  direction: 'incoming' | 'outgoing';
  explanation: string;
  alternative: string | null;
  action: 'review' | 'pause' | 'seek_support' | 'consider_edit';
};

export type BridgeState =
  | 'pending'
  | 'unknown'
  | 'connected'
  | 'paused'
  | 'incompatible';

export type BridgeDevice = {
  id: string;
  match: string | null;
  state: BridgeState;
  paired: boolean;
  seen: string | null;
  version: string | null;
  expected_version: string;
  discord: boolean;
  desired_paused: boolean;
  desired_lab: boolean;
  granted_lab: boolean;
  recording: boolean;
};

export type BridgeInvitation = { code: string; id: string; expires?: string };

export type ChromeDetection = {
  status: 'detected' | 'not_found' | 'error' | 'unsupported_os' | 'manual';
  browser_name: string;
  version: string | null;
  app_path: string | null;
  method: string;
  reason: string;
};

export type BridgeEnvironment = {
  os: string;
  bridge_version: string;
  extension_id: string;
  chrome: ChromeDetection;
  other_browsers: { name: string; status: 'untested' | 'unavailable'; reason: string }[];
  mobile_chrome: { status: 'unavailable'; reason: string };
};

export type BridgeHistoryEntry = {
  id: string;
  device_id: string | null;
  at: string;
  event_type: string;
  detail: string;
};

export type GuardianVisibility = {
  linked_count: number;
  sharing_count: number;
  recording: boolean;
  shared_fields: string[];
  never_shared: string[];
};

export type BridgeHistoryResponse = {
  history: BridgeHistoryEntry[];
  guardian_visibility: GuardianVisibility;
};

export type BridgeArchiveManifest = {
  filename: string;
  version: string;
  extensionId: string;
  sha256: string;
  bytes: number;
  files: number;
  commit: string;
  dirty: boolean;
  manifestRoot: boolean;
};

// AURIS 2.0 Stories: student-approved, locally generated educational stories.
export type PrimaryStoryTheme =
  | 'managing frustration'
  | 'friendship and trust'
  | 'handling disagreements'
  | 'understanding different perspectives'
  | 'social exclusion'
  | 'digital responsibility'
  | 'respectful communication'
  | 'online peer pressure';

export type LegacyStoryTheme =
  | 'respectful disagreement'
  | 'empathy'
  | 'healthy boundaries'
  | 'handling teasing'
  | 'asking for help'
  | 'checking before forwarding'
  | 'joining a group'
  | 'speaking up kindly'
  | 'making amends'
  | 'including others';

export type StoryTheme = PrimaryStoryTheme | LegacyStoryTheme;
export type StoryLanguage = 'en' | 'hi';

export type StoryCharacter = { name: string; role: string; motive: string };
export type StoryPlan = {
  title: string;
  setting: string;
  characters: StoryCharacter[];
  central_conflict: string;
};
export type StoryChoice = {
  id: string;
  text: string;
  consequence: string;
  next_node_id?: string | null;
};
export type StoryScene = { text: string; choices: StoryChoice[] };
export type StoryNode = {
  id: string;
  chapter: number;
  heading: string;
  paragraphs: string[];
  choices: StoryChoice[];
  consequence_summary?: string | null;
  ending?: string | null;
  reflection_prompt?: string | null;
  next_step?: string | null;
  parent_choice_id?: string | null;
};
export type Story = {
  version?: 1 | 2;
  title: string;
  theme: StoryTheme;
  language: StoryLanguage;
  grade?: '6' | '7' | '8';
  cover_seed?: string;
  introduction: string;
  scenes: StoryScene[];
  reflection: string;
  next_step: string;
  plan?: StoryPlan | null;
  opening_paragraphs?: string[];
  nodes?: Record<string, StoryNode>;
  root_node_id?: string;
};
export type StorySuggest = {
  recording: boolean;
  suggested: StoryTheme | null;
  mode?: 'personalised' | 'starter';
  is_starter?: boolean;
  evidence_sufficient?: boolean;
  explanation: string;
  reasons?: string[];
  counts: Record<string, number>;
  completed_themes?: string[];
  week_start: string;
  threshold: number;
};
export type StoryMeta = {
  id: string;
  title: string;
  theme: StoryTheme;
  language: StoryLanguage;
  approved_at: string;
  updated_at?: string | null;
  completed: boolean;
  chapter: number;
  choices_made: number;
  reading_pct?: number;
  cover_seed?: string;
  version?: number;
};
export type StoryDetail = {
  story: Story;
  chapter: number;
  choices: { id: string; consequence_shown: boolean; node_id?: string | null }[];
  active_path?: string[];
  reading_pct?: number;
  completed: boolean;
};
export type LessonCompletion = {
  student_grade: '6' | '7' | '8' | null;
  completed: number;
  approved: number;
  period: string;
  note: string;
};
