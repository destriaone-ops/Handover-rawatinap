import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardList,
  Plus,
  Search,
} from 'lucide-react';
import { BedRecord, TeamZone } from '../types/handover';
import { calculateHospitalDuration, formatDateId } from '../utils/ews';
import { maskMrn, maskPatientName } from '../utils/privacy';

interface PendingActionsViewProps {
  beds: BedRecord[];
  realtimeNow: Date;
  privacyMasked?: boolean;
  onToggleTask: (bedNumber: number, taskText: string, markDone: boolean) => void;
  onAddTask: (bedNumber: number, taskText: string) => void;
  onOpenBedDetail: (bed: BedRecord) => void;
}

export const PendingActionsView: React.FC<PendingActionsViewProps> = ({
  beds,
  realtimeNow,
  privacyMasked = false,
  onToggleTask,
  onAddTask,
  onOpenBedDetail,
}) => {
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'Semua' | TeamZone>('Semua');
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [newTaskBed, setNewTaskBed] = useState<number>(
    beds.find((b) => b.occupied)?.bedNumber || 1
  );
  const [newTaskText, setNewTaskText] = useState('');

  const occupiedBeds = useMemo(
    () => beds.filter((b) => b.occupied && b.patient),
    [beds]
  );

  const totalPending = useMemo(
    () =>
      occupiedBeds.reduce(
        (sum, b) => sum + (b.patient?.sbar.pendingTasks.length || 0),
        0
      ),
    [occupiedBeds]
  );

  const totalCompleted = useMemo(
    () =>
      occupiedBeds.reduce(
        (sum, b) => sum + (b.patient?.sbar.completedTasks.length || 0),
        0
      ),
    [occupiedBeds]
  );

  const filteredBedsWithTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return occupiedBeds
      .filter((bed) => {
        const p = bed.patient!;
        if (teamFilter !== 'Semua' && bed.team !== teamFilter) return false;
        if (onlyPriority && p.acuity === 'Stabil') return false;

        const hasVisibleTasks = showCompleted
          ? p.sbar.pendingTasks.length > 0 || p.sbar.completedTasks.length > 0
          : p.sbar.pendingTasks.length > 0;
        if (!hasVisibleTasks) return false;

        if (!q) return true;
        const text = `${bed.bedCode} ${bed.roomLabel} ${p.name} ${p.mrn} ${p.sbar.pendingTasks.join(' ')} ${p.sbar.completedTasks.join(' ')}`.toLowerCase();
        return text.includes(q);
      })
      .sort((a, b) => {
        const rank = { Kritis: 0, Observasi: 1, Stabil: 2 };
        const diff = rank[a.patient!.acuity] - rank[b.patient!.acuity];
        return diff !== 0 ? diff : a.bedNumber - b.bedNumber;
      });
  }, [occupiedBeds, search, teamFilter, onlyPriority, showCompleted]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim() || !newTaskBed) return;
    onAddTask(newTaskBed, newTaskText.trim());
    setNewTaskText('');
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/[0.08] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Tindakan Operan ke Sif Berikutnya
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Daftar seluruh tindakan keperawatan yang dioperkan dan belum dilakukan. Ketuk kotak cek saat tindakan selesai dikerjakan.
            </p>
          </div>
          <div className="flex items-center gap-5 font-mono tabular-nums">
            <div>
              <span className="text-2xl font-bold text-amber-300">{totalPending}</span>
              <span className="block text-[11px] font-sans text-slate-400">
                Belum dilakukan
              </span>
            </div>
            <div>
              <span className="text-2xl font-bold text-emerald-400">{totalCompleted}</span>
              <span className="block text-[11px] font-sans text-slate-400">
                Sudah selesai
              </span>
            </div>
          </div>
        </div>

        {/* Quick Add Action to Any Occupied Bed */}
        {occupiedBeds.length > 0 && (
          <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={newTaskBed}
              onChange={(e) => setNewTaskBed(Number(e.target.value))}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs font-medium text-slate-100 sm:w-64 focus:outline-none focus:border-[#E11D48]"
            >
              {occupiedBeds.map((b) => (
                <option key={b.bedNumber} value={b.bedNumber}>
                  {b.roomLabel} · {b.bedCode} —{' '}
                  {privacyMasked ? maskPatientName(b.patient!.name) : b.patient!.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Tambah tindakan baru untuk sif berikutnya (misal: Cek GDS pukul 21.00)..."
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/25"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs font-semibold shadow-[0_6px_18px_rgba(225,29,72,0.28)] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Tindakan</span>
            </button>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pasien, ruang/bed, atau nama tindakan..."
              className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl">
              {(['Semua', 'Tim A', 'Tim B', 'Tim C'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTeamFilter(t)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                    teamFilter === t
                      ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyPriority((p) => !p)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                onlyPriority
                  ? 'bg-[#E11D48] text-white border-[#E11D48]'
                  : 'bg-[#0D1320] text-slate-300 border-slate-200/[0.12] hover:bg-[#161F30] hover:text-white'
              }`}
            >
              Kritis / Observasi Saja
            </button>

            <button
              type="button"
              onClick={() => setShowCompleted((p) => !p)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                showCompleted
                  ? 'bg-slate-100 text-[#0B0F17] border-slate-100'
                  : 'bg-[#0D1320] text-slate-300 border-slate-200/[0.12] hover:bg-[#161F30] hover:text-white'
              }`}
            >
              {showCompleted ? 'Sembunyikan Selesai' : 'Tampilkan Yang Selesai'}
            </button>
          </div>
        </div>
      </section>

      {/* Consolidated Task List by Bed */}
      {filteredBedsWithTasks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-10 text-center">
          <ClipboardList className="w-8 h-8 text-slate-500 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-white">
            Tidak ada tindakan belum selesai yang cocok dengan filter
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Semua tindakan yang sesuai sudah dikerjakan atau tambahkan tindakan baru di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBedsWithTasks.map((bed) => {
            const p = bed.patient!;
            const stayDuration = calculateHospitalDuration(p.admittedDate, p.admittedAt, realtimeNow);
            return (
              <article
                key={bed.bedNumber}
                className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
                  p.acuity === 'Kritis'
                    ? 'border-rose-500/45 bg-[#17131D]'
                    : p.acuity === 'Observasi'
                      ? 'border-amber-500/35 bg-[#151821]'
                      : 'border-slate-200/[0.09] bg-[#111827]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-bold text-white tabular-nums">
                        {bed.roomLabel} · {bed.bedCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{bed.team}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          p.acuity === 'Kritis'
                            ? 'text-[#FB7185] font-semibold flex items-center gap-1'
                            : p.acuity === 'Observasi'
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400 font-medium'
                        }
                      >
                        {p.acuity === 'Kritis' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {p.acuity}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white mt-0.5">
                      {privacyMasked ? maskPatientName(p.name) : p.name}{' '}
                      <span className="text-xs font-normal font-mono text-slate-400">
                        ({privacyMasked ? maskMrn(p.mrn) : p.mrn})
                      </span>
                    </h3>
                    <p className="text-xs text-slate-300 tabular-nums">
                      {p.diagnosis} · DPJP: {p.dpjp} · Masuk: {formatDateId(p.admittedDate)} (
                      <span className={`font-semibold ${stayDuration.isLongStayWarning ? 'text-[#FB7185]' : 'text-emerald-400'}`}>
                        {stayDuration.formattedDays}
                      </span>
                      {' · '}
                      <span className="font-mono text-slate-300">{stayDuration.formattedHours}</span>
                      )
                    </p>
                    {stayDuration.isLongStayWarning && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] font-semibold text-amber-200">
                        <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                        <span>Peringatan: {stayDuration.formattedDays} (≥ 4 hari)</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenBedDetail(bed)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-xs font-semibold text-slate-200 hover:bg-[#161F30] hover:text-white flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Buka SBAR</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  {p.sbar.pendingTasks.map((task, idx) => (
                    <button
                      key={`pending-${bed.bedNumber}-${idx}`}
                      type="button"
                      onClick={() => onToggleTask(bed.bedNumber, task, true)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-amber-500/35 bg-amber-950/35 hover:bg-amber-950/55 text-left flex items-center gap-3 transition-colors cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-md border-2 border-amber-400 bg-[#0D1320] shrink-0" />
                      <span className="text-sm font-medium text-white flex-1">
                        {task}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-amber-300 whitespace-nowrap shrink-0">
                        Belum selesai
                      </span>
                    </button>
                  ))}

                  {showCompleted &&
                    p.sbar.completedTasks.map((task, idx) => (
                      <button
                        key={`done-${bed.bedNumber}-${idx}`}
                        type="button"
                        onClick={() => onToggleTask(bed.bedNumber, task, false)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200/[0.08] bg-[#0D1320] hover:bg-[#161F30] text-left flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-sm text-slate-500 line-through flex-1">
                          {task}
                        </span>
                        <span className="text-[11px] font-mono font-medium text-emerald-400 whitespace-nowrap shrink-0">
                          Selesai
                        </span>
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
