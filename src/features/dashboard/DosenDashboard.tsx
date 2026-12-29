import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../../lib/supabase";
import type { PengalihanJadwal, Kelas } from "../../types/database";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { LockCountdown } from "../../components/ui/LockCountdown";
import { Skeleton } from "../../components/ui/LoadingSkeleton";
import { formatTanggal, formatTanggalPendek, formatRentangJam } from "../../lib/waktu";
import {
  FilePlus,
  Clock,
  CheckCircle,
  AlertCircle,
  BookOpen,
  ArrowRight,
  Calendar,
  Building,
} from "lucide-react";

export const DosenDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ menunggu: 0, disetujui: 0, ditolak: 0 });
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [recentPengalihan, setRecentPengalihan] = useState<PengalihanJadwal[]>(
    [],
  );

  useEffect(() => {
    const userId = profile?.id || user?.id;
    if (!userId) return;

    let isMounted = true;
    const loadDashboardData = async () => {
      try {
        // 1. Ambil kelas yang diampu
        const { data: kelasData } = await supabase
          .from("kelas")
          .select("*, mata_kuliah(*)")
          .eq("dosen_id", userId);

        if (!isMounted) return;
        setKelasList((kelasData as Kelas[]) || []);

        // 2. Ambil riwayat pengalihan dosen ini
        const { data: pengalihanData } = await supabase
          .from("pengalihan_jadwal")
          .select("*, kelas(*, mata_kuliah(*)), ruangan(*), sesi_pengalihan(*, ruangan(*), peserta_sesi_alternatif(mahasiswa_id)), pengalihan_tanpa_sesi(mahasiswa_id, penyelesaian)")
          .eq("dibuat_oleh", userId)
          .order("created_at", { ascending: false })
          .limit(5);

        if (!isMounted) return;
        const pengalihanItems = (pengalihanData as PengalihanJadwal[]) || [];
        setRecentPengalihan(pengalihanItems);

        // 3. Hitung statistik
        const menunggu = pengalihanItems.filter(
          (p) => p.status === "menunggu",
        ).length;
        const disetujui = pengalihanItems.filter(
          (p) => p.status === "disetujui",
        ).length;
        const ditolak = pengalihanItems.filter(
          (p) => p.status === "ditolak" || p.status === "kedaluwarsa",
        ).length;

        setStats({ menunggu, disetujui, ditolak });
      } catch (err) {
        console.error("Error loading dosen dashboard:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [profile?.id, user?.id]);

  if (loading && (profile?.id || user?.id)) {
    return (
      <div className="space-y-6">
        <Skeleton lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Skeleton type="card" />
          <Skeleton type="card" />
          <Skeleton type="card" />
        </div>
        <Skeleton lines={6} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Banner & CTA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-blue-900 to-blue-700 text-white p-6 sm:p-8 rounded-2xl shadow-xl">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-800/60 text-blue-200 text-xs font-semibold">
            <span>Portal Dosen Pengampu</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">
            Selamat Datang, {profile?.nama}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
            Kelola pengalihan jadwal perkuliahan Anda dengan deteksi otomatis
            irisan waktu bebas bentrok 3 arah.
          </p>
        </div>

        <button
          onClick={() => navigate("/dosen/ajukan")}
          className="px-5 py-3.5 bg-white text-blue-900 font-bold text-xs sm:text-sm rounded-xl shadow-lg hover:bg-blue-50 transition-all flex items-center justify-center gap-2.5 shrink-0 cursor-pointer"
        >
          <FilePlus className="w-5 h-5 text-blue-700" />
          <span>Ajukan Kuliah Pengganti</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Menunggu */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Menunggu Verifikasi
            </span>
            <div className="text-2xl font-bold font-display text-amber-600">
              {stats.menunggu}
            </div>
            <p className="text-[11px] text-slate-400">
              Terkunci 24 jam sementara
            </p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Disetujui */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Telah Disetujui
            </span>
            <div className="text-2xl font-bold font-display text-emerald-600">
              {stats.disetujui}
            </div>
            <p className="text-[11px] text-slate-400">
              Muncul di kalender mahasiswa
            </p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Ditolak / Kedaluwarsa */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Ditolak / Kedaluwarsa
            </span>
            <div className="text-2xl font-bold font-display text-slate-700">
              {stats.ditolak}
            </div>
            <p className="text-[11px] text-slate-400">
              Ruangan telah dilepas otomatis
            </p>
          </div>
          <div className="p-3 bg-slate-100 text-slate-600 rounded-xl">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Grid: Kelas yang Diampu & Pengajuan Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri: Pengajuan Terbaru (2 span) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Pengajuan Kuliah Pengganti Terbaru</span>
            </h2>
            <button
              onClick={() => navigate("/dosen/pengajuan")}
              className="text-xs text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentPengalihan.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
              Belum ada riwayat pengajuan kuliah pengganti.
            </div>
          ) : (
            <div className="space-y-3">
              {recentPengalihan.map((p) => (
                <div
                  key={p.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-300 transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">
                        {p.kelas?.mata_kuliah?.nama_mk || "Mata Kuliah"}
                      </span>
                      <span className="text-xs text-slate-500 ml-2 font-mono">
                        Kelas {p.kelas?.nama_kelas}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={p.status} />
                      {p.status === "menunggu" && (
                        <LockCountdown lockedUntil={p.locked_until} />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span>
                        Jadwal Baru:{" "}
                        <strong>{formatTanggal(p.tanggal_pengganti)}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>
                        Pukul:{" "}
                        <strong>
                          {formatRentangJam(p.jam_mulai, p.jam_selesai)}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Building className="w-4 h-4 text-slate-400" />
                      <span>
                        Ruang:{" "}
                        <strong>
                          {p.moda === "daring"
                            ? "Kuliah Daring (Online)"
                            : p.ruangan?.kode_ruangan || "-"}
                        </strong>
                      </span>
                    </div>
                    <div
                      className="text-slate-500 italic truncate"
                      title={p.alasan}
                    >
                      Alasan: &ldquo;{p.alasan}&rdquo;
                    </div>
                  </div>

                  {(p.sesi_pengalihan || []).some((s) => s.jenis === "alternatif") && (
                    <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-600">
                      {(p.sesi_pengalihan || [])
                        .filter((s) => s.jenis === "alternatif")
                        .sort((a, b) => a.kelompok_ke - b.kelompok_ke)
                        .map((alt) => (
                          <div key={alt.id}>
                            <strong className="text-amber-800">
                              Sesi Alternatif #{alt.kelompok_ke}:
                            </strong>{" "}
                            {formatTanggalPendek(alt.tanggal)} ({formatRentangJam(alt.jam_mulai, alt.jam_selesai)}) •{" "}
                            {alt.moda === "daring" ? "Daring/Online" : alt.ruangan?.kode_ruangan || "-"} (
                            {alt.peserta_sesi_alternatif?.length ?? 0} mhs)
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Daftar Kelas yang Diampu (1 span) */}
        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>Kelas yang Anda Ampu</span>
          </h2>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden">
            {kelasList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada kelas yang terdaftar atas nama Anda.
              </div>
            ) : (
              kelasList.map((k) => (
                <div
                  key={k.id}
                  className="p-4 hover:bg-slate-50 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">
                      {k.mata_kuliah?.nama_mk}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-mono font-bold">
                      {k.nama_kelas}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {k.mata_kuliah?.kode_mk} • {k.mata_kuliah?.sks} SKS
                    </span>
                    <span>
                      {k.semester} {k.tahun_ajaran}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
