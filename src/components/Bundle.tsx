import { useEffect, useState } from 'react';
import { storeFile, useLibrary } from '../lib/downloads';
import type { Material } from '../types';
export function Bundle({ items, label }: { items: Material[]; label: string }) {
  const library = useLibrary();
  const todo = items.filter((m) => m.download && !library.some((f) => f.id === m.id && f.url === m.url));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run() {
    setBusy(true);
    let n = 0;
    for (const m of todo) {
      try {
        await storeFile(m);
        n++;
      } catch {
        /* report partial success */
      }
    }
    setMessage('Сохранено ' + n + ' из ' + todo.length);
    setBusy(false);
  }
  if (!items.some((m) => m.download)) return null;
  return (
    <>
      <button className="btn btn-secondary btn-sm" disabled={!todo.length || busy} onClick={run}>
        {busy ? 'Сохраняем…' : todo.length ? label + ' · ' + todo.length : 'Скачано'}
      </button>
      <small role="status">{message}</small>
    </>
  );
}
export function Usage() {
  const entries = useLibrary();
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((d) =>
        setDetails(
          'Занято ' + Math.ceil((d.usage ?? 0) / 1048576) + ' из ' + Math.floor((d.quota ?? 0) / 1048576) + ' МБ',
        ),
      )
      .catch(() => {});
  }, [entries]);
  if (!navigator.storage) return null;
  return (
    <>
      <small>{details}</small>
      {typeof navigator.storage.persist === 'function' && (
        <button
          className="chip"
          onClick={async () => {
            try {
              setStatus(
                (await navigator.storage.persist()) ? 'Постоянное хранение включено' : 'Браузер не дал разрешение',
              );
            } catch {
              setStatus('Недоступно в браузере');
            }
          }}
        >
          Защитить загрузки от очистки
        </button>
      )}
      <small>{status}</small>
    </>
  );
}
