import { sections } from '../demo/catalog/data.mjs';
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

test('the offline feature list filters, previews, streams and opens individual entries on mobile',async()=>{
  const p=await browser.newPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try {
    const url=new URL('../demo/features.html',import.meta.url);
    await p.goto(url.href);
    const rows=sections.flatMap(section=>section.rows);
    const visible=p.locator('.entry:visible');
    const search=p.locator('#query');
    assert.equal(await visible.count(),rows.length);
    await search.fill('内置组件');
    assert.equal(await visible.count(),rows.filter(row=>row.kind==='component').length);
    await search.fill('');
    await p.click('#toggle');
    await p.waitForFunction(n=>[...document.querySelectorAll('gen-board')].filter(b=>b.snapshot).length===n,
      rows.filter(row=>row.spec).length+1);
    assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('gen-board')].filter(board=>
      !board.shadowRoot.querySelector('.block')?.childElementCount).map(board=>board.closest('details').id)),[]);
    await p.click('#toggle');
    await p.locator('aside button').filter({hasText:'数据图表'}).click();
    assert.equal(await visible.count(),sections.find(s=>s.id==='charts').rows.length);
    await search.fill('Donut');
    assert.equal(await visible.getAttribute('id'),'donut');
    await p.click('#donut > summary');
    await p.click('#donut .snippet summary');
    assert.deepEqual(JSON.parse(await p.locator('#donut pre').textContent()),
      await p.locator('#donut gen-board').evaluate(board=>JSON.parse(JSON.stringify(board.snapshot))));
    await search.fill('no matching feature');
    await p.click('#empty button');
    assert.equal(await visible.count(),rows.length);

    await p.setViewportSize({width:320,height:840});
    await p.selectOption('#category','art');
    await p.click('#route > summary');
    assert.equal(await p.locator('#route [data-km]').count(),126);
    await p.locator('#route input').press('Home');
    assert.equal(await p.locator('#route [data-km]').count(),12);
    await p.selectOption('#category','all');
    await p.goto(url.href+'#trend');
    await p.waitForSelector('#trend[open] .tr-pt.peak b');
    assert.ok(await p.locator('#trend .tr-pt.peak b').evaluate(label=>
      label.getBoundingClientRect().top>=label.closest('.trend').getBoundingClientRect().top));
    await p.goto(url.href+'#actions');
    await p.click('#actions [data-ask]');
    assert.match(await p.locator('#actions .response').textContent(),/genui-ask.*周末/);
    await p.goto(url.href+'#stream');
    await p.click('#stream .controls button');
    await p.click('#stream .controls button');
    assert.equal(await p.locator('#stream .tr-pt').count(),7);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  } finally {
    await p.close();
  }
});

