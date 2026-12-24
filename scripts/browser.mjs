// The one place that finds and starts Chromium for tests, checks and examples.
import {chromium} from 'playwright-core';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';

const executablePath=process.env.CHROME_PATH||['/usr/bin/chromium','/snap/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
// Snap Chromium has a private /tmp. Profiles written there outlive the browser
// because Playwright only deletes the path it sees. Both see this directory.
const common=join(homedir(),'snap/chromium/common');
const snap=Boolean(executablePath?.startsWith('/snap/')&&existsSync(common));

async function launch(options){
  const dir=mkdtempSync(join(snap?common:tmpdir(),'sayfig-'));
  const clean=()=>rmSync(dir,{recursive:true,force:true,maxRetries:5});
  // Playwright and Chromium read TMPDIR. There is no launch option for it.
  const before=process.env.TMPDIR;
  if(snap)process.env.TMPDIR=dir;
  try{
    const browser=await chromium.launch({...options,executablePath,downloadsPath:dir});
    // Ctrl-C and crashes skip close(). Playwright has registered its own exit
    // handler by now, so Chromium is killed before this one runs.
    process.once('exit',clean);
    // The disconnected event is too early, Chromium is still writing its profile.
    const close=browser.close.bind(browser);
    browser.close=async options=>{try{await close(options)}finally{process.off('exit',clean);clean()}};
    return {browser,dir};
  }catch(error){
    clean();
    throw error;
  }finally{
    if(before!==undefined)process.env.TMPDIR=before;
    else if(snap)delete process.env.TMPDIR;
  }
}

// Resolves to the browser and a directory that it shares with Node. Downloads
// go there too, and closing the browser removes it. TMPDIR belongs to the
// whole process, so overlapping launches take turns.
let turn=Promise.resolve();
export function launchBrowser(options){
  const started=turn.then(()=>launch(options));
  turn=started.catch(()=>{});
  return started;
}
