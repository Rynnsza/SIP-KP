-- ============================================================================
-- Migration 00004: Revisi Alur Sesi Alternatif (Prodi Teknik Informatika UNUJA)
-- ============================================================================
-- Mengubah alur dari "tolak kelas bila >= 1 mahasiswa bentrok" menjadi
-- "paket sesi kuliah pengganti sementara":
--   1. Sesi Utama     : slot untuk mayoritas mahasiswa yang bebas bentrok
--   2. Sesi Alternatif: 0..2 kelompok (greedy set cover) untuk mahasiswa bentrok
--   3. Tanpa Sesi     : mahasiswa belum terakomodasi untuk diputuskan Admin Prodi
--
-- Konteks Akademik TI FT UNUJA:
--   - Hari kuliah aktif : Sabtu (6), Minggu (7), Senin (1), Selasa (2), Rabu (3)
--   - Hari libur pesantren (fallback terakhir): Kamis (4), Jumat (5)
--   - Jam akademik WIB  : 07:00 - 17:00 WIB, grid 15 menit, buffer 15 menit tegas
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENUM & TABEL BARU
-- ----------------------------------------------------------------------------
do $$
begin
  create type public.jenis_sesi as enum ('utama', 'alternatif');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.sesi_pengalihan (
  id             uuid               primary key default gen_random_uuid(),
  pengalihan_id  uuid               not null references public.pengalihan_jadwal(id) on delete cascade,
  jenis          public.jenis_sesi  not null,
  kelompok_ke    smallint           not null default 0,
  dosen_id       uuid               not null references public.profiles(id) on delete cascade,
  ruangan_id     uuid               references public.ruangan(id) on delete set null,
  moda           public.moda_kuliah not null,
  tanggal        date               not null,
  jam_mulai      time               not null,
  jam_selesai    time               not null,
  aktif          boolean            not null default true,
  created_at     timestamptz        not null default now(),

  constraint ck_sesi_rentang check (jam_selesai > jam_mulai),
  constraint ck_sesi_luring_wajib_ruangan check (moda = 'daring' or ruangan_id is not null),
  constraint ck_sesi_jenis_kelompok check (
    (jenis = 'utama' and kelompok_ke = 0) or
    (jenis = 'alternatif' and kelompok_ke > 0)
  ),
  constraint uq_sesi_pengalihan_kelompok unique (pengalihan_id, kelompok_ke),

  slot_range tsrange generated always as (
    tsrange(tanggal + jam_mulai, tanggal + jam_selesai, '[)')
  ) stored,

  constraint ex_sesi_ruangan
    exclude using gist (ruangan_id with =, slot_range with &&)
    where (moda = 'luring' and aktif),

  constraint ex_sesi_dosen
    exclude using gist (dosen_id with =, slot_range with &&)
    where (aktif)
);

comment on table public.sesi_pengalihan is
  'Daftar sesi dalam satu paket pengalihan (0 = sesi utama, 1..n = sesi alternatif)';
comment on column public.sesi_pengalihan.dosen_id is
  'Denormalisasi terkendali dari kelas.dosen_id untuk menegakkan ex_sesi_dosen di tingkat basis data';

create table if not exists public.peserta_sesi_alternatif (
  sesi_id         uuid  not null references public.sesi_pengalihan(id) on delete cascade,
  mahasiswa_id    uuid  not null references public.profiles(id) on delete cascade,
  pengalihan_id   uuid  not null references public.pengalihan_jadwal(id) on delete cascade,
  alasan_bentrok  jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now(),

  primary key (sesi_id, mahasiswa_id),
  constraint uq_peserta_alt_per_pengalihan unique (pengalihan_id, mahasiswa_id)
);

comment on table public.peserta_sesi_alternatif is
  'Penempatan mahasiswa terdampak bentrok ke tepat satu sesi alternatif per pengajuan (BR-11)';

create table if not exists public.pengalihan_tanpa_sesi (
  pengalihan_id    uuid  not null references public.pengalihan_jadwal(id) on delete cascade,
  mahasiswa_id     uuid  not null references public.profiles(id) on delete cascade,
  alasan_bentrok   jsonb not null default '[]'::jsonb,
  penyelesaian     text  check (penyelesaian in ('dispensasi', 'daring', 'sesi_manual')),
  diputuskan_oleh  uuid  references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),

  primary key (pengalihan_id, mahasiswa_id)
);

comment on table public.pengalihan_tanpa_sesi is
  'Mahasiswa bentrok yang belum terakomodasi di sesi alternatif dan menunggu penyelesaian Admin Prodi (BR-14)';

-- Indeks pendukung performa
create index if not exists idx_sesi_pengalihan_paket
  on public.sesi_pengalihan (pengalihan_id);
create index if not exists idx_sesi_pengalihan_tanggal_aktif
  on public.sesi_pengalihan (tanggal, aktif);
create index if not exists idx_sesi_pengalihan_dosen_aktif
  on public.sesi_pengalihan (dosen_id, tanggal, aktif);
create index if not exists idx_sesi_pengalihan_ruangan_aktif
  on public.sesi_pengalihan (ruangan_id, tanggal, aktif);
create index if not exists idx_peserta_alt_mahasiswa
  on public.peserta_sesi_alternatif (mahasiswa_id, pengalihan_id);
create index if not exists idx_tanpa_sesi_pengalihan
  on public.pengalihan_tanpa_sesi (pengalihan_id, penyelesaian);

-- ----------------------------------------------------------------------------
-- 2. TRIGGER SINKRONISASI STATUS PAKET -> AKTIF SESI (BR-15)
-- ----------------------------------------------------------------------------
create or replace function public.sinkron_aktif_sesi()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.sesi_pengalihan
     set aktif = (new.status in ('menunggu', 'disetujui'))
   where pengalihan_id = new.id;
  return new;
end;
$$;

drop trigger if exists trg_sinkron_aktif_sesi on public.pengalihan_jadwal;
create trigger trg_sinkron_aktif_sesi
after update of status on public.pengalihan_jadwal
for each row execute function public.sinkron_aktif_sesi();

-- ----------------------------------------------------------------------------
-- 3. BACKFILL DATA LAMA (IDEMPOTEN)
-- ----------------------------------------------------------------------------
insert into public.sesi_pengalihan (
  pengalihan_id, jenis, kelompok_ke, dosen_id, ruangan_id, moda,
  tanggal, jam_mulai, jam_selesai, aktif
)
select
  p.id,
  'utama'::public.jenis_sesi,
  0,
  k.dosen_id,
  p.ruangan_id,
  p.moda,
  p.tanggal_pengganti,
  p.jam_mulai,
  p.jam_selesai,
  p.status in ('menunggu', 'disetujui')
from public.pengalihan_jadwal p
join public.kelas k on k.id = p.kelas_id
on conflict (pengalihan_id, kelompok_ke) do nothing;

-- ----------------------------------------------------------------------------
-- 4. ROW-LEVEL SECURITY (RLS) TABEL BARU (DEFAULT DENY)
-- ----------------------------------------------------------------------------
alter table public.sesi_pengalihan         enable row level security;
alter table public.peserta_sesi_alternatif enable row level security;
alter table public.pengalihan_tanpa_sesi   enable row level security;

-- Helper anti-recursion untuk cek apakah mahasiswa berhak melihat baris sesi_pengalihan
create or replace function public.mahasiswa_boleh_lihat_sesi(
  p_pengalihan_id uuid,
  p_sesi_id       uuid,
  p_jenis         public.jenis_sesi
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.pengalihan_jadwal pj
     where pj.id = p_pengalihan_id
       and pj.status = 'disetujui'
       and (
         (
           p_jenis = 'alternatif'
           and exists (
             select 1 from public.peserta_sesi_alternatif psa
              where psa.sesi_id = p_sesi_id
                and psa.mahasiswa_id = auth.uid()
           )
         )
         or
         (
           p_jenis = 'utama'
           and exists (
             select 1 from public.peserta_kelas pk
              where pk.kelas_id = pj.kelas_id
                and pk.mahasiswa_id = auth.uid()
           )
           and not exists (
             select 1 from public.peserta_sesi_alternatif psa
              where psa.pengalihan_id = pj.id
                and psa.mahasiswa_id = auth.uid()
           )
           and not exists (
             select 1 from public.pengalihan_tanpa_sesi pts
              where pts.pengalihan_id = pj.id
                and pts.mahasiswa_id = auth.uid()
           )
         )
       )
  );
$$;

-- RLS: sesi_pengalihan
drop policy if exists "sesi_adm_select" on public.sesi_pengalihan;
drop policy if exists "sesi_dsn_select" on public.sesi_pengalihan;
drop policy if exists "sesi_mhs_select" on public.sesi_pengalihan;

create policy "sesi_adm_select"
  on public.sesi_pengalihan for select
  to authenticated
  using (public.auth_role() = 'admin_prodi');

create policy "sesi_dsn_select"
  on public.sesi_pengalihan for select
  to authenticated
  using (
    public.auth_role() = 'dosen'
    and exists (
      select 1 from public.pengalihan_jadwal pj
       where pj.id = sesi_pengalihan.pengalihan_id
         and pj.dibuat_oleh = auth.uid()
    )
  );

create policy "sesi_mhs_select"
  on public.sesi_pengalihan for select
  to authenticated
  using (
    public.auth_role() = 'mahasiswa'
    and aktif
    and public.mahasiswa_boleh_lihat_sesi(pengalihan_id, id, jenis)
  );

-- RLS: peserta_sesi_alternatif
drop policy if exists "psa_adm_select" on public.peserta_sesi_alternatif;
drop policy if exists "psa_dsn_select" on public.peserta_sesi_alternatif;
drop policy if exists "psa_mhs_select" on public.peserta_sesi_alternatif;

create policy "psa_adm_select"
  on public.peserta_sesi_alternatif for select
  to authenticated
  using (public.auth_role() = 'admin_prodi');

create policy "psa_dsn_select"
  on public.peserta_sesi_alternatif for select
  to authenticated
  using (
    public.auth_role() = 'dosen'
    and exists (
      select 1 from public.pengalihan_jadwal pj
       where pj.id = peserta_sesi_alternatif.pengalihan_id
         and pj.dibuat_oleh = auth.uid()
    )
  );

create policy "psa_mhs_select"
  on public.peserta_sesi_alternatif for select
  to authenticated
  using (
    public.auth_role() = 'mahasiswa'
    and mahasiswa_id = auth.uid()
  );

-- RLS: pengalihan_tanpa_sesi (hanya Admin Prodi dan Dosen pembuat; mutasi via RPC)
drop policy if exists "pts_adm_select" on public.pengalihan_tanpa_sesi;
drop policy if exists "pts_dsn_select" on public.pengalihan_tanpa_sesi;

create policy "pts_adm_select"
  on public.pengalihan_tanpa_sesi for select
  to authenticated
  using (public.auth_role() = 'admin_prodi');

