# Revisi Alur SIP-KP — Pengalihan Mahasiswa Bentrok ke Sesi Alternatif

| | |
|---|---|
| **Dokumen** | Addendum untuk `PRD.md` v1.0 (menggantikan bagian yang disebut di bagian 7) |
| **Versi** | 1.2 — Selaras Konteks Prodi Teknik Informatika FT UNUJA |
| **Topik Aplikasi** | Sistem berbasis web untuk mengelola penjadwalan kuliah pengganti sementara di Program Studi Teknik Informatika, Fakultas Teknik, Universitas Nurul Jadid (UNUJA) |
| **Syarat utama** | **Tampilan frontend tidak berubah** (layout, warna, tipografi, navigasi, komponen). Perubahan hanya pada alur data, logika basis data, dan isi teks di dalam komponen yang sudah ada |

## 0. Konteks Domain & Prinsip Alur (TI FT UNUJA)

Sistem mengelola **kuliah pengganti sementara** untuk satu sesi pertemuan yang berhalangan pada tanggal tertentu (`tanggal_asli`) tanpa mengubah jadwal tetap semester di SIAKAD. Alur ini dirancang untuk kondisi nyata di **Program Studi Teknik Informatika, Fakultas Teknik, UNUJA**:

1. **Hari perkuliahan aktif UNUJA**: **Sabtu, Minggu, Senin, Selasa, Rabu** (`isodow` 6, 7, 1, 2, 3), pukul **07:00–17:00 WIB** dengan buffer mobilitas **15 menit**. **Kamis dan Jumat** (`isodow` 4, 5) merupakan hari libur pesantren dan hanya dipakai sebagai *fallback* terakhir bila hari aktif tidak mencukupi.
2. **Ruangan Gedung D FT UNUJA & Moda**: mencakup 12 ruangan resmi (3 Lab Pemrograman, Lab Arsitektur Enterprise, Lab AR/VR, Lab Jaringan, dan 6 Ruang Teori D2.01–D3.03) untuk moda **Luring**, serta opsi **Daring/Online** tanpa keterikatan ruang fisik. Kelas yang dikelola menggunakan rombel **B, C, D, E, F** beserta mahasiswa mengulang/lintas semester.
3. **Pengalihan mahasiswa bentrok ke sesi alternatif**: **yang dialihkan ke hari, jam, dan ruangan lain adalah mahasiswa yang bentrok dengan mata kuliah lain**, bukan menggagalkan seluruh pengajuan kelas. Kelas tetap memakai satu **sesi utama** pengganti sementara; mahasiswa yang bentrok otomatis diberi **sesi alternatif** (maksimal 2 kelompok) untuk materi yang sama, atau ditetapkan penyelesaiannya oleh Admin Prodi bila tidak terakomodasi.

---

## 1. Masalah pada alur saat ini

Alur PRD v1.0 mensyaratkan **nol bentrok untuk seluruh peserta** pada satu slot tunggal. Akibatnya:

1. Satu mahasiswa mengulang atau lintas semester yang bentrok bisa menggagalkan seluruh pengajuan, padahal 39 mahasiswa lain bebas.
2. Semakin besar kelas dan semakin beragam peserta, semakin kecil peluang menemukan slot yang bebas untuk semua orang. Ini justru kebuntuan (*deadlock*) yang ingin dihindari proyek.
3. Rekomendasi slot hanya menghasilkan "jam lain untuk semua", tidak mengenali bahwa sebagian kecil mahasiswa-lah penyebab bentrok.
4. Mahasiswa terdampak tidak punya jalur resmi; mereka dibiarkan absen atau mengurus sendiri.

## 2. Konsep baru

Satu pengajuan menjadi **paket sesi**:

- **Sesi utama**: untuk seluruh peserta yang bebas bentrok pada slot yang dipilih dosen.
- **Sesi alternatif (0 sampai 2 kelompok)**: untuk mahasiswa yang bentrok pada sesi utama. Dosen mengajar materi yang sama pada hari, jam, dan ruangan lain yang dipilih otomatis oleh sistem, dan dosen cukup mengonfirmasi.
- **Belum terakomodasi**: mahasiswa yang tidak muat di sesi mana pun ditandai dan diputuskan oleh Admin Prodi (dispensasi, daring, atau sesi manual).

