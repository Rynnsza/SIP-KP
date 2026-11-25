-- ============================================================================
-- Migration 00003: RPC Functions & Scheduled Jobs
-- Sistem Informasi Pengalihan Jadwal Kuliah & Praktikum
-- ============================================================================
-- Semua fungsi menggunakan security definer agar dapat bypass RLS.
-- Otorisasi dicek secara manual via auth_role().
-- ============================================================================

-- --------------------------------------------------------------------------
-- 0. Helper: buat_notifikasi (internal, tidak dipanggil langsung oleh client)
-- --------------------------------------------------------------------------
create or replace function public.buat_notifikasi(
  p_user_id  uuid,
  p_judul    text,
  p_pesan    text    default '',
  p_jenis    text    default 'info',
  p_ref_id   uuid    default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.notifikasi (user_id, judul, pesan, jenis, ref_id)
  values (p_user_id, p_judul, p_pesan, p_jenis, p_ref_id)
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.buat_notifikasi is
  'Internal helper: membuat record notifikasi untuk user tertentu';

-- --------------------------------------------------------------------------
-- 1. cek_konflik — memeriksa konflik jadwal multi-dimensi
-- --------------------------------------------------------------------------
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
  --     Kecualikan jadwal yang sudah di-pengalihan (disetujui) pada tanggal ini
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
      -- Overlap dengan buffer
      and jr.jam_mulai < p_jam_selesai + v_delta
      and jr.jam_selesai > p_jam_mulai - v_delta
      -- Tidak ada pengalihan yang disetujui untuk sesi ini pada tanggal itu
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
      and pj.kelas_id <> p_kelas_id
      and pj.tanggal_pengganti = p_tanggal
      and pj.status in ('menunggu', 'disetujui')
      -- Overlap dengan buffer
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
  -- Kelas lain yang diikuti mahasiswa tsb
  join public.peserta_kelas pk_other on pk_other.mahasiswa_id = pk_target.mahasiswa_id
                                    and pk_other.kelas_id <> p_kelas_id
  join public.jadwal_reguler jr on jr.kelas_id = pk_other.kelas_id
  where pk_target.kelas_id = p_kelas_id
    and jr.hari = v_hari
    and jr.jam_mulai < p_jam_selesai + v_delta
    and jr.jam_selesai > p_jam_mulai - v_delta
    -- Tidak di-pengalihan pada tanggal itu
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
    and pj.tanggal_pengganti = p_tanggal
    and pj.status in ('menunggu', 'disetujui')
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
        -- Tidak di-pengalihan pada tanggal itu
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
        -- Khusus menunggu: hanya jika masih dalam lock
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

comment on function public.cek_konflik is
  'Memeriksa konflik multi-dimensi (dosen, mahasiswa, ruangan) untuk slot yang diusulkan';

-- --------------------------------------------------------------------------
-- 2. cari_slot_alternatif — mencari slot kosong yang tersedia
-- --------------------------------------------------------------------------
create or replace function public.cari_slot_alternatif(
  p_kelas_id       uuid,
  p_tanggal        date,
  p_durasi_menit   integer,
  p_hari_ke_depan  integer default 3,
  p_ruangan_id     uuid    default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_slots      jsonb := '[]'::jsonb;
  v_tanggal    date;
  v_jam        time;
  v_jam_akhir  time;
  v_durasi     interval;
  v_hari_dow   smallint;
  v_cek        jsonb;
  v_found      integer := 0;
  v_max        integer := 10;
  v_day_offset integer;
  v_candidate_dates date[];
  v_d          date;
begin
  v_durasi := (p_durasi_menit || ' minutes')::interval;

  -- Bangun daftar tanggal: weekdays dulu, lalu weekends
  v_candidate_dates := array[]::date[];
  -- Pass 1: weekdays
  for v_day_offset in 0..p_hari_ke_depan loop
    v_tanggal := p_tanggal + v_day_offset;
    v_hari_dow := extract(isodow from v_tanggal)::smallint;
    if v_hari_dow <= 5 then  -- Senin–Jumat
      v_candidate_dates := array_append(v_candidate_dates, v_tanggal);
    end if;
  end loop;
  -- Pass 2: weekends
  for v_day_offset in 0..p_hari_ke_depan loop
    v_tanggal := p_tanggal + v_day_offset;
    v_hari_dow := extract(isodow from v_tanggal)::smallint;
    if v_hari_dow > 5 then  -- Sabtu–Minggu
      v_candidate_dates := array_append(v_candidate_dates, v_tanggal);
    end if;
  end loop;

  -- Iterasi setiap tanggal kandidat
  foreach v_d in array v_candidate_dates loop
    exit when v_found >= v_max;

    -- Grid 15-menit dari 07:00 sampai 17:00
    v_jam := '07:00'::time;
    while v_jam + v_durasi <= '17:00'::time and v_found < v_max loop
      v_jam_akhir := (v_jam + v_durasi)::time;

      -- Cek luring jika ruangan_id diberikan
      if p_ruangan_id is not null then
        v_cek := cek_konflik(p_kelas_id, v_d, v_jam, v_jam_akhir, 'luring', p_ruangan_id);
        if (v_cek->>'tersedia')::boolean then
          v_slots := v_slots || jsonb_build_object(
            'tanggal', v_d,
            'jam_mulai', v_jam,
            'jam_selesai', v_jam_akhir,
            'ruangan_id', p_ruangan_id,
            'moda', 'luring'
          );
          v_found := v_found + 1;
        end if;
      else
        -- Cek tanpa ruangan spesifik (cek dosen + mahasiswa saja)
        v_cek := cek_konflik(p_kelas_id, v_d, v_jam, v_jam_akhir, 'daring', null);
        if (v_cek->>'tersedia')::boolean then
          v_slots := v_slots || jsonb_build_object(
            'tanggal', v_d,
            'jam_mulai', v_jam,
            'jam_selesai', v_jam_akhir,
            'ruangan_id', null,
            'moda', 'daring'
          );
          v_found := v_found + 1;
        end if;
      end if;

      v_jam := v_jam + interval '15 minutes';
    end loop;
  end loop;

  -- Jika tidak ada slot luring sama sekali dan ruangan diminta, tawarkan daring
  if v_found = 0 and p_ruangan_id is not null then
    foreach v_d in array v_candidate_dates loop
      exit when v_found >= v_max;
      v_jam := '07:00'::time;
      while v_jam + v_durasi <= '17:00'::time and v_found < v_max loop
        v_jam_akhir := (v_jam + v_durasi)::time;
        v_cek := cek_konflik(p_kelas_id, v_d, v_jam, v_jam_akhir, 'daring', null);
        if (v_cek->>'tersedia')::boolean then
          v_slots := v_slots || jsonb_build_object(
            'tanggal', v_d,
            'jam_mulai', v_jam,
            'jam_selesai', v_jam_akhir,
            'ruangan_id', null,
            'moda', 'daring'
          );
          v_found := v_found + 1;
        end if;
        v_jam := v_jam + interval '15 minutes';
      end loop;
    end loop;
  end if;

  return jsonb_build_object('slot', v_slots);
end;
$$;

comment on function public.cari_slot_alternatif is
  'Mencari slot waktu alternatif yang tidak konflik untuk pengalihan jadwal';

-- --------------------------------------------------------------------------
-- 3. ajukan_pengalihan — diajukan oleh dosen
-- --------------------------------------------------------------------------
create or replace function public.ajukan_pengalihan(
  p_kelas_id          uuid,
  p_jadwal_reguler_id uuid,
  p_tanggal_asli      date,
  p_tanggal_pengganti date,
  p_jam_mulai         time,
  p_jam_selesai       time,
  p_moda              moda_kuliah,
  p_ruangan_id        uuid    default null,
  p_alasan            text    default '',
  p_lampiran_path     text    default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role  user_role;
  v_dosen_id     uuid;
  v_cek          jsonb;
  v_id           uuid;
  v_locked       timestamptz;
  v_admin        record;
begin
  -- 1. Otorisasi: hanya dosen
  v_caller_role := auth_role();
  if v_caller_role is null or v_caller_role <> 'dosen' then
    raise exception 'Hanya dosen yang boleh mengajukan pengalihan'
      using errcode = '42501';  -- insufficient_privilege
  end if;

  -- 2. Validasi: dosen adalah pengampu kelas
  select dosen_id into v_dosen_id
    from public.kelas where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  if v_dosen_id <> auth.uid() then
    raise exception 'Anda bukan pengampu kelas ini' using errcode = '42501';
  end if;

  -- 3. Validasi parameter
  if p_moda = 'luring' and p_ruangan_id is null then
    raise exception 'Ruangan wajib diisi untuk moda luring' using errcode = '23502';
  end if;

  if p_jam_selesai <= p_jam_mulai then
    raise exception 'Jam selesai harus setelah jam mulai' using errcode = '23514';
  end if;

  -- 4. Lock ruangan (jika luring) untuk mencegah race condition
  if p_moda = 'luring' then
    perform id from public.ruangan where id = p_ruangan_id for update;

    -- Bersihkan lock kedaluwarsa pada ruangan ini
    update public.pengalihan_jadwal
       set status = 'kedaluwarsa', locked_until = null, updated_at = now()
     where ruangan_id = p_ruangan_id
       and status = 'menunggu'
       and locked_until < now();
  end if;

  -- 5. Cek konflik
  v_cek := cek_konflik(p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai, p_moda, p_ruangan_id);

  if not (v_cek->>'tersedia')::boolean then
    return jsonb_build_object(
      'ok', false,
      'konflik', v_cek->'konflik'
    );
  end if;

  -- 6. Insert pengalihan
  v_locked := now() + interval '24 hours';

  begin
    insert into public.pengalihan_jadwal (
      kelas_id, jadwal_reguler_id, ruangan_id, dibuat_oleh,
      moda, tanggal_asli, tanggal_pengganti,
      jam_mulai, jam_selesai, alasan, lampiran_path,
      status, locked_until
    ) values (
      p_kelas_id, p_jadwal_reguler_id, p_ruangan_id, auth.uid(),
      p_moda, p_tanggal_asli, p_tanggal_pengganti,
      p_jam_mulai, p_jam_selesai, p_alasan, p_lampiran_path,
      'menunggu', v_locked
    )
    returning id into v_id;
  exception
    when exclusion_violation then
      return jsonb_build_object(
        'ok', false,
        'konflik', jsonb_build_array(jsonb_build_object(
          'jenis', 'ruangan',
          'pihak', 'Slot ruangan sudah terpakai (exclusion constraint)',
          'rentang', p_jam_mulai::text || ' - ' || p_jam_selesai::text,
          'jumlah', 1
        ))
      );
    when unique_violation then
      return jsonb_build_object(
        'ok', false,
        'konflik', jsonb_build_array(jsonb_build_object(
          'jenis', 'duplikat',
          'pihak', 'Sudah ada pengalihan aktif untuk kelas ini pada tanggal tersebut',
          'rentang', p_tanggal_asli::text,
          'jumlah', 1
        ))
      );
  end;

  -- 7. Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'ajukan', 'pengalihan_jadwal', v_id,
    jsonb_build_object(
      'kelas_id', p_kelas_id,
      'tanggal_asli', p_tanggal_asli,
      'tanggal_pengganti', p_tanggal_pengganti,
      'moda', p_moda
    )
  );

  -- 8. Notifikasi ke semua admin prodi
  for v_admin in
    select id from public.profiles where role = 'admin_prodi' and aktif
  loop
    perform buat_notifikasi(
      v_admin.id,
      'Pengajuan Pengalihan Jadwal Baru',
      'Dosen mengajukan pengalihan jadwal. Silakan verifikasi.',
      'info',
      v_id
    );
  end loop;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'locked_until', v_locked
  );
end;
$$;

comment on function public.ajukan_pengalihan is
  'Dosen mengajukan pengalihan jadwal kuliah. Otomatis cek konflik dan kunci ruangan 24 jam.';

-- --------------------------------------------------------------------------
-- 4. batalkan_pengalihan — dibatalkan oleh dosen (pemilik) atau admin
-- --------------------------------------------------------------------------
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
  v_role         user_role;
  v_pengalihan   record;
begin
  v_role := auth_role();
  if v_role is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  -- Ambil data pengalihan dengan lock
  select * into v_pengalihan
    from public.pengalihan_jadwal
   where id = p_id
     for update;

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

  -- Status harus menunggu, atau disetujui (jika tanggal pengganti belum lewat)
  if v_pengalihan.status = 'menunggu' then
    -- OK
    null;
  elsif v_pengalihan.status = 'disetujui' then
    if v_pengalihan.tanggal_pengganti <= current_date then
      raise exception 'Tidak bisa membatalkan: tanggal pengganti sudah lewat'
        using errcode = 'P0003';
    end if;
  else
    raise exception 'Tidak bisa membatalkan: status saat ini adalah %', v_pengalihan.status
      using errcode = 'P0003';
  end if;

  -- Update status
  update public.pengalihan_jadwal
     set status = 'dibatalkan',
         locked_until = null,
         catatan_prodi = coalesce(p_alasan, catatan_prodi),
         updated_at = now()
   where id = p_id;

  -- Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'batalkan', 'pengalihan_jadwal', p_id,
    jsonb_build_object(
      'status_sebelumnya', v_pengalihan.status,
      'alasan', p_alasan
    )
  );

  -- Notifikasi ke pihak terkait
  if v_role = 'admin_prodi' then
    -- Beritahu dosen pembuat
    perform buat_notifikasi(
      v_pengalihan.dibuat_oleh,
      'Pengalihan Jadwal Dibatalkan',
      coalesce(p_alasan, 'Pengalihan dibatalkan oleh admin prodi.'),
      'peringatan',
      p_id
    );
  else
    -- Dosen membatalkan: beritahu admin
    declare v_admin record;
    begin
      for v_admin in
        select id from public.profiles where role = 'admin_prodi' and aktif
      loop
        perform buat_notifikasi(
          v_admin.id,
          'Pengalihan Jadwal Dibatalkan oleh Dosen',
          coalesce(p_alasan, 'Dosen membatalkan pengalihan.'),
          'info',
          p_id
        );
      end loop;
    end;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.batalkan_pengalihan is
  'Membatalkan pengalihan jadwal (oleh dosen pemilik atau admin prodi)';

