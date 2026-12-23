import {bindCatalog} from './catalog.mjs';
import {takeDraft} from '../catalog/handoff.mjs';
import {structures,alternatives} from '../catalog/structures.mjs';
import {graphQuestions} from '../catalog/structure-questions.mjs';
import {structureButton} from './structure-dialog.mjs';
import {materialPrompt,meeting} from '../catalog/readings.mjs';
import {readingControls} from '../../dist/chat/reading-controls.js';
import {mountMessage,readingView,readingFromQuestion,readingDraft,planReadingFollowUp,planFollowUp,planStructureEdit,planStructureQuery,readStructure,structureLines} from '../../dist/chat.js';
import {isSeries,chartAt,chartOf,chartNames,chartOptions} from '../../dist/chat/charts.mjs';
import {prefersText} from '../../dist/understand.js';
import {consumeSSE,materializePage} from '../../dist/index.js';
import {comparisonButton,comparisonData} from '../compare/dialog.mjs';
import {readingFor} from '../composition/model.mjs';
import {metricNames,metricTable} from '../metric-table.mjs';
import {icon} from './icons.mjs';
import {mark} from '../catalog/marks.mjs';
import {draftPicker} from './composition-draft.mjs';
import {picker,chartPicker,setChoice,dismissPicker} from './picker.mjs';

const api='https://jcchapi.com/api/sayfig/chat';
const $=s=>document.querySelector(s);
const app=$('#app'), input=$('#input'), send=$('#send'), scroller=$('#stream');
const messages=$('#messages'), choice=$('#choice'), chart=$('#chart'), info=$('#info');
const small=matchMedia('(max-width: 760px)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const storageKey='sayfig.chat.v1';
const markLogo=$('.brand svg').outerHTML;
const views=new WeakMap();
const prompts=[
  ['flowers','画一束阅读花','把一周阅读量画成花束。周一 12 页，周二 18 页，周三 9 页，周四 23 页，周五 15 页，周六 28 页，周日 21 页。哪天读得最多？'],
  ['mosaic','看看开销占比','请用几何拼图展示这周的开销。餐饮 420 元，交通 120 元，电影 80 元，买书 180 元。哪一项占比最高？'],
  ['trend','分析销售趋势','一家面包店一到六月分别卖出 126、165、148、192、205、236 个可颂。画出变化趋势，哪个月增长最多？'],
  ['map-flow','看稿件怎么走','我在筹办一本杂志，稿件先选题，再约稿和初审。初审通过就排版付印，没通过就退修，改完再回到初审。能把这个过程画清楚吗？'],
  ['map-tree','梳理编辑部层级',structures.tree.prompt],
  ['map-network','谁和谁协作',structures.network.prompt],
  ['read-schedule','查会议室冲突',meeting.text+'\n'+meeting.task],
  ['read-rates','比较渠道转化',materialPrompt('rates')],
  ['read-groups','对比三端功能',materialPrompt('groups')],
  ['read-sources','核对不同来源',materialPrompt('sources')],
  ['dependencies','查服务依赖',alternatives.network.prompt+'订单服务直接依赖哪些服务？'],
  ['read-lists','对比两版功能',materialPrompt('lists')],
  ['read-voices','找出发言前提',materialPrompt('voices')],
  ['read-options','放映会选址',materialPrompt('options')],
  ['read-directions','找书店的方位',materialPrompt('directions')],
  ['read-revisions','核对开幕时间',materialPrompt('revisions')]
];

let chats=[],current=null, pending=null, attachment=null, editing=null, notification;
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
const firstExamples=new Set(['flowers','map-flow','trend','read-schedule','read-rates','read-lists','read-sources','read-groups']);
const examples=[];
for(const [id,label,prompt] of prompts) {
  const el=add($('#prompts'),'button',label,'example');
  el.hidden=!firstExamples.has(id);
  examples.push(el);
  el.insertAdjacentHTML('afterbegin',mark({id}));
  el.title=prompt;
  el.onclick=()=>{
    input.value=prompt;
    input.focus();
    refresh();
    input.setSelectionRange(prompt.length,prompt.length);
  };
}
const refreshExamples=add($('#prompts'),'button','换一组问题','shuffle');
refreshExamples.insertAdjacentHTML('afterbegin',icon('retry'));
refreshExamples.type='button';
// Keep a full two-row set on desktop even when new subjects are added.
const rotation=[...examples.filter(el=>!el.hidden),...examples.filter(el=>el.hidden)];
let startExample=0;
refreshExamples.onclick=()=>{
  startExample=(startExample+firstExamples.size)%rotation.length;
  rotation.forEach((el,i)=>el.hidden=(i-startExample+rotation.length)%rotation.length>=firstExamples.size);
};
const online=location.protocol!=='file:';
$('#notice').textContent='AI 会按需联网查询，请核对重要信息。请勿发送敏感内容。';
if(!online) {
  $('#notice').textContent='实时对话需要访问在线服务。';
  const link=add($('#notice'),'a',' 打开在线版 ↗');
  link.href='https://9963kk.github.io/sayfig/';
  link.style.color='#182bdd';
}
document.addEventListener('click',e=>{if(!info.contains(e.target))info.open=false});
document.addEventListener('focusin',e=>{if(!info.contains(e.target))info.open=false});
chartPicker(chart,'auto','选择下一条回答的图表类型');
picker(choice,'auto','选择下一条回答的艺术风格');
const graphStyle=$('#graph-style'),localMode=$('#local-mode');
const updateDraft=draftPicker(graphStyle,localMode,chart,choice,$('#draft-focus'),input);

const find=$('#find'),search=$('#search'),dialog=$('#deletion');
function searchMode(show) {
  $('#history-head').hidden=show;
  search.setAttribute('aria-expanded',String(show));
  $('#searchbox').hidden=!show;
  if(show)find.focus();
  else find.value='';
  historyList();
}
function sidebar(show) {
  dismissPicker();
  if(!show&&$('#history-head').hidden)searchMode(false);
  app.classList.toggle('drawer',show&&small.matches);
  app.classList.toggle('collapsed',!show&&!small.matches);
  $('#main').inert=show&&small.matches;
  if(show&&small.matches)$('#close').focus();
}
$('#open').onclick=()=>sidebar(true);
$('#close').onclick=$('#veil').onclick=()=>{sidebar(false);$('#open').focus()};
small.onchange=()=>sidebar(!small.matches);
document.onkeydown=e=>{
  if(e.key!=='Escape'||e.isComposing||document.querySelector('dialog[open]'))return;
  if(info.open){info.open=false;info.querySelector('summary').focus()}
  else if($('#history-head').hidden){searchMode(false);search.focus()}
  else if(app.classList.contains('drawer'))$('#close').click();
  else if(editing)$('#cancel').click();
};
search.onclick=()=>searchMode(true);
document.addEventListener('pointerdown',e=>{
  if($('#history-head').hidden&&!find.value&&!e.target.closest('aside'))searchMode(false);
});
$('#clear').onclick=()=>{
  if(find.value){find.value='';historyList();find.focus()}
  else{searchMode(false);search.focus()}
};
find.oninput=historyList;
find.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter')$('#saved button')?.click();
  if(e.key==='ArrowDown'){e.preventDefault();$('#saved button')?.focus()}
};

