// Поиск новых материалов для базы через бесплатную модель (Pollinations).
// Запуск: node find-new-materials.mjs [math,physics,informatics]
// Скрипт ничего не добавляет в базу сам: проверяет ссылки и складывает кандидатов в new-materials.json.

import { readFileSync, writeFileSync } from 'node:fs';

const DATA_FILES = ['olympiads', 'olympiads-extra', 'platforms', 'platforms-extra'].map((name) => `src/data/${name}.ts`);
const SUBJECTS = {
  math: 'математика',
  physics: 'физика',
  informatics: 'информатика и программирование',
  economics: 'экономика',
  finance: 'финансовая грамотность',
  chemistry: 'химия',
  biology: 'биология',
  astronomy: 'астрономия',
  law: 'право',
  social: 'обществознание',
  history: 'история',
  literature: 'литература',
  russian: 'русский язык',
  english: 'английский язык',
  linguistics: 'лингвистика',
  geography: 'география',
  robotics: 'робототехника',
  ai: 'искусственный интеллект и машинное обучение',
};

const args = process.argv.slice(2).join(',').split(',').map((s) => s.trim()).filter(Boolean);
const subjectIds = args.length ? args.filter((id) => SUBJECTS[id]) : ['math', 'physics', 'informatics', 'economics', 'chemistry', 'biology'];

const normalizeUrl = (value) => {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
};
const normalizeTitle = (value) =>
  value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim();

const sources = DATA_FILES.map((file) => readFileSync(file, 'utf8')).join('\n');
const knownUrls = new Set([...sources.matchAll(/url:\s*'([^']+)'/g)].map((match) => normalizeUrl(match[1])));
const knownTitles = new Set([...sources.matchAll(/title:\s*'([^']+)'/g)].map((match) => normalizeTitle(match[1])));
const knownDomains = [...new Set([...knownUrls].map((value) => value.split('/')[0]))].slice(0, 80);

const knownDomainSet = new Set([...knownUrls].map((value) => value.split('/')[0]));
const isKnown = (item) => {
  const url = normalizeUrl(item.url);
  if (knownUrls.has(url) || knownDomainSet.has(url.split('/')[0])) return true;
  const title = normalizeTitle(item.title);
  return [...knownTitles].some((known) => known.length >= 8 && (title.includes(known) || known.includes(title)));
};

async function askSubject(subjectId) {
  const label = SUBJECTS[subjectId];
  const prompt = `Найди 5 реальных бесплатных публичных ресурсов для подготовки школьников к олимпиадам по предмету «${label}», доступных из РФ без VPN. Уже известные домены не предлагать: ${knownDomains.join(', ')}. Верни строго JSON {"items":[{"title":string,"url":string,"why":string}]}, без пояснений. Не выдумывай URL.`;
  const response = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'Ты методист по олимпиадной подготовке. Отвечаешь только валидным JSON.' },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? '';
  const jsonText = content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1);
  const parsed = JSON.parse(jsonText);
  return (parsed.items ?? []).filter((item) => item.title && item.url).filter((item) => !isKnown(item));
}

async function checkUrl(value) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return { ok: false, status: 'bad-protocol' };
    const response = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126' },
      signal: AbortSignal.timeout(15000),
    });
    const html = await response.text();
    const pageTitle = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1] ?? '').replace(/\s+/g, ' ').trim();
    return { ok: response.status < 400, status: response.status, pageTitle };
  } catch (error) {
    return { ok: false, status: error.message, pageTitle: '' };
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
for (const [index, subjectId] of subjectIds.entries()) {
  if (index > 0) await sleep(47000);
  process.stdout.write(`\n[${SUBJECTS[subjectId]}] запрашиваю модель… `);
  let items = [];
  try {
    items = await askSubject(subjectId);
    console.log(`кандидатов: ${items.length}`);
  } catch (error) {
    console.log(`ошибка: ${error.message}`);
    continue;
  }
  for (const item of items) {
    const check = await checkUrl(item.url);
    const row = { subject: subjectId, ...item, httpStatus: check.status, live: check.ok };
    results.push(row);
    console.log(`  ${check.ok ? 'OK ' : 'BAD'} ${check.status} · ${item.url} · ${item.title}`);
  }
}

const live = results.filter((row) => row.live);
writeFileSync('new-materials.json', JSON.stringify({ generatedAt: new Date().toISOString(), checked: results.length, live, all: results }, null, 2));
console.log(`\nЖивых кандидатов: ${live.length} из ${results.length}. Отчёт: new-materials.json`);
