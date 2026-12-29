# PRD — Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti Sementara Berbasis Web

| | |
|---|---|
| **Kode produk** | SIP-KP |
| **Versi / status** | 1.0 — siap diimplementasikan (UTS CPMK-0041) |
| **Tanggal** | 9 November 2026 |
| **Institusi** | Program Studi Teknik Informatika, Fakultas Teknik, Universitas Nurul Jadid (UNUJA) |
| **Tim** | Ahmad Juan Ridhotullah (Lead & Analyst), Rifaldy Fachri (UI/UX & Frontend), Ahmad Ambari (Backend & DBA), Iqbal Maulana (QA & Technical Writer) |
| **Stack** | React + Vite (TypeScript), Tailwind CSS, Supabase (PostgreSQL, Auth, Storage, RLS, Edge Functions, pg_cron) |
| **Alat bantu pengembangan** | Antigravity (agentic IDE), Git publik |

> Dokumen ini adalah **satu-satunya sumber kebenaran** untuk implementasi. Jika ada konflik dengan dokumen lain (PPT proposal, laporan Word), PRD ini yang berlaku. Perubahan stack dari proposal awal (Laravel/MySQL → React/Supabase/PostgreSQL) dicatat di bagian 7.5.

---

## 1. Goals

### 1.1 Latar belakang dan masalah

Kuliah pengganti (*make-up class*) di Prodi Teknik Informatika UNUJA masih dikoordinasikan lewat grup WhatsApp. Dampaknya: koordinasi memakan 1–3 hari, keputusan suara terbanyak mengabaikan mahasiswa mengulang/lintas semester, dan kesepakatan jadwal sering mengabaikan ketersediaan ruangan sehingga terjadi *double-booking*. SIAKAD hanya menangani jadwal tetap mingguan, bukan pengalihan sementara.

### 1.2 Tujuan produk

| ID | Tujuan | Indikator keberhasilan |
|---|---|---|
| G1 | Menggantikan koordinasi manual dengan alur pengajuan → validasi otomatis → verifikasi Prodi dalam satu sistem web | Satu pengajuan selesai end-to-end (dosen → engine → admin → mahasiswa) tanpa chat luar sistem |
| G2 | Menjamin jadwal pengganti **tidak ada dosen dan ruangan ganda; setiap mahasiswa bentrok mendapat sesi alternatif (maks. 2 kelompok) atau keputusan penyelesaian Prodi** dengan jeda mobilitas 15 menit | 0 dosen/ruangan ganda lolos pada seluruh kasus uji batas, uji paket sesi alternatif, dan uji konkurensi |
| G3 | Mencegah perebutan ruangan lewat *Temporary Lock* 24 jam dengan auto-release | 0 *double-booking* pada uji 50 permintaan paralel ke slot yang sama |
| G4 | Memberi jalan keluar saat jadwal buntu: rekomendasi slot, lintas hari, opsi daring, *heatmap* titik sumbat, override Prodi | Setiap penolakan bentrok disertai ≥ 1 rekomendasi atau jalur fallback |
| G5 | Mengamankan data akademik dengan RLS dan hak akses per peran | 100% kasus uji negatif RLS lolos (akses lintas peran ditolak) |

### 1.3 Tujuan akademik (UTS CPMK-0041, bobot 6%)

Proyek ini juga harus memenuhi rubrik penilaian. Pemetaannya:

| Aspek rubrik | Bobot | Artefak yang harus ada di repo |
|---|---|---|
| Ketepatan analisis kebutuhan | 35% | Bagian 2 PRD: **10 kebutuhan fungsional (FR-01–FR-10)** dan **5 non-fungsional (NFR-01–NFR-05)**, dengan matriks keterlacakan ke aktor dan skenario (Lampiran A) |
| Ketepatan perancangan arsitektur | 30% | `docs/ARCHITECTURE.md`: diagram arsitektur, ERD, kontrak API (bagian 5 dan 6), tanpa konflik antar-diagram |
| Kualitas deskripsi saintifik | 25% | `docs/LAPORAN_IMRAD.md`: struktur IMRAD lengkap, klaim didukung data pengujian, **10 rujukan primer dalam 5 tahun terakhir** (diisi tim dengan sumber nyata yang bisa diverifikasi) |
| Integritas dan verifikasi | 10% | Repositori Git **publik** dengan riwayat commit lengkap; semua kutipan dapat diverifikasi dari sumber primer |

### 1.4 Metrik keberhasilan

| Metrik | Target | Cara ukur |
|---|---|---|
| Waktu respons `cek_konflik` | p95 < 2 detik untuk kelas ≤ 40 mahasiswa pada data seed | Skrip benchmark 100 kali pada data seed |
| Bentrok lolos | 0 dari seluruh kasus uji batas (Lampiran C) | Black-box test + SQL test |
| *Double-booking* ruangan | 0 pada 50 permintaan paralel | Skrip konkurensi |
| Pelanggaran RLS | 0 | Kasus uji negatif per peran |
| Penyelesaian alur utama | ≤ 3 menit untuk dosen mengajukan sampai status Menunggu | Uji pengguna (≥ 5 responden) |
| Kegunaan | Skor SUS ≥ 70 | Kuesioner SUS (≥ 10 responden, bila memungkinkan) |

---

## 2. Fitur

### 2.1 Aktor dan hak akses

| Aktor | Deskripsi | Hak utama |
|---|---|---|
| **Dosen** | Dosen pengampu kelas | Mengajukan, memantau, dan membatalkan pengalihan untuk kelas yang diampu; melihat jadwal pribadi |
| **Mahasiswa** | Peserta kelas (reguler/mengulang/lintas semester) | Melihat jadwal personal dan notifikasi; tidak dapat mengubah data |
| **Admin Prodi** | Pengelola program studi | Mengelola data master, memverifikasi pengajuan, override, melihat heatmap dan audit |
| **Sistem** | Validation Engine, scheduler (pg_cron), notifier | Validasi, pengunci slot, auto-release, pengiriman notifikasi |

Hanya tiga peran akun (sesuai desain login): `mahasiswa`, `dosen`, `admin_prodi`. Tidak ada pendaftaran mandiri; akun dibuat oleh Admin Prodi.

### 2.2 Kebutuhan fungsional (10)

Prioritas memakai MoSCoW. Kolom *Skenario* merujuk ke skenario S-xx pada bagian 3.

| ID | Kebutuhan | Aktor | Skenario | Prioritas |
|---|---|---|---|---|
| FR-01 | Autentikasi dengan nomor induk (NIM/NIDN/NIP) dan kata sandi, pengalihan halaman sesuai peran | Semua | S-01 | Must |
| FR-02 | Manajemen data master: mata kuliah, ruangan, kelas, peserta kelas, jadwal reguler, akun pengguna (termasuk impor CSV) | Admin Prodi | S-02 | Must |
| FR-03 | Pengajuan pengalihan: pilih kelas dan jadwal reguler yang batal, isi tanggal, jam, moda (luring/daring), ruangan, alasan, lampiran pendukung | Dosen | S-03 | Must |
| FR-04 | Deteksi konflik tiga arah dengan buffer 15 menit dan validasi kapasitas ruang | Sistem | S-04 | Must |
| FR-05 | Smart Slot Finder: rekomendasi slot bebas bentrok, perluasan lintas hari (T+1 s.d. T+3), opsi moda daring | Sistem, Dosen | S-05 | Must |
| FR-06 | Temporary Lock ruangan 24 jam dan auto-release | Sistem | S-06 | Must |
| FR-07 | Verifikasi pengajuan: setujui/tolak dengan catatan | Admin Prodi | S-07 | Must |
| FR-08 | Kalender/jadwal personal yang otomatis memuat jadwal pengganti yang disetujui | Mahasiswa, Dosen | S-08 | Must |
| FR-09 | Notifikasi dalam aplikasi dan surel (Gmail/SMTP) pada setiap perubahan status | Semua | S-09 | Should (in-app: Must) |
| FR-10 | Dasbor Admin: *bottleneck heatmap*, override Prodi (pindah ruang/dispensasi), riwayat dan audit log | Admin Prodi | S-10 | Should |

