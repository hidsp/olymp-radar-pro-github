import type { StudyPlan } from '../types';
export function day(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function plus(date: string, n: number) {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return day(d);
}
export function schedule(plan: StudyPlan, today = day()) {
  const start = plan.start ?? today;
  const complete = new Set(plan.completed ?? []);
  const pending = plan.tasks.filter((_, i) => !complete.has(i)).length;
  const remaining = plan.deadline
    ? Math.floor((Date.parse(plan.deadline) - Date.parse(today)) / 86400000)
    : Infinity;
  const step = Math.max(1, Math.min(7, Math.floor(remaining / Math.max(1, pending - 1))));
  let cursor = today;
  return plan.tasks.map((task, i) => {
    let date = plus(start, i * 7);
    if (!complete.has(i)) {
      date = plan.deadline ? cursor : date > cursor ? date : cursor;
      for (let j = 0; j < 7 && plan.daysOff?.includes(new Date(date + 'T12:00:00').getDay()); j++)
        date = plus(date, 1);
      cursor = plus(date, step);
    }
    return { date, title: task.title, done: complete.has(i), late: !!plan.deadline && date > plan.deadline };
  });
}
export function calendar(rows: { date: string; title: string }[], key: string) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const esc = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/[;,]/g, '\\$&')
      .replace(/[\r\n]+/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OlympRadar//Plan//RU',
    ...rows.flatMap(({ date, title }, i) => [
      'BEGIN:VEVENT',
      'UID:' + key + '-' + i + '@olympradar',
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''),
      'SUMMARY:' + esc(title),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ];
  return lines
    .map((line) => {
      let out = '',
        n = 0;
      for (const c of line) {
        const size = new TextEncoder().encode(c).length;
        if (n + size > 74) {
          out += '\r\n ';
          n = 1;
        }
        out += c;
        n += size;
      }
      return out;
    })
    .join('\r\n');
}
export function downloadText(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
