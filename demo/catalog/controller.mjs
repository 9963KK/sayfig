import {mountEvaluation} from './evaluation.mjs';
import {evaluationLinks} from './evaluation-sets.mjs';
import {creativePrompts} from './readings.mjs';
import {mountReadingTrial} from './reading-trial.mjs';
import {mountStructureTrial} from './structure-trial.mjs';
import {mountMessage} from '../../dist/chat.js';
import {sharedSeries,trialSeries} from './series.mjs';
import {trialFor} from './previews.mjs';
import {adjacent,artOptions,available,tasks} from '../composition/model.mjs';
import {maxDraft} from './handoff.mjs';
import { garden } from '../art/garden.mjs';
import { sections, week, notes } from './data.mjs';
import { illustration, mark } from './marks.mjs';

export function mountCatalog(root, {useDraft}={}){
  const $=s=>root.querySelector(s);
  const embedded=root!==document;
  let graph,material,example=sharedSeries(), sales=example, active, personal, trial, switcher, description;
  const site='https://9963kk.github.io/sayfig/features/';
  const share=(row,scene)=>'#'+row.id+(scene?'/'+scene:'');
  const repo = 'https://github.com/9963KK/sayfig/blob/main/';
  const query = $('#query'), category = $('#category'), toggle = $('#toggle');
  const list = $('#list'), aside = $('aside');
  const entries = [], filters = [];
  const labels = {component:'内置组件', art:'艺术风格 自定义组件', layout:'版式', theme:'主题', api:'API'};
  const apiAnchors = {component:'内置组件', layout:'040-版式', theme:'030-风格和图表'};
  const all = sections.flatMap(section => section.rows);
  const count = kind => all.filter(row => row.kind === kind).length;
  $('#intro').textContent = count('component')+' 种内置组件 · '+count('layout')+' 种版式 · '+count('theme')+' 套主题 · 图表、关系与原文';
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

  function streamPreview(parent,reading) {
    const task=reading&&reading!=='overview'&&available(sales.sample,reading)?reading:'trend';
    const [goal,question]=tasks[task];
    const chart=add(parent,'div',null,'drawing');
    const message=mountMessage(chart,{controls:false,composition:{auto:true,...artOptions(sales.sample,task)},context:{question}});
    const controls = add(parent,'div',null,'controls');
    const play = add(controls,'button','分段播放');
    const output = add(controls,'output');
    function render(){
      message.render({blocks:[{type:'trend',id:'sales',unit:sales.unit,measure:'value',relation:'ordered',items:sales.items}]});
      const decision=message.plan?.decision;
      chart.hidden=play.disabled=decision?.action==='clarify';
      output.textContent=chart.hidden?decision.reason:goal+' · '+sales.items.length+' 期原值';
    }
    render();
    let timer, stream;
    function cancel() {
      if(!timer) return;
      clearInterval(timer);
      timer = undefined;
      stream.cancel();
      play.textContent = '分段播放';
      output.textContent = goal+' · 已恢复完整数据';
    }
    const release=sales.observe(()=>{cancel();render()});
    play.onclick = () => {
      if(timer) return cancel();
      const rows=sales.items;
      stream=message.begin({periods:rows.map(row=>row.label)});
      play.textContent='取消预览';
      stream.write('{"blocks":[{"type":"trend","id":"sales","measure":"value","unit":'+JSON.stringify(sales.unit)+',"relation":"ordered","items":[');
      let i=0;
      const tick = () => {
        stream.write((i?',':'')+JSON.stringify(rows[i]));
        stream.flush();
        output.textContent = goal+' · 已接收 '+(++i)+' / '+rows.length+' 条 · '+
          (adjacent(task)&&i===1?'等待下一期':rows[i-1].label);
        if(i===rows.length) {
          stream.write(']}]}');
          stream.finish();
          clearInterval(timer);
          timer=undefined;
          output.textContent = goal+' · 已提交 '+rows.length+' 条记录';
          play.textContent = '分段播放';
        }
      };
      tick();
      timer = setInterval(tick,650);
    };
    return {
      pause:cancel,
      get reading(){return task},
      draft(){return {text:sales.sample.name+'。'+sales.text+question}},
      destroy(){release();cancel();message.destroy()}
    };
  }

  function preview(parent,row,entry) {
    const conversational=entry.section==='conversation';
    const structural=entry.section==='connections';
    const fromWords=entry.section==='readings';
    if(!conversational&&!structural&&!fromWords&&row.id!=='evaluation')add(parent,'p',row.detail);
    if(row.fields) {
      const fields=add(parent,'div',null,'fields');
      for(const field of row.fields) add(fields,'span',field);
    }
    let stop;
    if(row.kind==='art') stop=artPreview(parent,row);
    const reading=entry.reading??(sales===personal?active?.reading:undefined);
    const onScene=value=>{
      entry.scene=value;
      if(entry.anchor)entry.anchor.href=(embedded?site:'')+share(row,value);
      if(!embedded&&location.hash.split('/')[0]==='#'+row.id)
        try{history.replaceState(history.state,'',share(row,value))}catch{}
    };
    if(conversational){
      const trial=trialFor(row.id,parent,{
        scene:entry.scene??'',sales,reading,applyStyle:sales===personal?active?.applyStyle:undefined,
        onScene
      });
      entry.trial=trial;
      stop=()=>trial?.pause?.();
    }
    if(row.id==='evaluation'){
      entry.trial=mountEvaluation(add(parent,'div',null,'try-here'),{scene:entry.scene,onScene,previewReading});
      stop=entry.trial.pause;
    }
    if(fromWords){
      const subject=row.id.slice(5);
      entry.trial=mountReadingTrial(add(parent,'div',null,'try-here'),subject,{
        current:material?.block.subject===subject?material:undefined,scene:entry.scene,onScene
      });
      stop=entry.trial.pause;
    }
    if(structural){
      const kind=row.id.slice(4);
      entry.trial=mountStructureTrial(add(parent,'div',null,'try-here'),kind,{
        current:graph?.kind===kind?graph:undefined,scene:entry.scene,onScene
      });
      stop=entry.trial.pause;
    }
    if(row.id==='stream'){
      entry.trial=streamPreview(add(parent,'div',null,'box'),reading);
      stop=entry.trial.pause;
    }
    if(row.spec) {
      const box=add(parent,'div',null,'box');
      const board=add(box,'gen-board');
      board.setAttribute('theme','classic');
      board.setAttribute('aria-label',row.name+'预览');
      const attribute=['theme','layout'].includes(row.kind);
      if(attribute) board.setAttribute(row.kind,row.id);
      board.update(row.spec,{final:true});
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
    if(conversational||structural||fromWords){
      const actions=add(parent,'div',null,'handoff');
      const button=add(actions,'button','带入对话');
      const nextIndex=entry.group.rows.indexOf(row)+1;
      const nextRow=entry.group.rows[nextIndex];
      if(nextRow&&conversational){
        const next=add(actions,'button','接着试「'+nextRow.name+'」','continue');
        next.onclick=()=>{
          const carry=entry.trial?.shared===false;
          const other=carry&&trialSeries(entry.trial.records);
          if(carry&&!other){
            hint.textContent='后续比较需要 3 至 12 期连续、同单位的非负原值。也可以直接带入对话。';
            return;
          }
          const goal=entry.trial.reading;
          entry.el.open=false;
          entry.stop?.();
          if(other){
            trial=other;
            chooseSeries(trial);
          }
          // Carry the question as well as the observations. A previously
          // visited sample must not change which quantity is drawn.
          const target=entries.find(e=>e.row===nextRow);
          releaseTrial(target);
          target.reading=goal;
          if(!embedded)history.replaceState(history.state,'','#'+nextRow.id);
          locate('#'+nextRow.id);
        };
      }
      if(row.id==='period-comparison'&&sales===personal){
        const save=add(actions,'button','保留为新一轮','keep-trial');
        const update=()=>{save.hidden=!sales.changed};
        entry.release=sales.observe(update);
        update();
        save.onclick=()=>{
          if(!entry.trial.shared){hint.textContent='请先停止播放、显示数字并核对记录。';return}
          const error=active.save(sales.edits);
          if(error)hint.textContent=error;
        };
      }
      const task=evaluationLinks[row.id];
      if(task){
        const test=add(actions,'button','试读同类题','try-evaluation');
        test.onclick=()=>{
          entry.stop?.();
          const target='#evaluation/'+task;
          if(!embedded)history.replaceState(history.state,'',target);
          locate(target);
        };
      }
      const creative=fromWords&&creativePrompts[row.id];
      if(creative){
        const compose=add(actions,'button',creative.label,'continue');
        compose.onclick=()=>{entry.stop?.();transfer({text:creative.text},creative.label)};
      }
      const hint=add(actions,'span','带入后可编辑，确认发送才会提交。');
      hint.setAttribute('role','status');
      button.onclick=()=>transfer(entry.trial?.draft(),row.name);
      async function transfer(next,label){
        if(!next){hint.textContent='请先停止播放并检查输入的数据。';return}
        if(next.text.length>maxDraft){hint.textContent='内容较长，请将示例缩短到 '+maxDraft+' 个字符。';return}
        const outcome=useDraft?.(next,label);
        if(outcome===true)return;
        if(typeof outcome==='string'){hint.textContent=outcome;return}
        try{
          await navigator.clipboard.writeText(next.text);
          hint.textContent='已复制这组提问，可以粘贴到对话中。';
        }catch{
          const box=actions.querySelector('textarea')??add(actions,'textarea');
          box.setAttribute('aria-label','可复制的示例提问');
          box.readOnly=true;box.value=next.text;box.select();
          hint.textContent='请复制选中的提问，粘贴到对话中。';
        }
      };
      add(parent,'p',row.detail+'　'+row.key,'usage-note');
    }
    const meta=add(parent,'div',null,'meta');
    const link=add(meta,'a',row.source?'查看实现 ↗':'查看 API 手册 ↗');
    link.href=repo+(row.source ?? 'docs/API.zh-CN.md#'+apiAnchors[row.kind]);
    link.target='_blank';link.rel='noopener';
    if(row.id==='evaluation'||row.id==='read-lists'||row.id==='read-rates'||row.id==='read-sources'||row.id==='read-groups'){
      const log=add(meta,'a','探索总览与实验记录 ↗');
      log.href=repo+'docs/EXPERIMENTS.zh-CN.md';
      log.target='_blank';log.rel='noopener';
    }
    const anchor=entry.anchor=add(meta,'a',embedded?'复制功能链接':'定位到这一项 #');
    anchor.href=(embedded?site:'')+share(row,entry.scene);
    if(embedded)anchor.onclick=async event=>{
      event.preventDefault();
      try{await navigator.clipboard.writeText(anchor.href);anchor.textContent='已复制';setTimeout(()=>anchor.textContent='复制功能链接',1500)}
      catch{anchor.textContent='请长按链接复制'}
    };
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
    const panel=add(list,'section');panel.dataset.group=section.id;
    const title=add(panel,'div',null,'heading');
    add(title,'h2',section.name);
    const note=add(title,'p',section.note,'help');
    if(section.id==='conversation'){
      description=note;
      switcher=add(panel,'div',null,'series-switch');
      switcher.hidden=true;
      switcher.setAttribute('role','group');
      switcher.setAttribute('aria-label','四项演示共用的记录');
    }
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
      const item={el,section:section.id,group:section,search,panel,body,row};
      entries.push(item);
      el.ontoggle=()=>{
        if(el.open && !body.childElementCount) item.stop=preview(body,row,item);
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
  function previewReading(subject,view){
    // Keep this reader's edits and source. Only the chosen view crosses
    // from the evaluation, never its example, answers or session.
    const entry=entries.find(e=>e.row.id==='read-'+subject);
    if(!entry)return;
    const target=share(entry.row,entry.scene);
    if(!embedded)history.replaceState(history.state,'',target);
    locate(target);
    entry.el.querySelector('summary').focus({preventScroll:true});
    entry.trial.preview(view);
  }
  function locate(hash=location.hash,personal=false) {
    const [name,raw]=hash.split('/');
    const scene=raw&&/^[a-z0-9-]{1,52}$/.test(raw)?raw:'';
    const entry=entries.find(({el})=>'#'+el.id===name);
    if(!entry) return;
    if(entry.el.hidden) {
      category.value='all';
      query.value='';
      applyFilter();
    }
    const changeScene=(scene||['connections','readings'].includes(entry.section)&&!embedded)&&scene!==(entry.scene??'');
    if(entry.trial&&(changeScene||personal&&!entry.trial.personal))releaseTrial(entry);
    if(scene)entry.scene=scene;
    entry.el.open=true;
    if(!entry.body.childElementCount)entry.stop=preview(entry.body,entry.row,entry);
    entry.el.scrollIntoView({block:'start'});
  }
  if(!embedded)window.addEventListener('hashchange',()=>locate());
  else{
    for(const link of root.querySelectorAll('aside a[href="#scope"],footer a[href="#top"]')){
      link.onclick=e=>{e.preventDefault();$(link.hash)?.scrollIntoView({block:'start'})};
    }
  }
  function releaseTrial(entry){
    entry.release?.();
    entry.trial?.destroy();
    entry.trial=entry.stop=entry.release=entry.scene=entry.anchor=entry.reading=undefined;
    entry.body.replaceChildren();
  }
  function chooseSeries(next){
    if(!next)return;
    const group=entries.filter(entry=>entry.section==='conversation');
    switcher.hidden=!personal&&!trial;
    switcher.replaceChildren();
    for(const source of [personal,trial,example].filter(Boolean)){
      const button=add(switcher,'button',source===example?'面包店示例':source.sample.name);
      button.setAttribute('aria-pressed',String(source===next));
      button.onclick=()=>{chooseSeries(source);switcher.querySelector('[aria-pressed=true]').focus({preventScroll:true})};
    }
    if(sales===next)return;
    for(const entry of group)releaseTrial(entry);
    sales=next;
    description.textContent=next===personal?'四项共用这张图的 '+next.items.length+' 期原始记录。试算保留在本机。':
      next===trial?'四项沿用刚才的 '+next.items.length+' 期记录。试用不会改动对话原图。':group[0].group.note;
    for(const entry of group)if(entry.el.open)entry.stop=preview(entry.body,entry.row,entry);
  }
  function setMaterial(source){
    if(source?.view.turn===material?.view.turn&&JSON.stringify(source?.reading)===JSON.stringify(material?.reading))return;
    const subjects=new Set([source?.block.subject,material?.block.subject]);
    material=source;
    for(const entry of entries){
      if(entry.section!=='readings'||!subjects.has(entry.row.id.slice(5)))continue;
      releaseTrial(entry);
      if(entry.el.open)entry.stop=preview(entry.body,entry.row,entry);
    }
  }
  function setGraph(source){
    if(graph?.turn===source?.turn&&graph?.style===source?.style&&graph?.index===source?.index)return;
    const kinds=new Set([graph?.kind,source?.kind]);
    graph=source;
    for(const entry of entries){
      if(entry.section!=='connections'||!kinds.has(entry.row.id.slice(4)))continue;
      releaseTrial(entry);
      if(entry.el.open)entry.stop=preview(entry.body,entry.row,entry);
    }
  }
  function setCurrent(source,reset=false){
    if(!reset&&source?.turn===active?.turn&&source?.reading===active?.reading){
      if(sales===personal)entries.find(e=>e.row.id==='composition')?.trial?.refresh?.();
      return;
    }
    active=source;
    personal=source&&sharedSeries(source.data);
    trial=undefined;
    if(reset)example=sharedSeries();
    chooseSeries(personal??example);
  }
  applyFilter();
  if(!embedded)locate();
  return {locate,setCurrent,setGraph,setMaterial,pause(){for(const item of entries)item.stop?.()}};
}
