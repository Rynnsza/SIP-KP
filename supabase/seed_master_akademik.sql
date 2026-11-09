-- ============================================================================
-- SIP-KP: Seed Master Data Akademik (Ruangan, Mata Kuliah, Kelas, KRS, Jadwal)
-- FT Universitas Nurul Jadid (UNUJA)
-- ============================================================================
-- Jalankan file ini di Supabase SQL Editor
-- Script ini mengisi:
--   1. 6 Ruangan Teori & Laboratorium Komputer
--   2. 8 Mata Kuliah Kurikulum Teknik Informatika
--   3. 10 Kelas Perkuliahan (IF-3A, IF-3B, IF-5A, dst. beserta Dosen Pengampu)
--   4. 62 Mahasiswa terdaftar pada KRS Kelas (peserta_kelas)
--   5. 8 Jadwal Kuliah Reguler Mingguan
-- ============================================================================

-- --------------------------------------------------------------------------
-- 1. Master Data: Ruangan (6 Ruangan)
-- --------------------------------------------------------------------------
insert into public.ruangan (id, kode_ruangan, kapasitas, jenis, fasilitas) values
  ('10000000-0000-0000-0000-000000000001', 'R. Teori 1', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'),
  ('10000000-0000-0000-0000-000000000002', 'R. Teori 2', 35, 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi'),
  ('10000000-0000-0000-0000-000000000003', 'R. Teori 3', 25, 'teori', 'Proyektor, AC, Whiteboard, 25 Kursi (Kecil)'),
  ('10000000-0000-0000-0000-000000000004', 'Lab Komputer 1', 30, 'lab', '30 PC Core i7, LAN Gigabyte, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000005', 'Lab Komputer 2', 35, 'lab', '35 PC Core i5, GPU RTX 3060, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000006', 'Lab Jaringan', 25, 'lab', '25 PC, Router & Switch Rack, AC, Proyektor')
on conflict (id) do update set
  kode_ruangan = excluded.kode_ruangan,
  kapasitas = excluded.kapasitas,
  jenis = excluded.jenis,
  fasilitas = excluded.fasilitas;

-- --------------------------------------------------------------------------
-- 2. Master Data: Mata Kuliah (8 Mata Kuliah)
-- --------------------------------------------------------------------------
insert into public.mata_kuliah (id, kode_mk, nama_mk, sks) values
  ('20000000-0000-0000-0000-000000000001', 'TIF-101', 'Algoritma & Pemrograman Dasar', 3),
  ('20000000-0000-0000-0000-000000000002', 'TIF-102', 'Struktur Data & Algoritma', 3),
  ('20000000-0000-0000-0000-000000000003', 'TIF-201', 'Pemrograman Web Lanjut', 3),
  ('20000000-0000-0000-0000-000000000004', 'TIF-202', 'Basis Data Terdistribusi', 3),
  ('20000000-0000-0000-0000-000000000005', 'TIF-301', 'Kecerdasan Buatan', 3),
  ('20000000-0000-0000-0000-000000000006', 'TIF-302', 'Jaringan Komputer & Keamanan Siber', 3),
  ('20000000-0000-0000-0000-000000000007', 'TIF-401', 'Rekayasa Perangkat Lunak', 3),
  ('20000000-0000-0000-0000-000000000008', 'TIF-402', 'Pengolahan Citra Digital', 3)
on conflict (id) do update set
  kode_mk = excluded.kode_mk,
  nama_mk = excluded.nama_mk,
  sks = excluded.sks;

-- --------------------------------------------------------------------------
-- 3. Kelas Perkuliahan (10 Kelas dengan Dosen Pengampu Terkait)
-- Dosen 11: Dr. Ahmad juan, M.Kom. (Pemrograman Web Lanjut IF-3A & IF-3B)
-- Dosen 12: Rifaldy Fachri, S.Kom., M.T. (Kecerdasan Buatan IF-5A & IF-5B)
-- Dosen 13: Ahmad Ambari, M.T.I. (Basis Data IF-3A & Algoritma IF-1A)
-- Dosen 14: Iqbal Maulana, S.Kom., M.Cs. (Jaringan IF-5A & Struktur Data IF-1B)
-- Dosen 15: Nurul Hidayati, M.Kom. (RPL IF-7A & Citra Digital IF-7A)
-- --------------------------------------------------------------------------
insert into public.kelas (id, mata_kuliah_id, dosen_id, nama_kelas, tahun_ajaran, semester) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'IF-3A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'IF-3B', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'IF-5A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'IF-5B', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000013', 'IF-3A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000014', 'IF-5A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000015', 'IF-7A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000015', 'IF-7A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 'IF-1A', '2026/2027', 'Ganjil'),
  ('30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000014', 'IF-1B', '2026/2027', 'Ganjil')
on conflict (id) do update set
  mata_kuliah_id = excluded.mata_kuliah_id,
  dosen_id = excluded.dosen_id,
  nama_kelas = excluded.nama_kelas,
  tahun_ajaran = excluded.tahun_ajaran,
  semester = excluded.semester;

-- --------------------------------------------------------------------------
-- 4. Peserta Kelas (KRS 62 Mahasiswa ke Kelas Perkuliahan)
-- Mahasiswa 101 s.d. 130 -> Kelas IF-3A (Web Lanjut & Basis Data)
-- Mahasiswa 131 s.d. 160 -> Kelas IF-5A (AI & Jaringan)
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
-- 5. Jadwal Reguler Mingguan
-- --------------------------------------------------------------------------
insert into public.jadwal_reguler (id, kelas_id, ruangan_id, hari, jam_mulai, jam_selesai) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 1, '07:00', '09:30'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 1, '10:00', '12:30'),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', 1, '13:00', '15:30'),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 2, '08:00', '10:30'),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 2, '09:00', '11:30'),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000002', 3, '08:00', '10:30'),
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000004', 4, '07:30', '10:00'),
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000005', 5, '08:00', '10:30')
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

