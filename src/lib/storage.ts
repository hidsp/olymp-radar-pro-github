import { useCallback, useEffect, useRef, useState } from 'react';

export function usePersistentState<T>(
  key: string,
  initial: T,
  sanitize?: (value: unknown) => T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw) as unknown;
      return sanitize ? sanitize(parsed) : (parsed as T);
    } catch {
      return initial;
    }
  });

  // Запись откладываем: заметки в треке не должны писать в localStorage на каждое нажатие.
  const first = useRef(true);
  const pending = useRef<T | null>(null);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pending.current = state;
    const timer = window.setTimeout(() => {
      pending.current = null;
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        /* хранилище может быть недоступно в приватном режиме */
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [key, state]);

  // Быстрое закрытие вкладки не должно терять заметки: остаток дебаунса сбрасываем перед выгрузкой.
  useEffect(() => {
    const flush = () => {
      if (pending.current === null) return;
      try {
        localStorage.setItem(key, JSON.stringify(pending.current));
        pending.current = null;
      } catch {
        /* noop */
      }
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [key]);

  return [state, setState];
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* noop */
  }
}

export function useCopy(): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  const copy = useCallback(async (text: string) => {
    const fallbackCopy = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      // Устаревший execCommand возвращает false, когда копирование запрещено.
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    };
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = fallbackCopy();
    }
    // «Скопировано» показываем только при реальном успехе.
    if (!ok) return;
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }, []);

  return [copied, copy];
}
