-- ============================================================================
-- SIP-KP: Fix Approval Self-Conflict Bug in cek_konflik & putuskan_pengalihan
-- ============================================================================
-- MASALAH:
-- Saat Admin menyetujui pengajuan di Antrean Verifikasi, fungsi putuskan_pengalihan
-- memanggil cek_konflik untuk memvalidasi ulang ketersediaan ruangan & waktu.
-- Namun, cek_konflik sebelumnya tidak mengecualikan pengajuan yang sedang diproses
-- itu sendiri (yang kamarnya sudah dikunci sementara status 'menunggu').
-- Akibatnya, sistem mendeteksi "bentrok dengan dirinya sendiri", membatalkan
-- persetujuan dan memunculkan galat "Terjadi bentrok baru saat verifikasi ulang".
--
-- SOLUSI:
-- Menambahkan parameter opsional `p_kecualikan_pengalihan_id uuid default null`
-- pada `cek_konflik`, dan meneruskan `p_id` saat `putuskan_pengalihan` berjalan.
-- ============================================================================

-- 0. Hapus versi lama agar tidak terjadi ambiguitas / duplicate overload (Error 42725)
drop function if exists public.cek_konflik(uuid, date, time, time, moda_kuliah, uuid);
drop function if exists public.cek_konflik(uuid, date, time, time, moda_kuliah, uuid, uuid);

