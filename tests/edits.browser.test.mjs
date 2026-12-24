import { sections } from '../demo/catalog/data.mjs';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser } from '../scripts/browser.mjs';
import { copyFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';
let browser, page, sharedDir;
const errors = [];
import { fileURLToPath, pathToFileURL } from 'node:url';

// On small shared machines initial HTML parsing can be slower than the
// interaction being tested. Leave all event and action deadlines unchanged.
async function createTestPage(options){
  const p=await browser.newPage(options);
  const limit=Number(process.env.SAYFIG_NAVIGATION_TIMEOUT);
  if(Number.isSafeInteger(limit)&&limit>0)p.setDefaultNavigationTimeout(limit);
  return p;
}

before(async () => {
  ({browser,dir:sharedDir}=await launchBrowser({timeout:90000,args:['--disable-dev-shm-usage']}));
  page=await createTestPage({reducedMotion:'reduce'});
  page.on('pageerror', e=>errors.push(e.message));
  const result=await build({stdin:{contents:`import './dist/element.js';
    import * as C from './dist/index.js';
    window.C=C;`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,write:false});
  await page.setContent('<gen-board id="board"></gen-board>');
  await page.addScriptTag({content:result.outputFiles[0].text});
});
after(async()=>{
  await browser?.close();
  assert.deepEqual(errors,[]);
});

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
  const p=await createTestPage({reducedMotion:'reduce'});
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
  const p=await createTestPage({reducedMotion:'reduce'});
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
  const p=await createTestPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try {
    // Verify that the standalone file also works outside its checkout.
    // Sandboxed Chromium may not read the user's hidden checkout directory.
    const url=pathToFileURL(join(sharedDir,'features.html'));
    await copyFile(new URL('../demo/features.html',import.meta.url),url);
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
    await search.fill('mountComparison');
    assert.equal(await visible.count(),0);
    assert.match(await p.textContent('#empty .help'),/其他分类中有 1 项/);
    assert.equal(await p.textContent('#empty button'),'查看全部匹配项');
    await p.click('#empty button');
    assert.equal(await search.inputValue(),'mountComparison');
    assert.equal(await p.inputValue('#category'),'all');
    assert.equal(await visible.getAttribute('id'),'period-comparison');
    await p.click('#period-comparison > summary');
    assert.equal(await p.locator('#period-comparison a').filter({hasText:'打开示例'}).count(),0);
    assert.equal(await p.locator('#period-comparison #drawing [data-band]').count(),3);
    assert.equal(await p.locator('#period-comparison #sample').inputValue(),'bakery');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await search.fill('');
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
    assert.equal(await p.locator('#stream .edition svg [data-row]').count(),6);
    assert.equal(await p.locator('#stream .controls output').textContent(),'看走势 · 已恢复完整数据');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  } finally {
    await p.close();
  }
});

test('chat streams a board, changes artwork locally, sends context and reopens its history',async()=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const requests=[];
  try {
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route('https://9963kk.github.io/sayfig/',route=>route.fulfill({body,contentType:'text/html'}));
    await p.route('https://jcchapi.com/api/sayfig/chat',route=>{
      requests.push(route.request().postDataJSON());
      const spec={blocks:[{type:'flowers',unit:'页',relation:'parts',items:[{label:'周一',value:5},{label:'周二',value:10}]},{type:'text',text:'周二更多。'}]};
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
    for(const [style,selector] of [['shanshui','path'],['rhythm','circle'],['swiss','svg rect'],['weave','rect'],['abstract','rect']]){
      await p.click('gen-board .picker-button[data-kind=style]');
      assert.equal(await p.locator('#picker .swatch svg').count(),8);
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
  const p=await createTestPage({viewport:{width:1240,height:1024}});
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
  const p=await createTestPage({viewport:{width:320,height:750},reducedMotion:'reduce'});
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
    // There is no known whole here, and an area partition loses the time axis.
    assert.equal(await p.locator('gen-board [data-kind=style]').innerText(),'已保留原图');
    assert.deepEqual(await p.locator('.tr-pt b').allTextContents(),values.map(v=>v+'个'));
    await p.click('gen-board [data-kind=style]');
    assert.equal(await p.locator('#picker [data-value=abstract]').getAttribute('aria-disabled'),'true');
    await p.click('#picker [data-value=shanshui]');
    assert.deepEqual(await p.locator('.edition li b').allTextContents(),values.map(v=>v+'个'));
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
  const p=await createTestPage({viewport:{width:390,height:820}});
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
  const p=await createTestPage({viewport:{width:320,height:680},reducedMotion:'reduce'});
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
  const p=await createTestPage({viewport:{width:360,height:790},reducedMotion:'reduce',acceptDownloads:true});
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
  const p=await createTestPage({viewport:{width:375,height:810},reducedMotion:'reduce'});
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
  const p=await createTestPage({reducedMotion:'reduce'});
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
    assert.deepEqual(await p.locator('.edition li b').allTextContents(),['126个','165个','148个']);
    assert.equal(await p.locator('.block[data-type=composition]').getAttribute('data-edition'),'swiss');
    assert.equal(await p.locator('.edition li[data-selected] span').innerText(),'2月');
    assert.equal(await p.locator('gen-board .text').innerText(),'二月最高，比一月多卖了 39 个。');
    assert.equal(await p.locator('details.sources a').count(),1);
    assert.equal(await p.locator('gen-board .save-image').count(),1);
    await ask('只用文字回答，趋势如何？');
    assert.equal(await p.locator('.turn:last-child .save-image').count(),0);
    assert.deepEqual(JSON.parse(requests[1].history[0].a).blocks,[{type:'text',text:'二月最高，比一月多卖了 39 个。'}]);
    await ask('走势怎么样？');
    assert.equal(await p.locator('.turn:last-child [data-edition=shanshui] svg [data-row]').count(),3);
    await p.reload();
    await p.click('.saved button:first-child');
    assert.equal(await p.locator('gen-board .save-image').count(),2);
    assert.equal(requests.length,3);
  }finally{await p.close()}
});

test('contextual streaming projects sealed changes, preserves raw data and follows chart ids across edits',async()=>{
  const p=await createTestPage({viewport:{width:780,height:820},reducedMotion:'reduce'});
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
  const p=await createTestPage({viewport:{width:320,height:740},reducedMotion:'reduce'});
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
  const p=await createTestPage({viewport:{width:390,height:845},reducedMotion:'reduce'});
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
    assert.equal(await p.locator('[data-edition=weave] .edition li b').first().innerText(),'30.95%');
    await p.click('.sources:not(.basis) summary');
    const text=await p.locator('gen-board .text').elementHandle();
    await p.click('.basis summary');
    await p.click('button[data-metric=delta]');
    assert.deepEqual(await p.locator('[data-edition=weave] .edition li b').allTextContents(),['39个','-17个','44个','13个','31个']);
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
    assert.deepEqual(await p.locator('[data-edition=weave] .edition li b').allTextContents(),['39个','-17个','44个','13个','31个']);
    assert.equal(requests.length,1);
  }finally{await p.close()}
});

test('the composition lab edits one dataset, links all six figures and hides value and answer cues',async()=>{
  const p=await createTestPage({viewport:{width:1360,height:920},reducedMotion:'reduce'});
  const calls=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,r=>{calls.push(r.request().url());return r.abort()});
  try{
    await p.setContent(await readFile(new URL('../demo/composition.html',import.meta.url),'utf8'));
    const figs=p.locator('article:visible');
    const total=async()=>p.locator('article:visible .edition svg [data-row]').count();
    assert.equal(await figs.count(),6);
    assert.equal(await total(),42);
    assert.equal(await p.locator('#play').innerText(),'逐条播放');
    await p.click('#blind');
    assert.ok(await p.locator('.records').isHidden());
    assert.equal(await p.locator('#grid [data-selected],#grid li b').count(),0);
    for(const plate of await figs.all()){
      assert.deepEqual(await plate.locator('svg [data-row] text').allTextContents(),Array.from('一二三四五六日',s=>'周'+s));
    }
    await p.locator('[data-art=abstract] svg [data-row="3"] text').hover();
    assert.equal(await p.locator('article:visible svg .pointed').count(),6);
    await p.click('[data-art=botanic] h2 button');
    assert.equal(await p.locator('#detail .corolla').count(),7);
    assert.equal(await p.locator('#detail [data-selected],#detail li b,#detail .art-note').count(),0);
    await p.keyboard.press('ArrowRight');
    assert.match(await p.locator('#detailTitle').innerText(),/几何抽象/);
    await p.keyboard.press('Escape');
    await p.click('#blind');
    await p.fill('#inputs input','201');
    assert.equal(await p.locator('#sum').innerText(),'847本');
    assert.deepEqual(await p.locator('#grid article:visible li[data-selected] span').allTextContents(),Array(6).fill('周一'));
    await p.click('#reset');
    await p.click('.tasks [data-task=share]');
    assert.match(await p.locator('#decision').innerText(),/周六占 21.9%/);
    assert.equal(await figs.count(),3);
    assert.equal(await p.locator('article:visible li em').count(),21);
    await p.click('#omitted summary');
    assert.match(await p.locator('#omitted').innerText(),/整体/);
    await p.click('.tasks [data-task=change]');
    assert.equal(await figs.count(),2);
    assert.deepEqual(await p.locator('article:visible').first().locator('.edition li b').allTextContents(),['54','-32','16','-4','65','-24'].map(v=>v+'本'));
    assert.equal(await p.locator('article:visible').first().getAttribute('data-art'),'weave');
    for(const w of [320,390,768,1152]){
      await p.setViewportSize({width:w,height:780});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await p.selectOption('#sample','rates');
    assert.ok(await p.locator('[data-task=share]').isHidden());
    assert.equal(await figs.count(),2);
    await p.selectOption('#sample','gap');
    assert.ok(await p.locator('article[data-art=shanshui]').isHidden());
    await p.selectOption('#sample','books');
    await p.click('[data-task=share]');
    for(const e of await p.locator('#inputs input').all())await e.fill('0');
    assert.ok(await p.locator('#grid').isHidden());
    assert.match(await p.locator('#decision').innerText(),/合计/);
    assert.deepEqual(calls,[]);
  }finally{await p.close()}
});

test('composition previews defer final shares and highlights, then export all six drawings locally',async()=>{
  const p=await createTestPage({viewport:{width:390,height:810},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent(await readFile(new URL('../demo/composition.html',import.meta.url),'utf8'));
    await p.click('#play');
    const busy=p.locator('#grid[aria-busy=true]');
    assert.equal(await busy.locator('article[data-art=abstract] [data-wait]').count(),1);
    await p.waitForSelector('article[data-art=botanic] svg [data-row="1"]');
    assert.ok(await busy.locator('article[data-art=abstract] .col-cell:visible').count()>=2);
    assert.equal(await busy.locator('.edition [data-selected],.edition em,.art-note').count(),0);
    assert.ok(await p.locator('#blind').isDisabled());
    await p.click('#play');
    assert.equal(await p.locator('article .edition svg [data-row]').count(),42);
    assert.equal(await p.locator('article .edition svg [data-selected]').count(),6);
    await p.click('#play');
    await p.waitForSelector('#grid[aria-busy=false]',{timeout:16000});
    assert.equal(await p.locator('.edition em').count(),7);
    for(const id of ['botanic','swiss','shanshui','weave','rhythm','abstract']){
      const ready=p.waitForEvent('download',{timeout:10000});
      await p.click('article[data-art='+id+'] button[aria-label^=下载]');
      const png=await ready;
      assert.equal(png.suggestedFilename(),'Sayfig-books-overview-'+id+'.png');
      const data=[];
      for await(const chunk of await png.createReadStream())data.push(chunk);
      const bytes=Buffer.concat(data);
      assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
      assert.equal(bytes.readUInt32BE(16),1640);
      assert.ok(bytes.readUInt32BE(20)>640&&bytes.length>35000);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await p.click('button[data-task=share]');
    await p.click('#blind');
    await p.click('#play');
    await busy.locator('article[data-art=abstract] .pending-bars i').nth(1).waitFor();
    assert.equal(await busy.locator('.pending-bars:visible').count(),3);
    const live=busy.locator('article:visible');
    assert.equal(await live.locator('.pending-bars b:visible').count(),0);
    assert.equal(await live.locator('.edition em,.art-note,[data-selected]').count(),0);
    await p.click('#play');
    assert.equal(await p.locator('.pending-bars').count(),0);
    assert.equal(await p.locator('article:visible .edition svg [data-row]').count(),21);
  }finally{await p.close()}
});

test('the number-free reading trial randomizes seven plates and keeps the local record separate from liking',async()=>{
  const p=await createTestPage({viewport:{width:360,height:808},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const calls=[];
  await p.route(/^https?:/,r=>{calls.push(r.request().url());return r.abort()});
  try{
    await p.setContent(await readFile(new URL('../demo/composition.html',import.meta.url),'utf8'));
    await p.click('#trial');
    await p.getByRole('button',{name:'找增量最大的一天'}).click();
    for(let i=0;i<7;i++){
      const root=p.locator('#testArea');
      await root.locator('.row button:enabled').first().waitFor();
      assert.equal(await root.locator('[data-selected],.col-cell[title],.stick.max,li b,.art-note').count(),0);
      assert.equal(await root.locator('.col-cell b:visible').count(),0);
      assert.equal(await root.locator('.row button').count(),7);
      await root.locator('.row button').nth(i).click();
      await root.getByRole('button',{name:i?'跳过':'很愿意'}).click();
    }
    const file=p.waitForEvent('download');
    await p.getByRole('button',{name:'下载记录'}).click();
    const raw=[];
    for await(const chunk of await(await file).createReadStream())raw.push(chunk);
    const {task,results}=JSON.parse(Buffer.concat(raw));
    assert.equal(task,'rise');
    assert.equal(results.length,7);
    assert.equal(new Set(results.map(r=>r.style)).size,7);
    for(const [i,r] of results.entries()){
      assert.equal(r.chosen,i);
      assert.equal(r.preference,i?null:3);
      assert.equal(r.match,r.correct===i);
      assert.notEqual(r.correct,r.values.indexOf(Math.max(...r.values)));
      assert.ok(r.ms>=0);
    }
    await p.click('#testArea .row button');
    await p.getByRole('button',{name:'找销量最高的一天'}).click();
    assert.match(await p.locator('#testArea h3').innerText(),/最多/);
    await p.keyboard.press('Escape');
    assert.deepEqual(calls,[]);
  }finally{await p.close()}
});

test('real chat previews a question ahead of headers and paints complete streamed rows before done',async()=>{
  const p=await createTestPage({viewport:{width:1090,height:820},reducedMotion:'reduce'});
  const url='https://9963kk.github.io/sayfig/';
  p.on('pageerror',e=>errors.push(e.message));
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    await p.goto(url);
    // Gate both the headers and each byte group. No sleep and no external model.
    await p.evaluate(()=>{
      window.fetch=(_,options)=>new Promise((resolve,reject)=>{
        const signal=options.signal;
        window.openResponse=()=>resolve(new Response(new ReadableStream({start(ctrl){
          const emit=(event,data)=>ctrl.enqueue(new TextEncoder().encode('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n'));
          window.emit=emit;
          window.delta=d=>emit('delta',{d});
          window.done=()=>{emit('done',{});ctrl.close()};
        }}),{headers:{'Content-Type':'text/event-stream'}}));
        signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
      });
    });
    const ask=async text=>{await p.fill('#input',text);await p.click('#send')};
    await ask('书店从周一到周日每天售出 54、108、76、92、88、153、129 本书。画出每天的销量走势。');
    const question=p.locator('gen-board[data-preview=question]');
    assert.equal(await question.locator('[data-edition=shanshui] svg [data-row]').count(),7);
    assert.equal(await question.locator('[data-selected],.art-note,slot').count(),0);
    assert.match(await p.locator('.turn [role=status]').textContent(),/提问预览/);
    assert.equal(await p.evaluate(()=>localStorage.getItem('sayfig.chat.v1')),null);
    await p.evaluate(()=>{openResponse();delta('{"blocks":[{"type":"trend","id":"s","measure":"value","unit":"本","items":[{"label":"周一","value":54},')});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    assert.equal(await question.locator('svg [data-row]').count(),7);
    await p.click('#send');
    await p.waitForSelector('.turn .stopped');
    assert.equal(await p.locator('gen-board').count(),0);
    await p.click('#new');
    await ask('请把这批按日期整理的记录画出走势。');
    assert.equal(await p.locator('gen-board .block').count(),0);
    await p.evaluate(()=>{openResponse();emit('search',{phase:'start'})});
    await p.getByText('正在联网搜索',{exact:true}).waitFor();
    await p.evaluate(()=>emit('search',{phase:'results',count:3}));
    await p.getByText('已找到 3 条来源，正在整理',{exact:true}).waitFor();
    await p.evaluate(()=>delta('{"blocks":[{"type":"trend","id":"sales","measure":"value","unit":"本","items":[{"label":"周一","value":12'));
    const marks=p.locator('gen-board[data-preview=response] [data-edition=shanshui] svg [data-row]');
    await p.waitForSelector('gen-board[data-preview=response]');
    assert.equal(await marks.count(),0); // 12 may still become 126
    assert.equal(await p.locator('gen-board').getAttribute('data-received'),null);
    await p.evaluate(()=>delta('6},{"label":"周二","value":165},'));
    await marks.nth(1).waitFor({timeout:4000});
    assert.equal(await marks.count(),2);
    assert.equal(await p.locator('gen-board').getAttribute('data-received'),'2');
    assert.match(await p.locator('.turn [role=status]').textContent(),/已收到 2/);
    const first=await p.locator('gen-board .edition svg').elementHandle();
    await p.evaluate(()=>delta('{"label":"周三","value":148},{"label":"周四","value":192},'));
    await marks.nth(3).waitFor({timeout:4000});
    assert.ok(await first.evaluate(n=>n.isConnected));
    assert.equal(await marks.count(),4);
    await p.evaluate(()=>delta('{"label":"周五","value":205},{"label":"周六","value":236}]},{"type":"text","text":"还在写'));
    await marks.nth(5).waitFor({timeout:4000});
    await p.waitForSelector('gen-board .text');
    assert.equal(await marks.count(),6);
    assert.deepEqual(await p.locator('gen-board li b').allTextContents(),['126本','165本','148本','192本','205本','236本']);
    assert.equal(await p.locator('gen-board .text').textContent(),'还在写');
    assert.match(await p.locator('.turn [role=status]').textContent(),/已收到 6.*正在写说明/);
    assert.equal(await p.locator('gen-board .live [data-selected],gen-board .save-image,.message-actions').count(),0);
    await p.evaluate(()=>{delta('。"}]}');done()});
    await p.waitForSelector('.message-actions');
    assert.ok(await first.evaluate(n=>n.isConnected));
    assert.equal(await p.locator('gen-board[data-preview],gen-board[data-received],gen-board[data-expected]').count(),0);
    assert.equal(await p.locator('gen-board .text').textContent(),'还在写。');
    const saved=await p.evaluate(()=>localStorage.getItem('sayfig.chat.v1'));
    await p.evaluate(()=>{window.fetch=()=>{throw Error('Comparison requested another answer')}});
    await p.click('.open-compare',{timeout:3000});
    const modal=p.locator('#period-dialog');
    assert.equal(await modal.locator('[data-band]').count(),3);
    await modal.locator('[data-hit="3"]').click();
    assert.match(await modal.locator('#explanation').textContent(),/44 ÷ 148 ≈ 29.73%/);
    await modal.locator('.hide-values').click();
    assert.equal(await modal.locator('[data-highest]').count(),0);
    assert.doesNotMatch(await modal.innerText(),/126|165|236|29.73/);
    await modal.locator('.hide-values').click();
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>document.querySelector('#period-dialog .period-body').shadowRoot.querySelector('[data-period-view] svg').viewBox.baseVal.width<600);
    assert.equal(await modal.locator('[data-highest]').count(),3);
    const dl=p.waitForEvent('download',{timeout:10000});
    await modal.locator('.save-periods').click();
    assert.equal((await dl).suggestedFilename(),'Sayfig-comparison.png');
    await p.keyboard.press('Escape');
    await modal.waitFor({state:'detached',timeout:3000});
    assert.equal(await p.evaluate(()=>localStorage.getItem('sayfig.chat.v1')),saved);
    assert.ok(await first.evaluate(n=>n.isConnected));
    assert.equal(await p.locator('.save-image').count(),1);
    assert.equal(await p.locator('gen-board .edition svg [data-row]').count(),6);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('sayfig.chat.v1'))[0].turns.length),1);
  }finally{await p.close()}
});

