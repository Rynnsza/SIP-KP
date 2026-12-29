import React from 'react';
import { CheckCircle2, XCircle, Sparkles, Globe, Calendar, Building, AlertTriangle, Users } from 'lucide-react';
import type { HasilCekKonflik, SlotAlternatif, HasilRencanaSesiAlternatif } from '../../types/database';
import { formatTanggalPendek, formatRentangJam } from '../../lib/waktu';

interface ConflictPanelProps {
  hasilKonflik: HasilCekKonflik | null;
  alternatifSlots: SlotAlternatif[];
  onSelectSlot: (slot: SlotAlternatif) => void;
  onSwitchToDaring: () => void;
  hasilRencana?: HasilRencanaSesiAlternatif | null;
  loadingRencana?: boolean;
  loadingCek?: boolean;
  loadingAlternatif?: boolean;
  className?: string;
}

export const ConflictPanel: React.FC<ConflictPanelProps> = ({
  hasilKonflik,
  alternatifSlots,
  onSelectSlot,
  onSwitchToDaring,
  hasilRencana = null,
  loadingRencana = false,
  loadingCek = false,
  loadingAlternatif = false,
  className = '',
}) => {
  if (loadingCek) {
    return (
      <div className={`p-5 rounded-2xl border border-blue-200 bg-blue-50/40 animate-pulse space-y-3 ${className}`}>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-blue-400 animate-spin" />
          <span className="text-xs font-semibold text-blue-900">
            Validation Engine: Memeriksa irisan waktu 3 dimensi...
          </span>
        </div>
      </div>
    );
  }

  if (!hasilKonflik) return null;

  const isBebasBentrok = hasilKonflik.tersedia;
  const konflikList = hasilKonflik.konflik || [];

  const dosenKonflik = konflikList.find((k) => k.jenis === 'dosen');
  const mhsKonflik = konflikList.find((k) => k.jenis === 'mahasiswa');
  const ruangKonflik = konflikList.find((k) => k.jenis === 'ruangan');
  const kapasitasKonflik = konflikList.find((k) => k.jenis === 'kapasitas');

  const mahasiswaBentrokList = hasilKonflik.mahasiswa_bentrok || [];
  const jumlahBentrok = hasilKonflik.jumlah_bentrok ?? mhsKonflik?.jumlah ?? mahasiswaBentrokList.length;
  const totalPeserta = hasilKonflik.total_peserta ?? 0;
  const mayoritasBentrok = totalPeserta > 0 && jumlahBentrok / totalPeserta > 0.5;
  const rencanaList = hasilRencana?.rencana || [];
  const belumTerakomodasi = hasilRencana?.belum_terakomodasi || [];
  const opsiDaring = hasilRencana?.opsi_daring || [];

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Status Box */}
      <div
        className={`p-5 rounded-2xl border transition-all ${
          isBebasBentrok
            ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
            : 'bg-red-50/70 border-red-300 text-red-950'
        }`}
      >
        <div className="flex items-center justify-between border-b border-black/5 pb-3 mb-3">
          <div className="flex items-center gap-2.5">
            {isBebasBentrok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            <span className="text-sm font-bold font-display">
              {isBebasBentrok
                ? 'Jadwal Usulan Bebas Bentrok!'
                : 'Terdeteksi Bentrok Jadwal / Kapasitas'}
            </span>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
              isBebasBentrok ? 'bg-emerald-200/60 text-emerald-800' : 'bg-red-200/60 text-red-800'
            }`}
          >
            {isBebasBentrok ? 'Valid & Siap Diajukan' : `${konflikList.length} Dimensi Bentrok`}
          </span>
        </div>

        {/* 3-Dimensional Diagnostic Rows */}
        <div className="space-y-2 text-xs">
          {/* Dimensi 1: Dosen */}
          <div className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white/70 border border-black/5">
            <div className="flex items-center gap-2">
              {dosenKonflik ? (
                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span className="font-semibold">Dimensi Dosen:</span>
              <span className="text-slate-600">
                {dosenKonflik ? dosenKonflik.pihak : 'Jadwal Anda bebas di waktu ini (+15m buffer)'}
              </span>
            </div>
            {dosenKonflik && (
              <span className="font-mono text-red-700 font-bold shrink-0">{dosenKonflik.rentang}</span>
            )}
          </div>

          {/* Dimensi 2: Mahasiswa (U1) */}
          <div className="p-2 rounded-lg bg-white/70 border border-black/5 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {jumlahBentrok > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span className="font-semibold">Dimensi Mahasiswa:</span>
                <span className="text-slate-700">
                  {jumlahBentrok > 0
                    ? `${jumlahBentrok} mahasiswa dialihkan ke sesi alternatif`
                    : 'Seluruh peserta kelas (termasuk mengulang) bebas bentrok'}
                </span>
              </div>
              {jumlahBentrok > 0 && (
                <span className="font-mono text-amber-700 font-bold shrink-0">
                  {jumlahBentrok}{totalPeserta > 0 ? `/${totalPeserta}` : ''} mhs
                </span>
              )}
            </div>

            {mahasiswaBentrokList.length > 0 && (
              <ul className="pl-6 space-y-0.5 text-[11px] text-slate-600 list-disc">
                {mahasiswaBentrokList.slice(0, 5).map((m) => (
                  <li key={m.mahasiswa_id}>
                    <span className="font-semibold text-slate-800">{m.nama}</span>
                    {m.alasan && m.alasan.length > 0 && (
                      <span>
                        {' '}— bentrok {m.alasan.map((a) => `${a.nama_mk} (${a.rentang})`).join(', ')}
                      </span>
                    )}
                  </li>
                ))}
                {mahasiswaBentrokList.length > 5 && (
                  <li className="text-slate-500 italic">
                    dan {mahasiswaBentrokList.length - 5} mahasiswa lainnya...
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Dimensi 3: Ruangan & Kapasitas */}
          <div className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white/70 border border-black/5">
            <div className="flex items-center gap-2">
              {ruangKonflik || kapasitasKonflik ? (
                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span className="font-semibold">Dimensi Ruangan & Kapasitas:</span>
              <span className="text-slate-600">
                {ruangKonflik
                  ? `Ruangan dipakai: ${ruangKonflik.pihak}`
                  : kapasitasKonflik
                  ? kapasitasKonflik.pihak
                  : 'Ruangan kosong dan kapasitas memadai'}
              </span>
            </div>
            {ruangKonflik && (
              <span className="font-mono text-red-700 font-bold shrink-0">{ruangKonflik.rentang}</span>
            )}
          </div>
        </div>
      </div>

      {/* Peringatan > 50% peserta bentrok (tetap boleh diajukan) */}
      {isBebasBentrok && mayoritasBentrok && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Sebagian besar peserta bentrok pada slot ini, pertimbangkan slot lain.</p>
            <p className="text-amber-700 mt-0.5">
              Anda tetap dapat melanjutkan pengajuan dengan paket sesi alternatif atau memilih rekomendasi slot utama dengan bentrok lebih sedikit.
            </p>
          </div>
        </div>
      )}

      {/* Rencana Sesi Alternatif Otomatis (U2) */}
      {isBebasBentrok && jumlahBentrok > 0 && (
        <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs sm:text-sm">
              <Users className="w-4 h-4 text-amber-600" />
              <span>Rencana Sesi Alternatif untuk Mahasiswa Bentrok</span>
            </div>
            <span className="text-[11px] font-mono font-bold text-amber-800">
              {rencanaList.length} kelompok
            </span>
          </div>

          <p className="text-xs text-amber-800 leading-relaxed">
            Kelas utama tetap berjalan pada slot pilihan Anda. Sistem menyiapkan sesi alternatif (materi &amp; durasi sama) untuk {jumlahBentrok} mahasiswa terdampak:
          </p>

          {loadingRencana ? (
            <div className="py-3 text-center text-xs text-amber-800 animate-pulse">
              Menyusun rencana sesi alternatif (hari kuliah aktif UNUJA)...
            </div>
          ) : (
            <div className="space-y-2.5">
              {rencanaList.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rencanaList.map((item) => (
                    <div
                      key={item.kelompok_ke}
                      className="p-3 bg-white border border-amber-200/80 rounded-xl text-left shadow-sm space-y-1.5"
                    >
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-900 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          Sesi Alternatif #{item.kelompok_ke}: {formatTanggalPendek(item.tanggal)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-[11px]">
                          {formatRentangJam(item.jam_mulai, item.jam_selesai)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-slate-600">
                        <span className="flex items-center gap-1">
                          <Building className="w-3 h-3 text-slate-400" />
                          {item.moda === 'daring' ? 'Daring/Online' : item.ruangan_kode || 'Ruang Alternatif'}
                        </span>
                        <span className="font-semibold text-amber-800">
                          {item.jumlah} mahasiswa
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {belumTerakomodasi.length > 0 && (
                <div className="p-3 bg-white rounded-xl border border-amber-300 text-xs text-amber-900 space-y-1">
                  <p className="font-semibold">
                    {belumTerakomodasi.length} mahasiswa belum terakomodasi di sesi alternatif:
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {belumTerakomodasi.map((m) => m.nama).join(', ')} — akan diputuskan penyelesaiannya oleh Admin Prodi (dispensasi / daring / sesi manual).
                  </p>
                  {opsiDaring.length > 0 && (
                    <p className="text-[11px] text-blue-700 font-medium">
                      Saran opsi daring tersedia: {formatTanggalPendek(opsiDaring[0].tanggal)} ({formatRentangJam(opsiDaring[0].jam_mulai, opsiDaring[0].jam_selesai)}) untuk {opsiDaring[0].jumlah} mahasiswa.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Smart Slot Finder Recommendations (Saat terjadi bentrok atau mayoritas mahasiswa bentrok) */}
      {(!isBebasBentrok || (mayoritasBentrok && alternatifSlots.length > 0)) && (
        <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs sm:text-sm">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Smart Slot Finder: Rekomendasi Slot Bebas Bentrok</span>
            </div>

            <button
              type="button"
              onClick={onSwitchToDaring}
              className="px-3 py-1 bg-white text-blue-700 border border-blue-200 hover:bg-blue-50 font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Ganti ke Moda Daring</span>
            </button>
          </div>

          <p className="text-xs text-amber-800 leading-relaxed">
            Sistem secara otomatis menghitung irisan waktu kosong yang memenuhi durasi kuliah dan buffer 15 menit. Klik slot untuk memilih otomatis:
          </p>

          {loadingAlternatif ? (
            <div className="py-4 text-center text-xs text-amber-800 animate-pulse">
              Mencari alternatif slot bebas bentrok...
            </div>
          ) : alternatifSlots.length === 0 ? (
            <div className="p-4 bg-white rounded-xl border border-amber-200 text-center text-xs text-amber-900 space-y-2">
              <p>Tidak ditemukan slot luring yang cocok pada hari kerja terdekat.</p>
              <button
                type="button"
                onClick={onSwitchToDaring}
                className="px-3.5 py-1.5 bg-blue-700 text-white font-bold text-xs rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Pilih Pelaksanaan Daring (Online)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {alternatifSlots.map((slot, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => onSelectSlot(slot)}
                  className="p-3 bg-white hover:bg-blue-50/80 border border-amber-200/80 hover:border-blue-400 rounded-xl text-left transition-all shadow-sm group cursor-pointer space-y-1.5"
                >
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      {formatTanggalPendek(slot.tanggal)}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-[11px]">
                      {formatRentangJam(slot.jam_mulai, slot.jam_selesai)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <Building className="w-3 h-3 text-slate-400" />
                      {slot.moda === 'daring' ? 'Online' : slot.ruangan_kode || 'Lab / Teori'}
                    </span>
                    <span className="text-slate-600 font-medium">
                      {(slot.jumlah_bentrok ?? 0) > 0
                        ? `${slot.jumlah_bentrok} mhs memakai sesi alternatif`
                        : '0 bentrok mahasiswa'}
                    </span>
                  </div>
                  <div className="text-right text-[11px] text-blue-700 font-semibold group-hover:underline">
                    Pilih Slot Ini →
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
