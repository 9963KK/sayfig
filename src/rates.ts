import {validName} from './schema.js';
import type { ReadingBlock } from './reading.js';

/** A count is a subset of its own base. Neither measurement is a percentage. */
export type RateSample={name:string;base:number;count:number};
export type RatePoint=RateSample & {rate:number|null;percent:string};
export type RateMetric='base'|'count'|'rate';
export type RateLens=RateMetric|'countRate';
export type RateRank='highest'|'lowest';
export type RateComparison={
  rows:RatePoint[];
  /** Indices into the original rows. An empty array means no comparison. */
  leaders:Record<RateMetric,number[]>;
  lowest:Record<RateMetric,number[]>;
};

const integer=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>=0;
const valid=(r:RateSample)=>r&&typeof r.name==='string'&&!!r.name.trim()&&integer(r.base)&&integer(r.count)&&r.count<=r.base;

// Compare exact fractions, including ties, before formatting text or scaling a mark.
function order(a:RateSample,b:RateSample){
  const d=BigInt(a.count)*BigInt(b.base)-BigInt(b.count)*BigInt(a.base);
  return d<0n?-1:d>0n?1:0;
}
function extreme(rows:RateSample[],metric:RateMetric,direction:1|-1){
  let best:number[]=[];
  let validRows=0;
  for(const [i,row] of rows.entries()){
    if(metric==='rate'&&!row.base)continue;
    validRows++;
    const previous=rows[best[0]];
    if(!previous){best=[i];continue}
    const cmp=metric==='rate'?order(row,previous):row[metric]-previous[metric];
    if(cmp*direction>0)best=[i];
    if(cmp===0)best.push(i);
  }
  return validRows<2?[]:best;
}
function percent({base,count}:RateSample,places:number){
  if(!base)return '—';
  const n=BigInt(count)*100n*10n**BigInt(places), d=BigInt(base);
  const whole=((n+d/2n)/d).toString().padStart(places+1,'0');
  const fraction=whole.slice(-places).replace(/0+$/,'');
  return (n%d?'≈':'')+whole.slice(0,-places)+(fraction?'.'+fraction:'')+'%';
}
function format(rows:readonly RateSample[]){
  // A rounded tie is particularly misleading when the displayed leader differs.
  // Increase precision only for colliding labels. Keep the fraction as a last resort.
  const labels=rows.map(row=>percent(row,2));
  for(let places=2;places<=6;places+=2){
    const seen=new Map<string,RateSample>(),collisions=new Set<string>();
    rows.forEach((r,i)=>{
      if(!r.base)return;
      const text=labels[i].replace('≈',''),old=seen.get(text);
      if(old&&order(old,r)!==0||labels[i]==='≈0%'||labels[i]==='≈100%')collisions.add(text);
      seen.set(text,r);
    });
    if(!collisions.size)break;
    rows.forEach((r,i)=>{
      if(collisions.has(labels[i].replace('≈','')))labels[i]=places===6?r.count+'/'+r.base:percent(r,places+2);
    });
  }
  return labels;
}

export function rateRows(samples:readonly RateSample[],live:boolean):RateComparison|undefined{
  if(!Array.isArray(samples)||samples.length<(live?1:2))return;
  const names=new Set<string>();
  for(const row of samples){
    if(!valid(row)||names.has(row.name.trim()))return;
    names.add(row.name.trim());
  }
  const labels=format(samples);
  const rows=samples.map(({name,base,count},i)=>({name,base,count,rate:base?count/base:null,percent:labels[i]}));
  const extrema=(d:1|-1)=>live?{base:[],count:[],rate:[]}:
    {base:extreme(rows,'base',d),count:extreme(rows,'count',d),rate:extreme(rows,'rate',d)};
  return {rows,leaders:extrema(1),lowest:extrema(-1)};
}

/** Pure, domain-independent calculation. Fractions in [0,1], null for 0/0.
 * Invalid or ambiguous records reject the entire set, never just one row. */
export function compareRates(samples:readonly RateSample[]){
  return rateRows(samples,false);
}

export const rateKinds={
  orders:{base:'访问',count:'下单',rate:'转化率'},
  attendance:{base:'报名',count:'到场',rate:'到场率'}
} as const;
export type RateKind=keyof typeof rateKinds;
export type RateFacts=RateComparison & {kind:RateKind};
export type RateInput={
  kind:RateKind;rows:readonly RateSample[];lens?:RateLens|'source';form?:'spread'|'stems'|'transcript';id?:string;rank?:RateRank;
};

export const rateName=(name:string)=>name===name.trim()&&/^[\p{L}\p{N}·_-][\p{L}\p{N} ·_/-]{0,23}$/u.test(name);
export function rateLine(kind:RateKind,row:RateSample){
  const labels=rateKinds[kind];
  return row.name+'：'+row.base+' 人'+labels.base+'，'+row.count+' 人'+labels.count+'。';
}
export function rateLabels(kind:RateKind){
  const labels=rateKinds[kind];
  return {base:labels.base+'人数',count:labels.count+'人数',rate:labels.rate,countRate:'两项对照'};
}
export function rateMetrics(lens:RateLens):RateMetric[]{
  return lens==='countRate'?['count','rate']:[lens];
}

/** Build a literal, replayable block for hosts that already know the two columns.
 * The parser and the typed path share the same validation and calculation. */
export function rateBlock(input:RateInput):ReadingBlock|undefined{
  if(!input||typeof input.kind!=='string'||!Object.hasOwn(rateKinds,input.kind)||input.id!==undefined&&!validName(input.id)||
     !Array.isArray(input.rows)||input.rows.length>12||
     !compareRates(input.rows)||!input.rows.every(r=>rateName(r.name)))return;
  const {kind,lens='countRate',form,id,rank}=input;
  if(!['base','count','rate','countRate','source'].includes(lens)||
     rank!==undefined&&rank!=='highest'&&rank!=='lowest'||
     form!==undefined&&(lens==='source'?form!=='transcript':!['spread','stems'].includes(form)))return;
  // A streaming host can serialize this object directly. The question and
  // composition arrive before the first row, even for a lowest-rate request.
  return {type:'reading',subject:'rates',...(id?{id}:{}),lens,...(rank?{rank}:{}),...(form?{form}:{}),
    items:input.rows.map(row=>({text:rateLine(kind,row)}))};
}
