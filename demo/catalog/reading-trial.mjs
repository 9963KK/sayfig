import {readingPair} from './reading-pair.mjs';
import {mountMessage,materialBlock,planReading,readingView,readingBlock,readingFromQuestion,readingForms,planReadingFollowUp,understand} from '../../dist/chat.js';
import {recheckReading} from '../../dist/material.js';
import {checks,meeting,materials,samplesBySubject,readingPrompt,readingScene,readingRoute} from './readings.mjs';

export function mountReadingTrial(parent,subject,{current,scene,onScene}={}){
  const sample=materials[subject], other=samplesBySubject[subject];
  const check=checks[subject];
  const root=parent.attachShadow({mode:'open'});
  function add(parent,tag,text){
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    parent.append(n);return n;
  }
  add(root,'style',`
    :host{display:block;margin-top:17px;container-type:inline-size}
    *{box-sizing:border-box}
    .line{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
    button,input,textarea{color:inherit;min-width:0;font-size:14px;line-height:1.55;font-family:inherit}
    button{font-size:13px;min-height:34px;padding:6px 13px;border:1px solid #dcdcd4;border-radius:18px;cursor:pointer;background:white}
    button:hover:enabled{background:#efefe9}
    button:focus-visible,textarea:focus-visible,input:focus-visible{outline:2px solid #315da8;outline-offset:2px}
    button:disabled{cursor:default;opacity:.55}
    button[aria-pressed=true],button[aria-pressed=true]:hover:enabled{color:#fff;background:#183629;border-color:#183629}
    details{margin-top:14px}
    summary{cursor:pointer;font-size:14px;color:#41463f;padding:4px 0}
    label,small{display:block;line-height:1.6;color:#586158;font-size:13px}
    input,textarea{padding:8px 10px;background:#fff;border:1px solid #d8d9d5;border-radius:8px;font-size:15px;line-height:1.65}
    input{flex:1;min-width:min(170px,100%)}
    textarea{display:block;resize:vertical;width:100%;margin:6px 0 10px}
    .sheet{margin:12px 0 15px}
    .sheet[hidden],.line[hidden],.pages[hidden]{display:none}
    .pages{min-width:0}
    .comparison{margin-top:9px}
    .comparison small{margin-inline:4px}
    .comparison button:last-child{margin-left:auto}
    .paired{display:grid;gap:14px}
    .paired .sheet{min-width:0;margin-bottom:6px}
    .peer button{margin:10px 0 5px}
    @container (min-width:770px){.paired{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}}
    @container (max-width:640px){.comparison small{order:2;flex-basis:100%}.comparison button{font-size:12px;padding-inline:9px}}
    .play{margin-left:auto}
    .words{max-width:155px;flex:0 1 120px}
    .message{font-size:13px;color:#395244;min-height:1.6em;margin:8px 0}
    .message[data-error]{color:#9b371b}
    .edit{margin:14px 0 8px}
    .edit label{width:100%}
    .save{background:#fff9e5}
    @container (max-width:495px){.play{margin-left:0}.edit input{flex-basis:100%}}
  `);
  const line=()=>{const n=add(root,'div');n.className='line';return n};
  const button=(el,text,run)=>{const b=add(el,'button',text);b.type='button';b.onclick=run;return b};
  const sources=line();
  sources.role='group';sources.ariaLabel='选择原文';
  const examples=subject==='passage'?[check,...(scene&&!scene.startsWith('check-')?[sample,other]:[])]:
    subject==='schedule'?[meeting,check,...(scene&&!/^(?:check|meeting)-/.test(scene)?[sample,other]:[])]:
    [sample,other,...(check?[check]:[])];
  const presets=[...(current?[{name:'本轮原文',text:current.block.items.map(r=>r.text).join('\n'),original:true}]:[]),...examples];
  const switches=presets.map(p=>button(sources,p.name,()=>pick(p)));
  const play=button(sources,'逐行播放',()=>stream?pause():start());
  play.className='play';
  const mask=button(sources,'先看图',()=>firstLook(!masked));
  mask.ariaPressed='false';
  const toggle=button(sources,'对照看');
  const details=add(root,'details');
  add(details,'summary','查看或替换原文');
  add(details,'small',sample.hint+(subject==='lists'||subject==='groups'?' 每行不超过 160 字。':' 可输入 2–12 条，每条不超过 160 字。'));
  const area=add(details,'textarea');
  area.rows=4;area.maxLength=3000;area.ariaLabel='原文内容';
  let criteria;
  if(subject==='options'){
    criteria=add(details,'input');criteria.ariaLabel='必须具备的条件';
    criteria.placeholder='必须具备的条件';criteria.style.cssText='display:block;width:100%;margin-bottom:10px';
  }
  const apply=button(details,'按原文重画',()=>{if(renderText())details.open=false});
  const undo=button(details,'恢复原文',()=>pick(source));
  const grid=add(root,'div');grid.className='pages';
  const sheet=add(grid,'div');sheet.className='sheet';
  const pair=readingPair({root,grid,toggle,add,button,primary:()=>message,sync,info:(...args)=>info(...args)});
  const motifBar=subject==='passage'?line():null;
  let motif;
  if(motifBar){
    add(motifBar,'small','按原词查找');
    motif=add(motifBar,'input');motif.className='words';motif.ariaLabel='要找的原词';motif.maxLength=12;
    const locate=()=>motif.value.trim()?applyEdit('追踪「'+motif.value.trim()+'」'):info('请输入要查找的原词。',true);
    button(motifBar,'标出位置',locate);
    motif.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)locate()};
  }
  const edit=line();edit.classList.add('edit');
  add(edit,'label','接着问，或改动一处');
  const input=add(edit,'input');input.ariaLabel='本地追问或修改';input.maxLength=280;
  const submit=button(edit,'在图上试',()=>applyEdit(input.value));
  const back=button(edit,'撤销',()=>{if(history.length)show(history.pop(),'已恢复上一步。')});
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit.click()};
  const report=add(root,'div');report.role='status';report.className='message';
  const save=current?button(root,'应用到本轮画布',saveToChat):undefined;
  if(save)save.className='save';
  let stream,timer,message,source,block,history=[],dirty=false,masked=false;
  const selected=()=>message?.readings[0];
  const info=(s,error=false)=>{report.textContent=s;report.toggleAttribute('data-error',error)};
  const asBlock=()=>{
    const p=selected();
    if(!p)return;
    return readingBlock(p,block.id);
  };
  const original=()=>current&&block&&JSON.stringify(current.block.items)===JSON.stringify(block.items)&&
    JSON.stringify(current.block.requirements)===JSON.stringify(block.requirements);
  function firstLook(hide,announce=true){
    const p=selected();
    masked=!!(hide&&p&&p.lens!=='source'&&!stream&&!dirty);
    message.board.toggleAttribute('data-first-look',masked);
    pair.reveal(masked);
    mask.ariaPressed=String(masked);
    mask.textContent=masked?'揭开答案':'先看图';
    mask.hidden=!p||p.lens==='source';
    if(masked){
      details.open=false;
      message.board.shadowRoot.querySelector('[data-record][aria-pressed="true"]')?.click();
    }
    if(announce)info(masked?'收起结论和部分提示。试着从图形读出答案，点图可核对原句。':'已显示原文与结论。');
  }
  function sync(){
    block=asBlock();
    const p=selected();
    if(criteria)criteria.value=p?.requirements?.join('、')??'';
    if(motif)motif.value=p?.motif??'';
    if(save){save.hidden=!source.original;save.textContent=original()?'应用到本轮画布':'作为新一轮保留'}
    back.disabled=!history.length;
    pair.update(block);
    firstLook(masked,false);
    if(!source.original&&!history.length&&!dirty&&p)
      onScene?.((source===check?'check-':source===meeting?'meeting-':'')+readingScene(p,source===other)+pair.suffix());
  }
  function show(next,note){
    pause();
    masked=false;
    message?.destroy();
    message=mountMessage(sheet,{onViewChange(){sync();info('只切换读法，原文未改动。')},onError:()=>info('图片导出失败，请重试。',true)});
    message.render({blocks:[next]});
    grid.hidden=false;
    block=next;
    area.value=next.items.map(row=>row.text).join('\n');
    dirty=false;
    enabled(true);
    sync();
    info(note);
  }
  function pick(p,route){
    pause();source=p;history=[];dirty=false;
    if(p===check)route=route?.replace(/^check-/,'');
    if(p===meeting)route=route?.replace(/^meeting-/,'');
    pair.route(route);
    switches.forEach((b,i)=>b.ariaPressed=String(presets[i]===p));
    const base=p.original?readingBlock(planReading(current.block,current.reading),current.block.id):materialBlock({subject,text:p.text,requirements:p.requirements,
      ...(p===meeting?{lens:'venue'}:p===check?(subject==='passage'?{lens:'source',motif:'登记'}:{lens:p.lens??(subject==='options'?'gaps':'venue')}):
        subject==='passage'?{lens:'echo',motif:p===other?'风':'灯'}:subject==='groups'?{lens:'exactly'}:{})});
    let next=base;
    if(route&&!p.original){
      const view=readingRoute(route,planReading(base));
      if(view&&planReading(base,view))next={...base,...view};
    }
    input.value=p.example??(p.original?{groups:'哪些项恰好出现在两组？',sources:'核对各来源',rates:'看看两项对照',lists:'两份清单都列出了什么？',revisions:'逐条核对更正记录',directions:'按方位查看',options:'查看待确认项',schedule:'哪些活动时间重叠？',passage:'看看句子节奏',voices:'查看各方原话'}[subject]:sample.example);
    show(next,'本机试读，可逐行播放或切换重点。');
  }
  function renderText(){
    const text=area.value;
    if(subject==='rates'||subject==='sources'||subject==='groups'){
      const d=understand({question:text});
      if(d.intent===subject&&d.action==='clarify'&&!d.prompts?.length){
        info(d.reason,true);
        area.focus();return false;
      }
    }
    const requirements=criteria?.value.split(/[、，,]/).map(v=>v.trim());
    const next=materialBlock({subject,text,lens:'source',requirements,origin:block.origin});
    if(!next){
      info(subject==='rates'||subject==='sources'||subject==='groups'?sample.hint:subject==='lists'?'请写两行，每行一个清单名和冒号，用顿号分开 1 到 12 项。同一份内不能重名，别用「等」省略项目。':'有内容无法逐条核对，请检查原文格式和条数。',true);
      area.focus();return false;
    }
    const previous=selected(),updated=recheckReading(next,previous);
    history.push(block);
    show(updated?.block??next,updated?'原文已更新，沿用当前重点。':
      '新材料缺少核对「'+previous.goal.label+'」的依据。已保留原文，可补充记录或选择其他问题。');
    return true;
  }
  function applyEdit(q){
    if(stream||dirty){info('请先停止播放或按原文重画。',true);return}
    const answer=planReadingFollowUp(block,q);
    if(!answer.spec){
      info(answer.reason??'本机支持切换重点和逐条修改，其他问题可带入对话。',true);return;
    }
    history.push(block);
    show(answer.spec.blocks[0],answer.action==='apply'?'这一条已修改，画面已按新内容重画。':'已沿用同一份原文。');
  }
  area.oninput=()=>{
    dirty=true;grid.hidden=true;pair.enable(false);play.disabled=mask.disabled=submit.disabled=true;
    if(save)save.disabled=true;
    info('原文正在编辑，点「按原文重画」后继续。');
  };
  if(criteria)criteria.oninput=area.oninput;
  function enabled(active){
    pair.enable(active&&!dirty);
    play.textContent=active?'逐行播放':'停止播放';
    play.disabled=active&&dirty;
    for(const el of [mask,undo,area,criteria,apply,input,submit,back,save,...motifBar?.querySelectorAll('input,button')??[]]){
      if(el)el.disabled=!active;
    }
    if(active){back.disabled=!history.length;if(dirty){submit.disabled=true;if(save)save.disabled=true}}
  }
  function start(){
    if(dirty)return;
    firstLook(false,false);
    const {items,...head}=block;
    stream=message.begin();pair.begin();
    enabled(false);
    stream.write('{"blocks":['+JSON.stringify(head).slice(0,-1)+',"items":[');
    let n=0;
    function advance(){
      if(!stream)return;
      if(n<items.length){
        const fragment=(n?',':'')+JSON.stringify(items[n++]);
        stream.write(fragment);stream.flush();
        pair.write(fragment);
        info('正在逐行读取原文 · '+n+' / '+items.length);
        timer=setTimeout(advance,680);
        return;
      }
      stream.write(']}]}');
      stream.finish();pair.finish();stream=undefined;enabled(true);sync();info('原文已收齐，显示完整结论。');
    }
    advance();
  }
  function pause(){
    if(!stream)return;
    clearTimeout(timer);stream.cancel();pair.cancel();stream=undefined;
    enabled(true);info('已停止播放，恢复上次完整画面。');
  }
  function saveToChat(){
    if(!current||dirty||stream)return;
    const p=selected();
    const error=original()?current.apply(readingView(p)):
      current.save({spec:{blocks:[block]},action:'apply'},'使用功能清单里改好的'+({groups:'多组清单',sources:'来源记录',rates:'人数记录',lists:'清单',revisions:'公告',directions:'方位',options:'筛选条件',schedule:'日程',passage:'短文',voices:'发言'})[subject]+'。');
    if(error)info(error,true);
  }
  function preview(view){
    if(dirty||stream){info('请先按原文重画或停止播放，再从试读结果过来。',true);return}
    const plan=planReading(block,view);
    if(!plan||plan.form!==view.form){
      info('这份材料不支持试读时的画法，已保留原来的画面。',true);return;
    }
    show(readingBlock(plan,block.id),'正在用试读建议核对这份材料。只在这里预览，原对话未改动。');
  }
  function draft(){
    if(stream||dirty)return;
    const p=selected();
    const text=readingPrompt(p,readingForms);
    const fresh=readingFromQuestion(text);
    const match=fresh&&planReading(fresh.block);
    if(!match||match.subject!==p.subject||match.form!==p.form||match.lens!==p.lens||match.change!==p.change||
       (p.lens!=='source'&&p.rank!==match.rank)||
       JSON.stringify(match.groups?.query)!==JSON.stringify(p.groups?.query)||
       JSON.stringify(match.lines)!==JSON.stringify(p.lines)||
       JSON.stringify(match.requirements)!==JSON.stringify(p.requirements)||
       (p.lens==='around'&&match.directions.anchor!==p.directions.anchor)||
       (p.lens==='rhythm'&&match.emphasis!==p.emphasis)||
       (p.lens==='echo'&&match.motif!==p.motif)){
      info('提问和当前画面无法一一对应，请检查原文和条件。',true);return;
    }
    return {text};
  }
  const chosen=scene?subject==='schedule'&&scene.startsWith('meeting-')?meeting:scene.startsWith('check-')&&check?check:scene.startsWith('alt-')?other:sample:presets[0];
  pick(chosen,scene);
  return {draft,pause,preview,destroy(){pause();pair.destroy();message?.destroy()},get personal(){return !!source.original}};
}
