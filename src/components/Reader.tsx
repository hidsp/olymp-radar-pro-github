import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { recordLesson, snapshot, useProfile } from '../lib/profile';
import { cachedFile, removeFile, storeFile, useLibrary } from '../lib/downloads';
import { resource, type Resource } from '../lib/media';
import type { Material } from '../types';
const Pdf = lazy(() => import('./Pdf'));
function Embed({ media, id }: { media: Resource; id: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [start] = useState(() => snapshot().lessons[id]?.position ?? 0);
  const src = new URL(media.url);
  if (media.kind === 'youtube') {
    src.searchParams.set('origin', location.origin);
    src.searchParams.set('start', String(Math.floor(start)));
  }
  if (media.kind === 'vk' && start) src.searchParams.set('t', Math.floor(start) + 's');
  const origin = src.origin;
  useEffect(() => {
    let restored = false;
    const send = (data: unknown) => frame.current?.contentWindow?.postMessage(JSON.stringify(data), origin);
    function receive(e: MessageEvent) {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (!restored && media.kind === 'rutube' && data.type === 'player:ready') {
          restored = true;
          if (start) send({ type: 'player:setCurrentTime', data: { time: start } });
        }
        const seconds =
          media.kind === 'youtube' && data.event === 'infoDelivery'
            ? data.info?.currentTime
            : media.kind === 'rutube' && data.type === 'player:currentTime'
              ? data.data?.time
              : media.kind === 'vk' && data.event === 'timeupdate'
                ? (data.currentTime ?? data.data?.time)
                : undefined;
        if (
          typeof seconds === 'number' &&
          Number.isFinite(seconds) &&
          seconds > 0 &&
          Math.abs((snapshot().lessons[id]?.position ?? 0) - seconds) >= 0.5
        )
          recordLesson(id, { position: seconds });
      } catch {
        /* unrelated messages */
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [origin, id, start, media.kind]);
  return (
    <>
      <iframe
        className="lesson-video"
        title="Видеоурок"
        loading="lazy"
        ref={frame}
        src={src.href}
        onLoad={() => {
          if (media.kind === 'youtube')
            frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), origin);
        }}
        allow="fullscreen; picture-in-picture; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation"
        allowFullScreen
      />
      <small>Для просмотра нужна сеть. Возврат к таймкоду зависит от поддержки внешнего плеера.</small>
    </>
  );
}
function Video({ id, url }: { id: string; url: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  function remember(v: HTMLVideoElement | null, force = false) {
    if (!v || !Number.isFinite(v.duration) || v.seeking) return;
    if (force || Math.abs((snapshot().lessons[id]?.position ?? 0) - v.currentTime) >= 1)
      recordLesson(id, { position: v.currentTime });
  }
  useEffect(() => {
    const video = ref.current;
    const flush = () => remember(video, true);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
    };
  }, [id]);
  return (
    <>
      <video
        className="lesson-video"
        controls
        playsInline
        ref={ref}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const t = snapshot().lessons[id]?.position;
          if (t && t < e.currentTarget.duration) e.currentTarget.currentTime = t;
        }}
        onTimeUpdate={(e) => remember(e.currentTarget)}
        onSeeked={(e) => remember(e.currentTarget, true)}
        onPause={(e) => remember(e.currentTarget, true)}
        onEnded={() => recordLesson(id, { done: true })}
        onError={() => setError(true)}
      />
      {error && <p role="alert">Видео недоступно. Проверьте подключение и формат MP4.</p>}
    </>
  );
}
export default function Reader({ material: m }: { material: Material }) {
  const media = resource(m.url);
  const entries = useLibrary();
  const offline = entries.some((f) => f.id === m.id && f.url === m.url);
  const [src, setSrc] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const lesson = useProfile().lessons[m.id];
  useEffect(() => {
    let active = true;
    let object = '';
    cachedFile(m.id, m.url)
      .catch(() => undefined)
      .then((blob) => {
        if (active) setSrc(blob ? (object = URL.createObjectURL(blob)) : m.url);
      });
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [m.id, m.url]);
  if (!media) return null;
  async function toggle() {
    setBusy(true);
    setMessage('');
    try {
      if (offline) await removeFile(m.id);
      else await storeFile(m);
    } catch {
      setMessage('Не удалось изменить загрузку. Проверьте место, сеть и разрешения источника.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="lesson">
      {src &&
        (media.kind === 'pdf' ? (
          <Suspense fallback="Открываем PDF…">
            <Pdf id={m.id} url={src} />
          </Suspense>
        ) : media.kind === 'mp4' ? (
          <Video id={m.id} url={src} />
        ) : (
          <Embed media={media} id={m.id} />
        ))}
      <div className="study-tools">
        {m.download && (
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={toggle}>
            {busy ? 'Подождите…' : offline ? 'Удалить загрузку' : 'Скачать для офлайна'}
          </button>
        )}
        <small>
          {offline ? 'Доступно офлайн' : 'Нужна сеть'} ·{' '}
          {media.kind === 'pdf' ? 'Стр. ' + (lesson?.position || 1) : Math.floor(lesson?.position ?? 0) + ' с'}
        </small>
      </div>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
