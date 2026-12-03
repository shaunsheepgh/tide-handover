import { env } from 'cloudflare:workers';
import { AppError } from './domain.mjs';

const encoder = new TextEncoder();
const cookieName = '__Host-tide_driver';
const lifetime = 8 * 60 * 60;
const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');

export async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100_000,
  }, key, 256));
}

export function equalDigest(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

async function sign(value: string) {
  if (!env.TIDE_SESSION_KEY) throw new AppError('Driver sign-in is unavailable.', 503);
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.TIDE_SESSION_KEY), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export async function createDriverCookie(userId: string) {
  const value = userId + '.' + (Math.floor(Date.now() / 1000) + lifetime);
  return cookieName + '=' + value + '.' + await sign(value) + '; Path=/; HttpOnly; Secure; SameSite=Lax';
}

export const clearDriverCookie = cookieName + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';

export async function readDriverCookie(header: string | null) {
  const raw = header?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
  const token = raw?.slice(cookieName.length + 1);
  if (!token || !/^local-[a-f0-9-]{36}\.\d{10}\.[a-f0-9]{64}$/.test(token)) return null;
  const [id, expiration, signature] = token.split('.');
  if (Number(expiration) <= Math.floor(Date.now() / 1000)) return null;
  return equalDigest(await sign(id + '.' + expiration), signature) ? id : null;
}

export async function limitAuth(key: string, maxAttempts: number) {
  if (!env.DB) throw new AppError('Driver sign-in is unavailable.', 503);
  const now = Math.floor(Date.now() / 1000);
  const hashedKey = hex(await crypto.subtle.digest('SHA-256', encoder.encode(key)));
  const row = await env.DB.prepare(`
    INSERT INTO auth_limits (key, expires_at, attempts) VALUES (?, ?, 1)
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN expires_at <= ? THEN 1 ELSE MIN(attempts + 1, 1000) END,
      expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
    RETURNING attempts
  `).bind(hashedKey, now + 900, now, now).first<{attempts:number}>();
  if (!row || row.attempts > maxAttempts) throw new AppError('Too many attempts. Try again in 15 minutes.', 429);
  if (row.attempts === 1) await env.DB.prepare('DELETE FROM auth_limits WHERE expires_at <= ?').bind(now).run();
}
