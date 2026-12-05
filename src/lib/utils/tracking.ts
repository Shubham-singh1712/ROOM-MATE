import { createHash, randomBytes } from 'node:crypto';

/**
 * Generates an unpredictable 192-bit URL-safe tracking token (32 chars).
 * Only the SHA-256 hash is stored in PostgreSQL; the raw token is returned once
 * to the customer at checkout.
 */
export function generateTrackingToken(): string {
  return randomBytes(24).toString('base64url');
}

export function hashTrackingToken(rawToken: string): string {
  return createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function generateOrderNumber(): string {
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  const rand = randomBytes(2).toString('hex').toUpperCase();
  return `RM-${stamp}${rand}`;
}