test('an incoming drawing stays in view through the last text and jump resumes following',async()=>{
  const p=await createTestPage({viewport:{width:1110,height:780},reducedMotion:'reduce'});
  const url='https://9963kk.github.io/sayfig/';
  p.on('pageerror',e=>errors.push(e.message));
  try{
    const body=await readFile(new URL('../demo/chat.html',import.meta.url),'utf8');
    await p.route(url,r=>r.fulfill({body,contentType:'text/html'}));
    await p.goto(url);
    await p.evaluate(()=>{
      window.fetch=()=>Promise.resolve(new Response(new ReadableStream({start(ctrl){
        const emit=(name,obj)=>ctrl.enqueue(new TextEncoder().encode('event: '+name+'\ndata: '+JSON.stringify(obj)+'\n\n'));
        window.appendChunk=d=>emit('delta',{d});
        window.endResponse=()=>{emit('done',{});ctrl.close()};
      }}),{headers:{'Content-Type':'text/event-stream'}}));
    });
    const ask=async text=>{
      await p.fill('#input',text);
      await p.click('#send');
      await p.waitForSelector('.turn.busy');
    };
    const rendered=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    const nearEnd=()=>p.waitForFunction(()=>{
      const v=document.querySelector('#stream');
      return v.scrollHeight-v.scrollTop-v.clientHeight<4;
    },null,{timeout:3500});
    const chart=async()=>{
      const items=[54,108,76,92,88,153,129].map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
      await p.evaluate(rows=>appendChunk('{"blocks":[{"type":"trend","measure":"value","unit":"本","items":'+JSON.stringify(rows)+'},{"type":"text","text":"'+
        '看销量随日期变化。'.repeat(24)),items);
      await p.waitForSelector('.turn.busy gen-board .edition svg [data-row="6"]');
      await rendered();
    };
    const fullyVisible=async()=>{
      const [y,bottom,top,end]=await p.evaluate(()=>{
        const clip=document.querySelector('#stream').getBoundingClientRect();
        const svg=document.querySelector('.turn:last-child gen-board').shadowRoot.querySelector('.edition svg').getBoundingClientRect();
        return [svg.y,svg.bottom,clip.y,clip.bottom];
      });
      assert.ok(y>=top-1&&bottom<=end+1,'drawing '+[y,bottom]+' outside stream '+[top,end]);
    };
    const finish=async()=>{
      await p.evaluate(()=>{appendChunk('结束。"}]}');endResponse()});
      await p.waitForSelector('.turn:last-child .message-actions');
      await rendered();
    };
    await ask('把本周的销量画成走势图。');
    await chart();await fullyVisible();
    await finish();await fullyVisible();
    // An open chart menu follows small viewport shifts; scrolling its button
    // out of the chat dismisses it.
    await p.click('.turn:last-child .picker-button[data-kind=style]');
    await p.locator('#stream').evaluate(el=>{el.scrollTop+=12});
    await rendered();
    assert.ok(await p.locator('#picker').isVisible());
    assert.equal(await p.locator('#picker .swatch svg').count(),8);
    await p.click('#jump',{timeout:3000});await nearEnd();
    assert.ok(await p.locator('#picker').isHidden());
    await p.setViewportSize({width:390,height:780});
    await ask('再看看另一家店的记录，画出趋势。');
    await chart();await fullyVisible();
    const pos=await p.evaluate(()=>{
      const s=document.querySelector('#stream');
      s.scrollTop=Math.max(0,s.scrollTop-210);
      return s.scrollTop;
    });
    await rendered();
    await finish();
    assert.equal(await p.locator('#stream').evaluate(s=>s.scrollTop),pos);
    await p.click('#jump',{timeout:3000});await nearEnd();
    await ask('只用文字回答。');
    await p.evaluate(()=>appendChunk('{"blocks":[{"type":"text","text":"'+ '纯文字应当跟随最新内容。'.repeat(32)));
    await rendered();await nearEnd();
    await finish();await nearEnd();
    assert.equal(await p.locator('.turn:last-child .edition svg').count(),0);
  }finally{await p.close()}
});

test('explicit date guides reserve positions only, survive retries and yield to actual observations',async()=>{
  const p=await createTestPage({viewport:{width:1040,height:872},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent('<article></article>');
    await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
    const result=await p.evaluate(()=>{
      const m=Sayfig.mountMessage(document.querySelector('article'),{
        context:{question:'请画周一到周日的销量走势'},composition:{auto:true},previewQuestion:true
      });
      const root=m.board.shadowRoot;
      const state=()=>({
        preview:m.board.dataset.preview??null,
        received:m.board.dataset.received,expected:m.board.dataset.expected,
        positions:[...root.querySelectorAll('ol[data-axis] li')].map(item=>{
          const r=item.getBoundingClientRect();
          return r.left+r.width/2;
        }),
        markers:[...root.querySelectorAll('.edition svg [data-row] text')].map(item=>{
          const r=item.getBoundingClientRect();
          return r.left+r.width/2;
        }),
        dates:[...root.querySelectorAll('[data-date] text')].map(n=>[n.textContent,+n.getAttribute('x')]),
        marks:[...root.querySelectorAll('.edition svg [data-row] text')].map(n=>[n.textContent,+n.getAttribute('x')]),
        peak:root.querySelectorAll('[data-selected]').length
      });
      const stream=m.begin(),states=[state()];
      if(m.snapshot!==null)throw Error('No synthetic record should enter history');
      const write=s=>{stream.write(s);stream.flush();states.push(state())};
      write('{"blocks":[{"type":"trend","items":[{"label":"周一","value":4');
      write('2},{"label":"周二","value":75},');
      write('{"label":"周三","value":33}');
      stream.retry();states.push(state());
      write('{"blocks":[{"type":"trend","items":[{"label":"周二","value":77},{"label":"周三","value":60}');
      stream.cancel();states.push(state());
      const direct=m.begin();
      direct.finish({blocks:[{type:'text',text:'还需要原始记录。'}]});
      return {states,answer:root.querySelector('.text')?.textContent,remaining:root.querySelectorAll('[data-date]').length};
    });
    const [axis,partial,two,three,retry,other,cancel]=result.states;
    assert.equal(axis.dates.length,7);
    assert.equal(retry.received,undefined);
    assert.equal(other.expected,undefined);
    assert.equal(other.received,'2');
    assert.equal(cancel.received,undefined);
    assert.equal(cancel.expected,undefined);
    assert.equal(axis.preview,'periods');
    assert.deepEqual(axis,partial);
    assert.deepEqual(axis.marks,[]);
    for(const [snap,count] of [[two,2],[three,3]]){
      assert.equal(snap.preview,'response');
      assert.equal(snap.marks.length,count);
      assert.equal(snap.received,String(count));
      assert.equal(snap.expected,'7');
      assert.equal(snap.positions.length,count);
      assert.ok(snap.positions.every((x,i)=>Math.abs(x-snap.markers[i])<2));
      assert.deepEqual([...snap.marks,...snap.dates],axis.dates);
      assert.equal(snap.peak,0);
    }
    assert.deepEqual(two.positions,three.positions.slice(0,2));
    assert.deepEqual(retry,axis);
    assert.equal(other.dates.length,0);
    assert.equal(other.marks.length,2);
    assert.deepEqual(cancel,{preview:null,received:undefined,expected:undefined,positions:[],markers:[],dates:[],marks:[],peak:0});
    assert.equal(result.remaining,0);
    assert.equal(result.answer,'还需要原始记录。');
  }finally{await p.close()}
});

test('explicit stream slots follow the host clock and restore the last commit on cancellation',async()=>{
  const p=await createTestPage({viewport:{width:980,height:820},reducedMotion:'reduce'});
  try{
    await p.setContent('<article></article>');
    await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
    const result=await p.evaluate(()=>{
      const m=Sayfig.mountMessage(document.querySelector('article'),{composition:{auto:true},controls:false});
      const root=m.board.shadowRoot;
      m.render({blocks:[{type:'text',text:'原来的回答'}]});
      const dates=()=>[...root.querySelectorAll('[data-date] text')].map(n=>n.textContent);
      const invalid=[['1月','3月'],['1月','1月'],['Q1','Q2','Q3','Q4','q1'],['周一','2月'],
        new Array(4),['X','Y'],['周三']].map(periods=>{
        const stream=m.begin({periods});
        const count=dates().length;
        stream.cancel();
        return count;
      });
      const periods=Array.from({length:9},(_,i)=>(i+1)+'月');
      const stream=m.begin({periods});
      periods.pop();
      const reserved=dates();
      stream.write('{"blocks":[{"type":"trend","items":[{"label":"1月","value":23},{"label":"2月","value":16},');
      stream.flush();
      const expected=m.board.dataset.expected,received=m.board.dataset.received,waiting=dates();
      const at=selector=>[...root.querySelectorAll(selector)].map(el=>{
        const r=el.getBoundingClientRect();return r.left+r.width/2;
      });
      const marks=at('.edition svg [data-row] text'),totals=at('ol[data-axis] li');
      stream.retry();
      const retried=dates();
      stream.write('{"blocks":[{"type":"trend","items":[{"label":"2月","value":8},{"label":"3月","value":5},');
      stream.flush();
      const mismatch=[dates(),m.board.dataset.expected,m.board.dataset.received];
      stream.cancel();
      return {reserved,invalid,expected,received,waiting,marks,totals,retried,mismatch,
        restored:root.querySelector('.text')?.textContent,after:dates(),value:m.snapshot?.blocks[0].text};
    });
    assert.deepEqual(result.invalid,[0,0,0,0,0,0,0]);
    assert.equal(result.reserved.length,9);
    assert.equal(result.expected,'9');
    assert.equal(result.received,'2');
    assert.deepEqual(result.waiting,result.reserved.slice(2));
    assert.equal(result.marks.length,2);
    assert.ok(result.marks.every((x,i)=>Math.abs(x-result.totals[i])<2));
    assert.deepEqual(result.retried,result.reserved);
    assert.deepEqual(result.mismatch,[[],undefined,'2']);
    assert.deepEqual(result.after,[]);
    assert.equal(result.restored,'原来的回答');
    assert.equal(result.value,'原来的回答');
  }finally{await p.close()}
});

test('one timeline links three readings, editing, blind playback, zoom, mobile and PNG without a network',async()=>{
  const p=await createTestPage({viewport:{width:1320,height:910},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  const requests=[];
  try{
    await p.route(/^https?:/,r=>{requests.push(r.request().url());return r.abort()});
    await p.setContent(await readFile(new URL('../demo/compare.html',import.meta.url),'utf8'));
    const fig=p.locator('#drawing'),frame=fig.locator('[data-period-view]');
    const counts=()=>fig.evaluate(el=>['value','delta','growthRate'].map(k=>el.querySelectorAll('[data-metric="'+k+'"]').length));
    const ranking=()=>fig.locator('[data-highest]').evaluateAll(els=>els.map(el=>+el.dataset.period));
    const input=p.locator('#fields input').nth(2);
    assert.equal(await fig.locator('[data-band]').count(),3);
    assert.deepEqual(await counts(),[6,5,5]);
    assert.deepEqual(await ranking(),[5,3,1]);
    await p.click('#relative');
    assert.match(await p.textContent('#feedback'),/2月的增长率更高/);
    assert.match(await p.textContent('#because'),/32 ÷ 40 = 80%.*44 ÷ 80 = 55%/);
    await input.fill('65');
    assert.deepEqual(await ranking(),[5,3,3]);
    await input.fill('');
    assert.ok(await p.isVisible('#alert'));
    assert.ok(await p.isHidden('#content'));
    assert.ok(await p.isDisabled('#png'));
    await p.click('#reset');
    await fig.locator('[data-hit="3"]').click();
    assert.match(await p.textContent('#explanation'),/44 ÷ 80 = 55%/);
    assert.equal(await p.textContent('#fields label[data-current] span'),'4月');
    assert.equal(await p.textContent('#fields label[data-base] span'),'3月');
    await frame.press('ArrowLeft');
    assert.equal(await p.textContent('#fields label[data-current] span'),'3月');
    await frame.press('Escape');
    assert.equal(await p.locator('#fields [data-current]').count(),0);
    await p.click('#blind');
    assert.deepEqual(await ranking(),[]);
    assert.doesNotMatch(await fig.locator('svg').getAttribute('aria-label'),/124|148|80%/);
    assert.doesNotMatch(await p.locator('main').innerText(),/124|148|80%/);
    await p.click('#play');
    await fig.locator('[data-metric=value][data-period="1"]').waitFor({timeout:5000});
    const live=await p.evaluate(()=>({
      n:document.querySelectorAll('#drawing [data-metric=value]').length,
      peaks:document.querySelectorAll('#drawing [data-highest]').length,
      running:document.querySelector('#running').innerText,
      disabled:document.querySelector('#png').disabled
    }));
    assert.ok(live.n>=2&&live.n<6);
    assert.equal(live.peaks,0);
    assert.ok(live.disabled);
    assert.doesNotMatch(live.running,/40|72|124|148|80%/);
    await p.click('#play');
    assert.deepEqual(await counts(),[6,5,5]);
    assert.deepEqual(await ranking(),[]);
    await p.click('#blind');
    await p.selectOption('#sample','bakery');
    await p.click('#relative');
    assert.ok(await p.isVisible('#inset'));
    assert.deepEqual(await p.locator('#inset .scale span').allTextContents(),['29%','32%']);
    await p.selectOption('#sample','zero');
    assert.ok(await p.isVisible('#exception'));
    assert.deepEqual(await counts(),[6,5,0]);
    await p.selectOption('#sample','shop');
    for(const width of [390,320]){
      await p.setViewportSize({width,height:840});
      await p.waitForFunction(()=>document.querySelector('#drawing svg').viewBox.baseVal.width<600);
      const fit=await frame.evaluate(f=>[f.scrollWidth-f.clientWidth,document.documentElement.scrollWidth-innerWidth]);
      assert.ok(fit.every(w=>w<=1),'Overflow at '+width+': '+fit);
    }
    const pending=p.waitForEvent('download',{timeout:10000});
    await p.click('#png');
    const file=await pending;
    assert.equal(file.suggestedFilename(),'Sayfig-shop-compare.png');
    const data=[];
    for await(const part of await file.createReadStream())data.push(part);
    const bytes=Buffer.concat(data);
    assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.ok(bytes.readUInt32BE(16)>1500&&bytes.length>35000);
    assert.deepEqual(requests,[]);
  }finally{await p.close()}
});

test('mountComparison protects its committed drawing and selection through live prefixes, invalid input and cancellation',async()=>{
  const p=await createTestPage({viewport:{width:1024,height:800},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.setContent('<article></article>');
    await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
    const result=await p.evaluate(async()=>{
      const host=document.querySelector('article'),calls=[];
      const view=Sayfig.mountComparison(host,{onSelect:i=>calls.push(i)});
      const items=[40,72,80,124,110,148].map((value,i)=>({label:i+1+'月',value}));
      const periods=items.map(r=>r.label);
      const status=()=>[view.selected??null,view.element.getAttribute('aria-busy'),host.querySelectorAll('[data-metric]').length,host.querySelectorAll('[data-highest]').length];
      const states=[];
      const first=view.render({items:items.slice(0,1)},{live:true,periods});
      states.push(status());
      view.cancel();
      states.push(status());
      const final=view.render({items});
      final.columns[3].value=999;
      view.select(3);
      const before=host.querySelector('svg');
      states.push(status());
      const invalid=view.render({items:[]});
      states.push(status());
      view.render({items:items.slice(0,2)},{live:true});
      states.push(status());
      const blocked=await view.toPNG().then(()=>false,()=>true);
      view.cancel();
      states.push(status());
      const data=host.querySelector('svg').getAttribute('aria-label');
      const stable=before===host.querySelector('svg');
      const type=(await view.toPNG()).type;
      view.destroy();
      const closed=await view.toPNG().then(()=>false,()=>true);
      return {states,blocked,closed,data,stable,type,calls,invalid:invalid.ok,columns:first.columns.length,empty:host.childNodes.length};
    });
    const complete=[3,'false',16,3];
    assert.deepEqual(result.states,[[null,'true',1,0],[null,'false',0,0],complete,complete,[null,'true',4,0],complete]);
    assert.ok(result.blocked&&result.closed&&result.stable&&!result.invalid);
    assert.equal(result.columns,6);
    assert.equal(result.empty,0);
    assert.equal(result.type,'image/png');
    assert.doesNotMatch(result.data,/999/);
    assert.deepEqual(result.calls,[3]);
  }finally{await p.close()}
});

const chatUrl='https://9963kk.github.io/sayfig/';
const sampleSales={blocks:[
  {id:'bread',type:'trend',measure:'value',relation:'ordered',unit:'个',
    items:[126,165,148,192,205,236].map((value,i)=>({label:(i+1)+'月',value}))},
  {type:'text',text:'4月比3月多卖了44个。'}
]};

async function joinedChat(t,outputs=[sampleSales]){
  const p=await createTestPage({viewport:{width:1240,height:936},reducedMotion:'reduce',locale:'zh-CN'});
  t.after(()=>p.close());
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  const questions=[];
  const file=async name=>readFile(new URL('../demo/'+name+'.html',import.meta.url),'utf8');
  const chat=await file('chat'),catalog=await file('features');
  await p.route(chatUrl,r=>r.fulfill({body:chat,contentType:'text/html'}));
  await p.route(chatUrl+'features/',r=>r.fulfill({body:catalog,contentType:'text/html'}));
  await p.route('https://jcchapi.com/api/sayfig/chat',r=>{
    questions.push(r.request().postDataJSON());
    const output=outputs[questions.length-1]??{blocks:[{type:'text',text:'收到。'}]};
    return r.fulfill({contentType:'text/event-stream',
      body:'event: delta\ndata: '+JSON.stringify({d:JSON.stringify(output)})+'\n\nevent: done\ndata: {}\n\n',
      headers:{'access-control-allow-origin':'https://9963kk.github.io'}});
  });
  const submit=async text=>{
    await p.fill('#composer #input',text);
    await p.click('#send');
    await p.waitForSelector('#messages .turn:last-child .message-actions');
  };
  const turns=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('sayfig.chat.v1'))[0].turns);
  return {p,questions,submit,turns};
}

test('the four catalog activities share edited records in chat and return to the same composer with no automatic request',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl);
  await p.fill('#input','我还有另一份计划');
  await p.setInputFiles('#upload',{name:'原始.csv',mimeType:'text/csv',buffer:Buffer.from('日期,单数\n周一,5')});
  await p.waitForSelector('#attach:visible');
  await p.click('#choice');
  await p.click('#picker [data-value=swiss]');
  await p.click('header [data-catalog]');
  const catalog=p.locator('#feature-dialog'),group=catalog.locator('[data-group=conversation]');
  assert.deepEqual(await group.locator('.entry').evaluateAll(nodes=>nodes.map(n=>n.id)),
    ['understand','composition','stream','period-comparison']);
  assert.ok(await group.locator('.series-switch').isHidden());
  await group.locator('#understand>summary').click();
  await group.locator('#revise').click();
  const step=id=>group.locator('#'+id+' .continue').click();
  await step('understand');
  assert.equal(await group.locator('#composition #sample').inputValue(),'bakery');
  assert.equal(await group.locator('#inputs input').nth(2).inputValue(),'168');
  await group.locator('#inputs input').nth(4).fill('215');
  await group.locator('article[data-art=shanshui] h2 button').click();
  await group.locator('#composition #detail[open]').waitFor();
  await p.keyboard.press('Escape');
  assert.ok(await catalog.isVisible());
  await step('composition');
  assert.deepEqual(await group.locator('#stream .edition li b').allTextContents(),['126个','165个','168个','192个','215个','236个']);
  await group.locator('#stream .controls button').click();
  await group.locator('#stream gen-board[data-received][data-expected="6"]').waitFor();
  await catalog.locator('.close-catalog').click();
  await p.click('header [data-catalog]');
  assert.equal(await group.locator('#stream .controls button').innerText(),'分段播放');
  await step('stream');
  assert.equal(await group.locator('#fields input').nth(2).inputValue(),'168');
  assert.equal(await group.locator('#fields input').nth(4).inputValue(),'215');
  await group.locator('#period-comparison .handoff button').first().click();
  assert.equal(p.url(),chatUrl);
  assert.ok(!await catalog.isVisible());
  assert.match(await p.inputValue('#composer #input'),/3月 168个.*5月 215个/);
  assert.ok(await p.locator('#attach').isHidden());
  await p.click('#undo-draft');
  assert.equal(await p.inputValue('#composer #input'),'我还有另一份计划');
  assert.equal(await p.innerText('#attach span'),'原始.csv');
  assert.equal(await p.locator('#choice').evaluate(button=>button.value),'swiss');
  assert.equal(questions.length,0);
  assert.equal(await p.locator('#messages .turn').count(),0);
});

