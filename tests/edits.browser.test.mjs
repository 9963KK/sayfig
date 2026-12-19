import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
let browser, page;
const errors = [];
import { fileURLToPath } from 'node:url';

before(async () => {
  const bin = process.env.CHROME_PATH || ['/usr/bin/chromium', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
  browser=await chromium.launch({executablePath:bin,timeout:90000,args:['--disable-dev-shm-usage']});
  page=await browser.newPage({reducedMotion:'reduce'});
  page.on('pageerror', e=>errors.push(e.message));
  const result=await build({stdin:{contents:`import './dist/element.js';
    import * as C from './dist/index.js';
    window.C=C;`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,write:false});
  await page.setContent('<gen-board id="board"></gen-board>');
  await page.addScriptTag({content:result.outputFiles[0].text});
});
after(async()=>{await browser?.close();assert.deepEqual(errors,[])});

test('edits keep live charts, commit through SSE, preserve other DOM nodes and roll back on cancellation or failure',async()=>{
  const result=await page.evaluate(async()=>{
    const b=document.querySelector('#board'), root=b.shadowRoot;
    const items=[12,18,9,23,15,28,21].map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
    b.update({datasets:{week:{unit:'km',items}},blocks:[
      {id:'total',type:'hero',title:'累计',value:126},
      {id:'distance',type:'trend',dataRef:'week'},
      {id:'cta',type:'actions',items:[{label:'更多',ask:'more'}]}
    ]},{final:true});
    const original=b.snapshot, button=root.querySelector('button'), hero=root.querySelector('.hero');
    const change={id:'distance',path:'/type',value:'chart'};
    const packet={mode:'patch',patches:[change]};
    const stream=b.begin();
    for(const ch of JSON.stringify(packet)){
      stream.write(ch);stream.flush();
      if(root.querySelectorAll('.tr-pt,.bar').length!==7) throw Error('chart disappeared during edit');
    }
    const preview=root.querySelectorAll('.bar').length;
    stream.cancel();
    const restored=root.querySelectorAll('.tr-pt').length;
    const resp=new Response('event: delta\ndata: '+JSON.stringify({d:JSON.stringify(packet)})+'\n\ndata: [DONE]\n\n');
    const out=await C.consumeSSE(resp,b.begin());
    const values=Array.from(root.querySelectorAll('.bar .v'),e=>e.textContent);
    const chart=root.querySelector('.chart');
    b.patch({id:'total',path:'/title',value:'累计骑行'});
    const sameDom=hero===root.querySelector('.hero') && chart===root.querySelector('.chart') && button===root.querySelector('button');
    const snap=b.snapshot;
    const invalid=b.begin();
    invalid.write('{"mode":"patch","patches":[{"id":"total","path":"/title","value":"临时"}');
    invalid.flush();
    invalid.write(',{"id":"distance","path":"/type","value":"diagram"}]}');
    let failed=false;
    try{invalid.finish()}catch{failed=true}
    const unchanged=JSON.stringify(snap)===JSON.stringify(b.snapshot) && root.querySelector('.hero-t .t').textContent==='累计骑行';
    const partial=b.update({mode:'update',blocks:[{keep:0},{replace:1,type:'chart',items:[]},{keep:2}]},{final:true});
    const late=b.begin();
    late.write(JSON.stringify({mode:'patch',patches:[{...change,value:'trend'}]}));
    late.flush();
    b.patch({id:'total',path:'/title',value:'最终里程'});
    late.finish();
    const guarded=late.closed && root.querySelectorAll('.bar').length===7 && root.querySelector('.hero-t .t').textContent==='最终里程';
    const update={mode:'patch',datasets:{week:{items:items.slice(5),unit:'km'}}};
    b.update(update);b.flush();
    const previewCount=root.querySelectorAll('.bar').length;
    b.update(update,{final:true});
    return {preview,restored,values,failed,unchanged,sameDom,guarded,previewCount,
      original:original.datasets.week.items.length,mode:out.mode,count:root.querySelectorAll('.bar').length,
      kept:partial.warnings[0].includes('kept previous'),busy:root.querySelector('.gb').getAttribute('aria-busy')};
  });
  assert.deepEqual(result,{preview:7,restored:7,values:[12,18,9,23,15,28,21].map(n=>n+' km'),
    failed:true,unchanged:true,sameDom:true,guarded:true,previewCount:2,original:7,mode:'patch',count:2,kept:true,busy:'false'});
});

test('a failed custom renderer cannot replace a committed page',async()=>{
  const result=await page.evaluate(()=>{
    const b=document.querySelector('#board');
    C.registerComponent({type:'fail',usage:'test',schema:{type:'object',properties:{text:{type:'string'}},required:['text']},
      render(p,c){if(p.text==='bad')throw Error('bad renderer');return '<p>'+c.esc(p.text)+'</p>';}});
    b.update({blocks:[{id:'x',type:'fail',text:'OK'}]},{final:true});
    let error;
    try {b.patch({id:'x',path:'/text',value:'bad'});} catch(e){error=e.message}
    return [error,b.snapshot.blocks[0].text,b.shadowRoot.querySelector('p').textContent];
  });
  assert.deepEqual(result,['bad renderer','OK','OK']);
});

test('standalone editing demo reopens the same history and works at desktop and phone widths',async()=>{
  const p=await browser.newPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const html=await readFile(new URL('../demo/offline.html', import.meta.url),'utf8');
  await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
  await p.goto('https://canvas.test/');
  await p.setViewportSize({width:1330,height:850});
  if(process.env.CANVAS_SHOTS)await p.screenshot({path:process.env.CANVAS_SHOTS+'/new-desktop.png',fullPage:true});
  await p.click('#switch');
  assert.equal(await p.locator('gen-board .bar').count(),7);
  assert.ok(!(await p.textContent('#packet')).includes('items'));
  await p.click('#title');await p.click('#filter');
  assert.equal(await p.locator('gen-board .bar').count(),2);
  assert.equal(await p.locator('gen-board .hv').textContent(),'49km');
  const before=await p.textContent('#snapshot');
  await p.click('#invalid');
  assert.equal(await p.textContent('#snapshot'),before);
  assert.equal(await p.getAttribute('#status','data-error'),'true');
  assert.equal(await p.textContent('#version'),'版本 4 / 4');
  await p.click('#undo');await p.reload();
  assert.equal(await p.textContent('#version'),'版本 3 / 4');
  await p.click('#redo');
  assert.equal(await p.textContent('#snapshot'),before);
  await p.click('#reset');
  for (const width of [390,320]) {
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
    if(process.env.CANVAS_SHOTS)await p.screenshot({path:process.env.CANVAS_SHOTS+'/new-'+width+'.png',fullPage:true});
    await p.click('#switch');
    assert.equal(await p.locator('gen-board .bar').count(),7);
    await p.click('#undo');
    assert.equal(await p.locator('gen-board .tr-pt').count(),7);
  }
  await p.close();
});

test('layout changes preserve a bound series, slide position on patch, and live updates', async()=>{
  const result=await page.evaluate(()=>{
    const b=document.createElement('gen-board');
    document.body.append(b);
    const data={title:'Test',datasets:{d:{unit:'km',items:[{label:'<b>A</b>',value:10},{label:'B',value:24}]}},blocks:[
      {type:'hero',id:'total',value:34,title:'Sum'},
      {type:'heading',id:'detail',text:'Detail'},
      {type:'trend',id:'plot',dataRef:'d'},
      {type:'actions',id:'ask',items:[{label:'Next',ask:'next'}]}
    ]};
    b.update(data,{final:true});
    const root=b.shadowRoot, raw=JSON.stringify(b.snapshot);
    const plot=root.querySelector('.trend');
    const values=[];
    b.setAttribute('layout','dashboard');
    values.push(root.querySelectorAll('.lc-tile').length,root.querySelectorAll('.lc-metrics strong')[1].textContent);
    b.setAttribute('layout','magazine');
    values.push(root.querySelector('.lc-ledger dt').textContent,root.querySelectorAll('.lc-ledger b').length);
    b.setAttribute('layout','slides');
    b.goToSlide(1);
    values.push(b.slideCount,b.slideIndex,root.querySelectorAll('.lc-slide:not([hidden]) .block').length,plot===root.querySelector('.trend'),JSON.stringify(b.snapshot)===raw);
    b.patch({id:'plot',path:'/type',value:'columns'});
    values.push(b.slideIndex,!!root.querySelector('.lc-slide:not([hidden]) .col-graph'));
    b.setAttribute('layout','invalid');
    values.push(root.querySelectorAll('.gb>.block').length);
    const stream=b.begin();
    stream.write('{"title":"New","blocks":[{"type":"text","text":"Hi');
    b.flush();
    b.setAttribute('layout','slides');
    stream.write(' there"}]}');
    stream.finish();
    values.push(b.slideCount,b.snapshot.blocks[0].text);
    b.reset();
    values.push(b.slideCount,root.querySelector('.gb').children.length);
    b.remove();
    return values;
  });
  assert.deepEqual(result,[2,'17km','<b>A</b>',0,2,1,3,true,true,1,true,4,1,'Hi there',0,0]);
});

test('the Sayfig demo streams one record at a time and preserves existing artwork on patch',async()=>{
  const p=await browser.newPage({reducedMotion:'reduce'});
  try {
    p.on('pageerror',e=>errors.push(e.message));
    await p.setContent(await readFile(new URL('../demo/sayfig.html',import.meta.url),'utf8'));
    const totals=()=>p.evaluate(()=>{
      const root=document.querySelector('gen-board').shadowRoot;
      return [root.querySelectorAll('[data-petal]').length,root.querySelectorAll('[data-km]').length];
    });
    await p.waitForFunction(()=>document.querySelector('gen-board').snapshot);
    assert.deepEqual(await totals(),[0,126]);
    assert.equal(await p.locator('[data-view=route]').getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('gen-board svg').count(),1);
    assert.equal(await p.locator('#nameplate [data-piece]').count(),5);
    assert.ok(await p.locator('#replay').isHidden());
    for(const width of [1240,390,320]) {
      await p.setViewportSize({width,height:920});
      await p.waitForFunction(portrait=>{
        const box=document.querySelector('gen-board').shadowRoot.querySelector('svg').viewBox.baseVal;
        return (box.width < box.height)===portrait;
      },width<520);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.equal(await p.locator('gen-board .labels text').count(),7);
      if(process.env.CANVAS_SHOTS)await p.screenshot({path:process.env.CANVAS_SHOTS+'/sayfig-'+width+'.png',fullPage:true});
    }
    await p.evaluate(()=>{
      const b=document.querySelector('gen-board');
      window.prefix=[...b.shadowRoot.querySelectorAll('[data-km]')].slice(0,77)
        .map(node=>({node,x:node.cx.baseVal.value,y:node.cy.baseVal.value}));
      document.getElementById('more').click();
    });
    assert.deepEqual(await totals(),[0,130]);
    assert.ok(await p.evaluate(()=>{
      const dots=document.querySelector('gen-board').shadowRoot.querySelectorAll('[data-km]');
      return window.prefix.every(({node,x,y},i)=>node===dots[i] && x===node.cx.baseVal.value && y===node.cy.baseVal.value);
    }));
    await p.click('[data-view=flowers]');
    assert.deepEqual(await totals(),[130,0]);
    assert.match(await p.locator('gen-board svg').getAttribute('aria-label'),/单日最远 32 公里/);
    await p.click('[data-view=mosaic]');
    assert.equal(await p.locator('gen-board [data-tile]').count(),7);
    assert.match(await p.locator('gen-board svg').getAttribute('aria-label'),/周末占比 40.8%/);
    await p.click('[data-view=route]');
    assert.deepEqual(await totals(),[0,130]);
    await p.click('#more');
    assert.deepEqual(await totals(),[0,126]);
    await p.evaluate(()=>{
      document.getElementById('watch').click();
      document.getElementById('next').click();
    });
    assert.deepEqual(await totals(),[0,30]);
    await p.click('[data-view=flowers]');
    assert.deepEqual(await totals(),[30,0]);
    await p.click('#next');
    assert.deepEqual(await totals(),[39,0]);
    await p.click('[data-view=route]');
    assert.deepEqual(await totals(),[0,39]);
    assert.equal(await p.evaluate(()=>document.querySelector('gen-board').snapshot),null);
    for(const km of [62,77,105,126]){
      await p.click('#next');
      assert.deepEqual(await totals(),[0,km]);
    }
    assert.equal(await p.locator('#exhibit').getAttribute('data-run'),'done');
    await p.click('#next');
    assert.deepEqual(await totals(),[0,12]);
    assert.equal(await p.locator('#exhibit').getAttribute('data-run'),'paused');
    await p.click('[data-view=all]');
    const tiles=p.locator('gen-board [data-tile]');
    const mosaic=p.locator('gen-board [data-art=mosaic]');
    assert.equal(await p.locator('gen-board svg').count(),3);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const [i,km] of [12,30,39,62,77,105,126].entries()){
      if(i)await p.click('#next');
      assert.deepEqual(await totals(),[km,km]);
      assert.equal(await tiles.count(),i+1);
      if(i<5)assert.match(await mosaic.textContent(),/等待周末记录/);
    }
    assert.match(await mosaic.textContent(),/38.9%/);
    await p.setViewportSize({width:1240,height:900});
    await p.waitForFunction(()=>document.querySelector('gen-board').shadowRoot.querySelector('svg').viewBox.baseVal.width===356);
    await p.click('#more');
    assert.deepEqual(await totals(),[130,130]);
    assert.match(await mosaic.textContent(),/40.8%/);
    assert.match(await p.locator('gen-board [data-art=flowers]').textContent(),/32km/);
  } finally {
    await p.close();
  }
});
