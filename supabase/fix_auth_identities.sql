-- ============================================================================
-- SIP-KP: Script Perbaikan Otentikasi Supabase Auth & Identities
-- Jalankan query ini di Supabase SQL Editor
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_pw_hash text;
  v_has_provider_id boolean;
  v_has_confirmed_at boolean;
  v_has_is_sso boolean;
  r record;
begin
  -- 1. Buat hash bcrypt valid untuk Password123!
  begin
    v_pw_hash := extensions.crypt('Password123!', extensions.gen_salt('bf', 10));
  exception when others then
    v_pw_hash := crypt('Password123!', gen_salt('bf', 10));
  end;

  -- 2. Deteksi kolom yang tersedia di auth.users & auth.identities
  select exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'identities' and column_name = 'provider_id'
  ) into v_has_provider_id;

  select exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'users' and column_name = 'confirmed_at'
  ) into v_has_confirmed_at;

  select exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'users' and column_name = 'is_sso_user'
  ) into v_has_is_sso;

  -- 3. Perbarui seluruh pengguna SIP-KP di auth.users
  update auth.users
     set encrypted_password = v_pw_hash,
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
         aud = 'authenticated',
         role = 'authenticated',
         updated_at = now()
   where email like '%@login.sip-kp.example';

  if v_has_confirmed_at then
    execute 'update auth.users set confirmed_at = now() where email like ''%@login.sip-kp.example'' and confirmed_at is null';
  end if;

  if v_has_is_sso then
    execute 'update auth.users set is_sso_user = false where email like ''%@login.sip-kp.example''';
  end if;

  -- 4. Pastikan setiap user memiliki pasangan di auth.identities (Kunci Login GoTrue)
  for r in select id, email from auth.users where email like '%@login.sip-kp.example' loop
    -- Hapus identity lama jika ada duplikasi/corrupted
    delete from auth.identities where user_id = r.id and provider = 'email';

    -- Sisipkan identity resmi email
    if v_has_provider_id then
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, %L, now(), now(), now())',
        r.id::text, r.id, jsonb_build_object('sub', r.id::text, 'email', r.email), 'email', r.id::text
      );
    else
      execute format(
        'insert into auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values (%L, %L, %L::jsonb, %L, now(), now(), now())',
        r.id::text, r.id, jsonb_build_object('sub', r.id::text, 'email', r.email), 'email'
      );
    end if;
  end loop;

  raise notice 'Sukses! auth.users dan auth.identities telah disinkronkan dengan password: Password123!';
end $$;