test('chat streams a board, changes artwork locally, sends context and reopens its history',async()=>{
  const p=await browser.newPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const requests=[];
  try {
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route('https://9963kk.github.io/sayfig/',route=>route.fulfill({body,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',route=>{
      requests.push(route.request().postDataJSON());
      const spec={blocks:[{type:'flowers',unit:'页',items:[{label:'周一',value:5},{label:'周二',value:10}]},{type:'text',text:'周二更多。'}]};
      const stream=JSON.stringify(spec).match(/.{1,16}/g).map(d=>'event: delta\ndata: '+JSON.stringify({d})+'\n\n').join('');
      return route.fulfill({contentType:'text/event-stream',body:stream+'event: done\ndata: {}\n\n',
        headers:{'access-control-allow-origin':'https://9963kk.github.io'}});
    });
    await p.goto('https://9963kk.github.io/sayfig/');
    assert.equal(await p.locator('body').innerText().then(text=>text.includes('骑行')),false);
    await p.press('#choice','ArrowDown');
    assert.equal(await p.locator('[role=menuitemradio]:focus').getAttribute('data-value'),'auto');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#choice').getAttribute('value'),'botanic');
    await p.fill('#input','周一读了 5 页，周二 10 页，画成花束。');
    await p.press('#input','Enter');
    await p.waitForSelector('gen-board .picker-button[data-kind=style]');
    assert.equal(requests[0].style,'auto');
    assert.equal(requests[0].search,true);
    assert.equal(await p.locator('gen-board .edition .corolla').count(),2);
    for(const [style,selector] of [['shanshui','path'],['rhythm','circle'],['swiss','.press'],['abstract','rect']]){
      await p.click('gen-board .picker-button[data-kind=style]');
      assert.equal(await p.locator('#picker .swatch svg').count(),6);
      await p.click('#picker [data-value='+style+']');
      assert.equal(await p.locator('gen-board .block[data-type=composition]').getAttribute('data-edition'),style);
      assert.ok(await p.locator('gen-board .edition '+selector).count());
      assert.deepEqual(await p.locator('gen-board .edition li b').allTextContents(),['5页','10页']);
    }
    assert.equal(await p.locator('#choice').getAttribute('value'),'botanic');
    assert.equal(requests.length,1);
    await p.fill('#input','两天相差几页？');
    await p.click('#send');
    await p.waitForFunction(()=>document.querySelectorAll('.message-actions').length===2);
    assert.equal(JSON.parse(requests[1].history[0].a).blocks[0].type,'flowers');
    await p.reload();
    await p.click('#search');
    await p.fill('#find','no match');
    assert.equal(await p.locator('.saved').count(),0);
    await p.click('#clear');
    assert.equal(await p.locator('#find:focus').count(),1);
    await p.press('#find','Escape');
    assert.equal(await p.locator('#find').isVisible(),false);
    await p.click('.saved button:first-child');
    assert.equal(await p.locator('gen-board').count(),2);
    assert.deepEqual(await p.locator('gen-board .block[data-edition]').evaluateAll(nodes=>nodes.map(n=>n.dataset.edition)),['abstract','botanic']);
    await p.setViewportSize({width:320,height:700});
    await p.click('#choice');
    const menu=await p.locator('#picker').boundingBox();
    assert.ok(menu.x>=0&&menu.y>=0&&menu.x+menu.width<=320&&menu.y+menu.height<=700);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#choice:focus').count(),1);
    await p.click('#open');
    await p.click('#new');
    assert.equal(await p.locator('#messages .user').count(),0);
    assert.equal(await p.locator('#intro').isVisible(),true);
  }finally{await p.close()}
});

test('changing one chart preserves mixed units, adjacent artwork, prose and open sources',async()=>{
  const p=await browser.newPage({viewport:{width:1240,height:1024}});
  p.on('pageerror',e=>errors.push(e.message));
  const url='https://9963kk.github.io/sayfig/';
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    const turn={q:'天气示例',style:'swiss',sources:[{title:'预报',url:'https://example.org/'}],page:{blocks:[
      {type:'stats',items:[{value:1,unit:'°C',label:'气温'},{value:-2,unit:'°C',label:'体感'},
        {value:98,unit:'%',label:'湿度'},{value:18,unit:'AQI',label:'空气质量指数'}]},
      {type:'text',text:'**出行建议** 请注意保暖。'},
      {type:'trend',unit:'°C',items:[{value:1,label:'上午'},{value:4,label:'下午'}]}
    ]}};
    await p.goto(url);
    await p.evaluate(turn=>localStorage.setItem('sayfig.chat.v1',JSON.stringify([{title:turn.q,turns:[turn]}])),turn);
    await p.reload();
    await p.click('.saved button:first-child');
    await p.click('.sources summary');
    const buttons=p.locator('gen-board .picker-button[data-kind=style]');
    assert.equal(await buttons.count(),2);
    assert.equal(await p.locator('gen-board [data-kind=chart]').count(),1);
    assert.equal(await p.locator('gen-board .save-image').count(),2);
    const saved=p.waitForEvent('download');
    await p.locator('gen-board .save-image').last().click();
    assert.equal((await saved).suggestedFilename(),'Sayfig-3.png');
    const text=await p.locator('gen-board .text').elementHandle();
    const chart=await p.locator('gen-board .edition').elementHandle();
    const read=()=>text.evaluate(el=>{
      const css=getComputedStyle(el);
      return [el.isConnected,el.innerText,css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.padding,
        css.color,el.offsetTop,el.offsetWidth,el.offsetHeight,
        getComputedStyle(el.closest('.gb')).backgroundColor,getComputedStyle(el,'::before').content];
    });
    const original=await read();
    for(const id of ['abstract','botanic','shanshui','rhythm','auto']){
      await buttons.first().click();
      await p.click('#picker [data-value='+id+']');
      assert.equal(await p.locator('gen-board .block[data-type=stats]').getAttribute('data-edition'),id);
      assert.deepEqual(await p.locator('gen-board .stat .v').allTextContents(),['1°C','-2°C','98%','18AQI']);
      assert.deepEqual(await read(),original);
      assert.ok(await chart.evaluate(el=>el.isConnected&&el.closest('.block').dataset.edition==='swiss'));
      assert.equal(await p.locator('gen-board[data-edition],gen-board .block[data-type=text][data-edition]').count(),0);
      assert.equal(await p.locator('.sources[open] a').count(),1);
      assert.equal(await p.locator('#choice').getAttribute('value'),'swiss');
    }
    await buttons.last().click();
    await p.click('#picker [data-value=auto]');
    await p.waitForSelector('gen-board .trend');
    await buttons.last().click();
    await p.click('#picker [data-value=shanshui]');
    const type=p.locator('gen-board [data-kind=chart]');
    await type.click();
    assert.equal(await p.locator('#picker [data-value=donut]').count(),0);
    await p.click('#picker [data-value=columns]');
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),['1','4']);
    assert.deepEqual(await read(),original);
    await p.reload();
    await p.click('.saved button:first-child');
    assert.deepEqual(await buttons.evaluateAll(els=>els.map(el=>el.value)),['auto','shanshui']);
    assert.equal(await type.getAttribute('value'),'columns');
    assert.equal(await p.locator('#chart').getAttribute('value'),'auto');
    assert.equal(await p.locator('.col-cell').count(),2);
    assert.equal(await p.locator('#choice').getAttribute('value'),'swiss');
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('sayfig.chat.v1'))[0].turns[0].page),turn.page);
  }finally{await p.close()}
});

