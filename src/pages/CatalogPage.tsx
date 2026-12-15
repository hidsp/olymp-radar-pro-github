import { Compare } from '../components/Compare';
import { Season } from '../components/Season';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG, META, SUBJECT_COUNTS } from '../data/catalog';
import { FILTER_GRADES, FORMATS, LEVELS, SUBJECTS } from '../data/taxonomy';
import { applyFilters } from '../lib/search';
import { CATALOG_EVENT } from '../lib/live';
import { askAi, buildSearchLinks, findSimilar } from '../lib/fallback';
import { MaterialCard } from '../components/MaterialCard';
import type { CatalogPreset, TrackMap } from '../App';
import type { AiSettings, FormatId, GradeId, LevelId, SubjectId } from '../types';

interface Props {
  preset: CatalogPreset;
  track: TrackMap;
  ai: AiSettings;
  onSetAi: (settings: AiSettings) => void;
  onOpenMaterial: (id: string) => void;
  onToggleTrack: (id: string) => void;
  onNavigate: (page: 'plan') => void;
}

const PAGE_SIZE = 30;

export function CatalogPage({ preset, track, ai, onSetAi, onOpenMaterial, onToggleTrack, onNavigate }: Props) {
  const [subject, setSubject] = useState<SubjectId | 'all'>('all');
  const [grade, setGrade] = useState<GradeId | 'all'>('all');
  const [level, setLevel] = useState<LevelId | 'all'>('all');
  const [format, setFormat] = useState<FormatId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [direct, setDirect] = useState(false);
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<'recommended' | 'az' | 'level'>('recommended');
  const [page, setPage] = useState(0);
  const [catalogVersion, setCatalogVersion] = useState(0);

  // Живой каталог доливается после загрузки страницы: подписка заставляет
  // список, счётчики форматов и шапку пересчитаться на свежих данных.
  useEffect(() => {
    const onCatalogUpdate = () => setCatalogVersion((v) => v + 1);
    window.addEventListener(CATALOG_EVENT, onCatalogUpdate);
    return () => window.removeEventListener(CATALOG_EVENT, onCatalogUpdate);
  }, []);

  // Переход в каталог из шапки приносит пустой preset и должен сбрасывать все фильтры,
  // а не оставлять класс и уровень от прошлого захода.
  useEffect(() => {
    setSubject((preset.subject as SubjectId | undefined) ?? 'all');
    setFormat(preset.format ?? 'all');
    setQuery(preset.query ?? '');
    setGrade('all');
    setLevel('all');
    setDirect(false);
    setTopic('');
    setRegion('');
    setSort('recommended');
    setPage(0);
  }, [preset]);

  const filtered = useMemo(
    () =>
      applyFilters(
        CATALOG.filter(
          (m) =>
            (!topic || m.tags.includes(topic)) &&
            (!direct || m.noVpn === true) &&
            (!region ||
              [m.title, m.desc, m.org, ...m.tags].join(' ').toLowerCase().includes(region.toLowerCase())),
        ),
        { subject, grade, level, format, query, sort, page: 0 },
      ),
    [subject, grade, level, format, query, sort, catalogVersion, region, direct, topic],
  );

  useEffect(() => setTopic(''), [subject]);
  const formatCounts = useMemo(() => {
    void catalogVersion;
    return FORMATS.reduce(
      (acc, f) => {
        acc[f.id] = CATALOG.filter((m) => m.formats.includes(f.id)).length;
        return acc;
      },
      {} as Record<FormatId, number>,
    );
  }, [catalogVersion]);

  const visible = filtered.slice(0, (page + 1) * PAGE_SIZE);
  const hasMore = filtered.length > visible.length;
  const dirty =
    !!topic ||
    !!region ||
    direct ||
    subject !== 'all' ||
    grade !== 'all' ||
    level !== 'all' ||
    format !== 'all' ||
    query !== '' ||
    sort !== 'recommended';

  const thin = filtered.length < 4;
  const showSources = dirty || thin;
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPicks, setAiPicks] = useState<Awaited<ReturnType<typeof askAi>>>([]);
  const searchLinks = useMemo(() => buildSearchLinks(query, subject, format), [query, subject, format]);
  const similar = useMemo(
    () =>
      findSimilar(
        CATALOG,
        subject,
        format,
        filtered.slice(0, 3).map((m) => m.id),
      ),
    [subject, format, filtered],
  );

  const runAi = async () => {
    setAiBusy(true);
    setAiError('');
    try {
      const found = await askAi(ai, query, subject, format);
      setAiPicks(found);
      if (!found.length) setAiError('Нет совпадений. Попробуйте другое название или предмет.');
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Не удалось получить ответ от модели.');
      setAiPicks([]);
    } finally {
      setAiBusy(false);
    }
  };

  const reset = () => {
    setSubject('all');
    setGrade('all');
    setLevel('all');
    setFormat('all');
    setQuery('');
    setDirect(false);
    setTopic('');
    setRegion('');
    setSort('recommended');
    setPage(0);
  };

  const update =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(0);
    };

  return (
    <div className="container">
      <div className="page-head">
        <h1>База олимпиадной подготовки</h1>
        <div className="page-meta">
          <span>
            <b>{CATALOG.length}</b> материалов
          </span>
          <span>
            <b>{Object.keys(SUBJECT_COUNTS).length}</b> предметов
          </span>
          <span>
            <b>{FORMATS.length}</b> форматов
          </span>
          <span>проверено {META.checkedAt.split('-').reverse().join('.')}</span>
        </div>
      </div>

      <Season items={filtered} open={onOpenMaterial} />
      <Compare open={onOpenMaterial} />
      <div className="filters">
        <div className="filter-row">
          <div className="field">
            <label className="field-label" htmlFor="catalog-query">
              Поиск
            </label>
            <div className="search-field">
              <input
                id="catalog-query"
                value={query}
                onChange={(event) => update<string>(setQuery)(event.target.value)}
                placeholder="«всеросс», «эконом», «Сириус»…"
              />
              {query && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => update<string>(setQuery)('')}
                  aria-label="Очистить поиск"
                >
                  <X size={14} aria-hidden />
                </button>
              )}
            </div>
          </div>

          <label className="field">
            <span className="field-label">Предмет</span>
            <select
              className="select"
              value={subject}
              onChange={(event) => update<SubjectId | 'all'>(setSubject)(event.target.value as SubjectId | 'all')}
            >
              <option value="all">Все предметы</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({SUBJECT_COUNTS[s.id] ?? 0})
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Класс</span>
            <select
              className="select"
              value={grade}
              onChange={(event) => update<GradeId | 'all'>(setGrade)(event.target.value as GradeId | 'all')}
            >
              <option value="all">Все классы</option>
              {FILTER_GRADES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Уровень</span>
            <select
              className="select"
              value={level}
              onChange={(event) => update<LevelId | 'all'>(setLevel)(event.target.value as LevelId | 'all')}
            >
              <option value="all">Любой уровень</option>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Сортировка</span>
            <select
              className="select sort-select"
              value={sort}
              onChange={(event) =>
                update<'recommended' | 'az' | 'level'>(setSort)(
                  event.target.value as 'recommended' | 'az' | 'level',
                )
              }
            >
              <option value="recommended">Сначала рекомендуемые</option>
              <option value="az">По алфавиту</option>
              <option value="level">По уровню сложности</option>
            </select>
          </label>
        </div>

        <div className="study-tools">
          <label>
            Тема{' '}
            <select value={topic} onChange={(e) => update(setTopic)(e.target.value)}>
              <option value="">Все темы</option>
              {Array.from(
                new Set(CATALOG.filter((m) => subject === 'all' || subject === m.subject).flatMap((m) => m.tags)),
              )
                .sort()
                .map((t) => (
                  <option key={t}>{t}</option>
                ))}
            </select>
          </label>
          <input
            aria-label="Регион в описании"
            placeholder="Регион в описании"
            value={region}
            onChange={(e) => update(setRegion)(e.target.value)}
          />
          <label>
            <input type="checkbox" checked={direct} onChange={(e) => update(setDirect)(e.target.checked)} />{' '}
            Подтверждено без VPN
          </label>
        </div>
        <div className="filter-second">
          <div className="chips" role="group" aria-label="Формат подготовки">
            <button
              type="button"
              className="chip"
              aria-pressed={format === 'all'}
              onClick={() => update<FormatId | 'all'>(setFormat)('all')}
            >
              Все форматы · {CATALOG.length}
            </button>
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="chip"
                aria-pressed={format === f.id}
                title={f.hint}
                onClick={() => update<FormatId | 'all'>(setFormat)(f.id)}
              >
                {f.label} · {formatCounts[f.id] ?? 0}
              </button>
            ))}
          </div>
          <div className="filter-summary">
            <p className="result-count" role="status">
              Найдено: <b>{filtered.length}</b>
            </p>
            {dirty && (
              <button type="button" className="filter-reset btn-link" onClick={reset}>
                Сбросить фильтры
              </button>
            )}
            {showSources && (
              <a className="btn-link" href="#open-sources">
                Открытые источники ↓
              </a>
            )}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          <b>Ничего не нашлось</b>
          <p>
            Попробуйте убрать часть фильтров или поискать по синонимам: «всош» = «всеросс», «эконом» = «экономика».
          </p>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="card-grid">
          {visible.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              tracked={Boolean(track[material.id])}
              onOpen={onOpenMaterial}
              onToggleTrack={onToggleTrack}
            />
          ))}
        </div>
      )}

      {showSources && (
        <div className="section" id="open-sources">
          <div className="section-head">
            <h2>Поиск в открытых источниках</h2>
          </div>
          <p className="muted">
            Готовые запросы в поисковики по текущим фильтрам. Бесплатно, без ключей и VPN. Пригодятся, когда в базе
            мало материалов.
          </p>
          <div className="chips">
            {searchLinks.map((link) => (
              <a key={link.url} className="chip" href={link.url} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
          </div>

          {similar.length > 0 && (
            <>
              <div className="section-head" style={{ marginTop: 18 }}>
                <h2>Похожее из базы</h2>
              </div>
              <div className="card-grid">
                {similar.map((material) => (
                  <MaterialCard
                    key={material.id}
                    material={material}
                    tracked={Boolean(track[material.id])}
                    onOpen={onOpenMaterial}
                    onToggleTrack={onToggleTrack}
                  />
                ))}
              </div>
            </>
          )}

          <details className="ai-connect">
            <summary>Внешняя модель для подбора (необязательно)</summary>
            <div className="ai-settings">
              <p className="hint">
                Без подключения модели подбор работает по локальной базе. Свой OpenAI-совместимый API можно указать
                здесь. Ключ хранится только в этом браузере и уходит лишь на ваш адрес.
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={ai.enabled}
                  onChange={(event) => onSetAi({ ...ai, enabled: event.target.checked })}
                />
                <span>Использовать внешнюю модель</span>
              </label>
              <label className="field">
                <span>Адрес API (Base URL)</span>
                <input
                  value={ai.baseUrl}
                  onChange={(event) => onSetAi({ ...ai, apiKey: '', baseUrl: event.target.value })}
                  placeholder="https://…/v1"
                />
              </label>
              <div className="field-row">
                <label className="field">
                  <span>Модель</span>
                  <input
                    value={ai.model}
                    onChange={(event) => onSetAi({ ...ai, model: event.target.value })}
                    placeholder="имя модели"
                  />
                </label>
                <label className="field">
                  <span>Ключ</span>
                  <input
                    type="password"
                    autoComplete="off"
                    value={ai.apiKey}
                    onChange={(event) => onSetAi({ ...ai, apiKey: event.target.value })}
                    placeholder="если требуется"
                  />
                </label>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={runAi} disabled={aiBusy}>
                {aiBusy ? 'Запрашиваем…' : 'Получить подборку'}
              </button>
              {aiError && (
                <p className="form-error" role="alert">
                  {aiError}
                </p>
              )}
              {aiPicks.length > 0 && (
                <ul className="ai-picks">
                  {aiPicks.map((pick) => {
                    return (
                      <li key={pick.id}>
                        <button className="btn-link" onClick={() => onOpenMaterial(pick.id)}>
                          {pick.title}
                        </button>
                        <span className="muted">: {pick.why}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </details>
        </div>
      )}

      {hasMore && (
        <div className="load-more">
          <button type="button" className="btn btn-secondary" onClick={() => setPage((prev) => prev + 1)}>
            Показать ещё · осталось {filtered.length - visible.length}
          </button>
        </div>
      )}

      <div className="section">
        <div className="section-head">
          <h2>Не знаете, с чего начать?</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('plan')}>
            Собрать план подготовки
          </button>
        </div>
      </div>
    </div>
  );
}
