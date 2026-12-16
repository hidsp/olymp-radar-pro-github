import {useState} from 'react'
import universities from '../data/universities.json'
import table from '../data/rights.json'
import pageIndex from '../data/uniPages.json'
import {CATALOG} from '../data/catalog'
const sources=[
 ['МГУ','https://cpk.msu.ru/files/2026/olymp_benefits.pdf'],
 ['НИУ ВШЭ','https://ba.hse.ru/mirror/pubs/share/1131719659'],
 ['ННГУ','https://www.unn.ru/site/images/docs/priem/2026/Pril_6_Pravila_priema_2026.pdf']
]
const regions:Record<string,string>={moscow:'Москва',spb:'Санкт-Петербург',central:'Центр',northwest:'Северо-Запад',south:'Юг',privolzhsky:'Поволжье',ural:'Урал',siberian:'Сибирь',fareast:'Дальний Восток',crimea:'Крым',caucasus:'Северный Кавказ'}
const normalize=(s:string)=>s.toLowerCase().replaceAll('ё','е')
const rows=table.rows.map(([uni,page,...indices])=>{
 const [program,topic,name,level,grade,diploma,subject,benefit]=indices.map(i=>table.values[i])
 const kind=/зачисление|бви/i.test(benefit)?'bvi':/дополнительн|дви/i.test(benefit)?'dvi':'100'
 return {uni,page,program,topic,name,level,grade,diploma,subject,benefit,kind,search:normalize([sources[uni][0],program,name,topic,diploma,subject,benefit].join(' '))}
})
const matches=(q:string,s:string)=>normalize(q.trim()).split(/\s+/).every(w=>normalize(s).includes(w))
export function Compare({open}:{open:(id:string)=>void}){
 const [uni,choose]=useState('all'),[kind,filter]=useState('all'),[query,search]=useState(''),[area,pick]=useState('all'),[directory,view]=useState('rules'),[limit,more]=useState(12)
 const found=rows.filter(r=>(uni==='all'||r.uni===Number(uni))&&(kind==='all'||kind===r.kind)&&matches(query,r.search))
 const pages=Object.entries(pageIndex).flatMap(([id,entries])=>{const [region,title,url]=universities[Number(id)];return entries.filter(([,tags])=>(area==='all'||area===region)&&matches(query,title+' '+tags)).map(([page,tags])=>({title,url,page,tags}))})
 const links=universities.filter(([region,title,url])=>(area==='all'||area===region)&&matches(query,title+' '+url))
 return <details className="season"><summary>Льготы вузов · БВИ и 100 баллов</summary>
 <p>Архив приёма 2026 года. Правила 2027 года могут отличаться. Сверьте программу, годы диплома, уровень, подтверждающий балл и исключения в документе вуза.</p>
 <div className="study-tools">{[ 'rules','pages','directory'].map(d=><button key={String(d)} className="chip" aria-pressed={directory===d} onClick={()=>{view(d);more(12);search('')}}>{d==='directory'?'Справочник · '+universities.length+' вузов':d==='pages'?'Поиск по страницам PDF':'Условия · '+rows.length+' строк'}</button>)}</div>
 <div className="study-tools">
 <input type="search" aria-label="Поиск льгот" placeholder={directory==='directory'?'Вуз или домен':'Вуз, программа, олимпиада'} value={query} onChange={e=>{search(e.target.value);more(12)}}/>
 {directory!=='rules'?<select aria-label="Регион вуза" value={area} onChange={e=>pick(e.target.value)}><option value="all">Все регионы</option>{Object.entries(regions).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select>:<>
 <select aria-label="Вуз" value={uni} onChange={e=>choose(e.target.value)}><option value="all">Все три вуза</option>{sources.map(([n],i)=><option key={n} value={i}>{n}</option>)}</select>
 <select aria-label="Льгота" value={kind} onChange={e=>filter(e.target.value)}><option value="all">Все льготы</option><option value="bvi">БВИ</option><option value="100">100 баллов</option><option value="dvi">ДВИ</option></select></>}
 </div>
 {directory==='pages'?<><p>Индекс ключевых слов по официальным PDF, не подтверждение льготы. Найдено {pages.length} страниц.</p>{pages.slice(0,limit).map(r=><article className="compare-row" key={r.url+'#'+r.page}><b>{r.title}</b><p>{r.tags}</p><a href={r.url+'#page='+r.page} target="_blank" rel="noreferrer">Документ · стр. {r.page} ↗</a></article>)}</>:directory==='directory'?<><p>Ссылки на документы и приёмные комиссии по <a href="https://shkoly.olmath.ru/lgoty-vuzov-2026" target="_blank" rel="noreferrer">каталогу Олмат</a>. Часть страниц могла переехать. Найдено {links.length}.</p>
 {links.slice(0,limit).map(([region,title,url,status])=><article className="compare-row" key={url}><small>{regions[region]} · {new URL(url).hostname} · {status==='200'?'HTTP 200 при проверке 16.12.2026':'проверить вручную'}</small><p><a href={url} target="_blank" rel="noreferrer">{title} ↗</a></p></article>)}</>:<>
 <p>Выборка из таблиц МГУ, ВШЭ (Москва, менеджмент) и ННГУ. Автоматический разбор мог пропустить строки и примечания. Найдено {found.length}.</p>
 {found.slice(0,limit).map((r,i)=>{
 const related=CATALOG.find(m=>m.formats.includes('olympiads')&&m.title.length>7&&normalize(r.name).includes(normalize(m.title)))
 return <article className="compare-row" key={i}><b>{sources[r.uni][0]} · {r.program}</b>
 <p>{r.benefit} · {r.topic}</p><p>{r.name}{r.level?' · уровень '+r.level:''}</p>
 <p>{r.diploma} · классы {r.grade} · подтверждение — {r.subject}</p>
 {r.uni===2&&<small>Обычно требуется от 75 баллов. Исключения и перечень олимпиад — пункты 2, 4, 5 и таблица 1.</small>}
 <div className="study-tools"><a href={sources[r.uni][1]+'#page='+r.page} target="_blank" rel="noreferrer">Документ вуза · стр. {r.page} ↗</a>{related&&<button className="chip" onClick={()=>open(related.id)}>В каталоге</button>}</div></article>})}</>}
 {limit<(directory==='pages'?pages:directory==='directory'?links:found).length&&<button className="chip" onClick={()=>more(limit+24)}>Показать ещё</button>}
 </details>
}