test('chart choice reaches the server, keeps structure under art changes and explains missing charts',async()=>{
  const p=await browser.newPage({viewport:{width:320,height:750},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const requests=[];
  const url='https://9963kk.github.io/sayfig/';
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',r=>{
      requests.push(r.request().postDataJSON());
      const text={type:'text',text:'四月增量最大。'};
      const trend={type:'trend',unit:'个',items:[126,165,148,192,205,236].map((value,i)=>({label:(i+1)+'月',value}))};
      const output=[{blocks:[trend,text]},{blocks:[text]},{blocks:[text],format:'prose'},
        {blocks:[{type:'columns',items:[{label:'月份'}]},text]}][requests.length-1];
      return r.fulfill({contentType:'text/event-stream',body:'event: done\ndata: '+JSON.stringify({output})+'\n\n',
        headers:{'access-control-allow-origin':'https://9963kk.github.io'}});
    });
    await p.goto(url);
    const pick=async(selector,id)=>{
      await p.click(selector);
      await p.click('#picker [data-value='+id+']');
    };
    await pick('#chart','columns');
    await pick('#choice','botanic');
    const ask=async()=>{
      await p.fill('#input','画出变化趋势');
      await p.click('#send');
      await p.waitForSelector('.turn:last-child .message-actions');
    };
    await ask();
    assert.equal(requests[0].style,'columns');
    const values=['126','165','148','192','205','236'];
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),values);
    await pick('gen-board [data-kind=style]','abstract');
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),values);
    await pick('gen-board [data-kind=chart]','trend');
    assert.deepEqual(await p.locator('.tr-pt b').allTextContents(),values.map(v=>v+'个'));
    await pick('gen-board [data-kind=chart]','auto');
    assert.equal(await p.locator('.edition li').count(),6);
    assert.equal(requests.length,1);
    assert.ok(await p.evaluate(()=>document.querySelector('#composer').scrollWidth<=document.querySelector('#composer').clientWidth));
    for(const reason of [/文字块/,/普通文字/,/格式有误/]){
      await ask();
      assert.match(await p.locator('.turn:last-child .canvas-note').innerText(),reason);
    }
    assert.equal(JSON.parse(requests[1].history[0].a).blocks[0].type,'trend');
  }finally{await p.close()}
});

