import type { AccessId, FormatId, GradeId, LevelId, Material, SubjectId } from '../types';
import { CATALOG, refreshDerived } from '../data/catalog';
import { FORMATS, GRADES, LEVELS, SUBJECTS } from '../data/taxonomy';

// Живая база: data/catalog-live.json обновляется скриптом scripts/refresh-catalog.mjs,
// а сайт подмешивает новые записи к встроенному каталогу без пересборки кода.
export const CATALOG_EVENT = 'catalog-updated';

const LIVE_URL = `${import.meta.env?.BASE_URL ?? '/'}data/catalog-live.json`;
const CACHE_KEY = 'orp-live-catalog';
const builtin = CATALOG.slice();
const FETCH_BUDGET = 8000;
const MAX_TEXT = 600;

const SUBJECT_IDS = new Set<string>(SUBJECTS.map((s) => s.id));
const FORMAT_IDS = new Set<string>(FORMATS.map((f) => f.id));
const GRADE_IDS = new Set<string>(GRADES.map((g) => g.id));
const LEVEL_IDS = new Set<string>(LEVELS.map((l) => l.id));
const ACCESS_IDS = new Set<string>(['free', 'selective', 'mixed', 'paid']);

type Dict = Record<string, unknown>;

const isDict = (value: unknown): value is Dict =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, max = MAX_TEXT): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const safeUrl = (value: unknown): string | null => {
  const raw = text(value, 800);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
};

const oneOf = <T extends string>(value: unknown, allowed: Set<string>): T | null =>
  typeof value === 'string' && allowed.has(value) ? (value as T) : null;

const listOf = <T extends string>(value: unknown, allowed: Set<string>, limit: number): T[] => {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const entry of value) {
    const id = oneOf<T>(entry, allowed);
    if (id && !out.includes(id)) out.push(id);
    if (out.length >= limit) break;
  }
  return out;
};

const parseOne = (raw: unknown): Material | null => {
  if (!isDict(raw)) return null;
  const id = text(raw.id, 80);
  const title = text(raw.title, 160);
  const subject = oneOf<SubjectId>(raw.subject, SUBJECT_IDS);
  const url = safeUrl(raw.url);
  const formats = listOf<FormatId>(raw.formats, FORMAT_IDS, 4);
  const grades = listOf<GradeId>(raw.grades, GRADE_IDS, 8);
  const level = oneOf<LevelId>(raw.level, LEVEL_IDS) ?? 'basic';
  if (
    !/^[a-zA-Z0-9._:-]+$/.test(id) ||
    id in Object.prototype ||
    id.startsWith('personal-') ||
    !title ||
    !subject ||
    !url ||
    formats.length === 0 ||
    grades.length === 0
  )
    return null;

  const material: Material = {
    id,
    title,
    org: text(raw.org, 80) || 'Открытый источник',
    subject,
    formats,
    grades,
    level,
    desc: text(raw.desc, 400) || title,
    url,
    tags: Array.isArray(raw.tags)
      ? raw.tags
          .map((tag) => text(tag, 32))
          .filter(Boolean)
          .slice(0, 6)
      : [],
    lang: raw.lang === 'en' ? 'en' : 'ru',
    scope: raw.scope === 'world' ? 'world' : 'ru',
    checkedAt: /^\d{4}-\d{2}-\d{2}$/.test(text(raw.checkedAt, 10)) ? text(raw.checkedAt, 10) : '',
    access: oneOf<AccessId>(raw.access, ACCESS_IDS) ?? 'free',
  };

  if (
    new URL(url).hostname === 'ocw.mit.edu' &&
    Array.isArray(raw.clips) &&
    raw.clips.length > 0 &&
    raw.clips.length <= 120
  ) {
    const clips = raw.clips.filter(isDict).map((c) => ({ video: text(c.video), label: text(c.label, 160) }));
    if (
      clips.length !== raw.clips.length ||
      !clips.every((c) => /^[a-zA-Z0-9_-]{11}$/.test(c.video) && c.label) ||
      new Set(clips.map((c) => c.video)).size !== clips.length
    )
      return null;
    material.clips = clips;
  }
  if (text(raw.license, 120)) material.license = text(raw.license, 120);
  if (raw.download === true && material.license) material.download = true;
  if (raw.noVpn === true) material.noVpn = true;
  const status = text(raw.status, 200);
  if (status) material.status = status;
  const rating = typeof raw.rating === 'number' && raw.rating > 0 && raw.rating <= 10 ? raw.rating : null;
  if (rating) material.rating = rating;
  if (raw.popular === true) material.popular = true;
  if (raw.featured === true) material.featured = true;
  return material;
};

export function parseItems(raw: unknown): Material[] {
  if (!Array.isArray(raw)) return [];
  const items: Material[] = [];
  for (const entry of raw) {
    const item = parseOne(entry);
    if (item) items.push(item);
  }
  return items;
}