test('a growth question survives art, incoming rows and the comparison of equal starting points',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl);
  await p.click('header [data-catalog]');
  const group=p.locator('#feature-dialog [data-group=conversation]');
  await group.locator('#understand > summary').click();
  await group.locator('#asks button').filter({hasText:'增长率'}).click();
  await group.locator('#understand .continue').click();
  assert.equal(await group.locator('#composition .tasks [aria-pressed=true]').getAttribute('data-task'),'growth');
  assert.match(await group.locator('#decision').textContent(),/2月增长率最高，\+30.95%/);
  assert.equal(await group.locator('#composition [data-art=weave] .edition li').count(),5);
  await group.locator('#composition .continue').click();
  const stream=group.locator('#stream');
  assert.match(await stream.locator('.controls output').textContent(),/看增长率/);
  assert.equal(await stream.locator('[data-edition=weave] .edition li b').first().textContent(),'30.95%');
  await stream.locator('.controls button').click();
  await stream.locator('gen-board[data-received] .edition li b').first().waitFor();
  const partial=await stream.locator('gen-board').evaluate(b=>[Number(b.dataset.received),b.shadowRoot.querySelectorAll('.edition li').length]);
  assert.equal(partial[1],partial[0]-1);
  await stream.locator('.controls button').click();
  await stream.locator('.continue').click();
  assert.equal(await group.locator('#period-comparison #relative').getAttribute('aria-pressed'),'true');
  assert.equal(await group.locator('#period-comparison #fields input').count(),6);
  assert.match(await group.locator('#period-comparison #feedback').textContent(),/2月的增长率/);
  await group.locator('#period-comparison #fields input').first().fill('0');
  await group.locator('#stream>summary').click();
  assert.ok(await stream.locator('.controls button').isDisabled());
  assert.match(await stream.locator('.controls output').textContent(),/基期/);
  assert.equal(questions.length,0);
});

test('continue carries pasted periods or an alternate sample, never substitutes the default for unsuitable records',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl);
  const group=p.locator('#feature-dialog [data-group=conversation]');
  await p.click('header [data-catalog]');
  await group.locator('#understand>summary').click();
  const text=group.locator('#answer');
  await text.fill('1月 20 台，2月 31 台，4月 18 台。');
  await group.locator('#understand .continue').click();
  assert.ok(await text.isVisible());
  assert.match(await group.locator('#understand .handoff span').innerText(),/连续/);
  await text.fill('1月 20 台，2月 31 台，3月 18 台。');
  await group.locator('#understand .continue').click();
  const values=group.locator('#inputs input');
  assert.equal(await values.count(),3);
  assert.equal(await values.nth(1).inputValue(),'31');
  assert.equal(await group.locator('.series-switch [aria-pressed=true]').innerText(),'试用记录');
  await group.locator('#composition #sample').selectOption('books');
  await group.locator('#composition #sample').selectOption('current');
  assert.equal(await values.count(),3);
  await group.locator('#composition #sample').selectOption('books');
  await values.first().fill('73');
  await group.locator('#composition .continue').click();
  assert.equal(await group.locator('#stream .edition li b').first().innerText(),'73本');
  await group.locator('#stream .continue').click();
  assert.equal(await group.locator('#fields input').count(),7);
  assert.equal(await group.locator('#fields input').first().inputValue(),'73');
  assert.equal(await group.locator('#fields').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),7);
  assert.equal(await group.locator('.keep-trial').count(),0);
  await group.locator('.series-switch button').last().click();
  assert.equal(await group.locator('#fields input').first().inputValue(),'126');
  await group.locator('.series-switch button').first().click();
  assert.equal(await group.locator('#fields input').first().inputValue(),'73');
  await p.keyboard.press('Escape');
  await p.click('#start');
  await p.click('header [data-catalog]');
  assert.ok(await group.locator('.series-switch').isHidden());
  assert.equal(await group.locator('#fields input').count(),6);
  assert.equal(questions.length,0);
});

test('a shared scene opens in the catalog and transfers a draft exactly once without leaking inputs to the URL',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.setViewportSize({width:375,height:812});
  await p.goto(chatUrl+'features/#composition/books-overview-blind');
  assert.equal(await p.locator('#composition #sample').inputValue(),'books');
  assert.equal(await p.locator('#composition #blind').getAttribute('aria-pressed'),'true');
  await p.click('#composition #blind');
  await p.locator('#inputs input').first().fill('793');
  await p.locator('#composition .handoff button').first().click();
  await p.waitForSelector('#example-draft:visible');
  assert.equal(p.url(),chatUrl);
  assert.match(await p.inputValue('#input'),/周一 793本/);
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('sayfig.example.v1')),null);
  await p.reload();
  assert.equal(await p.inputValue('#input'),'');
  assert.equal(questions.length,0);
  await p.goto(chatUrl+'features/#period-comparison/coffee-blind');
  assert.equal(await p.locator('#period-comparison #sample').inputValue(),'coffee');
  assert.equal(await p.locator('#period-comparison #blind').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#period-comparison [data-highest]').count(),0);
});

test('the current answer supplies real previews, accepts catalog styles and reuses edited observations in later turns',async t=>{
  const {p,questions,submit,turns}=await joinedChat(t);
  await p.goto(chatUrl);
  await submit('面包店一到六月分别卖出 126、165、148、192、205、236 个。画出销量趋势，哪个月增长最多？');
  const first=p.locator('#messages .turn').first();
  const original=await first.locator('gen-board .text').elementHandle();
  await first.locator('.picker-button[data-kind=style]').click();
  assert.equal(await p.locator('#picker [data-value=shanshui] .swatch[data-current] [data-row]').count(),6);
  assert.equal(await p.locator('#picker [aria-disabled=true] .swatch[data-current]').count(),0);
  await p.keyboard.press('Escape');
  await p.fill('#input','先别发这段草稿');
  await p.click('header [data-catalog]');
  const catalog=p.locator('#feature-dialog');
  assert.equal(await catalog.locator('.series-switch [aria-pressed=true]').textContent(),'本轮记录');
  await catalog.locator('#composition>summary').click();
  assert.equal(await catalog.locator('#composition #sample').inputValue(),'current');
  await catalog.locator('[data-art=botanic] .apply-style').click();
  assert.ok(!await catalog.isVisible());
  assert.equal(await first.locator('[data-edition=botanic] .edition svg [data-row]').count(),6);
  assert.ok(await original.evaluate(n=>n.isConnected));
  await p.click('header [data-catalog]');
  await catalog.locator('#inputs input').nth(2).fill('168');
  assert.equal(await catalog.locator('.apply-style:visible').count(),0);
  await catalog.locator('#composition .continue').click();
  assert.equal(await catalog.locator('#stream .edition li b').nth(2).textContent(),'168个');
  await catalog.locator('#stream .continue').click();
  await catalog.locator('.keep-trial').click();
  assert.equal(await p.inputValue('#composer #input'),'先别发这段草稿');
  assert.equal((await turns()).length,2);
  assert.match(await p.locator('.turn:last-child .byline').innerText(),/本地试算.*148 → 168/);
  assert.match(await p.locator('.turn:last-child .text').innerText(),/2月增量最高（39个）/);
  assert.equal(await first.locator('.edition li b').nth(2).textContent(),'148个');
  await submit('那增长率呢？');
  assert.equal(questions.length,1);
  const latest=p.locator('#messages .turn:last-child');
  assert.equal(await latest.locator('.edition li b').first().innerText(),'30.95%');
  assert.equal(await latest.locator('.edition li b').nth(1).innerText(),'1.82%');
  assert.equal(await latest.locator('.edition li b').count(),5);
  await latest.locator('.open-compare').click();
  const editor=p.locator('#period-dialog');
  assert.equal(await editor.locator('#fields input').nth(2).inputValue(),'168');
  assert.equal(await editor.locator('#relative').getAttribute('aria-pressed'),'true');
  assert.equal(await editor.locator('#fields input').count(),6);
  await editor.locator('#fields input').nth(2).fill('');
  assert.ok(await editor.locator('.keep-periods').isDisabled());
  await editor.locator('#fields input').nth(2).fill('178');
  await editor.locator('#fields input').nth(5).fill('230');
  await editor.locator('.keep-periods').click();
  assert.equal((await turns()).length,4);
  assert.equal((await turns())[3].edits.length,2);
  await p.reload();
  await p.click('#saved button:first-child');
  assert.equal(await p.locator('#messages .turn').count(),4);
  for(const n of [3,2,1]){
    await latest.locator('.undo-local').click();
    assert.equal((await turns()).length,n);
  }
  assert.equal(await first.locator('.edition li b').nth(2).textContent(),'148个');
  await submit('把三月改成168元');
  assert.match(await p.innerText('#local-notice'),/原图的单位是「个」/);
  assert.equal((await turns()).length,1);
  await submit('把三月改成 168 个');
  assert.equal((await turns())[1].page.blocks[0].items[2].value,168);
  assert.equal(questions.length,1);
  await submit('为什么四月不再是增量最高的月份？');
  assert.equal(questions.length,2);
  assert.equal(questions[1].search,true);
  assert.equal(JSON.parse(questions[1].history.at(-1).a).blocks[0].items[2].value,168);
  assert.equal(JSON.parse(questions[1].history[0].a).blocks[0].items[2].value,148);
});

test('typed corrections never guess between charts, attachments or a conflicting source',async t=>{
  const chart=sampleSales.blocks[0];
  const {p,questions,submit}=await joinedChat(t,[
    {blocks:[chart,{...chart,id:'other',items:chart.items.map(r=>({...r,value:r.value+4}))}]},
    sampleSales,sampleSales,sampleSales,sampleSales
  ]);
  await p.goto(chatUrl);
  await submit('分别展示两家店的销售记录。');
  await submit('把三月改为168个');
  assert.equal(questions.length,2);
  await p.setInputFiles('#upload',{name:'表格.csv',mimeType:'text/csv',buffer:Buffer.from('月份,销量\n3月,991')});
  await p.waitForSelector('#attach:visible');
  await submit('把三月改为168个');
  assert.equal(questions.length,3);
  await submit('1月 126个，2月 165个，3月 100个，4月 192个，5月 205个，6月 236个。请画趋势。');
  assert.equal(await p.locator('#messages .turn:last-child .open-compare').count(),0);
  await submit('把三月改为168个');
  assert.equal(questions.length,5);
});

