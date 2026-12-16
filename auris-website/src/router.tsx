import { useEffect, useState, type ReactNode, type Ref } from 'react';

export type PublicRoute = '/' | '/present' | '/download' | '/details' | '/credits';
export type DevLabRoute = '/__lab/material' | '/__lab/motion';
export type AppRoute = PublicRoute | DevLabRoute | '/404';

export function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (
    clean === '/' ||
    clean === '/present' ||
    clean === '/download' ||
    clean === '/details' ||
    clean === '/credits'
  ) {
    return clean;
  }
  if (import.meta.env.DEV && (clean === '/__lab/material' || clean === '/__lab/motion')) {
    return clean;
  }
  return '/404';
}

export function navigateTo(path: PublicRoute | DevLabRoute): void {
  if (window.location.pathname === path) return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function useCurrentRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window === 'undefined' ? '/' : normalizeRoute(window.location.pathname),
  );

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return route;
}

export function RouteLink({
  to,
  children,
  className = '',
  ariaLabel,
  onClick,
  ref,
  ...rest
}: {
  to: PublicRoute | DevLabRoute;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  onClick?: () => void;
  ref?: Ref<HTMLAnchorElement>;
  [key: string]: unknown;
}) {
  return (
    <a
      ref={ref}
      href={to}
      aria-label={ariaLabel}
      className={className}
      {...rest}
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }
        event.preventDefault();
        navigateTo(to);
        onClick?.();
      }}
    >
      {children}
    </a>
  );
}
