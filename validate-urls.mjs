#!/usr/bin/env node
/**
 * Автономная валидация URL базы OlympRadar Pro.
 * Запуск: node validate-urls.mjs  (или npm run validate)
 *
 * Извлекает все http(s)-URL из src/data/*.ts, дедуплицирует, проверяет их параллельно (10 воркеров),
 * делает HEAD, при 405/403/000 — GET, при сетевой ошибке — один ретрай.
 *
 * Классификация:
 *  - BROKEN     — сайт ответил 404/410: ссылка мертва, её нужно заменить (exit code 2);
 *  - UNREACHABLE — таймаут, DNS, TLS-цепочка, 5xx/429: сайт мог быть временно недоступен из сети
 *                  проверки, это не доказательство битой ссылки (exit code 0, только предупреждение);
 *  - OK         — любой рабочий ответ (2xx/3xx).
 *
 * Пишет отчёт с датой проверки в dist/url-report.txt и корень url-report.txt.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]):/, '$1:'));
const DATA_DIR = path.join(ROOT, 'src', 'data');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CONCURRENCY = 10;
const TIMEOUT_MS = 15000;
const RETRY_DELAY_MS = 1500;

const BROKEN_STATUSES = [404, 410];
const ACCEPT_STATUSES = [];

function extractUrls() {
  const urls = new Set();
  for (const file of fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.ts'))) {
    const text = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
    for (const match of text.matchAll(/https?:\/\/[^\s'"`)]+/g)) {
      urls.add(match[0].replace(/[.,;]+$/, ''));
    }
  }
  const live=JSON.parse(fs.readFileSync(path.join(ROOT,'public/data/catalog-live.json'),'utf8'));
  for(const item of live.items)if(item.url.startsWith('https://'))urls.add(item.url);
  return [...urls].sort();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function attempt(url, method, headers) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': UA, ...headers },
    });
    await response.body?.cancel();
    return { status: response.status, ok: true };
  } catch (error) {
    return { status: 0, ok: false, error: error?.cause?.code || error?.name || 'NETWORK' };
  } finally {
    clearTimeout(timer);
  }
}

async function checkUrl(url) {
  const head = await attempt(url, 'HEAD');
  if (head.ok && (head.status < 400 || ACCEPT_STATUSES.includes(head.status))) {
    return { url, status: head.status, state: 'OK' };
  }
  // Часть сайтов (WolframAlpha, Kaggle) отвечает 404 на HEAD, но нормально отдаёт GET —
  // поэтому BROKEN объявляем только если 404/410 вернул и GET.
  if (!head.ok || !BROKEN_STATUSES.includes(head.status)) {
    const get = await attempt(url, 'GET');
    if (get.ok && (get.status < 400 || ACCEPT_STATUSES.includes(get.status))) {
      return { url, status: get.status, state: 'OK' };
    }
  }

  // Одна повторная попытка: сначала тот же профиль, затем «чистый» браузерный GET —
  // часть сайтов отдаёт разовые ошибки на нестандартный набор заголовков.
  await sleep(RETRY_DELAY_MS);
  const retry = await attempt(url, 'GET');
  if (retry.ok && (retry.status < 400 || ACCEPT_STATUSES.includes(retry.status))) {
    return { url, status: retry.status, state: 'OK' };
  }
  if (retry.ok && BROKEN_STATUSES.includes(retry.status)) {
    const plain = await attempt(url, 'GET', {});
    if (plain.ok && (plain.status < 400 || ACCEPT_STATUSES.includes(plain.status))) {
      return { url, status: plain.status, state: 'OK' };
    }
    return { url, status: retry.status, state: 'BROKEN' };
  }
  const detail = retry.ok ? retry.status : retry.error;
  return { url, status: detail, state: 'UNREACHABLE' };
}

async function main() {
  const urls = extractUrls();
  console.log(`Найдено URL (после дедупликации): ${urls.length}\n`);
  const results = [];
  let index = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (index < urls.length) {
      const current = index++;
      const result = await checkUrl(urls[current]);
      results.push(result);
      const tag = result.state === 'OK' ? 'OK  ' : result.state === 'BROKEN' ? 'DEAD' : 'WARN';
      console.log(`${tag} ${result.status} ${result.url}`);
    }
  });
  await Promise.all(workers);

  const broken = results.filter((r) => r.state === 'BROKEN');
  const unreachable = results.filter((r) => r.state === 'UNREACHABLE');
  const alive = results.filter((r) => r.state === 'OK');
  const now = new Date().toISOString();

  const lines = [
    'OlympRadar Pro — паспорт базы: отчёт валидации ссылок',
    `Дата проверки: ${now}`,
    `Всего URL: ${results.length}; живых: ${alive.length}; битых (404/410): ${broken.length}; временно недоступных: ${unreachable.length}`,
    '',
    '=== BROKEN (404/410 — заменить) ===',
    ...(broken.length ? broken.map((r) => `${r.status}  ${r.url}`) : ['(нет)']),
    '',
    '=== UNREACHABLE (таймаут/DNS/TLS/5xx — повторить позже) ===',
    ...(unreachable.length ? unreachable.map((r) => `${r.status}  ${r.url}`) : ['(нет)']),
    '',
    '=== ALL ===',
    ...results.map((r) => `${r.state.padEnd(11)} ${String(r.status).padEnd(5)} ${r.url}`),
  ];

  for (const target of [path.join(ROOT, 'dist', 'url-report.txt'), path.join(ROOT, 'url-report.txt')]) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, lines.join('\n'), 'utf8');
  }
  console.log(
    `\nОтчёт: url-report.txt — живых ${alive.length}/${results.length}, битых ${broken.length}, недоступных ${unreachable.length}`,
  );
  if (broken.length) {
    console.error('Есть мёртвые ссылки (404/410) — замените их в src/data/*.ts.');
    process.exitCode = 2;
  }
}

main();