test('mobile chat compares three maxima and carries a non-bakery series into all four activities without changing the example',async t=>{
  const values=[3.5,7,5.2,11.7,8,11.9,13];
  const items=values.map((value,i)=>({label:'周'+'一二三四五六日'[i],value}));
  const {p,questions,submit,turns}=await joinedChat(t,[{blocks:[
    {id:'walk',type:'trend',unit:'公里',items,measure:'value',relation:'ordered'},
    {type:'text',text:'看看这一周的距离。'}
  ]}]);
  await p.setViewportSize({width:360,height:812});
  await p.goto(chatUrl);
  await submit('画出走势，原值、增量和增长率分别在哪一期最高？');
  const answer=p.locator('#messages .turn:first-child');
  assert.ok(await p.locator('header [data-catalog]').isVisible());
  assert.ok(await answer.locator('.basis[open]').isVisible());
  assert.equal(await answer.locator('.basis [data-winner]').count(),3);
  const open=async()=>{
    await p.click('#open');
    await p.click('aside [data-catalog]');
  };
  await open();
  const panel=p.locator('#feature-dialog');
  await panel.locator('#understand>summary').click();
  assert.match(await panel.locator('#answer').inputValue(),/周一 3.5 公里/);
  assert.equal(await panel.locator('#comparisons svg').first().locator('path').count(),7);
  await panel.locator('#understand .continue').click();
  assert.equal(await panel.locator('#inputs input').count(),7);
  const columns=el=>getComputedStyle(el).gridTemplateColumns.split(' ').length;
  assert.equal(await panel.locator('#inputs').evaluate(columns),4);
  await panel.locator('#composition [data-art=weave] .apply-style').click();
  assert.ok(!await p.locator('#main').evaluate(el=>el.inert));
  assert.equal(await answer.locator('[data-edition=weave]').count(),1);
  await open();
  await panel.locator('#composition .continue').click();
  const stream=panel.locator('#stream');
  await stream.locator('.controls button').click();
  await stream.locator('gen-board[data-received]').waitFor();
  assert.match(await stream.locator('.edition li b').first().innerText(),/3.5公里/);
  await stream.locator('.continue').click();
  const fields=panel.locator('#period-comparison #fields input');
  assert.equal(await fields.nth(3).inputValue(),'11.7');
  assert.equal(await panel.locator('#period-comparison #fields').evaluate(columns),4);
  await fields.nth(3).fill('12.35');
  await panel.locator('.series-switch button').last().click();
  assert.equal(await fields.count(),6);
  assert.equal(await fields.nth(3).inputValue(),'192');
  await panel.locator('.series-switch button').first().click();
  assert.equal(await fields.nth(3).inputValue(),'12.35');
  assert.ok(await panel.locator('.dialog-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await panel.locator('.keep-trial').click();
  assert.ok(!await p.locator('#main').evaluate(el=>el.inert));
  assert.equal((await turns())[1].page.blocks[0].items[3].value,12.35);
  assert.equal((await turns())[0].page.blocks[0].items[3].value,11.7);
  assert.equal(questions.length,1);
  await p.click('#start');
  await open();
  assert.ok(await panel.locator('.series-switch').isHidden());
  assert.equal(await fields.nth(3).inputValue(),'192');
});

import {structures,alternatives} from '../demo/catalog/structures.mjs';
import {understand,structureLines,readStructure} from '../dist/index.js';

test('structural stream uses complete nodes, preserves DOM, receipts and the last committed graph on retry or cancel',async t=>{
  const p=await createTestPage({viewport:{width:882,height:770},locale:'zh-CN'});
  t.after(()=>p.close());
  p.on('pageerror',error=>errors.push(error.message));
  await p.setContent('<article></article>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const states=await p.evaluate(()=>{
    const msg=Sayfig.mountMessage(document.querySelector('article'),{context:{question:'画清楚稿件的流转过程'},composition:{auto:true}});
    const root=msg.board.shadowRoot;
    const first=msg.begin();
    const reports=[];
    const feed=text=>{
      first.write(text);first.flush();
      const shape=root.querySelector('.sf-structure');
      reports.push([shape?.dataset.drawing??'',root.querySelectorAll('[data-node]').length,
        root.querySelectorAll('[data-edge]').length,msg.board.dataset.nodes,msg.board.dataset.edges]);
    };
    feed('{"blocks":[{"type":"diagram","id":"story","structure":"flow","nodes":[{"id":"a","label":"选');
    feed('题"}');
    const original=root.querySelector('[data-id=a]');
    feed(',{"id":"b","label":"初审","via":[{"from":"a"}]}');
    feed(',{"id":"c","label":"排版","via":[{"from":"b","label":"通过"}]},{"id":"d","label":"退修","via":[{"from":"b","label":"未通过"}]}]');
    feed(',"edges":[{"from":"d","to":"b","label":"改完再送初审"}]},{"type":"text","text":"退修再审。"}]}');
    const id=root.querySelector('[data-id=a]')===original;
    first.finish();
    const commit=root.querySelector('[data-id=a]')===original;
    const menu=msg.board.querySelector('span').shadowRoot.querySelector('select');
    const after=msg.begin();
    after.write('{"blocks":[{"type":"diagram","structure":"network","nodes":[{"id":"x","label":"作者"}');
    after.flush();
    const preview=root.querySelectorAll('[data-node]').length;
    after.retry();
    const recovered=root.querySelectorAll('[data-node]').length;
    after.write('{"blocks":[{"type":"steps","items":[{"title":"开始"}');
    after.flush();after.cancel();
    const result={id,commit,preview,recovered,reports,clean:msg.board.dataset.nodes===undefined&&
      msg.board.dataset.edges===undefined&&msg.board.dataset.preview===undefined,
      steps:root.querySelectorAll('[data-edge]').length,
      menu:Array.from(menu.options).map(o=>o.textContent)};
    msg.destroy();
    return result;
  });
  assert.ok(states.id&&states.commit&&states.clean,JSON.stringify(states));
  assert.equal(states.preview,1);
  assert.equal(states.recovered,4);
  assert.equal(states.steps,4);
  assert.deepEqual(states.reports.slice(1),[
    ['swiss',1,0,'1','0'],['swiss',2,1,'2','1'],['swiss',4,3,'4','3'],['swiss',4,4,'4','4']
  ]);
  assert.ok(states.menu.includes('换乘线路')&&states.menu.includes('水路长卷'));
});

test('non-numeric chat keeps prose fixed, focuses incident edges, exports PNG and edits each structure locally',async t=>{
  const types=['flow','tree','network'];
  const responses=types.map(kind=>({blocks:[
    {...understand({question:structures[kind].prompt}).block,id:'story'},
    {type:'text',text:'本期杂志的安排。'}
  ]}));
  const {p,questions,submit,turns}=await joinedChat(t,responses);
  await p.goto(chatUrl);
  for(const [i,kind] of types.entries()){
    const story=structures[kind];
    if(i)await p.click('#new');
    await submit(story.prompt);
    const first=p.locator('#messages .turn').first();
    const original=(await turns())[0].page;
    const prose=await first.locator('gen-board .text').elementHandle();
    const fig=first.locator('.sf-structure');
    const node=fig.locator('[data-node="1"]');
    await node.click();
    assert.ok((await fig.locator('output').textContent()).length);
    await node.press('Escape');
    assert.equal(await fig.locator('[data-dim]').count(),0);
    await node.press('Enter');
    assert.equal(await node.getAttribute('aria-pressed'),'true');
    await first.locator('[data-kind=style]').click();
    const next=['shanshui','abstract','weave'][i];
    assert.equal(await p.locator('#picker [data-value='+next+'] [data-current=true] svg').count(),1);
    await p.click('#picker [data-value='+next+']');
    assert.equal(await fig.getAttribute('data-drawing'),next);
    assert.equal(await prose.evaluate(el=>el.isConnected),true);
    assert.deepEqual((await turns())[0].page,original);
    const download=p.waitForEvent('download');
    await first.locator('.save-image').click();
    const file=await download;
    assert.equal(await file.failure(),null);
    const bytes=await readFile(await file.path());
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
    assert.ok(bytes.length>4500&&bytes.readUInt32BE(16)>=1200);
    assert.equal(questions[i].structures,'links-v1');
    await submit(story.edit);
    let record=await turns();
    assert.equal(record.length,2);
    assert.equal(questions.length,i+1);
    assert.equal(record[1].structure,kind);
    assert.deepEqual(record[0].page,original);
    const graph=readStructure(record[1].page.blocks[0]);
    assert.ok(structureLines(graph).includes(['校对 → 付印','内容组 › 插画','作者 · 合作 — 插画师'][i]));
    await p.click('.turn:last-child .undo-local');
    record=await turns();
    assert.equal(record.length,1);
    assert.deepEqual(record[0].page,original);
  }
});

test('catalog and chart editor use the real hierarchy, preview safely, block cycles and return a reversible local turn',async t=>{
  const tree=understand({question:structures.tree.prompt}).block;
  const {p,questions,submit,turns}=await joinedChat(t,[{blocks:[tree]}]);
  await p.goto(chatUrl);
  await submit(structures.tree.prompt);
  await p.fill('#input','我的草稿');
  await p.click('header [data-catalog]');
  const catalog=p.locator('#feature-dialog'),section=catalog.locator('#map-tree');
  await section.locator('summary').first().click();
  assert.equal(await section.locator('.source [aria-pressed=true]').textContent(),'本轮图形');
  await section.locator('.play').click();
  await p.waitForFunction(()=>document.querySelector('#feature-dialog .dialog-content').shadowRoot
    .querySelector('#map-tree .try-here').shadowRoot.querySelector('gen-board').dataset.nodes==='2');
  await section.locator('.play').click();
  assert.equal(await section.locator('.drawing [data-node]').count(),7);
  await section.locator('[data-style=abstract]').click();
  await section.locator('.use-structure').click();
  assert.equal(await p.locator('#messages .sf-structure').getAttribute('data-drawing'),'abstract');
  await p.click('#messages .open-structure');
  const dialog=p.locator('#structure-dialog');
  await dialog.locator('[name=id]').selectOption({label:'内容组'});
  await dialog.locator('[name=parent]').selectOption({label:'访谈'});
  assert.ok(await dialog.locator('.save-structure').isDisabled());
  assert.match(await dialog.locator('.result').textContent(),/循环/);
  await dialog.locator('[name=id]').selectOption({label:'插画'});
  await dialog.locator('[name=parent]').selectOption({label:'内容组'});
  assert.ok(await dialog.locator('.save-structure').isEnabled());
  await dialog.locator('.save-structure').click();
  const latest=p.locator('#messages .turn').last();
  assert.equal(await latest.locator('.sf-structure').getAttribute('data-drawing'),'abstract');
  assert.equal(await p.inputValue('#input'),'我的草稿');
  await p.fill('#input','把内容组移到插画下面');
  await p.click('#send');
  await p.waitForSelector('#local-notice:visible');
  assert.match(await p.locator('#local-notice').textContent(),/循环/);
  assert.equal((await turns()).length,2);
  assert.equal(questions.length,1);
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await latest.locator('.sf-structure').getAttribute('data-drawing'),'abstract');
  assert.equal(await p.locator('.turn .sf-structure').count(),2);
  await p.click('.turn:last-child .undo-local');
  assert.equal((await turns()).length,1);
});

test('structural catalog works on 320px, handoff is explicit, prose-only drawing remains editable without a second request',async t=>{
  const {p,questions,turns}=await joinedChat(t,[{blocks:[{type:'text',text:'作者和插画师也能直接沟通。'}]}]);
  await p.setViewportSize({width:320,height:810});
  await p.goto(chatUrl+'features/#map-network');
  const section=p.locator('#map-network');
  await section.locator('.try-change').click();
  assert.equal(await section.locator('[data-edge]').count(),5);
  await section.locator('.handoff button').first().click();
  await p.waitForSelector('#example-draft:visible');
  assert.equal(questions.length,0);
  assert.match(await p.inputValue('#input'),/作者 ↔ 插画师/);
  await p.click('#send');
  await p.waitForSelector('.message-actions');
  const figure=p.locator('#messages .sf-structure');
  assert.equal(await figure.locator('[data-edge]').count(),5);
  assert.equal((await turns())[0].page.blocks.length,1);
  for(const width of [320,390,895]){
    await p.setViewportSize({width,height:854});
    const overflow=await figure.evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(overflow<=1,'width '+width+' overflowed by '+overflow);
  }
  assert.equal(questions.length,1);
});

test('chat traces a route in place, remembers the local question and allows a subsequent edit without a completion',async t=>{
  const flow=understand({question:structures.flow.prompt}).block;
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[flow]}]);
  await p.goto(chatUrl);
  await submit(structures.flow.prompt);
  const list=p.locator('#messages .turn'),first=list.first(),last=list.last();
  const question=first.locator('.trace-question');
  assert.match(await question.textContent(),/选题.+付印/);
  const original=first.locator('[data-tracing] [data-edge]:not([data-other])');
  assert.deepEqual(await original.evaluateAll(edges=>edges.map(e=>Number(e.dataset.edge))),[3,4]);
  await question.click();
  const fig=last.locator('.sf-structure'),matching=fig.locator('[data-edge]:not([data-other])');
  await fig.locator('.sf-trace').waitFor({state:'visible'});
  assert.deepEqual(await original.evaluateAll(edges=>edges.map(e=>Number(e.dataset.edge))),[3,4]);
  assert.equal(await matching.count(),4);
  assert.equal(await fig.locator('[data-node][data-other]').count(),1);
  assert.match(await last.locator('.text').innerText(),/初审 · 通过 → 排版/);
  assert.equal((await turns()).at(-1).local,true);
  await last.locator('[data-kind=style]').click();
  await p.click('#picker [data-value=shanshui]');
  assert.equal(await matching.count(),4);
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await fig.getAttribute('data-drawing'),'shanshui');
  assert.equal(await matching.count(),4);
  await fig.locator('.sf-trace').click();
  assert.equal(await last.locator('[data-tracing]').count(),0);
  await fig.locator('.sf-trace').click();
  assert.equal(await last.locator('[data-tracing]').count(),1);
  await submit('初审的下一步是什么？');
  assert.equal(await matching.count(),2);
  await submit(structures.flow.edit);
  assert.equal(await last.locator('[data-tracing]').count(),0);
  assert.equal(await fig.locator('[data-node]').count(),7);
  assert.equal((await turns()).length,4);
  assert.equal(questions.length,1);
});

test('the composer previews recognized connections, labels illustrative drafts and keeps chart preferences separate',async t=>{
  const tree=understand({question:structures.tree.prompt}).block;
  const {p,questions,turns}=await joinedChat(t,[{blocks:[tree]}]);
  await p.goto(chatUrl);
  for(const [id,v] of [['chart','columns'],['choice','swiss']]){
    await p.click('#'+id);
    await p.click('#picker [data-value='+v+']');
  }
  await p.locator('#prompts button').filter({hasText:'看稿件怎么走'}).click();
  assert.equal(await p.isVisible('#chart'),false);
  await p.click('#graph-style');
  assert.equal(await p.locator('#picker [data-current]').count(),0);
  assert.match(await p.locator('#picker .why').textContent(),/示例/);
  await p.press('#picker [data-value=auto]','Escape');
  await p.fill('#input',structures.tree.prompt);
  await p.click('#graph-style');
  assert.equal(await p.locator('#picker [data-value=abstract] [data-current] svg [data-node]').count(),7);
  assert.deepEqual(await p.locator('#picker [data-value]').evaluateAll(rows=>rows.map(r=>r.dataset.value)),['auto','botanic','abstract','original']);
  await p.click('#picker [data-value=abstract]');
  await p.setViewportSize({width:360,height:804});
  assert.equal(await p.locator('#graph-style').getAttribute('value'),'abstract');
  assert.equal(questions.length,0);
  await p.click('#send');
  await p.waitForSelector('.message-actions');
  assert.equal(questions[0].style,'auto');
  assert.equal(await p.locator('.sf-structure').getAttribute('data-drawing'),'abstract');
  await p.fill('#input','插画属于哪个组？');
  assert.match(await p.locator('#local-mode:visible').textContent(),/沿图查找/);
  await p.click('#send');
  await p.waitForSelector('.turn:last-child [data-tracing]');
  assert.match((await turns()).at(-1).page.blocks[1].text,/视觉组/);
  await p.fill('#input','把插画移到内容组下面');
  assert.match(await p.locator('#local-mode:visible').textContent(),/本机改图/);
  await p.fill('#input','请比较这周每天读书的页数');
  assert.equal(await p.locator('#choice:visible').getAttribute('value'),'swiss');
  assert.equal(await p.locator('#chart:visible').getAttribute('value'),'columns');
  assert.equal(questions.length,1);
});

test('alternate feature links replay, trace and apply only verified relations on small screens',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.setViewportSize({width:360,height:790});
  for(const [kind,slug,expected,adjusted] of [['flow','tickets',2,2],['tree','books',1,1],['network','services',3,1]]){
    const section=p.locator('#map-'+kind);
    await p.goto(chatUrl+'features/#map-'+kind+'/'+slug);
    await section.locator('.trace-question').click();
    const edges=section.locator('[data-tracing] [data-edge]:not([data-other])');
    assert.equal(await edges.count(),expected);
    await section.locator('.try-change').click();
    await section.locator('.trace-question').click();
    assert.equal(await edges.count(),adjusted);
    const widths=await section.evaluate(el=>[el.clientWidth,el.scrollWidth,...[el.querySelector('.body'),el.querySelector('.try-here')].map(x=>x.scrollWidth)]);
    assert.ok(widths[1]<=widths[0]+1,kind+' widths '+widths.join(', '));
    await section.locator('.source button').first().click();
    assert.equal(new URL(p.url()).hash,'#map-'+kind);
    await section.locator('.source button').last().click();
    assert.equal(new URL(p.url()).hash,'#map-'+kind+'/'+slug);
    assert.equal(await section.locator('[data-tracing]').count(),0);
  }
  assert.equal(questions.length,0);
});

test('a local diagram can grow from the catalog entry for the current answer without losing its draft',async t=>{
  const network=understand({question:structures.network.prompt}).block;
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[network]}]);
  await p.goto(chatUrl);
  await submit(structures.network.prompt);
  await p.setViewportSize({width:320,height:805});
  await p.fill('#input','稍后再问');
  await p.click('header [data-catalog]');
  const dialog=p.locator('#feature-dialog');
  assert.match(await dialog.locator('.jump-diagram').innerText(),/本轮关系图/);
  await dialog.locator('.jump-diagram').click();
  const section=dialog.locator('#map-network[open]');
  await section.locator('.editor select').first().selectOption('attach');
  await section.locator('[name=anchor]').selectOption({label:'编辑'});
  await section.locator('[name=direction]').selectOption('in');
  await section.locator('[name=relation]').fill('交稿');
  await section.locator('[name=label]').fill('译者');
  assert.equal(await section.locator('[data-node]').count(),5);
  assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await section.locator('.save-structure').click();
  assert.equal(await p.inputValue('#input'),'稍后再问');
  const saved=await turns();
  assert.equal(saved.length,2);
  assert.ok(structureLines(readStructure(saved[1].page.blocks[0])).includes('译者 · 交稿 → 编辑'));
  await submit('谁向编辑交稿？');
  assert.equal(await p.locator('.turn:last-child [data-tracing] [data-edge]:not([data-other])').count(),1);
  assert.match((await turns())[2].page.blocks[1].text,/译者/);
  assert.equal(questions.length,1);
});

test('branch and merge captions, hierarchy labels and named contacts stay distinct in desktop and phone layouts',async t=>{
  const p=await createTestPage({locale:'zh-CN',reducedMotion:'reduce'});
  t.after(()=>p.close());
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<style>body{margin:0;font-family:system-ui}</style><main></main>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const prompts=[...Object.values(structures),...Object.values(alternatives)].map(x=>x.prompt);
  prompts.push('流程图：分诊 → 设计：图案有误。分诊 → 仓库：缺货。设计 → 完成：确认修改。仓库 → 完成：补货完成。');
  const result=await p.evaluate(async prompts=>{
    await document.fonts.ready;
    const problems=[];let count=0;
    const host=document.querySelector('main');
    for(const question of prompts){
      const {block}=Sayfig.understand({question});
      const graph=Sayfig.readStructure(block);
      for(const {style,eligible} of Sayfig.planStructure(block).candidates){
        if(!eligible)continue;
        for(const w of [286,680]){
          host.style.width=w+'px';
          const v=Sayfig.mountMessage(host,{controls:false,style,composition:{auto:true}});
          v.render({blocks:[block]});
          const svg=v.board.shadowRoot.querySelector('.sf-structure svg');
          const box=svg.getBoundingClientRect();
          const id=style+' '+w+' '+question.slice(0,9);
          if(svg.querySelectorAll('[data-node]').length!==graph.nodes.length||
              svg.querySelectorAll('[data-edge]').length!==graph.edges.length)problems.push(id+' missing element');
          const labels=[...svg.querySelectorAll('text')].map(el=>({text:el.textContent,box:el.getBoundingClientRect()}));
          for(const [i,{text,box:a}] of labels.entries()){
            if(Math.max(box.x-a.x,box.y-a.y,a.right-box.right,a.bottom-box.bottom)>2)
              problems.push(id+' clipped '+text);
            for(const {text:s,box:b} of labels.slice(i+1)){
              const x=Math.min(a.right,b.right)-Math.max(a.x,b.x),y=Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y);
              if(x>2&&y>Math.max(3,.18*Math.min(a.height,b.height)))problems.push(id+' overlap '+text+'/'+s);
            }
          }
          count++;v.destroy();
        }
      }
    }
    return {problems,count};
  },prompts);
  assert.ok(result.count>=30);
  assert.deepEqual(result.problems,[]);
});

test('sharing a department member changes the local visual grammar and switches back after a single removal',async t=>{
  const tree=understand({question:structures.tree.prompt}).block;
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[tree]}]);
  await p.goto(chatUrl);
  await submit(structures.tree.prompt);
  const last=p.locator('#messages .turn').last();
  await last.locator('[data-kind=style]').click();
  await p.click('#picker [data-value=botanic]');
  await last.locator('.open-structure').click();
  const dialog=p.locator('#structure-dialog');
  await dialog.locator('.editor select').first().selectOption('share');
  await dialog.locator('[name=id]').selectOption({label:'插画'});
  await dialog.locator('[name=parent]').selectOption({label:'内容组'});
  assert.match(await dialog.locator('.overview').textContent(),/多重归属/);
  assert.equal(await dialog.locator('[data-drawing=rhythm] [data-edge]').count(),7);
  await dialog.locator('.save-structure').click();
  assert.equal(await last.locator('.sf-structure').getAttribute('data-structure'),'network');
  await submit('插画属于哪些组？');
  assert.match((await turns()).at(-1).page.blocks[1].text,/视觉组、内容组/);
  assert.equal(await last.locator('[data-edge]:not([data-other])').count(),2);
  await submit('取消插画在内容组的归属');
  assert.equal(await last.locator('.sf-structure').getAttribute('data-drawing'),'botanic');
  assert.equal(await last.locator('[data-edge]').count(),6);
  assert.deepEqual((await turns())[0].page.blocks[0].edges,tree.edges);
  assert.equal(questions.length,1);
});

