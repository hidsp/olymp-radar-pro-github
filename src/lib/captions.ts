export type Cue={time:number;end:number;text:string}
function seconds(t:string){return t.replace(',','.').split(':').reduce((n,k)=>n*60+Number(k),0)}
export function captions(raw:string):Cue[]{
 return raw.replace(/^\uFEFF/,'').replaceAll('\r','').split(/\n\s*\n/).flatMap(block=>{
 const match=block.match(/^(?:(?:\d+|[^\n]+)\n)?((?:\d+:)?\d\d:\d\d[.,]\d+)\s+-->\s+((?:\d+:)?\d\d:\d\d[.,]\d+)[^\n]*\n([\s\S]+)/)
 if(!match)return []
 const time=seconds(match[1]),end=seconds(match[2]),text=match[3].replace(/<[^>]*>/g,'').trim()
 return text&&time>=0&&end>time&&end<360000?[{time,end,text}]:[]
 }).sort((a,b)=>a.time-b.time)
}
export function vtt(rows:Cue[]){
 const stamp=(n:number)=>String(Math.floor(n/3600)).padStart(2,'0')+':'+new Date(n*1000).toISOString().slice(14,23)
 return 'WEBVTT\n\n'+rows.map(c=>stamp(c.time)+' --> '+stamp(c.end)+'\n'+c.text.replaceAll('<','&lt;')).join('\n\n')+'\n'
}
