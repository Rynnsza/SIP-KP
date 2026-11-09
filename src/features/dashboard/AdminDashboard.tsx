import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import type { PengalihanJadwal } from "../../types/database";
import { LockCountdown } from "../../components/ui/LockCountdown";
import { Skeleton } from "../../components/ui/LoadingSkeleton";
import { formatTanggal, formatRentangJam } from "../../lib/waktu";
import {
  CheckSquare,
  Database,
  Flame,
  FileText,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Building,
  UserCheck,
} from "lucide-react";

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [pendingQueue, setPendingQueue] = useState<PengalihanJadwal[]>([]);
  const [metrics, setMetrics] = useState({
    totalPengajuan: 0,
    menunggu: 0,
    disetujui: 0,
    ruanganTersedia: 0,
  });

  useEffect(() => {
    const loadAdminData = async () => {
      try {
        setLoading(true);

        // 1. Antrean menunggu terdekat
        const { data: queueData } = await supabase
          .from("pengalihan_jadwal")
          .select("*, kelas(*, mata_kuliah(*), dosen:profiles(*)), ruangan(*)")
          .eq("status", "menunggu")
          .order("locked_until", { ascending: true })
          .limit(5);

        setPendingQueue((queueData as PengalihanJadwal[]) || []);

        // 2. Ruangan
        const { count: ruanganCount } = await supabase
          .from("ruangan")
          .select("*", { count: "exact", head: true });

        // 3. Stats total
        const { data: allPengalihan } = await supabase
          .from("pengalihan_jadwal")
          .select("status");

        const all = allPengalihan || [];
        setMetrics({
          totalPengajuan: all.length,
          menunggu: all.filter((x) => x.status === "menunggu").length,
          disetujui: all.filter((x) => x.status === "disetujui").length,
          ruanganTersedia: ruanganCount || 0,
        });
      } catch (err) {
        console.error("Error loading admin dashboard:", err);
      } finally {
        setLoading(false);
      }
    };

    loadAdminData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Skeleton type="card" />
          <Skeleton type="card" />
          <Skeleton type="card" />
          <Skeleton type="card" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-blue-950 to-blue-900 text-white p-6 sm:p-8 rounded-2xl shadow-xl">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-blue-200 text-xs font-semibold backdrop-blur-md">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>Pusat Kendali Biro Akademik FT</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">
            Dasbor Pengelola Program Studi
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Verifikasi pengalihan kuliah, kelola alokasi ruangan, pantau titik
            sumbat (bottleneck), dan kelola data master akademik.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/admin/verifikasi")}
            className="px-5 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <CheckSquare className="w-4 h-4" />
            <span>Buka Antrean Verifikasi ({metrics.menunggu})</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Antrean Menunggu
            </span>
            <div className="text-2xl font-bold font-display text-amber-600">
              {metrics.menunggu}
            </div>
            <p className="text-[11px] text-slate-400">
              Perlu tindakan verifikasi
            </p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Kuliah Disetujui
            </span>
            <div className="text-2xl font-bold font-display text-emerald-600">
              {metrics.disetujui}
            </div>
            <p className="text-[11px] text-slate-400">Terkunci permanen</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Pengajuan
            </span>
            <div className="text-2xl font-bold font-display text-slate-800">
              {metrics.totalPengajuan}
            </div>
            <p className="text-[11px] text-slate-400">Riwayat semester ini</p>
          </div>
          <div className="p-3 bg-slate-100 text-slate-600 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Kapasitas Ruang
            </span>
            <div className="text-2xl font-bold font-display text-blue-700">
              {metrics.ruanganTersedia}
            </div>
            <p className="text-[11px] text-slate-400">Ruangan teori & lab</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
            <Building className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Antrean Verifikasi Kritis (Prioritas Berdasarkan Locked Until) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-amber-600" />
              <span>
                Prioritas Antrean Verifikasi (Sisa Waktu Kunci Terdekat)
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              Pengajuan akan kedaluwarsa secara otomatis jika tidak diverifikasi
              dalam batas waktu 24 jam.
            </p>
          </div>
          <button
            onClick={() => navigate("/admin/verifikasi")}
            className="text-xs text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span>Buka Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pendingQueue.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
            Tidak ada pengajuan yang sedang menunggu verifikasi saat ini.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
            {pendingQueue.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {item.kelas?.mata_kuliah?.nama_mk} (
                      {item.kelas?.nama_kelas})
                    </span>
                    <span className="text-xs text-slate-500">
                      Dosen: {item.kelas?.dosen?.nama || "Dosen"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span>
                      Jadwal Baru:{" "}
                      <strong>{formatTanggal(item.tanggal_pengganti)}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Pukul:{" "}
                      <strong>
                        {formatRentangJam(item.jam_mulai, item.jam_selesai)}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Ruang:{" "}
                      <strong>
                        {item.moda === "daring"
                          ? "Daring"
                          : item.ruangan?.kode_ruangan}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  <LockCountdown lockedUntil={item.locked_until} />
                  <button
                    onClick={() => navigate("/admin/verifikasi")}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-sm cursor-pointer"
                  >
                    Tinjau
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Navigation Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => navigate("/admin/master")}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400 transition-all cursor-pointer space-y-2 group"
        >
          <div className="p-3 bg-blue-50 text-blue-700 rounded-xl w-fit group-hover:scale-105 transition-transform">
            <Database className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">
            Manajemen Data Master
          </h3>
          <p className="text-xs text-slate-500">
            Kelola data mata kuliah, ruangan, kelas, peserta, dan impor jadwal
            via CSV.
          </p>
        </div>

        <div
          onClick={() => navigate("/admin/heatmap")}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400 transition-all cursor-pointer space-y-2 group"
        >
          <div className="p-3 bg-amber-50 text-amber-700 rounded-xl w-fit group-hover:scale-105 transition-transform">
            <Flame className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">
            Bottleneck Heatmap
          </h3>
          <p className="text-xs text-slate-500">
            Visualisasi matriks hari x jam untuk mendeteksi kepadatan konflik
            ruangan.
          </p>
        </div>

        <div
          onClick={() => navigate("/admin/audit")}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400 transition-all cursor-pointer space-y-2 group"
        >
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl w-fit group-hover:scale-105 transition-transform">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">
            Jejak Audit Sistem
          </h3>
          <p className="text-xs text-slate-500">
            Log riwayat aksi pengalihan, override Prodi, dan perubahan status
            pengajuan.
          </p>
        </div>
      </div>
    </div>
  );
};
