import React, { useMemo, useState } from 'react';
import { AlertTriangle, LogOut, X } from 'lucide-react';
import { BedRecord } from '../types/handover';
import { calculateHospitalDuration, formatDateId } from '../utils/ews';

export const KRS_OPTIONS = [
  'Pulang Medis / Sembuh',
  'Pulang Atas Permintaan Sendiri (APS)',
  'Pindah Ruangan / ICU',
  'Dirujuk ke RS Lain',
  'Meninggal',
] as const;

interface KrsModalProps {
  occupiedBeds: BedRecord[];
  initialBedNumber?: number;
  realtimeNow: Date;
  realtimeDate: string;
  realtimeTime: string;
  onClose: () => void;
  onConfirmKrs: (bedNumber: number, reason: string) => void;
}

export const KrsModal: React.FC<KrsModalProps> = ({
  occupiedBeds,
  initialBedNumber,
  realtimeNow,
  realtimeDate,
  realtimeTime,
  onClose,
  onConfirmKrs,
}) => {
  const [selectedBedNum, setSelectedBedNum] = useState<number>(
    initialBedNumber || occupiedBeds[0]?.bedNumber || 0
  );
  const [reason, setReason] = useState<string>(KRS_OPTIONS[0]);
  const [extraNote, setExtraNote] = useState('');

  const selectedBed = useMemo(
    () => occupiedBeds.find((b) => b.bedNumber === selectedBedNum) || occupiedBeds[0] || null,
    [occupiedBeds, selectedBedNum]
  );

  const selectedDuration = useMemo(() => {
    if (!selectedBed?.patient) return null;
    return calculateHospitalDuration(
      selectedBed.patient.admittedDate,
      selectedBed.patient.admittedAt,
      realtimeNow
    );
  }, [selectedBed, realtimeNow]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBed || !selectedBed.patient) return;
    const finalReason = extraNote.trim()
      ? `${reason} — ${extraNote.trim()}`
      : reason;
    onConfirmKrs(selectedBed.bedNumber, finalReason);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0F17]/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="krs-modal-title"
        className="w-full md:max-w-lg bg-[#111827] text-slate-100 rounded-t-3xl md:rounded-2xl border border-slate-200/[0.09] shadow-[0_24px_60px_rgba(0,0,0,0.75)] sakura-card-top-accent max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200/[0.08] bg-[#0D1320] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[#FB7185]">
              Pencatatan Pasien Keluar (KRS)
            </p>
            <h2
              id="krs-modal-title"
              className="font-display text-lg font-bold tracking-tight text-white mt-0.5"
            >
              Konfirmasi Pasien KRS &amp; Kosongkan Bed
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal KRS"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {occupiedBeds.length === 0 || !selectedBed || !selectedBed.patient ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-white">
              Saat ini tidak ada bed yang terisi pasien.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Pilih Pasien / Bed yang KRS
              </label>
              <select
                value={selectedBed.bedNumber}
                onChange={(e) => setSelectedBedNum(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm font-medium text-white focus:outline-none focus:border-[#E11D48]"
              >
                {occupiedBeds.map((b) => (
                  <option key={b.bedNumber} value={b.bedNumber}>
                    {b.roomLabel} · {b.bedCode} — {b.patient!.name} ({b.patient!.mrn})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200/[0.08] bg-[#0D1320] space-y-1 text-xs">
              <p className="font-bold text-white text-sm">
                {selectedBed.patient.name}{' '}
                <span className="font-mono font-normal text-slate-400 text-xs">
                  ({selectedBed.patient.mrn})
                </span>
              </p>
              <p className="text-slate-400">
                {selectedBed.roomLabel} · {selectedBed.bedCode} · {selectedBed.patient.diagnosis}
              </p>
              <p className="text-slate-300 tabular-nums">
                Masuk: {formatDateId(selectedBed.patient.admittedDate)} ·{' '}
                <strong className={selectedDuration?.isLongStayWarning ? 'text-[#FB7185]' : 'text-emerald-400'}>
                  {selectedDuration?.formattedDays}
                </strong>{' '}
                · <span className="font-mono">{selectedDuration?.formattedHours}</span>
              </p>
              <p className="text-slate-200 font-medium tabular-nums">
                Tanggal &amp; Jam Keluar (Realtime):{' '}
                <strong className="font-mono text-rose-300">
                  {formatDateId(realtimeDate)} · {realtimeTime}
                </strong>
              </p>
              {selectedDuration?.isLongStayWarning && (
                <p className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-200 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Peringatan: Pasien dirawat {selectedDuration.formattedDays} (≥ 4 hari)</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Pilihan Status Pasien KRS *
              </label>
              <div className="grid grid-cols-1 gap-2">
                {KRS_OPTIONS.map((opt) => {
                  const active = reason === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setReason(opt)}
                      className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E11D48]/15 border-[#E11D48] text-white'
                          : 'bg-[#0D1320] border-slate-200/[0.08] text-slate-300 hover:bg-[#161F30]'
                      }`}
                    >
                      <span>{opt}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          active ? 'border-[#E11D48] bg-[#E11D48]' : 'border-slate-500 bg-[#111827]'
                        }`}
                      >
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Keterangan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                placeholder="Misal: Ruang tujuan / RS rujukan / jam keluar..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
              />
            </div>

            <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/35 text-xs text-amber-200">
              Setelah konfirmasi KRS, pasien otomatis masuk ke rekap{' '}
              <strong className="text-white">KRS harian tanggal {formatDateId(realtimeDate)}</strong> dan{' '}
              <strong className="text-white">{selectedBed.roomLabel} · {selectedBed.bedCode} langsung dikosongkan</strong>.
            </div>

            <div className="pt-1 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-sm font-medium text-slate-300 hover:bg-[#161F30] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display text-sm font-semibold shadow-[0_6px_18px_rgba(225,29,72,0.28)] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Konfirmasi KRS &amp; Kosongkan Bed</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
