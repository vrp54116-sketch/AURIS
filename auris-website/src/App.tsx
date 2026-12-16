import { Suspense, lazy } from 'react';
import { GlassStyles } from '@/components/liquid-glass';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useCurrentRoute } from '@/router';
import { ExperiencePage } from '@/routes/ExperiencePage';
import { DownloadRoute } from '@/routes/DownloadRoute';
import { DetailsRoute } from '@/routes/DetailsRoute';
import { CreditsRoute } from '@/routes/CreditsRoute';

const MaterialLab = import.meta.env.DEV
  ? lazy(() => import('@/labs/MaterialLab'))
  : null;
const MotionLab = import.meta.env.DEV
  ? lazy(() => import('@/labs/MotionLab'))
  : null;

export default function App() {
  const route = useCurrentRoute();

  return (
    <ErrorBoundary>
      <GlassStyles />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      {route === '/' && <ExperiencePage isPresentMode={false} />}
      {route === '/present' && <ExperiencePage isPresentMode />}
      {route === '/download' && <DownloadRoute />}
      {route === '/details' && <DetailsRoute />}
      {route === '/credits' && <CreditsRoute />}

      {import.meta.env.DEV && route === '/__lab/material' && MaterialLab && (
        <Suspense fallback={<div className="p-6 text-sm">Loading Material Lab…</div>}>
          <MaterialLab />
        </Suspense>
      )}
      {import.meta.env.DEV && route === '/__lab/motion' && MotionLab && (
        <Suspense fallback={<div className="p-6 text-sm">Loading Motion Lab…</div>}>
          <MotionLab />
        </Suspense>
      )}
      {route === '/404' && (
        <main id="main-content" className="min-h-dvh bg-[#08090B] text-[#F4F4F5] flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <p className="font-mono text-xs text-[#4E8FF7]">404</p>
            <h1 className="font-display text-3xl">Chamber not found</h1>
            <a className="inline-block underline text-sm text-[#AECFFF]" href="/">
              Return to Observatory
            </a>
          </div>
        </main>
      )}
    </ErrorBoundary>
  );
}