**Kriteria penerimaan per kebutuhan**

**FR-01 Autentikasi**
- Form menerima nomor induk dan kata sandi; kegagalan menampilkan pesan generik "Nomor Induk atau kata sandi tidak sesuai" (tidak membedakan akun tidak ada vs kata sandi salah).
- Setelah berhasil, Mahasiswa, Dosen, dan Admin Prodi diarahkan ke dasbor masing-masing; akses ke rute peran lain ditolak (redirect + pesan).
- "Ingat saya" mengatur persistensi sesi; tombol keluar menghapus sesi.
- Tombol SSO UNUJA tampil nonaktif dengan keterangan "Segera hadir" (di luar cakupan MVP).

**FR-02 Data master**
- Admin dapat membuat, mengubah, menonaktifkan, dan mencari: mata kuliah, ruangan, kelas, peserta kelas, jadwal reguler.
- Validasi: kode unik, kapasitas > 0, `jam_selesai > jam_mulai`, hari 1–7, peserta unik per kelas.
- Impor CSV (peserta kelas dan jadwal reguler) dengan pratinjau dan laporan baris galat.
- Pembuatan akun dilakukan lewat Edge Function (kunci `service_role` tidak pernah ada di klien).

**FR-03 Pengajuan**
- Dosen hanya melihat kelas yang diampu.
- Wizard 4 langkah: pilih kelas dan jadwal reguler → tanggal, jam, moda → ruangan → ringkasan dan alasan.
- Lampiran opsional (PDF/JPG/PNG ≤ 5 MB) disimpan di Storage privat.
- Satu kelas hanya boleh punya satu pengajuan aktif (`menunggu`/`disetujui`) per `tanggal_asli`.

**FR-04 Deteksi konflik**
- Rumus bentrok: `(A.mulai − Δt < B.selesai) ∧ (A.selesai + Δt > B.mulai)` dengan Δt = 15 menit (pertidaksamaan tegas).
- Dosen (`jadwal_reguler` dan `sesi_pengalihan` aktif) serta ruangan (`jadwal_reguler`, `sesi_pengalihan` aktif, `blokir_ruangan`, kapasitas terhadap peserta sesi utama) menjadi **penolak keras**.
- Dimensi mahasiswa (`jadwal_reguler` kelas lain dan `sesi_pengalihan` aktif kelas lain) tidak menolak pengajuan, melainkan mengembalikan daftar `mahasiswa_bentrok` dan `jumlah_bentrok` agar dialihkan ke sesi alternatif.
- Batas: jeda tepat 15 menit **tidak** bentrok; jeda 14 menit bentrok (Lampiran C).
- Moda daring melewati pemeriksaan ruangan dan kapasitas, tetapi tetap memeriksa dosen dan mengidentifikasi mahasiswa bentrok.

**FR-05 Smart Slot Finder & Planner Sesi Alternatif**
- Rekomendasi slot utama (`cari_slot_alternatif`) pada rentang 07:00–17:00 WIB memprioritaskan hari kuliah aktif Prodi TI UNUJA (**Sabtu–Rabu**, Kamis–Jumat libur pesantren sebagai *fallback*) dan mengurutkan kandidat berdasarkan **`jumlah_bentrok` mahasiswa paling sedikit**.
- `rencanakan_sesi_alternatif` (heuristik *greedy set cover*, horizon 7 hari, `Gmax = 2` kelompok) otomatis mengelompokkan `mahasiswa_bentrok` ke maksimal 2 sesi alternatif berdurasi dan bermateri sama tanpa melanggar jarak 15 menit dosen maupun kapasitas ruang; sisa mahasiswa ditandai di `pengalihan_tanpa_sesi` dengan saran opsi daring bila tersedia.

**FR-06 Temporary Lock**
- Saat pengajuan lolos validasi: `status = menunggu`, `locked_until = now() + 24 jam`.
- Penguncian berlaku atas **seluruh paket sesi** (sesi utama + seluruh sesi alternatif) melalui transaksi atomik dengan `SELECT ... FOR UPDATE` berurutan menurut `id` ruangan dan constraint `ex_sesi_ruangan` & `ex_sesi_dosen`.
- Pengajuan `menunggu` yang melewati `locked_until` otomatis menjadi `kedaluwarsa`; trigger `sinkron_aktif_sesi` menonaktifkan seluruh sesi paket sehingga semua ruangan bebas lagi (maksimal tertunda 1 menit).
- Keputusan Admin (setujui/tolak) atau pembatalan Dosen melepas/mempermanenkan kunci paket seketika.

**FR-07 Verifikasi**
- Antrean pengajuan `menunggu` diurutkan dari `locked_until` terdekat, dengan penanda sisa waktu.
- Admin melihat detail paket (sesi utama + sesi alternatif + daftar belum terakomodasi), memvalidasi ulang seluruh sesi paket, dan **wajib menetapkan penyelesaian (`dispensasi` / `daring` / `sesi_manual`) untuk seluruh mahasiswa belum terakomodasi sebelum menyetujui** (alasan wajib saat menolak atau override).
- Persetujuan memvalidasi ulang seluruh sesi dan jarak 15 menit antar-sesi; bila ada konflik baru, persetujuan ditolak dengan pesan jelas.

**FR-08 Kalender**
- Tampilan minggu/bulan; jadwal pengganti yang `disetujui` tampil dengan penanda khusus dan menggantikan sesi reguler pada `tanggal_asli`.
- Kalender per mahasiswa (`jadwal_saya`) menampilkan sesi sesuai penempatan: mahasiswa yang masuk sesi alternatif melihat sesi alternatifnya saja, sedangkan mahasiswa lain melihat sesi utama; Dosen melihat seluruh sesi dalam paket yang diampu.

**FR-09 Notifikasi**
- Pemicu: pengajuan dibuat (ke Admin), disetujui/ditolak (ke Dosen dan, bila disetujui, ke seluruh mahasiswa kelas), kunci hampir kedaluwarsa (ke Dosen, 3 jam sebelumnya), kedaluwarsa/dibatalkan.
- Lonceng notifikasi dengan penanda belum dibaca. Surel dikirim lewat Edge Function; kegagalan surel tidak menggagalkan transaksi utama.

**FR-10 Dasbor Admin**
- *Heatmap*: matriks hari × jam yang menunjukkan jumlah konflik dari upaya pengajuan, dapat disaring per kelas dan mata kuliah.
- Override: memindahkan pengajuan ke ruangan lain atau memberi dispensasi; wajib mengisi alasan dan tercatat di audit log.
- Audit log read-only: siapa, kapan, aksi, entitas.

### 2.3 Kebutuhan non-fungsional (5)

| ID | Kategori | Kebutuhan | Verifikasi |
|---|---|---|---|
| NFR-01 | Performa | `cek_konflik` p95 < 2 detik untuk kelas ≤ 40 mahasiswa pada data seed; halaman utama dapat dipakai (LCP < 2,5 detik pada jaringan 4G) | Skrip benchmark; Lighthouse |
| NFR-02 | Keamanan | RLS aktif di semua tabel dan bucket Storage; peran tidak bisa diubah klien; tanpa kunci rahasia di bundel frontend; pesan galat login generik; sesi memakai Supabase Auth | Uji RLS negatif per peran; pemindaian bundel |
| NFR-03 | Integritas dan konsistensi | Skema 3NF; *double-booking* mustahil oleh constraint basis data (`EXCLUDE USING gist`); operasi cek-lalu-kunci atomik; auto-release andal | Uji konkurensi 50 paralel; uji constraint |
| NFR-04 | Usability dan aksesibilitas | Responsif 360–1440 px; antarmuka berbahasa Indonesia; kontras WCAG 2.1 AA; navigasi keyboard pada form dan wizard; SUS ≥ 70 | Audit kontras; uji keyboard; kuesioner SUS |
| NFR-05 | Maintainability dan verifiabilitas | TypeScript strict; ESLint dan Prettier lolos; migrasi SQL ber-versi; cakupan uji logika inti ≥ 70%; Git publik dengan *Conventional Commits* | CI; tinjauan riwayat commit |

