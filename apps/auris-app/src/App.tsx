import { AURIS_CONTRACTS_STAGE } from '@auris/contracts';
import { AURIS_UI_STAGE } from '@auris/ui';

// Stage 01 preparation shell only. This is NOT the competition UI:
// no account, AI, extension, or story features exist yet (Stages 02-15).
// Nothing here claims a capability that has not been built and tested.
export default function App() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>AURIS</h1>
      <p>Stage 01 preparation workspace — development environment only.</p>
      <p>
        Contracts: {AURIS_CONTRACTS_STAGE} · UI package: {AURIS_UI_STAGE} ·
        Liquid Glass design system lands in Stage 02.
      </p>
      <p>Competition implementation awaits organiser clarification (see docs/COMPLIANCE.md).</p>
      <button type="button" disabled title="Not yet implemented — see docs/TASKS.md">
        Features unavailable in Stage 01 preparation shell
      </button>
    </main>
  );
}
