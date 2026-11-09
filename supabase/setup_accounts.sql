-- ============================================================================
-- SIP-KP: Script Setup Akun Lengkap (auth.users, auth.identities, profiles)
-- Jalankan file ini di Supabase SQL Editor
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_pw_hash text;
  v_has_provider_id boolean;
  v_admin_id uuid := '00000000-0000-0000-0000-000000000001';
  v_uid uuid;
  v_email text;
  v_nim text;
  v_nama text;
  i integer;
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
  -- 1. Buat hash bcrypt valid untuk Password123!
  begin
    v_pw_hash := extensions.crypt('Password123!', extensions.gen_salt('bf', 10));
  exception when others then
    v_pw_hash := crypt('Password123!', gen_salt('bf', 10));
  end;

  select exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'identities' and column_name = 'provider_id'
  ) into v_has_provider_id;

  -- 2. SETUP ADMIN PRODI
  v_email := 'adm001@login.sip-kp.example';
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token
  ) values (
    v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    v_email, v_pw_hash, now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"role":"admin_prodi","nama":"Biro Akademik FT"}'::jsonb,
    now(), now(), '', ''
  ) on conflict (id) do update set
    encrypted_password = excluded.encrypted_password,
    email = excluded.email,
    email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
    raw_app_meta_data = excluded.raw_app_meta_data,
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
  on conflict (id) do update set nama = excluded.nama, role = excluded.role, aktif = true;

  -- 3. SETUP 5 DOSEN
  for i in 1..5 loop
    v_uid := v_dosen_ids[i];
    v_email := v_dosen_nidn[i] || '@login.sip-kp.example';

    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token
    ) values (
      v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      v_email, v_pw_hash, now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role', 'dosen', 'nama', v_dosen_nama[i]),
      now(), now(), '', ''
    ) on conflict (id) do update set
      encrypted_password = excluded.encrypted_password,
      email = excluded.email,
      email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
      raw_app_meta_data = excluded.raw_app_meta_data,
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
    on conflict (id) do update set nama = excluded.nama, role = excluded.role, aktif = true;
  end loop;

  -- 4. SETUP 62 MAHASISWA
  for i in 1..62 loop
    v_uid := ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;
    v_nim := '2321400' || lpad(i::text, 3, '0');
    v_email := v_nim || '@login.sip-kp.example';
    v_nama := 'Mahasiswa ' || i;

    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token
    ) values (
      v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      v_email, v_pw_hash, now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role', 'mahasiswa', 'nama', v_nama),
      now(), now(), '', ''
    ) on conflict (id) do update set
      encrypted_password = excluded.encrypted_password,
      email = excluded.email,
      email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
      raw_app_meta_data = excluded.raw_app_meta_data,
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
    on conflict (id) do update set nama = excluded.nama, role = excluded.role, aktif = true;
  end loop;

  raise notice 'Setup Akun Selesai! Sebanyak 68 akun (Admin, 5 Dosen, 62 Mahasiswa) siap login dengan password: Password123!';
end $$;

-- Tampilkan verifikasi jumlah akun yang telah berhasil dibuat
select
  (select count(*) from auth.users where email like '%@login.sip-kp.example') as total_auth_users,
  (select count(*) from auth.identities where provider = 'email') as total_auth_identities,
  (select count(*) from public.profiles) as total_profiles;
