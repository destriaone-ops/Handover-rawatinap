import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  LogOut,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BedRecord,
  HandoverArchiveEntry,
  PatientMovementEntry,
  PatientMovementType,
  ShiftSession,
} from '../types/handover';
import {
  buildWhatsAppHandoverReport,
  calculateEwsScore,
  calculateHospitalDuration,
  computeDailyCensus,
  formatDateId,
  formatTimeId,
  getNextShiftLabel,
} from '../utils/ews';
import { exportHandoverToExcel, exportHandoverToPdf } from '../utils/exportReports';
import { maskMrn, maskPatientName } from '../utils/privacy';
import { ShiftHistoryView } from './ShiftHistoryView';

interface ReportExportViewProps {
  beds: BedRecord[];
  session: ShiftSession;
  history: HandoverArchiveEntry[];
  movements: PatientMovementEntry[];
  realtimeNow: Date;
  realtimeDate: string;
  privacyMasked?: boolean;
  canExport?: boolean;
  canBackupJson?: boolean;
  onAuthorizeExport?: (format: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenKrsModal: () => void;
  onAddMovement: (entry: Omit<PatientMovementEntry, 'id' | 'recordedAt'>) => void;
  onDischargeBed: (bedNumber: number, reason: string) => void;
  onRemoveMovement: (id: string) => void;
  onExportJson: () => string;
  onImportJson: (json: string) => Promise<{ ok: boolean; error?: string }>;
  onResetBlank: () => void;
}

export const ReportExportView: React.FC<ReportExportViewProps> = ({
  beds,
  session,
  history,
  movements,
  realtimeNow,
  realtimeDate,
  privacyMasked = false,
  canExport = true,
  canBackupJson = false,
  onAuthorizeExport,
  onOpenKrsModal,
  onAddMovement,
  onDischargeBed,
  onRemoveMovement,
  onExportJson,
  onImportJson,
  onResetBlank,
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'history'>('summary');
  const [censusDate, setCensusDate] = useState(realtimeDate);
  const [censusDateAutoSynced, setCensusDateAutoSynced] = useState(true);

  useEffect(() => {
    if (censusDateAutoSynced) {
      setCensusDate(realtimeDate);
    }
  }, [censusDateAutoSynced, realtimeDate]);

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualType, setManualType] = useState<PatientMovementType>('KRS');
  const [manualName, setManualName] = useState('');
  const [manualMrn, setManualMrn] = useState('');
  const [manualBedNumber, setManualBedNumber] = useState<number>(1);
  const [manualNote, setManualNote] = useState('Pulang Medis / Sembuh');
  const [copied, setCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    msg: string;
  } | null>(null);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [exportDeniedMsg, setExportDeniedMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const occupiedBeds = beds.filter((b) => b.occupied && b.patient);
  const dailyCensus = useMemo(
    () => computeDailyCensus(beds, movements, censusDate || realtimeDate),
    [beds, movements, censusDate, realtimeDate]
  );
  const shiftDayCensus = useMemo(
    () => computeDailyCensus(beds, movements, realtimeDate),
    [beds, movements, realtimeDate]
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const matchedBed = beds.find((b) => b.bedNumber === manualBedNumber);
    const noteText =
      manualNote.trim() ||
      (manualType === 'MRS' ? 'Masuk Rawat Inap' : 'Pulang Medis / Sembuh');

    if (manualType === 'KRS' && matchedBed && matchedBed.occupied) {
      onDischargeBed(matchedBed.bedNumber, noteText);
    } else {
      onAddMovement({
        date: censusDate || realtimeDate,
        type: manualType,
        bedCode: matchedBed?.bedCode || 'Bed 1',
        roomLabel: matchedBed?.roomLabel || 'Sakura 1',
        patientName: manualName.trim(),
        mrn: manualMrn.trim().toUpperCase() || '-',
        note: noteText,
        shift: session.shift,
      });
    }
    setManualName('');
    setManualMrn('');
    setShowManualForm(false);
  };

  const authorize = async (format: string, isJson = false): Promise<boolean> => {
    setExportDeniedMsg(null);
    if (isJson ? !canBackupJson : !canExport) {
      setExportDeniedMsg(
        isJson
          ? 'Unduh / impor backup JSON dibatasi hanya untuk Owner demi kerahasiaan data pasien.'
          : 'Ekspor laporan dibatasi oleh kebijakan keamanan Owner.'
      );
      return false;
    }
    if (onAuthorizeExport) {
      const res = await onAuthorizeExport(format);
      if (!res.ok) {
        setExportDeniedMsg(res.error || 'Aksi ekspor dibatasi oleh Owner.');
        return false;
      }
    }
    return true;
  };

  const handleCopyWhatsApp = async () => {
    if (!(await authorize('WhatsApp Handover'))) return;
    const reportText = buildWhatsAppHandoverReport(beds, session, movements, new Date());
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = reportText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadBackup = async () => {
    if (!(await authorize('Backup JSON', true))) return;
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakura-handover-${session.date}-sif-${session.shift.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = await onImportJson(content);
      if (result.ok) {
        setImportStatus({
          type: 'success',
          msg: 'Data 33 bed Ruangan Sakura berhasil dipulihkan dari file backup.',
        });
      } else {
        setImportStatus({
          type: 'error',
          msg: result.error || 'Gagal membaca file backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl w-fit no-print">
        <button
          type="button"
          onClick={() => setSubTab('summary')}
          className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'summary'
              ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Laporan 33 Bed &amp; Backup
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'history'
              ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Riwayat Sif ({history.length})
        </button>
      </div>

      {subTab === 'history' ? (
        <ShiftHistoryView history={history} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 no-print">
            <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Unduh &amp; Bagikan Laporan Handover
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Unduh rekap 33 bed, tindakan operan, visite dokter, &amp; sensus MRS/KRS langsung dalam format Excel (.xlsx) atau PDF (.pdf), salin ke WhatsApp, atau cetak fisik.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canExport}
                  onClick={async () => {
                    if (await authorize('Excel Handover 33 Bed')) {
                      exportHandoverToExcel(beds, session, movements, new Date());
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Unduh Excel (.xlsx)</span>
                </button>

                <button
                  type="button"
                  disabled={!canExport}
                  onClick={async () => {
                    if (await authorize('PDF Handover 33 Bed')) {
                      exportHandoverToPdf(beds, session, movements, new Date());
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-xs font-semibold shadow-[0_6px_16px_rgba(225,29,72,0.28)] disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Unduh PDF (.pdf)</span>
                </button>

                <button
                  type="button"
                  disabled={!canExport}
                  onClick={handleCopyWhatsApp}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-white text-xs font-semibold hover:bg-[#161F30] disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>
                    {copied ? 'Teks Tersalin!' : 'Salin Format WhatsApp'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canExport}
                  onClick={async () => {
                    if (await authorize('Cetak Handover')) {
                      window.print();
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-slate-200 text-xs font-semibold hover:bg-[#161F30] hover:text-white disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Langsung</span>
                </button>
              </div>

              {exportDeniedMsg && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-[#E11D48]/50 text-xs font-medium text-red-200">
                  {exportDeniedMsg}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Backup &amp; Transfer Data (Khusus Otorisasi)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {canBackupJson
                    ? 'Unduh atau pulihkan file backup JSON 33 bed Ruangan Sakura.'
                    : 'Backup file mentah JSON dibatasi hanya untuk akun Owner demi kerahasiaan data pasien.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canBackupJson}
                  onClick={handleDownloadBackup}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 text-[#0B0F17] text-xs font-bold hover:bg-white disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Backup (.json)</span>
                </button>

                <button
                  type="button"
                  disabled={!canBackupJson}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-slate-200 text-xs font-semibold hover:bg-[#161F30] hover:text-white disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Muat File Backup</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {importStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      : 'bg-red-950/60 border-[#E11D48]/50 text-red-200'
                  }`}
                >
                  {importStatus.msg}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200/[0.08] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmBlank(true)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E11D48]/40 bg-[#0D1320] text-xs font-medium text-rose-300 hover:bg-red-950/50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kosongkan Semua 33 Bed</span>
                </button>
              </div>

              {confirmBlank && (
                <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-950/50 space-y-2">
                  <p className="text-xs font-medium text-amber-200">
                    Semua 33 bed akan dikosongkan agar Anda bisa menginput data pasien Ruangan Sakura dari awal. Lanjutkan?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetBlank();
                        setConfirmBlank(false);
                      }}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold cursor-pointer"
                    >
                      Ya, Lanjutkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBlank(false)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0D1320] border border-slate-200/15 text-xs font-medium text-slate-300 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Rekap Harian Pasien MRS & KRS */}
          <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/[0.08] pb-4">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
                  Rekap Harian Pasien MRS (Masuk) &amp; KRS (Keluar)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Otomatis tercatat saat menerima pasien baru (MRS) atau memulangkan/mengosongkan bed (KRS).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <input
                  type="date"
                  value={censusDate}
                  onChange={(e) => {
                    setCensusDateAutoSynced(e.target.value === realtimeDate);
                    setCensusDate(e.target.value);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-xs font-mono text-white focus:outline-none focus:border-[#E11D48]"
                />
                {occupiedBeds.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenKrsModal}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Catat Pasien KRS</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-xs font-semibold text-slate-200 hover:bg-[#161F30] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Catat Manual</span>
                </button>
              </div>
            </div>

            {showManualForm && (
              <form
                onSubmit={handleManualSubmit}
                className="p-3.5 rounded-xl border border-slate-200/[0.08] bg-[#0D1320] grid grid-cols-1 sm:grid-cols-6 gap-2.5 no-print"
              >
                <select
                  value={manualType}
                  onChange={(e) => {
                    const nextType = e.target.value as PatientMovementType;
                    setManualType(nextType);
                    setManualNote(
                      nextType === 'MRS' ? 'Masuk Rawat Inap' : 'Pulang Medis / Sembuh'
                    );
                  }}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-semibold text-white focus:outline-none focus:border-[#E11D48]"
                >
                  <option value="KRS">KRS (Keluar)</option>
                  <option value="MRS">MRS (Masuk)</option>
                </select>
                <select
                  value={manualBedNumber}
                  onChange={(e) => setManualBedNumber(Number(e.target.value))}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-mono text-white focus:outline-none focus:border-[#E11D48]"
                >
                  {beds.map((b) => (
                    <option key={b.bedNumber} value={b.bedNumber}>
                      {b.roomLabel} · {b.bedCode}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Nama pasien..."
                  required
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
                <input
                  type="text"
                  value={manualMrn}
                  onChange={(e) => setManualMrn(e.target.value)}
                  placeholder="No. RM (opsional)"
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
                <input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Keterangan (Pulang/APS/IGD)"
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.1] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold cursor-pointer"
                >
                  Simpan Log
                </button>
              </form>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/35 p-3">
                <p className="text-[11px] font-semibold text-emerald-300">
                  Total MRS ({formatDateId(dailyCensus.date)})
                </p>
                <p className="mt-1 text-2xl font-bold font-mono text-emerald-200 tabular-nums">
                  {dailyCensus.mrsCount}
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/35 p-3">
                <p className="text-[11px] font-semibold text-amber-300">
                  Total KRS ({formatDateId(dailyCensus.date)})
                </p>
                <p className="mt-1 text-2xl font-bold font-mono text-amber-200 tabular-nums">
                  {dailyCensus.krsCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] p-3">
                <p className="text-[11px] font-medium text-slate-400">
                  Selisih Bersih (MRS − KRS)
                </p>
                <p className="mt-1 text-2xl font-bold font-mono text-white tabular-nums">
                  {dailyCensus.netChange > 0
                    ? `+${dailyCensus.netChange}`
                    : dailyCensus.netChange}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] p-3">
                <p className="text-[11px] font-medium text-slate-400">
                  Pasien Terisi Saat Ini
                </p>
                <p className="mt-1 text-2xl font-bold font-mono text-white tabular-nums">
                  {occupiedBeds.length}
                  <span className="text-xs font-normal text-slate-500"> / 33</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-emerald-300 border-b border-slate-200/[0.08] pb-1.5">
                  Daftar Pasien MRS ({dailyCensus.mrsCount})
                </h3>
                {dailyCensus.mrsList.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2">
                    Belum ada pasien masuk pada {formatDateId(dailyCensus.date)}.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200/[0.06] text-xs">
                    {dailyCensus.mrsList.map((item) => (
                      <li
                        key={item.id}
                        className="py-2 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white">
                            {item.roomLabel} · {item.bedCode} — {item.patientName}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {item.mrn} · {item.note}
                            {item.shift ? ` · Sif ${item.shift}` : ''}
                            {item.recordedAt ? ` (${formatTimeId(item.recordedAt)})` : ''}
                          </p>
                        </div>
                        {item.source === 'log' && (
                          <button
                            type="button"
                            onClick={() => onRemoveMovement(item.id)}
                            aria-label="Hapus catatan MRS"
                            className="p-1.5 text-slate-400 hover:text-[#FB7185] shrink-0 no-print cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200/[0.08] bg-[#0D1320] p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-amber-300 border-b border-slate-200/[0.08] pb-1.5">
                  Daftar Pasien KRS ({dailyCensus.krsCount})
                </h3>
                {dailyCensus.krsList.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2">
                    Belum ada pasien keluar pada {formatDateId(dailyCensus.date)}.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200/[0.06] text-xs">
                    {dailyCensus.krsList.map((item) => (
                      <li
                        key={item.id}
                        className="py-2 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white">
                            {item.roomLabel} · {item.bedCode} — {item.patientName}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {item.mrn} · {item.note}
                            {item.shift ? ` · Sif ${item.shift}` : ''}
                            {item.recordedAt ? ` (${formatTimeId(item.recordedAt)})` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveMovement(item.id)}
                          aria-label="Hapus catatan KRS"
                          className="p-1.5 text-slate-400 hover:text-[#FB7185] shrink-0 no-print cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sakura-card-top-accent p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-200/[0.08] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
                  Lembar Ringkasan Serah Terima — Ruangan Sakura (Sakura 1–10 × 3 Bed &amp; Sakura 11–13 × 1 Bed)
                </h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Tanggal: <strong className="font-mono text-white">{session.date}</strong> · Sif Berjalan:{' '}
                  <strong className="text-white">{session.shift}</strong> (Kashift:{' '}
                  <strong className="text-white">{session.kashift || '-'}</strong> · Pelaksana 1:{' '}
                  <strong className="text-white">{session.perawatPelaksana1 || '-'}</strong> · Pelaksana 2:{' '}
                  <strong className="text-white">{session.perawatPelaksana2 || '-'}</strong>)
                  <br />
                  Sif Berikutnya: <strong className="text-white">{getNextShiftLabel(session.shift)}</strong> (Kashift:{' '}
                  <strong className="text-white">{session.nextKashift || '-'}</strong> · Pelaksana 1:{' '}
                  <strong className="text-white">{session.nextPerawatPelaksana1 || '-'}</strong> · Pelaksana 2:{' '}
                  <strong className="text-white">{session.nextPerawatPelaksana2 || '-'}</strong>)
                </p>
              </div>
              <p className="text-xs font-mono text-slate-300 tabular-nums">
                Terisi: {occupiedBeds.length}/33 · MRS: {shiftDayCensus.mrsCount} · KRS: {shiftDayCensus.krsCount}
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200/[0.08]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/[0.08] text-slate-400 bg-[#0D1320] font-mono uppercase text-[11px]">
                    <th className="py-2.5 px-2.5 font-semibold">Ruang / Bed</th>
                    <th className="py-2.5 px-2.5 font-semibold">Pasien &amp; Visite Dokter</th>
                    <th className="py-2.5 px-2.5 font-semibold">Status &amp; TTV</th>
                    <th className="py-2.5 px-2.5 font-semibold">Ringkasan SBAR &amp; Tindakan Belum Selesai</th>
                    <th className="py-2.5 px-2.5 font-semibold">Operan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/[0.06]">
                  {beds.map((bed) => {
                    if (!bed.occupied || !bed.patient) {
                      return (
                        <tr key={bed.bedNumber} className="text-slate-500">
                          <td className="py-2 px-2.5 font-mono tabular-nums whitespace-nowrap">
                            {bed.roomLabel} · {bed.bedCode}
                          </td>
                          <td colSpan={4} className="py-2 px-2.5 italic">
                            Kosong ({bed.roomType === 'VIP' ? '1 Bed' : '3 Bed'} · {bed.team})
                          </td>
                        </tr>
                      );
                    }

                    const p = bed.patient;
                    const ews = calculateEwsScore(p.vitals, p.consciousness);
                    const stayDuration = calculateHospitalDuration(
                      p.admittedDate,
                      p.admittedAt,
                      realtimeNow
                    );
                    return (
                      <tr key={bed.bedNumber} className="print-break-inside-avoid align-top hover:bg-[#161F30]/60">
                        <td className="py-2.5 px-2.5 font-mono font-bold text-white whitespace-nowrap tabular-nums">
                          {bed.roomLabel}
                          <span className="block font-normal text-[11px] text-slate-400">
                            {bed.bedCode} ({bed.team})
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 min-w-[210px] space-y-1">
                          <span className="font-semibold text-white block">
                            {privacyMasked ? maskPatientName(p.name) : p.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 block tabular-nums">
                            {privacyMasked ? maskMrn(p.mrn) : p.mrn} · {p.age}th/{p.gender}
                          </span>
                          <span className="text-[11px] text-slate-300 block tabular-nums">
                            Masuk: {formatDateId(p.admittedDate)} ·{' '}
                            <strong className={stayDuration.isLongStayWarning ? 'text-[#FB7185]' : 'text-emerald-400'}>
                              {stayDuration.formattedDays}
                            </strong>
                            {' · '}
                            <span className="font-mono">{stayDuration.formattedHours}</span>
                          </span>
                          {stayDuration.isLongStayWarning && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/40 text-[11px] font-semibold text-amber-200">
                              <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                              <span>Peringatan ≥ 4 hari</span>
                            </span>
                          )}
                          <span className="text-[11px] text-slate-200 block">
                            {p.diagnosis}
                          </span>
                          <div className="text-[11px] text-slate-400 space-y-0.5 pt-0.5">
                            <span className="block">
                              DPJP: {p.dpjp} —{' '}
                              <strong className={p.dpjpVisited ? 'text-emerald-400' : 'text-amber-300'}>
                                {p.dpjpVisited ? 'Sudah Visite' : 'Belum Visite'}
                              </strong>
                            </span>
                            {(p.consultants || []).map((c, idx) => (
                              <span key={idx} className="block">
                                {c.type}: {c.name} —{' '}
                                <strong className={c.visited ? 'text-emerald-400' : 'text-amber-300'}>
                                  {c.visited ? 'Sudah Visite' : 'Belum Visite'}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap tabular-nums text-slate-300">
                          <span
                            className={`font-sans font-semibold block ${
                              p.acuity === 'Kritis'
                                ? 'text-[#FB7185]'
                                : p.acuity === 'Observasi'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {p.acuity} (EWS {ews.score})
                          </span>
                          <span>
                            TD {p.vitals.systolic}/{p.vitals.diastolic}
                          </span>
                          <span className="block">
                            N {p.vitals.heartRate} · RR {p.vitals.respRate}
                          </span>
                          <span className="block">
                            S {p.vitals.temperature.toFixed(1)}°C · SpO2 {p.vitals.spo2}%
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 min-w-[260px] space-y-1 text-slate-300">
                          {p.safety.hasAllergy && (
                            <p className="text-rose-300 font-semibold">
                              Alergi: {p.safety.allergyNote}
                            </p>
                          )}
                          <p>
                            <strong className="text-white">S:</strong> {p.sbar.situation}
                          </p>
                          <p>
                            <strong className="text-white">B:</strong> {p.sbar.background}
                          </p>
                          <p>
                            <strong className="text-white">A:</strong> {p.sbar.assessment}
                          </p>
                          <p>
                            <strong className="text-rose-300">R:</strong> {p.sbar.recommendation}
                          </p>
                          {p.sbar.pendingTasks.length > 0 && (
                            <p className="text-amber-300 font-medium">
                              <strong>Belum Dilakukan:</strong> {p.sbar.pendingTasks.join('; ')}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap font-mono">
                          {bed.handover.verified ? (
                            <span className="text-emerald-400 font-semibold">
                              Terverifikasi
                            </span>
                          ) : (
                            <span className="text-amber-300 font-medium">
                              Belum
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
