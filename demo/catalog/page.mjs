import '../../dist/element.js';
import { garden } from '../art/garden.mjs';
import { sections, week, notes, report } from './data.mjs';
import { illustration, mark } from './marks.mjs';

const $ = selector => document.querySelector(selector);
const repo = 'https://github.com/9963KK/sayfig/blob/main/';
const query = $('#query'), category = $('#category'), toggle = $('#toggle');
const list = $('#list'), aside = $('aside');
const entries = [], filters = [];
const labels = {component:'内置组件', art:'艺术风格 自定义组件', layout:'版式', theme:'主题', api:'API'};
const apiAnchors = {component:'内置组件', layout:'040-版式', theme:'030-风格和图表'};
const all = sections.flatMap(section => section.rows);
const count = kind => all.filter(row => row.kind === kind).length;
$('#intro').textContent = count('component')+' 种内置组件 · '+count('layout')+' 种版式 · '+count('theme')+' 套主题 · '+count('art')+' 种艺术构图示例';
$('#illustration').innerHTML = illustration();

function add(parent,tag,text,cls) {
  const el = document.createElement(tag);
  if(text) el.textContent = text;
  if(cls) el.className = cls;
  parent.append(el);
  return el;
}
for(const note of notes) add($('#scope ul'),'li',note);

function snippet(parent,text,type) {
  const details = add(parent,'details',null,'snippet');
  add(details,'summary','查看'+type);
  const copy = add(details,'button','复制'+type);
  const code = add(details,'pre',text);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = '已复制';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(code);
      copy.textContent = '已选中，请复制';
    }
    setTimeout(()=>copy.textContent='复制'+type,2200);
  };
}

// Reuse the actual artwork. Scrubbing draws only the days already selected.
function artPreview(parent,row) {
  const box = add(parent,'figure',null,'box');
  const pic = add(box,'div',null,'art');
  const controls = add(box,'figcaption',null,'controls');
  const play = add(controls,'button','逐日播放');
  const input = add(controls,'input');
  Object.assign(input,{type:'range',min:'1',max:'7',value:'7'});
  input.setAttribute('aria-label',row.name+'已收到的天数');
  const output = add(controls,'output');
  let timer, narrow;
  function draw() {
    const km = week.slice(0,Number(input.value));
    narrow = pic.clientWidth < 470;
    pic.innerHTML = garden(km,row.id,narrow,true);
    output.textContent = km.length+' / 7 天 · '+km.reduce((a,b)=>a+b,0)+' 页';
  }
  function stop() {
    clearInterval(timer);
    timer = undefined;
    play.textContent = input.value === '7' ? '逐日播放' : '继续播放';
  }
  input.oninput = () => { stop(); draw(); };
  play.onclick = () => {
    if(timer) return stop();
    if(input.value==='7') input.value = '1';
    draw();
    play.textContent = '暂停播放';
    timer = setInterval(()=>{
      input.stepUp();
      draw();
      if(input.value==='7') stop();
    },700);
  };
  draw();
  new ResizeObserver(()=>{
    if(pic.clientWidth && narrow !== (pic.clientWidth < 470)) draw();
  }).observe(pic);
  return stop;
}

function streamPreview(parent,board) {
  const controls = add(parent,'div',null,'controls');
  const play = add(controls,'button','分段播放');
  const output = add(controls,'output','已显示完整数据');
  let timer, stream;
  function cancel() {
    if(!timer) return;
    clearInterval(timer);
    timer = undefined;
    stream.cancel();
    play.textContent = '分段播放';
    output.textContent = '已恢复完整数据';
  }
  play.onclick = () => {
    if(timer) return cancel();
    stream=board.begin();
    play.textContent='取消预览';
    stream.write('{"blocks":[{"type":"trend","unit":"页","items":[');
    let i=0;
    const tick = () => {
      stream.write((i?',':'')+JSON.stringify(report.blocks[1].items[i]));
      stream.flush();
      output.textContent = '已接收 '+(++i)+' / 7 条';
      if(i===7) {
        stream.write(']}]}');
        stream.finish();
        clearInterval(timer);
        timer=undefined;
        output.textContent = '已提交 7 条记录';
        play.textContent = '分段播放';
      }
    };
    tick();
    timer = setInterval(tick,650);
  };
  return cancel;
}

