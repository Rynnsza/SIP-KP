import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import type { HeatmapItem } from "../../types/database";
import { NAMA_HARI } from "../../lib/waktu";
import { Flame, Info } from "lucide-react";

export const HeatmapPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [heatmapData, setHeatmapData] = useState<HeatmapItem[]>([]);
  const [selectedCell, setSelectedCell] = useState<{
    hari: number;
    jam: number;
    count: number;
  } | null>(null);

  // Jam 07:00 s.d. 16:00
  const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  // Hari perkuliahan aktif UNUJA: Sabtu (6), Minggu (7), Senin (1), Selasa (2), Rabu (3)
  const days = [6, 7, 1, 2, 3];

  useEffect(() => {
    const fetchHeatmap = async () => {
      try {
        setLoading(true);
        const today = new Date();
        const start = new Date(today);
        start.setMonth(today.getMonth() - 2); // 2 bulan ke belakang
        const end = new Date(today);
        end.setMonth(today.getMonth() + 2); // 2 bulan ke depan

        const { data, error } = await supabase.rpc("heatmap_konflik", {
          p_mulai: start.toISOString().split("T")[0],
          p_selesai: end.toISOString().split("T")[0],
        });

        if (!error && data) {
          setHeatmapData(data as HeatmapItem[]);
        }
      } catch (err) {
        console.error("Error fetching heatmap:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchHeatmap();
  }, []);

  // Ambil count untuk koordinat hari & jam
  const getCount = (hari: number, jam: number) => {
    const item = heatmapData.find((d) => d.hari === hari && d.jam === jam);
    return item ? item.jumlah : 0;
  };

  // Kembalikan kelas warna berdasarkan intensitas konflik
  const getColorClass = (count: number) => {
    if (count === 0)
      return "bg-slate-50 text-slate-400 hover:bg-slate-100 border-slate-200";
    if (count === 1)
      return "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200";
    if (count === 2)
      return "bg-orange-200 text-orange-900 border-orange-400 hover:bg-orange-300";
    if (count >= 3)
      return "bg-red-500 text-white border-red-600 hover:bg-red-600 font-bold";
    return "bg-slate-50 border-slate-200";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
          <Flame className="w-6 h-6 text-amber-600" />
          <span>Bottleneck Heatmap (Titik Sumbat Jadwal)</span>
        </h1>
        <p className="text-xs text-slate-500">
          Visualisasi konsentrasi kepadatan konflik jadwal dan pengalihan per
          hari dan jam perkuliahan.
        </p>
      </div>

      {/* Info Card */}
      <div className="p-4 bg-blue-50/70 border border-blue-200/60 rounded-2xl flex items-start gap-3 text-xs text-blue-900">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Analisis Titik Sumbat:</strong> Sel dengan warna semakin pekat
          (oranye/merah) menunjukkan waktu perkuliahan yang paling sering
          mengalami konflik irisan ruangan dan padatnya jadwal dosen/mahasiswa.
          Gunakan informasi ini untuk mengarahkan pengalihan ke jam-jam yang
          lebih longgar.
        </div>
      </div>

      {/* Main Heatmap Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
            Menghitung kalkulasi matriks titik sumbat...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[650px] space-y-2">
              {/* Header Jam */}
              <div className="grid grid-cols-11 gap-1.5 text-center text-[11px] font-mono font-semibold text-slate-500">
                <div className="text-left font-sans">Hari / Jam</div>
                {hours.map((h) => (
                  <div key={h} className="py-1">
                    {h < 10 ? `0${h}` : h}:00
                  </div>
                ))}
              </div>

              {/* Baris per Hari */}
              {days.map((hari) => (
                <div
                  key={hari}
                  className="grid grid-cols-11 gap-1.5 items-center text-xs"
                >
                  <div className="font-bold text-slate-800 text-xs py-2">
                    {NAMA_HARI[hari]}
                  </div>

                  {hours.map((jam) => {
                    const count = getCount(hari, jam);
                    const isSelected =
                      selectedCell?.hari === hari && selectedCell?.jam === jam;

                    return (
                      <button
                        key={jam}
                        onClick={() => setSelectedCell({ hari, jam, count })}
                        className={`h-11 rounded-xl border flex items-center justify-center font-mono text-xs transition-all cursor-pointer ${getColorClass(
                          count,
                        )} ${isSelected ? "ring-2 ring-blue-600 scale-105 z-10" : ""}`}
                        title={`${NAMA_HARI[hari]} pukul ${jam}:00 WIB (${count} catatan konflik)`}
                      >
                        {count > 0 ? count : "·"}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-500 font-medium">
              Tingkat Kepadatan:
            </span>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-slate-100 border border-slate-200" />
              <span className="text-slate-600">0 (Kosong)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-amber-100 border border-amber-300" />
              <span className="text-slate-600">1 (Rendah)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-orange-200 border border-orange-400" />
              <span className="text-slate-600">2 (Sedang)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-red-500" />
              <span className="text-slate-600">≥3 (Kritis / Sumbat)</span>
            </div>
          </div>

          {selectedCell && (
            <div className="text-slate-800 font-semibold bg-slate-100 px-3 py-1 rounded-lg">
              Terpilih: {NAMA_HARI[selectedCell.hari]}, Pukul {selectedCell.jam}
              :00 WIB —{" "}
              <span className="text-blue-700">
                {selectedCell.count} pengajuan / konflik
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
