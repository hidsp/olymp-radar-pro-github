import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { transfer, clearPartial } from '../src/lib/transfer';
import { discoverOllama } from '../src/lib/models';
import { callChat } from '../src/lib/fallback';

function prepareCache(t: TestContext) {
  const values = new Map<string, Response>();
  const cache = {
    match: async (k: string) => values.get(k)?.clone(),
    put: async (k: string, r: Response) => values.set(k, r),
    keys: async () => [...values.keys()].map((url) => ({ url })),
    delete: async (key: { url: string }) => values.delete(key.url),
  };
  Object.assign(globalThis, {
    location: { origin: 'https://study.invalid' },
    caches: { open: async () => cache },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'caches');
    Reflect.deleteProperty(globalThis, 'location');
  });
  return values;
}

for (const changed of [false, true]) {
  test(
    changed
      ? 'resume discards stale chunks when ETag changes'
      : 'resume reuses a complete verified middle chunk',
    async (t) => {
      const cache = prepareCache(t);
      const size = 2 * 1024 * 1024;
      const url = 'https://assets.invalid/lecture.mp4';
      const calls: number[] = [];
      let pass = 1;
      t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
        const match = new Headers(init.headers).get('Range')!.match(/^bytes=(\d+)-(\d+)$/)!;
        const start = Number(match[1]);
        calls.push(start);
        if (pass === 1 && start === 2 * size) throw Error('disconnected');
        const revision = changed ? pass : 1;
        const end = Math.min(Number(match[2]), 2 * size + 8);
        return new Response(new Uint8Array(end - start + 1).fill(revision), {
          status: 206,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Range': 'bytes ' + start + '-' + end + '/' + (2 * size + 9),
            ETag: '"' + revision + '"',
          },
        });
      });
      await assert.rejects(transfer(url, 'm'), /disconnected/);
      assert.equal(cache.size, 1);
      pass = 2;
      const blob = await transfer(url, 'm');
      assert.equal(blob.size, 2 * size + 9);
      assert.equal(calls.filter((n) => n === size).length, changed ? 2 : 1);
      assert.ok(new Uint8Array(await blob.arrayBuffer()).every((b) => b === (changed ? 2 : 1)));
      await clearPartial('m');
      assert.equal(cache.size, 0);
    },
  );
}

test('Ollama picks the smallest installed chat model and handles unavailable service', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/tags');
    return Response.json({
      models: [
        { name: 'large', size: 2000 },
        { name: 'embed', size: 4 },
        { name: 'small', size: 200 },
      ],
    });
  });
  assert.equal(await discoverOllama(), 'small');
  mock.mock.mockImplementation(async () => new Response('', { status: 503 }));
  await assert.rejects(discoverOllama());
});

test('BYOK confines credentials to the configured endpoint and never follows redirects', async (t) => {
  const settings = {
    enabled: true,
    model: 'test',
    baseUrl: 'https://chat.invalid/v1',
    apiKey: crypto.randomUUID(),
  };
  const mock = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://chat.invalid/v1/chat/completions');
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert.equal(init.cache, 'no-store');
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer ' + settings.apiKey);
    assert.ok(!String(init.body).includes(settings.apiKey));
    return Response.json({ choices: [{ message: { content: 'ok' } }] });
  });
  assert.equal(await callChat(settings, [], 0.1), 'ok');
  for (const address of ['http://chat.invalid', 'https://user@example.com', 'https://chat.invalid/?q=1']) {
    await assert.rejects(callChat({ ...settings, baseUrl: address }, [], 0.1));
  }
  assert.equal(mock.mock.callCount(), 1);
});
