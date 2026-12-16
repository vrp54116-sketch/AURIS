import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AURIS UI boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="min-h-dvh bg-[#08090B] text-[#F4F4F5] flex items-center justify-center p-6">
            <div className="max-w-lg rounded-2xl border border-white/15 bg-[#15171C] p-6 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[#4E8FF7]">
                Static Observatory Fallback
              </p>
              <h1 className="font-display text-2xl">Interactive view interrupted</h1>
              <p className="text-sm text-[#A8B0BD]">
                All product documentation and installer links remain available via{' '}
                <a className="underline text-[#F4F4F5]" href="/details">/details</a> and{' '}
                <a className="underline text-[#F4F4F5]" href="/download">/download</a>.
              </p>
            </div>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
