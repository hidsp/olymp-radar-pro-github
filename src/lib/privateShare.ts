import { encodeShare, parseShare } from '../components/Share';
import { z } from 'zod';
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
  return encrypt(await encodeShare({ kind: 'plan', plan }), password);
}
async function encrypt(data: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(password, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes.encode(data));
  return btoa([...salt, ...iv, ...new Uint8Array(ciphertext)].map((x) => String.fromCharCode(x)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_');
}
export async function unseal(token: string, password: string) {
  const value = await parseShare(await decrypt(token, password));
  if (value.kind !== 'plan') throw Error('format');
  return value.plan;
}
async function decrypt(token: string, password: string) {
  if (token.length > 45000) throw Error('large');
  const b = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const key = await derive(password, b.slice(0, 16));
  const payload = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28));
  return new TextDecoder().decode(payload);
}
const status = z.strictObject({
  version: z.literal(1),
  member: z.string().trim().min(1).max(40),
  course: z.string().length(64),
  weeks: z.array(z.int().min(0).max(103)).max(104),
  updated: z.iso.datetime(),
});
export type GroupStatus = z.infer<typeof status>;
async function fingerprint(plan: StudyPlan) {
  const identity = JSON.stringify([plan.subject, plan.goal, plan.tasks.map((t) => [t.title, t.materialIds])]);
  const hash = await crypto.subtle.digest('SHA-256', bytes.encode(identity));
  return [...new Uint8Array(hash)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export async function publishStatus(member: string, plan: StudyPlan, password: string) {
  const data = status.parse({
    member, version: 1, course: await fingerprint(plan),
    weeks: [...new Set(plan.completed ?? [])], updated: new Date().toISOString(),
  });
  return encrypt(JSON.stringify(data), password);
}
export async function readStatus(token: string, plan: StudyPlan, password: string) {
  const value = status.parse(JSON.parse(await decrypt(token, password)));
  if (value.course !== await fingerprint(plan) || value.weeks.some((i) => i >= plan.tasks.length)) {
    throw Error('different plan');
  }
  return value;
}
