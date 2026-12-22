// Shared by the two independent layout checks. The optional argument is a packaged script.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const file=process.argv[2]||fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url));
const widths=[240,276,320,382,534,772];

export async function checkLayout(inputs,measure){
  const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
  const browser=await chromium.launch({executablePath,timeout:90000,args:['--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:900},locale:'zh-CN',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.setContent('<!doctype html><style>body{margin:0;font:15px/1.6 Arial,sans-serif}</style><main></main>');
    await page.addScriptTag({path:file});
    const result=await page.evaluate(measure,{inputs,widths});
    console.log(JSON.stringify({...result,errors},null,2));
    if(errors.length||Object.keys(result.failures).length)process.exitCode=1;
  }finally{await browser.close()}
}
