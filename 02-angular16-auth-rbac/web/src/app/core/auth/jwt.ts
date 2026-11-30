/**
 * Minimal JWT payload decoding. NOTE: the client NEVER verifies the signature — it can't (no key)
 * and doesn't need to: decoded claims are only used for UX (show/hide UI). The API verifies every request.
 */
export interface JwtPayload {
  sub?: string;
  name?: string;
  role?: string | string[];
  department?: string;
  exp?: number; // seconds since epoch
  iat?: number;
  [claim: string]: unknown;
}

/** Long claim type ASP.NET emits if you use ClaimTypes.Role without MapInboundClaims=false / short names. */
export const MS_ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    // base64url -> base64 (+ padding), then decode bytes as UTF-8 (atob alone breaks on "ü", "é", ...)
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const payload = JSON.parse(json);
    return payload && typeof payload === 'object' ? (payload as JwtPayload) : null;
  } catch {
    return null;
  }
}

/** A single role is serialized as a string, several roles as an array. Normalize to string[]. */
export function rolesFromPayload(payload: JwtPayload | null): string[] {
  if (!payload) return [];
  const raw = payload.role ?? payload['roles'] ?? payload[MS_ROLE_CLAIM];
  if (raw == null) return [];
  return (Array.isArray(raw) ? raw : [raw]).filter((r): r is string => typeof r === 'string');
}

export function isExpired(payload: JwtPayload | null, nowMs = Date.now(), skewSeconds = 0): boolean {
  if (!payload?.exp) return true;
  return payload.exp * 1000 <= nowMs + skewSeconds * 1000;
}
