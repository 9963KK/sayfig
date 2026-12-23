// Produce the paired illustrations in the guide using the bundled chat
// client. No image assets, image post-processing or model access needed.
// npm run build && node examples/render-groups.mjs docs
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {materials,checks} from '../demo/catalog/readings.mjs';

const dir=process.argv[2];
if(!dir)throw Error('Provide an output directory for the PNGs.');
await mkdir(dir,{recursive:true});
const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const script=fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url));
const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
try{
  for(const [file,source,question,forms] of [
    ['group-guide',materials.groups,materials.groups.task,['seals','weave']],
    ['group-scope',materials.groups,['网页端和桌面端都列出了哪些功能？','哪些功能只出现在网页端和桌面端？'],['weave','weave']],
    ['group-difference',materials.groups,'网页端和桌面端有哪些不同？',['weave','seals']],
    ['group-inclusion',checks.groups,'哪些组是其他组的子集？',['nest','weave']]
  ]){
    const page=await browser.newPage({viewport:{width:960,height:340},locale:'zh-CN',reducedMotion:'reduce',
      deviceScaleFactor:1.5});
    await page.route(/^https?:/,r=>r.abort());
    await page.setContent('<!doctype html><style>body{margin:0;background:white;display:grid;gap:18px;'+
      'grid-template-columns:1fr 1fr;font:15px/1.6 Arial,sans-serif}main{min-width:0}</style><main></main><main></main>');
    await page.addScriptTag({path:script});
    await page.evaluate(async({text,question,forms})=>{
      document.querySelectorAll('main').forEach((host,i)=>{
        const task=Array.isArray(question)?question[i]:question;
        const {block}=Sayfig.understand({question:text+'\n'+task});
        if(block?.subject!=='groups')throw Error('Cannot resolve group query '+task);
        const message=Sayfig.mountMessage(host,{controls:false});
        message.render({blocks:[{...block,form:forms[i]}]});
        if(message.readings[0]?.form!==forms[i]||host.scrollWidth>host.clientWidth)throw Error('Invalid comparison');
        const figure=message.board.shadowRoot.querySelector('figure');
        host.style.background=getComputedStyle(figure).backgroundColor;
      });
      await document.fonts.ready;
    },{text:source.text,question,forms});
    await page.screenshot({path:join(dir,file+'.png'),fullPage:true});
    await page.close();
  }
}finally{await browser.close()}
