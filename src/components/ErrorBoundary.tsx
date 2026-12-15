import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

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
    let message = error.message || 'Terjadi kesalahan saat memproses data.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed && parsed.error) {
        message = `Akses data cloud (${parsed.path || 'Firestore'}): ${parsed.error}`;
      }
    } catch {
      // Keep plain message
    }
    return { hasError: true, message };
  }

  handleResetSessionAndReload = () => {
    try {
      window.localStorage.removeItem('sakura_station_signed_out');
      window.sessionStorage.removeItem('sakura_station_signed_out');
      window.sessionStorage.removeItem('sakura_active_staff_id');
      window.sessionStorage.removeItem('sakura_screen_locked_ui');
    } catch {
      // Ignore storage cleanup errors
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E11D48]/40 bg-[#111827] p-6 sm:p-8 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] sakura-card-top-accent text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E11D48]/15 border border-[#E11D48]/30 text-[#FB7185] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-bold tracking-tight text-white">
                Terjadi Kendala Koneksi atau Izin Data
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed break-words">
                {this.state.message}
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_18px_rgba(225,29,72,0.28)]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Muat Ulang Aplikasi</span>
              </button>
              <button
                type="button"
                onClick={this.handleResetSessionAndReload}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-slate-300 text-xs font-semibold hover:bg-[#161F30] cursor-pointer"
              >
                Reset Sesi Lokal &amp; Kembali ke Login
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
