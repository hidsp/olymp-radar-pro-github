import { CATALOG } from '../src/data/catalog.ts';
import { writeFile, readFile } from 'node:fs/promises';
const output = 'src/data/archive-years.json';
const index = JSON.parse(await readFile(output, 'utf8').catch(() => '{}'));
const sources = CATALOG.filter(
  (m) => m.formats.includes('archives') && /^https:\/\/olimpiada\.ru\/activity\/\d+\/tasks\/?$/.test(m.url),
);
let succeeded = 0;
async function scan() {
  for (;;) {
    const row = sources.shift();
    if (!row) return;
    try {
      const res = await fetch(row.url, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': 'OlympRadarBot/1.0 (+https://olymp-radar-pro.surge.sh)' },
      });
      if (res.status === 429) {
        sources.length = 0;
        return;
      }
      if (!res.ok) continue;
      const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, '');
      const path = new URL(row.url).pathname.replace(/\/$/, '');
      const years = new Set();
      for (const [, value] of html.matchAll(/<a\s[^>]*?href=["'](\/activity\/\d+\/tasks\/\d{4}[^"']*)["']/gi)) {
        const url = new URL(value, row.url);
        if (url.pathname.startsWith(path + '/') && /^\d{4}$/.test(url.pathname.split('/').at(-1)))
          years.add(Number(url.pathname.split('/').at(-1)));
      }
      if (years.size) {
        index[row.id] = [...years].sort((a, b) => b - a);
        succeeded++;
      }
    } catch {
      console.warn('Пропуск', row.id);
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
}
await Promise.all([scan(), scan(), scan()]);
if (succeeded)
  await writeFile(output, JSON.stringify(Object.fromEntries(Object.entries(index).sort()), null, 2) + '\n');
console.log('Обновлено архивов', succeeded, 'в индексе', Object.keys(index).length);
