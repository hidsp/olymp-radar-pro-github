import { useState } from 'react';
import { BY_ID } from '../data/catalog';
import { LEVEL_BY_ID } from '../data/taxonomy';
const rights = [
  ['hse-econ-olymp', 'Экономика', 'Математика', 'Победители', 'Победители и призёры'],
  ['hse-english', 'Иностранный язык', 'Иностранный язык', 'В этой строке не указано', 'Победители и призёры'],
  ['lomonosov', 'Математика', 'Математика', 'Победители', 'Победители и призёры'],
];
export function Compare({ open }: { open: (id: string) => void }) {
  const [kind, choose] = useState('all');
  return (
    <details className="season">
      <summary>Подбор под вуз · НИУ ВШЭ, Москва</summary>
      <p>
        Архив приёма 2026 года. Выборка из таблицы по менеджменту, 38.03.02. Результат за 11 класс, подтверждение
        от 75 баллов. Правила различаются по программам и году приёма. Уровень сложности указан по каталогу
        OlympRadar.
      </p>
      <div className="study-tools">
        <label>
          Льгота{' '}
          <select value={kind} onChange={(e) => choose(e.target.value)}>
            <option value="all">Все варианты</option>
            <option value="bvi">БВИ</option>
            <option value="100">100 баллов</option>
          </select>
        </label>
        <a
          className="btn-link"
          href="https://ba.hse.ru/mirror/pubs/share/1131719659#page=32"
          target="_blank"
          rel="noopener noreferrer"
        >
          Официальная таблица НИУ ВШЭ
        </a>
      </div>
      {rights
        .filter((r) => kind !== 'bvi' || r[3] === 'Победители')
        .map(([id, topic, exam, bvi, score]) => {
          const m = BY_ID.get(id);
          if (!m) return null;
          return (
            <article key={id} className="compare-row">
              <button className="chip" onClick={() => open(id)}>
                {m.title} · {topic}
              </button>
              <p>
                {LEVEL_BY_ID[m.level].label} · {exam} · БВИ — {bvi.toLowerCase()} · 100 баллов —{' '}
                {score.toLowerCase()}
              </p>
            </article>
          );
        })}
    </details>
  );
}
