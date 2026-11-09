import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { MataKuliah, Ruangan, Kelas, JadwalReguler } from '../../types/database';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { CsvImportDialog } from '../../components/ui/CsvImportDialog';
import { useToast } from '../../components/ui/Toast';
import { NAMA_HARI, formatRentangJam } from '../../lib/waktu';
import {
  Database,
  BookOpen,
  Building,
  GraduationCap,
  Calendar,
  Upload,
} from 'lucide-react';

export const MasterDataPage: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'mk' | 'ruangan' | 'kelas' | 'jadwal'>('mk');
  const [loading, setLoading] = useState(false);

  // Data states
  const [mkList, setMkList] = useState<MataKuliah[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [jadwalList, setJadwalList] = useState<JadwalReguler[]>([]);

  // CSV Dialog State
  const [csvOpen, setCsvOpen] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      if (activeTab === 'mk') {
        const { data } = await supabase.from('mata_kuliah').select('*').order('kode_mk');
        setMkList(data || []);
      } else if (activeTab === 'ruangan') {
        const { data } = await supabase.from('ruangan').select('*').order('kode_ruangan');
        setRuanganList(data || []);
      } else if (activeTab === 'kelas') {
        const { data } = await supabase
          .from('kelas')
          .select('*, mata_kuliah(*), dosen:profiles(*)')
          .order('nama_kelas');
        setKelasList((data as Kelas[]) || []);
      } else if (activeTab === 'jadwal') {
        const { data } = await supabase
          .from('jadwal_reguler')
          .select('*, kelas(*, mata_kuliah(*)), ruangan(*)')
          .order('hari');
        setJadwalList((data as JadwalReguler[]) || []);
      }
    } catch (err) {
      console.error('Error fetching master data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  // Handle CSV Import
  const handleCsvImport = async (rows: Record<string, string>[]) => {
    try {
      if (activeTab === 'mk') {
        const insertPayload = rows.map((r) => ({
          kode_mk: r.kode_mk,
          nama_mk: r.nama_mk,
          sks: parseInt(r.sks, 10) || 3,
        }));
        const { error } = await supabase.from('mata_kuliah').insert(insertPayload);
        if (error) throw error;
      } else if (activeTab === 'ruangan') {
        const insertPayload = rows.map((r) => ({
          kode_ruangan: r.kode_ruangan,
          kapasitas: parseInt(r.kapasitas, 10) || 30,
          jenis: (r.jenis === 'lab' ? 'lab' : 'teori') as 'lab' | 'teori',
          fasilitas: r.fasilitas || null,
        }));
        const { error } = await supabase.from('ruangan').insert(insertPayload);
        if (error) throw error;
      }

      toast({
        title: 'Impor CSV Berhasil',
        description: `Berhasil menambahkan ${rows.length} data baru.`,
        variant: 'success',
      });
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengimpor file CSV';
      toast({
        title: 'Impor Gagal',
        description: msg,
        variant: 'error',
      });
    }
  };

  // Columns for Mata Kuliah
  const mkColumns: Column<MataKuliah>[] = [
    { key: 'kode_mk', header: 'Kode MK', sortable: true, className: 'font-mono font-bold' },
    { key: 'nama_mk', header: 'Nama Mata Kuliah', sortable: true },
    { key: 'sks', header: 'SKS', sortable: true, render: (i) => `${i.sks} SKS` },
  ];

  // Columns for Ruangan
  const ruanganColumns: Column<Ruangan>[] = [
    { key: 'kode_ruangan', header: 'Kode Ruangan', sortable: true, className: 'font-bold' },
    { key: 'kapasitas', header: 'Kapasitas', sortable: true, render: (i) => `${i.kapasitas} Kursi` },
    {
      key: 'jenis',
      header: 'Jenis',
      render: (i) => (
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
            i.jenis === 'lab' ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {i.jenis}
        </span>
      ),
    },
    { key: 'fasilitas', header: 'Fasilitas', render: (i) => i.fasilitas || '-' },
  ];

  // Columns for Kelas
  const kelasColumns: Column<Kelas>[] = [
    { key: 'nama_kelas', header: 'Kelas', sortable: true, className: 'font-bold' },
    { key: 'mata_kuliah', header: 'Mata Kuliah', render: (i) => i.mata_kuliah?.nama_mk },
    { key: 'dosen', header: 'Dosen Pengampu', render: (i) => i.dosen?.nama },
    { key: 'periode', header: 'Tahun / Semester', render: (i) => `${i.semester} ${i.tahun_ajaran}` },
  ];

  // Columns for Jadwal Reguler
  const jadwalColumns: Column<JadwalReguler>[] = [
    {
      key: 'hari',
      header: 'Hari',
      sortable: true,
      render: (i) => <span className="font-bold text-slate-900">{NAMA_HARI[i.hari]}</span>,
    },
    {
      key: 'waktu',
      header: 'Jam Sesi',
      render: (i) => (
        <span className="font-mono text-blue-800 font-semibold">
          {formatRentangJam(i.jam_mulai, i.jam_selesai)}
        </span>
      ),
    },
    {
      key: 'kelas',
      header: 'Mata Kuliah & Kelas',
      render: (i) => (
        <div>
          <span className="font-bold text-slate-800 block">{i.kelas?.mata_kuliah?.nama_mk}</span>
          <span className="text-[11px] text-slate-500">Kelas {i.kelas?.nama_kelas}</span>
        </div>
      ),
    },
    {
      key: 'ruangan',
      header: 'Ruangan Tetap',
      render: (i) => i.ruangan?.kode_ruangan || '-',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
            <Database className="w-6 h-6 text-blue-700" />
            <span>Manajemen Data Master Akademik</span>
          </h1>
          <p className="text-xs text-slate-500">
            Kelola master mata kuliah, ruangan kelas/lab, kelas perkuliahan, dan jadwal reguler mingguan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(activeTab === 'mk' || activeTab === 'ruangan') && (
            <button
              onClick={() => setCsvOpen(true)}
              className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Impor CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('mk')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeTab === 'mk'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Mata Kuliah</span>
        </button>

        <button
          onClick={() => setActiveTab('ruangan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeTab === 'ruangan'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Ruangan (Teori & Lab)</span>
        </button>

        <button
          onClick={() => setActiveTab('kelas')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeTab === 'kelas'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Kelas Perkuliahan</span>
        </button>

        <button
          onClick={() => setActiveTab('jadwal')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeTab === 'jadwal'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Jadwal Reguler Mingguan</span>
        </button>
      </div>

      {/* Data Table per Tab */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        {activeTab === 'mk' && (
          <DataTable
            data={mkList as unknown as Record<string, unknown>[]}
            columns={mkColumns as unknown as Column<Record<string, unknown>>[]}
            loading={loading}
            searchPlaceholder="Cari kode atau nama mata kuliah..."
          />
        )}

        {activeTab === 'ruangan' && (
          <DataTable
            data={ruanganList as unknown as Record<string, unknown>[]}
            columns={ruanganColumns as unknown as Column<Record<string, unknown>>[]}
            loading={loading}
            searchPlaceholder="Cari nama ruangan..."
          />
        )}

        {activeTab === 'kelas' && (
          <DataTable
            data={kelasList as unknown as Record<string, unknown>[]}
            columns={kelasColumns as unknown as Column<Record<string, unknown>>[]}
            loading={loading}
            searchPlaceholder="Cari nama kelas atau dosen..."
          />
        )}

        {activeTab === 'jadwal' && (
          <DataTable
            data={jadwalList as unknown as Record<string, unknown>[]}
            columns={jadwalColumns as unknown as Column<Record<string, unknown>>[]}
            loading={loading}
            searchPlaceholder="Cari mata kuliah atau ruangan..."
          />
        )}
      </div>

      {/* CSV Import Modal */}
      {csvOpen && (
        <CsvImportDialog
          open={csvOpen}
          onClose={() => setCsvOpen(false)}
          onImport={handleCsvImport}
          title={`Impor Data ${activeTab === 'mk' ? 'Mata Kuliah' : 'Ruangan'} (CSV)`}
          templateFileName={`template_${activeTab}.csv`}
          columns={
            activeTab === 'mk'
              ? [
                  { key: 'kode_mk', label: 'Kode Mata Kuliah', required: true },
                  { key: 'nama_mk', label: 'Nama Mata Kuliah', required: true },
                  { key: 'sks', label: 'Bobot SKS (1-6)', required: true },
                ]
              : [
                  { key: 'kode_ruangan', label: 'Kode Ruangan', required: true },
                  { key: 'kapasitas', label: 'Kapasitas (Kursi)', required: true },
                  { key: 'jenis', label: 'Jenis (teori/lab)', required: true },
                  { key: 'fasilitas', label: 'Fasilitas Ruangan', required: false },
                ]
          }
        />
      )}
    </div>
  );
};
