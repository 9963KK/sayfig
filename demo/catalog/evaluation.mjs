import {aestheticReasons,startEvaluation,evaluate} from '../../dist/evaluation.js';
import {evaluations} from './evaluation-sets.mjs';
import {drawEvaluation} from './evaluation-drawing.mjs';
import {styles} from './evaluation-styles.mjs';

const reasonNames={balance:'平衡',space:'留白',rhythm:'节奏',shape:'形状',color:'色彩'};
const names={tie:'差不多',neither:'都不喜欢'};
const card=(parent,tag,text,cls)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  parent.append(node);
  return node;
};
function button(parent,label,run,cls){
  const b=card(parent,'button',label,cls);
  b.type='button';
  b.onclick=e=>{if(e.detail<2)run(b)};
  return b;
}
const line=(to,cls='')=>card(to,'div',null,'line '+cls);
const seconds=ms=>ms==null?'—':(ms/1000).toFixed(1)+' 秒';
const pairLabel=i=>['甲','乙'][i];

export function mountEvaluation(parent,{scene,onScene,previewReading}={}){
  const groupTasks=['groups','groupdiff','groupmember','groupnest'];
  const root=parent.attachShadow({mode:'open'});
  card(root,'style',styles);
  const nav=card(root,'nav',null,'line');
  nav.setAttribute('aria-label','选择试读任务');
  const frame=card(root,'section',null,'frame');
  const views=[];
  let set,session,stamp,frameId,paused=false,closed=false;
  function render(parent,item,form,options){
    const view=drawEvaluation(card(parent,'div',null,'figure'),item,form,options);
    if(view)views.push(view);
  }
  function pair(item,forms,blind,into=frame){
    const group=card(into,'div',null,'pair');
    forms.forEach((form,i)=>{
      const panel=card(group,'div',null,'panel');
      card(panel,'h4',blind?pairLabel(i):set.labels[form],blind?'mark':'');
      render(panel,item,form,{blind:true,pair:blind});
    });
  }
  function find(id){return set.items.find(x=>x.id===id)}
  function clear(){
    cancelAnimationFrame(frameId);
    stamp=null;
    for(const view of views.splice(0))view.destroy();
    frame.replaceChildren();
  }
  function take(next){
    set=next;
    session=undefined;
    paused=false;
    nav.hidden=false;
    for(const b of nav.children)b.ariaPressed=String(b.dataset.task===(groupTasks.includes(set.task)?'groups':set.task));
    onScene?.(set.task);
    show(false);
  }
  for(const c of Object.values(evaluations)){
    if(groupTasks.slice(1).includes(c.task))continue;
    button(nav,c.task==='groups'?'比多组':c.name,()=>take(c)).dataset.task=c.task;
  }
  function begin(){
    session=startEvaluation(set);
    paused=false;
    show();
  }
  function welcome(){
    if(groupTasks.includes(set.task)){
      const choices=line(frame);
      choices.role='group';choices.ariaLabel='核对多组清单';
      for(const id of groupTasks){
        const b=button(choices,evaluations[id].name,()=>take(evaluations[id]));
        b.ariaPressed=String(id===set.task);
        if(id!=='groups')b.dataset.task=id;
      }
      card(frame,'small','前三种问题共用同一批清单。包含关系单独试读，四种结果分开计算。');
    }
    card(frame,'h3',set.headline);
    card(frame,'div',set.example.question,'prompt');
    pair(set.example,set.forms,false);
    const details=card(frame,'details',null,'prompt');
    card(details,'summary','核对这道例题的原文和答案');
    render(details,set.example,'text');
    card(details,'p','答案是'+set.example.answer+'。'+set.example.proof);
    const start=card(frame,'div',null,'try');
    button(start,'开始试读',begin,'main');
    card(start,'div','读原文和两种画法，做 6 次判断，另选 2 次喜欢的画面。若有初步建议，再做 1 道新题核对。记录留在本页。','quiet');
  }
  function show(move=true,timed=true){
    if(closed)return;
    clear();
    frame.removeAttribute('data-kind');
    frame.removeAttribute('data-case');
    nav.hidden=!!session;
    try{
      if(!session)welcome();
      else if(paused){
        card(frame,'h3','试读已暂停');
        card(frame,'small','已完成 '+session.responses.length+' 项。本题不计时。');
        const row=line(frame);
        button(row,'继续试读',()=>{paused=false;show(true,false)},'main');
        button(row,'结束并查看记录',()=>{paused=false;showReport()});
      }else{
        const report=evaluate(set,session);
        if(report.next)exercise(report,timed);
        else result(report);
      }
    }catch(error){
      clear();
      card(frame,'h3','这幅图没有成功绘制','error');
      card(frame,'small','没有记录本题的选择或时间。可以重新加载题目。');
      button(line(frame),'重试',()=>show());
      button(frame,'返回例题',()=>take(set));
    }
    if(move)focus();
  }
  function focus(){
    const h=frame.querySelector('h3');
    if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
    frame.scrollIntoView({block:'start',behavior:'instant'});
  }

  // Do not turn render latency or a long tab switch into reading time.
  // A suspended question still counts as a judgement, with no duration.
  function pause(){
    if(closed||paused||!session||!frame.dataset.case)return;
    paused=true;
    show(false);
  }
  function visibility(){if(document.hidden)pause()}
  document.addEventListener('visibilitychange',visibility);
  function exercise(report,timed){
    const step=report.next, item=find(step.id),at=session.responses.length;
    const isPair=step.kind==='compare',check=step.kind==='check';
    frame.dataset.kind=step.kind;
    frame.dataset.case=step.id;
    const head=card(frame,'div',null,'header');
    card(head,'span',set.name+' · '+(check?'新题复核':(at+1)+' / 8'));
    const progress=card(head,'div',null,'progress');
    for(let i=0;i<8;i++)card(progress,'i',null,i<at?'done':i===at?'current':'');
    button(head,'暂停',()=>{pause();focus()});
    const reasons=new Set();
    const options=line(frame,'choices');
    function answer(label,value){
      const b=button(options,label,()=>{
        if(frame.dataset.case!==step.id||session.responses.length!==at||paused||document.hidden)return;
        const ms=!timed||stamp===null||isPair?null:Math.max(0,Math.round(performance.now()-stamp));
        session.responses.push({choice:value,ms,...(isPair&&value!==null?{reasons:Array.from(reasons)}:{})});
        show();
      });
      b.dataset.choice=value===null?'skip':'option';
      b.disabled=true;
    }
    if(isPair){
      card(frame,'h3','只看画面，你更喜欢哪一幅？');
      card(frame,'div','两幅用的是同一份新材料。按自己的感受选，没有标准答案。','quiet');
      pair(item,step.forms,true);
      const tags=line(frame,'tags');
      card(tags,'span','哪些细节影响了选择？可多选','quiet');
      for(const tag of aestheticReasons){
        const b=button(tags,reasonNames[tag],()=>{
          if(!reasons.delete(tag))reasons.add(tag);
          b.ariaPressed=String(reasons.has(tag));
        });
        b.ariaPressed='false';
      }
      step.forms.forEach((form,i)=>answer('选'+pairLabel(i),form));
      answer(names.tie,'tie');
      answer(names.neither,'neither');
      answer('跳过',null);
    }else{
      card(frame,'h3',item.question);
      render(frame,item,step.form,{blind:true});
      for(const choice of item.choices)answer(choice,choice);
      answer('看不出来',null);
    }
    frame.append(options);
    if(!isPair)card(frame,'small',check?'这是独立的新题。答完再看本次建议。':'答完可以逐题核对原文。「看不出来」计入尝试次数。');
    frameId=requestAnimationFrame(()=>{frameId=requestAnimationFrame(()=>{
      if(document.hidden){pause();return}
      if(timed&&!isPair)stamp=performance.now();
      for(const child of options.children)child.disabled=false;
    })});
  }

  function showReport(){
    clear();
    delete frame.dataset.case;
    result(evaluate(set,session));
    focus();
  }
  function result(report){
    frame.dataset.kind='result';
    const {measures,votes,rows,outcome,candidate,check,recommendation}=report;
    const personal=outcome==='accepted';
    const labels=set.labels;
    const title={
      accepted:'新题也读对了，试用'+labels[recommendation],
      rejected:'新题没能读对，保留原文核对',
      conflict:'喜欢的画法也有误读',
      insufficient:'还看不出哪种更合适',
      collecting:'试读在这里结束',check:'还有一道新题没有复核'
    };
    card(frame,'h3',title[outcome]);
    const status=card(frame,'div',null,'result'+(personal?'':' review'));
    const best=measures.find(m=>m.votes===2);
    const text=measures.find(m=>m.form==='text');
    let why='';
    if(best&&best.correct<best.attempts)why+='两次都更喜欢'+labels[best.form]+'，但只读对了 '+best.correct+' / '+best.attempts+' 题。';
    if(check){
      why+='用'+labels[candidate]+'做的两次判断都对了。';
      if(candidate===best?.form)why+='两次选图也都选了它。';
      else if(votes.every(v=>v.choice==='neither'))why+='两次选图都不喜欢，改用原文复核。';
      else why+='这是唯一两题全对的呈现方式。';
      why+='新题'+(check.match?'判断正确。':'没有答对，本次不采用。');
    }else if(report.next)why+='记录不完整，暂不推荐。';
    else why+='本次结果不足以推荐一种呈现方式。可以先看原文，再核对自己容易看错的地方。';
    if(text.correct===2&&candidate!=='text')why+='直接读原文也答对了两题。';
    card(status,'div',why);
    card(status,'small','每种呈现最多两次判断，只用于本次「'+set.name+'」试读。不会更改聊天或其他人的默认设置。');
    if(personal&&previewReading&&set.example.block.type==='reading'){
      const {subject,lens}=set.example.block;
      const view=recommendation==='text'?{lens:'source',form:'transcript'}:
        subject==='groups'?{form:recommendation}:{lens,form:recommendation};
      const target={groups:'核对多组清单',sources:'核对来源',rates:'比较人数和比例',lists:'对照清单',options:'核对条件',schedule:'查看排期'}[subject];
      button(line(status),'用'+labels[recommendation]+target,()=>previewReading(subject,view));
    }
    const table=card(frame,'table');
    table.setAttribute('aria-label','按呈现方式统计初次判断');
    const top=card(card(table,'thead'),'tr');
    for(const name of ['呈现','答对 / 尝试','看不出','中位时间'])card(top,'th',name).scope='col';
    const body=card(table,'tbody');
    for(const m of [text,...measures.slice(0,2)]){
      const row=card(body,'tr');
      card(row,'th',labels[m.form]).scope='row';
      card(row,'td',m.correct+' / '+m.attempts);
      card(row,'td',String(m.unsure));
      card(row,'td',seconds(m.medianMs));
    }
    card(frame,'small','时间只统计答对且未暂停的判断。新题单列，不计入表格。');

    const likes=card(frame,'div');
    card(likes,'h4','审美偏好');
    if(!votes.length)card(likes,'p','还没做过选图。','quiet');
    votes.forEach(({choice,reasons},i)=>{
      const label=choice===null?'跳过':labels[choice]??names[choice];
      card(likes,'div','第 '+(i+1)+' 次　'+label+(reasons.length?'　·　'+reasons.map(t=>reasonNames[t]).join('、'):''),'tip');
    });
    if(check){
      const box=card(frame,'div');
      card(box,'h4','新题复核 · '+labels[check.form]);
      explanation(box,check);
      const missed=personal&&rows.find(r=>!r.match);
      if(missed){
        const review=card(frame,'div',null,'revisit');
        card(review,'h4','换个方式再看一道没读对的题');
        card(review,'p','第一次用'+labels[missed.form]+'，现在试试'+labels[recommendation]+'。这次只作对照。','quiet');
        const item=find(missed.id);
        card(review,'p',item.question);
        pair(item,[missed.form,recommendation],false,review);
        card(review,'p','答案是'+item.answer+'。'+item.proof);
      }else render(frame,find(check.id),personal?recommendation:'text');
    }
    if(rows.length){
      const list=card(frame,'div');
      card(list,'h4','核对判断');
      card(list,'small','展开任意一题，比较同一份原文的两种画法。首次选择保持不变。');
      rows.forEach((r,i)=>{
        const details=card(list,'details',null,'review-line');
        const summary=card(details,'summary');
        card(summary,'span',(i+1)+'　'+labels[r.form]+'　'+(r.choice??'看不出来')+'　');
        card(summary,'span',r.match?'正确':'待核对',r.match?'hit':'miss');
        explanation(details,r);
        const item=find(r.id);
        render(details,item,'text');
        // Only show alternate renderings after the final decision. They
        // never cause another vote or replace this reader's first answer.
        details.ontoggle=()=>{
          if(!details.open||details.querySelector('.pair')||closed||!details.isConnected)return;
          pair(item,set.forms,false,details);
        };
      });
    }
    const actions=line(frame);
    button(actions,'换个任务',()=>{take(set);nav.querySelector('[aria-pressed=true]').focus()},'main');
    button(actions,'导出记录',()=>{
      const data={session,report};
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='sayfig-'+set.task+'-evaluation.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
    card(frame,'small','换任务或刷新页面会清除本次记录。导出的 JSON 只含试读题号、顺序、选择、用时与结果。');
  }
  function explanation(box,r){
    const item=find(r.id);
    card(box,'p',item.question);
    card(box,'small','选择　'+(r.choice??'看不出来')+'　　答案　'+r.answer);
    card(box,'p',item.proof,'quiet');
  }
  take(Object.hasOwn(evaluations,scene)?evaluations[scene]:evaluations.options);
  return {pause,destroy(){
    closed=true;
    document.removeEventListener('visibilitychange',visibility);
    clear();
  }};
}