### 2.4 Aturan bisnis

| ID | Aturan |
|---|---|
| BR-01 | Buffer mobilitas antar-sesi Δt = 15 menit, berlaku untuk dosen, mahasiswa, dan ruangan |
| BR-02 | Jam akademik U = 07:00–17:00 WIB; hari kuliah aktif TI UNUJA Sabtu–Rabu, Kamis–Jumat (libur pesantren) sebagai fallback rekomendasi |
| BR-03 | Kapasitas valid bila `COUNT(peserta_sesi) ≤ ruangan.kapasitas`; tidak berlaku untuk moda daring |
| BR-04 | `locked_until = now() + 24 jam`; hanya status `menunggu` yang punya kunci berbatas waktu |
| BR-05 | Satu pengajuan aktif per kelas per `tanggal_asli` |
| BR-06 | `tanggal_pengganti` tidak boleh di masa lalu; `tanggal_asli` harus sesuai `hari` pada jadwal reguler yang dipilih |
| BR-07 | Dosen dapat membatalkan saat `menunggu`, atau saat `disetujui` selama `tanggal_pengganti` belum lewat |
| BR-08 | Setiap override Admin wajib beralasan dan tercatat di `audit_log` |
| BR-09 | Satu pengajuan = satu sesi utama + 0..Gmax sesi alternatif (default `Gmax = 2`) |
| BR-10 | Mahasiswa terdampak adalah peserta yang bentrok dengan sesi reguler atau sesi pengalihan aktif kelas lain (buffer 15 menit) |
| BR-11 | Setiap mahasiswa terdampak ditempatkan di tepat satu sesi alternatif per pengajuan dan tidak dihitung hadir pada sesi utama |
| BR-12 | Sesi alternatif memakai durasi dan materi yang sama dengan sesi utama serta diampu oleh dosen yang sama |
| BR-13 | Dosen tidak boleh mengajar dua sesi tumpang tindih dalam satu pengajuan; jarak antar-sesi dosen ≥ 15 menit |
| BR-14 | Mahasiswa belum terakomodasi tidak memblokir pengajuan, tetapi Admin wajib memutuskan penyelesaiannya sebelum menyetujui paket |
| BR-15 | Kunci 24 jam, persetujuan, penolakan, pembatalan, dan kedaluwarsa berlaku atas seluruh paket sekaligus |
| BR-16 | Server selalu menghitung ulang rencana saat `ajukan_pengalihan` dan `putuskan_pengalihan`; data rencana dari klien tidak dipercaya mentah-mentah |

---

## 3. User Flow

### 3.1 Daftar skenario

| ID | Skenario | Aktor |
|---|---|---|
| S-01 | Masuk ke sistem dan diarahkan sesuai peran | Semua |
| S-02 | Admin menyiapkan data master dan akun | Admin Prodi |
| S-03 | Dosen mengajukan kuliah pengganti | Dosen |
| S-04 | Sistem memvalidasi konflik tiga arah | Sistem |
| S-05 | Dosen menerima rekomendasi saat bentrok atau slot habis | Dosen, Sistem |
| S-06 | Sistem mengunci slot dan melepasnya otomatis | Sistem |
| S-07 | Admin memverifikasi pengajuan | Admin Prodi |
| S-08 | Mahasiswa dan Dosen melihat jadwal pengganti di kalender | Mahasiswa, Dosen |
| S-09 | Pengguna menerima notifikasi | Semua |
| S-10 | Admin memantau titik sumbat dan melakukan override | Admin Prodi |

### 3.2 Alur login (S-01)

```mermaid
flowchart TD
  A([Buka /login]) --> B[Isi nomor induk dan kata sandi]
  B --> C{Kredensial valid?}
  C -- Tidak --> D[Banner galat generik, kolom tetap terisi]
  D --> B
  C -- Ya --> E{Peran akun}
  E -- mahasiswa --> F[/dashboard mahasiswa/]
  E -- dosen --> G[/dashboard dosen/]
  E -- admin_prodi --> H[/dashboard admin/]
```

### 3.3 Alur utama pengalihan (S-03 sampai S-09)

```mermaid
flowchart TD
  A([Dosen berhalangan]) --> B[Pilih kelas, sesi reguler, tanggal, jam, moda, ruangan SESI UTAMA]
  B --> C{Cek dosen & ruangan pada sesi utama}
  C -- Bentrok --> D[Smart Slot Finder: rekomendasi slot utama urut bentrok mahasiswa terkecil]
  D --> B
  C -- Aman --> E[Hitung mahasiswa bentrok pada sesi utama]
  E --> F{Ada mahasiswa bentrok?}
  F -- Tidak --> K[Ringkasan & kirim]
  F -- Ya --> G[Planner: cari 1..2 sesi alternatif hari aktif UNUJA Sabtu-Rabu]
  G --> H{Semua terakomodasi?}
  H -- Ya --> I[Tampilkan rencana sesi alternatif untuk dikonfirmasi dosen]
  H -- Sebagian --> J[Tampilkan rencana + daftar belum terakomodasi]
  I --> K
  J --> K
  K --> L[ajukan_pengalihan: kunci semua ruangan paket 24 jam, status Menunggu]
  L --> M{Verifikasi Admin Prodi}
  M -- Setujui (setelah selesai belum terakomodasi) --> N[Semua sesi aktif permanen, notifikasi per kelompok]
  M -- Tolak --> O[Semua kunci paket dilepas]
  M -- Lewat 24 jam --> P[Status Kedaluwarsa, semua kunci paket dilepas otomatis]
  N --> Q[Kalender mahasiswa menampilkan sesi utama atau sesi alternatif sesuai penempatan]
```

### 3.4 Siklus status pengajuan

```mermaid
stateDiagram-v2
  [*] --> menunggu: ajukan_pengalihan (kunci 24 jam)
  menunggu --> disetujui: Admin menyetujui
  menunggu --> ditolak: Admin menolak
  menunggu --> dibatalkan: Dosen membatalkan
  menunggu --> kedaluwarsa: pg_cron, locked_until lewat
  disetujui --> dibatalkan: Dosen atau Admin membatalkan sebelum tanggal
  ditolak --> [*]
  kedaluwarsa --> [*]
  dibatalkan --> [*]
```

### 3.5 Alur Admin (S-02, S-07, S-10)

```mermaid
flowchart TD
  A([Admin login]) --> B{Tujuan}
  B -- Data master --> C[CRUD atau impor CSV, validasi, simpan]
  B -- Verifikasi --> D[Buka antrean Menunggu]
  D --> E[Tinjau detail, validasi ulang, riwayat kelas]
  E --> F{Putusan}
  F -- Setujui --> G[Kunci permanen, notifikasi]
  F -- Tolak --> H[Isi alasan, lepas kunci, notifikasi]
  B -- Titik sumbat --> I[Heatmap hari x jam]
  I --> J{Perlu intervensi?}
  J -- Ya --> K[Override: pindah ruang atau dispensasi + alasan, audit log]
  J -- Tidak --> L([Selesai])
```

### 3.6 Alur Mahasiswa (S-08, S-09)

```mermaid
flowchart LR
  A([Login mahasiswa]) --> B[Dasbor: jadwal minggu ini]
  B --> C[Lonceng notifikasi]
  C --> D[Detail perubahan: mata kuliah, tanggal, jam, ruangan atau daring]
  B --> E[Kalender personal: sesi pengganti bertanda khusus]
```

---

## 4. UI/UX

### 4.1 Prinsip

1. **Konflik harus terlihat, bukan hanya diumumkan**: tampilkan matriks slot dan penyebab bentrok per dimensi.
2. **Selalu ada jalan keluar**: setiap bentrok disertai rekomendasi atau fallback.
3. **Kejelasan waktu**: tampilkan zona WIB, durasi sisa kunci, dan buffer secara eksplisit.
4. **Ringan dan konsisten**: satu pola layout untuk semua peran, bahasa Indonesia baku.

### 4.2 Design tokens (diambil dari desain login yang sudah dibuat)

