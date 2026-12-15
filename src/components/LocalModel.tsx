import { useState } from 'react';
import { activateGPU, discoverOllama, releaseGPU } from '../lib/models';
import type { AiSettings } from '../types';
export function LocalModel({ ai, set }: { ai: AiSettings; set: (s: AiSettings) => void }) {
  const [status, update] = useState(''),
    [busy, wait] = useState(false);
  async function connect(gpu: boolean) {
    wait(true);
    update('Проверяем устройство…');
    try {
      const model = gpu ? await activateGPU(update) : await discoverOllama();
      set({ baseUrl: gpu ? 'webgpu:local' : 'http://127.0.0.1:11434/v1', model, enabled: true, apiKey: '' });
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
        Ollama выберет небольшую установленную модель. WebGPU загрузит Qwen3 0.6B на это устройство, для первого
        запуска потребуется несколько сотен МБ. Подключение заменит текущие настройки модели и очистит сохранённый
        ключ.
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
            void releaseGPU();
            set({ ...ai, enabled: false });
            update('Модель отключена');
          }}
        >
          Отключить модель
        </button>
      </div>
      <p role="status">{status}</p>
    </details>
  );
}
