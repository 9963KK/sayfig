import {consumeSSE,validateSpec} from '../../dist/index.js';
import '../../dist/element.js';
import {styleBoard} from './graphics.mjs';
import {icon} from './icons.mjs';
import {mark} from '../catalog/marks.mjs';

const api='https://jcchapi.com/api/sayfig/chat';
const $=s=>document.querySelector(s);
const app=$('#app'), input=$('#input'), send=$('#send'), scroller=$('#stream');
const messages=$('#messages'), choice=$('#choice'), info=$('#info');
const small=matchMedia('(max-width: 760px)');
const storageKey='sayfig.chat.v1';
const markLogo=$('.brand svg').outerHTML;
const prompts=[
  ['flowers','画一束阅读花','把一周阅读量画成花束。周一 12 页，周二 18 页，周三 9 页，周四 23 页，周五 15 页，周六 28 页，周日 21 页。哪天读得最多？'],
  ['mosaic','看看开销占比','请用几何拼图展示这周的开销。餐饮 420 元，交通 120 元，电影 80 元，买书 180 元。哪一项占比最高？'],
  ['trend','分析销售趋势','一家面包店一到六月分别卖出 126、165、148、192、205、236 个可颂。画出变化趋势，哪个月增长最多？'],
  ['diagram','讲清一个流程','用一张流程图，给第一次做面包的人讲讲面团从和面到烤好的过程。']
];

