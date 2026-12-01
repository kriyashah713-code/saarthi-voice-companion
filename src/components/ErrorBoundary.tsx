import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('[SAARTHI UI ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--saarthi-bg)] text-[var(--saarthi-text)]">
          <div className="max-w-lg w-full bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] rounded-3xl p-8 text-center space-y-5">
            <h1 className="text-2xl font-bold font-display">SAARTHI</h1>
            <p className="text-xl leading-relaxed text-[var(--saarthi-text-muted)]">
              Aa service currently available nathi. Thodi vaar pachi fari try kariye.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-8 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-semibold hover:opacity-95 transition-opacity min-h-[52px]"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
