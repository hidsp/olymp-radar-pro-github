import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { CATALOG, META } from '../src/data/catalog';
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
    items: CATALOG,
    problems,
    topics: TOPICS,
    subjects: SUBJECTS,
    formats: FORMATS,
    levels: LEVELS,
  }),
);
