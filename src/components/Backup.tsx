import { useState } from 'react';
import { decode, save, snapshot } from '../lib/profile';
export function Backup() {
  const [message, setMessage] = useState('');
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot())], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OlympRadar-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function restore(file: File) {
    try {
      if (file.size > 5 * 1024 * 1024) throw Error();
      const input = JSON.parse(await file.text());
      const next = decode(input, snapshot());
      if (
        !confirm(
          'Импортировать трек (' +
            Object.keys(next.track).length +
            '), план и заметки? Данные из файла заменят текущие.',
        )
      )
        return;
      try {
        save(next, true);
        setMessage('Копия восстановлена.');
      } catch {
        setMessage('Не хватает места. Профиль не изменён.');
      }
    } catch {
      setMessage('Проверьте версию и формат JSON. Лимит 5 МБ. Профиль не изменён.');
    }
  }
  return (
    <div className="study-tools">
      <button className="btn btn-secondary btn-sm" onClick={download}>
        Экспорт JSON
      </button>
      <label className="btn btn-secondary btn-sm">
        Импорт JSON
        <input
          className="file-pick"
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void restore(f);
            e.target.value = '';
          }}
        />
      </label>
      <small>Копия включает прогресс, план, заметки и тему. Ключи и файлы остаются на устройстве.</small>
      <span role="status">{message}</span>
    </div>
  );
}