Satu paket diverifikasi **sekali** oleh Admin dan dikunci **sekali** (24 jam) mencakup semua ruangan di dalamnya.

### 2.1 Alur baru

```mermaid
flowchart TD
  A([Dosen berhalangan]) --> B[Pilih kelas, sesi reguler, tanggal, jam, moda, ruangan untuk SESI UTAMA]
  B --> C{Cek dosen dan ruangan pada sesi utama}
  C -- Bentrok --> D[Rekomendasi slot utama, urut dari mahasiswa bentrok paling sedikit]
  D --> B
  C -- Aman --> E[Hitung mahasiswa yang bentrok pada sesi utama]
  E --> F{Ada mahasiswa bentrok?}
  F -- Tidak --> K[Ringkasan dan kirim]
  F -- Ya --> G[Planner: cari sesi alternatif untuk mahasiswa terdampak]
  G --> H{Semua terakomodasi?}
  H -- Ya --> I[Tampilkan rencana sesi alternatif untuk dikonfirmasi dosen]
  H -- Sebagian --> J[Tampilkan rencana + daftar belum terakomodasi]
  I --> K
  J --> K
  K --> L[ajukan_pengalihan: kunci semua ruangan paket 24 jam, status Menunggu]
  L --> M[Admin memverifikasi paket]
  M -- Setujui --> N[Semua sesi terkunci permanen, notifikasi per kelompok]
  M -- Tolak --> O[Semua kunci dilepas]
  M -- Lewat 24 jam --> P[Semua kunci dilepas otomatis]
  N --> Q[Kalender mahasiswa: sesi utama atau sesi alternatif sesuai penempatan]
```

### 2.2 Algoritma Planner (greedy set cover)

Masukan: kelas K dengan peserta P, sesi utama (tanggal T, rentang [m, s), moda, ruangan R), horizon H hari (default 7), batas sesi alternatif Gmax (default 2).

1. Hitung `B` = mahasiswa di P yang bentrok pada sesi utama (dengan buffer 15 menit), beserta alasannya (mata kuliah penyebab dan rentang).
2. Jika `B` kosong, selesai (tidak ada sesi alternatif).
3. `Sisa ← B`. Ulangi hingga `Sisa` kosong atau jumlah kelompok = Gmax:
   1. Bentuk kandidat: tiap hari T+1..T+H (**hari kuliah aktif UNUJA Sabtu–Rabu** `isodow ∈ {6,7,1,2,3}` dulu, lalu **hari libur pesantren Kamis–Jumat** `isodow ∈ {4,5}` sebagai *fallback*), tiap awal slot pada grid 15 menit di 07:00–17:00 WIB yang masih muat durasi sesi utama.
   2. Untuk tiap kandidat, harus lolos: **dosen bebas** (jadwal reguler, sesi aktif lain, dan jarak ≥ 15 menit dari sesi utama dan sesi alternatif lain milik dosen yang sama); **ruangan bebas** (12 ruangan Gedung D FT UNUJA) dan `kapasitas ≥` jumlah yang akan dicakup (atau moda daring tanpa ruangan).
   3. Hitung `Cakup(kandidat)` = anggota `Sisa` yang bebas bentrok pada kandidat itu.
   4. Pilih kandidat dengan `|Cakup|` terbesar. Seri dipecah berdasarkan: tanggal terdekat dari T, lalu ruangan yang sama dengan sesi utama, lalu jam terdekat dari jam sesi utama.
   5. Buat kelompok baru berisi `Cakup`; `Sisa ← Sisa \ Cakup`.
4. `Sisa` yang tersisa menjadi **belum terakomodasi**. Planner mengusulkan moda daring sebagai opsi bila ada kandidat daring yang mencakup mereka.

Catatan analisis (untuk laporan): ini heuristik *greedy* untuk masalah *set cover*, sehingga tidak menjamin jumlah kelompok minimum; pembatasan Gmax = 2 menjaga beban dosen dan menyederhanakan kolaborasi. Kebijakan ini adalah asumsi yang perlu disepakati dengan Prodi.

### 2.3 Peringkat rekomendasi sesi utama

