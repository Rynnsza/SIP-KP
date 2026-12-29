// ============================================================================
// Edge Function: admin-create-user
// Membuat akun pengguna baru via Supabase Admin API (service_role)
// Hanya dapat dipanggil oleh user dengan role 'admin_prodi'
// ============================================================================
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    // Client supabase dengan token pemanggil untuk verifikasi identitas
    const clientSupabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: callerUser }, error: authErr } = await clientSupabase.auth.getUser();
    if (authErr || !callerUser) {
      return new Response(JSON.stringify({ error: 'Tidak terotentikasi' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Periksa apakah pemanggil adalah admin_prodi
    const adminSupabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: callerProfile, error: profileErr } = await adminSupabase
      .from('profiles')
      .select('role, aktif')
      .eq('id', callerUser.id)
      .single();

    if (profileErr || callerProfile?.role !== 'admin_prodi' || !callerProfile?.aktif) {
      return new Response(JSON.stringify({ error: 'Hanya Admin Prodi yang dapat membuat akun' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { nomor_induk, nama, email, role, password_awal } = await req.json();

    if (!nomor_induk || !nama || !email || !role || !password_awal) {
      return new Response(JSON.stringify({ error: 'Semua kolom wajib diisi' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Buat email sintetis untuk auth
    const syntheticEmail = `${nomor_induk.trim()}@login.sip-kp.example`;

    // Buat user di auth.users dengan service role
    const { data: newUser, error: createErr } = await adminSupabase.auth.admin.createUser({
      email: syntheticEmail,
      password: password_awal,
      email_confirm: true,
      user_metadata: { nama, role },
    });

    if (createErr || !newUser.user) {
      return new Response(JSON.stringify({ error: createErr?.message ?? 'Gagal membuat akun pengguna' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Masukkan ke profiles
    const { error: insertProfileErr } = await adminSupabase.from('profiles').insert({
      id: newUser.user.id,
      nomor_induk: nomor_induk.trim(),
      nama: nama.trim(),
      email: email.trim(),
      role: role,
      aktif: true,
    });

    if (insertProfileErr) {
      // Rollback user jika insert profile gagal
      await adminSupabase.auth.admin.deleteUser(newUser.user.id);
      return new Response(JSON.stringify({ error: insertProfileErr.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({ ok: true, id: newUser.user.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

