-- ============================================================================
-- Migration 00001: SIP-KP Database Schema
-- Sistem Informasi Pengalihan Jadwal Kuliah & Praktikum
-- ============================================================================
-- This migration creates all tables, enums, constraints, indexes, and
-- generated columns needed by SIP-KP.
-- ============================================================================

-- --------------------------------------------------------------------------
-- 0. Extensions
-- --------------------------------------------------------------------------
create extension if not exists btree_gist;

-- --------------------------------------------------------------------------
-- 1. Custom ENUM types
-- --------------------------------------------------------------------------

-- Peran pengguna dalam sistem
create type public.user_role as enum ('admin_prodi', 'dosen', 'mahasiswa');

-- Jenis ruangan perkuliahan
create type public.jenis_ruangan as enum ('teori', 'lab');

-- Moda pelaksanaan kuliah
create type public.moda_kuliah as enum ('luring', 'daring');

-- Status alur persetujuan pengalihan jadwal
create type public.status_pengalihan as enum (
  'menunggu',    -- baru diajukan, menunggu verifikasi admin
  'disetujui',   -- disetujui oleh admin prodi
  'ditolak',     -- ditolak oleh admin prodi
  'dibatalkan',  -- dibatalkan oleh dosen atau admin
  'kedaluwarsa'  -- lock habis masa berlaku (auto oleh pg_cron)
);

-- --------------------------------------------------------------------------
-- 2. Tables
-- --------------------------------------------------------------------------

-- 2.1 profiles — extends auth.users with application-specific data
create table public.profiles (
  id          uuid        primary key references auth.users(id) on delete cascade,
  nomor_induk text        not null unique,          -- NIM / NIDN / ID admin
  nama        text        not null,
  email       text        not null,
  role        user_role   not null,
  aktif       boolean     not null default true,    -- soft-delete / deactivation flag
  created_at  timestamptz not null default now()
);
comment on table  public.profiles is 'Profil pengguna yang terhubung 1-1 ke auth.users';
comment on column public.profiles.nomor_induk is 'NIM untuk mahasiswa, NIDN untuk dosen, kode unik untuk admin';

-- 2.2 mata_kuliah — master data mata kuliah
create table public.mata_kuliah (
  id         uuid     primary key default gen_random_uuid(),
  kode_mk    text     not null unique,
  nama_mk    text     not null,
  sks        smallint not null check (sks between 1 and 6),
  created_at timestamptz not null default now()
);
comment on table public.mata_kuliah is 'Data master mata kuliah';

-- 2.3 ruangan — master data ruangan
create table public.ruangan (
  id             uuid           primary key default gen_random_uuid(),
  kode_ruangan   text           not null unique,
  kapasitas      integer        not null check (kapasitas > 0),
  jenis          jenis_ruangan  not null default 'teori',
  fasilitas      text,                    -- deskripsi fasilitas tersedia
  created_at     timestamptz    not null default now()
);
comment on table public.ruangan is 'Data master ruangan perkuliahan dan lab';

-- 2.4 kelas — penawaran kelas per semester
create table public.kelas (
  id              uuid primary key default gen_random_uuid(),
  mata_kuliah_id  uuid not null references public.mata_kuliah(id) on delete cascade,
  dosen_id        uuid not null references public.profiles(id) on delete cascade,
  nama_kelas      text not null,          -- e.g. 'A', 'B', 'Praktikum-1'
  tahun_ajaran    text not null,          -- e.g. '2024/2025'
  semester        text not null,          -- e.g. 'Ganjil', 'Genap'
  created_at      timestamptz not null default now(),

  constraint uq_kelas_per_semester
    unique (mata_kuliah_id, nama_kelas, tahun_ajaran, semester)
);
comment on table public.kelas is 'Kelas yang ditawarkan pada suatu semester';

-- 2.5 peserta_kelas — enrollment mahasiswa ke kelas
create table public.peserta_kelas (
  id            uuid primary key default gen_random_uuid(),
  kelas_id      uuid not null references public.kelas(id) on delete cascade,
  mahasiswa_id  uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),

  constraint uq_peserta_kelas unique (kelas_id, mahasiswa_id)
);
comment on table public.peserta_kelas is 'Daftar mahasiswa peserta setiap kelas';

-- 2.6 jadwal_reguler — jadwal mingguan tetap
create table public.jadwal_reguler (
  id          uuid primary key default gen_random_uuid(),
  kelas_id    uuid     not null references public.kelas(id) on delete cascade,
  ruangan_id  uuid     not null references public.ruangan(id) on delete cascade,
  hari        smallint not null check (hari between 1 and 7),  -- ISO 8601: 1=Senin … 7=Minggu
  jam_mulai   time     not null,
  jam_selesai time     not null,
  created_at  timestamptz not null default now(),

  constraint ck_jadwal_reguler_rentang check (jam_selesai > jam_mulai)
);
comment on table  public.jadwal_reguler is 'Jadwal kuliah mingguan tetap';
comment on column public.jadwal_reguler.hari is 'Hari ISO 8601: 1=Senin, 2=Selasa, …, 7=Minggu';