test('editing a graph in a host never reuses stale edge indices in a trace',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  await p.setContent('<article></article>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const check=await p.evaluate(question=>{
    const graph=Sayfig.understand({question}).block;
    graph.id='links';
    const view=Sayfig.mountMessage(document.querySelector('article'),{composition:{auto:true}});
    view.render({blocks:[graph]});
    const read=()=>Boolean(view.board.shadowRoot.querySelector('[data-tracing]'));
    const trace=Sayfig.planStructureQuery(graph,'初审通过后去哪一步').trace;
    view.setView('links',{trace});
    const out=[read()];
    view.setView('links',{trace:{nodes:trace.nodes,edges:[0]}});
    out.push(read());
    view.setView('links',{trace});
    view.render({blocks:[graph,{type:'text',text:'继续。'}]});
    out.push(read());
    graph.edges.reverse();
    view.render({blocks:[graph]});
    out.push(read());
    view.destroy();
    return out;
  },structures.flow.prompt);
  assert.deepEqual(check,[true,false,true,false]);
});

test('a dependency branch is readable in chat, the current drawing and the service example without losing the active question',async t=>{
  const s=alternatives.network,block=understand({question:s.prompt}).block;
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[block]}]);
  await p.goto(chatUrl);
  await submit(s.prompt);
  const row=p.locator('#messages .turn').last();
  const highlighted=within=>within.locator('[data-tracing] [data-edge]:not([data-other])');
  assert.match(await p.getAttribute('#input','placeholder'),/联系/);
  assert.match(await row.locator('.trace-question').innerText(),/间接依赖/);
  await row.locator('.open-structure').click();
  const modal=p.locator('#structure-dialog');
  await modal.locator('.trace-question').click();
  assert.equal(await highlighted(modal).count(),5);
  await modal.locator('.format [data-style=weave]').click();
  assert.equal(await highlighted(modal).count(),5);
  assert.match(await modal.locator('.inspect p').textContent(),/账户服务/);
  await modal.locator('.close-periods').click();
  assert.equal(await highlighted(row).count(),0);
  await submit('哪些服务直接或间接依赖账户服务？');
  assert.equal(await highlighted(row).count(),3);
  assert.match((await turns()).at(-1).page.blocks[1].text,/支付服务/);
  await p.setViewportSize({width:320,height:780});
  await p.goto(chatUrl+'features/#map-network/services');
  const section=p.locator('#map-network');
  await section.locator('.trace-question').click();
  assert.equal(await highlighted(section).count(),3);
  await section.locator('.trace-more').click();
  assert.equal(await highlighted(section).count(),5);
  await section.locator('.format [data-style=weave]').click();
  assert.equal(await highlighted(section).count(),5);
  assert.equal(await section.locator('.trace-more').getAttribute('aria-pressed'),'true');
  await section.locator('.try-change').click();
  assert.equal(await highlighted(section).count(),0);
  await section.locator('.trace-more').click();
  assert.equal(await highlighted(section).count(),6);
  assert.ok(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.equal(questions.length,1);
});

test('source figures receive complete rows only, retain unaffected nodes and recover from cancelled updates',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<article style="width:690px"></article>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const result=await p.evaluate(async()=>{
    const changes=[];
    const message=Sayfig.mountMessage(document.querySelector('article'),{onViewChange:(i,v)=>changes.push([i,v])});
    const board=message.board,root=board.shadowRoot,stream=message.begin();
    const state=()=>[root.querySelectorAll('.sf-reading [data-record]').length,board.dataset.lines??'',!!root.querySelector('figcaption strong')];
    const states=[];
    const feed=text=>{stream.write(text);stream.flush();states.push(state())};
    feed('{"blocks":[{"type":"reading","id":"source","subject":"schedule","lens":"overlap","items":[{"text":"朗读 09:00-10:00"');
    feed('}');
    const first=root.querySelector('[data-record="0"]');
    feed(',{"text":"创作 09:30-10:30 在书房，雨天取消"');
    feed('},{"text":"手工 10:20-11:10 在礼堂，雨天照常"}]},{"type":"text","text":"说明保留。"}]}');
    stream.finish();
    states.push(state());
    const stable=first===root.querySelector('[data-record="0"]');
    const evidence=()=>[root.querySelector('output')?.textContent,
      [...root.querySelectorAll('[data-linked]')].map(n=>n.dataset.record),
      root.querySelector('[aria-pressed=true]')?.dataset.record];
    const middle=root.querySelector('[data-record="1"]');
    middle.focus();
    middle.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    const inspected=evidence();
    middle.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    const dismissed=evidence();
    first.click();
    const direct=evidence();
    const prose=root.querySelector('.text');
    const before=JSON.stringify(message.snapshot);
    const controls=board.querySelector('[data-reading-controls]').shadowRoot;
    const selector=controls.querySelector('button[data-lens=rain]');
    selector.focus();selector.click();
    const focus=controls.activeElement?.dataset.lens;
    message.setView('source',{reading:{form:'arcade'}});
    let rejected=0;
    for(const [id,view] of [[0,{chart:'columns'}],[0,{style:'swiss'}],[0,{reading:{lens:'rhythm'}}],[1,{reading:{lens:'source'}}]]){
      try{message.setView(id,view)}catch{rejected++}
    }
    const raw=before===JSON.stringify(message.snapshot);
    const kept=prose===root.querySelector('.text');
    const interim=message.begin();
    interim.write('{"blocks":[{"type":"reading","subject":"voices","items":[{"text":"甲：好。"}');
    interim.flush();states.push(state());
    interim.retry();
    const retry=root.querySelector('.sf-reading')?.dataset.form;
    interim.cancel();
    const restored=message.readings[0].form;
    const png=await message.toPNG({block:'source',width:410,scale:1});
    const bitmap=await createImageBitmap(png);
    const dim=[bitmap.width,bitmap.height];
    bitmap.close();
    const canvas=board.snapshot.blocks[0];
    message.destroy();
    return {states,raw,stable,kept,focus,rejected,retry,restored,dim,changes,inspected,dismissed,direct,form:canvas.form};
  });
  assert.deepEqual(result.states,[[0,'',false],[1,'1',false],[1,'1',false],[3,'3',false],[3,'',true],[1,'1',false]]);
  assert.ok(result.raw&&result.stable&&result.kept,JSON.stringify(result));
  assert.equal(result.focus,'rain');
  assert.match(result.inspected[0],/创作 09:30-10:30 在书房，雨天取消\n09:30–10:00 与朗读时间重叠。10:20–10:30 与手工时间重叠/);
  assert.deepEqual(result.inspected.slice(1),[['0','2'],'1']);
  assert.deepEqual(result.dismissed,['',[],undefined]);
  assert.deepEqual(result.direct.slice(1),[['1'],'0']);
  assert.equal(result.rejected,4);
  assert.equal(result.retry,'arcade');
  assert.equal(result.restored,'arcade');
  assert.equal(result.form,'arcade');
  assert.equal(result.dim[0],410);
  assert.ok(result.dim[1]>160);
  assert.deepEqual(result.changes,[[0,{reading:{lens:'rain',form:'proof'}}],[0,{reading:{lens:'rain',form:'arcade'}}]]);
});

test('source geometry, tick marks, hatching and captions fit on phones and desktop',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  p.on('pageerror',e=>errors.push(e.message));
  const {materialPrompt,materials}=await import('../demo/catalog/readings.mjs');
  await p.setContent('<article></article>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const result=await p.evaluate(async prompts=>{
    const problems=[],host=document.querySelector('article');
    await document.fonts.ready;
    let n=0;
    for(const q of prompts){
      const decision=Sayfig.understand({question:q}),block=decision.block;
      const m=Sayfig.mountMessage(host);
      m.render({blocks:[block]});
      for(const lens of decision.reading.lenses){
        for(const form of Sayfig.planReading(block,{lens}).forms){
          m.setView(0,{reading:{lens,form}});
          for(const width of [291,344,519,780]){
            host.style.width=width+'px';
            n++;
            const root=m.board.shadowRoot,fig=root.querySelector('.sf-reading');
            const box=fig.getBoundingClientRect();
            const fail=part=>problems.push([lens,form,width,part]);
            if(fig.dataset.lens!==lens||fig.dataset.form!==form)fail('unexpected form');
            if(host.scrollWidth>width+1||fig.scrollWidth>fig.clientWidth+1)fail('width');
            for(const el of fig.querySelectorAll('[data-record],time,.rd-rail,[data-slot],[data-shared],svg,figcaption')){
              const b=el.getBoundingClientRect();
              if(!b.width&&!b.height)continue;
              if(b.top<box.top-1||b.bottom>box.bottom+1||b.right>box.right+1||b.left<box.left-1)fail('outside '+el.nodeName);
              if(el.closest('.rd-axis')&&el.tagName==='TIME'){
                const text=document.createRange();
                text.selectNodeContents(el);
                if(text.getClientRects().length>1)fail('broken axis text');
              }
            }
            const ranges=[...fig.querySelectorAll('.rd-rail [data-shared]')];
            if(lens==='overlap'&&ranges.length!==2)fail('lost overlap');
            if(lens==='overlap'&&ranges.length===2){
              const a=ranges[0].getBoundingClientRect(),b=ranges[1].getBoundingClientRect();
              if(Math.abs(form==='overprint'?a.x-b.x:a.y-b.y)>.51)fail('misaligned timing');
            }
            const caption=fig.querySelector('figcaption').getBoundingClientRect();
            if([...fig.querySelectorAll('.rd-rail')].some(el=>el.getBoundingClientRect().bottom>caption.top))fail('caption collision');
          }
        }
      }
      m.destroy();
    }
    return {problems,n};
  },Object.keys(materials).map(materialPrompt));
  assert.deepEqual(result.problems,[]);
  assert.ok(result.n>=128);
});

test('a reply opens its editable source inside the existing catalog, then retains edits as a separate, undoable turn',async t=>{
  const {materials,materialPrompt}=await import('../demo/catalog/readings.mjs');
  const original={blocks:[{type:'text',id:'caption',text:'这是模型保留的说明。'}]};
  const {p,questions,submit,turns}=await joinedChat(t,[original]);
  await p.goto(chatUrl);
  await submit(materialPrompt('schedule'));
  const first=p.locator('#messages .turn').first();
  const prose=await first.locator('gen-board .text').elementHandle();
  assert.equal(questions.length,1);
  assert.equal(questions[0].reading,'source-v1');
  assert.equal(questions[0].search,true);
  assert.equal(await first.locator('[data-reading-controls]').count(),1);
  assert.equal(await first.locator('gen-board [data-kind=chart]').count(),0);
  await first.locator('button[data-lens=venue]').click();
  await first.locator('button[data-form=timetable]').click();
  assert.ok(await prose.evaluate(n=>n.isConnected));
  assert.equal((await turns())[0].readings[0].form,'timetable');
  assert.deepEqual((await turns())[0].page,original);
  await submit(materials.schedule.example);
  assert.equal((await turns()).length,2);
  assert.equal(questions.length,1);
  assert.equal((await turns())[1].reading,'apply');
  await p.click('.undo-local');
  assert.equal((await turns()).length,1);
  await first.getByRole('button',{name:'试改原文'}).click();
  const root=p.locator('#feature-dialog #read-schedule');
  await root.getByRole('button',{name:'本轮原文'}).waitFor();
  await root.locator('button[data-lens=rain]').click();
  await root.getByRole('button',{name:'应用到本轮画布'}).click();
  assert.equal(await first.locator('.sf-reading').getAttribute('data-form'),'proof');
  await first.getByRole('button',{name:'试改原文'}).click();
  await root.getByRole('textbox',{name:'本地追问或修改'}).fill(materials.schedule.example);
  await root.getByRole('button',{name:'在图上试'}).click();
  await root.getByRole('button',{name:'作为新一轮保留'}).click();
  assert.equal((await turns()).length,2);
  assert.equal(questions.length,1);
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await p.locator('.sf-reading').count(),2);
  await p.click('.undo-local');
  assert.equal(await first.locator('.sf-reading').getAttribute('data-lens'),'rain');
  await submit('请分析现在的天气。');
  assert.equal(questions.length,2);
  assert.equal(questions[1].reading,undefined);
});

test('showing the drawing first, inspecting the evidence and reopening a reference point stay inside the existing catalog',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.setViewportSize({width:367,height:868});
  await p.goto(chatUrl+'features/#read-passage/alt-rhythm-fans');
  const row=p.locator('#read-passage');
  const figure=row.locator('.sf-reading');
  assert.equal(await figure.getAttribute('data-form'),'fans');
  const count=await figure.locator('[data-leaf]').count();
  await row.getByRole('button',{name:'先看图'}).click();
  assert.equal(await figure.locator('figcaption strong').isVisible(),false);
  assert.equal(await figure.locator('.rd-fans p').first().isVisible(),false);
  assert.equal(await figure.locator('[data-leaf]').count(),count);
  await row.locator('[data-emphasis=longest]').click();
  assert.ok(await figure.locator('[data-record="3"]').getAttribute('data-hit')!==null);
  await row.getByRole('button',{name:'揭开答案'}).click();
  assert.ok(await figure.locator('figcaption strong').isVisible());
  assert.match(await figure.locator('figcaption strong').innerText(),/^第 4 句最长/);
  await row.locator('[data-reading-controls] summary').click();
  assert.deepEqual(await row.locator('[data-reading-controls] dt').allTextContents(),['原文','重点','依据','读图','构图']);
  assert.ok((await row.locator('[data-reading-controls] dd').nth(2).innerText()).trim());
  await row.locator('button[data-form=stamps]').click();
  assert.ok(await row.locator('[data-reading-controls] dl').isVisible());
  await row.locator('button[data-lens=echo]').click();
  await row.locator('button[data-form=scroll]').click();
  assert.equal(await row.locator('[data-occurrence]').count(),3);
  await row.locator('svg [data-rail="3"]').click();
  assert.match(await figure.locator('output').innerText(),/出现 2 次/);
  await row.getByRole('button',{name:'先看图'}).click();
  assert.equal(await figure.locator('output').innerText(),'');
  assert.ok(await row.evaluate(r=>r.scrollWidth<=r.clientWidth+1));
  await p.goto(chatUrl+'features/#read-directions/around-rose');
  const reference=p.locator('#read-directions');
  await reference.locator('button[data-anchor="书店"]').click();
  assert.ok(p.url().endsWith('/around-rose-p1'),p.url());
  await p.reload();
  assert.equal(await reference.locator('button[data-anchor="书店"]').getAttribute('aria-pressed'),'true');
  assert.equal(await reference.locator('.sf-reading [data-record]').count(),2);
  await reference.locator('.sf-reading [data-record="0"]').press('Space');
  assert.match(await reference.locator('.sf-reading output').innerText(),/书店在广场东侧。[\s\S]+广场在书店西侧/);
  await reference.locator('button[data-form=signs]').click();
  assert.equal(await reference.locator('.sf-reading output').innerText(),'');
  assert.equal(questions.length,0);
});

test('an explicitly requested draft travels from the catalog to chat without claiming to be supplied evidence',async t=>{
  const {creativePrompts}=await import('../demo/catalog/readings.mjs');
  const draft={type:'reading',id:'draft',subject:'passage',lens:'echo',motif:'灯',origin:'draft',
    items:['巷子里有灯。','晚风微凉。','我推开了门。','家里的灯刚好亮起。'].map(text=>({text}))};
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[draft]}]);
  await p.goto(chatUrl+'features/#read-passage');
  const section=p.locator('#read-passage');
  await section.getByRole('button',{name:'让 AI 写一段'}).click();
  await p.waitForSelector('#input');
  assert.equal(await p.inputValue('#input'),creativePrompts['read-passage'].text);
  assert.equal(questions.length,0);
  assert.match(await p.locator('#local-mode').innerText(),/逐句创作/);
  await p.click('#send');
  await p.waitForSelector('.turn .message-actions');
  assert.equal(questions.length,1);
  assert.equal(questions[0].reading,'passage-v1');
  assert.equal(questions[0].search,true);
  const first=p.locator('.turn').first();
  assert.match(await first.locator('.byline').innerText(),/AI 拟稿/);
  const figure=p.locator('.turn .sf-reading').last();
  assert.match(await figure.locator('figcaption').innerText(),/创作草稿/);
  assert.equal(await figure.locator('[data-record]').count(),4);
  await submit('把第二句改为「远处的灯也亮了。」');
  assert.equal(questions.length,1);
  assert.equal((await turns()).at(-1).page.blocks[0].origin,'draft');
  assert.match(await figure.locator('figcaption').innerText(),/出现 3 次/);
});

test('an explicit writing request reserves empty places and keeps the first complete illustration still as the rest arrive',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<article style="width:760px"></article>');
  await p.addScriptTag({path:fileURLToPath(new URL('../dist/sayfig-chat.global.js',import.meta.url))});
  const {creativePrompts}=await import('../demo/catalog/readings.mjs');
  const result=await p.evaluate(question=>{
    const m=Sayfig.mountMessage(document.querySelector('article'),{previewQuestion:true,context:{question}});
    const board=m.board,root=board.shadowRoot;
    const stream=m.begin();
    const inspect=()=>[board.dataset.preview,board.dataset.expectedLines,board.dataset.lines,
      root.querySelectorAll('.sf-reading [data-record]').length,root.querySelectorAll('.rd-writing i').length,!!root.querySelector('figcaption strong')];
    const out=[inspect()];
    const prefix='{"blocks":[{"type":"reading","subject":"passage","lens":"echo","motif":"灯","origin":"draft","items":[{"text":"灯，亮起来了。"';
    stream.write(prefix);stream.flush();out.push(inspect());
    const ghostWidth=root.querySelector('.rd-writing i').getBoundingClientRect().width;
    stream.write('}');stream.flush();out.push(inspect());
    const first=root.querySelector('[data-record="0"]');
    const sizes=[ghostWidth,first.getBoundingClientRect().width];
    for(const line of ['小巷很窄。','脚步声远了。','家里的灯还亮着。']){
      stream.write(','+JSON.stringify({text:line}));stream.flush();
      sizes.push(first.getBoundingClientRect().width);
    }
    stream.write(']}]}');stream.finish();out.push(inspect());
    sizes.push(first.getBoundingClientRect().width);
    const same=first===root.querySelector('[data-record="0"]');
    m.destroy();
    const retry=Sayfig.mountMessage(document.querySelector('article'),{previewQuestion:true,context:{question}});
    const s=retry.begin();
    s.write(prefix+'}');s.flush();
    s.retry();
    const n=retry.board.shadowRoot.querySelectorAll('.rd-writing i').length;
    s.cancel();
    const end=[retry.board.dataset.expectedLines,retry.board.shadowRoot.querySelector('.rd-writing')];
    retry.destroy();
    return {out,sizes,same,n,end};
  },creativePrompts['read-passage'].text);
  assert.deepEqual(result.out,[
    ['writing','4',undefined,0,4,false],['writing','4',undefined,0,4,false],
    ['response','4','1',1,0,false],[undefined,undefined,undefined,4,0,true]
  ]);
  assert.ok(result.same&&Math.max(...result.sizes)-Math.min(...result.sizes)<1,JSON.stringify(result));
  assert.equal(result.n,4);
  assert.deepEqual(result.end,[undefined,null]);
});

