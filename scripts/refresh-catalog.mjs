#!/usr/bin/env node
import { galleries } from './mit.mjs';
// Пайплайн пополнения базы: собирает олимпиады с живых источников, проверяет и
// дописывает новые записи в public/data/catalog-live.json. Сайт читает этот файл
// и подмешивает записи к встроенному каталогу — счётчики обновляются без правки кода.
//
// Запуск: node scripts/refresh-catalog.mjs [--dry]
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_FILE = join(ROOT, 'public', 'data', 'catalog-live.json');
const DATA_DIR = join(ROOT, 'src', 'data');

const UA = 'Mozilla/5.0 (compatible; OlympRadarBot/1.0; +https://olymp-radar-pro.surge.sh)';
const TIMEOUT = 20000;
const MAX_ITEMS = 600;
const DRY = process.argv.includes('--dry');

const SUBJECT_BY_LABEL = {
  математика: 'math',
  физика: 'physics',
  информатика: 'informatics',
  'информатика и икт': 'informatics',
  экономика: 'economics',
  'финансовая грамотность': 'finance',
  химия: 'chemistry',
  биология: 'biology',
  астрономия: 'astronomy',
  право: 'law',
  обществознание: 'social',
  история: 'history',
  литература: 'literature',
  'русский язык': 'russian',
  'английский язык': 'english',
  лингвистика: 'linguistics',
  география: 'geography',
  робототехника: 'robotics',
  инженерия: 'robotics',
  'искусственный интеллект': 'ai',
  'машинное обучение': 'ai',
  экология: 'biology',
};

const SUBJECT_BY_KEYWORD = [
  [/математик|алгебр|геометр/i, 'math'],
  [/физик/i, 'physics'],
  [/информатик|программирован|алгоритм/i, 'informatics'],
  [/эконом/i, 'economics'],
  [/финанс/i, 'finance'],
  [/хими/i, 'chemistry'],
  [/биолог|эколог/i, 'biology'],
  [/астроном|космос/i, 'astronomy'],
  [/правовед|юриспруд|олимпиад\S* по праву/i, 'law'],
  [/обществ/i, 'social'],
  [/истори/i, 'history'],
  [/литератур/i, 'literature'],
  [/русский язык|русскому языку/i, 'russian'],
  [/английск/i, 'english'],
  [/лингвисти/i, 'linguistics'],
  [/географ/i, 'geography'],
  [/робот|инженер/i, 'robotics'],
  [/искусственн\S* интеллект|машинн\S* обучен/i, 'ai'],
];

const ENTITIES = {
  '&nbsp;': ' ',
  '&ndash;': '–',
  '&mdash;': '—',
  '&laquo;': '«',
  '&raquo;': '»',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&lt;': '<',
  '&gt;': '>',
};

const clean = (value = '') =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim();

const today = () => new Date().toISOString().slice(0, 10);

const fetchText = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
};

const detectSubject = (tags, title) => {
  for (const tag of tags) {
    const id = SUBJECT_BY_LABEL[tag.toLowerCase()];
    if (id) return id;
  }
  for (const [pattern, id] of SUBJECT_BY_KEYWORD) {
    if (pattern.test(title)) return id;
  }
  return null;
};

const detectLevel = (title) => {
  if (/международн/i.test(title)) return 'international';
  if (/всероссийск|всош/i.test(title)) return 'final';
  if (/перечнев|заключительн|финальн/i.test(title)) return 'advanced';
  if (/школьн|муниципальн/i.test(title)) return 'start';
  return 'basic';
};

// «1–11 классы» → ['5'..'11']; олимпиады только для 1–4 на сайт не попадают.
const parseGrades = (raw) => {
  const numbers = (raw.match(/\d+/g) ?? []).map(Number);
  if (numbers.length === 0) return [];
  const from = Math.min(...numbers);
  const to = numbers.length > 1 ? Math.max(...numbers) : from;
  const out = [];
  for (let grade = Math.max(from, 5); grade <= Math.min(to, 11); grade += 1) out.push(String(grade));
  return out;
};