let chats=[],current=null, pending=null, attachment=null, notification;
try {
  const stored=JSON.parse(localStorage.getItem(storageKey)??'[]');
  if(Array.isArray(stored))chats=stored.filter(c=>c?.turns?.length&&typeof c.title==='string').slice(0,25);
} catch {}
function add(parent,tag,text,cls) {
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
function notify(msg) {
  clearTimeout(notification);
  $('#toast').hidden=false;
  $('#toast').textContent=msg;
  notification=setTimeout(()=>$('#toast').hidden=true,3400);
}
function store() {
  try {localStorage.setItem(storageKey,JSON.stringify(chats))}
  catch {notify('此浏览器无法保存对话，当前页面仍可继续使用。')}
}
function button(parent,key,label,fn) {
  const el=add(parent,'button',null,'icon');
  el.innerHTML=icon(key);
  el.title=label;
  el.setAttribute('aria-label',label);
  el.onclick=fn;
  return el;
}
for(const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  el.title=el.getAttribute('aria-label')??'';
}
for(const [id,label,prompt] of prompts) {
  const el=add($('#prompts'),'button',label,'example');
  el.insertAdjacentHTML('afterbegin',mark({id}));
  el.title=prompt;
  el.onclick=()=>{
    input.value=prompt;
    input.focus();
    refresh();
    input.setSelectionRange(prompt.length,prompt.length);
  };
}
const online=location.protocol!=='file:';
$('#model').textContent='DeepSeek V4.1 Flash';
$('#about').textContent='由 DeepSeek V4.1 Flash 回答，Sayfig 实时绘制。每个 IP 每天最多 10 次，全站每天 100 次，按北京时间零点重置。发送后会将问题、附件文字和最近几轮上下文交给模型。';
$('#notice').textContent='回答由 AI 生成，请核对重要信息。请勿发送敏感内容。';
if(!online) {
  $('#notice').textContent='实时对话需要访问在线服务。';
  const link=add($('#notice'),'a',' 打开在线版 ↗');
  link.href='https://9963kk.github.io/sayfig/';
  link.style.color='#182bdd';
}
document.addEventListener('click',e=>{if(!info.contains(e.target))info.open=false});

function sidebar(show) {
  app.classList.toggle('drawer',show&&small.matches);
  app.classList.toggle('collapsed',!show&&!small.matches);
  $('#main').inert=show&&small.matches;
  if(small.matches&&show)$('#close').focus();
}
$('#open').onclick=()=>sidebar(true);
$('#close').onclick=$('#veil').onclick=()=>sidebar(false);
small.onchange=()=>sidebar(!small.matches);
document.onkeydown=e=>{
  if(e.key==='Escape'){
    info.open=false;
    if(small.matches)sidebar(false);
    $('#find').value='';$('#find').hidden=true;historyList();
  }
};
$('#search').onclick=()=>{
  const field=$('#find');
  field.hidden=!field.hidden;
  if(field.hidden)field.value='';else field.focus();
  historyList();
};
$('#find').oninput=historyList;
function historyList() {
  $('#saved').replaceChildren();
  const word=$('#find').value.trim().toLowerCase();
  for(const chat of chats) {
    if(word&&!JSON.stringify(chat.turns).toLowerCase().includes(word))continue;
    const row=add($('#saved'),'div',null,chat===current?'saved active':'saved');
    const select=add(row,'button',chat.title);
    select.title=chat.title;
    select.onclick=()=>openChat(chat);
    button(row,'trash','删除此对话',()=>{
      if(!confirm('删除这段保存在本机的对话？'))return;
      chats=chats.filter(c=>c!==chat);
      if(current===chat)openChat(null);
      store();historyList();
    });
  }
  $('#empty').hidden=!!$('#saved').childElementCount;
  $('#empty').textContent=word?'没有找到相关对话。':'对话会保存在此浏览器中。';
}

function refresh() {
  send.innerHTML=icon(pending?'stop':'send');
  send.disabled=!pending&&!input.value.trim()&&!attachment;
  send.title=pending?'停止生成':'发送消息';
  send.setAttribute('aria-label',send.title);
  input.style.height='auto';
  input.style.height=input.scrollHeight+'px';
  $('#attach').hidden=!attachment;
  $('#attach span').textContent=attachment?.name??'';
}
$('#file').onclick=()=>$('#upload').click();
$('#remove').onclick=()=>{attachment=null;refresh()};
$('#upload').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file)return;
  if(!/\.(txt|csv|json|md)$/i.test(file.name)||file.size>18000)return notify('支持 18 KB 以内的 TXT、CSV、JSON 和 Markdown 文件。');
  try{
    const text=await file.text();
    if(text.length>5500||!text.trim())return notify('附件需包含文字，最多 5,500 个字符。');
    attachment={text,name:file.name};
    refresh();
    input.focus();
  }catch{notify('读取文件失败，请重新选择。')}
};
function latest() {
  scroller.scrollTop=scroller.scrollHeight;
  $('#jump').hidden=true;
}
scroller.onscroll=()=>$('#jump').hidden=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<100;
$('#jump').onclick=latest;
function boardFor(q){
  add(messages,'div',q,'user');
  const el=add(messages,'article',null,'assistant');
  const line=add(el,'div',null,'byline');
  line.innerHTML=markLogo+'Sayfig';
  const status=add(line,'span','正在整理…');
  status.setAttribute('role','status');
  const board=add(el,'gen-board');
  board.setAttribute('theme','classic');
  styleBoard(board);
  return {el,board,status};
}
function controls(turn,{el,board,status}) {
  status.textContent='';
  const bar=add(el,'div',null,'message-actions');
  button(bar,'copy','复制回答',async()=>{
    const text=board.shadowRoot.querySelector('.gb').innerText;
    try{await navigator.clipboard.writeText(text);notify('已复制回答。')}
    catch{notify('请选中回答中的文字进行复制。')}
  });
  const types=['flowers','mosaic','trend','chart','columns','donut','segments','radar','heatmap'];
  const index=turn.page.blocks.findIndex(block=>types.includes(block.type));
  if(index>=0) {
    const select=add(bar,'select');
    select.setAttribute('aria-label','切换这幅图的构图');
    const names=['花束','几何拼图','折线图','条形图','柱状图','环形图','占比条','雷达图','热力图'];
    for(const [i,type] of types.entries()) {
      const block={...turn.page.blocks[index],type};
      if(validateSpec({blocks:[block]},{strict:true}).length)continue;
      const option=add(select,'option',names[i]);
      option.value=type;
    }
    select.value=turn.page.blocks[index].type;
    select.onchange=()=>{
      const next=structuredClone(turn.page);
      next.blocks[index].type=select.value;
      turn.page=board.update(next,{final:true}).spec;
      store();
    };
  }
  button(bar,'retry','重新生成',()=>{
    if(pending)return;
    run(turn.q);
  });
}
function openChat(chat) {
  pending?.abort();pending=null;
  current=chat;
  messages.replaceChildren();
  app.classList.toggle('fresh',!current);
  if(small.matches)sidebar(false);
  $('#jump').hidden=true;
  for(const turn of current?.turns??[]) {
    const view=boardFor(turn.q);
    try{view.board.update(turn.page,{final:true});controls(turn,view)}
    catch{view.status.textContent='此版本无法恢复这条回答。'}
  }
  input.value='';
  attachment=null;
  choice.value='auto';
  refresh();historyList();
  latest();
  if(!small.matches)input.focus({preventScroll:true});
}
$('#new').onclick=$('#start').onclick=()=>openChat(null);

