import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  BedRecord,
  DoctorRoleType,
  PatientMovementEntry,
  ShiftSession,
  ShiftType,
} from '../types/handover';
import {
  calculateEwsScore,
  calculateHospitalDuration,
  computeDailyCensus,
  formatDateId,
  getNextShiftLabel,
  validateSbarCompleteness,
} from '../utils/ews';

interface HandoverSessionPanelProps {
  beds: BedRecord[];
  session: ShiftSession;
  movements: PatientMovementEntry[];
  realtimeNow: Date;
  realtimeDate: string;
  onUpdateSession: (patch: Partial<ShiftSession>) => void;
  onToggleVerify: (bedNumber: number, verified: boolean, receiverNote?: string) => void;
  onToggleTask: (bedNumber: number, taskText: string, markDone: boolean) => void;
  onToggleDpjpVisit: (bedNumber: number, visited: boolean) => void;
  onToggleConsultantVisit: (
    bedNumber: number,
    doctorName: string,
    role: DoctorRoleType,
    visited: boolean
  ) => void;
  onOpenBedDetail: (bed: BedRecord) => void;
  onCompleteShift: () => void;
}

export const HandoverSessionPanel: React.FC<HandoverSessionPanelProps> = ({
  beds,
  session,
  movements,
  realtimeNow,
  realtimeDate,
  onUpdateSession,
  onToggleVerify,
  onToggleTask,
  onToggleDpjpVisit,
  onToggleConsultantVisit,
  onOpenBedDetail,
  onCompleteShift,
}) => {
  const [sortMode, setSortMode] = useState<'priority' | 'bed_order'>('priority');
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [quickNote, setQuickNote] = useState<Record<number, string>>({});

  const dailyCensus = useMemo(
    () => computeDailyCensus(beds, movements, realtimeDate),
    [beds, movements, realtimeDate]
  );

  const occupiedBeds = useMemo(
    () => beds.filter((b) => b.occupied && b.patient),
    [beds]
  );

  const verifiedCount = useMemo(
    () => occupiedBeds.filter((b) => b.handover.verified).length,
    [occupiedBeds]
  );

  const totalPendingTasks = useMemo(
    () =>
      occupiedBeds.reduce(
        (sum, b) => sum + (b.patient?.sbar.pendingTasks.length || 0),
        0
      ),
    [occupiedBeds]
  );

  const incompleteSbarCount = useMemo(
    () =>
      occupiedBeds.filter((b) => !validateSbarCompleteness(b.patient!).isComplete)
        .length,
    [occupiedBeds]
  );

  const unverifiedCriticalCount = useMemo(
    () =>
      occupiedBeds.filter(
        (b) => b.patient?.acuity === 'Kritis' && !b.handover.verified
      ).length,
    [occupiedBeds]
  );

  const orderedBeds = useMemo(() => {
    const list = [...occupiedBeds];
    if (sortMode === 'bed_order') {
      return list.sort((a, b) => a.bedNumber - b.bedNumber);
    }
    const acuityRank = { Kritis: 0, Observasi: 1, Stabil: 2 };
    return list.sort((a, b) => {
      if (a.handover.verified !== b.handover.verified) {
        return a.handover.verified ? 1 : -1;
      }
      const rankDiff =
        acuityRank[a.patient!.acuity] - acuityRank[b.patient!.acuity];
      if (rankDiff !== 0) return rankDiff;
      return a.bedNumber - b.bedNumber;
    });
  }, [occupiedBeds, sortMode]);

  const progressPct =
    occupiedBeds.length > 0
      ? Math.round((verifiedCount / occupiedBeds.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Shift Metadata & Sign-Off Setup */}
      <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/[0.08] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Sesi Serah Terima Sif — Ruangan Sakura
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Lengkapi identitas 1 Kashift &amp; 2 Perawat Pelaksana untuk sif berjalan maupun sif berikutnya, cek visite dokter &amp; tindakan belum dilakukan ({totalPendingTasks} tindakan), lalu verifikasi setiap bed.
            </p>
          </div>
          <div className="text-left sm:text-right font-mono tabular-nums">
            <span className="text-2xl font-bold text-[#FB7185]">
              {verifiedCount}/{occupiedBeds.length}
            </span>
            <span className="block text-xs text-slate-400 font-sans">
              Pasien terverifikasi ({progressPct}%)
            </span>
          </div>
        </div>

        <div className="w-full h-2 bg-[#0D1320] border border-slate-200/[0.06] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#E11D48] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Sensus Harian Pasien (Terisi, MRS, KRS, Kosong) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">
              Pasien Terisi
            </span>
            <span className="text-base font-bold font-mono text-white tabular-nums">
              {occupiedBeds.length} / 33
            </span>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/35 px-3 py-2.5">
            <span className="text-[11px] text-emerald-300 block">
              Pasien Masuk (MRS)
            </span>
            <span className="text-base font-bold font-mono text-emerald-200 tabular-nums">
              +{dailyCensus.mrsCount}
            </span>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/35 px-3 py-2.5">
            <span className="text-[11px] text-amber-300 block">
              Pasien Keluar (KRS)
            </span>
            <span className="text-base font-bold font-mono text-amber-200 tabular-nums">
              -{dailyCensus.krsCount}
            </span>
          </div>
          <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">
              Bed Kosong Tersedia
            </span>
            <span className="text-base font-bold font-mono text-white tabular-nums">
              {33 - occupiedBeds.length} Bed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tanggal
            </label>
            <input
              type="date"
              value={session.date}
              onChange={(e) => onUpdateSession({ date: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm font-mono text-white focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Sif Berjalan
            </label>
            <select
              value={session.shift}
              onChange={(e) => onUpdateSession({ shift: e.target.value as ShiftType })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white focus:outline-none focus:border-[#E11D48]"
            >
              <option value="Pagi">Pagi (07.00–14.00)</option>
              <option value="Sore">Sore (14.00–21.00)</option>
              <option value="Malam">Malam (21.00–07.00)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Tim Perawat Shift Berjalan */}
          <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-white">
              Perawat Sif Berjalan — Sif {session.shift} (Pemberi Operan)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Kashift (1 Orang)
                </label>
                <input
                  type="text"
                  value={session.kashift}
                  onChange={(e) => onUpdateSession({ kashift: e.target.value })}
                  placeholder="Nama Kashift..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Perawat Pelaksana 1
                </label>
                <input
                  type="text"
                  value={session.perawatPelaksana1}
                  onChange={(e) => onUpdateSession({ perawatPelaksana1: e.target.value })}
                  placeholder="Nama Pelaksana 1..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Perawat Pelaksana 2
                </label>
                <input
                  type="text"
                  value={session.perawatPelaksana2}
                  onChange={(e) => onUpdateSession({ perawatPelaksana2: e.target.value })}
                  placeholder="Nama Pelaksana 2..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>
            </div>
          </div>

          {/* Tim Perawat Shift Berikutnya */}
          <div className="rounded-xl border border-[#E11D48]/30 bg-[#17131D] p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-rose-300">
              Perawat Sif Berikutnya — Sif {getNextShiftLabel(session.shift)} (Penerima Operan)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Kashift (1 Orang)
                </label>
                <input
                  type="text"
                  value={session.nextKashift}
                  onChange={(e) => onUpdateSession({ nextKashift: e.target.value })}
                  placeholder="Nama Kashift..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Perawat Pelaksana 1
                </label>
                <input
                  type="text"
                  value={session.nextPerawatPelaksana1}
                  onChange={(e) => onUpdateSession({ nextPerawatPelaksana1: e.target.value })}
                  placeholder="Nama Pelaksana 1..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Perawat Pelaksana 2
                </label>
                <input
                  type="text"
                  value={session.nextPerawatPelaksana2}
                  onChange={(e) => onUpdateSession({ nextPerawatPelaksana2: e.target.value })}
                  placeholder="Nama Pelaksana 2..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Catatan Umum Ruangan / Ketersediaan Alat &amp; Logistik
          </label>
          <textarea
            rows={2}
            value={session.generalWardNote}
            onChange={(e) => onUpdateSession({ generalWardNote: e.target.value })}
            placeholder="Catatan bed kosong, stok oksigen, alat rusak, pasien rencana pulang/operasi..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
          />
        </div>

        {(unverifiedCriticalCount > 0 || incompleteSbarCount > 0) && (
          <div className="p-3.5 rounded-xl bg-amber-950/55 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-100">Pemeriksaan Anti-Kesalahan Operan:</p>
              {unverifiedCriticalCount > 0 && (
                <p>
                  • Masih ada <strong className="text-white">{unverifiedCriticalCount} pasien Kritis</strong> yang belum diverifikasi.
                </p>
              )}
              {incompleteSbarCount > 0 && (
                <p>
                  • Terdapat <strong className="text-white">{incompleteSbarCount} pasien</strong> dengan kolom SBAR/Alergi yang belum lengkap.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl">
            <button
              type="button"
              onClick={() => setSortMode('priority')}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortMode === 'priority'
                  ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Urutkan: Belum Operan &amp; Kritis
            </button>
            <button
              type="button"
              onClick={() => setSortMode('bed_order')}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortMode === 'bed_order'
                  ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Urutkan: Sakura 1–13
            </button>
          </div>

          {!confirmComplete ? (
            <button
              type="button"
              onClick={() => setConfirmComplete(true)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs font-semibold shadow-[0_6px_18px_rgba(225,29,72,0.28)] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Tutup Sif &amp; Arsipkan Operan</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 bg-red-950/50 border border-[#E11D48]/40 p-2 rounded-xl">
              <span className="text-xs font-medium text-white px-1">
                Arsipkan sif {session.shift} &amp; lanjut sif berikutnya?
              </span>
              <button
                type="button"
                onClick={() => {
                  onCompleteShift();
                  setConfirmComplete(false);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs font-semibold cursor-pointer"
              >
                Ya, Selesaikan Sif
              </button>
              <button
                type="button"
                onClick={() => setConfirmComplete(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0D1320] border border-slate-200/15 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Guided Bed-by-Bed Handover List */}
      {orderedBeds.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            Belum ada pasien terisi di Ruangan Sakura.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Tambahkan pasien dari Papan Bed untuk memulai operan sif.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orderedBeds.map((bed) => {
            const p = bed.patient!;
            const ews = calculateEwsScore(p.vitals, p.consciousness);
            const stayDuration = calculateHospitalDuration(p.admittedDate, p.admittedAt, realtimeNow);
            const noteVal =
              quickNote[bed.bedNumber] !== undefined
                ? quickNote[bed.bedNumber]
                : bed.handover.receiverNote;

            return (
              <div
                key={bed.bedNumber}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  bed.handover.verified
                    ? 'border-emerald-500/35 bg-[#101C1B]'
                    : p.acuity === 'Kritis'
                      ? 'border-rose-500/45 bg-[#17131D]'
                      : 'border-slate-200/[0.09] bg-[#111827]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    {/* Header Metadata */}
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
                            ? 'text-[#FB7185] font-semibold'
                            : p.acuity === 'Observasi'
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400 font-medium'
                        }
                      >
                        {p.acuity} (EWS {ews.score})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        TD {p.vitals.systolic}/{p.vitals.diastolic} · N {p.vitals.heartRate} · S {p.vitals.temperature.toFixed(1)}°C · SpO2 {p.vitals.spo2}%
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {p.name}{' '}
                        <span className="text-xs font-normal text-slate-400 font-mono">
                          ({p.mrn} · {p.age}th/{p.gender})
                        </span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                        Masuk: {formatDateId(p.admittedDate)} ·{' '}
                        <span
                          className={`font-semibold ${
                            stayDuration.isLongStayWarning ? 'text-[#FB7185]' : 'text-emerald-400'
                          }`}
                        >
                          {stayDuration.formattedDays}
                        </span>
                        {' · '}
                        <span className="font-mono text-slate-300">
                          {stayDuration.formattedHours}
                        </span>
                      </p>
                      {stayDuration.isLongStayWarning && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-xs font-semibold text-amber-200">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span>Peringatan: Pasien sudah {stayDuration.formattedDays} (≥ 4 hari)</span>
                        </p>
                      )}
                      <p className="text-xs font-medium text-slate-200 mt-1">
                        {p.diagnosis}
                      </p>
                    </div>

                    {/* Checklist Visite DPJP & Konsulan / Rawat Bersama */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleDpjpVisit(bed.bedNumber, !p.dpjpVisited)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                          p.dpjpVisited
                            ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                            : 'bg-[#0D1320] border-slate-200/[0.1] text-slate-200 hover:bg-[#161F30]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center shrink-0 ${
                            p.dpjpVisited
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-500 bg-[#111827]'
                          }`}
                        >
                          {p.dpjpVisited && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span>
                          <strong>DPJP:</strong> {p.dpjp} (
                          <span className={p.dpjpVisited ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                            {p.dpjpVisited ? 'Sudah Visite' : 'Belum Visite'}
                          </span>
                          )
                        </span>
                      </button>

                      {(p.consultants || []).map((c, idx) => (
                        <button
                          key={`${bed.bedNumber}-hcons-${idx}`}
                          type="button"
                          onClick={() =>
                            onToggleConsultantVisit(bed.bedNumber, c.name, c.type, !c.visited)
                          }
                          title={
                            c.type === 'Konsulan' && !c.visited
                              ? 'Klik saat sudah visite untuk langsung menghapus nama dokter konsulan'
                              : undefined
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                            c.visited
                              ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                              : 'bg-[#0D1320] border-slate-200/[0.1] text-slate-200 hover:bg-[#161F30]'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center shrink-0 ${
                              c.visited
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-500 bg-[#111827]'
                            }`}
                          >
                            {c.visited && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span>
                            <strong>{c.type}:</strong> {c.name} (
                            <span className={c.visited ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                              {c.visited ? 'Sudah Visite' : 'Belum Visite'}
                            </span>
                            )
                          </span>
                        </button>
                      ))}
                    </div>

                    {(p.safety.hasAllergy || p.safety.fallRisk === 'Tinggi' || p.safety.npoStatus || p.safety.highAlertMeds) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-rose-300">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        {p.safety.hasAllergy && <span>Alergi: {p.safety.allergyNote}</span>}
                        {p.safety.fallRisk === 'Tinggi' && <span>Risiko Jatuh Tinggi</span>}
                        {p.safety.npoStatus && <span>Puasa (NPO)</span>}
                        {p.safety.highAlertMeds && <span>{p.safety.highAlertNote || 'Obat High-Alert'}</span>}
                      </div>
                    )}

                    {/* Tindakan Belum Dilakukan */}
                    {p.sbar.pendingTasks.length > 0 && (
                      <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 space-y-1.5">
                        <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                          <span>
                            Tindakan Dioperkan ke Sif Berikutnya (Belum Dilakukan):
                          </span>
                        </p>
                        <div className="space-y-1">
                          {p.sbar.pendingTasks.map((task, idx) => (
                            <button
                              key={`${bed.bedNumber}-handover-task-${idx}`}
                              type="button"
                              onClick={() => onToggleTask(bed.bedNumber, task, true)}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#0D1320] border border-amber-500/30 hover:bg-amber-950/50 text-xs font-medium text-white flex items-center gap-2.5 cursor-pointer"
                            >
                              <span className="w-4 h-4 rounded-xs border-2 border-amber-400 shrink-0" />
                              <span>{task}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Structured SBAR Compact Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs leading-relaxed">
                      <div className="p-2.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.06]">
                        <span className="font-semibold text-white">S (Situation): </span>
                        <span className="text-slate-300">{p.sbar.situation}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.06]">
                        <span className="font-semibold text-white">B (Background): </span>
                        <span className="text-slate-300">{p.sbar.background}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.06]">
                        <span className="font-semibold text-white">A (Assessment): </span>
                        <span className="text-slate-300">{p.sbar.assessment}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#17131D] border border-[#E11D48]/25">
                        <span className="font-semibold text-rose-300">R (Recommendation): </span>
                        <span className="text-slate-200">{p.sbar.recommendation}</span>
                      </div>
                      <div className="md:col-span-2 p-2.5 rounded-xl bg-[#0D1320] border border-slate-200/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <span className="font-semibold text-rose-300">Infus: </span>
                          <span className="text-slate-200">
                            {p.sbar.ivAccess?.trim() || '-'}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-white">Terapi yang Diberikan: </span>
                          <span className="text-slate-200 whitespace-pre-line">
                            {p.sbar.therapy?.trim() || '-'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Side Verification Controls */}
                  <div className="lg:w-72 shrink-0 flex flex-col justify-between gap-2.5 pt-2 lg:pt-0 lg:border-l lg:border-slate-200/[0.08] lg:pl-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Catatan Verifikasi Penerima
                      </label>
                      <input
                        type="text"
                        value={noteVal}
                        onChange={(e) =>
                          setQuickNote((prev) => ({
                            ...prev,
                            [bed.bedNumber]: e.target.value,
                          }))
                        }
                        placeholder="Misal: Gelang & infus sesuai..."
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] text-xs bg-[#0D1320] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenBedDetail(bed)}
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-xs font-semibold text-slate-200 hover:bg-[#161F30] hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Edit SBAR</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onToggleVerify(
                            bed.bedNumber,
                            !bed.handover.verified,
                            noteVal
                          )
                        }
                        className={`flex-1 min-h-[42px] px-3.5 py-2 rounded-xl font-display text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          bed.handover.verified
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[0_4px_14px_rgba(225,29,72,0.28)]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {bed.handover.verified ? 'Terverifikasi' : 'Verifikasi'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