test('chat stops, retries and edits the last turn without losing the draft or duplicating history',async()=>{
  const p=await browser.newPage({viewport:{width:390,height:820}});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route('https://9963kk.github.io/sayfig/',route=>route.fulfill({body,contentType:'text/html'}));
    await p.addInitScript(()=>{
      window.requests=[];
      window.fetch=async(url,{signal,body})=>{
        window.requests.push(JSON.parse(body));
        const n=window.requests.length;
        if(n===1||n===3)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
        const d=JSON.stringify({blocks:[{type:'text',text:'回答 '+n}]});
        return new Response('event: delta\ndata: '+JSON.stringify({d})+'\n\nevent: done\ndata: {}\n\n');
      };
    });
    await p.goto('https://9963kk.github.io/sayfig/');
    await p.fill('#input','看看附件');
    await p.setInputFiles('#upload',{name:'日记.csv',mimeType:'text/csv',buffer:Buffer.from('日期,页数\n周一,5')});
    await p.waitForSelector('#attach:visible');
    await p.click('#send');
    await p.waitForSelector('.turn.busy');
    assert.equal(await p.locator('.user .bubble p').innerText(),'看看附件');
    assert.equal(await p.locator('.sent-file pre').isVisible(),false);
    assert.equal(await p.locator('.byline [data-piece]').count(),5);
    await p.fill('#input','未发送的下一条');
    await p.click('#send');
    await p.waitForSelector('.stopped');
    await p.click('.again:first-child');
    await p.waitForSelector('.message-actions [aria-label=重新生成]');
    assert.equal(await p.locator('.turn').count(),1);
    assert.equal(await p.inputValue('#input'),'未发送的下一条');
    await p.click('[aria-label=重新生成]');
    await p.waitForSelector('.turn.busy');
    await p.click('#send');
    await p.waitForSelector('.turn:not(.busy) gen-board .text');
    assert.equal(await p.locator('gen-board .text').innerText(),'回答 2');
    await p.click('[aria-label=编辑问题]');
    assert.equal(await p.inputValue('#input'),'看看附件');
    assert.equal(await p.locator('#attach span').innerText(),'日记.csv');
    await p.click('#cancel');
    assert.equal(await p.inputValue('#input'),'未发送的下一条');
    await p.click('[aria-label=编辑问题]');
    await p.fill('#input','统计总页数');
    await p.click('#send');
    await p.waitForSelector('.message-actions [aria-label=重新生成]');
    assert.equal(await p.locator('.turn').count(),1);
    assert.equal(await p.inputValue('#input'),'未发送的下一条');
    assert.equal(await p.locator('gen-board .text').innerText(),'回答 4');
    const requests=await p.evaluate(()=>window.requests);
    assert.ok(requests.every(r=>r.search===true));
    assert.equal(requests[0].question,requests[1].question);
    assert.equal(requests[3].question,'统计总页数\n\n附件 日记.csv\n日期,页数\n周一,5');
    assert.ok(requests.every(r=>!r.history.length));
    await p.click('#open');
    await p.click('.saved .icon');
    await p.press('dialog button:first-child','Escape');
    assert.equal(await p.locator('.saved').count(),1);
    await p.click('.saved .icon');
    await p.click('dialog [value=delete]');
    await p.waitForSelector('.saved',{state:'detached'});
    assert.equal(await p.locator('#intro').isVisible(),true);
  }finally{await p.close()}
});

