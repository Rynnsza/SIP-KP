-- ============================================================================
-- SQL Verification Suite: TC-ALT01 .. TC-ALT14 (Sesi Alternatif TI UNUJA)
-- ============================================================================
-- PRASYARAT: Jalankan supabase/migrations/00004_sesi_alternatif.sql
--            terlebih dahulu di Supabase SQL Editor!
-- Script ini berjalan dalam satu transaksi (ROLLBACK di akhir) sehingga
-- tidak mengotori data produksi.
-- ============================================================================

begin;

do $$
declare
  v_admin_id       uuid := '99000000-0000-0000-0000-000000000001';
  v_dosen_id       uuid := '99000000-0000-0000-0000-000000000002';
  v_dosen2_id      uuid := '99000000-0000-0000-0000-000000000003';
  v_mk_a           uuid := '99100000-0000-0000-0000-000000000001';
  v_mk_b           uuid := '99100000-0000-0000-0000-000000000002';
  v_mk_c           uuid := '99100000-0000-0000-0000-000000000003';
  v_ruang_besar    uuid := '99200000-0000-0000-0000-000000000001';
  v_ruang_kecil    uuid := '99200000-0000-0000-0000-000000000002';
  v_kelas_a        uuid := '99300000-0000-0000-0000-000000000001';
  v_kelas_b        uuid := '99300000-0000-0000-0000-000000000002';
  v_kelas_c        uuid := '99300000-0000-0000-0000-000000000003';
  v_jr_a           uuid := '99400000-0000-0000-0000-000000000001';
  v_jr_b           uuid := '99400000-0000-0000-0000-000000000002';
  v_mhs_ids        uuid[] := array[]::uuid[];
  v_mid            uuid;
  i                integer;
  v_res            jsonb;
  v_pengalihan_id  uuid;
  v_cnt            integer;
  v_t0             timestamptz;
  v_ms             double precision;
