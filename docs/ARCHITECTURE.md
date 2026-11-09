# Dokumen Arsitektur Sistem — SIP-KP
**Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti Sementara Berbasis Web**

*Program Studi Teknik Informatika, Fakultas Teknik, Universitas Nurul Jadid (UNUJA)*  
*Versi:* 1.0 — Capstone Project (CPMK-0041)  
*Tanggal:* 9 November 2026

---

## 1. Ikhtisar Arsitektur Sistem

SIP-KP mengadopsi arsitektur *Single Page Application* (SPA) modern yang terintegrasi langsung dengan ekosistem backend *Backend-as-a-Service* (BaaS) Supabase (PostgreSQL 15+). Seluruh validasi integritas data, deteksi irisan waktu bebas bentrok, dan penguncian konkurensi ditempatkan pada tingkat basis data (SQL Functions & Constraints), memastikan konsistensi mutlak tanpa ketergantungan pada logika klien.

```mermaid
flowchart LR
  subgraph Klien_Frontend ["Klien Frontend (Browser)"]
    UI["React 19 + Vite (TypeScript)"]
    ROUTER["React Router v7"]
    STATE["TanStack Query + Auth Context"]
  end

  subgraph Supabase_Platform ["Supabase Backend Platform"]
    AUTH["Supabase Auth (JWT, Synthetic Email)"]
    REST["PostgREST (Auto CRUD via RLS)"]
    RPC["Database Functions (Security Definer)"]
    DB[("PostgreSQL 15 + RLS")]
    STORAGE["Supabase Storage (lampiran-pengalihan)"]
    CRON["pg_cron (Auto-release per menit)"]
    EF["Deno Edge Functions"]
  end

  UI -->|Token JWT| AUTH
  UI -->|Membaca Data Master & Jadwal| REST
  UI -->|Transaksi: ajukan, cek_konflik, putuskan| RPC
  UI -->|Unggah Lampiran Surat Tugas| STORAGE
  RPC --> DB
  REST --> DB
  CRON -->|Bersihkan Kunci Kedaluwarsa| DB
  DB -.->|Database Webhook| EF
  EF -->|Kirim Email & Manajemen Akun| DB
```

---

## 2. Entity-Relationship Diagram (ERD)

Skema basis data berada dalam bentuk normal ketiga (**3NF**). Kolom `slot_range` pada tabel `pengalihan_jadwal` merupakan kolom *generated* (`tsrange`) tersimpan (*stored*) yang digunakan khusus untuk penegakan batas non-overlapping via constraint `EXCLUDE USING gist`.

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
    timestamptz created_at
  }
  MATA_KULIAH {
    uuid id PK
    text kode_mk UK
    text nama_mk
    smallint sks
    timestamptz created_at
  }
  RUANGAN {
    uuid id PK
    text kode_ruangan UK
    integer kapasitas
    jenis_ruangan jenis
    text fasilitas
    timestamptz created_at
  }
  KELAS {
    uuid id PK
    uuid mata_kuliah_id FK
    uuid dosen_id FK
    text nama_kelas
    text tahun_ajaran
    text semester
    timestamptz created_at
  }
  PESERTA_KELAS {
    uuid id PK
    uuid kelas_id FK
    uuid mahasiswa_id FK
    timestamptz created_at
  }
  JADWAL_REGULER {
    uuid id PK
    uuid kelas_id FK
    uuid ruangan_id FK
    smallint hari
    time jam_mulai
    time jam_selesai
    timestamptz created_at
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
    text alasan
    text lampiran_path
    status_pengalihan status
    timestamptz locked_until
    text catatan_prodi
    tsrange slot_range
    timestamptz created_at
    timestamptz updated_at
  }
  BLOKIR_RUANGAN {
    uuid id PK
    uuid ruangan_id FK
    tsrange rentang
    text keterangan
    timestamptz created_at
  }
  NOTIFIKASI {
    uuid id PK
    uuid user_id FK
    text judul
    text pesan
    text jenis
    uuid ref_id
    boolean dibaca
    timestamptz created_at
  }
  AUDIT_LOG {
    uuid id PK
    uuid aktor_id FK
    text aksi
    text entitas
    uuid entitas_id
    jsonb detail
    timestamptz created_at
  }