| Token | Nilai acuan |
|---|---|
| Latar panel gelap | Gradien biru navy (± `#0B1B3F` → `#1E3A8A`) |
| Aksen utama / tombol | Biru (± `#1D4ED8`–`#2563EB`), teks putih |
| Latar panel terang | Putih / `#F8FAFC`; teks `#0F172A` |
| Teks sekunder | Slate (± `#64748B`) |
| Chip buffer | Latar amber gelap, teks kuning lembut |
| Chip waktu | Font monospace, latar biru gelap |
| Galat | Latar merah muda (± `#FEF2F2`), teks merah (± `#B91C1C`) |
| Sukses / aman | Hijau (± `#16A34A`) |
| Radius | 12–20 px (kartu), 10 px (input) |
| Tipografi | Sans modern untuk judul (rapat) dan isi; monospace untuk jam dan kode |

Simpan token sebagai variabel CSS/Tailwind theme (`tailwind.config`) agar seluruh halaman konsisten dengan halaman login.

### 4.3 Peta halaman

| Rute | Halaman | Peran |
|---|---|---|
| `/login` | Login (sudah didesain) | Publik |
| `/dashboard` | Dasbor sesuai peran | Semua |
| `/jadwal` | Kalender minggu/bulan | Mahasiswa, Dosen |
| `/dosen/ajukan` | Wizard pengajuan | Dosen |
| `/dosen/pengajuan` | Daftar dan detail pengajuan saya | Dosen |
| `/admin/verifikasi` | Antrean verifikasi | Admin Prodi |
| `/admin/master/:entitas` | CRUD dan impor data master | Admin Prodi |
| `/admin/heatmap` | Bottleneck heatmap | Admin Prodi |
| `/admin/audit` | Audit log | Admin Prodi |
| `/notifikasi` | Daftar notifikasi | Semua |
| `/403`, `*` | Akses ditolak, tidak ditemukan | Semua |

### 4.4 Spesifikasi layar utama

**Login** (mengikuti desain yang ada): panel kiri bermerek (logo, "Fakultas Teknik • Teknik Informatika", judul sistem, kartu simulasi irisan waktu) dan panel kanan berisi form. Elemen: lencana peran yang didukung, judul "Selamat Datang Kembali", kolom Nomor Induk, kolom Kata Sandi dengan tombol tampil/sembunyi, "Ingat saya", "Lupa kata sandi?", tombol "Masuk ke Sistem", pemisah "Atau masuk dengan", tombol SSO (nonaktif), tautan bantuan helpdesk. Status: *default*, *loading* (tombol berputar dan dinonaktifkan), *galat* (banner merah), *terkunci sementara* setelah 5 percobaan gagal (hitung mundur).

**Dasbor Dosen**: kartu ringkasan (menunggu, disetujui, kedaluwarsa), tombol utama "Ajukan Kuliah Pengganti", daftar kelas yang diampu, pengajuan terbaru dengan lencana status dan sisa waktu kunci.

**Wizard Pengajuan** (4 langkah, penanda kemajuan di atas):
1. Pilih kelas dan sesi reguler yang batal.
2. Pilih tanggal pengganti, jam mulai/selesai, moda.
3. Pilih ruangan (hanya bila luring); *SlotMatrix* menampilkan keterisian ruangan hari itu.
4. Ringkasan, alasan, lampiran, kirim.

Pengecekan konflik berjalan otomatis (di-*debounce*) saat jam atau ruangan berubah; hasil tampil di *ConflictPanel*.

**ConflictPanel**: tiga baris dimensi (Dosen, Mahasiswa, Ruangan) dengan ikon dan status; bila bentrok, tampil rincian (mis. "7 mahasiswa bentrok dengan Basis Data IF-3B 09:00–10:40") dan daftar rekomendasi slot yang bisa diklik untuk mengisi form otomatis. Tombol "Coba hari berikutnya" dan "Pilih kuliah daring".

**Antrean Verifikasi (Admin)**: tabel pengajuan dengan kolom kelas, dosen, tanggal dan jam, ruangan/moda, sisa kunci, aksi. Panel detail di samping: hasil validasi ulang, riwayat pengalihan kelas, tombol Setujui dan Tolak (alasan wajib).

**Heatmap**: grid hari (Senin–Sabtu) × jam (07–17); intensitas warna = jumlah konflik; klik sel menampilkan daftar kelas penyebab.

**Kalender**: tampilan minggu (default) dan bulan; sesi reguler berwarna netral, sesi pengganti berwarna aksen dengan lencana "Pengganti"; sesi reguler yang digantikan dicoret pada tanggalnya.

### 4.5 Komponen inti

`AppShell` (sidebar, topbar, lonceng), `RoleGuard`, `StatusBadge`, `LockCountdown`, `SlotMatrix`, `ConflictPanel`, `SlotSuggestionList`, `Stepper`, `DataTable` (cari, urut, paginasi), `CsvImportDialog`, `EmptyState`, `Toast`, `ConfirmDialog`.

### 4.6 Status antarmuka dan kualitas

- Setiap daftar/form punya status *loading* (skeleton), *kosong* (ilustrasi dan ajakan bertindak), dan *galat* (pesan jelas dan tombol coba lagi).
- Responsif: sidebar menjadi *drawer* di bawah 1024 px; tabel menjadi kartu di bawah 640 px.
- Aksesibilitas: label terhubung ke input, fokus terlihat, ikon bermakna punya teks alternatif, status tidak hanya bergantung pada warna.
- Mikrocopy Indonesia baku; format tanggal "Senin, 16 Nov 2026"; jam 24 jam "09:30 WIB".

### 4.6.1 Catatan untuk desain login yang sudah ada

- Angka pada kartu simulasi (mis. "99.4% presisi", "100% validasi") harus ditandai **ilustrasi** atau diganti angka nyata dari hasil pengujian; klaim tanpa data tidak boleh muncul di produk maupun laporan.
- Lencana "Sistem Informasi Akademik Resmi" sebaiknya diganti "Prototipe Capstone" agar tidak menyiratkan sistem resmi kampus.
- Ganti foto/ikon logo placeholder dengan logo UNUJA yang benar.

---

## 5. Database Overview

### 5.1 ERD

```mermaid
erDiagram
  PROFILES ||--o{ KELAS : mengampu
  PROFILES ||--o{ PESERTA_KELAS : mengikuti
  MATA_KULIAH ||--o{ KELAS : dibuka_sebagai
  KELAS ||--o{ PESERTA_KELAS : memiliki
  KELAS ||--o{ JADWAL_REGULER : dijadwalkan
  RUANGAN ||--o{ JADWAL_REGULER : dipakai
  KELAS ||--o{ PENGALIHAN_JADWAL : diajukan
  JADWAL_REGULER ||--o{ PENGALIHAN_JADWAL : digantikan
  RUANGAN o|--o{ PENGALIHAN_JADWAL : dipesan
  RUANGAN ||--o{ BLOKIR_RUANGAN : diblokir
  PROFILES ||--o{ NOTIFIKASI : menerima
  PROFILES ||--o{ AUDIT_LOG : melakukan

  PROFILES {
    uuid id PK
    text nomor_induk UK
    text nama
    text email
    user_role role
    boolean aktif
  }
  MATA_KULIAH {
    uuid id PK
    text kode_mk UK
    text nama_mk
    smallint sks
  }
  RUANGAN {
    uuid id PK
    text kode_ruangan UK
    integer kapasitas
    jenis_ruangan jenis
    text fasilitas
  }
  KELAS {
    uuid id PK
    uuid mata_kuliah_id FK
    uuid dosen_id FK
    text nama_kelas
    text tahun_ajaran
    text semester
  }
  PESERTA_KELAS {
    uuid id PK
    uuid kelas_id FK
    uuid mahasiswa_id FK
  }
  JADWAL_REGULER {
    uuid id PK
    uuid kelas_id FK
    uuid ruangan_id FK
    smallint hari
    time jam_mulai
    time jam_selesai
  }
  PENGALIHAN_JADWAL {
    uuid id PK
    uuid kelas_id FK
    uuid jadwal_reguler_id FK
    uuid ruangan_id FK
    uuid dibuat_oleh FK
    uuid diverifikasi_oleh FK
    moda_kuliah moda
    date tanggal_asli
    date tanggal_pengganti
    time jam_mulai
    time jam_selesai
    status_pengalihan status
    timestamptz locked_until
    text catatan_prodi
  }
  BLOKIR_RUANGAN {
    uuid id PK
    uuid ruangan_id FK
    tsrange rentang
    text keterangan
  }
  NOTIFIKASI {
    uuid id PK
    uuid user_id FK
    text judul
    boolean dibaca
  }
  AUDIT_LOG {
    uuid id PK
    uuid aktor_id FK
    text aksi
    text entitas
    jsonb detail
  }
```

