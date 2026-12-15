import { writeFileSync } from 'node:fs';
import { buildPlan } from '../../src/lib/plan';
import { CATALOG } from '../../src/data/catalog';
import { decode, snapshot } from '../../src/lib/profile';
const plan = buildPlan({subject:'economics',grade:'10',level:'basic',hours:4,weeks:4},CATALOG);
const stamp=new Date().toISOString();
const entry={updatedAt:stamp,marks:[],done:false,note:'Рынок'};
writeFileSync('sample.json',JSON.stringify(decode({...snapshot(),plan,plans:{economics:plan},track:{
  'orp-market':{id:'orp-market',status:'planned',addedAt:stamp,note:''}
},lessons:{'orp-market':{...entry,position:2},'orp-monopoly':{...entry,position:12.25}}})));