create policy "pts_dsn_select"
  on public.pengalihan_tanpa_sesi for select
  to authenticated
  using (
    public.auth_role() = 'dosen'
    and exists (
      select 1 from public.pengalihan_jadwal pj
       where pj.id = pengalihan_tanpa_sesi.pengalihan_id
         and pj.dibuat_oleh = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 5. HELPER INTERNAL ENGINE VALIDASI & PLANNER
-- ----------------------------------------------------------------------------

-- 5a. Helper: Daftar mahasiswa pada p_kelas_id yang bentrok pada slot (T, [m, s))
--     dengan buffer 15 menit tegas (< / >).
create or replace function public._bentrok_mahasiswa_pada_slot(
  p_kelas_id                 uuid,
  p_tanggal                  date,
  p_jam_mulai                time,
  p_jam_selesai              time,
  p_kecualikan_pengalihan_id uuid default null
)
returns table (
  mahasiswa_id uuid,
  nama         text,
  alasan       jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  with target_mhs as (
    select pk.mahasiswa_id, pr.nama
      from public.peserta_kelas pk
      join public.profiles pr on pr.id = pk.mahasiswa_id
     where pk.kelas_id = p_kelas_id
  ),
  bentrok_reguler as (
    select
      tm.mahasiswa_id,
      tm.nama,
      mk.nama_mk || ' (' || k.nama_kelas || ')' as nama_mk,
      to_char(jr.jam_mulai, 'HH24:MI') || '-' || to_char(jr.jam_selesai, 'HH24:MI') as rentang
    from target_mhs tm
    join public.peserta_kelas pk_other
      on pk_other.mahasiswa_id = tm.mahasiswa_id
     and pk_other.kelas_id <> p_kelas_id
    join public.jadwal_reguler jr
      on jr.kelas_id = pk_other.kelas_id
    join public.kelas k on k.id = jr.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where jr.hari = extract(isodow from p_tanggal)::smallint
      and jr.jam_mulai < (p_jam_selesai + interval '15 minutes')::time
      and jr.jam_selesai > (p_jam_mulai - interval '15 minutes')::time
      and not exists (
        select 1 from public.pengalihan_jadwal pj
         where pj.jadwal_reguler_id = jr.id
           and pj.tanggal_asli = p_tanggal
           and pj.status = 'disetujui'
      )
  ),
  bentrok_sesi_lain as (
    select
      tm.mahasiswa_id,
      tm.nama,
      mk.nama_mk || ' (' || k.nama_kelas || ')' ||
        case when sp.jenis = 'alternatif' then ' [Alternatif]' else ' [Pengganti]' end as nama_mk,
      to_char(sp.jam_mulai, 'HH24:MI') || '-' || to_char(sp.jam_selesai, 'HH24:MI') as rentang
    from target_mhs tm
    join public.sesi_pengalihan sp
      on sp.tanggal = p_tanggal
     and sp.aktif = true
     and sp.jam_mulai < (p_jam_selesai + interval '15 minutes')::time
     and sp.jam_selesai > (p_jam_mulai - interval '15 minutes')::time
    join public.pengalihan_jadwal pj
      on pj.id = sp.pengalihan_id
     and pj.kelas_id <> p_kelas_id
     and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
     and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
    join public.kelas k on k.id = pj.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where (
      (
        sp.jenis = 'alternatif'
        and exists (
          select 1 from public.peserta_sesi_alternatif psa
           where psa.sesi_id = sp.id
             and psa.mahasiswa_id = tm.mahasiswa_id
        )
      )
      or
      (
        sp.jenis = 'utama'
        and exists (
          select 1 from public.peserta_kelas pk_other
           where pk_other.kelas_id = pj.kelas_id
             and pk_other.mahasiswa_id = tm.mahasiswa_id
        )
        and not exists (
          select 1 from public.peserta_sesi_alternatif psa
           where psa.pengalihan_id = pj.id
             and psa.mahasiswa_id = tm.mahasiswa_id
        )
        and not exists (
          select 1 from public.pengalihan_tanpa_sesi pts
           where pts.pengalihan_id = pj.id
             and pts.mahasiswa_id = tm.mahasiswa_id
        )
      )
    )
  ),
  semua_bentrok as (
    select mahasiswa_id, nama, nama_mk, rentang from bentrok_reguler
    union all
    select mahasiswa_id, nama, nama_mk, rentang from bentrok_sesi_lain
  )
  select
    sb.mahasiswa_id,
    max(sb.nama) as nama,
    jsonb_agg(jsonb_build_object('nama_mk', sb.nama_mk, 'rentang', sb.rentang) order by sb.rentang, sb.nama_mk) as alasan
  from semua_bentrok sb
  group by sb.mahasiswa_id
  order by max(sb.nama);
$$;

-- 5b. Helper: Cek bentrok dosen dan ruangan/kapasitas pada sebuah slot
create or replace function public._cek_dosen_ruangan_slot(
  p_kelas_id                 uuid,
  p_tanggal                  date,
  p_jam_mulai                time,
  p_jam_selesai              time,
  p_moda                     public.moda_kuliah,
  p_ruangan_id               uuid    default null,
  p_jumlah_peserta_cek       integer default null,
  p_kecualikan_pengalihan_id uuid    default null,
  p_kecualikan_sesi_id       uuid    default null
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
  v_kapasitas   integer;
  v_peserta     integer;
begin
  v_hari := extract(isodow from p_tanggal)::smallint;

  select dosen_id into v_dosen_id
    from public.kelas
   where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  -- 1a. Jadwal reguler LAIN milik dosen pada hari yang sama
  for v_rec in
    select
      jr.jam_mulai as mulai,
      jr.jam_selesai as selesai,
      mk.nama_mk,
      k.nama_kelas
    from public.jadwal_reguler jr
    join public.kelas k on k.id = jr.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where k.dosen_id = v_dosen_id
      and jr.kelas_id <> p_kelas_id
      and jr.hari = v_hari
      and jr.jam_mulai < (p_jam_selesai + v_delta)::time
      and jr.jam_selesai > (p_jam_mulai - v_delta)::time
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
      'rentang', to_char(v_rec.mulai, 'HH24:MI') || ' - ' || to_char(v_rec.selesai, 'HH24:MI'),
      'jumlah', 1
    );
  end loop;

  -- 1b. Sesi pengalihan aktif LAIN milik dosen pada tanggal yang sama
  for v_rec in
    select
      sp.jam_mulai as mulai,
      sp.jam_selesai as selesai,
      mk.nama_mk,
      k.nama_kelas,
      sp.jenis
    from public.sesi_pengalihan sp
    join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
    join public.kelas k on k.id = pj.kelas_id
    join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
    where sp.dosen_id = v_dosen_id
      and sp.aktif = true
      and sp.tanggal = p_tanggal
      and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
      and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
      and (p_kecualikan_sesi_id is null or sp.id <> p_kecualikan_sesi_id)
      and sp.jam_mulai < (p_jam_selesai + v_delta)::time
      and sp.jam_selesai > (p_jam_mulai - v_delta)::time
  loop
    v_tersedia := false;
    v_konflik := v_konflik || jsonb_build_object(
      'jenis', 'dosen',
      'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ') [' || v_rec.jenis::text || ']',
      'rentang', to_char(v_rec.mulai, 'HH24:MI') || ' - ' || to_char(v_rec.selesai, 'HH24:MI'),
      'jumlah', 1
    );
  end loop;

  -- 2. Dimensi Ruangan & Kapasitas (khusus luring)
  if p_moda = 'luring' and p_ruangan_id is not null then
    -- 2a. Jadwal reguler di ruangan tersebut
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
        and jr.jam_mulai < (p_jam_selesai + v_delta)::time
        and jr.jam_selesai > (p_jam_mulai - v_delta)::time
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
        'rentang', to_char(v_rec.mulai, 'HH24:MI') || ' - ' || to_char(v_rec.selesai, 'HH24:MI'),
        'jumlah', 1
      );
    end loop;

    -- 2b. Sesi pengalihan aktif di ruangan tersebut
    for v_rec in
      select
        sp.jam_mulai as mulai,
        sp.jam_selesai as selesai,
        mk.nama_mk,
        k.nama_kelas,
        sp.jenis
      from public.sesi_pengalihan sp
      join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
      join public.kelas k on k.id = pj.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      where sp.ruangan_id = p_ruangan_id
        and sp.moda = 'luring'
        and sp.aktif = true
        and sp.tanggal = p_tanggal
        and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
        and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
        and (p_kecualikan_sesi_id is null or sp.id <> p_kecualikan_sesi_id)
        and sp.jam_mulai < (p_jam_selesai + v_delta)::time
        and sp.jam_selesai > (p_jam_mulai - v_delta)::time
    loop
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', v_rec.nama_mk || ' (' || v_rec.nama_kelas || ') [' || v_rec.jenis::text || ']',
        'rentang', to_char(v_rec.mulai, 'HH24:MI') || ' - ' || to_char(v_rec.selesai, 'HH24:MI'),
        'jumlah', 1
      );
    end loop;

    -- 2c. Blokir ruangan
    for v_rec in
      select
        br.keterangan,
        to_char(lower(br.rentang), 'HH24:MI') as mulai,
        to_char(upper(br.rentang), 'HH24:MI') as selesai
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

    -- 2d. Kapasitas ruangan
    select kapasitas into v_kapasitas
      from public.ruangan
     where id = p_ruangan_id;

    if v_kapasitas is null then
      v_tersedia := false;
      v_konflik := v_konflik || jsonb_build_object(
        'jenis', 'ruangan',
        'pihak', 'Ruangan tidak ditemukan',
        'rentang', null,
        'jumlah', 1
      );
    else
      if p_jumlah_peserta_cek is not null then
        v_peserta := p_jumlah_peserta_cek;
      else
        select count(*) into v_peserta
          from public.peserta_kelas
         where kelas_id = p_kelas_id;
      end if;

      if v_peserta > v_kapasitas then
        v_tersedia := false;
        v_konflik := v_konflik || jsonb_build_object(
          'jenis', 'kapasitas',
          'pihak', 'Kapasitas ruangan (' || v_kapasitas || ') < jumlah peserta sesi (' || v_peserta || ')',
          'rentang', null,
          'jumlah', v_peserta - v_kapasitas
        );
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'tersedia', v_tersedia,
    'konflik', v_konflik
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC: cek_konflik (DIPERBARUI)
--    Dimensi mahasiswa tidak lagi menjadi penolak; mengembalikan daftar
--    mahasiswa_bentrok + jumlah_bentrok + total_peserta.
-- ----------------------------------------------------------------------------
drop function if exists public.cek_konflik(uuid, date, time, time, moda_kuliah, uuid);
drop function if exists public.cek_konflik(uuid, date, time, time, moda_kuliah, uuid, uuid);