Smart Slot Finder tidak lagi hanya mencari slot dengan nol bentrok. Kandidat sesi utama diurutkan berdasarkan **jumlah mahasiswa bentrok paling sedikit**, lalu kedekatan dengan jam usulan. Item rekomendasi menampilkan teks seperti "3 mahasiswa memakai sesi alternatif".

Bila jumlah mahasiswa bentrok melebihi 50% peserta, tampilkan peringatan (gaya banner amber yang sudah ada) "Sebagian besar peserta bentrok pada slot ini, pertimbangkan slot lain". Pengajuan tetap boleh dikirim.

---

## 3. Aturan bisnis tambahan

| ID | Aturan |
|---|---|
| BR-09 | Satu pengajuan = satu sesi utama + 0..Gmax sesi alternatif (default Gmax = 2) |
| BR-10 | Mahasiswa terdampak adalah peserta yang bentrok dengan **sesi apa pun** milik mereka (reguler atau sesi pengalihan aktif kelas lain), dengan buffer 15 menit |
| BR-11 | Setiap mahasiswa terdampak ditempatkan di **tepat satu** sesi alternatif per pengajuan, dan tidak dihitung hadir pada sesi utama |
| BR-12 | Sesi alternatif memakai durasi dan materi yang sama dengan sesi utama; dosen yang sama mengajar |
| BR-13 | Dosen tidak boleh mengajar dua sesi tumpang tindih dalam satu pengajuan; jarak antar-sesi dosen ≥ 15 menit |
| BR-14 | Mahasiswa yang belum terakomodasi tidak memblokir pengajuan, tetapi Admin wajib memutuskan penyelesaiannya sebelum menyetujui paket |
| BR-15 | Kunci 24 jam, persetujuan, penolakan, pembatalan, dan kedaluwarsa berlaku atas **seluruh paket sekaligus** |
| BR-16 | Server selalu menghitung ulang rencana saat `ajukan_pengalihan` dan `putuskan_pengalihan`; data rencana dari klien tidak dipercaya |

Jumlah kebutuhan fungsional **tetap 10** (rubrik meminta tepat 10 FR): revisi ini memperluas kriteria penerimaan FR-04, FR-05, FR-06, FR-07, dan FR-08 (bagian 7), bukan menambah FR baru.

---

## 4. Perubahan basis data

Prinsip: **tidak merusak** tabel dan layar yang sudah berjalan. Kolom lama di `pengalihan_jadwal` tetap ada sebagai cermin sesi utama sampai seluruh pembacaan berpindah ke tabel baru.

### 4.1 ERD tambahan

```mermaid
erDiagram
  PENGALIHAN_JADWAL ||--o{ SESI_PENGALIHAN : memiliki
  SESI_PENGALIHAN ||--o{ PESERTA_SESI_ALTERNATIF : menampung
  PROFILES ||--o{ PESERTA_SESI_ALTERNATIF : ditempatkan
  PENGALIHAN_JADWAL ||--o{ PENGALIHAN_TANPA_SESI : menandai
  PROFILES ||--o{ PENGALIHAN_TANPA_SESI : belum_terakomodasi
  RUANGAN o|--o{ SESI_PENGALIHAN : dipakai

  SESI_PENGALIHAN {
    uuid id PK
    uuid pengalihan_id FK
    jenis_sesi jenis
    smallint kelompok_ke
    uuid dosen_id FK
    uuid ruangan_id FK
    moda_kuliah moda
    date tanggal
    time jam_mulai
    time jam_selesai
    boolean aktif
  }
  PESERTA_SESI_ALTERNATIF {
    uuid sesi_id FK
    uuid mahasiswa_id FK
    uuid pengalihan_id FK
    jsonb alasan_bentrok
  }
  PENGALIHAN_TANPA_SESI {
    uuid pengalihan_id FK
    uuid mahasiswa_id FK
    jsonb alasan_bentrok
    text penyelesaian
    uuid diputuskan_oleh FK
  }
```

### 4.2 SQL acuan (agen wajib menulis migrasi lengkap, backfill, dan mengujinya)

