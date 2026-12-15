import { lessons } from './lessons';
import type { AccessId, CatalogFile, CatalogMeta, FormatId, Material } from '../types';
import { OLYMPIADS } from './olympiads';
import { OLYMPIADS_EXTRA } from './olympiads-extra';
import { PLATFORMS } from './platforms';
import { PLATFORMS_EXTRA } from './platforms-extra';

// Маркер бесплатности. Коммерческие площадки с бесплатной частью — «частично платно»
// (кроме открытых архивов и бесплатных пробников); смены и сборы — «по отбору»;
// остальная база — «полностью бесплатное». Точечные исключения задаются полем access в записи.
const PAID_PARTIAL_ORGS = new Set(['Фоксфорд']);
const OPEN_FORMATS = new Set<FormatId>(['open-archives', 'mocks']);

const resolveAccess = (m: Material): AccessId => {
  if (m.access) return m.access;
  if (PAID_PARTIAL_ORGS.has(m.org)) return m.formats.some((f) => OPEN_FORMATS.has(f)) ? 'free' : 'mixed';
  return m.formats.includes('intensives') ? 'selective' : 'free';
};

const all: Material[] = [...OLYMPIADS, ...OLYMPIADS_EXTRA, ...PLATFORMS, ...PLATFORMS_EXTRA, ...lessons].map(
  (m) => ({
    ...m,
    access: resolveAccess(m),
  }),
);

// Одна и та же страница не должна попадать в базу дважды: сравниваем адрес без схемы,
// www и хвостового слэша в пределах одного предмета (общие порталы остаются рабочими).
const pageKey = (m: Material): string =>
  `${m.subject}|${m.url
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '')}`;

const seenIds = new Set<string>();
const pageOwner = new Map<string, Material>();
const droppedDuplicates: Material[] = [];

// Похожесть названий: сетка слов короткого названия целиком входит в длинное.
// Один портал (foxford.ru) держит разные материалы — их нельзя схлопывать по адресу.
const titleWords = (m: Material): Set<string> =>
  new Set(
    m.title
      .toLowerCase()
      .replace(/[^0-9a-zа-яё]+/g, ' ')
      .split(' ')
      .filter((word) => word.length > 2),
  );

const sameTitle = (a: Material, b: Material): boolean => {
  const wa = titleWords(a);
  const wb = titleWords(b);
  const [small, big] = wa.size <= wb.size ? [wa, wb] : [wb, wa];
  if (!small.size) return false;
  return [...small].every((word) => big.has(word));
};

export const CATALOG: Material[] = all.filter((m) => {
  const page = pageKey(m);
  const owner = pageOwner.get(page);
  if (seenIds.has(m.id) || (owner && sameTitle(owner, m))) {
    droppedDuplicates.push(m);
    return false;
  }
  seenIds.add(m.id);
  if (!owner) pageOwner.set(page, m);
  return true;
});

export const DUPLICATES = droppedDuplicates.map((m) => m.title);
let duplicateCount = droppedDuplicates.length;

const latestChecked = CATALOG.reduce((max, m) => (m.checkedAt && m.checkedAt > max ? m.checkedAt : max), '');
const ruCount = CATALOG.filter((m) => m.scope === 'ru').length;

export const META: CatalogMeta = {
  total: CATALOG.length,
  checkedAt: latestChecked || '2026-11-28',
  generatedAt: latestChecked || '2026-11-28',
  live: CATALOG.length,
  dropped: 0,
  duplicates: droppedDuplicates.length,
  subjects: new Set(CATALOG.map((m) => m.subject)).size,
  formats: new Set(CATALOG.flatMap((m) => m.formats)).size,
  sources: { ru: ruCount, world: CATALOG.length - ruCount },
};

export const CATALOG_FILE: CatalogFile = { meta: META, items: CATALOG };

export const BY_ID = new Map(CATALOG.map((m) => [m.id, m]));

export const MATERIALS_BY_SUBJECT = CATALOG.reduce(
  (acc, m) => {
    (acc[m.subject] ||= []).push(m);
    return acc;
  },
  {} as Partial<Record<Material['subject'], Material[]>>,
);

// Срок из текста статуса: «до 25 декабря», «с 4 по 11 декабря». Время — конец дня.
const MONTHS: Record<string, number> = {
  января: 0,
  февраля: 1,
  марта: 2,
  апреля: 3,
  мая: 4,
  июня: 5,
  июля: 6,
  августа: 7,
  сентября: 8,
  октября: 9,
  ноября: 10,
  декабря: 11,
};

const DEADLINE_RE = new RegExp(`(?:до|по)\\s+(\\d{1,2})\\s+(${Object.keys(MONTHS).join('|')})`, 'i');
// Диапазоны «с 4 по 11 декабря», «28-29 ноября», «28 и 29 ноября»: берём последний день.
const RANGE_RE = new RegExp(`(\\d{1,2})\\s*(?:-|–|—|и)\\s*(\\d{1,2})\\s+(${Object.keys(MONTHS).join('|')})`, 'i');

