import {mountComparison} from '../../dist/chat.js';
import {asSeries,periodReading} from './read.mjs';
import {icon} from '../composition/icons.mjs';

// Work from each chart's own observations. A derived view is reversible only
// when the answer planner can supply its raw inputs.
export function comparisonButton(makeButton,block,index,plan,notify){
  const decision=index===plan.index?plan.decision:undefined;
  if(decision?.action==='clarify')return;
  const analysis=decision?.analysis;
  const source=analysis?.computed?{...block,title:undefined,items:analysis.input,unit:analysis.inputUnit,measure:'value'}:block;
  const data=asSeries(source);
  if(!data)return;
  const b=makeButton();
  b.textContent='一图三问';
  b.className='open-compare';
  b.title='并排比较原值、增量与增长率';
  b.setAttribute('aria-haspopup','dialog');
  b.onclick=()=>open(data,analysis?.computed?'':block.title,notify);
}

function open(data,title,notify){
  const modal=document.createElement('dialog');
  modal.id='period-dialog';
  modal.setAttribute('aria-label','一图三问');
  modal.innerHTML='<div class="period-top"><h2>一图三问</h2><button type="button" class="hide-values">隐去数字</button>'+
    '<button class="save-periods" type="button" aria-label="下载对照图">'+icon('download')+'</button>'+
    '<button class="close-periods" aria-label="关闭" type="button">'+icon('close')+'</button></div>'+
    '<div class="period-body"></div><p aria-live="polite"></p><div class="period-guide">点击一列查看计算过程'+
    '<a href="https://9963kk.github.io/sayfig/compare/" target="_blank" rel="noopener">比较不同基数 ↗</a></div>';
  document.body.append(modal);
  const find=s=>modal.querySelector(s);
  let blind=false;
  modal.showModal();
  const view=mountComparison(find('.period-body'),{title:typeof title==='string'?title:'',onSelect:read});
  const plan=view.render(data);
  function read(){find('p').textContent=periodReading(plan,view.selected,blind)}
  function close(){modal.close()}
  modal.onclose=()=>{view.destroy();modal.remove()};
  find('.close-periods').onclick=close;
  modal.onclick=e=>{
    const b=modal.getBoundingClientRect();
    if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))close();
  };
  if(!plan.ok){close();notify(plan.reason);return}
  find('.hide-values').onclick=e=>{
    blind=!blind;
    e.currentTarget.textContent=blind?'显示数字':'隐去数字';
    e.currentTarget.setAttribute('aria-pressed',String(blind));
    view.showValues(!blind);
    read();
  };
  find('.save-periods').onclick=async e=>{
    const btn=e.currentTarget;
    btn.disabled=true;
    try{await view.downloadPNG()}
    catch{find('p').textContent='导出失败，请重试。'}
    finally{btn.disabled=false}
  };
  read();
}
