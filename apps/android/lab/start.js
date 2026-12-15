const output = document.querySelector('output');
let current;
document.querySelector('button').onclick = () => {
  current?.terminate();
  const worker = new Worker(new URL('../../../src/lib/sandbox.worker.ts', import.meta.url), {type:'module'});
  current = worker;
  output.textContent = 'Вычисление…';
  const finish = (text) => {
    if (worker !== current) return;
    worker.terminate();
    current = undefined;
    output.textContent = text;
  };
  worker.onmessage = ({data}) => finish(data);
  worker.onerror = () => finish('Модуль недоступен');
  setTimeout(() => finish('Лимит времени'), 6500);
  worker.postMessage(document.querySelector('textarea').value);
};
