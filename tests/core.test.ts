import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decode, snapshot } from '../src/lib/profile';
import { askAi } from '../src/lib/fallback';
import { resource } from '../src/lib/media';
import { CATALOG, META, BY_ID, SUBJECT_COUNTS } from '../src/data/catalog';
import { parseItems, mergeLive } from '../src/lib/live';
import { buildPlan } from '../src/lib/plan';

const live = JSON.parse(readFileSync('public/data/catalog-live.json', 'utf8')).items;
const model = { enabled: false, baseUrl: 'https://example.org/v1', model: 'test', apiKey: '' };
test('only allowlisted hosts create frames', () => {
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,test',
    'https://youtube.com.attacker.test/watch?v=abcdefghijk',
    'https://user@youtube.com/watch?v=abcdefghijk',
    'https://www.youtube.com/watch?v=abc',
    'http://test.com/file.mp4',
    '//example.org/file.pdf',
  ])
    assert.equal(resource(bad), null);
  assert.equal(resource('https://youtu.be/abcdefghijk?t=42')?.kind, 'youtube');
  assert.equal(resource('https://vkvideo.ru/video-23_45')?.kind, 'vk');
  assert.equal(resource('https://rutube.ru/video/' + 'a'.repeat(32) + '/')?.kind, 'rutube');
  assert.equal(resource('https://edu.example/course.MP4?v=3')?.kind, 'mp4');
  assert.equal(resource('/lessons/market.pdf')?.kind, 'pdf');
});
test('legacy backup upgrades without losing notes', () => {
  const row = { id: 'orp-market', status: 'active', note: 'Спрос', addedAt: new Date().toISOString() };
  const p = decode({ exportedAt: row.addedAt, items: [row] });
  assert.deepEqual(p.track[row.id], row);
  const plan = buildPlan({ subject: 'economics', grade: '10', level: 'advanced', weeks: 8, hours: 6 }, CATALOG);
  assert.deepEqual(decode(JSON.parse(JSON.stringify({ ...p, plan }))).plan, plan);
});
test('reject corruption, secrets and incompatible versions', () => {
  for (const patch of [
    { version: 2 },
    { plan: {} },
    { apiKey: 'secret' },
    { lessons: { x: { position: -1 } } },
    { theme: 'wrong' },
    { track: { constructor: {} } },
  ])
    assert.throws(() => decode({ ...snapshot(), ...patch }));
});
test('catalog rejects invalid rows, handles duplicate imports and refreshes counts', () => {
  assert.equal(parseItems(live).length, live.length);
  for (const patch of [
    { id: '__proto__' },
    { url: 'javascript:123' },
    { url: 'https://a:b@example.org' },
    { subject: 'invalid' },
  ])
    assert.deepEqual(parseItems([{ ...live[0], ...patch }]), []);
  mergeLive(parseItems(live));
  const n = CATALOG.length;
  mergeLive(parseItems(live));
  assert.equal(n, CATALOG.length);
  assert.equal(n, META.total);
  assert.equal(n, BY_ID.size);
  assert.equal(
    n,
    Object.values(SUBJECT_COUNTS).reduce((a, b) => a + b, 0),
  );
  for (const m of CATALOG) assert.match(m.url, /^(https?:\/\/|\/lessons\/)/);
});
test('offline fuzzy search returns real catalog rows', async () => {
  const picks = await askAi(model, 'эконмика', 'economics', 'all');
  assert.ok(picks.length);
  assert.ok(picks.every((r) => BY_ID.get(r.id)?.subject === 'economics'));
});
test('API failure and fabricated ids cannot inject links', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('offline');
  });
  for (const failure of [true, false]) {
    if (!failure)
      mock.mock.mockImplementation(async () =>
        Response.json({ choices: [{ message: { content: '{"ids":["fake"]}' } }] }),
      );
    const results = await askAi({ ...model, enabled: true }, 'монополия', 'all', 'all');
    assert.ok(results.length);
    assert.ok(results.every((m) => BY_ID.get(m.id)?.url === m.url));
  }
  assert.equal(mock.mock.callCount(), 2);
});

import { schedule, calendar } from '../src/lib/schedule';
import { parseDeadline } from '../src/data/catalog';
import { encodeShare, parseShare } from '../src/components/Share';
test('catch up after missed lessons; preserve rest days and completed tasks', () => {
  const plan = buildPlan({ subject: 'math', grade: '10', level: 'basic', weeks: 4, hours: 4 }, CATALOG);
  const rows = schedule({ ...plan, start: '2026-01-01', completed: [0], daysOff: [6, 0] }, '2026-12-12');
  assert.equal(rows[1].date, '2026-12-14');
  assert.ok(rows[0].done);
  assert.ok(rows[2].date > rows[1].date);
  assert.doesNotMatch(
    calendar([{ date: '2026-12-14', title: 'Тема\nBEGIN:VEVENT' }], 'math'),
    /\r\nBEGIN:VEVENT\r\nEND:VEVENT/,
  );
  assert.equal(parseDeadline('до 31 февраля', new Date(2026, 1, 1)), null);
  assert.equal(parseDeadline('до 10 января 2027', new Date(2026, 11, 1))?.getFullYear(), 2027);
});
test('shared plans and lists round-trip, foreign payloads fail closed', async () => {
  const data = { kind: 'list' as const, name: 'Микроэкономика', ids: ['orp-market'] };
  assert.deepEqual(await parseShare(await encodeShare(data)), data);
  await assert.rejects(parseShare('corrupt'));
});
import { related } from '../src/lib/concepts';
test('concept search links market participants to indirect taxes', () => {
  assert.ok(
    related('Сколько получит продавец, если платит покупатель?', CATALOG)
      .slice(0, 4)
      .some((m) => m.id === 'orp-market'),
  );
});
import { seal, unseal } from '../src/lib/privateShare';
test('encrypted invitations reject a different group password', async () => {
  const plan = buildPlan({ subject: 'math', grade: '10', level: 'basic', weeks: 4, hours: 4 }, CATALOG);
  const token = await seal(plan, 'test group 12345');
  assert.deepEqual(await unseal(token, 'test group 12345'), plan);
  await assert.rejects(unseal(token, 'wrong password'));
});

import { publishStatus, readStatus } from '../src/lib/privateShare';
test('group status keeps notes private and refuses another route', async () => {
  const plan = buildPlan({ subject: 'economics', level: 'basic', grade: '10', weeks: 4, hours: 4 }, CATALOG);
  const password = 'example password 123';
  const token = await publishStatus('Участник', { ...plan, completed: [1] }, password);
  assert.deepEqual((await readStatus(token, plan, password)).weeks, [1]);
  await assert.rejects(readStatus(token, { ...plan, goal: 'Другой план' }, password));
  await assert.rejects(readStatus(token, plan, 'example password 124'));
});
