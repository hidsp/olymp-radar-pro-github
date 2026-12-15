import type { AiSettings, FormatId, GradeId, LevelId, Material, StudyPlan, SubjectId } from '../types';
import { CATALOG } from '../data/catalog';
import { FORMATS, LEVELS, SUBJECTS } from '../data/taxonomy';
import { buildPlan, mergeTasks } from './plan';

export interface SearchLink {
  label: string;
  url: string;
}

export interface AiPick {
  title: string;
  url: string;
  why: string;
}

const subjectLabel = (subject: SubjectId | 'all') => SUBJECTS.find((s) => s.id === subject)?.label ?? '';
const formatLabel = (format: FormatId | 'all') => FORMATS.find((f) => f.id === format)?.label ?? '';
const levelLabel = (level: LevelId) => LEVELS.find((l) => l.id === level)?.label ?? '';

function buildQuery(query: string, subject: SubjectId | 'all', format: FormatId | 'all'): string {
  const parts = [query.trim(), subjectLabel(subject), formatLabel(format), 'олимпиада подготовка бесплатно'].filter(Boolean);
  return parts.join(' ').replace(/\s+/g, ' ');
}

// Только поисковики и каталоги, стабильно доступные из РФ без VPN.
export function buildSearchLinks(query: string, subject: SubjectId | 'all', format: FormatId | 'all'): SearchLink[] {
  const catalogLinks: SearchLink[] = [
    { label: 'olimpiada.ru: расписание олимпиад', url: 'https://olimpiada.ru/activities' },
    { label: 'Сириус. Курсы: бесплатные курсы', url: 'https://edu.sirius.online/all' },
  ];
  if (!query.trim() && subject === 'all' && format === 'all') return catalogLinks;
  const q = buildQuery(query, subject, format);
  return [
    { label: `Яндекс: ${q}`, url: `https://yandex.ru/search/?text=${encodeURIComponent(q)}` },
    { label: `DuckDuckGo: ${q}`, url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
    { label: `go.mail.ru: ${q}`, url: `https://go.mail.ru/search?q=${encodeURIComponent(q)}` },
    ...catalogLinks,
  ];
}

// Ссылку от внешней модели принимаем только с http/https: javascript: и data: в разметку не попадают.
export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

// Похожие карточки из базы: совпадение по предмету, затем по формату, популярные — выше.
export function findSimilar(materials: Material[], subject: SubjectId | 'all', format: FormatId | 'all', excludeIds: string[], limit = 6): Material[] {
  const exclude = new Set(excludeIds);
  const score = (m: Material) => (m.popular ? 2 : 0) + (m.featured ? 1 : 0);
  return materials
    .filter((m) => !exclude.has(m.id))
    .map((m) => ({ m, s: (subject !== 'all' && m.subject === subject ? 4 : 0) + (format !== 'all' && m.formats.includes(format) ? 2 : 0) + score(m) }))
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.m);
}

const normalizeUrl = (value: string): string => {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
};

const normalizeTitle = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim();

const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};

const KNOWN_URLS = new Set(CATALOG.map((material) => normalizeUrl(material.url)));
const KNOWN_DOMAINS = new Set(CATALOG.map((material) => hostOf(material.url)).filter(Boolean));
const KNOWN_TITLES = [...new Set(CATALOG.map((material) => normalizeTitle(material.title)))];

const isKnown = (item: AiPick) => {
  if (KNOWN_URLS.has(normalizeUrl(item.url))) return true;
  // Совпадение домена не значит «уже в базе»: у olimpiada.ru сотни разных страниц.
  // Считаем известной только главную страницу известного домена либо совпадение названия.
  const host = hostOf(item.url);
  try {
    const path = new URL(item.url).pathname.toLowerCase().replace(/\/+$/, '');
    if (host && KNOWN_DOMAINS.has(host) && path === '') return true;
  } catch {
    // Битый адрес не отклоняем здесь — его отсечёт валидация ниже.
  }
  const title = normalizeTitle(item.title);
  if (!title) return false;
  return KNOWN_TITLES.some((known) => known.length >= 8 && (title.includes(known) || known.includes(title)));
};

