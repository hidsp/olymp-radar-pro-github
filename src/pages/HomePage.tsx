import { useState } from 'react';
import { CATALOG, ACTIVE_OLYMPIADS, SUBJECT_COUNTS, META } from '../data/catalog';
import { FORMATS, SUBJECT_BY_ID } from '../data/taxonomy';
import { plural } from '../lib/format';
import { askAi } from '../lib/fallback';
import type { AiPick } from '../lib/fallback';
import { MaterialCard } from '../components/MaterialCard';
import type { Page } from '../components/Header';
import type { CatalogPreset, TrackMap } from '../App';
import type { AiSettings, FormatId, SubjectId } from '../types';

interface Props {
  onNavigate: (page: Page) => void;
  onOpenCatalog: (preset: CatalogPreset) => void;
  onOpenMaterial: (id: string) => void;
  onToggleTrack: (id: string) => void;
  track: TrackMap;
  ai: AiSettings;
  onSetAi: (settings: AiSettings) => void;
}

const TOP_SUBJECTS: SubjectId[] = [
  'math',
  'physics',
  'informatics',
  'economics',
  'chemistry',
  'biology',
  'astronomy',
  'ai',
];
const AI_EXAMPLES = [
  'бесплатные курсы по физике',
  'архив задач по информатике',
  'олимпиады по экономике для 10 класса',
];

