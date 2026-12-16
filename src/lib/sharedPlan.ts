import {planSchema} from './profile'
import type {StudyPlan} from '../types'
import {z} from 'zod'
export const roomMessage=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('start'),room:z.uuid(),plan:planSchema}),
 z.strictObject({type:z.literal('edit'),room:z.uuid(),key:z.string().regex(/^(title|goal|[0-9]{1,3}\.(title|focus|actions|checkpoint))$/),value:z.string().max(8000),revision:z.int().min(1).max(10000000),author:z.uuid()})
])
export type Packet=z.infer<typeof roomMessage>
export type Shared={room:string;plan:StudyPlan;time:number;changes:Record<string,{revision:number;author:string}>}
export function updateShared(state:Shared,packet:Packet):Shared{
 if(packet.type!=='edit'||packet.room!==state.room)return state
 const {key,revision,author,value}=packet
 const old=state.changes[key]
 if(old&&(old.revision>revision||(old.revision===revision&&old.author>=author)))return state
 const plan=structuredClone(state.plan)
 if(key==='title'||key==='goal')plan[key]=value
 else{
  const [index,field]=key.split('.')
  const task=plan.tasks[Number(index)]
  if(!task)return state
  if(field==='actions')task.actions=value.split('\n')
  else if(field==='title'||field==='focus'||field==='checkpoint')task[field]=value
 }
 return {...state,time:Math.max(state.time,revision),plan,changes:{...state.changes,[key]:{revision,author}}}
}
