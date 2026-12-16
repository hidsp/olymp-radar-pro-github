import {mkdirSync,copyFileSync} from 'node:fs'
for(const dest of process.argv.slice(2)){
 mkdirSync(dest+'/python',{recursive:true})
 for(const file of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'])
  copyFileSync('node_modules/pyodide/'+file,dest+'/python/'+file)
}