// Smooth bursts of deltas while keeping rendering tied to the real response.
function receive(board,status,abort) {
  const stream=board.begin({signal:abort.signal,maxChars:40000});
  let buffer='',last=0,frame=0,finish;
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(time) {
    frame=0;
    if(stream.closed)return;
    if(buffer && time-last>=26) {
      last=time;
      const size=motion?Math.max(5,Math.ceil(buffer.length/18)):buffer.length;
      stream.write(buffer.slice(0,size));buffer=buffer.slice(size);
      stream.flush();
    }
    if(buffer)frame=requestAnimationFrame(tick);
    else if(finish)finish();
  }
  stream.signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
  return {
    get closed(){return stream.closed},signal:stream.signal,
    write(text){
      status.textContent='正在生成…';
      buffer+=text;
      if(!frame)frame=requestAnimationFrame(tick);
    },
    retry(){buffer='';stream.retry()},
    cancel(){stream.cancel()},
    finish(output){
      if(!buffer)return stream.finish(output);
      return new Promise((resolve,reject)=>{
        abort.signal.addEventListener('abort',()=>reject(abort.signal.reason),{once:true});
        finish=()=>{try{resolve(stream.finish(output))}catch(e){reject(e)}};
      });
    }
  };
}

async function run(q) {
  if(!q||pending)return;
  if(!online){location.href='https://9963kk.github.io/sayfig/';return}
  const controller=new AbortController();
  pending=controller;
  const chat=current??{title:q.slice(0,45),turns:[]};
  current=chat;
  app.classList.remove('fresh');
  const view=boardFor(q);
  const {board,el,status}=view;
  const style=choice.value;
  input.value='';attachment=null;
  refresh();latest();
  const history=[];
  for(const turn of chat.turns.slice(-6).reverse()) {
    const entry={q:turn.q.slice(0,1500),a:JSON.stringify(turn.page).slice(0,2200)};
    history.unshift(entry);
    if(JSON.stringify(history).length>7800){history.shift();break}
  }
  const timer=setTimeout(()=>controller.abort(new Error('timeout')),90000);
  try{
    const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'omit',signal:controller.signal,body:JSON.stringify({question:q,style,history})});
    if(!r.ok)throw Error(String(r.status));
    const result=await consumeSSE(r,receive(board,status,controller));
    if(!result)throw Error('cancelled');
    if(pending!==controller)return;
    const turn={q,page:result.spec};
    chat.turns.push(turn);
    chats=[chat,...chats.filter(c=>c!==chat)].slice(0,25);
    store();historyList();
    controls(turn,view);
    if($('#jump').hidden)latest();
  }catch(error){
    if(pending!==controller)return;
    board.reset();
    status.textContent='';
    const msg=error.message==='429'?'今天的对话额度已用完。每个 IP 每天 10 次，全站每天 100 次，按北京时间零点重置。':
      error.message==='503'?'当前使用人数较多，请稍后再试。':
      controller.signal.reason?.message==='timeout'?'等待超时，请重试。':
      controller.signal.aborted?'已停止生成。':'这次回答没有完整生成，请检查网络或重试。';
    add(el,'p',msg,'error');
    const bar=add(el,'div',null,'message-actions');
    const retry=add(bar,'button','重新编辑');
    retry.onclick=()=>{input.value=q;input.maxLength=Math.max(3200,q.length);refresh();input.focus()};
    latest();
  }finally{
    clearTimeout(timer);
    if(pending===controller){pending=null;refresh()}
  }
}
input.oninput=refresh;
input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!small.matches) {
    e.preventDefault();
    if(!pending)$('#composer').requestSubmit();
  }
};
$('#composer').onsubmit=e=>{
  e.preventDefault();
  if(pending){pending.abort();return}
  const q=input.value.trim()+(attachment?'\n\n附件 '+attachment.name+'\n'+attachment.text:'');
  if(q.length>6000)return notify('问题和附件合计最多 6,000 个字符。');
  run(q.trim());
};
openChat(null);
