import type { Material } from '../types';
import { SUBJECTS, FORMATS } from '../data/taxonomy';
import { normalize } from './search';
// Small offline concept vectors. The taxonomy supplies subjects and formats;
// hand-curated clusters connect terms that do not share a word stem.
const features = [
  /покупател|продавц|продаве|налогов|косвенн/,
  /эластичност|спрос на товар|покупател|равновеси/,

  /покупател|продавц|продаве|налог|равновеси|спрос|предложени|рынк/,
  /монопол|выручк|издержк|прибыл|выпуск фирм/,
  /траектор|ускорени|скорост|кинематик|механик|движени/,
  /пар[уы]|выбрать|комбинатор|перестанов|сочетани|способ/,
  /геометр|окружност|треугольник|планиметр/,
  /графы|графов|вершин|кратчайш|ребр|обход/,
  /программир|алгоритм|контест|кодинг/,
  /прошлых лет|архив|прошлогодн|старые варианты/,
  /видеоурок|лекци|посмотреть|курсы|видеозапис/,
  /объясн|решени|разбор|пошагов/,
  /пробник|проверить себя|диагностик|симулятор/,
];
const subjects = SUBJECTS.map((s) =>
  s.aliases.filter((a) => a.length >= 4).map((a) => normalize(a).slice(0, Math.max(4, a.length - 2))),
);
function vector(input: string, m?: Material) {
  const text = normalize(input);
  return [
    ...features.map((r) => Number(r.test(text)) * 2),
    ...subjects.map((terms, i) => Number(m ? m.subject === SUBJECTS[i].id : terms.some((t) => text.includes(t)))),
    ...FORMATS.map((f) => Number(m ? m.formats.includes(f.id) : text.includes(normalize(f.short)))),
  ];
}
const cache = new WeakMap<Material, number[]>();
export function related(query: string, items: Material[]) {
  const a = vector(query);
  const norm = (x: number[]) => Math.sqrt(x.reduce((s, n) => s + n * n, 0));
  const length = norm(a);
  if (!length) return [];
  return items
    .map((m) => {
      let b = cache.get(m);
      if (!b) {
        b = vector([m.title, m.desc, ...m.tags].join(' '), m);
        cache.set(m, b);
      }
      const score = b.reduce((s, n, i) => s + a[i] * n, 0) / (length * norm(b));
      return { m, score };
    })
    .filter((x) => x.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.m);
}
