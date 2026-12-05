import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabasePublicEnv } from './env';

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Returns a memoized Supabase browser client when NEXT_PUBLIC_SUPABASE_URL
 * and NEXT_PUBLIC_SUPABASE_ANON_KEY are configured, otherwise null.
 */
export function createSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();
  if (!isConfigured || !url || !anonKey) {
    return null;
  }

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(url, anonKey);
  }

  return browserClient;
}
