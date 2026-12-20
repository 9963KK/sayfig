import {mountMessage,understand,readStructure,planStructure,planStructureEdit,structureNames} from '../../dist/chat.js';
import {structures,alternatives} from './structures.mjs';
import {graphQuestions} from './structure-questions.mjs';
import {inlineView} from '../inline.mjs';

export const kindNames={flow:'流程',tree:'层级',network:'关系'};
const verbs={insert:'插入一步',child:'添加成员',move:'移动成员',share:'增加归属',connect:'添加连线',unlink:'移除连线',rename:'重命名'};
function add(parent,tag,text,cls){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  if(tag==='button')el.type='button';
  parent.append(el);
  return el;
}

function stepsOf(block){
  // Re-encode the *same* facts so each frame exercises the production parser.
  // Forward references and loops are sent after their endpoints exist.
  const {nodes,edges,items,layers,...meta}=block;
  const frames=[JSON.stringify({blocks:[meta]}).slice(0,-3)];
  function group(key,rows){
    frames[frames.length-1]+=','+JSON.stringify(key)+':[';
    rows.forEach((row,i)=>frames.push((i?',':'')+JSON.stringify(row)));
    frames[frames.length-1]+=']';
  }
  if(nodes){
    const g=readStructure(block),pending=new Set(g.edges);
    const seen=new Set();
    group('nodes',g.nodes.map(n=>{
      const via=[];
      for(const e of pending)if(e.to===n.id&&seen.has(e.from)){
        const {to,...link}=e;
        via.push(link);
        pending.delete(e);
      }
      seen.add(n.id);
      return via.length?{...n,via}:n;
    }));
    if(pending.size)group('edges',[...pending]);
  }else if(layers)group('layers',layers);
  else group('items',items);
  frames.push('}]}');
  return frames;
}

function draftFor(block){
  const g=readStructure(block);
  const names=new Map(g.nodes.map(n=>[n.id,n.label]));
  const lines=g.edges.map(e=>names.get(e.from)+(e.directed===false?' ↔ ':' → ')+names.get(e.to)+(e.label?'：'+e.label:''));
  return '画一张'+(g.sharedParents?'层级':g.kind==='network'?'协作关系':kindNames[g.kind])+'图。'+lines.join('。')+'。';
}

const css=`
  :host{color:#202420;font:14px/1.65 -apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Noto Sans CJK SC',sans-serif}
  *{box-sizing:border-box} [hidden]{display:none!important}
  .example,.overview,h3,p{margin:0}
  .example{padding:0 0 10px;color:#383c35;line-height:1.9}
  .overview,.result,.activity{color:#646861;font-size:13px;line-height:1.75}
  .overview{margin:3px 0 12px}
  .overview b{font-weight:630;color:#1c2522}
  .activity{min-height:23px}
  .inspect{margin:11px 0 0}
  .inspect .questions{display:flex;gap:8px;flex-wrap:wrap}
  .inspect button{font-size:13px;color:#173c37;max-width:100%;overflow-wrap:anywhere}
  .inspect button[aria-pressed=true]{color:white;background:#173c37}
  .inspect p{white-space:pre-line;margin:6px 3px 11px;font-size:14px;line-height:1.75}
  .toolbar,.source,.forms,.editor,.actions,.format{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
  .toolbar{justify-content:space-between;margin:6px 0 8px}
  .source{margin-bottom:14px}
  button,select,input{color:inherit;font:inherit;background:white;border:1px solid #deded6;min-height:36px;padding:6px 12px;border-radius:11px}
  button,select{cursor:pointer}
  button{border-radius:23px;line-height:1.45}
  button:hover:enabled,select:hover{border-color:#a6a9a4}
  .format button,.source button{font-size:13px}
  button[aria-pressed=true],.primary{background:#212320;color:#fff;border-color:#212320}
  button:disabled{cursor:default;opacity:.48}
  :focus-visible{outline:2px solid #2548bc;outline-offset:3px}
  .drawing{max-width:770px;margin:auto}
  gen-board{--gb-bg:#fffefa;--fg:#181d19;--tile:#f6f5f1;--fg-2:#343a35;--line:#d4d8d2}
  .editor{align-items:end;flex-direction:row;padding:14px 0 7px;margin-top:15px;border-top:1px solid #deded6}
  .editor>label{flex:0 1 128px;min-width:112px}
  .forms{flex:1 1 410px;align-items:end}
  label{display:flex;flex-direction:column;gap:4px;color:#595e57;font-size:12px;min-width:0;flex:1}
  select,input{min-width:0;max-width:100%;width:100%;color:#191b19;padding:6px 8px;font-size:14px;height:39px;line-height:1.55}
  select{padding-right:22px}
  .actions{margin:11px 0 6px}
  .result{margin:2px 0;overflow-wrap:anywhere}
  .result.problem{color:#a2321d}
  .play{border-style:dashed}
  .toolbar button{min-height:34px}
  .poster{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .poster button{font-size:13px}
  @container(max-width:555px){
    .toolbar{gap:10px}.format,.poster,.actions{gap:6px}
    .format button,.poster button,button{font-size:12px;padding:6px 10px}
    .editor>label{flex:1 0 100%}
    .forms>label{flex:1 1 104px}
    input,select{font-size:16px}
    .editor{padding-top:10px;margin-top:12px}
  }
`;

