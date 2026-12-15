#!/usr/bin/env node
import { CATALOG, META, SUBJECT_COUNTS, SUBJECTS, FORMATS } from './scripts/catalog-source.mjs';
function print(taxonomy, count) {
  const values = taxonomy.map((item) => [item.label, count(item.id)]).sort((a,b) => b[1] - a[1]);
  for (const [label,n] of values) console.log('  ' + label.padEnd(40) + n);
}
console.log('Всего карточек · ' + META.total);
console.log('Предметы · ' + META.subjects);
print(SUBJECTS, (id) => SUBJECT_COUNTS[id] ?? 0);
console.log('Форматы · ' + META.formats);
print(FORMATS, (id) => CATALOG.filter((m) => m.formats.includes(id)).length);
