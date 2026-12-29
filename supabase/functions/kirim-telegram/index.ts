// ============================================================================
// Edge Function: kirim-telegram
// Mengirim notifikasi opsional ke grup Telegram kelas saat jadwal pengganti
// disetujui, dibatalkan (termasuk batal Hari H), atau di-override Admin Prodi.
//
// Secret yang diperlukan (set via Supabase Dashboard -> Edge Functions -> Secrets):
//   TELEGRAM_BOT_TOKEN = <token dari @BotFather>
//
// Sifat: best-effort (tidak pernah menggagalkan transaksi utama di database).
// ============================================================================
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type TelegramEvent = 'disetujui' | 'dibatalkan' | 'override';

interface RequestPayload {
  pengalihan_id?: string;
  event?: TelegramEvent;
  alasan?: string;
}

interface SesiRow {
  jenis: 'utama' | 'alternatif';
  kelompok_ke: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  moda: 'luring' | 'daring';
  ruangan?: { kode_ruangan?: string } | null;
}

interface PengalihanDetail {
  id: string;
  dibuat_oleh: string;
  tanggal_asli: string;
  tanggal_pengganti: string;
  jam_mulai: string;
  jam_selesai: string;
  moda: 'luring' | 'daring';
  alasan: string;
  catatan_prodi?: string | null;
  ruangan?: { kode_ruangan?: string } | null;
  kelas?: {
    nama_kelas?: string;
    telegram_chat_id?: string | null;
    mata_kuliah?: { kode_mk?: string; nama_mk?: string } | null;
    dosen?: { nama?: string } | null;
  } | null;
  sesi_pengalihan?: SesiRow[];
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function fmtJam(jam: string): string {
  return jam.slice(0, 5);
}

function fmtTanggal(tgl: string): string {
  try {
    return new Date(`${tgl}T00:00:00+07:00`).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });
  } catch {
    return tgl;
  }
}

