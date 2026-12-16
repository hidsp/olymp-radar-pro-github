import { buildVectors, clearVectors } from '../lib/vectors';
import { CATALOG } from '../data/catalog';
import { useState, useRef, useEffect } from 'react';
import { activateGPU, listOllama, releaseGPU } from '../lib/models';
import type { AiSettings } from '../types';
export function LocalModel({ ai, set }: { ai: AiSettings; set: (s: AiSettings) => void }) {
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  const [embedding, choose] = useState('');
  const [embeddings, choices] = useState<string[]>([]);
  const [models, options] = useState<string[]>([]);
  const [status, update] = useState(''),
    [busy, wait] = useState(false);
  async function connect(gpu: boolean) {
    wait(true);
    update('Проверяем устройство…');
    try {
      const available = gpu ? [] : await listOllama();
      const model = gpu ? await activateGPU(update) : available.includes(ai.model) ? ai.model : available[0];
      if (!gpu) await releaseGPU();
      clearVectors();
      options(available);
      const vectors = gpu ? [] : await listOllama(true).catch(() => []);
      choices(vectors);
      choose(vectors[0] ?? '');
      set({
        baseUrl: gpu ? 'webgpu:local' : 'http://127.0.0.1:11434/v1',
        model,
        enabled: true,
        apiKey: '',
      });
      update('Подключено · ' + model);
    } catch {
      update(
        gpu
          ? 'Нет поддержки WebGPU или не удалось получить веса. Доступен локальный поиск.'
          : 'Запустите Ollama с установленной моделью и разрешите доступ для этого сайта.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Локальная модель</summary>
      <p>
        Ollama выберет небольшую установленную модель. WebGPU загрузит Qwen3 0.6B на это устройство, для
        первого запуска потребуется несколько сотен МБ. Подключение заменит текущие настройки модели и очистит
        сохранённый ключ.
      </p>
      <div className="study-tools">
        <button className="chip" disabled={busy} onClick={() => void connect(false)}>
          Найти Ollama
        </button>
        <button className="chip" disabled={busy} onClick={() => void connect(true)}>
          Загрузить для WebGPU
        </button>
        <button
          className="chip"
          disabled={busy}
          onClick={() => {
            clearVectors();
            void releaseGPU();
            set({ ...ai, enabled: false });
            update('Модель отключена');
          }}
        >
          Отключить модель
        </button>
      </div>
      {models.length > 0 && ai.enabled && ai.baseUrl === 'http://127.0.0.1:11434/v1' && (
        <label>
          Модель Ollama{' '}
          <select
            disabled={busy}
            value={ai.model}
            onChange={(e) => {
              set({ ...ai, apiKey: '', model: e.target.value });
              update('Выбрана ' + e.target.value);
            }}
          >
            {models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      {ai.enabled && ai.baseUrl === 'http://127.0.0.1:11434/v1' && embeddings.length > 0 && (
        <div>
          <p>
            Поиск по смыслу. В локальную Ollama передаются названия, описания и теги каталога, затем запросы
            поиска. Индекс остаётся в памяти до перезагрузки страницы.
          </p>
          <select
            aria-label="Модель поиска"
            disabled={busy}
            value={embedding}
            onChange={(e) => {
              clearVectors();
              choose(e.target.value);
            }}
          >
            {embeddings.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <button
            className="chip"
            disabled={busy}
            onClick={async () => {
              wait(true);
              clearVectors();
              const controller = new AbortController();
              job.current = controller;
              const timeout = setTimeout(() => controller.abort(), 180000);
              try {
                await buildVectors(embedding, CATALOG, controller.signal, (n) =>
                  update('Индексация · ' + n + '%'),
                );
                update('Поиск по смыслу включён');
              } catch {
                update('Индекс не построен. Доступен текстовый поиск.');
              } finally {
                clearTimeout(timeout);
                wait(false);
                job.current = null;
              }
            }}
          >
            Построить индекс
          </button>
          <button
            className="chip"
            onClick={() => {
              job.current?.abort();
              clearVectors();
              update('Индекс отключён');
            }}
          >
            Отключить поиск по смыслу
          </button>
        </div>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
