import { encodeShare, parseShare } from '../components/Share';
import type { StudyPlan } from '../types';
const bytes = new TextEncoder();
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12) throw Error('short');
  const material = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function seal(plan: StudyPlan, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(password, salt);
  const data = await encodeShare({ kind: 'plan', plan });
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes.encode(data));
  return btoa([...salt, ...iv, ...new Uint8Array(ciphertext)].map((x) => String.fromCharCode(x)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_');
}
export async function unseal(token: string, password: string) {
  if (token.length > 45000) throw Error('large');
  const b = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const key = await derive(password, b.slice(0, 16));
  const payload = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28));
  const value = await parseShare(new TextDecoder().decode(payload));
  if (value.kind !== 'plan') throw Error('format');
  return value.plan;
}
