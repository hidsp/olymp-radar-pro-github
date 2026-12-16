import type { Material } from '../types';
const normalize = (input: unknown) => {
  if (!Array.isArray(input) || !input.length || input.length > 8192 || !input.every(Number.isFinite))
    throw Error('vector');
  const norm = Math.sqrt(input.reduce((s, n) => s + n * n, 0));
  if (!norm || !Number.isFinite(norm)) throw Error('norm');
  return Float32Array.from(input, (x) => x / norm);
};
async function embed(model: string, input: string[], signal: AbortSignal) {
  const response = await fetch('http://127.0.0.1:11434/api/embed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    body: JSON.stringify({ model, input }),
  });
  if (!response.ok) throw Error('embed');
  const { embeddings } = await response.json();
  if (!Array.isArray(embeddings) || embeddings.length !== input.length) throw Error('length');
  return embeddings.map(normalize);
}
function describe(m: Material) {
  return [m.title, ...m.tags, m.desc].join(' ').slice(0, 600);
}
let index: { model: string; vectors: Map<string, Float32Array> } | undefined;
export function clearVectors() {
  index = undefined;
}
export async function buildVectors(
  model: string,
  catalog: Material[],
  signal: AbortSignal,
  progress: (percent: number) => void,
) {
  const rows = Array.from(new Set(catalog.map(describe)));
  const vectors = new Map<string, Float32Array>();
  for (let i = 0; i < rows.length; i += 16) {
    const batch = rows.slice(i, i + 16);
    const data = await embed(model, batch, signal);
    data.forEach((v, j) => vectors.set(batch[j], v));
    progress(Math.round((vectors.size * 100) / rows.length));
  }
  signal.throwIfAborted();
  index = { model, vectors };
}
export async function semanticSearch(query: string, rows: Material[]) {
  const active = index;
  if (!active || !query.trim()) return [];
  const [q] = await embed(active.model, [query.slice(0, 800)], AbortSignal.timeout(5000));
  if (index !== active) return [];
  return rows
    .map((m) => {
      const v = active.vectors.get(describe(m));
      return { m, score: v?.length === q.length ? v.reduce((sum, n, i) => sum + n * q[i], 0) : -1 };
    })
    .filter((r) => r.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((r) => r.m);
}
