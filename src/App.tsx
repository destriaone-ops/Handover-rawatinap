import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  FileText,
  LayoutGrid,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Stethoscope,
  Table2,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BedCard } from './components/BedCard';
import { BedDetailDrawer } from './components/BedDetailDrawer';
import { DoctorSheetsView } from './components/DoctorSheetsView';
import { HandoverSessionPanel } from './components/HandoverSessionPanel';
import { KrsModal } from './components/KrsModal';
import { PendingActionsView } from './components/PendingActionsView';
import { ReportExportView } from './components/ReportExportView';
import { ScreenLockOverlay } from './components/ScreenLockOverlay';
import { SecurityAdminView } from './components/SecurityAdminView';
import { useAuth } from './hooks/useAuth';
import { useRealtimeClock } from './hooks/useRealtimeClock';
import { useWardStore } from './hooks/useWardStore';
import { AppView, BedFilter, BedRecord, RoomType, TeamZone } from './types/handover';
import {
  calculateEwsScore,
  calculateHospitalDuration,
  computeDailyCensus,
  formatDateId,
  getNextShiftLabel,
} from './utils/ews';
import { maskMrn, maskPatientName } from './utils/privacy';

export default function App() {
  const { now: realtimeNow, realtimeDate, realtimeTime } = useRealtimeClock();
  const {
    firebaseUser,
    cloudUser,
    user,
    isLocked,
    lockScreen,
    logout,
    recordAuditEvent,
  } = useAuth();

  const {
    memberUids,
    beds,
    session,
    history,
    movements,
    masterDoctors,
    securityPolicy,
    loadingWard,
    syncError,
    isSaving,
    flushPendingSaves,
    reloadFromServer,
    updateSession,
    updateBedPatient,
    admitPatientToBed,
    dischargeBed,
    addManualMovement,
    removeMovement,
    transferBed,
    toggleBedVerification,
    togglePatientTask,
    addPendingTask,
    toggleDpjpVisit,
    toggleConsultantVisit,
    completeShiftAndRotate,
    resetToBlankWard,
    importWardData,
    exportWardDataJson,
    updateSecurityPolicy,
    logAndAuthorizeExport,
    addMasterDoctor,
    updateMasterDoctor,
    toggleMasterDoctorStatus,
    syncMemberUidsAcrossWard,
  } = useWardStore({ firebaseUser, user, cloudUser, realtimeDate, recordAuditEvent });

  const [activeView, setActiveView] = useState<AppView>('board');
  const [boardLayout, setBoardLayout] = useState<'grid' | 'table'>('grid');
  const [privacyMasked, setPrivacyMasked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<'Semua' | TeamZone>('Semua');
  const [roomTypeFilter, setRoomTypeFilter] = useState<'Semua' | RoomType>('Semua');
  const [statusFilter, setStatusFilter] = useState<BedFilter>('semua');
  const [selectedBedNumber, setSelectedBedNumber] = useState<number | null>(null);
  const [krsModalState, setKrsModalState] = useState<{
    open: boolean;
    initialBedNumber?: number;
  }>({ open: false });
  const drawerFlushRef = useRef<(() => void) | null>(null);

  const handleSafeLockScreen = useCallback(() => {
    drawerFlushRef.current?.();
    lockScreen();
  }, [lockScreen]);

  const handleSafeLogout = useCallback(async () => {
    drawerFlushRef.current?.();
    await flushPendingSaves();
    await logout();
  }, [flushPendingSaves, logout]);

  useEffect(() => {
    setPrivacyMasked(securityPolicy.defaultPrivacyMask);
  }, [securityPolicy.defaultPrivacyMask, user?.id]);

  useEffect(() => {
    if (!user) {
      setActiveView('board');
      setSelectedBedNumber(null);
      setKrsModalState({ open: false });
    }
  }, [user]);

  useEffect(() => {
    if (!user || isLocked || securityPolicy.autoLockMinutes <= 0) return;

    const timeoutMs = securityPolicy.autoLockMinutes * 60 * 1000;
    let timerId = window.setTimeout(() => {
      handleSafeLockScreen();
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        handleSafeLockScreen();
      }, timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, isLocked, securityPolicy.autoLockMinutes, handleSafeLockScreen]);

  const selectedBed = useMemo(
    () => beds.find((b) => b.bedNumber === selectedBedNumber) || null,
    [beds, selectedBedNumber]
  );

  const occupiedBeds = useMemo(
    () => beds.filter((b) => b.occupied && b.patient),
    [beds]
  );

  const emptyBeds = useMemo(
    () => beds.filter((b) => !b.occupied),
    [beds]
  );

  const stats = useMemo(() => {
    const occupied = beds.filter((b) => b.occupied && b.patient);
    const critical = occupied.filter((b) => b.patient?.acuity === 'Kritis').length;
    const observation = occupied.filter((b) => b.patient?.acuity === 'Observasi').length;
    const verified = occupied.filter((b) => b.handover.verified).length;
    const unverified = occupied.length - verified;
    const pendingTaskCount = occupied.reduce(
      (sum, b) => sum + (b.patient?.sbar.pendingTasks.length || 0),
      0
    );
    const bedsWithPendingTasks = occupied.filter(
      (b) => (b.patient?.sbar.pendingTasks.length || 0) > 0
    ).length;
    const dpjpNotVisited = occupied.filter((b) => !b.patient?.dpjpVisited).length;
    const raberCount = occupied.filter((b) =>
      (b.patient?.consultants || []).some((c) => c.type === 'Rawat Bersama')
    ).length;
    const konsulanCount = occupied.filter((b) =>
      (b.patient?.consultants || []).some((c) => c.type === 'Konsulan')
    ).length;
    const vipOccupied = occupied.filter((b) => b.roomType === 'VIP').length;

    return {
      totalBeds: beds.length,
      occupiedCount: occupied.length,
      emptyCount: beds.length - occupied.length,
      critical,
      observation,
      verified,
      unverified,
      pendingTaskCount,
      bedsWithPendingTasks,
      dpjpNotVisited,
      raberCount,
      konsulanCount,
      vipOccupied,
    };
  }, [beds]);

  const teamStats = useMemo(() => {
    const zones: { zone: TeamZone; range: string }[] = [
      { zone: 'Tim A', range: 'Sakura 1–4' },
      { zone: 'Tim B', range: 'Sakura 5–8' },
      { zone: 'Tim C', range: 'Sakura 9–13' },
    ];
    return zones.map(({ zone, range }) => {
      const zoneBeds = beds.filter((b) => b.team === zone);
      const occ = zoneBeds.filter((b) => b.occupied).length;
      const crit = zoneBeds.filter((b) => b.occupied && b.patient?.acuity === 'Kritis').length;
      return {
        zone,
        range,
        total: zoneBeds.length,
        occupied: occ,
        critical: crit,
        ratio: zoneBeds.length ? Math.round((occ / zoneBeds.length) * 100) : 0,
      };
    });
  }, [beds]);

  const dailyCensus = useMemo(
    () => computeDailyCensus(beds, movements, realtimeDate),
    [beds, movements, realtimeDate]
  );

  const filteredBeds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return beds.filter((bed) => {
      if (teamFilter !== 'Semua' && bed.team !== teamFilter) return false;
      if (roomTypeFilter !== 'Semua' && bed.roomType !== roomTypeFilter) return false;

      if (statusFilter === 'terisi' && !bed.occupied) return false;
      if (statusFilter === 'kosong' && bed.occupied) return false;
      if (
        statusFilter === 'kritis' &&
        (!bed.occupied ||
          (bed.patient?.acuity !== 'Kritis' && bed.patient?.acuity !== 'Observasi'))
      ) {
        return false;
      }
      if (
        statusFilter === 'ada_tindakan' &&
        (!bed.occupied || (bed.patient?.sbar.pendingTasks.length || 0) === 0)
      ) {
        return false;
      }
      if (
        statusFilter === 'ada_raber' &&
        (!bed.occupied ||
          !(bed.patient?.consultants || []).some((c) => c.type === 'Rawat Bersama'))
      ) {
        return false;
      }
      if (
        statusFilter === 'ada_konsulan' &&
        (!bed.occupied ||
          !(bed.patient?.consultants || []).some((c) => c.type === 'Konsulan'))
      ) {
        return false;
      }
      if (
        statusFilter === 'belum_visite_dpjp' &&
        (!bed.occupied || bed.patient?.dpjpVisited)
      ) {
        return false;
      }
      if (statusFilter === 'belum_operan' && (!bed.occupied || bed.handover.verified)) {
        return false;
      }
      if (statusFilter === 'sudah_operan' && (!bed.occupied || !bed.handover.verified)) {
        return false;
      }

      if (!q) return true;
      const bedText = `${bed.bedCode} ${bed.roomLabel} ${bed.roomBedSlot} ${bed.team}`.toLowerCase();
      if (bedText.includes(q)) return true;
      if (!bed.patient) return false;
      const consultantText = (bed.patient.consultants || [])
        .map((c) => `${c.name} ${c.type}`)
        .join(' ');
      const patientText = `${bed.patient.name} ${bed.patient.mrn} ${bed.patient.diagnosis} ${bed.patient.dpjp} ${consultantText} ${bed.patient.sbar.ivAccess || ''} ${bed.patient.sbar.therapy || ''} ${bed.patient.sbar.pendingTasks.join(' ')}`.toLowerCase();
      return patientText.includes(q);
    });
  }, [beds, searchQuery, teamFilter, roomTypeFilter, statusFilter]);

  const groupedRooms = useMemo(() => {
    const roomMap = new Map<
      string,
      { roomLabel: string; roomType: RoomType; team: TeamZone; beds: BedRecord[] }
    >();

    for (const bed of filteredBeds) {
      const existing = roomMap.get(bed.roomLabel);
      if (existing) {
        existing.beds.push(bed);
      } else {
        roomMap.set(bed.roomLabel, {
          roomLabel: bed.roomLabel,
          roomType: bed.roomType,
          team: bed.team,
          beds: [bed],
        });
      }
    }

    return Array.from(roomMap.values());
  }, [filteredBeds]);

  const navItems: {
    id: AppView;
    label: string;
    mobileLabel: string;
    badge?: number;
    badgeTone?: 'amber' | 'rose';
    icon: React.ReactNode;
  }[] = [
    {
      id: 'board',
      label: 'Papan 33 Bed',
      mobileLabel: 'Papan',
      icon: <LayoutGrid className="w-[18px] h-[18px]" />,
    },
    {
      id: 'tasks',
      label: 'Tindakan Pending',
      mobileLabel: 'Tindakan',
      badge: stats.pendingTaskCount > 0 ? stats.pendingTaskCount : undefined,
      badgeTone: 'amber',
      icon: <ClipboardList className="w-[18px] h-[18px]" />,
    },
    {
      id: 'handover',
      label: 'Operan Sif',
      mobileLabel: 'Operan',
      badge: stats.unverified > 0 ? stats.unverified : undefined,
      badgeTone: 'rose',
      icon: <ClipboardCheck className="w-[18px] h-[18px]" />,
    },
    {
      id: 'doctors',
      label: 'Sheet Dokter',
      mobileLabel: 'Dokter',
      icon: <Stethoscope className="w-[18px] h-[18px]" />,
    },
    {
      id: 'report',
      label: 'Laporan & Mutasi',
      mobileLabel: 'Laporan',
      icon: <FileText className="w-[18px] h-[18px]" />,
    },
    {
      id: 'security',
      label: user?.role === 'owner' ? 'Keamanan & Akun' : 'Keamanan Akun',
      mobileLabel: 'Keamanan',
      icon: <ShieldCheck className="w-[18px] h-[18px]" />,
    },
  ];

  if (!firebaseUser || !user) {
    return <AuthGate />;
  }

  const canExport = user.role === 'owner' || securityPolicy.allowNurseExport;
  const canBackupJson = user.role === 'owner' || securityPolicy.allowNurseJsonBackup;
  const currentNavTitle = navItems.find((item) => item.id === activeView)?.label || 'Papan 33 Bed';
  const handoverPercent =
    stats.occupiedCount > 0 ? Math.round((stats.verified / stats.occupiedCount) * 100) : 100;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex">
      {/* Desktop Left Navigation Rail (256px) */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen bg-[#0D1320] border-r border-slate-200/[0.08] no-print z-30">
        {/* Brand Lockup */}
        <div className="h-[60px] px-4 border-b border-slate-200/[0.08] flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('board')}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(225,29,72,0.3)] shrink-0">
              <Activity className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="font-display text-sm font-bold text-white block truncate group-hover:text-rose-300 transition-colors">
                Ruangan Sakura
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                RS Bhayangkara Bondowoso
              </span>
            </div>
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500 font-semibold">
            Navigasi Ruang
          </p>
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#E11D48]/14 text-white border border-[#E11D48]/35 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-[#FB7185]' : 'text-slate-400'}>{item.icon}</span>
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                      item.badgeTone === 'amber'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-[#E11D48]/20 text-rose-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Compact Active Shift Card */}
          <div className="pt-4 mt-4 border-t border-slate-200/[0.08]">
            <div className="rounded-xl bg-[#111827] border border-slate-200/[0.08] p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-slate-400">
                  Sif Berjalan
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#FB7185]">
                  Sif {session.shift}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                <span className="text-slate-500">Kashift:</span>{' '}
                <span className="font-medium text-white">{session.kashift || 'Belum diisi'}</span>
              </p>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                <span className="text-slate-500">Pelaksana:</span>{' '}
                <span className="font-medium text-white">
                  {[session.perawatPelaksana1, session.perawatPelaksana2].filter(Boolean).join(' & ') ||
                    'Belum diisi'}
                </span>
              </p>
              <div className="pt-1.5 border-t border-slate-200/[0.07] text-[11px] text-slate-400">
                Penerima ({getNextShiftLabel(session.shift)}):{' '}
                <span className="text-slate-200 font-medium">
                  {session.nextKashift || 'Belum diisi'}
                </span>
              </div>
            </div>
          </div>
        </nav>

        {/* Sidebar Footer: Active User + Lock/Logout */}
        <div className="p-3 border-t border-slate-200/[0.08] bg-[#0B0F17]/60 space-y-2.5 shrink-0">
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
            <p className="font-mono text-[11px] text-slate-400 truncate">
              @{user.username} · {user.position}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleSafeLockScreen}
              title="Kunci Layar Sekarang"
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-medium text-slate-300 hover:bg-[#161F30] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kunci</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSafeLogout()}
              disabled={isSaving}
              title="Keluar Sesi (Data & Akun Tetap Tersimpan)"
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-medium text-slate-300 hover:bg-red-950/60 hover:text-red-200 hover:border-red-500/40 disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Simpan...' : 'Keluar'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Contextual Top Header (60px) */}
        <header className="sticky top-0 z-20 h-[60px] bg-[#0D1320]/90 backdrop-blur-md border-b border-slate-200/[0.08] no-print">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            {/* Left: Mobile Brand + Desktop Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className="lg:hidden flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="w-8 h-8 rounded-lg bg-[#E11D48] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(225,29,72,0.28)] shrink-0">
                  <Activity className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-sm font-bold text-white">Sakura</span>
              </button>

              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 min-w-0">
                <span className="truncate">Ruangan Sakura</span>
                <span className="text-slate-600">/</span>
                <span className="font-display font-semibold text-white truncate">
                  {currentNavTitle}
                </span>
              </div>
            </div>

            {/* Right: Realtime Clock, Privacy, Mobile Lock/Logout, Primary CTA */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-200/[0.08] font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#FB7185]" aria-hidden="true" />
                <span>
                  {formatDateId(realtimeDate)} · {realtimeTime}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setPrivacyMasked((v) => !v)}
                title={
                  privacyMasked
                    ? 'Mode Privasi Aktif: Nama & No. RM pasien disamarkan'
                    : 'Mode Privasi Mati: Tampilkan identitas pasien penuh'
                }
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  privacyMasked
                    ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                    : 'bg-[#111827] border-slate-200/[0.1] text-slate-300 hover:bg-[#161F30] hover:text-white'
                }`}
              >
                {privacyMasked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{privacyMasked ? 'Tersamar' : 'Privasi'}</span>
              </button>

              <button
                type="button"
                onClick={handleSafeLockScreen}
                title="Kunci Layar"
                className="lg:hidden min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-medium text-slate-300 hover:bg-[#161F30] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>

              {activeView !== 'handover' ? (
                <button
                  type="button"
                  onClick={() => setActiveView('handover')}
                  className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs font-semibold shadow-[0_4px_14px_rgba(225,29,72,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Mulai Operan ({stats.unverified})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveView('board')}
                  className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#111827] border border-slate-200/[0.14] text-slate-100 font-display text-xs font-semibold hover:bg-[#161F30] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>Papan 33 Bed</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleSafeLogout()}
                disabled={isSaving}
                title="Keluar Sesi"
                aria-label="Keluar Sesi"
                className="lg:hidden min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-medium text-slate-300 hover:bg-red-950/60 hover:text-red-200 disabled:opacity-60 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-24 lg:pb-10 space-y-5">
          {syncError && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs font-medium text-red-200 flex items-center justify-between gap-3 no-print">
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => void reloadFromServer()}
                className="px-3 py-1.5 rounded-lg border border-red-400/40 bg-[#0D1320] text-red-200 font-semibold hover:bg-red-950 shrink-0 cursor-pointer"
              >
                Muat Ulang Data
              </button>
            </div>
          )}

          {loadingWard && beds.every((b) => !b.occupied) && history.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-12 text-center space-y-3 sakura-card-top-accent">
              <div className="w-9 h-9 border-2 border-[#E11D48] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-medium text-slate-200">
                Memuat data terproteksi Ruangan Sakura...
              </p>
            </div>
          ) : (
            <>
              {/* Ward Summary Header & 4-Column KPI Strip */}
              <section className="no-print space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#FB7185] font-semibold">
                      RS Bhayangkara Bondowoso · Ruangan Sakura (30 Reguler · 3 VIP)
                    </p>
                    <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white mt-0.5">
                      Serah Terima Keperawatan SBAR
                    </h1>
                  </div>
                  <p className="lg:hidden font-mono text-xs text-slate-300 tabular-nums">
                    Realtime: {formatDateId(realtimeDate)} · {realtimeTime} · Sif {session.shift}
                  </p>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setActiveView('report')}
                    className="group rounded-2xl border border-slate-200/[0.09] bg-[#111827] hover:bg-[#161F30] hover:border-slate-200/20 p-4 text-left transition-all cursor-pointer sakura-card-top-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">
                        Okupansi &amp; Mutasi
                      </span>
                      <BedDouble className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                    </div>
                    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                      {stats.occupiedCount}
                      <span className="text-sm font-normal text-slate-500"> / {stats.totalBeds}</span>
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
                      <span className="font-semibold text-emerald-400">MRS {dailyCensus.mrsCount}</span>
                      {' · '}
                      <span className="font-semibold text-amber-300">KRS {dailyCensus.krsCount}</span>
                      {' · '}
                      <span>{stats.emptyCount} kosong</span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView('tasks')}
                    className="group rounded-2xl border border-amber-500/25 bg-[#111827] hover:bg-[#161F30] hover:border-amber-400/50 p-4 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-amber-300/90">
                        Tindakan Pending
                      </span>
                      <ClipboardList className="w-4 h-4 text-amber-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-300">
                      {stats.pendingTaskCount}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
                      Pada {stats.bedsWithPendingTasks} pasien aktif
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView('doctors')}
                    className="group rounded-2xl border border-slate-200/[0.09] bg-[#111827] hover:bg-[#161F30] hover:border-slate-200/20 p-4 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">
                        Status Visite DPJP
                      </span>
                      <Stethoscope className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                    </div>
                    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                      {stats.occupiedCount - stats.dpjpNotVisited}
                      <span className="text-sm font-normal text-slate-500">
                        {' '}
                        / {stats.occupiedCount}
                      </span>
                    </p>
                    <p className="mt-1.5 text-xs tabular-nums">
                      <span className="text-amber-300 font-medium">
                        {stats.dpjpNotVisited} belum visite DPJP
                      </span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView('handover')}
                    className="group rounded-2xl border border-slate-200/[0.09] bg-[#111827] hover:bg-[#161F30] hover:border-[#E11D48]/40 p-4 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">
                        Progres Operan Sif
                      </span>
                      <ClipboardCheck className="w-4 h-4 text-[#FB7185]" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <p className="text-2xl font-bold font-mono tabular-nums text-[#FB7185]">
                        {stats.verified}
                        <span className="text-sm font-normal text-slate-500">
                          {' '}
                          / {stats.occupiedCount}
                        </span>
                      </p>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {handoverPercent}%
                      </span>
                    </div>
                    <div className="mt-2 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#E11D48] transition-all duration-300"
                        style={{ width: `${handoverPercent}%` }}
                      />
                    </div>
                  </button>
                </div>
              </section>

              {/* Active View Content */}
              {activeView === 'board' && (
                <section className="space-y-4">
                  {/* Interactive Team Occupancy Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {teamStats.map((t) => {
                      const active = teamFilter === t.zone;
                      return (
                        <button
                          key={t.zone}
                          type="button"
                          onClick={() => setTeamFilter(active ? 'Semua' : t.zone)}
                          className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#E11D48]/60 bg-[#E11D48]/10'
                              : 'border-slate-200/[0.08] bg-[#111827] hover:bg-[#161F30]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-display text-xs font-bold text-white">
                                {t.zone}
                              </span>
                              <span className="text-[11px] text-slate-400 truncate">{t.range}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {t.critical > 0 && (
                                <span className="text-[11px] font-semibold text-[#FB7185] flex items-center gap-1 tabular-nums">
                                  <AlertTriangle className="w-3 h-3" />
                                  {t.critical} Kritis
                                </span>
                              )}
                              <span className="font-mono text-xs font-semibold text-white tabular-nums">
                                {t.occupied}/{t.total}
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                active ? 'bg-[#E11D48]' : 'bg-emerald-500/80'
                              }`}
                              style={{ width: `${t.ratio}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Search & Filter Workspace Toolbar */}
                  <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-col xl:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search
                          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari Sakura 1–13, Bed 1–3, Pasien, RM, Dokter..."
                          className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/25"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Hapus pencarian"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Room Type Filter */}
                        <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl overflow-x-auto">
                          {(
                            [
                              { id: 'Semua', label: 'Semua Ruang' },
                              { id: 'Reguler', label: 'Sakura 1–10' },
                              { id: 'VIP', label: 'VIP 11–13' },
                            ] as const
                          ).map((rt) => (
                            <button
                              key={rt.id}
                              type="button"
                              onClick={() => setRoomTypeFilter(rt.id)}
                              className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                                roomTypeFilter === rt.id
                                  ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {rt.label}
                            </button>
                          ))}
                        </div>

                        {/* Team Zone Segmented Filter */}
                        <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl overflow-x-auto">
                          {(['Semua', 'Tim A', 'Tim B', 'Tim C'] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setTeamFilter(t)}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                                teamFilter === t
                                  ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {t === 'Semua' ? 'Semua Tim' : t}
                            </button>
                          ))}
                        </div>

                        {/* Grid / Table View Switcher */}
                        <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl shrink-0">
                          <button
                            type="button"
                            onClick={() => setBoardLayout('grid')}
                            className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                              boardLayout === 'grid'
                                ? 'bg-slate-700/80 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>Kartu</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setBoardLayout('table')}
                            className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                              boardLayout === 'table'
                                ? 'bg-slate-700/80 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            <Table2 className="w-3.5 h-3.5" />
                            <span>Tabel Ringkas</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Status Segmented Filter */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {(
                        [
                          { id: 'semua', label: `Semua (${beds.length})` },
                          { id: 'terisi', label: `Terisi (${stats.occupiedCount})` },
                          { id: 'kosong', label: `Kosong (${stats.emptyCount})` },
                          {
                            id: 'belum_visite_dpjp',
                            label: `Belum Visite DPJP (${stats.dpjpNotVisited})`,
                          },
                          {
                            id: 'ada_raber',
                            label: `Pasien Raber (${stats.raberCount})`,
                          },
                          {
                            id: 'ada_konsulan',
                            label: `Pasien Konsulan (${stats.konsulanCount})`,
                          },
                          {
                            id: 'ada_tindakan',
                            label: `Ada Tindakan (${stats.bedsWithPendingTasks})`,
                          },
                          {
                            id: 'kritis',
                            label: `Kritis / Obs (${stats.critical + stats.observation})`,
                          },
                          { id: 'belum_operan', label: `Belum Operan (${stats.unverified})` },
                          { id: 'sudah_operan', label: `Terverifikasi (${stats.verified})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setStatusFilter(f.id)}
                          className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            statusFilter === f.id
                              ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                              : 'bg-[#0D1320] text-slate-300 border-slate-200/[0.08] hover:bg-[#161F30] hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bed Board Content (Empty / Grid / Table) */}
                  {groupedRooms.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-10 text-center">
                      <BedDouble className="w-8 h-8 text-slate-500 mx-auto mb-2.5" />
                      <p className="text-sm font-semibold text-white">
                        Tidak ada tempat tidur yang cocok dengan filter
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setTeamFilter('Semua');
                          setRoomTypeFilter('Semua');
                          setStatusFilter('semua');
                        }}
                        className="mt-3 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/15 bg-[#0D1320] text-xs font-semibold text-slate-200 hover:bg-[#161F30] cursor-pointer"
                      >
                        Reset Semua Filter
                      </button>
                    </div>
                  ) : boardLayout === 'table' ? (
                    <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0D1320] border-b border-slate-200/[0.08] text-slate-400 font-mono uppercase text-[11px]">
                            <tr>
                              <th className="py-3 px-3.5 font-semibold">Bed / Tim</th>
                              <th className="py-3 px-3.5 font-semibold">Pasien &amp; Lama Rawat</th>
                              <th className="py-3 px-3.5 font-semibold">Diagnosis &amp; Kondisi</th>
                              <th className="py-3 px-3.5 font-semibold">TTV &amp; EWS</th>
                              <th className="py-3 px-3.5 font-semibold">DPJP &amp; Visite</th>
                              <th className="py-3 px-3.5 font-semibold text-right">Operan / Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/[0.06]">
                            {filteredBeds.map((bed) => {
                              if (!bed.occupied || !bed.patient) {
                                return (
                                  <tr key={bed.bedNumber} className="hover:bg-slate-800/30">
                                    <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">
                                      <span className="font-bold text-white">{bed.bedCode}</span>
                                      <span className="block text-[11px] text-slate-500">
                                        {bed.roomLabel} · {bed.team}
                                      </span>
                                    </td>
                                    <td colSpan={4} className="py-2.5 px-3.5 text-slate-500 italic">
                                      {bed.roomType === 'VIP'
                                        ? 'Kamar VIP Kosong'
                                        : 'Tempat Tidur Kosong'}
                                    </td>
                                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedBedNumber(bed.bedNumber)}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200/15 bg-[#0D1320] text-xs font-medium text-slate-200 hover:border-[#E11D48] hover:text-rose-200 cursor-pointer"
                                      >
                                        + Terima Pasien
                                      </button>
                                    </td>
                                  </tr>
                                );
                              }

                              const p = bed.patient;
                              const ews = calculateEwsScore(p.vitals, p.consciousness);
                              const stay = calculateHospitalDuration(
                                p.admittedDate,
                                p.admittedAt,
                                realtimeNow
                              );

                              return (
                                <tr
                                  key={bed.bedNumber}
                                  className="hover:bg-[#161F30]/65 transition-colors"
                                >
                                  <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedBedNumber(bed.bedNumber)}
                                      className="text-left cursor-pointer hover:underline"
                                    >
                                      <span className="font-bold text-white block">
                                        {bed.bedCode}
                                      </span>
                                      <span className="text-[11px] text-slate-400">
                                        {bed.roomLabel} · {bed.team}
                                      </span>
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedBedNumber(bed.bedNumber)}
                                      className="text-left cursor-pointer"
                                    >
                                      <span className="font-semibold text-white block">
                                        {privacyMasked ? maskPatientName(p.name) : p.name}
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                        {privacyMasked ? maskMrn(p.mrn) : p.mrn} ·{' '}
                                        <span
                                          className={
                                            stay.isLongStayWarning
                                              ? 'text-[#FB7185] font-semibold'
                                              : 'text-emerald-400'
                                          }
                                        >
                                          {stay.formattedDays}
                                        </span>{' '}
                                        ({stay.formattedHours})
                                      </span>
                                      {stay.isLongStayWarning && (
                                        <span className="block text-[10px] font-semibold text-amber-300 mt-0.5">
                                          Peringatan rawat ≥ 4 hari
                                        </span>
                                      )}
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3.5 max-w-xs">
                                    <p className="text-slate-200 line-clamp-1 font-medium">
                                      {p.diagnosis}
                                    </p>
                                    <span
                                      className={`text-[11px] font-semibold ${
                                        p.acuity === 'Kritis'
                                          ? 'text-[#FB7185]'
                                          : p.acuity === 'Observasi'
                                            ? 'text-amber-300'
                                            : 'text-emerald-400'
                                      }`}
                                    >
                                      {p.acuity}
                                      {p.sbar.pendingTasks.length > 0
                                        ? ` · ${p.sbar.pendingTasks.length} tindakan pending`
                                        : ''}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3.5 font-mono tabular-nums whitespace-nowrap text-slate-300">
                                    <div>
                                      TD {p.vitals.systolic}/{p.vitals.diastolic} · SpO2{' '}
                                      {p.vitals.spo2}%
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      N {p.vitals.heartRate} · T {p.vitals.temperature.toFixed(1)}° ·{' '}
                                      <strong className="text-white">EWS {ews.score}</strong>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                                    <span className="block text-slate-200 font-medium mb-1">
                                      {p.dpjp}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleDpjpVisit(bed.bedNumber, !p.dpjpVisited)}
                                      className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                        p.dpjpVisited
                                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                                          : 'bg-[#0D1320] border-slate-200/15 text-amber-300'
                                      }`}
                                    >
                                      {p.dpjpVisited ? (
                                        <>
                                          <Check className="w-3 h-3" />
                                          <span>Sudah Visite</span>
                                        </>
                                      ) : (
                                        <span>Belum Visite</span>
                                      )}
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedBedNumber(bed.bedNumber)}
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200/15 bg-[#0D1320] text-[11px] font-medium text-slate-200 hover:bg-[#161F30] cursor-pointer"
                                      >
                                        Detail
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setKrsModalState({
                                            open: true,
                                            initialBedNumber: bed.bedNumber,
                                          })
                                        }
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200/15 bg-[#0D1320] text-[11px] font-medium text-slate-300 hover:border-[#E11D48] hover:text-rose-200 cursor-pointer"
                                      >
                                        KRS
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleBedVerification(
                                            bed.bedNumber,
                                            !bed.handover.verified
                                          )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                          bed.handover.verified
                                            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                                            : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                                        }`}
                                      >
                                        {bed.handover.verified ? (
                                          <>
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>Terverifikasi</span>
                                          </>
                                        ) : (
                                          <>
                                            <Circle className="w-3.5 h-3.5" />
                                            <span>Verifikasi</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {groupedRooms.map((room) => (
                        <div key={room.roomLabel} className="space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-200/[0.08] pb-2">
                            <div className="flex items-center gap-2 text-sm">
                              <h2 className="font-display text-base font-bold text-white">
                                {room.roomLabel}
                              </h2>
                              <span className="text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-slate-400">
                                {room.roomType === 'VIP' ? 'Kamar VIP (1 Bed)' : 'Kamar 3 Bed'}
                              </span>
                              <span className="text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-slate-400">{room.team}</span>
                            </div>
                            <span className="text-xs font-mono text-slate-400 tabular-nums">
                              {room.beds.filter((b) => b.occupied).length}/{room.beds.length} terisi
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                            {room.beds.map((bed) => (
                              <BedCard
                                key={bed.bedNumber}
                                bed={bed}
                                realtimeNow={realtimeNow}
                                privacyMasked={privacyMasked}
                                isSelected={selectedBedNumber === bed.bedNumber}
                                onSelect={(b) => setSelectedBedNumber(b.bedNumber)}
                                onQuickVerify={(num, next) => toggleBedVerification(num, next)}
                                onQuickToggleTask={(num, task) => togglePatientTask(num, task, true)}
                                onQuickToggleDpjpVisit={toggleDpjpVisit}
                                onQuickToggleConsultantVisit={toggleConsultantVisit}
                                onQuickAdmit={(b) => setSelectedBedNumber(b.bedNumber)}
                                onQuickKrs={(b) =>
                                  setKrsModalState({ open: true, initialBedNumber: b.bedNumber })
                                }
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeView === 'tasks' && (
                <PendingActionsView
                  beds={beds}
                  realtimeNow={realtimeNow}
                  privacyMasked={privacyMasked}
                  onToggleTask={togglePatientTask}
                  onAddTask={addPendingTask}
                  onOpenBedDetail={(b) => setSelectedBedNumber(b.bedNumber)}
                />
              )}

              {activeView === 'handover' && (
                <HandoverSessionPanel
                  beds={beds}
                  session={session}
                  movements={movements}
                  realtimeNow={realtimeNow}
                  realtimeDate={realtimeDate}
                  onUpdateSession={updateSession}
                  onToggleVerify={toggleBedVerification}
                  onToggleTask={togglePatientTask}
                  onToggleDpjpVisit={toggleDpjpVisit}
                  onToggleConsultantVisit={toggleConsultantVisit}
                  onOpenBedDetail={(b) => setSelectedBedNumber(b.bedNumber)}
                  onCompleteShift={completeShiftAndRotate}
                />
              )}

              {activeView === 'doctors' && (
                <DoctorSheetsView
                  beds={beds}
                  session={session}
                  realtimeNow={realtimeNow}
                  masterDoctors={masterDoctors}
                  isOwner={user.role === 'owner'}
                  privacyMasked={privacyMasked}
                  canExport={canExport}
                  onAuthorizeExport={logAndAuthorizeExport}
                  onToggleDpjpVisit={toggleDpjpVisit}
                  onToggleConsultantVisit={toggleConsultantVisit}
                  onOpenBedDetail={(b) => setSelectedBedNumber(b.bedNumber)}
                  onAddMasterDoctor={addMasterDoctor}
                  onUpdateMasterDoctor={updateMasterDoctor}
                  onToggleMasterDoctorStatus={toggleMasterDoctorStatus}
                />
              )}

              {activeView === 'report' && (
                <ReportExportView
                  beds={beds}
                  session={session}
                  history={history}
                  movements={movements}
                  realtimeNow={realtimeNow}
                  realtimeDate={realtimeDate}
                  privacyMasked={privacyMasked}
                  canExport={canExport}
                  canBackupJson={canBackupJson}
                  onAuthorizeExport={logAndAuthorizeExport}
                  onOpenKrsModal={() => setKrsModalState({ open: true })}
                  onAddMovement={addManualMovement}
                  onDischargeBed={(bedNum, reason) => {
                    dischargeBed(bedNum, reason);
                    if (selectedBedNumber === bedNum) setSelectedBedNumber(null);
                  }}
                  onRemoveMovement={removeMovement}
                  onExportJson={exportWardDataJson}
                  onImportJson={importWardData}
                  onResetBlank={resetToBlankWard}
                />
              )}

              {activeView === 'security' && (
                <SecurityAdminView
                  securityPolicy={securityPolicy}
                  memberUids={memberUids}
                  onUpdatePolicy={updateSecurityPolicy}
                  onSyncMembers={syncMemberUidsAcrossWard}
                  onImportLegacyJson={importWardData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#0D1320]/95 backdrop-blur-md border-t border-slate-200/[0.08] pb-safe no-print"
      >
        <div className="grid grid-cols-6 h-full">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  isActive ? 'text-[#FB7185] font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.icon}
                <span className="text-[10px] tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {selectedBed && (
        <BedDetailDrawer
          bed={selectedBed}
          realtimeNow={realtimeNow}
          realtimeDate={realtimeDate}
          emptyBeds={emptyBeds}
          masterDoctors={masterDoctors}
          nurseTeamLabel={
            [
              `Sif ${getNextShiftLabel(session.shift)}`,
              session.nextKashift ? `Kashift: ${session.nextKashift}` : '',
              session.nextPerawatPelaksana1,
              session.nextPerawatPelaksana2,
            ]
              .filter(Boolean)
              .join(' · ')
          }
          flushRef={drawerFlushRef}
          onClose={() => setSelectedBedNumber(null)}
          onAdmitPatient={admitPatientToBed}
          onSavePatient={(bedNum, updated, note) =>
            updateBedPatient(bedNum, updated, undefined, note)
          }
          onToggleVerify={toggleBedVerification}
          onDischarge={(bedNum, reason) => {
            dischargeBed(bedNum, reason);
            setSelectedBedNumber(null);
          }}
          onTransfer={transferBed}
        />
      )}

      {krsModalState.open && (
        <KrsModal
          occupiedBeds={occupiedBeds}
          initialBedNumber={krsModalState.initialBedNumber}
          realtimeNow={realtimeNow}
          realtimeDate={realtimeDate}
          realtimeTime={realtimeTime}
          onClose={() => setKrsModalState({ open: false })}
          onConfirmKrs={(bedNum, reason) => {
            dischargeBed(bedNum, reason);
            if (selectedBedNumber === bedNum) setSelectedBedNumber(null);
          }}
        />
      )}

      {isLocked && <ScreenLockOverlay />}
    </div>
  );
}
