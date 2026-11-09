-- ============================================================================
-- SIP-KP: Seed Data
-- Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti
-- ============================================================================
-- Data uji untuk pengembangan dan pengujian lokal (Tanpa data pribadi nyata).
-- Mencakup:
-- 1 Akun Admin
-- 5 Akun Dosen
-- 62 Akun Mahasiswa (termasuk kasus mahasiswa mengulang/lintas kelas)
-- 8 Mata Kuliah
-- 6 Ruangan (Teori & Lab dengan kapasitas variatif)
-- 10 Kelas perkuliahan
-- Jadwal reguler mingguan dirancang untuk kasus uji batas TC-B01 - TC-B10
--
-- Password default semua akun: Password123!
-- Hash bcrypt standar Supabase Auth: $2a$10$abcdef...
-- ============================================================================

-- Bersihkan data sebelumnya bila ada (urutan child -> parent)
delete from public.audit_log;
delete from public.notifikasi;
delete from public.blokir_ruangan;
delete from public.pengalihan_jadwal;
delete from public.jadwal_reguler;
delete from public.peserta_kelas;
delete from public.kelas;
delete from public.ruangan;
delete from public.mata_kuliah;
delete from public.profiles;

-- --------------------------------------------------------------------------
-- 1. Master Data: Ruangan
-- --------------------------------------------------------------------------
insert into public.ruangan (id, kode_ruangan, kapasitas, jenis, fasilitas) values
  ('10000000-0000-0000-0000-000000000001', 'R. Teori 1', 40, 'teori', 'Proyektor, AC, Whiteboard, 40 Kursi'),
  ('10000000-0000-0000-0000-000000000002', 'R. Teori 2', 35, 'teori', 'Proyektor, AC, Whiteboard, 35 Kursi'),
  ('10000000-0000-0000-0000-000000000003', 'R. Teori 3', 25, 'teori', 'Proyektor, AC, Whiteboard, 25 Kursi (Kecil)'),
  ('10000000-0000-0000-0000-000000000004', 'Lab Komputer 1', 30, 'lab', '30 PC Core i7, LAN Gigabyte, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000005', 'Lab Komputer 2', 35, 'lab', '35 PC Core i5, GPU RTX 3060, AC, Proyektor'),
  ('10000000-0000-0000-0000-000000000006', 'Lab Jaringan', 25, 'lab', '25 PC, Router & Switch Rack, AC, Proyektor');

-- --------------------------------------------------------------------------
-- 2. Master Data: Mata Kuliah
-- --------------------------------------------------------------------------
insert into public.mata_kuliah (id, kode_mk, nama_mk, sks) values
  ('20000000-0000-0000-0000-000000000001', 'TIF-101', 'Algoritma & Pemrograman Dasar', 3),
  ('20000000-0000-0000-0000-000000000002', 'TIF-102', 'Struktur Data & Algoritma', 3),
  ('20000000-0000-0000-0000-000000000003', 'TIF-201', 'Pemrograman Web Lanjut', 3),
  ('20000000-0000-0000-0000-000000000004', 'TIF-202', 'Basis Data Terdistribusi', 3),
  ('20000000-0000-0000-0000-000000000005', 'TIF-301', 'Kecerdasan Buatan', 3),
  ('20000000-0000-0000-0000-000000000006', 'TIF-302', 'Jaringan Komputer & Keamanan Siber', 3),
  ('20000000-0000-0000-0000-000000000007', 'TIF-401', 'Rekayasa Perangkat Lunak', 3),
  ('20000000-0000-0000-0000-000000000008', 'TIF-402', 'Pengolahan Citra Digital', 3);

-- --------------------------------------------------------------------------
-- 3. Akun & Profil Pengguna (auth.users + profiles)
-- Gunakan format email sintetis: {nomor_induk}@login.sip-kp.example
-- Hashed password Supabase untuk 'Password123!':
-- $2a$10$wN9iLhS9.O/bWc9780kZ6OqY.Ecew2bQZ01vJk3mU0zJ9.wU3Uv6W
-- --------------------------------------------------------------------------

