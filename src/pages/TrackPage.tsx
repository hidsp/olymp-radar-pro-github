import { Trash2 } from 'lucide-react';
import { BY_ID } from '../data/catalog';
import { plural } from '../lib/format';
import { MaterialCard } from '../components/MaterialCard';
import type { TrackMap } from '../App';
import type { TrackItem } from '../types';

interface Props {
  track: TrackMap;
  onOpenMaterial: (id: string) => void;
  onToggleTrack: (id: string) => void;
  onSetStatus: (id: string, status: TrackItem['status']) => void;
  onSetNote: (id: string, note: string) => void;
  onNavigate: (page: 'catalog' | 'plan') => void;
}

const STATUSES: { id: TrackItem['status']; label: string }[] = [
  { id: 'planned', label: 'В планах' },
  { id: 'active', label: 'В работе' },
  { id: 'done', label: 'Пройдено' },
];

export function TrackPage({ track, onOpenMaterial, onToggleTrack, onSetStatus, onSetNote, onNavigate }: Props) {
  const items = Object.values(track)
    .map((item) => ({ item, material: BY_ID.get(item.id) }))
    .filter((entry): entry is { item: TrackItem; material: NonNullable<ReturnType<typeof BY_ID.get>> } => Boolean(entry.material));

  const done = items.filter((entry) => entry.item.status === 'done').length;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;

  const exportTrack = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), items: Object.values(track) }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `olymp-radar-track-${new Date().toISOString().slice(0, 10)}.json`;
    // Без вставки в DOM и без задержки Firefox и Safari отменяют скачивание.
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  };

  return (
    <div className="container">
      <div className="page-head">
        <h1>Мой трек подготовки</h1>
        <p>
          {items.length
            ? `${items.length} ${plural(items.length, 'материал', 'материала', 'материалов')} в треке, пройдено ${done}. Данные хранятся в вашем браузере.`
            : 'Отметьте материалы в каталоге кнопкой «В трек». Они появятся здесь со статусами и заметками.'}
        </p>
      </div>

      {items.length > 0 && (
        <div className="track-progress">
          <div
            className="progress-bar"
            role="progressbar"
            aria-label="Прогресс подготовки"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-caption">
            <span>{progress}% пройдено</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportTrack}>
              Экспорт JSON
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty">
          <b>Трек пока пуст</b>
          <p>Начните с каталога или соберите персональный план. Материалы добавляются в трек кнопкой «В трек».</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('catalog')}>
              Открыть каталог
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('plan')}>
              Собрать план
            </button>
          </div>
        </div>
      ) : (
        <div className="track-list">
          {items.map(({ item, material }) => (
            <div key={material.id} className={`track-row status-${item.status}`}>
              <div className="track-main">
                <button type="button" className="track-title" onClick={() => onOpenMaterial(material.id)}>
                  {material.title}
                </button>
                <span className="track-meta">
                  {material.org} · {item.status === 'done' ? 'пройдено' : item.status === 'active' ? 'в работе' : 'в планах'}
                </span>
                {item.note && <p className="track-note">{item.note}</p>}
                <input
                  className="track-note-input"
                  placeholder="Заметка: что практиковать, к какому этапу…"
                  value={item.note}
                  onChange={(event) => onSetNote(material.id, event.target.value)}
                  aria-label={`Заметка к материалу «${material.title}»`}
                />
              </div>
              <div className="track-actions">
                <div className="week-pills">
                  {STATUSES.map((status) => (
                    <button
                      key={status.id}
                      type="button"
                      className={`pill ${item.status === status.id ? 'active' : ''}`}
                      onClick={() => onSetStatus(material.id, status.id)}
                      aria-pressed={item.status === status.id}
                    >
                      {status.label}
                    </button>
                  ))}
                </div>
                <button type="button" className="icon-btn" onClick={() => onToggleTrack(material.id)} aria-label={`Убрать «${material.title}» из трека`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section">
        <div className="section-head">
          <h2>Материалы трека</h2>
        </div>
        {items.length > 0 && (
          <div className="card-grid">
            {items.map(({ material }) => (
              <MaterialCard key={material.id} material={material} tracked={Boolean(track[material.id])} onOpen={onOpenMaterial} onToggleTrack={onToggleTrack} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
