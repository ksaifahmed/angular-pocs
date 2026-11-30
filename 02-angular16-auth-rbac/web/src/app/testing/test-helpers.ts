import { TokenResponse } from '../core/auth/auth.service';

function base64Url(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = '';
  bytes.forEach(b => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Unsigned fake JWT - fine for SPA tests because the SPA never verifies signatures. */
export function fakeJwt(claims: Record<string, unknown>): string {
  const payload = { exp: Math.floor(Date.now() / 1000) + 30, iat: Math.floor(Date.now() / 1000), ...claims };
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.signature`;
}

export function tokenResponse(claims: Record<string, unknown>, refreshToken = 'rt-1'): TokenResponse {
  return { accessToken: fakeJwt(claims), refreshToken, expiresIn: 30, tokenType: 'Bearer' };
}

/** In-memory Storage replacement so tests never touch the real sessionStorage. */
export class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

export const API = 'http://api.test';
