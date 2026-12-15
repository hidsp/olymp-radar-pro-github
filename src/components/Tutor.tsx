import { createContext, useContext, useState } from 'react';
import { callChat } from '../lib/fallback';
import type { AiSettings } from '../types';
export const TutorSettings = createContext<AiSettings | null>(null);
export function Tutor({
  topic,
  body,
  solution,
  attempt,
}: {
  topic: string;
  body: string;
  solution: string;
  attempt?: string;
}) {
  const ai = useContext(TutorSettings);
  const [answer, setAnswer] = useState(''),
    [busy, setBusy] = useState(false);
  const [card, setCard] = useState(false);
  async function explain() {
    setBusy(true);
    try {
      if (
        !ai?.enabled ||
        (!navigator.onLine && ai.baseUrl !== 'webgpu:local' && !ai.baseUrl.startsWith('http://127.0.0.1:'))
      )
        throw Error();
      const text = await callChat(
        ai,
        [
          {
            role: 'system',
            content:
              'Помоги школьнику понять тему, проверь последний ответ, объясни ход решения без ссылок в 5 предложениях. Не выдумывай содержание внешних материалов.',
          },
          { role: 'user', content: JSON.stringify({ topic, body, solution, attempt }) },
        ],
        0.2,
      );
      if (!text.trim()) throw Error();
      setAnswer(text.slice(0, 2500));
    } catch {
      setAnswer('Локальный разбор · ' + solution);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tutor">
      <div className="study-tools">
        <button className="chip" disabled={busy} onClick={explain}>
          {busy ? 'Разбираем…' : attempt ? 'Разобрать ответ' : 'Объяснить тему'}
        </button>
        <button className="chip" onClick={() => setCard(!card)}>
          Карточка повторения
        </button>
      </div>
      {ai?.enabled && (
        <small>
          При разборе модель получит тему, условие, решение и ваш последний числовой ответ, если он есть.
        </small>
      )}
      {answer && <p role="status">{answer}</p>}
      {card && (
        <details>
          <summary>{body}</summary>
          <p>{solution}</p>
        </details>
      )}
    </div>
  );
}
