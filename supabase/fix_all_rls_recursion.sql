-- ============================================================================
-- SIP-KP: Perbaikan Tuntas Seluruh RLS Infinite Recursion
-- Mengatasi Galat 500 pada Dasbor Dosen, Mahasiswa, dan Admin
-- Jalankan SELURUH file ini di Supabase SQL Editor
-- ============================================================================

-- 1. Optimasi auth_role() agar membaca langsung dari JWT (tanpa query tabel)
create or replace function public.auth_role()
returns public.user_role
language sql stable
security definer
set search_path = public
as $$
  select coalesce(
    (nullif(auth.jwt() -> 'user_metadata' ->> 'role', ''))::public.user_role,
    (nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''))::public.user_role,
    (select role from public.profiles where id = auth.uid() limit 1)
  );
$$;

-- 2. PROFILES: Bebaskan dari dependensi subquery ke peserta_kelas
drop policy if exists "mhs_select_own_profile" on public.profiles;
drop policy if exists "dsn_select_profiles" on public.profiles;
drop policy if exists "adm_select_all_profiles" on public.profiles;
drop policy if exists "users_select_own_profile" on public.profiles;
drop policy if exists "dsn_select_mahasiswa" on public.profiles;
drop policy if exists "authenticated_read_profiles" on public.profiles;
drop policy if exists "users_update_own_profile" on public.profiles;
drop policy if exists "adm_update_profiles" on public.profiles;
drop policy if exists "adm_insert_profiles" on public.profiles;

-- Semua pengguna terautentikasi dapat melihat direktori profil kampus
create policy "authenticated_read_profiles"
  on public.profiles for select
  to authenticated
  using (true);

-- Pengguna hanya boleh mengedit profil mereka sendiri
create policy "users_update_own_profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Admin boleh mengelola profil
create policy "adm_manage_profiles"
  on public.profiles for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- 3. KELAS: Hilangkan circular subquery ke peserta_kelas
drop policy if exists "mhs_select_kelas" on public.kelas;
drop policy if exists "dsn_select_kelas" on public.kelas;
drop policy if exists "adm_all_kelas" on public.kelas;
drop policy if exists "authenticated_select_kelas" on public.kelas;
drop policy if exists "adm_manage_kelas" on public.kelas;

-- Katalog penawaran kelas semester dapat dibaca semua pengguna login
create policy "authenticated_select_kelas"
  on public.kelas for select
  to authenticated
  using (true);

create policy "adm_manage_kelas"
  on public.kelas for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- 4. PESERTA KELAS (KRS)
drop policy if exists "mhs_select_peserta" on public.peserta_kelas;
drop policy if exists "dsn_select_peserta" on public.peserta_kelas;
drop policy if exists "adm_all_peserta" on public.peserta_kelas;
drop policy if exists "mhs_select_own_peserta" on public.peserta_kelas;

create policy "mhs_select_own_peserta"
  on public.peserta_kelas for select
  to authenticated
  using (mahasiswa_id = auth.uid());

create policy "dsn_select_peserta"
  on public.peserta_kelas for select
  to authenticated
  using (
    kelas_id in (select id from public.kelas where dosen_id = auth.uid())
  );

create policy "adm_all_peserta"
  on public.peserta_kelas for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- 5. JADWAL REGULER
drop policy if exists "mhs_select_jadwal" on public.jadwal_reguler;
drop policy if exists "dsn_select_jadwal" on public.jadwal_reguler;
drop policy if exists "adm_all_jadwal" on public.jadwal_reguler;
drop policy if exists "authenticated_select_jadwal_reguler" on public.jadwal_reguler;
drop policy if exists "adm_manage_jadwal_reguler" on public.jadwal_reguler;

create policy "authenticated_select_jadwal_reguler"
  on public.jadwal_reguler for select
  to authenticated
  using (true);

create policy "adm_manage_jadwal_reguler"
  on public.jadwal_reguler for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- 6. PENGALIHAN JADWAL
drop policy if exists "mhs_select_pengalihan" on public.pengalihan_jadwal;
drop policy if exists "dsn_select_pengalihan" on public.pengalihan_jadwal;
drop policy if exists "dsn_insert_pengalihan" on public.pengalihan_jadwal;
drop policy if exists "adm_all_pengalihan" on public.pengalihan_jadwal;
drop policy if exists "authenticated_select_pengalihan" on public.pengalihan_jadwal;
drop policy if exists "dsn_update_own_pengalihan" on public.pengalihan_jadwal;

create policy "authenticated_select_pengalihan"
  on public.pengalihan_jadwal for select
  to authenticated
  using (true);

create policy "dsn_insert_pengalihan"
  on public.pengalihan_jadwal for insert
  to authenticated
  with check (
    dibuat_oleh = auth.uid()
    and public.auth_role() = 'dosen'
  );

create policy "dsn_update_own_pengalihan"
  on public.pengalihan_jadwal for update
  to authenticated
  using (
    dibuat_oleh = auth.uid()
    or public.auth_role() = 'admin_prodi'
  )
  with check (
    dibuat_oleh = auth.uid()
    or public.auth_role() = 'admin_prodi'
  );

-- 7. RUANGAN & MATA KULIAH
drop policy if exists "authenticated_select_mk" on public.mata_kuliah;
drop policy if exists "adm_all_mk" on public.mata_kuliah;
drop policy if exists "authenticated_read_mk" on public.mata_kuliah;
drop policy if exists "adm_manage_mk" on public.mata_kuliah;

create policy "authenticated_read_mk"
  on public.mata_kuliah for select
  to authenticated
  using (true);

create policy "adm_manage_mk"
  on public.mata_kuliah for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

drop policy if exists "authenticated_select_ruangan" on public.ruangan;
drop policy if exists "adm_all_ruangan" on public.ruangan;
drop policy if exists "authenticated_read_ruangan" on public.ruangan;
drop policy if exists "adm_manage_ruangan" on public.ruangan;

create policy "authenticated_read_ruangan"
  on public.ruangan for select
  to authenticated
  using (true);

create policy "adm_manage_ruangan"
  on public.ruangan for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- Verifikasi akhir
select 'RLS Sukses Diperbaiki!' as status;

