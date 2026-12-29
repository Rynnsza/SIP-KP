import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../../lib/supabase';
import type { JadwalSayaItem } from '../../types/database';
import { Skeleton } from '../../components/ui/LoadingSkeleton';
import { formatTanggal, formatRentangJam } from '../../lib/waktu';
import {
  Calendar,
  Clock,
  Building,
  CalendarDays,
  ArrowRight,
} from 'lucide-react';

export const MahasiswaDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [jadwalMingguIni, setJadwalMingguIni] = useState<JadwalSayaItem[]>([]);

  useEffect(() => {
    const loadMahasiswaJadwal = async () => {
      try {
        setLoading(true);

        const today = new Date();
        const start = new Date(today);
        start.setDate(today.getDate() - today.getDay() + 1); // Senin
        const end = new Date(start);
        end.setDate(start.getDate() + 6); // Minggu

        const startDateStr = start.toISOString().split('T')[0];
        const endDateStr = end.toISOString().split('T')[0];

        const { data, error } = await supabase.rpc('jadwal_saya', {
          p_mulai: startDateStr,
          p_selesai: endDateStr,
        });

        if (!error && data) {
          const normalized = ((data as Record<string, unknown>[]) || []).map((s, idx) => ({
            id: String(s.id || s.sesi_id || s.pengalihan_id || s.jadwal_id || `${s.tanggal}-${s.kelas_id}-${idx}`),
            jenis: (s.jenis || (s.tipe === 'pengganti' ? 'pengganti' : s.tipe === 'dialihkan' ? 'dialihkan' : 'reguler')) as JadwalSayaItem['jenis'],
            jenis_sesi: s.jenis_sesi as JadwalSayaItem['jenis_sesi'],
            kelompok_ke: typeof s.kelompok_ke === 'number' ? s.kelompok_ke : undefined,
            tanggal: String(s.tanggal),
            hari: new Date(String(s.tanggal)).getDay() || 7,
            jam_mulai: String(s.jam_mulai),
            jam_selesai: String(s.jam_selesai),
            mata_kuliah: String(s.mata_kuliah || s.nama_mk || ''),
            kode_mk: String(s.kode_mk || ''),
            nama_kelas: String(s.nama_kelas || ''),
            ruangan: (s.ruangan || s.kode_ruangan || null) as string | null,
            moda: (s.moda || 'luring') as JadwalSayaItem['moda'],
            status: s.status as JadwalSayaItem['status'],
            menggantikan_tanggal: s.tanggal_asli ? String(s.tanggal_asli) : undefined,
          })) as JadwalSayaItem[];
          setJadwalMingguIni(normalized.filter((j) => j.jenis !== 'dialihkan'));
        }
      } catch (err) {
        console.error('Error loading mahasiswa dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    loadMahasiswaJadwal();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton type="card" />
          <Skeleton type="card" />
        </div>
      </div>
    );
  }

  const kuliahPengganti = jadwalMingguIni.filter((j) => j.jenis === 'pengganti');

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-800 text-white p-6 sm:p-8 rounded-2xl shadow-xl space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-800/60 text-blue-200 text-xs font-semibold">
          <span>Portal Mahasiswa</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">
          Halo, {profile?.nama}
        </h1>
        <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
          NIM: <span className="font-mono font-bold text-white">{profile?.nomor_induk}</span> • Seluruh jadwal perkuliahan Anda disinkronkan secara otomatis tanpa risiko bentrok antar-semester.
        </p>
      </div>

      {/* Rescheduled Class Alert (If any) */}
      {kuliahPengganti.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
            <span>Pemberitahuan: Anda Memiliki Kuliah Pengganti Minggu Ini!</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {kuliahPengganti.map((item) => (
              <div
                key={item.id}
                className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-sm space-y-2 text-xs"
              >
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900">
                    {item.mata_kuliah}
                    {item.jenis_sesi === 'alternatif' && item.kelompok_ke
                      ? ` (Sesi Alternatif #${item.kelompok_ke})`
                      : ''}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[10px]">
                    Kuliah Pengganti
                  </span>
                </div>
                <div className="space-y-1 text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                    <span>{formatTanggal(item.tanggal)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>{formatRentangJam(item.jam_mulai, item.jam_selesai)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {item.moda === 'daring' ? 'Kuliah Daring (Online)' : item.ruangan || '-'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Jadwal Kuliah Minggu Ini */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-600" />
            <span>Agenda Kuliah Anda Minggu Ini</span>
          </h2>
          <button
            onClick={() => navigate('/jadwal')}
            className="text-xs text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span>Buka Kalender Lengkap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {jadwalMingguIni.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
            Tidak ada agenda perkuliahan aktif untuk minggu ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {jadwalMingguIni.map((sesi) => {
              const isPengganti = sesi.jenis === 'pengganti';
              return (
                <div
                  key={sesi.id}
                  className={`bg-white p-5 rounded-2xl border transition-all shadow-sm space-y-3 ${
                    isPengganti
                      ? 'border-blue-400 ring-2 ring-blue-100 bg-blue-50/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 leading-snug">
                        {sesi.mata_kuliah}
                        {isPengganti && sesi.jenis_sesi === 'alternatif' && sesi.kelompok_ke
                          ? ` (Sesi Alternatif #${sesi.kelompok_ke})`
                          : ''}
                      </h3>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {sesi.kode_mk} • Kelas {sesi.nama_kelas}
                      </span>
                    </div>
                    {isPengganti ? (
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[10px] shrink-0">
                        Pengganti
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium text-[10px] shrink-0">
                        Reguler
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium">{formatTanggal(sesi.tanggal)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono font-semibold text-slate-800">
                        {formatRentangJam(sesi.jam_mulai, sesi.jam_selesai)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Building className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {sesi.moda === 'daring' ? 'Online / Daring' : sesi.ruangan || '-'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
