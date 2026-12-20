import {rateFormatter} from '../../dist/text.js';
import {comparePeriods} from '../../dist/index.js';
import {isRate,sequence,seriesTypes} from '../../dist/relations.js';

export function asSeries(block){
  if(!block||!seriesTypes.has(block.type)||!Array.isArray(block.items)||block.items.length<3||
    isRate(block.title??'')||/百分比|气温|温度|增量|差额|temperature/i.test(block.title??'')||
    block.items.some(r=>r?.note||r?.target!=null)||!sequence(block.items).timed)return;
  const data={items:block.items,unit:block.unit,relation:block.relation,measure:block.measure};
  const plan=comparePeriods(data);
  return plan.ok?data:undefined;
}

export function labelFormat(plan){
  const rate=rateFormatter(plan.columns.flatMap(c=>c.growthRate==null?[]:[c.growthRate]));
  return (k,v)=>(k==='growthRate'?rate(v):String(v))+(k==='growthRate'?'%':plan.unit);
}
// Only absorb floating-point noise in the equality glyph, never in rankings.
export function equality(value,text){
  const shown=Number(text.slice(0,-1));
  return Math.abs(value-shown)<=2*Number.EPSILON*Math.max(Math.abs(value),Math.abs(shown))?' = ':' ≈ ';
}
export function periodReading(plan,index,blind=false){
  if(blind)return '沿同一列看三行，试着找出每一行最高的位置。';
  const {columns,unit,highest}=plan;
  const fmt=labelFormat(plan);
  if(index!=null&&columns[index]){
    const {label,value,delta,growthRate}=columns[index];
    if(!index)return label+'的原值为 '+value+unit+'。没有上期，无法计算这期的增量和增长率。';
    const prev=columns[index-1];
    const relation=label+'比'+prev.label+(delta===0?'没有变化':(delta>0?'多':'少')+' '+Math.abs(delta)+unit);
    const answer=relation+'。增量为 '+value+' − '+prev.value+' = '+delta+unit+'。';
    if(growthRate==null)return answer+' '+(plan.growthIssue??'');
    const rounded=fmt('growthRate',growthRate);
    return answer+'增长率为 '+delta+' ÷ '+prev.value+equality(growthRate,rounded)+rounded+'。';
  }
  const fields=[['value','原值'],['delta','增量'],['growthRate','增长率']];
  return fields.flatMap(([k,name])=>{
    const rows=highest[k];
    if(!rows.length)return [];
    const labels=rows.map(i=>columns[i].label);
    const head=rows.length===1?labels[0]:rows.length>3?rows.length+' 期':labels.join('、');
    const flag=rows.length>1?'并列':'';
    return [head+name+flag+'最高（'+fmt(k,columns[rows[0]][k])+'）'];
  }).join('，')+'。';
}

export const samples={
  coffee:{title:'咖啡摊上半年的销量',label:'咖啡摊',unit:'杯',values:[40,72,80,124,110,148]},
  bakery:{title:'面包店上半年的可颂销量',label:'面包店',unit:'个',values:[126,165,148,192,205,236]},
  shop:{title:'书店七天的销量',label:'书店',unit:'本',values:[54,108,76,92,88,153,129],week:true},
  zero:{title:'新店开业的前六个月',label:'上期为零',unit:'份',values:[20,35,0,47,62,54]}
};
export function comparisonPair(plan){
  if(plan.growthIssue||plan.live||plan.received<3)return;
  const delta=plan.highest.delta,rate=plan.highest.growthRate;
  // Prefer a pair whose rankings really reverse. A tie is never called a reversal.
  for(const a of rate)for(const b of delta)if(!delta.includes(a)&&!rate.includes(b))return [a,b];
  const next=plan.columns.map((_,i)=>i).slice(1).filter(i=>i!==delta[0]);
  next.sort((a,b)=>plan.columns[b].delta-plan.columns[a].delta);
  return [delta[0],next[0]];
}
