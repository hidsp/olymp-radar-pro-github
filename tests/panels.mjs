import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
async function withPanel(root, outDir, test) {
  const server = await preview({
    configFile: false,
    root,
    build: { outDir },
    preview: { host: '127.0.0.1', port: 4179, strictPort: true },
  });
  const page = await browser.newPage({ viewport: { width: 720, height: 800 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await test(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    await new Promise((resolve) => server.httpServer.close(resolve));
  }
}
try {
  await withPanel('apps/desktop', 'dist', async (page) => {
    await page.addInitScript(() => {
      window.chrome = window.chrome || {};
      window.chrome.webview = new EventTarget();
      window.output = [];
      window.chrome.webview.postMessage = (data) => window.output.push(data);
    });
    const send = (data) =>
      page.evaluate((msg) => {
        window.chrome.webview.dispatchEvent(new MessageEvent('message', { data: msg }));
      }, data);
    await page.goto('http://127.0.0.1:4179/');
    await page.waitForFunction(() => window.output.some((msg) => msg.kind === 'ready'));
    const data = JSON.parse(await readFile('sample.json', 'utf8'));
    await send({ kind: 'init', data });
    await page.waitForFunction(() => document.querySelector('canvas')?.width > 500);
    await page.getByText('2 / 2', { exact: true }).waitFor();
    await page
      .getByText(/Доступно офлайн/)
      .first()
      .waitFor();
    await send({ kind: 'note', id: 'orp-market', data: 'Экспорт заметки' });
    await page.waitForFunction(() =>
      window.output.some(
        (msg) => msg.kind === 'profile' && msg.data.lessons['orp-market'].note === 'Экспорт заметки',
      ),
    );
    await send({ kind: 'split' });
    await page.locator('.katex').first().waitFor();
    await send({ kind: 'show', data: 'plan' });
    await page.locator('.plan-result').waitFor();
    await send({ kind: 'show', data: 'library' });
    await page.locator('.shelf').waitFor();
    await send({ kind: 'show', data: 'profile' });
    await page.getByLabel('Ссылка на план или подборку').waitFor();
    console.log('Desktop document, notes, plan, practice and import controls OK');
  });
  await withPanel('apps/android/lab', '../app/src/main/assets/lab', async (page) => {
    await page.goto('http://127.0.0.1:4179/');
    for (const [source, expected] of [
      ['80*40-40**2-100', '1500'],
      ['[typeof fetch,typeof localStorage,typeof document]', '["undefined","undefined","undefined"]'],
      ['while(true){}', 'Ошибка'],
    ]) {
      await page.locator('textarea').fill(source);
      await page.locator('button').click();
      await page.waitForFunction(() => !document.querySelector('output').textContent.includes('Вычисление'));
      assert.ok((await page.locator('output').textContent()).startsWith(expected));
    }
    console.log('Android QuickJS sandbox isolation and time limit OK');
    await page.locator('select').selectOption('python');
    await page.locator('button').click();
    await page.waitForFunction(()=>document.querySelector('output').textContent==='120',null,{timeout:50000});
    console.log('Android local Pyodide panel OK');
  });
} finally {
  await browser.close();
}
