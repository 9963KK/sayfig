import {understand,readingFromQuestion,readingDraft,readingLenses,planStructure} from '../../dist/chat.js';
import {prefersText} from '../../dist/understand.js';
import {structureIntent} from '../../dist/structure.js';
import {structures} from '../catalog/structures.mjs';
import {mark} from '../catalog/marks.mjs';
import {picker} from './picker.mjs';

const names={flow:'流程',tree:'层级',network:'关系'};
const examples=new Map();

// The diagram and numeric selectors have independent preferences. A draft
// can temporarily ask for a drawing without consuming the user's chart choice.
export function draftPicker(button,local,chart,art){
  let last,kind;
  return function update(question,action,style){
    if(last===question&&action===local.dataset.action&&style===undefined)return;
    last=question;
    local.dataset.action=action;
    const match=question&&!action&&!prefersText(question)?readingFromQuestion(question):undefined;
    const draft=question&&!action&&!prefersText(question)?readingDraft(question):undefined;
    const subject=draft??match?.block.subject??action.split('-')[1];
    const reading=['schedule','voices','passage','options','directions','revisions','lists'].includes(subject);
    local.hidden=!action&&!reading;
    if(reading){
      const label=draft?(draft==='passage'?'逐句创作并绘制':'逐场拟定日程'):match?'按原文绘制 · '+(readingLenses[match.block.lens]??'时间重叠'):
        action.startsWith('inspect')?'本机换读法':'本机改原文';
      local.innerHTML=mark({id:'read-'+subject})+'<span>'+label+'</span>';
    }else if(action){
      local.innerHTML=mark({id:'map-'+action.split('-')[1]})+'<span>'+
        (action.startsWith('inspect')?'沿图查找':'本机改图')+'</span>';
    }
    let plan,block;
    const intent=question&&!action?structureIntent(question):undefined;
    if(!reading&&!action&&question&&(intent||/→|↔|->|下辖|依赖|合作/.test(question))&&!prefersText(question)){
      const decision=understand({question});
      if(decision.action==='render'){
        block=decision.block;
        plan=planStructure(block,{question});
      }else if(intent&&decision.action==='clarify'&&decision.intent!=='timeline'){
        // A real question can precede any facts. Label the sample instead
        // of presenting it as an inferred structure or sending a request.
        if(!examples.has(intent))examples.set(intent,understand({question:structures[intent].prompt}).block);
        block=examples.get(intent);
        plan=planStructure(block,{question});
        plan.sample=names[intent];
        plan.reason='这里用杂志示例预览，生成时会按实际的'+plan.sample+'选择构图。';
      }
    }
    chart.hidden=art.hidden=!!(plan||action||reading);
    button.hidden=!plan;
    if(plan){
      const preference=style??(kind===plan.structure?button.value:'auto');
      const value=preference==='original'||plan.candidates.some(c=>c.eligible&&c.style===preference)?preference:'auto';
      picker(button,value,'选择'+names[plan.structure]+'的构图',()=>{},()=>plan,block);
    }
    kind=plan?.structure;
  };
}
