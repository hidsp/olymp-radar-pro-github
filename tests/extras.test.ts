import test from 'node:test'
import assert from 'node:assert/strict'
import {captions,vtt} from '../src/lib/captions'
import {roomMessage,updateShared,type Shared} from '../src/lib/sharedPlan'
import {planSchema} from '../src/lib/profile'
import {buildPlan} from '../src/lib/plan'
import {CATALOG} from '../src/data/catalog'

test('captions normalize SRT and VTT and remove markup',()=>{
 const rows=captions('1\r\n00:00:01,200 --> 00:00:02,500\r\n<b>Текст</b>\r\n\r\n')
 assert.deepEqual(rows,[{time:1.2,end:2.5,text:'Текст'}])
 assert.deepEqual(captions(vtt(rows)),rows)
 assert.deepEqual(captions('1\n00:00:02,000 --> 00:00:01,000\nInvalid'),[])
})
test('concurrent independent plan edits and conflicting revisions converge',()=>{
 const plan=planSchema.parse(buildPlan({subject:'math',grade:'10',level:'basic',weeks:4,hours:4},CATALOG))
 const room=crypto.randomUUID(),author=crypto.randomUUID(),other=crypto.randomUUID()
 const state:Shared={plan,room,time:0,changes:{}}
 const edit=(key:string,value:string,a=author)=>roomMessage.parse({type:'edit',room,author:a,key,value,revision:1})
 const a=edit('goal','Goal'),b=edit('0.focus','New week',other),c=edit('goal','Other',other)
 const left=[a,b,c].reduce(updateShared,state),right=[c,a,b].reduce(updateShared,state)
 assert.deepEqual(left,right)
 assert.equal(left.plan.tasks[0].focus,'New week')
 assert.equal(updateShared(left,a),left)
 assert.throws(()=>roomMessage.parse({...a,key:'__proto__'}))
})
