import {python} from '../lib/python';
import { useEffect, useRef, useState } from 'react';
export function CodeLab() {
  const [py,edit]=useState('from math import comb\nprint(comb(10, 3))')
  const [result,display]=useState('')
  const stopPython=useRef<()=>void>(()=>{})
  useEffect(()=>()=>stopPython.current(),[])
  const [code, setCode] = useState('const q = 40;\n80*q - q**2 - 100');
  const [out, setOut] = useState('');
  const current = useRef<Worker | null>(null);
  useEffect(() => () => current.current?.terminate(), []);
  function run() {
    current.current?.terminate();
    const worker = new Worker(new URL('../lib/sandbox.worker.ts', import.meta.url), { type: 'module' });
    current.current = worker;
    setOut('Вычисление…');
    function stop(text: string) {
      if (current.current === worker) {
        setOut(text);
        worker.terminate();
        current.current = null;
      }
    }
    worker.onmessage = (e) => stop(String(e.data));
    worker.onerror = () => stop('Не удалось запустить QuickJS');
    setTimeout(() => stop('Время выполнения истекло.'), 6000);
    worker.postMessage(code);
  }
  return (
    <><details className="lab">
      <summary>Python · Pyodide</summary>
      <p>Python 3 со стандартной библиотекой. Программа работает в отдельном воркере браузера без установки пакетов. Лимит времени 45 секунд.</p>
      <textarea className="note-area" aria-label="Код Python" spellCheck={false} value={py} maxLength={30000} onChange={e=>edit(e.target.value)}/>
      <div className="study-tools"><button className="chip" onClick={()=>{stopPython.current();display('Запуск…');stopPython.current=python(py,display)}}>Запустить Python</button>
      <button className="chip" onClick={()=>{stopPython.current();display('Остановлено')}}>Остановить</button></div>
      <output aria-label="Вывод Python" style={{whiteSpace:'pre-wrap'}}>{result}</output>
    </details>
    <details className="lab">
      <summary>Песочница JavaScript</summary>
      <p>Выводится последнее выражение. Нет доступа к сети и странице. Лимит движка 12 МБ и 1,2 секунды.</p>
      <textarea
        className="note-area"
        aria-label="Код JavaScript"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        maxLength={30000}
      />
      <div className="study-tools">
        <button className="chip" onClick={run}>
          Выполнить код
        </button>
        <output>{out}</output>
      </div>
    </details></>
  );
}
