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
