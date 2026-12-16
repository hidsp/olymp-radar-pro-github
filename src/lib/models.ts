import type { MLCEngineInterface } from '@mlc-ai/web-llm';
let engine: MLCEngineInterface | null = null;
export async function activateGPU(onProgress: (s: string) => void) {
  const gpu = (
    navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> };
    }
  ).gpu;
  const adapter = await gpu?.requestAdapter();
  if (!adapter) throw Error('GPU unavailable');
  const { CreateMLCEngine } = await import('@mlc-ai/web-llm');
  const model = adapter.features.has('shader-f16') ? 'Qwen3-0.6B-q4f16_1-MLC' : 'Qwen3-0.6B-q4f32_1-MLC';
  await releaseGPU();
  engine = await CreateMLCEngine(model, {
    initProgressCallback: (r) => onProgress(r.text),
  });
  return model;
}
export async function gpuReply(messages: { role: 'system' | 'user'; content: string }[]) {
  if (!engine) await activateGPU(() => {});
  if (!engine) throw Error('Подключите WebGPU в «Моём треке».');
  const r = await engine.chat.completions.create({
    messages,
    max_tokens: 600,
    temperature: 0.2,
  });
  return r.choices[0].message.content ?? '';
}
export async function releaseGPU() {
  const old = engine;
  engine = null;
  await old?.unload();
}
export async function listOllama(vectors = false) {
  const res = await fetch('http://127.0.0.1:11434/api/tags', {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw Error('Ollama unavailable');
  const data = await res.json();
  const models = data.models
    .filter(
      (m: { name: string }) =>
        m &&
        typeof m.name === 'string' &&
        m.name.trim() &&
        m.name.length <= 200 &&
        !/rerank/i.test(m.name) &&
        /embed|bge-m3|multilingual-e5/i.test(m.name) === vectors,
    )
    .sort((a: { size: number }, b: { size: number }) => a.size - b.size);
  if (!models.length) throw Error('No models');
  return [...new Set<string>(models.map((m: { name: string }) => m.name))];
}
export async function discoverOllama() {
  return (await listOllama())[0];
}
