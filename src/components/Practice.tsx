import { CodeLab } from './CodeLab';
import { Graph } from './Graph';
import { Tutor } from './Tutor';
import { useEffect, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { problems } from '../data/problems';
import { patch, useProfile } from '../lib/profile';
import { day, plus } from '../lib/schedule';
import { SUBJECT_BY_ID } from '../data/taxonomy';
import type { SubjectId } from '../types';
const blank = { stars: false, mistakes: 0, solved: 0, review: day(), last: '' };
export default function Practice({ open }: { open: (id: string) => void }) {
  const { practice, lessons } = useProfile();
  const [mode, setMode] = useState('all'),
    [id, setId] = useState(problems[0].id);
  const [end, setEnd] = useState(0),
    [left, setLeft] = useState(0);
  const [feedback, setFeedback] = useState(''),
    [input, setInput] = useState(''),
    [hint, setHint] = useState(0);
  const [variant, setVariant] = useState<string[]>([]);
  function generate() {
    const source = mode === 'mock' ? problems : list;
    const pool = source.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    if (!pool.length) return;
    setVariant(pool.slice(0, 3).map((p) => p.id));
    setMode('mock');
    select(pool[0].id);
    setEnd(Date.now() + 900000);
  }
  const list =
    mode === 'mock'
      ? variant.map((id) => problems.find((p) => p.id === id)!)
      : problems.filter(
          (p) =>
            mode === 'all' ||
            (mode === 'done' && lessons[p.lesson]?.done) ||
            mode === p.subject ||
            (mode === 'stars' && practice[p.id]?.stars) ||
            (mode === 'errors' && practice[p.id]?.mistakes) ||
            (mode === 'review' && practice[p.id]?.review <= day()),
        );
  const p = problems.find((x) => x.id === id) ?? problems[0];
  const row = practice[p.id] ?? blank;
  function select(id: string) {
    setId(id);
    setFeedback('');
    setHint(0);
    setInput('');
  }
  function update(changes: Partial<typeof blank>) {
    patch({ practice: { ...practice, [p.id]: { ...row, ...changes } } });
  }
  function check() {
    const answer = Number(input.trim().replace(',', '.'));
    if (input.trim() === '' || !Number.isFinite(answer)) {
      setFeedback('Введите число.');
      return;
    }
    const ok = Math.abs(answer - p.answer) < 1e-6;
    update({
      last: input,
      mistakes: row.mistakes + Number(!ok),
      solved: row.solved + Number(ok),
      review: plus(day(), ok ? [1, 3, 7, 14][Math.min(3, row.solved)] : 0),
    });
    setFeedback(
      ok
        ? 'Верно. Задача добавлена в повторение.'
        : 'Ответ не совпал. Проверьте вычисления или откройте подсказку.',
    );
  }
  useEffect(() => {
    if (!end) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [end]);
  return (
    <section className="practice">
      <div className="study-tools">
        <label>
          Подборка{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="all">Все задачи</option>
            <option value="done">По пройденным урокам</option>
            {variant.length > 0 && <option value="mock">Мой вариант</option>}
            <option value="economics">Экономика</option>
            <option value="math">Математика</option>
            <option value="physics">Физика</option>
            <option value="stars">Избранное</option>
            <option value="errors">Журнал ошибок</option>
            <option value="review">Пора повторить</option>
          </select>
        </label>
        <button className="chip" disabled={!list.length} onClick={generate}>
          Собрать вариант
        </button>
        <button className="chip" onClick={() => setEnd(end ? 0 : Date.now() + 900000)}>
          {end ? 'Остановить таймер' : 'Пробник · 15 минут'}
        </button>
        {end > 0 && (
          <b>{left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Время вышло'}</b>
        )}
      </div>
      <div className="study-tools">
        {list.map((x) => (
          <button key={x.id} className="chip" aria-pressed={x.id === id} onClick={() => select(x.id)}>
            {x.topic}
            {practice[x.id]?.solved ? ' ✓' : ''}
            {mode === 'errors' ? ' · ' + practice[x.id].mistakes : ''}
          </button>
        ))}
      </div>
      {!list.length ? (
        <p>В этой подборке пока нет задач.</p>
      ) : !list.includes(p) ? (
        <p>Выберите тему.</p>
      ) : (
        <article className="problem">
          <small>{SUBJECT_BY_ID[p.subject as SubjectId].label} · OlympRadar Pro · CC BY 4.0</small>
          <h3>{p.topic}</h3>
          <div
            className="equation"
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(p.formula, { trust: false, throwOnError: false }),
            }}
          />
          <p>{p.question}</p>
          <form
            className="study-tools"
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
          >
            <input
              aria-label="Числовой ответ"
              inputMode="decimal"
              maxLength={100}
              value={input}
              placeholder="Ответ"
              onChange={(e) => {
                setInput(e.target.value);
                setFeedback('');
              }}
            />
            <button className="btn btn-primary btn-sm" disabled={!!end && !left}>
              Проверить
            </button>
          </form>
          <p role="status">{feedback}</p>
          <p>
            Решено {row.solved} · Ошибок {row.mistakes}
            {row.last ? ' · Последний ответ ' + row.last : ''}
          </p>
          <div className="study-tools">
            <button className="chip" onClick={() => update({ stars: !row.stars })}>
              {row.stars ? 'Убрать из избранного' : 'В избранное'}
            </button>
            <button className="chip" disabled={hint >= p.hints.length} onClick={() => setHint(hint + 1)}>
              Подсказка {hint} / {p.hints.length}
            </button>
            {p.lesson && (
              <button className="chip" onClick={() => open(p.lesson)}>
                Повторить теорию
              </button>
            )}
          </div>
          {p.hints.slice(0, hint).map((s) => (
            <p key={s}>{s}</p>
          ))}
          <Tutor
            key={id + row.last}
            topic={p.topic}
            body={p.formula + ' · ' + p.question}
            solution={p.solution}
            attempt={row.last}
          />
          <details key={id}>
            <summary>Ответ и решение</summary>
            <p>{p.solution}</p>
          </details>
        </article>
      )}
      <Graph />
      <CodeLab />
    </section>
  );
}
