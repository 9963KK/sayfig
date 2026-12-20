import { comparePeriods, periodSummary } from './compare.js';
import { isKnownUnit, period, type Facts } from './facts.js';
import type { Metric } from './metrics.js';
import { sequence } from './relations.js';
import type { BoardSpec } from './types.js';

/** A correction targets a period by name. 'before' guards against stale editors. */
export type PeriodEdit = {label:string; value:number; before?:number};
export type FollowUpPlan =
  | {action:'pass'}
  | {action:'clarify'; reason:string}
  | {action:'apply'; metric:Metric; spec:BoardSpec; summary:string; edits:Required<PeriodEdit>[]};

function metricQuestion(text:string):Metric|undefined {
  const q=text.replace(/^(?:那|再|然后|请|换成|改成|改为|切换到|回到|只看)/,'')
    .replace(/^(?:看看|看下|看一下|看|比较一下|比较|显示|画出)/,'')
    .replace(/(?:呢|吧|怎么样)$/,'');
  const name=q.replace(/^哪(?:一|个)?[期月天周年季]/,'').replace(/(?:最大|最高|最多)$/,'');
  if (/^(?:原值|原始值|原始数据)$/.test(name)) return 'value';
  if (/^(?:增量|增长量|净增量|变化量)$/.test(name)) return 'delta';
  if (/^(?:增长率|增速|环比增长率|变化率)$/.test(name)) return 'growthRate';
}

const clarify=(reason:string):FollowUpPlan=>({action:'clarify',reason});
const pass={action:'pass'} as const;

/** Plan a local turn against one confirmed, complete time series. Unrecognized
 * requests belong to the host. The returned page always keeps the original
 * measure, so a later turn cannot accidentally difference a difference. */
export function planFollowUp(data:Facts, request:string|readonly PeriodEdit[]):FollowUpPlan {
  const base=comparePeriods(data);
  if (!base.ok||base.received<3) return pass;
  const {grain}=sequence(base.columns);
  if (!grain) return pass;
  let changes:readonly PeriodEdit[]=[];
  let metric:Metric='value';
  if (typeof request==='string') {
    if (request.length>100||/[\r\n]|\d\s+\d/.test(request)) return pass;
    const q=request.trim().replace(/\s+/g,'').replace(/[。.?？!！]$/,'');
    const change=q.match(/^(?:请)?(?:把|将)?(.{1,14}?)(?:的(?:数值|原值|数据))?(?:改成|改为|改到|调整为|更新为|更正为|修正为)([-−+]?\d{1,15}(?:\.\d{1,8})?)([\p{L}°%％℃℉]{0,12})$/u);
    if (change) {
      const [,label,n,unit]=change;
      if (!period(label)) return pass;
      if (unit&&unit!==base.unit) {
        // A different unit must not be silently discarded. Leave sentences with
        // additional instructions to the model.
        if (!isKnownUnit(unit)) return pass;
        return clarify(base.unit?'原图的单位是「'+base.unit+'」，请沿用这个单位。':'原图没有标明单位，请先核对记录。');
      }
      if (n.replace(/[^0-9]/g,'').replace(/^0+/,'').length>15)
        return clarify('数字精度太高，请先核对数值。');
      changes=[{label,value:Number(n.replace('−','-'))}];
    } else {
      const requested=metricQuestion(q);
      if (!requested) return pass;
      const time=q.match(/哪(?:一|个)?([月天周年季])/);
      if (time&&!({月:['month','year-month'],天:['week','day','date'],周:[],年:['year'],季:['quarter','year-quarter']} as Record<string,string[]>)[time[1]].includes(grain)) return pass;
      metric=requested;
    }
  } else {
    if (!Array.isArray(request)||!request.length||request.length>base.received) return pass;
    changes=request;
  }
  const items=base.columns.map(c=>({label:c.label,value:c.value!}));
  const edits:Required<PeriodEdit>[]=[];
  const touched=new Set<number>();
  for (const correction of changes) {
    if (!correction||typeof correction.label!=='string'||!Number.isFinite(correction.value)||correction.value<0)
      return clarify('请填写有效的非负数值，原图已保留。');
    const at=period(correction.label.trim());
    const matches=items.flatMap(({label},i)=>{
      const p=period(label.trim());
      return p&&at&&p[0]===at[0]&&p[1]===at[1]?[i]:[];
    });
    if (matches.length!==1) return clarify('没有找到唯一对应的时期，请按原图的时间标签修改。');
    const index=matches[0],row=items[index];
    if (touched.has(index)||correction.before!==undefined&&row.value!==correction.before)
      return clarify('修改的记录有冲突，请重新核对原值。');
    touched.add(index);
    if (row.value===correction.value) continue;
    edits.push({label:row.label,before:row.value,value:correction.value});
    row.value=correction.value;
  }
  if (changes.length&&!edits.length) return clarify('这和当前记录相同，原图已保留。');
  const raw:Facts={items,measure:'value',relation:'ordered',...(base.unit?{unit:base.unit}:{})};
  const plan=comparePeriods(raw);
  if (!plan.ok) return clarify(plan.reason);
  if (metric==='growthRate'&&plan.growthIssue) return clarify(plan.growthIssue);
  const summary=periodSummary(plan,metric);
  const spec={blocks:[{id:'series',type:'trend',...raw},{type:'text',text:summary}]};
  return {action:'apply',spec,metric,summary,edits};
}
