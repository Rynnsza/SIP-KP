-- ============================================================================
-- Migration 00006: Storage Bucket & RLS Policy untuk Lampiran Pengalihan
-- Bucket privat: lampiran-pengalihan (PDF / JPG / PNG, maks 5 MB)
-- ============================================================================
-- - Dosen: hanya dapat mengunggah (INSERT) dan membaca (SELECT) file di dalam
--          folder miliknya sendiri: {auth.uid()}/nama_file.pdf
-- - Admin Prodi: dapat membaca (SELECT) seluruh lampiran untuk verifikasi
-- ============================================================================

-- 1. Pastikan bucket privat tersedia (idempoten)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lampiran-pengalihan',
  'lampiran-pengalihan',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Hapus policy lama jika ada agar idempoten
drop policy if exists "lampiran_dosen_insert" on storage.objects;
drop policy if exists "lampiran_dosen_select_own" on storage.objects;
drop policy if exists "lampiran_admin_select_all" on storage.objects;

-- 3. Dosen boleh upload ke folder miliknya sendiri ({uid}/...)
create policy "lampiran_dosen_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'lampiran-pengalihan'
    and public.auth_role() = 'dosen'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Dosen boleh membaca lampiran miliknya sendiri
create policy "lampiran_dosen_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'lampiran-pengalihan'
    and public.auth_role() = 'dosen'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. Admin Prodi boleh membaca semua lampiran untuk review/verifikasi
create policy "lampiran_admin_select_all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'lampiran-pengalihan'
    and public.auth_role() = 'admin_prodi'
  );