function confirmDelete(chat) {
  dialog.querySelector('span').textContent=chat.title;
  dialog.returnValue='cancel';
  dialog.onclose=()=>{
    if(dialog.returnValue!=='delete')return;
    chats=chats.filter(c=>c!==chat);
    if(current===chat)openChat(null);
    store();historyList();
  };
  dialog.showModal();
}
function historyList() {
  $('#saved').replaceChildren();
  const word=find.value.trim().toLowerCase();
  $('#clear').title=find.value?'清空搜索':'关闭搜索';
  $('#clear').setAttribute('aria-label',$('#clear').title);
  search.hidden=!chats.length;
  if(search.hidden&&$('#history-head').hidden)return searchMode(false);
  for(const chat of chats) {
    if(word&&!chat.turns.some(t=>t.q.toLowerCase().includes(word)||
      JSON.stringify(t.page).toLowerCase().includes(word)))continue;
    const row=add($('#saved'),'div',null,chat===current?'saved active':'saved');
    const select=add(row,'button',chat.title);
    select.title=chat.title;
    if(chat===current)select.setAttribute('aria-current','true');
    select.onclick=()=>openChat(chat);
    button(row,'trash','删除此对话',()=>confirmDelete(chat));
  }
  $('#empty').hidden=!!$('#saved').childElementCount;
  $('#empty').textContent=word?'没有找到相关对话。':'对话会保存在此浏览器中。';
}

function refresh(style) {
  const text=attachment?'':input.value.trim();
  const graph=!savedDraft&&!attachment&&text.length<=135?currentStructure():undefined;
  const reader=!savedDraft&&!attachment&&text.length<=280?currentReading():undefined;
  const op=text&&(reader?reader.follow(text):graph&&graphRequest(graph,text));
  updateDraft(text,op&&['inspect','apply'].includes(op.action)?op.action+'-'+(reader?reader.block.subject:op.kind):'',style,op);
  const action=pending?'stop':'send';
  if(send.dataset.action!==action){
    send.innerHTML=icon(action);
    send.dataset.action=action;
  }
  send.disabled=!pending&&!input.value.trim()&&!attachment;
  send.title=pending?'停止生成':editing?'重新发送':'发送消息';
  send.setAttribute('aria-label',send.title);
  const hint={flow:'追问去向，或调整流程…',tree:'查找归属，或移动成员…',network:'查找联系，或增删连线…'};
  const readingHint={groups:'问一项属于哪几组，或调整一份清单…',sources:'核对各处写法，或补充一条明确更正…',rates:'换个指标，或修改一组人数…',lists:'查看共同项，或按名称增删清单内容…',revisions:'核对更正记录，或修改一条公告…',directions:'换个参照点，或修正一条方位…',options:'调整必须具备的条件，或核对待确认项…',schedule:'查重叠，或调整某场的时间…',passage:'换个词追踪，或改写其中一句…',voices:'查找前提，或修改一条发言…'};
  input.placeholder=readingHint[reader?.block.subject]??hint[graph?.kind]??(current?'继续追问，或补充信息…':'问一个问题，或粘贴一段资料…');
  input.style.height='auto';
  input.style.height=input.scrollHeight+'px';
  $('#attach').hidden=!attachment;
  $('#attach span').textContent=attachment?.name??'';
  $('#editing').hidden=!editing;
  app.classList.toggle('is-editing',!!editing);
  app.classList.toggle('working',!!pending);
}
function setDraft({text='',file=null,style='auto',chart:type='auto',drawing}={}) {
  $('#local-notice').hidden=true;
  input.maxLength=Math.max(3200,text.length);
  input.value=text;
  attachment=file;
  refresh(drawing??style);
  if(!choice.hidden||drawing!==undefined){
    setChoice(choice,style);
    setChoice(chart,type);
  }
}
let savedDraft;
function finishExample(restore=false){
  if(!savedDraft)return;
  const prev=savedDraft;
  savedDraft=undefined;
  $('#example-draft').hidden=true;
  if(restore)setDraft(prev);
}
function insertExample(next,name){
  if(pending)return '请等本次回答结束，或先停止生成。';
  if(editing)return '请先完成或取消正在编辑的问题。';
  savedDraft??=draft();
  $('#example-draft').hidden=false;
  $('#example-draft span').textContent=(name||'清单示例')+' · 尚未发送';
  $('#undo-draft').textContent=savedDraft.text||savedDraft.file?'还原草稿':'移除示例';
  setDraft(next);
  requestAnimationFrame(()=>{
    if(small.matches)sidebar(false);
    input.focus({preventScroll:true});
    input.setSelectionRange(input.value.length,input.value.length);
    refresh();
  });
  return true;
}
$('#undo-draft').onclick=()=>{finishExample(true);input.focus()};
const catalog=bindCatalog(insertExample,currentSeries,currentStructure,currentReading);