export function HomePage({
  onNavigate,
  onOpenCatalog,
  onOpenMaterial,
  onToggleTrack,
  track,
  ai,
  onSetAi,
}: Props) {
  const [query, setQuery] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPicks, setAiPicks] = useState<AiPick[]>([]);
  const [showAiSettings, setShowAiSettings] = useState(false);

  const openArchives = CATALOG.filter((m) => m.formats.includes('open-archives')).slice(0, 3);
  const olympiads = ACTIVE_OLYMPIADS.slice(0, 3);
  const checkedAt = META.checkedAt.split('-').reverse().join('.');
  const aiReady = ai.enabled && Boolean(ai.baseUrl.trim() && ai.model.trim());

  const submit = () => onOpenCatalog(query.trim() ? { query: query.trim() } : {});

  const runAi = async () => {
    const request = aiQuery.trim();
    if (!request) {
      setAiError('Опишите задачу: предмет, класс и что нужно найти.');
      return;
    }
    setAiBusy(true);
    setAiError('');
    try {
      const found = await askAi(ai, request, 'all', 'all');
      setAiPicks(found);
      if (!found.length) setAiError('Нет совпадений. Попробуйте другое название или предмет.');
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Не удалось получить ответ от модели.');
      setAiPicks([]);
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>Каталог, план и личный трек олимпиадной подготовки</h1>
            <p className="hero-lead">
              Поиск по базе и открытым источникам, персональный план и трек прогресса. Каталог, план и трек
              работают офлайн после первой загрузки, без регистрации и VPN.
            </p>
            <form
              className="hero-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <label className="search-label" htmlFor="hero-query">
                Поиск по базе
              </label>
              <div className="search-line">
                <input
                  id="hero-query"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Например: физика, всеросс, Сириус, контесты…"
                />
                <button type="submit" className="btn-search">
                  Искать
                </button>
              </div>
            </form>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => onOpenCatalog({})}>
                Открыть каталог
              </button>
              <button type="button" className="btn-link" onClick={() => onNavigate('plan')}>
                Собрать маршрут подготовки
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => onNavigate('track')}>
                Уроки и задачи
              </button>
            </div>
          </div>

          <aside className="base-panel" aria-label="Паспорт базы">
            <div className="base-panel-head">
              <span>Паспорт базы · 2026/27</span>
              <span className="base-panel-date">{checkedAt}</span>
            </div>
            <p className="base-total">
              <b>{CATALOG.length}</b>
              <span>{plural(CATALOG.length, 'материал', 'материала', 'материалов')}</span>
            </p>
            <dl className="base-stats">
              <div>
                <dt>Курсы</dt>
                <dd>{CATALOG.filter((m) => m.formats.includes('courses')).length}</dd>
              </div>
              <div>
                <dt>Олимпиады</dt>
                <dd>{CATALOG.filter((m) => m.formats.includes('olympiads')).length}</dd>
              </div>
              <div>
                <dt>Предметы</dt>
                <dd>{Object.keys(SUBJECT_COUNTS).length}</dd>
              </div>
              <div>
                <dt>Форматы</dt>
                <dd>{FORMATS.length}</dd>
              </div>
              <div>
                <dt>Идут сейчас</dt>
                <dd>{ACTIVE_OLYMPIADS.length}</dd>
              </div>
              <div>
                <dt>Мировые базы</dt>
                <dd>{META.sources.world}</dd>
              </div>
            </dl>
            <p className="base-foot">
              Живые записи добавляются скриптом, остальные проверены вручную ·{' '}
              {META.checkedAt.split('-').reverse().join('.')}
            </p>
          </aside>
        </div>
      </section>

      <section className="section container" id="ai-search">
        <div className="section-head">
          <h2>ИИ-поиск</h2>
        </div>
        <div className="ai-home">
          <p>
            Ищем в каталоге на устройстве. По желанию подключите внешнюю модель для сортировки результатов.
            Она получит запрос и названия подходящих материалов.
          </p>
          <form
            className="ai-search-form"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              void runAi();
            }}
          >
            <label className="search-label" htmlFor="ai-query">
              Запрос к модели
            </label>
            <div className="search-line">
              <input
                id="ai-query"
                value={aiQuery}
                onChange={(event) => setAiQuery(event.target.value)}
                placeholder="Например: бесплатные курсы по физике для 9 класса…"
              />
              <button type="submit" className="btn-search" disabled={aiBusy}>
                {aiBusy ? 'Ищем…' : 'Подобрать'}
              </button>
            </div>
          </form>
          <div className="chips ai-examples">
            {AI_EXAMPLES.map((example) => (
              <button key={example} type="button" className="chip" onClick={() => setAiQuery(example)}>
                {example}
              </button>
            ))}
          </div>

          {(!aiReady || showAiSettings) && (
            <div className="ai-home-settings">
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
            </div>
          )}
          {aiReady && !showAiSettings && (
            <button
              type="button"
              className="btn-link ai-settings-toggle"
              onClick={() => setShowAiSettings(true)}
            >
              Изменить настройки модели
            </button>
          )}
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
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Популярные предметы</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenCatalog({})}>
            Весь каталог
          </button>
        </div>
        <div className="subject-grid">
          {TOP_SUBJECTS.map((id) => {
            const def = SUBJECT_BY_ID[id];
            return (
              <button
                key={id}
                type="button"
                className="subject-tile"
                onClick={() => onOpenCatalog({ subject: id })}
              >
                <span className="abbr">{def.short}</span>
                <span className="name">{def.label}</span>
                <span className="cnt">{SUBJECT_COUNTS[id] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Как готовиться: форматы</h2>
        </div>
        <div className="chips">
          {FORMATS.map((format) => (
            <button
              key={format.id}
              type="button"
              className="chip"
              onClick={() => onOpenCatalog({ format: format.id as FormatId })}
            >
              {format.label}
            </button>
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Открытые архивы онлайн-школ</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenCatalog({ format: 'open-archives' })}
          >
            Все архивы
          </button>
        </div>
        <div className="card-grid">
          {openArchives.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              tracked={Boolean(track[material.id])}
              onOpen={onOpenMaterial}
              onToggleTrack={onToggleTrack}
            />
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Действующие олимпиады сезона</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenCatalog({ format: 'olympiads' })}
          >
            Все олимпиады
          </button>
        </div>
        <div className="card-grid">
          {olympiads.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              tracked={Boolean(track[material.id])}
              onOpen={onOpenMaterial}
              onToggleTrack={onToggleTrack}
            />
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Почему OlympRadar Pro</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('about')}>
            О проекте
          </button>
        </div>
        <ul className="principle-list">
          <li className="principle">
            <b>Указаны источники.</b> Каждая карточка ведёт на официальный сайт: olimpiada.ru, Сириус, МЦНМО,
            ВШЭ, МФТИ, AoPS, USACO Guide и другие.
          </li>
          <li className="principle">
            <b>Доступ без сети.</b> Шрифты и интерфейс сохраняются в браузере. Внешним платформам может
            потребоваться интернет или VPN.
          </li>
          <li className="principle">
            <b>Личные данные остаются у вас.</b> «Мой трек» и заметки хранятся в localStorage устройства,
            экспорт в один клик в JSON.
          </li>
        </ul>
      </section>
    </>
  );
}
