-- ============================================================================
-- SIP-KP: Seed Data Lengkap (Master Data, Akun Auth, Kelas, KRS, & Jadwal)
-- Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti
-- FT Universitas Nurul Jadid (UNUJA)
-- ============================================================================
-- Password default semua akun: Password123!
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Bersihkan data tabel akademik bila ada (urutan child -> parent)
delete from public.audit_log;
delete from public.notifikasi;
delete from public.blokir_ruangan;
delete from public.pengalihan_jadwal;
delete from public.jadwal_reguler;
delete from public.peserta_kelas;
delete from public.kelas;
delete from public.ruangan;
delete from public.mata_kuliah;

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
-- 3. Akun & Profil Pengguna (auth.users + auth.identities + profiles)
-- --------------------------------------------------------------------------
do $$
declare
  v_admin_id uuid := '00000000-0000-0000-0000-000000000001';
  v_pw_hash text;
  v_has_provider_id boolean;
  v_uid uuid;
  v_email text;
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
  -- 1. Buat hash password
  begin
    v_pw_hash := extensions.crypt('Password123!', extensions.gen_salt('bf', 10));
  exception when others then
    v_pw_hash := crypt('Password123!', gen_salt('bf', 10));
  end;

  select exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'identities' and column_name = 'provider_id'
  ) into v_has_provider_id;

  -- Bersihkan email lama yang salah format
  delete from auth.identities where identity_data->>'email' like '23214000%@login.sip-kp.example';
  delete from auth.users where email like '23214000%@login.sip-kp.example';

  -- 3.1 Admin Prodi (ADM001)
  v_email := 'adm001@login.sip-kp.example';
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token,
    raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at
  ) values (
    v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    v_email, v_pw_hash, now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"role":"admin_prodi","nama":"Biro Akademik FT"}'::jsonb,
    false, now(), now()
  ) on conflict (id) do update set
    encrypted_password = excluded.encrypted_password,
    email = excluded.email,
    email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
    confirmation_token = '',
    recovery_token = '',
    email_change = '',
    email_change_token_new = '',
    email_change_token_current = '',
    phone_change = '',
    phone_change_token = '',
    reauthentication_token = '',
    raw_app_meta_data = excluded.raw_app_meta_data,
    raw_user_meta_data = excluded.raw_user_meta_data,
    updated_at = now();

  delete from auth.identities where user_id = v_admin_id and provider = 'email';
  if v_has_provider_id then
    execute format(
      'insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
       values (%L, %L, %L::jsonb, %L, %L, now(), now(), now())',
      gen_random_uuid(), v_admin_id, jsonb_build_object('sub', v_admin_id::text, 'email', v_email), 'email', v_admin_id::text
    );
  else
    execute format(
      'insert into auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
       values (%L, %L, %L::jsonb, %L, now(), now(), now())',
      v_admin_id::text, v_admin_id, jsonb_build_object('sub', v_admin_id::text, 'email', v_email), 'email'
    );
  end if;

  insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
  values (v_admin_id, 'ADM001', 'Biro Akademik FT UNUJA', 'admin@ft.unuja.ac.id', 'admin_prodi', true)
  on conflict (id) do update set nomor_induk = excluded.nomor_induk, nama = excluded.nama, role = excluded.role, aktif = true;

  -- 3.2 Lima Dosen (0712038501, dst.)
  for i in 1..5 loop
    v_uid := v_dosen_ids[i];
    v_email := v_dosen_nidn[i] || '@login.sip-kp.example';

    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token,
      raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at
    ) values (
      v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      v_email, v_pw_hash, now(),
      '', '', '', '', '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role', 'dosen', 'nama', v_dosen_nama[i]),
      false, now(), now()
    ) on conflict (id) do update set
      encrypted_password = excluded.encrypted_password,
      email = excluded.email,
      email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
      confirmation_token = '',
      recovery_token = '',
      email_change = '',
      email_change_token_new = '',
      email_change_token_current = '',
      phone_change = '',
      phone_change_token = '',
      reauthentication_token = '',
      raw_app_meta_data = excluded.raw_app_meta_data,
      raw_user_meta_data = excluded.raw_user_meta_data,
      updated_at = now();

    delete from auth.identities where user_id = v_uid and provider = 'email';
    if v_has_provider_id then
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, %L, now(), now(), now())',
        gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email), 'email', v_uid::text
      );
    else
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, now(), now(), now())',
        v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email), 'email'
      );
    end if;

    insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
    values (v_uid, v_dosen_nidn[i], v_dosen_nama[i], v_dosen_email[i], 'dosen', true)
    on conflict (id) do update set nomor_induk = excluded.nomor_induk, nama = excluded.nama, role = excluded.role, aktif = true;
  end loop;

  -- 3.3 62 Mahasiswa (NIM: 2321400101 s.d. 2321400162)
  for i in 1..62 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid;
    v_nim := (2321400100 + i)::text;
    v_email := v_nim || '@login.sip-kp.example';
    v_nama := 'Mahasiswa ' || i;

    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token,
      raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at
    ) values (
      v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      v_email, v_pw_hash, now(),
      '', '', '', '', '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role', 'mahasiswa', 'nama', v_nama),
      false, now(), now()
    ) on conflict (id) do update set
      encrypted_password = excluded.encrypted_password,
      email = excluded.email,
      email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
      confirmation_token = '',
      recovery_token = '',
      email_change = '',
      email_change_token_new = '',
      email_change_token_current = '',
      phone_change = '',
      phone_change_token = '',
      reauthentication_token = '',
      raw_app_meta_data = excluded.raw_app_meta_data,
      raw_user_meta_data = excluded.raw_user_meta_data,
      updated_at = now();

    delete from auth.identities where user_id = v_uid and provider = 'email';
    if v_has_provider_id then
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, %L, now(), now(), now())',
        gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email), 'email', v_uid::text
      );
    else
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, now(), now(), now())',
        v_uid::text, v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email), 'email'
      );
    end if;

    insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
    values (v_uid, v_nim, v_nama, v_nim || '@mhs.unuja.ac.id', 'mahasiswa', true)
    on conflict (id) do update set nomor_induk = excluded.nomor_induk, nama = excluded.nama, role = excluded.role, aktif = true;
  end loop;

  -- Pastikan semua token di auth.users bukan NULL
  update auth.users
  set
    confirmation_token = coalesce(confirmation_token, ''),
    recovery_token = coalesce(recovery_token, ''),
    email_change = coalesce(email_change, ''),
    email_change_token_new = coalesce(email_change_token_new, ''),
    email_change_token_current = coalesce(email_change_token_current, ''),
    phone_change = coalesce(phone_change, ''),
    phone_change_token = coalesce(phone_change_token, ''),
    reauthentication_token = coalesce(reauthentication_token, '')
  where email like '%@login.sip-kp.example';
end $$;

-- --------------------------------------------------------------------------
-- 4. Kelas Perkuliahan (10 Kelas)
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
on conflict (id) do nothing;

-- --------------------------------------------------------------------------
-- 5. Peserta Kelas (KRS Mahasiswa)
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
-- 6. Jadwal Reguler Mingguan (8 Slot Jadwal)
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
on conflict (id) do nothing;

-- --------------------------------------------------------------------------
-- 7. Verifikasi Data Seed
-- --------------------------------------------------------------------------
select
  (select count(*) from auth.users where email like '%@login.sip-kp.example') as total_auth_users,
  (select count(*) from public.profiles) as total_profiles,
  (select count(*) from public.ruangan) as total_ruangan,
  (select count(*) from public.mata_kuliah) as total_mata_kuliah,
  (select count(*) from public.kelas) as total_kelas,
  (select count(*) from public.peserta_kelas) as total_peserta_kelas,
  (select count(*) from public.jadwal_reguler) as total_jadwal_reguler;
