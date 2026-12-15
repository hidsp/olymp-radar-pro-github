import { useState } from 'react';
import { publishStatus, readStatus, type GroupStatus } from '../lib/privateShare';
import type { StudyPlan } from '../types';

type MemberFile = {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
};
type Folder = {
  entries(): AsyncIterableIterator<[string, MemberFile]>;
  getFileHandle(name: string, options: { create: boolean }): Promise<MemberFile>;
};
const api = window as Window & { showDirectoryPicker?: (options: { mode: string }) => Promise<Folder> };

export function Group({ plan, password }: { plan: StudyPlan; password: string }) {
  const [member, name] = useState('');
  const [board, set] = useState<GroupStatus[]>([]);
  const [working, busy] = useState(false);
  const [message, notify] = useState('');
  if (!api.showDirectoryPicker) return null;
  async function update() {
    busy(true);
    notify('');
    set([]);
    try {
      const dir = await api.showDirectoryPicker!({ mode: 'readwrite' });
      const key = 'orp-group-member';
      let id = localStorage.getItem(key);
      if (!id || !/^[a-f0-9-]{36}$/.test(id)) {
        id = crypto.randomUUID();
        localStorage.setItem(key, id);
      }
      const token = await publishStatus(member, plan, password);
      const file = await dir.getFileHandle('radar-' + id + '.group', { create: true });
      const out = await file.createWritable();
      await out.write(token);
      await out.close();
      const rows: GroupStatus[] = [];
      let seen = 0;
      for await (const [filename, handle] of dir.entries()) {
        if (!/^radar-[a-f0-9-]{36}\.group$/.test(filename)) continue;
        if (++seen > 24) break;
        try {
          const f = await handle.getFile();
          if (f.size < 8192) rows.push(await readStatus(await f.text(), plan, password));
        } catch { /* Skip foreign groups, incompatible plans and incomplete sync files. */ }
      }
      set(rows);
      notify('Обновлено. Показаны участники с тем же планом и паролем, до 24 файлов.');
    } catch { notify('Не удалось обновить группу. Проверьте доступ к папке.'); }
    finally { busy(false); }
  }
  return <section>
    <h3>Прогресс группы</h3>
    <p>Откройте один план по приглашению. Укажите пароль выше и выберите общую папку группы.
      В ней сохранится зашифрованный файл с псевдонимом, отмеченными неделями, временем и отпечатком плана.
      Для каждой группы используйте отдельную папку. Все участники с паролем могут читать эти данные.</p>
    <div className="study-tools">
      <input placeholder="Псевдоним" aria-label="Псевдоним в группе" maxLength={40} value={member}
        onChange={(e) => name(e.target.value)} />
      <button className="chip" disabled={working || password.length < 12 || !member.trim()} onClick={update}>
        {working ? 'Обмен…' : 'Записать прогресс и прочитать обновления'}
      </button>
    </div>
    <small role="status">{message}</small>
    {board.map((row, i) => <p key={i}>{row.member} · {row.weeks.length} / {plan.tasks.length} недель · {new Date(row.updated).toLocaleString('ru')}</p>)}
  </section>;
}
