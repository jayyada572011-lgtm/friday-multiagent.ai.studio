import React from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
  autoRetryCount: number;
}

export class SelfHealingBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  private recoveryTimer: any = null;

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      autoRetryCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering exception',
    };
  }

  componentDidCatch(_error: Error) {
    // Automatically attempt self-recovery up to 2 times without requiring user intervention
    if (this.state.autoRetryCount < 2) {
      this.recoveryTimer = setTimeout(() => {
        this.setState((prev) => ({
          hasError: false,
          errorMessage: '',
          autoRetryCount: prev.autoRetryCount + 1,
        }));
      }, 900);
    }
  }

  componentWillUnmount() {
    if (this.recoveryTimer) clearTimeout(this.recoveryTimer);
  }

  handleRestoreBackup = () => {
    this.setState({ hasError: false, errorMessage: '', autoRetryCount: 0 });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-[100dvh] w-full bg-[#0e0e11] text-[#e3e3e3] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#1e1f20] border border-white/10 p-6 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#282a2c] mx-auto flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#a8c7fa]" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-white">Friday Self-Healing Active</h2>
              <p className="text-xs sm:text-sm text-[#9aa0a6]">
                Detected an unexpected error ({this.state.errorMessage}). Your saved data is safe
                and recovery is ready.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleRestoreBackup}
              className="w-full py-2.5 px-4 rounded-full bg-[#a8c7fa] hover:bg-[#8ab4f8] text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Resume Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
