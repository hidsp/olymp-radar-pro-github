import {Coedit} from './Coedit';
import { useEffect, useRef, useState } from 'react';
import { snapshot, save, decode, type Profile } from '../lib/profile';

const limit = 5 * 1024 * 1024;
async function describe(pc: RTCPeerConnection) {
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== 'complete') {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 3000);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          resolve();
        }
      };
    });
  }
  if (!pc.localDescription?.sdp.includes('a=candidate:')) throw Error('no-network');
  return btoa(JSON.stringify(pc.localDescription));
}
export function Peer({plans=false}:{plans?:boolean}) {
  const label=plans?'plan-v1':'profile-v1';
  const connection = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<RTCDataChannel | null>(null);
  const [input, fill] = useState(''),
    [output, code] = useState(''),
    [status, info] = useState('');
  const [offer, waiting] = useState(false),
    [busy, lock] = useState(false),
    [connected, ready] = useState(false);
  const [creator,setCreator]=useState(false);
  const [pending, receive] = useState<Profile>();
  useEffect(
    () => () => {
      connection.current?.close();
      connection.current = null;
    },
    [],
  );
  function reset() {
    const old = connection.current;
    connection.current = null;
    old?.close();
    channel.current = null;
    ready(false);
    setCreator(false);
    waiting(false);
    code('');
    fill('');
    info('');
    receive(undefined);
  }
  function setup() {
    reset();
    const pc = new RTCPeerConnection({ iceServers: [] });
    connection.current = pc;
    function configure(ch: RTCDataChannel) {
      if (ch.label !== label || channel.current) {
        ch.close();
        return;
      }
      channel.current = ch;
      let data = '';
      ch.onopen = () => {
        if (connection.current === pc) {
          ready(true);
          code('');
          info('Устройства соединены');
        }
      };
      ch.onclose = () => {
        if (connection.current === pc) {
          ready(false);
          waiting(false);
          info('Соединение закрыто');
        }
      };
      if(plans)return;
      ch.onmessage = (e) => {
        if (connection.current !== pc) return;
        try {
          if (typeof e.data !== 'string' || e.data.length > 8192 || data.length + e.data.length > limit)
            throw Error();
          if (e.data === '') {
            const raw = JSON.parse(data);
            if (raw?.version !== 1) throw Error();
            receive(decode(raw));
            info('Профиль получен. Проверьте данные перед импортом.');
            data = '';
          } else data += e.data;
        } catch {
          ch.close();
          info('Неверные данные. Импорт отменён.');
        }
      };
    }
    pc.ondatachannel = (e) => configure(e.channel);
    pc.onconnectionstatechange = () => {
      if (connection.current === pc && pc.connectionState === 'failed')
        info('Нет прямого соединения. Используйте JSON.');
    };
    return { pc, configure };
  }
  async function pair(create: boolean) {
    lock(true);
    try {
      if (create) {
        const { pc, configure } = setup();
        setCreator(true);
        configure(pc.createDataChannel(label));
        code(await describe(pc));
        waiting(true);
        info('Передайте приглашение на второе устройство');
      } else {
        const remote = JSON.parse(atob(input.trim()));
        if (
          remote.type !== (offer ? 'answer' : 'offer') ||
          typeof remote.sdp !== 'string' ||
          !remote.sdp.includes('m=application ') ||
          /m=(audio|video) /.test(remote.sdp)
        )
          throw Error();
        const pc = offer ? connection.current! : setup().pc;
        await pc.setRemoteDescription(remote);
        fill('');
        if (!offer) {
          code(await describe(pc));
          info('Верните ответ на первое устройство');
        } else {
          waiting(false);
          info('Устанавливаем соединение…');
        }
      }
    } catch (error) {
      reset();
      info(
        error instanceof Error && error.message === 'no-network'
          ? 'Нет адреса для прямой связи. Подключитесь к Wi-Fi или передайте JSON.'
          : 'Проверьте код или создайте новое приглашение.',
      );
    } finally {
      lock(false);
    }
  }
  function send() {
    if (!confirm('Передать полный профиль, включая конспекты и историю, на подключённое устройство?')) return;
    const json = JSON.stringify(snapshot());
    if (new Blob([json]).size > limit) {
      info('Профиль больше 5 МБ. Используйте JSON.');
      return;
    }
    try {
      const ch = channel.current!;
      for (let i = 0; i < json.length;) {
        let end = Math.min(i + 8192, json.length);
        if (/[\uD800-\uDBFF]/.test(json[end - 1])) end--;
        ch.send(json.slice(i, end));
        i = end;
      }
      ch.send('');
      info('Профиль отправлен. Подтвердите импорт на втором устройстве.');
    } catch {
      reset();
      info('Передача прервана. Соединитесь повторно.');
    }
  }
  if (typeof RTCPeerConnection === 'undefined') return null;
  return (
    <details>
      <summary>{plans?'Редактировать план вдвоём':'Прямая передача по Wi-Fi'}</summary>
      <p>
        Откройте раздел на обоих устройствах в одной сети. Создайте приглашение, вставьте его на втором
        устройстве и верните ответ на первое. Используйте только свои коды и личный канал связи. Коды могут
        содержать сетевые адреса.
      </p>
      {!connected && (
        <>
          <button className="chip" disabled={busy} onClick={() => void pair(true)}>
            Создать приглашение
          </button>
          {output && (
            <textarea
              className="note-area"
              aria-label="Ваш код"
              readOnly
              value={output}
              onFocus={(e) => e.target.select()}
            />
          )}
          <textarea
            className="note-area"
            aria-label="Код второго устройства"
            maxLength={24000}
            value={input}
            onChange={(e) => fill(e.target.value)}
          />
          <button className="chip" disabled={busy || !input} onClick={() => void pair(false)}>
            {offer ? 'Принять ответ' : 'Ответить на приглашение'}
          </button>
        </>
      )}
      {connected&&plans&&channel.current&&<Coedit channel={channel.current} canStart={creator}/>}
      {connected && !plans && (
        <button className="chip" onClick={send}>
          Передать профиль
        </button>
      )}
      <button className="chip" disabled={busy} onClick={reset}>
        Разъединить
      </button>
      <p role="status">{status}</p>
      {pending && (
        <>
          <p>
            Занятий · {Object.keys(pending.lessons).length}. Планов · {Object.keys(pending.plans).length}.
          </p>
          <button
            className="chip"
            onClick={() => {
              if (confirm('Заменить весь текущий профиль полученной копией?')) {
                try {
                  save(pending, true);
                  receive(undefined);
                  info('Профиль принят');
                } catch {
                  info('Не хватает места для импорта');
                }
              }
            }}
          >
            Принять профиль
          </button>
          <button className="chip" onClick={() => receive(undefined)}>
            Отклонить
          </button>
        </>
      )}
    </details>
  );
}
