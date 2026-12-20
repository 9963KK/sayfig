import {mountMessage} from '../../dist/chat.js';

// Render through the actual chat pipeline. The host keeps the question,
// choices and grade outside the picture. A fallback is not a measurement.
export function drawEvaluation(parent,item,form,{blind=false,pair=false}={}){
  const {block,lines}=item;
  if(form==='text'){
    parent.classList.add('original');
    for(const line of lines){
      const p=document.createElement('p');p.textContent=line;parent.append(p);
    }
    return;
  }
  const reading=block.type==='reading';
  const view=mountMessage(parent,{controls:false,style:reading?'auto':form,
    ...(block.type==='columns'?{composition:{task:'change',showValues:!blind}}:{})});
  try{
    view.board.toggleAttribute('data-first-look',blind);
    view.render({blocks:[reading?{...block,form}:block]});
    const actual=reading?view.readings[0]?.form:view.compositions[0]?.applied;
    const drawing=view.board.shadowRoot.querySelector(reading?'.sf-reading':block.type==='diagram'?'.sf-structure':'.edition');
    if(actual!==form||!drawing)throw new Error('The requested drawing is unavailable.');
    if(blind){
      // Includes SVG tooltips, evidence popovers and keyboard targets. Readers
      // can skip and open the full text in the review without logging a hit.
      view.board.inert=true;
      parent.setAttribute('role','img');
      parent.setAttribute('aria-label',pair?'用于外观比较的图形':'试读图形。无法看清可选择「看不出来」，结束后可阅读原文。');
      const style=document.createElement('style');
      style.textContent='.sf-reading h3,.sf-structure figcaption'+(pair?',figcaption':'')+
        '{display:none!important} *,[tabindex]{animation:none!important;transition:none!important;pointer-events:none!important}';
      view.board.shadowRoot.append(style);
      if(!pair&&block.type==='diagram'){
        const hint=document.createElement('div');
        hint.className='legend';
        hint.textContent={swiss:'从条件所在的分支沿箭头走一步。',shanshui:'从条件所在的分支沿箭头走一步。',
          botanic:'由同一处分出的枝条属于同一组。',abstract:'看包住这一项的最小分组框。',
          rhythm:'箭头从使用方指向它依赖的服务。',weave:'每行只看两端，箭头指向被依赖的服务。'}[form];
        parent.append(hint);
      }
    }
    return view;
  }catch(error){
    view.destroy();
    throw error;
  }
}
