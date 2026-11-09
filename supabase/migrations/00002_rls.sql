-- ============================================================================
-- Migration 00002: Row-Level Security (RLS) Policies
-- Sistem Informasi Pengalihan Jadwal Kuliah & Praktikum
-- FT Universitas Nurul Jadid (UNUJA)
-- ============================================================================

-- --------------------------------------------------------------------------
-- 0. Helper: auth_role() — mengembalikan role pengguna yang sedang login
-- --------------------------------------------------------------------------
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

comment on function public.auth_role() is
  'Mengembalikan user_role dari JWT metadata atau fallback ke tabel profiles (anti-recursion)';

-- --------------------------------------------------------------------------
-- 1. Enable RLS on ALL tables
-- --------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.mata_kuliah        enable row level security;
alter table public.ruangan            enable row level security;
alter table public.kelas              enable row level security;
alter table public.peserta_kelas      enable row level security;
alter table public.jadwal_reguler     enable row level security;
alter table public.pengalihan_jadwal  enable row level security;
alter table public.blokir_ruangan     enable row level security;
alter table public.notifikasi         enable row level security;
alter table public.audit_log          enable row level security;

-- ==========================================================================
-- 2. PROFILES
-- ==========================================================================
create policy "authenticated_read_profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "users_update_own_profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "adm_manage_profiles"
  on public.profiles for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 3. MATA KULIAH
-- ==========================================================================
create policy "authenticated_read_mk"
  on public.mata_kuliah for select
  to authenticated
  using (true);

create policy "adm_manage_mk"
  on public.mata_kuliah for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 4. RUANGAN
-- ==========================================================================
create policy "authenticated_read_ruangan"
  on public.ruangan for select
  to authenticated
  using (true);

create policy "adm_manage_ruangan"
  on public.ruangan for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 5. KELAS
-- ==========================================================================
create policy "authenticated_select_kelas"
  on public.kelas for select
  to authenticated
  using (true);

create policy "adm_manage_kelas"
  on public.kelas for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 6. PESERTA KELAS
-- ==========================================================================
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

-- ==========================================================================
-- 7. JADWAL REGULER
-- ==========================================================================
create policy "authenticated_select_jadwal_reguler"
  on public.jadwal_reguler for select
  to authenticated
  using (true);

create policy "adm_manage_jadwal_reguler"
  on public.jadwal_reguler for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 8. PENGALIHAN JADWAL
-- ==========================================================================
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

-- ==========================================================================
-- 9. BLOKIR RUANGAN
-- ==========================================================================
create policy "authenticated_select_blokir"
  on public.blokir_ruangan for select
  to authenticated
  using (true);

create policy "adm_manage_blokir"
  on public.blokir_ruangan for all
  to authenticated
  using (public.auth_role() = 'admin_prodi')
  with check (public.auth_role() = 'admin_prodi');

-- ==========================================================================
-- 10. NOTIFIKASI
-- ==========================================================================
create policy "users_select_own_notifikasi"
  on public.notifikasi for select
  to authenticated
  using (user_id = auth.uid());

create policy "users_update_own_notifikasi"
  on public.notifikasi for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ==========================================================================
-- 11. AUDIT LOG
-- ==========================================================================
create policy "adm_select_audit_log"
  on public.audit_log for select
  to authenticated
  using (public.auth_role() = 'admin_prodi');