test('every turn has web access without a switch, and only provider sources become links',async()=>{
  const p=await browser.newPage({viewport:{width:320,height:680},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const url='https://9963kk.github.io/sayfig/';
  const requests=[];
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',r=>{
      const req=r.request().postDataJSON();
      requests.push(req);
      const output={blocks:[{type:'text',text:'这是一条回答。'}]};
      if(req.question.includes('天气'))output.sources=[{title:'<本地天气>',url:'https://example.org/weather'},{url:'javascript:alert(1)'}];
      return r.fulfill({contentType:'text/event-stream',
        body:'event: done\ndata: '+JSON.stringify({output})+'\n\n',
        headers:{'access-control-allow-origin':'https://9963kk.github.io'}});
    });
    await p.goto(url);
    assert.equal(await p.locator('aside .navitem#search').count(),0);
    assert.equal(await p.locator('#web, #composer [aria-label="联网搜索"]').count(),0);
    await p.fill('#input','你好');
    await p.click('#send');
    await p.waitForSelector('.message-actions');
    assert.equal(requests[0].search,true);
    assert.equal(await p.locator('.sources').count(),0);
    assert.equal(await p.locator('.assistant .picker-button').count(),0);
    await p.fill('#input','杭州今天天气');
    await p.click('#send');
    await p.waitForSelector('.sources summary');
    assert.equal(requests[1].search,true);
    await p.click('.sources summary');
    assert.equal(await p.locator('.sources a').count(),1);
    assert.equal(await p.locator('.sources a span').innerText(),'<本地天气>');
    assert.equal(await p.locator('.sources a').getAttribute('href'),'https://example.org/weather');
    await p.reload();
    await p.click('#open');
    await p.waitForSelector('#history-head #search');
    await p.click('.saved button:first-child');
    assert.equal(await p.locator('.sources a').count(),1);
    assert.ok(await p.evaluate(()=>document.querySelector('#composer').scrollWidth<=document.querySelector('#composer').clientWidth));
  }finally{await p.close()}
});

test('standalone chat script streams into one message and downloads only the selected artwork',async()=>{
  const p=await browser.newPage({viewport:{width:360,height:790},reducedMotion:'reduce',acceptDownloads:true});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent('<main><p id="other">Host message</p><article></article></main>');
    await p.addScriptTag({content:await readFile(new URL('../dist/sayfig-chat.global.js',import.meta.url),'utf8')});
    const result=await p.evaluate(async()=>{
      const host=document.querySelector('article');
      const message=window.Sayfig.mountMessage(host,{style:'botanic'});
      window.message=message;
      const values=[12,18,9,23,15,28,21];
      const spec={blocks:[
        {id:'plot',type:'columns',items:values.map((value,i)=>({label:'Day '+i,value})),unit:'p'},
        {id:'answer',type:'text',text:'Text outside the figure'}
      ]};
      const input=JSON.stringify(spec);
      const stream=message.begin();
      const n=input.indexOf('Day 2');
      stream.write(input.slice(0,n));stream.flush();
      const partial=message.board.shadowRoot.querySelectorAll('.edition .corolla').length;
      stream.write(input.slice(n));stream.finish();
      const png=await message.toPNG({block:'plot'});
      const before=await createImageBitmap(png);
      const all=await createImageBitmap(await message.toPNG());
      const canvas=document.createElement('canvas');
      canvas.width=before.width;canvas.height=before.height;
      const c=canvas.getContext('2d');
      c.drawImage(before,0,0);
      const data=c.getImageData(0,0,canvas.width,canvas.height).data;
      let painted=0;
      for(let i=0;i<data.length;i+=4)if(data[i+3]&&data[i]<172)painted++;
      message.render({mode:'patch',patches:[{id:'answer',path:'/text',value:'Different paragraph'}]});
      const updated=await message.toPNG({block:0});
      const bytes=new Uint8Array(await png.arrayBuffer());
      const next=new Uint8Array(await updated.arrayBuffer());
      const same=bytes.length===next.length&&bytes.every((value,i)=>value===next[i]);
      const retry=message.begin();
      retry.write('{"blocks":[{"type":"text","text":"partial"}]}');retry.flush();retry.cancel();
      const restored=message.board.shadowRoot.querySelector('.text').textContent;
      const chartBefore=message.snapshot.blocks[0].type;
      return {partial,restored,same,signature:[...bytes.slice(0,8)],mime:png.type,width:before.width,painted,withText:all.height>before.height,chartBefore};
    });
    assert.equal(result.partial,2);
    assert.equal(result.restored,'Different paragraph');
    assert.equal(result.chartBefore,'columns');
    assert.ok(result.withText&&result.same&&result.painted>1000);
    assert.equal(result.mime,'image/png');
    assert.equal(result.width,1640);
    await p.selectOption('[aria-label="图表类型"]','trend');
    assert.equal(await p.locator('.tr-pt').count(),7);
    const ready=p.waitForEvent('download');
    await p.click('[aria-label="下载 PNG 图片"]');
    const downloaded=await ready;
    assert.equal(downloaded.suggestedFilename(),'sayfig-1.png');
    assert.equal(await downloaded.failure(),null);
    assert.deepEqual(result.signature,[137,80,78,71,13,10,26,10]);
    const state=await p.evaluate(async()=>{
      const m=window.message;
      const original=m.snapshot.blocks[0].type;
      const next={blocks:[{id:'wide',type:'columns',items:Array.from({length:16},(_,i)=>({value:i+1,label:String(i)}))}]};
      const response=new Response('event: done\ndata: '+JSON.stringify({output:next})+'\n\n');
      await m.consume(response);
      m.setView('wide',{chart:'columns',style:'abstract'});
      const wide=await createImageBitmap(await m.toPNG({block:'wide',width:320,scale:1}));
      let failed=false;
      try{await m.toPNG({block:'unknown'})}catch{failed=true}
      const inFlight=m.begin();
      m.destroy();
      return {failed,original,wide:wide.width,closed:inFlight.closed};
    });
    assert.ok(state.closed&&state.failed&&state.wide>=16*55);
    assert.equal(state.original,'columns');
    assert.equal(await p.locator('gen-board').count(),0);
    assert.equal(await p.innerText('#other'),'Host message');
  }finally{await p.close()}
});

