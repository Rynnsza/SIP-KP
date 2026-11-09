-- ============================================================================
-- SIP-KP: Script Perbaikan Otentikasi Supabase Auth & Identities (Revisi)
-- Mengatasi generated column 'confirmed_at' & sinkronisasi auth.identities
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_pw_hash text;
begin
  -- 1. Buat hash bcrypt valid untuk Password123!
  begin
    v_pw_hash := extensions.crypt('Password123!', extensions.gen_salt('bf', 10));
  exception when others then
    v_pw_hash := crypt('Password123!', gen_salt('bf', 10));
  end;

  -- 2. Perbarui seluruh pengguna SIP-KP di auth.users
  -- Catatan: jangan update kolom 'confirmed_at' karena merupakan generated column
  update auth.users
     set encrypted_password = v_pw_hash,
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb),
         aud = 'authenticated',
         role = 'authenticated',
         updated_at = now()
   where email like '%@login.sip-kp.example';

  -- 3. Hapus dan buat ulang data di auth.identities untuk semua akun SIP-KP
  delete from auth.identities
   where user_id in (select id from auth.users where email like '%@login.sip-kp.example');

  -- 4. Sisipkan identity resmi email sesuai versi skema Supabase
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'identities' and column_name = 'provider_id'
  ) then
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    select
      gen_random_uuid(),
      u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email),
      'email',
      u.id::text,
      now(),
      now(),
      now()
    from auth.users u
    where u.email like '%@login.sip-kp.example';
  else
    insert into auth.identities (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    select
      u.id::text,
      u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email),
      'email',
      now(),
      now(),
      now()
    from auth.users u
    where u.email like '%@login.sip-kp.example';
  end if;

  raise notice 'Sukses! Password dan identitas seluruh akun telah disinkronkan ke Password123!';
end $$;
