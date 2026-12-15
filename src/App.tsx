import { useDiagnostics } from './components/Diagnostics';
import { LocalModel } from './components/LocalModel';
import { TutorSettings } from './components/Tutor';
import { useReminders } from './components/Season';
import { useClock } from './components/Dashboard';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { AiSettings, FormatId, GradeId, LevelId, Material, SubjectId, TrackItem } from './types';
import { BY_ID, CATALOG } from './data/catalog';
import { usePersistentState } from './lib/storage';
import { CATALOG_EVENT } from './lib/live';
import { buildPlan } from './lib/plan';
import { parseAiSettings } from './lib/validate';
import { visit, useProfile, setTrack, setPlan, setTheme } from './lib/profile';
import { Header } from './components/Header';
import type { Page } from './components/Header';
import { Footer } from './components/Footer';
const DetailPanel = lazy(() => import('./components/DetailPanel').then((m) => ({ default: m.DetailPanel })));
import { Assistant } from './components/Assistant';
import { HomePage } from './pages/HomePage';
const CatalogPage = lazy(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const TrackPage = lazy(() => import('./pages/TrackPage').then((m) => ({ default: m.TrackPage })));
const PlanPage = lazy(() => import('./pages/PlanPage').then((m) => ({ default: m.PlanPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));

export type TrackMap = Record<string, TrackItem>;

export interface CatalogPreset {
  subject?: string;
  format?: FormatId;
  query?: string;
}

// Бесплатный OpenAI-совместимый шлюз без ключа и регистрации. Работает из РФ, CORS открыт.
// По умолчанию внешняя модель выключена: запрос уходит в интернет только с согласия пользователя.
const DEFAULT_AI: AiSettings = {
  baseUrl: 'https://text.pollinations.ai/openai',
  model: 'openai',
  apiKey: '',
  enabled: false,
};

const PAGES: Page[] = ['home', 'catalog', 'track', 'plan', 'about'];

const TITLES: Record<Page, string> = {
  home: 'OlympRadar Pro — олимпиадный навигатор',
  catalog: 'Каталог материалов — OlympRadar Pro',
  track: 'Мой трек подготовки — OlympRadar Pro',
  plan: 'План подготовки — OlympRadar Pro',
  about: 'О проекте — OlympRadar Pro',
};

const AI_MIGRATION_KEY = 'orp-ai-migrated';

const hashFor = (page: Page) => (page === 'home' ? '#/' : `#/${page}`);

const pageFromHash = (): Page => {
  const raw = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  // Якорь раздела внутри каталога (#open-sources) после F5 остаётся каталогом, а не главной.
  if (raw === 'open-sources') return 'catalog';
  return (PAGES as string[]).includes(raw) ? (raw as Page) : 'home';
};

// Разовая миграция: у старых посетителей в localStorage могли остаться пустые настройки модели.
// Флаг не даёт повторять её при каждой загрузке и возвращать адрес тому, кто отключил модель.
const parseAiState = (value: unknown): AiSettings => {
  const settings = parseAiSettings(value, DEFAULT_AI);
  if (!settings.enabled) return settings;
  try {
    if (localStorage.getItem(AI_MIGRATION_KEY) === '1') return settings;
    localStorage.setItem(AI_MIGRATION_KEY, '1');
  } catch {
    return settings;
  }
  if (settings.baseUrl.trim() && settings.model.trim()) return settings;
  return {
    ...settings,
    baseUrl: settings.baseUrl.trim() || DEFAULT_AI.baseUrl,
    model: settings.model.trim() || DEFAULT_AI.model,
  };
};

export default function App() {
  useReminders(CATALOG);
  useDiagnostics();
  const [page, setPage] = useState<Page>(() => pageFromHash());
  const { theme, track, plan, prefs } = useProfile();
  const [writeError, setWriteError] = useState(false);
  useEffect(() => {
    const warn = () => setWriteError(true);
    window.addEventListener('orp-write-error', warn);
    return () => window.removeEventListener('orp-write-error', warn);
  }, []);
  const [ai, setAi] = usePersistentState<AiSettings>('orp-ai', DEFAULT_AI, parseAiState);
  const [preset, setPreset] = useState<CatalogPreset>({});
  const [detail, setDetail] = useState<Material | null>(null);
  useClock(Boolean(detail) || page === 'plan' || page === 'track');
  useEffect(() => {
    if (detail && !detail.id.startsWith('personal-')) visit(detail.id);
  }, [detail]);
  const closeDetail = useCallback(() => setDetail(null), []);
  const [catalogVersion, setCatalogVersion] = useState(0);

  // Живая база приходит после первой отрисовки: счётчики и списки пересчитываются по событию.
  useEffect(() => {
    const onCatalogUpdate = () => setCatalogVersion((v) => v + 1);
    window.addEventListener(CATALOG_EVENT, onCatalogUpdate);
    return () => window.removeEventListener(CATALOG_EVENT, onCatalogUpdate);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.paper = prefs.paper;
    document.documentElement.style.fontSize = prefs.size + '%';
    document.body.classList.toggle('focus-mode', prefs.focus);
  }, [theme, prefs]);

  useEffect(() => {
    document.title = TITLES[page];
  }, [page]);

  // Адрес страницы: F5, «назад/вперёд» и ссылка на раздел ведут в тот же раздел.
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash;
      if (hash && !hash.startsWith('#/')) return; // якорь внутри страницы раздел не меняет
      setPage(pageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: Page) => {
    setPage(next);
    const hash = hashFor(next);
    if (window.location.hash !== hash) window.location.hash = hash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Переход из шапки и подвала открывает каталог без старых фильтров.
  const goPage = useCallback(
    (next: Page) => {
      if (next === 'catalog') setPreset({});
      navigate(next);
    },
    [navigate],
  );

  const openCatalog = useCallback(
    (next: CatalogPreset) => {
      setPreset(next);
      navigate('catalog');
    },
    [navigate],
  );

  useEffect(() => {
    function search(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDetail(null);
        goPage('catalog');
        requestAnimationFrame(() => document.getElementById('catalog-query')?.focus());
      }
    }
    window.addEventListener('keydown', search);
    return () => window.removeEventListener('keydown', search);
  }, [goPage]);
  const openMaterial = useCallback((id: string) => {
    const material = BY_ID.get(id);
    if (material) setDetail(material);
  }, []);

  // Ассистент собирает план теми же средствами, что и страница «План», и сохраняет его сразу.
  const applyAssistantPlan = useCallback(
    (params: { subject: SubjectId; grade: GradeId; level: LevelId; weeks: number; hours: number }) => {
      setPlan(buildPlan(params, CATALOG));
    },
    [setPlan],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  const toggleTrack = useCallback(
    (id: string) => {
      setTrack((prev) => {
        if (prev[id]) {
          const next = { ...prev };
          delete next[id];
          return next;
        }
        return { ...prev, [id]: { id, status: 'planned', note: '', addedAt: new Date().toISOString() } };
      });
    },
    [setTrack],
  );

  const setStatus = useCallback(
    (id: string, status: TrackItem['status']) => {
      setTrack((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], status } } : prev));
    },
    [setTrack],
  );

  const setNote = useCallback(
    (id: string, note: string) => {
      setTrack((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], note } } : prev));
    },
    [setTrack],
  );

  // В треке могли остаться id материалов, которых уже нет в базе: в шапке считаем только живые.
  const trackCount = useMemo(
    () => Object.keys(track).filter((id) => BY_ID.has(id)).length,
    [track, catalogVersion],
  );

  return (
    <TutorSettings.Provider value={ai}>
      <a className="skip-link" href="#content">
        К содержимому
      </a>
      <Header page={page} theme={theme} trackCount={trackCount} onNavigate={goPage} onToggleTheme={toggleTheme} />
      <main id="content">
        {writeError && <p role="alert">Хранилище недоступно. Экспортируйте прогресс до закрытия страницы.</p>}
        {page === 'home' && (
          <HomePage
            onNavigate={navigate}
            onOpenCatalog={openCatalog}
            onOpenMaterial={openMaterial}
            onToggleTrack={toggleTrack}
            track={track}
            ai={ai}
            onSetAi={setAi}
          />
        )}
        <Suspense fallback={<p className="container" role="status">Открываем раздел…</p>}>
        {page === 'catalog' && (
          <CatalogPage
            preset={preset}
            track={track}
            ai={ai}
            onSetAi={setAi}
            onOpenMaterial={openMaterial}
            onToggleTrack={toggleTrack}
            onNavigate={navigate}
          />
        )}
        {page === 'track' && (
          <TrackPage
            onLesson={setDetail}
            track={track}
            onOpenMaterial={openMaterial}
            onToggleTrack={toggleTrack}
            onSetStatus={setStatus}
            onSetNote={setNote}
            onNavigate={navigate}
          />
        )}
        {page === 'plan' && (
          <PlanPage
            key={plan?.subject ?? 'new'}
            plan={plan}
            onSetPlan={setPlan}
            ai={ai}
            onSetAi={setAi}
            onOpenCatalog={openCatalog}
          />
        )}
        {page === 'about' && <AboutPage />}
        </Suspense>
      </main>
      {page === 'track' && (
        <section className="container desk">
          <LocalModel ai={ai} set={setAi} />
        </section>
      )}
      <Footer onNavigate={goPage} />
      <nav className="phone-nav" aria-label="Быстрые переходы">
        {(['home', 'catalog', 'plan', 'track'] as const).map((id, i) => (
          <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => goPage(id)}>
            {['Главная', 'Каталог', 'Маршрут', 'Мой трек'][i]}
          </button>
        ))}
      </nav>
      <Assistant
        track={track}
        hasPlan={Boolean(plan)}
        onOpenMaterial={openMaterial}
        onOpenCatalog={openCatalog}
        onNavigate={navigate}
        onBuildPlan={applyAssistantPlan}
      />
      {detail && (
        <Suspense fallback={<p role="status">Открываем материал…</p>}>
        <DetailPanel
          key={detail.id}
          material={detail}
          trackItem={track[detail.id]}
          onClose={closeDetail}
          onLesson={setDetail}
          onToggleTrack={toggleTrack}
          onSetStatus={setStatus}
          onSetNote={setNote}
        />
        </Suspense>
      )}
    </TutorSettings.Provider>
  );
}
