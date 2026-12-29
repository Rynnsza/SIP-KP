import React from 'react';
import type { Ruangan } from '../../types/database';

interface SlotMatrixProps {
  ruanganList: Ruangan[];
  selectedRuanganId?: string;
  onSelectRuangan: (ruanganId: string) => void;
  targetTanggal: string;
}

export const getKategoriRuangan = (kodeRuangan: string, jenis?: string): string => {
  if (kodeRuangan.includes('Lab. Pemrograman')) return 'Laboratorium Komputer';
  if (kodeRuangan.includes('Lab.')) return 'Laboratorium';
  if (jenis === 'lab') return 'Laboratorium';
  return 'Ruang Kuliah Teori';
};

export const SlotMatrix: React.FC<SlotMatrixProps> = ({
  ruanganList,
  selectedRuanganId,
  onSelectRuangan,
  targetTanggal,
}) => {
  // Jam akademik: 07:00 s.d. 17:00
  const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
          Pilih Ruangan Perkuliahan <span className="text-red-500">*</span>
        </label>
        <span className="text-[11px] text-slate-500">
          Keterisian untuk tanggal: <strong>{targetTanggal || 'Pilih tanggal'}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ruanganList.map((r) => {
          const isSelected = selectedRuanganId === r.id;
          const kategori = getKategoriRuangan(r.kode_ruangan, r.jenis);
          const isPemrograman = r.kode_ruangan.includes('Lab. Pemrograman');
          const isLab = r.jenis === 'lab' || r.kode_ruangan.includes('Lab.');

          return (
            <div
              key={r.id}
              onClick={() => onSelectRuangan(r.id)}
              className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2.5 text-xs ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-slate-900 text-sm leading-snug">
                  {r.kode_ruangan}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    isPemrograman
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : isLab
                      ? 'bg-purple-100 text-purple-800 border border-purple-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {kategori}
                </span>
              </div>

              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Kapasitas: {r.kapasitas} Kursi</span>
                <span className="truncate max-w-[130px]" title={r.fasilitas || 'Standar'}>
                  {r.fasilitas || 'Standar'}
                </span>
              </div>

              {/* Mini timeline bar preview */}
              <div className="space-y-1 pt-1 border-t border-slate-100">
                <div className="flex justify-between text-[9px] text-slate-400 font-mono">
                  <span>07:00</span>
                  <span>12:00</span>
                  <span>17:00</span>
                </div>
                <div className="grid grid-cols-10 gap-0.5 h-2 bg-slate-100 rounded overflow-hidden">
                  {hours.map((h) => (
                    <div
                      key={h}
                      className="bg-emerald-400/80 hover:bg-emerald-500 transition-colors"
                      title={`Pukul ${h}:00 - Tersedia`}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
