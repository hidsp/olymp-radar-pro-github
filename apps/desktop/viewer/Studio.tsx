import {useEffect,useState,type ReactNode} from 'react'
import {House,Layers3,NotebookPen,BookOpen,CalendarDays,ChartNoAxesCombined,CloudDownload,Search,PanelLeft,ArrowUpRight,ArrowRight,Play,Pause,TimerReset,BookMarked,Flame,Check,FolderOpen,Upload,Download,Star,Sparkles,Columns2,Mountain,GraduationCap,X,FileText,Code2} from 'lucide-react'
import {CATALOG,BY_ID} from '../../../src/data/catalog'
import {SUBJECT_BY_ID} from '../../../src/data/taxonomy'
import {recordLesson,useProfile} from '../../../src/lib/profile'
import {lessons} from '../../../src/data/lessons'
import {day,plus} from '../../../src/lib/schedule'
import type {Material} from '../../../src/types'
import {Alpine} from './Alpine'
const tabs=[['home','Сегодня',House],['catalog','Каталог',Layers3],['read','Занятие',BookOpen],['tasks','Практика',Code2],['plan','Мой план',CalendarDays],['season','Олимпиады',GraduationCap],['library','Загрузки',CloudDownload],['profile','Мой прогресс',ChartNoAxesCombined]] as const
const fmt=(m:Material)=>m.clips?'Видеокурс':m.url.endsWith('.pdf')?'PDF':m.url.endsWith('.mp4')?'Видео':m.formats.includes('olympiads')?'Олимпиада':'Материал'
export function Studio({page,go,choose,m,send,children,reply,notice,query,search,split}:{page:string;go:(p:string)=>void;choose:(r:Material)=>void;m:Material;send:(k:string,v?:unknown)=>void;children:ReactNode;reply:string;notice:string;query:string;search:(s:string)=>void;split:boolean}){
 const p=useProfile()
 const [mini,fold]=useState(false),[tools,tool]=useState(''),[question,ask]=useState(''),[filter,set]=useState('Все'),[count,more]=useState(24)
 const [clock,run]=useState<number|null>(null),[seconds,tick]=useState(0)
 useEffect(()=>{if(!clock)return;const id=setInterval(()=>tick(Math.floor((Date.now()-clock)/1000)),500);return()=>clearInterval(id)},[clock])
 const recent=Object.keys(p.visits).sort((a,b)=>p.visits[b].localeCompare(p.visits[a])).flatMap(id=>BY_ID.get(id)??[])
 const next=recent[0]??lessons[0]
 const days=Array.from({length:7},(_,i)=>plus(day(),i-6))
 const total=days.reduce((a,d)=>a+(p.minutes[d]||0),0)
 const max=Math.max(15,...days.map(d=>p.minutes[d]||0))
 const [subject,pick]=useState('all')
 const list=(filter==='Недавние'?recent:CATALOG).filter(r=>(subject==='all'||r.subject===subject)&&(filter!=='Мой трек'||p.track[r.id])&&(filter!=='Офлайн'||r.url.startsWith('/lessons/'))&&(filter!=='Курсы'||r.formats.includes('courses'))&&(filter!=='Олимпиады'||r.formats.includes('olympiads'))&&[r.title,r.desc,r.org,...r.tags,SUBJECT_BY_ID[r.subject].label].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function catalog(){set('Все');pick('all');search('');go('catalog')}
 useEffect(()=>{document.querySelector('.studio-body')?.scrollTo(0,0);tool('')},[page,m.id])
 useEffect(()=>{more(24)},[query,filter,subject])
 useEffect(()=>{function key(e:KeyboardEvent){if(e.ctrlKey&&e.key.toLowerCase()==='k'){catalog();requestAnimationFrame(()=>document.getElementById('quick')?.focus())}if(e.key==='Escape')tool('')}
 window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)})
 function tile(r:Material,i:number){
  const Icon=r.clips||r.url.endsWith('.mp4')?Play:r.url.endsWith('.pdf')?FileText:BookMarked
  return <button key={r.id} className="resource-row" onClick={()=>choose(r)}><span className={'swatch s'+i%4}><Icon/></span><span><b>{r.title}</b><small>{SUBJECT_BY_ID[r.subject].label}　·　{fmt(r)}</small></span>{p.lessons[r.id]?.done?<Check/>:<ArrowUpRight/>}</button>
 }
 const progress=p.lessons[next.id]
 const bar=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
 return <div className={'studio '+(mini?'small ':'')+(tools?'with-tools':'')}>
 <aside className="rail">
 <button className="brand" onClick={()=>go('home')}><span><Mountain size={23}/></span><b>OlympRadar</b></button>
 <button className="jump" onClick={()=>{catalog();requestAnimationFrame(()=>document.getElementById('quick')?.focus())}} title="Поиск"><Search/><span>Найти</span><kbd>Ctrl K</kbd></button>
 <nav>{tabs.map(([key,label,Icon])=><button key={key} title={label} aria-current={page===key?'page':undefined} onClick={()=>key==='catalog'?catalog():go(key)}><Icon/><span>{label}</span></button>)}</nav>
 <div className="pins"><small>БЫСТРЫЙ ДОСТУП</small>{[...new Set([...(p.plan?[p.plan.subject]:[]),'economics','math','informatics'] as const)].slice(0,3).map((id,i)=><button key={id} onClick={()=>{catalog();pick(id)}}><i className={'dot d'+i}/>{SUBJECT_BY_ID[id].label}</button>)}</div>
 <div className="rail-bottom"><button onClick={()=>send('import')} title="Импорт"><Upload/><span>Импорт</span></button><button onClick={()=>send('export')} title="Экспорт"><Download/><span>Экспорт</span></button></div></aside>
 <section className="studio-body"><header className="studio-top"><button title="Боковая панель" onClick={()=>fold(!mini)}><PanelLeft/></button><span>{tabs.find(t=>t[0]===page)?.[1]}</span><div className="filler"/>{page==='read'&&<><button title="Трек · Ctrl+B" onClick={()=>send('bookmark-toggle',m.id)}><Star fill={p.track[m.id]?'currentColor':'none'}/></button><button title="Урок и задачи · Ctrl+J" aria-pressed={split} onClick={()=>send('split-toggle')}><Columns2/></button><button onClick={()=>tool(tools==='notes'?'':'notes')}><NotebookPen/>Конспект</button></>}
 <button onClick={()=>tool(tools==='ai'?'':'ai')}><Sparkles/>Тьютор</button><button className="timer" onClick={()=>run(clock?null:Date.now()-seconds*1000)}>{clock?<Pause/>:<Play/>}{bar}</button>{seconds>0&&<button title="Сброс" onClick={()=>{run(null);tick(0)}}><TimerReset/></button>}</header>
 <main className="studio-page" key={page}>
 {notice&&<p role="status">{notice}</p>}
 {page==='home'&&<>
 <div className="welcome"><div><small>{new Date().toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'}).toUpperCase()}</small><h1>{new Date().getHours()<6?'Доброй ночи':new Date().getHours()<12?'Доброе утро':new Date().getHours()<18?'Добрый день':'Добрый вечер'}!</h1></div><button onClick={()=>go('plan')}><CalendarDays/>Мой план <ArrowRight/></button></div>
 <div className="vista"><Alpine/><div><small>{recent.length?'ПРОДОЛЖИТЬ ЗАНЯТИЕ':'ПЕРВОЕ ЗАНЯТИЕ'}</small><h2>{next.title}</h2><p>{SUBJECT_BY_ID[next.subject].label}　·　{fmt(next)}{progress?.position&&fmt(next)==='PDF'?'　·　Стр. '+progress.position:''}</p><button onClick={()=>choose(next)}>{recent.length?'Продолжить':'Начать занятие'}<ArrowRight/></button></div></div>
 <div className="overview"><section><div className="row-title"><h2>{recent.length?'Недавние занятия':'Материалы для старта'}</h2><button onClick={catalog}>Каталог <ArrowRight/></button></div>
 {Array.from(new Set([...recent,...lessons,...CATALOG.filter(r=>r.clips)])).slice(0,4).map(tile)}</section>
 <section className="pulse"><div className="row-title"><h2>За неделю</h2><Flame/></div><strong>{total} <small>мин</small></strong><div className="week-plot">{days.map(d=><div key={d} title={d+' · '+(p.minutes[d]||0)+' мин'}><i style={{height:Math.max(4,(p.minutes[d]||0)*85/max)}}/><small>{new Date(d+'T12:00').toLocaleDateString('ru',{weekday:'short'})}</small></div>)}</div><button onClick={()=>go('profile')}>Вся статистика <ArrowRight/></button></section></div>
 </>}
 {page==='catalog'&&<><h1>Каталог</h1><div className="filters"><input id="quick" type="search" placeholder="Тема, курс или автор" value={query} onChange={e=>search(e.target.value)}/><select aria-label="Предмет" value={subject} onChange={e=>pick(e.target.value)}><option value="all">Все предметы</option>{Object.values(SUBJECT_BY_ID).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></div><div className="filters">{['Все','Мой трек','Курсы','Олимпиады','Недавние','Офлайн'].map(f=><button aria-pressed={f===filter} onClick={()=>set(f)} key={f}>{f}</button>)}</div><p>Найдено {list.length} из {CATALOG.length}</p>{list.slice(0,count).map(tile)}{list.length>count&&<button className="chip" onClick={()=>more(count+24)}>Показать ещё</button>}</>}
 {page==='library'&&<div className="filters"><button onClick={()=>send('cache')}><CloudDownload/>Сохранить курс на диск</button><button onClick={()=>send('folder')}><FolderOpen/>Открыть папку</button></div>}
 {children}</main></section>
 {tools&&<aside className="utility"><div className="row-title"><h2>{tools==='notes'?'Конспект':'Тьютор'}</h2><button title="Закрыть" onClick={()=>tool('')}><X/></button></div><p>{m.title}</p>
 {tools==='notes'?<textarea aria-label="Заметки" placeholder="Запишите важное…" maxLength={100000} value={p.lessons[m.id]?.note||''} onChange={e=>recordLesson(m.id,{note:e.target.value})}/>:<><small>Ollama · на этом компьютере</small><textarea placeholder="Вопрос об уроке" value={question} onChange={e=>ask(e.target.value)}/><button className="chip" disabled={!question.trim()} onClick={()=>send('ask',question)}>Объяснить</button><p>{reply}</p>{question&&CATALOG.filter(r=>question.toLowerCase().split(' ').some(w=>w.length>3&&r.title.toLowerCase().includes(w))).slice(0,3).map(tile)}</>}
 </aside>}</div>
}
