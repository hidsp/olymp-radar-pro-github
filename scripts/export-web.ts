import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { CATALOG, META, parseDeadline } from '../src/data/catalog';
import { day } from '../src/lib/schedule';
import { mergeLive, parseItems } from '../src/lib/live';
import { problems } from '../src/data/problems';
import { TOPICS } from '../src/data/curriculum';
import { SUBJECTS, FORMATS, LEVELS } from '../src/data/taxonomy';
const dir = process.argv[2] ?? 'dist/data';
mergeLive(parseItems(JSON.parse(readFileSync('public/data/catalog-live.json', 'utf8')).items));
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + '/learning.json',
  JSON.stringify({
    meta: META,
    items: CATALOG.map((m) => {
      const deadline = m.formats.includes('olympiads') && m.status && !/отмен|завершен|не проводится/i.test(m.status)
        ? parseDeadline(m.status, new Date(m.checkedAt))
        : null;
      return deadline ? { ...m, deadline: day(deadline) } : m;
    }),
    archives: JSON.parse(readFileSync('src/data/archive-years.json', 'utf8')),
    problems,
    topics: TOPICS,
    subjects: SUBJECTS,
    formats: FORMATS,
    levels: LEVELS,
  }),
);
