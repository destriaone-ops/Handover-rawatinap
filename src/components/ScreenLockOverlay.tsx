import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export const ScreenLockOverlay: React.FC = () => {
  const {
    user,
    staffAccounts,
    unlockScreenWithPassword,
    unlockScreenWithGoogle,
    logout,
  } = useAuth();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!user) return null;

  const hasLocalStaffPassword =
    user.source === 'staff' ||
    user.source === 'nurse-auth' ||
    staffAccounts.some((s) => s.username.toLowerCase() === user.username.toLowerCase());

  const handleUnlockPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setChecking(true);
    const res = await unlockScreenWithPassword(password);
    setChecking(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Password salah.');
      return;
    }
    setPassword('');
  };

  const handleUnlockGoogle = async () => {
    setErrorMsg(null);
    setChecking(true);
    const res = await unlockScreenWithGoogle();
    setChecking(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Verifikasi Google gagal.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="screen-lock-title"
      className="fixed inset-0 z-[100] bg-[#0B0F17]/95 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-slate-200/[0.09] p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.75)] sakura-card-top-accent">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#E11D48] text-white flex items-center justify-center mx-auto shadow-[0_6px_18px_rgba(225,29,72,0.28)]">
            <Lock className="w-6 h-6" />
          </div>
          <h2
            id="screen-lock-title"
            className="font-display text-xl font-bold tracking-tight text-white"
          >
            Layar Terkunci Sementara
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Anda masih masuk (belum logout) dan seluruh data pasien tetap tersimpan aman di cloud. Verifikasi untuk melanjutkan.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.08] text-xs">
          <p className="font-semibold text-white">{user.fullName}</p>
          <p className="text-slate-400 mt-0.5 font-mono">
            @{user.username} · {user.position}
          </p>
        </div>

        {hasLocalStaffPassword && (
          <form onSubmit={handleUnlockPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password Akun
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                  placeholder="Masukkan password..."
                  className="w-full min-h-[46px] pl-4 pr-11 py-2.5 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={checking}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold disabled:opacity-60 shadow-[0_6px_18px_rgba(225,29,72,0.28)] cursor-pointer transition-all"
            >
              {checking ? 'Memverifikasi...' : 'Buka Kunci dengan Password'}
            </button>
          </form>
        )}

        {user.source === 'google' && (
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleUnlockGoogle()}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold disabled:opacity-60 shadow-[0_6px_18px_rgba(225,29,72,0.28)] flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{checking ? 'Memverifikasi...' : 'Buka Kunci dengan Akun Google'}</span>
          </button>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs font-medium text-red-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void logout()}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs font-semibold text-slate-300 hover:bg-[#161F30] hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar / Ganti Akun (Data Tetap Tersimpan)</span>
        </button>
      </div>
    </div>
  );
};
