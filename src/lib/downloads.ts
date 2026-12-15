import { snapshot } from './profile';
import { transfer, clearPartial } from './transfer';
import { useSyncExternalStore } from 'react';
import { resource } from './media';
import type { Material } from '../types';
const cacheName = 'orp-library-v1';
type Entry = { id: string; title: string; url: string; bytes: number };
let entries: Entry[] = [];
let revision = 0;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useLibrary() {
  useSyncExternalStore(subscribe, () => revision);
  return entries;
}
const fileKey = (id: string) => new URL('/__orp/files/' + encodeURIComponent(id), location.origin).href;
const pending = new Map<string, Promise<void>>();
export async function refreshLibrary() {
  if (!('caches' in globalThis)) return;
  const cache = await caches.open(cacheName);
  const results = await Promise.all(
    (await cache.keys()).map(async (key) => {
      const res = await cache.match(key);
      const meta = res?.headers.get('X-ORP');
      if (meta) return JSON.parse(decodeURIComponent(meta)) as Entry;
    }),
  );
  const next = results.filter((r): r is Entry => !!r);
  if (JSON.stringify(next) === JSON.stringify(entries)) return;
  entries = next;
  revision++;
  listeners.forEach((f) => f());
}
export async function cachedFile(id: string, url: string) {
  const response = await (await caches.open(cacheName)).match(fileKey(id));
  if (!response || JSON.parse(decodeURIComponent(response.headers.get('X-ORP') || '%7B%7D')).url !== url) return;
  return response.blob();
}
async function download(m: Material) {
  if (
    snapshot().prefs.wifi &&
    (navigator as Navigator & { connection?: { type?: string } }).connection?.type !== 'wifi'
  )
    throw Error('wifi');
  const media = resource(m.url);
  if (!m.download || !media || !['pdf', 'mp4'].includes(media.kind)) throw Error('Источник не разрешил загрузку.');
  const blob = await transfer(m.url, m.id);
  const sig = await blob.slice(0, 12).text();
  if (media.kind === 'pdf' ? !sig.startsWith('%PDF-') : sig.slice(4, 8) !== 'ftyp')
    throw Error('Проверьте формат файла.');
  const meta: Entry = { id: m.id, title: m.title, url: m.url, bytes: blob.size };
  const cache = await caches.open(cacheName);
  await cache.put(
    fileKey(m.id),
    new Response(blob, {
      headers: {
        'Content-Type': media.kind === 'pdf' ? 'application/pdf' : 'video/mp4',
        'X-ORP': encodeURIComponent(JSON.stringify(meta)),
      },
    }),
  );
  await clearPartial(m.id).catch(() => {});
  await refreshLibrary();
}
export function storeFile(m: Material) {
  if (!pending.has(m.id))
    pending.set(
      m.id,
      download(m).finally(() => pending.delete(m.id)),
    );
  return pending.get(m.id)!;
}
export async function removeFile(id: string) {
  await (await caches.open(cacheName)).delete(fileKey(id));
  await refreshLibrary();
}
