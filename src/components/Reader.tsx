import { Transcript } from './Transcript';
import { Tutor } from './Tutor';
import { problems } from '../data/problems';
import { lessons } from '../data/lessons';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { recordLesson, snapshot, useProfile } from '../lib/profile';
import { cachedFile, removeFile, storeFile, useLibrary } from '../lib/downloads';
import { resource, type Resource } from '../lib/media';
import type { Material } from '../types';
const Pdf = lazy(() => import('./Pdf'));
function Embed({ media, id, finish }: { media: Resource; id: string; finish: () => void }) {
  const complete = useRef(finish);
  useEffect(() => {
    complete.current = finish;
  }, [finish]);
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
    let restored = false,
      playing = false;
    const send = (data: unknown) => frame.current?.contentWindow?.postMessage(JSON.stringify(data), origin);
    function receive(e: MessageEvent) {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (!restored && media.kind === 'rutube' && data.type === 'player:ready') {
          restored = true;
          if (start) send({ type: 'player:setCurrentTime', data: { time: start } });
        }
        if (media.kind === 'youtube' && data.event === 'infoDelivery') {
          if (data.info?.playerState === 1) playing = true;
          if (playing && data.info?.playerState === 0) {
            playing = false;
            complete.current();
          }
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
function Video({ id, url, finish }: { id: string; url: string; finish: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [pipError, setPipError] = useState(false);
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
      if (video && Math.abs((snapshot().lessons[id]?.position ?? 0) - video.currentTime) < 1) flush();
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
        onEnded={finish}
        onError={() => setError(true)}
      >
        {id === 'orp-monopoly' && (
          <track kind="captions" label="Русский" srcLang="ru" src="/lessons/monopoly.vtt" />
        )}
      </video>
      {id === 'orp-monopoly' && (
        <details>
          <summary>Текст урока</summary>
          <p>
            При спросе P = 90 − Q и издержках 10Q + 100 прибыль равна 80Q − Q² − 100. Производная 80 − 2Q
            равна нулю при Q = 40. Вторая производная отрицательна, поэтому это максимум. Цена равна 50.
          </p>
        </details>
      )}
      {document.pictureInPictureEnabled && (
        <button
          className="chip"
          onClick={() => {
            void (
              document.pictureInPictureElement
                ? document.exitPictureInPicture()
                : ref.current?.requestPictureInPicture()
            )?.catch(() => setPipError(true));
          }}
        >
          Картинка в картинке
        </button>
      )}
      {pipError && <small>Откройте воспроизведение и попробуйте снова.</small>}
      <div className="study-tools">
        <label>
          Скорость{' '}
          <select
            onChange={(e) => {
              if (ref.current) ref.current.playbackRate = Number(e.target.value);
            }}
            defaultValue="1"
          >
            {[0.75, 1, 1.25, 1.5, 1.75, 2, 2.5].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">Видео недоступно. Проверьте подключение и формат MP4.</p>}
    </>
  );
}
type ReaderProps = { material: Material; open: (m: Material) => void; bundled?: boolean };
export default function Reader(props: ReaderProps) {
  return props.material.clips?.length ? (
    <Gallery key={props.material.id} {...props} />
  ) : (
    <Lesson {...props} />
  );
}
function Gallery(props: ReaderProps) {
  const m = props.material;
  const clips = m.clips!;
  const progress = useProfile().lessons;
  const key = (video: string) => m.id + ':' + video;
  const [index, select] = useState(() => {
    const ids = clips.map((c) => progress[key(c.video)]?.updatedAt || '');
    return ids.indexOf([...ids].sort().reverse()[0]);
  });
  const { video, label } = clips[index];
  const [auto, allow] = useState(true);
  const url = 'https://www.youtube.com/watch?v=' + video;
  return (
    <>
      <p>
        {clips.filter((c) => progress[key(c.video)]?.done).length} из {clips.length} пройдено ·{' '}
        <a href={url} target="_blank" rel="noopener noreferrer">
          Открыть видео ↗
        </a>
      </p>
      <select
        aria-label="Лекции курса"
        style={{ width: '100%' }}
        value={index}
        onChange={(e) => select(Number(e.target.value))}
      >
        {clips.map((c, i) => (
          <option value={i} key={c.video}>
            {progress[key(c.video)]?.done ? '✓ ' : ''}
            {c.label}
          </option>
        ))}
      </select>
      <div className="study-tools">
        <button className="chip" disabled={!index} onClick={() => select(index - 1)}>
          Назад
        </button>
        <button className="chip" disabled={index === clips.length - 1} onClick={() => select(index + 1)}>
          Дальше
        </button>
        <label>
          <input type="checkbox" checked={auto} onChange={(e) => allow(e.target.checked)} /> Автопереход
        </label>
      </div>
      <Lesson
        key={video}
        {...props}
        material={{ ...m, id: key(video), url, title: label, download: false, clips: undefined }}
        advance={() => {
          if (auto && index + 1 < clips.length) select(index + 1);
        }}
      />
    </>
  );
}
function Lesson({
  material: m,
  open,
  bundled = false,
  advance,
}: {
  advance?: () => void;
  material: Material;
  open: (m: Material) => void;
  bundled?: boolean;
}) {
  const media = resource(m.url);
  const entries = useLibrary();
  const offline = entries.some((f) => f.id === m.id && f.url === m.url);
  const [src, setSrc] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const progress = useProfile().lessons;
  const lesson = progress[m.id];
  const related = problems.find((p) => p.lesson === m.id);
  const [jump, setJump] = useState(0);
  const course = [...lessons].reverse();
  const index = course.findIndex((r) => r.id === m.id);
  const next = index >= 0 ? course[index + 1] : undefined;
  const [auto, setAuto] = useState(true);
  function finish() {
    recordLesson(m.id, { done: true });
    advance?.();
    if (next && auto) open(next);
  }
  const marks = lesson?.marks ?? [];
  function go(position: number) {
    recordLesson(m.id, { position });
    setJump((n) => n + 1);
  }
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
    } catch (e) {
      setMessage(
        e instanceof Error && e.message === 'wifi'
          ? 'Wi-Fi не подтверждён. Настройка доступна в «Моём треке».'
          : 'Не удалось изменить загрузку. Проверьте место, сеть и разрешения источника.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="lesson">
      <div key={jump}>
        {src &&
          (media.kind === 'pdf' ? (
            <Suspense fallback="Открываем PDF…">
              <Pdf id={m.id} url={src} />
            </Suspense>
          ) : media.kind === 'mp4' ? (
            <Video id={m.id} url={src} finish={finish} />
          ) : (
            <Embed key={m.id} media={media} id={m.id} finish={finish} />
          ))}
      </div>
      <div className="study-tools">
        {media.kind!=='pdf'&&<Transcript key={m.id} id={m.id} source={media.kind==='mp4'?src:''} jump={go}/>}
        {m.download && !bundled && (
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={toggle}>
            {busy ? 'Подождите…' : offline ? 'Удалить загрузку' : 'Скачать для офлайна'}
          </button>
        )}
        <small>
          {offline || bundled ? 'Доступно офлайн' : 'Нужна сеть'} ·{' '}
          {media.kind === 'pdf'
            ? 'Стр. ' + (lesson?.position || 1)
            : Math.floor(lesson?.position ?? 0) + ' с'}
        </small>
      </div>
      {message && <p role="alert">{message}</p>}
      <div className="study-tools">
        <button
          className="chip"
          disabled={marks.length >= 500}
          onClick={() => {
            const position =
              media?.kind === 'mp4'
                ? document.querySelector<HTMLVideoElement>('.lesson-video')?.currentTime
                : lesson?.position;
            recordLesson(m.id, { marks: [...new Set([...marks, position ?? 0])].sort((a, b) => a - b) });
          }}
        >
          Добавить закладку
        </button>
        {marks.map((t) => (
          <span key={t}>
            <button className="chip" onClick={() => go(t)}>
              {media.kind === 'pdf' ? 'Стр. ' + t : t.toFixed(1) + ' с'}
            </button>
            <button
              className="chip"
              aria-label={'Удалить закладку ' + t}
              onClick={() => recordLesson(m.id, { marks: marks.filter((x) => x !== t) })}
            >
              ×
            </button>
          </span>
        ))}
        <button
          className="chip"
          aria-pressed={!!lesson?.done}
          onClick={() => recordLesson(m.id, { done: !lesson?.done })}
        >
          {lesson?.done ? 'Пройдено' : 'Завершить урок'}
        </button>
      </div>
      {related && (
        <Tutor
          topic={m.title}
          body={related.formula + ' · ' + related.question}
          solution={related.solution}
        />
      )}
      <textarea
        className="note-area"
        aria-label="Конспект урока"
        maxLength={100000}
        placeholder="Конспект урока"
        value={lesson?.note ?? ''}
        onChange={(e) => recordLesson(m.id, { note: e.target.value })}
      />
      {index >= 0 && (
        <div className="study-tools">
          <strong>
            Микроэкономика · {course.filter((c) => progress[c.id]?.done).length} / {course.length}
          </strong>
          {course.map((c, i) => (
            <button className="chip" key={c.id} disabled={i === index} onClick={() => open(c)}>
              {i + 1}. {c.title} {progress[c.id]?.done ? '✓' : ''}
            </button>
          ))}
          {next && (
            <label>
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Следующий
              урок автоматически
            </label>
          )}
        </div>
      )}
    </section>
  );
}
