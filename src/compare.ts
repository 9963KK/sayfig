import { rateFormatter } from './text.js';
import type { Facts } from './facts.js';
import { calculateMetric, type Metric } from './metrics.js';
import { isTemperature, sequence } from './relations.js';

/** Index-aligned periods. Missing comparisons and future observations stay absent. */
export type PeriodColumn = {
  label: string;
  value?: number;
  delta?: number;
  growthRate?: number;
};
export type PeriodComparison = {
  ok: true;
  live: boolean;
  unit: string;
  received: number;
  columns: PeriodColumn[];
  highest: Record<Metric,number[]>;
  growthIssue?: string;
};
export type ComparisonResult = PeriodComparison | {ok:false; reason:string};
export type ComparisonOptions = {
  /** Suppress rankings and permit a single observation while the stream is open. */
  live?: boolean;
  /** An optional known sequence of labels. Only matching prefixes reserve space. */
  periods?: readonly string[];
};

/** Three views of one observed quantity. No inference about unreported periods.
 * Use the existing metric engine for validity, precision and unrounded ties. */
export function comparePeriods(data:Facts, options:ComparisonOptions={}):ComparisonResult {
  const fail=(reason:string):ComparisonResult=>({ok:false,reason});
  const live=!!options.live;
  if(!Array.isArray(data?.items)||data.items.length>12||data.items.length<(live?1:2))
    return fail('请提供 2 至 12 期的原始记录。');
  if(data.measure&&data.measure!=='value'||data.relation&&data.relation!=='ordered')
    return fail('仅对同一指标逐期记录的原值计算增量和增长率。');
  const raw=calculateMetric(data,'value');
  if(!raw.ok)return raw;
  const {input,inputUnit:unit}=raw.analysis;
  if(/[%％]|百分点/.test(unit)||isTemperature(unit)||input.some(x=>x.value<0))
    return fail('请用非负的数量、金额或时长比较，保留比率、气温和负值原图。');
  if(unit.length>12||input.some(x=>x.label.length>40))return fail('请缩短时间标签或单位。');
  const time=sequence(input);
  if(time.problem||!time.timed&&data.relation!=='ordered')return fail(time.problem??'请确认记录属于同一条有序时间线。');
  // No synthetic observations. A mismatched declaration is discarded immediately.
  const p=options.periods;
  const reserved=live&&p&&p.length<=12&&p.length>=input.length&&p.every(x=>typeof x==='string'&&!!x.trim()&&x.length<=40)&&
    new Set(p.map(x=>x.trim())).size===p.length&&input.every((x,i)=>x.label===p[i])&&!sequence(p.map(label=>({label}))).problem;
  const columns:PeriodColumn[]=(reserved?p:input.map(x=>x.label)).map(label=>({label}));
  const highest:Record<Metric,number[]>={value:[],delta:[],growthRate:[]};
  const result:PeriodComparison={ok:true,live,unit,received:input.length,columns,highest};
  for(const metric of ['value','delta','growthRate'] as const) {
    if(input.length===1&&metric!=='value')continue;
    const view=metric==='value'?raw:calculateMetric(data,metric);
    if(!view.ok) {
      if(metric!=='growthRate')return view;
      result.growthIssue=view.reason;
      continue;
    }
    const {points}=view.analysis;
    points.forEach(point=>{
      const i=point.rows[point.rows.length-1];
      columns[i][metric]=point.value;
    });
    if(!live)highest[metric]=view.analysis.highest.map(k=>points[k].rows.at(-1)!);
  }
  return result;
}

/** Compare the same pairs in observed units or per 100 units of the prior period.
 * Scale both rows together. The right edge of each interval is its current value. */
export function compareBases(plan:PeriodComparison,pair:readonly [number,number],perHundred=false) {
  const [a,b]=pair;
  if(plan.live||a===b||[a,b].some(i=>!Number.isInteger(i)||i<1||i>=plan.received))return;
  if(perHundred&&plan.growthIssue)return;
  const rows=pair.map(index=>{
    const curr=plan.columns[index],prev=plan.columns[index-1];
    const from=perHundred?100:prev.value!;
    const change=perHundred?curr.growthRate!:curr.delta!;
    const to=perHundred?100+change:curr.value!;
    return {index,previous:prev.label,label:curr.label,from,change,to};
  });
  if(rows.some(r=>![r.from,r.change,r.to].every(Number.isFinite)))return;
  const limit=Math.max(0,...rows.flatMap(x=>[x.from,x.to]))||1;
  // Below 4% of the reference bar, add a separate, explicitly cropped position
  // scale. The two original zero-based bars are never stretched independently.
  const changes=rows.map(r=>r.change);
  const span=Math.abs(changes[1]-changes[0]);
  let detail:{low:number;high:number;positions:number[]}|undefined;
  if(span>0&&span/limit<.04){
    const unit=10**Math.floor(Math.log10(span));
    const low=Math.floor((Math.min(...changes)-.2*span)/unit)*unit;
    const high=Math.ceil((Math.max(...changes)+.2*span)/unit)*unit;
    const positions=changes.map(v=>(v-low)/(high-low));
    if(Number.isFinite(high-low)&&positions.every(p=>p>=0&&p<=1)&&Math.abs(positions[1]-positions[0])>.19)
      detail={low,high,positions};
  }
  return {perHundred,limit,detail,rows:rows.map(r=>({...r,start:r.from/limit,end:r.to/limit}))};
}

const names:Record<Metric,string>={value:'原值',delta:'增量',growthRate:'增长率'};

/** Never rank a partial stream. Always use the unrounded rankings of comparePeriods. */
export function periodSummary(plan:PeriodComparison, first:Metric='value'):string {
  if (plan.live) return '';
  const rate=rateFormatter(plan.columns.flatMap(c=>c.growthRate==null?[]:[c.growthRate]));
  const keys:Metric[]=[first,...(['value','delta','growthRate'] as const).filter(k=>k!==first)];
  const result=keys.flatMap(k=>{
    const rows=plan.highest[k];
    if (!rows.length) return [];
    const head=rows.length>3?rows.length+' 期':rows.map(i=>plan.columns[i].label).join('、');
    const v=plan.columns[rows[0]][k]!;
    const text=k==='growthRate'?rate(v)+'%':String(v)+plan.unit;
    return [head+names[k]+(rows.length>1?'并列':'')+'最高（'+text+'）'];
  });
  return result.join('，')+'。'+(plan.growthIssue?' '+plan.growthIssue:'');
}