-- Helper temporary function to seed user in auth.users and public.profiles
do $$
declare
  v_admin_id uuid := '00000000-0000-0000-0000-000000000001';
  v_pw_hash text := '$2a$10$wN9iLhS9.O/bWc9780kZ6OqY.Ecew2bQZ01vJk3mU0zJ9.wU3Uv6W';
  v_uid uuid;
  i integer;
  v_nim text;
  v_nama text;
  v_dosen_ids uuid[] := array[
    '00000000-0000-0000-0000-000000000011'::uuid,
    '00000000-0000-0000-0000-000000000012'::uuid,
    '00000000-0000-0000-0000-000000000013'::uuid,
    '00000000-0000-0000-0000-000000000014'::uuid,
    '00000000-0000-0000-0000-000000000015'::uuid
  ];
  v_dosen_nidn text[] := array['0712038501', '0715088702', '0721118901', '0705019003', '0728049202'];
  v_dosen_nama text[] := array[
    'Dr. Ahmad juan, M.Kom.',
    'Rifaldy Fachri, S.Kom., M.T.',
    'Ahmad Ambari, M.T.I.',
    'Iqbal Maulana, S.Kom., M.Cs.',
    'Nurul Hidayati, M.Kom.'
  ];
  v_dosen_email text[] := array[
    'juan@unuja.ac.id',
    'rifaldy@unuja.ac.id',
    'ambari@unuja.ac.id',
    'iqbal@unuja.ac.id',
    'nurul@unuja.ac.id'
  ];
begin
  -- 3.1 Admin Prodi
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (
    v_admin_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'ADM001@login.sip-kp.example',
    v_pw_hash,
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"role":"admin_prodi","nama":"Biro Akademik FT"}',
    now(),
    now()
  ) on conflict (id) do nothing;

  insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
  values (v_admin_id, 'ADM001', 'Biro Akademik FT UNUJA', 'admin@ft.unuja.ac.id', 'admin_prodi', true)
  on conflict (id) do update set nama = excluded.nama, role = excluded.role;

  -- 3.2 Lima Dosen
  for i in 1..5 loop
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (
      v_dosen_ids[i],
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      v_dosen_nidn[i] || '@login.sip-kp.example',
      v_pw_hash,
      now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('role', 'dosen', 'nama', v_dosen_nama[i]),
      now(),
      now()
    ) on conflict (id) do nothing;

    insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
    values (v_dosen_ids[i], v_dosen_nidn[i], v_dosen_nama[i], v_dosen_email[i], 'dosen', true)
    on conflict (id) do update set nama = excluded.nama, role = excluded.role;
  end loop;

  -- 3.3 62 Mahasiswa (NIM: 2321400101 s.d. 2321400162)
  for i in 1..62 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;
    v_nim := '2321400' || lpad(i::text, 3, '0');
    v_nama := 'Mahasiswa ' || i;

    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (
      v_uid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      v_nim || '@login.sip-kp.example',
      v_pw_hash,
      now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('role', 'mahasiswa', 'nama', v_nama),
      now(),
      now()
    ) on conflict (id) do nothing;

    insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
    values (v_uid, v_nim, v_nama, v_nim || '@mhs.unuja.ac.id', 'mahasiswa', true)
    on conflict (id) do update set nama = excluded.nama, role = excluded.role;
  end loop;
end $$;

-- --------------------------------------------------------------------------
-- 4. Kelas Perkuliahan (10 Kelas)
-- Semester Ganjil 2026/2027
-- --------------------------------------------------------------------------
insert into public.kelas (id, mata_kuliah_id, dosen_id, nama_kelas, tahun_ajaran, semester) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'IF-3A', '2026/2027', 'Ganjil'), -- Web Lanjut (Juan)
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000011', 'IF-3B', '2026/2027', 'Ganjil'), -- Web Lanjut B (Juan)
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'IF-5A', '2026/2027', 'Ganjil'), -- AI (Rifaldy)
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000012', 'IF-5B', '2026/2027', 'Ganjil'), -- AI (Rifaldy)
  ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000013', 'IF-3A', '2026/2027', 'Ganjil'), -- Basis Data (Ambari)
  ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000014', 'IF-5A', '2026/2027', 'Ganjil'), -- Jarkom (Iqbal)
  ('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000015', 'IF-7A', '2026/2027', 'Ganjil'), -- RPL (Nurul)
  ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000015', 'IF-7A', '2026/2027', 'Ganjil'), -- PCD (Nurul)
  ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 'IF-1A', '2026/2027', 'Ganjil'), -- Alpro Dasar (Ambari)
  ('30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000014', 'IF-1B', '2026/2027', 'Ganjil'); -- Struktur Data (Iqbal)

-- --------------------------------------------------------------------------
-- 5. Peserta Kelas (Mahasiswa ke Kelas)
-- Termasuk kasus Mahasiswa Mengulang / Lintas Semester
-- Mahasiswa 1 s.d. 30: Terdaftar di IF-3A (Web Lanjut & Basis Data)
-- Mahasiswa 31 s.d. 60: Terdaftar di IF-5A (AI & Jarkom)
-- Mahasiswa 1, 2, 3: Mahasiswa Semester 5 mengulang di IF-3A (Kasus Bentrok Lintas Kelas)
-- --------------------------------------------------------------------------
do $$
declare
  i integer;
  v_uid uuid;
