import React, { useState } from 'react';
import {
  Activity,
  BedDouble,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const HERO_IMAGE_PATH = '/src/assets/images/sakura_ward_station_1797336101625.jpg';

export const AuthGate: React.FC = () => {
  const {
    firebaseUser,
    cloudUser,
    staffAccounts,
    authReady,
    loadingStatus,
    stationSignedOut,
    pendingApproval,
    sessionNotice,
    authError,
    clearSessionNotice,
    loginWithGoogle,
    loginWithStaff,
    signOutGoogle,
  } = useAuth();

  const [loginTab, setLoginTab] = useState<'nurse' | 'owner'>('nurse');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    const res = await loginWithGoogle();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal masuk dengan Google.');
    }
  };

  const handleNurseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const res = await loginWithStaff(username.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Username atau password salah.');
    }
  };

  const displayError = errorMsg || authError;
  const isWorkstationConnected = Boolean(
    firebaseUser && cloudUser?.role === 'owner' && cloudUser?.active && stationSignedOut
  );

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#0B0F17] text-slate-100">
      {/* Top Hospital Header */}
      <header className="border-b border-slate-200/[0.09] bg-[#0D1320]/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-[#E11D48] text-white flex items-center justify-center rounded-xl shadow-[0_6px_18px_rgba(225,29,72,0.28)] shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate">
              RS Bhayangkara Bondowoso
            </h2>
            <p className="text-xs text-slate-400 truncate">
              Unit Rawat Inap Ruangan Sakura · 33 Tempat Tidur
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 font-medium whitespace-nowrap shrink-0">
          <Activity className="w-4 h-4 text-[#F43F5E]" aria-hidden="true" />
          <span>Sistem Handover SBAR</span>
        </div>
      </header>

      {/* Main Split Portal */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 lg:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden items-stretch">
          {/* Left Showcase Panel */}
          <div className="lg:col-span-6 relative min-h-[220px] lg:min-h-[540px] bg-[#0D1320] flex flex-col justify-end overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200/[0.09]">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Nurse Station Ruangan Sakura RS Bhayangkara Bondowoso"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(225,29,72,0.22),transparent_60%),linear-gradient(160deg,#111827_0%,#0B0F17_100%)]"
              />
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/75 to-[#0B0F17]/25"
            />

            <div className="relative z-10 p-6 sm:p-8 space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#FB7185] font-semibold">
                  Ruangan Sakura · SBAR &amp; EWS Terpadu
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                  Serah Terima Keperawatan Terstruktur &amp; Real-Time
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md">
                  Pantau kondisi klinis, lama rawat real-time, status visite DPJP, serta progres operan antar sif secara aman di satu ruang kerja.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200/10">
                <div className="rounded-xl bg-[#0B0F17]/75 backdrop-blur-sm border border-slate-200/10 px-3 py-2.5">
                  <p className="font-mono text-base sm:text-lg font-bold text-white tabular-nums">30</p>
                  <p className="text-[11px] text-slate-400">Bed Reguler</p>
                </div>
                <div className="rounded-xl bg-[#0B0F17]/75 backdrop-blur-sm border border-slate-200/10 px-3 py-2.5">
                  <p className="font-mono text-base sm:text-lg font-bold text-white tabular-nums">3</p>
                  <p className="text-[11px] text-slate-400">Kamar VIP</p>
                </div>
                <div className="rounded-xl bg-[#0B0F17]/75 backdrop-blur-sm border border-slate-200/10 px-3 py-2.5">
                  <div className="flex items-center gap-1 text-emerald-400 font-mono text-base sm:text-lg font-bold">
                    <BedDouble className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">33</span>
                  </div>
                  <p className="text-[11px] text-slate-400">Total Bed</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Panel */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-6 sakura-card-top-accent">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Masuk Ruang Kerja
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Gunakan akun perawat ruangan atau akun Google Owner terdaftar untuk mengakses data pasien.
              </p>
            </div>

            {sessionNotice && (
              <div className="rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 px-4 py-3 text-xs text-rose-100 flex items-start justify-between gap-2">
                <span className="leading-relaxed">{sessionNotice}</span>
                <button
                  type="button"
                  onClick={clearSessionNotice}
                  className="text-rose-300 font-semibold underline shrink-0 cursor-pointer hover:text-white"
                >
                  Tutup
                </button>
              </div>
            )}

            {!authReady || loadingStatus ? (
              <div className="py-10 text-center space-y-2.5">
                <div className="w-8 h-8 border-2 border-[#E11D48] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs font-mono text-slate-400">
                  Menghubungkan ke penyimpanan aman Cloud Firestore...
                </p>
              </div>
            ) : pendingApproval && cloudUser ? (
              <div className="space-y-4 text-center py-4">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center mx-auto">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-bold text-white">
                    Akun Google Ini Bukan Owner Terdaftar
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Email <strong className="font-mono text-slate-200">{cloudUser.email}</strong> tidak memiliki akses Owner. Untuk perawat ruangan, silakan kembali dan masuk dengan <strong className="text-white">Username &amp; Password</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200/15 bg-[#0D1320] text-xs font-semibold text-slate-200 hover:bg-slate-800/70 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Kembali ke Halaman Login</span>
                </button>
              </div>
            ) : (
              <div>
                {/* Role Mode Segmented Switch */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1320] border border-slate-200/[0.08] mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginTab('nurse');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      loginTab === 'nurse'
                        ? 'bg-[#E11D48] text-white shadow-[0_4px_12px_rgba(225,29,72,0.28)]'
                        : 'bg-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Login Perawat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginTab('owner');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      loginTab === 'owner'
                        ? 'bg-[#E11D48] text-white shadow-[0_4px_12px_rgba(225,29,72,0.28)]'
                        : 'bg-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Login Owner
                  </button>
                </div>

                {loginTab === 'nurse' ? (
                  <form onSubmit={handleNurseLogin} className="space-y-4">
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#F43F5E]" aria-hidden="true" />
                        <span>Masuk Perawat Ruangan</span>
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Masuk langsung dengan username dan password akun Anda tanpa email Owner.
                      </p>
                    </div>

                    {isWorkstationConnected && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          Perangkat ruang jaga terhubung ke Cloud (
                          {staffAccounts.filter((s) => s.active).length} akun aktif).
                        </span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="nurse-username"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Username Perawat
                      </label>
                      <input
                        id="nurse-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        autoComplete="username"
                        placeholder="Masukkan username..."
                        className="w-full min-h-[46px] px-3.5 py-2.5 bg-[#0D1320] border border-slate-200/[0.1] rounded-xl text-white text-sm font-mono placeholder:font-sans placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/25 transition-all"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="nurse-password"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="nurse-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          autoComplete="current-password"
                          placeholder="Masukkan password..."
                          className="w-full min-h-[46px] pl-3.5 pr-11 py-2.5 bg-[#0D1320] border border-slate-200/[0.1] rounded-xl text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/25 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff className="w-[18px] h-[18px]" />
                          ) : (
                            <Eye className="w-[18px] h-[18px]" />
                          )}
                        </button>
                      </div>
                    </div>

                    {displayError && (
                      <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs font-medium text-red-200">
                        {displayError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[46px] mt-2 px-4 py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold active:scale-[0.99] disabled:opacity-60 shadow-[0_6px_20px_rgba(225,29,72,0.28)] flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>{submitting ? 'Memeriksa Akun...' : 'Masuk dengan Username & Password'}</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#F43F5E]" aria-hidden="true" />
                        <span>Masuk Owner Ruangan</span>
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Khusus Owner / Kepala Unit untuk mengelola akun perawat, kebijakan kerahasiaan, dan log audit.
                      </p>
                    </div>

                    {isWorkstationConnected && cloudUser && (
                      <div className="p-3.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.09] text-xs space-y-1">
                        <p className="font-semibold text-white">
                          Cloud terhubung: {cloudUser.fullName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">{cloudUser.email}</p>
                      </div>
                    )}

                    {displayError && (
                      <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs font-medium text-red-200">
                        {displayError}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleGoogleSignIn()}
                      className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold active:scale-[0.99] disabled:opacity-60 shadow-[0_6px_20px_rgba(225,29,72,0.28)] flex items-center justify-center gap-2.5 cursor-pointer transition-all"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>
                        {submitting
                          ? 'Menghubungkan Akun...'
                          : isWorkstationConnected
                            ? 'Verifikasi & Masuk sebagai Owner'
                            : 'Masuk Owner dengan Akun Google'}
                      </span>
                    </button>

                    {isWorkstationConnected && (
                      <button
                        type="button"
                        onClick={() => void signOutGoogle()}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/15 bg-[#0D1320] text-xs font-semibold text-slate-300 hover:bg-slate-800/70 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Putuskan Sesi Google di Perangkat Ini</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Footer */}
      <footer className="border-t border-slate-200/[0.08] bg-[#0D1320]/80 px-4 sm:px-8 py-4 text-center text-xs text-slate-400">
        <p>
          <span className="text-slate-200 font-medium">Seluruh data 33 bed, riwayat sif, dan akun perawat tersimpan permanen di Cloud Firestore.</span>{' '}
          Keluar sesi tidak akan menghapus data pasien yang sudah terisi.
        </p>
      </footer>
    </div>
  );
};
