import {useEffect,useRef,useState} from 'react'
import {captions,vtt,type Cue} from '../lib/captions'
import {downloadText} from '../lib/schedule'
export function Transcript({id,source,jump}:{id:string;source:string;jump:(time:number)=>void}){
 const [rows,show]=useState<Cue[]>([]),[query,search]=useState(''),[msg,info]=useState(''),[busy,wait]=useState(false),[lang,setLang]=useState('russian')
 const [limit,more]=useState(60)
 const worker=useRef<Worker|null>(null)
 const request=useRef<AbortController|null>(null)
 function stop(){worker.current?.terminate();request.current?.abort();wait(false)}
 useEffect(()=>{
  let closed=false
  if(id==='orp-monopoly')fetch('/lessons/monopoly.vtt').then(r=>r.text()).then(s=>{if(!closed)show(old=>old.length?old:captions(s))}).catch(()=>{})
  return()=>{closed=true;worker.current?.terminate();request.current?.abort()}
 },[id])
 async function transcribe(file?:File){
  stop()
  const abort=new AbortController();request.current=abort
  wait(true);info('Читаем звук…')
  try{
   const max=100*1024*1024
   if(file&&file.size>max)throw Error('big')
   let input
   if(file)input=await file.arrayBuffer()
   else{
    const r=await fetch(source,{credentials:'omit',signal:abort.signal,referrerPolicy:'no-referrer'})
    if(!r.ok||!r.body)throw Error()
    const reader=r.body.getReader(),blocks:Uint8Array<ArrayBuffer>[]=[]
    let size=0
    for(;;){const {done,value}=await reader.read();if(done)break
      size+=value.length;if(size>max){await reader.cancel();throw Error('big')}
      blocks.push(value)
    }
    input=await new Blob(blocks).arrayBuffer()
   }
   const audio=await new OfflineAudioContext(1,1,16000).decodeAudioData(input)
   if(audio.duration>3600)throw Error('big')
   if(abort.signal.aborted)return
   const samples=new Float32Array(audio.length)
   for(let c=0;c<audio.numberOfChannels;c++){const channel=audio.getChannelData(c);for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/audio.numberOfChannels}
   const w=new Worker(new URL('../lib/speech.worker.ts',import.meta.url),{type:'module'})
   worker.current=w
   info('Подготовка Whisper…')
   function fail(){stop();info('Распознавание недоступно. Проверьте подключение для первой загрузки модели или импортируйте VTT / SRT.')}
   w.onerror=fail
   w.onmessage=({data})=>{
    if(data.error)fail()
    else if(data.working)info('Распознаём на устройстве…')
    else if(data.rows){stop();show(data.rows);search('');info(data.rows.length?'Автоматический текст может содержать ошибки.':'Речь не найдена.')}
    else info('Загрузка файлов модели · '+data.progress+'%')
   }
   w.postMessage({samples,lang},[samples.buffer])
  }catch(e){if(!abort.signal.aborted){stop();info(e instanceof Error&&e.message==='big'?'Лимит 100 МБ и 60 минут. Выберите более короткую запись.':'Не удалось прочитать дорожку. Выберите доступный аудиофайл или субтитры.')}}
 }
 const results=rows.filter(c=>c.text.toLowerCase().includes(query.toLowerCase()))
 return <details className="lab"><summary>Расшифровка и субтитры</summary>
 <p>Импортируйте VTT или SRT. Для распознавания выберите свою запись или доступный файл урока. Whisper загружается по запросу и обрабатывает звук на устройстве. До 100 МБ и 60 минут. Сохраните результат до закрытия урока.</p>
 <div className="study-tools">
 <label>Субтитры <input type="file" accept=".vtt,.srt" disabled={busy} onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 if(f.size>3000000){info('Субтитры больше 3 МБ');return}
 const items=captions(await f.text());if(!items.length){info('Не найдены таймкоды');return}show(items);search('');info('Субтитры загружены')
 }}/></label>
 <select aria-label="Язык записи" value={lang} onChange={e=>setLang(e.target.value)}><option value="russian">Русский</option><option value="english">English</option></select>
 <label>Распознать запись <input disabled={busy} type="file" accept="audio/*,video/*" onChange={e=>{const f=e.target.files?.[0];if(f)void transcribe(f)}}/></label>
 {source&&<button className="chip" disabled={busy} onClick={()=>void transcribe()}>Распознать урок</button>}
 {busy&&<button className="chip" onClick={()=>{stop();info('Остановлено')}}>Отменить</button>}</div>
 <p role="status">{msg}</p>
 {!!rows.length&&<><div className="study-tools"><input value={query} type="search" placeholder="Поиск по расшифровке" onChange={e=>{search(e.target.value);more(60)}}/><button className="chip" onClick={()=>downloadText(id+'.vtt',vtt(rows),'text/vtt')}>Скачать VTT</button><button className="chip" onClick={()=>downloadText(id+'.txt',rows.map(c=>c.text).join('\n'),'text/plain')}>Текст</button></div>
 {results.slice(0,limit).map((c,i)=><p key={i}><button className="chip" onClick={()=>jump(c.time)}>{Math.floor(c.time/60)}:{String(Math.floor(c.time%60)).padStart(2,'0')}</button> {c.text}</p>)}
 {results.length>limit&&<button className="chip" onClick={()=>more(limit+60)}>Ещё</button>}</>}
 </details>
}
