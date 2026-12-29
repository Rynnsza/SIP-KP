/**
 * Utilitas waktu untuk SIP-KP
 * Zona waktu: Asia/Jakarta (WIB)
 */
import { format, addMinutes, differenceInMinutes, isAfter, isBefore, startOfWeek, endOfWeek, eachDayOfInterval, getISODay, addDays } from 'date-fns';
import { id as localeID } from 'date-fns/locale';

// ─── Constants ──────────────────────────────────────────
export const ZONA_WAKTU = 'Asia/Jakarta';
export const BUFFER_MENIT = 15;
export const JAM_MULAI_AKADEMIK = '07:00';
export const JAM_SELESAI_AKADEMIK = '17:00';

/** ISO day names in Indonesian */
export const NAMA_HARI: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

/** Short day names */
export const NAMA_HARI_PENDEK: Record<number, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
  7: 'Min',
};

/** Hari perkuliahan aktif UNUJA (Sabtu, Minggu, Senin, Selasa, Rabu) */
export const HARI_KULIAH_AKTIF: number[] = [6, 7, 1, 2, 3];

// ─── Formatting ─────────────────────────────────────────

/** Format date as "Senin, 16 Nov 2026" */
export function formatTanggal(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'EEEE, d MMM yyyy', { locale: localeID });
}

/** Format date as "16 Nov 2026" (shorter) */
export function formatTanggalPendek(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'd MMM yyyy', { locale: localeID });
}

/** Format time as "09:30 WIB" */
export function formatJam(time: string): string {
  // time comes as "HH:mm" or "HH:mm:ss"
  const parts = time.split(':');
  return `${parts[0]}:${parts[1]} WIB`;
}

/** Format time range as "09:30 - 11:10 WIB" */
export function formatRentangJam(mulai: string, selesai: string): string {
  const m = mulai.split(':').slice(0, 2).join(':');
  const s = selesai.split(':').slice(0, 2).join(':');
  return `${m} - ${s} WIB`;
}

/** Format ISO date string to YYYY-MM-DD */
export function formatISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/** Parse "HH:mm" or "HH:mm:ss" into today's Date */
export function parseJam(time: string): Date {
  const parts = time.split(':');
  const d = new Date();
  d.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
  return d;
}

// ─── Time calculations ──────────────────────────────────

/** Calculate duration in minutes between two time strings */
export function hitungDurasi(mulai: string, selesai: string): number {
  return differenceInMinutes(parseJam(selesai), parseJam(mulai));
}

/** Check if two time ranges overlap with buffer */
export function apakahBentrok(
  mulaiA: string,
  selesaiA: string,
  mulaiB: string,
  selesaiB: string,
  bufferMenit: number = BUFFER_MENIT
): boolean {
  const a1 = parseJam(mulaiA);
  const a2 = parseJam(selesaiA);
  const b1 = parseJam(mulaiB);
  const b2 = parseJam(selesaiB);

  // Conflict if: a1 - buffer < b2 AND a2 + buffer > b1
  // Exactly buffer minutes gap is NOT a conflict (strict inequality)
  return (
    isBefore(addMinutes(a1, -bufferMenit), b2) &&
    isAfter(addMinutes(a2, bufferMenit), b1)
  );
}

// ─── Week helpers ───────────────────────────────────────

/** Get dates for a week containing the given date (Monday start) */
export function getMinggu(date: Date): Date[] {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  const end = endOfWeek(date, { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end });
}

/** Get ISO day number (1=Monday) for a date */
export function getHariISO(date: Date): number {
  return getISODay(date);
}

/** Get next N active UNUJA academic days (Sabtu-Rabu) from a date */
export function getHariKerjaBerikutnya(from: Date, count: number): Date[] {
  const days: Date[] = [];
  let current = addDays(from, 1);
  while (days.length < count) {
    const iso = getISODay(current);
    if (HARI_KULIAH_AKTIF.includes(iso)) { // Sabtu-Rabu (aktif UNUJA)
      days.push(current);
    }
    current = addDays(current, 1);
  }
  return days;
}

// ─── Countdown ──────────────────────────────────────────

/** Format remaining time for lock countdown */
export function formatSisaWaktu(lockedUntil: string): string {
  const target = new Date(lockedUntil);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();

  if (diffMs <= 0) return 'Kedaluwarsa';

  const jam = Math.floor(diffMs / (1000 * 60 * 60));
  const menit = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (jam > 0) {
    return `${jam}j ${menit}m tersisa`;
  }
  return `${menit}m tersisa`;
}

/** Check if a lock is still active */
export function kunciMasihAktif(lockedUntil: string | null): boolean {
  if (!lockedUntil) return false;
  return new Date(lockedUntil) > new Date();
}

/**
 * Cek apakah pengajuan disetujui masih boleh dibatalkan dosen (termasuk Hari H
 * selama waktu sesi belum berakhir dalam zona waktu WIB / Asia/Jakarta).
 */
export function bisaDibatalkanDosen(tanggal: string, jamSelesai: string): boolean {
  const jam = jamSelesai.slice(0, 5);
  const sesiEnd = new Date(`${tanggal}T${jam}:00+07:00`);
  if (Number.isNaN(sesiEnd.getTime())) return false;
  return sesiEnd.getTime() > Date.now();
}

