import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { JadwalSayaItem } from '../../types/database';
import { formatRentangJam, NAMA_HARI } from '../../lib/waktu';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Building,
} from 'lucide-react';

export const JadwalKalenderPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + 1); // Senin
    return d;
  });
  const [jadwalItems, setJadwalItems] = useState<JadwalSayaItem[]>([]);

  // Hitung range 7 hari (Senin - Minggu)
  const daysOfWeek = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(currentWeekStart);
    d.setDate(currentWeekStart.getDate() + i);
    return d;
  });

  const fetchJadwal = async () => {
    try {
      setLoading(true);
      const startStr = daysOfWeek[0].toISOString().split('T')[0];
      const endStr = daysOfWeek[6].toISOString().split('T')[0];

      const { data, error } = await supabase.rpc('jadwal_saya', {
        p_mulai: startStr,
        p_selesai: endStr,
      });

      if (!error && data) {
        // Normalisasi data dari RPC jadwal_saya
        const items = ((data as Record<string, unknown>[]) || []).map((s, idx) => ({
          id: String(s.id || s.sesi_id || s.pengalihan_id || s.jadwal_id || `${s.tanggal}-${s.kelas_id}-${idx}`),
          jenis: (s.jenis || (s.tipe === 'pengganti' ? 'pengganti' : s.tipe === 'dialihkan' ? 'dialihkan' : 'reguler')) as JadwalSayaItem['jenis'],
          jenis_sesi: s.jenis_sesi as JadwalSayaItem['jenis_sesi'],
          kelompok_ke: typeof s.kelompok_ke === 'number' ? s.kelompok_ke : undefined,
          tanggal: String(s.tanggal),
          hari: new Date(String(s.tanggal)).getDay() || 7,
          jam_mulai: String(s.jam_mulai),
          jam_selesai: String(s.jam_selesai),
          mata_kuliah: String(s.mata_kuliah || (s.nama_kelas ? `${s.nama_mk} (${s.nama_kelas})` : s.nama_mk || '')),
          kode_mk: String(s.kode_mk || ''),
          nama_kelas: String(s.nama_kelas || ''),
          ruangan: (s.ruangan || s.kode_ruangan || null) as string | null,
          moda: (s.moda || 'luring') as JadwalSayaItem['moda'],
          status: s.status as JadwalSayaItem['status'],
          menggantikan_tanggal: s.tanggal_asli ? String(s.tanggal_asli) : undefined,
        })) as JadwalSayaItem[];

        setJadwalItems(items);
      }
    } catch (err) {
      console.error('Error fetching calendar schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJadwal();
  }, [currentWeekStart]);

  const handlePrevWeek = () => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() - 7);
    setCurrentWeekStart(d);
  };

  const handleNextWeek = () => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + 7);
    setCurrentWeekStart(d);
  };

  const handleToday = () => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + 1);
    setCurrentWeekStart(d);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
            <CalendarIcon className="w-6 h-6 text-blue-700" />
            <span>Kalender Akademik & Jadwal Personal</span>
          </h1>
          <p className="text-xs text-slate-500">
            Jadwal kuliah mingguan Anda yang telah diselaraskan otomatis dengan sesi kuliah pengganti.
          </p>
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleToday}
            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold text-xs rounded-xl hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
          >
            Minggu Ini
          </button>
          <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl p-1 shadow-sm">
            <button
              onClick={handlePrevWeek}
              className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 cursor-pointer"
              title="Minggu Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono font-bold text-slate-800">
              {daysOfWeek[0].toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} -{' '}
              {daysOfWeek[6].toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <button
              onClick={handleNextWeek}
              className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 cursor-pointer"
              title="Minggu Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Column Calendar Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-xs text-slate-500 animate-pulse">
            Memuat kalender personal...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-100 min-h-[500px]">
            {daysOfWeek.map((dayDate, dayIdx) => {
              const dateStr = dayDate.toISOString().split('T')[0];
              const isToday =
                new Date().toISOString().split('T')[0] === dateStr;

              // Ambil sesi pada tanggal ini
              const sesiHariIni = jadwalItems.filter(
                (item) => item.tanggal === dateStr
              );

              return (
                <div
                  key={dayIdx}
                  className={`flex flex-col p-3 space-y-3 ${
                    isToday ? 'bg-blue-50/30' : 'bg-white'
                  }`}
                >
                  {/* Day Header */}
                  <div className="border-b border-slate-100 pb-2 flex md:flex-col items-center justify-between md:items-start">
                    <span className="text-xs font-bold text-slate-700">
                      {NAMA_HARI[dayDate.getDay() === 0 ? 7 : dayDate.getDay()]}
                    </span>
                    <span
                      className={`text-xs font-mono ${
                        isToday
                          ? 'w-6 h-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center mt-0.5'
                          : 'text-slate-400'
                      }`}
                    >
                      {dayDate.getDate()}
                    </span>
                  </div>

                  {/* Sesi List */}
                  <div className="space-y-2.5 flex-1">
                    {sesiHariIni.length === 0 ? (
                      <span className="text-[11px] text-slate-300 italic block py-4 text-center">
                        Kosong
                      </span>
                    ) : (
                      sesiHariIni.map((sesi, idx) => {
                        const isPengganti = sesi.jenis === 'pengganti';
                        const isDialihkan = sesi.jenis === 'dialihkan';
                        return (
                          <div
                            key={sesi.id || `${dateStr}-${idx}`}
                            className={`p-3 rounded-xl border text-xs space-y-1.5 transition-all shadow-sm ${
                              isPengganti
                                ? 'bg-blue-600 text-white border-blue-700 shadow-blue-900/10'
                                : isDialihkan
                                ? 'bg-slate-50/60 text-slate-400 border-slate-200 line-through opacity-70'
                                : 'bg-slate-50/90 text-slate-800 border-slate-200'
                            }`}
                          >
                            <div className="flex justify-between items-start gap-1">
                              <span className="font-bold leading-tight line-clamp-2">
                                {sesi.mata_kuliah}
                                {isPengganti && sesi.jenis_sesi === 'alternatif' && sesi.kelompok_ke
                                  ? ` — Sesi Alternatif #${sesi.kelompok_ke}`
                                  : ''}
                              </span>
                              {isPengganti && (
                                <span className="px-1.5 py-0.2 rounded bg-white text-blue-900 font-extrabold text-[9px] uppercase shrink-0">
                                  Pengganti
                                </span>
                              )}
                            </div>

                            <div
                              className={`flex items-center gap-1 font-mono text-[10px] ${
                                isPengganti ? 'text-blue-100' : 'text-slate-500'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{formatRentangJam(sesi.jam_mulai, sesi.jam_selesai)}</span>
                            </div>

                            <div
                              className={`flex items-center gap-1 text-[10px] ${
                                isPengganti ? 'text-blue-100' : 'text-slate-600'
                              }`}
                            >
                              <Building className="w-3 h-3" />
                              <span className="truncate">
                                {sesi.moda === 'daring' ? 'Online / Daring' : sesi.ruangan || '-'}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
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