```sql
create type jenis_sesi as enum ('utama','alternatif');

create table sesi_pengalihan (
  id uuid primary key default gen_random_uuid(),
  pengalihan_id uuid not null references pengalihan_jadwal(id) on delete cascade,
  jenis jenis_sesi not null,
  kelompok_ke smallint not null default 0,      -- 0 = utama, 1..n = alternatif
  dosen_id uuid not null references profiles(id), -- salinan sengaja, untuk constraint dosen
  ruangan_id uuid references ruangan(id),
  moda moda_kuliah not null,
  tanggal date not null,
  jam_mulai time not null,
  jam_selesai time not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  check (jam_selesai > jam_mulai),
  check (moda = 'daring' or ruangan_id is not null),
  check ((jenis = 'utama' and kelompok_ke = 0) or (jenis = 'alternatif' and kelompok_ke > 0)),
  unique (pengalihan_id, kelompok_ke),
  slot_range tsrange generated always as
    (tsrange(tanggal + jam_mulai, tanggal + jam_selesai, '[)')) stored,
  constraint ex_sesi_ruangan
    exclude using gist (ruangan_id with =, slot_range with &&)
    where (moda = 'luring' and aktif),
  constraint ex_sesi_dosen
    exclude using gist (dosen_id with =, slot_range with &&)
    where (aktif)
);

create table peserta_sesi_alternatif (
  sesi_id uuid not null references sesi_pengalihan(id) on delete cascade,
  mahasiswa_id uuid not null references profiles(id),
  pengalihan_id uuid not null references pengalihan_jadwal(id) on delete cascade,
  alasan_bentrok jsonb not null,                 -- [{nama_mk, rentang}]
  primary key (sesi_id, mahasiswa_id),
  unique (pengalihan_id, mahasiswa_id)           -- BR-11
);

create table pengalihan_tanpa_sesi (
  pengalihan_id uuid not null references pengalihan_jadwal(id) on delete cascade,
  mahasiswa_id uuid not null references profiles(id),
  alasan_bentrok jsonb not null,
  penyelesaian text check (penyelesaian in ('dispensasi','daring','sesi_manual')),
  diputuskan_oleh uuid references profiles(id),
  primary key (pengalihan_id, mahasiswa_id)
);

-- Status paket menentukan seluruh sesinya (BR-15)
create or replace function public.sinkron_aktif_sesi() returns trigger
language plpgsql as $$
begin
  update sesi_pengalihan
     set aktif = (new.status in ('menunggu','disetujui'))
   where pengalihan_id = new.id;
  return new;
end $$;

create trigger trg_sinkron_aktif_sesi
after update of status on pengalihan_jadwal
for each row execute function public.sinkron_aktif_sesi();

-- Backfill: setiap pengalihan lama menjadi satu sesi 'utama'
insert into sesi_pengalihan
  (pengalihan_id, jenis, kelompok_ke, dosen_id, ruangan_id, moda, tanggal, jam_mulai, jam_selesai, aktif)
select p.id, 'utama', 0, k.dosen_id, p.ruangan_id, p.moda, p.tanggal_pengganti,
       p.jam_mulai, p.jam_selesai, p.status in ('menunggu','disetujui')
from pengalihan_jadwal p join kelas k on k.id = p.kelas_id;
```

Catatan desain:
- `dosen_id` di `sesi_pengalihan` adalah salinan dari `kelas.dosen_id`, dipertahankan sengaja agar constraint `ex_sesi_dosen` (anti dosen mengajar ganda) bisa ditegakkan di basis data. Dokumentasikan ini sebagai denormalisasi terkendali di `ARCHITECTURE.md`.
- Constraint lama `ex_ruangan_tanpa_tumpang_tindih` pada `pengalihan_jadwal` boleh dipertahankan selama masa transisi, lalu dihapus setelah semua pembacaan memakai `sesi_pengalihan`.
- Kolom `ruangan_id`, `tanggal_pengganti`, `jam_mulai`, `jam_selesai` di `pengalihan_jadwal` tetap diisi dari sesi utama agar layar yang ada tidak rusak.

### 4.3 RLS untuk tabel baru (default tolak; mutasi hanya lewat RPC)

