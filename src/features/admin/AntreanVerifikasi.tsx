import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import type { PengalihanJadwal } from "../../types/database";
import { LockCountdown } from "../../components/ui/LockCountdown";
import { useToast } from "../../components/ui/Toast";
import { formatTanggal, formatRentangJam } from "../../lib/waktu";
import {
  CheckSquare,
  Check,
  X,
  Shuffle,
  Clock,
  Calendar,
  Building,
  Loader2,
  Paperclip,
} from "lucide-react";

export const AntreanVerifikasi: React.FC = () => {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState<PengalihanJadwal[]>([]);
  const [selectedItem, setSelectedItem] = useState<PengalihanJadwal | null>(
    null,
  );

  // Decision Modal States
  const [actionType, setActionType] = useState<
    "setujui" | "tolak" | "override" | null
  >(null);
  const [catatan, setCatatan] = useState("");
  const [overrideRuanganId, setOverrideRuanganId] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);
  const [ruanganList, setRuanganList] = useState<
    { id: string; kode_ruangan: string }[]
  >([]);

  const fetchQueue = async () => {
    try {
      setLoading(true);
      const [queueRes, ruanganRes] = await Promise.all([
        supabase
          .from("pengalihan_jadwal")
          .select("*, kelas(*, mata_kuliah(*), dosen:profiles(*)), ruangan(*)")
          .eq("status", "menunggu")
          .order("locked_until", { ascending: true }),
        supabase
          .from("ruangan")
          .select("id, kode_ruangan")
          .order("kode_ruangan"),
      ]);

      const items = (queueRes.data as PengalihanJadwal[]) || [];
      setQueue(items);
      setRuanganList(ruanganRes.data || []);

      if (items.length > 0 && !selectedItem) {
        setSelectedItem(items[0]);
      } else if (selectedItem) {
        const updated = items.find((x) => x.id === selectedItem.id);
        setSelectedItem(updated || items[0] || null);
      }
    } catch (err) {
      console.error("Error fetching verification queue:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const handleDecision = async () => {
    if (!selectedItem || !actionType) return;

    if (actionType === "tolak" && !catatan.trim()) {
      toast({
        title: "Catatan Wajib Diisi",
        description:
          "Penolakan pengalihan wajib menyertakan alasan penolakan untuk dosen.",
        variant: "warning",
      });
      return;
    }

    try {
      setSubmittingAction(true);

      if (actionType === "override") {
        // Panggil override_pengalihan
        const { data, error } = await supabase.rpc("override_pengalihan", {
          p_id: selectedItem.id,
          p_ruangan_id: overrideRuanganId || null,
          p_moda: overrideRuanganId ? "luring" : "daring",
          p_alasan: catatan || "Override ruangan oleh Admin Prodi",
        });

        if (error || !data?.ok) {
          toast({
            title: "Override Gagal",
            description: error?.message || "Tidak dapat memindahkan ruangan.",
            variant: "error",
          });
          return;
        }

        toast({
          title: "Ruangan Berhasil Dialihkan (Override)",
          description: "Perubahan telah dicatat pada jejak audit sistem.",
          variant: "success",
        });
      } else {
        // Panggil putuskan_pengalihan (disetujui / ditolak)
        const keputusan = actionType === "setujui" ? "disetujui" : "ditolak";
        const { data, error } = await supabase.rpc("putuskan_pengalihan", {
          p_id: selectedItem.id,
          p_keputusan: keputusan,
          p_catatan: catatan.trim() || null,
        });

        if (error || !data?.ok) {
          toast({
            title: "Keputusan Gagal Disimpan",
            description:
              error?.message ||
              data?.pesan ||
              "Terjadi bentrok baru saat verifikasi ulang.",
            variant: "error",
          });
          return;
        }

        toast({
          title:
            actionType === "setujui"
              ? "Pengalihan Disetujui"
              : "Pengalihan Ditolak",
          description:
            actionType === "setujui"
              ? "Slot telah dikunci permanen dan notifikasi dikirim ke seluruh mahasiswa kelas."
              : "Kunci ruangan telah dilepas dan alasan dikirim ke dosen.",
          variant: actionType === "setujui" ? "success" : "default",
        });
      }

      setActionType(null);
      setCatatan("");
      fetchQueue();
    } catch {
      toast({
        title: "Kesalahan Sistem",
        description: "Gagal memproses keputusan verifikasi.",
        variant: "error",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
          <CheckSquare className="w-6 h-6 text-blue-700" />
          <span>Antrean Verifikasi Kuliah Pengganti</span>
        </h1>
        <p className="text-xs text-slate-500">
          Urutan prioritas diatur berdasarkan batas waktu kunci (Temporary Lock
          24 Jam) terdekat.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 animate-pulse">
          Memuat antrean verifikasi...
        </div>
      ) : queue.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
          Tidak ada pengajuan kuliah pengganti yang sedang menunggu verifikasi.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kolom Kiri: Daftar Antrean (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Daftar Antrean Menunggu ({queue.length})
            </span>

            <div className="space-y-2.5 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
              {queue.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 text-xs ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-md"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        {item.kelas?.mata_kuliah?.nama_mk}
                      </span>
                      <LockCountdown lockedUntil={item.locked_until} />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>
                        Kelas {item.kelas?.nama_kelas} •{" "}
                        {item.kelas?.dosen?.nama}
                      </span>
                      <span className="font-mono text-blue-700 font-semibold">
                        {formatTanggal(item.tanggal_pengganti)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kolom Kanan: Detail & Panel Eksekusi Putusan (7 cols) */}
          <div className="lg:col-span-7">
            {selectedItem ? (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                {/* Header Detail */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-display">
                      {selectedItem.kelas?.mata_kuliah?.nama_mk} (Kelas{" "}
                      {selectedItem.kelas?.nama_kelas})
                    </h2>
                    <span className="text-xs text-slate-500">
                      Dosen Pengampu:{" "}
                      <strong>{selectedItem.kelas?.dosen?.nama}</strong>
                    </span>
                  </div>
                  <LockCountdown lockedUntil={selectedItem.locked_until} />
                </div>

                {/* Grid Perbandingan Jadwal Asli vs Jadwal Pengganti */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-slate-400 block text-[11px] font-semibold uppercase tracking-wider">
                      Sesi Asli yang Dibatalkan
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-slate-700 line-through">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatTanggal(selectedItem.tanggal_asli)}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1">
                    <span className="text-blue-600 block text-[11px] font-semibold uppercase tracking-wider">
                      Usulan Jadwal Pengganti
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-blue-950">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {formatTanggal(selectedItem.tanggal_pengganti)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-blue-800 font-mono text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {formatRentangJam(
                          selectedItem.jam_mulai,
                          selectedItem.jam_selesai,
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-blue-900 font-semibold text-[11px]">
                      <Building className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {selectedItem.moda === "daring"
                          ? "Pelaksanaan Daring (Online)"
                          : selectedItem.ruangan?.kode_ruangan || "-"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alasan Dosen */}
                <div className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 uppercase tracking-wider block text-[11px]">
                    Alasan Pembatalan / Pengalihan:
                  </span>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed italic">
                    &ldquo;{selectedItem.alasan}&rdquo;
                  </div>
                </div>

                {/* Lampiran Dokumen jika ada */}
                {selectedItem.lampiran_path && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <Paperclip className="w-4 h-4 text-slate-500" />
                    <span className="text-slate-600">
                      Dokumen Lampiran Terlampir:
                    </span>
                    <span className="font-mono text-blue-700 font-semibold truncate">
                      {selectedItem.lampiran_path}
                    </span>
                  </div>
                )}

                {/* Action Decision Buttons */}
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    onClick={() => {
                      setActionType("override");
                      setOverrideRuanganId(selectedItem.ruangan_id || "");
                    }}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Pindah Ruang (Override)</span>
                  </button>

                  <button
                    onClick={() => setActionType("tolak")}
                    className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-xl border border-red-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Tolak Pengajuan</span>
                  </button>

                  <button
                    onClick={() => setActionType("setujui")}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Setujui & Kunci Permanen</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
                Pilih salah satu item antrean di sebelah kiri untuk meninjau
                rincian.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Decision Modal (Setujui / Tolak / Override) */}
      {actionType && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden space-y-4 p-6">
            <h3 className="font-bold text-base text-slate-900 font-display">
              {actionType === "setujui"
                ? "Konfirmasi Persetujuan Pengalihan"
                : actionType === "tolak"
                  ? "Tolak Pengajuan Kuliah Pengganti"
                  : "Override Ruangan / Dispensasi"}
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              {actionType === "setujui"
                ? "Sistem akan memvalidasi ulang ketiadaan bentrok. Jika lolos, slot dikunci permanen dan kalender mahasiswa diperbarui."
                : actionType === "tolak"
                  ? "Kunci ruangan akan dilepas seketika. Masukkan alasan penolakan untuk dosen pengampu."
                  : "Pilih ruangan pengganti lain yang tersedia. Tindakan ini akan tercatat dalam audit log sistem."}
            </p>

            {actionType === "override" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase">
                  Pindah ke Ruangan:
                </label>
                <select
                  value={overrideRuanganId}
                  onChange={(e) => setOverrideRuanganId(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs"
                >
                  <option value="">
                    -- Alihkan ke Moda Daring (Online) --
                  </option>
                  {ruanganList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.kode_ruangan}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase">
                {actionType === "tolak"
                  ? "Alasan Penolakan (Wajib) *"
                  : "Catatan / Alasan Tambahan (Opsional):"}
              </label>
              <textarea
                rows={3}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Masukkan catatan keputusan..."
                className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => setActionType(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={handleDecision}
                className={`px-5 py-2 text-xs font-bold text-white rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer ${
                  actionType === "setujui"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : actionType === "tolak"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-blue-700 hover:bg-blue-800"
                }`}
              >
                {submittingAction && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>
                  {actionType === "setujui"
                    ? "Ya, Setujui"
                    : actionType === "tolak"
                      ? "Tolak Pengajuan"
                      : "Simpan Override"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