-- 1. Perbarui fungsi cek_konflik dengan parameter p_kecualikan_pengalihan_id
create or replace function public.cek_konflik(
  p_kelas_id                  uuid,
  p_tanggal                   date,
  p_jam_mulai                 time,
  p_jam_selesai               time,
  p_moda                      moda_kuliah,
  p_ruangan_id                uuid default null,
  p_kecualikan_pengalihan_id  uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hari        smallint;
  v_dosen_id    uuid;
  v_delta       interval := interval '15 minutes';
  v_konflik     jsonb := '[]'::jsonb;
  v_tersedia    boolean := true;
  v_rec         record;
  v_count       integer;
  v_kapasitas   integer;
  v_jumlah_mhs  integer;
begin
  -- Dapatkan hari ISO dari tanggal
  v_hari := extract(isodow from p_tanggal)::smallint;

  -- Dapatkan dosen_id dari kelas
  select dosen_id into v_dosen_id
    from public.kelas
   where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  -- =======================================================================
  -- DIMENSI 1: KONFLIK DOSEN
  -- =======================================================================

  -- 1a. Cek jadwal reguler LAIN dari dosen yang sama, hari yang sama
  for v_rec in
    select
      jr.id,
      jr.jam_mulai as mulai,
      jr.jam_selesai as selesai,
      mk.nama_mk,
      k.nama_kelas
    from public.jadwal_reguler jr
    join public.kelas k on k.id = jr.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where k.dosen_id = v_dosen_id
      and jr.kelas_id <> p_kelas_id         -- kelas lain
      and jr.hari = v_hari
      and jr.jam_mulai < p_jam_selesai + v_delta
      and jr.jam_selesai > p_jam_mulai - v_delta
      and not exists (
        select 1 from public.pengalihan_jadwal pj
         where pj.jadwal_reguler_id = jr.id
           and pj.tanggal_asli = p_tanggal
           and pj.status = 'disetujui'
      )
  loop
    v_tersedia := false;
    v_konflik := v_konflik || jsonb_build_object(
      'jenis', 'dosen',
      'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ')',
      'rentang', v_rec.mulai::text || ' - ' || v_rec.selesai::text,
      'jumlah', 1
    );
  end loop;

  -- 1b. Cek pengalihan aktif LAIN dari dosen yang sama pada tanggal yang sama
  for v_rec in
    select
      pj.id,
      pj.jam_mulai as mulai,
      pj.jam_selesai as selesai,
      mk.nama_mk,
      k.nama_kelas
    from public.pengalihan_jadwal pj
    join public.kelas k on k.id = pj.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where k.dosen_id = v_dosen_id
      and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
      and pj.kelas_id <> p_kelas_id
      and pj.tanggal_pengganti = p_tanggal
      and pj.status in ('menunggu', 'disetujui')
      and (pj.status = 'disetujui' or pj.locked_until > now())
      and pj.jam_mulai < p_jam_selesai + v_delta
      and pj.jam_selesai > p_jam_mulai - v_delta
  loop
    v_tersedia := false;
    v_konflik := v_konflik || jsonb_build_object(
      'jenis', 'dosen',
      'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ') [pengalihan]',
      'rentang', v_rec.mulai::text || ' - ' || v_rec.selesai::text,
      'jumlah', 1
    );
  end loop;

  -- =======================================================================
  -- DIMENSI 2: KONFLIK MAHASISWA
  -- =======================================================================

  -- 2a. Mahasiswa yang bentrok lewat jadwal reguler kelas LAIN
  select count(distinct pk_target.mahasiswa_id) into v_count
  from public.peserta_kelas pk_target
  join public.peserta_kelas pk_other on pk_other.mahasiswa_id = pk_target.mahasiswa_id
                                    and pk_other.kelas_id <> p_kelas_id
  join public.jadwal_reguler jr on jr.kelas_id = pk_other.kelas_id
  where pk_target.kelas_id = p_kelas_id
    and jr.hari = v_hari
    and jr.jam_mulai < p_jam_selesai + v_delta
    and jr.jam_selesai > p_jam_mulai - v_delta
    and not exists (
      select 1 from public.pengalihan_jadwal pj
       where pj.jadwal_reguler_id = jr.id
         and pj.tanggal_asli = p_tanggal
         and pj.status = 'disetujui'
    );

  if v_count > 0 then
    v_tersedia := false;
    v_konflik := v_konflik || jsonb_build_object(
      'jenis', 'mahasiswa',
      'pihak', 'Jadwal reguler kelas lain',
      'rentang', p_jam_mulai::text || ' - ' || p_jam_selesai::text,
      'jumlah', v_count
    );
  end if;

  -- 2b. Mahasiswa yang bentrok lewat pengalihan aktif di kelas LAIN
  select count(distinct pk_target.mahasiswa_id) into v_count
  from public.peserta_kelas pk_target
  join public.peserta_kelas pk_other on pk_other.mahasiswa_id = pk_target.mahasiswa_id
                                    and pk_other.kelas_id <> p_kelas_id
  join public.pengalihan_jadwal pj on pj.kelas_id = pk_other.kelas_id
  where pk_target.kelas_id = p_kelas_id
    and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
    and pj.tanggal_pengganti = p_tanggal
    and pj.status in ('menunggu', 'disetujui')
    and (pj.status = 'disetujui' or pj.locked_until > now())
    and pj.jam_mulai < p_jam_selesai + v_delta
    and pj.jam_selesai > p_jam_mulai - v_delta;

  if v_count > 0 then
    v_tersedia := false;
    v_konflik := v_konflik || jsonb_build_object(
      'jenis', 'mahasiswa',
      'pihak', 'Pengalihan kelas lain',
      'rentang', p_jam_mulai::text || ' - ' || p_jam_selesai::text,
      'jumlah', v_count
    );
  end if;

  -- =======================================================================
  -- DIMENSI 3: KONFLIK RUANGAN (hanya kalau luring)
  -- =======================================================================
  if p_moda = 'luring' and p_ruangan_id is not null then

    -- 3a. Jadwal reguler di ruangan yang sama, hari yang sama
    for v_rec in
      select
        jr.jam_mulai as mulai,
        jr.jam_selesai as selesai,
        mk.nama_mk,
        k.nama_kelas
      from public.jadwal_reguler jr
      join public.kelas k on k.id = jr.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      where jr.ruangan_id = p_ruangan_id
        and jr.hari = v_hari
        and jr.jam_mulai < p_jam_selesai + v_delta
        and jr.jam_selesai > p_jam_mulai - v_delta
        and not exists (
          select 1 from public.pengalihan_jadwal pj
           where pj.jadwal_reguler_id = jr.id
             and pj.tanggal_asli = p_tanggal
             and pj.status = 'disetujui'
        )
    loop
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ')',
        'rentang', v_rec.mulai::text || ' - ' || v_rec.selesai::text,
        'jumlah', 1
      );
    end loop;

    -- 3b. Pengalihan aktif di ruangan yang sama pada tanggal yang sama
    -- PENTING: Mengecualikan p_kecualikan_pengalihan_id agar tidak bentrok dengan diri sendiri
    for v_rec in
      select
        pj.jam_mulai as mulai,
        pj.jam_selesai as selesai,
        mk.nama_mk,
        k.nama_kelas
      from public.pengalihan_jadwal pj
      join public.kelas k on k.id = pj.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      where pj.ruangan_id = p_ruangan_id
        and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
        and pj.tanggal_pengganti = p_tanggal
        and pj.moda = 'luring'
        and pj.status in ('menunggu', 'disetujui')
        and (pj.status = 'disetujui' or pj.locked_until > now())
        and pj.jam_mulai < p_jam_selesai + v_delta
        and pj.jam_selesai > p_jam_mulai - v_delta
    loop
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ') [pengalihan]',
        'rentang', v_rec.mulai::text || ' - ' || v_rec.selesai::text,
        'jumlah', 1
      );
    end loop;

    -- 3c. Blokir ruangan yang overlap
    for v_rec in
      select
        br.keterangan,
        lower(br.rentang)::text as mulai,
        upper(br.rentang)::text as selesai
      from public.blokir_ruangan br
      where br.ruangan_id = p_ruangan_id
        and br.rentang && tsrange(
          p_tanggal + p_jam_mulai,
          p_tanggal + p_jam_selesai,
          '[)'
        )
    loop
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', coalesce(v_rec.keterangan, 'Blokir ruangan'),
        'rentang', v_rec.mulai || ' - ' || v_rec.selesai,
        'jumlah', 1
      );
    end loop;

    -- 3d. Cek kapasitas ruangan vs jumlah peserta kelas
    select kapasitas into v_kapasitas
      from public.ruangan where id = p_ruangan_id;

    select count(*) into v_jumlah_mhs
      from public.peserta_kelas where kelas_id = p_kelas_id;

    if v_jumlah_mhs > v_kapasitas then
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', 'Kapasitas ruangan (' || v_kapasitas || ') < jumlah peserta (' || v_jumlah_mhs || ')',
        'rentang', null,
        'jumlah', v_jumlah_mhs - v_kapasitas
      );
    end if;
  end if;

  return jsonb_build_object(
    'tersedia', v_tersedia,
    'konflik', v_konflik
  );