export const parseDeadline = (status: string, now: Date): Date | null => {
  const range = status.match(RANGE_RE);
  const match = status.match(DEADLINE_RE);
  const day = range ? Number(range[2]) : match ? Number(match[1]) : NaN;
  const monthName = range ? range[3] : match ? match[2] : '';
  if (!Number.isFinite(day) || day < 1) return null;
  const month = MONTHS[monthName.toLowerCase()];
  if (month === undefined) return null;
  const explicit = status.match(
    /(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\s+(20\d{2})/i,
  );
  const year = explicit ? Number(explicit[1]) : now.getFullYear();
  const deadline = new Date(year, month, day, 23, 59, 59, 999);
  // Сезон идёт с осени по весну: прошедший более полугода назад срок относится к следующему сезону.
  if (deadline.getMonth() !== month) return null;
  if (!explicit && deadline.getTime() < now.getTime() - 180 * 24 * 60 * 60 * 1000) deadline.setFullYear(year + 1);
  return deadline;
};

const INACTIVE_STATUS = /не проводится|приостановлен|отмен|завершен|закончил/i;
// «Начнётся», «откроется», «ожидается» — это будущее или итоги, а не текущий этап.
const FUTURE_STATUS = /начнется|начнётся|начинается|откроется|ожидается|опубликован|подведен|подведён/i;
// Статусы, которые прямо говорят «сейчас идёт»: без даты в тексте это единственный признак.
const ONGOING_STATUS = /регистрация открыта|при[её]м заявок открыт|ид[её]т отбор|сейчас ид[её]т/i;

// «Идут сейчас» считается по дате, а не по тексту: после дедлайна олимпиада выпадает из подборки.
// Без даты итит только олимпиада с явным признаком текущего этапа: «опубликованы итоги» — не она.
export const isActiveOlympiad = (material: Material, now: Date = new Date()): boolean => {
  if (!material.formats.includes('olympiads') || !material.status) return false;
  if (INACTIVE_STATUS.test(material.status) || FUTURE_STATUS.test(material.status)) return false;
  const deadline = parseDeadline(material.status, material.checkedAt ? new Date(material.checkedAt) : now);
  if (deadline) return deadline.getTime() >= now.getTime();
  return ONGOING_STATUS.test(material.status);
};

export const ACTIVE_OLYMPIADS = CATALOG.filter((m) => isActiveOlympiad(m));

export const SUBJECT_COUNTS = CATALOG.reduce(
  (acc, m) => {
    acc[m.subject] = (acc[m.subject] ?? 0) + 1;
    return acc;
  },
  {} as Record<string, number>,
);

export const RECOMMENDED_SCORE = (m: Material): number => {
  let score = 0;
  if (m.popular) score += 40;
  if (m.featured) score += 30;
  if (m.rating) score += m.rating * 3;
  if (m.status && !/не проводится|приостановлен/i.test(m.status)) score += 25;
  if (m.formats.includes('olympiads')) score += 12;
  if (m.scope === 'ru') score += 6;
  return score;
};

// Живая база приходит из data/catalog-live.json уже после загрузки страницы.
// Пересчитываем производные значения на месте: импортированные ссылки остаются валидными.
export function refreshDerived(): void {
  const ids = new Set<string>();
  const pages = new Map<string, Material>();
  let droppedNow = 0;
  const unique = CATALOG.filter((m) => {
    const page = pageKey(m);
    const owner = pages.get(page);
    if (ids.has(m.id) || (owner && sameTitle(owner, m))) {
      droppedNow += 1;
      return false;
    }
    ids.add(m.id);
    if (!owner) pages.set(page, m);
    return true;
  });
  if (unique.length !== CATALOG.length) CATALOG.splice(0, CATALOG.length, ...unique);
  duplicateCount += droppedNow;

  const ruCount = CATALOG.filter((m) => m.scope === 'ru').length;
  META.total = CATALOG.length;
  META.live = CATALOG.length;
  META.duplicates = duplicateCount;
  META.subjects = new Set(CATALOG.map((m) => m.subject)).size;
  META.formats = new Set(CATALOG.flatMap((m) => m.formats)).size;
  META.sources.ru = ruCount;
  META.sources.world = CATALOG.length - ruCount;
  // Живые записи приходят со своей датой проверки: шапка не должна показывать старую.
  const checked = CATALOG.reduce((max, m) => (m.checkedAt && m.checkedAt > max ? m.checkedAt : max), '');
  if (checked) META.checkedAt = checked;

  BY_ID.clear();
  for (const material of CATALOG) BY_ID.set(material.id, material);

  for (const key of Object.keys(MATERIALS_BY_SUBJECT)) delete MATERIALS_BY_SUBJECT[key as Material['subject']];
  for (const material of CATALOG) (MATERIALS_BY_SUBJECT[material.subject] ||= []).push(material);

  const active = CATALOG.filter((m) => isActiveOlympiad(m));
  ACTIVE_OLYMPIADS.splice(0, ACTIVE_OLYMPIADS.length, ...active);

  for (const key of Object.keys(SUBJECT_COUNTS)) delete SUBJECT_COUNTS[key];
  for (const material of CATALOG) SUBJECT_COUNTS[material.subject] = (SUBJECT_COUNTS[material.subject] ?? 0) + 1;
}
