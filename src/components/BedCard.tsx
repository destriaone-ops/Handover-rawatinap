import React from 'react';
import {
  AlertTriangle,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { BedRecord, DoctorRoleType } from '../types/handover';
import {
  calculateEwsScore,
  calculateHospitalDuration,
  formatDateId,
  validateSbarCompleteness,
} from '../utils/ews';
import { maskMrn, maskPatientName } from '../utils/privacy';

interface BedCardProps {
  bed: BedRecord;
  realtimeNow: Date;
  isSelected?: boolean;
  privacyMasked?: boolean;
  onSelect: (bed: BedRecord) => void;
  onQuickVerify: (bedNumber: number, nextState: boolean) => void;
  onQuickToggleTask?: (bedNumber: number, taskText: string) => void;
  onQuickToggleDpjpVisit?: (bedNumber: number, visited: boolean) => void;
  onQuickToggleConsultantVisit?: (
    bedNumber: number,
    doctorName: string,
    role: DoctorRoleType,
    visited: boolean
  ) => void;
  onQuickAdmit: (bed: BedRecord) => void;
  onQuickKrs: (bed: BedRecord) => void;
}

export const BedCard: React.FC<BedCardProps> = ({
  bed,
  realtimeNow,
  isSelected = false,
  privacyMasked = false,
  onSelect,
  onQuickVerify,
  onQuickToggleTask,
  onQuickToggleDpjpVisit,
  onQuickToggleConsultantVisit,
  onQuickAdmit,
  onQuickKrs,
}) => {
  if (!bed.occupied || !bed.patient) {
    return (
      <div
        className={`rounded-2xl border transition-colors duration-150 p-4 flex flex-col justify-between gap-3 ${
          isSelected
            ? 'border-[#E11D48] bg-[#E11D48]/10'
            : bed.roomType === 'VIP'
              ? 'border-dashed border-amber-500/35 bg-[#111827]/80 hover:bg-[#161F30] hover:border-amber-400/60'
              : 'border-dashed border-slate-200/[0.12] bg-[#111827]/60 hover:bg-[#161F30] hover:border-slate-200/25'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="font-mono font-bold text-white tabular-nums">
                {bed.bedCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{bed.roomLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{bed.team}</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-400">
              {bed.roomType === 'VIP' ? 'Kamar VIP Kosong' : 'Tempat Tidur Kosong'}
            </p>
          </div>
          <BedDouble className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={() => onQuickAdmit(bed)}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-slate-200 text-xs font-semibold hover:border-[#E11D48] hover:text-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          + Terima Pasien Baru
        </button>
      </div>
    );
  }

  const p = bed.patient;
  const ews = calculateEwsScore(p.vitals, p.consciousness);
  const sbarCheck = validateSbarCompleteness(p);
  const stayDuration = calculateHospitalDuration(p.admittedDate, p.admittedAt, realtimeNow);

  const isCritical = p.acuity === 'Kritis';
  const isObservasi = p.acuity === 'Observasi';

  const cardSurfaceClass = isSelected
    ? 'border-[#E11D48] bg-[#1A1320] shadow-[0_0_0_1px_rgba(225,29,72,0.35)]'
    : isCritical
      ? 'border-rose-500/45 bg-[#17131D] hover:border-rose-400/75'
      : isObservasi
        ? 'border-amber-500/35 bg-[#151821] hover:border-amber-400/60'
        : 'border-slate-200/[0.09] bg-[#111827] hover:bg-[#161F30]/90 hover:border-slate-200/20';

  const acuityTextClass = isCritical
    ? 'text-[#FB7185] font-semibold'
    : isObservasi
      ? 'text-amber-300 font-semibold'
      : 'text-emerald-400 font-medium';

  const safetyAlerts: string[] = [];
  if (p.safety.hasAllergy) safetyAlerts.push(`Alergi: ${p.safety.allergyNote || 'Ada'}`);
  if (p.safety.fallRisk === 'Tinggi') safetyAlerts.push('Risiko Jatuh Tinggi');
  if (p.safety.npoStatus) safetyAlerts.push('Puasa (NPO)');
  if (p.safety.isolation) safetyAlerts.push('Isolasi');
  if (p.safety.highAlertMeds) safetyAlerts.push('Obat High-Alert');

  return (
    <article
      className={`rounded-2xl border transition-colors duration-150 p-4 flex flex-col justify-between gap-3 ${cardSurfaceClass}`}
    >
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => onSelect(bed)}
          className="text-left w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] rounded-lg cursor-pointer"
        >
          {/* Top Metadata Line */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
              <span className="font-mono font-bold text-white tabular-nums shrink-0">
                {bed.bedCode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{bed.roomLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{bed.team}</span>
            </div>

            <div className={`flex items-center gap-1 text-xs shrink-0 ${acuityTextClass}`}>
              {isCritical && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{p.acuity}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono tabular-nums">EWS {ews.score}</span>
            </div>
          </div>

          {/* Primary Identity */}
          <div className="mt-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-white truncate">
                {privacyMasked ? maskPatientName(p.name) : p.name}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                <span className="font-mono text-slate-200">
                  {privacyMasked ? maskMrn(p.mrn) : p.mrn}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{p.age} th / {p.gender}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                <span>Masuk: {formatDateId(p.admittedDate)}</span>
                <span aria-hidden="true"> · </span>
                <span
                  className={`font-semibold ${
                    stayDuration.isLongStayWarning ? 'text-[#FB7185]' : 'text-emerald-400'
                  }`}
                >
                  {stayDuration.formattedDays}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono text-slate-300">
                  {stayDuration.formattedHours}
                </span>
              </p>
              {stayDuration.isLongStayWarning && (
                <p className="mt-1.5 px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Peringatan: Sudah {stayDuration.formattedDays} (≥ 4 hari)</span>
                </p>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 mt-1" aria-hidden="true" />
          </div>

          {/* Diagnosis */}
          <p className="mt-1.5 text-xs font-medium text-slate-200 line-clamp-1">
            {p.diagnosis}
          </p>

          {/* Compact Vitals Grid (Tabular Numerals) */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-200/[0.08] grid grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div>
              <span className="block text-slate-400 font-sans">TD</span>
              <span className="font-semibold text-white">
                {p.vitals.systolic}/{p.vitals.diastolic}
              </span>
            </div>
            <div>
              <span className="block text-slate-400 font-sans">N / RR</span>
              <span className="font-semibold text-white">
                {p.vitals.heartRate} / {p.vitals.respRate}
              </span>
            </div>
            <div>
              <span className="block text-slate-400 font-sans">Suhu</span>
              <span className={`font-semibold ${p.vitals.temperature >= 38 ? 'text-[#FB7185]' : 'text-white'}`}>
                {p.vitals.temperature.toFixed(1)}°
              </span>
            </div>
            <div>
              <span className="block text-slate-400 font-sans">SpO2</span>
              <span className={`font-semibold ${p.vitals.spo2 <= 93 ? 'text-[#FB7185]' : 'text-white'}`}>
                {p.vitals.spo2}%
              </span>
            </div>
          </div>

          {/* Infus & Terapi yang Diberikan */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-200/[0.08] space-y-1 text-[11px] leading-snug">
            <p className="text-slate-300 line-clamp-2">
              <span className="font-semibold text-rose-300">Infus:</span>{' '}
              <span className={p.sbar.ivAccess?.trim() ? 'text-slate-100' : 'text-slate-500 italic'}>
                {p.sbar.ivAccess?.trim() || 'Belum diisi'}
              </span>
            </p>
            <p className="text-slate-300 whitespace-pre-line line-clamp-3">
              <span className="font-semibold text-white">Terapi:</span>{' '}
              <span className={p.sbar.therapy?.trim() ? 'text-slate-100' : 'text-slate-500 italic'}>
                {p.sbar.therapy?.trim() || 'Belum diisi'}
              </span>
            </p>
          </div>

          {/* Safety Alerts */}
          {safetyAlerts.length > 0 && (
            <div className="mt-2.5 flex items-start gap-1.5 text-xs text-[#FB7185] font-medium">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="line-clamp-1">{safetyAlerts.join(' · ')}</span>
            </div>
          )}
        </button>

        {/* Checklist Visite DPJP & Konsulan / Rawat Bersama */}
        <div className="pt-2 border-t border-slate-200/[0.08] space-y-1.5">
          <button
            type="button"
            onClick={() =>
              onQuickToggleDpjpVisit
                ? onQuickToggleDpjpVisit(bed.bedNumber, !p.dpjpVisited)
                : onSelect(bed)
            }
            className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              p.dpjpVisited
                ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                : 'bg-[#0D1320] border-slate-200/[0.08] text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center shrink-0 ${
                  p.dpjpVisited
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-500 bg-[#111827]'
                }`}
              >
                {p.dpjpVisited && <Check className="w-2.5 h-2.5" />}
              </span>
              <span className="truncate">
                <strong>DPJP:</strong> {p.dpjp}
              </span>
            </span>
            <span
              className={`font-semibold shrink-0 ${
                p.dpjpVisited ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {p.dpjpVisited ? 'Sudah Visite' : 'Belum Visite'}
            </span>
          </button>

          {(p.consultants || []).map((c, idx) => (
            <button
              key={`${bed.bedNumber}-cons-${idx}`}
              type="button"
              onClick={() =>
                onQuickToggleConsultantVisit
                  ? onQuickToggleConsultantVisit(bed.bedNumber, c.name, c.type, !c.visited)
                  : onSelect(bed)
              }
              title={
                c.type === 'Konsulan' && !c.visited
                  ? 'Klik saat sudah visite untuk langsung menghapus nama dokter konsulan'
                  : undefined
              }
              className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                c.visited
                  ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                  : 'bg-[#0D1320] border-slate-200/[0.08] text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center shrink-0 ${
                    c.visited
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-500 bg-[#111827]'
                  }`}
                >
                  {c.visited && <Check className="w-2.5 h-2.5" />}
                </span>
                <span className="truncate">
                  <strong>{c.type}:</strong> {c.name}
                </span>
              </span>
              <span
                className={`font-semibold shrink-0 ${
                  c.visited ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {c.visited ? 'Sudah Visite' : 'Belum Visite'}
              </span>
            </button>
          ))}
        </div>

        {/* Tindakan Belum Dilakukan (Operan ke Sif Berikutnya) */}
        {p.sbar.pendingTasks.length > 0 && (
          <div className="pt-2 border-t border-slate-200/[0.08] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Tindakan Belum Selesai ({p.sbar.pendingTasks.length})</span>
              </span>
            </div>
            <div className="space-y-1">
              {p.sbar.pendingTasks.slice(0, 2).map((task, i) => (
                <button
                  key={`${bed.bedNumber}-task-${i}`}
                  type="button"
                  onClick={() =>
                    onQuickToggleTask
                      ? onQuickToggleTask(bed.bedNumber, task)
                      : onSelect(bed)
                  }
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-500/30 hover:bg-amber-950/65 text-[11px] text-amber-100 flex items-start gap-2 transition-colors cursor-pointer"
                >
                  <span className="w-3.5 h-3.5 mt-0.5 rounded-xs border border-amber-400 bg-[#0D1320] shrink-0" />
                  <span className="line-clamp-1 flex-1">{task}</span>
                </button>
              ))}
              {p.sbar.pendingTasks.length > 2 && (
                <button
                  type="button"
                  onClick={() => onSelect(bed)}
                  className="text-[11px] font-medium text-rose-300 hover:underline pl-1 cursor-pointer"
                >
                  +{p.sbar.pendingTasks.length - 2} tindakan lainnya...
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="pt-2.5 border-t border-slate-200/[0.08] flex items-center justify-between gap-2">
        <div className="text-[11px] text-slate-400 min-w-0 truncate">
          {!sbarCheck.isComplete ? (
            <span className="text-amber-300 font-medium">
              SBAR belum lengkap ({sbarCheck.missingFields.length})
            </span>
          ) : bed.handover.verified ? (
            <span className="text-emerald-400 font-medium">
              Operan terverifikasi
            </span>
          ) : (
            <span>Siap dioperkan</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickKrs(bed);
            }}
            title="Catat Pasien KRS & Kosongkan Bed"
            className="min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-200/[0.12] bg-[#0D1320] text-slate-200 hover:border-[#E11D48] hover:bg-red-950/50 hover:text-rose-200 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>KRS</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickVerify(bed.bedNumber, !bed.handover.verified);
            }}
            className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              bed.handover.verified
                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-950/80'
                : 'bg-[#E11D48] text-white hover:bg-[#BE123C] shadow-[0_2px_10px_rgba(225,29,72,0.28)]'
            }`}
          >
            {bed.handover.verified ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Terverifikasi</span>
              </>
            ) : (
              <>
                <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Verifikasi</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
