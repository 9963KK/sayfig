import {mountStructureTrial,kindNames} from '../catalog/structure-trial.mjs';
import {icon} from './icons.mjs';

export function structureButton(makeButton,source){
  const button=makeButton();
  button.textContent='调整结构';
  button.className='open-compare open-structure';
  button.title='查看连接、预览和保存修改';
  button.setAttribute('aria-haspopup','dialog');
  button.onclick=()=>{
    const modal=document.createElement('dialog');
    modal.id='structure-dialog';
    modal.setAttribute('aria-labelledby','structure-heading');
    modal.innerHTML='<div class="catalog-title"><h2 id="structure-heading">调整'+kindNames[source.kind]+'</h2>'+
      '<button class="icon close-periods" aria-label="关闭" type="button" autofocus>'+icon('close')+'</button></div>'+
      '<div class="period-body"><div class="trial"></div></div>';
    document.body.append(modal);
    const finish=fn=>{const error=fn();if(!error)modal.close();return error};
    modal.showModal();
    const trial=mountStructureTrial(modal.querySelector('.trial'),source.kind,{dialog:true,current:{
      ...source,style:source.style,
      save:(revision,style)=>finish(()=>source.save(revision,style)),
      applyStyle:style=>finish(()=>source.applyStyle(style))
    }});
    modal.onclose=()=>{trial.destroy();modal.remove()};
    modal.querySelector('.close-periods').onclick=()=>modal.close();
    modal.onclick=e=>{
      const b=modal.getBoundingClientRect();
      if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close();
    };
  };
}