function draft() {
  return {text:input.value,file:attachment,style:choice.value,chart:chart.value,drawing:graphStyle.hidden?undefined:graphStyle.value};
}
// Only keep the attachment once, inside the prompt sent to the model.
// Older saved conversations only contain q and page.
function unpack({q,fileName,promptLength,style='auto',chart='auto'}) {
  if(!fileName)return {text:q,style,chart};
  const file={name:fileName,text:q.slice(promptLength+(promptLength?2:0)+('附件 '+fileName+'\n').length)};
  return {text:q.slice(0,promptLength),file,style,chart};
}
function edit(view) {
  if(pending||editing)return;
  editing={view,draft:draft()};
  setDraft(unpack(view.turn));
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
}
$('#cancel').onclick=()=>{
  const saved=editing.draft;
  editing=null;
  setDraft(saved);
  input.focus();
};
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

// Follow incoming text, but let readers see the entire first drawing. Once it
// reaches the top, the reader can scroll or explicitly jump to the latest text.
let follow=true,scrollFrame=0,previousTop=0,incomingBoard=null;
function latest(smooth=false) {
  follow=true;
  $('#jump').hidden=true;
  if(scrollFrame)return;
  function advance() {
    scrollFrame=0;
    if(!follow)return;
    const bottom=scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop;
    const art=incomingBoard?.shadowRoot.querySelector('.gb > .block[data-edition]');
    const room=art?.offsetHeight?Math.max(0,art.getBoundingClientRect().top-scroller.getBoundingClientRect().top-12):Infinity;
    const remaining=Math.min(bottom,room);
    const animate=smooth&&!reduced.matches&&remaining>3;
    scroller.scrollTop+=animate?Math.max(2,remaining*.27):remaining;
    previousTop=scroller.scrollTop;
    if(animate)scrollFrame=requestAnimationFrame(advance);
    else if(bottom-room>4){
      incomingBoard=null;
      follow=false;
      syncScroll();
    }
  }
  advance();
}
function syncScroll() {
  const distance=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight;
  if(distance<4)follow=true;
  else if(scroller.scrollTop<previousTop){follow=false;incomingBoard=null}
  previousTop=scroller.scrollTop;
  $('#jump').hidden=follow||distance<60;
}
scroller.onscroll=syncScroll;
$('#jump').onclick=()=>{incomingBoard=null;latest(true)};
const resize=new ResizeObserver(()=>{
  if(follow)latest(!!pending);
  else syncScroll();
});
resize.observe(messages);
resize.observe(scroller);
window.addEventListener('resize',()=>refresh());

function copyAction(parent,label,getText) {
  const copy=button(parent,'copy',label,async()=>{
    try {
      await navigator.clipboard.writeText(getText());
      copy.innerHTML=icon('check');
      copy.classList.add('copied');
      copy.setAttribute('aria-label','已复制');
      setTimeout(()=>{
        copy.innerHTML=icon('copy');
        copy.classList.remove('copied');
        copy.setAttribute('aria-label',label);
      },1600);
    }catch{notify('请选中文字后复制。')}
  });
}

function question(view) {
  const {text,file}=unpack(view.turn);
  const user=add(view.row,'div',null,'user');
  if(file){
    const details=add(user,'details',null,'sent-file');
    const summary=add(details,'summary',file.name);
    summary.insertAdjacentHTML('afterbegin',icon('file'));
    summary.insertAdjacentHTML('beforeend',icon('down'));
    summary.onclick=()=>{if(!details.open)follow=false};
    add(details,'pre',file.text);
  }
  if(text) {
    const bubble=add(user,'div',null,'bubble');
    const paragraph=add(bubble,'p',text);
    if(paragraph.offsetHeight>parseFloat(getComputedStyle(paragraph).lineHeight)*6+.5) {
      bubble.classList.add('folded');
      const more=add(bubble,'button','展开全文');
      more.setAttribute('aria-expanded','false');
      more.onclick=()=>{
        const folded=bubble.classList.toggle('folded');
        if(!folded)follow=false;
        more.textContent=folded?'展开全文':'收起';
        more.setAttribute('aria-expanded',String(!folded));
      };
    }
  }
  const actions=add(user,'div',null,'user-actions');
  copyAction(actions,'复制问题',()=>view.turn.q);
  if(!view.turn.local)button(actions,'edit','编辑问题',()=>edit(view)).classList.add('last-only');
}

