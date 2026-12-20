import {readFacts} from '../../dist/facts.js';
import {samples} from '../composition/model.mjs';
import {asSeries} from '../compare/read.mjs';

// Only carry observations that all remaining exercises can actually use.
export function trialSeries(input){
  const facts=typeof input==='string'?readFacts(input):input;
  const data=facts&&asSeries({...facts,type:'trend'});
  if(!data)return;
  const unit=data.unit??data.items[0].unit??'';
  return sharedSeries({...data,unit,title:'试用记录'},'试用记录');
}

// Share observations, never a model transcript, a conclusion or uncommitted
// form fields. The host supplies one already checked, continuous series.
export function sharedSeries(source,name='本轮记录') {
  const sample=source?{
    name,ordered:true,unit:source.unit,initial:source.items.map(r=>r.value),
    labels:source.items.map(r=>r.label)
  }:samples.bakery;
  const {initial,labels,unit}=sample;
  const listeners=new Set();
  let values=initial.slice();
  const observations=xs=>labels.map((label,i)=>({label,value:xs[i]}));
  const describe=xs=>observations(xs).map(row=>[row.label,row.value,unit].filter(x=>x!=='').join(' ')).join('，')+'。';
  const valid=next=>next?.length===initial.length&&Array.from(next).every(v=>Number.isFinite(v)&&v>=0&&
    (source||Number.isInteger(v)&&v<=9999));
  function normalize(raw) {
    if(raw===describe(values))return values.slice();
    const data=readFacts(raw);
    if(!data||data.items.length!==labels.length||
      data.items.some((r,i)=>r.label!==labels[i]||(r.unit??data.unit??'')!==unit))return;
    const next=data.items.map(r=>r.value);
    return valid(next)?next:undefined;
  }
  return {
    key:source?'current':'bakery',sample,source,unit,normalize,
    get values(){return values.slice()},
    get items(){return observations(values)},
    get text(){return describe(values)},
    get changed(){return values.some((v,i)=>v!==initial[i])},
    get edits(){return values.flatMap((value,i)=>value!==initial[i]?[{label:labels[i],before:initial[i],value}]:[])},
    observe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    update(next,from){
      if(!valid(next)||next.every((v,i)=>v===values[i]))return;
      values=next.slice();
      for(const fn of listeners)if(fn!==from)fn();
    }
  };
}
