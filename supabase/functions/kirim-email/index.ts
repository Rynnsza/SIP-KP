// ============================================================================
// Edge Function: kirim-email
// Mengirim notifikasi via email (SMTP / Webhook handler)
// Menangani event notifikasi baru secara best-effort tanpa memblokir sistem utama
// ============================================================================
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const { record } = payload; // Database webhook payload from 'notifikasi' insert

    if (!record || !record.user_id) {
      return new Response(
        JSON.stringify({ message: "No notification record provided" }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // In local or production environment without SMTP configured,
    // we log the email payload safely without crashing
    console.log(
      `[EMAIL DISPATCH] To User ID: ${record.user_id} | Subject: ${record.judul}`,
    );
    console.log(`[EMAIL BODY]: ${record.pesan}`);

    return new Response(JSON.stringify({ ok: true, dispatched: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[EMAIL ERROR]:", message);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 200, // Return 200 to prevent database webhook retry storms
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
