# SIP-KP — Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti

> Sistem berbasis web untuk mengelola penjadwalan kuliah pengganti sementara di Program Studi Teknik Informatika, Fakultas Teknik, Universitas Nurul Jadid (UNUJA).

## 🎯 Tentang

SIP-KP menggantikan koordinasi jadwal pengganti manual (via Telegram) dengan sistem otomatis yang menjamin:
- **Bebas bentrok 3 arah**: dosen, mahasiswa (termasuk mengulang), dan ruangan
- **Buffer mobilitas 15 menit** antar sesi
- **Temporary Lock 24 jam** dengan auto-release untuk mencegah double-booking
- **Smart Slot Finder** dengan rekomendasi otomatis saat jadwal buntu

## 🛠 Tech Stack

| Lapisan | Teknologi |
|---------|-----------|
| Frontend | React, Vite, TypeScript (strict), Tailwind CSS |
| Routing | React Router v7 |
| State & Data | TanStack Query, react-hook-form + zod |
| Backend | Supabase: PostgreSQL, Auth, Storage, RLS, Edge Functions, pg_cron |
| Pengujian | Vitest + Testing Library |
| Kualitas | ESLint, Prettier, `tsc --noEmit` |

## 📁 Struktur Proyek

```
├── docs/                   # Dokumentasi (ARCHITECTURE.md, LAPORAN_IMRAD.md)
├── supabase/
│   ├── migrations/         # SQL ber-versi
│   ├── functions/          # Edge Functions
│   ├── tests/              # SQL test
│   └── seed.sql
├── src/
│   ├── app/                # Router, provider
│   ├── features/           # Fitur per domain
│   ├── components/ui/      # Komponen UI bersama
│   ├── lib/                # Utilitas dan konfigurasi
│   └── types/              # TypeScript types
└── .github/workflows/      # CI
```

## 🚀 Memulai

### Prasyarat
- Node.js ≥ 18
- npm ≥ 9
- Akun Supabase (gratis)

### Instalasi

```bash
# Clone repositori
git clone <repo-url>
cd SIP-KP

# Install dependensi
npm install

# Salin dan isi variabel lingkungan
cp .env.example .env
# Edit .env dengan URL dan Anon Key Supabase Anda

# Jalankan mode pengembangan
npm run dev
```

### Setup Supabase

1. Buat proyek baru di [supabase.com](https://supabase.com)
2. Jalankan migrasi SQL dari `supabase/migrations/` secara berurutan di SQL Editor
3. Jalankan `supabase/seed.sql` untuk data dummy
4. Salin URL dan Anon Key ke `.env`

## 👥 Peran Pengguna

| Peran | Akses |
|-------|-------|
| **Mahasiswa** | Lihat jadwal personal, terima notifikasi |
| **Dosen** | Ajukan kuliah pengganti, pantau status |
| **Admin Prodi** | Kelola data master, verifikasi pengajuan, override |

## 📄 Dokumentasi

- [PRD](./docs/PRD.md) — Product Requirements Document
- [Arsitektur](./docs/ARCHITECTURE.md) — Diagram dan kontrak API
- [Laporan IMRAD](./docs/LAPORAN_IMRAD.md) — Laporan saintifik

## 👨‍💻 Tim

- Ahmad Juan Ridhotullah — Lead & Analyst
- Rifaldy Fachri — UI/UX & Frontend
- Ahmad Ambari — Backend & DBA
- Iqbal Maulana — QA & Technical Writer

## 📝 Lisensi

Proyek capstone — Universitas Nurul Jadid © 2026