create or replace function public.cek_konflik(
  p_kelas_id                  uuid,
  p_tanggal                   date,
  p_jam_mulai                 time,
  p_jam_selesai               time,
  p_moda                      public.moda_kuliah,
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
  v_mhs_bentrok     jsonb := '[]'::jsonb;
  v_jumlah_bentrok  integer := 0;
  v_total_peserta   integer := 0;
  v_peserta_utama   integer := 0;
  v_cek_dr          jsonb;
begin
  select count(*) into v_total_peserta
    from public.peserta_kelas
   where kelas_id = p_kelas_id;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'mahasiswa_id', b.mahasiswa_id,
      'nama', b.nama,
      'alasan', b.alasan
    )), '[]'::jsonb),
    count(*)
  into v_mhs_bentrok, v_jumlah_bentrok
  from public._bentrok_mahasiswa_pada_slot(
    p_kelas_id,
    p_tanggal,
    p_jam_mulai,
    p_jam_selesai,
    p_kecualikan_pengalihan_id
  ) b;

  -- Peserta sesi utama adalah peserta kelas yang tidak bentrok (BR-11)
  v_peserta_utama := greatest(0, v_total_peserta - v_jumlah_bentrok);

  v_cek_dr := public._cek_dosen_ruangan_slot(
    p_kelas_id,
    p_tanggal,
    p_jam_mulai,
    p_jam_selesai,
    p_moda,
    p_ruangan_id,
    v_peserta_utama,
    p_kecualikan_pengalihan_id,
    null
  );

  return jsonb_build_object(
    'tersedia', (v_cek_dr->>'tersedia')::boolean,
    'konflik', v_cek_dr->'konflik',
    'mahasiswa_bentrok', v_mhs_bentrok,
    'jumlah_bentrok', v_jumlah_bentrok,
    'total_peserta', v_total_peserta
  );
end;
$$;

comment on function public.cek_konflik is
  'Validasi sesi utama: menolak hanya bila dosen/ruangan/kapasitas bentrok; mahasiswa bentrok dikembalikan sebagai daftar pengalihan ke sesi alternatif';

