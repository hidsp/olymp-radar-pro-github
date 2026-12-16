// Opaque iframe hosts a disposable worker. Only the bundled Python files cross the boundary.
export function python(code:string,output:(text:string)=>void){
 let closed=false
 const box=document.createElement('iframe')
 box.hidden=true
 box.setAttribute('sandbox','allow-scripts')
 box.title='Python'
 const worker=`
 onmessage=async({data:{files,source}})=>{
  const lines=[]
  try{
   self.fetch=async url=>{
    const name=String(url).split('/').pop()
    if(!Object.hasOwn(files,name))throw Error('Network disabled')
    return new Response(files[name],{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}})
   }
   for(const name of ['pyodide.js','pyodide.asm.js']) importScripts(URL.createObjectURL(new Blob([files[name]],{type:'text/javascript'})))
   const print=s=>{if(lines.length<500)lines.push(String(s).slice(0,2000))}
   const py=await loadPyodide({indexURL:'https://python.invalid/',stdout:print,stderr:print})
   const result=await py.runPythonAsync(source)
   if(result!==undefined)print(result)
   postMessage(lines.join('\\n').slice(0,30000)||'Готово')
  }catch(e){postMessage('Ошибка · '+String(e).slice(-1800))}
 }`
 box.srcdoc=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none'"><script>
 addEventListener('message',e=>{
 if(e.source!==parent)return
 const w=new Worker(URL.createObjectURL(new Blob([e.data.worker],{type:'text/javascript'})))
 w.onmessage=r=>{if(typeof r.data==='string')parent.postMessage(r.data.slice(0,30000),'*')}
 w.onerror=()=>parent.postMessage('Ошибка запуска Python','*')
 w.postMessage(e.data)
 },{once:true})</script>`
 function close(){
 closed=true;box.remove();window.removeEventListener('message',receive);clearTimeout(timer)
 }
 function receive(e:MessageEvent){
 if(!closed&&e.source===box.contentWindow&&typeof e.data==='string'){output(e.data);close()}
 }
 const timer=setTimeout(()=>{close();output('Время выполнения Python истекло.')},45000)
 window.addEventListener('message',receive)
 box.onload=async()=>{
  try{
   const names=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']
   const files=await Promise.all(names.map(async name=>{
    const response=await fetch('/python/'+name)
    if(!response.ok)throw Error()
    return response.arrayBuffer()
   }))
   if(!closed)box.contentWindow?.postMessage({source:code,worker,files:Object.fromEntries(names.map((n,i)=>[n,files[i]]))},'*',files)
  }catch{output('Файлы Pyodide недоступны. Обновите приложение.');close()}
 }
 document.body.append(box)
 return close
}