begin
  -- Mahasiswa 1..30 ikuti Kelas 1 (Web Lanjut IF-3A) & Kelas 5 (Basis Data IF-3A)
  for i in 1..30 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000001', v_uid);
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000005', v_uid);
  end loop;

  -- Mahasiswa 31..60 ikuti Kelas 3 (AI IF-5A) & Kelas 6 (Jarkom IF-5A)
  for i in 31..60 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000003', v_uid);
    insert into public.peserta_kelas (kelas_id, mahasiswa_id)
    values ('30000000-0000-0000-0000-000000000006', v_uid);
  end loop;

  -- Kasus Mahasiswa Mengulang: Mhs 1, 2, 3 juga mengambil Kelas 3 (AI IF-5A)
  insert into public.peserta_kelas (kelas_id, mahasiswa_id) values
    ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002'),
    ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003')
  on conflict do nothing;

  -- Mahasiswa 61 & 62 di kelas IF-7A (RPL & PCD)
  insert into public.peserta_kelas (kelas_id, mahasiswa_id) values
    ('30000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000061'),
    ('30000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000062'),
    ('30000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000061'),
    ('30000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000062');
end $$;

-- --------------------------------------------------------------------------
-- 6. Jadwal Reguler Mingguan
-- Dirancang untuk menguji skenario batas buffer 15 menit & bentrok 3 arah
-- --------------------------------------------------------------------------
insert into public.jadwal_reguler (id, kelas_id, ruangan_id, hari, jam_mulai, jam_selesai) values
  -- Senin:
  -- Kelas 1 (Web Lanjut IF-3A) di Lab Komputer 2 (07:00 - 09:30)
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 1, '07:00', '09:30'),

  -- Kelas 3 (AI IF-5A) di Lab Komputer 2 (10:00 - 12:30) -> Gap = 30 menit (Aman)
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 1, '10:00', '12:30'),

  -- Kelas 5 (Basis Data IF-3A) di R. Teori 1 (13:00 - 15:30) (Peserta sama dengan Kelas 1)
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', 1, '13:00', '15:30'),

  -- Selasa:
  -- Kelas 2 (Web Lanjut IF-3B) di Lab Komputer 1 (08:00 - 10:30) (Dosen Juan)
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 2, '08:00', '10:30'),

  -- Kelas 6 (Jarkom IF-5A) di Lab Jaringan (09:00 - 11:30)
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 2, '09:00', '11:30'),

  -- Rabu:
  -- Kelas 7 (RPL IF-7A) di R. Teori 2 (08:00 - 10:30)
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000002', 3, '08:00', '10:30'),

  -- Kamis:
  -- Kelas 9 (Alpro Dasar IF-1A) di Lab Komputer 1 (07:30 - 10:00)
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000004', 4, '07:30', '10:00'),

  -- Jumat:
  -- Kelas 10 (Struktur Data IF-1B) di Lab Komputer 2 (08:00 - 10:30)
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000005', 5, '08:00', '10:30');

-- --------------------------------------------------------------------------
-- 7. Contoh Pengalihan Jadwal (Sample Active & History)
-- --------------------------------------------------------------------------
insert into public.pengalihan_jadwal (
  id, kelas_id, jadwal_reguler_id, ruangan_id, dibuat_oleh, diverifikasi_oleh,
  moda, tanggal_asli, tanggal_pengganti, jam_mulai, jam_selesai,
  alasan, status, locked_until, catatan_prodi
) values
  -- Pengajuan aktif status menunggu dengan lock 24 jam
  (
    '50000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000011',
    null,
    'luring',
    current_date + 7,
    current_date + 9,
    '13:00',
    '15:30',
    'Menghadiri konferensi ilmiah nasional di Surabaya',
    'menunggu',
    now() + interval '20 hours',
    null
  ),
  -- Pengajuan yang sudah disetujui (permanen lock)
  (
    '50000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000003',
    '40000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-000000000001',
    'luring',
    current_date + 14,
    current_date + 16,
    '10:00',
    '12:30',
    'Tugas dinas pengabdian masyarakat LP3M',
    'disetujui',
    null,
    'Disetujui. Pastikan lab disiapkan oleh asisten sebelum perkuliahan.'
  );

-- --------------------------------------------------------------------------
-- 8. Notifikasi Awal
-- --------------------------------------------------------------------------
insert into public.notifikasi (id, user_id, judul, pesan, jenis, ref_id, dibaca) values
  (
    '60000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'Pengajuan Pengalihan Baru',
    'Dr. Ahmad juan mengajukan pengalihan jadwal untuk kelas IF-3A.',
    'info',
    '50000000-0000-0000-0000-000000000001',
    false
  ),
  (
    '60000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000012',
    'Pengajuan Pengalihan Disetujui',
    'Pengajuan pengalihan jadwal mata kuliah Kecerdasan Buatan telah disetujui oleh Admin Prodi.',
    'sukses',
    '50000000-0000-0000-0000-000000000002',
    false
  );

