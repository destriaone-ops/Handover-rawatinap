import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Power, Search, ShieldAlert, X } from 'lucide-react';
import { MasterDoctor, MasterDoctorStatus } from '../types/handover';
import { getNextDoctorCode, normalizeDoctorSearchText } from '../utils/masterDoctors';

interface MasterDoctorManagerProps {
  doctors: MasterDoctor[];
  isOwner: boolean;
  onAddDoctor: (input: {
    fullName: string;
    specialty: string;
    doctorCode?: string;
  }) => Promise<{ ok: boolean; error?: string; doctor?: MasterDoctor }>;
  onUpdateDoctor: (
    id: string,
    patch: { fullName: string; specialty: string; status: MasterDoctorStatus }
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleStatus: (
    id: string,
    nextStatus: MasterDoctorStatus
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const MasterDoctorManager: React.FC<MasterDoctorManagerProps> = ({
  doctors,
  isOwner,
  onAddDoctor,
  onUpdateDoctor,
  onToggleStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | MasterDoctorStatus>('Semua');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newCode, setNewCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editStatus, setEditStatus] = useState<MasterDoctorStatus>('Aktif');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const counts = useMemo(() => {
    const active = doctors.filter((d) => d.status === 'Aktif').length;
    return {
      total: doctors.length,
      active,
      inactive: doctors.length - active,
    };
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = normalizeDoctorSearchText(searchQuery);
    return doctors.filter((doc) => {
      if (statusFilter !== 'Semua' && doc.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${doc.doctorCode} ${doc.fullName} ${doc.specialty}`.toLowerCase();
      return hay.includes(q);
    });
  }, [doctors, searchQuery, statusFilter]);

  const suggestedCode = useMemo(() => getNextDoctorCode(doctors), [doctors]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSubmitting(true);
    try {
      const res = await onAddDoctor({
        fullName: newName,
        specialty: newSpecialty,
        doctorCode: newCode.trim() || undefined,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Gagal menambahkan dokter.' });
        return;
      }
      setNewName('');
      setNewSpecialty('');
      setNewCode('');
      setShowAddForm(false);
      setFeedback({
        type: 'success',
        text: `Dokter ${res.doctor?.fullName || ''} berhasil ditambahkan ke MASTER_DOKTER.`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEdit = (doc: MasterDoctor) => {
    setFeedback(null);
    setEditingId(doc.id);
    setEditName(doc.fullName);
    setEditSpecialty(doc.specialty);
    setEditStatus(doc.status);
  };

  const handleSaveEdit = async (id: string) => {
    setFeedback(null);
    setIsSubmitting(true);
    try {
      const res = await onUpdateDoctor(id, {
        fullName: editName,
        specialty: editSpecialty,
        status: editStatus,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Gagal menyimpan perubahan dokter.' });
        return;
      }
      setEditingId(null);
      setFeedback({ type: 'success', text: 'Data dokter pada MASTER_DOKTER diperbarui.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (doc: MasterDoctor) => {
    setFeedback(null);
    const nextStatus: MasterDoctorStatus = doc.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
    setIsSubmitting(true);
    try {
      const res = await onToggleStatus(doc.id, nextStatus);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Gagal mengubah status dokter.' });
        return;
      }
      setFeedback({
        type: 'success',
        text: `Status ${doc.fullName} diubah menjadi ${nextStatus}.`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200/[0.09] bg-[#111827] p-5 space-y-4 sakura-card-top-accent">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/[0.08] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              Database MASTER_DOKTER Rumah Sakit
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Sumber data autocomplete DPJP Utama, Dokter Konsulan, dan Rawat Bersama. Hanya dokter berstatus Aktif yang muncul pada pencarian cepat.
            </p>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowAddForm((prev) => !prev);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold flex items-center gap-2 self-start sm:self-center shrink-0 cursor-pointer"
            >
              {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showAddForm ? 'Tutup Form' : 'Tambah Dokter Baru'}</span>
            </button>
          )}
        </div>

        {!isOwner && (
          <div className="p-3 rounded-xl bg-[#0D1320] border border-slate-200/[0.08] text-xs text-slate-400 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              Mode baca: penambahan, perubahan nama/gelar, dan penonaktifan dokter pada MASTER_DOKTER dikelola oleh Owner ruangan.
            </span>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/60 border-red-500/40 text-red-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup pesan"
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isOwner && showAddForm && (
          <form
            onSubmit={(e) => void handleAddSubmit(e)}
            className="p-4 rounded-xl border border-[#E11D48]/35 bg-[#0D1320] space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-white">
              Tambah Dokter ke MASTER_DOKTER
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  ID Dokter (Opsional)
                </label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder={suggestedCode}
                  maxLength={24}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Lengkap &amp; Gelar Dokter *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="dr. Nama Lengkap, Sp...."
                  maxLength={120}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Spesialisasi *
                </label>
                <input
                  type="text"
                  required
                  value={newSpecialty}
                  onChange={(e) => setNewSpecialty(e.target.value)}
                  placeholder="Contoh: Penyakit Dalam (Sp.PD)"
                  maxLength={120}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200/[0.1] bg-[#111827] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200/[0.12] bg-[#111827] text-xs font-semibold text-slate-300 hover:bg-[#161F30] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Dokter'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Search & Status Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID Dokter, nama, atau spesialisasi..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-slate-200/[0.1] bg-[#0D1320] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0D1320] border border-slate-200/[0.08] rounded-xl self-start md:self-auto">
            {(
              [
                { id: 'Semua', label: `Semua (${counts.total})` },
                { id: 'Aktif', label: `Aktif (${counts.active})` },
                { id: 'Tidak Aktif', label: `Nonaktif (${counts.inactive})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.25)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table / List */}
        {filteredDoctors.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200/[0.1] rounded-xl">
            Tidak ada data dokter yang cocok dengan pencarian Anda.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200/[0.08] rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/[0.08] bg-[#0D1320] text-slate-400">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">ID Dokter</th>
                  <th className="py-3 px-4 font-semibold">Nama Lengkap &amp; Gelar</th>
                  <th className="py-3 px-4 font-semibold">Spesialisasi</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  {isOwner && (
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/[0.06]">
                {filteredDoctors.map((doc) => {
                  const isEditing = editingId === doc.id;
                  return (
                    <tr key={doc.id} className="hover:bg-[#161F30]/60 align-middle">
                      <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                        {doc.doctorCode}
                      </td>

                      <td className="py-3 px-4 min-w-[220px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            maxLength={120}
                            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E11D48] bg-[#0D1320] text-xs font-semibold text-white focus:outline-none"
                          />
                        ) : (
                          <span
                            className={`font-semibold block ${
                              doc.status === 'Aktif'
                                ? 'text-white'
                                : 'text-slate-500 line-through'
                            }`}
                          >
                            {doc.fullName}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 min-w-[180px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editSpecialty}
                            onChange={(e) => setEditSpecialty(e.target.value)}
                            maxLength={120}
                            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E11D48] bg-[#0D1320] text-xs text-white focus:outline-none"
                          />
                        ) : (
                          <span className="text-slate-300">{doc.specialty}</span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as MasterDoctorStatus)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E11D48] bg-[#0D1320] text-xs font-semibold text-white"
                          >
                            <option value="Aktif">Aktif</option>
                            <option value="Tidak Aktif">Tidak Aktif</option>
                          </select>
                        ) : (
                          <span
                            className={`font-semibold ${
                              doc.status === 'Aktif' ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {doc.status}
                          </span>
                        )}
                      </td>

                      {isOwner && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => void handleSaveEdit(doc.id)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white font-semibold disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200/[0.12] bg-[#0D1320] text-slate-300 font-semibold hover:bg-[#161F30] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEdit(doc)}
                                className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200/[0.12] bg-[#0D1320] text-slate-300 font-semibold hover:bg-[#161F30] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => void handleToggleStatus(doc)}
                                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  doc.status === 'Aktif'
                                    ? 'border-amber-500/35 bg-amber-950/50 text-amber-200 hover:bg-amber-950'
                                    : 'border-emerald-500/35 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-950'
                                }`}
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>
                                  {doc.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                                </span>
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