// Отсекаем главные страницы и общие каталоги: пользователь просил конкретные курсы и архивы,
// а не «сайт с курсами и внутренним поиском».
const VAGUE_PATHS = new Set(['', 'courses', 'course', 'catalog', 'catalogue', 'all', 'search', 'catalog/courses', 'course-list']);
const isVagueLink = (value: string): boolean => {
  try {
    const path = new URL(value).pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
    return VAGUE_PATHS.has(path);
  } catch {
    return true;
  }
};

const CACHE_TTL = 24 * 60 * 60 * 1000;
const FREE_LIMIT_MS = 45_000;
const REQUEST_TIMEOUT_MS = 45_000;
const LAST_CALL_KEY = 'orp-ai-last-call';

const isFreeGateway = (settings: AiSettings) => settings.baseUrl.includes('pollinations.ai');

function readLastCall(): number {
  try {
    return Number(localStorage.getItem(LAST_CALL_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeLastCall() {
  try {
    localStorage.setItem(LAST_CALL_KEY, String(Date.now()));
  } catch {
    // Приватный режим — просто не запоминаем время.
  }
}

const cacheKey = (settings: AiSettings, query: string, subject: SubjectId | 'all', format: FormatId | 'all') =>
  `orp-ai-cache:${settings.baseUrl}:${settings.model}:${subject}:${format}:${query.trim().toLowerCase()}`;

// Ответ модели мог сохраниться до проверки схемы — фильтруем и при чтении кэша.
function toSafePicks(raw: unknown): AiPick[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const url = typeof item.url === 'string' ? safeHttpUrl(item.url) : null;
      return {
        title: typeof item.title === 'string' ? item.title.trim() : '',
        url: url ?? '',
        why: typeof item.why === 'string' ? item.why : '',
      };
    })
    .filter((item) => item.title && item.url);
}

function readCache(key: string): AiPick[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw) as { at?: unknown; items?: unknown };
    if (typeof data.at !== 'number' || Date.now() - data.at > CACHE_TTL) return null;
    return toSafePicks(data.items).filter((item) => !isKnown(item));
  } catch {
    return null;
  }
}

function writeCache(key: string, items: AiPick[]) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), items }));
  } catch {
    // Приватный режим или переполненное хранилище — просто не кэшируем.
  }
}

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