-- 2.7 pengalihan_jadwal — pengajuan perubahan jadwal
create table public.pengalihan_jadwal (
  id                  uuid               primary key default gen_random_uuid(),
  kelas_id            uuid               not null references public.kelas(id) on delete cascade,
  jadwal_reguler_id   uuid               not null references public.jadwal_reguler(id) on delete cascade,
  ruangan_id          uuid               references public.ruangan(id) on delete set null,  -- nullable for daring
  dibuat_oleh         uuid               not null references public.profiles(id) on delete cascade,
  diverifikasi_oleh   uuid               references public.profiles(id) on delete set null,
  moda                moda_kuliah        not null default 'luring',
  tanggal_asli        date               not null,
  tanggal_pengganti   date               not null,
  jam_mulai           time               not null,
  jam_selesai         time               not null,
  alasan              text               not null,
  lampiran_path       text,              -- path ke file di Storage bucket
  status              status_pengalihan  not null default 'menunggu',
  locked_until        timestamptz,       -- kunci ruangan sampai batas waktu ini
  catatan_prodi       text,              -- catatan dari admin prodi
  updated_at          timestamptz        not null default now(),
  created_at          timestamptz        not null default now(),

  -- Jam selesai harus setelah jam mulai
  constraint ck_pengalihan_rentang check (jam_selesai > jam_mulai),

  -- Kalau luring, ruangan wajib diisi
  constraint ck_luring_wajib_ruangan check (moda = 'daring' or ruangan_id is not null),

  -- Generated column: timestamp range for overlap exclusion
  slot_range tsrange generated always as (
    tsrange(
      tanggal_pengganti + jam_mulai,
      tanggal_pengganti + jam_selesai,
      '[)'  -- inclusive start, exclusive end
    )
  ) stored,

  -- Exclusion constraint: no overlapping room bookings for active requests
  constraint ex_ruangan_tanpa_tumpang_tindih
    exclude using gist (
      ruangan_id with =,
      slot_range with &&
    )
    where (moda = 'luring' and status in ('menunggu', 'disetujui'))
);
comment on table public.pengalihan_jadwal is 'Pengajuan pengalihan jadwal kuliah oleh dosen';
comment on column public.pengalihan_jadwal.locked_until is 'Batas waktu kunci ruangan; NULL = permanen (disetujui) atau tidak dikunci';
comment on column public.pengalihan_jadwal.slot_range is 'Generated: tsrange dari tanggal_pengganti+jam untuk exclusion constraint';

-- Partial unique index: satu kelas hanya boleh punya satu pengalihan aktif per tanggal asli
create unique index uq_pengalihan_aktif_per_kelas_tanggal
  on public.pengalihan_jadwal (kelas_id, tanggal_asli)
  where (status in ('menunggu', 'disetujui'));

-- 2.8 blokir_ruangan — pemblokiran ruangan (renovasi, acara khusus, dll.)
create table public.blokir_ruangan (
  id          uuid    primary key default gen_random_uuid(),
  ruangan_id  uuid    not null references public.ruangan(id) on delete cascade,
  rentang     tsrange not null,   -- rentang waktu pemblokiran
  keterangan  text,               -- alasan pemblokiran
  created_at  timestamptz not null default now()
);
comment on table public.blokir_ruangan is 'Pemblokiran ruangan untuk periode tertentu';

-- 2.9 notifikasi — in-app notifications
create table public.notifikasi (
  id         uuid    primary key default gen_random_uuid(),
  user_id    uuid    not null references public.profiles(id) on delete cascade,
  judul      text    not null,
  pesan      text    not null default '',
  jenis      text    not null default 'info',   -- 'info', 'sukses', 'peringatan', 'error'
  ref_id     uuid,                               -- optional reference to pengalihan_jadwal.id etc.
  dibaca     boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.notifikasi is 'Notifikasi dalam aplikasi untuk pengguna';

-- 2.10 audit_log — immutable audit trail
create table public.audit_log (
  id          uuid    primary key default gen_random_uuid(),
  aktor_id    uuid    not null references public.profiles(id) on delete cascade,
  aksi        text    not null,       -- e.g. 'ajukan', 'setujui', 'tolak', 'batalkan'
  entitas     text    not null,       -- e.g. 'pengalihan_jadwal'
  entitas_id  uuid,                   -- ID of the affected row
  detail      jsonb,                  -- additional context in JSON
  created_at  timestamptz not null default now()
);
comment on table public.audit_log is 'Jejak audit untuk semua aksi penting dalam sistem';

-- --------------------------------------------------------------------------
-- 3. Indexes
-- --------------------------------------------------------------------------

-- jadwal_reguler: lookup by day+room for conflict checks
create index idx_jadwal_reguler_hari_ruangan
  on public.jadwal_reguler (hari, ruangan_id);

-- jadwal_reguler: lookup by class
create index idx_jadwal_reguler_kelas
  on public.jadwal_reguler (kelas_id);

-- peserta_kelas: lookup by student (which classes am I in?)
create index idx_peserta_kelas_mahasiswa
  on public.peserta_kelas (mahasiswa_id);

-- peserta_kelas: lookup by class (who's in this class?)
create index idx_peserta_kelas_kelas
  on public.peserta_kelas (kelas_id);

-- pengalihan_jadwal: room + date + status for conflict checks
create index idx_pengalihan_ruangan_tanggal_status
  on public.pengalihan_jadwal (ruangan_id, tanggal_pengganti, status);

-- pengalihan_jadwal: expired lock cleanup (pg_cron)
create index idx_pengalihan_status_locked
  on public.pengalihan_jadwal (status, locked_until);

-- notifikasi: user's unread notifications
create index idx_notifikasi_user_dibaca
  on public.notifikasi (user_id, dibaca);

-- audit_log: lookup by entity
create index idx_audit_log_entitas
  on public.audit_log (entitas, entitas_id);

-- --------------------------------------------------------------------------
-- End of schema migration
-- --------------------------------------------------------------------------
