import {subjects} from '../../dist/reading.js';
import {understand,planReading,readingDraft,planStructure} from '../../dist/chat.js';
import {prefersText} from '../../dist/understand.js';
import {structureIntent} from '../../dist/structure.js';
import {structures} from '../catalog/structures.mjs';
import {mark} from '../catalog/marks.mjs';
import {picker} from './picker.mjs';

const names={flow:'流程',tree:'层级',network:'关系'};
const examples=new Map();

// The diagram and numeric selectors have independent preferences. A draft
// can temporarily ask for a drawing without consuming the user's chart choice.
export function draftPicker(button,local,chart,art,focus,input){
  function add(parent,tag,text){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    parent.append(el);
    return el;
  }
  function showGoal(goal,decision){
    focus.replaceChildren();
    focus.hidden=true;
    local.onclick=null;
    local.disabled=true;
    local.removeAttribute('aria-expanded');
    local.removeAttribute('aria-controls');
    local.removeAttribute('title');
    if(decision?.prompts?.length){
      focus.hidden=false;
      add(focus,'span',decision.reason);
      const group=add(focus,'div');
      group.className='tasks';
      for(const prompt of decision.prompts){
        const item=add(group,'button',prompt);
        item.type='button';
        item.disabled=input.value.trimEnd().length+1+prompt.length>input.maxLength;
        item.onclick=()=>{
          const text=input.value.trimEnd()+'\n'+prompt;
          if(text.length>input.maxLength)return;
          input.value=text;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.focus({preventScroll:true});
          input.scrollTop=input.scrollHeight;
        };
      }
    }else if(goal){
      const details=local.hidden?add(focus,'details'):focus;
      if(local.hidden){
        focus.hidden=false;
        add(details,'summary','读图重点 · '+goal.question);
      }else{
        if(!input.value.trim().endsWith(goal.question))add(details,'strong',goal.question);
        local.disabled=false;
        local.title=goal.question;
        local.setAttribute('aria-controls',focus.id);
        local.setAttribute('aria-expanded','false');
        local.onclick=()=>{
          focus.hidden=!focus.hidden;
          local.setAttribute('aria-expanded',String(!focus.hidden));
        };
      }
      add(details,'p',goal.evidence);
    }else if(decision?.action==='clarify'&&subjects.includes(decision.intent)){
      focus.hidden=false;
      add(focus,'span',decision.reason);
    }
  }
  let last,kind;
  return function update(question,action,style,op){
    if(last===question&&action===local.dataset.action&&style===undefined&&!op)return;
    last=question;
    local.dataset.action=action;
    const decide=question&&!action&&!prefersText(question);
    const draft=decide?readingDraft(question):undefined;
    const decision=decide&&!draft?understand({question}):undefined;
    const next=op?.spec?.blocks?.[0];
    const match=next?.type==='reading'?planReading(next):decision?.reading;
    const subject=draft??match?.subject??(subjects.includes(decision?.intent)?decision.intent:action.split('-')[1]);
    const reading=subjects.includes(subject);
    local.hidden=!action&&(!reading||!draft&&!match);
    if(!local.hidden){
      const label=draft?(draft==='passage'?'逐句创作并绘制':'逐场拟定日程'):
        match?(action?(action.startsWith('inspect')?'本机换读法':'本机改原文'):'按原文绘制')+' · '+match.goal.label:
        action.startsWith('inspect')?'沿图查找':'本机改图';
      local.innerHTML=mark({id:(reading?'read-':'map-')+subject});
      add(local,'span',label);
    }
    showGoal(match?.goal??decision?.goal,decision);
    let plan,block;
    const intent=question&&!action?structureIntent(question):undefined;
    if(!reading&&!action&&question&&(intent||/→|↔|->|下辖|依赖|合作/.test(question))&&!prefersText(question)){
      if(decision?.action==='render'&&names[decision.intent]){
        block=decision.block;
        plan=planStructure(block,{question});
      }else if(intent&&decision?.action==='clarify'&&decision.intent!=='timeline'){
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
