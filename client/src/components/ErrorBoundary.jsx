import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0d10] text-zinc-100 flex items-center justify-center p-6">
          <div className="card p-6 max-w-md text-center space-y-3">
            <h1 className="text-xl font-black text-[#e11d48]">Une erreur est survenue</h1>
            <p className="text-xs text-zinc-400">{this.state.error?.message || 'Erreur inattendue'}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#e11d48] hover:bg-[#f43f5e] text-white text-sm font-bold"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