| Tabel | Mahasiswa | Dosen | Admin Prodi |
|---|---|---|---|
| `sesi_pengalihan` | SELECT bila paket `disetujui` dan (sesi utama pada kelas yang ia ikuti dan ia **bukan** peserta sesi alternatif paket itu) atau (ia peserta sesi tersebut) | SELECT sesi pada pengalihan miliknya | SELECT semua |
| `peserta_sesi_alternatif` | SELECT baris sendiri, **bukan** anggota kelompok lain | SELECT pada pengalihan miliknya | SELECT semua |
| `pengalihan_tanpa_sesi` | — | SELECT pada pengalihan miliknya | SELECT semua; keputusan lewat RPC |

---

## 5. Perubahan fungsi RPC (kontrak)

Nama lama dipertahankan. Parameter baru bersifat opsional agar pemanggil lama tidak rusak.

| Fungsi | Perubahan |
|---|---|
| `cek_konflik` | Dimensi mahasiswa tidak lagi menjadi penolak. Hasil tambahan: `mahasiswa_bentrok: [{ mahasiswa_id, nama, alasan: [{ nama_mk, rentang }] }]` dan `jumlah_bentrok`. `tersedia` kini hanya bergantung pada **dosen dan ruangan** pada sesi utama |
| `cari_slot_alternatif` | Dipecah dua tujuan: (a) **rekomendasi sesi utama** diurut `jumlah_bentrok` menaik; (b) hasil per slot menyertakan `jumlah_bentrok` |
| `rencanakan_sesi_alternatif` *(baru)* | `p_kelas_id`, `p_tanggal`, `p_jam_mulai`, `p_jam_selesai`, `p_moda`, `p_ruangan_id?`, `p_horizon_hari default 7`, `p_maks_sesi default 2` → `{ mahasiswa_bentrok[], rencana: [{ kelompok_ke, tanggal, jam_mulai, jam_selesai, ruangan_id?, moda, mahasiswa_ids[], jumlah }], belum_terakomodasi[] }`. Hanya membaca (tidak mengunci) |
| `ajukan_pengalihan` | Menerima `p_rencana jsonb default null` (hasil planner yang dikonfirmasi dosen). Server **menghitung ulang** (BR-16), mengunci semua ruangan paket dengan `SELECT ... FOR UPDATE` **berurutan menurut id** (mencegah *deadlock* antar-transaksi), menyisipkan header, sesi utama, sesi alternatif, penempatan mahasiswa, dan mahasiswa belum terakomodasi dalam satu transaksi. `exclusion_violation` pada sesi mana pun → seluruh transaksi dibatalkan dengan konflik yang ramah |
| `putuskan_pengalihan` | Setujui: validasi ulang semua sesi dan wajib tidak ada mahasiswa belum terakomodasi tanpa `penyelesaian` (BR-14). Tolak/setujui menulis `audit_log` dan notifikasi per kelompok |
| `batalkan_pengalihan` | Berlaku atas seluruh paket; sesi dinonaktifkan oleh trigger |
| `override_pengalihan` | Tambah opsi menetapkan `penyelesaian` untuk mahasiswa belum terakomodasi (`dispensasi`/`daring`/`sesi_manual`), wajib alasan, tercatat di `audit_log` |
| `jadwal_saya` | Per mahasiswa: jika ia peserta sesi alternatif → tampilkan sesi alternatifnya; jika bukan → sesi utama. Sesi reguler pada `tanggal_asli` tetap dicoret untuk seluruh kelas |
| `pg_cron` auto-release | Tidak berubah; trigger menonaktifkan semua sesi paket yang kedaluwarsa |

Contoh hasil `rencanakan_sesi_alternatif`:

```json
{
  "mahasiswa_bentrok": [
    { "mahasiswa_id": "…", "nama": "Contoh A", "alasan": [{ "nama_mk": "Basis Data", "rentang": "07:00-09:30" }] }
  ],
  "rencana": [
    { "kelompok_ke": 1, "tanggal": "2026-12-07", "jam_mulai": "10:00", "jam_selesai": "12:30",
      "ruangan_id": "…", "moda": "luring", "jumlah": 6, "mahasiswa_ids": ["…"] }
  ],
  "belum_terakomodasi": []
}
```

---

## 6. Perubahan antarmuka: **hanya isi, bukan desain**

### 6.1 Pagar pengaman desain (wajib)

