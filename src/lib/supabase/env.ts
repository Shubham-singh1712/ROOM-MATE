export interface SupabasePublicEnv {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
  configError: string | null;
}

function isPlaceholderValue(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes('your-project-ref') ||
    lower.includes('your-supabase-anon-key') ||
    lower.includes('your-supabase-service-role-key')
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Reads and validates public Supabase environment variables without throwing.
 * Invalid or placeholder values safely disable live queries and surface a
 * configuration error instead of crashing Next.js proxy/routes.
 */
export function getSupabasePublicEnv(): SupabasePublicEnv {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

  const hasUrl = Boolean(rawUrl) && !isPlaceholderValue(rawUrl);
  const hasAnonKey = Boolean(rawAnonKey) && !isPlaceholderValue(rawAnonKey);

  if (hasUrl && !isValidHttpUrl(rawUrl)) {
    return {
      url: null,
      anonKey: hasAnonKey ? rawAnonKey : null,
      isConfigured: false,
      configError:
        'NEXT_PUBLIC_SUPABASE_URL must be a full https://<project-ref>.supabase.co URL.',
    };
  }

  const url = hasUrl ? rawUrl : null;
  const anonKey = hasAnonKey ? rawAnonKey : null;

  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
    configError: null,
  };
}

/**
 * Server-only helper for service-role access.
 * Never call or import this inside Client Components.
 */
export function getSupabaseServiceRoleKey(): string | null {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Security violation: SUPABASE_SERVICE_ROLE_KEY cannot be accessed in browser code.'
    );
  }

  const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!rawKey || isPlaceholderValue(rawKey)) {
    return null;
  }

  return rawKey;
}
