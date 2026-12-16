import {useEffect,useRef,useState} from 'react'
import {roomMessage,updateShared,type Packet,type Shared} from '../lib/sharedPlan'
import {snapshot,setPlan,useProfile} from '../lib/profile'
export function Coedit({channel,canStart}:{channel:RTCDataChannel;canStart:boolean}){
 const {plan}=useProfile()
 const [author]=useState(()=>crypto.randomUUID())
 const ref=useRef<Shared|undefined>(undefined)
 const [state,render]=useState<Shared>(),[message,notify]=useState(''),[week,choose]=useState(0)
 function apply(s:Shared){ref.current=s;render(s)}
 function transmit(p:Packet){
  const data=JSON.stringify(roomMessage.parse(p))
  if(new Blob([data]).size>60000||channel.readyState!=='open'||channel.bufferedAmount>200000){notify('Канал занят или план слишком велик. Используйте файл.');return false}
  try{channel.send(data);return true}catch{notify('Соединение прервано');return false}
 }
 useEffect(()=>{
  function receive(e:MessageEvent){
   try{
    if(typeof e.data!=='string'||e.data.length>60000)throw Error()
    const p=roomMessage.parse(JSON.parse(e.data))
    if(p.type==='start'){
     if(!canStart&&!ref.current&&confirm('Открыть общий черновик «'+p.plan.title.slice(0,120)+'»?'))apply({plan:p.plan,room:p.room,changes:{},time:0})
    }else if(ref.current){
     apply(updateShared(ref.current,p))
     notify('Изменения участника получены')
    }
   }catch{notify('Изменение не прошло проверку')}
  }
  channel.addEventListener('message',receive)
  return ()=>channel.removeEventListener('message',receive)
 },[channel,canStart])
 if(!state)return <><p>Создатель приглашения может открыть активный план. Получатель увидит только план и отметки выполнения.</p>
 {canStart&&plan&&<button className="chip" onClick={()=>{
  const room=crypto.randomUUID()
  if(confirm('Передать план для совместной работы?')&&transmit({type:'start',room,plan}))apply({room,plan,changes:{},time:0})
 }}>Открыть мой план для двоих</button>}<p>{message}</p></>
 const task=state.plan.tasks[week]
 function field(label:string,key:string,value:string){
  return <label style={{display:'grid',gap:5,marginBlock:12}}>{label}<textarea className="note-area" value={value} maxLength={8000} onChange={e=>{
   const s=ref.current!
   const packet:Packet={type:'edit',room:s.room,key,value:e.target.value,author,revision:s.time+1}
   if(transmit(packet)){apply(updateShared(s,packet));notify('Отправлено')}
  }}/></label>
 }
 return <div><p>Общий черновик. Правки видны сразу. При одновременном вводе в одном поле сохранится одна версия. Каждый участник сохраняет результат у себя до отключения.</p>
 {field('Название плана','title',state.plan.title)}{field('Общая цель','goal',state.plan.goal)}
 <select value={week} aria-label="Неделя общего плана" onChange={e=>choose(Number(e.target.value))}>{state.plan.tasks.map((t,i)=><option key={i} value={i}>Неделя {i+1} · {t.title}</option>)}</select>
 {field('Название недели',week+'.title',task.title)}{field('Тема недели',week+'.focus',task.focus)}{field('Задания по строкам',week+'.actions',task.actions.join('\n'))}{field('Проверка',week+'.checkpoint',task.checkpoint)}
 <button className="chip" onClick={()=>{if(confirm('Сохранить общий план вместо местного плана по этому предмету?')){const old=snapshot().plans[state.plan.subject];setPlan({...state.plan,completed:(old?.completed??[]).filter(i=>i<state.plan.tasks.length)});notify('План сохранён на устройстве')}}}>Сохранить у себя</button><p role="status">{message}</p></div>
}
