import { shareBase } from './Share';
import { Group } from './Group';
import { useState } from 'react';
import { snapshot, save, decode, useProfile, setPlan } from '../lib/profile';
import { seal, unseal } from '../lib/privateShare';
type Handle = {
  getFile: () => Promise<File>;
  createWritable: () => Promise<{ write: (d: string) => Promise<void>; close: () => Promise<void> }>;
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
    await stream.write(JSON.stringify(snapshot()));
    await stream.close();
    setHandle(h);
    notify('Копия сохранена');
  }
  async function pull(h: Handle) {
    const f = await h.getFile();
    if (f.size > 5242880) throw Error();
    const input = decode(JSON.parse(await f.text()), snapshot());
    if (confirm('Заменить текущий профиль данными из ' + f.name + '?')) {
      save(input, true);
      setHandle(h);
      notify('Получена новая версия');
    }
  }
  return (
    <details open={Boolean(invite)}>
      <summary>Обмен с устройствами и друзьями</summary>
      {pickers.showOpenFilePicker && pickers.showSaveFilePicker ? (
        <>
          <p>
            Выберите JSON в общей папке двух устройств. Передача запускается вручную. При записи файл заменяется
            целиком.
          </p>
          <div className="study-tools">
            <button
              className="chip"
              onClick={() =>
                execute(async () =>
                  push(await pickers.showSaveFilePicker!({ suggestedName: 'OlympRadar-sync.json' })),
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
          </div>
        </>
      ) : (
        <p>Для переноса между устройствами воспользуйтесь кнопками экспорта и импорта JSON.</p>
      )}
      <p>
        Закрытый обмен планом. Ссылка содержит цель, занятия и отмеченные недели. Передайте пароль отдельно. После
        изменений создайте новую ссылку.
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
                if (plan)
                  setLink(shareBase() + '#/track?room=' + (await seal(plan, password)));
              })
            }
          >
            Зашифровать активный план
          </button>
        )}
        {link && <input aria-label="Закрытая ссылка" readOnly value={link} onFocus={(e) => e.target.select()} />}
      </div>
      {plan && <Group key={plan.subject} plan={plan} password={password} />}
      <small role="status">{message}</small>
    </details>
  );
}