// The catalog and the chart's own editor mount the very same controller.
// The trial's message is disposable. Only an explicit save leaves this scope.
export function mountStructureTrial(host,kind,{current,dialog=false,scene='',onScene}={}){
  const root=inlineView(host,'',css);
  const alternate=alternatives[kind];
  let story=scene===alternate.id?alternate:structures[kind];
  let personal=!!current&&story!==alternate;
  let message,stream,timer,changed,selected,source,base,g,fields,revision,paused;
  const switcher=add(root,'div',null,'source');
  const example=add(root,'p',null,'example');
  const toolbar=add(root,'div',null,'toolbar');
  const format=add(toolbar,'div',null,'format');
  const poster=add(toolbar,'div',null,'poster');
  const replay=add(poster,'button','分步播放','play');
  const download=add(poster,'button','下载 PNG');
  const overview=add(root,'p',null,'overview');
  const chart=add(root,'div',null,'drawing');
  const inspect=add(root,'div',null,'inspect');
  const questions=add(inspect,'div',null,'questions');
  let activeQuestion;
  const reply=add(inspect,'p');
  reply.setAttribute('role','status');
  const activity=add(root,'div',null,'activity');
  activity.setAttribute('role','status');
  const editor=add(root,'div',null,'editor');
  const action=add(editor,'label','调整方式');
  const operation=add(action,'select');
  const form=add(editor,'div',null,'forms');
  const result=add(root,'p',null,'result');
  result.setAttribute('role','status');
  const actions=add(root,'div',null,'actions');
  const apply=add(actions,'button','保留为新一轮','primary save-structure');
  const use=add(actions,'button','应用到原图','use-structure');
  const tryIt=add(actions,'button','试试这次改动','try-change');
  const reset=add(actions,'button','还原','reset');
  const previewLabel='本机回放，按收到的节点和连线绘制';
  function status(t,bad=false){
    result.textContent=t;
    result.classList.toggle('problem',bad);
  }
  function buttons(){
    const playing=!!stream;
    for(const node of root.querySelectorAll('select,input,.format button,.source button'))node.disabled=playing;
    apply.hidden=!source;
    apply.disabled=playing||!revision;
    use.hidden=!source||changed||selected===source.style||!source.applyStyle;
    use.disabled=playing;
    download.disabled=playing;
    for(const button of questions.children)button.disabled=playing;
    reset.disabled=playing||!changed;
    tryIt.hidden=personal;
    tryIt.disabled=playing;
    activity.hidden=!playing&&!paused;
    replay.textContent=playing?'停止播放':'分步播放';
  }
  function draw(block,retainQuestion=false){
    const plan=planStructure(block);
    if(selected!=='original'&&!plan.candidates.some(c=>c.eligible&&c.style===selected))selected=plan.recommended;
    message.render({blocks:[block]});
    message.setView(0,{style:selected,trace:undefined});
    const prompts=selected==='original'?[]:graphQuestions(block,personal?undefined:story);
    inspect.hidden=!prompts.length;
    reply.textContent='';
    questions.replaceChildren();
    if(!retainQuestion||!prompts.some(p=>p.text===activeQuestion))activeQuestion=undefined;
    for(const [i,{text,answer}] of prompts.entries()){
      const ask=add(questions,'button',text,i?'trace-more':'trace-question');
      const highlight=()=>{
        for(const item of questions.children)item.setAttribute('aria-pressed',String(item===ask));
        activeQuestion=text;
        message.setView(0,{trace:answer.trace});
        reply.textContent=answer.summary.replaceAll('\n\n','\n').replaceAll('\n- ','\n• ');
      };
      ask.setAttribute('aria-pressed','false');
      ask.onclick=()=>{if(!stream)highlight()};
      if(text===activeQuestion)highlight();
    }
    const applied=message.compositions[0];
    format.replaceChildren();
    const choices=plan.candidates.filter(c=>c.eligible).map(c=>c.style);
    for(const id of [...choices,'original']){
      const b=add(format,'button',structureNames[id]??'基础样式');
      b.dataset.style=id;
      b.setAttribute('aria-pressed',String(id===selected));
      b.onclick=()=>{
        selected=id;draw(revision?.spec.blocks[0]??base,true);buttons();
        format.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      };
    }
    overview.replaceChildren();
    add(overview,'b',kindNames[plan.structure]+' · '+(structureNames[selected]??'基础样式')+'　');
    overview.append(applied.reason);
  }
  function cancel(){
    clearTimeout(timer);
    if(stream){stream.cancel();stream=null;paused=true;activity.textContent='已停止，恢复播放前的图。'}
    buttons();
  }
  replay.onclick=()=>{
    if(stream)return cancel();
    const block=revision?.spec.blocks[0]??base;
    const frames=stepsOf(block);
    paused=false;
    reply.textContent='';
    activeQuestion=undefined;
    for(const item of questions.children)item.setAttribute('aria-pressed','false');
    message.setView(0,{trace:undefined});
    stream=message.begin();
    buttons();
    stream.write(frames.shift());
    function next(){
      if(!stream)return;
      stream.write(frames.shift());
      stream.flush();
      if(!frames.length){
        // Keep the exact original block as the committed snapshot.
        stream.finish({blocks:[block]});stream=null;
        paused=true;activity.textContent='本机回放完成。';buttons();return;
      }
      const {nodes,edges}=message.board.dataset;
      activity.textContent=previewLabel+' · '+(nodes??0)+' 个节点，'+(edges??0)+' 条连线';
      timer=setTimeout(next,570);
    }
    next();
  };
  download.onclick=async()=>{
    download.disabled=true;
    try{await message.downloadPNG({block:0,filename:'Sayfig-'+kind+'-'+selected})}
    catch{status('图片导出失败，请重试。',true)}
    finally{download.disabled=!!stream}
  };
  function field(key,name,items,initial){
    const label=add(form,'label',name);
    const el=add(label,items?'select':'input');
    el.name=key;
    if(items)for(const [id,text] of items)el.add(new Option(text,id));
    else{el.maxLength=40;el.placeholder=name}
    if(initial!==undefined)el.value=initial;
    fields[key]=el;
    el.oninput=preview;
    return el;
  }
  function controls(){
    fields={};
    form.replaceChildren();
    const op=operation.value;
    const nodes=g.nodes.map(n=>[n.id,n.label+(g.nodes.filter(m=>m.label===n.label).length>1?' · '+n.id:'')]);
    const children=nodes.filter(([id])=>g.edges.some(e=>e.to===id));
    const parents=g.layered?nodes.filter(([id])=>!children.some(([k])=>id===k)):nodes;
    const name=id=>g.nodes.find(n=>n.id===id)?.label;
    if(op==='rename')field('id','当前名称',nodes);
    if(op==='move')field('id','移动成员',children);
    if(op==='share')field('id','保留原组的成员',children);
    if(op==='move'||op==='child'||op==='share')field('parent',op==='share'?'另一个上级':'上级',parents);
    if(op==='insert'){
      const ends=nodes.filter(([id])=>!g.edges.some(e=>e.from===id));
      const paths=g.edges.map((e,k)=>['edge'+k,name(e.from)+' → '+name(e.to)+(e.label?' · '+e.label:'')]);
      field('where','插在哪里',[...paths,...ends.map(([id,label])=>['end:'+id,label+' 之后'])]);
    }
    if(op==='attach'){
      field('anchor',kind==='flow'?'从哪一步':'现有成员',nodes);
      if(kind==='network')field('direction','连线方向',[
        ['in','新成员 → 原成员'],['out','原成员 → 新成员'],['both','对等联系']]);
      field('relation',kind==='flow'?'分支条件':'关系名称').maxLength=30;
    }
    if(op==='connect'){
      field('from',kind==='flow'?'上一步':'成员',nodes);
      if(kind==='network')field('directed','方向',[['no','对等'],['yes','单向 →']]);
      field('to',kind==='flow'?'下一步':'另一方',nodes,nodes[1]?.[0]);
    }
    if(op==='unlink'){
      const rows=g.edges.map((e,k)=>[String(k),name(e.from)+(e.directed===false?' ↔ ':' → ')+name(e.to)+(e.label?' · '+e.label:'')]);
      field('edge','要移除的连线',rows);
    }
    if(!['move','share','unlink'].includes(op)){
      const text=field('label',op==='connect'?(kind==='flow'?'条件（可选）':'关系名称'):op==='insert'?'新步骤':'新名称');
      if(op==='attach')text.placeholder=kind==='flow'?'分支去向':'成员名称';
      if(op==='connect')text.maxLength=30;
    }
    preview();
  }
  function preview(){
    const op=operation.value;
    let edit={op,...Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,el.value]))};
    if(op==='insert'){
      const e=g.edges[Number(edit.where.slice(4))];
      edit={op,from:e?.from??edit.where.slice(4),to:e?.to,label:edit.label};
    }else if(op==='attach'&&kind==='flow')edit.direction='out';
    else if(op==='connect')edit.directed=kind==='flow'||edit.directed==='yes';
    else if(op==='unlink'){
      const edge=g.edges[Number(edit.edge)];
      edit={op,...edge,directed:edge.directed!==false};
    }
    const need='label' in edit&&!edit.label.trim()&&!(op==='connect'&&kind==='flow');
    const trial=changed&&!need&&planStructureEdit(base,edit);
    revision=trial?.action==='apply'?trial:null;
    draw(revision?.spec.blocks[0]??base);
    paused=false;
    status(revision?revision.summary+'。'+(personal?'原图会保留在上一轮。':''):
      !changed?(personal?'在本机预览改动，原回答会保留。':'试着追问「'+story.edit+'」。'):
        trial?.reason??'写下名称就能预览。',!!trial?.reason);
    buttons();
  }
  form.addEventListener('input',()=>{changed=true},{capture:true});
  operation.onchange=()=>{changed=false;controls()};
  tryIt.onclick=()=>{
    const id=name=>g.nodes.find(n=>n.label===name).id;
    operation.value={flow:'insert',tree:'move',network:'connect'}[kind];
    controls();
    if(kind==='flow')fields.where.value='edge'+g.edges.findIndex(e=>e.from===id(story.from)&&e.to===id(story.to));
    if(kind==='tree'){fields.id.value=id(story.from);fields.parent.value=id(story.to)}
    if(kind==='network'){
      fields.from.value=id(story.from);fields.to.value=id(story.to);
      fields.directed.value=story.directed?'yes':'no';
    }
    if(story.label)fields.label.value=story.label;
    changed=true;preview();
  };
  apply.onclick=()=>{
    if(!revision||!source||stream)return;
    const error=source.save(revision,selected);
    if(error)status(error,true);
  };
  use.onclick=()=>{
    const error=source?.applyStyle?.(selected);
    if(error)status(error,true);
  };
  function start(){
    if(stream)cancel();
    source=personal?current:undefined;
    changed=false;paused=false;
    message?.destroy();
    switcher.replaceChildren();switcher.hidden=dialog;
    if(!dialog){
      const list=current?[null,structures[kind],alternate]:[structures[kind],alternate];
      for(const item of list){
        const b=add(switcher,'button',!item?'本轮图形':item===alternate?alternate.title:'杂志示例');
        b.setAttribute('aria-pressed',String(personal?!item:story===item));
        b.onclick=()=>{
          if(b.getAttribute('aria-pressed')==='true')return;
          personal=!item;
          if(item)story=item;
          onScene?.(story===alternate&&!personal?alternate.id:'');
          start();
          switcher.querySelector('[aria-pressed=true]').focus({preventScroll:true});
        };
      }
    }
    base=source?.block??understand({question:story.prompt}).block;
    g=readStructure(base);
    example.textContent=source?'':story.intro;
    example.hidden=!!source;
    selected=source?.style??planStructure(base,{question:story.prompt}).recommended;
    message=mountMessage(chart,{controls:false,style:selected,composition:{auto:true}});
    operation.replaceChildren();
    const links=kind==='flow'&&base.type!=='diagram'?[]:[...(g.sharedParents?['share']:[]),'connect','attach',...(g.edges.length?['unlink']:[])];
    const changes=kind==='tree'?[...(g.edges.length?['move']:[]),'child',...(g.layered?[]:['share'])]:kind==='flow'?['insert',...links]:links;
    for(const op of [...changes,'rename']){
      const verb=op==='attach'?kind==='flow'?'新增分支':'新增成员':verbs[op];
      operation.add(new Option(verb,op));
    }
    controls();
  }
  reset.onclick=start;
  start();
  return {
    pause:cancel,
    destroy(){cancel();message.destroy();root.host.remove()},
    get personal(){return personal},
    draft(){
      if(stream||changed&&!revision)return;
      return {text:revision?draftFor(revision.spec.blocks[0]):source?source.question:story.prompt,style:selected};
    }
  };
}