// Единая точка вызова модели: настройки, лимит бесплатного шлюза и таймаут действуют для всех сценариев.
async function callChat(settings: AiSettings, messages: ChatMessage[], temperature: number): Promise<string> {
  if (settings.enabled === false) {
    throw new Error('Внешняя модель отключена в настройках. Включите галочку «Использовать внешнюю модель» или соберите план офлайн.');
  }
  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new Error('Заполните Base URL и модель в настройках внешней модели.');
  }

  const free = isFreeGateway(settings);
  if (free) {
    const wait = FREE_LIMIT_MS - (Date.now() - readLastCall());
    if (wait > 0) {
      throw new Error(`Бесплатная модель отвечает раз в 45 секунд. Подождите ${Math.ceil(wait / 1000)} с или подключите свою модель.`);
    }
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${settings.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
      },
      signal: controller.signal,
      body: JSON.stringify({ model: settings.model.trim(), temperature, messages }),
    });
    if (!response.ok) {
      if (response.status === 402) {
        throw new Error('Лимит бесплатной модели: один запрос в 45 секунд. Подождите немного или подключите свою модель.');
      }
      if (response.status >= 500) {
        throw new Error('Модель сейчас перегружена. Попробуйте через минуту или подключите свою модель.');
      }
      throw new Error(`HTTP ${response.status}`);
    }
    if (free) writeLastCall();
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? '';
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'AbortError') {
      throw new Error('Модель не ответила за 45 секунд. Попробуйте ещё раз или соберите план офлайн.');
    }
    if (error instanceof TypeError) {
      throw new Error('Не удалось связаться с моделью: проверьте адрес API и интернет.');
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function parseJsonObject(content: string): Record<string, unknown> {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Модель вернула ответ без JSON. Попробуйте ещё раз.');
  try {
    const parsed = JSON.parse(content.slice(start, end + 1)) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    throw new Error('Не удалось разобрать ответ модели. Попробуйте ещё раз.');
  }
}

// Бесплатный OpenAI-совместимый шлюз (Pollinations) подключён по умолчанию: без ключа и VPN.
// Пользователь может заменить его своим эндпоинтом; ключ не хардкодится и хранится только в localStorage.
export async function askAi(settings: AiSettings, query: string, subject: SubjectId | 'all', format: FormatId | 'all'): Promise<AiPick[]> {
  if (settings.enabled === false) {
    throw new Error('Внешняя модель отключена в настройках. Включите галочку «Использовать внешнюю модель» или используйте поиск в открытых источниках.');
  }
  if (!settings.baseUrl.trim() || !settings.model.trim()) throw new Error('Заполните Base URL и модель в настройках внешней модели.');
  const key = cacheKey(settings, query, subject, format);
  const cached = readCache(key);
  if (cached && cached.length) return cached;

  const content = await callChat(
    settings,
    [
      {
        role: 'system',
        content:
          'Ты помощник по олимпиадной подготовке школьников. Верни JSON вида {"items": [{"title": string, "url": string, "why": string}]} — 3–6 реальных бесплатных публичных ресурсов по запросу. Только JSON, без пояснений. Не выдумывай URL: давай только домены, в существовании которых уверен. Давай конкретные курсы, архивы задач или страницы олимпиад, а не главные страницы сайтов и не общие каталоги с внутренним поиском. Не предлагай ресурсы, которые уже есть в каталоге проекта, — только новые.',
      },
      { role: 'user', content: `Запрос: ${buildQuery(query, subject, format)}.` },
    ],
    0.3,
  );

  const items = toSafePicks(parseJsonObject(content).items)
    .filter((item) => !isKnown(item))
    .filter((item) => !isVagueLink(item.url));
  if (!items.length) throw new Error('Модель предложила только материалы из базы или общие каталоги. Попробуйте уточнить запрос.');
  writeCache(key, items);
  return items;
}

export interface PlanRequest {
  subject: SubjectId;
  grade: GradeId;
  level: LevelId;
  weeks: number;
  hours: number;
  goal: string;
}

// План от модели проходит тот же шлюз, что и поиск: лимит, таймаут и проверка формы задач.
// Недостающие поля задачи берутся из офлайн-маршрута, поэтому страница не падает на неполном ответе.
export async function askPlan(settings: AiSettings, request: PlanRequest, catalog: Material[]): Promise<StudyPlan> {
  const base = buildPlan(
    { subject: request.subject, grade: request.grade, level: request.level, weeks: request.weeks, hours: request.hours },
    catalog,
  );
  const content = await callChat(
    settings,
    [
      {
        role: 'system',
        content:
          'Ты методист олимпиадной подготовки школьников. Верни JSON вида {"title": string, "summary": string, "tasks": [{"week": number, "title": string, "focus": string, "actions": string[], "checkpoint": string}]}. Только JSON, без пояснений.',
      },
      {
        role: 'user',
        content: `Предмет: ${subjectLabel(request.subject) || request.subject}. Класс: ${request.grade}. Уровень: ${levelLabel(request.level)}. Часов в неделю: ${request.hours}. Цель: ${request.goal.trim() || 'подготовка к олимпиаде'}. Составь понедельный план на ${request.weeks} недель.`,
      },
    ],
    0.4,
  );
  const parsed = parseJsonObject(content);
  const validIds = new Set(catalog.map((material) => material.id));
  const merged = mergeTasks(parsed.tasks, base.tasks, validIds);
  // Модель возвращает не все недели: добираем недостающее из офлайн-плана, чтобы план
  // на 8 недель не сжался до одной задачи, и перенумеровываем недели подряд.
  const filled = merged.length < base.tasks.length ? [...merged, ...base.tasks.slice(merged.length)] : merged;
  const tasks = filled.slice(0, base.tasks.length).map((task, index) => ({ ...task, week: index + 1 }));
  return {
    ...base,
    title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 120) : base.title,
    summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim().slice(0, 400) : base.summary,
    tasks,
    source: 'ai',
  };
}