-- ----------------------------------------------------------------------------
-- 7. RPC: rencanakan_sesi_alternatif (BARU — Greedy Set Cover, Set-Based SQL)
--    Prioritas hari kuliah aktif UNUJA: Sabtu-Rabu (6,7,1,2,3),
--    fallback terakhir: Kamis-Jumat (4,5).
-- ----------------------------------------------------------------------------
create or replace function public.rencanakan_sesi_alternatif(
  p_kelas_id                 uuid,
  p_tanggal                  date,
  p_jam_mulai                time,
  p_jam_selesai              time,
  p_moda                     public.moda_kuliah,
  p_ruangan_id               uuid    default null,
  p_horizon_hari             integer default 7,
  p_maks_sesi                integer default 2,
  p_kecualikan_pengalihan_id uuid    default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dosen_id          uuid;
  v_durasi            interval;
  v_mhs_bentrok_arr   jsonb := '[]'::jsonb;
  v_sisa_ids          uuid[];
  v_alasan_map        jsonb := '{}'::jsonb;
  v_rencana           jsonb := '[]'::jsonb;
  v_belum             jsonb := '[]'::jsonb;
  v_opsi_daring       jsonb := '[]'::jsonb;
  v_chosen_sessions   jsonb := '[]'::jsonb;
  v_iter              integer := 0;
  v_best              record;
  v_rec               record;
  v_mid               uuid;
  v_horizon           integer := greatest(1, least(coalesce(p_horizon_hari, 7), 21));
  v_gmax              integer := greatest(0, least(coalesce(p_maks_sesi, 2), 5));
begin
  select dosen_id into v_dosen_id
    from public.kelas
   where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  v_durasi := p_jam_selesai - p_jam_mulai;
  if v_durasi <= interval '0 minutes' then
    raise exception 'Jam selesai harus setelah jam mulai' using errcode = '23514';
  end if;

  -- 1. Hitung B = mahasiswa yang bentrok pada sesi utama
  for v_rec in
    select mahasiswa_id, nama, alasan
      from public._bentrok_mahasiswa_pada_slot(
        p_kelas_id, p_tanggal, p_jam_mulai, p_jam_selesai, p_kecualikan_pengalihan_id
      )
  loop
    v_sisa_ids := array_append(coalesce(v_sisa_ids, array[]::uuid[]), v_rec.mahasiswa_id);
    v_alasan_map := jsonb_set(
      v_alasan_map,
      array[v_rec.mahasiswa_id::text],
      jsonb_build_object('nama', v_rec.nama, 'alasan', v_rec.alasan)
    );
    v_mhs_bentrok_arr := v_mhs_bentrok_arr || jsonb_build_object(
      'mahasiswa_id', v_rec.mahasiswa_id,
      'nama', v_rec.nama,
      'alasan', v_rec.alasan
    );
  end loop;

  if v_sisa_ids is null or cardinality(v_sisa_ids) = 0 then
    return jsonb_build_object(
      'mahasiswa_bentrok', '[]'::jsonb,
      'rencana', '[]'::jsonb,
      'belum_terakomodasi', '[]'::jsonb,
      'opsi_daring', '[]'::jsonb
    );
  end if;

  -- 2. Greedy Set Cover sampai v_sisa_ids kosong atau mencapai v_gmax
  while v_iter < v_gmax and cardinality(v_sisa_ids) > 0 loop
    v_iter := v_iter + 1;

    with
    -- Slot tanggal T+1 .. T+H, grid 15 menit 07:00..17:00
    kandidat_slot as (
      select
        d::date as tanggal,
        extract(isodow from d)::smallint as hari,
        case when extract(isodow from d)::smallint in (6, 7, 1, 2, 3) then 0 else 1 end as is_fallback_hari,
        (gs_time)::time as jam_mulai,
        (gs_time + v_durasi)::time as jam_selesai
      from generate_series(p_tanggal + 1, p_tanggal + v_horizon, interval '1 day') as d
      cross join generate_series(
        '2000-01-01 07:00:00'::timestamp,
        ('2000-01-01 17:00:00'::timestamp - v_durasi),
        interval '15 minutes'
      ) as gs_time
    ),
    -- Filter dosen bebas (reguler + sesi aktif lain + sesi utama + sesi alternatif terpilih, buffer 15m tegas)
    chosen_sesi as (
      select
        (x->>'tanggal')::date as tanggal,
        (x->>'jam_mulai')::time as jam_mulai,
        (x->>'jam_selesai')::time as jam_selesai
      from jsonb_array_elements(v_chosen_sessions) x
    ),
    slot_dosen_bebas as (
      select ks.*
        from kandidat_slot ks
       where not (
         -- Jarak dari sesi utama < 15 menit (BR-13, TC-ALT07)
         ks.tanggal = p_tanggal
         and ks.jam_mulai < (p_jam_selesai + interval '15 minutes')::time
         and ks.jam_selesai > (p_jam_mulai - interval '15 minutes')::time
       )
       and not exists (
         -- Jarak dari sesi alternatif lain yg sudah dipilih < 15 menit
         select 1 from chosen_sesi cs
          where cs.tanggal = ks.tanggal
            and cs.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and cs.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
       )
       and not exists (
         -- Jadwal reguler dosen (tidak dialihkan)
         select 1
           from public.jadwal_reguler jr
           join public.kelas k on k.id = jr.kelas_id
          where k.dosen_id = v_dosen_id
            and jr.hari = ks.hari
            and jr.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and jr.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
            and not exists (
              select 1 from public.pengalihan_jadwal pj
               where pj.jadwal_reguler_id = jr.id
                 and pj.tanggal_asli = ks.tanggal
                 and pj.status = 'disetujui'
            )
       )
       and not exists (
         -- Sesi pengalihan aktif lain milik dosen
         select 1
           from public.sesi_pengalihan sp
           join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
          where sp.dosen_id = v_dosen_id
            and sp.aktif = true
            and sp.tanggal = ks.tanggal
            and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
            and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
            and sp.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and sp.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
       )
    ),
    -- Hitung Sisa mahasiswa yang bebas bentrok di setiap slot_dosen_bebas
    sisa_mhs as (
      select unnest(v_sisa_ids) as mahasiswa_id
    ),
    mhs_busy_reguler as (
      select
        sm.mahasiswa_id,
        jr.hari,
        jr.jam_mulai,
        jr.jam_selesai,
        jr.id as jadwal_reguler_id
      from sisa_mhs sm
      join public.peserta_kelas pk on pk.mahasiswa_id = sm.mahasiswa_id and pk.kelas_id <> p_kelas_id
      join public.jadwal_reguler jr on jr.kelas_id = pk.kelas_id
    ),
    mhs_busy_sesi as (
      select
        sm.mahasiswa_id,
        sp.tanggal,
        sp.jam_mulai,
        sp.jam_selesai
      from sisa_mhs sm
      join public.sesi_pengalihan sp on sp.aktif = true and sp.tanggal between p_tanggal + 1 and p_tanggal + v_horizon
      join public.pengalihan_jadwal pj
        on pj.id = sp.pengalihan_id
       and pj.kelas_id <> p_kelas_id
       and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
       and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
      where (
        (
          sp.jenis = 'alternatif'
          and exists (
            select 1 from public.peserta_sesi_alternatif psa
             where psa.sesi_id = sp.id and psa.mahasiswa_id = sm.mahasiswa_id
          )
        )
        or
        (
          sp.jenis = 'utama'
          and exists (
            select 1 from public.peserta_kelas pk
             where pk.kelas_id = pj.kelas_id and pk.mahasiswa_id = sm.mahasiswa_id
          )
          and not exists (
            select 1 from public.peserta_sesi_alternatif psa
             where psa.pengalihan_id = pj.id and psa.mahasiswa_id = sm.mahasiswa_id
          )
          and not exists (
            select 1 from public.pengalihan_tanpa_sesi pts
             where pts.pengalihan_id = pj.id and pts.mahasiswa_id = sm.mahasiswa_id
          )
        )
      )
    ),
    slot_cakupan as (
      select
        sdb.tanggal,
        sdb.hari,
        sdb.is_fallback_hari,
        sdb.jam_mulai,
        sdb.jam_selesai,
        array_agg(sm.mahasiswa_id order by sm.mahasiswa_id) as covered_ids,
        count(*)::integer as covered_count
      from slot_dosen_bebas sdb
      cross join sisa_mhs sm
      where not exists (
        select 1 from mhs_busy_reguler mbr
         where mbr.mahasiswa_id = sm.mahasiswa_id
           and mbr.hari = sdb.hari
           and mbr.jam_mulai < (sdb.jam_selesai + interval '15 minutes')::time
           and mbr.jam_selesai > (sdb.jam_mulai - interval '15 minutes')::time
           and not exists (
             select 1 from public.pengalihan_jadwal pj
              where pj.jadwal_reguler_id = mbr.jadwal_reguler_id
                and pj.tanggal_asli = sdb.tanggal
                and pj.status = 'disetujui'
           )
      )
      and not exists (
        select 1 from mhs_busy_sesi mbs
         where mbs.mahasiswa_id = sm.mahasiswa_id
           and mbs.tanggal = sdb.tanggal
           and mbs.jam_mulai < (sdb.jam_selesai + interval '15 minutes')::time
           and mbs.jam_selesai > (sdb.jam_mulai - interval '15 minutes')::time
      )
      group by sdb.tanggal, sdb.hari, sdb.is_fallback_hari, sdb.jam_mulai, sdb.jam_selesai
      having count(*) > 0
    ),
    -- Kandidat Luring (per ruangan yang bebas dan kapasitas >= covered_count)
    kandidat_luring as (
      select
        sc.tanggal,
        sc.is_fallback_hari,
        sc.jam_mulai,
        sc.jam_selesai,
        r.id as ruangan_id,
        r.kode_ruangan,
        'luring'::public.moda_kuliah as moda,
        sc.covered_ids,
        sc.covered_count
      from slot_cakupan sc
      cross join public.ruangan r
      where p_moda = 'luring'
        and r.kapasitas >= sc.covered_count
        and not exists (
          select 1 from public.jadwal_reguler jr
           where jr.ruangan_id = r.id
             and jr.hari = sc.hari
             and jr.jam_mulai < (sc.jam_selesai + interval '15 minutes')::time
             and jr.jam_selesai > (sc.jam_mulai - interval '15 minutes')::time
             and not exists (
               select 1 from public.pengalihan_jadwal pj
                where pj.jadwal_reguler_id = jr.id
                  and pj.tanggal_asli = sc.tanggal
                  and pj.status = 'disetujui'
             )
        )
        and not exists (
          select 1
            from public.sesi_pengalihan sp
            join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
           where sp.ruangan_id = r.id
             and sp.moda = 'luring'
             and sp.aktif = true
             and sp.tanggal = sc.tanggal
             and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
             and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
             and sp.jam_mulai < (sc.jam_selesai + interval '15 minutes')::time
             and sp.jam_selesai > (sc.jam_mulai - interval '15 minutes')::time
        )
        and not exists (
          select 1 from public.blokir_ruangan br
           where br.ruangan_id = r.id
             and br.rentang && tsrange(sc.tanggal + sc.jam_mulai, sc.tanggal + sc.jam_selesai, '[)')
        )
    ),
    -- Kandidat Daring (dipakai langsung bila sesi utama bermoda daring)
    kandidat_daring as (
      select
        sc.tanggal,
        sc.is_fallback_hari,
        sc.jam_mulai,
        sc.jam_selesai,
        null::uuid as ruangan_id,
        null::text as kode_ruangan,
        'daring'::public.moda_kuliah as moda,
        sc.covered_ids,
        sc.covered_count
      from slot_cakupan sc
      where p_moda = 'daring'
    ),
    semua_kandidat as (
      select * from kandidat_luring
      union all
      select * from kandidat_daring
    )
    select *
      into v_best
      from semua_kandidat
     order by
       covered_count desc,
       is_fallback_hari asc,
       (tanggal - p_tanggal) asc,
       case when ruangan_id is not null and ruangan_id = p_ruangan_id then 0 else 1 end asc,
       abs(extract(epoch from (jam_mulai - p_jam_mulai))) asc,
       jam_mulai asc
     limit 1;

    exit when not found or v_best.covered_count is null or v_best.covered_count = 0;

    -- Tambahkan kelompok ke rencana
    v_rencana := v_rencana || jsonb_build_object(
      'kelompok_ke', v_iter,
      'tanggal', v_best.tanggal,
      'jam_mulai', to_char(v_best.jam_mulai, 'HH24:MI'),
      'jam_selesai', to_char(v_best.jam_selesai, 'HH24:MI'),
      'ruangan_id', v_best.ruangan_id,
      'ruangan_kode', v_best.kode_ruangan,
      'moda', v_best.moda,
      'jumlah', v_best.covered_count,
      'mahasiswa_ids', to_jsonb(v_best.covered_ids)
    );

    v_chosen_sessions := v_chosen_sessions || jsonb_build_object(
      'tanggal', v_best.tanggal,
      'jam_mulai', v_best.jam_mulai::text,
      'jam_selesai', v_best.jam_selesai::text
    );

    -- Sisa <- Sisa \ Cakup
    select coalesce(array_agg(x), array[]::uuid[])
      into v_sisa_ids
      from unnest(v_sisa_ids) x
     where not (x = any(v_best.covered_ids));
  end loop;

  -- 3. Mahasiswa yang masih tersisa -> belum_terakomodasi + usulan opsi_daring
  if v_sisa_ids is not null and cardinality(v_sisa_ids) > 0 then
    foreach v_mid in array v_sisa_ids loop
      v_belum := v_belum || jsonb_build_object(
        'mahasiswa_id', v_mid,
        'nama', v_alasan_map->v_mid::text->>'nama',
        'alasan', v_alasan_map->v_mid::text->'alasan'
      );
    end loop;

    -- Hitung kandidat daring sebagai fallback jika ada
    with
    kandidat_slot as (
      select
        d::date as tanggal,
        extract(isodow from d)::smallint as hari,
        case when extract(isodow from d)::smallint in (6, 7, 1, 2, 3) then 0 else 1 end as is_fallback_hari,
        (gs_time)::time as jam_mulai,
        (gs_time + v_durasi)::time as jam_selesai
      from generate_series(p_tanggal + 1, p_tanggal + v_horizon, interval '1 day') as d
      cross join generate_series(
        '2000-01-01 07:00:00'::timestamp,
        ('2000-01-01 17:00:00'::timestamp - v_durasi),
        interval '15 minutes'
      ) as gs_time
    ),
    chosen_sesi as (
      select
        (x->>'tanggal')::date as tanggal,
        (x->>'jam_mulai')::time as jam_mulai,
        (x->>'jam_selesai')::time as jam_selesai
      from jsonb_array_elements(v_chosen_sessions) x
    ),
    slot_dosen_bebas as (
      select ks.*
        from kandidat_slot ks
       where not (
         ks.tanggal = p_tanggal
         and ks.jam_mulai < (p_jam_selesai + interval '15 minutes')::time
         and ks.jam_selesai > (p_jam_mulai - interval '15 minutes')::time
       )
       and not exists (
         select 1 from chosen_sesi cs
          where cs.tanggal = ks.tanggal
            and cs.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and cs.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
       )
       and not exists (
         select 1
           from public.jadwal_reguler jr
           join public.kelas k on k.id = jr.kelas_id
          where k.dosen_id = v_dosen_id
            and jr.hari = ks.hari
            and jr.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and jr.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
            and not exists (
              select 1 from public.pengalihan_jadwal pj
               where pj.jadwal_reguler_id = jr.id
                 and pj.tanggal_asli = ks.tanggal
                 and pj.status = 'disetujui'
            )
       )
       and not exists (
         select 1
           from public.sesi_pengalihan sp
           join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
          where sp.dosen_id = v_dosen_id
            and sp.aktif = true
            and sp.tanggal = ks.tanggal
            and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
            and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
            and sp.jam_mulai < (ks.jam_selesai + interval '15 minutes')::time
            and sp.jam_selesai > (ks.jam_mulai - interval '15 minutes')::time
       )
    ),
    sisa_mhs as (
      select unnest(v_sisa_ids) as mahasiswa_id
    )
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
      into v_opsi_daring
      from (
        select
          sdb.tanggal,
          to_char(sdb.jam_mulai, 'HH24:MI') as jam_mulai,
          to_char(sdb.jam_selesai, 'HH24:MI') as jam_selesai,
          'daring' as moda,
          count(*)::integer as jumlah
        from slot_dosen_bebas sdb
        cross join sisa_mhs sm
        where not exists (
          select 1
            from public.peserta_kelas pk
            join public.jadwal_reguler jr on jr.kelas_id = pk.kelas_id
           where pk.mahasiswa_id = sm.mahasiswa_id
             and pk.kelas_id <> p_kelas_id
             and jr.hari = sdb.hari
             and jr.jam_mulai < (sdb.jam_selesai + interval '15 minutes')::time
             and jr.jam_selesai > (sdb.jam_mulai - interval '15 minutes')::time
             and not exists (
               select 1 from public.pengalihan_jadwal pj
                where pj.jadwal_reguler_id = jr.id
                  and pj.tanggal_asli = sdb.tanggal
                  and pj.status = 'disetujui'
             )
        )
        and not exists (
          select 1
            from public.sesi_pengalihan sp
            join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
           where pj.kelas_id <> p_kelas_id
             and sp.aktif = true
             and sp.tanggal = sdb.tanggal
             and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
             and (p_kecualikan_pengalihan_id is null or pj.id <> p_kecualikan_pengalihan_id)
             and sp.jam_mulai < (sdb.jam_selesai + interval '15 minutes')::time
             and sp.jam_selesai > (sdb.jam_mulai - interval '15 minutes')::time
             and (
               (sp.jenis = 'alternatif' and exists (
                 select 1 from public.peserta_sesi_alternatif psa
                  where psa.sesi_id = sp.id and psa.mahasiswa_id = sm.mahasiswa_id
               ))
               or
               (sp.jenis = 'utama' and exists (
                 select 1 from public.peserta_kelas pk
                  where pk.kelas_id = pj.kelas_id and pk.mahasiswa_id = sm.mahasiswa_id
               ) and not exists (
                 select 1 from public.peserta_sesi_alternatif psa
                  where psa.pengalihan_id = pj.id and psa.mahasiswa_id = sm.mahasiswa_id
               ) and not exists (
                 select 1 from public.pengalihan_tanpa_sesi pts
                  where pts.pengalihan_id = pj.id and pts.mahasiswa_id = sm.mahasiswa_id
               ))
             )
        )
        group by sdb.tanggal, sdb.is_fallback_hari, sdb.jam_mulai, sdb.jam_selesai
        having count(*) > 0
        order by count(*) desc, sdb.is_fallback_hari asc, (sdb.tanggal - p_tanggal) asc, sdb.jam_mulai asc
        limit 3
      ) t;
  end if;

  return jsonb_build_object(
    'mahasiswa_bentrok', v_mhs_bentrok_arr,
    'rencana', v_rencana,
    'belum_terakomodasi', v_belum,
    'opsi_daring', v_opsi_daring
  );
end;
$$;

comment on function public.rencanakan_sesi_alternatif is
  'Greedy set cover planner: mengelompokkan mahasiswa bentrok ke maks 2 sesi alternatif pada hari aktif UNUJA (Sabtu-Rabu dulu)';

-- ----------------------------------------------------------------------------
-- 8. RPC: cari_slot_alternatif (DIPERBARUI)
--    Mencari rekomendasi slot SESI UTAMA (dosen & ruangan bebas), diurutkan
--    berdasarkan jumlah_bentrok mahasiswa paling sedikit (ASC), hari aktif
--    UNUJA (Sabtu-Rabu) dulu, lalu Kamis-Jumat sebagai fallback.
-- ----------------------------------------------------------------------------
drop function if exists public.cari_slot_alternatif(uuid, date, integer, integer, uuid);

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
  v_dosen_id       uuid;
  v_total_peserta  integer := 0;
  v_kapasitas      integer := 9999;
  v_durasi         interval;
  v_ruangan_kode   text;
  v_slots          jsonb := '[]'::jsonb;
  v_horizon        integer := greatest(0, least(coalesce(p_hari_ke_depan, 3), 14));
begin
  select dosen_id into v_dosen_id
    from public.kelas
   where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  select count(*) into v_total_peserta
    from public.peserta_kelas
   where kelas_id = p_kelas_id;

  if p_ruangan_id is not null then
    select kapasitas, kode_ruangan
      into v_kapasitas, v_ruangan_kode
      from public.ruangan
     where id = p_ruangan_id;
  end if;

  v_durasi := (greatest(30, coalesce(p_durasi_menit, 150)) || ' minutes')::interval;

  with
  kandidat as (
    select
      d::date as tanggal,
      extract(isodow from d)::smallint as hari,
      case when extract(isodow from d)::smallint in (6, 7, 1, 2, 3) then 0 else 1 end as is_fallback_hari,
      (gs_time)::time as jam_mulai,
      (gs_time + v_durasi)::time as jam_selesai
    from generate_series(p_tanggal, p_tanggal + v_horizon, interval '1 day') as d
    cross join generate_series(
      '2000-01-01 07:00:00'::timestamp,
      ('2000-01-01 17:00:00'::timestamp - v_durasi),
      interval '15 minutes'
    ) as gs_time
  ),
  slot_valid_luring as (
    select
      k.tanggal,
      k.hari,
      k.is_fallback_hari,
      k.jam_mulai,
      k.jam_selesai,
      p_ruangan_id as ruangan_id,
      v_ruangan_kode as ruangan_kode,
      'luring'::public.moda_kuliah as moda
    from kandidat k
    where p_ruangan_id is not null
      and not exists (
        select 1 from public.jadwal_reguler jr
        join public.kelas kl on kl.id = jr.kelas_id
        where kl.dosen_id = v_dosen_id
          and jr.kelas_id <> p_kelas_id
          and jr.hari = k.hari
          and jr.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and jr.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
          and not exists (
            select 1 from public.pengalihan_jadwal pj
             where pj.jadwal_reguler_id = jr.id
               and pj.tanggal_asli = k.tanggal
               and pj.status = 'disetujui'
          )
      )
      and not exists (
        select 1 from public.sesi_pengalihan sp
        join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
        where sp.dosen_id = v_dosen_id
          and sp.aktif = true
          and sp.tanggal = k.tanggal
          and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
          and sp.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and sp.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
      )
      and not exists (
        select 1 from public.jadwal_reguler jr
        where jr.ruangan_id = p_ruangan_id
          and jr.hari = k.hari
          and jr.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and jr.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
          and not exists (
            select 1 from public.pengalihan_jadwal pj
             where pj.jadwal_reguler_id = jr.id
               and pj.tanggal_asli = k.tanggal
               and pj.status = 'disetujui'
          )
      )
      and not exists (
        select 1 from public.sesi_pengalihan sp
        join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
        where sp.ruangan_id = p_ruangan_id
          and sp.moda = 'luring'
          and sp.aktif = true
          and sp.tanggal = k.tanggal
          and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
          and sp.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and sp.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
      )
      and not exists (
        select 1 from public.blokir_ruangan br
        where br.ruangan_id = p_ruangan_id
          and br.rentang && tsrange(k.tanggal + k.jam_mulai, k.tanggal + k.jam_selesai, '[)')
      )
  ),
  slot_valid_daring as (
    select
      k.tanggal,
      k.hari,
      k.is_fallback_hari,
      k.jam_mulai,
      k.jam_selesai,
      null::uuid as ruangan_id,
      null::text as ruangan_kode,
      'daring'::public.moda_kuliah as moda
    from kandidat k
    where (p_ruangan_id is null or not exists (select 1 from slot_valid_luring))
      and not exists (
        select 1 from public.jadwal_reguler jr
        join public.kelas kl on kl.id = jr.kelas_id
        where kl.dosen_id = v_dosen_id
          and jr.kelas_id <> p_kelas_id
          and jr.hari = k.hari
          and jr.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and jr.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
          and not exists (
            select 1 from public.pengalihan_jadwal pj
             where pj.jadwal_reguler_id = jr.id
               and pj.tanggal_asli = k.tanggal
               and pj.status = 'disetujui'
          )
      )
      and not exists (
        select 1 from public.sesi_pengalihan sp
        join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
        where sp.dosen_id = v_dosen_id
          and sp.aktif = true
          and sp.tanggal = k.tanggal
          and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
          and sp.jam_mulai < (k.jam_selesai + interval '15 minutes')::time
          and sp.jam_selesai > (k.jam_mulai - interval '15 minutes')::time
      )
  ),
  semua_valid as (
    select * from slot_valid_luring
    union all
    select * from slot_valid_daring
  ),
  slot_dengan_bentrok as (
    select
      sv.tanggal,
      sv.is_fallback_hari,
      sv.jam_mulai,
      sv.jam_selesai,
      sv.ruangan_id,
      sv.ruangan_kode,
      sv.moda,
      (
        select count(distinct pk_target.mahasiswa_id)::integer
        from public.peserta_kelas pk_target
        where pk_target.kelas_id = p_kelas_id
          and (
            exists (
              select 1
                from public.peserta_kelas pk_other
                join public.jadwal_reguler jr on jr.kelas_id = pk_other.kelas_id
               where pk_other.mahasiswa_id = pk_target.mahasiswa_id
                 and pk_other.kelas_id <> p_kelas_id
                 and jr.hari = sv.hari
                 and jr.jam_mulai < (sv.jam_selesai + interval '15 minutes')::time
                 and jr.jam_selesai > (sv.jam_mulai - interval '15 minutes')::time
                 and not exists (
                   select 1 from public.pengalihan_jadwal pj
                    where pj.jadwal_reguler_id = jr.id
                      and pj.tanggal_asli = sv.tanggal
                      and pj.status = 'disetujui'
                 )
            )
            or exists (
              select 1
                from public.sesi_pengalihan sp
                join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
               where pj.kelas_id <> p_kelas_id
                 and sp.aktif = true
                 and sp.tanggal = sv.tanggal
                 and (pj.status = 'disetujui' or (pj.status = 'menunggu' and pj.locked_until > now()))
                 and sp.jam_mulai < (sv.jam_selesai + interval '15 minutes')::time
                 and sp.jam_selesai > (sv.jam_mulai - interval '15 minutes')::time
                 and (
                   (
                     sp.jenis = 'alternatif'
                     and exists (
                       select 1 from public.peserta_sesi_alternatif psa
                        where psa.sesi_id = sp.id and psa.mahasiswa_id = pk_target.mahasiswa_id
                     )
                   )
                   or (
                     sp.jenis = 'utama'
                     and exists (
                       select 1 from public.peserta_kelas pk_other
                        where pk_other.kelas_id = pj.kelas_id and pk_other.mahasiswa_id = pk_target.mahasiswa_id
                     )
                     and not exists (
                       select 1 from public.peserta_sesi_alternatif psa
                        where psa.pengalihan_id = pj.id and psa.mahasiswa_id = pk_target.mahasiswa_id
                     )
                     and not exists (
                       select 1 from public.pengalihan_tanpa_sesi pts
                        where pts.pengalihan_id = pj.id and pts.mahasiswa_id = pk_target.mahasiswa_id
                     )
                   )
                 )
            )
          )
      ) as jumlah_bentrok
    from semua_valid sv
  )
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_slots
    from (
      select
        sdb.tanggal,
        sdb.jam_mulai,
        sdb.jam_selesai,
        sdb.ruangan_id,
        sdb.ruangan_kode,
        sdb.moda,
        sdb.jumlah_bentrok,
        v_total_peserta as total_peserta
      from slot_dengan_bentrok sdb
      where sdb.moda = 'daring'
         or (v_total_peserta - sdb.jumlah_bentrok) <= coalesce(v_kapasitas, 9999)
      order by
        sdb.jumlah_bentrok asc,
        sdb.is_fallback_hari asc,
        (sdb.tanggal - p_tanggal) asc,
        sdb.jam_mulai asc
      limit 10
    ) t;

  return jsonb_build_object('slot', v_slots);
end;
$$;

comment on function public.cari_slot_alternatif is
  'Rekomendasi slot sesi utama (hari aktif UNUJA Sabtu-Rabu dulu), diurutkan dari mahasiswa bentrok paling sedikit';

-- ----------------------------------------------------------------------------
-- 9. RPC: ajukan_pengalihan (DIPERBARUI — Paket Sesi Atomik & Anti-Deadlock)
-- ----------------------------------------------------------------------------
drop function if exists public.ajukan_pengalihan(uuid, uuid, date, date, time, time, moda_kuliah, uuid, text, text);
drop function if exists public.ajukan_pengalihan(uuid, uuid, date, date, time, time, moda_kuliah, uuid, text, text, jsonb);

create or replace function public.ajukan_pengalihan(
  p_kelas_id          uuid,
  p_jadwal_reguler_id uuid,
  p_tanggal_asli      date,
  p_tanggal_pengganti date,
  p_jam_mulai         time,
  p_jam_selesai       time,
  p_moda              public.moda_kuliah,
  p_ruangan_id        uuid    default null,
  p_alasan            text    default '',
  p_lampiran_path     text    default null,
  p_rencana           jsonb   default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role    public.user_role;
  v_dosen_id       uuid;
  v_cek            jsonb;
  v_plan           jsonb;
  v_room_ids       uuid[] := array[]::uuid[];
  v_rid            uuid;
  v_id             uuid;
  v_sesi_alt_id    uuid;
  v_locked         timestamptz;
  v_admin          record;
  v_item           jsonb;
  v_mhs_id_txt     text;
  v_mhs_id         uuid;
  v_client_ids     uuid[];
  v_server_bentrok uuid[];
  v_mhs_alasan     jsonb := '{}'::jsonb;
  v_alt_count      integer := 0;
  v_belum_count    integer := 0;
begin
  -- 1. Otorisasi: hanya dosen pengampu kelas
  v_caller_role := public.auth_role();
  if v_caller_role is null or v_caller_role <> 'dosen' then
    raise exception 'Hanya dosen yang boleh mengajukan pengalihan'
      using errcode = '42501';
  end if;

  select dosen_id into v_dosen_id
    from public.kelas
   where id = p_kelas_id;

  if v_dosen_id is null then
    raise exception 'Kelas tidak ditemukan' using errcode = 'P0002';
  end if;

  if v_dosen_id <> auth.uid() then
    raise exception 'Anda bukan pengampu kelas ini' using errcode = '42501';
  end if;

  -- 2. Validasi parameter dasar
  if p_moda = 'luring' and p_ruangan_id is null then
    raise exception 'Ruangan wajib diisi untuk moda luring' using errcode = '23502';
  end if;

  if p_jam_selesai <= p_jam_mulai then
    raise exception 'Jam selesai harus setelah jam mulai' using errcode = '23514';
  end if;

  -- 3. Validasi cepat jika klien mengirim p_rencana (BR-16, TC-ALT11)
  select coalesce(array_agg(b.mahasiswa_id), array[]::uuid[])
    into v_server_bentrok
    from public._bentrok_mahasiswa_pada_slot(
      p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai, null
    ) b;

  if p_rencana is not null and jsonb_typeof(p_rencana) = 'array' then
    for v_item in select * from jsonb_array_elements(p_rencana) loop
      -- Tolak bila klien memasukkan mahasiswa yang sebenarnya tidak bentrok
      if v_item ? 'mahasiswa_ids' and jsonb_typeof(v_item->'mahasiswa_ids') = 'array' then
        select coalesce(array_agg(val::uuid), array[]::uuid[])
          into v_client_ids
          from jsonb_array_elements_text(v_item->'mahasiswa_ids') val;

        if exists (
          select 1 from unnest(v_client_ids) cid
           where not (cid = any(v_server_bentrok))
        ) then
          return jsonb_build_object(
            'ok', false,
            'konflik', jsonb_build_array(jsonb_build_object(
              'jenis', 'validasi',
              'pihak', 'Rencana klien memuat mahasiswa yang tidak bentrok pada sesi utama (BR-16)',
              'rentang', p_jam_mulai::text || ' - ' || p_jam_selesai::text,
              'jumlah', 1
            ))
          );
        end if;
      end if;

      -- Tolak bila jarak dengan sesi utama < 15 menit (BR-13)
      if (v_item->>'tanggal')::date = p_tanggal_pengganti
         and (v_item->>'jam_mulai')::time < (p_jam_selesai + interval '15 minutes')::time
         and (v_item->>'jam_selesai')::time > (p_jam_mulai - interval '15 minutes')::time then
        return jsonb_build_object(
          'ok', false,
          'konflik', jsonb_build_array(jsonb_build_object(
            'jenis', 'dosen',
            'pihak', 'Sesi alternatif berjarak kurang dari 15 menit dari sesi utama (BR-13)',
            'rentang', (v_item->>'jam_mulai') || ' - ' || (v_item->>'jam_selesai'),
            'jumlah', 1
          ))
        );
      end if;

      -- Tolak bila klien memaksa ruangan yang tidak tersedia
      if coalesce(v_item->>'moda', 'luring') = 'luring' and (v_item->>'ruangan_id') is not null then
        declare v_cek_client jsonb;
        begin
          v_cek_client := public._cek_dosen_ruangan_slot(
            p_kelas_id,
            (v_item->>'tanggal')::date,
            (v_item->>'jam_mulai')::time,
            (v_item->>'jam_selesai')::time,
            'luring'::public.moda_kuliah,
            (v_item->>'ruangan_id')::uuid,
            coalesce((v_item->>'jumlah')::integer, 1),
            null,
            null
          );
          if not (v_cek_client->>'tersedia')::boolean then
            return jsonb_build_object(
              'ok', false,
              'konflik', v_cek_client->'konflik'
            );
          end if;
        end;
      end if;
    end loop;
  end if;

  -- 4. Hitung rencana awal di server (BR-16) untuk mengetahui ruangan apa saja yang perlu dikunci
  v_plan := public.rencanakan_sesi_alternatif(
    p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai,
    p_moda, p_ruangan_id, 7, 2, null
  );

  if p_moda = 'luring' and p_ruangan_id is not null then
    v_room_ids := array_append(v_room_ids, p_ruangan_id);
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_plan->'rencana', '[]'::jsonb)) loop
    if (v_item->>'ruangan_id') is not null then
      v_rid := (v_item->>'ruangan_id')::uuid;
      if not (v_rid = any(v_room_ids)) then
        v_room_ids := array_append(v_room_ids, v_rid);
      end if;
    end if;
  end loop;

  -- 5. Kunci SEMUA ruangan paket secara berurutan menurut id (TC-ALT13 anti-deadlock)
  if cardinality(v_room_ids) > 0 then
    perform r.id
      from public.ruangan r
     where r.id = any(v_room_ids)
     order by r.id asc
       for update;

    -- Lepaskan lock kedaluwarsa pada ruangan-ruangan terkait (trigger menonaktifkan sesi)
    update public.pengalihan_jadwal pj
       set status = 'kedaluwarsa',
           locked_until = null,
           updated_at = now()
     where pj.status = 'menunggu'
       and pj.locked_until < now()
       and exists (
         select 1 from public.sesi_pengalihan sp
          where sp.pengalihan_id = pj.id
            and sp.ruangan_id = any(v_room_ids)
       );
  end if;

  -- 6. Validasi ulang sesi utama setelah memperoleh kunci
  v_cek := public.cek_konflik(
    p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai, p_moda, p_ruangan_id, null
  );

  if not (v_cek->>'tersedia')::boolean then
    return jsonb_build_object(
      'ok', false,
      'konflik', v_cek->'konflik'
    );
  end if;

  -- Hitung ulang rencana di server setelah lock ruangan diperoleh (BR-16)
  v_plan := public.rencanakan_sesi_alternatif(
    p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai,
    p_moda, p_ruangan_id, 7, 2, null
  );

  -- Petakan alasan_bentrok per mahasiswa
  for v_item in select * from jsonb_array_elements(coalesce(v_plan->'mahasiswa_bentrok', '[]'::jsonb)) loop
    v_mhs_alasan := jsonb_set(
      v_mhs_alasan,
      array[v_item->>'mahasiswa_id'],
      coalesce(v_item->'alasan', '[]'::jsonb)
    );
  end loop;

  v_locked := now() + interval '24 hours';

  -- 7. Transaksi atomik penyisipan header + sesi utama + sesi alternatif + penempatan (TC-ALT06)
  begin
    insert into public.pengalihan_jadwal (
      kelas_id, jadwal_reguler_id, ruangan_id, dibuat_oleh,
      moda, tanggal_asli, tanggal_pengganti,
      jam_mulai, jam_selesai, alasan, lampiran_path,
      status, locked_until
    ) values (
      p_kelas_id, p_jadwal_reguler_id,
      case when p_moda = 'luring' then p_ruangan_id else null end,
      auth.uid(),
      p_moda, p_tanggal_asli, p_tanggal_pengganti,
      p_jam_mulai, p_jam_selesai, p_alasan, p_lampiran_path,
      'menunggu', v_locked
    )
    returning id into v_id;

    -- Sesi utama (kelompok_ke = 0)
    insert into public.sesi_pengalihan (
      pengalihan_id, jenis, kelompok_ke, dosen_id, ruangan_id, moda,
      tanggal, jam_mulai, jam_selesai, aktif
    ) values (
      v_id, 'utama', 0, v_dosen_id,
      case when p_moda = 'luring' then p_ruangan_id else null end,
      p_moda, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai, true
    );

    -- Sesi alternatif (kelompok_ke = 1..n)
    for v_item in select * from jsonb_array_elements(coalesce(v_plan->'rencana', '[]'::jsonb)) loop
      insert into public.sesi_pengalihan (
        pengalihan_id, jenis, kelompok_ke, dosen_id, ruangan_id, moda,
        tanggal, jam_mulai, jam_selesai, aktif
      ) values (
        v_id,
        'alternatif',
        (v_item->>'kelompok_ke')::smallint,
        v_dosen_id,
        case when (v_item->>'moda') = 'luring' then (v_item->>'ruangan_id')::uuid else null end,
        (v_item->>'moda')::public.moda_kuliah,
        (v_item->>'tanggal')::date,
        (v_item->>'jam_mulai')::time,
        (v_item->>'jam_selesai')::time,
        true
      )
      returning id into v_sesi_alt_id;

      v_alt_count := v_alt_count + 1;

      for v_mhs_id_txt in select * from jsonb_array_elements_text(coalesce(v_item->'mahasiswa_ids', '[]'::jsonb)) loop
        v_mhs_id := v_mhs_id_txt::uuid;
        insert into public.peserta_sesi_alternatif (
          sesi_id, mahasiswa_id, pengalihan_id, alasan_bentrok
        ) values (
          v_sesi_alt_id,
          v_mhs_id,
          v_id,
          coalesce(v_mhs_alasan->v_mhs_id_txt, '[]'::jsonb)
        );
      end loop;
    end loop;

    -- Mahasiswa belum terakomodasi
    for v_item in select * from jsonb_array_elements(coalesce(v_plan->'belum_terakomodasi', '[]'::jsonb)) loop
      insert into public.pengalihan_tanpa_sesi (
        pengalihan_id, mahasiswa_id, alasan_bentrok
      ) values (
        v_id,
        (v_item->>'mahasiswa_id')::uuid,
        coalesce(v_item->'alasan', '[]'::jsonb)
      );
      v_belum_count := v_belum_count + 1;
    end loop;

  exception
    when exclusion_violation then
      return jsonb_build_object(
        'ok', false,
        'konflik', jsonb_build_array(jsonb_build_object(
          'jenis', 'ruangan',
          'pihak', 'Slot ruangan atau jadwal dosen pada paket baru saja terpakai (exclusion constraint)',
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

  -- 8. Audit log
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'ajukan', 'pengalihan_jadwal', v_id,
    jsonb_build_object(
      'kelas_id', p_kelas_id,
      'tanggal_asli', p_tanggal_asli,
      'tanggal_pengganti', p_tanggal_pengganti,
      'moda', p_moda,
      'sesi_alternatif_count', v_alt_count,
      'belum_terakomodasi_count', v_belum_count
    )
  );

  -- 9. Notifikasi ke Admin Prodi
  for v_admin in
    select id from public.profiles where role = 'admin_prodi' and aktif
  loop
    perform public.buat_notifikasi(
      v_admin.id,
      'Pengajuan Pengalihan Jadwal Baru',
      case
        when v_belum_count > 0 then
          'Dosen mengajukan paket pengalihan (' || v_alt_count || ' sesi alternatif, ' || v_belum_count || ' mahasiswa belum terakomodasi memerlukan keputusan Prodi).'
        when v_alt_count > 0 then
          'Dosen mengajukan paket pengalihan dengan ' || v_alt_count || ' sesi alternatif. Silakan verifikasi.'
        else
          'Dosen mengajukan pengalihan jadwal. Silakan verifikasi.'
      end,
      'info',
      v_id
    );
  end loop;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'locked_until', v_locked,
    'sesi_alternatif_count', v_alt_count,
    'belum_terakomodasi_count', v_belum_count
  );
end;
$$;

comment on function public.ajukan_pengalihan is
  'Dosen mengajukan paket pengalihan jadwal kuliah sementara (sesi utama + sesi alternatif + kunci atomik 24 jam)';

-- ----------------------------------------------------------------------------
-- 10. RPC: putuskan_pengalihan (DIPERBARUI — Validasi Paket, BR-14, U6)
-- ----------------------------------------------------------------------------
drop function if exists public.putuskan_pengalihan(uuid, status_pengalihan, text);

create or replace function public.putuskan_pengalihan(
  p_id        uuid,
  p_keputusan public.status_pengalihan,
  p_catatan   text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role            public.user_role;
  v_pengalihan      record;
  v_sesi            record;
  v_sesi_lain       record;
  v_cek             jsonb;
  v_mhs             record;
  v_tanpa_sesi_cnt  integer := 0;
  v_alt_mhs         record;
  v_pts             record;
begin
  -- 1. Otorisasi: hanya admin_prodi
  v_role := public.auth_role();
  if v_role is null or v_role <> 'admin_prodi' then
    raise exception 'Hanya admin prodi yang boleh memutuskan pengalihan'
      using errcode = '42501';
  end if;

  if p_keputusan not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan harus disetujui atau ditolak'
      using errcode = 'P0004';
  end if;

  -- 2. Kunci baris header paket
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

  -- 3. Jika menyetujui:
  if p_keputusan = 'disetujui' then
    -- 3a. BR-14 & TC-ALT03: wajib tidak ada mahasiswa belum terakomodasi tanpa penyelesaian
    select count(*) into v_tanpa_sesi_cnt
      from public.pengalihan_tanpa_sesi
     where pengalihan_id = p_id
       and penyelesaian is null;

    if v_tanpa_sesi_cnt > 0 then
      return jsonb_build_object(
        'ok', false,
        'pesan', 'Masih ada ' || v_tanpa_sesi_cnt || ' mahasiswa belum terakomodasi tanpa keputusan penyelesaian (dispensasi/daring/sesi manual).',
        'konflik', jsonb_build_array(jsonb_build_object(
          'jenis', 'belum_terakomodasi',
          'pihak', v_tanpa_sesi_cnt || ' mahasiswa belum diputuskan penyelesaiannya oleh Admin Prodi (BR-14)',
          'rentang', '-',
          'jumlah', v_tanpa_sesi_cnt
        ))
      );
    end if;

    -- 3b. Re-validasi SEMUA sesi dalam paket (utama & alternatif)
    for v_sesi in
      select * from public.sesi_pengalihan
       where pengalihan_id = p_id
       order by kelompok_ke asc
    loop
      declare v_jml_peserta integer;
      begin
        if v_sesi.jenis = 'alternatif' then
          select count(*) into v_jml_peserta
            from public.peserta_sesi_alternatif
           where sesi_id = v_sesi.id;
        else
          select greatest(0,
            (select count(*) from public.peserta_kelas where kelas_id = v_pengalihan.kelas_id)
            - (select count(*) from public.peserta_sesi_alternatif where pengalihan_id = p_id)
            - (select count(*) from public.pengalihan_tanpa_sesi where pengalihan_id = p_id)
          ) into v_jml_peserta;
        end if;

        v_cek := public._cek_dosen_ruangan_slot(
          v_pengalihan.kelas_id,
          v_sesi.tanggal,
          v_sesi.jam_mulai,
          v_sesi.jam_selesai,
          v_sesi.moda,
          v_sesi.ruangan_id,
          v_jml_peserta,
          p_id,
          v_sesi.id
        );

        if not (v_cek->>'tersedia')::boolean then
          return jsonb_build_object(
            'ok', false,
            'pesan', 'Terdapat konflik baru pada sesi ' ||
              case when v_sesi.jenis = 'utama' then 'utama' else 'alternatif #' || v_sesi.kelompok_ke end ||
              ', tidak bisa disetujui.',
            'konflik', v_cek->'konflik'
          );
        end if;

        -- Cek jarak antar-sesi dalam paket yang sama >= 15 menit (BR-13)
        for v_sesi_lain in
          select * from public.sesi_pengalihan
           where pengalihan_id = p_id
             and id <> v_sesi.id
             and tanggal = v_sesi.tanggal
             and jam_mulai < (v_sesi.jam_selesai + interval '15 minutes')::time
             and jam_selesai > (v_sesi.jam_mulai - interval '15 minutes')::time
        loop
          return jsonb_build_object(
            'ok', false,
            'pesan', 'Jarak antar sesi dosen dalam paket kurang dari 15 menit.',
            'konflik', jsonb_build_array(jsonb_build_object(
              'jenis', 'dosen',
              'pihak', 'Bentrok internal antar-sesi paket',
              'rentang', to_char(v_sesi_lain.jam_mulai, 'HH24:MI') || ' - ' || to_char(v_sesi_lain.jam_selesai, 'HH24:MI'),
              'jumlah', 1
            ))
          );
        end loop;
      end;
    end loop;
  end if;

  -- 4. Update status header (trigger sinkron_aktif_sesi otomatis menyetel aktif pada semua sesi)
  update public.pengalihan_jadwal
     set status = p_keputusan,
         diverifikasi_oleh = auth.uid(),
         catatan_prodi = coalesce(p_catatan, catatan_prodi),
         locked_until = null::timestamptz,
         updated_at = now()
   where id = p_id;

  -- 5. Audit log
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

  -- 6. Notifikasi ke dosen pembuat
  perform public.buat_notifikasi(
    v_pengalihan.dibuat_oleh,
    case p_keputusan
      when 'disetujui' then 'Paket Pengalihan Jadwal Disetujui'
      else 'Pengalihan Jadwal Ditolak'
    end,
    coalesce(p_catatan, 'Keputusan admin prodi: ' || p_keputusan),
    case p_keputusan when 'disetujui' then 'sukses' else 'peringatan' end,
    p_id
  );

  -- 7. Jika disetujui: notifikasi per kelompok (U6)
  if p_keputusan = 'disetujui' then
    -- 7a. Mahasiswa Sesi Utama (yang tidak ditempatkan di sesi alternatif atau tanpa sesi)
    for v_mhs in
      select pk.mahasiswa_id
        from public.peserta_kelas pk
       where pk.kelas_id = v_pengalihan.kelas_id
         and not exists (
           select 1 from public.peserta_sesi_alternatif psa
            where psa.pengalihan_id = p_id and psa.mahasiswa_id = pk.mahasiswa_id
         )
         and not exists (
           select 1 from public.pengalihan_tanpa_sesi pts
            where pts.pengalihan_id = p_id and pts.mahasiswa_id = pk.mahasiswa_id
         )
    loop
      perform public.buat_notifikasi(
        v_mhs.mahasiswa_id,
        'Jadwal Kuliah Pengganti (Sesi Utama)',
        'Sesi pengganti dijadwalkan pada ' || to_char(v_pengalihan.tanggal_pengganti, 'DD Mon YYYY') ||
          ' pukul ' || to_char(v_pengalihan.jam_mulai, 'HH24:MI') || '-' || to_char(v_pengalihan.jam_selesai, 'HH24:MI') || ' WIB.',
        'info',
        p_id
      );
    end loop;

    -- 7b. Mahasiswa Sesi Alternatif (diberitahu sesi alternatif spesifik miliknya)
    for v_alt_mhs in
      select psa.mahasiswa_id, sp.kelompok_ke, sp.tanggal, sp.jam_mulai, sp.jam_selesai, sp.moda, r.kode_ruangan
        from public.peserta_sesi_alternatif psa
        join public.sesi_pengalihan sp on sp.id = psa.sesi_id
        left join public.ruangan r on r.id = sp.ruangan_id
       where psa.pengalihan_id = p_id
    loop
      perform public.buat_notifikasi(
        v_alt_mhs.mahasiswa_id,
        'Penempatan Sesi Alternatif (Kelompok ' || v_alt_mhs.kelompok_ke || ')',
        'Karena jadwal utama bentrok, Anda dialihkan ke Sesi Alternatif pada ' ||
          to_char(v_alt_mhs.tanggal, 'DD Mon YYYY') || ' pukul ' ||
          to_char(v_alt_mhs.jam_mulai, 'HH24:MI') || '-' || to_char(v_alt_mhs.jam_selesai, 'HH24:MI') || ' WIB (' ||
          case when v_alt_mhs.moda = 'daring' then 'Daring/Online' else coalesce(v_alt_mhs.kode_ruangan, 'Ruang') end || ').',
        'peringatan',
        p_id
      );
    end loop;

    -- 7c. Mahasiswa Belum Terakomodasi (diberitahu penyelesaian dari Admin Prodi)
    for v_pts in
      select mahasiswa_id, penyelesaian
        from public.pengalihan_tanpa_sesi
       where pengalihan_id = p_id
    loop
      perform public.buat_notifikasi(
        v_pts.mahasiswa_id,
        'Keputusan Prodi untuk Bentrok Jadwal Pengganti',
        'Admin Prodi menetapkan penyelesaian untuk jadwal pengganti Anda: ' || coalesce(v_pts.penyelesaian, 'dispensasi') || '.',
        'peringatan',
        p_id
      );
    end loop;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.putuskan_pengalihan is
  'Admin prodi menyetujui/menolak seluruh paket pengalihan (wajib penyelesaian untuk mahasiswa tanpa sesi + notifikasi per kelompok)';

-- ----------------------------------------------------------------------------
-- 11. RPC: override_pengalihan (DIPERBARUI — Pindah Ruang & Penyelesaian Tanpa Sesi)
-- ----------------------------------------------------------------------------
drop function if exists public.override_pengalihan(uuid, uuid, moda_kuliah, text);
drop function if exists public.override_pengalihan(uuid, uuid, moda_kuliah, text, uuid, jsonb);

create or replace function public.override_pengalihan(
  p_id           uuid,
  p_ruangan_id   uuid               default null,
  p_moda         public.moda_kuliah default null,
  p_alasan       text               default '',
  p_sesi_id      uuid               default null,
  p_penyelesaian jsonb              default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role        public.user_role;
  v_pengalihan  record;
  v_target_sesi record;
  v_changes     jsonb := '{}'::jsonb;
  v_item        jsonb;
  v_mhs_id      uuid;
  v_sol         text;
  v_new_moda    public.moda_kuliah;
  v_new_ruangan uuid;
  v_mhs         record;
begin
  -- 1. Otorisasi: hanya admin_prodi
  v_role := public.auth_role();
  if v_role is null or v_role <> 'admin_prodi' then
    raise exception 'Hanya admin prodi yang boleh override pengalihan'
      using errcode = '42501';
  end if;

  if p_alasan is null or length(trim(p_alasan)) = 0 then
    raise exception 'Alasan override wajib diisi (BR-08)' using errcode = '23502';
  end if;

  -- 2. Ambil dan kunci header pengalihan
  select * into v_pengalihan
    from public.pengalihan_jadwal
   where id = p_id
     for update;

  if v_pengalihan is null then
    raise exception 'Pengalihan tidak ditemukan' using errcode = 'P0002';
  end if;

  if v_pengalihan.status not in ('menunggu', 'disetujui') then
    raise exception 'Override hanya untuk pengajuan aktif menunggu/disetujui (status: %)', v_pengalihan.status
      using errcode = 'P0003';
  end if;

  -- 3. Jika p_penyelesaian diberikan: tetapkan penyelesaian untuk mahasiswa belum terakomodasi
  if p_penyelesaian is not null then
    if jsonb_typeof(p_penyelesaian) = 'string' then
      v_sol := trim(both '"' from p_penyelesaian::text);
      if v_sol not in ('dispensasi', 'daring', 'sesi_manual') then
        raise exception 'Nilai penyelesaian tidak valid: %', v_sol using errcode = '22023';
      end if;
      update public.pengalihan_tanpa_sesi
         set penyelesaian = v_sol,
             diputuskan_oleh = auth.uid()
       where pengalihan_id = p_id;
      v_changes := v_changes || jsonb_build_object('penyelesaian_semua', v_sol);
    elsif jsonb_typeof(p_penyelesaian) = 'array' then
      for v_item in select * from jsonb_array_elements(p_penyelesaian) loop
        v_mhs_id := (v_item->>'mahasiswa_id')::uuid;
        v_sol := v_item->>'penyelesaian';
        if v_sol not in ('dispensasi', 'daring', 'sesi_manual') then
          raise exception 'Nilai penyelesaian tidak valid: %', v_sol using errcode = '22023';
        end if;
        update public.pengalihan_tanpa_sesi
           set penyelesaian = v_sol,
               diputuskan_oleh = auth.uid()
         where pengalihan_id = p_id
           and mahasiswa_id = v_mhs_id;
      end loop;
      v_changes := v_changes || jsonb_build_object('penyelesaian_mahasiswa', p_penyelesaian);
    end if;
  end if;

  -- 4. Jika p_ruangan_id atau p_moda diberikan: ubah ruangan/moda pada sesi target
  if p_ruangan_id is not null or p_moda is not null then
    if p_sesi_id is not null then
      select * into v_target_sesi
        from public.sesi_pengalihan
       where id = p_sesi_id and pengalihan_id = p_id
         for update;
    else
      select * into v_target_sesi
        from public.sesi_pengalihan
       where pengalihan_id = p_id and jenis = 'utama'
         for update;
    end if;

    if v_target_sesi is null then
      raise exception 'Sesi target override tidak ditemukan' using errcode = 'P0002';
    end if;

    v_new_moda := coalesce(p_moda, v_target_sesi.moda);
    v_new_ruangan := case
      when v_new_moda = 'daring' then null
      else coalesce(p_ruangan_id, v_target_sesi.ruangan_id)
    end;

    begin
      update public.sesi_pengalihan
         set ruangan_id = v_new_ruangan,
             moda = v_new_moda
       where id = v_target_sesi.id;

      -- Cermin ke kolom lama pengalihan_jadwal bila sesi utama
      if v_target_sesi.jenis = 'utama' then
        update public.pengalihan_jadwal
           set ruangan_id = v_new_ruangan,
               moda = v_new_moda,
               updated_at = now()
         where id = p_id;
      else
        update public.pengalihan_jadwal
           set updated_at = now()
         where id = p_id;
      end if;
    exception
      when exclusion_violation then
        return jsonb_build_object(
          'ok', false,
          'pesan', 'Ruangan tujuan bentrok dengan jadwal lain (exclusion constraint).'
        );
    end;

    v_changes := v_changes || jsonb_build_object(
      'sesi_id', v_target_sesi.id,
      'ruangan_lama', v_target_sesi.ruangan_id,
      'ruangan_baru', v_new_ruangan,
      'moda_lama', v_target_sesi.moda,
      'moda_baru', v_new_moda
    );
  end if;

  -- 5. Audit log wajib
  insert into public.audit_log (aktor_id, aksi, entitas, entitas_id, detail)
  values (
    auth.uid(), 'override', 'pengalihan_jadwal', p_id,
    v_changes || jsonb_build_object('alasan', trim(p_alasan))
  );

  -- 6. Notifikasi ke dosen
  perform public.buat_notifikasi(
    v_pengalihan.dibuat_oleh,
    'Pengalihan Jadwal Di-override Admin',
    trim(p_alasan),
    'peringatan',
    p_id
  );

  -- Notifikasi ke mahasiswa hanya jika paket sudah disetujui
  if v_pengalihan.status = 'disetujui' and (p_ruangan_id is not null or p_moda is not null) then
    for v_mhs in
      select mahasiswa_id from public.peserta_kelas where kelas_id = v_pengalihan.kelas_id
    loop
      perform public.buat_notifikasi(
        v_mhs.mahasiswa_id,
        'Perubahan Detail Jadwal Pengganti',
        trim(p_alasan),
        'info',
        p_id
      );
    end loop;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.override_pengalihan is
  'Admin prodi memindahkan ruang/moda sesi atau menetapkan penyelesaian (dispensasi/daring/sesi_manual) bagi mahasiswa belum terakomodasi';

-- ----------------------------------------------------------------------------
-- 12. RPC: jadwal_saya (DIPERBARUI — Per-penempatan Mahasiswa & Semua Sesi Dosen)
-- ----------------------------------------------------------------------------
drop function if exists public.jadwal_saya(date, date);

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
  v_role    public.user_role;
  v_uid     uuid := auth.uid();
  v_result  jsonb := '[]'::jsonb;
  v_rec     record;
  v_tgl     date;
  v_hari    smallint;
begin
  v_role := public.auth_role();
  if v_role is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  v_tgl := p_mulai;
  while v_tgl <= p_selesai loop
    v_hari := extract(isodow from v_tgl)::smallint;

    -- 1. Jadwal reguler (dicoret 'dialihkan' bila ada pengalihan disetujui pada tanggal_asli)
    for v_rec in
      select
        jr.id as jadwal_id,
        jr.kelas_id,
        mk.kode_mk,
        mk.nama_mk,
        k.nama_kelas,
        jr.ruangan_id,
        r.kode_ruangan,
        jr.jam_mulai,
        jr.jam_selesai,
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
        'kode_mk', v_rec.kode_mk,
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

    -- 2. Sesi pengalihan yang disetujui pada tanggal ini (utama + alternatif sesuai penempatan)
    for v_rec in
      select
        sp.id as sesi_id,
        sp.pengalihan_id,
        sp.jenis as jenis_sesi,
        sp.kelompok_ke,
        pj.kelas_id,
        mk.kode_mk,
        mk.nama_mk,
        k.nama_kelas,
        sp.ruangan_id,
        r.kode_ruangan,
        sp.jam_mulai,
        sp.jam_selesai,
        sp.moda,
        pj.tanggal_asli
      from public.sesi_pengalihan sp
      join public.pengalihan_jadwal pj on pj.id = sp.pengalihan_id
      join public.kelas k on k.id = pj.kelas_id
      join public.mata_kuliah mk on mk.id = k.mata_kuliah_id
      left join public.ruangan r on r.id = sp.ruangan_id
      where sp.tanggal = v_tgl
        and sp.aktif = true
        and pj.status = 'disetujui'
        and (
          (
            v_role = 'mahasiswa'
            and (
              -- Jika ditempatkan di sesi alternatif: tampilkan sesi alternatifnya saja
              (
                sp.jenis = 'alternatif'
                and exists (
                  select 1 from public.peserta_sesi_alternatif psa
                   where psa.sesi_id = sp.id and psa.mahasiswa_id = v_uid
                )
              )
              or
              -- Jika tidak bentrok: tampilkan sesi utama saja
              (
                sp.jenis = 'utama'
                and exists (
                  select 1 from public.peserta_kelas pk
                   where pk.kelas_id = pj.kelas_id and pk.mahasiswa_id = v_uid
                )
                and not exists (
                  select 1 from public.peserta_sesi_alternatif psa
                   where psa.pengalihan_id = pj.id and psa.mahasiswa_id = v_uid
                )
                and not exists (
                  select 1 from public.pengalihan_tanpa_sesi pts
                   where pts.pengalihan_id = pj.id and pts.mahasiswa_id = v_uid
                )
              )
            )
          )
          or
          (v_role = 'dosen' and sp.dosen_id = v_uid)
          or
          (v_role = 'admin_prodi')
        )
    loop
      v_result := v_result || jsonb_build_object(
        'id', v_rec.sesi_id,
        'sesi_id', v_rec.sesi_id,
        'tanggal', v_tgl,
        'tipe', 'pengganti',
        'jenis_sesi', v_rec.jenis_sesi,
        'kelompok_ke', v_rec.kelompok_ke,
        'pengalihan_id', v_rec.pengalihan_id,
        'kelas_id', v_rec.kelas_id,
        'kode_mk', v_rec.kode_mk,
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
  'Mengembalikan jadwal personal sesuai penempatan: mahasiswa terdampak melihat sesi alternatifnya, lainnya melihat sesi utama';

-- ----------------------------------------------------------------------------
-- 13. IZIN EKSEKUSI (GRANTS)
-- ----------------------------------------------------------------------------
grant select on public.sesi_pengalihan to authenticated;
grant select on public.peserta_sesi_alternatif to authenticated;
grant select on public.pengalihan_tanpa_sesi to authenticated;

grant execute on function public.mahasiswa_boleh_lihat_sesi(uuid, uuid, public.jenis_sesi) to authenticated;
grant execute on function public.cek_konflik(uuid, date, time, time, public.moda_kuliah, uuid, uuid) to authenticated, anon;
grant execute on function public.rencanakan_sesi_alternatif(uuid, date, time, time, public.moda_kuliah, uuid, integer, integer, uuid) to authenticated;
grant execute on function public.cari_slot_alternatif(uuid, date, integer, integer, uuid) to authenticated;
grant execute on function public.ajukan_pengalihan(uuid, uuid, date, date, time, time, public.moda_kuliah, uuid, text, text, jsonb) to authenticated;
grant execute on function public.putuskan_pengalihan(uuid, public.status_pengalihan, text) to authenticated;
grant execute on function public.override_pengalihan(uuid, uuid, public.moda_kuliah, text, uuid, jsonb) to authenticated;
grant execute on function public.jadwal_saya(date, date) to authenticated;
