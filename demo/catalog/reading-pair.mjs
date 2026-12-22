import {mountMessage, alternateReading, readingForms, readingLenses, readingView} from '../../dist/chat.js';

// One source, one editable view. The other view is always derived from the
// same records. The second board is local and never contributes a chat turn.
export function readingPair({root,grid,toggle,add,button,primary,sync,info}){
  const tools=add(root,'div');tools.className='line comparison';tools.hidden=true;
  grid.before(tools);
  const choose=value=>{mode=value;sync()};
  const byLens=button(tools,'换个重点',()=>choose('lens'));
  const byForm=button(tools,'同题换画法',()=>choose('form'));
  const key=add(tools,'small');
  const download=button(tools,'下载双图',save);
  const peer=add(grid,'div');peer.className='sheet peer';peer.hidden=true;
  const twin=add(peer,'div');
  const swap=button(peer,'设为主图',()=>{
    if(!other||playing)return;
    primary().setView(0,{reading:readingView(other.readings[0])});
  });
  const note=add(peer,'small','点图核对同一条原文。带入对话时沿用主图。');
  note.className='pair-note';
  let mode='',other,active,second,playing,preferred,linking=false;
  toggle.onclick=()=>choose(mode?'':'lens');

  // Both figures retain their own explanations. A change of reference point
  // may exclude a row entirely, so never use its current screen position.
  function link(e){
    if(!other||playing||linking||(e.type==='keydown'&&!['Enter',' ','Escape'].includes(e.key)))return;
    const nodes=e.composedPath();
    const main=primary().board,peerBoard=other.board;
    const from=nodes.includes(main)?main:nodes.includes(peerBoard)?peerBoard:null;
    if(!from||!nodes.some(n=>n.dataset?.record!==undefined||n.dataset?.rail!==undefined))return;
    const to=from===main?peerBoard:main;
    const selected=board=>board.shadowRoot.querySelector('[data-record][aria-pressed="true"]');
    const row=selected(from)?.dataset.record;
    const match=row===undefined?null:Array.from(to.shadowRoot.querySelectorAll('[data-record][tabindex]')).find(el=>el.dataset.record===row);
    const old=selected(to);
    if(match===old)return;
    linking=true;
    try{(match??old)?.click()}finally{linking=false}
  }
  grid.addEventListener('click',link);
  grid.addEventListener('keydown',link);
  // Two different column layouts can drift out of register for a long
  // sentence. Align only one-to-one lists with the same source order.
  let width=0;
  function align(){
    if(!other)return;
    const boards=[primary().board,other.board];
    width=grid.clientWidth;
    const match=width>=770&&width<=990&&[active.form,second.form].every(f=>
      ['panels','fans','stamps','portraits','notation'].includes(f));
    for(const b of boards)b.toggleAttribute('data-matched-pages',match);
    if(!match)return;
    const cols=boards.map(b=>Array.from(b.shadowRoot.querySelectorAll('.sf-reading h3,.sf-reading [data-record]')));
    for(const col of cols)for(const row of col)row.style.removeProperty('--paired-height');
    if(cols[0].length!==cols[1].length||cols[0].some((row,i)=>row.dataset.record!==cols[1][i].dataset.record))return;
    const sizes=cols[0].map((_,i)=>Math.max(...cols.map(col=>col[i].getBoundingClientRect().height)));
    for(const col of cols)col.forEach((row,i)=>row.style.setProperty('--paired-height',sizes[i]+'px'));
  }
  const observer=new ResizeObserver(()=>{if(other&&width!==grid.clientWidth)align()});
  function update(block){
    const left=alternateReading(block,'lens'),right=alternateReading(block,'form');
    primary().board.removeAttribute('data-matched-pages');
    toggle.hidden=!left&&!right;
    if(toggle.hidden)mode='';
    if(mode&&!(mode==='lens'?left:right))mode=left?'lens':'form';
    toggle.ariaPressed=String(!!mode);
    toggle.textContent=mode?'收起对照':'对照看';
    grid.classList.toggle('paired',!!mode);
    tools.hidden=peer.hidden=!mode;
    if(!mode){observer.disconnect();other?.destroy();other=second=active=undefined;return}
    byLens.hidden=!left;byForm.hidden=!right;
    byLens.ariaPressed=String(mode==='lens');
    byForm.ariaPressed=String(mode==='form');
    const plan=mode==='lens'?left:right;
    // While the reader edits one sentence, keep the companion's scale and
    // form comparable. A temporary size limit must also be reversible on undo.
    if(mode==='lens'&&(!preferred||preferred.first!==block.lens||preferred.lens!==plan.lens))
      preferred={first:block.lens,lens:plan.lens,form:plan.form};
    const form=mode==='lens'&&plan.forms.includes(preferred.form)?preferred.form:plan.form;
    active=block;
    const {change,...source}=block;
    second={...source,...readingView(plan),form};
    const label=p=>mode==='lens'&&plan.rates?(p===block?primary().readings[0].goal.label:plan.goal.label):
      block.form===form?readingLenses[p.lens]:readingForms[p.form];
    key.textContent='主图 · '+label(block)+'　对照 · '+label(second);
    if(!other){other=mountMessage(twin,{controls:false});observer.observe(grid)}
    other.render({blocks:[second]});

  }
  function reveal(hide){
    if(other){
      other.board.toggleAttribute('data-first-look',hide);
      align();
      if(hide)other.board.shadowRoot.querySelector('[data-record][aria-pressed="true"]')?.click();
    }
  }
  async function save(){
    if(!second||playing||download.disabled)return;
    download.disabled=true;
    // Use the same PNG path as a chat response. Export at reading width,
    // even when the interactive pair was shown in two narrow columns.
    const mount=add(root,'div');
    mount.style.cssText='position:fixed;top:0;left:0;width:820px;visibility:hidden;pointer-events:none';
    mount.setAttribute('aria-hidden','true');
    let image;
    try{
      image=mountMessage(mount,{controls:false});
      image.render({blocks:[{...active,id:'first'},{...second,id:'second'}]});
      await image.downloadPNG({filename:'sayfig-'+active.subject+'-pair',scale:1.5});
      info('两种读法已合并为一张完整图片。');
    }catch{info('两幅图合起来太长，请分开下载或减少原文条数。',true)}
    finally{image?.destroy();mount.remove();download.disabled=!!playing}
  }
  function enable(on){
    for(const button of [byLens,byForm,toggle,download,swap])button.disabled=!on;
  }
  return {
    update,reveal,enable,
    route(scene){preferred=undefined;mode=scene?.endsWith('-pair')?'lens':scene?.endsWith('-forms')?'form':''},
    suffix(){return mode==='lens'?'-pair':mode==='form'?'-forms':''},
    begin(){
      if(!other)return;
      const {items,...head}=second;
      playing=other.begin();
      playing.write('{"blocks":['+JSON.stringify(head).slice(0,-1)+',"items":[');
    },
    write(fragment){if(playing){playing.write(fragment);playing.flush();align()}},
    finish(){playing?.write(']}]}');playing?.finish();playing=undefined},
    cancel(){playing?.cancel();playing=undefined;align()},
    destroy(){
      observer.disconnect();playing?.cancel();other?.destroy();
      grid.removeEventListener('click',link);
      grid.removeEventListener('keydown',link);
    }
  };
}