test('a paired reading links only corresponding source rows, streams together, exports both and sends no requests',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.setViewportSize({width:1360,height:1050});
  await p.goto(chatUrl+'features/#read-passage/echo-panels-pair');
  const row=p.locator('#read-passage');
  const figure=row.locator('.sf-reading');
  const left=figure.first(),right=figure.nth(1);
  const forms=()=>figure.evaluateAll(rows=>rows.map(el=>el.dataset.form));
  const button=name=>row.getByRole('button',{name,exact:true});
  await right.waitFor();
  await p.evaluate(()=>document.fonts.ready);
  assert.deepEqual(await forms(),['panels','fans']);
  const heights=await figure.evaluateAll(rows=>rows.map(el=>[...el.querySelectorAll('[data-record]')].map(x=>x.getBoundingClientRect().y)));
  assert.equal(heights[0].length,3);
  assert.ok(heights[0].every((y,i)=>Math.abs(heights[1][i]-y)<1),JSON.stringify(heights));
  const leaves=()=>right.locator('[data-record="1"] [data-leaf]').count();
  const edit=row.getByRole('textbox',{name:'本地追问或修改'});
  assert.equal(await leaves(),3);
  await button('在图上试').click();
  assert.deepEqual(await forms(),['panels','fans']);
  assert.equal(await leaves(),7);
  assert.equal(await left.locator('[data-word-mark]').count(),3);
  assert.equal(await left.locator('[data-record="1"] [data-scene]').getAttribute('data-scene'),'rain');
  await edit.fill('把第二句改为「她沿着湿漉漉的石板路慢慢地往前走，直到远处那盏小小的灯也渐渐亮了起来。」');
  await button('在图上试').click();
  assert.deepEqual(await forms(),['panels','stamps']);
  assert.equal(await left.locator('[data-record="1"] [data-scene]').getAttribute('data-scene'),'lane');
  assert.equal(await right.locator('[data-record="1"] [data-print]').count(),33);
  const stamps=await figure.evaluateAll(rows=>rows.map(el=>[...el.querySelectorAll('[data-record]')].map(x=>x.getBoundingClientRect().y)));
  assert.ok(stamps[0].every((y,i)=>Math.abs(stamps[1][i]-y)<1),JSON.stringify(stamps));
  await button('撤销').click();
  assert.deepEqual(await forms(),['panels','fans']);
  assert.equal(await leaves(),7);
  await button('撤销').click();
  assert.equal(await leaves(),3);
  await left.locator('[data-record="1"]').press('Enter');
  for(const el of [left,right])assert.match(await el.locator('output').innerText(),/雨停了/);
  await right.locator('[data-record="1"]').press('Escape');
  assert.equal(await left.locator('output').innerText(),'');
  await button('先看图').click();
  assert.equal(await figure.locator('figcaption strong:visible').count(),0);
  await button('揭开答案').click();
  await button('同题换画法').click();
  assert.ok(p.url().endsWith('/echo-panels-forms'),p.url());
  assert.deepEqual(await forms(),['panels','scroll']);
  await right.locator('svg [data-rail="2"]').click();
  assert.match(await left.locator('output').innerText(),/回头看/);
  await button('设为主图').click();
  assert.deepEqual(await forms(),['scroll','panels']);
  await button('逐行播放').click();
  assert.equal(await button('下载双图').isDisabled(),true);
  const counts=await figure.evaluateAll(rows=>rows.map(r=>r.querySelectorAll('[data-record]').length));
  assert.ok(counts[0]>0&&counts[0]===counts[1]);
  await button('停止播放').click();
  assert.deepEqual(await forms(),['scroll','panels']);
  assert.equal(await figure.locator('[data-record]').count(),6);
  const download=p.waitForEvent('download');
  await button('下载双图').click();
  const file=await download;
  assert.equal(file.suggestedFilename(),'sayfig-passage-pair.png');
  const bytes=await readFile(await file.path());
  assert.equal(bytes.readUInt32BE(16),1230);
  assert.ok(bytes.readUInt32BE(20)>1000);
  await row.getByText('查看或替换原文',{exact:true}).click();
  await row.getByRole('textbox',{name:'原文内容'}).fill('她走进夜色。灯在巷口晃了晃。她又回过头。');
  await button('按原文重画').click();
  assert.deepEqual(await forms(),['scroll','panels']);
  for(const el of [left,right])assert.match(await el.locator('figcaption strong').innerText(),/见第 2 句/);
  assert.ok(!p.url().includes(encodeURIComponent('夜色')));
  await button('撤销').click();
  await button('换个重点').click();
  await p.setViewportSize({width:353,height:869});
  assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await button('收起对照').click();
  assert.equal(await figure.count(),1);
  await p.goto(chatUrl+'features/#read-directions/around-rose-p1-pair');
  const both=p.locator('#read-directions .sf-reading');
  await both.nth(1).locator('[data-record="0"]').click();
  assert.match(await both.first().locator('output').innerText(),/方位反转|方向反转/);
  await both.nth(1).locator('[data-record="2"]').click();
  assert.equal(await both.first().locator('output').innerText(),'');
  assert.ok((await both.nth(1).locator('output').innerText()).includes('河岸'));
  assert.equal(questions.length,0);
});

test('overlap marks preserve time, compact axis labels and simultaneous absence and uncertainty on seven widths',async t=>{
  const {p}=await joinedChat(t);
  await p.emulateMedia({colorScheme:'dark'});
  await p.goto(chatUrl+'features/#read-schedule/check-venue-overprint-forms');
  const section=p.locator('#read-schedule');
  await section.locator('.sf-reading').nth(1).waitFor();
  await p.evaluate(()=>document.fonts.ready);
  const metrics=await p.evaluate(()=>{
    const holder=document.createElement('div');
    holder.style='position:absolute;inset:0 auto auto 0;--offset:114px';
    const board=document.createElement('gen-board');
    document.body.append(holder);
    holder.append(board);
    board.setAttribute('data-first-look','');
    const rect=el=>el.getBoundingClientRect();
    const render=block=>{
      board.update({blocks:[block]},{final:true});
      return board.shadowRoot.querySelector('.sf-reading');
    };
    let verified=0,marked=0,options=0;
    for(const width of [276,320,382,534,590,772,878]){
      holder.style.width=width+'px';
      for(const form of ['overprint','timetable'])for(const mins of [0,1,3,5,15,30]){
        const start=mins?'08:'+String(60-mins).padStart(2,'0'):'09:00';
        const texts=['早读 08:00–09:00 在大厅，雨天移到小厅。','签售 '+start+'–10:00 在小厅，雨天照常。','观影 19:00–21:00 在小厅，雨天取消。'];
        const fig=render({type:'reading',subject:'schedule',lens:'venue',form,items:texts.map(text=>({text}))});
        const trace=width+' / '+form+' / '+mins;
        const vet=(ok,issue)=>{if(!ok)throw Error(trace+' '+issue)};
        const horizontal=form==='overprint',pos=horizontal?'left':'top',size=horizontal?'width':'height';
        const rails=Array.from(fig.querySelectorAll('.rd-rail'));
        const axis=rect(fig.querySelector('.rd-axis'));
        const times=[...fig.querySelectorAll('.rd-axis time')].map(rect).filter(t=>t.width>0);
        vet(times.length>=2&&times.every(t=>t.left>axis.left-1&&t.right<axis.right+1&&
          (!horizontal?t.right<rect(rails[0]).left:true)),'axis overlap');
        vet(times.slice(1).every((t,i)=>t[pos]>=times[i][pos]+times[i][size]-1),'tick overlap');
        const stripes=Array.from(fig.querySelectorAll('[data-shared]'));
        const markers=Array.from(fig.querySelectorAll('[data-short]'));
        vet(stripes.length===(mins?2:0),'interval count');
        vet(fig.querySelector('h3').innerText.includes('下雨'),'wet venue title');
        if(!mins){vet(markers.length===0,'false positive');continue}
        vet(markers.length===0||markers.length===2,'mark count');
        for(const el of stripes){
          const stripe=rect(el),rail=rect(el.parentElement),cue=el.parentElement.querySelector('[data-short]');
          vet(Math.abs(stripe[size]-rail[size]*mins/780)<.1,'width');
          vet(Math.abs(stripe[pos]-rail[pos]-rail[size]*(60-mins)/780)<.1,'start');
          vet(stripe[size]>=3||cue,'small stripe without marker');
          if(cue){
            const c=rect(cue),style=getComputedStyle(cue);
            vet(c.width>=10&&c.height>=10&&style.visibility==='visible'&&style.opacity!=='0','cue invisible');
            vet(Math.abs(c[pos]+c[size]/2-stripe[pos]-stripe[size]/2)<1,'cue not centered');
          }
        }
        verified++;
        if(markers.length)marked++;
      }
      for(const form of ['matrix','doors']){
        const texts=['甲馆：没有投影，白板待确认。','乙馆：有白板和投影。','丙馆：有投影，没有白板。'];
        const fig=render({type:'reading',subject:'options',form,lens:'gaps',requirements:['投影','白板'],items:texts.map(text=>({text}))});
        const glyphs=Array.from(fig.querySelectorAll('[data-record="0"] .rd-status'));
        if(glyphs.map(x=>x.dataset.state).join()!=='absent,unknown'||!glyphs.every(x=>rect(x.querySelector('i')).width>10))
          throw Error(width+' / '+form+' masked the unknown condition');
        options++;
      }
    }
    holder.remove();
    return {verified,marked,options};
  });
  assert.deepEqual(metrics,{verified:70,marked:56,options:14});
  const contrast=await section.locator('[data-reading-controls] button[data-form]').first().evaluate(el=>{
    const l=color=>{
      const [r,g,b]=color.match(/\d+/g).map(x=>Number(x)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    };
    return (l(getComputedStyle(document.body).backgroundColor)+.05)/(l(getComputedStyle(el).color)+.05);
  });
  assert.ok(contrast>4.5,String(contrast));
});

test('catalog compares the same real drawings on small screens and pauses on closing chat without touching its draft',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl);
  await p.fill('#input','请保留这条草稿。');
  await p.click('header [data-catalog]');
  const catalog=p.locator('#feature-dialog');
  const source=catalog.locator('#map-network');
  await source.locator('summary').first().click();
  await source.getByRole('button',{name:'试读同类题'}).click();
  const quiz=catalog.locator('#evaluation');
  const pair=quiz.locator('.pair');
  await pair.waitFor();
  assert.equal(await quiz.locator('nav [aria-pressed=true]').textContent(),'看依赖');
  const {evaluations}=await import('../demo/catalog/evaluation-sets.mjs');
  for(const width of [320,1280]){
    await p.setViewportSize({width,height:912});
    for(const set of Object.values(evaluations)){
      await quiz.locator('[data-task='+set.task+']').click();
      await pair.locator('gen-board').nth(1).waitFor();
      const views=await pair.locator('gen-board').evaluateAll(boards=>boards.map(b=>{
        const r=b.shadowRoot;
        const img=r.querySelector('.sf-reading,.sf-structure')??r.querySelector('.block[data-edition]');
        const bb=img.getBoundingClientRect();
        return {width:bb.width,right:bb.right,form:img.dataset.form??img.dataset.edition??img.dataset.drawing,
          inert:b.inert,labels:r.querySelector('figcaption strong')?.getBoundingClientRect().height??0};
      }));
      assert.deepEqual(views.map(x=>x.form),set.forms);
      assert.ok(views.every(v=>v.width>160&&v.right<=width+1&&v.inert&&v.labels===0),JSON.stringify({width,views,task:set.task}));
      assert.equal(await quiz.locator('.frame').evaluate(n=>n.scrollWidth>n.clientWidth+1),false,set.task);
    }
  }
  await quiz.getByRole('button',{name:'开始试读'}).click();
  const current=await quiz.locator('[data-case]').getAttribute('data-case');
  await catalog.locator('.close-catalog').click();
  assert.equal(await p.inputValue('#input'),'请保留这条草稿。');
  await p.click('header [data-catalog]');
  await quiz.getByRole('button',{name:'继续试读'}).click();
  assert.equal(await quiz.locator('[data-case]').getAttribute('data-case'),current);
  await quiz.getByRole('button',{name:'看不出来'}).click();
  await quiz.getByRole('button',{name:'暂停'}).click();
  await quiz.getByRole('button',{name:'结束并查看记录'}).click();
  assert.match(await quiz.locator('h3').first().textContent(),/结束/);
  assert.equal(await quiz.locator('.review-line').count(),1);
  assert.equal(questions.length,0);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(x=>/evaluation/.test(x))),[]);
});

test('blind judgement, preference and a new confirmation are independently scored and only exported on request',async t=>{
  const {p,questions}=await joinedChat(t);
  const {evaluations:{options:set}}=await import('../demo/catalog/evaluation-sets.mjs');
  const {evaluate}=await import('sayfig');
  await p.goto(chatUrl+'features/#evaluation/options');
  const host=p.locator('#evaluation'),frame=host.locator('.frame');
  const action=name=>host.getByRole('button',{name,exact:true}).click();
  await action('开始试读');
  const order=[],orderPairs=[];
  let missed;
  for(let i=0;i<9;i++){
    const id=await frame.getAttribute('data-case');
    const item=set.items.find(x=>x.id===id);
    assert.ok(item);
    assert.ok(!order.includes(id));
    order.push(id);
    const kind=await frame.getAttribute('data-kind');
    if(kind==='compare'){
      const forms=await frame.locator('.sf-reading').evaluateAll(figs=>figs.map(f=>f.dataset.form));
      orderPairs.push(forms);
      for(const f of set.forms)assert.ok(!(await frame.innerText()).includes(set.labels[f]));
      assert.equal(await frame.locator('figcaption:visible').count(),0);
      await action('留白');
      await action(forms[0]==='doors'?'选甲':'选乙');
    }else{
      assert.equal(kind,i===8?'check':'read');
      assert.equal(await frame.locator('figcaption strong:visible').count(),0);
      assert.equal(await frame.locator('gen-board:not([inert])').count(),0);
      if(i===8){
        assert.equal(id,set.items[8].id);
        assert.equal(await frame.locator('.sf-reading').getAttribute('data-form'),'doors');
      }
      if(!missed&&await frame.locator('[data-form=matrix]').count()){
        missed=item;
        await action('看不出来');
      }else await action(item.answer);
    }
  }
  assert.deepEqual(orderPairs[0],orderPairs[1].reverse());
  assert.match(await frame.locator('h3').first().innerText(),/试用门廊剪纸/);
  assert.ok((await frame.locator('.revisit').innerText()).includes(missed.question));
  assert.deepEqual(await frame.locator('.revisit .sf-reading').evaluateAll(list=>list.map(f=>f.dataset.form)),['matrix','doors']);
  assert.equal(await frame.locator('.review-line').count(),6);
  await frame.locator('.review-line summary').first().click();
  await frame.locator('.review-line .pair .sf-reading').nth(1).waitFor();
  assert.deepEqual(await frame.locator('.review-line .pair .sf-reading').evaluateAll(list=>list.map(f=>f.dataset.form)),set.forms);
  assert.ok((await frame.locator('.review-line').first().innerText()).includes(set.items.find(i=>i.id===order[0]).proof));
  const file=p.waitForEvent('download');
  await action('导出记录');
  const data=JSON.parse(await readFile(await (await file).path(),'utf8'));
  assert.deepEqual(Object.keys(data),['session','report']);
  assert.deepEqual(JSON.parse(JSON.stringify(evaluate(set,data.session))),data.report);
  assert.equal(data.report.recommendation,'doors');
  assert.ok(data.report.rows.every(r=>r.match===(r.id!==missed.id)&&Number.isInteger(r.ms)));
  assert.deepEqual(data.report.votes.map(v=>v.reasons),[['space'],['space']]);
  assert.equal(questions.length,0);
  assert.deepEqual(await p.evaluate(()=>[Object.keys(sessionStorage),Object.keys(localStorage)]),[[],[]]);
  assert.equal(p.url(),chatUrl+'features/#evaluation/options');
  await action('用门廊剪纸核对条件');
  const preview=p.locator('#read-options .sf-reading').first();
  assert.equal(await preview.getAttribute('data-form'),'doors');
  assert.equal(await preview.getAttribute('data-lens'),'gaps');
  assert.equal(questions.length,0);
});

test('list comparisons link exact items across layouts, publish no provisional negatives, and export the complete pair',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl+'features/#read-lists/difference-arches-forms');
  const row=p.locator('#read-lists');
  const boards=row.locator('.sf-reading');
  const button=name=>row.getByRole('button',{name,exact:true});
  const left=boards.first(),right=boards.nth(1);
  await right.waitFor();
  assert.deepEqual(await boards.evaluateAll(rows=>rows.map(el=>el.dataset.form)),['arches','leaves']);
  await left.locator('[data-term="导出"]').press('Enter');
  for(const el of [left,right]){
    assert.match(await el.locator('output').innerText(),/旧版 · 第 3 项.*新版 · 未列出/);
    assert.deepEqual(await el.locator('output mark').allTextContents(),['导出']);
  }
  await right.locator('[data-term="搜索"]').click();
  for(const el of [left,right])assert.deepEqual(await el.locator('output mark').allTextContents(),['搜索','搜索']);
  await button('先看图').click();
  assert.equal(await boards.locator('output:visible,figcaption strong:visible').count(),0);
  assert.equal(await boards.locator('[data-membership=both]').count(),6);
  await button('揭开答案').click();
  await button('在图上试').click();
  assert.equal(await right.locator('[data-term="导出"] svg').count(),2);
  assert.equal(await left.locator('[data-zone=both] [data-term="导出"]').count(),1);
  await button('撤销').click();
  assert.equal(await right.locator('[data-term="导出"] svg').count(),1);
  await button('逐行播放').click();
  await right.locator('.rd-arriving [data-record]').first().waitFor();
  assert.equal(await boards.locator('[data-membership],figcaption strong').count(),0);
  await button('停止播放').click();
  assert.equal(await boards.locator('[data-membership=both]').count(),6);
  await button('逐行播放').click();
  await right.locator('[data-term="导出"]').waitFor();
  assert.equal(await boards.locator('[data-membership=both]').count(),6);
  const saving=p.waitForEvent('download');
  await button('下载双图').click();
  const download=await saving;
  const png=await readFile(await download.path());
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.ok(png.readUInt32BE(16)>1000&&png.readUInt32BE(20)>700);
  await p.setViewportSize({width:320,height:940});
  await row.getByRole('button',{name:/试读同类题/}).click();
  const quiz=p.locator('#evaluation');
  assert.equal(await quiz.locator('[data-task=lists]').getAttribute('aria-pressed'),'true');
  assert.equal(await quiz.locator('.frame').evaluate(r=>r.scrollWidth>r.clientWidth+1),false);
  assert.equal(questions.length,0);
});

