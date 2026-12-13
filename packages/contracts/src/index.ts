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

// Stage 10 Stories: student-approved, locally generated educational stories.
export type StoryTheme =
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
export type StoryLanguage = 'en' | 'hi';
export type StoryChoice = { id: string; text: string; consequence: string };
export type StoryScene = { text: string; choices: StoryChoice[] };
export type Story = {
  title: string;
  introduction: string;
  scenes: StoryScene[];
  reflection: string;
  next_step: string;
  theme: StoryTheme;
  language: StoryLanguage;
};
export type StorySuggest = {
  recording: boolean;
  suggested: StoryTheme | null;
  explanation: string;
  counts: Record<string, number>;
  week_start: string;
  threshold: number;
};
export type StoryMeta = {
  id: string;
  title: string;
  theme: StoryTheme;
  language: StoryLanguage;
  approved_at: string;
  completed: boolean;
  chapter: number;
  choices_made: number;
};
export type StoryDetail = {
  story: Story;
  chapter: number;
  choices: { id: string; consequence_shown: boolean }[];
  completed: boolean;
};
export type LessonCompletion = {
  student_grade: '6' | '7' | '8' | null;
  completed: number;
  approved: number;
  period: string;
  note: string;
};
