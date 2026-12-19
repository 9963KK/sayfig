// Run with Node and playwright-core in the source checkout or in the unpacked package.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';

const source=process.argv[2];
const spec=source?JSON.parse(await readFile(source,'utf8')):{blocks:[{
  type:'columns',unit:'个',items:[126,165,148,192,205,236].map((value,i)=>({label:(i+1)+'月',value}))
}]};
const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.route(/^https?:/,route=>route.abort());
  await page.setContent('<main style="font:16px system-ui,sans-serif"></main>');
  await page.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const png=await page.evaluate(async spec=>{
    const message=window.Sayfig.mountMessage(document.querySelector('main'),{controls:false});
    const result=message.render(spec);
    if(!result||result.warnings.length)throw Error('Incomplete message');
    const blob=await message.toPNG();
    const reader=new FileReader();
    return new Promise((resolve,reject)=>{
      reader.onerror=()=>reject(reader.error);
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
  },spec);
  const buffer=Buffer.from(png,'base64');
  await writeFile(process.argv[3]??'sayfig.png',buffer);
}finally{await browser.close()}
