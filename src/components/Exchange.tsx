import { Peer } from './Peer';
import { shareBase } from './Share';
import { Group } from './Group';
import { reconcile } from '../lib/sync';
import { useEffect, useRef, useState } from 'react';
import { snapshot, save, decode, useProfile, setPlan } from '../lib/profile';
import { seal, unseal } from '../lib/privateShare';
type Handle = {
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (d: string) => Promise<void>;
    close: () => Promise<void>;
    abort?: () => Promise<void>;
  }>;
};
const pickers = window as Window & {
  showOpenFilePicker?: () => Promise<Handle[]>;
  showSaveFilePicker?: (options: { suggestedName: string }) => Promise<Handle>;
};
export function Exchange() {
  const [handle, setHandle] = useState<Handle>(),
    [message, notify] = useState(''),
    [password, setPassword] = useState(''),
    [link, setLink] = useState('');
  const { plan } = useProfile();
  const baseline = useRef(snapshot());
  const [auto, sync] = useState(false);
  const [running, lock] = useState(false);
  useEffect(() => {
    if (!auto || !handle) return;
    let cancelled = false,
      busy = false;
    async function check(h: Handle) {
      if (busy) return;
      busy = true;
      lock(true);
      try {
        const file = await h.getFile();
        if (file.size > 5242880) throw Error();
        const text = await file.text();
        const raw = JSON.parse(text);
        if (raw.version !== 1) throw Error();
        const remote = decode(raw),
          local = snapshot();
        const merged = reconcile(baseline.current, local, remote);
        const encoded = JSON.stringify(merged);
        if (cancelled) return;
        if (encoded !== JSON.stringify(remote)) {
          if (new Blob([encoded]).size > 5242880) throw Error();
          const stream = await h.createWritable();
          try {
            if (cancelled || (await (await h.getFile()).text()) !== text || local !== snapshot())
              throw Error();
            await stream.write(encoded);
            await stream.close();
          } catch (error) {
            await stream.abort?.();
            throw error;
          }
        }
        if (cancelled) return;
        if (local !== snapshot()) throw Error();
        if (encoded !== JSON.stringify(local)) save(merged, true);
        baseline.current = merged;
        notify('Сверено в ' + new Date().toLocaleTimeString('ru'));
      } catch {
        if (!cancelled) {
          sync(false);
          notify(
            'Сверка остановлена. Проверьте доступ и обе версии файла. Перед заменой экспортируйте текущий профиль.',
          );
        }
      } finally {
        busy = false;
        lock(false);
      }
    }
    void check(handle);
    const timer = setInterval(() => void check(handle), 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [auto, handle]);
  const invite = new URLSearchParams(location.hash.split('?')[1]).get('room');
  async function execute(task: () => Promise<void>) {
    notify('');
    try {
      await task();
    } catch {
      notify('Операция отменена или данные не прошли проверку. Проверьте доступ и пароль.');
    }
  }
  async function push(h: Handle) {
    const stream = await h.createWritable();
    const published = snapshot();
    await stream.write(JSON.stringify(published));
    await stream.close();
    baseline.current = published;
    setHandle(h);
    notify('Копия сохранена');
  }
  async function pull(h: Handle) {
    const f = await h.getFile();
    if (f.size > 5242880) throw Error();
    const input = decode(JSON.parse(await f.text()), snapshot());
    if (confirm('Заменить текущий профиль данными из ' + f.name + '?')) {
      save(input, true);
      baseline.current = input;
      setHandle(h);
      notify('Получена новая версия');
    }
  }
  return (
    <details open={Boolean(invite)}>
      <summary>Обмен с устройствами и друзьями</summary>
      {!auto && <Peer />}
      {pickers.showOpenFilePicker && pickers.showSaveFilePicker ? (
        <>
          <p>
            Выберите JSON в общей папке двух устройств. При включённой сверке этот раздел проверяет файл раз в
            30 секунд, пока открыт. Одновременные правки одного поля остановят сверку. Общая папка должна
            синхронизироваться между устройствами.
          </p>
          {handle && (
            <label>
              <input
                type="checkbox"
                checked={auto}
                disabled={running}
                onChange={(e) => sync(e.target.checked)}
              />{' '}
              Сверять автоматически
            </label>
          )}
          <fieldset disabled={auto || running} className="study-tools">
            <button
              className="chip"
              onClick={() =>
                execute(async () =>
                  push(
                    await pickers.showSaveFilePicker!({
                      suggestedName: 'OlympRadar-sync.json',
                    }),
                  ),
                )
              }
            >
              Создать файл обмена
            </button>
            <button
              className="chip"
              onClick={() => execute(async () => pull((await pickers.showOpenFilePicker!())[0]))}
            >
              Выбрать и прочитать
            </button>
            {handle && (
              <>
                <button className="chip" onClick={() => execute(() => pull(handle))}>
                  Получить изменения
                </button>
                <button
                  className="chip"
                  onClick={() => {
                    if (confirm('Заменить файл текущим профилем?')) void execute(() => push(handle));
                  }}
                >
                  Записать изменения
                </button>
              </>
            )}
          </fieldset>
        </>
      ) : (
        <p>Для переноса между устройствами воспользуйтесь кнопками экспорта и импорта JSON.</p>
      )}
      <p>
        Закрытый обмен планом. Ссылка содержит цель, занятия и отмеченные недели. Передайте пароль отдельно.
        После изменений создайте новую ссылку.
      </p>
      <div className="study-tools">
        <input
          autoComplete="new-password"
          type="password"
          placeholder="Пароль, от 12 символов"
          aria-label="Пароль группы"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setLink('');
          }}
        />
        {invite ? (
          <button
            className="chip"
            disabled={password.length < 12}
            onClick={() =>
              execute(async () => {
                const p = await unseal(invite, password);
                if (confirm('Принять план «' + p.title + '» вместо плана по этому предмету?')) {
                  setPlan(p);
                  setPassword('');
                  history.replaceState(null, '', '#/track');
                  notify('План добавлен');
                }
              })
            }
          >
            Открыть приглашение
          </button>
        ) : (
          <button
            className="chip"
            disabled={!plan || password.length < 12}
            onClick={() =>
              execute(async () => {
                if (plan) setLink(shareBase() + '#/track?room=' + (await seal(plan, password)));
              })
            }
          >
            Зашифровать активный план
          </button>
        )}
        {link && (
          <input aria-label="Закрытая ссылка" readOnly value={link} onFocus={(e) => e.target.select()} />
        )}
      </div>
      {plan && <Group key={plan.subject} plan={plan} password={password} />}
      <small role="status">{message}</small>
    </details>
  );
}
