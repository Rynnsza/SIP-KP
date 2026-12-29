-- ============================================================================
-- SIP-KP: Seed Master Data Akademik (Ruangan, Mata Kuliah, Kelas, KRS, Jadwal)
-- FT Universitas Nurul Jadid (UNUJA)
-- ============================================================================
-- Jalankan file ini di Supabase SQL Editor
-- Script ini mengisi:
--   1. 12 Ruangan (Lab Pemrograman 01-03, Lab Arsitektur, Lab AR/VR, Lab Jaringan, D2.01-03, D3.01-03)
--   2. 8 Mata Kuliah (Kode, Nama, Kategori, Akademik, Semester, SKS)
--   3. 10 Kelas Perkuliahan (IF-3A, IF-3B, IF-5A, dst. beserta Dosen Pengampu)
--   4. 62 Mahasiswa terdaftar pada KRS Kelas (peserta_kelas)
--   5. 8 Jadwal Kuliah Reguler Mingguan (Hari Aktif: Sabtu, Minggu, Senin, Selasa, Rabu)
-- ============================================================================

-- --------------------------------------------------------------------------
-- 0. DDL Update: Tambah Kolom Baru pada Mata Kuliah jika belum ada
-- --------------------------------------------------------------------------
alter table public.mata_kuliah
  add column if not exists kategori text default 'Wajib',
  add column if not exists akademik text default '2026/2027',
  add column if not exists semester text default '1';

-- --------------------------------------------------------------------------
-- 1. Master Data: Ruangan (12 Ruangan Laboratorium & Teori Gedung D)
-- --------------------------------------------------------------------------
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

-- --------------------------------------------------------------------------
-- 2. Master Data: Mata Kuliah (8 Mata Kuliah Lengkap)
-- --------------------------------------------------------------------------
insert into public.mata_kuliah (id, kode_mk, nama_mk, kategori, akademik, semester, sks) values
  ('20000000-0000-0000-0000-000000000001', 'TIF-101', 'Algoritma & Pemrograman Dasar', 'Wajib', '2026/2027', '1', 3),
  ('20000000-0000-0000-0000-000000000002', 'TIF-102', 'Struktur Data & Algoritma', 'Wajib', '2026/2027', '2', 3),
  ('20000000-0000-0000-0000-000000000003', 'TIF-201', 'Pemrograman Web Lanjut', 'Wajib', '2026/2027', '3', 3),
  ('20000000-0000-0000-0000-000000000004', 'TIF-202', 'Basis Data Terdistribusi', 'Wajib', '2026/2027', '3', 3),
  ('20000000-0000-0000-0000-000000000005', 'TIF-301', 'Kecerdasan Buatan', 'Wajib', '2026/2027', '5', 3),
  ('20000000-0000-0000-0000-000000000006', 'TIF-302', 'Jaringan Komputer & Keamanan Siber', 'Wajib', '2026/2027', '5', 3),
  ('20000000-0000-0000-0000-000000000007', 'TIF-401', 'Rekayasa Perangkat Lunak', 'Wajib', '2026/2027', '7', 3),
  ('20000000-0000-0000-0000-000000000008', 'TIF-402', 'Pengolahan Citra Digital', 'Pilihan', '2026/2027', '7', 3)
on conflict (id) do update set
  kode_mk = excluded.kode_mk,
  nama_mk = excluded.nama_mk,
  kategori = excluded.kategori,
  akademik = excluded.akademik,
  semester = excluded.semester,
  sks = excluded.sks;

-- --------------------------------------------------------------------------
-- 3. Kelas Perkuliahan (Kelas B, C, D, E, F dengan Dosen Pengampu Terkait)
-- --------------------------------------------------------------------------
insert into public.kelas (id, mata_kuliah_id, dosen_id, nama_kelas, tahun_ajaran, semester) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'B', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'C', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'D', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'E', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000013', 'B', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000014', 'D', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000015', 'F', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000015', 'B', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 'C', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000014', 'E', '2026/2027', 'Ganjil')
on conflict (id) do update set
  mata_kuliah_id = excluded.mata_kuliah_id,
  dosen_id = excluded.dosen_id,
  nama_kelas = excluded.nama_kelas,
  tahun_ajaran = excluded.tahun_ajaran,
  semester = excluded.semester;

-- --------------------------------------------------------------------------
-- 4. Peserta Kelas (KRS Mahasiswa ke Kelas Perkuliahan)
-- --------------------------------------------------------------------------
do $$
declare
  i integer;
  v_uid uuid;
begin
  for i in 1..30 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000001', v_uid) on conflict do nothing;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000005', v_uid) on conflict do nothing;
  end loop;

  for i in 31..60 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000003', v_uid) on conflict do nothing;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000006', v_uid) on conflict do nothing;
  end loop;
end $$;

-- --------------------------------------------------------------------------
-- 5. Jadwal Reguler Mingguan (Hari Perkuliahan Aktif: Sabtu s.d. Rabu)
-- 6 = Sabtu, 7 = Minggu, 1 = Senin, 2 = Selasa, 3 = Rabu
-- --------------------------------------------------------------------------
insert into public.jadwal_reguler (id, kelas_id, ruangan_id, hari, jam_mulai, jam_selesai) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 6, '07:30', '10:00'), -- Sabtu: Web Lanjut IF-3A di D1.Lab. Pemrograman 01
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 6, '10:15', '12:45'), -- Sabtu: AI IF-5A di D2.Lab. AR/VR
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000007', 7, '08:00', '10:30'), -- Minggu: Basis Data IF-3A di D2.01
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 7, '13:00', '15:30'), -- Minggu: Web Lanjut IF-3B di D1.Lab. Pemrograman 02
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 1, '08:00', '10:30'), -- Senin: Jaringan & Cyber IF-5A di D2.Lab. Jaringan
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000010', 2, '08:00', '10:30'), -- Selasa: RPL IF-7A di D3.01
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000003', 3, '07:30', '10:00'), -- Rabu: Alpro IF-1A di D1.Lab. Pemrograman 03
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 3, '10:15', '12:45')  -- Rabu: Enterprise Arch IF-5B di D2.Lab. Arsitektur Enterprise
on conflict (id) do update set
  kelas_id = excluded.kelas_id,
  ruangan_id = excluded.ruangan_id,
  hari = excluded.hari,
  jam_mulai = excluded.jam_mulai,
  jam_selesai = excluded.jam_selesai;

-- --------------------------------------------------------------------------
-- 6. Verifikasi Data Master Akademik
-- --------------------------------------------------------------------------
select
  (select count(*) from public.ruangan) as total_ruangan,
  (select count(*) from public.mata_kuliah) as total_mata_kuliah,
  (select count(*) from public.kelas) as total_kelas,
  (select count(*) from public.peserta_kelas) as total_peserta_kelas,
  (select count(*) from public.jadwal_reguler) as total_jadwal_reguler;
