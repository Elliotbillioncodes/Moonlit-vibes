import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Moonlit Vibes ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (this.state.message.startsWith('{') && this.state.message.includes('operationType')) {
        try {
          const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
          friendly = parsed.error || 'A database permission or connection error occurred.';
        } catch {
          // Keep original message
        }
      }

      return (
        <div className="min-h-screen bg-[#090912] text-[#F4F1FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#171629] border border-white/10 p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#A78BFA]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold text-[#F4F1FA]">Something went wrong</h2>
            </div>
            <p className="text-sm text-[#E9D5FF]/80 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Moonlit Vibes
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
