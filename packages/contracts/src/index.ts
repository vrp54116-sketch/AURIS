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

export type BridgeDevice = {
  id: string;
  match: string | null;
  state: 'pending' | 'unknown' | 'connected' | 'paused';
  seen: string | null;
  version: string | null;
  discord: boolean;
};
export type BridgeInvitation = { code: string; id: string };
