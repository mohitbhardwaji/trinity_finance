import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config/supabasePublic';

/**
 * Short-lived Supabase JS client. In React Native, prefer calling RPCs via
 * `POST /rest/v1/rpc/<name>` with `Authorization` + `apikey` (see `getLoansWithLenderNameForBorrower` in api.ts)
 * if `rpc()` hangs or never resolves.
 */
export function getAuthedSupabaseClient(accessToken: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/** Anon client for public tables (e.g. `app_config`) before login. */
export function getPublicSupabaseClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