### 5.2 Daftar tabel

| Tabel | Fungsi | Catatan integritas |
|---|---|---|
| `profiles` | Profil dan peran, 1:1 dengan `auth.users` | `nomor_induk` unik; peran tidak dapat diubah oleh pemilik akun |
| `mata_kuliah` | Master mata kuliah | `kode_mk` unik; `sks` 1–6 |
| `ruangan` | Master ruangan | `kode_ruangan` unik; `kapasitas > 0` |
| `kelas` | Kelas yang dibuka per periode | Unik (`mata_kuliah_id`, `nama_kelas`, `tahun_ajaran`, `semester`) |
| `peserta_kelas` | Relasi mahasiswa–kelas (termasuk mengulang) | Unik (`kelas_id`, `mahasiswa_id`) |
| `jadwal_reguler` | Jadwal mingguan tetap | `jam_selesai > jam_mulai`; `hari` 1–7 (ISO, 1 = Senin) |
| `pengalihan_jadwal` | Pengajuan kuliah pengganti | `EXCLUDE USING gist` mencegah tumpang tindih ruangan untuk status aktif |
| `blokir_ruangan` | Penutupan ruangan (kegiatan fakultas, perawatan) | Opsional (Should); dipakai oleh engine |
| `notifikasi` | Notifikasi dalam aplikasi | Dibuat oleh fungsi basis data, bukan klien |
| `audit_log` | Jejak aksi penting | Hanya-tambah (*append-only*), read-only bagi Admin |

Seluruh tabel dalam **3NF**: tidak ada atribut turunan yang disimpan terpisah dari kunci penentunya; `slot_range` pada `pengalihan_jadwal` adalah kolom *generated* untuk constraint, bukan data independen.

### 5.3 Mekanisme integritas utama

- **Anti double-booking (lapis terakhir)**: constraint `EXCLUDE USING gist (ruangan_id WITH =, slot_range WITH &&) WHERE (moda = 'luring' AND status IN ('menunggu','disetujui'))`. Membutuhkan ekstensi `btree_gist`.
- **Atomisitas**: `ajukan_pengalihan` mengunci baris ruangan (`SELECT ... FOR UPDATE`), memeriksa ulang konflik, lalu menyisipkan dalam satu transaksi.
- **Auto-release**: `pg_cron` menandai `menunggu` yang `locked_until < now()` menjadi `kedaluwarsa` setiap menit; `ajukan_pengalihan` juga membersihkan kunci basi pada ruangan target sebelum memeriksa.
- **Status baru `kedaluwarsa`** ditambahkan dari proposal (yang hanya `menunggu/disetujui/ditolak/dibatalkan`) agar auto-release dapat dibedakan dari pembatalan manual.

### 5.4 Matriks RLS (semua tabel RLS aktif; default tolak)

| Tabel | Mahasiswa | Dosen | Admin Prodi |
|---|---|---|---|
| `profiles` | SELECT baris sendiri | SELECT baris sendiri dan mahasiswa di kelas yang diampu | SELECT/INSERT/UPDATE semua (INSERT lewat Edge Function) |
| `mata_kuliah`, `ruangan` | SELECT | SELECT | ALL |
| `kelas` | SELECT kelas yang diikuti | SELECT kelas yang diampu | ALL |
| `peserta_kelas` | SELECT baris sendiri | SELECT pada kelas yang diampu | ALL |
| `jadwal_reguler` | SELECT kelas yang diikuti | SELECT kelas yang diampu | ALL |
| `pengalihan_jadwal` | SELECT yang `disetujui` pada kelas yang diikuti | SELECT milik sendiri; INSERT/UPDATE hanya lewat RPC | SELECT semua; UPDATE lewat RPC |
| `blokir_ruangan` | — | SELECT | ALL |
| `notifikasi` | SELECT/UPDATE (`dibaca`) milik sendiri | idem | idem |
| `audit_log` | — | — | SELECT |
| Storage `lampiran-pengalihan` | — | INSERT/SELECT pada folder `{uid}/...` | SELECT semua |

Aturan umum: pakai fungsi `security definer` `auth_role()` (membaca `profiles`, bukan `user_metadata` yang bisa diubah klien); `INSERT/UPDATE/DELETE` pada `pengalihan_jadwal`, `notifikasi`, dan `audit_log` dari klien **ditolak**, semua mutasi lewat fungsi RPC.

### 5.5 Penyimpanan (Storage)

Bucket privat `lampiran-pengalihan`, jalur `{dosen_id}/{pengalihan_id}/{nama_file}`, batas 5 MB, tipe PDF/JPG/PNG. Akses lewat *signed URL* berumur pendek.

### 5.6 Indeks dan data seed

- Indeks: `jadwal_reguler (hari, ruangan_id)`, `jadwal_reguler (kelas_id)`, `peserta_kelas (mahasiswa_id)`, `peserta_kelas (kelas_id)`, `pengalihan_jadwal (ruangan_id, tanggal_pengganti, status)`, `pengalihan_jadwal (status, locked_until)`.
- Data seed (dummy, tanpa data pribadi nyata): 1 admin, 5 dosen, ≥ 60 mahasiswa (sebagian mengulang lintas kelas), 8 mata kuliah, 6 ruangan, 10 kelas dengan jadwal yang sengaja memuat kasus batas. Kata sandi seed dibaca dari variabel lingkungan, tidak ditulis di repo.

---

## 6. Technical Requirement

### 6.1 Arsitektur

```mermaid
flowchart LR
  subgraph Klien
    UI[React + Vite SPA]
  end
  subgraph Supabase
    AUTH[Auth]
    API[PostgREST dan RPC]
    DB[(PostgreSQL + RLS)]
    ST[Storage]
    EF[Edge Functions]
    CRON[pg_cron]
  end
  MAIL[SMTP / Gmail]
  UI -->|supabase-js, JWT| AUTH
  UI -->|REST dan RPC| API
  UI -->|upload lampiran| ST
  API --> DB
  ST --> DB
  CRON -->|auto-release tiap menit| DB
  DB -->|database webhook| EF
  EF --> MAIL
  EF -->|service_role, hanya di server| DB
```

Prinsip: seluruh logika validasi dan penguncian berada **di basis data** (fungsi SQL), sehingga konsisten dan dapat diuji tanpa UI. Klien hanya memanggil RPC dan membaca data melalui RLS.

### 6.2 Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | React, Vite, TypeScript (strict), Tailwind CSS, React Router, TanStack Query, react-hook-form + zod, date-fns (zona `Asia/Jakarta`) |
| Backend | Supabase: PostgreSQL, Auth, Storage, RLS, Edge Functions (Deno), pg_cron, btree_gist |
| Pengujian | Vitest + Testing Library (logika dan komponen), Playwright (E2E alur utama, opsional), SQL test (pgTAP atau skrip SQL) untuk engine dan RLS |
| Kualitas | ESLint, Prettier, `tsc --noEmit`, GitHub Actions |
| Deploy | Vercel atau Netlify (frontend), Supabase Cloud (backend) |

Gunakan versi stabil terbaru saat inisialisasi dan kunci di `package.json`; jangan menebak nomor versi.

### 6.3 Autentikasi berbasis nomor induk