test('the understanding demo changes the question without changing the evidence',async()=>{
  const p=await browser.newPage({viewport:{width:375,height:810},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const calls=[];
  await p.route(/^https?:/,r=>{calls.push(r.request().url());return r.abort()});
  try{
    await p.setContent(await readFile(new URL('../demo/understand.html',import.meta.url),'utf8'));
    const original=await p.inputValue('#answer');
    for(const [i,type] of ['trend','columns','segments','text'].entries()){
      await p.locator('#asks button').nth(i).click();
      assert.equal(await p.inputValue('#answer'),original);
      const result=JSON.parse(await p.locator('#output').textContent());
      assert.equal(result.block?.type??result.action,type);
      if(type==='text')assert.equal(await p.locator('gen-board').count(),0);
      else {
        assert.deepEqual(result.block.items.map(x=>x.value),[126,165,148,192,205,236]);
        assert.equal(await p.locator('gen-board .block').getAttribute('data-type'),type);
      }
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await p.locator('#cases button').nth(2).click();
    assert.equal(await p.locator('#visual').getAttribute('data-state'),'clarify');
    await p.fill('#question','画成时间线');
    await p.fill('#answer','2021年：筹备\n2023年：启动');
    assert.equal(await p.locator('gen-board .tl li').count(),2);
    assert.deepEqual(calls,[]);
  }finally{await p.close()}
});

test('chat supplements a finished text reply once, preserves sources and original history, and respects opt-out',async()=>{
  const p=await browser.newPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const requests=[];
  const url='https://9963kk.github.io/sayfig/';
  const sales='1月 126 个，2月 165 个，3月 148 个。';
  try{
    const html=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body:html,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',r=>{
      requests.push(r.request().postDataJSON());
      const text={type:'text',text:requests.length===1?'二月最高，比一月多卖了 39 个。':sales};
      const output={blocks:[text],format:'prose',sources:[{title:'样例',url:'https://example.org/'}]};
      return r.fulfill({contentType:'text/event-stream',headers:{'access-control-allow-origin':'https://9963kk.github.io'},
        body:'event: delta\ndata: '+JSON.stringify({d:JSON.stringify({blocks:[text]})})+'\n\nevent: done\ndata: '+JSON.stringify({output})+'\n\n'});
    });
    await p.goto(url);
    async function ask(q){
      await p.fill('#input',q);
      await p.click('#send');
      await p.waitForSelector('.turn:last-child .message-actions');
    }
    await ask(sales+'哪个月最高？');
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),['126','165','148']);
    assert.equal(await p.locator('gen-board .text').innerText(),'二月最高，比一月多卖了 39 个。');
    assert.equal(await p.locator('details.sources a').count(),1);
    assert.equal(await p.locator('gen-board .save-image').count(),1);
    await ask('只用文字回答，趋势如何？');
    assert.equal(await p.locator('.turn:last-child .save-image').count(),0);
    assert.deepEqual(JSON.parse(requests[1].history[0].a).blocks,[{type:'text',text:'二月最高，比一月多卖了 39 个。'}]);
    await ask('走势怎么样？');
    assert.equal(await p.locator('.turn:last-child .tr-pt').count(),3);
    await p.reload();
    await p.click('.saved button:first-child');
    assert.equal(await p.locator('gen-board .save-image').count(),2);
    assert.equal(requests.length,3);
  }finally{await p.close()}
});

