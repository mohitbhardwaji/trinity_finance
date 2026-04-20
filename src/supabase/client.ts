import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://aouffzpbeorhiadzhimc.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFvdWZmenBiZW9yaGlhZHpoaW1jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NjYzNjgsImV4cCI6MjA5MTI0MjM2OH0.cmGhkcE0K_SqaDhx9HZDRnsJAw5RTaw15WW7JcPQLMw';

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

