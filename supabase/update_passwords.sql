-- ============================================================================
-- SIP-KP: Update Password Semua Akun Menjadi 'Password123!'
-- Jalankan query ini di Supabase SQL Editor jika akun sudah dibuat
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_pw_hash text;
begin
  -- Buat hash bcrypt valid untuk Password123!
  begin
    v_pw_hash := extensions.crypt('Password123!', extensions.gen_salt('bf', 10));
  exception when others then
    v_pw_hash := crypt('Password123!', gen_salt('bf', 10));
  end;

  -- Perbarui semua akun SIP-KP di auth.users
  update auth.users
     set encrypted_password = v_pw_hash,
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at = now()
   where email like '%@login.sip-kp.example';

  raise notice 'Password untuk seluruh akun telah berhasil diperbarui ke: Password123!';
end $$;

