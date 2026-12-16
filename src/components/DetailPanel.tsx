import { BY_ID } from '../data/catalog';
import { Connections } from './Connections';
import { useProfile } from '../lib/profile';
const SidePractice = lazy(() => import('./Practice'));
import archiveYears from '../data/archive-years.json';
import { lazy, Suspense } from 'react';
import { CoursePreview } from './CoursePreview';
import { previewUrl, resource } from '../lib/media';
import { ACCESS_BY_ID } from '../data/taxonomy';
const Reader = lazy(() => import('./Reader'));
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Material, TrackItem } from '../types';
import { FORMAT_BY_ID, GRADE_BY_ID, LEVEL_BY_ID, SUBJECT_BY_ID } from '../data/taxonomy';
import { formatDate, hostOf } from '../lib/format';
import { useCopy } from '../lib/storage';

interface Props {
  material: Material;
  trackItem?: TrackItem;
  onLesson: (m: Material) => void;
  onClose: () => void;
  onToggleTrack: (id: string) => void;
  onSetStatus: (id: string, status: TrackItem['status']) => void;
  onSetNote: (id: string, note: string) => void;
}

const STATUSES: { id: TrackItem['status']; label: string }[] = [
  { id: 'planned', label: 'В планах' },
  { id: 'active', label: 'В работе' },
  { id: 'done', label: 'Пройдено' },
];

export function DetailPanel({
  material,
  trackItem,
  onLesson,
  onClose,
  onToggleTrack,
  onSetStatus,
  onSetNote,
}: Props) {
  const { prefs } = useProfile();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, copy] = useCopy();
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const years = (archiveYears as Record<string, number[]>)[material.id] ?? [];
  const personal = material.id.startsWith('personal-');
  const subject = SUBJECT_BY_ID[material.subject];
  const level = LEVEL_BY_ID[material.level];

  // Шторка уезжает за 150 мс и только потом снимается с экрана.
  const close = useCallback(() => {
    if (closeTimer.current !== null) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, 150);
  }, [onClose]);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    // Запоминаем кнопку, которая открыла панель, и возвращаем на неё фокус при закрытии:
    // иначе после Escape клавиатура остаётся «в никуда».
    const opener = document.activeElement as HTMLElement | null;
    document.body.classList.add('is-locked');
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab' && panelRef.current) {
        const nodes = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        );
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('is-locked');
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [close]);

  return (
    <>
      <div className={`overlay${closing ? ' is-closing' : ''}`} onClick={close} aria-hidden="true" />
      <aside
        className={`drawer${material.clips || resource(material.url) || previewUrl(material.url) ? ' is-reader' : ''}${closing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="material-title"
        ref={panelRef}
      >
        <div className="drawer-head">
          <span className="badge accent">{FORMAT_BY_ID[material.formats[0]]?.short}</span>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            onClick={close}
            aria-label="Закрыть карточку"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <h2 id="material-title">{material.title}</h2>
          <p className="drawer-org">
            {material.org} ·{' '}
            <a href={material.url} target="_blank" rel="noopener noreferrer">
              {hostOf(material.url)}
            </a>
          </p>

          <CoursePreview key={material.url} url={material.url} />
          {(material.clips || resource(material.url)) && (
            <Suspense fallback="Открываем урок…">
              <div className={prefs.split ? 'lesson-split' : ''}>
                <Reader material={material} open={onLesson} />
                {prefs.split && (
                  <SidePractice
                    open={(id) => {
                      const target = BY_ID.get(id);
                      if (target) onLesson(target);
                    }}
                  />
                )}
              </div>
            </Suspense>
          )}
          {!personal && (
            <>
              <div className="card-badges">
                <span className="badge accent">{subject?.label}</span>
                <span className="badge plain">{level.short}</span>
                <span className="badge plain">{material.scope === 'ru' ? 'Россия' : 'Мир'}</span>
                <span className="badge plain">{material.lang === 'ru' ? 'Русский' : 'English'}</span>
              </div>

              {material.status && (
                <div className="detail-note">
                  <span>{material.status}</span>
                </div>
              )}

              <div className="detail-section">
                <h3>Описание</h3>
                <p>{material.desc}</p>
                <Connections material={material} open={onLesson} />
                {years.length > 0 && (
                  <div className="study-tools">
                    <strong>Архив по годам · Олимпиада.ру</strong>
                    {years.map((year) => (
                      <a
                        key={year}
                        href={material.url.replace(/\/$/, '') + '/' + year}
                        className="chip"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {year}
                      </a>
                    ))}
                  </div>
                )}
                {material.rating && (
                  <p>
                    Оценка {material.rating} из 10 взята из каталога. При сортировке она даёт{' '}
                    {Math.round(material.rating * 30) / 10} балла. Учитываются также популярность, выбор
                    редакции и статус олимпиады.
                  </p>
                )}
                <a
                  className="btn-link"
                  href={
                    'https://github.com/hidsp/olymp-radar-pro-github/issues/new?title=' +
                    encodeURIComponent('Ошибка в материале ' + material.id)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Сообщить об ошибке
                </a>
              </div>

              <div className="detail-section">
                <h3>Параметры</h3>
                <p>
                  {ACCESS_BY_ID[material.access ?? 'free'].label} ·{' '}
                  {material.license || 'Лицензия не указана. Условия использования определяет источник.'}
                </p>
                <dl className="meta-list">
                  <div className="meta-item">
                    <dt>Классы</dt>
                    <dd>{material.grades.map((g) => GRADE_BY_ID[g]?.short ?? g).join(', ')}</dd>
                  </div>
                  <div className="meta-item">
                    <dt>Уровень</dt>
                    <dd>{level.label}</dd>
                  </div>
                  <div className="meta-item">
                    <dt>Форматы</dt>
                    <dd>{material.formats.map((f) => FORMAT_BY_ID[f]?.short ?? f).join(', ')}</dd>
                  </div>
                  <div className="meta-item">
                    <dt>Источник</dt>
                    <dd>{hostOf(material.url)}</dd>
                  </div>
                </dl>
              </div>

              <div className="detail-section">
                <h3>Добавить к подготовке</h3>
                <div className="drawer-actions" style={{ marginTop: 0 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onToggleTrack(material.id)}
                  >
                    {trackItem ? 'В треке' : 'Добавить в трек'}
                  </button>
                  <a
                    className="btn btn-secondary"
                    href={material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    На сайт <ArrowUpRight size={16} />
                  </a>
                </div>
                {trackItem && (
                  <>
                    <div className="status-row" style={{ marginTop: 12 }}>
                      {STATUSES.map((status) => (
                        <button
                          key={status.id}
                          type="button"
                          className="status-btn"
                          aria-pressed={trackItem.status === status.id}
                          onClick={() => onSetStatus(material.id, status.id)}
                        >
                          {status.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="note-area"
                      placeholder="Заметка: что решить, что повторить, где застрял"
                      value={trackItem.note}
                      onChange={(event) => onSetNote(material.id, event.target.value)}
                      aria-label="Заметка о материале"
                    />
                  </>
                )}
              </div>
            </>
          )}
          <div className="detail-section" style={{ paddingBottom: 0 }}>
            <h3>Ссылка</h3>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <a
                className="mini-link"
                href={material.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ flex: 1 }}
              >
                {material.url}
              </a>
              <button
                type="button"
                className="ghost-icon"
                aria-label="Скопировать ссылку"
                onClick={() => copy(material.url)}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 10 }}>
              {material.checkedAt
                ? 'Последняя проверка · ' + formatDate(material.checkedAt)
                : 'Дата проверки неизвестна'}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