test('chat recognizes both lists before sending and changes focus, edits, undoes and restores without regenerating prose',async t=>{
  const original={blocks:[{type:'text',id:'answer',text:'两版都保留了搜索。'}]};
  const {p,questions,submit,turns}=await joinedChat(t,[original]);
  await p.goto(chatUrl);
  const prompt=p.getByRole('button',{name:'对比两版功能',exact:true});
  await prompt.click();
  assert.match(await p.locator('#local-mode').textContent(),/按原文绘制.*看差异/);
  assert.equal(questions.length,0);
  await submit(await p.inputValue('#input'));
  assert.equal(questions[0].reading,'source-v1');
  const first=p.locator('#messages .turn').first(),last=p.locator('#messages .turn').last();
  const text=await first.locator('gen-board .text').elementHandle();
  assert.equal(await first.locator('.sf-reading').getAttribute('data-form'),'arches');
  await first.locator('[data-lens=intersection][type=button]').click();
  assert.equal(await first.locator('.sf-reading').getAttribute('data-form'),'leaves');
  await first.locator('button[data-form=arches]').click();
  assert.ok(await text.evaluate(node=>node.isConnected));
  assert.deepEqual((await turns())[0].page,original);
  await submit('把「导出」加入新版');
  assert.equal((await turns())[1].reading,'apply');
  assert.equal(await last.locator('[data-zone=both] [data-term="导出"]').count(),1);
  assert.equal(await first.locator('[data-zone=first] [data-term="导出"]').count(),1);
  await submit('只看新版独有的功能');
  assert.equal((await turns())[2].reading,'inspect');
  assert.equal(await last.locator('.sf-reading').getAttribute('data-lens'),'secondOnly');
  await last.locator('.undo-local').click();
  assert.equal((await turns()).length,2);
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await last.locator('[data-zone=both] [data-term="导出"]').count(),1);
  await p.click('.undo-local');
  await first.getByRole('button',{name:'试改原文'}).click();
  const group=p.locator('#feature-dialog #read-lists');
  await group.getByRole('button',{name:'本轮原文'}).waitFor();
  assert.equal(await group.locator('.sf-reading').getAttribute('data-lens'),'intersection');
  assert.equal(questions.length,1);
  await p.locator('#feature-dialog .close-catalog').click();
  await submit('早班：小明、阿杰。晚班：阿杰、小丹。两份名单有哪些不同？');
  assert.equal(questions.length,2);
  assert.equal(questions[1].reading,'source-v1');
  assert.deepEqual(await last.locator('[data-zone=both] [data-record] b').allTextContents(),['阿杰']);
  assert.equal(await last.locator('[data-term="导出"]').count(),0);
});

test('a rechecked reading recommendation previews the chosen drawing on the reader’s own lists before explicit application',async t=>{
  const {p,questions,submit}=await joinedChat(t,[{blocks:[{type:'text',text:'名册对照。'}]}]);
  const {evaluations:{lists:set}}=await import('../demo/catalog/evaluation-sets.mjs');
  await p.goto(chatUrl);
  await submit('北馆：剪纸、木版画。南馆：拼贴、剪纸。两份清单有哪些不同？');
  const turn=p.locator('#messages .turn').first();
  const dialog=p.locator('#feature-dialog'),row=dialog.locator('#read-lists'),trial=dialog.locator('#evaluation');
  const frame=trial.locator('.frame');
  const action=name=>trial.getByRole('button',{name,exact:true}).click();
  assert.equal(await turn.locator('.sf-reading').getAttribute('data-form'),'arches');
  await turn.getByRole('button',{name:'试改原文'}).click();
  await row.getByRole('button',{name:/试读同类题/}).click();
  await action('开始试读');
  for(let i=0;i<9;i++){
    const id=await frame.getAttribute('data-case');
    if(await frame.getAttribute('data-kind')==='compare'){
      const left=await frame.locator('.sf-reading').first().getAttribute('data-form');
      await action(left==='leaves'?'选甲':'选乙');
    }else await action(set.items.find(item=>item.id===id).answer);
  }
  await action('用对生叶谱对照清单');
  assert.equal(await row.locator('[data-term="剪纸"] svg').count(),2);
  assert.equal(await row.locator('[data-term="导出"]').count(),0);
  assert.equal(await turn.locator('.sf-reading').getAttribute('data-form'),'arches');
  await row.getByRole('button',{name:'应用到本轮画布'}).click();
  assert.equal(await turn.locator('.sf-reading').getAttribute('data-form'),'leaves');
  assert.equal(await turn.locator('[data-term="木版画"] svg').count(),1);
  assert.equal(questions.length,1);
});

test('task recognition asks about bare records before sending and keeps one question across drawings and edits',async t=>{
  const {meeting,materials}=await import('../demo/catalog/readings.mjs');
  const {p,questions,turns,submit}=await joinedChat(t,[{blocks:[{type:'text',text:'请核对会议室排期。'}]}]);
  await p.goto(chatUrl);
  const input=p.locator('#input'),focus=p.locator('#draft-focus');
  for(const [subject,n] of [['lists',2],['directions',2],['revisions',2],['voices',2],['schedule',3]]){
    await input.fill(materials[subject].text);
    assert.equal(await focus.locator('button').count(),n,subject);
  }
  await input.fill(meeting.text);
  await p.click('#send');
  assert.equal(await p.locator('#local-notice').isVisible(),true);
  assert.equal(questions.length,0);
  await focus.getByRole('button',{name:/同时使用同一场地/}).click();
  assert.equal(await p.locator('#local-notice').isVisible(),false);
  assert.equal(questions.length,0);
  assert.ok((await input.inputValue()).startsWith(meeting.text));
  assert.match(await p.locator('#local-mode').innerText(),/按原文绘制.*共用场地/);
  await p.click('#local-mode');
  assert.match(await focus.innerText(),/时间必须有交集/);
  await p.click('#send');
  const row=p.locator('.turn').first(),figure=row.locator('.sf-reading');
  await row.locator('.message-actions').waitFor();
  assert.equal(questions.length,1);
  assert.equal(questions[0].reading,'source-v1');
  assert.equal(await figure.getAttribute('data-lens'),'venue');
  assert.match(await figure.innerText(),/09:45–10:00/);
  assert.deepEqual(await figure.locator('[data-hit]').evaluateAll(rows=>rows.map(n=>n.dataset.record)),['0','2']);
  const prose=await row.locator('.text').first().elementHandle();
  await row.locator('button[data-form=timetable]').click();
  assert.equal(await figure.getAttribute('data-lens'),'venue');
  assert.equal(await figure.locator('[data-shared]').count(),2);
  assert.equal(await prose.evaluate(n=>n.isConnected),true);
  await input.fill('哪些活动时间重叠？');
  assert.match(await p.locator('#local-mode').innerText(),/时间重叠/);
  await submit(meeting.example);
  assert.equal(questions.length,1);
  assert.equal((await turns()).length,2);
  assert.equal(await p.locator('.turn:last-child [data-shared]').count(),0);
  await p.click('.undo-local');
  assert.equal(await figure.getAttribute('data-form'),'timetable');
  await input.fill('1月 10 个，2月 20 个，3月 32 个。哪个月增长率最高？');
  await focus.locator('summary').click();
  assert.match(await focus.innerText(),/增长率.+[\s\S]*上期/);
  assert.equal(questions.length,1);
});

test('task recognition keeps the same sources visible on mobile, including saved form identifiers',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.setViewportSize({width:360,height:860});
  const section=p.locator('#read-schedule'),fig=section.locator('.sf-reading');
  await p.goto(chatUrl+'features/#read-schedule');
  await fig.first().waitFor();
  assert.match(await fig.first().innerText(),/松厅.*15 分钟/);
  await p.goto(chatUrl+'features/#read-schedule/meeting-venue-overprint-pair');
  await fig.nth(1).waitFor();
  assert.deepEqual(await fig.evaluateAll(els=>els.map(n=>[n.dataset.lens,n.querySelectorAll('[data-hit]').length])),[['venue',2],['overlap',3]]);
  await section.getByText('查看或替换原文',{exact:true}).click();
  await section.getByRole('textbox',{name:'原文内容'}).fill('评审 09:00–10:00。\n复盘 09:15–09:45。');
  await section.getByRole('button',{name:'按原文重画'}).click();
  assert.equal(await fig.count(),1);
  assert.equal(await fig.first().getAttribute('data-lens'),'source');
  assert.match(await section.locator('.message').innerText(),/缺少核对「共用场地」的依据/);
  assert.match(await fig.first().innerText(),/复盘/);
  for(const form of ['arcade','proof']){
    await p.goto(chatUrl+'features/#read-schedule/rain-'+form+'-cancel');
    await section.locator('.sf-reading[data-form='+form+']').waitFor();
    const panel=fig.first();
    assert.equal(await panel.locator('.rd-arch,.rd-token,svg').count(),0);
    assert.equal(await panel.locator('[data-hit]').count(),1);
    assert.equal(await panel.locator('[data-hit]').getAttribute('data-record'),'2');
    await panel.locator('[data-record="1"]').hover();
    assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&
      [...el.querySelectorAll('.rd-original b')].every(b=>b.getBoundingClientRect().height<32)),true);
    assert.match(await panel.innerText(),/诗歌朗读取消/);
    await panel.locator('[data-record="1"]').click();
    assert.match(await panel.locator('output').innerText(),/版画课.*雨天照常/);
  }
  assert.equal(questions.length,0);
});

test('task recognition holds back an ungrounded model diagram, keeping its prose and the untouched transcript',async t=>{
  const {materials}=await import('../demo/catalog/readings.mjs');
  const {block}=understand({question:materials.schedule.text+'\n哪些活动时间重叠？'});
  const raw={blocks:[block,{type:'text',text:'还要知道到场人数。'}]};
  const {p,questions,turns,submit}=await joinedChat(t,[raw]);
  await p.goto(chatUrl);
  const q=materials.schedule.text+'\n长廊能容纳这么多人吗？';
  await p.fill('#input',q);
  assert.match(await p.locator('#draft-focus').innerText(),/人数/);
  await submit(q);
  assert.equal(questions.length,1);
  assert.equal(await p.locator('#messages .sf-reading').count(),0);
  assert.match(await p.locator('#messages .text').innerText(),/到场人数/);
  assert.deepEqual((await turns())[0].page,raw);
});

test('channel counts and rates can be refocused and edited inside a chat without changing the provider message',async t=>{
  const reply={blocks:[{id:'prose',type:'text',text:'请根据目标选择比较口径。'}]};
  const {p,questions,submit,turns}=await joinedChat(t,[reply]);
  await p.goto(chatUrl);
  await p.getByRole('button',{name:'比较渠道转化',exact:true}).click();
  assert.match(await p.locator('#local-mode').textContent(),/按原文绘制.*两项对照/);
  assert.equal(questions.length,0);
  await submit(await p.inputValue('#input'));
  assert.equal(questions[0].reading,'source-v1');
  const first=p.locator('#messages .turn').first(),last=p.locator('#messages .turn').last();
  const fig=first.locator('.sf-reading');
  const prose=await first.locator('gen-board .text').elementHandle();
  assert.equal(await fig.getAttribute('data-form'),'spread');
  const original=await fig.locator('figcaption strong').innerText();
  assert.match(original,/渠道甲.*60 人.*渠道乙.*10%/);
  await first.locator('button[data-form=stems]').click();
  assert.equal(await fig.getAttribute('data-form'),'stems');
  assert.equal(await fig.locator('figcaption strong').innerText(),original);
  await first.locator('button[data-lens=rate]').click();
  assert.equal(await fig.locator('[data-hit]').getAttribute('data-record'),'1');
  const lowest=first.locator('button[data-rank=lowest]');
  await lowest.press('Enter');
  assert.ok(await lowest.evaluate(el=>el.getRootNode().activeElement===el));
  assert.equal(await fig.locator('[data-hit]').getAttribute('data-record'),'0');
  await first.locator('button[data-form=stems]').click();
  assert.match(await fig.locator('figcaption strong').innerText(),/甲.*最低/);
  await first.locator('button[data-rank=highest]').click();
  await fig.locator('[data-record="1"]').press('Enter');
  assert.match(await fig.locator('output').innerText(),/20 ÷ 200 = 10%/);
  assert.ok(await prose.evaluate(n=>n.isConnected&&n.innerText.includes('比较口径')));
  assert.deepEqual((await turns())[0].page,reply);
  await submit('把渠道乙的访问人数改为400人');
  assert.equal((await turns()).at(-1).reading,'apply');
  assert.equal(await last.locator('[data-hit]').getAttribute('data-record'),'0');
  assert.equal(await last.locator('[data-record="1"] .rd-measure b').innerText(),'5%');
  assert.equal(await fig.locator('[data-record="1"] .rd-measure b').innerText(),'10%');
  await submit('只看下单人数');
  assert.equal((await turns()).at(-1).reading,'inspect');
  assert.equal(await last.locator('.sf-reading').getAttribute('data-lens'),'count');
  await last.locator('.undo-local').click();
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await last.locator('.sf-reading').getAttribute('data-lens'),'rate');
  await last.getByRole('button',{name:'试改原文'}).click();
  const group=p.locator('#feature-dialog #read-rates');
  await group.getByRole('button',{name:'本轮原文'}).waitFor();
  assert.equal(await group.locator('[data-record="1"] .rd-measure b').innerText(),'5%');
  assert.equal(questions.length,1);
});

test('rate drawings compare the same observations, hide answers during playback and connect to a blind reading',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl+'features/#read-rates/countrate-spread-forms');
  const row=p.locator('#read-rates'),boards=row.locator('.sf-reading');
  const button=name=>row.getByRole('button',{name,exact:true});
  const left=boards.first(),right=boards.nth(1);
  await right.waitFor();
  assert.deepEqual(await boards.evaluateAll(nodes=>nodes.map(n=>n.dataset.form)),['spread','stems']);
  const read=()=>boards.locator('figcaption strong').allTextContents();
  const [a,b]=await read();
  assert.equal(a,b);
  assert.match(a,/渠道乙.*10%/);
  await right.locator('[data-record="1"]').press('Enter');
  for(const board of [left,right])assert.match(await board.locator('output').innerText(),/20 ÷ 200 = 10%/);
  await button('先看图').click();
  assert.equal(await boards.locator('figcaption strong:visible,.rd-measure b:visible').count(),0);
  assert.equal(await boards.locator('[data-mark]:visible').count(),8);
  await button('揭开答案').click();
  await button('在图上试').click();
  assert.ok((await read()).every(s=>s.includes('甲的转化率最高')));
  await button('撤销').click();
  assert.deepEqual(await read(),[a,b]);
  await button('逐行播放').click();
  await left.locator('[data-record]').first().waitFor();
  assert.equal(await boards.locator('[data-leader],figcaption strong').count(),0);
  await button('停止播放').click();
  assert.deepEqual(await read(),[a,b]);
  await row.locator('summary').filter({hasText:'查看或替换原文'}).click();
  const input=row.getByRole('textbox',{name:'原文内容'});
  const original=await input.inputValue();
  await input.fill(original.replace('200 人访问，',''));
  await button('按原文重画').click();
  assert.match(await row.locator('.message').innerText(),/渠道乙.*访问人数/);
  await input.fill('本月'+original.replace('渠道乙','上月渠道乙'));
  await button('按原文重画').click();
  assert.match(await row.locator('.message').innerText(),/时期/);
  assert.equal(await boards.first().isVisible(),false);
  await input.fill(original);
  await button('按原文重画').click();
  assert.deepEqual(await read(),[a,b]);
  await button('活动到场率').click();
  assert.match(await left.locator('figcaption strong').innerText(),/上午场.*90 人.*下午场.*80%/);
  await button('在图上试').click();
  assert.match(await left.locator('figcaption strong').innerText(),/晚场.*70%/);
  await p.setViewportSize({width:320,height:940});
  await row.getByRole('button',{name:'试读同类题'}).click();
  const trial=p.locator('#evaluation');
  assert.equal(await trial.locator('[data-task=rates]').getAttribute('aria-pressed'),'true');
  assert.equal(await trial.locator('.frame .rd-measure b:visible').count(),0);
  assert.equal(await trial.locator('.frame [data-mark]:visible').count(),12);
  assert.equal(await trial.locator('.frame').evaluate(n=>n.clientWidth<n.scrollWidth-1),false);
  assert.equal(questions.length,0);
});

test('two source drawings link the same original, preserve amended statements and allow a blind retry on mobile',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl+'features/#read-sources/agreement-register-forms');
  const group=p.locator('#read-sources'),figures=group.locator('.sf-reading');
  const button=name=>group.getByRole('button',{name,exact:true});
  const left=figures.first(),right=figures.nth(1);
  await right.waitFor();
  assert.deepEqual(await figures.evaluateAll(all=>all.map(n=>n.dataset.form)),['register','clippings']);
  assert.equal(await left.locator('.rd-register [data-record] i').count(),3);
  assert.equal(await right.locator('.rd-clippings section').count(),2);
  const read=()=>figures.locator('figcaption strong').allTextContents();
  const before=await read();
  assert.equal(before[0],before[1]);
  assert.match(before[0],/2 种写法/);
  // The poster is second in the source ledger and last in the grouped layout.
  await right.locator('[data-record="1"]').press('Enter');
  for(const figure of [left,right]){
    assert.match(await figure.locator('output').innerText(),/海报.*周六/);
    assert.equal(await figure.locator('[data-record="1"]').getAttribute('aria-pressed'),'true');
  }
  await button('先看图').click();
  assert.equal(await figures.locator('figcaption strong:visible').count(),0);
  assert.equal(await figures.locator('[data-statement=open]:visible').count(),6);
  await button('揭开答案').click();
  await button('在图上试').click();
  for(const figure of [left,right]){
    assert.equal(await figure.locator('[data-statement=open]').count(),3);
    assert.equal(await figure.locator('[data-statement=withdrawn]').getAttribute('data-record'),'1');
    assert.match(await figure.locator('figcaption strong').innerText(),/都.*周五/);
  }
  await left.locator('[data-record="1"]').press('Enter');
  assert.deepEqual(await right.locator('.rd-clippings h4').allTextContents(),['周五']);
  assert.equal(await right.locator('.rd-amendments del').innerText(),'周六');
  assert.equal(await right.locator('.rd-amendments ins').innerText(),'周五');
  assert.equal(await left.locator('.rd-register-head [data-old]').innerText(),'周六');
  for(const figure of [left,right]){
    assert.match(await figure.locator('output').innerText(),/第 4 条更正/);
    assert.equal(await figure.locator('[data-record="3"][data-linked]').count(),1);
  }
  await button('撤销').click();
  assert.deepEqual(await read(),before);
  await button('逐行播放').click();
  await left.locator('[data-record]').first().waitFor();
  assert.equal(await figures.locator('[data-hit],figcaption strong').count(),0);
  await button('停止播放').click();
  await button('集合地点').click();
  assert.match(await left.locator('figcaption strong').innerText(),/2 种写法/);
  await button('在图上试').click();
  assert.match(await left.locator('figcaption strong').innerText(),/东门/);
  await p.setViewportSize({width:320,height:935});
  assert.ok(await figures.evaluateAll(all=>all.every(f=>f.scrollWidth<=f.clientWidth+1)));
  await group.getByRole('button',{name:'试读同类题'}).click();
  const study=p.locator('#evaluation');
  assert.equal(await study.locator('[data-task=sources]').getAttribute('aria-pressed'),'true');
  assert.equal(await study.locator('.frame [data-statement=open]:visible').count(),6);
  assert.ok(await study.locator('.frame').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  assert.equal(await study.locator('.frame figcaption strong:visible').count(),0);
  assert.equal(questions.length,0);
});

