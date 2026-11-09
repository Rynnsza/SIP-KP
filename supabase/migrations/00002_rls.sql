-- ============================================================================
-- Migration 00002: Row-Level Security (RLS) Policies
-- Sistem Informasi Pengalihan Jadwal Kuliah & Praktikum
-- ============================================================================
-- Default-deny: semua tabel di-enable RLS, lalu policy ditambahkan
-- per-role sesuai kebutuhan bisnis.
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
    (select role from public.profiles where id = auth.uid() and aktif limit 1)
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

-- Setiap user authenticated boleh melihat profil dirinya sendiri (tanpa rekursi)
create policy "users_select_own_profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

-- Dosen: boleh melihat mahasiswa yang ada di kelas yang mereka ampu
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

-- Admin: boleh melihat semua profil
create policy "adm_select_all_profiles"
  on public.profiles for select
  to authenticated
  using (auth_role() = 'admin_prodi');

-- User: boleh update profil miliknya sendiri
create policy "users_update_own_profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Admin: boleh insert profil (via Edge Function admin-create-user)
create policy "adm_insert_profiles"
  on public.profiles for insert
  to authenticated
  with check (auth_role() = 'admin_prodi');

-- Admin: boleh update semua profil
create policy "adm_update_profiles"
  on public.profiles for update
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 3. MATA KULIAH
-- ==========================================================================

-- Mahasiswa & Dosen: boleh melihat semua mata kuliah (read-only reference data)
create policy "authenticated_select_mk"
  on public.mata_kuliah for select
  to authenticated
  using (auth_role() in ('mahasiswa', 'dosen'));

-- Admin: full access
create policy "adm_all_mk"
  on public.mata_kuliah for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 4. RUANGAN
-- ==========================================================================

-- Mahasiswa & Dosen: boleh melihat daftar ruangan
create policy "authenticated_select_ruangan"
  on public.ruangan for select
  to authenticated
  using (auth_role() in ('mahasiswa', 'dosen'));

-- Admin: full access
create policy "adm_all_ruangan"
  on public.ruangan for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 5. KELAS
-- ==========================================================================

-- Mahasiswa: hanya boleh melihat kelas yang mereka ikuti
create policy "mhs_select_kelas"
  on public.kelas for select
  to authenticated
  using (
    auth_role() = 'mahasiswa'
    and id in (
      select kelas_id from public.peserta_kelas
       where mahasiswa_id = auth.uid()
    )
  );

-- Dosen: hanya boleh melihat kelas yang mereka ampu
create policy "dsn_select_kelas"
  on public.kelas for select
  to authenticated
  using (
    auth_role() = 'dosen'
    and dosen_id = auth.uid()
  );

-- Admin: full access
create policy "adm_all_kelas"
  on public.kelas for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 6. PESERTA KELAS
-- ==========================================================================

-- Mahasiswa: hanya melihat baris miliknya
create policy "mhs_select_peserta"
  on public.peserta_kelas for select
  to authenticated
  using (
    auth_role() = 'mahasiswa'
    and mahasiswa_id = auth.uid()
  );

-- Dosen: melihat peserta kelas yang mereka ampu
create policy "dsn_select_peserta"
  on public.peserta_kelas for select
  to authenticated
  using (
    auth_role() = 'dosen'
    and kelas_id in (
      select id from public.kelas where dosen_id = auth.uid()
    )
  );

-- Admin: full access
create policy "adm_all_peserta"
  on public.peserta_kelas for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 7. JADWAL REGULER
-- ==========================================================================

-- Mahasiswa: melihat jadwal kelas yang mereka ikuti
create policy "mhs_select_jadwal"
  on public.jadwal_reguler for select
  to authenticated
  using (
    auth_role() = 'mahasiswa'
    and kelas_id in (
      select kelas_id from public.peserta_kelas
       where mahasiswa_id = auth.uid()
    )
  );

-- Dosen: melihat jadwal kelas yang mereka ampu
create policy "dsn_select_jadwal"
  on public.jadwal_reguler for select
  to authenticated
  using (
    auth_role() = 'dosen'
    and kelas_id in (
      select id from public.kelas where dosen_id = auth.uid()
    )
  );

-- Admin: full access
create policy "adm_all_jadwal"
  on public.jadwal_reguler for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 8. PENGALIHAN JADWAL
--    PENTING: Tidak ada INSERT/UPDATE/DELETE policy dari client!
--    Semua mutasi melalui RPC functions (security definer).
-- ==========================================================================

-- Mahasiswa: hanya melihat pengalihan yang DISETUJUI di kelas mereka
create policy "mhs_select_pengalihan"
  on public.pengalihan_jadwal for select
  to authenticated
  using (
    auth_role() = 'mahasiswa'
    and status = 'disetujui'
    and kelas_id in (
      select kelas_id from public.peserta_kelas
       where mahasiswa_id = auth.uid()
    )
  );

-- Dosen: melihat pengalihan yang mereka buat
create policy "dsn_select_pengalihan"
  on public.pengalihan_jadwal for select
  to authenticated
  using (
    auth_role() = 'dosen'
    and dibuat_oleh = auth.uid()
  );

-- Admin: melihat semua pengalihan
create policy "adm_select_pengalihan"
  on public.pengalihan_jadwal for select
  to authenticated
  using (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 9. BLOKIR RUANGAN
-- ==========================================================================

-- Dosen: boleh melihat (agar tahu ruangan mana yang diblokir)
create policy "dsn_select_blokir"
  on public.blokir_ruangan for select
  to authenticated
  using (auth_role() = 'dosen');

-- Admin: full access
create policy "adm_all_blokir"
  on public.blokir_ruangan for all
  to authenticated
  using (auth_role() = 'admin_prodi')
  with check (auth_role() = 'admin_prodi');

-- ==========================================================================
-- 10. NOTIFIKASI
-- ==========================================================================

-- Semua role: melihat notifikasi milik sendiri
create policy "user_select_notifikasi"
  on public.notifikasi for select
  to authenticated
  using (user_id = auth.uid());

-- Semua role: update (hanya field dibaca) notifikasi milik sendiri
-- Catatan: pembatasan kolom dilakukan di fungsi RPC tandai_notifikasi_dibaca
create policy "user_update_notifikasi"
  on public.notifikasi for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Tidak ada INSERT/DELETE dari client — dibuat oleh server functions

-- ==========================================================================
-- 11. AUDIT LOG
-- ==========================================================================

-- Admin: read-only
create policy "adm_select_audit"
  on public.audit_log for select
  to authenticated
  using (auth_role() = 'admin_prodi');

-- Tidak ada INSERT/UPDATE/DELETE dari client — dibuat oleh server functions

-- ==========================================================================
-- 12. STORAGE: Bucket lampiran-pengalihan
-- ==========================================================================

-- Buat bucket private untuk lampiran pengalihan jadwal
insert into storage.buckets (id, name, public)
values ('lampiran-pengalihan', 'lampiran-pengalihan', false)
on conflict (id) do nothing;

-- Dosen: upload file ke folder UID mereka sendiri
create policy "dsn_insert_lampiran"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'lampiran-pengalihan'
    and auth_role() = 'dosen'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Dosen: baca file di folder UID mereka sendiri
create policy "dsn_select_lampiran"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'lampiran-pengalihan'
    and auth_role() = 'dosen'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admin: baca semua file lampiran
create policy "adm_select_lampiran"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'lampiran-pengalihan'
    and auth_role() = 'admin_prodi'
  );

-- --------------------------------------------------------------------------
-- End of RLS migration
-- --------------------------------------------------------------------------
