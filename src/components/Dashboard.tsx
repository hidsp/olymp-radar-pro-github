import { Exchange } from './Exchange';
import { useState, lazy, Suspense, useEffect } from 'react';
import { BY_ID } from '../data/catalog';
import { SUBJECTS } from '../data/taxonomy';
import { patch, snapshot, useProfile } from '../lib/profile';
import { day, plus } from '../lib/schedule';
import { Share, addList } from './Share';
const Practice = lazy(() => import('./Practice'));
export function useClock(engaged: boolean) {
  useEffect(() => {
    if (!engaged) return;
    let active = Date.now();
    const touch = () => {
      active = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
    for (const event of events) document.addEventListener(event, touch);
    const timer = setInterval(() => {
      if (
        document.hidden ||
        !document.hasFocus() ||
        (Date.now() - active > 180000 && (document.querySelector('video')?.paused ?? true))
      )
        return;
      const { minutes } = snapshot();
      patch({ minutes: { ...minutes, [day()]: (minutes[day()] ?? 0) + 1 } });
    }, 60000);
    return () => {
      clearInterval(timer);
      for (const event of events) document.removeEventListener(event, touch);
    };
  }, [engaged]);
}
export function Dashboard({ open }: { open: (id: string) => void }) {
  const { groups, visits, track, minutes, prefs } = useProfile();
  const ordered = Object.keys(visits)
    .filter((id) => BY_ID.has(id))
    .sort((a, b) => visits[b].localeCompare(visits[a]));
  const [name, setName] = useState(''),
    [show, setShow] = useState(false);
  const dates = Array.from({ length: 42 }, (_, i) => plus(day(), i - 41));
  return (
    <section className="desk">
      <div className="study-tools">
        <button className="btn btn-primary btn-sm" onClick={() => setShow(!show)}>
          {show ? 'Свернуть задачи' : 'Решать задачи'}
        </button>
        {ordered.length > 0 && (
          <button className="chip" onClick={() => open(ordered[0])}>
            Продолжить · {BY_ID.get(ordered[0])?.title}
          </button>
        )}
        <button
          className="chip"
          aria-pressed={prefs.focus}
          onClick={() => patch({ prefs: { ...prefs, focus: !prefs.focus } })}
        >
          Концентрация
        </button>
        <label>
          Шрифт{' '}
          <input
            type="range"
            min="90"
            max="130"
            step="5"
            value={prefs.size}
            onChange={(e) => patch({ prefs: { ...prefs, size: Number(e.target.value) } })}
          />{' '}
          {prefs.size}%
        </label>
      </div>
      <details>
        <summary>Чтение и загрузки</summary>
        <div className="study-tools">
          <label>
            <input
              type="checkbox"
              checked={prefs.split}
              onChange={(e) => patch({ prefs: { ...prefs, split: e.target.checked } })}
            />{' '}
            Теория и задачи рядом
          </label>
          <label>
            <input
              type="checkbox"
              checked={prefs.wifi}
              onChange={(e) => patch({ prefs: { ...prefs, wifi: e.target.checked } })}
            />{' '}
            Загружать уроки только по Wi-Fi
          </label>
          <label>
            Оформление{' '}
            <select
              value={prefs.paper}
              onChange={(e) => patch({ prefs: { ...prefs, paper: e.target.value as typeof prefs.paper } })}
            >
              <option value="classic">Бумага</option>
              <option value="sage">Шалфей</option>
              <option value="blue">Индиго</option>
            </select>
          </label>
        </div>
        <p>
          Если браузер не определяет тип подключения, режим Wi-Fi блокирует скачивание. На узком экране задачи
          появятся под уроком.
        </p>
      </details>
      {show && (
        <Suspense fallback="Открываем задачи…">
          <Practice open={open} />
        </Suspense>
      )}
      <details>
        <summary>Активность · {minutes[day()] ?? 0} мин сегодня</summary>
        <p>Последние шесть недель · {dates.reduce((s, d) => s + (minutes[d] ?? 0), 0)} мин</p>
        <div className="heat">
          {dates.map((d) => (
            <span
              key={d}
              title={d + ' · ' + (minutes[d] ?? 0) + ' мин'}
              style={{ opacity: minutes[d] ? Math.min(1, 0.35 + minutes[d] / 60) : 0.09 }}
            />
          ))}
        </div>
        <div className="study-tools">
          {SUBJECTS.map((s) => {
            const n = ordered.filter((id) => BY_ID.get(id)?.subject === s.id).length;
            return n ? (
              <span key={s.id}>
                {s.label} · {n}
              </span>
            ) : null;
          })}
        </div>
        <h3>Последние материалы</h3>
        <div className="study-tools">
          {ordered.slice(0, 8).map((id) => (
            <button key={id} className="chip" onClick={() => open(id)}>
              {BY_ID.get(id)?.title}
            </button>
          ))}
        </div>
      </details>
      <details>
        <summary>Мои подборки · {Object.keys(groups).length}</summary>
        <form
          className="study-tools"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              addList(name, Object.keys(track));
              setName('');
            }
          }}
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Название подборки"
            maxLength={80}
          />
          <button className="chip" disabled={!Object.keys(track).length}>
            Создать из трека
          </button>
        </form>
        {Object.entries(groups).map(([id, g]) => (
          <div key={id} className="study-tools">
            <strong>{g.name}</strong>
            {g.ids.map((k) => (
              <button key={k} className="chip" disabled={!BY_ID.has(k)} onClick={() => open(k)}>
                {BY_ID.get(k)?.title ?? k}
              </button>
            ))}
            <Share data={{ kind: 'list', ...g }} />
            <button
              className="chip"
              onClick={() => {
                const copy = { ...groups };
                delete copy[id];
                patch({ groups: copy });
              }}
            >
              Убрать подборку
            </button>
          </div>
        ))}
      </details>
      <Exchange />
    </section>
  );
}
