import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { failed: boolean }

/** Last line of defence: a rendering bug shows a calm message, never a blank page or a stack trace. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Detail goes to the developer console only, never to the screen.
    console.error('UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="state state--page" role="alert">
        <p className="state__title">Something went wrong</p>
        <p className="muted">An unexpected problem occurred. Reloading the page usually fixes it.</p>
        <button type="button" className="btn btn--primary btn--md" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }
}
