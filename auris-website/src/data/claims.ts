export type ClaimStatus = 'verified' | 'intended' | 'unverified' | 'unsupported';

export interface ProductClaim {
  id: string;
  claim: string;
  status: ClaimStatus;
  evidence: string;
  checkedAt: string;
  publicCopy: string;
}

export const PRODUCT_CLAIMS: ProductClaim[] = [
  {
    id: 'local-mac-hub',
    claim: 'Local-first Mac Hub with loopback Ollama/Qwen inference',
    status: 'verified',
    evidence: 'FINAL_REPORT.md §§2–4: AURIS-2.0-macOS.dmg auto-started auris-hub sidecar (schema v10) and warmed auris-qwen on loopback.',
    checkedAt: '2026-12-15',
    publicCopy: 'Runs locally on Apple Silicon Macs with user-installed Ollama and auris-qwen on loopback.',
  },
  {
    id: 'multilingual-rewrite',
    claim: 'Context-aware tone detection & constructive rewrite (EN/HI/Hinglish/GU)',
    status: 'unverified',
    evidence: 'EVALUATION.md & FINAL_REPORT.md §5: 76/100 exact in synthetic 100-row suite; 1 Gujarati FP in 20-case run; human review pending.',
    checkedAt: '2026-12-15',
    publicCopy: 'Demonstrates local analysis & rewrite concepts with measured synthetic quality gaps; website interactive demos are deterministic illustrations, not live AI.',
  },
  {
    id: 'chrome-bridge-lab',
    claim: 'Chrome MV3 pairing, pause/revoke & first-party Chat Lab Replace',
    status: 'verified',
    evidence: 'FINAL_REPORT.md §§2–3 & PLATFORM_SUPPORT.md §2: verified in Playwright Chromium with zero auto-send and explicit user-gesture permission gating.',
    checkedAt: '2026-12-15',
    publicCopy: 'Verified end-to-end on the first-party synthetic Chat Lab in desktop Chrome via Developer mode Load unpacked.',
  },
  {
    id: 'third-party-chat-adapters',
    claim: 'WhatsApp Web, Discord Web & Instagram Direct outgoing draft adapters',
    status: 'unverified',
    evidence: 'PLATFORM_SUPPORT.md §2: passed synthetic DOM fixture tests only; unverified on live accounts; Chrome optional host prompt requires visible user click.',
    checkedAt: '2026-12-15',
    publicCopy: 'Tested against synthetic DOM fixtures only; unverified on live WhatsApp, Discord, or Instagram accounts.',
  },
  {
    id: 'unsupported-sites-browsers',
    claim: 'Telegram Web, Messenger, Reddit, Gmail, Google Chat & non-Chrome browsers',
    status: 'unsupported',
    evidence: 'PLATFORM_SUPPORT.md §§1–2: discovery labels only or untargeted; zero native surveillance.',
    checkedAt: '2026-12-15',
    publicCopy: 'Unsupported: no messaging adapters exist for Telegram, Messenger, Reddit, Gmail, Google Chat, Safari, Firefox, Edge, Arc, or Brave.',
  },
  {
    id: 'insights-stories-family',
    claim: 'Aggregated Insights, local Stories & opt-in Family Space',
    status: 'verified',
    evidence: 'FINAL_REPORT.md §§2,6 & PRIVACY.md: deterministic counts, 30-day retention, <5 suppression, zero raw transcripts, EN stories verified (HI experimental).',
    checkedAt: '2026-12-15',
    publicCopy: 'Tracks aggregate consented events without storing private message logs; English story generation verified locally while Hindi pacing remains experimental.',
  },
  {
    id: 'android-companion',
    claim: 'Android companion client paired over same-LAN TLS-pinned HTTPS',
    status: 'unverified',
    evidence: 'FINAL_REPORT.md §§1,4,9: APK compiled and static-verified (v2/v3 signing, usesCleartextTraffic=false), but 0 devices/emulators tested at runtime.',
    checkedAt: '2026-12-15',
    publicCopy: 'Android APK (manual/share-to-AURIS only; requires Mac Hub on the same LAN) is built and static-verified, awaiting physical device testing.',
  },
  {
    id: 'competition-status',
    claim: 'Techfest SparkX competition eligibility & organiser approval',
    status: 'intended',
    evidence: 'docs/COMPLIANCE.md: SOFTWARE_DEVELOPMENT is owner-authorised (D-013); COMPETITION_ELIGIBILITY remains PENDING ORGANISER CLARIFICATION.',
    checkedAt: '2026-12-15',
    publicCopy: 'Independent software-development presentation; SparkX competition eligibility remains pending official organiser clarification.',
  },
];

export interface PlatformSupportRow {
  surface: string;
  tier: string;
  status: ClaimStatus;
  detail: string;
}

export const PLATFORM_MATRIX: PlatformSupportRow[] = [
  {
    surface: 'macOS Apple Silicon (arm64)',
    tier: 'Desktop Hub + UI',
    status: 'verified',
    detail: 'DMG verified cleanly locally; ad-hoc signed only (not Apple notarised). Intel x86_64 unsupported.',
  },
  {
    surface: 'First-party Chat Lab (Chrome MV3)',
    tier: 'Synthetic Lab',
    status: 'verified',
    detail: 'Outgoing Replace + Undo + opt-in Incoming Shield verified in Playwright Chromium.',
  },
  {
    surface: 'WhatsApp Web / Discord Web / Instagram Direct',
    tier: 'Desktop Chrome MV3',
    status: 'unverified',
    detail: 'Outgoing draft adapters passed synthetic DOM tests only; unverified on live accounts. No incoming shield.',
  },
  {
    surface: 'Android (arm64-v8a, Share-to-AURIS)',
    tier: 'Same-LAN Client',
    status: 'unverified',
    detail: 'APK static-verified & TLS test harness passed; NOT runtime-tested on phone or emulator. Requires Mac Hub on LAN.',
  },
  {
    surface: 'Telegram, Messenger, Reddit, Gmail, Google Chat & Safari/Firefox',
    tier: 'Discovery / Untargeted',
    status: 'unsupported',
    detail: 'Discovery labels only or unsupported by design. Zero silent native surveillance.',
  },
];