function jsonRes(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const clientSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: authData, error: authErr } = await clientSupabase.auth.getUser();
    const caller = authData.user;
    if (authErr || !caller) {
      return jsonRes({ ok: false, error: 'Tidak terotentikasi' }, 401);
    }

    const body = (await req.json()) as RequestPayload;
    const { pengalihan_id, event, alasan } = body;

    if (!pengalihan_id || !event) {
      return jsonRes({ ok: false, skipped: true, reason: 'missing_parameters' }, 200);
    }

    const adminSupabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: profileData } = await adminSupabase
      .from('profiles')
      .select('role, aktif')
      .eq('id', caller.id)
      .single<{ role: string; aktif: boolean }>();

    if (!profileData || !profileData.aktif) {
      return jsonRes({ ok: false, error: 'Akun tidak aktif' }, 403);
    }

    const { data: pengalihan, error: fetchErr } = await adminSupabase
      .from('pengalihan_jadwal')
      .select(
        'id, dibuat_oleh, tanggal_asli, tanggal_pengganti, jam_mulai, jam_selesai, moda, alasan, catatan_prodi, ruangan(kode_ruangan), kelas(nama_kelas, telegram_chat_id, mata_kuliah(kode_mk, nama_mk), dosen:profiles(nama)), sesi_pengalihan(jenis, kelompok_ke, tanggal, jam_mulai, jam_selesai, moda, ruangan(kode_ruangan))',
      )
      .eq('id', pengalihan_id)
      .single<PengalihanDetail>();

    if (fetchErr || !pengalihan) {
      return jsonRes({ ok: false, skipped: true, reason: 'pengalihan_not_found' }, 200);
    }

    // Hanya admin_prodi atau dosen pembuat yang boleh memicu notifikasi Telegram
    if (profileData.role !== 'admin_prodi' && pengalihan.dibuat_oleh !== caller.id) {
      return jsonRes({ ok: false, error: 'Tidak berwenang' }, 403);
    }

    const rawChatId = pengalihan.kelas?.telegram_chat_id?.trim() ?? '';
    const hashMatch = rawChatId.match(/#(-?\d+)$/);
    const chatId = hashMatch ? hashMatch[1] : rawChatId;
    if (!chatId) {
      return jsonRes({ ok: true, skipped: true, reason: 'telegram_not_configured_for_class' }, 200);
    }

    if (!botToken) {
      console.log(`[TELEGRAM SKIP] TELEGRAM_BOT_TOKEN belum disetel. Target: ${chatId} | Event: ${event}`);
      return jsonRes({ ok: true, skipped: true, reason: 'bot_token_missing' }, 200);
    }

    const namaMk = escapeHtml(pengalihan.kelas?.mata_kuliah?.nama_mk ?? 'Mata Kuliah');
    const kodeMk = escapeHtml(pengalihan.kelas?.mata_kuliah?.kode_mk ?? '');
    const namaKelas = escapeHtml(pengalihan.kelas?.nama_kelas ?? '-');
    const namaDosen = escapeHtml(pengalihan.kelas?.dosen?.nama ?? '-');
    const tglAsli = fmtTanggal(pengalihan.tanggal_asli);
    const tglBaru = fmtTanggal(pengalihan.tanggal_pengganti);
    const rentangBaru = `${fmtJam(pengalihan.jam_mulai)} - ${fmtJam(pengalihan.jam_selesai)} WIB`;
    const ruangBaru = pengalihan.moda === 'daring'
      ? 'Daring/Online'
      : escapeHtml(pengalihan.ruangan?.kode_ruangan ?? '-');

    const altSesi = (pengalihan.sesi_pengalihan ?? [])
      .filter((s) => s.jenis === 'alternatif')
      .sort((a, b) => a.kelompok_ke - b.kelompok_ke);

    let message = '';

    if (event === 'disetujui') {
      const altLines = altSesi.length > 0
        ? `\n\n<b>Sesi Alternatif (Mahasiswa Bentrok):</b>\n` +
          altSesi
            .map((s) => {
              const ruang = s.moda === 'daring' ? 'Daring/Online' : escapeHtml(s.ruangan?.kode_ruangan ?? '-');
              return `• Kelompok ${s.kelompok_ke}: ${fmtTanggal(s.tanggal)} (${fmtJam(s.jam_mulai)} - ${fmtJam(s.jam_selesai)} WIB) — ${ruang}`;
            })
            .join('\n')
        : '';

      message =
        `<b>[SIP-KP UNUJA] Jadwal Kuliah Pengganti Disetujui</b>\n\n` +
        `<b>Mata Kuliah:</b> ${namaMk}${kodeMk ? ` (${kodeMk})` : ''}\n` +
        `<b>Kelas:</b> ${namaKelas}\n` +
        `<b>Dosen:</b> ${namaDosen}\n` +
        `<b>Menggantikan:</b> ${tglAsli}\n\n` +
        `<b>Sesi Utama:</b>\n` +
        `• ${tglBaru} (${rentangBaru}) — ${ruangBaru}` +
        altLines +
        `\n\nCek kalender personal Anda di SIP-KP untuk memastikan penempatan sesi masing-masing.`;
    } else if (event === 'dibatalkan') {
      const ket = escapeHtml(alasan || pengalihan.catatan_prodi || 'Dibatalkan.');
      message =
        `<b>[SIP-KP UNUJA] Pembatalan Kuliah Pengganti</b>\n\n` +
        `<b>Mata Kuliah:</b> ${namaMk}${kodeMk ? ` (${kodeMk})` : ''}\n` +
        `<b>Kelas:</b> ${namaKelas}\n` +
        `<b>Dosen:</b> ${namaDosen}\n` +
        `<b>Sesi yang Dibatalkan:</b> ${tglBaru} (${rentangBaru})\n` +
        `<b>Alasan:</b> ${ket}\n\n` +
        `Silakan pantau informasi penjadwalan ulang terbaru di SIP-KP.`;
    } else {
      const ket = escapeHtml(alasan || pengalihan.catatan_prodi || 'Perubahan ruangan/moda oleh Admin Prodi.');
      message =
        `<b>[SIP-KP UNUJA] Perubahan Detail Kuliah Pengganti</b>\n\n` +
        `<b>Mata Kuliah:</b> ${namaMk}${kodeMk ? ` (${kodeMk})` : ''}\n` +
        `<b>Kelas:</b> ${namaKelas}\n` +
        `<b>Jadwal:</b> ${tglBaru} (${rentangBaru})\n` +
        `<b>Lokasi Terbaru:</b> ${ruangBaru}\n` +
        `<b>Keterangan:</b> ${ket}\n\n` +
        `Silakan cek kalender terbaru Anda di SIP-KP.`;
    }

    const tgResp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    const tgResult = await tgResp.json().catch(() => ({}));
    if (!tgResp.ok) {
      console.error('[TELEGRAM ERROR]:', tgResult);
      return jsonRes({ ok: false, sent: false, error: 'telegram_api_error' }, 200);
    }

    return jsonRes({ ok: true, sent: true }, 200);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[TELEGRAM EXCEPTION]:', message);
    return jsonRes({ ok: false, sent: false, error: message }, 200);
  }
});
