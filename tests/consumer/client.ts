// Compiled as a separate application with only the installed package in scope.
import {rateBlock,planReadingFollowUp,type RateInput,type ReadingPlan} from 'sayfig';
import {mountMessage,type ChatMessage} from 'sayfig/chat';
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
    const file=await message.toPNG({block:'channels',width:820,scale:1});
    check(file.type==='image/png','PNG export');
    png[form]=await new Promise<string>((resolve,reject)=>{
      const r=new FileReader();
      r.onload=()=>resolve(String(r.result).split(',')[1]);
      r.onerror=()=>reject(r.error);
      r.readAsDataURL(file);
    });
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
  message.destroy();
  check(!host.querySelector('gen-board'),'destroy');
  return {counts,summary:original.summary,edited:next.summary,countWidthsPreserved:before.length,png};
}