function boardFor(turn,arriving=false) {
  const row=add(messages,'section',null,arriving?'turn arriving busy':'turn');
  const view={row,turn};
  views.set(turn,view);
  question(view);
  const el=add(row,'article',null,'assistant');
  const line=add(el,'div',null,'byline');
  line.innerHTML=markLogo+'Sayfig';
  line.querySelector('svg').setAttribute('aria-hidden','true');
  const status=add(line,'span',arriving?'正在思考':'');
  status.setAttribute('role','status');
  const {text,file}=unpack(turn);
  // Local corrections already have an authoritative raw series. The edit
  // request is not a replacement dataset or an interval to calculate.
  const prompt=turn.local?turn.structure||turn.reading?'':'比较各期记录':file?text+'\n'+file.text:text;
  const message=mountMessage(el,{
    context:turn.incomplete || turn.derived ? undefined : {question:prompt,metric:turn.metric},
    chart:turn.chart,style:turn.style,controls:false,previewQuestion:true,composition:{auto:!turn.incomplete},
    views:Array.from({length:(turn.page?.blocks.length??0)+1},(_,i)=>({
      ...(i===0&&turn.trace?{trace:turn.trace}:{}),
      ...(turn.readings?.[i]?{reading:turn.readings[i]}:{}),
      ...(turn.charts?.[i]?{chart:turn.charts[i]}:{}),...(turn.artwork?.[i]?{style:turn.artwork[i]}:{})
    }))
  });
  row.dispose=()=>message.destroy();
  return Object.assign(view,{el,board:message.board,message,status});
}
function visualControls(view) {
  const {turn,board,message}=view;
  board.replaceChildren();
  view.styles=new Map();
  const plan=message.plan;
  const {blocks}=materializePage(plan.spec);
  const readers=message.readings;
  let visual=false,matched=false;
  board.shadowRoot.querySelectorAll('.gb > .block').forEach((block,i)=>{
    const slot=block.querySelector('slot');
    if(!slot)return;
    visual=true;
    if(readers[i]){
      const reader=readingControls(i,readers[i],reading=>{
        message.setView(i,{reading});
        const current=message.readings[i];
        reader.update(current);
        turn.readings={...turn.readings,[i]:readingView(current)};
        if(!reduced.matches)block.firstElementChild.animate([{opacity:.6},{opacity:1}],{duration:180,easing:'ease-out'});
        store();
      });
      board.append(reader.element);
      view.styles.set(i,{reader});
    }else{
      const menuButton=()=>{
        const select=add(board,'button');
        select.slot=slot.name;
        return select;
      };
      const change=(key,id)=>{
        message.setView(i,key==='charts'?{chart:id}:{style:id});
        setChoice(art,key==='artwork'?id:art.value);
        turn[key]={...turn[key],[i]:id};
        if(!reduced.matches)block.firstElementChild.animate([{opacity:.5},{opacity:1}],{duration:240,easing:'ease-out'});
        store();
      };
      const options=chartOptions(blocks[i]);
      const type=chartAt(turn,i);
      if(blocks[i].type===turn.chart||options.includes(turn.chart))matched=true;
      if(options.length)chartPicker(menuButton(),options.includes(type)?type:'auto','切换这张图的类型',id=>change('charts',id),options);
      const art=menuButton();
      picker(art,block.dataset.artPreference,'切换这张图的风格',id=>change('artwork',id),()=>message.compositions[i],blocks[i]);
      view.styles.set(i,{button:art,select:id=>change('artwork',id)});
      const source=structureSource(view,i);
      if(source)structureButton(menuButton,source);
      if(!turn.incomplete)comparisonButton(menuButton,blocks[i],i,plan,(result,data)=>{
        const origin=current.turns.indexOf(turn)+1;
        const from=turn===current.turns.at(-1)?'':'用第 '+origin+' 轮的图，';
        const edits=result.edits.map(e=>e.label+'从 '+e.before+data.unit+' 改为 '+e.value+data.unit);
        return appendLocal(view,i,result,from+edits.join('，')+'。');
      });
    }
    const save=button(board,'download','下载 PNG 图片',async()=>{
      save.disabled=true;
      try{
        await message.downloadPNG({block:i,filename:'Sayfig-'+(i+1)});
        save.innerHTML=icon('check');
        setTimeout(()=>save.innerHTML=icon('download'),1600);
      }catch{notify('图片导出失败，请重试或使用其他浏览器。')}
      finally{save.disabled=false}
    });
    save.slot=slot.name;
    save.classList.add('save-image');
  });
  return {visual,matched};
}

function basis(view,container) {
  const {turn,message}=view;
  const {decision,index}=message.plan;
  const {analysis,reason,choices,comparison}=decision??{};
  const extra=index===turn.page.blocks.length;
  const toggle=choices || analysis && (analysis.computed || analysis.metric==='value' && analysis.input.length>1);
  const wasOpen=container.querySelector('details')?.open;
  container.replaceChildren();
  if(decision?.reading||!analysis && !choices && !extra && !turn.derived)return;
  const details=add(container,'details',null,'sources basis');
  details.open=wasOpen??!!(choices||comparison);
  const structure=readStructure(message.plan.spec.blocks?.[index]??(turn.derived?turn.page.blocks.at(-1):null));
  const label=comparison?'原值、增量与增长率对照':choices?'选择比较口径':extra || turn.derived?
    ((decision?.source??turn.derived?.source)==='question'?(structure?'根据提问中的关系补图':'根据提问中的数据补图'):'根据回答内容补图'):
    analysis.computed?'查看计算依据':'查看原始记录';
  const summary=add(details,'summary',label);
  summary.insertAdjacentHTML('beforeend',icon('down'));
  add(details,'p',reason??turn.derived?.reason);
  if(toggle){
    const bar=add(details,'div',null,'metric-choice');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','比较口径');
    for(const [metric,title] of Object.entries(metricNames)){
      const item=add(bar,'button',title);
      item.dataset.metric=metric;
      item.setAttribute('aria-pressed',metric===decision.displayedMetric);
      item.onclick=()=>{
        const prev=turn.metric;
        try{
          message.setMetric(metric);
          if(message.plan.decision?.action!=='render'){
            const reason=message.plan.decision?.reason;
            message.setMetric(prev);
            notify(reason||'当前数据不能计算这项指标。');
            return;
          }
          turn.metric=metric;
          visualControls(view);
          basis(view,container);
          container.querySelector('[data-metric='+metric+']')?.focus({preventScroll:true});
          store();
        }catch{notify('当前数据暂时无法切换，请核对记录。')}
      };
    }
  }
  if(analysis)metricTable(details,analysis,decision.focus,comparison);
}

