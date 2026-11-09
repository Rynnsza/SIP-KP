import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { MataKuliah, Ruangan, Kelas, JadwalReguler, Profile } from '../../types/database';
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
  Plus,
  Trash2,
  X,
  Loader2,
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
  const [dosenList, setDosenList] = useState<Profile[]>([]);

  // CSV Dialog State
  const [csvOpen, setCsvOpen] = useState(false);

  // Manual Add Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [mkForm, setMkForm] = useState({ kode_mk: '', nama_mk: '', sks: 3 });
  const [ruanganForm, setRuanganForm] = useState({
    kode_ruangan: '',
    kapasitas: 30,
    jenis: 'teori' as 'teori' | 'lab',
    fasilitas: '',
  });
  const [kelasForm, setKelasForm] = useState({
    mata_kuliah_id: '',
    dosen_id: '',
    nama_kelas: 'IF-3A',
    tahun_ajaran: '2026/2027',
    semester: 'Ganjil',
  });
  const [jadwalForm, setJadwalForm] = useState({
    kelas_id: '',
    ruangan_id: '',
    hari: 1,
    jam_mulai: '07:00',
    jam_selesai: '09:30',
  });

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
        const [kelasRes, mkRes, dosenRes] = await Promise.all([
          supabase.from('kelas').select('*, mata_kuliah(*), dosen:profiles(*)').order('nama_kelas'),
          supabase.from('mata_kuliah').select('*').order('nama_mk'),
          supabase.from('profiles').select('*').eq('role', 'dosen').order('nama'),
        ]);
        setKelasList((kelasRes.data as Kelas[]) || []);
        setMkList(mkRes.data || []);
        setDosenList(dosenRes.data || []);
      } else if (activeTab === 'jadwal') {
        const [jadwalRes, kelasRes, ruanganRes] = await Promise.all([
          supabase.from('jadwal_reguler').select('*, kelas(*, mata_kuliah(*)), ruangan(*)').order('hari'),
          supabase.from('kelas').select('*, mata_kuliah(*)').order('nama_kelas'),
          supabase.from('ruangan').select('*').order('kode_ruangan'),
        ]);
        setJadwalList((jadwalRes.data as JadwalReguler[]) || []);
        setKelasList((kelasRes.data as Kelas[]) || []);
        setRuanganList(ruanganRes.data || []);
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

  // Handle Manual Add
  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      if (activeTab === 'mk') {
        if (!mkForm.kode_mk || !mkForm.nama_mk) {
          toast({ title: 'Gagal', description: 'Kode dan Nama MK wajib diisi', variant: 'error' });
          return;
        }
        const { error } = await supabase.from('mata_kuliah').insert([mkForm]);
        if (error) throw error;
        setMkForm({ kode_mk: '', nama_mk: '', sks: 3 });
      } else if (activeTab === 'ruangan') {
        if (!ruanganForm.kode_ruangan) {
          toast({ title: 'Gagal', description: 'Kode / Nama ruangan wajib diisi', variant: 'error' });
          return;
        }
        const { error } = await supabase.from('ruangan').insert([ruanganForm]);
        if (error) throw error;
        setRuanganForm({ kode_ruangan: '', kapasitas: 30, jenis: 'teori', fasilitas: '' });
      } else if (activeTab === 'kelas') {
        if (!kelasForm.mata_kuliah_id || !kelasForm.dosen_id || !kelasForm.nama_kelas) {
          toast({ title: 'Gagal', description: 'Pilih MK, Dosen, dan Nama Kelas', variant: 'error' });
          return;
        }
        const { error } = await supabase.from('kelas').insert([kelasForm]);
        if (error) throw error;
        setKelasForm({
          mata_kuliah_id: '',
          dosen_id: '',
          nama_kelas: 'IF-3A',
          tahun_ajaran: '2026/2027',
          semester: 'Ganjil',
        });
      } else if (activeTab === 'jadwal') {
        if (!jadwalForm.kelas_id || !jadwalForm.ruangan_id) {
          toast({ title: 'Gagal', description: 'Pilih Kelas dan Ruangan', variant: 'error' });
          return;
        }
        const { error } = await supabase.from('jadwal_reguler').insert([jadwalForm]);
        if (error) throw error;
        setJadwalForm({
          kelas_id: '',
          ruangan_id: '',
          hari: 1,
          jam_mulai: '07:00',
          jam_selesai: '09:30',
        });
      }

      toast({
        title: 'Berhasil Ditambahkan',
        description: 'Data baru berhasil tersimpan ke sistem.',
        variant: 'success',
      });
      setIsAddModalOpen(false);
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data';
      toast({ title: 'Gagal Menyimpan', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete
  const handleDelete = async (table: string, id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus data "${name}"?`)) return;

    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;

      toast({
        title: 'Data Dihapus',
        description: `"${name}" berhasil dihapus dari sistem.`,
        variant: 'success',
      });
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus data';
      toast({ title: 'Gagal Hapus', description: msg, variant: 'error' });
    }
  };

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
      toast({ title: 'Impor Gagal', description: msg, variant: 'error' });
    }
  };

  // Columns for Mata Kuliah
  const mkColumns: Column<MataKuliah>[] = [
    { key: 'kode_mk', header: 'Kode MK', sortable: true, className: 'font-mono font-bold' },
    { key: 'nama_mk', header: 'Nama Mata Kuliah', sortable: true },
    { key: 'sks', header: 'SKS', sortable: true, render: (i) => `${i.sks} SKS` },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <button
          onClick={() => handleDelete('mata_kuliah', i.id, i.nama_mk)}
          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          title="Hapus Mata Kuliah"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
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
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <button
          onClick={() => handleDelete('ruangan', i.id, i.kode_ruangan)}
          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          title="Hapus Ruangan"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  // Columns for Kelas
  const kelasColumns: Column<Kelas>[] = [
    { key: 'nama_kelas', header: 'Kelas', sortable: true, className: 'font-bold font-mono text-blue-700' },
    { key: 'mata_kuliah', header: 'Mata Kuliah', render: (i) => i.mata_kuliah?.nama_mk },
    { key: 'dosen', header: 'Dosen Pengampu', render: (i) => i.dosen?.nama },
    { key: 'periode', header: 'Tahun / Semester', render: (i) => `${i.semester} ${i.tahun_ajaran}` },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <button
          onClick={() => handleDelete('kelas', i.id, `Kelas ${i.nama_kelas} (${i.mata_kuliah?.nama_mk})`)}
          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          title="Hapus Kelas"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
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
      header: 'Kelas & Mata Kuliah',
      render: (i) => (
        <div>
          <div className="font-semibold text-slate-900">{i.kelas?.mata_kuliah?.nama_mk}</div>
          <span className="text-[11px] text-slate-500 font-mono">Kelas {i.kelas?.nama_kelas}</span>
        </div>
      ),
    },
    {
      key: 'ruangan',
      header: 'Ruangan Tetap',
      render: (i) => i.ruangan?.kode_ruangan || '-',
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <button
          onClick={() => handleDelete('jadwal_reguler', i.id, `Jadwal ${i.kelas?.mata_kuliah?.nama_mk} (${NAMA_HARI[i.hari]})`)}
          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          title="Hapus Jadwal"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  const getAddButtonTitle = () => {
    switch (activeTab) {
      case 'mk':
        return 'Tambah Mata Kuliah';
      case 'ruangan':
        return 'Tambah Ruangan';
      case 'kelas':
        return 'Tambah Kelas Perkuliahan';
      case 'jadwal':
        return 'Tambah Jadwal Reguler';
    }
  };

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
            Kelola master mata kuliah kurikulum, ruangan kelas/lab, pembagian kelas, dan penugasan dosen pengampu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Tombol Tambah Manual */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{getAddButtonTitle()}</span>
          </button>

          {/* Tombol Impor CSV */}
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
          <span>Kelas Perkuliahan & Dosen</span>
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

      {/* Modal Tambah Data Manual */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsAddModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl z-10 overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-150 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 font-display">
                {getAddButtonTitle()}
              </h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualAdd} className="p-6 space-y-4">
              {/* Form MK */}
              {activeTab === 'mk' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Kode Mata Kuliah *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: TIF-201"
                      value={mkForm.kode_mk}
                      onChange={(e) => setMkForm({ ...mkForm, kode_mk: e.target.value.toUpperCase() })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono uppercase"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Nama Mata Kuliah *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Pemrograman Web Lanjut"
                      value={mkForm.nama_mk}
                      onChange={(e) => setMkForm({ ...mkForm, nama_mk: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Bobot SKS *</label>
                    <select
                      value={mkForm.sks}
                      onChange={(e) => setMkForm({ ...mkForm, sks: parseInt(e.target.value, 10) })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      {[1, 2, 3, 4, 6].map((n) => (
                        <option key={n} value={n}>{n} SKS</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Form Ruangan */}
              {activeTab === 'ruangan' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Kode / Nama Ruangan *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Lab Komputer 2"
                      value={ruanganForm.kode_ruangan}
                      onChange={(e) => setRuanganForm({ ...ruanganForm, kode_ruangan: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Kapasitas (Kursi) *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={ruanganForm.kapasitas}
                        onChange={(e) => setRuanganForm({ ...ruanganForm, kapasitas: parseInt(e.target.value, 10) || 30 })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Jenis Ruangan *</label>
                      <select
                        value={ruanganForm.jenis}
                        onChange={(e) => setRuanganForm({ ...ruanganForm, jenis: e.target.value as 'teori' | 'lab' })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                      >
                        <option value="teori">Teori</option>
                        <option value="lab">Laboratorium</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Fasilitas Ruangan</label>
                    <input
                      type="text"
                      placeholder="Contoh: 35 PC, AC, Proyektor"
                      value={ruanganForm.fasilitas}
                      onChange={(e) => setRuanganForm({ ...ruanganForm, fasilitas: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                </>
              )}

              {/* Form Kelas */}
              {activeTab === 'kelas' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Mata Kuliah *</label>
                    <select
                      required
                      value={kelasForm.mata_kuliah_id}
                      onChange={(e) => setKelasForm({ ...kelasForm, mata_kuliah_id: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      <option value="">-- Pilih Mata Kuliah --</option>
                      {mkList.map((m) => (
                        <option key={m.id} value={m.id}>{m.kode_mk} - {m.nama_mk} ({m.sks} SKS)</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Dosen Pengampu *</label>
                    <select
                      required
                      value={kelasForm.dosen_id}
                      onChange={(e) => setKelasForm({ ...kelasForm, dosen_id: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      <option value="">-- Pilih Dosen Pengampu --</option>
                      {dosenList.map((d) => (
                        <option key={d.id} value={d.id}>{d.nama} ({d.nomor_induk})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Nama Kelas *</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: IF-3A"
                        value={kelasForm.nama_kelas}
                        onChange={(e) => setKelasForm({ ...kelasForm, nama_kelas: e.target.value.toUpperCase() })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono uppercase"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Semester *</label>
                      <select
                        value={kelasForm.semester}
                        onChange={(e) => setKelasForm({ ...kelasForm, semester: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                      >
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Tahun Ajaran *</label>
                      <input
                        type="text"
                        required
                        value={kelasForm.tahun_ajaran}
                        onChange={(e) => setKelasForm({ ...kelasForm, tahun_ajaran: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Form Jadwal Reguler */}
              {activeTab === 'jadwal' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Kelas & Mata Kuliah *</label>
                    <select
                      required
                      value={jadwalForm.kelas_id}
                      onChange={(e) => setJadwalForm({ ...jadwalForm, kelas_id: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {kelasList.map((k) => (
                        <option key={k.id} value={k.id}>Kelas {k.nama_kelas} - {k.mata_kuliah?.nama_mk}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Ruangan Tetap *</label>
                    <select
                      required
                      value={jadwalForm.ruangan_id}
                      onChange={(e) => setJadwalForm({ ...jadwalForm, ruangan_id: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      <option value="">-- Pilih Ruangan --</option>
                      {ruanganList.map((r) => (
                        <option key={r.id} value={r.id}>{r.kode_ruangan} ({r.jenis}, Kapasitas: {r.kapasitas})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Hari Kuliah *</label>
                      <select
                        value={jadwalForm.hari}
                        onChange={(e) => setJadwalForm({ ...jadwalForm, hari: parseInt(e.target.value, 10) })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                      >
                        {[1, 2, 3, 4, 5, 6].map((h) => (
                          <option key={h} value={h}>{NAMA_HARI[h]}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Jam Mulai *</label>
                      <input
                        type="time"
                        required
                        value={jadwalForm.jam_mulai}
                        onChange={(e) => setJadwalForm({ ...jadwalForm, jam_mulai: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Jam Selesai *</label>
                      <input
                        type="time"
                        required
                        value={jadwalForm.jam_selesai}
                        onChange={(e) => setJadwalForm({ ...jadwalForm, jam_selesai: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Data</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
