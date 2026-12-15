import type { Filters, GradeId, LevelId, Material, SubjectId } from '../types';
import { LEVEL_ORDER, QUERY_ALIASES, SUBJECT_BY_ID } from '../data/taxonomy';
import { RECOMMENDED_SCORE } from '../data/catalog';

export const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

// Служебные слова вроде «по», «для», «и» в запросе ничего не значат:
// без них «архив задач по физике» разбирается на три осмысленных слова.
const STOPWORDS = new Set(['по', 'для', 'и', 'в', 'во', 'на', 'с', 'со', 'к', 'об', 'о', 'из', 'от', 'до', 'за', 'у', 'не', 'а', 'или', 'the', 'for', 'with', 'of']);

export function expandQuery(raw: string): string[] {
  const base = normalize(raw);
  const tokens = base.split(' ').filter(Boolean);
  const extra = new Set<string>();
  for (const token of tokens) {
    const aliases = QUERY_ALIASES[token];
    if (aliases) aliases.forEach((a) => extra.add(normalize(a)));
    for (const [key, values] of Object.entries(QUERY_ALIASES)) {
      if (values.some((v) => normalize(v) === token)) extra.add(normalize(key));
    }
  }
  return [...new Set([base, ...extra])];
}

// Запрос превращается в набор групп: внутри группы слова-синонимы равноценны,
// между группами действует И. «архив задач по физике» = архив И задач И физика.
export function queryGroups(raw: string): string[][] {
  const tokens = normalize(raw)
    .split(/[^0-9a-zа-я]+/)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
  return tokens.map((token) => {
    const alternatives = new Set<string>([token]);
    const aliases = QUERY_ALIASES[token];
    if (aliases) aliases.forEach((a) => alternatives.add(normalize(a)));
    for (const [key, values] of Object.entries(QUERY_ALIASES)) {
      if (values.some((v) => normalize(v) === token)) alternatives.add(normalize(key));
    }
    return [...alternatives].filter(Boolean);
  });
}

// Русские окончания: «физике» должно находить «физику», «физика» и «физикой».
const altMatches = (haystack: string, alt: string): boolean => {
  if (haystack.includes(alt)) return true;
  if (alt.length >= 5) return haystack.includes(alt.slice(0, alt.length - 2));
  return false;
};

const haystackOf = (material: Material): string => {
  const subject = SUBJECT_BY_ID[material.subject];
  return normalize(
    [
      material.title,
      material.org,
      material.desc,
      material.tags.join(' '),
      subject?.label ?? '',
      subject?.aliases.join(' ') ?? '',
      material.status ?? '',
    ].join(' '),
  );
};

export function matchesQuery(material: Material, groups: string[][]): boolean {
  if (!groups.length) return true;
  const haystack = haystackOf(material);
  return groups.every((group) => group.some((alt) => altMatches(haystack, alt)));
}

export function scoreQuery(material: Material, tokens: string[]): number {
  if (!tokens.length) return 0;
  const title = normalize(material.title);
  const tags = normalize(material.tags.join(' '));
  const desc = normalize(material.desc);
  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 6;
    if (tags.includes(token)) score += 4;
    if (desc.includes(token)) score += 1;
  }
  return score;
}

export function applyFilters(items: Material[], filters: Filters): Material[] {
  const groups = filters.query.trim() ? queryGroups(filters.query) : [];
  const tokens = groups.map((group) => group[0]);
  const result = items.filter((m) => {
    if (filters.subject !== 'all' && m.subject !== filters.subject) return false;
    if (filters.level !== 'all' && m.level !== filters.level) return false;
    if (filters.format !== 'all' && !m.formats.includes(filters.format)) return false;
    if (filters.grade !== 'all' && !m.grades.includes(filters.grade)) return false;
    if (groups.length && !matchesQuery(m, groups)) return false;
    return true;
  });

  const ranked = [...result];
  ranked.sort((a, b) => {
    if (filters.sort === 'az') return a.title.localeCompare(b.title, 'ru');
    if (filters.sort === 'level') {
      const diff = LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level];
      return diff !== 0 ? diff : b.rating! - a.rating! || 0;
    }
    const scoreDiff =
      (filters.query ? scoreQuery(b, tokens) - scoreQuery(a, tokens) : 0) ||
      RECOMMENDED_SCORE(b) - RECOMMENDED_SCORE(a);
    return scoreDiff;
  });
  return ranked;
}

export function subjectSuggestions(query: string): SubjectId[] {
  const q = normalize(query);
  if (!q) return [];
  return (Object.entries(SUBJECT_BY_ID) as [SubjectId, (typeof SUBJECT_BY_ID)[SubjectId]][])
    .filter(([, def]) => normalize(def.label).includes(q) || def.aliases.some((a) => normalize(a).includes(q)))
    .map(([id]) => id);
}

export const TYPE_LABEL: Record<string, string> = {
  all: 'Все форматы',
};

export function gradeLabel(g: GradeId): string {
  return g === 'open' ? 'Open' : `${g} класс`;
}

export function levelLabel(level: LevelId): string {
  return level;
}
