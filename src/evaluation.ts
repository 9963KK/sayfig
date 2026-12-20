/** A local, single-reader comparison. The host supplies independent answer
 * keys for nine distinct stimuli, all compatible with both drawings.
 * No DOM, network, storage, model calls or mutable global preferences. */
export type EvaluationSet = {
  task:string;
  revision:string;
  forms:readonly [string,string];
  items:readonly {id:string; choices:readonly string[]; answer:string}[];
};
export const aestheticReasons=['balance','space','rhythm','shape','color'] as const;
export type AestheticReason=typeof aestheticReasons[number];
export type EvaluationResponse = {
  /** null = could not tell (reading) or skipped (preference).
   * Preference accepts a form id, tie or neither. */
  choice:string|null;
  ms:number|null;
  reasons?:AestheticReason[];
};
export type EvaluationSession = {
  version:1; task:string; revision:string;
  order:string[];
  forms:string[];
  pairs:string[];
  first:0|1;
  responses:EvaluationResponse[];
};
export type EvaluationStep =
  | {kind:'read'|'check'; id:string; form:string}
  | {kind:'compare'; id:string; forms:[string,string]};
export type EvaluationOutcome='collecting'|'insufficient'|'conflict'|'check'|'accepted'|'rejected';
export type EvaluationMeasure={
  form:string; attempts:number; correct:number; unsure:number;
  /** Median of correct, timed decisions. No speed bonus for an error. */
  medianMs:number|null;
  votes:number;
};
const same=(a:readonly string[],b:readonly string[])=>
  a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x))&&new Set(b).size===b.length;
const verify=(ok:unknown)=>{if(!ok)throw new RangeError('Invalid or incompatible evaluation')};
function validate(set:EvaluationSet){
  verify(typeof set.task==='string'&&set.task&&typeof set.revision==='string'&&set.revision&&set.forms.length===2&&set.forms[0]!==set.forms[1]&&
    set.forms.every(x=>typeof x==='string'&&x&&!['text','tie','neither'].includes(x)));
  verify(set.items.length===9&&new Set(set.items.map(x=>x.id)).size===9&&set.items.every(x=>
    typeof x.id==='string'&&x.id&&x.choices.length>=2&&new Set(x.choices).size===x.choices.length&&
    x.choices.every(s=>typeof s==='string'&&s)&&x.choices.includes(x.answer)));
}

/** Two blocks of three fresh tasks and one independent comparison.
 * Rotate presentation order and reverse the pair between blocks.
 * The ninth example stays out of calibration and all preference votes. */
export function startEvaluation(set:EvaluationSet,random:()=>number=Math.random):EvaluationSession{
  validate(set);
  function pick(size:number){
    const n=Math.floor(random()*size);
    verify(Number.isInteger(n)&&n>=0&&n<size);
    return n;
  }
  function shuffle(list:string[]){
    const a=list.slice();
    for(let i=a.length-1;i>0;i--){
      const j=pick(i+1);
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const ids=set.items.map(x=>x.id);
  const order=shuffle(ids.slice(0,6)),pairs=shuffle(ids.slice(6,8));
  const first=shuffle([...set.forms,'text']);
  const rotate=1+pick(2);
  return {version:1,task:set.task,revision:set.revision,order,
    forms:first.concat(first.slice(rotate),first.slice(0,rotate)),pairs,first:pick(2)?1:0,responses:[]};
}

function median(values:number[]){
  if(!values.length)return null;
  const v=values.slice().sort((a,b)=>a-b),i=Math.floor(v.length/2);
  return v.length%2?v[i]:(v[i]+v[i-1])/2;
}

/** Re-grade against the supplied answer key, including imported sessions.
 * A preferred but misread illustration never displaces a reliable alternative.
 * Two observations can justify trying an example, not ranking a population. */
export function evaluate(set:EvaluationSet,session:EvaluationSession){
  validate(set);
  const {forms,pairs,order,responses}=session,ids=set.items.map(x=>x.id),modes=[...set.forms,'text'];
  verify(session.version===1&&session.task===set.task&&session.revision===set.revision&&
    (session.first===0||session.first===1)&&Array.isArray(order)&&Array.isArray(pairs)&&Array.isArray(forms)&&
    same(order,ids.slice(0,6))&&same(pairs,ids.slice(6,8))&&
    same(forms.slice(0,3),modes)&&same(forms.slice(3),modes)&&
    forms.slice(3).every((x,i)=>x!==forms[i])&&Array.isArray(responses)&&responses.length<=9);
  const steps:EvaluationStep[]=[];
  for(const round of [0,1]){
    for(let i=3*round;i<3*round+3;i++)steps.push({kind:'read',id:order[i],form:forms[i]});
    // Independent of the order in which the reader saw the drawings.
    const left=(session.first+round)%2;
    steps.push({kind:'compare',id:pairs[round],forms:[set.forms[left],set.forms[1-left]]});
  }
  const rows:{id:string;form:string;choice:string|null;answer:string;match:boolean;ms:number|null}[]=[];
  const votes:{id:string;choice:string|null;reasons:AestheticReason[]}[]=[];
  function grade(i:number){
    const step=steps[i],r=responses[i];
    verify(r&&typeof r==='object'&&(r.ms===null||Number.isSafeInteger(r.ms)&&r.ms>=0));
    if(step.kind==='compare'){
      verify(r.choice===null||[...set.forms,'tie','neither'].includes(r.choice));
      const tags=r.reasons??[];
      verify(Array.isArray(tags)&&tags.every(t=>aestheticReasons.includes(t))&&
        new Set(tags).size===tags.length&&(r.choice!==null||!tags.length));
      votes.push({id:step.id,choice:r.choice,reasons:tags.slice()});
    }else{
      const item=set.items.find(x=>x.id===step.id)!;
      verify(!r.reasons&&(r.choice===null||item.choices.includes(r.choice)));
      rows.push({id:step.id,form:step.form,choice:r.choice,answer:item.answer,match:r.choice===item.answer,ms:r.ms});
    }
  }
  for(let i=0;i<Math.min(8,responses.length);i++)grade(i);
  const measures:EvaluationMeasure[]=modes.map(form=>{
    const given=rows.filter(r=>r.form===form),hits=given.filter(r=>r.match);
    return {form,attempts:given.length,correct:hits.length,unsure:given.filter(r=>r.choice===null).length,
      medianMs:median(hits.flatMap(r=>r.ms===null?[]:[r.ms])),votes:votes.filter(v=>v.choice===form).length};
  });
  let outcome:EvaluationOutcome='collecting',candidate:string|undefined;
  if(responses.length>=8){
    const clear=measures.filter(m=>m.correct===2);
    const preferred=measures.find(m=>m.votes===2);
    const text=clear.find(m=>m.form==='text');
    const dislike=votes.every(v=>v.choice==='neither');
    if(dislike)candidate=text?.form;
    else if(preferred?.correct===2)candidate=preferred.form;
    else if(clear.length===1)candidate=clear[0].form;
    outcome=candidate?'check':preferred&&preferred.correct<2?'conflict':'insufficient';
    if(candidate){
      steps.push({kind:'check',id:ids[8],form:candidate});
      if(responses.length===9){
        grade(8);
        outcome=rows.at(-1)!.match?'accepted':'rejected';
      }
    }
  }
  verify(responses.length<=steps.length);
  const check=rows.length===7?rows.pop():undefined;
  const next=responses.length<steps.length?steps[responses.length]:undefined;
  return {outcome,candidate,recommendation:outcome==='accepted'?candidate:undefined,
    next,rows,votes,measures,check};
}
export type EvaluationReport=ReturnType<typeof evaluate>;
