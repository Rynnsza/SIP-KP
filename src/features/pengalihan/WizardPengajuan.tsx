import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../../lib/supabase';
import type {
  Kelas,
  JadwalReguler,
  Ruangan,
  ModaKuliah,
  HasilCekKonflik,
  SlotAlternatif,
} from '../../types/database';
import { Stepper } from '../../components/ui/Stepper';
import { ConflictPanel } from './ConflictPanel';
import { SlotMatrix } from './SlotMatrix';
import { useToast } from '../../components/ui/Toast';
import { formatTanggal, formatRentangJam, NAMA_HARI } from '../../lib/waktu';
import {
  ArrowLeft,
  ArrowRight,
  Send,
  Upload,
  Loader2,
  AlertCircle,
} from 'lucide-react';

export const WizardPengajuan: React.FC = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Master options
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [jadwalRegulerList, setJadwalRegulerList] = useState<JadwalReguler[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);

  // Form State
  const [selectedKelasId, setSelectedKelasId] = useState('');
  const [selectedJadwalId, setSelectedJadwalId] = useState('');
  const [tanggalAsli, setTanggalAsli] = useState('');

  const [tanggalPengganti, setTanggalPengganti] = useState('');
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('10:30');
  const [moda, setModa] = useState<ModaKuliah>('luring');

  const [selectedRuanganId, setSelectedRuanganId] = useState('');
  const [alasan, setAlasan] = useState('');
  const [lampiranFile, setLampiranFile] = useState<File | null>(null);

  // Conflict validation state
  const [checkingConflict, setCheckingConflict] = useState(false);
  const [hasilKonflik, setHasilKonflik] = useState<HasilCekKonflik | null>(null);
  const [alternatifSlots, setAlternatifSlots] = useState<SlotAlternatif[]>([]);
  const [searchingAlternatif, setSearchingAlternatif] = useState(false);

  const steps = [
    'Pilih Kelas & Sesi',
    'Waktu & Moda Baru',
    'Ruangan & Validasi',
    'Konfirmasi & Alasan',
  ];

  // 1. Load initial options (Kelas & Ruangan)
  useEffect(() => {
    const userId = profile?.id || user?.id;
    if (!userId) return;

    const loadInitial = async () => {
      try {
        setLoading(true);
        const [kelasRes, ruanganRes] = await Promise.all([
          supabase
            .from('kelas')
            .select('*, mata_kuliah(*)')
            .eq('dosen_id', userId),
          supabase.from('ruangan').select('*').order('kode_ruangan'),
        ]);

        setKelasList((kelasRes.data as Kelas[]) || []);
        setRuanganList((ruanganRes.data as Ruangan[]) || []);
      } catch (err) {
        console.error('Error loading wizard master data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadInitial();
  }, [profile?.id, user?.id]);

  // 2. Load jadwal reguler saat kelas dipilih
  useEffect(() => {
    if (!selectedKelasId) {
      setJadwalRegulerList([]);
      setSelectedJadwalId('');
      return;
    }

    const loadJadwal = async () => {
      const { data } = await supabase
        .from('jadwal_reguler')
        .select('*, ruangan(*)')
        .eq('kelas_id', selectedKelasId);

      const items = (data as JadwalReguler[]) || [];
      setJadwalRegulerList(items);

      if (items.length > 0) {
        setSelectedJadwalId(items[0].id);
        setJamMulai(items[0].jam_mulai.slice(0, 5));
        setJamSelesai(items[0].jam_selesai.slice(0, 5));
        if (items[0].ruangan_id) {
          setSelectedRuanganId(items[0].ruangan_id);
        }
      }
    };

    loadJadwal();
  }, [selectedKelasId]);

  // 3. Validation Engine: cek_konflik via RPC
  const performConflictCheck = useCallback(async () => {
    if (!selectedKelasId || !tanggalPengganti || !jamMulai || !jamSelesai) return;
    if (moda === 'luring' && !selectedRuanganId) return;

    try {
      setCheckingConflict(true);
      const { data, error } = await supabase.rpc('cek_konflik', {
        p_kelas_id: selectedKelasId,
        p_tanggal: tanggalPengganti,
        p_jam_mulai: jamMulai,
        p_jam_selesai: jamSelesai,
        p_moda: moda,
        p_ruangan_id: moda === 'luring' ? selectedRuanganId : null,
      });

      if (!error && data) {
        const result = data as HasilCekKonflik;
        setHasilKonflik(result);

        // Jika bentrok, panggil otomatis Smart Slot Finder
        if (!result.tersedia) {
          fetchAlternativeSlots();
        } else {
          setAlternatifSlots([]);
        }
      }
    } catch (err) {
      console.error('Error during conflict check:', err);
    } finally {
      setCheckingConflict(false);
    }
  }, [selectedKelasId, tanggalPengganti, jamMulai, jamSelesai, moda, selectedRuanganId]);

  // 4. Smart Slot Finder
  const fetchAlternativeSlots = async () => {
    try {
      setSearchingAlternatif(true);
      const [mH, mM] = jamMulai.split(':').map(Number);
      const [sH, sM] = jamSelesai.split(':').map(Number);
      const durasiMenit = (sH * 60 + sM) - (mH * 60 + mM);

      const { data, error } = await supabase.rpc('cari_slot_alternatif', {
        p_kelas_id: selectedKelasId,
        p_tanggal: tanggalPengganti,
        p_durasi_menit: durasiMenit > 0 ? durasiMenit : 150,
        p_hari_ke_depan: 3,
        p_ruangan_id: selectedRuanganId || null,
      });

      if (!error && data?.slot) {
        setAlternatifSlots(data.slot as SlotAlternatif[]);
      }
    } catch (err) {
      console.error('Error finding alternatives:', err);
    } finally {
      setSearchingAlternatif(false);
    }
  };

  // Debounced trigger saat berada di Step 2 (Ruangan & Validasi)
  useEffect(() => {
    if (step === 2) {
      const timer = setTimeout(() => {
        performConflictCheck();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [step, performConflictCheck]);

  // Handle slot recommendation click
  const handleSelectSlot = (slot: SlotAlternatif) => {
    setTanggalPengganti(slot.tanggal);
    setJamMulai(slot.jam_mulai.slice(0, 5));
    setJamSelesai(slot.jam_selesai.slice(0, 5));
    if (slot.ruangan_id) {
      setSelectedRuanganId(slot.ruangan_id);
    }
    setModa(slot.moda);
    toast({
      title: 'Slot Rekomendasi Dipilih',
      description: `Waktu disetel ke ${slot.tanggal} (${slot.jam_mulai} - ${slot.jam_selesai})`,
      variant: 'default',
    });
  };

  // Submit via ajukan_pengalihan
  const handleSubmitPengajuan = async () => {
    if (!alasan.trim()) {
      toast({
        title: 'Alasan Wajib Diisi',
        description: 'Silakan cantumkan alasan akademis pembatalan perkuliahan.',
        variant: 'error',
      });
      return;
    }

    try {
      setSubmitting(true);
      let lampiranPath: string | null = null;

      // Upload lampiran jika ada
      if (lampiranFile && profile?.id) {
        const fileExt = lampiranFile.name.split('.').pop();
        const filePath = `${profile.id}/${Date.now()}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('lampiran-pengalihan')
          .upload(filePath, lampiranFile);

        if (!uploadErr) {
          lampiranPath = filePath;
        }
      }

      const { data, error } = await supabase.rpc('ajukan_pengalihan', {
        p_kelas_id: selectedKelasId,
        p_jadwal_reguler_id: selectedJadwalId,
        p_tanggal_asli: tanggalAsli,
        p_tanggal_pengganti: tanggalPengganti,
        p_jam_mulai: jamMulai,
        p_jam_selesai: jamSelesai,
        p_moda: moda,
        p_ruangan_id: moda === 'luring' ? selectedRuanganId : null,
        p_alasan: alasan.trim(),
        p_lampiran_path: lampiranPath,
      });

      if (error || !data?.ok) {
        toast({
          title: 'Pengajuan Gagal',
          description: error?.message || 'Terjadi bentrok saat penguncian slot.',
          variant: 'error',
        });
        return;
      }

      toast({
        title: 'Pengajuan Berhasil Dikirim!',
        description: 'Temporary Lock 24 jam telah aktif dan notifikasi dikirim ke Admin Prodi.',
        variant: 'success',
      });

      navigate('/dosen/pengajuan');
    } catch {
      toast({
        title: 'Kesalahan Sistem',
        description: 'Gagal mengirim pengajuan. Silakan coba kembali.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedKelas = kelasList.find((k) => k.id === selectedKelasId);
  const selectedRuangan = ruanganList.find((r) => r.id === selectedRuanganId);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center text-xs text-slate-500 animate-pulse">
        Menyiapkan formulir pengajuan...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Breadcrumb & Title */}
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => navigate('/dashboard')}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1.5 mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Dasbor</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900">
            Formulir Pengajuan Kuliah Pengganti
          </h1>
        </div>
      </div>

      {/* Progress Stepper */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <Stepper steps={steps} currentStep={step} onStepClick={(idx) => setStep(idx)} />
      </div>

      {/* Step Content Card */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
        {/* ─── STEP 0: Pilih Kelas & Sesi ───────────────────────────────── */}
        {step === 0 && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 font-display">
                Langkah 1: Tentukan Kelas & Jadwal Asli yang Batal
              </h2>
              <p className="text-xs text-slate-500">
                Pilih mata kuliah yang Anda ampu dan jadwal reguler yang berhalangan hadir.
              </p>
            </div>

            <div className="space-y-4">
              {/* Kelas Selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Mata Kuliah / Kelas <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedKelasId}
                  onChange={(e) => setSelectedKelasId(e.target.value)}
                  className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-medium"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.mata_kuliah?.nama_mk} ({k.mata_kuliah?.kode_mk}) — Kelas {k.nama_kelas}
                    </option>
                  ))}
                </select>

                {kelasList.length === 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Belum Ada Kelas yang Diplotkan</p>
                      <p className="text-amber-700 mt-0.5">
                        Anda belum memiliki kelas yang ditugaskan oleh Program Studi. Silakan koordinasi dengan Admin Prodi untuk penetapan kelas di menu <strong>Data Master</strong>.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Sesi Reguler Selection */}
              {selectedKelasId && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Sesi Jadwal Reguler Mingguan <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {jadwalRegulerList.map((jr) => (
                      <div
                        key={jr.id}
                        onClick={() => setSelectedJadwalId(jr.id)}
                        className={`p-4 rounded-xl border transition-all cursor-pointer space-y-1.5 text-xs ${
                          selectedJadwalId === jr.id
                            ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex justify-between items-center font-bold text-slate-900">
                          <span>Setiap Hari {NAMA_HARI[jr.hari]}</span>
                          <span className="font-mono text-blue-700">
                            {formatRentangJam(jr.jam_mulai, jr.jam_selesai)}
                          </span>
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          Ruang Tetap: {jr.ruangan?.kode_ruangan || '-'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tanggal Asli yang Batal */}
              {selectedJadwalId && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Tanggal Sesi yang Dibatalkan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={tanggalAsli}
                    onChange={(e) => setTanggalAsli(e.target.value)}
                    className="w-full sm:w-1/2 p-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <p className="text-[11px] text-slate-500">
                    Masukkan tanggal spesifik di mana perkuliahan reguler tersebut tidak dapat berjalan.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── STEP 1: Waktu & Moda Baru ───────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 font-display">
                Langkah 2: Rencana Waktu & Moda Kuliah Pengganti
              </h2>
              <p className="text-xs text-slate-500">
                Pilih tanggal pengganti dan jam perkuliahan yang diusulkan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Tanggal Pengganti */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Tanggal Kuliah Pengganti <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={tanggalPengganti}
                  onChange={(e) => setTanggalPengganti(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-medium"
                />
              </div>

              {/* Moda Kuliah */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Moda Perkuliahan <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModa('luring')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      moda === 'luring'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Luring (Tatap Muka)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModa('daring')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      moda === 'daring'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Daring (Online)
                  </button>
                </div>
              </div>

              {/* Jam Mulai */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Jam Mulai <span className="text-red-500">*</span>
                </label>
                <input
                  type="time"
                  value={jamMulai}
                  onChange={(e) => setJamMulai(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 font-mono font-semibold"
                />
              </div>

              {/* Jam Selesai */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Jam Selesai <span className="text-red-500">*</span>
                </label>
                <input
                  type="time"
                  value={jamSelesai}
                  onChange={(e) => setJamSelesai(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 font-mono font-semibold"
                />
              </div>
            </div>

            <div className="p-3.5 bg-blue-50/70 border border-blue-200/60 rounded-xl text-xs text-blue-900 leading-relaxed">
              <strong>Aturan Mobilitas Akademik:</strong> Sistem secara ketat memberlakukan jeda waktu mobilitas sebesar <strong>15 menit</strong> sebelum dan sesudah setiap sesi kuliah.
            </div>
          </div>
        )}

        {/* ─── STEP 2: Ruangan & Validasi ───────────────────────────────── */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 font-display">
                Langkah 3: Pemilihan Ruangan & Deteksi Konflik Otomatis
              </h2>
              <p className="text-xs text-slate-500">
                Pilih ruangan dan periksa status bentrok multi-dimensi (Dosen, Mahasiswa, Ruangan).
              </p>
            </div>

            {/* Ruangan Slot Matrix jika Moda Luring */}
            {moda === 'luring' ? (
              <SlotMatrix
                ruanganList={ruanganList}
                selectedRuanganId={selectedRuanganId}
                onSelectRuangan={(id) => setSelectedRuanganId(id)}
                targetTanggal={tanggalPengganti}
              />
            ) : (
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-900">
                Perkuliahan dipilih secara <strong>Daring (Online)</strong>. Dimensi ruangan dan kapasitas dilewati.
              </div>
            )}

            {/* Diagnostic Conflict Panel */}
            <ConflictPanel
              hasilKonflik={hasilKonflik}
              alternatifSlots={alternatifSlots}
              onSelectSlot={handleSelectSlot}
              onSwitchToDaring={() => {
                setModa('daring');
                setSelectedRuanganId('');
              }}
              loadingCek={checkingConflict}
              loadingAlternatif={searchingAlternatif}
            />
          </div>
        )}

        {/* ─── STEP 3: Konfirmasi & Alasan ──────────────────────────────── */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 font-display">
                Langkah 4: Ringkasan Pengajuan & Keterangan Alasan
              </h2>
              <p className="text-xs text-slate-500">
                Tinjau rincian pengalihan sebelum mengunci ruangan dan mengirim ke Program Studi.
              </p>
            </div>

            {/* Summary Box */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-500 block text-[11px]">Mata Kuliah & Kelas:</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {selectedKelas?.mata_kuliah?.nama_mk} (Kelas {selectedKelas?.nama_kelas})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Sesi yang Digantikan:</span>
                  <span className="font-bold text-slate-800">
                    {tanggalAsli ? formatTanggal(tanggalAsli) : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Waktu Pengganti Baru:</span>
                  <span className="font-bold text-blue-700">
                    {formatTanggal(tanggalPengganti)} ({formatRentangJam(jamMulai, jamSelesai)})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Moda & Lokasi:</span>
                  <span className="font-bold text-slate-900">
                    {moda === 'daring' ? 'Online / Daring' : selectedRuangan?.kode_ruangan || '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* Input Alasan */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Alasan Pengalihan / Berhalangan <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Contoh: Menghadiri tugas dinas konferensi nasional di Surabaya / Sakit..."
                className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {/* Upload Lampiran Opsional */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Lampiran Surat Tugas / Bukti Pendukung (Opsional, PDF/JPG/PNG ≤ 5MB)
              </label>
              <div className="flex items-center gap-3">
                <label className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm">
                  <Upload className="w-4 h-4 text-slate-500" />
                  <span>{lampiranFile ? lampiranFile.name : 'Pilih File'}</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setLampiranFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                {lampiranFile && (
                  <button
                    type="button"
                    onClick={() => setLampiranFile(null)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Wizard Navigation Buttons */}
        <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => s - 1)}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                // Validation before advancing
                if (step === 0 && (!selectedKelasId || !selectedJadwalId || !tanggalAsli)) {
                  toast({
                    title: 'Formulir Belum Lengkap',
                    description: 'Pilih kelas, jadwal reguler, dan tanggal asli yang batal.',
                    variant: 'warning',
                  });
                  return;
                }
                if (step === 1 && (!tanggalPengganti || !jamMulai || !jamSelesai)) {
                  toast({
                    title: 'Formulir Belum Lengkap',
                    description: 'Tentukan tanggal pengganti serta jam pelaksanaan.',
                    variant: 'warning',
                  });
                  return;
                }
                if (step === 2 && moda === 'luring' && !selectedRuanganId) {
                  toast({
                    title: 'Pilih Ruangan',
                    description: 'Silakan pilih ruangan untuk moda perkuliahan luring.',
                    variant: 'warning',
                  });
                  return;
                }
                if (step === 2 && hasilKonflik && !hasilKonflik.tersedia) {
                  toast({
                    title: 'Masih Terjadi Bentrok',
                    description: 'Pilih slot rekomendasi yang bebas bentrok atau alihkan ke moda daring.',
                    variant: 'error',
                  });
                  return;
                }
                setStep((s) => s + 1);
              }}
              className="px-5 py-2.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <span>Lanjutkan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitPengajuan}
              className="px-6 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunci Slot...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim & Kunci Slot 24 Jam</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
