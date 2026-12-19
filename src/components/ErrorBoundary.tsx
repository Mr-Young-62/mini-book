import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
  componentStack: string;
}

/**
 * Last line of defence for the whole app.
 *
 * Without a boundary, one thrown render/lifecycle error unmounts the entire
 * React tree and the user is left staring at a blank white page with no hint
 * about what happened. This renders the actual message instead, so the next
 * occurrence is diagnosable (and recoverable) without opening devtools.
 *
 * Note: React only routes render/lifecycle/constructor errors here. Errors
 * thrown inside event handlers, timers or promise rejections are not caught.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, componentStack: '' };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled UI error:', error, info.componentStack);
    this.setState({ componentStack: info.componentStack || '' });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleRetry = (): void => {
    this.setState({ error: null, componentStack: '' });
  };

  render(): React.ReactNode {
    const { error, componentStack } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-surface p-6">
        <div className="w-full max-w-lg rounded-[18px] border border-outline-variant/75 bg-surface-container-lowest p-6 shadow-[0_12px_32px_rgba(74,56,38,0.14)]">
          <h1 className="page-title">Terjadi kendala tampilan</h1>
          <p className="mt-2 text-sm leading-relaxed text-on-surface-subtle">
            Halaman ini berhenti karena sebuah error. Data Anda tidak hilang. Muat ulang untuk
            melanjutkan, atau salin pesan di bawah saat melaporkan masalah.
          </p>

          <pre className="mt-4 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-error-container p-3.5 text-[11px] leading-relaxed text-on-error-container">
            {error.message || String(error)}
          </pre>

          {componentStack && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-on-surface-variant">
                Detail komponen
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface-container p-3.5 text-[10px] leading-relaxed text-on-surface-variant">
                {componentStack}
              </pre>
            </details>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary-tactile min-h-[48px] rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              Muat ulang
            </button>
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[48px] rounded-full bg-surface-container px-5 py-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              Coba lagi
            </button>
          </div>
        </div>
      </div>
    );
  }
}
