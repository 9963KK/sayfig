import {mountCatalog} from '../catalog/controller.mjs';
import {kindNames} from '../catalog/structure-trial.mjs';
import markup from '../catalog/page.html';
import {inlineView} from '../inline.mjs';
import {dismissPicker} from './picker.mjs';

// One instance per chat, kept alive so a reader can close the catalog and
// come back to the same filter, example, scroll position and edited inputs.
export function bindCatalog(apply,inspect,inspectGraph,inspectMaterial){
  const dialog=document.querySelector('#feature-dialog');
  const content=dialog.querySelector('.dialog-content');
  let view,back;
  function complete(fn){
    const issue=fn();
    if(!issue){back=null;dialog.close()}
    return issue;
  }
  function open(button){
    back=button;
    dismissPicker();
    dialog.showModal();
    if(!view){
      const root=inlineView(content,markup,`
        .embedded .hero{display:none}
        .embedded>main{width:100%;padding:0 clamp(16px,3cqi,34px)}
        .embedded .tools{border-top:0;border-bottom:1px solid var(--rule)}
        .directory{gap:clamp(25px,3cqi,45px);grid-template-columns:174px minmax(0,1fr);padding-top:20px}
        aside{max-height:calc(86dvh - var(--offset) - 70px)}
        .embedded .heading{padding-top:0}
        .heading h2{font-size:20px}
        .entry>summary{min-height:68px}
        .body .meta{margin-bottom:20px}
        @container inline-view (max-width:850px){.embedded .tools{padding-top:11px}}
        @container inline-view (max-width:392px){.entry>summary .key{max-width:86px}}
      `);
      view=mountCatalog(root,{useDraft(next,name){
        const outcome=apply(next,name);
        if(outcome===true){back=null;dialog.close()}
        return outcome;
      }});
    }
    const graph=inspectGraph?.();
    view.setGraph(graph&&{
      ...graph,style:graph.style,
      save:(result,style)=>complete(()=>graph.save(result,style)),
      applyStyle:id=>complete(()=>graph.applyStyle(id))
    });
    const jump=dialog.querySelector('.jump-diagram');
    const material=inspectMaterial?.();
    view.setMaterial(material&&{
      ...material,apply:view=>complete(()=>material.apply(view)),
      save:(answer,q)=>complete(()=>material.save(answer,q))
    });
    jump.hidden=!graph&&!material;
    jump.textContent=material?'本轮原文 ↓':graph?'本轮'+kindNames[graph.kind]+'图 ↓':'';
    jump.onclick=material?()=>view.locate('#read-'+material.block.subject,true):graph?()=>view.locate('#map-'+graph.kind,true):null;
    const source=inspect();
    view.setCurrent(source&&{
      turn:source.turn,data:source.data,reading:source.reading,
      save:edits=>complete(()=>source.save(edits)),
      applyStyle:{
        allowed:source.applyStyle.allowed,
        set:id=>complete(()=>source.applyStyle.set(id))
      }
    });
  }
  dialog.querySelector('.close-catalog').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    view?.pause();
    if(back?.isConnected)back.focus({preventScroll:true});
  });
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
  };
  for(const button of document.querySelectorAll('a[data-catalog]')){
    button.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return;
      e.preventDefault();
      open(button);
    };
  }
  return {read(button){
    open(button);
    dialog.querySelector('.jump-diagram').click();
  },clear(){
    dialog.querySelector('.jump-diagram').onclick=null;
    view?.setCurrent(undefined,true);view?.setGraph();view?.setMaterial();
  }};
}
