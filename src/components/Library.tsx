import { useState } from 'react';
import { Bundle, Usage } from './Bundle';
import { BY_ID } from '../data/catalog';
import { lessons } from '../data/lessons';
import { removeFile, useLibrary } from '../lib/downloads';
import { resource } from '../lib/media';
import type { Material } from '../types';
export function Library({ open }: { open: (m: Material) => void }) {
  const entries = useLibrary();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  async function show() {
    const media = resource(value.trim());
    if (!media) {
      setError('Нужна прямая HTTPS-ссылка на PDF, MP4 или поддерживаемое видео.');
      return;
    }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(media.url));
    const id = 'personal-' + Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
    setError('');
    open({
      ...lessons[0],
      id,
      title: 'Мой материал',
      org: 'Личная ссылка',
      url: media.url,
      desc: 'Материал по вашей ссылке',
      tags: [],
      checkedAt: '',
      download: false,
      license: undefined,
    });
  }
  return (
    <section className="shelf">
      <h2>Учебная библиотека</h2>
      <div className="study-tools">
        {lessons.map((m) => (
          <button key={m.id} className="chip" onClick={() => open(m)}>
            {resource(m.url)?.kind.toUpperCase()} · {m.title}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void show().catch(() => setError('Откройте приложение через HTTPS.'));
        }}
        className="study-tools"
      >
        <input
          aria-label="Ссылка на урок"
          type="url"
          required
          placeholder="PDF, MP4, YouTube, VK Видео или Rutube"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="btn btn-primary btn-sm">Открыть урок</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="study-tools">
        <Bundle items={lessons} label="Скачать курс" />
        <Usage />
      </div>
      <h3>Загрузки · {entries.length}</h3>
      {entries.length === 0 && <p>Откройте урок с разрешением на скачивание и выберите «Скачать для офлайна».</p>}
      {entries.map((f) => (
        <div className="study-tools" key={f.id}>
          <button className="chip" disabled={!BY_ID.has(f.id)} onClick={() => open(BY_ID.get(f.id)!)}>
            {f.title}
          </button>
          <small>{Math.ceil(f.bytes / 1024)} КБ</small>
          <button
            className="chip"
            onClick={() => void removeFile(f.id).catch(() => setError('Не удалось удалить файл.'))}
          >
            Удалить загрузку
          </button>
        </div>
      ))}
    </section>
  );
}