// --- Источник 1: olimpiada.ru/activities — карточки олимпиад одним ответом ---
const parseOlimpiada = (html) => {
  const chunks = html.split(/<div class="fav_olimp/i).slice(1);
  const items = [];
  const rejected = { noSubject: 0, noGrades: 0, noTitle: 0 };

  for (const chunk of chunks) {
    const body = chunk.slice(0, 30000);
    const act = /act="(\d+)"/.exec(body)?.[1];
    const title = clean(/<span class="headline">([\s\S]*?)<\/span>/.exec(body)?.[1] ?? '');
    if (!act || !title) {
      rejected.noTitle += 1;
      continue;
    }
    const status = clean(/<span class="headline red">([\s\S]*?)<\/span>/.exec(body)?.[1] ?? '');
    const desc = clean(/class="none_a black olimp_desc"[^>]*>([\s\S]*?)<\/a>/.exec(body)?.[1] ?? '');
    const tags = [...body.matchAll(/class="subject_tag">([\s\S]*?)<\/span>/g)]
      .map((match) => clean(match[1]))
      .filter(Boolean);
    const gradesRaw = clean(/class="classes_dop">([\s\S]*?)<\/span>/.exec(body)?.[1] ?? '');
    const ratingRaw = /class="pl_rating">([\d.,]+)</.exec(body)?.[1] ?? '';
    const rating = Number(ratingRaw.replace(',', '.'));

    const subject = detectSubject(tags, title);
    if (!subject) {
      rejected.noSubject += 1;
      continue;
    }
    const grades = parseGrades(gradesRaw);
    if (grades.length === 0) {
      rejected.noGrades += 1;
      continue;
    }

    items.push({
      id: `live-olimpiada-${act}`,
      title,
      org: 'Олимпиада.ру',
      subject,
      formats: ['olympiads'],
      grades,
      level: detectLevel(title),
      desc: desc || title,
      url: `https://olimpiada.ru/activity/${act}`,
      tags: tags.slice(0, 4),
      lang: 'ru',
      scope: 'ru',
      checkedAt: today(),
      ...(status ? { status } : {}),
      ...(Number.isFinite(rating) && rating > 0 && rating <= 10 ? { rating } : {}),
      access: 'free',
    });
  }

  return { items, rejected };
};

// --- Источник 2: vos.olimpiada.ru — официальный сайт ВсОШ, страницы по предметам ---
const parseVososh = (html) => {
  const seen = new Set();
  const items = [];
  const rejected = { noSubject: 0, noGrades: 0, noTitle: 0 };
  const anchors = html.matchAll(/<a[^>]+href="(\/subject\/[a-z0-9]+)"[^>]*>([\s\S]*?)<\/a>/g);

  for (const [, path, labelHtml] of anchors) {
    if (seen.has(path)) continue;
    seen.add(path);
    const label = clean(labelHtml);
    if (!label) {
      rejected.noTitle += 1;
      continue;
    }
    const subject = detectSubject([label], label);
    if (!subject) {
      rejected.noSubject += 1;
      continue;
    }
    items.push({
      id: `live-vososh-${path.split('/').pop()}`,
      title: `Всероссийская олимпиада школьников: ${label}`,
      org: 'ВсОШ',
      subject,
      formats: ['olympiads'],
      grades: ['5', '6', '7', '8', '9', '10', '11'],
      level: 'final',
      desc: `Официальный сайт Всероссийской олимпиады школьников — страница по предмету «${label}».`,
      url: `https://vos.olimpiada.ru${path}`,
      tags: [label.slice(0, 32), 'ВсОШ'],
      lang: 'ru',
      scope: 'ru',
      checkedAt: today(),
      access: 'free',
    });
  }

  return { items, rejected };
};

const SOURCES = [
  ...galleries,
  {
    name: 'olimpiada.ru',
    url: 'https://olimpiada.ru/activities',
    parse: parseOlimpiada,
  },
  {
    name: 'vos.olimpiada.ru',
    url: 'https://vos.olimpiada.ru/',
    parse: parseVososh,
  },
];

const readKnownUrls = async () => {
  const known = new Set();
  const files = await readdir(DATA_DIR);
  for (const file of files) {
    if (!file.endsWith('.ts')) continue;
    const text = await readFile(join(DATA_DIR, file), 'utf8');
    for (const match of text.matchAll(/url:\s*['"]([^'"]+)['"]/g)) known.add(match[1].replace(/\/$/, ''));
  }
  return known;
};

const readLive = async () => {
  try {
    const payload = JSON.parse(await readFile(LIVE_FILE, 'utf8'));
    return Array.isArray(payload.items) ? payload.items : [];
  } catch {
    return [];
  }
};

const main = async () => {
  const baseUrls = await readKnownUrls();
  const knownUrls = new Set(baseUrls);
  // Записи, которые уже есть во встроенном каталоге, живому файлу не нужны.
  const original = await readLive();
  const existing = structuredClone(original).filter((item) => !baseUrls.has(String(item.url).replace(/\/$/, '')));
  const knownIds = new Set(existing.map((item) => item.id));
  // Дедупликация по странице внутри предмета: подо́профили одной олимпиады
  // («ВсОШ: Информатика» и «ВсОШ: ИИ») садятся на один адрес и склеиваются.
  const pageKey = (item) =>
    `${item.subject ?? ''}|${String(item.url)
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/+$/, '')}`;
  const knownPages = new Set(existing.map(pageKey));
  const report = [];
  let candidates = 0;
  let sourceFailures = 0;

  for (const source of SOURCES) {
    try {
      const html = await fetchText(source.url);
      const parsed = source.parse(html);
      candidates += parsed.items.length;
      let added = 0;
      for (const item of parsed.items) {
        const urlKey = item.url.replace(/\/$/, '');
        const page = pageKey(item);
        const old = existing.find((row) => row.id === item.id && row.url === item.url);
        if (old) {
          Object.assign(old, item);
          continue;
        }
        if (knownIds.has(item.id) || knownUrls.has(urlKey) || knownPages.has(page)) continue;
        knownIds.add(item.id);
        knownUrls.add(urlKey);
        knownPages.add(page);
        existing.push(item);
        added += 1;
      }
      report.push(
        `${source.name}: найдено ${parsed.items.length}, новых ${added}` +
          ` (без предмета ${parsed.rejected.noSubject}, без классов ${parsed.rejected.noGrades}, без названия ${parsed.rejected.noTitle})`,
      );
    } catch (error) {
      sourceFailures += 1;
      report.push(`${source.name}: источник недоступен — ${error.message}`);
    }
  }

  existing.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const items = existing.slice(0, MAX_ITEMS);

  const payload = {
    updatedAt: new Date().toISOString(),
    checkedAt: new Date().toISOString().slice(0, 10),
    total: items.length,
    items,
  };

  if (!DRY && sourceFailures < SOURCES.length && items.length) {
    await mkdir(dirname(LIVE_FILE), { recursive: true });
    const index = new Map(original.map((m) => [m.id, JSON.stringify(m)]));
    const delta = {
      base: original.map((m) => [m.id, m.checkedAt]),
      changed: items.filter((m) => index.get(m.id) !== JSON.stringify(m)),
      order: items.map((m) => m.id),
    };
    await writeFile(join(dirname(LIVE_FILE), 'catalog-delta.json'), JSON.stringify(delta));
    await writeFile(LIVE_FILE, `${JSON.stringify(payload, null, 1)}\n`, 'utf8');
  }

  for (const line of report) console.log(line);
  console.log(`кандидатов от источников: ${candidates}`);
  console.log(
    `${DRY ? 'было бы записано' : 'записано'} записей: ${items.length}${DRY ? ' (--dry, файл не тронут)' : ''}`,
  );
  // Полный обвал источников — это не успех: refresh.bat не должен деплоить пустую выдачу.
  if (sourceFailures === SOURCES.length) {
    console.error('Все источники недоступны — файл оставлен без изменений, выходим с ошибкой.');
    process.exitCode = 1;
  }
};

await main();
