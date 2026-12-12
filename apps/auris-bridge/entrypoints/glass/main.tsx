import React from 'react';
import { createRoot } from 'react-dom/client';
import { GlassCard } from '@auris/ui/liquid-glass';

// Keep all renderer globals and document listeners inside a disposable,
// non-interactive frame. No page content or message data crosses this boundary.
createRoot(document.getElementById('surface')!).render(
  <GlassCard material="tinted" className="surface" />,
);