function controls(view) {
  const {turn,el,board,message,status,row}=view;
  row.classList.remove('busy');
  status.textContent=turn.reading?turn.reading==='inspect'?'本机换读法':'已在本机修改':turn.trace?'沿图查找':turn.structure?'本地编辑':turn.local?'本地试算':'';
  if(!turn.local&&message.readings.some(p=>p?.origin==='draft'))status.textContent='AI 拟稿';
  if(turn.local&&turn.edits?.length){
    const [edit]=turn.edits;
    status.textContent+=turn.edits.length===1?' · '+edit.label+' '+edit.before+' → '+edit.value:' · 已修改 '+turn.edits.length+' 期';
  }
  const {visual,matched}=visualControls(view);
  const asked=chartOf(turn.chart)!=='auto';
  const {decision}=message.plan;
  const missing=decision?.action==='clarify'&&!decision.choices?decision.reason:turn.missing;
  basis(view,add(el,'div',null,'calculation'));
  if(message.plan.notice)add(el,'p',message.plan.notice,'canvas-note');
  for(const {reason,to} of turn.adjustments??[])
    add(el,'p',reason+'已改用'+chartNames[to]+'。','canvas-note');
  if(turn.incomplete)add(el,'p','部分内容格式有误，画布只显示了通过校验的部分。','canvas-note');
  else if(!visual&&(asked||/画出|画一|绘制|图表|柱状图|折线图|可视化/.test(unpack(turn).text))){
    if(missing)add(el,'p',(turn.prose?'模型返回了普通文字。':'模型只返回了文字块。')+missing,'canvas-note');
  }else if(missing){
    add(el,'p',missing,'canvas-note');
  }else if(asked&&visual&&!matched){
    add(el,'p','这组数据不适合用'+chartNames[turn.chart]+'展示，已按数据选择图表。','canvas-note');
  }
  if(turn.sources?.length)showSources(el,turn.sources);
  const bar=add(el,'div',null,'message-actions');
  copyAction(bar,'复制回答',()=>{
    const readers=message.readings;
    if(!readers.some(Boolean)&&!message.compositions.some(c=>c?.structure))return board.shadowRoot.querySelector('.gb').innerText;
    const elements=board.shadowRoot.querySelectorAll('.gb > .block');
    return materializePage(message.plan.spec).blocks.map((b,i)=>{
      const p=readers[i];
      if(p)return [p.question,p.summary,...p.lines].filter(Boolean).join('\n');
      const graph=readStructure(b,{question:turn.q});
      if(!graph)return elements[i]?.innerText;
      const names=graph.nodes.map(n=>[n.group,n.label,n.note].filter(Boolean).join(' · '));
      return [b.title,...names,...structureLines(graph)].filter(Boolean).join('\n');
    }).filter(Boolean).join('\n\n');
  });
  if(turn.local){
    const undo=add(bar,'button','撤销本轮','undo-local last-only');
    undo.onclick=()=>{
      if(pending||editing||current?.turns.at(-1)!==turn||!row.isConnected)return;
      incomingBoard=null;
      current.turns.pop();
      message.destroy();
      row.remove();
      $('#local-notice').hidden=true;
      store();historyList();refresh();latest();
      input.focus({preventScroll:true});
    };
  }else button(bar,'retry','重新生成',()=>run({q:turn.q,fileName:turn.fileName,promptLength:turn.promptLength,style:turn.style,chart:turn.chart,drawing:turn.drawing},{row,turn})).classList.add('last-only');
  nextQuestion(view,bar);
}

function nextQuestion(view,bar){
  if(!view.turn.incomplete&&view.message.readings.filter(Boolean).length===1){
    const revise=add(bar,'button','试改原文','trace-question last-only');
    revise.title='在功能清单里试改这份原文，确认后再保留';
    revise.onclick=()=>{
      if(current?.turns.at(-1)===view.turn&&!pending&&!editing)catalog.read(revise);
    };
    return;
  }
  const list=view.message.compositions.flatMap((c,i)=>c?[i]:[]);
  if(list.length!==1||view.turn.trace)return;
  const source=structureSource(view,list[0]);
  if(!source)return;
  const prompt=graphQuestions(source.block)[0];
  if(!prompt)return;
  const {text,answer}=prompt;
  const ask=add(bar,'button',text,'trace-question last-only');
  ask.title='在这张图上查找，无需请求模型';
  ask.onclick=()=>{
    if(current?.turns.at(-1)!==view.turn)return;
    const error=appendLocal(view,list[0],answer,text);
    if(error)notify(error);
  };
}

