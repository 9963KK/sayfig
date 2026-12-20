import {planFollowUp} from '../../dist/chat.js';
import {asSeries} from './read.mjs';
import {readingFor} from '../composition/model.mjs';
import {mountPeriods} from './controller.mjs';
import {inlineView} from '../inline.mjs';
import markup from './page.html';
import {icon} from '../composition/icons.mjs';

// Work from the observations behind this particular chart, even when it is
// showing a calculated metric. A conflict must be resolved before editing.
export function comparisonData(block,index,plan){
  const decision=plan.decision;
  if(decision?.action==='clarify'&&!decision.choices&&
    (plan.index===index||plan.index==null))return;
  const analysis=plan.index===index&&decision?.analysis;
  const source=analysis?.computed?{...block,type:'trend',title:undefined,items:analysis.input,
    unit:analysis.inputUnit,measure:'value',relation:'ordered'}:block;
  const data=asSeries(source);
  if(data)return {...data,unit:data.unit??data.items[0].unit??'',title:source.title};
}

export function comparisonButton(makeButton,block,index,plan,onSave){
  const data=comparisonData(block,index,plan);
  if(!data)return;
  const b=makeButton();
  b.textContent='一图三问';
  b.className='open-compare';
  b.title='比较原值、增量与增长率，或修改这张图的数据';
  b.setAttribute('aria-haspopup','dialog');
  b.onclick=()=>open(data,onSave,readingFor(plan.decision));
}

function open(source,onSave,reading){
  const modal=document.createElement('dialog');
  modal.id='period-dialog';
  modal.setAttribute('aria-labelledby','period-heading');
  modal.innerHTML='<div class="catalog-title"><h2 id="period-heading">一图三问</h2>'+
    '<button class="icon close-periods" aria-label="关闭" type="button" autofocus>'+icon('close')+'</button></div>'+
    '<div class="period-body"></div><div class="period-guide"><span role="status"></span>'+
    '<button type="button" class="keep-periods" disabled>保留为新一轮</button></div>';
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  const save=find('.keep-periods'),note=find('[role=status]');
  const root=inlineView(find('.period-body'),markup,'.embedded .heading{padding:0 0 14px;flex-wrap:wrap;gap:9px}.embedded #title{display:none}.embedded #lead{margin:0}.embedded #content{margin-bottom:0}');
  modal.showModal();
  let revision;
  const view=mountPeriods(root,{scene:'',source,reading,onChange(state){
    save.disabled=!state.ready||!state.edits.length;
    revision=save.disabled?undefined:planFollowUp(source,state.edits);
    if(revision&&revision.action!=='apply'){
      note.textContent=revision.reason||'请核对修改的记录。';
      save.disabled=true;
    }else{
      note.textContent=!revision?'在本机试算，原回答保留。':'已修改 '+revision.edits.length+' 期，保存后可继续追问。';
    }
  }});
  modal.onclose=()=>{view.destroy();modal.remove()};
  find('.close-periods').onclick=()=>modal.close();
  modal.onclick=e=>{
    const b=modal.getBoundingClientRect();
    if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close();
  };
  save.onclick=()=>{
    if(!revision||save.disabled)return;
    const error=onSave(revision,source);
    if(error)note.textContent=error;
    else modal.close();
  };
}
