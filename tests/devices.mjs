import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server = await preview({ preview: { host: '127.0.0.1', port: 4191, strictPort: true } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const root = 'http://127.0.0.1:4191/';
try {
  const a = await browser.newPage(),
    b = await browser.newPage();
  const click = (page, text) => page.getByRole('button', { name: text, exact: true }).click();
  const errors = [];
  for (const page of [a, b]) {
    page.setDefaultTimeout(18000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://www.youtube-nocookie.com/**', (r) =>
      r.fulfill({ body: '<!doctype html><title>Offline test</title>', contentType: 'text/html' }),
    );
  }
  await a.goto(root + '#/catalog');
  await a.waitForFunction(() => localStorage.getItem('orp-live-catalog'));
  await a.locator('#catalog-query').fill('Линейная алгебра');
  await click(a, 'MIT · Линейная алгебра');
  const list = a.getByLabel('Лекции курса');
  await list.waitFor();
  assert.equal(await list.locator('option').count(), 35);
  await a.getByLabel('Конспект урока').fill('Первая лекция');
  await list.selectOption('1');
  assert.equal(await a.getByLabel('Конспект урока').inputValue(), '');
  await a.getByLabel('Конспект урока').fill('Вторая лекция');
  await list.selectOption('0');
  assert.equal(await a.getByLabel('Конспект урока').inputValue(), 'Первая лекция');
  console.log('MIT lecture selection and separate notes OK');
  await a.goto('about:blank');
  for (const page of [a, b]) {
    await page.goto(root + '#/track');
    await page.getByText('Обмен с устройствами и друзьями', { exact: true }).click();
    await page.getByText('Прямая передача по Wi-Fi', { exact: true }).click();
    page.on('dialog', (d) => d.accept());
  }
  await click(a, 'Создать приглашение');
  const transfer = async (p, q) => {
    const code = await p.getByLabel('Ваш код').inputValue();
    const desc = JSON.parse(atob(code));
    console.log(desc.type, desc.sdp.match(/a=candidate/g)?.length, desc.sdp.includes('.local'));
    await q.getByLabel('Код второго устройства').fill(code);
  };
  const unavailable = a.getByText(/Нет адреса для прямой связи/);
  await a.getByLabel('Ваш код').or(unavailable).waitFor();
  if (await unavailable.isVisible()) {
    assert.equal(await a.getByLabel('Ваш код').count(), 0);
    console.log('No host candidate, JSON fallback verified');
  } else {
    await transfer(a, b);
    await click(b, 'Ответить на приглашение');
    await transfer(b, a);
    await click(a, 'Принять ответ');
    await click(a, 'Передать профиль');
    await click(b, 'Принять профиль');
    await b.getByText('Профиль принят', { exact: true }).waitFor();
    const profile = await b.evaluate(() => JSON.parse(localStorage.getItem('orp-profile-v1')));
    assert.ok(Object.values(profile.lessons).some((x) => x.note === 'Вторая лекция'));
    assert.deepEqual(errors, []);
    console.log('Direct WebRTC profile transfer between isolated browser contexts OK');
    for (const page of [a,b]) {
      await page.goto(root+'#/plan');
      await click(page,'Собрать план');
      await page.getByText('Редактировать план вдвоём',{exact:true}).click();
    }
    await click(a,'Создать приглашение');
    await a.getByLabel('Ваш код').waitFor();
    await transfer(a,b);
    await click(b,'Ответить на приглашение');
    await b.getByLabel('Ваш код').waitFor();
    await transfer(b,a);
    await click(a,'Принять ответ');
    await click(a,'Открыть мой план для двоих');
    await b.getByLabel('Общая цель').waitFor();
    await a.getByLabel('Общая цель').fill('Новая общая цель');
    await b.getByLabel('Название недели').fill('Общая первая неделя');
    await b.waitForFunction(()=>Array.from(document.querySelectorAll('textarea')).some(e=>e.value==='Новая общая цель'));
    await a.waitForFunction(()=>Array.from(document.querySelectorAll('textarea')).some(e=>e.value==='Общая первая неделя'));
    await click(b,'Сохранить у себя');
    const saved=await b.evaluate(()=>JSON.parse(localStorage.getItem('orp-profile-v1')));
    assert.ok(Object.values(saved.plans).some(p=>p.goal==='Новая общая цель'));
    console.log('Collaborative plan independent edits and saved profile OK');
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