// The saved page is always a new turn. Viewing, editing, undoing or restoring
// it never changes the model's reply or requests another completion.
function appendLocal(view,index,result,q,preference){
  if(pending||editing||!view.row.isConnected||!current?.turns.includes(view.turn))
    return '请先完成当前回答或编辑，再保留这次修改。';
  const source=view.turn;
  const chosenStyle=preference?.style&&preference.style!=='auto';
  const style=result.viewStyle??(chosenStyle?preference.style:source.artwork?.[index]??source.style);
  const chartType=result.kind?'auto':preference?.chart && preference.chart!=='auto'?preference.chart:result.metric==='value'?chartAt(source,index):'auto';
  const turn={q,style,chart:chartType,local:true,page:result.spec,metric:result.metric,edits:result.edits};
  if(result.spec?.blocks?.[0]?.type==='reading'){
    turn.reading=result.action;
    turn.chart=turn.style='auto';
  }
  if(result.kind)turn.structure=result.kind;
  if(result.trace)turn.trace=result.trace;
  const next=boardFor(turn);
  try{
    const page=next.message.render(turn.page);
    if(!page||page.warnings.length||next.message.plan.decision?.action!=='render')throw Error();
    // A previous quantity may have been a flower. An adjacent growth rate
    // has a direction and needs a different representation. Re-plan only
    // inherited preferences, leaving deliberate choices and past turns alone.
    if(!chosenStyle&&next.message.compositions[0]?.mode==='fallback'){
      turn.style='auto';
      next.message.setView(0,{style:'auto'});
    }
    controls(next);
  }catch{
    next.message.destroy();
    next.row.remove();
    return '这次修改无法完整显示，请检查原图和输入。';
  }
  dismissPicker();
  current.turns.push(turn);
  chats=[current,...chats.filter(c=>c!==current)].slice(0,25);
  store();historyList();
  if(small.matches)sidebar(false);
  if(preference)setDraft(result.kind?{style:choice.value,chart:chart.value}:{style:preference.style,chart:preference.chart});
  else refresh();
  $('#local-notice').hidden=true;
  incomingBoard=next.board;
  requestAnimationFrame(()=>{latest(true);if(!small.matches)input.focus({preventScroll:true})});
}

// Only the most recent, complete, single-series answer is implicit context.
// Older or multi-chart answers remain editable by opening a particular chart.
function currentSeries(){
  if(pending||editing||!current)return;
  const prev=current.turns.at(-1);
  const view=prev&&views.get(prev);
  if(!view||prev.incomplete||messages.lastElementChild!==view.row||!view.message.plan)return;
  const plan=view.message.plan;
  const {blocks}=materializePage(plan.spec);
  const indices=blocks.flatMap((b,i)=>isSeries(b.type)?[i]:[]);
  if(indices.length!==1)return;
  const i=indices[0],data=comparisonData(blocks[i],i,plan);
  if(!data)return;
  const allowed=id=>{
    const choice=view.message.compositions[i];
    const metric=view.message.plan.decision?.displayedMetric;
    return !!view.styles?.has(i)&&choice&&choice.mode!=='fixed'&&
      (!metric||metric==='value')&&
      choice.candidates.some(c=>c.style===id&&c.eligible);
  };
  return {
    turn:prev,view,index:i,data,reading:readingFor(plan.decision),
    save(edits){
      const result=planFollowUp(data,edits);
      if(result.action!=='apply')return result.reason||'请先检查记录。';
      const q=result.edits.map(e=>e.label+'从 '+e.before+data.unit+' 改为 '+e.value+data.unit).join('，')+'。';
      return appendLocal(view,i,result,q);
    },
    applyStyle:{
      allowed,
      set(id){
        if(!allowed(id)||!view.row.isConnected)return '当前图表不适合这个构图。';
        const target=view.styles.get(i);
        if(small.matches)sidebar(false);
        target.select(id);
        requestAnimationFrame(()=>{
          target.button.focus({preventScroll:true});
          view.board.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
        });
      }
    }
  };
}
// Only the latest unambiguous drawing is an implicit edit target. An
// explicit chart button can still address any complete earlier diagram.
function structureSource(view,i){
  if(!view||view.turn.incomplete)return;
  const {turn,message}=view,plan=message.plan;
  const choice=message.compositions[i];
  if(!choice?.structure||plan.decision?.action==='clarify')return;
  const kind=choice.structure;
  const b=plan.spec.blocks[i];
  const block=b.type==='diagram'&&!b.structure?{...b,structure:kind}:b;
  return {
    kind,block,turn,index:i,view,
    question:unpack(turn).text,
    get style(){return message.compositions[i]?.applied},
    save(result,style){
      const from=turn===current?.turns.at(-1)?'':'用第 '+(current.turns.indexOf(turn)+1)+' 轮的图，';
      return appendLocal(view,i,{...result,viewStyle:style},from+result.summary+'。');
    },
    applyStyle(style){
      const item=view.styles.get(i);
      if(!view.row.isConnected||!item||pending||editing)return '请先完成当前回答或编辑。';
      item.select(style);
      if(small.matches)sidebar(false);
      requestAnimationFrame(()=>view.board.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'}));
    }
  };
}
function currentStructure(){
  if(pending||editing||!current)return;
  const view=views.get(current.turns.at(-1));
  if(!view||view.row!==messages.lastElementChild)return;
  const candidates=view.message.compositions.flatMap((p,i)=>p?[i]:[]);
  if(candidates.length===1)return structureSource(view,candidates[0]);
}
function currentReading(){
  if(pending||editing||!current)return;
  const view=views.get(current.turns.at(-1));
  if(!view||view.row!==messages.lastElementChild||view.turn.incomplete)return;
  const candidates=view.message.readings.flatMap((p,index)=>p?[{p,index}]:[]);
  if(candidates.length!==1)return;
  const {p,index}=candidates[0];
  const block=view.message.plan.spec.blocks[index];
  const reading=readingView(p);
  return {view,index,block,reading,
    follow:q=>planReadingFollowUp(block,q,reading),
    save:(result,text)=>appendLocal(view,index,result,text),
    apply(next){
      if(!view.row.isConnected||pending||editing)return '请返回这轮对话再应用。';
      try{
        view.message.setView(index,{reading:next});
        const plan=view.message.readings[index];
        view.styles.get(index)?.reader?.update(plan);
        view.turn.readings={...view.turn.readings,[index]:readingView(plan)};
        store();
      }catch{return '当前原文无法使用这组读法。'}
    }
  };
}
function graphRequest(graph,q){
  const edit=planStructureEdit(graph.block,q);
  return edit.action==='pass'?planStructureQuery(graph.block,q):edit;
}
function tryFollowUp(turn){
  if(savedDraft||attachment)return false;
  const reader=currentReading();
  const graph=reader?undefined:currentStructure();
  const source=reader??graph??currentSeries();
  if(!source)return false;
  const {data,view,index:i}=source;
  const result=reader?reader.follow(turn.q):graph?graphRequest(graph,turn.q):planFollowUp(data,turn.q);
  if(result.action==='pass')return false;
  const problem=result.action==='clarify'?result.reason:appendLocal(view,i,result,turn.q,turn);
  if(problem){
    $('#local-notice span').textContent=problem;
    $('#local-notice').hidden=false;
    input.focus({preventScroll:true});
  }
  return true;
}

function showSources(el,sources){
  const details=add(el,'details',null,'sources');
  const summary=add(details,'summary');
  for(const source of sources){
    let url;
    try{url=new URL(source.url)}catch{continue}
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)continue;
    const link=add(details,'a');
    link.href=url.href;
    link.target='_blank';
    link.rel='noopener noreferrer';
    add(link,'span',source.title||url.hostname);
    add(link,'small',url.hostname.replace(/^www\./,'')+' ↗');
  }
  const count=details.childElementCount-1;
  if(!count)return details.remove();
  summary.innerHTML=icon('globe')+count+' 条搜索来源'+icon('down');
}
function openChat(chat) {
  catalog.clear();
  finishExample();
  incomingBoard=null;
  dismissPicker();
  pending?.abort();
  pending=null;
  editing=null;
  current=chat;
  for(const row of messages.children)row.dispose?.();
  messages.replaceChildren();
  app.classList.toggle('fresh',!current);
  if(small.matches)sidebar(false);
  if($('#history-head').hidden)searchMode(false);
  for(const turn of current?.turns??[]) {
    const view=boardFor(turn);
    try{
      view.board.setAttribute('restored','');
      view.message.render(turn.page);
      controls(view);
    }catch{view.status.textContent='此版本无法恢复这条回答。'}
  }
  const last=chat?.turns.at(-1);
  setDraft(last?.drawing||last?.structure?{}:{style:last?.style,chart:last?.chart});
  historyList();
  latest();
  if(!small.matches)input.focus({preventScroll:true});
}
$('#new').onclick=$('#start').onclick=()=>openChat(null);