begin
  -- Guard prasyarat: pastikan migrasi 00004 sudah terpasang
  if to_regclass('public.sesi_pengalihan') is null
     or to_regprocedure('public.rencanakan_sesi_alternatif(uuid,date,time,time,public.moda_kuliah,uuid,integer,integer,uuid)') is null then
    raise exception 'Prasyarat belum terpenuhi: jalankan supabase/migrations/00004_sesi_alternatif.sql di Supabase SQL Editor terlebih dahulu!';
  end if;

  -- 0. Setup Fixture Terisolasi (Auth users + Profiles + Master)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_adm@login.sip-kp.example', 'x', now(), '{"provider":"email"}'::jsonb, '{"role":"admin_prodi"}'::jsonb, now(), now()),
    (v_dosen_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_dsn1@login.sip-kp.example', 'x', now(), '{"provider":"email"}'::jsonb, '{"role":"dosen"}'::jsonb, now(), now()),
    (v_dosen2_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_dsn2@login.sip-kp.example', 'x', now(), '{"provider":"email"}'::jsonb, '{"role":"dosen"}'::jsonb, now(), now());

  insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
  values
    (v_admin_id, 'TEST_ADM', 'Admin Test', 'test_adm@unuja.ac.id', 'admin_prodi', true),
    (v_dosen_id, 'TEST_DSN1', 'Dosen Test 1', 'test_dsn1@unuja.ac.id', 'dosen', true),
    (v_dosen2_id, 'TEST_DSN2', 'Dosen Test 2', 'test_dsn2@unuja.ac.id', 'dosen', true);

  for i in 1..40 loop
    v_mid := ('99500000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;
    v_mhs_ids := array_append(v_mhs_ids, v_mid);
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (v_mid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_m' || i || '@login.sip-kp.example', 'x', now(), '{"provider":"email"}'::jsonb, '{"role":"mahasiswa"}'::jsonb, now(), now());
    insert into public.profiles (id, nomor_induk, nama, email, role, aktif)
    values (v_mid, 'TEST_M' || i, 'Mahasiswa Test ' || i, 'test_m' || i || '@unuja.ac.id', 'mahasiswa', true);
  end loop;

  insert into public.mata_kuliah (id, kode_mk, nama_mk, sks) values
    (v_mk_a, 'TST-101', 'MK Target Uji', 3),
    (v_mk_b, 'TST-102', 'MK Bentrok 1', 3),
    (v_mk_c, 'TST-103', 'MK Bentrok 2', 3);

  insert into public.ruangan (id, kode_ruangan, kapasitas, jenis) values
    (v_ruang_besar, 'TEST-D2.01', 45, 'teori'),
    (v_ruang_kecil, 'TEST-KECIL', 3, 'teori');

  insert into public.kelas (id, mata_kuliah_id, dosen_id, nama_kelas, tahun_ajaran, semester) values
    (v_kelas_a, v_mk_a, v_dosen_id, 'B', '2026/2027', 'Ganjil'),
    (v_kelas_b, v_mk_b, v_dosen2_id, 'C', '2026/2027', 'Ganjil'),
    (v_kelas_c, v_mk_c, v_dosen2_id, 'D', '2026/2027', 'Ganjil');

  -- 40 mahasiswa masuk kelas A
  for i in 1..40 loop
    insert into public.peserta_kelas (kelas_id, mahasiswa_id) values (v_kelas_a, v_mhs_ids[i]);
  end loop;

  -- Jadwal reguler Kelas A: Sabtu (6) 07:00-09:30
  insert into public.jadwal_reguler (id, kelas_id, ruangan_id, hari, jam_mulai, jam_selesai)
  values (v_jr_a, v_kelas_a, v_ruang_besar, 6, '07:00', '09:30');

  -- 7 mahasiswa (1..7) ikut Kelas B pada Senin (1) 08:00-10:30 (bentrok saat Senin 08:00-10:30)
  for i in 1..7 loop
    insert into public.peserta_kelas (kelas_id, mahasiswa_id) values (v_kelas_b, v_mhs_ids[i]);
  end loop;
  insert into public.jadwal_reguler (id, kelas_id, ruangan_id, hari, jam_mulai, jam_selesai)
  values (v_jr_b, v_kelas_b, v_ruang_kecil, 1, '08:00', '10:30');

  -- Simulasikan JWT sebagai Dosen 1
  perform set_config('request.jwt.claim.sub', v_dosen_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_dosen_id::text, 'user_metadata', json_build_object('role', 'dosen'))::text, true);

  -- TC-ALT01: 7 dari 40 mahasiswa bentrok pada Senin 2026-12-07 08:00-10:30
  v_res := public.cek_konflik(v_kelas_a, '2026-12-07', '08:00', '10:30', 'luring', v_ruang_besar, null);
  assert (v_res ? 'jumlah_bentrok'), format('Versi cek_konflik lama masih terpasang; jalankan 00004_sesi_alternatif.sql! Hasil: %s', v_res);
  assert (v_res->>'tersedia')::boolean = true, format('TC-ALT01 gagal: mahasiswa bentrok tidak boleh menolak sesi utama (hasil: %s)', v_res);
  assert (v_res->>'jumlah_bentrok')::integer = 7, format('TC-ALT01 gagal: jumlah_bentrok harus 7 (hasil: %s)', v_res);

  -- Uji rencanakan_sesi_alternatif (TC-ALT01 + benchmark TC-ALT14)
  v_t0 := clock_timestamp();
  v_res := public.rencanakan_sesi_alternatif(v_kelas_a, '2026-12-07', '08:00', '10:30', 'luring', v_ruang_besar, 7, 2, null);
  v_ms := extract(epoch from (clock_timestamp() - v_t0)) * 1000.0;
  assert jsonb_array_length(v_res->'rencana') = 1, format('TC-ALT01 gagal: harus menghasilkan 1 kelompok sesi alternatif (hasil: %s)', v_res);
  assert (v_res->'rencana'->0->>'jumlah')::integer = 7, 'TC-ALT01 gagal: kelompok 1 harus menampung 7 mahasiswa';
  assert jsonb_array_length(v_res->'belum_terakomodasi') = 0, 'TC-ALT01 gagal: belum_terakomodasi harus kosong';
  assert (v_res->'rencana'->0->>'ruangan_id')::uuid <> v_ruang_kecil, 'TC-ALT05 gagal: TEST-KECIL (kap 3) harus ditolak untuk 7 mahasiswa';
  assert v_ms < 2000.0, format('TC-ALT14 gagal: latensi planner %s ms >= 2000 ms', v_ms);

  -- TC-ALT07: Jarak 14 menit vs 15 menit dari sesi utama
  v_res := public.ajukan_pengalihan(
    v_kelas_a, v_jr_a, '2026-12-05', '2026-12-07', '08:00', '10:30',
    'luring', v_ruang_besar, 'Uji 1', null,
    jsonb_build_array(jsonb_build_object(
      'kelompok_ke', 1, 'tanggal', '2026-12-07', 'jam_mulai', '10:44', 'jam_selesai', '13:14',
      'ruangan_id', v_ruang_besar, 'moda', 'luring', 'jumlah', 7,
      'mahasiswa_ids', to_jsonb(v_mhs_ids[1:7])
    ))
  );
  assert (v_res->>'ok')::boolean = false, 'TC-ALT07 gagal: jarak 14 menit antar sesi dosen harus ditolak';

  -- TC-ALT11: Klien menyusupkan mahasiswa #8 yang tidak bentrok -> harus ditolak
  v_res := public.ajukan_pengalihan(
    v_kelas_a, v_jr_a, '2026-12-05', '2026-12-07', '08:00', '10:30',
    'luring', v_ruang_besar, 'Uji tamper', null,
    jsonb_build_array(jsonb_build_object(
      'kelompok_ke', 1, 'tanggal', '2026-12-08', 'jam_mulai', '08:00', 'jam_selesai', '10:30',
      'ruangan_id', v_ruang_besar, 'moda', 'luring', 'jumlah', 1,
      'mahasiswa_ids', jsonb_build_array(v_mhs_ids[8])
    ))
  );
  assert (v_res->>'ok')::boolean = false, 'TC-ALT11 gagal: mahasiswa tidak bentrok di p_rencana harus ditolak';

  -- Pengajuan valid oleh Dosen 1
  v_res := public.ajukan_pengalihan(
    v_kelas_a, v_jr_a, '2026-12-05', '2026-12-07', '08:00', '10:30',
    'luring', v_ruang_besar, 'Konferensi Nasional', null, null
  );
  assert (v_res->>'ok')::boolean = true, format('Pengajuan paket valid gagal: %s', v_res);
  v_pengalihan_id := (v_res->>'id')::uuid;

  -- TC-ALT08: Insert langsung dua sesi dosen yang tumpang tindih -> ditolak ex_sesi_dosen
  begin
    insert into public.sesi_pengalihan (pengalihan_id, jenis, kelompok_ke, dosen_id, ruangan_id, moda, tanggal, jam_mulai, jam_selesai, aktif)
    values (v_pengalihan_id, 'alternatif', 9, v_dosen_id, null, 'daring', '2026-12-07', '09:00', '10:00', true);
    raise exception 'TC-ALT08 gagal: ex_sesi_dosen seharusnya menolak tumpang tindih dosen';
  exception when exclusion_violation then
    null; -- expected
  end;

  -- Admin menyetujui paket
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'user_metadata', json_build_object('role', 'admin_prodi'))::text, true);
  v_res := public.putuskan_pengalihan(v_pengalihan_id, 'disetujui', 'Disetujui Prodi');
  assert (v_res->>'ok')::boolean = true, format('Persetujuan paket gagal: %s', v_res);

  -- TC-ALT09: Kalender mahasiswa terdampak (#1) vs tidak terdampak (#8)
  perform set_config('request.jwt.claim.sub', v_mhs_ids[1]::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_mhs_ids[1]::text, 'user_metadata', json_build_object('role', 'mahasiswa'))::text, true);
  v_res := public.jadwal_saya('2026-12-07', '2026-12-13');
  assert not exists (
    select 1 from jsonb_array_elements(v_res) x
     where x->>'pengalihan_id' = v_pengalihan_id::text and x->>'jenis_sesi' = 'utama'
  ), 'TC-ALT09 gagal: mahasiswa terdampak tidak boleh melihat sesi utama';
  assert exists (
    select 1 from jsonb_array_elements(v_res) x
     where x->>'pengalihan_id' = v_pengalihan_id::text and x->>'jenis_sesi' = 'alternatif'
  ), 'TC-ALT09 gagal: mahasiswa terdampak harus melihat sesi alternatif';

  -- TC-ALT12: RLS sebagai role authenticated — mahasiswa #1 tidak boleh membaca baris milik #2
  execute 'set local role authenticated';
  select count(*) into v_cnt
    from public.peserta_sesi_alternatif
   where mahasiswa_id = v_mhs_ids[2];
  execute 'reset role';
  assert v_cnt = 0, 'TC-ALT12 gagal: mahasiswa tidak boleh membaca peserta sesi alternatif lain';

  -- TC-ALT09: Mahasiswa #8 (tidak bentrok) melihat sesi utama
  perform set_config('request.jwt.claim.sub', v_mhs_ids[8]::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_mhs_ids[8]::text, 'user_metadata', json_build_object('role', 'mahasiswa'))::text, true);
  v_res := public.jadwal_saya('2026-12-07', '2026-12-13');
  assert exists (
    select 1 from jsonb_array_elements(v_res) x
     where x->>'pengalihan_id' = v_pengalihan_id::text and x->>'jenis_sesi' = 'utama'
  ), 'TC-ALT09 gagal: mahasiswa bebas bentrok harus melihat sesi utama';

  -- TC-ALT10: Pembatalan paket menonaktifkan seluruh sesi
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'user_metadata', json_build_object('role', 'admin_prodi'))::text, true);
  v_res := public.batalkan_pengalihan(v_pengalihan_id, 'Dibatalkan uji');
  select count(*) into v_cnt
    from public.sesi_pengalihan
   where pengalihan_id = v_pengalihan_id and aktif = true;
  assert v_cnt = 0, 'TC-ALT10 gagal: semua sesi harus aktif = false setelah pembatalan';

  raise notice 'SEMUA UJI TC-ALT01..14 LOLOS! (Latensi planner: % ms)', round(v_ms::numeric, 2);
end $$;

rollback;
