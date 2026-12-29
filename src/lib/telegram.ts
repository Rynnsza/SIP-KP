import { supabase } from './supabase';

export type TelegramEvent = 'disetujui' | 'dibatalkan' | 'override';

/**
 * Mengirim notifikasi opsional ke grup Telegram kelas melalui Edge Function.
 * Bersifat best-effort: kegagalan tidak pernah mengganggu alur utama aplikasi.
 */
export async function kirimNotifikasiTelegram(
  pengalihanId: string,
  event: TelegramEvent,
  alasan?: string,
): Promise<void> {
  try {
    await supabase.functions.invoke('kirim-telegram', {
      body: {
        pengalihan_id: pengalihanId,
        event,
        alasan,
      },
    });
  } catch (err) {
    console.warn('Telegram notification skipped:', err);
  }
}
