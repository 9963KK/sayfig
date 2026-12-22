import {esc} from './text.js';
import {record} from './reading-evidence.js';
import {rateKinds,rateLabels,rateMetrics,type RateFacts,type RateLens,type RateMetric,type RatePoint} from './rates.js';
import {rateValue} from './reading-rates.js';
import type {ReadingPlan} from './reading.js';

// Both forms use a zero origin and the same ceiling for every group on a
// given measure. A rate never borrows the scale of the people next to it.
function scale(facts:RateFacts,metric:RateMetric){
  const factor=metric==='rate'?100:1;
  const max=Math.max(...facts.rows.map(row=>(row[metric]??0)*factor));
  const order=max?10**Math.floor(Math.log10(max)):1;
  const bound=[1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(step=>step*order>=max*(1-1e-14))??10;
  const ceiling=metric==='rate'?Math.min(100,bound*order):Math.ceil(bound*order);
  const title=rateLabels(facts.kind)[metric];
  const end=max?Number(ceiling.toPrecision(4))+(metric==='rate'?'%':' 人'):'';
  return {metric,title,end,maximum:ceiling/factor};
}
type Scale=ReturnType<typeof scale>;
function mark(facts:RateFacts,row:RatePoint,i:number,axis:Scale,low:boolean){
  const {metric,maximum,title}=axis,amount=row[metric];
  const selected=(low?facts.lowest:facts.leaders)[metric].includes(i);
  const extent=amount===null?0:Math.min(100,amount/maximum*100);
  const label=amount===null?'无法计算':rateValue(row,metric);
  // The end cap is a position cue, not a minimum bar length. Never let
  // an undefined value look like a zero, even with all numbers hidden.
  const size=extent===0?'zero':extent<2.5?'tiny':'';
  const indicator=amount===null?'<span>无'+rateKinds[facts.kind].base+'</span>':
    `<i style="--amount:${extent}%" data-mark="${size}"></i>`;
  return `<div class="rd-measure" data-metric="${metric}" data-value="${amount??''}" data-limit="${maximum}"${selected?(low?' data-lowest=""':' data-leader=""'):''}>
    <b aria-label="${title} ${label}">${label}</b>
    <div class="rd-ruler" aria-hidden="true">${indicator}</div>
  </div>`;
}
export function rateFigure(plan:ReadingPlan){
  const facts=plan.rates!,kind=rateKinds[facts.kind];
  const axes=rateMetrics(plan.lens as RateLens).map(m=>scale(facts,m));
  const both=axes.length===2,spread=plan.form==='spread';
  const heading=(axis:Scale,i:number)=>`<div class="rd-rate-key" data-metric="${axis.metric}">
    <b>${!spread&&both?(i?'下排 · ':'上排 · '):''}${axis.title}</b><small>${!axis.end?'基线 0':spread&&both&&!i?axis.end+' ← 0':'0 → '+axis.end}</small>
  </div>`;
  const source=(row:RatePoint)=>plan.lens==='base'?kind.count+' '+row.count+' 人':
    plan.lens==='rate'?row.count+' / '+row.base:kind.base+' '+row.base+' 人';
  const items=facts.rows.map((row,i)=>{
    const identity=`<div class="rd-rate-name"><b>${esc(row.name)}</b><small>${source(row)}</small></div>`;
    const left=mark(facts,row,i,axes[0],plan.rank==='lowest');
    const right=both?mark(facts,row,i,axes[1],plan.rank==='lowest'):'';
    return `<div ${record(plan,i)}>${both?left+identity+right:identity+left}</div>`;
  }).join('');
  // Keep 4 groups together when they fit. In a narrow host distribute
  // wrapped columns evenly (e.g. 2×2 or 3+2) rather than leaving an orphan.
  const columns=(limit:number)=>Math.ceil(facts.rows.length/Math.ceil(facts.rows.length/limit));
  return `<div class="rd-rates ${spread?'rd-spread':'rd-stems'}${both?' rd-dual':''}" style="--wide:${columns(6)};--medium:${columns(4)};--slim:${columns(3)};--compact:${columns(2)}">
    <div class="rd-rate-head">${axes.map(heading).join('')}</div>
    <div class="rd-rate-body">${items}</div>
  </div>`;
}
