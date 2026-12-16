import {python} from '../../../src/lib/python.ts';
const language=document.querySelector('select');
const editor=document.querySelector('textarea');
let cancelPython;
language.onchange=()=>{cancelPython?.();current?.terminate();current=undefined;editor.value=language.value==='python'?'from math import comb\nprint(comb(10, 3))':'const q = 40;\n80*q - q**2 - 100';output.textContent='';};
const output = document.querySelector('output');
let current;
document.querySelector('button').onclick = () => {
  current?.terminate();
  cancelPython?.();
  if(language.value==='python'){output.textContent='Запускаем Python…';cancelPython=python(editor.value,text=>{output.textContent=text});return;}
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