function preview(parent,row) {
  add(parent,'p',row.detail);
  if(row.fields) {
    const fields=add(parent,'div',null,'fields');
    for(const field of row.fields) add(fields,'span',field);
  }
  let stop;
  if(row.kind==='art') stop=artPreview(parent,row);
  if(row.spec || row.id==='stream') {
    const box=add(parent,'div',null,'box');
    const board=add(box,'gen-board');
    board.setAttribute('theme','classic');
    board.setAttribute('aria-label',row.name+'预览');
    const attribute=['theme','layout'].includes(row.kind);
    if(attribute) board.setAttribute(row.kind,row.id);
    board.update(row.spec ?? {blocks:[report.blocks[1]]},{final:true});
    if(row.id==='stream') stop=streamPreview(box,board);
    if(row.id==='actions') {
      const log=add(parent,'div',null,'response');
      log.setAttribute('role','status');
      for(const name of ['genui-ask','genui-open']) {
        board.addEventListener(name,e=>log.textContent=name+' '+JSON.stringify(e.detail));
      }
    }
    if(attribute) add(parent,'code','<gen-board '+row.kind+'="'+row.id+'"></gen-board>');
    if(row.spec) snippet(parent,JSON.stringify(row.spec,null,2),' JSON');
  }
  const meta=add(parent,'div',null,'meta');
  const demo={composition:'composition',understand:'understand','period-comparison':'compare'}[row.id];
  if(demo)add(meta,'a','打开示例 ↗').href=location.protocol==='file:'?demo+'.html':'../'+demo+'/';
  const link=add(meta,'a',row.source?'查看实现 ↗':'查看 API 手册 ↗');
  link.href=repo+(row.source ?? 'docs/API.zh-CN.md#'+apiAnchors[row.kind]);
  const anchor=add(meta,'a','定位到这一项 #');
  anchor.href='#'+row.id;
  return stop;
}

function filterButton(id,name) {
  const button=add(aside,'button',name);
  const counter=add(button,'span',null,'mono');
  const option=add(category,'option',name);
  option.value=id;
  button.onclick=()=>{ category.value=id; applyFilter(true); };
  filters.push({id,button,counter});
}

filterButton('all','全部条目');
for(const section of sections) {
  if(['art','layouts','streaming'].includes(section.id)) add(aside,'div',null,'divide');
  filterButton(section.id,section.name);
  const panel=add(list,'section');
  const title=add(panel,'div',null,'heading');
  add(title,'h2',section.name);
  add(title,'p',section.note,'help');
  for(const [i,row] of section.rows.entries()) {
    const el=add(panel,'details',null,'entry');
    el.id=row.id;
    const trigger=add(el,'summary');
    add(trigger,'span',null,'swatch').innerHTML=mark(row,i);
    add(trigger,'span',row.name,'name');
    add(trigger,'span',row.summary,'summary');
    add(trigger,'span',row.key,'key mono');
    const body=add(el,'div',null,'body');
    const search=[section.name,labels[row.kind],row.id,row.name,row.key,row.summary,row.detail,...(row.fields??[])].join(' ').toLowerCase();
    const item={el,section:section.id,search,panel};
    entries.push(item);
    el.ontoggle=()=>{
      if(el.open && !body.childElementCount) item.stop=preview(body,row);
      if(!el.open) item.stop?.();
      updateToggle();
    };
  }
}
add(aside,'a','使用范围 ↓','scope').href='#scope';

function updateToggle() {
  const visible=entries.filter(item=>!item.el.hidden);
  toggle.disabled=!visible.length;
  toggle.textContent=visible.length && visible.every(item=>item.el.open) ? '收起全部' : '展开全部';
}

function applyFilter(scroll=false) {
  const words=query.value.trim().toLowerCase().split(/\s+/);
  const hits={all:0};
  let visible=0;
  for(const item of entries) {
    const matches=words.every(word=>item.search.includes(word));
    if(matches) {
      hits.all++;
      hits[item.section]=(hits[item.section]??0)+1;
    }
    item.el.hidden=!matches || (category.value!=='all' && category.value!==item.section);
    if(item.el.hidden) item.stop?.();
    else visible++;
    item.panel.hidden=(category.value!=='all' && category.value!==item.section) || !hits[item.section];
  }
  for(const f of filters) {
    f.button.setAttribute('aria-pressed',String(category.value===f.id));
    f.counter.textContent=hits[f.id]??0;
    f.button.disabled=f.id!=='all' && !hits[f.id] && category.value!==f.id;
  }
  const empty=$('#empty');
  empty.hidden=visible!==0;
  if(!visible){
    const elsewhere=hits.all>0;
    empty.querySelector('h2').textContent=elsewhere?'当前分类没有匹配项':'没有符合条件的条目';
    empty.querySelector('p').textContent=elsewhere?'其他分类中有 '+hits.all+' 项符合搜索条件。':
      '可以换个关键词，或清除筛选后查看完整清单。';
    const action=empty.querySelector('button');
    action.textContent=elsewhere?'查看全部匹配项':'清除筛选';
    action.onclick=()=>{
      category.value='all';
      if(!elsewhere)query.value='';
      applyFilter(true);
      query.focus({preventScroll:true});
    };
  }
  $('#total').textContent=visible+' 项';
  updateToggle();
  if(scroll && $('.tools').getBoundingClientRect().top<=0) list.scrollIntoView({block:'start'});
}
query.oninput=()=>applyFilter(true);
category.onchange=()=>applyFilter(true);
toggle.onclick=()=>{
  const open=entries.some(item=>!item.el.hidden && !item.el.open);
  for(const {el} of entries) if(!el.hidden) el.open=open;
  updateToggle();
};
function locate() {
  const entry=entries.find(({el})=>'#'+el.id===location.hash);
  if(!entry) return;
  if(entry.el.hidden) {
    category.value='all';
    query.value='';
    applyFilter();
  }
  entry.el.open=true;
  entry.el.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',locate);
applyFilter();
locate();