- **Dilarang**: mengubah `tailwind.config`, design tokens, font, warna, radius, ukuran, jarak, struktur layout (sidebar, topbar, hero, kartu), rute, atau item navigasi yang sudah ada; menambah halaman atau komponen visual baru.
- **Diizinkan**: menambah **teks dan baris data** di dalam komponen yang sudah ada, memakai kelas Tailwind dan komponen yang sudah dipakai di tempat lain (`StatusBadge`, `SlotSuggestionList`, banner amber/galat, pola baris "Jadwal Baru / Pukul / Ruang").
- Bila sebuah kebutuhan tampak memerlukan elemen visual baru, **berhenti dan tanya**; jangan membuatnya.
- Verifikasi: ambil tangkapan layar semua layar utama **sebelum** perubahan (baseline) dan sesudahnya; layar tanpa data alternatif harus identik (perbedaan piksel ≈ 0), dan layar dengan data alternatif hanya berbeda pada baris teks yang ditambahkan.

### 6.2 Titik sentuh yang diizinkan

| Kode | Lokasi (komponen yang sudah ada) | Perubahan isi |
|---|---|---|
| U1 | Wizard Dosen → `ConflictPanel`, baris **Mahasiswa** | Saat ada bentrok: status berubah dari "bentrok" menjadi teks "N mahasiswa dialihkan ke sesi alternatif" (bukan penolakan). Rincian mengikuti pola daftar yang ada |
| U2 | Wizard Dosen → `SlotSuggestionList` | Item rekomendasi menampilkan keterangan jumlah mahasiswa yang memakai sesi alternatif. Rencana sesi alternatif ditampilkan sebagai item daftar bergaya sama (hari, jam, ruang, jumlah mahasiswa) |
| U3 | Wizard Dosen → Ringkasan (langkah 4) | Tambah baris "Sesi alternatif (n)" dan "Belum terakomodasi (n)" memakai pola baris ringkasan yang ada |
| U4 | Dosen → daftar dan detail Pengajuan; Admin → panel **Tinjau** | Tambah baris "Sesi alternatif" dengan pola baris "Jadwal Baru / Pukul / Ruang". Untuk Admin, bila ada belum terakomodasi, pakai banner amber yang sudah ada dan kontrol pilihan penyelesaian dengan komponen form yang sudah ada |
| U5 | Kalender Mahasiswa dan Dasbor | Sesi alternatif tampil sebagai entri "Pengganti" biasa dengan tanggal dan jam miliknya; tidak ada gaya baru |
| U6 | Notifikasi | Teks notifikasi baru (kelompok sesi alternatif, penugasan, keputusan) |

---

## 7. Perubahan pada PRD v1.0

| Bagian PRD | Perubahan |
|---|---|
| 1.2 G2 | "bebas bentrok tiga arah" menjadi: **tidak ada dosen dan ruangan ganda; setiap mahasiswa bentrok mendapat sesi alternatif atau keputusan Prodi** |
| FR-04 | Dosen dan ruangan menjadi penolak keras; mahasiswa menjadi daftar terdampak (`mahasiswa_bentrok`), bukan penolak |
| FR-05 | Slot Finder mengurutkan berdasarkan bentrok paling sedikit, dan `rencanakan_sesi_alternatif` (greedy set cover) menghasilkan sesi alternatif |
| FR-06 | Kunci dan auto-release berlaku atas seluruh paket sesi |
| FR-07 | Admin memverifikasi paket; wajib memutuskan mahasiswa belum terakomodasi |
| FR-08 | Kalender per mahasiswa menampilkan sesi sesuai penempatan |
| 2.4 | Tambah BR-09 s.d. BR-16 |
| 3.3 | Ganti diagram alur utama dengan bagian 2.1 dokumen ini |
| 5.1–5.4 | Tambah tabel baru, constraint `ex_sesi_*`, dan RLS (bagian 4) |
| 6.4 | Perbarui kontrak API (bagian 5) |
| Lampiran C | Tambah kasus uji bagian 8 |

---

## 8. Kasus uji tambahan