test('contextual streaming projects sealed changes, preserves raw data and follows chart ids across edits',async()=>{
  const p=await browser.newPage({viewport:{width:780,height:820},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent('<article></article>');
    await p.addScriptTag({content:await readFile(new URL('../dist/sayfig-chat.global.js',import.meta.url),'utf8')});
    const result=await p.evaluate(async()=>{
      const items=[126,165,148,192,205,236].map((value,i)=>({label:i+1+'月',value}));
      const raw={type:'trend',id:'a',unit:'个',measure:'value',items};
      const other={type:'columns',id:'b',unit:'页',items:items.slice(0,2)};
      const text={id:'note',type:'text',text:'保留正文'};
      const m=Sayfig.mountMessage(document.querySelector('article'),{context:{question:'月增量最大的是哪月？',blockId:'a'}});
      const root=m.board.shadowRoot,labels=()=>[...root.querySelectorAll('.col-cell b')].map(e=>e.textContent);
      const serialized=JSON.stringify({blocks:[raw,text]});
      const first=m.begin();
      first.write(serialized.slice(0,serialized.indexOf('148')+2));first.flush();
      const early=labels();
      const earlyPeak=!!root.querySelector('.stick.max');
      first.write(serialized.slice(serialized.indexOf('148')+2));first.finish();
      const final=labels(),liveData=m.snapshot.blocks[0].items.map(x=>x.value);
      const note=root.querySelector('.text');
      const prev=m.snapshot;
      const edited=m.render({mode:'patch',patches:[{id:'a',path:'/items/2/value',value:168}]});
      const changed=labels(),winners=m.plan.decision.analysis.highest;
      m.setMetric('growthRate');
      const rates=labels();
      const png=await createImageBitmap(await m.toPNG({block:'a',scale:1}));
      m.render({blocks:[raw,other,text]});
      m.setView('a',{chart:'columns',style:'swiss'});
      m.setView('b',{chart:'chart',style:'abstract'});
      m.render({mode:'update',blocks:[{keep:1},{keep:0},{keep:2}]});
      const beforeCancel=m.plan;
      const attempt=m.begin();
      attempt.write('{"blocks":[{"type":"text","text":"临时"}]}');attempt.flush();attempt.cancel();
      const restored=JSON.stringify(m.plan)===JSON.stringify(beforeCancel);
      const mapped=[...root.querySelectorAll('.gb>.block')].map(x=>[x.dataset.type,x.dataset.edition??'']);
      const committed=m.snapshot.blocks[1].items.length;
      m.destroy();
      return {early,earlyPeak,final,liveData,changed,winners,rates,width:png.width,mapped,restored,committed,
        original:prev.blocks[0].items[2].value,edited:edited.spec.blocks[0].items[2].value,prose:note.textContent};
    });
    assert.deepEqual(result.early,['39']);
    assert.equal(result.earlyPeak,false);
    assert.deepEqual(result.final,['39','-17','44','13','31']);
    assert.deepEqual(result.liveData,[126,165,148,192,205,236]);
    assert.deepEqual(result.changed,['39','3','24','13','31']);
    assert.deepEqual(result.winners,[0]);
    assert.deepEqual(result.rates,['30.95','1.82','14.29','6.77','15.12']);
    assert.deepEqual(result.mapped,[['chart','abstract'],['columns','swiss'],['text','']]);
    assert.ok(result.width>0 && result.restored);
    assert.equal(result.original,148);
    assert.equal(result.edited,168);
    assert.equal(result.committed,6);
    assert.equal(result.prose,'保留正文');
  }finally{await p.close()}
});

test('comparison study on mobile recomputes the winning month and lets readers resolve ambiguous growth',async()=>{
  const p=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent(await readFile(new URL('../demo/understand.html',import.meta.url),'utf8'));
    const winners=()=>p.locator('#comparisons em').allTextContents();
    assert.deepEqual(await winners(),['6月','4月','2月']);
    await p.click('#comparisons [data-metric=delta]');
    await p.click('#revise');
    assert.deepEqual(await winners(),['6月','2月','2月']);
    await p.click('#calculation summary');
    assert.equal(await p.locator('#basis [data-winner]').innerText(),'39个');
    await p.click('#revise');
    await p.getByRole('button',{name:'走势与增量'}).click();
    assert.equal(await p.locator('#stage .tr-pt.peak b').innerText(),'192个');
    assert.equal(await p.locator('#basis [data-winner]').innerText(),'44个');
    await p.click('#revise');
    assert.equal(await p.locator('#stage .tr-pt.peak b').innerText(),'165个');
    assert.equal(await p.locator('#basis [data-winner]').innerText(),'39个');
    await p.click('#revise');
    await p.locator('#asks button').last().click();
    assert.equal(await p.locator('#visual').getAttribute('data-state'),'clarify');
    await p.locator('#choose button').last().click();
    assert.equal(await p.locator('#stage .col-cell b').first().textContent(),'30.95');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.fill('#answer','1月 150 个，3月 120 个。');
    assert.ok(await p.locator('#whatif').isHidden());
    assert.ok(await p.locator('#comparisons').isHidden());
  }finally{await p.close()}
});