end;
$$;


-- 2. Perbarui fungsi putuskan_pengalihan agar meneruskan p_id ke cek_konflik
create or replace function public.putuskan_pengalihan(
  p_id        uuid,
  p_keputusan status_pengalihan,
  p_catatan   text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role       user_role;
  v_pengalihan record;
  v_cek        jsonb;
  v_mhs        record;
begin
  -- 1. Otorisasi: admin only
  v_role := auth_role();
  if v_role is null or v_role <> 'admin_prodi' then
    raise exception 'Hanya admin prodi yang boleh memutuskan pengalihan'
      using errcode = '42501';
  end if;

  -- 2. Validasi keputusan
  if p_keputusan not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan harus disetujui atau ditolak'
      using errcode = 'P0004';
  end if;

  -- 3. Ambil data pengalihan dengan lock
  select * into v_pengalihan
    from public.pengalihan_jadwal
   where id = p_id
     for update;

  if v_pengalihan is null then
    raise exception 'Pengalihan tidak ditemukan' using errcode = 'P0002';
  end if;

  if v_pengalihan.status <> 'menunggu' then
    raise exception 'Pengalihan sudah diproses (status: %)', v_pengalihan.status
      using errcode = 'P0003';
  end if;

  -- 4. Jika menyetujui: re-validasi konflik dengan mengecualikan p_id itu sendiri
  if p_keputusan = 'disetujui' then
    v_cek := cek_konflik(
      v_pengalihan.kelas_id,
      v_pengalihan.tanggal_pengganti,
      v_pengalihan.jam_mulai,
      v_pengalihan.jam_selesai,
      v_pengalihan.moda,
      v_pengalihan.ruangan_id,
      p_id -- Exclude pengalihan ini agar tidak mendeteksi diri sendiri sebagai bentrok
    );

    if not (v_cek->>'tersedia')::boolean then
      return jsonb_build_object(
        'ok', false,
        'pesan', 'Terdapat konflik baru, tidak bisa disetujui',
        'konflik', v_cek->'konflik'
      );
    end if;
  end if;

  -- 5. Update status
  update public.pengalihan_jadwal
     set status = p_keputusan,
         diverifikasi_oleh = auth.uid(),
         catatan_prodi = coalesce(p_catatan, catatan_prodi),
         locked_until = null::timestamptz, -- Lock dilepas / permanen (tipe timestamptz)
         updated_at = now()
   where id = p_id;

  -- 6. Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(),
    case p_keputusan when 'disetujui' then 'setujui' else 'tolak' end,
    'pengalihan_jadwal', p_id,
    jsonb_build_object(
      'keputusan', p_keputusan,
      'catatan', p_catatan
    )
  );

  -- 7. Notifikasi ke dosen pembuat
  perform buat_notifikasi(
    v_pengalihan.dibuat_oleh,
    case p_keputusan
      when 'disetujui' then 'Pengalihan Jadwal Disetujui'
      else 'Pengalihan Jadwal Ditolak'
    end,
    coalesce(p_catatan, 'Keputusan admin prodi: ' || p_keputusan),
    case p_keputusan when 'disetujui' then 'sukses' else 'peringatan' end,
    p_id
  );

  -- 8. Jika disetujui: notifikasi ke semua mahasiswa di kelas
  if p_keputusan = 'disetujui' then
    for v_mhs in
      select mahasiswa_id from public.peserta_kelas
       where kelas_id = v_pengalihan.kelas_id
    loop
      perform buat_notifikasi(
        v_mhs.mahasiswa_id,
        'Perubahan Jadwal Kuliah',
        'Jadwal kuliah Anda mengalami perubahan. Silakan cek jadwal terbaru.',
        'info',
        p_id
      );
    end loop;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- Izin Eksekusi dengan signature parameter yang spesifik
grant execute on function public.cek_konflik(uuid, date, time, time, moda_kuliah, uuid, uuid) to authenticated, anon;
grant execute on function public.putuskan_pengalihan(uuid, status_pengalihan, text) to authenticated;

-- Verifikasi status
select 'Fungsi cek_konflik dan putuskan_pengalihan Sukses Diperbarui!' as status;