test('the same source conflict travels through chat, correction, local evidence, undo and history',async t=>{
  const reply={blocks:[{type:'text',text:'请向活动方核实开幕日期。'}]};
  const {p,questions,submit,turns}=await joinedChat(t,[reply]);
  await p.goto(chatUrl);
  await p.getByRole('button',{name:'核对不同来源',exact:true}).click();
  const sample=await p.inputValue('#input');
  assert.match(sample,/官网.*周五/);
  assert.match(await p.locator('#local-mode').innerText(),/按原文绘制.*各处写法/);
  await submit(sample);
  const first=p.locator('#messages .turn').first(),last=p.locator('#messages .turn').last();
  assert.equal(questions[0].reading,'source-v1');
  assert.match(await first.locator('figcaption strong').innerText(),/2 种写法/);
  const prose=await first.locator('gen-board .text').elementHandle();
  await first.locator('button[data-form=register]').click();
  await first.locator('button[data-lens=outlier]').click();
  assert.equal(await first.locator('[data-hit]').getAttribute('data-record'),'1');
  assert.ok(await prose.evaluate(n=>n.isConnected&&n.innerText.includes('核实开幕日期')));
  await submit('补充「海报更正：开幕日期从周六改为周五。」');
  assert.equal((await turns()).at(-1).reading,'apply');
  assert.match(await last.locator('figcaption strong').innerText(),/都.*周五/);
  assert.equal(await last.locator('[data-record]').count(),4);
  assert.equal(await first.locator('[data-record]').count(),3);
  await submit('哪些原记录已被更正？');
  assert.equal((await turns()).at(-1).reading,'inspect');
  assert.equal(await last.locator('[data-hit]').getAttribute('data-record'),'1');
  assert.equal(await last.locator('[data-record="1"]').getAttribute('data-statement'),'withdrawn');
  await last.locator('.undo-local').click();
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await last.locator('.sf-reading').getAttribute('data-lens'),'agreement');
  assert.equal(await last.locator('[data-record]').count(),4);
  assert.deepEqual((await turns())[0].page,reply);
  assert.equal(questions.length,1);
});

test('group comparison links exact names across forms and preserves live evidence, thresholds and downloads',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl+'features/#read-groups/exactly-seals-forms');
  const row=p.locator('#read-groups'),figures=row.locator('.sf-reading');
  const button=name=>row.getByRole('button',{name,exact:true});
  const left=figures.first(),right=figures.nth(1);
  const hits=fig=>fig.locator('[data-hit]').evaluateAll(all=>all.map(e=>e.dataset.term).sort());
  const pair=['导出','批注','离线阅读'].sort();
  await right.waitFor();
  assert.deepEqual(await figures.evaluateAll(all=>all.map(f=>f.dataset.form)),['seals','weave']);
  for(const fig of [left,right])assert.deepEqual(await hits(fig),pair);
  await left.locator('[data-term="导出"]').press('Enter');
  for(const fig of [left,right]){
    assert.deepEqual(await fig.locator('output mark').allTextContents(),['导出','导出']);
    assert.match(await fig.locator('output').innerText(),/网页端 · 第 3 项.*桌面端 · 第 3 项.*手机端 · 未列出/);
  }
  await button('先看图').click();
  assert.equal(await figures.locator('output:visible,figcaption strong:visible').count(),0);
  assert.ok(await left.locator('[data-hit]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).textDecorationLine==='none')));
  await button('揭开答案').click();
  await button('在图上试').click();
  for(const fig of [left,right])assert.deepEqual(await hits(fig),['批注','离线阅读']);
  await right.locator('[data-term="导出"]').click();
  assert.equal(await left.locator('output mark').count(),3);
  await button('撤销').click();
  await button('逐行播放').click();
  await right.locator('[data-knot]').first().waitFor();
  assert.equal(await figures.locator('[data-hit],figcaption strong').count(),0);
  await button('停止播放').click();
  assert.deepEqual(await hits(left),pair);
  await button('逐行播放').click();
  await right.locator('[data-term="导出"]').waitFor();
  assert.equal(await right.locator('[data-knot]').count(),15);
  await row.locator('button[data-degree="3"]').press('Enter');
  for(const fig of [left,right])assert.deepEqual(await hits(fig),['搜索','同步'].sort());
  await row.locator('button[data-lens=atLeast]').click();
  assert.equal(await row.locator('button[data-degree="3"]').getAttribute('aria-pressed'),'true');
  assert.equal(new URL(p.url()).hash,'#read-groups/atleast-seals-d3-forms');
  await row.locator('button[data-degree="2"]').click();
  assert.equal((await hits(right)).length,5);
  const saving=p.waitForEvent('download');
  await button('下载双图').click();
  const png=await readFile(await (await saving).path());
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.ok(png.readUInt32BE(16)>1000&&png.readUInt32BE(20)>700);
  await p.setViewportSize({width:320,height:930});
  await row.locator('details.groups summary').click();
  const pick=(name,label)=>row.locator('details.groups').getByRole('group',{name,exact:true}).getByRole('button',{name:label,exact:true}).click();
  await pick('网页端','选中');
  await pick('桌面端','选中');
  await button('仅这些组').click();
  assert.equal(new URL(p.url()).hash,'#read-groups/onlyin-weave-i12-forms');
  const conditions=fig=>fig.locator('[data-condition]:visible').allTextContents();
  for(const fig of [left,right]){
    assert.deepEqual(await hits(fig),['导出']);
    assert.deepEqual(await conditions(fig),['列出','列出','未列']);
  }
  await row.locator('details.groups summary').click();
  assert.equal(await button('仅这些组').getAttribute('aria-pressed'),'true');
  await button('对比差异').click();
  assert.equal(new URL(p.url()).hash,'#read-groups/pairdifference-weave-i12-forms');
  for(const fig of [left,right]){
    assert.deepEqual(await hits(fig),['批注','外链预览','离线阅读','快捷键'].sort());
    assert.equal(await fig.locator('[data-pair]:visible').count(),2);
    assert.deepEqual(await conditions(fig),[]);
  }
  await row.locator('details.groups summary').click();
  await pick('网页端','排除');
  await button('按条件查看').click();
  assert.equal(new URL(p.url()).hash,'#read-groups/except-weave-i2x1-forms');
  await p.reload();
  await right.waitFor();
  for(const fig of [left,right]){
    assert.deepEqual(await hits(fig),['离线阅读','快捷键'].sort());
    assert.deepEqual(await conditions(fig),['未列','列出','不限']);
  }
  assert.equal(await p.evaluate(()=>document.body.scrollWidth>innerWidth+1),false);
  await row.getByRole('button',{name:/试读同类题/}).click();
  const study=p.locator('#evaluation');
  for(const name of ['找交集','看差异','查归属','看包含']){
    await study.getByRole('button',{name,exact:true}).click();
    assert.equal(await study.locator('.frame figcaption strong:visible').count(),0);
    assert.equal(await study.locator('.frame .sf-reading').count(),2);
    assert.ok(await study.locator('.frame').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  }
  assert.equal(questions.length,0);
});

test('group comparison replaces an impossible enclosure after an edit and restores it on undo',async t=>{
  const {p,questions}=await joinedChat(t);
  await p.goto(chatUrl+'features/#read-groups/check-containment-nest-forms');
  const row=p.locator('#read-groups'),figures=row.locator('.sf-reading');
  const button=name=>row.getByRole('button',{name,exact:true});
  const left=figures.first(),right=figures.nth(1);
  await right.waitFor();
  const forms=()=>figures.evaluateAll(all=>all.map(f=>f.dataset.form));
  assert.deepEqual(await forms(),['nest','weave']);
  assert.equal(await left.locator('.rd-layer').count(),4);
  await left.locator('[data-term="检索"]').click();
  assert.equal(await right.locator('output mark').count(),3);
  await button('在图上试').click();
  assert.deepEqual(await forms(),['weave','seals']);
  assert.equal(await row.locator('[data-form=nest]').count(),0);
  await left.locator('[data-term="批注"]').press('Enter');
  assert.deepEqual(await right.locator('output mark').allTextContents(),['批注','批注','批注']);
  await button('撤销').click();
  assert.deepEqual(await forms(),['nest','weave']);
  await button('换个重点').click();
  assert.equal(await right.getAttribute('data-lens'),'partial');
  assert.equal(await left.getAttribute('data-lens'),'containment');
  await row.locator('details.groups summary').click();
  await row.locator('details.groups').getByRole('group',{name:'编辑版',exact:true}).getByRole('button',{name:'选中'}).click();
  await button('它包含谁').click();
  const reference=async f=>f.locator('[data-reference]:visible').allInnerTexts();
  const answers=async f=>f.locator('[data-included]:visible').allInnerTexts();
  assert.deepEqual(await reference(left),['编辑版']);
  assert.deepEqual(await answers(left),['基础版']);
  assert.deepEqual(await reference(right),['编辑版']);
  assert.deepEqual(await answers(right),['团队版']);
  assert.equal(new URL(p.url()).hash,'#read-groups/check-subsetof-nest-i2-pair');
  await p.reload();
  await right.waitFor();
  assert.deepEqual(await answers(left),['基础版']);
  assert.deepEqual(await answers(right),['团队版']);
  await button('同题换画法').click();
  assert.deepEqual(await forms(),['nest','weave']);
  assert.deepEqual(await answers(right),['基础版']);
  await row.locator('details.groups summary').click();
  await button('谁包含它').click();
  assert.deepEqual(await answers(left),['团队版']);
  assert.deepEqual(await answers(right),['团队版']);
  assert.equal(questions.length,0);
});

test('group comparison switches only the picture, edits by name and restores the local history in chat',async t=>{
  const reply={blocks:[{type:'text',text:'以你提供的三份清单为准。'}]};
  const {p,questions,submit,turns}=await joinedChat(t,[reply]);
  await p.goto(chatUrl);
  await p.getByRole('button',{name:'对比三端功能',exact:true}).click();
  const draft=await p.inputValue('#input');
  assert.match(draft,/恰好出现在两端/);
  await submit(draft);
  const first=p.locator('#messages .turn').first(),last=p.locator('#messages .turn').last();
  assert.equal(questions[0].reading,'source-v1');
  assert.equal(await first.locator('.sf-reading').getAttribute('data-form'),'seals');
  const text=await first.locator('gen-board .text').elementHandle();
  await first.locator('button[data-form=weave]').click();
  assert.ok(await text.evaluate(e=>e.isConnected&&e.innerText.includes('三份清单')));
  await first.locator('button[data-lens=atLeast]').click();
  assert.equal(await first.locator('[data-hit]').count(),5);
  await first.locator('button[data-lens=exactly]').click();
  await submit('把「导出」加入手机端');
  assert.equal((await turns()).at(-1).reading,'apply');
  assert.equal(await last.locator('[data-hit]').count(),2);
  assert.equal(await first.locator('[data-hit]').count(),3);
  await submit('哪些端列出了「导出」？');
  assert.equal((await turns()).at(-1).reading,'inspect');
  assert.match(await last.locator('figcaption strong').innerText(),/网页端、桌面端、手机端/);
  await last.locator('.undo-local').click();
  await p.reload();
  await p.locator('#saved button').first().click();
  assert.equal(await last.locator('.sf-reading').getAttribute('data-lens'),'exactly');
  assert.equal(await last.locator('[data-hit]').count(),2);
  assert.deepEqual((await turns())[0].page,reply);
  assert.equal(questions.length,1);
});

test('prose shows the written numbers, whole link targets and headings, and streams into the same DOM',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  await p.addScriptTag({path:'dist/sayfig-chat.global.js'});
  const text='## 看水星\n先读 [水星](https://zh.wikipedia.org/wiki/水星_(行星)) 。\n3. 找到 **西边**\n4. 等到日落\n- 带上 `星图`\n12. 记录';
  const result=await p.evaluate(text=>{
    const spec={blocks:[{type:'text',text},{type:'callout',tone:'tip',text}]};
    const [once,streamed]=['once','streamed'].map(id=>document.body.appendChild(Object.assign(document.createElement('gen-board'),{id})));
    once.update(spec,{final:true});
    const stream=streamed.begin(),json=JSON.stringify(spec);
    let marker=false;
    for(let i=0;i<json.length;i+=3){
      stream.write(json.slice(i,i+3));stream.flush();
      marker||=/#/.test(streamed.shadowRoot.querySelector('.gb').textContent);
    }
    stream.finish();once.flush();streamed.flush();
    const [a,b]=[once,streamed].map(board=>[...board.shadowRoot.querySelectorAll('.text,.callout')]);
    return {
      count:a.length,marker,html:a.map(e=>e.outerHTML),
      // The writing caret leaves an empty class attribute behind.
      streamed:b.map(e=>e.outerHTML.replaceAll(' class=""','')),
      headings:a.map(e=>e.querySelector('h4').textContent),
      href:a.map(e=>e.querySelector('a').href),
      // Numbers sit in the padding. The text must start at the same place in every numbered list.
      room:a.flatMap(e=>[...e.querySelectorAll('ol')].map(ol=>parseFloat(getComputedStyle(ol).paddingLeft)/parseFloat(getComputedStyle(ol).fontSize)))
    };
  },text);
  assert.equal(result.count,2);
  assert.deepEqual(result.streamed,result.html);
  assert.equal(result.marker,false);
  assert.deepEqual(result.headings,['看水星','看水星']);
  const href=new URL('https://zh.wikipedia.org/wiki/水星_(行星)').href;
  assert.deepEqual(result.href,[href,href]);
  assert.ok(result.room.length===4&&result.room.every(n=>Math.abs(n-1.9)<.01),String(result.room));
  // Markers are not in the DOM. The accessibility tree has the text the browser drew.
  const cdp=await p.context().newCDPSession(p);
  const {nodes}=await cdp.send('Accessibility.getFullAXTree');
  const markers=nodes.filter(n=>n.role?.value==='ListMarker').map(n=>n.name.value.trim());
  assert.deepEqual(markers,Array(4).fill(['3.','4.','•','12.']).flat());
});

test('a pinned scheme beats the system colours, yields to host variables and themes, and carries into PNG',async t=>{
  const p=await createTestPage({reducedMotion:'reduce'});
  t.after(()=>p.close());
  await p.addScriptTag({path:'dist/sayfig-chat.global.js'});
  const light='#1d1d1f #6e6e73 #86868b #ffffff #f5f5f7 #ececf0 #e0e0e5 #0071e3 #0066cc #1d1d1f #ffffff';
  const dark='#f5f5f7 #a1a1a6 #8e8e93 #000000 #1c1c1e #232326 #2c2c2e #0071e3 #2997ff #2c2c2e #f5f5f7';
  // Recorded before the attribute existed.
  const alpine='#102f35 #415e61 #597376 #ffffff #f0f6f5 #e4f1ef #dce9e6 #017768 #016759 #124d4a white';
  const read=(theme,scheme,fg='')=>p.evaluate(([theme,scheme,fg])=>{
    document.body.style.setProperty('--fg',fg);
    const board=document.createElement('gen-board');
    board.setAttribute('theme',theme);
    if(scheme)board.setAttribute('scheme',scheme);
    document.body.replaceChildren(board);
    const css=getComputedStyle(board);
    return ['fg','fg2','fg3','bg','tile','tile2','line','accent','link','ink','ink-fg'].map(k=>css.getPropertyValue('--gb-'+k)).join(' ')+' / '+css.colorScheme;
  },[theme,scheme,fg]);
  for(const [os,system] of [['dark',dark],['light',light]]){
    await p.emulateMedia({colorScheme:os});
    assert.equal(await read('classic'),system+' / normal');
    assert.equal(await read('classic','auto'),system+' / normal');
    for(const [scheme,pinned] of [['light',light],['dark',dark]]){
      assert.equal(await read('classic',scheme),pinned+' / '+scheme);
      assert.equal(await read('classic',scheme,'#ab12cd'),pinned.replace(/^\S+/,'#ab12cd')+' / '+scheme);
    }
    for(const scheme of [undefined,'light','dark'])assert.equal(await read('alpine',scheme),alpine+' / normal');
  }
  await p.emulateMedia({colorScheme:'dark'});
  const mounted=await p.evaluate(async()=>{
    const out={};
    for(const scheme of [undefined,'auto','light','dark']){
      document.body.replaceChildren();
      const message=Sayfig.mountMessage(document.body,{scheme,style:'original'});
      message.render({blocks:[{type:'stats',items:[{label:'最高',value:28}]}]});
      const image=await createImageBitmap(await message.toPNG({scale:1}));
      const canvas=new OffscreenCanvas(image.width,image.height),context=canvas.getContext('2d');
      context.drawImage(image,0,0);
      // Right half of the only tile, clear of the number and label.
      const [r,g,b]=context.getImageData(image.width-60,image.height>>1,1,1).data;
      const select=message.board.querySelector('span').shadowRoot.querySelector('select');
      out[scheme]=[message.board.getAttribute('scheme'),getComputedStyle(select).colorScheme,r,g,b].join(' ');
      message.destroy();
    }
    return out;
  });
  assert.deepEqual(mounted,{undefined:' normal 28 28 30',auto:' normal 28 28 30',light:'light light 245 245 247',dark:'dark dark 28 28 30'});
});
