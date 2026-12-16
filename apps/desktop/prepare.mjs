import { build } from 'vite';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync, cpSync } from 'node:fs';
const outDir = resolve('apps/desktop/dist');
await build({
  configFile:false, root: resolve('apps/desktop/viewer'), publicDir:false,
  plugins:[react()], worker:{format:'es'},
  build:{outDir,emptyOutDir:true,rolldownOptions:{output:{codeSplitting:{groups:[
    {name:'webllm',test:/node_modules\/@mlc-ai\//},
  ]}}}},
});
mkdirSync(outDir+'/data',{recursive:true});
copyFileSync('dist/data/learning.json',outDir+'/data/learning.json');
cpSync('public/lessons',outDir+'/lessons',{recursive:true});
import { execFileSync } from 'node:child_process'; execFileSync(process.execPath,['scripts/python.mjs',outDir]);