-- --------------------------------------------------------------------------
-- 5. putuskan_pengalihan — admin menyetujui atau menolak
-- --------------------------------------------------------------------------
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

  -- 4. Jika menyetujui: re-validasi konflik
  if p_keputusan = 'disetujui' then
    v_cek := cek_konflik(
      v_pengalihan.kelas_id,
      v_pengalihan.tanggal_pengganti,
      v_pengalihan.jam_mulai,
      v_pengalihan.jam_selesai,
      v_pengalihan.moda,
      v_pengalihan.ruangan_id,
      p_id -- Exclude pengalihan ini dari cek bentrok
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
         -- Jika disetujui: lock permanen (NULL). Jika ditolak: lepas lock (NULL).
         locked_until = null::timestamptz,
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

comment on function public.putuskan_pengalihan is
  'Admin prodi menyetujui atau menolak pengajuan pengalihan jadwal';

-- --------------------------------------------------------------------------
-- 6. override_pengalihan — admin mengubah ruangan/moda pengalihan yang disetujui
-- --------------------------------------------------------------------------
create or replace function public.override_pengalihan(
  p_id          uuid,
  p_ruangan_id  uuid        default null,
  p_moda        moda_kuliah default null,
  p_alasan      text        default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role       user_role;
  v_pengalihan record;
  v_changes    jsonb := '{}'::jsonb;
begin
  -- 1. Otorisasi
  v_role := auth_role();
  if v_role is null or v_role <> 'admin_prodi' then
    raise exception 'Hanya admin prodi yang boleh override pengalihan'
      using errcode = '42501';
  end if;

  -- 2. Ambil data
  select * into v_pengalihan
    from public.pengalihan_jadwal
   where id = p_id
     for update;

  if v_pengalihan is null then
    raise exception 'Pengalihan tidak ditemukan' using errcode = 'P0002';
  end if;

  if v_pengalihan.status <> 'disetujui' then
    raise exception 'Override hanya untuk pengalihan yang sudah disetujui (status: %)', v_pengalihan.status
      using errcode = 'P0003';
  end if;

  -- 3. Terapkan perubahan
  if p_ruangan_id is not null then
    v_changes := v_changes || jsonb_build_object(
      'ruangan_lama', v_pengalihan.ruangan_id,
      'ruangan_baru', p_ruangan_id
    );
  end if;

  if p_moda is not null then
    v_changes := v_changes || jsonb_build_object(
      'moda_lama', v_pengalihan.moda,
      'moda_baru', p_moda
    );
  end if;

  update public.pengalihan_jadwal
     set ruangan_id = coalesce(p_ruangan_id, ruangan_id),
         moda = coalesce(p_moda, moda),
         updated_at = now()
   where id = p_id;

  -- Validasi constraint: jika moda luring, ruangan harus ada
  -- (ditangani oleh CHECK constraint ck_luring_wajib_ruangan)

  -- 4. Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'override', 'pengalihan_jadwal', p_id,
    v_changes || jsonb_build_object('alasan', p_alasan)
  );

  -- 5. Notifikasi ke dosen dan mahasiswa
  perform buat_notifikasi(
    v_pengalihan.dibuat_oleh,
    'Pengalihan Jadwal Di-override Admin',
    coalesce(p_alasan, 'Admin mengubah detail pengalihan.'),
    'peringatan',
    p_id
  );

  -- Notifikasi ke mahasiswa di kelas
  declare v_mhs record;
  begin
    for v_mhs in
      select mahasiswa_id from public.peserta_kelas
       where kelas_id = v_pengalihan.kelas_id
    loop
      perform buat_notifikasi(
        v_mhs.mahasiswa_id,
        'Perubahan Detail Jadwal Pengganti',
        coalesce(p_alasan, 'Detail jadwal pengganti telah diperbarui oleh admin.'),
        'info',
        p_id
      );
    end loop;
  end;

  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.override_pengalihan is
  'Admin prodi mengubah ruangan/moda pada pengalihan yang sudah disetujui';

-- --------------------------------------------------------------------------
-- 7. jadwal_saya — mengembalikan jadwal personal untuk rentang tanggal
-- --------------------------------------------------------------------------
create or replace function public.jadwal_saya(
  p_mulai   date,
  p_selesai date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role    user_role;
  v_uid     uuid := auth.uid();
  v_result  jsonb := '[]'::jsonb;
  v_rec     record;
  v_tgl     date;
  v_hari    smallint;
begin
  v_role := auth_role();
  if v_role is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  -- Iterasi setiap tanggal dalam rentang
  v_tgl := p_mulai;
  while v_tgl <= p_selesai loop
    v_hari := extract(isodow from v_tgl)::smallint;

    -- Jadwal reguler untuk hari ini
    for v_rec in
      select
        jr.id as jadwal_id,
        jr.kelas_id,
        mk.nama_mk,
        k.nama_kelas,
        jr.ruangan_id,
        r.kode_ruangan,
        jr.jam_mulai,
        jr.jam_selesai,
        -- Cek apakah ada pengalihan disetujui yang mengganti sesi ini
        (
          select pj.id from public.pengalihan_jadwal pj
           where pj.jadwal_reguler_id = jr.id
             and pj.tanggal_asli = v_tgl
             and pj.status = 'disetujui'
           limit 1
        ) as pengalihan_pengganti_id
      from public.jadwal_reguler jr
      join public.kelas k on k.id = jr.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      join public.ruangan r on r.id = jr.ruangan_id
      where jr.hari = v_hari
        and (
          -- Filter berdasarkan role
          (v_role = 'mahasiswa' and jr.kelas_id in (
            select kelas_id from public.peserta_kelas where mahasiswa_id = v_uid
          ))
          or
          (v_role = 'dosen' and k.dosen_id = v_uid)
          or
          (v_role = 'admin_prodi')
        )
    loop
      v_result := v_result || jsonb_build_object(
        'tanggal', v_tgl,
        'tipe', case
          when v_rec.pengalihan_pengganti_id is not null then 'dialihkan'
          else 'reguler'
        end,
        'jadwal_id', v_rec.jadwal_id,
        'kelas_id', v_rec.kelas_id,
        'nama_mk', v_rec.nama_mk,
        'nama_kelas', v_rec.nama_kelas,
        'ruangan_id', v_rec.ruangan_id,
        'kode_ruangan', v_rec.kode_ruangan,
        'jam_mulai', v_rec.jam_mulai,
        'jam_selesai', v_rec.jam_selesai,
        'moda', 'luring',
        'pengalihan_id', v_rec.pengalihan_pengganti_id
      );
    end loop;

    -- Pengalihan yang disetujui pada tanggal ini (sebagai jadwal pengganti)
    for v_rec in
      select
        pj.id as pengalihan_id,
        pj.kelas_id,
        mk.nama_mk,
        k.nama_kelas,
        pj.ruangan_id,
        r.kode_ruangan,
        pj.jam_mulai,
        pj.jam_selesai,
        pj.moda,
        pj.tanggal_asli
      from public.pengalihan_jadwal pj
      join public.kelas k on k.id = pj.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      left join public.ruangan r on r.id = pj.ruangan_id
      where pj.tanggal_pengganti = v_tgl
        and pj.status = 'disetujui'
        and (
          (v_role = 'mahasiswa' and pj.kelas_id in (
            select kelas_id from public.peserta_kelas where mahasiswa_id = v_uid
          ))
          or
          (v_role = 'dosen' and k.dosen_id = v_uid)
          or
          (v_role = 'admin_prodi')
        )
    loop
      v_result := v_result || jsonb_build_object(
        'tanggal', v_tgl,
        'tipe', 'pengganti',
        'pengalihan_id', v_rec.pengalihan_id,
        'kelas_id', v_rec.kelas_id,
        'nama_mk', v_rec.nama_mk,
        'nama_kelas', v_rec.nama_kelas,
        'ruangan_id', v_rec.ruangan_id,
        'kode_ruangan', v_rec.kode_ruangan,
        'jam_mulai', v_rec.jam_mulai,
        'jam_selesai', v_rec.jam_selesai,
        'moda', v_rec.moda,
        'tanggal_asli', v_rec.tanggal_asli
      );
    end loop;

    v_tgl := v_tgl + 1;
  end loop;

  return v_result;
end;
$$;

comment on function public.jadwal_saya is
  'Mengembalikan jadwal personal (reguler + pengalihan) untuk rentang tanggal';

-- --------------------------------------------------------------------------
-- 8. heatmap_konflik — data heatmap untuk admin
-- --------------------------------------------------------------------------
create or replace function public.heatmap_konflik(
  p_mulai    date,
  p_selesai  date,
  p_kelas_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role   user_role;
  v_result jsonb;
begin
  v_role := auth_role();
  if v_role is null or v_role <> 'admin_prodi' then
    raise exception 'Hanya admin prodi yang dapat melihat heatmap konflik'
      using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_result
  from (
    select
      extract(isodow from pj.tanggal_pengganti)::integer as hari,
      extract(hour from pj.jam_mulai)::integer as jam,
      count(*) as jumlah
    from public.pengalihan_jadwal pj
    where pj.tanggal_pengganti between p_mulai and p_selesai
      and pj.status in ('ditolak', 'kedaluwarsa', 'menunggu', 'disetujui')
      and (p_kelas_id is null or pj.kelas_id = p_kelas_id)
    group by
      extract(isodow from pj.tanggal_pengganti),
      extract(hour from pj.jam_mulai)
    order by hari, jam
  ) t;

  return v_result;
end;
$$;

comment on function public.heatmap_konflik is
  'Mengembalikan data heatmap pengalihan jadwal per hari dan jam (admin only)';

-- --------------------------------------------------------------------------
-- 9. tandai_notifikasi_dibaca — batch mark notifications as read
-- --------------------------------------------------------------------------
create or replace function public.tandai_notifikasi_dibaca(
  p_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.notifikasi
     set dibaca = true
   where id = any(p_ids)
     and user_id = auth.uid();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

comment on function public.tandai_notifikasi_dibaca is
  'Menandai notifikasi sebagai sudah dibaca (batch, hanya milik sendiri)';

-- --------------------------------------------------------------------------
-- 10. pg_cron: bersihkan lock kedaluwarsa setiap menit
-- --------------------------------------------------------------------------
-- Catatan: pg_cron hanya tersedia di Supabase hosted.
-- Uncomment jika pg_cron extension tersedia.
-- create extension if not exists pg_cron;
--
-- select cron.schedule(
--   'release-kunci-kedaluwarsa',
--   '* * * * *',
--   $$
--     update public.pengalihan_jadwal
--        set status = 'kedaluwarsa',
--            locked_until = null,
--            updated_at = now()
--      where status = 'menunggu'
--        and locked_until < now();
--   $$
-- );

-- Alternatif: fungsi yang bisa dipanggil oleh Edge Function / cron external
create or replace function public.release_kunci_kedaluwarsa()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.pengalihan_jadwal
     set status = 'kedaluwarsa',
         locked_until = null,
         updated_at = now()
   where status = 'menunggu'
     and locked_until < now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

comment on function public.release_kunci_kedaluwarsa is
  'Mengubah status menjadi kedaluwarsa untuk pengalihan yang lock-nya sudah habis. Dipanggil oleh pg_cron atau external cron.';

-- --------------------------------------------------------------------------
-- End of functions migration
-- --------------------------------------------------------------------------
