import { semanticSearch } from './vectors';
import { gpuReply } from './models';
import { applyFilters, queryGroups } from './search';
import type { AiSettings, FormatId, GradeId, LevelId, Material, StudyPlan, SubjectId } from '../types';
import { CATALOG } from '../data/catalog';
import { FORMATS, LEVELS, SUBJECTS } from '../data/taxonomy';
import { buildPlan, mergeTasks } from './plan';

export interface SearchLink {
  label: string;
  url: string;
}

export interface AiPick {
  id: string;
  title: string;
  url: string;
  why: string;
}

const subjectLabel = (subject: SubjectId | 'all') => SUBJECTS.find((s) => s.id === subject)?.label ?? '';
const formatLabel = (format: FormatId | 'all') => FORMATS.find((f) => f.id === format)?.label ?? '';
const levelLabel = (level: LevelId) => LEVELS.find((l) => l.id === level)?.label ?? '';

function buildQuery(query: string, subject: SubjectId | 'all', format: FormatId | 'all'): string {
  const parts = [
    query.trim(),
    subjectLabel(subject),
    formatLabel(format),
    'олимпиада подготовка бесплатно',
  ].filter(Boolean);
  return parts.join(' ').replace(/\s+/g, ' ');
}

// Только поисковики и каталоги, стабильно доступные из РФ без VPN.
export function buildSearchLinks(
  query: string,
  subject: SubjectId | 'all',
  format: FormatId | 'all',
): SearchLink[] {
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
export function findSimilar(
  materials: Material[],
  subject: SubjectId | 'all',
  format: FormatId | 'all',
  excludeIds: string[],
  limit = 6,
): Material[] {
  const exclude = new Set(excludeIds);
  const score = (m: Material) => (m.popular ? 2 : 0) + (m.featured ? 1 : 0);
  return materials
    .filter((m) => !exclude.has(m.id))
    .map((m) => ({
      m,
      s:
        (subject !== 'all' && m.subject === subject ? 4 : 0) +
        (format !== 'all' && m.formats.includes(format) ? 2 : 0) +
        score(m),
    }))
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.m);
}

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

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

// Единая точка вызова модели: настройки, лимит бесплатного шлюза и таймаут действуют для всех сценариев.
export async function callChat(
  settings: AiSettings,
  messages: ChatMessage[],
  temperature: number,
): Promise<string> {
  if (settings.enabled === false) {
    throw new Error(
      'Внешняя модель отключена в настройках. Включите галочку «Использовать внешнюю модель» или соберите план офлайн.',
    );
  }
  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new Error('Заполните Base URL и модель в настройках внешней модели.');
  }

  if (settings.baseUrl === 'webgpu:local') return gpuReply(messages);
  const endpoint = new URL(settings.baseUrl);
  const local =
    ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) && endpoint.protocol === 'http:';
  if (
    (endpoint.protocol !== 'https:' && !local) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  )
    throw Error('Укажите HTTPS-адрес API без параметров и пароля.');
  const free = isFreeGateway(settings);
  if (free) {
    const wait = FREE_LIMIT_MS - (Date.now() - readLastCall());
    if (wait > 0) {
      throw new Error(
        `Бесплатная модель отвечает раз в 45 секунд. Подождите ${Math.ceil(wait / 1000)} с или подключите свою модель.`,
      );
    }
  }

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${settings.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
      },
      signal: controller.signal,
      body: JSON.stringify({ model: settings.model.trim(), temperature, messages }),
    });
    if (!response.ok) {
      if (response.status === 402) {
        throw new Error(
          'Лимит бесплатной модели: один запрос в 45 секунд. Подождите немного или подключите свою модель.',
        );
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
    globalThis.clearTimeout(timer);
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
export async function askAi(
  settings: AiSettings,
  query: string,
  subject: SubjectId | 'all',
  format: FormatId | 'all',
): Promise<AiPick[]> {
  const filtered = CATALOG.filter(
    (m) => (subject === 'all' || m.subject === subject) && (format === 'all' || m.formats.includes(format)),
  );
  const options = { subject, format, grade: 'all', level: 'all', sort: 'recommended', page: 0 } as const;
  let choices = applyFilters(filtered, { ...options, query });
  if (!choices.length) {
    const { related } = await import('./concepts');
    const concepts = related(query, filtered);
    const { default: Fuse } = await import('fuse.js');
    const fuzzy = new Fuse(filtered, {
      keys: ['title', 'tags', 'desc'],
      threshold: 0.36,
      ignoreLocation: true,
      includeScore: true,
    });
    const scores = new Map<Material, number>(concepts.slice(0, 16).map((m, i) => [m, 1.3 - i / 24]));
    for (const [word] of queryGroups(query).slice(0, 12)) {
      for (const result of fuzzy.search(word, { limit: 30 }))
        scores.set(result.item, (scores.get(result.item) ?? 0) + 1 - (result.score ?? 0));
    }
    choices = [...scores.keys()].sort((a, b) => scores.get(b)! - scores.get(a)!);
  }
  if (settings.enabled && settings.baseUrl === 'http://127.0.0.1:11434/v1') {
    const semantic = await semanticSearch(query, filtered).catch(() => []);
    if (semantic.length) choices = [...new Set([...choices.slice(0, 3), ...semantic, ...choices])];
  }
  const rows = choices
    .slice(0, 16)
    .map((m) => ({ id: m.id, url: m.url, title: m.title, why: 'Из каталога · ' + m.org }));
  if (
    settings.enabled &&
    (globalThis.navigator?.onLine !== false ||
      settings.baseUrl === 'webgpu:local' ||
      settings.baseUrl.startsWith('http://127.0.0.1:')) &&
    rows.length
  ) {
    try {
      const reply = await callChat(
        settings,
        [
          {
            role: 'system',
            content:
              'Расположи подходящие материалы в порядке релевантности. Верни только JSON {"ids":["id"]}. Не добавляй новые ID.',
          },
          {
            role: 'user',
            content: JSON.stringify({ query, items: rows.map(({ id, title }) => ({ id, title })) }),
          },
        ],
        0.1,
      );
      const ids = parseJsonObject(reply).ids;
      if (Array.isArray(ids)) {
        const selected = [...new Set(ids)]
          .map((id) => rows.find((r) => r.id === id))
          .filter((r): r is AiPick => !!r);
        if (selected.length)
          return selected.slice(0, 6).map((r) => ({ ...r, why: 'Подбор модели · OlympRadar' }));
      }
    } catch {
      /* Keep the offline ranking when the endpoint fails. */
    }
  }
  return rows.slice(0, 6);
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
export async function askPlan(
  settings: AiSettings,
  request: PlanRequest,
  catalog: Material[],
): Promise<StudyPlan> {
  const base = buildPlan(
    {
      subject: request.subject,
      grade: request.grade,
      level: request.level,
      weeks: request.weeks,
      hours: request.hours,
    },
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
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 120)
        : base.title,
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 400)
        : base.summary,
    tasks,
    source: 'ai',
  };
}
