-- ============================================================================
-- SIP-KP: Perbaikan RLS Infinite Recursion (Fix Galat 403 & 500)
-- Jalankan file ini di Supabase SQL Editor
-- ============================================================================

-- 1. Optimasi auth_role() agar membaca role langsung dari JWT session
--    sehingga tidak memicu query berulang (infinite recursion) ke tabel profiles / peserta_kelas.
create or replace function public.auth_role()
returns public.user_role
language sql stable
security definer
set search_path = public
as $$
  select coalesce(
    (nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''))::public.user_role,
    (nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''))::public.user_role,
    (select role from public.profiles where id = auth.uid() and aktif limit 1)
  );
$$;

comment on function public.auth_role() is
  'Mengembalikan user_role dari JWT metadata atau fallback ke tabel profiles (anti-recursion)';

-- 2. Perbaiki Policy pada public.profiles
drop policy if exists "mhs_select_own_profile" on public.profiles;
drop policy if exists "dsn_select_profiles" on public.profiles;
drop policy if exists "adm_select_all_profiles" on public.profiles;
drop policy if exists "users_select_own_profile" on public.profiles;
drop policy if exists "dsn_select_mahasiswa" on public.profiles;

-- Kebijakan 1: Setiap pengguna login DAPAT membaca profilnya sendiri secara langsung (id = auth.uid())
create policy "users_select_own_profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

-- Kebijakan 2: Dosen boleh membaca profil mahasiswa yang ada di kelasnya
create policy "dsn_select_mahasiswa"
  on public.profiles for select
  to authenticated
  using (
    auth_role() = 'dosen'
    and role = 'mahasiswa'
    and id in (
      select pk.mahasiswa_id
        from public.peserta_kelas pk
        join public.kelas k on k.id = pk.kelas_id
       where k.dosen_id = auth.uid()
    )
  );

-- Kebijakan 3: Admin Prodi boleh melihat semua profil
create policy "adm_select_all_profiles"
  on public.profiles for select
  to authenticated
  using (auth_role() = 'admin_prodi');

-- Kebijakan 4: Pengguna boleh mengupdate profilnya sendiri (nama, dll.)
drop policy if exists "users_update_own_profile" on public.profiles;
create policy "users_update_own_profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 3. Verifikasi fungsi auth_role()
select public.auth_role();