// Never pace the JSON protocol like typewriter text. The message stream already
// coalesces writes at the browser's frame boundary. Commit done without a backlog.
function receive({board,message,status,turn},abort) {
  const stream=message.begin({signal:abort.signal,maxChars:40000});
  let frame=0;
  const report=()=>{
    frame=0;
    if(stream.closed)return;
    const block=board.shadowRoot.querySelector('.gb>.block:last-child');
    const {preview,received,expected,nodes,edges,lines,expectedLines}=board.dataset;
    const progress=lines?'已收到 '+lines+(expectedLines?' / '+expectedLines:'')+' 条原文':nodes?'已收到 '+nodes+' 个节点，'+edges+' 条连线':received?'已收到 '+received+(expected?' / '+expected+' 期':' 条记录'):'';
    const label=preview==='writing'?'按提问预留了 '+expectedLines+' 个位置':preview==='periods'?'已排好日期，等待数据':
      preview==='question'?'根据提问预览，'+(progress||'正在生成回答'):
      block?.dataset.type && block.dataset.type!=='text'?'正在绘制'+(progress?' · '+progress:''):
      progress?progress+'，正在写说明':'正在回答';
    if(status.textContent!==label)status.textContent=label;
  };
  if(board.dataset.preview)report();
  const drain=()=>{
    if(document.hidden&&!stream.closed){stream.flush();report()}
  };
  document.addEventListener('visibilitychange',drain);
  stream.signal.addEventListener('abort',()=>{
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',drain);
  },{once:true});
  return {
    get closed(){return stream.closed},signal:stream.signal,
    write(text){
      stream.write(text);
      if(document.hidden)drain();
      else if(!frame)frame=requestAnimationFrame(report);
    },
    retry(){cancelAnimationFrame(frame);frame=0;stream.retry();status.textContent='正在重试'},
    cancel(){stream.cancel()},
    finish(output){
      if(output?.format==='prose')turn.prose=true;
      if(Array.isArray(output?.sources))turn.sources=output.sources;
      return stream.finish(output);
    }
  };
}