- Supabase Auth memakai email; pengguna masuk dengan nomor induk. Setiap akun dibuat dengan **email sintetis** deterministik, mis. `{nomor_induk}@login.sip-kp.example`, sedangkan email asli (untuk notifikasi) disimpan di `profiles.email`.
- Klien membentuk email sintetis dari nomor induk lalu memanggil `signInWithPassword`; tidak ada endpoint publik yang memetakan nomor induk ke email (mencegah enumerasi akun).
- Pendaftaran publik dimatikan; akun dibuat Admin lewat Edge Function `admin-create-user` yang memverifikasi peran pemanggil.
- Peran dibaca dari `profiles.role` (via `auth_role()`), bukan dari metadata yang dapat diubah klien.

### 6.4 Kontrak API (RPC dan sumber daya)

Semua RPC dipanggil lewat `supabase.rpc(nama, parameter)`; galat memakai format `{ code, message }` dan kode HTTP standar PostgREST.

| Nama | Parameter | Hasil | Aktor | FR |
|---|---|---|---|---|
| `cek_konflik` | `p_kelas_id`, `p_tanggal`, `p_jam_mulai`, `p_jam_selesai`, `p_moda`, `p_ruangan_id?` | `{ tersedia: bool, konflik: [{ jenis, pihak, rentang, jumlah }] }` | Dosen | FR-04 |
| `cari_slot_alternatif` | `p_kelas_id`, `p_tanggal`, `p_durasi_menit`, `p_hari_ke_depan` (default 3), `p_ruangan_id?` | `{ slot: [{ tanggal, jam_mulai, jam_selesai, ruangan_id?, moda }] }` | Dosen | FR-05 |
| `ajukan_pengalihan` | `p_kelas_id`, `p_jadwal_reguler_id`, `p_tanggal_asli`, `p_tanggal_pengganti`, `p_jam_mulai`, `p_jam_selesai`, `p_moda`, `p_ruangan_id?`, `p_alasan`, `p_lampiran_path?` | `{ ok, id?, locked_until?, konflik? }` | Dosen | FR-03, FR-06 |
| `batalkan_pengalihan` | `p_id`, `p_alasan?` | `{ ok }` | Dosen, Admin | FR-06 |
| `putuskan_pengalihan` | `p_id`, `p_keputusan` (`disetujui`/`ditolak`), `p_catatan?` | `{ ok, konflik? }` | Admin | FR-07 |
| `override_pengalihan` | `p_id`, `p_ruangan_id?`, `p_moda?`, `p_alasan` | `{ ok }` | Admin | FR-10 |
| `jadwal_saya` | `p_mulai`, `p_selesai` | Daftar sesi reguler dan pengganti (sudah memperhitungkan penggantian) | Mahasiswa, Dosen | FR-08 |
| `heatmap_konflik` | `p_mulai`, `p_selesai`, `p_kelas_id?` | `[{ hari, jam, jumlah }]` | Admin | FR-10 |
| `tandai_notifikasi_dibaca` | `p_ids[]` | `{ ok }` | Semua | FR-09 |
| Edge Function `admin-create-user` | `nomor_induk`, `nama`, `email`, `role`, `password_awal` | `{ ok, id }` | Admin | FR-02 |
| Edge Function `kirim-email` | (dipicu *database webhook* pada `notifikasi`) | — | Sistem | FR-09 |

Contoh `ajukan_pengalihan` bentrok:

```json
{
  "ok": false,
  "konflik": [
    { "jenis": "mahasiswa", "pihak": "7 mahasiswa", "rentang": "09:00-10:40", "jumlah": 7 },
    { "jenis": "ruangan", "pihak": "Lab 2", "rentang": "09:00-11:00", "jumlah": 1 }
  ]
}
```

### 6.5 Logika engine (ringkas)

Untuk tanggal `d` dan rentang `[m, s)`, hari ISO `h = isodow(d)`, Δt = 15 menit:

1. **Dosen**: ada `jadwal_reguler` (kelas lain milik dosen, `hari = h`) atau `pengalihan_jadwal` aktif (`tanggal_pengganti = d`) dengan `jam_mulai < s + Δt` dan `jam_selesai > m − Δt`.
2. **Mahasiswa**: sama seperti dosen, untuk seluruh `peserta_kelas` kelas target pada kelas lain yang mereka ikuti. Sesi reguler yang pada tanggal itu sudah digantikan pengalihan `disetujui` tidak dihitung.
3. **Ruangan** (hanya luring): jadwal reguler, pengalihan aktif (`disetujui`, atau `menunggu` dengan `locked_until > now()`), `blokir_ruangan`, dan `kapasitas ≥ COUNT(peserta_kelas)`.
4. **Slot bebas**: bangun grid 15 menit dalam 07:00–17:00, buang yang beririsan dengan himpunan sibuk berbuffer, kembalikan rentang yang muat durasi diminta. Boleh lewat iterasi `cek_konflik` per kandidat; bila p95 > 2 detik, optimalkan menjadi operasi himpunan (urutkan dan gabungkan interval sibuk).

SQL acuan ada di Lampiran B.

### 6.6 Struktur repositori

```
/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md      # diagram arsitektur, ERD, kontrak API
│   ├── LAPORAN_IMRAD.md     # laporan saintifik + 10 rujukan primer
│   └── design/              # tangkapan layar desain (login, dst.)
├── supabase/
│   ├── migrations/          # SQL ber-versi (skema, RLS, fungsi, cron)
│   ├── functions/           # admin-create-user, kirim-email
│   ├── tests/               # SQL test engine dan RLS
│   └── seed.sql
├── src/
│   ├── app/                 # router, provider
│   ├── features/            # auth, dashboard, pengalihan, jadwal, admin, notifikasi
│   ├── components/ui/
│   ├── lib/                 # supabase.ts, waktu.ts, queryClient.ts
│   └── types/database.ts    # hasil `supabase gen types typescript`
├── .github/workflows/ci.yml
├── .env.example
└── README.md
```

### 6.7 Konfigurasi dan keamanan

- Variabel lingkungan klien: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (kunci publik/anon). **Dilarang** menaruh `service_role` atau kredensial SMTP di kode klien atau repo; simpan sebagai *secrets* Edge Function.
- `.env` masuk `.gitignore`; sediakan `.env.example`.
- Semua input divalidasi zod di klien **dan** constraint/cek di basis data.
- Fungsi `security definer` wajib `SET search_path = public` dan memeriksa peran pemanggil di awal.
- Batasi percobaan login (pembatasan laju bawaan Auth ditambah penundaan di UI).
- Hindari `dangerouslySetInnerHTML`; semua teks dari basis data dirender sebagai teks.

### 6.8 Strategi pengujian

| Jenis | Cakupan | Alat |
|---|---|---|
| Unit | Util waktu (buffer, irisan, zona WIB), pemformat | Vitest |
| Komponen | `ConflictPanel`, `Stepper`, `LockCountdown`, form login | Vitest + Testing Library |
| SQL | `cek_konflik`, `cari_slot_alternatif`, `ajukan_pengalihan`, auto-release, constraint | pgTAP atau skrip SQL |
| RLS | Kasus negatif per peran (Lampiran C) | Skrip dengan JWT tiap peran |
| Konkurensi | 50 permintaan paralel ke slot yang sama → tepat 1 berhasil | Skrip Node |
| Black-box | Kasus batas dan alur utama (Lampiran C) | Tabel uji manual + Playwright |
| Performa | Benchmark `cek_konflik` (NFR-01) | Skrip, hasil dicatat di laporan |

Hasil seluruh pengujian dicatat sebagai data pendukung klaim pada `LAPORAN_IMRAD.md`.

### 6.9 Git dan CI

