-- ============================================================================
-- Migration 00005: Pembatalan Hari H & Notifikasi Opsional Telegram Grup Kelas
-- Program Studi Teknik Informatika, Fakultas Teknik, UNUJA
-- ============================================================================
-- 1. Menambahkan kolom opsional telegram_chat_id pada tabel kelas
-- 2. Memperbarui batalkan_pengalihan agar:
--    - Dosen dapat membatalkan pada Hari H selama sesi belum berakhir (WIB)
--    - Admin Prodi dapat membatalkan darurat kapan saja dengan alasan tercatat
--    - Mahasiswa terdampak (sesi utama, sesi alternatif, tanpa sesi) otomatis
--      menerima notifikasi pembatalan ketika pengajuan 'disetujui' dibatalkan
--    - Slot ruangan & dosen langsung dilepas (trigger sinkron_aktif_sesi) dan
--      dosen dapat mengajukan jadwal pengganti baru untuk tanggal_asli yang sama
-- ============================================================================

-- 1. Kolom opsional ID Grup Telegram pada tabel kelas
alter table public.kelas
  add column if not exists telegram_chat_id text;

comment on column public.kelas.telegram_chat_id is
  'ID grup/channel Telegram opsional (misal: -1001234567890) untuk notifikasi pengalihan jadwal kelas';

-- 2. Perbarui RPC batalkan_pengalihan (mendukung pembatalan Hari H berbasis WIB)
create or replace function public.batalkan_pengalihan(
  p_id     uuid,
  p_alasan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role           public.user_role;
  v_pengalihan     record;
  v_now_wib        timestamp;
  v_sesi_end_wib   timestamp;
  v_alasan_bersih  text;
  v_mk_nama        text;
  v_kelas_nama     text;
  v_mhs            record;
  v_admin          record;
begin
  v_role := public.auth_role();
  if v_role is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  -- Ambil data pengalihan dengan lock
  select pj.*, mk.nama_mk, k.nama_kelas
    into v_pengalihan
    from public.pengalihan_jadwal pj
    join public.kelas k on k.id = pj.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
   where pj.id = p_id
     for update of pj;

  if v_pengalihan is null then
    raise exception 'Pengalihan tidak ditemukan' using errcode = 'P0002';
  end if;

  -- Otorisasi: dosen pemilik atau admin
  if v_role = 'dosen' and v_pengalihan.dibuat_oleh <> auth.uid() then
    raise exception 'Anda bukan pembuat pengalihan ini' using errcode = '42501';
  end if;

  if v_role = 'mahasiswa' then
    raise exception 'Mahasiswa tidak boleh membatalkan pengalihan' using errcode = '42501';
  end if;

  v_now_wib := now() at time zone 'Asia/Jakarta';
  v_sesi_end_wib := v_pengalihan.tanggal_pengganti + v_pengalihan.jam_selesai;
  v_mk_nama := coalesce(v_pengalihan.nama_mk, 'Mata Kuliah');
  v_kelas_nama := coalesce(v_pengalihan.nama_kelas, '-');
  v_alasan_bersih := coalesce(nullif(trim(p_alasan), ''), 'Tidak ada keterangan tambahan.');

  -- Validasi status & batas waktu pembatalan (mendukung Hari H sebelum sesi berakhir dalam WIB)
  if v_pengalihan.status = 'menunggu' then
    null;
  elsif v_pengalihan.status = 'disetujui' then
    if v_role = 'dosen' and v_sesi_end_wib <= v_now_wib then
      raise exception 'Tidak bisa membatalkan: waktu sesi kuliah pengganti sudah berakhir (WIB)'
        using errcode = 'P0003';
    end if;
    -- Admin Prodi tetap diizinkan melakukan pembatalan darurat bila diperlukan
  else
    raise exception 'Tidak bisa membatalkan: status saat ini adalah %', v_pengalihan.status
      using errcode = 'P0003';
  end if;

  -- Update status header (trigger trg_sinkron_aktif_sesi otomatis menonaktifkan seluruh sesi utama & alternatif)
  update public.pengalihan_jadwal
     set status = 'dibatalkan',
         locked_until = null,
         catatan_prodi = v_alasan_bersih,
         updated_at = now()
   where id = p_id;

  -- Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'batalkan', 'pengalihan_jadwal', p_id,
    jsonb_build_object(
      'status_sebelumnya', v_pengalihan.status,
      'dibatalkan_hari_h', (v_pengalihan.tanggal_pengganti = v_now_wib::date),
      'alasan', v_alasan_bersih
    )
  );

  -- Notifikasi ke dosen/admin
  if v_role = 'admin_prodi' then
    perform public.buat_notifikasi(
      v_pengalihan.dibuat_oleh,
      'Pengalihan Jadwal Dibatalkan Admin',
      v_mk_nama || ' (Kelas ' || v_kelas_nama || ') pada ' ||
        to_char(v_pengalihan.tanggal_pengganti, 'DD Mon YYYY') || ' dibatalkan. Alasan: ' || v_alasan_bersih,
      'peringatan',
      p_id
    );
  else
    for v_admin in
      select id from public.profiles where role = 'admin_prodi' and aktif
    loop
      perform public.buat_notifikasi(
        v_admin.id,
        case
          when v_pengalihan.tanggal_pengganti = v_now_wib::date then
            'Pembatalan Hari H oleh Dosen'
          else
            'Pengalihan Jadwal Dibatalkan oleh Dosen'
        end,
        v_mk_nama || ' (Kelas ' || v_kelas_nama || ') pada ' ||
          to_char(v_pengalihan.tanggal_pengganti, 'DD Mon YYYY') || ' dibatalkan. Alasan: ' || v_alasan_bersih,
        'peringatan',
        p_id
      );
    end loop;
  end if;

  -- Jika sebelumnya sudah 'disetujui', wajib beri tahu seluruh mahasiswa kelas (utama, alternatif, tanpa sesi)
  if v_pengalihan.status = 'disetujui' then
    for v_mhs in
      select pk.mahasiswa_id
        from public.peserta_kelas pk
       where pk.kelas_id = v_pengalihan.kelas_id
    loop
      perform public.buat_notifikasi(
        v_mhs.mahasiswa_id,
        case
          when v_pengalihan.tanggal_pengganti = v_now_wib::date then
            'Kuliah Pengganti Hari Ini Dibatalkan'
          else
            'Kuliah Pengganti Dibatalkan'
        end,
        'Sesi pengganti ' || v_mk_nama || ' (Kelas ' || v_kelas_nama || ') pada ' ||
          to_char(v_pengalihan.tanggal_pengganti, 'DD Mon YYYY') || ' dibatalkan. Alasan: ' ||
          v_alasan_bersih || ' Silakan tunggu jadwal pengganti terbaru di SIP-KP.',
        'peringatan',
        p_id
      );
    end loop;
  end if;

  return jsonb_build_object(
    'ok', true,
    'dibatalkan_hari_h', (v_pengalihan.tanggal_pengganti = v_now_wib::date),
    'sebelumnya_disetujui', (v_pengalihan.status = 'disetujui')
  );
end;
$$;

comment on function public.batalkan_pengalihan is
  'Membatalkan pengalihan jadwal (termasuk Hari H sebelum sesi berakhir WIB) dan memberi notifikasi ke mahasiswa bila sebelumnya disetujui';

grant execute on function public.batalkan_pengalihan(uuid, text) to authenticated;
