/* ═══════════════════════════════════════════════════════
   SIP-KP Database Types
   Generated from schema — update when schema changes
   ═══════════════════════════════════════════════════════ */

// ─── Enums ──────────────────────────────────────────────
export type UserRole = "admin_prodi" | "dosen" | "mahasiswa";
export type JenisRuangan = "teori" | "lab";
export type ModaKuliah = "luring" | "daring";
export type JenisSesi = "utama" | "alternatif";
export type PenyelesaianTanpaSesi = "dispensasi" | "daring" | "sesi_manual";
export type StatusPengalihan =
  "menunggu" | "disetujui" | "ditolak" | "dibatalkan" | "kedaluwarsa";

// ─── Tables ─────────────────────────────────────────────
export interface Profile {
  id: string;
  nomor_induk: string;
  nama: string;
  email: string;
  role: UserRole;
  aktif: boolean;
  created_at: string;
}

export interface MataKuliah {
  id: string;
  kode_mk: string;
  nama_mk: string;
  kategori?: string;
  akademik?: string;
  semester?: string;
  sks: number;
  created_at: string;
}

export interface Ruangan {
  id: string;
  kode_ruangan: string;
  kapasitas: number;
  jenis: JenisRuangan;
  fasilitas: string | null;
  created_at: string;
}

export interface Kelas {
  id: string;
  mata_kuliah_id: string;
  dosen_id: string;
  nama_kelas: string;
  tahun_ajaran: string;
  semester: string;
  telegram_chat_id?: string | null;
  created_at: string;
  // Joined fields
  mata_kuliah?: MataKuliah;
  dosen?: Profile;
}

export interface PesertaKelas {
  id: string;
  kelas_id: string;
  mahasiswa_id: string;
  created_at: string;
  // Joined
  mahasiswa?: Profile;
  kelas?: Kelas;
}

export interface JadwalReguler {
  id: string;
  kelas_id: string;
  ruangan_id: string;
  hari: number; // 1 = Senin, 7 = Minggu (ISO)
  jam_mulai: string; // HH:mm:ss
  jam_selesai: string;
  created_at: string;
  // Joined
  kelas?: Kelas;
  ruangan?: Ruangan;
}

export interface PengalihanJadwal {
  id: string;
  kelas_id: string;
  jadwal_reguler_id: string;
  ruangan_id: string | null;
  dibuat_oleh: string;
  diverifikasi_oleh: string | null;
  moda: ModaKuliah;
  tanggal_asli: string; // YYYY-MM-DD
  tanggal_pengganti: string;
  jam_mulai: string;
  jam_selesai: string;
  alasan: string;
  lampiran_path: string | null;
  status: StatusPengalihan;
  locked_until: string | null;
  catatan_prodi: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  kelas?: Kelas;
  jadwal_reguler?: JadwalReguler;
  ruangan?: Ruangan;
  pembuat?: Profile;
  verifikator?: Profile;
  sesi_pengalihan?: SesiPengalihan[];
  pengalihan_tanpa_sesi?: PengalihanTanpaSesi[];
}

export interface AlasanBentrokItem {
  nama_mk: string;
  rentang: string;
}

export interface SesiPengalihan {
  id: string;
  pengalihan_id: string;
  jenis: JenisSesi;
  kelompok_ke: number;
  dosen_id: string;
  ruangan_id: string | null;
  moda: ModaKuliah;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  aktif: boolean;
  created_at: string;
  ruangan?: Ruangan;
  peserta_sesi_alternatif?: { mahasiswa_id: string }[];
}

export interface PengalihanTanpaSesi {
  pengalihan_id: string;
  mahasiswa_id: string;
  alasan_bentrok: AlasanBentrokItem[];
  penyelesaian: PenyelesaianTanpaSesi | null;
  diputuskan_oleh: string | null;
  mahasiswa?: Profile;
}

export interface BlokirRuangan {
  id: string;
  ruangan_id: string;
  rentang: string; // tsrange
  keterangan: string | null;
  created_at: string;
  // Joined
  ruangan?: Ruangan;
}

export interface Notifikasi {
  id: string;
  user_id: string;
  judul: string;
  pesan: string;
  jenis: string;
  ref_id: string | null;
  dibaca: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  aktor_id: string;
  aksi: string;
  entitas: string;
  entitas_id: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
  // Joined
  aktor?: Profile;
}

// ─── RPC Return Types ───────────────────────────────────
export interface KonflikItem {
  jenis: "dosen" | "mahasiswa" | "ruangan" | "kapasitas" | "validasi" | "duplikat" | "belum_terakomodasi";
  pihak: string;
  rentang: string;
  jumlah: number;
}

export interface MahasiswaBentrokItem {
  mahasiswa_id: string;
  nama: string;
  alasan: AlasanBentrokItem[];
}

export interface HasilCekKonflik {
  tersedia: boolean;
  konflik: KonflikItem[];
  mahasiswa_bentrok?: MahasiswaBentrokItem[];
  jumlah_bentrok?: number;
  total_peserta?: number;
}

export interface SlotAlternatif {
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan_id: string | null;
  ruangan_kode?: string;
  moda: ModaKuliah;
  jumlah_bentrok?: number;
  total_peserta?: number;
}

export interface RencanaSesiAlternatifItem {
  kelompok_ke: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan_id: string | null;
  ruangan_kode?: string | null;
  moda: ModaKuliah;
  jumlah: number;
  mahasiswa_ids: string[];
}

export interface OpsiDaringAlternatifItem {
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  moda: "daring";
  jumlah: number;
}

export interface HasilRencanaSesiAlternatif {
  mahasiswa_bentrok: MahasiswaBentrokItem[];
  rencana: RencanaSesiAlternatifItem[];
  belum_terakomodasi: MahasiswaBentrokItem[];
  opsi_daring?: OpsiDaringAlternatifItem[];
}

export interface HasilSlotAlternatif {
  slot: SlotAlternatif[];
}

export interface HasilAjukanPengalihan {
  ok: boolean;
  id?: string;
  locked_until?: string;
  sesi_alternatif_count?: number;
  belum_terakomodasi_count?: number;
  konflik?: KonflikItem[];
}

export interface HasilPutusanPengalihan {
  ok: boolean;
  pesan?: string;
  konflik?: KonflikItem[];
}

export interface JadwalSayaItem {
  id: string;
  jenis: "reguler" | "pengganti" | "dialihkan";
  jenis_sesi?: JenisSesi;
  kelompok_ke?: number;
  tanggal: string;
  hari: number;
  jam_mulai: string;
  jam_selesai: string;
  mata_kuliah: string;
  kode_mk: string;
  nama_kelas: string;
  ruangan: string | null;
  moda: ModaKuliah;
  status?: StatusPengalihan;
  menggantikan_tanggal?: string;
}

export interface HeatmapItem {
  hari: number;
  jam: number;
  jumlah: number;
}

// ─── Form Types ─────────────────────────────────────────
export interface LoginForm {
  nomor_induk: string;
  password: string;
  ingat_saya: boolean;
}

export interface PengajuanForm {
  kelas_id: string;
  jadwal_reguler_id: string;
  tanggal_asli: string;
  tanggal_pengganti: string;
  jam_mulai: string;
  jam_selesai: string;
  moda: ModaKuliah;
  ruangan_id?: string;
  alasan: string;
  lampiran?: File;
}