```

---

## 3. Logika Mesin Validasi Bentrok (Conflict Engine)

### 3.1 Rumus Matematika Deteksi Bentrok
Dua sesi perkuliahan $A$ dan $B$ dinyatakan **bentrok** bila dan hanya bila kedua sesi beririsan dengan memperhitungkan waktu jeda mobilitas $\Delta t = 15\text{ menit}$:

$$\text{Bentrok}(A, B) \iff (A_{\text{mulai}} - \Delta t < B_{\text{selesai}}) \land (A_{\text{selesai}} + \Delta t > B_{\text{mulai}})$$

Pertidaksamaan ini bersifat **tegas (strict)**:
- Jeda waktu tepat $\Delta t = 15\text{ menit}$ **tidak bentrok**.
- Jeda waktu $\le 14\text{ menit}$ **terdeteksi bentrok**.

### 3.2 Tiga Dimensi Validasi
1. **Dimensi Dosen:** Dosen pengampu tidak boleh memiliki jadwal reguler lain pada hari yang sama (kecuali sesi yang sudah dialihkan) atau jadwal pengalihan aktif pada tanggal yang sama yang beririsan dengan waktu usulan $\pm \Delta t$.
2. **Dimensi Mahasiswa:** Seluruh peserta kelas (termasuk mahasiswa semester atas/bawah yang mengulang mata kuliah) diperiksa terhadap jadwal kelas lain yang mereka ikuti. Jika $\ge 1$ mahasiswa memiliki kelas lain yang beririsan, usulan ditolak dengan rincian jumlah mahasiswa dan mata kuliah penyebab bentrok.
3. **Dimensi Ruangan & Kapasitas (Khusus Moda Luring):**
   - Ruangan tidak boleh sedang digunakan oleh jadwal reguler atau pengalihan aktif lain.
   - Ruangan tidak sedang diblokir dalam tabel `blokir_ruangan`.
   - Kapasitas ruangan harus mencukupi: $\text{Kapasitas Ruang} \ge \text{COUNT}(\text{Peserta Kelas})$.

---

## 4. Mekanisme Kunci Konkurensi (Concurrency & Temporary Lock)

Untuk mencegah perebutan ruangan (*race condition* dan *double-booking*) saat beberapa dosen mengajukan slot secara bersamaan:

```mermaid
sequenceDiagram
  autonumber
  actor D as Dosen
  participant FE as Frontend Klien
  participant RPC as ajukan_pengalihan()
  participant DB as PostgreSQL (Lock & GIST)
  actor A as Admin Prodi

  D->>FE: Isi formulir & pilih ruangan
  FE->>RPC: supabase.rpc('ajukan_pengalihan', params)
  Note over RPC,DB: Transaksi Atomik Dimulai
  RPC->>DB: SELECT id FROM ruangan WHERE id = p_ruangan FOR UPDATE
  Note over DB: Serialisasi level baris per ruangan
  RPC->>DB: Bersihkan kunci basi (locked_until < now())
  RPC->>DB: cek_konflik()
  alt Terdeteksi Bentrok
    RPC-->>FE: Return { ok: false, konflik: [...] }
  else Bebas Bentrok
    RPC->>DB: INSERT pengalihan_jadwal (status='menunggu', locked_until=now()+24h)
    Note over DB: Constraint EXCLUDE USING gist ditegakkan
    RPC->>DB: buat_notifikasi() ke Admin Prodi
    RPC-->>FE: Return { ok: true, id: uuid, locked_until: timestamp }
  end
  Note over RPC,DB: Transaksi Selesai (Commit)

  alt Admin Menyetujui (≤ 24 Jam)
    A->>RPC: putuskan_pengalihan(id, 'disetujui')
    RPC->>DB: Re-validasi bentrok & kunci permanen (locked_until=null)
  else Tidak Ada Tindakan (> 24 Jam)
    Note over DB: pg_cron auto-release dieksekusi
    DB->>DB: UPDATE status='kedaluwarsa' & ruangan bebas kembali
  end
