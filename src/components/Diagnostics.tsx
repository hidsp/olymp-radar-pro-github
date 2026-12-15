import { useEffect, useState } from 'react';
import { downloadText } from '../lib/schedule';
function enabled() {
  try {
    return localStorage.getItem('orp-diagnostics') === 'yes';
  } catch {
    return false;
  }
}
export function useDiagnostics() {
  useEffect(() => {
    const count = (e: Event) => {
      if (!enabled()) return;
      const key = e.type === 'error' ? 'orp-errors' : 'orp-rejections';
      try {
        localStorage.setItem(key, String((Number(localStorage.getItem(key)) || 0) + 1));
      } catch {
        /* optional */
      }
    };
    window.addEventListener('error', count);
    window.addEventListener('unhandledrejection', count);
    return () => {
      window.removeEventListener('error', count);
      window.removeEventListener('unhandledrejection', count);
    };
  }, []);
}
export function Diagnostics() {
  const [active, setActive] = useState(enabled);
  return (
    <section className="section">
      <h2>Диагностика</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => {
            try {
              if (e.target.checked) localStorage.setItem('orp-diagnostics', 'yes');
              else for (const k of ['orp-errors', 'orp-rejections', 'orp-diagnostics']) localStorage.removeItem(k);
              setActive(e.target.checked);
            } catch {
              /* unavailable */
            }
          }}
        />{' '}
        Считать ошибки на этом устройстве
      </label>
      <p>Сохраняются только два счётчика. Отчёт не отправляется автоматически. Отключение очищает его.</p>
      {active && (
        <button
          className="chip"
          onClick={() =>
            downloadText(
              'diagnostics.json',
              JSON.stringify({
                errors: Number(localStorage.getItem('orp-errors')) || 0,
                rejections: Number(localStorage.getItem('orp-rejections')) || 0,
              }),
              'application/json',
            )
          }
        >
          Скачать отчёт
        </button>
      )}
    </section>
  );
}
