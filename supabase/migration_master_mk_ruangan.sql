-- ============================================================================
-- SIP-KP: Migrasi Struktur Mata Kuliah & Pembaruan 12 Ruangan Gedung D
-- ============================================================================
-- Jalankan skrip ini di SQL Editor Supabase untuk:
-- 1. Menambahkan kolom 'kategori', 'akademik', dan 'semester' pada public.mata_kuliah
-- 2. Mengisi/memperbarui 12 Ruangan (Lab & Teori Gedung D UNUJA)
-- ============================================================================

-- 1. Tambah kolom baru pada tabel mata_kuliah jika belum ada
alter table public.mata_kuliah
  add column if not exists kategori text default 'Wajib',
  add column if not exists akademik text default '2026/2027',
  add column if not exists semester text default '1';

-- Update existing data default jika kolomnya baru ditambahkan
update public.mata_kuliah
   set kategori = coalesce(kategori, 'Wajib'),
       akademik = coalesce(akademik, '2026/2027'),
       semester = coalesce(semester, '1')
 where kategori is null or akademik is null or semester is null;

-- 2. Upsert 12 Ruangan Resmi Gedung D FT UNUJA
insert into public.ruangan (id, kode_ruangan, kapasitas, jenis, fasilitas) values
  ('10000000-0000-0000-0000-000000000001', 'D1.Lab. Pemrograman 01', 35, 'lab', '35 PC Core i7, LAN Gigabyte, AC, Proyektor, Sound System'),
  ('10000000-0000-0000-0000-000000000002', 'D1.Lab. Pemrograman 02', 35, 'lab', '35 PC Core i7, LAN Gigabyte, AC, Proyektor, Sound System'),
  ('10000000-0000-0000-0000-000000000003', 'D1.Lab. Pemrograman 03', 35, 'lab', '35 PC Core i7, GPU RTX 3060, AC, Proyektor, Sound System'),
  ('10000000-0000-0000-0000-000000000004', 'D2.Lab. Arsitektur Enterprise', 30, 'lab', '30 PC High Spec, Smartboard, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000005', 'D2.Lab. AR/VR', 25, 'lab', '25 PC High-End GPU, VR Headsets, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000006', 'D2.Lab. Jaringan', 30, 'lab', '30 PC, Rack Server, Switch & Router Mikrotik/Cisco, AC'),
  ('10000000-0000-0000-0000-000000000007', 'D2.01', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi Kuliah'),
  ('10000000-0000-0000-0000-000000000008', 'D2.02', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi Kuliah'),
  ('10000000-0000-0000-0000-000000000009', 'D2.03', 35, 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi Kuliah'),
  ('10000000-0000-0000-0000-000000000010', 'D3.01', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi Kuliah'),
  ('10000000-0000-0000-0000-000000000011', 'D3.02', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi Kuliah'),
  ('10000000-0000-0000-0000-000000000012', 'D3.03', 35, 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi Kuliah')
on conflict (id) do update set
  kode_ruangan = excluded.kode_ruangan,
  kapasitas = excluded.kapasitas,
  jenis = excluded.jenis,
  fasilitas = excluded.fasilitas;
