// Shared typed contracts (@auris/contracts) — Stage 01 preparation placeholder.
// Real API contracts are defined in Stage 04 (local hub). Only the health
// contract used by the Stage 01 backend/shell smoke checks exists so far.
export interface HealthResponse {
  status: 'ok';
  service: string;
  stage: string;
}
export const AURIS_CONTRACTS_STAGE = '01-prep';
