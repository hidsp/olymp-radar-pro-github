import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const server = await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  const btn = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const close = async () => {
    await btn('Закрыть карточку').click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
  };
  const root = 'http://127.0.0.1:4173/';
  await page.goto(root + '#/track');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.waitForFunction(() => localStorage.getItem('orp-live-catalog'));
  for (const width of [320, 360, 412, 820, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + width);
  }
  console.log('shell and responsive layout OK');
  await btn(/^PDF ·/).click();
  await page.getByText('1 / 2', { exact: true }).waitFor();
  await btn('Далее').click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('orp-profile-v1'))?.lessons['orp-market']?.position === 2,
  );
  await btn('Добавить закладку').click();
  await page.getByLabel('Конспект урока').fill('Налоговый клин');
  await btn('Скачать для офлайна').click();
  await page
    .getByRole('dialog')
    .getByText(/Доступно офлайн/)
    .waitFor();
  await btn('Добавить в трек').click();
  await page.getByLabel('Заметка о материале', { exact: true }).fill('Проверить налог');
  await close();
  console.log('PDF and notes OK');
  await btn(/^MP4 ·/).click();
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 1);
  await page.locator('video').evaluate((v) => {
    v.currentTime = 12.25;
  });
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('orp-profile-v1')).lessons['orp-monopoly']?.position === 12.25,
  );
  await btn('Скачать для офлайна').click();
  await page
    .getByRole('dialog')
    .getByText(/Доступно офлайн/)
    .waitFor();
  await close();
  await context.setOffline(true);
  await page.reload();
  await btn(/^MP4 ·/).click();
  await page.waitForFunction(() => document.querySelector('video')?.currentTime === 12.25);
  await close();
  await btn(/^PDF ·/).click();
  await page.getByText('2 / 2', { exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 400);
  assert.equal(await page.getByLabel('Конспект урока').inputValue(), 'Налоговый клин');
  await btn('Стр. 2').waitFor();
  assert.equal(await page.getByLabel('Заметка о материале', { exact: true }).inputValue(), 'Проверить налог');
  await close();
  console.log('offline reload, PDF page and MP4 position OK');
  const dl = page.waitForEvent('download');
  await btn('Экспорт JSON').click();
  const data = await readFile(await (await dl).path());
  assert.equal(JSON.parse(data).version, 1);
  assert.ok(!data.toString().includes('apiKey'));
  const upload = (buffer) =>
    page.locator('input[type=file]').setInputFiles({ name: 'profile.json', mimeType: 'application/json', buffer });
  await upload(Buffer.from('{"version":99}'));
  await page.getByText(/Проверьте версию/).waitFor();
  page.once('dialog', (d) => d.accept());
  await upload(data);
  await page.getByText('Копия восстановлена.').waitFor();
  await page.goto(root + '#/');
  await page.locator('#ai-query').fill('эконмика');
  await btn('Подобрать').click();
  await page.locator('.ai-picks button').first().click();
  await close();
  await page.goto(root + '#/plan');
  await btn('Собрать план').click();
  await btn('Сбросить план').waitFor();
  await page.getByRole('combobox', { name: 'Предмет' }).selectOption('economics');
  await btn('Собрать план').click();
  await page
    .locator('.plan-result h2')
    .getByText(/Эконом/)
    .waitFor();
  await btn('Поделиться').click();
  await page.getByLabel('Ссылка для обмена').waitFor();
  const address = await page.getByLabel('Ссылка для обмена').inputValue();
  assert.ok(address.startsWith(root + '#/track?share='));
  await page.goto(address);
  page.once('dialog', (d) => d.accept());
  await btn('Импортировать по ссылке').click();
  await btn('Решать задачи').click();
  await page.locator('.katex').waitFor();
  await page.getByLabel('Числовой ответ').fill('32');
  await btn('Проверить').click();
  await page.getByText(/Ответ не совпал/).waitFor();
  await page.getByLabel('Числовой ответ').fill('33');
  await btn('Проверить').click();
  await page.getByText(/Верно. Задача/).waitFor();
  await page.getByText('Песочница JavaScript', { exact: true }).click();
  await btn('Выполнить код').click();
  await page.getByText('1500', { exact: true }).waitFor();
  await page.getByLabel('Код JavaScript').fill('typeof fetch + " " + typeof localStorage');
  await btn('Выполнить код').click();
  await page.getByText(/undefined undefined/).waitFor();
  await page.keyboard.press('Control+k');
  await page.locator('#catalog-query').waitFor();
  await page.setViewportSize({ width: 320, height: 780 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'catalog overflow');
  assert.deepEqual(errors, []);
  console.log('profile, offline search, planner OK');
} finally {
  await browser?.close();
  server.httpServer.close();
}
