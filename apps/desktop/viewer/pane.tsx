import {Studio} from './Studio';
import { useState, useEffect, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { decode, snapshot, save, recordLesson, useProfile, setPlan, visit, setTrack } from '../../../src/lib/profile';
import { BY_ID, CATALOG } from '../../../src/data/catalog';
import { CoursePreview } from '../../../src/components/CoursePreview';
import { hydrateLiveCatalog,CATALOG_EVENT,mergeLive } from '../../../src/lib/live';
import { lessons } from '../../../src/data/lessons';
import { refreshLibrary } from '../../../src/lib/downloads';
import {useClock} from '../../../src/lib/clock';
import { Dashboard } from '../../../src/components/Dashboard';
import { Library } from '../../../src/components/Library';
import { Season, useReminders } from '../../../src/components/Season';
import { Compare } from '../../../src/components/Compare';
import { TutorSettings } from '../../../src/components/Tutor';
import { LocalModel } from '../../../src/components/LocalModel';
import { PlanPage } from '../../../src/pages/PlanPage';
import { resource } from '../../../src/lib/media';
import { Share, SharedImport } from '../../../src/components/Share';
import type { Material, AiSettings } from '../../../src/types';
import '@fontsource-variable/golos-text';
import '../../../src/styles.css';
import './pane.css';

const Reader=lazy(()=>import('../../../src/components/Reader'));
const Practice=lazy(()=>import('../../../src/components/Practice'));
const host=(window as any).chrome?.webview;
const send=(kind:string,data:unknown=null)=>host?.postMessage({kind,data});
const open=(id:string)=>send('open',id);
const input=await (await fetch('/data/learning.json')).json();
mergeLive(input.items);
void refreshLibrary();
function Pane(){
  const p=useProfile();
  const [active,select]=useState<Material>(lessons[0]);
  const [page,go]=useState(host?'read':'home');
  const [reply,answer]=useState(''),[notice,notify]=useState(''),[query,filter]=useState('')
  useEffect(()=>{const t=setTimeout(()=>notify(''),4500);return()=>clearTimeout(t)},[notice])
  function action(kind:string,v?:unknown){
    if(kind==='split-toggle'){go('read');side(x=>!x)}
    else if(kind==='bookmark-toggle'){
      const id=String(v),track={...snapshot().track}
      if(track[id])delete track[id];else track[id]={id,status:'planned',addedAt:new Date().toISOString(),note:''}
      setTrack(track)
    }else send(kind,v)
  }
  const [ready,start]=useState(false);
  const [ai,setAi]=useState<AiSettings>({baseUrl:'',apiKey:'',model:'',enabled:false});
  const [keyword,search]=useState('')
  const [matches,show]=useState<Material[]>([])
  const [split,side]=useState(false);
  useClock(ready && page!=='profile');
  useReminders(CATALOG);
  useEffect(()=>{
    async function receive({data:c}:MessageEvent){
      try{
        switch(c.kind){
          case 'init':
          case 'import':{
            const next=c.data?decode(c.data,snapshot()):snapshot();
            save(next,true);start(true);if(c.home)go('home');
            if(c.kind==='import')send('status','Профиль восстановлен');
            break;
          }
          case 'notice':notify(c.data);break;
          case 'search':filter(c.data);go('catalog');break;
          case 'reply':answer(c.data);break;
          case 'show':go(c.data);break;
          case 'split':side(v=>!v);break;
          case 'select':{
            const m=BY_ID.get(c.data);
            if(m){select(m);visit(m.id);go('read')}
            break;
          }
          case 'bookmark':{
            const track={...snapshot().track};
            const id=c.data;
            if(!BY_ID.has(id))break;
            if(track[id])delete track[id];
            else track[id]={id,status:'planned',addedAt:new Date().toISOString(),note:''};
            setTrack(track);
            break;
          }
          case 'note':recordLesson(c.id,{note:c.data});break;
          case 'sample':{
            const a=decode(c.data);
            send('sample',a);break;
          }
        }
      }catch{send('status','Не удалось прочитать данные. Выполните проверку JSON.')}
    }
    host?.addEventListener('message',receive);
    send('ready');
    if(!host)start(true);
    return ()=>host?.removeEventListener('message',receive);
  },[]);
  useEffect(()=>{
    if(!ready||location.hostname!=='study.olympradar.test')return;
    const updated=()=>{select(current=>BY_ID.get(current.id)??current);send('catalog',CATALOG.filter(m=>m.url.startsWith('https://')).map(({id,title,url,subject,formats,desc,org,tags,grades,level})=>({id,title,url,subject,formats,desc,org,tags,grades,level})));};
    const refresh=()=>void hydrateLiveCatalog();
    window.addEventListener(CATALOG_EVENT,updated);
    window.addEventListener('online',refresh);
    const timer=setInterval(refresh,3600000);
    refresh();
    return ()=>{clearInterval(timer);window.removeEventListener('online',refresh);window.removeEventListener(CATALOG_EVENT,updated)}
  },[ready]);
  useEffect(()=>{if(ready)send('profile',p)},[ready,p]);
  useEffect(()=>{
    document.documentElement.style.fontSize=p.prefs.size+'%';
    document.documentElement.dataset.theme='light';
    if(ready)send('active',{id:active.id,title:active.title});
  },[active,ready,p.prefs.size]);
  useEffect(()=>{
    function keys(e:KeyboardEvent){
      if(e.ctrlKey && ['k','s','j','b'].includes(e.key.toLowerCase())){
        e.preventDefault();const k=e.key.toLowerCase()
        if(k==='s')send('export')
        if(k==='j')action('split-toggle')
        if(k==='b')action('bookmark-toggle',active.id)
      }
    }
    document.addEventListener('keydown',keys);
    return ()=>document.removeEventListener('keydown',keys)
  },[active]);
  if(!ready)return <p>Открываем библиотеку…</p>;
  const m=active;
  const choose=(row:Material)=>{select(row);visit(row.id);go('read')};
  const years:number[]=input.archives[m.id]??[];
  const more=CATALOG.filter(r=>r.id!==m.id && r.subject===m.subject).slice(0,5);
  return <TutorSettings.Provider value={ai}>
    <Studio {...{page,go,choose,m,send:action,reply,notice,query,search:filter,split}}>
    <Suspense fallback={<p>Загружаем инструменты…</p>}>
      {page==='read'&&<div className={split?'split':''}>
        <article>
          <div className="source">{m.org}　/　{m.checkedAt}</div>
          <h1>{m.title}</h1>
          <p>{m.desc}</p>
          {m.clips||resource(m.url)?<Reader key={m.id} material={m} open={choose} bundled={m.url.startsWith('/lessons/')}/>:<>
            <CoursePreview key={m.id} url={m.url}/>
            <button className="chip" onClick={()=>send('source',m.id)}>Перейти к источнику ↗</button>
            <p>{m.status}</p>
            <div className="study-tools">{years.map(y=><button key={y} className="chip" onClick={()=>send('year',{id:m.id,year:y})}>{y}</button>)}</div>
            <h2>По этой теме</h2>{more.map(row=><button key={row.id} className="result" onClick={()=>open(row.id)}>{row.title}</button>)}
          </>}
          <small>{m.license||'Правообладатель указан на сайте источника'} · {m.access}</small>
        </article>
        {split&&<article><Practice open={open}/></article>}
      </div>}
      {page==='tasks'&&<Practice open={open}/>}
      {page==='plan'&&<PlanPage key={p.plan?.subject} plan={p.plan} onSetPlan={setPlan} ai={ai} onSetAi={setAi} onOpenCatalog={x=>send('find',x.query||'')}/>}
      {page==='season'&&<><h1>Календарь</h1><Season items={CATALOG} open={open}/><Compare open={open}/></>}
      {page==='library'&&<Library open={choose}/>}
      {page==='profile'&&<><h1>Мой прогресс</h1><Dashboard open={open}/><LocalModel ai={ai} set={setAi}/>
        <form onSubmit={async e=>{
          e.preventDefault()
          const {askAi}=await import('../../../src/lib/fallback')
          const result=await askAi(ai,keyword,'all','all')
          show(result.flatMap(r=>BY_ID.get(r.id)??[]))
        }}>
          <input value={keyword} onChange={e=>search(e.target.value)} placeholder="Тема или вопрос по каталогу"/>
          <button className="chip" disabled={!keyword.trim()}>Подобрать материалы</button>
        </form>
        {matches.map(row=><button className="result" key={row.id} onClick={()=>choose(row)}>{row.title}</button>)}
        <SharedImport paste />
        <Share data={{kind:'list',name:'Мой трек',ids:Object.keys(p.track).slice(0,200)}}/></>}
    </Suspense></Studio>
  </TutorSettings.Provider>;
}
createRoot(document.getElementById('root')!).render(<Pane/>);
