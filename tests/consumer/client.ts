// Compiled as a separate application with only the installed package in scope.
import {rateBlock,planReadingFollowUp,type RateInput,type ReadingPlan} from 'sayfig';
import {mountMessage,sourceBlock,type SourceClaim,type ChatMessage} from 'sayfig/chat';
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
  message.destroy();
  check(!host.querySelector('gen-board'),'destroy');
  return {counts,summary:original.summary,edited:next.summary,countWidthsPreserved:before.length,links:amended.links,png};
}