export function mergeLive(items: Material[]): number {
  if (items.length === 0) return 0;
  const previous = CATALOG.slice(builtin.length);
  const next = CATALOG.slice(0, builtin.length);
  const ids = new Set(next.map((m) => m.id));
  const urls = new Set(next.map((m) => m.url));
  const titles = new Set(
    next.map(
      (m) =>
        `${m.subject}|${m.title
          .toLowerCase()
          .replace(/[^0-9a-zа-яё]+/g, ' ')
          .trim()}`,
    ),
  );
  let added = 0;
  for (const item of items) {
    // Одна и та же олимпиада приходит с подпрофилями: сравниваем адрес и название,
    // иначе «ВсОШ: Информатика» появляется четыре раза.
    const titleKey = `${item.subject}|${item.title
      .toLowerCase()
      .replace(/[^0-9a-zа-яё]+/g, ' ')
      .trim()}`;
    if (ids.has(item.id) || urls.has(item.url) || titles.has(titleKey)) continue;
    ids.add(item.id);
    urls.add(item.url);
    titles.add(titleKey);
    next.push(item);
    added += 1;
  }
  if (JSON.stringify(previous) === JSON.stringify(next.slice(builtin.length))) return 0;
  CATALOG.splice(builtin.length, previous.length, ...next.slice(builtin.length));
  refreshDerived();
  try {
    window.dispatchEvent(new CustomEvent(CATALOG_EVENT, { detail: { added } }));
  } catch {
    // Событие нужно только для перерисовки счётчиков: без него данные всё равно добавлены.
  }
  return added;
}

interface Cache {
  savedAt: number;
  items: Material[];
}

const readCache = (key = CACHE_KEY): Cache | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isDict(parsed)) return null;
    const items = parseItems(parsed.items);
    if (items.length === 0) return null;
    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
    return { savedAt, items };
  } catch {
    return null;
  }
};

const writeCache = (items: Material[]): void => {
  try {
    const previous = readCache();
    if (previous && JSON.stringify(previous.items) === JSON.stringify(items)) return;
    if (previous) localStorage.setItem(CACHE_KEY + '-previous', JSON.stringify(previous));
    localStorage.setItem(CACHE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), items }));
  } catch {
    // Переполненное хранилище не должно ломать загрузку каталога.
  }
};

const remote =
  'https://raw.githubusercontent.com/hidsp/olymp-radar-pro-github/catalog-data/catalog-live.json';
const fetchLive = async (cached: Cache | null, source = LIVE_URL): Promise<Material[] | null> => {
  if (typeof fetch !== 'function' || typeof AbortController !== 'function') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_BUDGET);
  try {
    if (cached) {
      try {
        const delta = await fetch(source.replace('catalog-live', 'catalog-delta'), {
          signal: controller.signal,
          cache: 'no-cache',
          redirect: 'error',
        });
        if (delta.ok) {
          const patch = await delta.json();
          if (
            Array.isArray(patch.base) &&
            Array.isArray(patch.changed) &&
            Array.isArray(patch.order) &&
            patch.base.length === cached.items.length
          ) {
            const rows = new Map(cached.items.map((m) => [m.id, m]));
            const changed = parseItems(patch.changed);
            if (
              changed.length === patch.changed.length &&
              patch.base.every(
                (pair: unknown, i: number) =>
                  Array.isArray(pair) &&
                  pair[0] === cached.items[i].id &&
                  pair[1] === cached.items[i].checkedAt,
              )
            ) {
              for (const m of changed) rows.set(m.id, m);
              const next = patch.order.map((id: string) => rows.get(id));
              if (next.length && next.every(Boolean) && new Set(patch.order).size === next.length)
                return next;
            }
          }
        }
      } catch {
        /* Fall back to the full feed. */
      }
    }
    const response = await fetch(source, {
      signal: controller.signal,
      cache: 'no-cache',
      redirect: 'error',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    const items = parseItems(isDict(payload) ? payload.items : payload);
    const rows = isDict(payload) ? payload.items : payload;
    return items.length > 0 && Array.isArray(rows) && items.length === rows.length ? items : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

export async function hydrateLiveCatalog(): Promise<number> {
  const cached = readCache();
  if (cached) mergeLive(cached.items);

  const published =
    typeof location !== 'undefined' &&
    ['olymp-radar-pro.surge.sh', 'study.olympradar.test'].includes(location.hostname);
  let fresh = await fetchLive(cached, published ? remote : LIVE_URL);
  if (!fresh && published && !cached && location.hostname === 'olymp-radar-pro.surge.sh')
    fresh = await fetchLive(null);
  if (fresh) {
    writeCache(fresh);
    return mergeLive(fresh);
  }
  return 0;
}

export function rollback() {
  const previous = readCache(CACHE_KEY + '-previous');
  if (!previous) return false;
  writeCache(previous.items);
  mergeLive(previous.items);
  return true;
}
export function versions() {
  return [readCache(), readCache(CACHE_KEY + '-previous')].filter((v) => v !== null);
}