test('a chat visitor can inspect all three metrics locally, save the original reply and restore the selection',async()=>{
  const p=await browser.newPage({viewport:{width:390,height:845},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const url='https://9963kk.github.io/sayfig/';
  const requests=[];
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    const output={blocks:[
      {type:'columns',unit:'%',items:[31,-10.3,29.7,6.8,15.1].map((value,i)=>({label:i+2+'月',value}))},
      {type:'text',text:'2 月增长率最高。'}
    ],sources:[{title:'面包店账本',url:'https://example.org/data'}]};
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',r=>{
      requests.push(r.request().postDataJSON());
      return r.fulfill({contentType:'text/event-stream',body:'event: done\ndata: '+JSON.stringify({output})+'\n\n',
        headers:{'access-control-allow-origin':'https://9963kk.github.io'}});
    });
    await p.goto(url);
    await p.fill('#input','一家面包店一到六月分别卖出 126、165、148、192、205、236 个可颂。哪个月环比增长率最高？');
    await p.click('#send');
    await p.waitForSelector('.message-actions');
    assert.equal(requests[0].planning,'metrics-v1');
    assert.equal(requests[0].search,true);
    assert.equal(await p.locator('.col-cell b').first().innerText(),'30.95');
    await p.click('.sources:not(.basis) summary');
    const text=await p.locator('gen-board .text').elementHandle();
    await p.click('.basis summary');
    await p.click('button[data-metric=delta]');
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),['39','-17','44','13','31']);
    assert.equal(await p.locator('.basis [data-winner]').textContent(),'44个');
    assert.equal(await p.locator('.sources:not(.basis) a').innerText().then(x=>x.includes('面包店账本')),true);
    assert.equal(await text.evaluate(node=>node.isConnected),true);
    assert.equal(await p.locator('gen-board .save-image').count(),1);
    const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('sayfig.chat.v1'))[0].turns[0]);
    assert.deepEqual(saved.page.blocks,output.blocks);
    assert.equal(saved.metric,'delta');
    await p.reload();
    await p.click('#open');
    await p.click('.saved button:first-child');
    assert.deepEqual(await p.locator('.col-cell b').allTextContents(),['39','-17','44','13','31']);
    assert.equal(requests.length,1);
  }finally{await p.close()}
});
