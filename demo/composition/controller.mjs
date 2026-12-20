import {periodGrid} from '../inline.mjs';
import {artNames,artIds,mountMessage} from '../../dist/chat.js';
import {adjacent,available,defaultTask,examine,samples,tasks} from './model.mjs';
import {study} from './study.mjs';

import {icon} from './icons.mjs';

const add=(parent,tag,text,className)=>{
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(className)el.className=className;
  parent.append(el);
  return el;
};
function action(host,name,label,handler){
  const b=add(host,'button',null,'icon');
  b.innerHTML=icon(name); b.title=label; b.setAttribute('aria-label',label); b.onclick=handler;
  return b;
}

const lessons={
  shanshui:['时间与起伏','从左到右按时间读点，沿细线可以找到对应的名字。几层山色取自同一条曲线。红日标记单个重点。缺一个月就不能用这条连续山脊。'],
  botanic:['对象与记忆','所有花从同一条基线长起，花心高度与数量成正比。花冠半径随数量的平方根变化。花瓣与叶片用于辨认。'],
  abstract:['部分与整体','每个矩形的面积占整幅的比例等于原值除以总和。黑线是分隔线。独立转化率各有分母，即使相加为 100% 也不能当成份额。'],
  rhythm:['强弱与重复','每一圈表示相同的增量，最外圈从正上方顺时针走过的角度代表余量。看占比时，每项只用一个环，满圈表示整组的总和。'],
  weave:['正负与差值','所有织带从同一条横线出发。向上表示正数，向下表示负数，贴着横线表示零。纹路只作装饰，读数看从零线到端点的距离。'],
  swiss:['精确比较','普通比较用同一起点的横条。遇到温标或接近的数值，改用圆点在最小值与最大值之间定位。看占比时，底轨对应总和。']
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function mountComposition(root, {scene, onScene, sales, applyStyle, reading='overview'}={}){
  const $=s=>root.querySelector(s);
  const grid=$('#grid'), detail=$('#detail'), inputs=$('#inputs'), choose=$('#sample');
  const catalog=sales?.source?{current:sales.sample,...samples}:samples;
  const cards=new Map();
  let blind=false,sampleKey,sample,task,values,current,visible=[],inspection,expanded,playing,toastTimer;
  function notify(message){
    clearTimeout(toastTimer);
    $('#toast').textContent=message;
    toastTimer=setTimeout(()=>$('#toast').textContent='',3200);
  }
  const compactCSS=`
    :host([data-mini]) .gb{margin:0;padding:0;display:block}
    :host([data-mini]) .gb>.block[data-edition]{display:block;padding:0;border:none;background:none;border-radius:0;overflow:visible}
    :host([data-mini]) .pending-bars{gap:4px;padding:0;font-size:13px}
    :host([data-mini]) .pending-bars i{background:#214fa9}
    :host([data-mini]) :is(.pending-series small,.visual .viz-title,.visual figcaption,.vis-unit){display:none}
    :host([data-mini]) .col-graph{height:106px}
    :host([data-mini][data-blind]) :is(.pending-series b,.col-cell b){display:none}
    :host([data-mini][data-blind]) .pending-bars span{grid-template-columns:minmax(0,22%) minmax(0,1fr)}
    :host([data-mini]) .edition{display:block;padding:0;margin:0}
    :host([data-mini]) .edition :is(strong,figcaption){display:none}
    :host([data-mini]) .edition svg{box-sizing:border-box;width:100%;aspect-ratio:2.4;height:auto;padding:4% 3%;margin:0;background:var(--ground);display:block;overflow:hidden}
    :host([data-mini]) .block[data-edition=abstract] .edition svg,:host([data-mini]) .block[data-edition=shanshui] .edition svg{padding:0;border-radius:0}
    :host([data-mini]) .block[data-edition=botanic] .edition svg{padding:0 1%;border:0}
    :host([data-mini]) .edition ol.keyline{display:grid;grid-template-columns:repeat(var(--rows),minmax(0,1fr));margin:7px 0 1px;gap:0}
    :host([data-mini]) .edition ol.keyline li{align-items:center;justify-content:center;gap:0;font-size:clamp(11px,3.4cqi,14px);padding:5px 0 3px;flex-direction:column;line-height:1.45;cursor:pointer;white-space:nowrap}
    :host([data-mini]) .edition li[data-selected]{color:var(--ink,#151915);box-shadow:none;background:#edece3;border-radius:6px}
    :host([data-mini]) .edition li span{font-size:.88em;color:#5d6256}
    :host([data-mini]) .edition li b{font-size:1em;font-weight:660}
    :host([data-mini]) .edition li b small{display:none}
    :host([data-mini]) .edition ol li i{width:11px;height:2px;display:block}
    :host([data-mini]) .edition li em{font-size:.8em}
    :host([data-mini]) .edition svg [data-row]{transition:opacity .16s;cursor:pointer}
    :host([data-mini][data-link]) .edition svg [data-row]:not(.pointed){opacity:.28}
    :host([data-mini]) .edition ol li.pointed{color:#fff;background:#1d2526;border-radius:5px}
    :host([data-mini]) .edition li.pointed :is(span,em){color:inherit}
    :host([data-mini]) .edition svg [data-row].pointed{opacity:1}
    @media(prefers-reduced-motion: reduce){:host([data-mini]) .edition svg [data-row]{transition:none}}
  `;

  function createCard(id){
    const article=add(grid,'article');
    article.dataset.art=id;
    const head=add(article,'div',null,'top'),title=add(head,'h2');
    add(title,'button',artNames[id]).onclick=()=>enlarge(id);
    const badge=add(title,'small','推荐');
    const actions=add(head,'div',null,'actions');
    action(actions,'open','放大'+artNames[id],()=>enlarge(id));
    action(actions,'download','下载'+artNames[id],()=>save(id));
    const frame=add(article,'div',null,'frame');
    const note=add(article,'p',null,'purpose');
    const apply=applyStyle&&add(article,'button','应用到原图','apply-style');
    if(apply)apply.onclick=()=>{
      const problem=applyStyle.set(id);
      if(problem)notify(problem);
    };
    const composition={};
    const message=mountMessage(frame,{style:id,controls:false,composition});
    const {board}=message;
    board.dataset.mini='';
    const css=add(board.shadowRoot,'style',compactCSS);
    board.setAttribute('aria-label',artNames[id]);
    board.setAttribute('role','group');
    const find=e=>e.composedPath().find(el=>el.dataset?.row!=null)?.dataset.row;
    board.addEventListener('pointerover',e=>{if(!playing && e.pointerType!=='touch')highlight(find(e))});
    board.addEventListener('pointerleave',()=>highlight());
    board.addEventListener('click',e=>{
      if(playing)return;
      const row=find(e);
      if(row==null)enlarge(id);
      else highlight(board.dataset.link===row?undefined:row);
    });
    return {article,head,badge,frame,message,note,board,css,composition,apply};
  }

  function highlight(index,raw=false){
    if(!current?.block||playing)return;
    const i=index==null?-1:Number(index)-(raw&&adjacent(task)?1:0);
    for(const [j,label] of Array.from(inputs.children).entries()){
      const related=adjacent(task)?[i,i+1]:[i];
      label.classList.toggle('linked',i>=0&&related.includes(j));
    }
    for(const id of visible){
      const {board}=cards.get(id);
      if(i<0)delete board.dataset.link;else board.dataset.link=String(i);
      for(const mark of board.shadowRoot.querySelectorAll('[data-row]')){
        mark.classList.toggle('pointed',Number(mark.dataset.row)===i);
      }
    }
  }

  function save(id,from=cards.get(id).message){
    if(playing)return;
    highlight();
    return from.downloadPNG({block:0,filename:'Sayfig-'+sampleKey+'-'+task+'-'+id})
      .catch(()=>notify('下载未完成，请检查浏览器是否允许下载。'));
  }

  function enlarge(id){
    if(playing||!visible.includes(id))return;
    highlight();
    inspection=id;
    expanded?.destroy();
    expanded=mountMessage($('#detailImage'),{style:id,controls:false,composition:current.opts});
    expanded.render({blocks:[current.block]});
    $('#detailTitle').textContent=artNames[id]+' · '+lessons[id][0];
    const note=$('#detailNote');
    note.replaceChildren();
    add(note,'b',id===current.plan.recommended?'推荐理由':'适合观察');
    note.append(current.plan.candidates.find(c=>c.style===id).reason);
    $('#expert p').textContent=lessons[id][1];
    $('#expert').open=false;
    $('#previous').disabled=$('#next').disabled=visible.length<2;
    if(!detail.open)detail.showModal();
    detail.scrollTop=0;
  }
  function step(by){
    enlarge(visible[(visible.indexOf(inspection)+by+visible.length)%visible.length]);
  }
  for(const d of root.querySelectorAll('dialog')){
    const close=d.querySelector('.close');
    close.innerHTML=icon('close');
    close.onclick=()=>d.close();
    d.addEventListener('click',e=>{
      const r=d.getBoundingClientRect();
      if(e.target===d && (e.clientX<r.x||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
    });
  }
  detail.onclose=()=>{expanded?.destroy();expanded=null};
  detail.onkeydown=e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)};
  $('#previous').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  $('#download').onclick=()=>save(inspection,expanded);

  function explain() {
    const omitted=$('#omitted'),excluded=current.plan.candidates.filter(c=>!c.eligible);
    omitted.hidden=excluded.length===0;
    omitted.querySelector('summary').textContent='为什么还有 '+excluded.length+' 种构图没有使用？';
    const box=omitted.querySelector('div');box.replaceChildren();
    for(const c of excluded){
      const row=add(box,'p');
      add(row,'b',artNames[c.style]);
      row.append(c.reason);
    }
  }
  function update(){
    highlight();
    const error=Array.from(inputs.querySelectorAll('input')).find(x=>x.value===''||!x.validity.valid);
    current=error?{error:error.max?'请补全每项数字，范围为 '+error.min+' 到 '+error.max+'。':'请填入有效的非负数值。'}:examine(sample,values,task,blind);
    $('h1').textContent=sampleKey==='current'?'这组记录适合哪些构图？':'同一组数据，六种构图';
    const decision=$('#decision');
    decision.replaceChildren();
    grid.hidden=!!current.error;
    $('#play').disabled=!!current.error;
    $('#blind').disabled=!!current.error&&!blind;
    $('#blind').innerHTML=icon(blind?'eye':'closed')+(blind?'显示数字':'隐去数字');
    $('#blind').setAttribute('aria-pressed',String(blind));
    (root.body??$('.embedded')).classList.toggle('blind',blind);
    $('.records').hidden=$('#reset').hidden=blind;
    $('#omitted').hidden=true;
    $('#sumTitle').textContent=sample.whole?'合计':'记录';
    $('#sum').textContent=current.error?'—':sample.whole?current.sum+sample.unit:values.length+' 条';
    if(current.error){decision.textContent=current.error;$('#dataHint').textContent='可直接改动数字，或点击右侧还原。';return}
    $('#dataHint').replaceChildren();
    add($('#dataHint'),'span',current.group+' · ','mobile-only');
    $('#dataHint').append(sample.gap?'缺少三月。只比较已知记录。':
      sample.measure==='rate'?'各渠道的分母不同。':
      '点数字可修改，选图中一项可对照。');
    if(blind)$('#dataHint').textContent=task==='share'?'只看图形，哪一项占得最多？':
      task==='growth'?'只看图形，哪一期增长率最高？':task==='change'?'只看图形，哪一期增量最高？':'只看图形，哪一项的数值最高？';
    const {plan,block}=current;
    const overview=task==='overview';
    if(!overview&&plan.recommended!=='original')add(decision,'strong','推荐'+artNames[plan.recommended]);
    const intro=blind?'':current.fact+'。';
    decision.append(plan.recommended==='original'?plan.reason:intro+(overview?'切换读图目的，看看哪些画法适合。':plan.reason));
    const eligible=plan.candidates.filter(c=>c.eligible).map(c=>c.style);
    const order=['shanshui','botanic','abstract','rhythm','swiss','weave'];
    visible=[plan.recommended,...order.filter(id=>id!==plan.recommended)].filter(id=>eligible.includes(id));
    for(const [id,c] of cards){
      c.article.hidden=!visible.includes(id);
      if(c.apply)c.apply.hidden=sampleKey!=='current'||blind||adjacent(task)||!applyStyle.allowed(id)||
        values.some((v,i)=>v!==sample.initial[i]);
      c.badge.hidden=!overview&&id!==plan.recommended;
      c.badge.classList.toggle('reading',overview);
      c.badge.textContent=overview?lessons[id][0]:'推荐';
    }
    for(const id of visible){
      const c=cards.get(id);
      grid.append(c.article);
      Object.assign(c.composition,current.opts);
      c.board.toggleAttribute('data-blind',blind);
      c.board.style.setProperty('--rows',block.items.length);
      c.message.render({blocks:[block]});
      c.note.textContent=plan.candidates.find(o=>o.style===id).reason;
    }
    grid.dataset.count=String(visible.length);
    explain();
  }
  function playback(playing){
    $('#play').innerHTML=icon(playing?'stop':'play')+(playing?'停止播放':'逐条播放');
    for(const el of root.querySelectorAll('#grid button,#inputs input,#trial,#reset,#blind,.tasks button,#sample')){
      el.disabled=!!playing;
    }
    grid.setAttribute('aria-busy',String(!!playing));
  }
  function finishPlay(complete=false){
    if(!playing)return;
    clearTimeout(playing.timer);
    for(const {c,stream} of playing.streams){
      if(!stream.closed){
        if(complete){stream.write(playing.end);stream.finish()}
        else stream.cancel();
      }
      delete c.frame.dataset.wait;
    }
    playing=null;
    playback(false);
    for(const el of inputs.children)el.classList.remove('reading');
    update();
  }
  function play(){
    if(playing){finishPlay();return}
    if(!current?.block)return;
    highlight();
    // The same incremental JSON written to six ordinary message streams.
    // No unused marks, pending shares, or unconfirmed peaks in the preview.
    const {items,note,...fields}=current.block;
    const end=']'+(note?',"note":'+JSON.stringify(note):'')+'}]}';
    const start='{"blocks":['+JSON.stringify(fields).slice(0,-1)+',"items":[';
    playing={i:0,end,streams:visible.map(id=>{
      const c=cards.get(id), stream=c.message.begin();
      stream.write(start);
      return {id,stream,c};
    })};
    playback(true);
    $('#decision').textContent='数据逐项到达，收齐后再标重点、计算份额。';
    function tick(){
      if(!playing)return;
      const i=playing.i++;
      if(i===items.length){finishPlay(true);return}
      for(const {id,c,stream} of playing.streams){
        if(id==='abstract'||task==='share')c.frame.dataset.wait='先看原值，收齐后计算份额。';
        c.board.style.setProperty('--rows',i+1);
        stream.write((i?',':'')+JSON.stringify(items[i]));
        stream.flush();
        if(blind)for(const el of c.board.shadowRoot.querySelectorAll('.col-cell[title]'))el.removeAttribute('title');
      }
      Array.from(inputs.children).forEach((el,j)=>el.classList.toggle('reading',j===i+(adjacent(task)?1:0)));
      $('#dataHint').textContent='收到 '+(i+1)+' / '+items.length+' 条 · '+items[i].label+(blind?'':' '+items[i].value+(fields.unit??''));
      playing.timer=setTimeout(tick,reduced.matches?660:850);
    }
    tick();
  }

  function selectTask(t){
    task=t;
    root.querySelectorAll('.tasks button').forEach(b=>{
      b.hidden=!available(sample,b.dataset.task);
      b.setAttribute('aria-pressed',String(b.dataset.task===task));
    });
    const anchor=sampleKey==='current'?'':sampleKey+'-'+task+(blind?'-blind':'');
    if(scene===undefined){try{history.replaceState(null,'','#'+anchor)}catch{}}
    else onScene?.(anchor);
    update();
  }
  function load(key,t=defaultTask[key]??'overview'){
    finishPlay();
    sampleKey=key;sample=catalog[key];values=key===sales?.key?sales.values:sample.initial.slice();
    inputs.toggleAttribute('data-current',key==='current');
    $('#trial').hidden=key==='current';
    choose.value=key;
    inputs.replaceChildren();
    periodGrid(inputs,values.length);
    for(const [i,label] of sample.labels.entries()){
      const field=add(inputs,'label');
      add(field,'span',label);
      const number=add(field,'input');
      number.type='number';number.step=key==='current'?'any':'1';
      number.min=sample.temperature?'-99':'0';
      if(key!=='current')number.max=sample.temperature?'99':sample.measure==='rate'?'100':(sampleKey==='budget'||sampleKey==='bakery')?'9999':'999';
      number.value=values[i];
      number.setAttribute('aria-label',label+'，单位'+sample.unit);
      number.onfocus=()=>{number.select();highlight(i,true)};
      number.onblur=()=>highlight();
      field.onpointerenter=()=>highlight(i,true);field.onpointerleave=()=>highlight();
      number.oninput=()=>{
        values[i]=Number(number.value);
        update();
        if(sampleKey===sales?.key&&!current.error)sales.update(values,sync);
        highlight(i,true);
      };
    }
    selectTask(available(sample,t)?t:defaultTask[key]??'overview');
  }
  for (const [id,s] of Object.entries(catalog))choose.add(new Option(s.name+(s.unit?' · '+s.unit:''),id));
  choose.onchange=()=>load(choose.value);
  function sync(){
    if(sampleKey===sales?.key)load(sampleKey,task);
  }
  const release=sales?.observe(sync);
  $('#reset').onclick=()=>{
    if(sampleKey===sales?.key)sales.update(sample.initial,sync);
    load(sampleKey,task);
  };
  $('#play').onclick=play;
  $('#blind').onclick=()=>{blind=!blind;selectTask(task)};
  $('#trial').onclick=()=>study($('#study'),$('#testArea'));
  for(const [id,[label]] of Object.entries(tasks)){
    const b=add($('.tasks'),'button',label);
    b.dataset.task=id;
    b.onclick=()=>selectTask(id);
  }
  for(const id of artIds)cards.set(id,createCard(id));
  function fromLocation(){
    const [key,t,visibility]=(scene??location.hash.slice(1)).split('-');
    blind=visibility==='blind';
    load(Object.hasOwn(catalog,key)?key:sales?.key??'books',Object.hasOwn(tasks,t)?t:!key&&sales?reading:undefined);
  }
  if(scene===undefined)window.addEventListener('hashchange',fromLocation);
  playback(false);
  fromLocation();
  return {
    refresh(){if(!playing)update()},
    get shared(){return sampleKey===sales?.key&&!current?.error&&!playing},
    get reading(){return task},
    get records(){return playing?undefined:current?.data},
    draft(){
      if(current?.error||playing)return;
      const records=sample.labels.map((label,i)=>label+' '+values[i]+sample.unit).join('，');
      const style=detail.open?inspection:current.plan.recommended;
      const ask=tasks[task][1];
      return {text:sample.name+'。'+records+'。'+ask,style:style==='original'?'auto':style};
    },
    pause(){finishPlay();for(const modal of root.querySelectorAll('dialog[open]'))modal.close()},
    destroy(){
      release?.();
      this.pause();
      clearTimeout(toastTimer);
      expanded?.destroy();
      for(const card of cards.values())card.message.destroy();
    }
  };
}
