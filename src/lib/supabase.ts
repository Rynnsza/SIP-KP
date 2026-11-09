import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variabel lingkungan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY harus diisi. ' +
    'Salin .env.example ke .env dan isi dengan kredensial Supabase Anda.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

/**
 * Build synthetic email from nomor induk for Supabase Auth.
 * Example: "2321400173" → "2321400173@login.sip-kp.example"
 */
export function buildSyntheticEmail(nomorInduk: string): string {
  return `${nomorInduk.trim().toLowerCase()}@login.sip-kp.example`;
}

