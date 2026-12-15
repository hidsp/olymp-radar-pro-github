import { chromium } from 'playwright';
import katex from 'katex';
import { readFile,writeFile,mkdir,unlink } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Pre-render the licensed, bundled exercises. No WebView or network on the practice screen.
const assets=resolve('apps/android/app/src/main/assets');
const {problems}=JSON.parse(await readFile(assets+'/learning.json','utf8'));
await mkdir(assets+'/math',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const file=assets+'/math-render.html';
try {
  const page=await browser.newPage({viewport:{width:1600,height:260},deviceScaleFactor:2});
  const style=pathToFileURL(resolve('node_modules/katex/dist/katex.min.css')).href;
  for (const {id,formula} of problems) {
    if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid exercise id');
    const math=katex.renderToString(formula,{output:'html',throwOnError:true,trust:false});
    await writeFile(file,'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="'+style+
      '"><style>body{margin:0}main{display:inline-block;font-size:30px;padding:8px;white-space:nowrap}</style><main>'+math+'</main>');
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(()=>document.fonts.ready);
    const content=page.locator('main');
    const rect=await content.boundingBox();
    if (!rect||rect.width<20||rect.width>1600||rect.height>260)throw Error('Formula overflow: '+id);
    await content.screenshot({path:assets+'/math/'+id+'.png',omitBackground:true});
  }
} finally {
  await browser.close();
  await unlink(file).catch(()=>{});
}