function historyFor(turns) {
  const history=[];
  for(const turn of turns.slice(-6).reverse()) {
    const answer=views.get(turn)?.message.plan;
    const page=answer?.notice?answer.spec:turn.derived?{...turn.page,blocks:turn.page.blocks.slice(0,-1)}:turn.page;
    const entry={q:turn.q.slice(0,1500),a:JSON.stringify(page).slice(0,2200)};
    history.unshift(entry);
    if(JSON.stringify(history).length>7800){history.shift();break}
  }
  return history;
}
function failure(error,signal) {
  if(signal.reason?.message==='timeout')return '等待超时，请重试。';
  if(signal.aborted)return '已停止生成';
  if(error.message==='search_failed')return '这次没能获取完整回答，请稍后重试。';
  if(error.message==='429')return '今天的对话额度已用完。每个 IP 每天 10 次，全站每天 100 次，按北京时间零点重置。';
  if(error.message==='503')return '当前使用人数较多，请稍后再试。';
  return '这次回答没有完整生成，请检查网络或重试。';
}
function showFailure(view,msg) {
  view.row.classList.remove('busy');
  view.status.textContent='';
  view.message.destroy();
  add(view.el,'p',msg,msg==='已停止生成'?'stopped':'error');
  const bar=add(view.el,'div',null,'message-actions last-only');
  const again=add(bar,'button','重新生成','again');
  again.insertAdjacentHTML('afterbegin',icon('retry'));
  again.onclick=()=>run(view.turn,view);
  const revise=add(bar,'button','编辑问题','again');
  revise.onclick=()=>edit(view);
}

async function run(turn,previous) {
  if(pending||!turn.q)return;
  if(!online){location.href='https://9963kk.github.io/sayfig/';return}
  dismissPicker();
  const controller=new AbortController();
  pending=controller;
  const chat=current??{turns:[]};
  const replacing=!!previous?.turn.page;
  const history=historyFor(replacing?chat.turns.slice(0,-1):chat.turns);
  const composer=$('#composer');
  const from=current?null:composer.getBoundingClientRect();
  current=chat;
  app.classList.remove('fresh');
  if(!replacing)previous?.row.dispose?.();
  previous?.row.remove();
  const view=boardFor(turn,true);
  incomingBoard=view.board;
  if(editing) {
    const saved=editing.draft;
    editing=null;
    setDraft(saved);
  }else if(!previous&&savedDraft)finishExample(true);
  else if(!previous)setDraft({style:choice.value,chart:chart.value});
  else refresh();
  if(from&&!reduced.matches){
    const dy=from.top-composer.getBoundingClientRect().top;
    composer.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],
      {duration:360,easing:'cubic-bezier(.2,.8,.24,1)'});
  }
  latest(!from);
  if(!small.matches)input.focus({preventScroll:true});
  const timer=setTimeout(()=>controller.abort(new Error('timeout')),90000);
  try{
    const receiver=receive(view,controller);
    const supplied=unpack(turn);
    const question=supplied.file?supplied.text+'\n'+supplied.file.text:supplied.text;
    const draft=!supplied.file&&!prefersText(question)&&readingDraft(question);
    const reading=draft?draft+'-v1':!prefersText(question)&&readingFromQuestion(question)?'source-v1':undefined;
    const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'omit',signal:controller.signal,body:JSON.stringify({question:turn.q,style:reading?'auto':chartOf(turn.chart),planning:'metrics-v1',structures:'links-v1',reading,search:true,history})});
    if(!r.ok)throw Error(String(r.status));
    const result=await consumeSSE(r,receiver,{onSearch(event){
      view.status.textContent=event.phase==='start'?'正在联网搜索':'已找到 '+event.count+' 条来源，正在整理';
    }});
    if(!result)throw Error('cancelled');
    if(pending!==controller)return;
    turn.page=result.spec;
    if(result.warnings.length)turn.incomplete=true;
    if(result.adjustments?.length)turn.adjustments=result.adjustments;
    controls(view);
    if(replacing){chat.turns.pop();previous.row.dispose?.()}
    chat.turns.push(turn);
    if(chat.turns.length===1)chat.title=(unpack(turn).text||turn.fileName||turn.q).replace(/\s+/g,' ').slice(0,45);
    chats=[chat,...chats.filter(c=>c!==chat)].slice(0,25);
    store();historyList();
  }catch(error){
    if(pending!==controller)return;
    incomingBoard=null;
    const msg=failure(error,controller.signal);
    if(replacing){
      view.message.destroy();
      view.row.replaceWith(previous.row);
      notify(msg+' · 已保留原回答');
    }else showFailure(view,msg);
  }finally{
    clearTimeout(timer);
    if(pending===controller){pending=null;refresh()}
  }
}

input.oninput=()=>{$('#local-notice').hidden=true;refresh()};
input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!small.matches) {
    e.preventDefault();
    if(!pending)$('#composer').requestSubmit();
  }
};
$('#composer').onsubmit=e=>{
  e.preventDefault();
  if(pending){pending.abort();return}
  const text=input.value.trim();
  const turn={q:text,style:!graphStyle.hidden?graphStyle.value:!localMode.hidden?'auto':choice.value,
    chart:chart.hidden?'auto':chart.value};
  if(!graphStyle.hidden)turn.drawing=true;
  if(attachment) {
    turn.fileName=attachment.name;
    turn.promptLength=text.length;
    turn.q+=(text?'\n\n':'')+'附件 '+attachment.name+'\n'+attachment.text.trimEnd();
  }
  if(turn.q.length>6000)return notify('问题和附件合计最多 6,000 个字符。');
  if(e.submitter?.id!=='ask-model'&&$('#draft-focus .tasks')){
    $('#local-notice span').textContent='可以先选一个问题，或让模型整理这份材料。';
    $('#local-notice').hidden=false;
    $('#draft-focus button').focus({preventScroll:true});
    return;
  }
  if(e.submitter?.id!=='ask-model'&&tryFollowUp(turn))return;
  run(turn,editing?.view);
};
openChat(null);
const example=takeDraft();
if(example)insertExample(example);
