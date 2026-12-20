import {artNames,mountMessage} from '../../dist/chat.js';

const days=['周一','周二','周三','周四','周五','周六','周日'];
const names={...artNames,original:'普通柱状图'};
import {rounds} from './rounds.mjs';
const add=(parent,tag,text,className)=>{
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(className)el.className=className;
  parent.append(el);
  return el;
};
const button=(root,label,fn,primary=false)=>{
  const b=add(root,'button',label,'btn'+(primary?' primary':''));
  b.onclick=fn;
  return b;
};

export function study(dialog,root) {
  let task,cases=[],results=[],message,begin=0,paused=0,timing=false,frame;
  const stop=()=>{
    cancelAnimationFrame(frame);
    timing=false;
    message?.destroy();message=undefined;
  };
  const visibility=()=>{
    if(!timing)return;
    if(document.hidden)paused=performance.now();
    else if(paused){begin+=performance.now()-paused;paused=0}
  };
  document.addEventListener('visibilitychange',visibility);
  dialog.onclose=()=>{
    stop();root.replaceChildren();
    document.removeEventListener('visibilitychange',visibility);
  };
  function reset(){
    stop();root.replaceChildren();
    dialog.scrollTop=0;
  }
  function welcome(){
    reset();
    add(root,'h3','隐去数字，还能读懂图吗？');
    add(root,'p','六种构图和一张普通柱状图，顺序随机。每张图展示一周的书店销量，只有图形和日期。');
    add(root,'p','选一天作为答案，再给画面打分。选不同的题，看看同一种构图还能不能帮上忙。结果只留在这个窗口，关闭前可下载。');
    const row=add(root,'div',null,'row');
    const start=mode=>()=>{task=mode;cases=rounds(Math.random,mode);results=[];show()};
    button(row,'找销量最高的一天',start('highest'),true);
    button(row,'找增量最大的一天',start('rise'));
    if(!dialog.open)dialog.showModal();
  }
  function show(){
    reset();
    if(results.length===cases.length)return summary();
    const {style,values,correct}=cases[results.length];
    const intro=add(root,'small','第 '+(results.length+1)+' 张，共 '+cases.length+' 张');
    add(root,'h3',task==='rise'?'哪天比前一天多卖的书最多？':'哪天卖出的书最多？');
    const plot=add(root,'div',null,'trial');
    message=mountMessage(plot,{style,controls:false,composition:{whole:true,showValues:false,task:'overview'}});
    message.board.setAttribute('data-trial','');
    add(message.board.shadowRoot,'style',':host([data-trial]) *,:host([data-trial]) *::before{animation:none!important;transition:none!important}.art-guide,.col-cell b{display:none}');
    message.render({blocks:[{type:'columns',unit:'本',focus:'none',items:values.map((value,i)=>({label:days[i],value}))}]});
    for(const el of message.board.shadowRoot.querySelectorAll('.col-cell[title]'))el.removeAttribute('title');
    if(message.compositions[0].applied!==style)throw Error('Unexpected trial projection');
    const row=add(root,'div',null,'row');
    days.forEach((day,i)=>{
      const answer=button(row,day,()=>{
        if(!timing)return;
        const ms=Math.round(performance.now()-begin);
        timing=false;
        results.push({style,values,chosen:i,correct,match:correct===i,ms,preference:null});
        row.replaceChildren();
        add(row,'b','你愿意再看这种图吗？');
        const choose=rating=>{results.at(-1).preference=rating;show()};
        for(const [j,s] of ['不太愿意','一般','很愿意'].entries())button(row,s,()=>choose(j+1));
        button(row,'跳过',()=>choose(null));
        intro.textContent='已记录本次选择。全部完成后再看答案。';
      });
      answer.disabled=true;
    });
    frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
      row.querySelectorAll('button').forEach(b=>b.disabled=false);
      begin=performance.now();paused=0;timing=true;
    })});
  }
  function summary(){
    add(root,'h3','这次答对 '+results.filter(r=>r.match).length+' / '+results.length+' 题');
    const table=add(root,'table');
    const head=table.createTHead().insertRow();
    for(const name of ['构图','选择','答案','用时','喜好'])add(head,'th',name);
    const body=table.createTBody();
    for(const r of results){
      const tr=body.insertRow();
      for(const text of [names[r.style],days[r.chosen],days[r.correct],(r.ms/1000).toFixed(1)+' 秒',
        ['—','低','中','高'][r.preference??0]])add(tr,'td',text);
      if(!r.match)tr.style.color='#af3b26';
    }
    add(root,'p','每幅图只试读了一次。数值、顺序、设备和熟悉程度都会影响用时。这份记录供你复盘，不能据此给画法排名。');
    const row=add(root,'div',null,'row');
    button(row,'重新试读',welcome);
    button(row,'下载记录',()=>{
      const data={version:2,task,showValues:false,labels:days,unit:'本',scale:['低','中','高'],indexBase:0,results};
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='Sayfig-试读.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
    },true);
  }
  welcome();
}