| ID | Skenario | Hasil yang benar |
|---|---|---|
| TC-ALT01 | 7 dari 40 mahasiswa bentrok pada sesi utama; ada satu slot alternatif yang membebaskan ketujuhnya | 1 kelompok berisi 7 mahasiswa; `belum_terakomodasi` kosong |
| TC-ALT02 | Mahasiswa terdampak bentrok pada waktu berbeda sehingga tidak ada satu slot yang mencakup semua | 2 kelompok (Gmax = 2) mencakup semuanya |
| TC-ALT03 | Sebagian mahasiswa tidak bebas di slot mana pun dalam horizon | Mereka masuk `belum_terakomodasi`; persetujuan Admin diblokir sampai ada `penyelesaian` |
| TC-ALT04 | Dosen sibuk di seluruh kandidat dalam horizon | Tidak ada sesi alternatif luring; sistem menawarkan moda daring bila ada |
| TC-ALT05 | Kapasitas ruang kandidat lebih kecil dari jumlah yang akan dicakup | Kandidat itu ditolak |
| TC-ALT06 | Dua dosen berebut ruangan dan jam yang sama untuk sesi alternatif | Tepat satu paket berhasil; paket lain gagal utuh (tidak ada sesi yatim) |
| TC-ALT07 | Sesi alternatif jatuh kurang dari 15 menit dari sesi utama dosen yang sama (14 menit vs 15 menit) | 14 menit ditolak; 15 menit lolos |
| TC-ALT08 | Insert langsung dua sesi dosen yang tumpang tindih | Ditolak `exclusion_violation` (`ex_sesi_dosen`) |
| TC-ALT09 | Kalender: mahasiswa terdampak vs bukan terdampak | Terdampak melihat sesi alternatif saja; lainnya melihat sesi utama |
| TC-ALT10 | Paket ditolak, dibatalkan, atau kedaluwarsa | Seluruh sesi `aktif = false`; semua ruangan bebas lagi |
| TC-ALT11 | Klien mengirim `p_rencana` yang memasukkan mahasiswa tidak bentrok atau ruangan terpakai | Server menghitung ulang; payload yang tidak valid ditolak |
| TC-ALT12 | RLS: mahasiswa membaca anggota kelompok lain; dosen kelas lain membaca sesi | 0 baris |
| TC-ALT13 | Dua paket mengunci ruangan A dan B dalam urutan berbeda secara bersamaan | Tidak terjadi *deadlock*; keduanya selesai atau satu gagal bersih |
| TC-ALT14 | Benchmark `rencanakan_sesi_alternatif`, kelas 40 mahasiswa, horizon 7 hari | p95 tercatat; target < 2 detik (jika terlampaui, optimalkan menjadi operasi himpunan) |
| TC-ALT15 | Regresi visual layar utama sebelum vs sesudah | Layar tanpa data alternatif identik |

---

## 9. Prompt untuk Antigravity (tempel bertahap; PRD dan dokumen ini ada di `docs/`)

**Prompt R-Utama**

```
Baca docs/PRD.md dan docs/ALUR_REVISI_SESI_ALTERNATIF.md sampai habis. Dokumen revisi ini MENGGANTIKAN bagian PRD yang disebut di bagiannya 7. Aplikasi sudah berjalan; tugasmu mengubah ALUR dan LOGIKA, BUKAN tampilan.

ATURAN KERAS
1. Dilarang mengubah desain frontend: tailwind.config, tokens, font, warna, layout, rute, navigasi, atau membuat komponen visual baru. Hanya boleh menambah teks/baris data di komponen yang sudah ada sesuai bagian 6.2 (U1-U6). Jika ragu, berhenti dan tanya.
2. Semua logika di basis data (RPC). Server menghitung ulang rencana; jangan percaya data rencana dari klien (BR-16).
3. Jangan merusak data dan layar yang ada. Migrasi harus idempoten dan menyertakan backfill; kolom lama tetap diisi sebagai cermin sesi utama.
4. Tulis SQL test untuk TC-ALT01..13 SEBELUM implementasi, pastikan gagal, lalu implementasikan sampai hijau.
5. Pertahankan aturan keras PROMPT_ANTIGRAVITY.md (RLS default-tolak, auth_role(), tanpa rahasia di repo, buffer 15 menit dengan pertidaksamaan tegas, WIB, Conventional Commits).
6. Kerjakan satu fase per perintah: tulis rencana dan BERHENTI menunggu persetujuanku; laporkan hasil perintah verifikasi yang nyata.

Konfirmasi dengan meringkas: konsep sesi utama + sesi alternatif, 8 aturan BR-09..BR-16, dan 6 titik sentuh UI (U1-U6). Lalu tunggu "Mulai R0".
```

