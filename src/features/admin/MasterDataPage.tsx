import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { MataKuliah, Ruangan, Kelas, JadwalReguler, Profile } from '../../types/database';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { CsvImportDialog } from '../../components/ui/CsvImportDialog';
import { useToast } from '../../components/ui/Toast';
import { NAMA_HARI, formatRentangJam, apakahBentrok } from '../../lib/waktu';
import {
  Database,
  BookOpen,
  Building,
  GraduationCap,
  Calendar,
  Upload,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Send,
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

  // Manual Add / Edit Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [mkForm, setMkForm] = useState({
    kode_mk: '',
    nama_mk: '',
    kategori: 'Wajib',
    akademik: '2026/2027',
    semester: '1',
    sks: 3,
  });
  const [ruanganForm, setRuanganForm] = useState({
    kode_ruangan: '',
    kapasitas: 35,
    jenis: 'teori' as 'teori' | 'lab',
    fasilitas: '',
  });
  const [kelasForm, setKelasForm] = useState({
    mata_kuliah_id: '',
    dosen_id: '',
    nama_kelas: 'B',
    tahun_ajaran: '2026/2027',
    semester: 'Ganjil',
    telegram_chat_id: '',
  });
  const [jadwalForm, setJadwalForm] = useState({
    kelas_id: '',
    ruangan_id: '',
    hari: 6, // 6 = Sabtu (Hari Awal Perkuliahan UNUJA)
    jam_mulai: '07:30',
    jam_selesai: '10:00',
  });

  const loadData = useCallback(async () => {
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
          supabase.from('jadwal_reguler').select('*, kelas(*, mata_kuliah(*)), ruangan(*)'),
          supabase.from('kelas').select('*, mata_kuliah(*)').order('nama_kelas'),
          supabase.from('ruangan').select('*').order('kode_ruangan'),
        ]);

        // Urutan hari perkuliahan UNUJA: Sabtu (6), Minggu (7), Senin (1), Selasa (2), Rabu (3)
        const dayOrder: Record<number, number> = {
          6: 1, // Sabtu
          7: 2, // Minggu
          1: 3, // Senin
          2: 4, // Selasa
          3: 5, // Rabu
          4: 6, // Kamis
          5: 7, // Jumat
        };

        const sortedJadwal = ((jadwalRes.data as JadwalReguler[]) || []).sort((a, b) => {
          const diff = (dayOrder[a.hari] || 99) - (dayOrder[b.hari] || 99);
          if (diff !== 0) return diff;
          return (a.jam_mulai || '').localeCompare(b.jam_mulai || '');
        });

        setJadwalList(sortedJadwal);
        setKelasList((kelasRes.data as Kelas[]) || []);
        setRuanganList(ruanganRes.data || []);
      }
    } catch (err) {
      console.error('Error fetching master data:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      try {
        if (activeTab === 'mk') {
          const { data } = await supabase.from('mata_kuliah').select('*').order('kode_mk');
          if (isMounted) setMkList(data || []);
        } else if (activeTab === 'ruangan') {
          const { data } = await supabase.from('ruangan').select('*').order('kode_ruangan');
          if (isMounted) setRuanganList(data || []);
        } else if (activeTab === 'kelas') {
          const [kelasRes, mkRes, dosenRes] = await Promise.all([
            supabase.from('kelas').select('*, mata_kuliah(*), dosen:profiles(*)').order('nama_kelas'),
            supabase.from('mata_kuliah').select('*').order('nama_mk'),
            supabase.from('profiles').select('*').eq('role', 'dosen').order('nama'),
          ]);
          if (isMounted) {
            setKelasList((kelasRes.data as Kelas[]) || []);
            setMkList(mkRes.data || []);
            setDosenList(dosenRes.data || []);
          }
        } else if (activeTab === 'jadwal') {
          const [jadwalRes, kelasRes, ruanganRes] = await Promise.all([
            supabase.from('jadwal_reguler').select('*, kelas(*, mata_kuliah(*)), ruangan(*)'),
            supabase.from('kelas').select('*, mata_kuliah(*)').order('nama_kelas'),
            supabase.from('ruangan').select('*').order('kode_ruangan'),
          ]);

          const dayOrder: Record<number, number> = {
            6: 1,
            7: 2,
            1: 3,
            2: 4,
            3: 5,
            4: 6,
            5: 7,
          };

          const sortedJadwal = ((jadwalRes.data as JadwalReguler[]) || []).sort((a, b) => {
            const diff = (dayOrder[a.hari] || 99) - (dayOrder[b.hari] || 99);
            if (diff !== 0) return diff;
            return (a.jam_mulai || '').localeCompare(b.jam_mulai || '');
          });

          if (isMounted) {
            setJadwalList(sortedJadwal);
            setKelasList((kelasRes.data as Kelas[]) || []);
            setRuanganList(ruanganRes.data || []);
          }
        }
      } catch (err) {
        console.error('Error fetching master data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    run();
    return () => {
      isMounted = false;
    };
  }, [activeTab]);

  const resetForms = () => {
    setMkForm({
      kode_mk: '',
      nama_mk: '',
      kategori: 'Wajib',
      akademik: '2026/2027',
      semester: '1',
      sks: 3,
    });
    setRuanganForm({ kode_ruangan: '', kapasitas: 35, jenis: 'teori', fasilitas: '' });
    setKelasForm({
      mata_kuliah_id: '',
      dosen_id: '',
      nama_kelas: 'B',
      tahun_ajaran: '2026/2027',
      semester: 'Ganjil',
      telegram_chat_id: '',
    });
    setJadwalForm({
      kelas_id: '',
      ruangan_id: '',
      hari: 6,
      jam_mulai: '07:30',
      jam_selesai: '10:00',
    });
  };

  const openAddModal = () => {
    setEditingId(null);
    resetForms();
    setIsAddModalOpen(true);
  };

  const closeModal = () => {
    setIsAddModalOpen(false);
    setEditingId(null);
  };

  const handleEditMk = (mk: MataKuliah) => {
    setEditingId(mk.id);
    setMkForm({
      kode_mk: mk.kode_mk,
      nama_mk: mk.nama_mk,
      kategori: mk.kategori || 'Wajib',
      akademik: mk.akademik || '2026/2027',
      semester: String(mk.semester || '1'),
      sks: mk.sks,
    });
    setIsAddModalOpen(true);
  };

  const handleEditRuangan = (r: Ruangan) => {
    setEditingId(r.id);
    setRuanganForm({
      kode_ruangan: r.kode_ruangan,
      kapasitas: r.kapasitas,
      jenis: r.jenis,
      fasilitas: r.fasilitas || '',
    });
    setIsAddModalOpen(true);
  };

  const handleEditKelas = (k: Kelas) => {
    setEditingId(k.id);
    setKelasForm({
      mata_kuliah_id: k.mata_kuliah_id,
      dosen_id: k.dosen_id,
      nama_kelas: k.nama_kelas,
      tahun_ajaran: k.tahun_ajaran,
      semester: k.semester,
      telegram_chat_id: k.telegram_chat_id || '',
    });
    setIsAddModalOpen(true);
  };

  const handleEditJadwal = (j: JadwalReguler) => {
    setEditingId(j.id);
    setJadwalForm({
      kelas_id: j.kelas_id,
      ruangan_id: j.ruangan_id,
      hari: j.hari,
      jam_mulai: (j.jam_mulai || '07:30').slice(0, 5),
      jam_selesai: (j.jam_selesai || '10:00').slice(0, 5),
    });
    setIsAddModalOpen(true);
  };

  // Handle Manual Add / Edit
  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = editingId !== null;
    try {
      setSubmitting(true);

      if (activeTab === 'mk') {
        if (!mkForm.kode_mk || !mkForm.nama_mk) {
          toast({ title: 'Gagal', description: 'Kode dan Nama MK wajib diisi', variant: 'error' });
          return;
        }
        const { error } = isEdit
          ? await supabase.from('mata_kuliah').update(mkForm).eq('id', editingId)
          : await supabase.from('mata_kuliah').insert([mkForm]);
        if (error) throw error;
      } else if (activeTab === 'ruangan') {
        if (!ruanganForm.kode_ruangan) {
          toast({ title: 'Gagal', description: 'Kode / Nama ruangan wajib diisi', variant: 'error' });
          return;
        }
        const { error } = isEdit
          ? await supabase.from('ruangan').update(ruanganForm).eq('id', editingId)
          : await supabase.from('ruangan').insert([ruanganForm]);
        if (error) throw error;
      } else if (activeTab === 'kelas') {
        if (!kelasForm.mata_kuliah_id || !kelasForm.dosen_id || !kelasForm.nama_kelas) {
          toast({ title: 'Gagal', description: 'Pilih MK, Dosen, dan Nama Kelas', variant: 'error' });
          return;
        }
        const kelasPayload = {
          mata_kuliah_id: kelasForm.mata_kuliah_id,
          dosen_id: kelasForm.dosen_id,
          nama_kelas: kelasForm.nama_kelas,
          tahun_ajaran: kelasForm.tahun_ajaran,
          semester: kelasForm.semester,
          telegram_chat_id: normalizeTelegramChatId(kelasForm.telegram_chat_id),
        };
        const { error } = isEdit
          ? await supabase.from('kelas').update(kelasPayload).eq('id', editingId)
          : await supabase.from('kelas').insert([kelasPayload]);
        if (error) throw error;
      } else if (activeTab === 'jadwal') {
        if (!jadwalForm.kelas_id || !jadwalForm.ruangan_id) {
          toast({ title: 'Gagal', description: 'Pilih Kelas dan Ruangan', variant: 'error' });
          return;
        }
        if (jadwalForm.jam_selesai <= jadwalForm.jam_mulai) {
          toast({
            title: 'Jam Tidak Valid',
            description: 'Jam selesai harus lebih besar dari jam mulai.',
            variant: 'error',
          });
          return;
        }

        // Cek bentrok jadwal reguler (ruangan / dosen yang sama pada hari yang sama, buffer 15 menit)
        const targetKelas = kelasList.find((k) => k.id === jadwalForm.kelas_id);
        const bentrok = jadwalList.find((item) => {
          if (isEdit && item.id === editingId) return false;
          if (item.hari !== jadwalForm.hari) return false;
          const overlap = apakahBentrok(
            jadwalForm.jam_mulai,
            jadwalForm.jam_selesai,
            item.jam_mulai,
            item.jam_selesai,
          );
          if (!overlap) return false;
          const sameRoom = item.ruangan_id === jadwalForm.ruangan_id;
          const sameDosen =
            Boolean(targetKelas?.dosen_id) &&
            item.kelas?.dosen_id === targetKelas?.dosen_id &&
            item.kelas_id !== jadwalForm.kelas_id;
          return sameRoom || sameDosen;
        });

        if (bentrok) {
          const alasan =
            bentrok.ruangan_id === jadwalForm.ruangan_id
              ? `Ruangan sudah dipakai oleh ${bentrok.kelas?.mata_kuliah?.nama_mk || 'kelas lain'} (${formatRentangJam(bentrok.jam_mulai, bentrok.jam_selesai)})`
              : `Dosen pengampu sudah mengajar ${bentrok.kelas?.mata_kuliah?.nama_mk || 'kelas lain'} (${formatRentangJam(bentrok.jam_mulai, bentrok.jam_selesai)})`;
          toast({
            title: 'Jadwal Reguler Bentrok',
            description: `${alasan} pada hari ${NAMA_HARI[bentrok.hari]} (termasuk jeda 15 menit).`,
            variant: 'error',
          });
          return;
        }

        const { error } = isEdit
          ? await supabase.from('jadwal_reguler').update(jadwalForm).eq('id', editingId)
          : await supabase.from('jadwal_reguler').insert([jadwalForm]);
        if (error) throw error;
      }

      toast({
        title: isEdit ? 'Berhasil Diperbarui' : 'Berhasil Ditambahkan',
        description: isEdit
          ? 'Perubahan data berhasil disimpan ke sistem.'
          : 'Data baru berhasil tersimpan ke sistem.',
        variant: 'success',
      });
      resetForms();
      closeModal();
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

  // Handle CSV / Excel Import
  const handleCsvImport = async (rows: Record<string, string>[]) => {
    try {
      if (activeTab === 'mk') {
        const insertPayload = rows.map((r) => ({
          kode_mk: (r['Kode Matkul'] || r.kode_mk || r.kode_matkul || '').trim(),
          nama_mk: (r['Nama Matkul'] || r.nama_mk || r.nama_matkul || '').trim(),
          kategori: (r['Kategori'] || r.kategori || 'Wajib').trim(),
          akademik: (r['Akademik'] || r.akademik || '2026/2027').trim(),
          semester: (r['Semester'] || r.semester || '1').trim(),
          sks: parseInt(r['SKS'] || r.sks || '3', 10) || 3,
        }));
        const { error } = await supabase.from('mata_kuliah').insert(insertPayload);
        if (error) throw error;
      } else if (activeTab === 'ruangan') {
        const insertPayload = rows.map((r) => {
          const rawJenis = (r['Jenis'] || r.jenis || 'teori').toLowerCase();
          const isLab = rawJenis.includes('lab');
          return {
            kode_ruangan: (r['Kode Ruangan'] || r.kode_ruangan || r.kode || '').trim(),
            kapasitas: parseInt(r['Kapasitas'] || r.kapasitas || '35', 10) || 35,
            jenis: (isLab ? 'lab' : 'teori') as 'lab' | 'teori',
            fasilitas: (r['Fasilitas'] || r.fasilitas || '').trim() || null,
          };
        });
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

  // Columns for Mata Kuliah (Kode Matkul, Nama Matkul, Kategori, Akademik, Semester, SKS)
  const mkColumns: Column<MataKuliah>[] = [
    {
      key: 'kode_mk',
      header: 'Kode Matkul',
      sortable: true,
      className: 'font-mono font-bold text-blue-700',
    },
    {
      key: 'nama_mk',
      header: 'Nama Matkul',
      sortable: true,
      className: 'font-semibold text-slate-900',
    },
    {
      key: 'kategori',
      header: 'Kategori',
      sortable: true,
      render: (i) => (
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
            i.kategori === 'Pilihan'
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : 'bg-blue-100 text-blue-800 border border-blue-200'
          }`}
        >
          {i.kategori || 'Wajib'}
        </span>
      ),
    },
    {
      key: 'akademik',
      header: 'Akademik',
      sortable: true,
      render: (i) => (
        <span className="font-mono text-xs text-slate-600">{i.akademik || '2026/2027'}</span>
      ),
    },
    {
      key: 'semester',
      header: 'Semester',
      sortable: true,
      render: (i) => (
        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
          Semester {i.semester || 1}
        </span>
      ),
    },
    {
      key: 'sks',
      header: 'SKS',
      sortable: true,
      render: (i) => (
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200">
          {i.sks} SKS
        </span>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleEditMk(i)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            title="Edit Mata Kuliah"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete('mata_kuliah', i.id, i.nama_mk)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Hapus Mata Kuliah"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleEditRuangan(i)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            title="Edit Ruangan"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete('ruangan', i.id, i.kode_ruangan)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Hapus Ruangan"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  // Ekstrak Chat ID jika admin menempel URL Telegram Web (mis. https://web.telegram.org/a/#-100...)
  const normalizeTelegramChatId = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/#(-?\d+)$/);
    if (match) return match[1];
    return trimmed;
  };

  // Update ID Grup Telegram kelas (opsional)
  const handleUpdateTelegram = async (kelas: Kelas) => {
    const input = window.prompt(
      `Masukkan ID Grup Telegram untuk Kelas ${kelas.nama_kelas} (${kelas.mata_kuliah?.nama_mk || ''}).\nBisa berupa -100xxxxxxxxxx atau URL grup Telegram Web.\nKosongkan untuk menonaktifkan:`,
      kelas.telegram_chat_id || '',
    );
    if (input === null) return;

    try {
      const chatId = normalizeTelegramChatId(input);
      const { error } = await supabase
        .from('kelas')
        .update({ telegram_chat_id: chatId })
        .eq('id', kelas.id);
      if (error) throw error;
      toast({
        title: 'Telegram Diperbarui',
        description: chatId
          ? `Notifikasi grup Telegram disetel ke ${chatId}.`
          : 'Notifikasi grup Telegram untuk kelas ini dinonaktifkan.',
        variant: 'success',
      });
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui ID Telegram';
      toast({ title: 'Gagal Memperbarui', description: msg, variant: 'error' });
    }
  };

  // Columns for Kelas
  const kelasColumns: Column<Kelas>[] = [
    { key: 'nama_kelas', header: 'Kelas', sortable: true, className: 'font-bold font-mono text-blue-700' },
    { key: 'mata_kuliah', header: 'Mata Kuliah', render: (i) => i.mata_kuliah?.nama_mk },
    { key: 'dosen', header: 'Dosen Pengampu', render: (i) => i.dosen?.nama },
    { key: 'periode', header: 'Tahun / Semester', render: (i) => `${i.semester} ${i.tahun_ajaran}` },
    {
      key: 'telegram',
      header: 'Telegram Grup',
      render: (i) =>
        i.telegram_chat_id ? (
          <span className="font-mono text-[11px] text-blue-700">{i.telegram_chat_id}</span>
        ) : (
          <span className="text-[11px] text-slate-400">Belum disetel</span>
        ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (i) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleEditKelas(i)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            title="Edit Kelas"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleUpdateTelegram(i)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            title="Atur ID Grup Telegram (Opsional)"
          >
            <Send className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete('kelas', i.id, `Kelas ${i.nama_kelas} (${i.mata_kuliah?.nama_mk})`)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Hapus Kelas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleEditJadwal(i)}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            title="Edit Jadwal Reguler"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete('jadwal_reguler', i.id, `Jadwal ${i.kelas?.mata_kuliah?.nama_mk} (${NAMA_HARI[i.hari]})`)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Hapus Jadwal"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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

  const getEditModalTitle = () => {
    switch (activeTab) {
      case 'mk':
        return 'Edit Mata Kuliah';
      case 'ruangan':
        return 'Edit Ruangan';
      case 'kelas':
        return 'Edit Kelas Perkuliahan';
      case 'jadwal':
        return 'Edit Jadwal Reguler';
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
            onClick={openAddModal}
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

      {/* Modal Tambah / Edit Data Manual */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl z-10 overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-150 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 font-display">
                {editingId ? getEditModalTitle() : getAddButtonTitle()}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualAdd} className="p-6 space-y-4">
              {/* Form MK (Kode Matkul, Nama Matkul, Kategori, Akademik, Semester, SKS) */}
              {activeTab === 'mk' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Kode Matkul *</label>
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
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Kategori *</label>
                      <select
                        value={mkForm.kategori}
                        onChange={(e) => setMkForm({ ...mkForm, kategori: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white font-medium"
                      >
                        <option value="Wajib">Wajib</option>
                        <option value="Pilihan">Pilihan</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">Nama Matkul *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Pemrograman Web Lanjut"
                      value={mkForm.nama_mk}
                      onChange={(e) => setMkForm({ ...mkForm, nama_mk: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Akademik *</label>
                      <input
                        type="text"
                        required
                        placeholder="2026/2027"
                        value={mkForm.akademik}
                        onChange={(e) => setMkForm({ ...mkForm, akademik: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">Semester *</label>
                      <select
                        value={mkForm.semester}
                        onChange={(e) => setMkForm({ ...mkForm, semester: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={String(s)}>Semester {s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase">SKS *</label>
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
                      list="ruangan-presets"
                      placeholder="Contoh: D1.Lab. Pemrograman 01"
                      value={ruanganForm.kode_ruangan}
                      onChange={(e) => setRuanganForm({ ...ruanganForm, kode_ruangan: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium"
                    />
                    <datalist id="ruangan-presets">
                      <option value="D1.Lab. Pemrograman 01" />
                      <option value="D1.Lab. Pemrograman 02" />
                      <option value="D1.Lab. Pemrograman 03" />
                      <option value="D2.Lab. Arsitektur Enterprise" />
                      <option value="D2.Lab. AR/VR" />
                      <option value="D2.Lab. Jaringan" />
                      <option value="D2.01" />
                      <option value="D2.02" />
                      <option value="D2.03" />
                      <option value="D3.01" />
                      <option value="D3.02" />
                      <option value="D3.03" />
                    </datalist>
                    <p className="text-[11px] text-slate-500">
                      Pilihan resmi: D2.Lab. Arsitektur Enterprise, D2.Lab. AR/VR, D2.Lab. Jaringan, D2.01, D2.02, D2.03, D3.01, D3.02, D3.03, D1.Lab. Pemrograman 01 - 03.
                    </p>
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
                      <select
                        value={kelasForm.nama_kelas}
                        onChange={(e) => setKelasForm({ ...kelasForm, nama_kelas: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white font-bold"
                      >
                        {['B', 'C', 'D', 'E', 'F'].map((k) => (
                          <option key={k} value={k}>Kelas {k}</option>
                        ))}
                      </select>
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
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase">
                      ID Grup Telegram (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: -1001234567890"
                      value={kelasForm.telegram_chat_id}
                      onChange={(e) => setKelasForm({ ...kelasForm, telegram_chat_id: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono"
                    />
                    <p className="text-[10px] text-slate-400">
                      Jika diisi, pengalihan/pembatalan jadwal yang disetujui otomatis dikirim ke grup kelas tersebut.
                    </p>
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
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm bg-white font-medium"
                      >
                        {[6, 7, 1, 2, 3].map((h) => (
                          <option key={h} value={h}>
                            {NAMA_HARI[h]} {h === 6 ? '(Awal Pekan)' : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400">Jadwal resmi: Sabtu, Minggu, Senin, Selasa, Rabu</p>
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
                  onClick={closeModal}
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
                  <span>{editingId ? 'Simpan Perubahan' : 'Simpan Data'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV / Excel Import Modal */}
      {csvOpen && (
        <CsvImportDialog
          open={csvOpen}
          onClose={() => setCsvOpen(false)}
          onImport={handleCsvImport}
          title={`Impor Data ${activeTab === 'mk' ? 'Mata Kuliah' : 'Ruangan'} (Excel / CSV)`}
          templateFileName={activeTab === 'mk' ? 'template_mata_kuliah.csv' : 'template_ruangan.csv'}
          columns={
            activeTab === 'mk'
              ? [
                  { key: 'Kode Matkul', label: 'Kode Matkul', required: true },
                  { key: 'Nama Matkul', label: 'Nama Matkul', required: true },
                  { key: 'Kategori', label: 'Kategori', required: true },
                  { key: 'Akademik', label: 'Akademik', required: true },
                  { key: 'Semester', label: 'Semester', required: true },
                  { key: 'SKS', label: 'SKS', required: true },
                ]
              : [
                  { key: 'Kode Ruangan', label: 'Kode Ruangan', required: true },
                  { key: 'Kapasitas', label: 'Kapasitas (Kursi)', required: true },
                  { key: 'Jenis', label: 'Jenis (teori/lab)', required: true },
                  { key: 'Fasilitas', label: 'Fasilitas Ruangan', required: false },
                ]
          }
          sampleRows={
            activeTab === 'mk'
              ? [
                  ['TIF-101', 'Algoritma & Pemrograman Dasar', 'Wajib', '2026/2027', '1', '3'],
                  ['TIF-102', 'Struktur Data & Algoritma', 'Wajib', '2026/2027', '2', '3'],
                  ['TIF-201', 'Pemrograman Web Lanjut', 'Wajib', '2026/2027', '3', '3'],
                  ['TIF-202', 'Basis Data Terdistribusi', 'Wajib', '2026/2027', '3', '3'],
                  ['TIF-301', 'Kecerdasan Buatan', 'Wajib', '2026/2027', '5', '3'],
                  ['TIF-302', 'Jaringan Komputer & Keamanan Siber', 'Wajib', '2026/2027', '5', '3'],
                  ['TIF-401', 'Rekayasa Perangkat Lunak', 'Wajib', '2026/2027', '7', '3'],
                  ['TIF-402', 'Pengolahan Citra Digital', 'Pilihan', '2026/2027', '7', '3'],
                ]
              : [
                  ['D1.Lab. Pemrograman 01', '35', 'lab', '35 PC Core i7, LAN Gigabyte, AC, Proyektor'],
                  ['D1.Lab. Pemrograman 02', '35', 'lab', '35 PC Core i7, LAN Gigabyte, AC, Proyektor'],
                  ['D1.Lab. Pemrograman 03', '35', 'lab', '35 PC Core i7, GPU RTX 3060, AC, Proyektor'],
                  ['D2.Lab. Arsitektur Enterprise', '30', 'lab', '30 PC High Spec, Smartboard, AC, Proyektor'],
                  ['D2.Lab. AR/VR', '25', 'lab', '25 PC High-End GPU, VR Headsets, AC, Proyektor'],
                  ['D2.Lab. Jaringan', '30', 'lab', '30 PC, Rack Server, Mikrotik/Cisco Switch, AC'],
                  ['D2.01', '40', 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'],
                  ['D2.02', '40', 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'],
                  ['D2.03', '35', 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi'],
                  ['D3.01', '40', 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'],
                  ['D3.02', '40', 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'],
                  ['D3.03', '35', 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi'],
                ]
          }
        />
      )}
    </div>
  );
};
