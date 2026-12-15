import { useState } from 'react';
import { z } from 'zod';
import { patch, planSchema, snapshot, setPlan } from '../lib/profile';
import { BY_ID } from '../data/catalog';
import type { StudyPlan } from '../types';
import { day } from '../lib/schedule';
type Payload = { kind: 'plan'; plan: StudyPlan } | { kind: 'list'; name: string; ids: string[] };
async function transform(input: Uint8Array<ArrayBuffer>, pack: boolean) {
  const stream = new Blob([input])
    .stream()
    .pipeThrough(pack ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const output: number[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (output.length + value.length > 80000) {
      await reader.cancel();
      throw Error();
    }
    for (const b of value) output.push(b);
  }
  return new Uint8Array(output);
}
export async function encodeShare(data: Payload) {
  const bytes = await transform(new TextEncoder().encode(JSON.stringify(data)), true);
  return btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_');
}
export async function parseShare(input: string) {
  if (input.length > 30000) throw Error();
  const bytes = Uint8Array.from(atob(input.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const decoded = JSON.parse(new TextDecoder().decode(await transform(bytes, false)));
  return z
    .discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('plan'), plan: planSchema }),
      z.strictObject({
        kind: z.literal('list'),
        name: z.string().max(80),
        ids: z.array(z.string().max(160)).max(200),
      }),
    ])
    .parse(decoded);
}
export function addList(name: string, ids: string[]) {
  const existing = snapshot().groups;
  patch({
    groups: {
      ...existing,
      [crypto.randomUUID()]: {
        name: name.slice(0, 80),
        ids: [...new Set(ids.filter((id) => BY_ID.has(id)))].slice(0, 200),
      },
    },
  });
}
export function shareBase() {
  return location.hostname === 'study.olympradar.test'
    ? 'https://olymp-radar-pro.surge.sh/'
    : location.origin + location.pathname;
}
export function Share({ data }: { data: Payload }) {
  const [url, setUrl] = useState(''),
    [qr, setQr] = useState(''),
    [message, setMessage] = useState('');
  async function create() {
    try {
      const link = shareBase() + '#/track?share=' + (await encodeShare(data));
      if (link.length > 30000) throw Error();
      setUrl(link);
      setMessage('');
      if (link.length < 2100) {
        const code = await import('qrcode');
        setQr(await code.toDataURL(link, { width: 320, errorCorrectionLevel: 'L' }));
      }
    } catch {
      setMessage('Не удалось создать QR-код. Для больших подборок используйте ссылку.');
    }
  }
  return (
    <>
      <button
        className="chip"
        onClick={() => {
          if (url) {
            setUrl('');
            setQr('');
          } else void create();
        }}
      >
        {url ? 'Скрыть ссылку' : 'Поделиться'}
      </button>
      {url && (
        <div className="share">
          <p>
            {data.kind === 'plan'
              ? 'Ссылка включает цель и текст плана.'
              : 'В ссылке только название и материалы подборки.'}
          </p>
          <input readOnly aria-label="Ссылка для обмена" value={url} onFocus={(e) => e.target.select()} />
          {qr && <img src={qr} alt="QR-код для импорта" />}
        </div>
      )}
      {message}
    </>
  );
}
export function SharedImport({ paste = false }: { paste?: boolean } = {}) {
  const [address, setAddress] = useState('');
  const token = new URLSearchParams((paste ? address : location.hash).split('?')[1]).get('share');
  const [error, setError] = useState('');
  if (!token && !paste) return null;
  async function apply() {
    try {
      const data = await parseShare(token!);
      const label = data.kind === 'plan' ? data.plan.title + ' (заменит план по этому предмету)' : data.name;
      if (!confirm('Импортировать «' + label + '»?')) return;
      if (data.kind === 'plan') setPlan({ ...data.plan, start: day(), completed: [] });
      else addList(data.name, data.ids);
      if (paste) setAddress('');
      else history.replaceState(null, '', '#/track');
      setError('Импортировано');
    } catch {
      setError('Повреждённая или слишком большая ссылка.');
    }
  }
  return (
    <div className="study-tools">
      {paste && (
        <input aria-label="Ссылка на план или подборку" placeholder="Вставь ссылку"
          value={address} maxLength={31000} onChange={(e) => setAddress(e.target.value)} />
      )}
      <button className="btn btn-primary" disabled={!token} onClick={apply}>
        Импортировать по ссылке
      </button>
      {error}
    </div>
  );
}
