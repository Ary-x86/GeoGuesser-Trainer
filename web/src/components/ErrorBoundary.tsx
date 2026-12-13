import { Component, type ReactNode } from "react";

/** Keeps one broken page from blanking the whole app; resets when the route changes. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="rounded-2xl border border-alarm/40 bg-alarm/10 p-6">
        <h2 className="font-display text-lg font-semibold">This page hit an error</h2>
        <p className="mt-2 text-sm text-haze">Reload to try again. If it keeps happening, the details below help track it down.</p>
        <pre className="mt-4 overflow-auto rounded-xl bg-night-deep p-3 text-xs text-haze">{String(this.state.error.stack || this.state.error.message)}</pre>
        <button onClick={() => location.reload()} className="mt-4 cursor-pointer rounded-xl bg-sun px-4 py-2 text-sm font-semibold text-night">
          Reload
        </button>
      </div>
    );
  }
}
