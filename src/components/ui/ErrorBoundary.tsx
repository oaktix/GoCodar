'use client';

import React from 'react';
import { ErrorState } from './ErrorState';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Shown as the title of the fallback, e.g. "Chat failed to load". */
  label?: string;
  /** Optional reset hook, e.g. switch to another tab. */
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates a panel so a render error shows a recoverable message instead of a blank screen.
 * The error itself is logged to the console only; it is not shown to the user.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.label || 'panel'}]`, error.message, info.componentStack?.split('\n')[1]);
  }

  private reset = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="p-4">
        <ErrorState
          title={this.props.label ? `${this.props.label} stopped` : 'This section stopped'}
          message="Something went wrong while showing this part of the workspace. The rest of the app still works."
          remedy="Try again. If it keeps happening, reload the page. Your saved sessions are kept on this device."
          footnote="Your repository was not changed by this error."
          actionLabel="TRY AGAIN"
          onRetry={this.reset}
        />
      </div>
    );
  }
}
