import { useEffect, useState } from 'react';
import { parseDeadline } from '../data/catalog';
import type { Material } from '../types';
import { calendar, day, downloadText } from '../lib/schedule';
import { patch, useProfile } from '../lib/profile';
export function Season({ items, open }: { items: Material[]; open: (id: string) => void }) {
  const { reminders } = useProfile();
  const [now, setNow] = useState(Date.now());
  const [mine, setMine] = useState(false);
  const [msg, setMsg] = useState('');
  const rows = items
    .flatMap((m) => {
      if (!m.formats.includes('olympiads') || !m.status || /отмен|завершен|не проводится/i.test(m.status))
        return [];
      const deadline = parseDeadline(m.status, new Date(m.checkedAt || now));
      if (!deadline || deadline.getTime() < now || (mine && !reminders.includes(m.id))) return [];
      return [{ m, time: deadline.getTime(), date: day(deadline), title: m.title }];
    })
    .sort((a, b) => a.time - b.time);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  async function remind(id: string) {
    const active = reminders.includes(id);
    patch({ reminders: active ? reminders.filter((x) => x !== id) : [...reminders, id] });
    if (active) return;
    setMsg('Добавлено в календарь. Для напоминаний при закрытом сайте экспортируйте .ics.');
    if ('Notification' in window && Notification.permission === 'default')
      await Notification.requestPermission().catch(() => {});
  }
  const hours = rows.length ? Math.ceil((rows[0].time - now) / 3600000) : 0;
  return (
    <details className="season">
      <summary>
        Календарь олимпиад · {rows.length} {hours > 0 ? ' · ближайший срок через ' + hours + ' ч' : ''}
      </summary>
      <p>Даты извлечены из описаний этапов. Проверьте точное время у организатора. Действуют фильтры каталога.</p>
      <div className="study-tools">
        <label>
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Мой сезон
        </label>
        <button
          className="chip"
          disabled={!rows.length}
          onClick={() => downloadText('season.ics', calendar(rows, 'season'), 'text/calendar')}
        >
          Экспорт .ics
        </button>
        {msg}
      </div>
      {rows.map(({ date, m }) => (
        <div key={m.id} className="study-tools">
          <time>{date}</time>
          <button className="chip" onClick={() => open(m.id)}>
            {m.title}
          </button>
          <button className="chip" aria-pressed={reminders.includes(m.id)} onClick={() => void remind(m.id)}>
            {reminders.includes(m.id) ? 'В календаре' : 'Напомнить'}
          </button>
        </div>
      ))}
    </details>
  );
}
export function useReminders(items: Material[]) {
  const { reminders } = useProfile();
  useEffect(() => {
    if (!reminders.length || !('Notification' in window) || !('serviceWorker' in navigator)) return;
    const tick = async () => {
      if (Notification.permission !== 'granted') return;
      for (const m of items) {
        if (!reminders.includes(m.id) || !m.status) continue;
        const date = parseDeadline(m.status, new Date(m.checkedAt || Date.now()));
        if (!date || +date < Date.now() || +date - Date.now() > 3 * 86400000) continue;
        const key = 'orp-notified-' + m.id + day(date);
        try {
          if (localStorage.getItem(key)) continue;
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(m.title, { body: m.status, tag: key });
            localStorage.setItem(key, '1');
          }
        } catch {
          /* Notifications can be disabled. */
        }
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), 60000);
    return () => clearInterval(timer);
  }, [reminders, items]);
}