**R0 — Audit tanpa mengubah apa pun**
```
Mulai R0. JANGAN mengubah berkas. Petakan: (a) semua tempat frontend memanggil cek_konflik, cari_slot_alternatif, ajukan_pengalihan, putuskan_pengalihan, jadwal_saya, dan membaca pengalihan_jadwal; (b) komponen yang merender ConflictPanel, SlotSuggestionList, ringkasan wizard, detail pengajuan dosen, panel Tinjau admin, kalender; (c) skema dan RLS aktual vs PRD. Ambil tangkapan layar baseline semua layar utama untuk ketiga peran (simpan di docs/design/baseline/). Laporkan tabel titik sentuh U1-U6 dengan nama berkas sebenarnya dan setiap perbedaan kode vs PRD.
```

**R1 — Skema dan backfill**
```
Mulai R1 (bagian 4). Migrasi: jenis_sesi, sesi_pengalihan (+ constraint ex_sesi_ruangan, ex_sesi_dosen), peserta_sesi_alternatif, pengalihan_tanpa_sesi, trigger sinkron_aktif_sesi, backfill sesi utama dari pengalihan_jadwal, RLS sesuai 4.3. Uji: supabase db reset sukses; TC-ALT08, TC-ALT10, TC-ALT12. Perbarui tipe database.ts dan ERD.
```

**R2 — Engine dan planner**
```
Mulai R2 (bagian 2.2, 3, 5). Implementasikan helper bentrok mahasiswa, ubah cek_konflik, tambah rencanakan_sesi_alternatif (greedy set cover), perbarui cari_slot_alternatif (urut jumlah_bentrok), ubah ajukan_pengalihan (kunci ruangan berurutan menurut id, hitung ulang server, transaksi atomik), putuskan_pengalihan, batalkan_pengalihan, override_pengalihan, dan jadwal_saya. Jalankan TC-ALT01..07, 09, 11, 13 dan semua uji lama (TC-B, TC-L, TC-C, TC-R) agar tidak ada regresi. Benchmark TC-ALT14 dan laporkan p50/p95.
```

**R3 — Integrasi UI (tanpa mengubah desain)**
```
Mulai R3 (bagian 6). Sambungkan U1-U6 ke RPC baru. Ubah HANYA isi teks/baris data pada komponen yang sudah ada. Setelah selesai, ambil tangkapan layar ulang dan bandingkan dengan baseline R0; laporkan selisih. Layar tanpa data alternatif harus identik. Jangan menyentuh berkas styling.
```

**R4 — Notifikasi, dokumentasi, regresi**
```
Mulai R4. Notifikasi per kelompok (U6), perbarui docs/PRD.md sesuai bagian 7, ARCHITECTURE.md (ERD, kontrak API, catatan denormalisasi dosen_id), dan HASIL_PENGUJIAN.md dengan hasil nyata TC-ALT01..15. Jalankan seluruh uji dan lint, tsc, build; laporkan.
```

---

## 10. Dampak pada dokumen lain

- **Laporan 5 halaman**: tambahkan dua kalimat pada Persoalan 3 (penanganan kebuntuan): deteksi bentrok kini menghasilkan *himpunan mahasiswa terdampak*, bukan penolakan, dan sesi alternatif dicari dengan heuristik *greedy set cover*; sesuaikan tabel B7/B8 dan sebut bahwa dosen kini juga dilindungi constraint basis data (`ex_sesi_dosen`).
- **Laporan IMRAD**: bagian Methods menjelaskan planner dan asumsinya (Gmax = 2, horizon 7 hari, ambang 50%); bagian Results memakai hasil TC-ALT; jangan mengklaim "optimal" karena heuristik greedy tidak menjamin jumlah kelompok minimum.
- **Kebijakan yang perlu disepakati dengan Prodi** (asumsi saat ini): dosen bersedia mengajar sesi alternatif; Gmax = 2; horizon 7 hari; mahasiswa tidak diwajibkan hadir di sesi utama bila ditempatkan di sesi alternatif.
