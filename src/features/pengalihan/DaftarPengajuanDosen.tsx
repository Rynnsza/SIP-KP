import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../../lib/supabase';
import type { PengalihanJadwal } from '../../types/database';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LockCountdown } from '../../components/ui/LockCountdown';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';
import { formatTanggal, formatRentangJam } from '../../lib/waktu';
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

  const fetchPengalihan = async () => {
    const userId = profile?.id || user?.id;
    if (!userId) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('pengalihan_jadwal')
        .select('*, kelas(*, mata_kuliah(*)), ruangan(*)')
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
  };

  useEffect(() => {
    fetchPengalihan();
  }, [profile?.id, user?.id]);

  const handleCancelSubmit = async () => {
    if (!selectedToCancel) return;
    try {
      setCancelling(true);
      const { data, error } = await supabase.rpc('batalkan_pengalihan', {
        p_id: selectedToCancel.id,
        p_alasan: cancelReason || 'Dibatalkan oleh dosen pengampu',
      });

      if (error || !data?.ok) {
        toast({
          title: 'Gagal Membatalkan',
          description: error?.message || 'Pengajuan tidak dapat dibatalkan.',
          variant: 'error',
        });
        return;
      }

      toast({
        title: 'Pengajuan Dibatalkan',
        description: 'Kunci ruangan telah dilepas secara seketika.',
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
          <span className="text-[11px] text-slate-500 font-mono">
            {item.kelas?.mata_kuliah?.kode_mk} • Kelas {item.kelas?.nama_kelas}
          </span>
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
      render: (item) => (
        <div className="space-y-0.5">
          <span className="font-bold text-blue-900 block text-xs">
            {formatTanggal(item.tanggal_pengganti)}
          </span>
          <span className="text-[11px] font-mono text-slate-600 block">
            {formatRentangJam(item.jam_mulai, item.jam_selesai)}
          </span>
        </div>
      ),
    },
    {
      key: 'ruangan',
      header: 'Ruang / Moda',
      render: (item) => (
        <span className="text-xs font-medium text-slate-800">
          {item.moda === 'daring' ? (
            <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-[10px]">
              Daring
            </span>
          ) : (
            item.ruangan?.kode_ruangan || '-'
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
            new Date(item.tanggal_pengganti) > new Date());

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
          onClose={() => setCancelModalOpen(false)}
          onConfirm={handleCancelSubmit}
          title="Batalkan Pengajuan Kuliah Pengganti?"
          description={`Apakah Anda yakin ingin membatalkan pengalihan jadwal untuk mata kuliah ${selectedToCancel.kelas?.mata_kuliah?.nama_mk}? Ruangan yang telah dikunci akan segera dilepas dan dapat dipesan oleh dosen lain.`}
          confirmLabel="Ya, Batalkan Pengajuan"
          variant="danger"
          loading={cancelling}
        />
      )}
    </div>
  );
};
