import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot } from '../src/lib/profile';
import { reconcile } from '../src/lib/sync';
import { previewUrl, resource } from '../src/lib/media';
test('Independent edits merge, conflicting notes and delete versus edit halt', () => {
  const lesson = {
    note: 'first',
    marks: [],
    position: 0,
    done: false,
    updatedAt: '2026-12-16T08:00:00Z',
  };
  const base = { ...snapshot(), lessons: { x: lesson } };
  const local = { ...base, lessons: { x: { ...lesson, note: 'edited' } } };
  const remote = { ...base, lessons: { x: { ...lesson, position: 30 } } };
  assert.deepEqual(reconcile(base, local, remote).lessons.x, {
    ...lesson,
    position: 30,
    note: 'edited',
  });
  assert.throws(() =>
    reconcile(base, local, {
      ...base,
      lessons: { x: { ...lesson, note: 'other' } },
    }),
  );
  assert.throws(() => reconcile(base, local, { ...base, lessons: {} }));
});
test('Preview allowlist is exact and YouTube playlists are canonical', () => {
  assert.ok(previewUrl('https://stepik.org/'));
  assert.equal(previewUrl('https://stepik.org.evil.org'), null);
  assert.equal(previewUrl('https://stepik.org/redirect'), null);
  assert.equal(
    resource('https://www.youtube.com/playlist?list=PL1234567890')?.url,
    'https://www.youtube-nocookie.com/embed/videoseries?enablejsapi=1&list=PL1234567890',
  );
  assert.equal(resource('https://www.youtube.com/playlist?list=bad%22'), null);
});

import { buildVectors, semanticSearch, clearVectors } from '../src/lib/vectors';
import { CATALOG } from '../src/data/catalog';
test('Semantic search ranks by cosine, applies subject restriction, and clears memory', async (t) => {
  const rows = CATALOG.slice(0, 2);
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    clearVectors();
  });
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/embed');
    assert.equal(options?.credentials, 'omit');
    const { input } = JSON.parse(String(options?.body));
    return Response.json({
      embeddings:
        input.length === 2
          ? [
              [0, 4],
              [1, 0],
            ]
          : [[3, 0]],
    });
  };
  await buildVectors('embeddinggemma', rows, new AbortController().signal, () => {});
  assert.deepEqual(await semanticSearch('экономика', rows), [rows[1]]);
  assert.deepEqual(await semanticSearch('экономика', [rows[0]]), []);
  clearVectors();
  assert.deepEqual(await semanticSearch('экономика', rows), []);
});
