// Compiled as a separate application with only the installed package in scope.
import {rateBlock,planReadingFollowUp,type RateInput,type ReadingPlan,type GroupInput,type GroupComparison} from 'sayfig';
import {mountMessage,sourceBlock,type SourceClaim,type ChatMessage,groupBlock,compareGroups,readingBlock,type GroupCondition} from 'sayfig/chat';
import type {GenBoard} from 'sayfig/element';

const input:RateInput={id:'channels',kind:'orders',lens:'countRate',rows:[
  {name:'渠道甲',base:1000,count:60},
  {name:'渠道乙',base:200,count:20},
  {name:'渠道丙',base:1600,count:80}
]};

function check(ok:unknown,label:string):asserts ok{
  if(!ok)throw new Error(label);
}
function metrics(p:ReadingPlan){
  return JSON.stringify([p.goal,p.rates,p.lines,p.selected,p.summary]);
}
export async function exercise(){
  const block=rateBlock(input);
  check(block,'typed input');
  const host=document.querySelector('article')!;
  const message:ChatMessage=mountMessage(host);
  const board:GenBoard=message.board;
  const root=board.shadowRoot!,registered=customElements.get('gen-board');
  check(registered&&board instanceof registered,'chat registered the element without a separate runtime import');
  const count=()=>root.querySelectorAll('[data-record]').length;
  const counts:number[]=[],stream=message.begin();
  stream.write('{"blocks":[{"type":"reading","subject":"rates","id":"channels","lens":"countRate","items":[');
  for(const [i,item] of block.items.entries()){
    const line=JSON.stringify(item);
    stream.write((i?',':'')+line.slice(0,-2));
    stream.flush();
    check(count()===i,'open row');
    stream.write(line.slice(-2));
    stream.flush();
    await new Promise(requestAnimationFrame);
    counts.push(count());
    check(count()===i+1,'closed row');
    check(!root.querySelector('figcaption strong,[data-leader],[data-hit]')&&!message.readings.length,'provisional winner');
  }
  stream.write(']}]}');
  stream.finish();
  const original=message.readings[0]!;
  check(original.rates?.leaders.count.join()==='2'&&original.rates.leaders.rate.join()==='1','committed leaders');
  const png:Record<string,string>={};
  async function capture(block:string,form:string){
    const file=await message.toPNG({block,width:820,scale:1});
    check(file.type==='image/png','PNG export');
    png[form]=await new Promise<string>((resolve,reject)=>{
      const r=new FileReader();
      r.onload=()=>resolve(String(r.result).split(',')[1]);
      r.onerror=()=>reject(r.error);
      r.readAsDataURL(file);
    });
  }
  for(const form of ['spread','stems'] as const){
    message.setView('channels',{reading:{form}});
    const current=message.readings[0]!;
    check(current.form===form&&metrics(current)===metrics(original),'form changed the answer');
    check(root.querySelectorAll('[data-leader]').length===2,'wrong number of marks');
    for(const mark of root.querySelectorAll<HTMLElement>('[data-mark]')){
      const cell=mark.closest<HTMLElement>('[data-metric]')!;
      const axis=form==='spread'?'width':'height';
      const expected=Number(cell.dataset.value)/Number(cell.dataset.limit);
      const size=mark.parentElement!.getBoundingClientRect()[axis];
      check(size>0&&Math.abs(mark.getBoundingClientRect()[axis]-expected*size)<1.1,'geometry '+form);
    }
    check(host.scrollWidth<=host.clientWidth+1,'horizontal overflow');
    await capture('channels',form);
  }
  message.setView('channels',{reading:{lens:'rate'}});
  check(message.readings[0]?.selected.join()==='1','refocus');
  const attempt=message.begin();
  attempt.write('{"blocks":[{"type":"text","text":"未完成');
  attempt.flush();
  attempt.cancel();
  check(count()===3&&message.readings[0]?.lens==='rate','rollback');
  const spans=()=>Array.from(root.querySelectorAll<HTMLElement>('[data-metric=count] [data-mark]'),
    el=>el.getBoundingClientRect().width);
  message.setView('channels',{reading:{lens:'countRate',form:'spread'}});
  const before=spans();
  check(before.length===3&&before.every(w=>w>0),'initial count bars');
  const edit=planReadingFollowUp(block,'把渠道乙的访问人数改为 500 人',{lens:'rate',form:'spread'});
  check(edit.action==='apply','edit');
  message.render(edit.spec);
  const next=message.readings[0]!;
  check(next.selected.join()==='0'&&next.rates?.rows[1].percent==='4%','dependent values');
  check(original.rates.rows[1].percent==='10%','input mutated');
  message.setView('channels',{reading:{lens:'countRate',form:'spread'}});
  check(JSON.stringify(before)===JSON.stringify(spans()),'editing the denominator changed count bars');
  const claims:SourceClaim[]=[
    {source:'官网',field:'开幕日期',value:'周五'},
    {source:'海报',field:'开幕日期',value:'周六'},
    {source:'邀请函',field:'开幕日期',value:'周五'}
  ];
  const notice=sourceBlock({id:'event',rows:claims,form:'register'});
  check(notice,'source input');
  message.render({blocks:[notice]});
  const sourceImages=['register','clippings'] as const;
  for(const form of sourceImages){
    message.setView('event',{reading:{form}});
    const p=message.readings[0]!;
    check(p.sources?.outlier===1&&p.form===form&&count()===3,'original conflict');
    await capture('event',form);
  }
  const correction=sourceBlock({id:'event',rows:[...claims,{...claims[1],replaces:'周六',value:'周五'}]});
  check(correction,'correction input');
  const fragment=JSON.stringify({blocks:[correction]});
  const pending=message.begin();
  pending.write(fragment.slice(0,-5));
  pending.flush();
  check(count()===3&&!root.querySelector('[data-statement=withdrawn],figcaption strong'),'premature correction');
  pending.write(fragment.slice(-5));
  pending.finish();
  const amended=message.readings[0]!.sources;
  check(amended?.status==='agree'&&amended.withdrawn.join()==='1','same-source correction');
  for(const form of sourceImages){
    message.setView('event',{reading:{form}});
    const figure=root.querySelector('.sf-reading');
    check(figure?.querySelectorAll('[data-statement=open]').length===3&&
      figure.querySelector('[data-statement=withdrawn]')?.getAttribute('data-record')==='1','old statement remains traceable');
    await capture('event',form+'-corrected');
  }
  const features:GroupInput={id:'tools',lens:'exactly',degree:2,form:'weave',lists:[
    {name:'网页端',entries:['搜索','同步','导出','批注','外链预览']},
    {name:'桌面端',entries:['搜索','同步','导出','离线阅读','快捷键']},
    {name:'手机端',entries:['搜索','同步','批注','离线阅读','拍照识别']}
  ]};
  const comparison=groupBlock(features);
  const facts:GroupComparison|undefined=compareGroups(features.lists,{lens:'exactly',degree:2});
  check(comparison&&facts,'group input');
  const {items,...header}=comparison;
  const incremental=message.begin(),growth:number[]=[];
  incremental.write('{"blocks":['+JSON.stringify(header).slice(0,-1)+',"items":[');
  for(const [i,item] of items.entries()){
    const fragment=(i?',':'')+JSON.stringify(item);
    incremental.write(fragment.slice(0,-2));
    incremental.flush();
    if(i)check(count()===growth[i-1],'half of a list changes memberships');
    incremental.write(fragment.slice(-2));
    incremental.flush();
    growth.push(count());
    check(root.querySelector('h3')?.textContent?.includes((i+1)+' / 3 份清单'),'provisional heading');
    check(board.dataset.lines===String(i+1)&&!root.querySelector('[data-hit],figcaption strong'),'early group claim');
    check(root.querySelectorAll('[data-knot]').length===5*(i+1),'each row adds its own knots');
  }
  check(growth.join()==='5,7,8','progressive membership');
  incremental.write(']}]}');
  incremental.finish();
  const groups=()=>message.readings[0]!.groups!;
  const match=()=>groups().matches.map(i=>groups().items[i].name).join();
  const exact=match();
  check(exact==='导出,批注,离线阅读'&&groups().status==='ready','exactly two');
  for(const form of ['weave','seals'] as const){
    message.setView('tools',{reading:{form}});
    check(message.readings[0]!.form===form&&match()===exact,'switching pictures changed group facts');
    check(JSON.stringify(groups().partitions)===JSON.stringify(facts.partitions),'partition changed');
    const name=root.querySelector<HTMLElement>('[data-term="导出"]');
    check(name,'find a group member');
    name.click();
    check(root.querySelectorAll('output mark').length===2,'source trace');
    name.click();
    await capture('tools',form);
  }
  message.setView('tools',{reading:{lens:'atLeast',degree:2}});
  const atLeast=match();
  check(atLeast==='搜索,同步,导出,批注,离线阅读','inclusive threshold');
  message.setView('tools',{reading:{degree:3}});
  message.setView('tools',{reading:{lens:'exactly'}});
  check(match()==='搜索,同步'&&groups().query.degree===3,'comparison lost its degree');
  message.setView('tools',{reading:{lens:'onlyIn',include:['网页端','桌面端']}});
  check(match()==='导出','exact combination');
  const required:GroupCondition[]=['listed','listed','unlisted'];
  check(groups().conditions?.join()===required.join(),'conditions in source order');
  message.setView('tools',{reading:{lens:'pairDifference',include:['网页端','桌面端']}});
  const difference=match();
  check(difference==='批注,外链预览,离线阅读,快捷键','unselected list affected pair difference');
  message.setView('tools',{reading:{lens:'except',include:['桌面端'],exclude:['网页端']}});
  check(match()==='离线阅读,快捷键','asymmetric difference');
  check(groups().conditions?.join()==='unlisted,listed,either','one-sided filters do not constrain the third list');
  message.setView('tools',{reading:{lens:'exactly',degree:2}});
  const saved=readingBlock(message.readings[0]!,'tools');
  check(saved&&!saved.exclude&&!saved.include,'old scope survived');
  const append=planReadingFollowUp(saved,'把「导出」加入手机端');
  check(append.action==='apply','add one entry');
  message.render(append.spec);
  const updated=match();
  check(updated==='批注,离线阅读'&&groups().items[2].positions.join()==='2,2,5','affected memberships');
  const cancel=message.begin();
  cancel.write(JSON.stringify({blocks:[comparison]}).slice(0,-8));cancel.flush();cancel.cancel();
  check(match()===updated&&count()===8,'restore after cancel');
  const versions=groupBlock({id:'versions',lens:'containment',lists:[
    {name:'基础版',entries:['检索','导出']},
    {name:'编辑版',entries:['检索','导出','批注','版本对比']},
    {name:'团队版',entries:['检索','导出','批注','版本对比','共享空间','审阅']},
    {name:'审阅版',entries:['共享空间','审阅']}
  ]});
  check(versions,'nested data');
  message.render({blocks:[versions]});
  check(groups().regions?.[0].children.length===2&&root.querySelectorAll('.rd-layer').length===4,'true enclosure');
  await capture('versions','nest');
  const cross=planReadingFollowUp(versions,'把「批注」加入审阅版');
  check(cross.action==='apply','create partial intersection');
  message.render(cross.spec);
  check(!groups().regions&&!root.querySelector('.rd-nest')&&!!root.querySelector('.rd-weave'),'false enclosure');
  message.destroy();
  check(!host.querySelector('gen-board'),'destroy');
  const plain=mountMessage(host,{context:{question:'哪些功能恰好出现在两端？'},controls:false});
  const response=plain.begin({format:'text'}),lineCounts:number[]=[];
  response.write(items[0].text+'\n');response.flush();response.retry();
  check(!plain.board.dataset.lines,'retry retained a partial group');
  for(const item of items){
    response.write(item.text);response.flush();
    check(!plain.board.shadowRoot!.querySelector('figcaption strong'),'plain text produced an early conclusion');
    response.write('\n');response.flush();
    lineCounts.push(Number(plain.board.dataset.lines));
    check(plain.board.shadowRoot!.querySelectorAll('[data-knot]').length===5*lineCounts.length,'incomplete text row');
  }
  check(lineCounts.join()==='1,2,3','newlines did not advance the plot');
  response.finish();
  check(plain.readings[1]?.groups?.matches.join()===facts.matches.join(),'typed and prose sources diverged');
  const prose=items.map(r=>r.text).join('\n');
  const pendingText=plain.begin({format:'text'});
  pendingText.write(prose+'\n');pendingText.flush();pendingText.cancel();
  check(plain.snapshot?.blocks?.[0]?.text===prose+'\n','cancellation failed to restore the original text');
  const events=items.map((row,i)=>'data: '+JSON.stringify({choices:[{delta:{content:(i?'\n':'')+row.text}}]})+'\n\n');
  await plain.consume(new Response(events.join('')+'data: [DONE]\n\n'),{format:'text'});
  check(plain.snapshot?.blocks?.[0]?.text===prose&&plain.readings[1]?.groups?.matches.join()===facts.matches.join(),
    'SSE text lost the last unterminated row');
  const bad=plain.begin({format:'text'});
  bad.write(prose+'\n');bad.flush();
  bad.write('上面是示例。');bad.finish();
  check(!plain.readings.some(Boolean)&&!plain.board.shadowRoot!.querySelector('figure'),'unconfirmed preview persisted');
  plain.destroy();
  return {counts,summary:original.summary,edited:next.summary,countWidthsPreserved:before.length,links:amended.links,
    groups:{growth,exact,atLeast,difference,updated,lineCounts},png};
}
