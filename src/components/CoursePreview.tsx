import { useState } from 'react';
import { previewUrl } from '../lib/media';
export function CoursePreview({ url }: { url: string }) {
  const [show, toggle] = useState(false);
  const safe = previewUrl(url);
  if (!safe) return null;
  return (
    <section>
      <button className="chip" aria-expanded={show} onClick={() => toggle(!show)}>
        {show ? 'Свернуть курс' : 'Посмотреть курс здесь'}
      </button>
      {show && (
        <>
          <p>Источник · {new URL(safe).host}. Если страница пустая или нужен вход, откройте оригинал.</p>
          <iframe
            title="Страница курса"
            loading="lazy"
            src={safe}
            style={{ width: '100%', height: '60vh', border: 0 }}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerPolicy="no-referrer"
            allow="fullscreen; picture-in-picture"
          />
        </>
      )}
    </section>
  );
}