```

---

## 5. Kontrak Antarmuka Pemrograman Aplikasi (API Contract)

### 5.1 Remote Procedure Calls (RPC PostgREST)

| Nama RPC | Parameter | Nilai Kembali | Hak Akses |
|---|---|---|---|
| `cek_konflik` | `p_kelas_id` (uuid), `p_tanggal` (date), `p_jam_mulai` (time), `p_jam_selesai` (time), `p_moda` (moda_kuliah), `p_ruangan_id` (uuid?) | `jsonb { tersedia: bool, konflik: [{jenis, pihak, rentang, jumlah}] }` | Dosen, Admin |
| `cari_slot_alternatif` | `p_kelas_id` (uuid), `p_tanggal` (date), `p_durasi_menit` (int), `p_hari_ke_depan` (int = 3), `p_ruangan_id` (uuid?) | `jsonb { slot: [{tanggal, jam_mulai, jam_selesai, ruangan_id, moda}] }` | Dosen, Admin |
| `ajukan_pengalihan` | `p_kelas_id` (uuid), `p_jadwal_reguler_id` (uuid), `p_tanggal_asli` (date), `p_tanggal_pengganti` (date), `p_jam_mulai` (time), `p_jam_selesai` (time), `p_moda` (moda_kuliah), `p_ruangan_id` (uuid?), `p_alasan` (text), `p_lampiran_path` (text?) | `jsonb { ok: bool, id?: uuid, locked_until?: timestamptz, konflik?: [...] }` | Dosen Pengampu |
| `putuskan_pengalihan` | `p_id` (uuid), `p_keputusan` (status_pengalihan), `p_catatan` (text?) | `jsonb { ok: bool, konflik?: [...] }` | Admin Prodi |
| `override_pengalihan` | `p_id` (uuid), `p_ruangan_id` (uuid?), `p_moda` (moda_kuliah?), `p_alasan` (text) | `jsonb { ok: bool }` | Admin Prodi |
| `batalkan_pengalihan` | `p_id` (uuid), `p_alasan` (text?) | `jsonb { ok: bool }` | Dosen Pembuat, Admin |
| `jadwal_saya` | `p_mulai` (date), `p_selesai` (date) | `JadwalSayaItem[]` | Mahasiswa, Dosen |
| `heatmap_konflik` | `p_mulai` (date), `p_selesai` (date), `p_kelas_id` (uuid?) | `jsonb [{ hari: int, jam: int, jumlah: int }]` | Admin Prodi |
| `tandai_notifikasi_dibaca` | `p_ids` (uuid[]) | `integer` (jumlah baris di-update) | Semua Pengguna |

### 5.2 Supabase Edge Functions

| Endpoint | Metode | Deskripsi | Otorisasi |
|---|---|---|---|
| `admin-create-user` | `POST` | Membuat akun baru di Supabase Auth & profil tanpa mengekspos kunci `service_role` ke frontend | Bearer JWT (Admin Prodi saja) |
| `kirim-email` | `POST` | Webhook pemicu pengiriman email notifikasi via SMTP | Database Webhook internal |

---

## 6. Model Keamanan & Matriks Row-Level Security (RLS)

Seluruh tabel menerapkan status **Default Deny** (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Otorisasi dipastikan melalui fungsi `public.auth_role()` yang bersifat `security definer` dengan `SET search_path = public`:

```sql
create or replace function public.auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and aktif
$$;
```

### Matriks Akses Peran

| Tabel / Objek | Mahasiswa | Dosen | Admin Prodi |
|---|---|---|---|
| `profiles` | SELECT baris milik sendiri | SELECT diri sendiri + mahasiswa di kelasnya | SELECT, INSERT, UPDATE semua |
| `mata_kuliah` | SELECT | SELECT | ALL (CRUD) |
| `ruangan` | SELECT | SELECT | ALL (CRUD) |
| `kelas` | SELECT kelas yang diikuti | SELECT kelas yang diampu | ALL (CRUD) |
| `peserta_kelas` | SELECT baris diri sendiri | SELECT peserta di kelasnya | ALL (CRUD) |
| `jadwal_reguler` | SELECT jadwal kelasnya | SELECT jadwal kelasnya | ALL (CRUD) |
| `pengalihan_jadwal` | SELECT jika `status = 'disetujui'` | SELECT pengajuan buatannya (mutasi via RPC) | SELECT semua (mutasi via RPC) |
| `blokir_ruangan` | Tidak Ada Akses | SELECT | ALL (CRUD) |
| `notifikasi` | SELECT & UPDATE (`dibaca`) miliknya | SELECT & UPDATE (`dibaca`) miliknya | SELECT & UPDATE (`dibaca`) miliknya |
| `audit_log` | Tidak Ada Akses | Tidak Ada Akses | SELECT (Read-only) |
| Storage `lampiran-pengalihan` | Tidak Ada Akses | INSERT & SELECT di folder `/{uid}/*` | SELECT semua |