- Repositori **publik** sejak commit pertama; cabang `main` dilindungi, kerja lewat cabang fitur dan *pull request*.
- *Conventional Commits* (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`); satu commit untuk satu perubahan logis, tanpa *squash* yang menghapus riwayat kerja tim.
- CI: `npm ci` → `eslint` → `tsc --noEmit` → `vitest run` → `vite build`.

---

## 7. Scope Project

### 7.1 Dalam cakupan (MVP — Must)

- FR-01 sampai FR-08 secara lengkap, dengan notifikasi dalam aplikasi (bagian Must dari FR-09).
- Skema PostgreSQL 3NF, RLS menyeluruh, Storage privat, seed data.
- Engine deteksi konflik tiga arah, buffer 15 menit, kapasitas, Smart Slot Finder (lintas hari dan opsi daring), Temporary Lock dan auto-release.
- Halaman login sesuai desain, dasbor per peran, wizard pengajuan, antrean verifikasi, kalender.
- Dokumentasi: PRD, `ARCHITECTURE.md`, `LAPORAN_IMRAD.md`, README.

### 7.2 Should / Could (dikerjakan bila waktu tersisa)

| Prioritas | Item |
|---|---|
| Should | Surel notifikasi lewat Edge Function (FR-09); heatmap dan audit log (FR-10); impor CSV; `blokir_ruangan` |
| Could | Ekspor jadwal ke `.ics`; mode gelap; PWA; dasbor statistik pengalihan per semester |

### 7.3 Di luar cakupan

- Pengganti SIAKAD (KRS, nilai, pembayaran) dan integrasi langsung ke SIAKAD (data peserta diimpor lewat CSV).
- Penyusunan jadwal induk semester dari nol (hanya pengalihan sementara).
- Aplikasi mobile native, SSO UNUJA, integrasi Zoom/Google Meet otomatis (tautan daring diisi manual).
- Pendaftaran akun mandiri dan pemulihan sandi tingkat lanjut (cukup alur bawaan Supabase bila diaktifkan).

### 7.4 Asumsi, batasan, dan risiko

| Jenis | Uraian | Mitigasi |
|---|---|---|
| Asumsi | Data peserta kelas dan jadwal reguler tersedia dari Prodi dalam bentuk CSV/spreadsheet | Siapkan template impor dan data seed |
| Asumsi | Zona waktu tunggal WIB (`Asia/Jakarta`) | Semua kolom waktu dan fungsi memakai WIB secara konsisten |
| Batasan | Waktu pengembangan terbatas dan tim 4 orang | Prioritas MoSCoW; Should/Could boleh ditunda |
| Batasan | Paket gratis Supabase (batas proyek, jeda proyek tidak aktif) | Pakai data seed kecil; catat langkah *restore* |
| Risiko | Logika engine rumit dan rawan salah di batas waktu | Kasus uji batas (Lampiran C) ditulis **sebelum** implementasi |
| Risiko | RLS salah konfigurasi membuka data | Uji negatif otomatis per peran; tinjauan antaranggota tim |
| Risiko | Pengiriman surel Gmail terbatas atau gagal | Notifikasi dalam aplikasi sebagai jalur utama; surel *best-effort* |
| Risiko | Klaim kinerja tanpa data | Semua angka di UI dan laporan berasal dari skrip pengujian |

### 7.5 Perbedaan dari proposal awal

| Aspek | Proposal (PPT/Word) | PRD ini |
|---|---|---|
| Backend dan DB | Laravel + MySQL | Supabase (PostgreSQL) |
| Frontend | Laravel Blade + Tailwind | React + Vite (TypeScript) + Tailwind |
| Peran | Empat peran di ruang lingkup Word, tiga di ENUM | Tiga peran: `mahasiswa`, `dosen`, `admin_prodi` |
| Status pengajuan | 4 status | 5 status (+ `kedaluwarsa`) |
| Penguncian | `locked_until` + TTL | `locked_until` + TTL + constraint `EXCLUDE` + transaksi |
| Penjadwal tugas | Cron/Laravel Scheduler | `pg_cron` |

Dokumen laporan yang masih menyebut MySQL, Laravel, `SELECT ... FOR UPDATE` versi MySQL, atau empat peran perlu disesuaikan dengan tabel ini.

### 7.6 Fase pengerjaan

| Fase | Isi | Keluaran |
|---|---|---|
| 0 | Inisialisasi repo, tooling, CI, struktur folder | Repo publik, CI hijau |
| 1 | Skema, constraint, RLS, Storage, seed | Migrasi dan SQL test lolos |
| 2 | Auth dan app shell (login, guard peran) | FR-01 |
| 3 | Engine: `cek_konflik`, slot finder, `ajukan_pengalihan`, cron | FR-04, FR-05, FR-06 (SQL test, uji konkurensi) |
| 4 | UI Dosen: wizard, ConflictPanel, daftar pengajuan | FR-03 |
| 5 | UI Admin: master, verifikasi, override, heatmap | FR-02, FR-07, FR-10 |
| 6 | Kalender dan notifikasi | FR-08, FR-09 |
| 7 | Pengujian penuh, dokumentasi, laporan IMRAD | NFR-01–05, dokumen rubrik |

### 7.7 Definition of Done

- Seluruh FR berprioritas Must memenuhi kriteria penerimaan dan lulus kasus uji terkait.
- NFR-01 sampai NFR-05 terukur dan hasilnya dicatat.
- CI hijau di `main`; repo publik dengan riwayat commit lengkap.
- `ARCHITECTURE.md` selaras dengan skema sebenarnya (ERD dan kontrak API tidak berkonflik).
- `LAPORAN_IMRAD.md` memuat data uji dan 10 rujukan primer 5 tahun terakhir yang telah diperiksa tim.
- Tidak ada rahasia (kunci, sandi, token) di riwayat Git.

---

## Lampiran A — Matriks keterlacakan

| FR | Aktor | Skenario | Tabel utama | Kontrak API | Halaman | Kasus uji |
|---|---|---|---|---|---|---|
| FR-01 | Semua | S-01 | `profiles` | Supabase Auth | `/login` | TC-A01–A04 |
| FR-02 | Admin Prodi | S-02 | semua tabel master | PostgREST, `admin-create-user` | `/admin/master/*` | TC-M01–M04 |
| FR-03 | Dosen | S-03 | `pengalihan_jadwal`, Storage | `ajukan_pengalihan` | `/dosen/ajukan` | TC-P01–P05 |
| FR-04 | Sistem | S-04 | `jadwal_reguler`, `peserta_kelas`, `pengalihan_jadwal`, `ruangan` | `cek_konflik` | ConflictPanel | TC-B01–B10 |
| FR-05 | Sistem, Dosen | S-05 | idem | `cari_slot_alternatif` | ConflictPanel | TC-S01–S05 |
| FR-06 | Sistem | S-06 | `pengalihan_jadwal` | `ajukan_pengalihan`, `batalkan_pengalihan`, cron | Detail pengajuan | TC-L01–L05 |
| FR-07 | Admin Prodi | S-07 | `pengalihan_jadwal`, `audit_log` | `putuskan_pengalihan` | `/admin/verifikasi` | TC-V01–V04 |
| FR-08 | Mahasiswa, Dosen | S-08 | `jadwal_reguler`, `pengalihan_jadwal` | `jadwal_saya` | `/jadwal` | TC-K01–K03 |
| FR-09 | Semua | S-09 | `notifikasi` | `tandai_notifikasi_dibaca`, `kirim-email` | `/notifikasi` | TC-N01–N03 |
| FR-10 | Admin Prodi | S-10 | `audit_log`, `pengalihan_jadwal` | `heatmap_konflik`, `override_pengalihan` | `/admin/heatmap`, `/admin/audit` | TC-H01–H03 |
| NFR-01 | — | — | — | `cek_konflik` | — | TC-PF01 |
| NFR-02 | — | — | semua | — | — | TC-R01–R10 |
| NFR-03 | — | — | `pengalihan_jadwal` | `ajukan_pengalihan` | — | TC-C01–C02 |
| NFR-04 | — | — | — | — | semua | TC-U01–U03 |
| NFR-05 | — | — | — | — | — | Tinjauan CI dan riwayat commit |

## Lampiran B — SQL acuan (agen wajib menulis migrasi lengkap dan mengujinya)

```sql
create extension if not exists btree_gist;
create extension if not exists pg_cron;

create type user_role         as enum ('admin_prodi','dosen','mahasiswa');
create type jenis_ruangan     as enum ('teori','lab');
create type moda_kuliah       as enum ('luring','daring');
create type status_pengalihan as enum ('menunggu','disetujui','ditolak','dibatalkan','kedaluwarsa');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nomor_induk text not null unique,
  nama text not null,
  email text not null,
  role user_role not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table pengalihan_jadwal (
  id uuid primary key default gen_random_uuid(),
  kelas_id uuid not null references kelas(id),
  jadwal_reguler_id uuid not null references jadwal_reguler(id),
  ruangan_id uuid references ruangan(id),
  dibuat_oleh uuid not null references profiles(id),
  diverifikasi_oleh uuid references profiles(id),
  moda moda_kuliah not null default 'luring',
  tanggal_asli date not null,
  tanggal_pengganti date not null,
  jam_mulai time not null,
  jam_selesai time not null,
  alasan text not null,
  lampiran_path text,
  status status_pengalihan not null default 'menunggu',
  locked_until timestamptz,
  catatan_prodi text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jam_selesai > jam_mulai),
  check (moda = 'daring' or ruangan_id is not null),
  slot_range tsrange generated always as
    (tsrange(tanggal_pengganti + jam_mulai, tanggal_pengganti + jam_selesai, '[)')) stored,
  constraint ex_ruangan_tanpa_tumpang_tindih
    exclude using gist (ruangan_id with =, slot_range with &&)
    where (moda = 'luring' and status in ('menunggu','disetujui'))
);

create unique index uq_pengalihan_aktif_per_sesi
  on pengalihan_jadwal (kelas_id, tanggal_asli)
  where status in ('menunggu','disetujui');

-- Peran dibaca dari tabel, bukan dari metadata yang bisa diubah klien
create or replace function public.auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and aktif
$$;

alter table pengalihan_jadwal enable row level security;

create policy pengalihan_dosen_select on pengalihan_jadwal for select
  using (auth_role() = 'dosen' and dibuat_oleh = auth.uid());
create policy pengalihan_admin_select on pengalihan_jadwal for select
  using (auth_role() = 'admin_prodi');
create policy pengalihan_mhs_select on pengalihan_jadwal for select
  using (auth_role() = 'mahasiswa' and status = 'disetujui' and exists (
    select 1 from peserta_kelas pk
    where pk.kelas_id = pengalihan_jadwal.kelas_id and pk.mahasiswa_id = auth.uid()));
-- Tanpa policy INSERT/UPDATE/DELETE: semua mutasi lewat RPC security definer.

-- Kerangka pengecekan bentrok (satu dimensi; ulangi untuk dosen, mahasiswa, ruangan)
-- Bentrok bila: jr.jam_mulai < p_jam_selesai + interval '15 minutes'
--           dan jr.jam_selesai > p_jam_mulai  - interval '15 minutes'
-- Jeda tepat 15 menit TIDAK bentrok (pertidaksamaan tegas).

create or replace function public.ajukan_pengalihan(
  p_kelas_id uuid, p_jadwal_reguler_id uuid, p_tanggal_asli date, p_tanggal_pengganti date,
  p_jam_mulai time, p_jam_selesai time, p_moda moda_kuliah, p_ruangan_id uuid,
  p_alasan text, p_lampiran_path text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cek jsonb; v_id uuid; v_lock timestamptz := now() + interval '24 hours';
begin
  if auth_role() <> 'dosen'
     or not exists (select 1 from kelas where id = p_kelas_id and dosen_id = auth.uid()) then
    raise exception 'tidak_berwenang' using errcode = '42501';
  end if;

  if p_moda = 'luring' then
    perform 1 from ruangan where id = p_ruangan_id for update;          -- serialisasi per ruangan
    update pengalihan_jadwal set status = 'kedaluwarsa', locked_until = null
      where ruangan_id = p_ruangan_id and status = 'menunggu' and locked_until < now();
  end if;

  v_cek := cek_konflik(p_kelas_id, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai,
                       p_moda, p_ruangan_id);
  if not (v_cek->>'tersedia')::boolean then
    return jsonb_build_object('ok', false, 'konflik', v_cek->'konflik');
  end if;

  insert into pengalihan_jadwal (kelas_id, jadwal_reguler_id, ruangan_id, dibuat_oleh, moda,
    tanggal_asli, tanggal_pengganti, jam_mulai, jam_selesai, alasan, lampiran_path,
    status, locked_until)
  values (p_kelas_id, p_jadwal_reguler_id, case when p_moda = 'luring' then p_ruangan_id end,
    auth.uid(), p_moda, p_tanggal_asli, p_tanggal_pengganti, p_jam_mulai, p_jam_selesai,
    p_alasan, p_lampiran_path, 'menunggu', v_lock)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'locked_until', v_lock);
exception when exclusion_violation then
  return jsonb_build_object('ok', false, 'konflik', jsonb_build_array(
    jsonb_build_object('jenis','ruangan','pesan','Ruangan baru saja dipesan pengguna lain')));
end $$;

select cron.schedule('release-kunci-kedaluwarsa', '* * * * *', $$
  update public.pengalihan_jadwal
     set status = 'kedaluwarsa', locked_until = null, updated_at = now()
   where status = 'menunggu' and locked_until < now();
$$);
```

## Lampiran C — Kasus uji kunci

**Batas buffer (FR-04)** — sesi lain berakhir pukul 09:30 pada hari dan pihak yang sama:

| ID | Jam mulai usulan | Selisih | Hasil yang benar |
|---|---|---|---|
| TC-B01 | 09:45 | 15 menit | Tidak bentrok |
| TC-B02 | 09:44 | 14 menit | Bentrok |
| TC-B03 | 09:46 | 16 menit | Tidak bentrok |
| TC-B04 | 09:00 (irisan sebagian) | − | Bentrok |
| TC-B05 | Usulan sepenuhnya di dalam sesi lain (subset) | − | Bentrok |
| TC-B06 | Usulan mencakup sesi lain (superset) | − | Bentrok |
| TC-B07 | Mahasiswa mengulang punya kelas lain di rentang yang sama | − | Bentrok (dimensi mahasiswa) |
| TC-B08 | Kapasitas ruang kurang dari jumlah peserta | − | Bentrok (kapasitas) |
| TC-B09 | Moda daring, ruangan penuh | − | Aman (ruangan dilewati) |
| TC-B10 | Usulan di luar 07:00–17:00 | − | Ditolak validasi |

**Kunci dan konkurensi (FR-06, NFR-03)**

| ID | Skenario | Hasil yang benar |
|---|---|---|
| TC-L01 | Dua dosen mengajukan ruangan dan jam sama bersamaan | Tepat satu berhasil |
| TC-L02 | Pengajuan `menunggu` melewati 24 jam | Status `kedaluwarsa`, ruangan bisa dipesan lagi |
| TC-L03 | Admin menolak | Kunci dilepas seketika |
| TC-L04 | Admin menyetujui | Slot terkunci permanen |
| TC-L05 | Dosen membatalkan saat `menunggu` | Kunci dilepas |
| TC-C01 | 50 permintaan paralel ke slot sama | Tepat 1 sukses, 49 mendapat konflik |
| TC-C02 | Insert langsung yang melanggar constraint | Ditolak `exclusion_violation` |

**RLS negatif (NFR-02)**

| ID | Skenario | Hasil yang benar |
|---|---|---|
| TC-R01 | Mahasiswa membaca pengajuan `menunggu` | 0 baris |
| TC-R02 | Dosen membaca pengajuan dosen lain | 0 baris |
| TC-R03 | Dosen memanggil `putuskan_pengalihan` | Ditolak (42501) |
| TC-R04 | Mahasiswa meng-UPDATE kolom `role` miliknya | Ditolak |
| TC-R05 | Dosen mengajukan untuk kelas yang bukan diampunya | Ditolak |
| TC-R06 | Klien insert langsung ke `pengalihan_jadwal` atau `audit_log` | Ditolak |
| TC-R07 | Pengguna membaca file lampiran milik dosen lain | Ditolak |
| TC-R08 | Pengguna belum login memanggil RPC | Ditolak |
| TC-R09 | Admin menonaktifkan akun, token lama dipakai | Akses ditolak (`aktif = false`) |
| TC-R10 | Pemindaian bundel frontend | Tidak ada `service_role` atau rahasia SMTP |
