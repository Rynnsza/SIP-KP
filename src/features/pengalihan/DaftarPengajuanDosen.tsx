import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../../lib/supabase';
import type { PengalihanJadwal } from '../../types/database';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LockCountdown } from '../../components/ui/LockCountdown';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { formatTanggal, formatTanggalPendek, formatRentangJam, bisaDibatalkanDosen } from '../../lib/waktu';
import { kirimNotifikasiTelegram } from '../../lib/telegram';
import {
  FilePlus,
  Ban,
} from 'lucide-react';

export const DaftarPengajuanDosen: React.FC = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [pengalihanList, setPengalihanList] = useState<PengalihanJadwal[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Cancel dialog state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedToCancel, setSelectedToCancel] = useState<PengalihanJadwal | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const userId = profile?.id || user?.id;

  const fetchPengalihan = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('pengalihan_jadwal')
        .select('*, kelas(*, mata_kuliah(*)), ruangan(*), sesi_pengalihan(*, ruangan(*), peserta_sesi_alternatif(mahasiswa_id)), pengalihan_tanpa_sesi(mahasiswa_id, penyelesaian)')
        .eq('dibuat_oleh', userId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setPengalihanList(data as PengalihanJadwal[]);
      }
    } catch (err) {
      console.error('Error fetching pengalihan:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    const run = async () => {
      try {
        const { data, error } = await supabase
          .from('pengalihan_jadwal')
          .select('*, kelas(*, mata_kuliah(*)), ruangan(*), sesi_pengalihan(*, ruangan(*), peserta_sesi_alternatif(mahasiswa_id)), pengalihan_tanpa_sesi(mahasiswa_id, penyelesaian)')
          .eq('dibuat_oleh', userId)
          .order('created_at', { ascending: false });

        if (isMounted && !error && data) {
          setPengalihanList(data as PengalihanJadwal[]);
        }
      } catch (err) {
        console.error('Error fetching pengalihan:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    run();
    return () => {
      isMounted = false;
    };
  }, [userId]);

  const handleCancelSubmit = async () => {
    if (!selectedToCancel) return;
    const alasanBatal = cancelReason.trim() || 'Dibatalkan oleh dosen pengampu';
    const sebelumnyaDisetujui = selectedToCancel.status === 'disetujui';
    try {
      setCancelling(true);
      const { data, error } = await supabase.rpc('batalkan_pengalihan', {
        p_id: selectedToCancel.id,
        p_alasan: alasanBatal,
      });

      if (error || !data?.ok) {
        toast({
          title: 'Gagal Membatalkan',
          description: error?.message || 'Pengajuan tidak dapat dibatalkan.',
          variant: 'error',
        });
        return;
      }

      if (sebelumnyaDisetujui) {
        void kirimNotifikasiTelegram(selectedToCancel.id, 'dibatalkan', alasanBatal);
      }

      toast({
        title: data?.dibatalkan_hari_h ? 'Kuliah Pengganti Hari H Dibatalkan' : 'Pengajuan Dibatalkan',
        description: sebelumnyaDisetujui
          ? 'Kunci ruangan dilepas, notifikasi pembatalan dikirim ke mahasiswa, dan Anda dapat mengajukan jadwal pengganti baru untuk tanggal yang sama.'
          : 'Kunci ruangan telah dilepas secara seketika.',
        variant: 'success',
      });

      setCancelModalOpen(false);
      setSelectedToCancel(null);
      setCancelReason('');
      fetchPengalihan();
    } catch {
      toast({
        title: 'Kesalahan Sistem',
        description: 'Gagal memproses pembatalan.',
        variant: 'error',
      });
    } finally {
      setCancelling(false);
    }
  };

  const filteredData = pengalihanList.filter((item) => {
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const columns: Column<PengalihanJadwal>[] = [
    {
      key: 'kelas',
      header: 'Mata Kuliah & Kelas',
      sortable: true,
      render: (item) => (
        <div>
          <span className="font-bold text-slate-900 block text-xs">
            {item.kelas?.mata_kuliah?.nama_mk || '-'}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono">
            <span className="text-slate-500">{item.kelas?.mata_kuliah?.kode_mk}</span>
            <span>•</span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200">
              Kelas {item.kelas?.nama_kelas}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'tanggal_asli',
      header: 'Sesi Asli',
      sortable: true,
      render: (item) => (
        <span className="text-slate-600 line-through text-xs">
          {formatTanggal(item.tanggal_asli)}
        </span>
      ),
    },
    {
      key: 'jadwal_pengganti',
      header: 'Jadwal Pengganti Baru',
      sortable: true,
      render: (item) => {
        const altSesi = (item.sesi_pengalihan || [])
          .filter((s) => s.jenis === 'alternatif')
          .sort((a, b) => a.kelompok_ke - b.kelompok_ke);
        const tanpaSesiCount = (item.pengalihan_tanpa_sesi || []).length;

        return (
          <div className="space-y-1">
            <div className="space-y-0.5">
              <span className="font-bold text-blue-900 block text-xs">
                {formatTanggal(item.tanggal_pengganti)}
              </span>
              <span className="text-[11px] font-mono text-slate-600 block">
                {formatRentangJam(item.jam_mulai, item.jam_selesai)}
              </span>
            </div>

            {altSesi.length > 0 && (
              <div className="pt-1 border-t border-slate-100 space-y-0.5 text-[10px] text-slate-600">
                {altSesi.map((alt) => (
                  <div key={alt.id} className="leading-snug">
                    <span className="font-semibold text-amber-800">
                      Sesi Alt #{alt.kelompok_ke}:
                    </span>{' '}
                    {formatTanggalPendek(alt.tanggal)} ({formatRentangJam(alt.jam_mulai, alt.jam_selesai)}) •{' '}
                    {alt.moda === 'daring' ? 'Daring/Online' : alt.ruangan?.kode_ruangan || '-'} (
                    {alt.peserta_sesi_alternatif?.length ?? 0} mhs)
                  </div>
                ))}
              </div>
            )}

            {tanpaSesiCount > 0 && (
              <div className="text-[10px] font-semibold text-amber-700">
                {tanpaSesiCount} mhs belum terakomodasi (menunggu Prodi)
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'ruangan',
      header: 'Ruang / Moda',
      render: (item) => (
        <span className="text-xs font-medium text-slate-800">
          {item.moda === 'daring' ? (
            <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-800 font-bold text-[11px] border border-purple-200 inline-flex items-center gap-1">
              🌐 Daring/Online
            </span>
          ) : (
            <div>
              <span className="font-bold block text-slate-900">
                {item.ruangan?.kode_ruangan || '-'}
              </span>
              <span className="text-[10px] text-slate-500 font-medium">
                ({item.ruangan?.kode_ruangan?.includes('Lab. Pemrograman')
                  ? 'Laboratorium Komputer'
                  : item.ruangan?.jenis === 'lab' || item.ruangan?.kode_ruangan?.includes('Lab.')
                  ? 'Laboratorium'
                  : 'Ruang Kuliah Teori'})
              </span>
            </div>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status & Kunci',
      render: (item) => (
        <div className="flex flex-col gap-1 items-start">
          <StatusBadge status={item.status} />
          {item.status === 'menunggu' && (
            <LockCountdown lockedUntil={item.locked_until} />
          )}
        </div>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (item) => {
        const canCancel =
          item.status === 'menunggu' ||
          (item.status === 'disetujui' &&
            bisaDibatalkanDosen(item.tanggal_pengganti, item.jam_selesai));

        return (
          <div className="flex items-center justify-end gap-2">
            {canCancel && (
              <button
                type="button"
                onClick={() => {
                  setSelectedToCancel(item);
                  setCancelModalOpen(true);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors flex items-center gap-1 cursor-pointer"
                title="Batalkan Pengajuan"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Batalkan</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900">
            Daftar Pengajuan Kuliah Pengganti
          </h1>
          <p className="text-xs text-slate-500">
            Pantau status verifikasi, batas waktu kunci ruangan 24 jam, atau batalkan pengajuan Anda.
          </p>
        </div>

        <button
          onClick={() => navigate('/dosen/ajukan')}
          className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <FilePlus className="w-4 h-4" />
          <span>Buat Pengajuan Baru</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {['all', 'menunggu', 'disetujui', 'ditolak', 'dibatalkan', 'kedaluwarsa'].map((st) => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className={`px-3 py-1.5 rounded-xl font-semibold capitalize transition-all cursor-pointer ${
              filterStatus === st
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st === 'all' ? 'Semua Status' : st}
          </button>
        ))}
      </div>

      {/* Main Data Table */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <DataTable
          data={filteredData as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          loading={loading}
          searchPlaceholder="Cari berdasarkan mata kuliah atau ruangan..."
          emptyMessage="Tidak ada pengajuan kuliah pengganti pada filter ini."
        />
      </div>

      {/* Confirm Cancel Dialog */}
      {cancelModalOpen && selectedToCancel && (
        <ConfirmDialog
          open={cancelModalOpen}
          onClose={() => {
            setCancelModalOpen(false);
            setCancelReason('');
          }}
          onConfirm={handleCancelSubmit}
          title="Batalkan Pengajuan Kuliah Pengganti?"
          description={`Apakah Anda yakin ingin membatalkan pengalihan jadwal untuk mata kuliah ${selectedToCancel.kelas?.mata_kuliah?.nama_mk}? Ruangan yang telah dikunci akan segera dilepas${selectedToCancel.status === 'disetujui' ? ', seluruh mahasiswa kelas diberi notifikasi,' : ''} dan Anda dapat mengajukan jadwal pengganti baru untuk tanggal yang sama.`}
          confirmLabel="Ya, Batalkan Pengajuan"
          variant="danger"
          loading={cancelling}
        >
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-700 uppercase">
              Alasan Pembatalan (Opsional, dikirim ke mahasiswa)
            </label>
            <textarea
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Contoh: Berhalangan mendadak pada Hari H, jadwal pengganti akan diajukan ulang..."
              className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
            />
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
};
