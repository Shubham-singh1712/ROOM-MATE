import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from './database.types';
import { getSupabasePublicEnv } from './env';

/**
 * Cookie-free public Supabase server client for public storefront reads.
 * Avoids GoTrueClient session loading (`Date.now()`) during Server Component renders.
 */
export function createSupabasePublicServerClient(): SupabaseClient<Database> | null {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();
  if (!isConfigured || !url || !anonKey) {
    return null;
  }

  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Creates a request-scoped Supabase server client using Next.js cookies.
 * Returns null cleanly when Supabase credentials are not yet configured.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();
  if (!isConfigured || !url || !anonKey) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Safe no-op when invoked from a Server Component render pass.
        }
      },
    },
  });
}
